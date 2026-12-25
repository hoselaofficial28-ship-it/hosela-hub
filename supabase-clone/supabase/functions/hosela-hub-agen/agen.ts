// ============================================================================
// Hosela Hub — MCP "Agen HRD (Claude)": connector TINDAKAN TERBATAS.
// ============================================================================
// Terpisah dari connector baca-saja hosela-hub-mcp (keputusan Ko 25 Des 2026):
// kalau kunci salah satu bocor, kerusakannya terbatas.
//
// Modul ini sengaja TANPA import/dependency supaya jalan sama di Supabase Edge
// Functions (Deno) dan di Node 24 untuk test lokal (tests/hosela-hub-agen.test.mjs).
//
// Keamanan:
// 1. Wajib header `Authorization: Bearer <kunci>`; kunci = Supabase Secret
//    `HOSELA_HUB_AGEN_KEY` (BUKAN kunci connector baca-saja). Kunci server
//    kosong/pendek = semua ditolak (gagal tertutup).
// 2. Akses database hanya lewat `db()`: GET ke daftar baca, dan tulis HANYA lewat
//    fungsi database khusus agen (rpc/agen_putuskan_lembur, rpc/agen_simpan_kontrak).
//    Fungsi itu hanya bisa dipanggil service_role, memeriksa agen masih aktif dan
//    punya hak, alasan wajib, dan mencatat semuanya di audit_logs.
// 3. Agen tidak bisa mengubah nominal gaji, menerbitkan slip, atau menghapus data.
// 4. Setiap keputusan dikirim ke Telegram Owner. Kalau Telegram gagal, keputusan
//    tetap tercatat dan kegagalan notifikasi ditampilkan apa adanya.
// ============================================================================

export type HubAgenConfig = {
  /** Kunci rahasia connector agen (Supabase Secret HOSELA_HUB_AGEN_KEY). */
  accessKey: string
  supabaseUrl: string
  /** Otomatis tersedia di Edge Function (SUPABASE_SERVICE_ROLE_KEY). Tidak pernah dikirim ke Claude. */
  serviceKey: string
  /** Bot & chat Telegram Owner (Supabase Secret yang sudah dipakai notifikasi absensi). */
  telegramToken?: string
  telegramChatId?: string
  /** Hanya untuk test. */
  fetchImpl?: (input: string, init: RequestInit) => Promise<Response>
  now?: () => Date
}

type Baris = Record<string, any>

const AGEN_KODE = 'AGEN_HRD'
const SERVER_INFO = { name: 'hosela-hub-agen', title: 'Hosela Hub — Agen HRD (tindakan terbatas)', version: '0.4.0' }
const PROTOCOL_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05']
const DEFAULT_PROTOCOL_VERSION = '2025-06-18'
const PANJANG_KUNCI_MINIMUM = 32
const BATAS_BODY_BYTE = 64 * 1024
const BATAS_WAKTU_MS = 15000
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Baca: hanya GET. Tulis: hanya POST ke fungsi yang dibatasi di database.
const SUMBER_BACA = new Set([
  'overtime_requests', 'profiles', 'attendance_events', 'payroll_runs', 'rpc/get_jadwal_karyawan', 'rules',
  'employee_contracts', 'employee_shift_assignments', 'jobdesks', 'employee_warnings', 'warning_history',
])
const SUMBER_TULIS = new Set(['rpc/agen_putuskan_lembur', 'rpc/agen_simpan_kontrak', 'rpc/agen_beri_teguran'])
// Jaya = akun tes pemilik; sama dengan AKUN_TES di real-backend.js dan hosela-hub-mcp.
const AKUN_TES: Record<string, string> = { '7d1e3f88-1b10-4486-9361-e38211376330': 'Jaya (akun tes pemilik)' }

const PETUNJUK_SERVER = [
  'Connector tindakan terbatas untuk Agen HRD (Claude) di Hosela Hub.',
  'Saat ini bisa: membaca Peraturan Kantor (teks lengkap), melihat pengajuan lembur yang menunggu lalu menyetujui atau menolaknya dengan alasan,',
  'melihat kontrak/masa training karyawan dan kelengkapan akun baru, serta mengisi atau mengubah data kontrak dengan alasan.',
  'Teguran & SP: melihat teguran aktif dan saran tingkat berikutnya, serta memberi teguran sampai tingkat yang disarankan sistem (alasan wajib, tidak bisa dihapus).',
  'Setiap keputusan tercatat atas nama Agen HRD (Claude) dan dikirim ke Telegram Owner.',
  'Tidak bisa mengubah nominal gaji, menerbitkan slip, atau menghapus data. Tanggal/jam memakai WIB.',
].join(' ')

