// ============================================================================
// Hosela Hub — MCP server BACA SAJA untuk custom connector Claude.
// ============================================================================
// Modul ini sengaja TANPA import/dependency: hanya memakai API standar web
// (fetch, Request, Response, crypto.subtle, URLSearchParams) supaya kodenya
// jalan sama persis di Supabase Edge Functions (Deno) dan di Node 24 untuk
// test lokal (tests/hosela-hub-mcp.test.mjs).
//
// Protokol: MCP "Streamable HTTP" tanpa sesi (stateless). Klien mengirim
// JSON-RPC lewat POST, server menjawab application/json.
//
// Keamanan (data gaji/absensi sensitif):
// 1. Setiap request wajib membawa header `Authorization: Bearer <kunci>`.
//    Kunci disimpan sebagai Supabase Secret `HOSELA_HUB_MCP_KEY` — TIDAK
//    pernah ditulis di kode atau commit. Kunci server kosong/terlalu pendek
//    = semua request ditolak (gagal tertutup).
// 2. Baca saja: satu-satunya akses database adalah `bacaRest()`, yang selalu
//    memakai method GET ke daftar sumber yang diizinkan. PostgREST
//    menjalankan GET di transaksi READ ONLY, jadi database menolak penulisan
//    walaupun ada bug di file ini.
// 3. Tidak ada tool yang mengubah, menambah, atau menghapus data.
// ============================================================================

export type HubMcpConfig = {
  /** Kunci rahasia yang harus dikirim Claude (Supabase Secret HOSELA_HUB_MCP_KEY). */
  accessKey: string
  /** URL project Supabase (otomatis tersedia di Edge Function: SUPABASE_URL). */
  supabaseUrl: string
  /** Kunci server Supabase (otomatis tersedia: SUPABASE_SERVICE_ROLE_KEY). Tidak pernah dikirim ke Claude. */
  serviceKey: string
  /** Hanya untuk test: pengganti fetch ke database. */
  fetchImpl?: (input: string, init: RequestInit) => Promise<Response>
  /** Hanya untuk test: jam sekarang. */
  now?: () => Date
}

type Baris = Record<string, any>

const SERVER_INFO = { name: 'hosela-hub-mcp', title: 'Hosela Hub (baca saja)', version: '0.2.0' }
const PROTOCOL_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05']
const DEFAULT_PROTOCOL_VERSION = '2025-06-18'
const PANJANG_KUNCI_MINIMUM = 32
const BATAS_BODY_BYTE = 64 * 1024
const BATAS_WAKTU_DB_MS = 15000
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000 // Asia/Jakarta, tanpa daylight saving
const NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']

// ----- Pengaturan aturan absensi (mudah diubah) -----
// HARUS sama dengan AKUN_TES & BATAS_KOREKSI di app/js/real-backend.js (dicek tes).
// Akun tes = bukan karyawan sungguhan: tidak pernah dianggap Absen otomatis.
const AKUN_TES: Record<string, string> = {
  '7d1e3f88-1b10-4486-9361-e38211376330': 'Jaya (akun tes pemilik)',
}
// Hari kerja yang hanya punya tap DITOLAK tetap "Ditolak" sampai H+1 jam 12:00 WIB;
// lewat batas tanpa koreksi = Absen (gaji tetap seperti rekap resmi).
const BATAS_KOREKSI = { hariSesudah: 1, jam: '12:00' }

// Satu-satunya sumber data yang boleh dibaca server ini. Menambah sumber baru
// = keputusan sadar (misalnya nanti untuk tool payroll), bukan kebetulan.
const SUMBER_DIIZINKAN = new Set([
  'profiles',
  'attendance_events',
  'attendance_details',
  'attendance_anomalies',
  'leave_requests',
  'holidays',
  'rpc/get_jadwal_karyawan', // fungsi STABLE: resolver shift yang sama dengan aplikasi
  // 26 Des 2026 (tool masalah_absensi): pengajuan yang menunggu keputusan.
  'overtime_requests',
  'lembur_pengajuan',
  'attendance_corrections',
])

const PETUNJUK_SERVER = [
  'Server ini hanya MEMBACA data Hosela Hub (absensi karyawan). Tidak ada tool untuk mengubah data.',
  'Tanggal dan jam memakai WIB (Asia/Jakarta). Format tanggal: YYYY-MM-DD.',
  'Status absensi mengikuti logika Kalender Absensi di aplikasi Hosela Hub.',
].join(' ')

const ANOTASI_BACA_SAJA = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }

