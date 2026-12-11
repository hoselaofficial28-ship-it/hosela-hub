import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...headers, 'Content-Type': 'application/json' } })
}

async function removeEmployeePhotos(admin: ReturnType<typeof createClient>, userId: string) {
  const bucket = admin.storage.from('attendance-photos')
  const paths: string[] = []
  const walk = async (prefix: string) => {
    let offset = 0
    while (true) {
      const { data, error } = await bucket.list(prefix, { limit: 1000, offset })
      if (error) throw error
      for (const entry of data || []) {
        const path = `${prefix}/${entry.name}`
        if (entry.id) paths.push(path)
        else await walk(path)
      }
      if (!data || data.length < 1000) break
      offset += data.length
    }
  }
  await walk(userId)
  for (let i = 0; i < paths.length; i += 100) {
    const { error } = await bucket.remove(paths.slice(i, i + 100))
    if (error) throw error
  }
  return paths.length
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers })
  if (req.method !== 'POST') return json({ success: false, msg: 'Gunakan POST' }, 405)
  try {
    const token = req.headers.get('Authorization') || ''
    if (!token) return json({ success: false, msg: 'Harus login' }, 401)
    const url = Deno.env.get('SUPABASE_URL')!
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const caller = createClient(url, anonKey, {
      global: { headers: { Authorization: token } },
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const { data: identity, error: authError } = await caller.auth.getUser()
    if (authError || !identity.user) return json({ success: false, msg: 'Sesi tidak valid' }, 401)
    const { data: owner } = await admin.from('profiles').select('bagian,status').eq('id', identity.user.id).single()
    if (!owner || owner.bagian !== 'Owner' || owner.status !== 'AKTIF')
      return json({ success: false, msg: 'Hanya Owner aktif yang boleh menghapus akun' }, 403)

    const body = await req.json().catch(() => ({}))
    const userId = String(body.userId || '')
    if (!/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(userId) || userId === identity.user.id)
      return json({ success: false, msg: 'Akun yang dipilih tidak valid' }, 400)
    const { data: target } = await admin.from('profiles').select('bagian').eq('id', userId).single()
    if (!target || target.bagian === 'Owner')
      return json({ success: false, msg: 'Akun tidak ditemukan atau dilindungi' }, 403)

    const attempt = () => caller.rpc('hapus_akun_karyawan', { p_user_id: userId })
    let result = await attempt()
    let deletedPhotos = 0
    if (result.error && /storage|objects_owner|owner_id/i.test(result.error.message || '')) {
      deletedPhotos = await removeEmployeePhotos(admin, userId)
      result = await attempt()
    }
    if (result.error) return json({ success: false, msg: result.error.message }, 400)
    if (!result.data || result.data.success !== true)
      return json({ success: false, msg: result.data?.msg || 'Akun belum terhapus' }, 400)
    return json({ ...result.data, photosDeleted: deletedPhotos })
  } catch (error) {
    return json({ success: false, msg: String(error) }, 500)
  }
})
