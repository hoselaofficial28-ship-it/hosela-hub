// ============================================================================
// kirim-push: kirim antrean notifikasi HP (tabel push_outbox) ke perangkat
// karyawan (tabel push_subscriptions). 26 Des 2026.
//
// Dipanggil dengan dua cara:
//   1) Cron tiap menit, header `x-push-secret` = PUSH_CRON_SECRET
//      -> memproses seluruh antrean (pengingat pulang, pengajuan, keputusan).
//   2) Aplikasi (karyawan login) dengan body {"uji": true}
//      -> membuat pesan uji untuk dirinya sendiri lalu langsung dikirim,
//         hasil per perangkat dikembalikan supaya penyebab gagal terlihat.
// Tanpa dependency: fetch + WebCrypto (lihat webpush.ts).
// ============================================================================
import { kirimPush, type HasilKirim, type KunciVapid } from './webpush.ts'

export type KirimPushCfg = {
  supabaseUrl: string
  serviceKey: string
  cronSecret: string
  vapidPublik: string
  vapidPrivat: string
  vapidSubject: string
  fetchImpl?: typeof fetch
  now?: () => number
}

type Baris = Record<string, any>

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-push-secret',
}
const BATAS_PER_PROSES = 200
const MAKS_PERCOBAAN = 3

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })
}

const samarkan = (t: string) =>
  String(t ?? '')
    .replace(/vapid t=[^,\s]+/gi, 'vapid t=[DISAMARKAN]')
    .replace(/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '[TOKEN]')
    .slice(0, 400)

async function sha256(teks: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(teks)))
}

// Bandingkan kunci tanpa bocor lewat lama waktu proses.
async function kunciCocok(dikirim: string, seharusnya: string): Promise<boolean> {
  if (!dikirim || !seharusnya) return false
  const [a, b] = await Promise.all([sha256(dikirim), sha256(seharusnya)])
  let beda = 0
  for (let i = 0; i < a.length; i++) beda |= a[i] ^ b[i]
  return beda === 0
}

// Isi yang diterima service worker (sw.js, event "push").
export function isiNotifikasi(m: Baris): Baris {
  const aksi = Array.isArray(m.aksi) ? m.aksi : []
  return {
    id: m.id,
    judul: String(m.judul ?? 'Hosela Hub').slice(0, 80),
    isi: String(m.isi ?? '').slice(0, 300),
    url: String(m.url || '/'),
    tag: m.tag ? String(m.tag).slice(0, 64) : null,
    tahan: m.jenis === 'PENGINGAT_PULANG_15' || m.jenis === 'PERSETUJUAN',
    aksi: aksi.slice(0, 2).map((a: Baris) => ({
      id: String(a.id ?? '').slice(0, 20),
      judul: String(a.judul ?? '').slice(0, 30),
      url: String(a.url || m.url || '/'),
    })),
  }
}

// Status antrean setelah dicoba ke semua perangkat pemiliknya.
export function statusSetelahKirim(hasil: HasilKirim[], percobaan: number): string {
  if (!hasil.length) return 'TANPA_PERANGKAT'
  if (hasil.some((h) => h.ok)) return 'TERKIRIM'
  const bisaDiulang = hasil.some((h) => !h.hapus && (h.status === 0 || h.status === 429 || h.status >= 500))
  return bisaDiulang && percobaan < MAKS_PERCOBAAN ? 'MENUNGGU' : 'GAGAL'
}