const TOOLS = [
  {
    name: 'daftar_karyawan',
    title: 'Daftar karyawan',
    description:
      'Daftar karyawan Hosela Hub: id, nama, bagian, jabatan, status akun, tanggal mulai kerja. ' +
      'Tidak memuat gaji, email, atau kata sandi. Baca saja.',
    inputSchema: {
      type: 'object',
      properties: {
        status: {
          type: 'string',
          enum: ['AKTIF', 'NONAKTIF', 'SEMUA'],
          description: 'Filter status akun. Bawaan: AKTIF.',
        },
      },
      additionalProperties: false,
    },
    annotations: { title: 'Daftar karyawan', ...ANOTASI_BACA_SAJA },
  },
  {
    name: 'rekap_absensi_harian',
    title: 'Rekap absensi per tanggal',
    description:
      'Rekap absensi satu tanggal untuk semua karyawan aktif (tanpa Owner/Finance): jam masuk & pulang, ' +
      'shift & jadwal, menit telat, lembur, izin/sakit disetujui, tap anomali/ditolak, dan status ' +
      '(Hadir lengkap, Belum pulang, Telat, Izin/Sakit disetujui, Absen, dll.) dengan logika yang sama ' +
      'seperti Kalender Absensi di aplikasi. Hari kerja tanpa tap menjadi "Absen" setelah jam pulang lewat; ' +
      'hari yang hanya punya tap ditolak menjadi "Absen" setelah batas koreksi (H+1 jam 12:00). Baca saja.',
    inputSchema: {
      type: 'object',
      properties: {
        tanggal: {
          type: 'string',
          pattern: '^\\d{4}-\\d{2}-\\d{2}$',
          description: 'Tanggal format YYYY-MM-DD (WIB), contoh 2026-12-24. Kosongkan untuk hari ini (WIB).',
        },
      },
      additionalProperties: false,
    },
    annotations: { title: 'Rekap absensi per tanggal', ...ANOTASI_BACA_SAJA },
  },
  {
    name: 'masalah_absensi',
    title: 'Masalah absensi per tanggal',
    description:
      'Hanya karyawan yang BERMASALAH pada satu tanggal, ringkas: lupa tap (masuk/pulang), tap ditolak, absen, ' +
      'tap anomali, lembur menunggu keputusan, dan konfirmasi pulang/koreksi menunggu verifikasi. Akun tes pemilik ' +
      '(Jaya) diabaikan. Status sama dengan rekap_absensi_harian / Kalender Absensi. Baca saja.',
    inputSchema: {
      type: 'object',
      properties: {
        tanggal: {
          type: 'string',
          pattern: '^\\d{4}-\\d{2}-\\d{2}$',
          description: 'Tanggal format YYYY-MM-DD (WIB), contoh 2026-12-24. Kosongkan untuk hari ini (WIB).',
        },
      },
      additionalProperties: false,
    },
    annotations: { title: 'Masalah absensi per tanggal', ...ANOTASI_BACA_SAJA },
  },
]

// ----------------------------------------------------------------------------
// Utilitas kecil
// ----------------------------------------------------------------------------

class InputError extends Error {}

function pesanError(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

function tanggalWib(d: Date): string {
  return new Date(d.getTime() + WIB_OFFSET_MS).toISOString().slice(0, 10)
}

function tanggalValid(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const [y, m, d] = s.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d))
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d
}

function hariKe(tanggal: string): number {
  const [y, m, d] = tanggal.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() // 0 = Minggu
}

// Sama dengan attendanceTime() di app/js/real-backend.js.
function jamTeks(value: unknown): string {
  return value ? String(value).substring(0, 8) : ''
}

// Sama dengan attendanceMinutes() di app/js/real-backend.js.
function jamKeMenit(value: unknown): number | null {
  const m = String(value || '').match(/^(\d{1,2}):(\d{2})/)
  return m ? parseInt(m[1], 10) * 60 + parseInt(m[2], 10) : null
}

async function sha256(teks: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(teks)))
}

// Bandingkan kunci tanpa bocor lewat waktu respons (constant-time atas hash).
async function kunciCocok(dikirim: string, seharusnya: string): Promise<boolean> {
  const [a, b] = await Promise.all([sha256(dikirim), sha256(seharusnya)])
  let beda = 0
  for (let i = 0; i < a.length; i++) beda |= a[i] ^ b[i]
  return beda === 0
}

// ----------------------------------------------------------------------------
// Akses database: HANYA GET (baca saja)
// ----------------------------------------------------------------------------

