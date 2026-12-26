// ============================================================================
// Web Push tanpa library tambahan (26 Des 2026).
//   - VAPID (RFC 8292): tanda tangan JWT ES256 supaya layanan push (Google FCM,
//     Apple, Mozilla) tahu pesan berasal dari server Hosela Hub.
//   - Enkripsi isi pesan aes128gcm (RFC 8291): hanya HP penerima yang bisa
//     membaca isi notifikasi.
// Hanya memakai WebCrypto bawaan (ada di Deno/Supabase Edge Function dan di
// Node 24 untuk tes), jadi tidak menambah dependency.
// Diuji dengan contoh resmi RFC 8291 bab 5 di tests/web-push.test.mjs.
// ============================================================================

const enc = new TextEncoder()

export function b64urlKe(bytes: Uint8Array): string {
  let s = ''
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i])
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function b64urlDari(teks: string): Uint8Array {
  const t = String(teks ?? '').trim().replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/')
  const pad = t.length % 4 ? '='.repeat(4 - (t.length % 4)) : ''
  const bin = atob(t + pad)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

function gabung(...bagian: Uint8Array[]): Uint8Array {
  const total = bagian.reduce((n, b) => n + b.length, 0)
  const out = new Uint8Array(total)
  let pos = 0
  for (const b of bagian) {
    out.set(b, pos)
    pos += b.length
  }
  return out
}

async function hmac(kunci: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const k = await crypto.subtle.importKey('raw', kunci, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, data))
}

// Kunci publik P-256 bentuk "uncompressed": 0x04 || x(32) || y(32).
function pecahKunciPublik(publik: string, nama: string): { raw: Uint8Array; x: string; y: string } {
  let raw: Uint8Array
  try {
    raw = b64urlDari(publik)
  } catch {
    throw new Error(`${nama} bukan base64url yang sah`)
  }
  if (raw.length !== 65 || raw[0] !== 4) {
    throw new Error(`${nama} harus 65 byte diawali 0x04 (diterima ${raw.length} byte)`)
  }
  return { raw, x: b64urlKe(raw.slice(1, 33)), y: b64urlKe(raw.slice(33, 65)) }
}

export interface KunciVapid {
  publik: string // base64url, 65 byte
  privat: string // base64url, 32 byte (nilai "d")
}

async function kunciPrivat(publik: string, privatD: string, nama: string, alg: 'ECDSA' | 'ECDH'): Promise<CryptoKey> {
  const p = pecahKunciPublik(publik, nama + ' (publik)')
  const d = String(privatD ?? '').trim()
  if (b64urlDari(d).length !== 32) throw new Error(`${nama} (privat) harus 32 byte`)
  const jwk = { kty: 'EC', crv: 'P-256', x: p.x, y: p.y, d, ext: true }
  return crypto.subtle.importKey('jwk', jwk, { name: alg, namedCurve: 'P-256' }, false, alg === 'ECDSA' ? ['sign'] : ['deriveBits'])
}

// JWT VAPID. Umur dibuat pendek (30 menit) karena Apple dan Google menolak
// token yang terlalu lama berlaku.
export async function buatJwtVapid(
  audience: string,
  subject: string,
  kunci: KunciVapid,
  nowDetik = Math.floor(Date.now() / 1000),
  umurDetik = 30 * 60,
): Promise<string> {
  const header = b64urlKe(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })))
  const klaim = b64urlKe(enc.encode(JSON.stringify({ aud: audience, exp: nowDetik + umurDetik, sub: subject })))
  const isi = header + '.' + klaim
  const k = await kunciPrivat(kunci.publik, kunci.privat, 'Kunci VAPID', 'ECDSA')
  const ttd = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, enc.encode(isi)))
  return isi + '.' + b64urlKe(ttd)
}

export interface OpsiEnkripsi {
  salt?: Uint8Array // hanya untuk tes (contoh RFC); normalnya acak
  kunciServer?: { publik: string; privat: string } // hanya untuk tes; normalnya dibuat baru tiap pesan
  rs?: number
}