export function createKirimPushHandler(cfg: KirimPushCfg) {
  const ambil = cfg.fetchImpl ?? ((i: string, init?: RequestInit) => fetch(i, init))
  const now = cfg.now ?? (() => Date.now())
  const base = String(cfg.supabaseUrl || '').replace(/\/+$/, '')
  const kunci = String(cfg.serviceKey || '')
  const kunciHeader = kunci.startsWith('eyJ') ? { apikey: kunci, Authorization: `Bearer ${kunci}` } : { apikey: kunci }
  const vapid: KunciVapid & { subject: string } = {
    publik: String(cfg.vapidPublik || '').trim(),
    privat: String(cfg.vapidPrivat || '').trim(),
    subject: String(cfg.vapidSubject || '').trim() || 'https://hosela-hub.vercel.app',
  }

  async function db(path: string, init: RequestInit = {}): Promise<any> {
    const res = await ambil(`${base}/rest/v1/${path}`, {
      ...init,
      headers: { ...kunciHeader, Accept: 'application/json', 'Content-Type': 'application/json', ...(init.headers || {}) },
    })
    const teks = await res.text()
    if (!res.ok) throw new Error(`Database menolak ${init.method || 'GET'} ${path.split('?')[0]} (HTTP ${res.status}): ${teks.slice(0, 300)}`)
    return teks ? JSON.parse(teks) : null
  }

  async function patch(path: string, body: Baris, kembalikan = false): Promise<any> {
    return db(path, { method: 'PATCH', body: JSON.stringify(body), headers: { Prefer: kembalikan ? 'return=representation' : 'return=minimal' } })
  }

  async function prosesAntrean(userId?: string): Promise<Baris> {
    const iso = new Date(now()).toISOString()
    const filterUser = userId ? `&user_id=eq.${userId}` : ''
    const antre: Baris[] = await db(
      `push_outbox?select=id,user_id,jenis,judul,isi,url,tag,aksi,ttl_detik,percobaan,kedaluwarsa_at&status=eq.MENUNGGU${filterUser}&order=created_at.asc&limit=${BATAS_PER_PROSES}`,
    )
    const ringkas = { diproses: 0, terkirim: 0, gagal: 0, tanpaPerangkat: 0, kedaluwarsa: 0, diulang: 0, langgananDihapus: 0, hasil: [] as Baris[] }
    if (!antre.length) return ringkas

    const basi = antre.filter((m) => Date.parse(m.kedaluwarsa_at) <= now())
    if (basi.length) {
      await patch(`push_outbox?id=in.(${basi.map((m) => m.id).join(',')})&status=eq.MENUNGGU`, { status: 'KEDALUWARSA', dikirim_at: iso })
      ringkas.kedaluwarsa = basi.length
    }
    const segar = antre.filter((m) => Date.parse(m.kedaluwarsa_at) > now())
    if (!segar.length) return ringkas

    // Klaim dulu (MENUNGGU -> PROSES) supaya dua proses yang berjalan bersamaan
    // tidak mengirim pesan yang sama dua kali.
    const diklaim: Baris[] = await patch(
      `push_outbox?id=in.(${segar.map((m) => m.id).join(',')})&status=eq.MENUNGGU`,
      { status: 'PROSES' },
      true,
    )
    const klaimSet = new Set(diklaim.map((m) => String(m.id)))
    const pesan = segar.filter((m) => klaimSet.has(String(m.id)))
    if (!pesan.length) return ringkas

    const userIds = [...new Set(pesan.map((m) => String(m.user_id)))]
    const langganan: Baris[] = await db(
      `push_subscriptions?select=id,user_id,endpoint,p256dh,auth,perangkat,gagal_beruntun&user_id=in.(${userIds.join(',')})`,
    )
    const perUser = new Map<string, Baris[]>()
    for (const s of langganan) {
      const k = String(s.user_id)
      if (!perUser.has(k)) perUser.set(k, [])
      perUser.get(k)!.push(s)
    }

    const subDihapus = new Set<string>()
    const subBerhasil = new Set<string>()
    const subGagal = new Map<string, { sub: Baris; pesan: string }>()

    for (const m of pesan) {
      ringkas.diproses++
      const subs = (perUser.get(String(m.user_id)) || []).filter((s) => !subDihapus.has(String(s.id)))
      const isi = isiNotifikasi(m)
      const topic = m.tag ? String(m.tag).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32) : undefined
      const hasil: HasilKirim[] = []
      const rincian: Baris[] = []
      for (const s of subs) {
        let h: HasilKirim
        try {
          h = await kirimPush({ endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth }, isi, vapid, {
            ttl: Number(m.ttl_detik) || 3600,
            urgency: 'high',
            topic,
            fetchFn: ambil as typeof fetch,
            nowDetik: Math.floor(now() / 1000),
          })
        } catch (e) {
          // Kunci langganan rusak (p256dh/auth) -> tidak mungkin terkirim, buang.
          h = { status: 0, ok: false, hapus: true, pesan: 'Data langganan rusak: ' + String((e as Error)?.message ?? e) }
        }
        hasil.push(h)
        rincian.push({ perangkat: s.perangkat || 'lain', ok: h.ok, status: h.status, pesan: samarkan(h.pesan) })
        if (h.ok) subBerhasil.add(String(s.id))
        else if (h.hapus) subDihapus.add(String(s.id))
        else subGagal.set(String(s.id), { sub: s, pesan: samarkan(h.pesan) })
      }
      const percobaan = (Number(m.percobaan) || 0) + 1
      const status = statusSetelahKirim(hasil, percobaan)
      if (status === 'TERKIRIM') ringkas.terkirim++
      else if (status === 'TANPA_PERANGKAT') ringkas.tanpaPerangkat++
      else if (status === 'MENUNGGU') ringkas.diulang++
      else ringkas.gagal++
      await patch(`push_outbox?id=eq.${m.id}`, {
        status,
        percobaan,
        hasil: rincian,
        dikirim_at: status === 'MENUNGGU' ? null : iso,
      })
      ringkas.hasil.push({ id: m.id, jenis: m.jenis, status, perangkat: rincian })
    }

    if (subDihapus.size) {
      await db(`push_subscriptions?id=in.(${[...subDihapus].join(',')})`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } })
      ringkas.langgananDihapus = subDihapus.size
    }
    if (subBerhasil.size) {
      await patch(`push_subscriptions?id=in.(${[...subBerhasil].join(',')})`, { terakhir_berhasil: iso, gagal_beruntun: 0, error_terakhir: null })
    }
    for (const [id, g] of subGagal) {
      if (subBerhasil.has(id) || subDihapus.has(id)) continue
      await patch(`push_subscriptions?id=eq.${id}`, {
        terakhir_gagal: iso,
        gagal_beruntun: (Number(g.sub.gagal_beruntun) || 0) + 1,
        error_terakhir: g.pesan,
      })
    }
    return ringkas
  }

  return async function handle(req: Request): Promise<Response> {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
    if (req.method !== 'POST') return json({ success: false, msg: 'Gunakan POST' }, 405)
    const kurang = [
      !base && 'SUPABASE_URL',
      !kunci && 'SUPABASE_SERVICE_ROLE_KEY',
      !vapid.publik && 'WEB_PUSH_VAPID_PUBLIC',
      !vapid.privat && 'WEB_PUSH_VAPID_PRIVATE',
    ].filter(Boolean)
    if (kurang.length) return json({ success: false, msg: `Server notifikasi belum siap: secret ${kurang.join(', ')} belum diisi` }, 503)

    try {
      const rahasia = req.headers.get('x-push-secret') || ''
      if (rahasia) {
        if (!(await kunciCocok(rahasia, cfg.cronSecret))) return json({ success: false, msg: 'Kunci cron salah' }, 401)
        return json({ success: true, mode: 'cron', ...(await prosesAntrean()) })
      }

      const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim()
      if (!token) return json({ success: false, msg: 'Harus login' }, 401)
      const u = await ambil(`${base}/auth/v1/user`, { headers: { apikey: kunci, Authorization: `Bearer ${token}` } })
      if (!u.ok) return json({ success: false, msg: 'Sesi login tidak valid. Silakan masuk ulang.' }, 401)
      const user = await u.json()
      const userId = String(user?.id || '')
      const profil: Baris[] = await db(`profiles?select=id,nama,status&id=eq.${encodeURIComponent(userId)}`)
      if (!profil.length || profil[0].status !== 'AKTIF') return json({ success: false, msg: 'Akun tidak aktif' }, 403)

      const body = await req.json().catch(() => ({}))
      if ((body as Baris)?.uji !== true) return json({ success: false, msg: 'Permintaan tidak dikenal' }, 400)

      const perangkat: Baris[] = await db(`push_subscriptions?select=id&user_id=eq.${userId}`)
      if (!perangkat.length) {
        return json({ success: false, perangkat: 0, msg: 'Belum ada HP yang terdaftar untuk notifikasi. Tekan "Nyalakan notifikasi" dulu.' })
      }
      // Batasi uji: maksimal 1 per menit per akun.
      const semenit = new Date(now() - 60 * 1000).toISOString()
      const baru: Baris[] = await db(`push_outbox?select=id&user_id=eq.${userId}&jenis=eq.UJI&created_at=gte.${semenit}`)
      if (baru.length) return json({ success: false, msg: 'Tunggu 1 menit sebelum mengirim uji lagi.' }, 429)

      const jam = new Date(now() + 7 * 3600 * 1000).toISOString().slice(11, 16)
      await db('push_outbox', {
        method: 'POST',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({
          user_id: userId,
          jenis: 'UJI',
          judul: 'Notifikasi Hosela Hub aktif',
          isi: `Uji notifikasi berhasil (${jam} WIB). Pengingat tap pulang akan muncul seperti ini.`,
          url: '/?goto=notifikasi',
          tag: 'uji-notifikasi',
          ttl_detik: 600,
          kedaluwarsa_at: new Date(now() + 10 * 60 * 1000).toISOString(),
        }),
      })
      const r = await prosesAntrean(userId)
      const uji = (r.hasil as Baris[]).find((h) => h.jenis === 'UJI')
      const rincian: Baris[] = uji?.perangkat || []
      const ok = rincian.filter((x) => x.ok).length
      return json({
        success: ok > 0,
        perangkat: rincian.length,
        terkirim: ok,
        hasil: rincian,
        msg: ok > 0
          ? `Notifikasi uji terkirim ke ${ok} dari ${rincian.length} perangkat.`
          : `Notifikasi uji gagal: ${rincian.map((x) => x.pesan).join(' | ') || 'tidak ada perangkat'}`,
      })
    } catch (err) {
      return json({ success: false, msg: samarkan(err instanceof Error ? err.message : String(err)) }, 500)
    }
  }
}