async function bacaRest(cfg: HubMcpConfig, sumber: string, params: Record<string, string>): Promise<Baris[]> {
  if (!SUMBER_DIIZINKAN.has(sumber)) {
    throw new Error(`Sumber data "${sumber}" tidak diizinkan untuk server baca-saja ini.`)
  }
  const query = new URLSearchParams(params).toString()
  const dipakai = `${sumber}?${decodeURIComponent(query)}` // untuk pesan error (tanpa kunci)
  const url = `${cfg.supabaseUrl.replace(/\/+$/, '')}/rest/v1/${sumber}?${query}`
  const ambil = cfg.fetchImpl ?? ((input: string, init: RequestInit) => fetch(input, init))
  let res: Response
  try {
    res = await ambil(url, {
      method: 'GET',
      headers: {
        apikey: cfg.serviceKey,
        Authorization: `Bearer ${cfg.serviceKey}`,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(BATAS_WAKTU_DB_MS),
    })
  } catch (err) {
    throw new Error(`Gagal menghubungi database saat membaca ${dipakai}: ${pesanError(err)}`)
  }
  const teks = await res.text()
  if (!res.ok) {
    let detail = teks.slice(0, 500)
    try {
      const j = JSON.parse(teks)
      detail = [j.message, j.details, j.hint, j.code ? `kode ${j.code}` : ''].filter(Boolean).join(' | ') || detail
    } catch {
      // bukan JSON: tampilkan teks asli apa adanya
    }
    throw new Error(`Database menolak baca ${dipakai} (HTTP ${res.status}): ${detail}`)
  }
  let data: unknown
  try {
    data = JSON.parse(teks)
  } catch {
    throw new Error(`Jawaban database untuk ${dipakai} bukan JSON: ${teks.slice(0, 200)}`)
  }
  if (!Array.isArray(data)) throw new Error(`Jawaban database untuk ${dipakai} bukan daftar baris.`)
  return data as Baris[]
}

// Frontend punya cadangan yang sama: kalau kolom tgl_masuk belum ada, data
// tetap terbaca tanpa kolom itu (lihat profilesForMatrix di real-backend.js).
async function bacaProfil(cfg: HubMcpConfig, params: Record<string, string>): Promise<Baris[]> {
  try {
    return await bacaRest(cfg, 'profiles', params)
  } catch (err) {
    if (!/tgl_masuk/i.test(pesanError(err))) throw err
    const kolom = params.select.split(',').filter((k) => k !== 'tgl_masuk').join(',')
    return await bacaRest(cfg, 'profiles', { ...params, select: kolom })
  }
}

// ----------------------------------------------------------------------------
// Tool 1: daftar_karyawan
// ----------------------------------------------------------------------------

async function daftarKaryawan(cfg: HubMcpConfig, args: Baris) {
  const status = args.status == null || args.status === '' ? 'AKTIF' : String(args.status).trim().toUpperCase()
  if (!['AKTIF', 'NONAKTIF', 'SEMUA'].includes(status)) {
    throw new InputError(`status harus AKTIF, NONAKTIF, atau SEMUA (diterima: "${args.status}").`)
  }
  const params: Record<string, string> = {
    select: 'id,nama,bagian,jabatan,status,tgl_masuk,nonaktif_at',
    order: 'nama.asc',
  }
  if (status !== 'SEMUA') params.status = `eq.${status}`
  const rows = await bacaProfil(cfg, params)
  const karyawan = rows.map((r) => ({
    id: r.id,
    nama: r.nama,
    bagian: r.bagian,
    jabatan: r.jabatan,
    status: r.status,
    tgl_masuk: r.tgl_masuk || null,
    nonaktif_sejak: r.nonaktif_at ? tanggalWib(new Date(r.nonaktif_at)) : null,
  }))
  return { filter_status: status, jumlah: karyawan.length, karyawan }
}

// ----------------------------------------------------------------------------
// Tool 2: rekap_absensi_harian
// Port satu-tanggal dari buildAttendanceMatrix() (app/js/real-backend.js) dan
// rowStatus() di renderAttendanceLiveDetailHtml() (app/js/app.js). Urutan
// pemrosesan dan aturannya sengaja disalin persis, jangan "diperbaiki".
// ----------------------------------------------------------------------------

type Sel = {
  masuk: string
  pulang: string
  absen: boolean
  telat: boolean
  izinTelat: boolean
  lembur: boolean
  anomali: boolean
  anomaliTipe: string
  rejected: boolean
  tapDitolak: number
  leaveApproved: string
  leaveApprovedReason: string
}

function selKosong(): Sel {
  return {
    masuk: '', pulang: '', absen: false, telat: false, izinTelat: false, lembur: false,
    anomali: false, anomaliTipe: '', rejected: false, tapDitolak: 0, leaveApproved: '', leaveApprovedReason: '',
  }
}

// Sama dengan attendanceDayIsLate() di app/js/app.js.
function selTelat(sel: Sel, jadwalMasuk: string, minggu: boolean): boolean {
  if (sel.izinTelat) return false
  if (sel.telat) return true
  if (!sel.masuk || minggu) return false
  const aktual = jamKeMenit(sel.masuk)
  const jadwal = jamKeMenit(jadwalMasuk || '08:00')
  return aktual !== null && jadwal !== null && aktual > jadwal
}

// Sama dengan rowStatus() di renderAttendanceLiveDetailHtml() (app/js/app.js);
// label kosong di aplikasi = "Belum ada data" (judul sel kosong di kalender).
// Hari kerja yang masih "Belum ada data" setelah jam pulang lewat menjadi
// "Absen" otomatis (lihat absenOtomatis di bawah dan attendanceAutoAbsen di
// app/js/real-backend.js).
function labelStatus(sel: Sel, jadwalMasuk: string, minggu: boolean): string {
  const adaTap = !!(sel.masuk || sel.pulang)
  if (sel.leaveApproved && !adaTap) return sel.leaveApproved === 'SAKIT' ? 'Sakit disetujui' : 'Izin disetujui'
  if (sel.anomali && !adaTap) return 'Tap anomali'
  if (sel.rejected && !adaTap) return 'Ditolak'
  if (sel.absen && !adaTap) return 'Absen'
  if (sel.izinTelat) return 'Izin datang terlambat'
  if (selTelat(sel, jadwalMasuk, minggu)) return sel.lembur ? 'Telat dan lembur' : 'Telat'
  if (sel.lembur) return 'Lembur'
  if (sel.masuk && sel.pulang) return 'Hadir lengkap'
  if (sel.masuk) return 'Belum pulang'
  if (sel.pulang) return 'Tanpa masuk'
  return 'Belum ada data'
}

function menitWib(d: Date): number {
  const wib = new Date(d.getTime() + WIB_OFFSET_MS)
  return wib.getUTCHours() * 60 + wib.getUTCMinutes()
}

// Sama dengan attendanceAutoAbsen() di app/js/real-backend.js. Hari kerja: bukan
// Minggu, bukan libur difasilitasi, sejak tgl_masuk dan sejak akun dibuat, bukan
// akun tes. Hari kerja tanpa catatan apa pun menjadi Absen begitu jam pulang
// jadwalnya lewat; hari yang hanya punya tap ditolak menjadi Absen setelah batas koreksi.
function hariKerjaKaryawan(o: {
  tanggal: string
  minggu: boolean
  liburDifasilitasi: boolean
  belumMulaiKerja: boolean
  akunDibuat: string
  akunTes: boolean
}): boolean {
  if (o.akunTes || o.minggu || o.liburDifasilitasi || o.belumMulaiKerja) return false
  return !(o.akunDibuat && o.tanggal < o.akunDibuat)
}

function jamPulangLewat(tanggal: string, jadwalPulang: string, now: Date): boolean {
  const hariIni = tanggalWib(now)
  if (tanggal !== hariIni) return tanggal < hariIni
  const pulang = jamKeMenit(jadwalPulang)
  return pulang !== null && menitWib(now) >= pulang
}

// Batas koreksi untuk satu tanggal, contoh "2026-12-25 12:00" (WIB).
function batasKoreksi(tanggal: string): string {
  const [y, m, d] = tanggal.split('-').map(Number)
  const hari = new Date(Date.UTC(y, m - 1, d + BATAS_KOREKSI.hariSesudah)).toISOString().slice(0, 10)
  return `${hari} ${BATAS_KOREKSI.jam}`
}

function lewatBatas(batas: string, now: Date): boolean {
  const tanggal = batas.slice(0, 10)
  const hariIni = tanggalWib(now)
  if (tanggal !== hariIni) return tanggal < hariIni
  const menit = jamKeMenit(batas.slice(11))
  return menit !== null && menitWib(now) >= menit
}

async function rekapAbsensiHarian(cfg: HubMcpConfig, args: Baris) {
  const now = cfg.now ? cfg.now() : new Date()
  const tanggal = args.tanggal == null || args.tanggal === '' ? tanggalWib(now) : String(args.tanggal).trim()
  if (!tanggalValid(tanggal)) {
    throw new InputError(`tanggal harus format YYYY-MM-DD yang benar, contoh 2026-12-24 (diterima: "${args.tanggal}").`)
  }
  const minggu = hariKe(tanggal) === 0
  const padaTanggal = `eq.${tanggal}`

  const [profil, events, details, anomalies, izin, libur] = await Promise.all([
    bacaProfil(cfg, {
      select: 'id,nama,bagian,jabatan,tgl_masuk,created_at',
      status: 'eq.AKTIF',
      bagian: 'not.in.(Owner,Finance)',
      order: 'nama.asc',
    }),
    bacaRest(cfg, 'attendance_events', {
      select: 'id,user_id,tanggal,jam,tipe,status,source,catatan',
      tanggal: padaTanggal,
      order: 'created_at.asc',
    }),
    bacaRest(cfg, 'attendance_details', { select: 'id,user_id,tanggal,waktu,tipe,keterangan', tanggal: padaTanggal }),
    bacaRest(cfg, 'attendance_anomalies', { select: 'id,user_id,tanggal,tipe,status', tanggal: padaTanggal, status: 'eq.MENUNGGU' }),
    bacaRest(cfg, 'leave_requests', { select: 'user_id,tanggal,jenis,keterangan,status', tanggal: padaTanggal, status: 'eq.DISETUJUI' }),
    bacaRest(cfg, 'holidays', { select: 'tanggal,nama,difasilitasi', tanggal: padaTanggal }),
  ])

  // Jadwal efektif per karyawan memakai fungsi database yang sama dengan aplikasi.
  const jadwalList = await Promise.all(
    profil.map((p) => bacaRest(cfg, 'rpc/get_jadwal_karyawan', { p_user_id: String(p.id), p_tanggal: tanggal })),
  )

  const sel = new Map<string, Sel>()
  for (const p of profil) sel.set(p.id, selKosong())
  const ambilSel = (userId: unknown) => sel.get(String(userId))

  for (const row of details) {
    const s = ambilSel(row.user_id)
    if (!s) continue
    if (row.tipe === 'ABSEN') s.absen = true
    else if (row.tipe === 'TELAT') s.telat = true
    else if (row.tipe === 'IZIN_TELAT') s.izinTelat = true
    else if (row.tipe === 'LEMBUR_PULANG' || row.tipe === 'LEMBUR_MINGGU' || row.tipe === 'LEMBUR_LIBUR') s.lembur = true
  }
  for (const row of anomalies) {
    const s = ambilSel(row.user_id)
    if (!s) continue
    s.anomali = true
    s.absen = false
    s.anomaliTipe = row.tipe || ''
  }
  for (const row of events) {
    const s = ambilSel(row.user_id)
    if (!s) continue
    const jam = jamTeks(row.jam)
    const tipe = String(row.tipe || '').toUpperCase()
    if (row.status !== 'DITERIMA') {
      s.rejected = true
      s.tapDitolak++
      continue
    }
    if (tipe === 'ABSEN') {
      s.masuk = ''
      s.pulang = ''
      s.absen = !minggu
      s.rejected = false
      continue
    }
    s.absen = false
    if (tipe === 'MASUK') s.masuk = jam
    if (tipe === 'PULANG') s.pulang = jam
  }
  for (const row of izin) {
    const s = ambilSel(row.user_id)
    if (!s) continue
    s.leaveApproved = row.jenis
    s.leaveApprovedReason = row.keterangan || ''
  }

  const liburDifasilitasi = libur.some((l) => l.difasilitasi !== false)
  const hitung: Record<string, number> = {}
  const karyawan = profil.map((p, i) => {
    const jadwal = jadwalList[i][0] || { shift_name: 'Shift Pagi', jam_masuk: '08:00', jam_pulang: '18:00' }
    const jadwalMasuk = jamTeks(jadwal.jam_masuk).substring(0, 5) || '08:00'
    const jadwalPulang = jamTeks(jadwal.jam_pulang).substring(0, 5) || '18:00'
    const shift = jadwal.shift_name || 'Shift Pagi'
    const belumMulaiKerja = !!(p.tgl_masuk && tanggal < String(p.tgl_masuk))
    // Aplikasi menghapus data hari sebelum tanggal mulai kerja.
    const s = belumMulaiKerja ? selKosong() : (sel.get(p.id) as Sel)
    if (s.masuk && s.pulang) s.anomali = false
    if (s.anomali || s.masuk || s.pulang) s.absen = false
    const aktual = jamKeMenit(s.masuk)
    const wajib = jamKeMenit(jadwalMasuk)
    if (!s.izinTelat && aktual !== null && wajib !== null && !minggu && aktual > wajib) s.telat = true

    let status = labelStatus(s, jadwalMasuk, minggu)
    let catatan: string | null = belumMulaiKerja ? `Tanggal ini sebelum tanggal mulai kerja (${p.tgl_masuk}).` : null
    const hariKerja = hariKerjaKaryawan({
      tanggal,
      minggu,
      liburDifasilitasi,
      belumMulaiKerja,
      akunDibuat: p.created_at ? tanggalWib(new Date(p.created_at)) : '',
      akunTes: Object.prototype.hasOwnProperty.call(AKUN_TES, String(p.id)),
    })
    if (hariKerja && status === 'Belum ada data' && jamPulangLewat(tanggal, jadwalPulang, now)) {
      status = 'Absen'
      catatan = `Absen otomatis: tidak ada tap sampai jam pulang ${jadwalPulang}.`
    } else if (hariKerja && status === 'Ditolak' && !s.izinTelat) {
      const batas = batasKoreksi(tanggal)
      if (lewatBatas(batas, now)) {
        status = 'Absen'
        catatan = `Absen otomatis: tap ditolak dan tidak ada koreksi sampai ${batas} WIB.`
      } else {
        catatan = `Tap ditolak. Batas koreksi ${batas} WIB; lewat itu tanpa koreksi menjadi Absen.`
      }
    }
    hitung[status] = (hitung[status] || 0) + 1
    const telatMenit = status.startsWith('Telat') && aktual !== null && wajib !== null && aktual > wajib ? aktual - wajib : null
    return {
      id: p.id,
      nama: p.nama,
      bagian: p.bagian,
      jabatan: p.jabatan,
      status,
      jam_masuk: s.masuk || null,
      jam_pulang: s.pulang || null,
      shift,
      jadwal_masuk: jadwalMasuk,
      jadwal_pulang: jadwalPulang,
      telat_menit: telatMenit,
      lembur: s.lembur,
      izin: s.leaveApproved ? { jenis: s.leaveApproved, keterangan: s.leaveApprovedReason || null } : null,
      anomali_menunggu: s.anomali ? s.anomaliTipe || 'ANOMALI' : null,
      tap_ditolak: s.tapDitolak,
      catatan,
    }
  })

  return {
    tanggal,
    hari: NAMA_HARI[hariKe(tanggal)],
    hari_libur: libur.map((l) => ({ nama: l.nama, difasilitasi: l.difasilitasi })),
    jumlah_karyawan: karyawan.length,
    ringkasan_status: hitung,
    karyawan,
    keterangan:
      'Jam dalam WIB. Status mengikuti Kalender Absensi di aplikasi. Hari kerja tanpa tap menjadi "Absen" ' +
      'setelah jam pulang jadwalnya lewat. "Ditolak" = hanya ada tap ditolak; menjadi "Absen" setelah batas koreksi ' +
      '(H+1 jam 12:00 WIB) bila belum dikoreksi. "Belum ada data" = belum ada tap, izin, atau rekap (hari Minggu/libur, ' +
      'sebelum tanggal mulai kerja, hari ini sebelum jam pulang, atau akun tes).',
  }
}

// ----------------------------------------------------------------------------
// Tool 3: masalah_absensi (26 Des 2026, permintaan Ko nomor 8)
// Memakai hasil rekap_absensi_harian (status sama persis), lalu menyaring yang
// bermasalah + pengajuan yang menunggu keputusan. Akun tes (AKUN_TES) diabaikan.
// ----------------------------------------------------------------------------

// Tabel fitur baru belum tentu terpasang: kosong + catatan, bukan error.
async function bacaOpsional(cfg: HubMcpConfig, sumber: string, params: Record<string, string>, catatan: string[]): Promise<Baris[]> {
  try {
    return await bacaRest(cfg, sumber, params)
  } catch (err) {
    const pesan = pesanError(err)
    if (/does not exist|PGRST205|Could not find the table|schema cache/i.test(pesan)) {
      catatan.push(`Data ${sumber} belum tersedia (fitur belum terpasang di database).`)
      return []
    }
    throw err
  }
}

function jamPendek(j: unknown): string {
  return j ? String(j).substring(0, 5) : '-'
}

async function masalahAbsensi(cfg: HubMcpConfig, args: Baris) {
  const now = cfg.now ? cfg.now() : new Date()
  const rekap = (await rekapAbsensiHarian(cfg, args)) as Baris
  const tanggal = String(rekap.tanggal)
  const hariIni = tanggalWib(now)
  const catatanData: string[] = []
  const padaTanggal = `eq.${tanggal}`

  const [lemburLama, lemburApp, koreksi] = await Promise.all([
    bacaOpsional(cfg, 'overtime_requests', { select: 'id,user_id,tanggal,menit_lembur,keterangan,status', tanggal: padaTanggal, status: 'eq.MENUNGGU' }, catatanData),
    bacaOpsional(cfg, 'lembur_pengajuan', {
      select: 'id,user_id,tanggal,jam_selesai_rencana,jam_selesai_disetujui,alasan,sumber,status',
      tanggal: padaTanggal,
      status: 'in.(MENUNGGU,MENUNGGU_KARYAWAN,DISETUJUI)',
    }, catatanData),
    bacaOpsional(cfg, 'attendance_corrections', {
      select: 'id,user_id,tanggal,jenis,jam_masuk,jam_pulang,alasan_kode,lewat_batas,lewat_batas_sebab,status',
      tanggal: padaTanggal,
      status: 'eq.MENUNGGU',
    }, catatanData),
  ])

  const tes = (id: unknown) => Object.prototype.hasOwnProperty.call(AKUN_TES, String(id))
  const kar = new Map<string, Baris>((rekap.karyawan as Baris[]).map((k) => [String(k.id), k]))
  const masalah: Baris[] = []
  const tambah = (k: Baris | undefined, userId: unknown, jenis: string, detail: string, tindakan: string) => {
    masalah.push({
      nama: k?.nama ?? null,
      jabatan: k?.jabatan ?? null,
      user_id: String(userId),
      jenis,
      detail,
      tindakan,
    })
  }

  const koreksiPerUser = new Map<string, Baris>()
  for (const c of koreksi) if (!tes(c.user_id)) koreksiPerUser.set(String(c.user_id), c)
  const lemburPerUser = new Map<string, Baris[]>()
  for (const l of lemburApp) {
    if (tes(l.user_id)) continue
    const k = String(l.user_id)
    if (!lemburPerUser.has(k)) lemburPerUser.set(k, [])
    lemburPerUser.get(k)!.push(l)
  }

  for (const k of rekap.karyawan as Baris[]) {
    if (tes(k.id)) continue
    const id = String(k.id)
    if (koreksiPerUser.has(id)) continue // dilaporkan sebagai pengajuan menunggu di bawah
    const st = String(k.status)
    if (st === 'Sakit disetujui' || st === 'Izin disetujui' || st === 'Belum ada data') continue
    const lemburHariIni = (lemburPerUser.get(id) || []).filter((l) => l.status !== 'MENUNGGU_KARYAWAN')
    // Lupa tap dilihat dari jam (status "Telat"/"Lembur" bisa menutupi "Belum pulang").
    if (k.jam_masuk && !k.jam_pulang) {
      if (!jamPulangLewat(tanggal, String(k.jadwal_pulang), now)) continue
      if (tanggal === hariIni && lemburHariIni.length) continue // sedang lembur (diajukan/disetujui)
      tambah(k, id, 'LUPA_TAP_PULANG',
        `Tap masuk ${jamPendek(k.jam_masuk)}, belum tap pulang (jadwal pulang ${k.jadwal_pulang}).`,
        tanggal === hariIni ? 'Ingatkan tap pulang atau isi Konfirmasi pulang hari ini (s.d. 23:59).' : `Koreksi paling lambat ${batasKoreksi(tanggal)} WIB; lewat itu ditandai setengah hari.`)
    } else if (!k.jam_masuk && k.jam_pulang) {
      tambah(k, id, 'LUPA_TAP_MASUK', `Ada tap pulang ${jamPendek(k.jam_pulang)} tanpa tap masuk (jadwal masuk ${k.jadwal_masuk}).`,
        `Ajukan koreksi paling lambat ${batasKoreksi(tanggal)} WIB.`)
    } else if (st === 'Ditolak') {
      tambah(k, id, 'TAP_DITOLAK', `${k.tap_ditolak} tap ditolak, tidak ada tap yang diterima.`, k.catatan || 'Perlu koreksi.')
    } else if (st === 'Absen') {
      tambah(k, id, 'ABSEN', k.catatan || 'Tidak masuk tanpa izin.', 'Pastikan izin/sakit sudah diajukan bila memang berhalangan.')
    } else if (st === 'Tap anomali') {
      tambah(k, id, 'TAP_ANOMALI', `Tap anomali ${k.anomali_menunggu || ''} menunggu konfirmasi.`.trim(), 'Konfirmasi di Kelola Izin / Catatan Kehadiran.')
    }
  }

  for (const c of koreksiPerUser.values()) {
    const k = kar.get(String(c.user_id))
    const isi = [c.jam_masuk ? `masuk ${jamPendek(c.jam_masuk)}` : '', c.jam_pulang ? `pulang ${jamPendek(c.jam_pulang)}` : ''].filter(Boolean).join(', ')
    tambah(k, c.user_id, c.jenis === 'KONFIRMASI_PULANG' ? 'KONFIRMASI_PULANG_MENUNGGU' : 'KOREKSI_MENUNGGU',
      `Mengajukan ${isi} (${c.alasan_kode})${c.lewat_batas ? `, lewat batas (${c.lewat_batas_sebab}) - hanya Owner yang bisa menyetujui` : ''}.`,
      'Putuskan di menu Persetujuan Absensi (Owner/Finance).')
  }
  for (const [uid, list] of lemburPerUser) {
    for (const l of list) {
      if (l.status === 'DISETUJUI') continue
      const k = kar.get(uid)
      tambah(k, uid, l.status === 'MENUNGGU_KARYAWAN' ? 'LEMBUR_MENUNGGU_KARYAWAN' : 'LEMBUR_MENUNGGU',
        `Lembur sampai ${jamPendek(l.jam_selesai_rencana)}${l.sumber === 'ATASAN' ? ' (dibuat atasan)' : ''}: ${l.alasan}.`,
        l.status === 'MENUNGGU_KARYAWAN' ? 'Menunggu karyawan menekan Terima.' : 'Putuskan di menu Persetujuan Absensi (boleh ubah jam).')
    }
  }
  for (const o of lemburLama) {
    if (tes(o.user_id)) continue
    const k = kar.get(String(o.user_id))
    tambah(k, o.user_id, 'LEMBUR_MENUNGGU', `${o.keterangan || `Lembur ${o.menit_lembur} menit`} (dari rekap tap pulang).`,
      'Putuskan di Review Telat → Konfirmasi Lembur, atau tool putuskan_lembur Agen HRD.')
  }

  const ringkasan: Record<string, number> = {}
  for (const m of masalah) ringkasan[m.jenis] = (ringkasan[m.jenis] || 0) + 1
  return {
    tanggal,
    hari: rekap.hari,
    jumlah_masalah: masalah.length,
    ringkasan,
    masalah,
    diabaikan: Object.values(AKUN_TES),
    catatan_data: catatanData.length ? catatanData : undefined,
    keterangan:
      'Hanya yang bermasalah. Belum pulang sebelum jam pulang, Hadir lengkap, Telat, Lembur, dan Izin/Sakit tidak ditampilkan ' +
      '(lihat rekap_absensi_harian untuk semua). Batas koreksi H+1 jam 12:00 WIB, maksimal 2x per bulan termasuk konfirmasi pulang.',
  }
}

const JALANKAN_TOOL: Record<string, (cfg: HubMcpConfig, args: Baris) => Promise<unknown>> = {
  daftar_karyawan: daftarKaryawan,
  rekap_absensi_harian: rekapAbsensiHarian,
  masalah_absensi: masalahAbsensi,
}

// ----------------------------------------------------------------------------
// JSON-RPC / MCP
// ----------------------------------------------------------------------------

function jsonResponse(status: number, body: unknown, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extraHeaders },
  })
}