const TOOLS = [
  {
    name: 'lembur_menunggu',
    title: 'Pengajuan lembur yang menunggu',
    description:
      'Daftar pengajuan lembur pulang berstatus MENUNGGU: nama, bagian, tanggal, menit lembur, reward (Rp), ' +
      'jam tap pulang, jadwal pulang shift, dan apakah slip bulan itu sudah terbit (terkunci). Baca saja.',
    inputSchema: {
      type: 'object',
      properties: {
        bulan: { type: 'string', description: 'Filter bulan YYYY-MM. Kosongkan untuk semua bulan.' },
      },
      additionalProperties: false,
    },
    annotations: { title: 'Pengajuan lembur yang menunggu', readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: 'putuskan_lembur',
    title: 'Setujui / tolak lembur',
    description:
      'Menyetujui atau menolak SATU pengajuan lembur atas nama Agen HRD (Claude). Alasan wajib. ' +
      'Disetujui = reward lembur masuk perhitungan gaji, sama seperti bila Owner menyetujui. ' +
      'Ditolak bila slip bulan itu sudah terbit. Keputusan dikirim ke Telegram Owner.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'ID pengajuan dari lembur_menunggu.' },
        keputusan: { type: 'string', enum: ['SETUJUI', 'TOLAK'] },
        alasan: { type: 'string', minLength: 5, maxLength: 500, description: 'Alasan keputusan (wajib, 5–500 huruf).' },
      },
      required: ['id', 'keputusan', 'alasan'],
      additionalProperties: false,
    },
    annotations: { title: 'Setujui / tolak lembur', readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  },
  {
    name: 'peraturan_kantor',
    title: 'Peraturan Kantor (teks lengkap)',
    description:
      'Seluruh pasal Peraturan Kantor yang dibaca karyawan di menu Peraturan Hosela Hub, dikelompokkan per kategori ' +
      'dengan urutan yang sama, plus tautan dokumen resmi bila ada. Baca saja.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { title: 'Peraturan Kantor (teks lengkap)', readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: 'daftar_kontrak',
    title: 'Kontrak & masa training karyawan',
    description:
      'Kontrak/masa training yang berjalan per karyawan aktif: status (TRAINING/KONTRAK), tanggal mulai-selesai, sisa hari, ' +
      'tautan dokumen, jumlah periode, urut paling dekat habis. Dipisah: sudah habis, akan habis dalam N hari (bawaan 14), ' +
      'dan belum ada data. Baca saja.',
    inputSchema: {
      type: 'object',
      properties: { habis_dalam_hari: { type: 'integer', minimum: 1, maximum: 365, description: 'Batas "akan habis" dalam hari (bawaan 14).' } },
      additionalProperties: false,
    },
    annotations: { title: 'Kontrak & masa training karyawan', readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: 'kelengkapan_akun_baru',
    title: 'Kelengkapan akun karyawan baru',
    description:
      'Akun karyawan yang dibuat dalam N hari terakhir (bawaan 30) beserta kelengkapannya: bagian, jabatan, jadwal shift, ' +
      'job desk, gaji sudah diisi atau belum (TANPA nominal), dan kontrak/training. Baca saja.',
    inputSchema: {
      type: 'object',
      properties: { hari: { type: 'integer', minimum: 1, maximum: 180, description: 'Berapa hari ke belakang (bawaan 30).' } },
      additionalProperties: false,
    },
    annotations: { title: 'Kelengkapan akun karyawan baru', readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: 'simpan_kontrak',
    title: 'Isi / ubah data kontrak',
    description:
      'Mengisi periode kontrak/training baru (tanpa id) atau memperbaiki satu periode (dengan id dari daftar_kontrak) atas nama ' +
      'Agen HRD (Claude). Periode lama tidak dihapus. Tidak menyentuh gaji. Alasan wajib; dikirim ke Telegram Owner.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'ID periode yang diperbaiki. Kosongkan untuk menambah periode baru (perpanjangan).' },
        user_id: { type: 'string', description: 'ID karyawan (dari daftar_kontrak).' },
        status: { type: 'string', enum: ['TRAINING', 'KONTRAK'] },
        tanggal_mulai: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$', description: 'YYYY-MM-DD' },
        tanggal_selesai: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$', description: 'YYYY-MM-DD' },
        link: { type: 'string', maxLength: 500, description: 'Tautan file kontrak di Google Drive (https://...). Opsional.' },
        catatan: { type: 'string', maxLength: 500 },
        alasan: { type: 'string', minLength: 5, maxLength: 500 },
      },
      required: ['user_id', 'status', 'tanggal_mulai', 'tanggal_selesai', 'alasan'],
      additionalProperties: false,
    },
    annotations: { title: 'Isi / ubah data kontrak', readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  },
  {
    name: 'daftar_teguran',
    title: 'Daftar teguran & SP',
    description:
      'Teguran lisan/SP manual karyawan: tingkat tertinggi yang masih aktif (6 bulan), saran tingkat berikutnya ' +
      '(lisan → SP1 → SP2 → SP3), riwayat, dan SP otomatis dari keterlambatan 6 bulan terakhir (keterangan saja, tidak ' +
      'dihitung dalam saran). Tanpa user_id: karyawan yang punya teguran aktif. Dengan user_id: rincian satu karyawan. Baca saja.',
    inputSchema: {
      type: 'object',
      properties: {
        user_id: { type: 'string', description: 'ID karyawan (opsional).' },
        hanya_aktif: { type: 'boolean', description: 'Tanpa user_id: true (bawaan) = hanya yang punya teguran aktif; false = semua karyawan.' },
      },
      additionalProperties: false,
    },
    annotations: { title: 'Daftar teguran & SP', readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: 'beri_teguran',
    title: 'Beri teguran / SP',
    description:
      'Memberi teguran lisan atau SP atas nama Agen HRD (Claude). Agen hanya boleh sampai tingkat yang disarankan sistem ' +
      '(lihat daftar_teguran); tingkat lebih tinggi diputuskan Owner/Finance di aplikasi. Alasan wajib; pasal = nomor pasal ' +
      'Peraturan Kantor (lihat peraturan_kantor). Aktif 6 bulan, tidak bisa dihapus, Owner dikabari lewat Telegram.',
    inputSchema: {
      type: 'object',
      properties: {
        user_id: { type: 'string', description: 'ID karyawan (dari daftar_teguran atau daftar_kontrak).' },
        tingkat: { type: 'string', enum: ['LISAN', 'SP1', 'SP2', 'SP3'] },
        tanggal: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$', description: 'YYYY-MM-DD, bawaan hari ini (WIB). Tidak boleh di masa depan.' },
        alasan: { type: 'string', minLength: 5, maxLength: 1000 },
        pasal_no: { type: 'integer', minimum: 1, description: 'Nomor pasal Peraturan Kantor yang dilanggar (opsional).' },
        link: { type: 'string', maxLength: 500, description: 'Tautan surat SP di Google Drive (https://...). Opsional.' },
      },
      required: ['user_id', 'tingkat', 'alasan'],
      additionalProperties: false,
    },
    annotations: { title: 'Beri teguran / SP', readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  },
]

class InputError extends Error {}

function pesanError(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

function jamTeks(value: unknown): string {
  return value ? String(value).substring(0, 5) : ''
}

function escapeHtml(s: unknown): string {
  return String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string)
}

function rupiah(n: unknown): string {
  return 'Rp ' + Math.round(Number(n) || 0).toLocaleString('id-ID')
}

async function sha256(teks: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(teks)))
}

async function kunciCocok(dikirim: string, seharusnya: string): Promise<boolean> {
  const [a, b] = await Promise.all([sha256(dikirim), sha256(seharusnya)])
  let beda = 0
  for (let i = 0; i < a.length; i++) beda |= a[i] ^ b[i]
  return beda === 0
}

// ----------------------------------------------------------------------------
// Akses database: GET untuk SUMBER_BACA, POST hanya untuk SUMBER_TULIS.
// ----------------------------------------------------------------------------
async function db(cfg: HubAgenConfig, method: 'GET' | 'POST', sumber: string, params: Record<string, string>, body?: Baris): Promise<any> {
  const izin = method === 'GET' ? SUMBER_BACA : SUMBER_TULIS
  if (!izin.has(sumber)) throw new Error(`Akses ${method} ke "${sumber}" tidak diizinkan untuk connector agen.`)
  const query = new URLSearchParams(params).toString()
  const dipakai = `${method} ${sumber}${query ? '?' + decodeURIComponent(query) : ''}`
  const url = `${cfg.supabaseUrl.replace(/\/+$/, '')}/rest/v1/${sumber}${query ? '?' + query : ''}`
  const ambil = cfg.fetchImpl ?? ((input: string, init: RequestInit) => fetch(input, init))
  let res: Response
  try {
    res = await ambil(url, {
      method,
      headers: {
        apikey: cfg.serviceKey,
        Authorization: `Bearer ${cfg.serviceKey}`,
        Accept: 'application/json',
        ...(method === 'POST' ? { 'Content-Type': 'application/json' } : {}),
      },
      body: method === 'POST' ? JSON.stringify(body ?? {}) : undefined,
      signal: AbortSignal.timeout(BATAS_WAKTU_MS),
    })
  } catch (err) {
    throw new Error(`Gagal menghubungi database (${dipakai}): ${pesanError(err)}`)
  }
  const teks = await res.text()
  if (!res.ok) {
    let detail = teks.slice(0, 500)
    try {
      const j = JSON.parse(teks)
      detail = [j.message, j.details, j.hint, j.code ? `kode ${j.code}` : ''].filter(Boolean).join(' | ') || detail
    } catch {
      // bukan JSON: tampilkan apa adanya
    }
    throw new Error(`Database menolak ${dipakai} (HTTP ${res.status}): ${detail}`)
  }
  try {
    return teks ? JSON.parse(teks) : null
  } catch {
    throw new Error(`Jawaban database untuk ${dipakai} bukan JSON: ${teks.slice(0, 200)}`)
  }
}

async function kirimTelegram(cfg: HubAgenConfig, pesan: string): Promise<string> {
  if (!cfg.telegramToken || !cfg.telegramChatId) return 'TIDAK TERKIRIM: TELEGRAM_BOT_TOKEN/TELEGRAM_CHAT_ID belum diatur di Supabase.'
  const ambil = cfg.fetchImpl ?? ((input: string, init: RequestInit) => fetch(input, init))
  try {
    const res = await ambil(`https://api.telegram.org/bot${cfg.telegramToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: cfg.telegramChatId, text: pesan, parse_mode: 'HTML' }),
      signal: AbortSignal.timeout(BATAS_WAKTU_MS),
    })
    const j = await res.json().catch(() => ({}))
    if (!res.ok || j?.ok !== true) return `GAGAL: ${j?.description || `Telegram HTTP ${res.status}`}`
    return 'TERKIRIM'
  } catch (err) {
    return `GAGAL: ${pesanError(err)}`
  }
}

// ----------------------------------------------------------------------------
// Tool: lembur_menunggu
// ----------------------------------------------------------------------------
async function lemburMenunggu(cfg: HubAgenConfig, args: Baris) {
  const bulan = args.bulan == null || args.bulan === '' ? '' : String(args.bulan).trim()
  if (bulan && !/^\d{4}-(0[1-9]|1[0-2])$/.test(bulan)) throw new InputError(`bulan harus format YYYY-MM (diterima: "${args.bulan}").`)
  const params: Record<string, string> = {
    select: 'id,user_id,tanggal,menit_lembur,reward,keterangan,created_at',
    status: 'eq.MENUNGGU',
    order: 'tanggal.asc',
  }
  if (bulan) {
    const [y, m] = bulan.split('-').map(Number)
    const akhir = new Date(Date.UTC(y, m, 0)).getUTCDate()
    params.and = `(tanggal.gte.${bulan}-01,tanggal.lte.${bulan}-${String(akhir).padStart(2, '0')})`
  }
  const rows: Baris[] = await db(cfg, 'GET', 'overtime_requests', params)
  if (!rows.length) return { filter_bulan: bulan || 'SEMUA', jumlah: 0, pengajuan: [] }

  const userIds = [...new Set(rows.map((r) => String(r.user_id)))]
  const tanggal = [...new Set(rows.map((r) => String(r.tanggal)))]
  const bulanList = [...new Set(rows.map((r) => String(r.tanggal).slice(0, 7)))]
  const [profil, pulang, slip] = await Promise.all([
    db(cfg, 'GET', 'profiles', { select: 'id,nama,bagian,jabatan', id: `in.(${userIds.join(',')})` }),
    db(cfg, 'GET', 'attendance_events', {
      select: 'user_id,tanggal,jam',
      tipe: 'eq.PULANG',
      status: 'eq.DITERIMA',
      user_id: `in.(${userIds.join(',')})`,
      tanggal: `in.(${tanggal.join(',')})`,
    }),
    db(cfg, 'GET', 'payroll_runs', { select: 'bulan,status', bulan: `in.(${bulanList.join(',')})` }),
  ])
  const jadwal = await Promise.all(
    rows.map((r) => db(cfg, 'GET', 'rpc/get_jadwal_karyawan', { p_user_id: String(r.user_id), p_tanggal: String(r.tanggal) })),
  )
  const profilMap = new Map((profil as Baris[]).map((p) => [String(p.id), p]))
  const terbit = new Set((slip as Baris[]).filter((s) => s.status === 'PUBLISHED').map((s) => String(s.bulan)))
  const pengajuan = rows.map((r, i) => {
    const p = profilMap.get(String(r.user_id)) || {}
    const tapPulang = (pulang as Baris[])
      .filter((e) => String(e.user_id) === String(r.user_id) && String(e.tanggal) === String(r.tanggal))
      .map((e) => jamTeks(e.jam))
      .sort()
      .pop() || null
    const j = (jadwal[i] as Baris[])[0] || null
    return {
      id: r.id,
      nama: p.nama ?? null,
      bagian: p.bagian ?? null,
      tanggal: r.tanggal,
      menit_lembur: r.menit_lembur,
      reward: r.reward,
      keterangan: r.keterangan ?? null,
      jam_tap_pulang: tapPulang,
      shift: j ? j.shift_name : null,
      jadwal_pulang: j ? jamTeks(j.jam_pulang) : null,
      terkunci_slip_terbit: terbit.has(String(r.tanggal).slice(0, 7)),
    }
  })
  return { filter_bulan: bulan || 'SEMUA', jumlah: pengajuan.length, pengajuan }
}

// ----------------------------------------------------------------------------
// Tool: putuskan_lembur (satu-satunya tindakan tulis)
// ----------------------------------------------------------------------------
async function putuskanLembur(cfg: HubAgenConfig, args: Baris) {
  const id = String(args.id ?? '').trim()
  const keputusan = String(args.keputusan ?? '').trim().toUpperCase()
  const alasan = String(args.alasan ?? '').trim()
  if (!UUID.test(id)) throw new InputError(`id harus ID pengajuan dari lembur_menunggu (diterima: "${args.id ?? ''}").`)
  if (keputusan !== 'SETUJUI' && keputusan !== 'TOLAK') throw new InputError(`keputusan harus SETUJUI atau TOLAK (diterima: "${args.keputusan ?? ''}").`)
  if (alasan.length < 5 || alasan.length > 500) throw new InputError(`alasan wajib 5–500 huruf (panjang diterima: ${alasan.length}).`)

  const hasil = await db(cfg, 'POST', 'rpc/agen_putuskan_lembur', {}, {
    p_agent_kode: AGEN_KODE,
    p_id: id,
    p_approve: keputusan === 'SETUJUI',
    p_alasan: alasan,
  })
  if (!hasil || hasil.success !== true) {
    return { keputusan_tercatat: false, status: hasil?.status ?? null, pesan: hasil?.msg ?? 'Database tidak mengirim hasil.' }
  }
  const disetujui = hasil.status === 'DISETUJUI'
  const pesan =
    `<b>${escapeHtml(hasil.agen || 'Agen HRD (Claude)')}</b> ${disetujui ? 'MENYETUJUI' : 'MENOLAK'} lembur\n` +
    `${escapeHtml(hasil.nama || '-')} · ${escapeHtml(hasil.tanggal)} · ${escapeHtml(hasil.menit)} menit` +
    (disetujui ? ` · ${escapeHtml(rupiah(hasil.reward))}` : '') +
    `\nAlasan: ${escapeHtml(alasan)}`
  const notifikasi = await kirimTelegram(cfg, pesan)
  return {
    keputusan_tercatat: true,
    status: hasil.status,
    nama: hasil.nama ?? null,
    tanggal: hasil.tanggal,
    menit_lembur: hasil.menit,
    reward_masuk_gaji: hasil.reward,
    atas_nama: hasil.agen,
    alasan,
    notifikasi_owner: notifikasi,
  }
}

// ----------------------------------------------------------------------------
// Tool: peraturan_kantor (baca saja). Sama dengan menu Peraturan (app.js
// loadPeraturan/terapkanDataPeraturan): urut no_urut, kategori menurut urutan
// muncul pertama, baris kategori "DOKUMEN PERATURAN" = tautan dokumen resmi.
// ----------------------------------------------------------------------------
const KATEGORI_DOKUMEN = 'DOKUMEN PERATURAN'

function waktuWib(iso: unknown): string | null {
  const t = Date.parse(String(iso ?? ''))
  if (!Number.isFinite(t)) return null
  return new Date(t + 7 * 3600 * 1000).toISOString().slice(0, 16).replace('T', ' ') + ' WIB'
}

async function peraturanKantor(cfg: HubAgenConfig, _args: Baris) {
  const rows: Baris[] = await db(cfg, 'GET', 'rules', { select: 'id,no_urut,kategori,isi,updated_at', order: 'no_urut.asc' })
  const urut = rows.slice().sort((a, b) => (Number(a.no_urut) || 0) - (Number(b.no_urut) || 0))
  const dokumen = urut.find((r) => String(r.kategori || '').trim().toUpperCase() === KATEGORI_DOKUMEN) || null
  const pasal = urut.filter((r) => r !== dokumen)
  const kategori: { nama: string; pasal: { no: number; isi: string }[] }[] = []
  for (const r of pasal) {
    const nama = String(r.kategori ?? '').trim() || '(tanpa kategori)'
    let grup = kategori.find((k) => k.nama === nama)
    if (!grup) { grup = { nama, pasal: [] }; kategori.push(grup) }
    grup.pasal.push({ no: Number(r.no_urut), isi: String(r.isi ?? '') })
  }
  const terakhir = rows.map((r) => String(r.updated_at || '')).filter(Boolean).sort().pop() || null
  return {
    jumlah_pasal: pasal.length,
    jumlah_kategori: kategori.length,
    terakhir_diubah: waktuWib(terakhir),
    dokumen_resmi: dokumen ? String(dokumen.isi || '').trim() || null : null,
    kategori,
    keterangan: 'Sama dengan menu Peraturan di Hosela Hub. "no" = nomor urut pasal di aplikasi.',
  }
}

// ----------------------------------------------------------------------------
// Kontrak & akun baru (Agen HRD). Data gaji TIDAK pernah dikirim ke agen: hanya
// "sudah diisi / belum".
// ----------------------------------------------------------------------------
const norm = (v: unknown) => String(v ?? '').trim().toLowerCase()
const PETA_BAGIAN: Record<string, string> = { packing: 'gudang', live: 'live streaming', ecommerce: 'marketplace & ecommerce' }

function hariIniWib(cfg: HubAgenConfig): string {
  const now = cfg.now ? cfg.now() : new Date()
  return new Date(now.getTime() + 7 * 3600 * 1000).toISOString().slice(0, 10)
}
function selisihHari(dari: string, sampai: string): number {
  return Math.round((Date.parse(`${sampai}T00:00:00Z`) - Date.parse(`${dari}T00:00:00Z`)) / 86400000)
}
function tanggalValid(v: unknown): boolean {
  const s = String(v ?? '')
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s
}
function karyawanDipantau(p: Baris): boolean {
  return p.status === 'AKTIF' && !['Owner', 'Finance'].includes(String(p.bagian)) && !AKUN_TES[String(p.id)]
}
// Sama dengan get_my_jobdesk(): jabatan sama, bagian sama atau padanan lama (Packing = Gudang, dst).
function jobdeskUntuk(p: Baris, jobdesks: Baris[]): Baris | null {
  const jab = norm(p.jabatan), bag = norm(p.bagian)
  const kandidat = jobdesks.filter((j) => norm(j.jabatan) === jab && (norm(j.bagian) === bag || bag === (PETA_BAGIAN[norm(j.bagian)] ?? norm(j.bagian))))
  kandidat.sort((a, b) => (norm(a.bagian) === bag ? 0 : 1) - (norm(b.bagian) === bag ? 0 : 1))
  return kandidat[0] || null
}

async function kontrakPerKaryawan(cfg: HubAgenConfig, ids: string[]): Promise<Map<string, Baris[]>> {
  const peta = new Map<string, Baris[]>()
  if (!ids.length) return peta
  const rows: Baris[] = await db(cfg, 'GET', 'employee_contracts', {
    select: 'id,user_id,status,tanggal_mulai,tanggal_selesai,link_dokumen,catatan,sumber,updated_at',
    user_id: `in.(${ids.join(',')})`,
    order: 'tanggal_mulai.desc,created_at.desc',
  })
  for (const r of rows) peta.set(String(r.user_id), [...(peta.get(String(r.user_id)) || []), r])
  return peta
}

async function daftarKontrak(cfg: HubAgenConfig, args: Baris) {
  const batas = args.habis_dalam_hari == null ? 14 : Number(args.habis_dalam_hari)
  if (!Number.isInteger(batas) || batas < 1 || batas > 365) throw new InputError(`habis_dalam_hari harus 1-365 (diterima: "${args.habis_dalam_hari}").`)
  const hariIni = hariIniWib(cfg)
  const profil: Baris[] = (await db(cfg, 'GET', 'profiles', { select: 'id,nama,bagian,jabatan,status', status: 'eq.AKTIF', order: 'nama.asc' })).filter(karyawanDipantau)
  const kontrak = await kontrakPerKaryawan(cfg, profil.map((p) => String(p.id)))
  const semua = profil.map((p) => {
    const periode = kontrak.get(String(p.id)) || []
    const k = periode[0] || null
    const sisa = k ? selisihHari(hariIni, String(k.tanggal_selesai)) : null
    const keadaan = !k ? 'BELUM ADA DATA' : sisa! < 0 ? 'SUDAH HABIS' : sisa! <= batas ? 'AKAN HABIS' : 'BERJALAN'
    return {
      user_id: p.id, nama: p.nama, bagian: p.bagian, jabatan: p.jabatan,
      kontrak_id: k?.id ?? null, status: k?.status ?? null, tanggal_mulai: k?.tanggal_mulai ?? null, tanggal_selesai: k?.tanggal_selesai ?? null,
      sisa_hari: sisa, keadaan, link: k?.link_dokumen ?? null, catatan: k?.catatan ?? null, sumber: k?.sumber ?? null, jumlah_periode: periode.length,
    }
  }).sort((a, b) => (a.sisa_hari ?? Infinity) - (b.sisa_hari ?? Infinity) || String(a.nama).localeCompare(String(b.nama), 'id'))
  return {
    hari_ini: hariIni,
    batas_akan_habis_hari: batas,
    sudah_habis: semua.filter((x) => x.keadaan === 'SUDAH HABIS').map((x) => x.nama),
    akan_habis: semua.filter((x) => x.keadaan === 'AKAN HABIS').map((x) => x.nama),
    belum_ada_data: semua.filter((x) => x.keadaan === 'BELUM ADA DATA').map((x) => x.nama),
    karyawan: semua,
    keterangan: 'Kontrak berjalan = periode dengan tanggal mulai paling baru. sisa_hari dihitung dari hari ini (WIB); minus = sudah lewat. Jaya (akun tes) tidak dihitung.',
  }
}

async function kelengkapanAkunBaru(cfg: HubAgenConfig, args: Baris) {
  const hari = args.hari == null ? 30 : Number(args.hari)
  if (!Number.isInteger(hari) || hari < 1 || hari > 180) throw new InputError(`hari harus 1-180 (diterima: "${args.hari}").`)
  const now = cfg.now ? cfg.now() : new Date()
  const sejak = new Date(now.getTime() - hari * 86400000).toISOString()
  const hariIni = hariIniWib(cfg)
  const profil: Baris[] = (await db(cfg, 'GET', 'profiles', {
    select: 'id,nama,bagian,jabatan,status,gaji_bulanan,created_at', status: 'eq.AKTIF', created_at: `gte.${sejak}`, order: 'created_at.desc',
  })).filter(karyawanDipantau)
  if (!profil.length) return { sejak_hari: hari, jumlah: 0, akun: [] }
  const ids = profil.map((p) => String(p.id))
  const [jadwal, jobdesks, kontrak] = await Promise.all([
    db(cfg, 'GET', 'employee_shift_assignments', { select: 'user_id,shift_name,berlaku_mulai,berlaku_sampai', user_id: `in.(${ids.join(',')})` }),
    db(cfg, 'GET', 'jobdesks', { select: 'bagian,jabatan,link' }),
    kontrakPerKaryawan(cfg, ids),
  ])
  const akun = profil.map((p) => {
    const shift = (jadwal as Baris[]).filter((j) => String(j.user_id) === String(p.id) && (!j.berlaku_sampai || String(j.berlaku_sampai) >= hariIni))
    const jd = jobdeskUntuk(p, jobdesks as Baris[])
    const k = (kontrak.get(String(p.id)) || [])[0] || null
    const cek = {
      // Nama tanda berbeda dari kolom bagian/jabatan supaya tidak menimpa teks aslinya di hasil.
      bagian_diisi: Boolean(String(p.bagian || '').trim()),
      jabatan_diisi: Boolean(String(p.jabatan || '').trim()),
      jadwal_shift: shift.length > 0,
      job_desk: Boolean(jd && /^https?:\/\//i.test(String(jd.link || ''))),
      gaji_diisi: Number(p.gaji_bulanan) > 0,
      kontrak_training: Boolean(k),
    }
    const LABEL: Record<string, string> = { bagian_diisi: 'bagian', jabatan_diisi: 'jabatan', jadwal_shift: 'jadwal shift', job_desk: 'job desk', gaji_diisi: 'gaji (diisi Owner)', kontrak_training: 'data kontrak/training' }
    return {
      user_id: p.id, nama: p.nama, bagian: p.bagian, jabatan: p.jabatan,
      akun_dibuat: new Date(Date.parse(String(p.created_at)) + 7 * 3600 * 1000).toISOString().slice(0, 10),
      ...cek,
      shift: shift[0]?.shift_name ?? null,
      kontrak: k ? `${k.status} ${k.tanggal_mulai} s/d ${k.tanggal_selesai}` : null,
      kurang: Object.entries(cek).filter(([, v]) => !v).map(([n]) => LABEL[n]),
    }
  })
  return { sejak_hari: hari, jumlah: akun.length, akun, keterangan: 'gaji_diisi hanya ya/tidak; nominal gaji tidak pernah dikirim ke agen.' }
}

async function simpanKontrak(cfg: HubAgenConfig, args: Baris) {
  const id = args.id == null || args.id === '' ? null : String(args.id).trim()
  const userId = String(args.user_id ?? '').trim()
  const status = String(args.status ?? '').trim().toUpperCase()
  const mulai = String(args.tanggal_mulai ?? '').trim()
  const selesai = String(args.tanggal_selesai ?? '').trim()
  const link = String(args.link ?? '').trim()
  const catatan = String(args.catatan ?? '').trim()
  const alasan = String(args.alasan ?? '').trim()
  if (id && !UUID.test(id)) throw new InputError(`id harus ID periode dari daftar_kontrak (diterima: "${args.id}").`)
  if (!UUID.test(userId)) throw new InputError(`user_id harus ID karyawan dari daftar_kontrak (diterima: "${args.user_id ?? ''}").`)
  if (status !== 'TRAINING' && status !== 'KONTRAK') throw new InputError(`status harus TRAINING atau KONTRAK (diterima: "${args.status ?? ''}").`)
  if (!tanggalValid(mulai) || !tanggalValid(selesai)) throw new InputError(`tanggal_mulai dan tanggal_selesai harus tanggal YYYY-MM-DD yang valid (diterima: "${mulai}", "${selesai}").`)
  if (selesai < mulai) throw new InputError('tanggal_selesai tidak boleh sebelum tanggal_mulai.')
  if (link && !/^https:\/\//i.test(link)) throw new InputError('link harus diawali https:// (tautan Google Drive).')
  if (alasan.length < 5 || alasan.length > 500) throw new InputError(`alasan wajib 5–500 huruf (panjang diterima: ${alasan.length}).`)

  const hasil = await db(cfg, 'POST', 'rpc/agen_simpan_kontrak', {}, {
    p_agent_kode: AGEN_KODE, p_id: id, p_user_id: userId, p_status: status, p_mulai: mulai, p_selesai: selesai,
    p_link: link || null, p_catatan: catatan || null, p_alasan: alasan,
  })
  if (!hasil || hasil.success !== true) return { tersimpan: false, pesan: hasil?.msg ?? 'Database tidak mengirim hasil.' }
  const pesan =
    `<b>${escapeHtml(hasil.agen || 'Agen HRD (Claude)')}</b> ${hasil.baru ? 'MENAMBAH periode' : 'MENGUBAH'} kontrak\n` +
    `${escapeHtml(hasil.nama || '-')} · ${escapeHtml(status)} ${escapeHtml(mulai)} s/d ${escapeHtml(selesai)}${link ? ' · ada tautan dokumen' : ''}\n` +
    `Alasan: ${escapeHtml(alasan)}`
  const notifikasi = await kirimTelegram(cfg, pesan)
  return {
    tersimpan: true, id: hasil.id, baru: Boolean(hasil.baru), nama: hasil.nama ?? null,
    status, tanggal_mulai: mulai, tanggal_selesai: selesai, ada_tautan: Boolean(link),
    atas_nama: hasil.agen, alasan, notifikasi_owner: notifikasi,
  }
}

// ----------------------------------------------------------------------------
// Teguran & SP (migrasi 080). Saran tingkat sama dengan teguran_tingkat_berikut() di database.
// ----------------------------------------------------------------------------
const TEGURAN_URUT: Record<string, number> = { LISAN: 0, SP1: 1, SP2: 2, SP3: 3 }
const TEGURAN_JENJANG = ['LISAN', 'SP1', 'SP2', 'SP3']
function saranTeguran(aktif: Baris[]): string {
  const max = aktif.reduce((m, w) => Math.max(m, TEGURAN_URUT[String(w.tingkat)] ?? -1), -1)
  return TEGURAN_JENJANG[Math.min(max + 1, 3)]
}

async function daftarTeguran(cfg: HubAgenConfig, args: Baris) {
  const userId = args.user_id == null || args.user_id === '' ? null : String(args.user_id).trim()
  if (userId && !UUID.test(userId)) throw new InputError(`user_id harus ID karyawan (diterima: "${args.user_id}").`)
  if (args.hanya_aktif != null && typeof args.hanya_aktif !== 'boolean') throw new InputError('hanya_aktif harus true atau false.')
  const hanyaAktif = userId ? false : args.hanya_aktif !== false
  const hariIni = hariIniWib(cfg)
  const d = new Date(`${hariIni}T00:00:00Z`)
  d.setUTCMonth(d.getUTCMonth() - 6)
  const sejakBulan = d.toISOString().slice(0, 7)
  const saring = userId ? { user_id: `eq.${userId}` } : {}
  const [profil, teguran, spOtomatis] = await Promise.all([
    db(cfg, 'GET', 'profiles', { select: 'id,nama,bagian,jabatan,status', ...(userId ? { id: `eq.${userId}` } : {}), order: 'nama.asc' }),
    db(cfg, 'GET', 'employee_warnings', {
      select: 'id,user_id,tingkat,tanggal,berlaku_sampai,alasan,pasal_teks,link_dokumen,sumber,dibatalkan_at,alasan_batal',
      ...saring, order: 'tanggal.desc,created_at.desc',
    }),
    db(cfg, 'GET', 'warning_history', { select: 'user_id,bulan,tipe_sp,alasan', bulan: `gte.${sejakBulan}`, ...saring, order: 'bulan.desc' }),
  ])
  const orang = (profil as Baris[]).filter(karyawanDipantau)
  if (userId && !orang.length) return { ditemukan: false, pesan: 'Karyawan tidak ditemukan, tidak aktif, atau bukan karyawan (Owner/Finance/akun tes).' }
  const semua = orang.map((p) => {
    const milik = (teguran as Baris[]).filter((w) => String(w.user_id) === String(p.id))
    const aktif = milik.filter((w) => !w.dibatalkan_at && String(w.berlaku_sampai) >= hariIni)
    const top = aktif.reduce((t: Baris | null, w) => (!t || TEGURAN_URUT[String(w.tingkat)] > TEGURAN_URUT[String(t.tingkat)] ? w : t), null)
    return {
      user_id: p.id, nama: p.nama, bagian: p.bagian, jabatan: p.jabatan,
      teguran_aktif_tertinggi: top?.tingkat ?? null, aktif_sampai: top?.berlaku_sampai ?? null,
      jumlah_aktif: aktif.length, saran_berikutnya: saranTeguran(aktif),
      riwayat: milik.map((w) => ({
        id: w.id, tingkat: w.tingkat, tanggal: w.tanggal, berlaku_sampai: w.berlaku_sampai,
        status: w.dibatalkan_at ? 'DIBATALKAN' : String(w.berlaku_sampai) >= hariIni ? 'AKTIF' : 'SELESAI',
        alasan: w.alasan, pasal: w.pasal_teks ?? null, link: w.link_dokumen ?? null, oleh_agen: w.sumber === 'AGEN',
        alasan_batal: w.alasan_batal ?? null,
      })),
      sp_otomatis_6_bulan: (spOtomatis as Baris[]).filter((h) => String(h.user_id) === String(p.id))
        .map((h) => ({ bulan: h.bulan, tingkat: h.tipe_sp, alasan: h.alasan })),
    }
  })
  const karyawan = hanyaAktif ? semua.filter((k) => k.jumlah_aktif > 0) : semua
  karyawan.sort((a, b) => (TEGURAN_URUT[String(b.teguran_aktif_tertinggi)] ?? -1) - (TEGURAN_URUT[String(a.teguran_aktif_tertinggi)] ?? -1)
    || String(a.nama).localeCompare(String(b.nama)))
  return {
    hari_ini: hariIni, jumlah: karyawan.length, karyawan,
    keterangan: 'Teguran manual aktif 6 bulan. saran_berikutnya = satu di atas teguran aktif tertinggi (lisan → SP1 → SP2 → SP3). ' +
      'sp_otomatis_6_bulan = SP otomatis dari keterlambatan (payroll), hanya keterangan. Agen hanya boleh memberi sampai saran_berikutnya.',
  }
}

async function beriTeguran(cfg: HubAgenConfig, args: Baris) {
  const userId = String(args.user_id ?? '').trim()
  const tingkat = String(args.tingkat ?? '').trim().toUpperCase()
  const hariIni = hariIniWib(cfg)
  const tanggal = args.tanggal == null || args.tanggal === '' ? hariIni : String(args.tanggal).trim()
  const alasan = String(args.alasan ?? '').trim()
  const link = String(args.link ?? '').trim()
  if (!UUID.test(userId)) throw new InputError(`user_id harus ID karyawan dari daftar_teguran (diterima: "${args.user_id ?? ''}").`)
  if (!(tingkat in TEGURAN_URUT)) throw new InputError(`tingkat harus LISAN, SP1, SP2, atau SP3 (diterima: "${args.tingkat ?? ''}").`)
  if (!tanggalValid(tanggal)) throw new InputError(`tanggal harus YYYY-MM-DD yang valid (diterima: "${tanggal}").`)
  if (tanggal > hariIni) throw new InputError(`tanggal tidak boleh di masa depan (hari ini ${hariIni}).`)
  if (alasan.length < 5 || alasan.length > 1000) throw new InputError(`alasan wajib 5–1000 huruf (panjang diterima: ${alasan.length}).`)
  if (link && !/^https:\/\//i.test(link)) throw new InputError('link harus diawali https:// (tautan Google Drive).')
  let ruleId: string | null = null
  if (args.pasal_no != null) {
    const no = Number(args.pasal_no)
    if (!Number.isInteger(no) || no < 1) throw new InputError(`pasal_no harus nomor pasal (diterima: "${args.pasal_no}").`)
    const r: Baris[] = await db(cfg, 'GET', 'rules', { select: 'id,no_urut', no_urut: `eq.${no}` })
    if (!r.length) throw new InputError(`Pasal ${no} tidak ada di Peraturan Kantor (lihat peraturan_kantor).`)
    ruleId = String(r[0].id)
  }
  const hasil = await db(cfg, 'POST', 'rpc/agen_beri_teguran', {}, {
    p_agent_kode: AGEN_KODE, p_user_id: userId, p_tingkat: tingkat, p_tanggal: tanggal, p_alasan: alasan,
    p_rule_id: ruleId, p_link: link || null,
  })
  if (!hasil || hasil.success !== true) return { tersimpan: false, pesan: hasil?.msg ?? 'Database tidak mengirim hasil.' }
  const pesan =
    `<b>${escapeHtml(hasil.agen || 'Agen HRD (Claude)')}</b> MEMBERI ${escapeHtml(tingkat === 'LISAN' ? 'teguran lisan' : tingkat)}\n` +
    `${escapeHtml(hasil.nama || '-')} · ${escapeHtml(tanggal)} · berlaku s/d ${escapeHtml(hasil.berlakuSampai || '-')}${link ? ' · ada tautan surat' : ''}\n` +
    `Alasan: ${escapeHtml(alasan)}` + (hasil.pasal ? `\nPasal: ${escapeHtml(String(hasil.pasal).slice(0, 220))}` : '')
  const notifikasi = await kirimTelegram(cfg, pesan)
  return {
    tersimpan: true, id: hasil.id, nama: hasil.nama ?? null, tingkat, tanggal, berlaku_sampai: hasil.berlakuSampai ?? null,
    pasal: hasil.pasal ?? null, ada_surat: Boolean(link), atas_nama: hasil.agen, alasan, notifikasi_owner: notifikasi,
  }
}

const JALANKAN_TOOL: Record<string, (cfg: HubAgenConfig, args: Baris) => Promise<unknown>> = {
  lembur_menunggu: lemburMenunggu,
  putuskan_lembur: putuskanLembur,
  peraturan_kantor: peraturanKantor,
  daftar_kontrak: daftarKontrak,
  kelengkapan_akun_baru: kelengkapanAkunBaru,
  simpan_kontrak: simpanKontrak,
  daftar_teguran: daftarTeguran,
  beri_teguran: beriTeguran,
}

// ----------------------------------------------------------------------------
// JSON-RPC / MCP (sama dengan hosela-hub-mcp)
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

async function prosesPesan(cfg: HubAgenConfig, msg: unknown): Promise<Baris | null> {
  if (!msg || typeof msg !== 'object' || Array.isArray(msg)) return rpcError(null, -32600, 'Pesan JSON-RPC tidak valid.')
  const m = msg as Baris
  const adaId = Object.prototype.hasOwnProperty.call(m, 'id')
  if (m.jsonrpc !== '2.0' || typeof m.method !== 'string') return rpcError(adaId ? m.id : null, -32600, 'Pesan JSON-RPC tidak valid.')
  if (!adaId) return null // notifikasi: tidak dijawab
  const params = (m.params && typeof m.params === 'object' ? m.params : {}) as Baris
  switch (m.method) {
    case 'initialize': {
      const diminta = String(params.protocolVersion || '')
      return {
        jsonrpc: '2.0',
        id: m.id,
        result: {
          protocolVersion: PROTOCOL_VERSIONS.includes(diminta) ? diminta : DEFAULT_PROTOCOL_VERSION,
          capabilities: { tools: { listChanged: false } },
          serverInfo: SERVER_INFO,
          instructions: PETUNJUK_SERVER,
        },
      }
    }
    case 'ping':
      return { jsonrpc: '2.0', id: m.id, result: {} }
    case 'tools/list':
      return { jsonrpc: '2.0', id: m.id, result: { tools: TOOLS } }
    case 'tools/call': {
      const nama = String(params.name || '')
      const tool = TOOLS.find((t) => t.name === nama)
      if (!tool) return rpcError(m.id, -32602, `Tool tidak dikenal: ${nama}`)
      const args = (params.arguments && typeof params.arguments === 'object' ? params.arguments : {}) as Baris
      const dikenal = new Set(Object.keys(tool.inputSchema.properties))
      const asing = Object.keys(args).filter((k) => !dikenal.has(k))
      try {
        if (asing.length) throw new InputError(`Parameter tidak dikenal: ${asing.join(', ')}`)
        const hasil = await JALANKAN_TOOL[nama](cfg, args)
        return { jsonrpc: '2.0', id: m.id, result: { content: [{ type: 'text', text: JSON.stringify(hasil, null, 2) }], isError: false } }
      } catch (err) {
        console.error(`[hosela-hub-agen] ${nama} gagal: ${pesanError(err)}`)
        return { jsonrpc: '2.0', id: m.id, result: { content: [{ type: 'text', text: pesanError(err) }], isError: true } }
      }
    }
    default:
      return rpcError(m.id, -32601, `Method tidak didukung: ${m.method}`)
  }
}

export function createAgenHandler(cfg: HubAgenConfig): (req: Request) => Promise<Response> {
  return async function handle(req: Request): Promise<Response> {
    const kunciServer = String(cfg.accessKey || '')
    if (kunciServer.length < PANJANG_KUNCI_MINIMUM) {
      return jsonResponse(503, rpcError(null, -32000, 'Server belum siap: secret HOSELA_HUB_AGEN_KEY belum diisi atau terlalu pendek.'))
    }
    const auth = req.headers.get('authorization') || ''
    const cocok = /^bearer\s+/i.test(auth) && (await kunciCocok(auth.replace(/^bearer\s+/i, '').trim(), kunciServer))
    if (!cocok) return jsonResponse(401, rpcError(null, -32001, 'Akses ditolak: kunci connector agen tidak cocok.'), { 'WWW-Authenticate': 'Bearer' })
    if (req.method !== 'POST') return jsonResponse(405, rpcError(null, -32000, 'Gunakan POST.'), { Allow: 'POST' })

    const teks = await req.text()
    if (teks.length > BATAS_BODY_BYTE) return jsonResponse(413, rpcError(null, -32600, 'Pesan terlalu besar.'))
    let pesan: unknown
    try {
      pesan = JSON.parse(teks)
    } catch {
      return jsonResponse(400, rpcError(null, -32700, 'Isi pesan bukan JSON yang valid.'))
    }
    if (Array.isArray(pesan)) {
      const hasil = (await Promise.all(pesan.map((p) => prosesPesan(cfg, p)))).filter(Boolean)
      return hasil.length ? jsonResponse(200, hasil) : new Response(null, { status: 202 })
    }
    const hasil = await prosesPesan(cfg, pesan)
    return hasil ? jsonResponse(200, hasil) : new Response(null, { status: 202 })
  }
}
