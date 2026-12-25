// ============================================================================
// Relay notifikasi agen -> Telegram Ko (25 Des 2026).
// ============================================================================
// MCP agen keuangan (Profit, Finance, Gudang) masing-masing di project sendiri.
// Supaya token bot Telegram tetap di SATU tempat (Supabase Hosela Hub), MCP itu
// mengirim kabar perubahan lewat relay ini:
// - Wajib `Authorization: Bearer <kunci sumber>`; tiap sumber punya kunci sendiri
//   (>= 32 karakter). Label pengirim ditentukan oleh KUNCI, bukan isi pesan,
//   jadi satu MCP tidak bisa menyamar sebagai MCP lain.
// - Memakai bot Telegram KHUSUS KEUANGAN (TELEGRAM_BOT_TOKEN_KEUANGAN), terpisah dari
//   bot absensi Hosela Hub (keputusan Ko 25 Des 2026: notifikasi jangan dicampur).
// - Hanya mengirim teks ke chat Ko (TELEGRAM_CHAT_ID). Tidak menyentuh database.
// - {"cek": true} = uji kesiapan tanpa mengirim pesan (Telegram getChat); dipakai MCP
//   sebelum mengubah data, supaya tidak ada perubahan yang tidak dikabarkan.
// - Isi pesan di-escape (tidak bisa menyisipkan format/link HTML), pratinjau link mati.
// Tanpa dependency: dites langsung di Node (tests/notif-agen-ko.test.mjs).
// ============================================================================

export const SUMBER = {
  profit: 'Agen Keuangan (Claude) · Profit Dashboard',
  finance: 'Agen Keuangan (Claude) · Hosela Finance',
  gudang: 'Agen Keuangan (Claude) · Hosela Warehouse',
} as const

type Sumber = keyof typeof SUMBER

export interface RelayConfig {
  keys: Partial<Record<Sumber, string>>
  telegramToken: string
  telegramChatId: string
  fetchImpl?: (input: string, init?: RequestInit) => Promise<Response>
}

const PANJANG_KUNCI_MINIMUM = 32
const BATAS_BODY_BYTE = 8 * 1024
const BATAS_PESAN = 3500
const BATAS_WAKTU_MS = 15000

function json(status: number, body: unknown, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra },
  })
}

function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as Record<string, string>)[c])
}

const samarkan = (teks: string) => teks.replace(/bot\d+:[A-Za-z0-9_-]+/g, 'bot[DISAMARKAN]').slice(0, 300)

async function sha256(teks: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(teks)))
}

async function kunciCocok(dikirim: string, seharusnya: string): Promise<boolean> {
  const [a, b] = await Promise.all([sha256(dikirim), sha256(seharusnya)])
  let beda = 0
  for (let i = 0; i < a.length; i++) beda |= a[i] ^ b[i]
  return beda === 0
}