function rpcError(id: unknown, code: number, message: string) {
  return { jsonrpc: '2.0', id: id ?? null, error: { code, message } }
}

async function prosesPesan(cfg: HubMcpConfig, msg: unknown): Promise<Baris | null> {
  if (!msg || typeof msg !== 'object' || Array.isArray(msg)) return rpcError(null, -32600, 'Permintaan JSON-RPC tidak valid.')
  const m = msg as Baris
  const adaId = Object.prototype.hasOwnProperty.call(m, 'id') && m.id !== null
  // Notifikasi (tanpa id) atau jawaban dari klien: tidak perlu dibalas.
  if (!adaId) return null
  if (typeof m.method !== 'string') {
    return 'result' in m || 'error' in m ? null : rpcError(m.id, -32600, 'Field "method" wajib diisi.')
  }
  const id = m.id
  const params: Baris = m.params && typeof m.params === 'object' ? m.params : {}

  switch (m.method) {
    case 'initialize': {
      const diminta = typeof params.protocolVersion === 'string' ? params.protocolVersion : ''
      const versi = PROTOCOL_VERSIONS.includes(diminta) ? diminta : DEFAULT_PROTOCOL_VERSION
      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: versi,
          capabilities: { tools: { listChanged: false } },
          serverInfo: SERVER_INFO,
          instructions: PETUNJUK_SERVER,
        },
      }
    }
    case 'ping':
      return { jsonrpc: '2.0', id, result: {} }
    case 'tools/list':
      return { jsonrpc: '2.0', id, result: { tools: TOOLS } }
    case 'tools/call': {
      const nama = typeof params.name === 'string' ? params.name : ''
      const jalankan = Object.prototype.hasOwnProperty.call(JALANKAN_TOOL, nama) ? JALANKAN_TOOL[nama] : null
      if (!jalankan) return rpcError(id, -32602, `Tool tidak dikenal: "${nama}". Tool yang ada: ${TOOLS.map((t) => t.name).join(', ')}.`)
      const args: Baris = params.arguments && typeof params.arguments === 'object' && !Array.isArray(params.arguments) ? params.arguments : {}
      const dikenal = Object.keys((TOOLS.find((t) => t.name === nama) as Baris).inputSchema.properties)
      const asing = Object.keys(args).filter((k) => !dikenal.includes(k))
      try {
        if (asing.length) throw new InputError(`Parameter tidak dikenal: ${asing.join(', ')}. Parameter yang ada: ${dikenal.join(', ') || '(tidak ada)'}.`)
        const hasil = await jalankan(cfg, args)
        return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(hasil, null, 2) }] } }
      } catch (err) {
        // Error tool dikembalikan apa adanya supaya terbaca Claude (dan Ko), bukan disembunyikan.
        if (!(err instanceof InputError)) console.error(`[hosela-hub-mcp] ${nama} gagal:`, pesanError(err))
        return { jsonrpc: '2.0', id, result: { isError: true, content: [{ type: 'text', text: `Gagal menjalankan ${nama}: ${pesanError(err)}` }] } }
      }
    }
    default:
      return rpcError(id, -32601, `Method tidak didukung server baca-saja ini: ${m.method}`)
  }
}