// Enkripsi isi notifikasi untuk satu langganan (p256dh + auth dari browser).
export async function enkripsiAes128gcm(isi: Uint8Array, p256dh: string, auth: string, opsi: OpsiEnkripsi = {}): Promise<Uint8Array> {
  const ua = pecahKunciPublik(p256dh, 'Kunci p256dh langganan')
  const rahasiaAuth = b64urlDari(auth)
  if (rahasiaAuth.length !== 16) throw new Error(`Kunci auth langganan harus 16 byte (diterima ${rahasiaAuth.length} byte)`)

  let asPrivat: CryptoKey
  let asPublik: Uint8Array
  if (opsi.kunciServer) {
    asPrivat = await kunciPrivat(opsi.kunciServer.publik, opsi.kunciServer.privat, 'Kunci server', 'ECDH')
    asPublik = b64urlDari(opsi.kunciServer.publik)
  } else {
    const pasangan = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair
    asPrivat = pasangan.privateKey
    asPublik = new Uint8Array(await crypto.subtle.exportKey('raw', pasangan.publicKey))
  }

  const uaKey = await crypto.subtle.importKey('raw', ua.raw, { name: 'ECDH', namedCurve: 'P-256' }, false, [])
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, asPrivat, 256))

  // RFC 8291 bab 3.3-3.4
  const prkKey = await hmac(rahasiaAuth, ecdh)
  const keyInfo = gabung(enc.encode('WebPush: info'), new Uint8Array([0]), ua.raw, asPublik)
  const ikm = await hmac(prkKey, gabung(keyInfo, new Uint8Array([1])))
  const salt = opsi.salt ?? crypto.getRandomValues(new Uint8Array(16))
  const prk = await hmac(salt, ikm)
  const cek = (await hmac(prk, gabung(enc.encode('Content-Encoding: aes128gcm'), new Uint8Array([0, 1])))).slice(0, 16)
  const nonce = (await hmac(prk, gabung(enc.encode('Content-Encoding: nonce'), new Uint8Array([0, 1])))).slice(0, 12)

  // Satu record: isi || 0x02 (penanda record terakhir), tanpa padding tambahan.
  const aesKey = await crypto.subtle.importKey('raw', cek, { name: 'AES-GCM' }, false, ['encrypt'])
  const sandi = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce, tagLength: 128 }, aesKey, gabung(isi, new Uint8Array([2]))),
  )

  const rs = opsi.rs ?? 4096
  const kepala = new Uint8Array(16 + 4 + 1 + asPublik.length)
  kepala.set(salt, 0)
  new DataView(kepala.buffer).setUint32(16, rs)
  kepala[20] = asPublik.length
  kepala.set(asPublik, 21)
  return gabung(kepala, sandi)
}

export interface Langganan {
  endpoint: string
  p256dh: string
  auth: string
}

export interface HasilKirim {
  status: number // 0 = tidak sampai ke layanan push (jaringan)
  ok: boolean
  hapus: boolean // langganan sudah mati (404/410) -> buang dari database
  pesan: string
}

// Kirim satu notifikasi ke satu perangkat.
export async function kirimPush(
  langganan: Langganan,
  isi: unknown,
  vapid: KunciVapid & { subject: string },
  opsi: { ttl?: number; urgency?: 'very-low' | 'low' | 'normal' | 'high'; topic?: string; fetchFn?: typeof fetch; nowDetik?: number } = {},
): Promise<HasilKirim> {
  let url: URL
  try {
    url = new URL(langganan.endpoint)
  } catch {
    return { status: 0, ok: false, hapus: true, pesan: 'Alamat langganan tidak sah' }
  }
  if (url.protocol !== 'https:') return { status: 0, ok: false, hapus: true, pesan: 'Alamat langganan harus https' }

  const badan = await enkripsiAes128gcm(enc.encode(JSON.stringify(isi)), langganan.p256dh, langganan.auth)
  const jwt = await buatJwtVapid(url.origin, vapid.subject, vapid, opsi.nowDetik)
  const headers: Record<string, string> = {
    Authorization: `vapid t=${jwt}, k=${vapid.publik.trim()}`,
    'Content-Encoding': 'aes128gcm',
    'Content-Type': 'application/octet-stream',
    TTL: String(Math.max(0, Math.round(opsi.ttl ?? 3600))),
    Urgency: opsi.urgency ?? 'high',
  }
  // Topic: notifikasi baru dengan topic sama menggantikan yang belum terkirim.
  if (opsi.topic && /^[A-Za-z0-9_-]{1,32}$/.test(opsi.topic)) headers.Topic = opsi.topic

  const f = opsi.fetchFn ?? fetch
  let res: Response
  try {
    res = await f(langganan.endpoint, { method: 'POST', headers, body: badan })
  } catch (e) {
    return { status: 0, ok: false, hapus: false, pesan: 'Gagal menghubungi layanan push: ' + String((e as Error)?.message ?? e) }
  }
  const ok = res.status >= 200 && res.status < 300
  let pesan = ok ? 'Terkirim' : ''
  if (!ok) {
    let teks = ''
    try {
      teks = (await res.text()).slice(0, 300)
    } catch {
      teks = ''
    }
    pesan = `Layanan push menolak (HTTP ${res.status})${teks ? ': ' + teks : ''}`
  }
  return { status: res.status, ok, hapus: res.status === 404 || res.status === 410, pesan }
}

// Buat pasangan kunci VAPID baru (dipakai sekali oleh tools/buat-kunci-push.mjs).
export async function buatKunciVapidBaru(): Promise<KunciVapid> {
  const pasangan = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair
  const publik = new Uint8Array(await crypto.subtle.exportKey('raw', pasangan.publicKey))
  const jwk = (await crypto.subtle.exportKey('jwk', pasangan.privateKey)) as JsonWebKey
  return { publik: b64urlKe(publik), privat: String(jwk.d) }
}
