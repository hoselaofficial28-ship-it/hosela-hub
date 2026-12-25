// ============================================================================
// notify-teguran: kabari Owner lewat Telegram setiap ada teguran/SP baru (26 Des 2026).
// Dipanggil aplikasi setelah Owner/Finance menyimpan teguran (RPC beri_teguran).
// - Pemanggil wajib login dan bagiannya Owner/Finance (dicek ulang di sini).
// - Pesan dikirim sekali saja per teguran (kolom telegram_terkirim_at).
// - Tautan surat di Drive TIDAK ikut dikirim ke Telegram; hanya keterangan "ada tautan surat".
// Tanpa dependency: hanya fetch, Request, Response.
// ============================================================================

type Cfg = {
  supabaseUrl: string
  serviceKey: string
  telegramToken: string
  telegramChatId: string
  fetchImpl?: typeof fetch
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })
}
const esc = (v: unknown) => String(v ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c] as string))
const samarkan = (t: string) => t.replace(/bot\d+:[A-Za-z0-9_-]+/g, 'bot[DISAMARKAN]').slice(0, 500)
function tgl(iso: unknown) {
  const m = String(iso ?? '').match(/^(\d{4})-(\d{2})-(\d{2})/)
  return m ? `${Number(m[3])} ${BULAN[Number(m[2]) - 1]} ${m[1]}` : '-'
}

export function pesanTeguran(w: Record<string, unknown>, nama: string, jabatan: string, oleh: string) {
  const baris = [
    `<b>Teguran baru · ${esc(w.tingkat === 'LISAN' ? 'Teguran lisan' : w.tingkat)}</b>`,
    `Nama: ${esc(nama)}${jabatan ? ` (${esc(jabatan)})` : ''}`,
    `Tanggal: ${tgl(w.tanggal)} · berlaku s/d ${tgl(w.berlaku_sampai)}`,
    `Alasan: ${esc(w.alasan)}`,
  ]
  if (w.pasal_teks) baris.push(`Pasal: ${esc(String(w.pasal_teks).slice(0, 220))}`)
  baris.push(`Oleh: ${esc(oleh)}${w.link_dokumen ? ' · ada tautan surat' : ''}`)
  return baris.join('\n')
}

export function createNotifyTeguranHandler(cfg: Cfg) {
  const ambil = cfg.fetchImpl ?? ((i: string, init?: RequestInit) => fetch(i, init))
  const base = String(cfg.supabaseUrl || '').replace(/\/+$/, '')
  const kunci = String(cfg.serviceKey || '')
  const kunciHeader = kunci.startsWith('eyJ') ? { apikey: kunci, Authorization: `Bearer ${kunci}` } : { apikey: kunci }

  async function db(path: string, init: RequestInit = {}) {
    const res = await ambil(`${base}/rest/v1/${path}`, {
      ...init,
      headers: { ...kunciHeader, Accept: 'application/json', 'Content-Type': 'application/json', ...(init.headers || {}) },
    })
    const teks = await res.text()
    if (!res.ok) throw new Error(`Database menolak ${init.method || 'GET'} ${path.split('?')[0]} (HTTP ${res.status}): ${teks.slice(0, 300)}`)
    return teks ? JSON.parse(teks) : null
  }

  return async function handle(req: Request): Promise<Response> {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
    if (req.method !== 'POST') return json({ success: false, msg: 'Gunakan POST' }, 405)
    if (!base || !kunci) return json({ success: false, msg: 'Server belum siap: SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY kosong' }, 503)
    if (!cfg.telegramToken || !cfg.telegramChatId) {
      return json({ success: false, msg: 'TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID belum diisi di Supabase Secrets' }, 503)
    }
    const auth = req.headers.get('authorization') || ''
    const token = auth.replace(/^Bearer\s+/i, '').trim()
    if (!token) return json({ success: false, msg: 'Harus login' }, 401)

    try {
      const u = await ambil(`${base}/auth/v1/user`, { headers: { apikey: kunci, Authorization: `Bearer ${token}` } })
      if (!u.ok) return json({ success: false, msg: 'Sesi login tidak valid. Silakan masuk ulang.' }, 401)
      const user = await u.json()
      const pemanggil = (await db(`profiles?select=bagian&id=eq.${encodeURIComponent(user?.id || '')}`)) as Array<{ bagian: string }>
      if (!pemanggil?.length || !['Owner', 'Finance'].includes(pemanggil[0].bagian)) {
        return json({ success: false, msg: 'Hanya Owner dan Finance yang boleh mengirim notifikasi teguran' }, 403)
      }

      const body = await req.json().catch(() => ({}))
      const id = String((body as { id?: unknown })?.id || '').trim()
      if (!UUID.test(id)) return json({ success: false, msg: 'ID teguran tidak valid' }, 400)
      const rows = (await db(
        `employee_warnings?select=id,user_id,tingkat,tanggal,berlaku_sampai,alasan,pasal_teks,link_dokumen,diberi_oleh,diberi_oleh_agen,telegram_terkirim_at,dibatalkan_at&id=eq.${id}`,
      )) as Array<Record<string, unknown>>
      const w = rows?.[0]
      if (!w) return json({ success: false, msg: 'Teguran tidak ditemukan' }, 404)
      if (w.telegram_terkirim_at) return json({ success: true, sudahTerkirim: true })
      if (w.dibatalkan_at) return json({ success: false, msg: 'Teguran ini sudah dibatalkan; notifikasi tidak dikirim' }, 409)

      const ids = [w.user_id, w.diberi_oleh].filter((x) => UUID.test(String(x || ''))).join(',')
      const orang = (await db(`profiles?select=id,nama,jabatan&id=in.(${ids})`)) as Array<{ id: string; nama: string; jabatan: string }>
      const karyawan = orang.find((o) => o.id === w.user_id)
      const pemberi = orang.find((o) => o.id === w.diberi_oleh)
      const teks = pesanTeguran(w, karyawan?.nama || '(tanpa nama)', karyawan?.jabatan || '', pemberi?.nama || 'Owner/Finance')

      const tg = await ambil(`https://api.telegram.org/bot${cfg.telegramToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: cfg.telegramChatId, text: teks, parse_mode: 'HTML', disable_web_page_preview: true }),
      })
      const hasil = await tg.json().catch(() => ({}))
      if (!tg.ok || (hasil as { ok?: boolean })?.ok !== true) {
        return json({ success: false, msg: `Telegram menolak: ${samarkan(String((hasil as { description?: string })?.description || `HTTP ${tg.status}`))}` }, 502)
      }
      await db(`employee_warnings?id=eq.${id}`, { method: 'PATCH', body: JSON.stringify({ telegram_terkirim_at: new Date().toISOString() }), headers: { Prefer: 'return=minimal' } })
      return json({ success: true })
    } catch (err) {
      return json({ success: false, msg: samarkan(err instanceof Error ? err.message : String(err)) }, 500)
    }
  }
}