export function createMcpHandler(cfg: HubMcpConfig): (req: Request) => Promise<Response> {
  return async function handle(req: Request): Promise<Response> {
    // 1) Konfigurasi server: gagal tertutup kalau kunci belum dipasang/terlalu pendek.
    if (!cfg.accessKey || cfg.accessKey.length < PANJANG_KUNCI_MINIMUM) {
      return jsonResponse(503, rpcError(null, -32000,
        `Server belum siap: Supabase Secret HOSELA_HUB_MCP_KEY belum dipasang atau kurang dari ${PANJANG_KUNCI_MINIMUM} karakter.`))
    }
    if (!cfg.supabaseUrl || !cfg.serviceKey) {
      return jsonResponse(503, rpcError(null, -32000, 'Server belum siap: SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY tidak tersedia.'))
    }

    // 2) Autentikasi: Authorization: Bearer <kunci>.
    const auth = req.headers.get('authorization') || ''
    const cocok = auth.match(/^Bearer\s+(.+)$/i)
    if (!cocok || !(await kunciCocok(cocok[1].trim(), cfg.accessKey))) {
      return jsonResponse(401, rpcError(null, -32001,
        'Akses ditolak: kunci tidak dikirim atau salah. Kirim header "Authorization: Bearer <kunci>".'))
    }

    // 3) Hanya POST (tanpa aliran SSE, tanpa sesi).
    if (req.method !== 'POST') {
      return jsonResponse(405, rpcError(null, -32000, `Method HTTP ${req.method} tidak didukung. Pakai POST.`), { Allow: 'POST' })
    }

    const teks = await req.text()
    if (new TextEncoder().encode(teks).length > BATAS_BODY_BYTE) {
      return jsonResponse(413, rpcError(null, -32600, 'Permintaan terlalu besar.'))
    }
    let body: unknown
    try {
      body = JSON.parse(teks)
    } catch {
      return jsonResponse(400, rpcError(null, -32700, 'Body bukan JSON yang valid.'))
    }

    if (Array.isArray(body)) {
      if (!body.length) return jsonResponse(400, rpcError(null, -32600, 'Batch kosong.'))
      const jawaban = (await Promise.all(body.map((msg) => prosesPesan(cfg, msg)))).filter((x) => x !== null)
      return jawaban.length ? jsonResponse(200, jawaban) : new Response(null, { status: 202 })
    }
    const jawaban = await prosesPesan(cfg, body)
    return jawaban ? jsonResponse(200, jawaban) : new Response(null, { status: 202 })
  }
}
