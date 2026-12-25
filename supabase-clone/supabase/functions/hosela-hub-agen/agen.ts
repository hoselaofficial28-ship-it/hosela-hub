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
// 2. Akses database hanya lewat `db()`: GET ke daftar baca, dan SATU jalur tulis
//    POST ke rpc/agen_putuskan_lembur. Fungsi database itu hanya bisa dipanggil
//    service_role, memeriksa agen masih aktif, alasan wajib, dan menolak bulan
//    yang slipnya sudah terbit.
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
const SERVER_INFO = { name: 'hosela-hub-agen', title: 'Hosela Hub — Agen HRD (tindakan terbatas)', version: '0.2.0' }
const PROTOCOL_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05']
const DEFAULT_PROTOCOL_VERSION = '2025-06-18'
const PANJANG_KUNCI_MINIMUM = 32
const BATAS_BODY_BYTE = 64 * 1024
const BATAS_WAKTU_MS = 15000
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Baca: hanya GET. Tulis: hanya POST ke fungsi yang dibatasi di database.
const SUMBER_BACA = new Set(['overtime_requests', 'profiles', 'attendance_events', 'payroll_runs', 'rpc/get_jadwal_karyawan', 'rules'])
const SUMBER_TULIS = new Set(['rpc/agen_putuskan_lembur'])

const PETUNJUK_SERVER = [
  'Connector tindakan terbatas untuk Agen HRD (Claude) di Hosela Hub.',
  'Saat ini bisa: membaca Peraturan Kantor (teks lengkap), melihat pengajuan lembur yang menunggu, lalu menyetujui atau menolaknya dengan alasan.',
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

const JALANKAN_TOOL: Record<string, (cfg: HubAgenConfig, args: Baris) => Promise<unknown>> = {
  lembur_menunggu: lemburMenunggu,
  putuskan_lembur: putuskanLembur,
  peraturan_kantor: peraturanKantor,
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