// Petunjuk singkat untuk penyebab yang paling sering, ditempel di belakang pesan asli Telegram.
function petunjuk(deskripsi: unknown): string {
  const d = String(deskripsi || '')
  if (/unauthorized/i.test(d)) return ' (token bot keuangan salah atau sudah dicabut di BotFather)'
  if (/chat not found|can't initiate|bot was blocked/i.test(d)) return ' (buka bot keuangan di Telegram lalu tekan Start, atau TELEGRAM_CHAT_ID salah)'
  return ''
}

async function cekSiap(cfg: RelayConfig, ambil: (input: string, init?: RequestInit) => Promise<Response>, sumber: Sumber): Promise<Response> {
  try {
    const res = await ambil(`https://api.telegram.org/bot${cfg.telegramToken}/getChat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: cfg.telegramChatId }),
      signal: AbortSignal.timeout(BATAS_WAKTU_MS),
    })
    const j = await res.json().catch(() => ({})) as { ok?: boolean; description?: string }
    if (!res.ok || j?.ok !== true) {
      const sebab = samarkan(j?.description || `Telegram HTTP ${res.status}`) + petunjuk(j?.description)
      return json(502, { ok: false, error: `Telegram: ${sebab}` })
    }
    return json(200, { ok: true, sumber, siap: true })
  } catch (err) {
    return json(502, { ok: false, error: `Gagal menghubungi Telegram: ${samarkan(err instanceof Error ? err.message : String(err))}` })
  }
}

export function createRelayHandler(cfg: RelayConfig) {
  const sumberAktif = (Object.keys(SUMBER) as Sumber[])
    .filter((s) => String(cfg.keys[s] || '').length >= PANJANG_KUNCI_MINIMUM)

  return async function handle(req: Request): Promise<Response> {
    if (!sumberAktif.length) {
      return json(503, { ok: false, error: 'Relay belum siap: belum ada kunci sumber (NOTIF_AGEN_KEY_*) yang diisi.' })
    }
    if (!cfg.telegramToken || !cfg.telegramChatId) {
      return json(503, { ok: false, error: 'Relay belum siap: TELEGRAM_BOT_TOKEN_KEUANGAN (bot Telegram khusus keuangan) atau TELEGRAM_CHAT_ID belum diisi di Supabase.' })
    }
    const auth = req.headers.get('authorization') || ''
    const dikirim = /^bearer\s+/i.test(auth) ? auth.replace(/^bearer\s+/i, '').trim() : ''
    let sumber: Sumber | null = null
    for (const s of sumberAktif) {
      // Semua kunci dibandingkan (tanpa berhenti di tengah) supaya waktu jawab tidak membocorkan apa pun.
      if (dikirim && (await kunciCocok(dikirim, String(cfg.keys[s])))) sumber = sumber ?? s
    }
    if (!sumber) return json(401, { ok: false, error: 'Akses ditolak: kunci tidak cocok.' }, { 'WWW-Authenticate': 'Bearer' })
    if (req.method !== 'POST') return json(405, { ok: false, error: 'Gunakan POST.' }, { Allow: 'POST' })

    const teks = await req.text()
    if (teks.length > BATAS_BODY_BYTE) return json(413, { ok: false, error: 'Pesan terlalu besar.' })
    let body: Record<string, unknown>
    try {
      body = JSON.parse(teks)
    } catch {
      return json(400, { ok: false, error: 'Isi pesan bukan JSON yang valid.' })
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) return json(400, { ok: false, error: 'Isi pesan harus objek JSON {"pesan": "..."}.' })
    const asing = Object.keys(body).filter((k) => k !== 'pesan' && k !== 'cek')
    if (asing.length) return json(400, { ok: false, error: `Kolom tidak dikenal: ${asing.join(', ')}` })
    const ambil = cfg.fetchImpl ?? ((input: string, init?: RequestInit) => fetch(input, init))
    if ('cek' in body) {
      if (body.cek !== true || 'pesan' in body) return json(400, { ok: false, error: 'Uji kesiapan: kirim {"cek": true} saja.' })
      return cekSiap(cfg, ambil, sumber)
    }
    const pesan = String(body.pesan ?? '').trim()
    if (!pesan) return json(400, { ok: false, error: 'pesan wajib diisi.' })
    if (pesan.length > BATAS_PESAN) return json(400, { ok: false, error: `pesan maksimal ${BATAS_PESAN} huruf (diterima ${pesan.length}).` })

    try {
      const res = await ambil(`https://api.telegram.org/bot${cfg.telegramToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: cfg.telegramChatId,
          text: `<b>${escapeHtml(SUMBER[sumber])}</b>\n${escapeHtml(pesan)}`,
          parse_mode: 'HTML',
          link_preview_options: { is_disabled: true },
        }),
        signal: AbortSignal.timeout(BATAS_WAKTU_MS),
      })
      const j = await res.json().catch(() => ({})) as { ok?: boolean; description?: string }
      if (!res.ok || j?.ok !== true) {
        const sebab = samarkan(j?.description || `Telegram HTTP ${res.status}`) + petunjuk(j?.description)
        console.error(`[notif-agen-ko] ${sumber}: Telegram menolak: ${sebab}`)
        return json(502, { ok: false, error: `Telegram: ${sebab}` })
      }
      return json(200, { ok: true, sumber })
    } catch (err) {
      const sebab = samarkan(err instanceof Error ? err.message : String(err))
      console.error(`[notif-agen-ko] ${sumber}: gagal menghubungi Telegram: ${sebab}`)
      return json(502, { ok: false, error: `Gagal menghubungi Telegram: ${sebab}` })
    }
  }
}
