// Hosela Hub — MCP server baca saja (custom connector Claude).
// Logika ada di mcp.ts (tanpa dependency, diuji di tests/hosela-hub-mcp.test.mjs).
//
// Secret yang wajib dipasang (Supabase Dashboard → Edge Functions → Secrets):
// - HOSELA_HUB_MCP_KEY : kunci acak minimal 32 karakter. Kunci yang sama diisi
//   di Claude sebagai API key ("Authorization: Bearer"). Jangan ditulis di kode.
// SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY tersedia otomatis di Edge Function
// dan tidak pernah dikirim ke Claude.
import { createMcpHandler } from './mcp.ts'

const handler = createMcpHandler({
  accessKey: Deno.env.get('HOSELA_HUB_MCP_KEY') || '',
  supabaseUrl: Deno.env.get('SUPABASE_URL') || '',
  serviceKey: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '',
})

Deno.serve(handler)
