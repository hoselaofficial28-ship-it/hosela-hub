// Tes Teguran & SP (26 Des 2026): layar Owner/Finance, "Teguran saya" karyawan, migrasi 080,
// dan fungsi notify-teguran. Tanpa browser dan tanpa jaringan.
// Jalankan: node tests/teguran.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createNotifyTeguranHandler, pesanTeguran } from '../supabase/functions/notify-teguran/teguran.ts';

const j = (x) => JSON.parse(JSON.stringify(x));

// ---------------------------------------------------------------- layar (vm + DOM palsu)
const src = fs.readFileSync(new URL('../app/js/teguran.js', import.meta.url), 'utf8');
const el = {};
const elemen = (id) => el[id] || (el[id] = { id, innerHTML: '', textContent: '', value: '', hidden: true, disabled: false, scrollIntoView() {}, selectedOptions: [] });
const panggilan = [];
let jawab = {};
const toast = [];
let jawabPrompt = null;
const ctx = {
  console, Date, Math, String, Number, JSON, Array, RegExp,
  document: { getElementById: elemen },
  gasCall: (aksi, args, ok) => { panggilan.push([aksi, args]); ok(typeof jawab[aksi] === 'function' ? jawab[aksi](args) : jawab[aksi]); },
  showToast: (m) => toast.push(m),
};
ctx.window = ctx;
ctx.window.prompt = () => jawabPrompt;
vm.createContext(ctx);
vm.runInContext(src, ctx);

assert.equal(ctx.teguranTanggal('2026-12-05'), '5 Des 2026');
assert.equal(j(ctx.teguranAktifTertinggi([
  { tingkat: 'SP2', aktif: false }, { tingkat: 'SP1', aktif: true }, { tingkat: 'SP3', aktif: true, dibatalkan: true }, { tingkat: 'LISAN', aktif: true },
])).tingkat, 'SP1', 'tertinggi di antara yang aktif & tidak dibatalkan');
assert.equal(ctx.teguranAktifTertinggi([]), null);

const v = (o) => ctx.teguranValidasiForm(Object.assign({ userId: 'u1', tingkat: 'SP1', tanggal: '2026-12-26', alasan: 'Salah kirim paket', link: '' }, o), '2026-12-26');
assert.equal(v({}), '');
assert.match(v({ userId: '' }), /Pilih karyawan/);
assert.match(v({ tingkat: 'SP4' }), /Pilih tingkat/);
assert.match(v({ tanggal: '2026-12-27' }), /masa depan/);
assert.match(v({ alasan: 'ok' }), /minimal 5 huruf/);
assert.match(v({ link: 'drive.google.com/x' }), /https:\/\//);

const DATA = {
  hariIni: '2026-12-26',
  pasal: [{ id: 'p31', no: 31, kategori: 'Barang & Gudang', ringkas: 'Kesalahan kirim dicatat.' }],
  karyawan: [
    { userId: 'u1', nama: 'Dimas <b>', bagian: 'Packing', jabatan: 'Admin Packing 2', saranBerikut: 'SP2',
      riwayat: [
        { id: 'w1', tingkat: 'SP1', tanggal: '2026-11-16', berlakuSampai: '2027-05-15', aktif: true, alasan: 'Salah kirim <3x>', pasal: 'Pasal 31', link: 'https://drive.google.com/file/d/sp1', sumber: 'MANUAL', oleh: 'Sanjaya', dibatalkan: false },
        { id: 'w0', tingkat: 'LISAN', tanggal: '2026-09-27', berlakuSampai: '2027-03-26', aktif: true, alasan: 'Checklist kosong', pasal: null, link: null, sumber: 'AGEN', oleh: 'Agen HRD (Claude)', dibatalkan: false },
      ],
      spOtomatis: [{ bulan: '2026-11', tingkat: 'SP1', alasan: 'Telat 4x' }] },
    { userId: 'u2', nama: 'Rina', bagian: 'Live', jabatan: 'Host Live', saranBerikut: 'LISAN', riwayat: [], spOtomatis: [] },
  ],
};
jawab.getTeguran = { success: true, data: DATA };
ctx.loadTeguran();
const list = elemen('teguran-list').innerHTML;
assert.match(list, /1 dari 2 karyawan punya teguran aktif/);
assert.match(list, /Dimas &lt;b&gt;/, 'nama di-escape');
assert.doesNotMatch(list, /Dimas <b>/);
assert.match(list, /Saran berikutnya: <b>SP2<\/b>/);
assert.match(list, /SP otomatis \(telat\) 6 bln: SP1 2026-11/);
assert.match(list, /Salah kirim &lt;3x&gt;/);
assert.match(list, /href="https:\/\/drive\.google\.com\/file\/d\/sp1" target="_blank" rel="noopener noreferrer"/);
assert.match(list, /Oleh Agen HRD \(Claude\)</, 'label agen tidak dobel');
assert.match(list, /Tidak ada teguran aktif/);
// Tabel ringkas Status saat ini: tingkat aktif, berakhir, SP otomatis terbaru (6 bulan)
const tabel = list.slice(list.indexOf('<section class=\"teguran-status\">'), list.indexOf('</section>'));
assert.match(tabel, /Status saat ini/);
assert.match(tabel, /<tr class=\"teguran-status-aktif\"><td>Dimas &lt;b&gt;<\/td><td><span class=\"teguran-badge teguran-sp1 teguran-badge-kecil\">SP1<\/span><\/td><td>15 Mei 2027<\/td><td><span class=\"teguran-badge teguran-sp1 teguran-badge-kecil\">SP1<\/span> Nov 2026<\/td><\/tr>/);
assert.match(tabel, /<tr><td>Rina<\/td><td><span class=\"teguran-status-kosong\">—<\/span><\/td>/, 'karyawan tanpa teguran tetap tampil');
assert.ok(list.indexOf('Status saat ini') < list.indexOf('teguran-row'), 'tabel status di atas daftar kartu');

// Form: saran mengikuti karyawan, simpan → beri_teguran lalu notifikasi Telegram
ctx.bukaFormTeguran('u1');
elemen('teguran-karyawan').value = 'u1';
ctx.teguranGantiKaryawan();
assert.equal(elemen('teguran-form').hidden, false);
assert.equal(elemen('teguran-tingkat').value, 'SP2');
assert.match(elemen('teguran-saran').textContent, /Saran sistem: SP2 \(masih ada SP1 aktif s\/d 15 Mei 2027\)/);
assert.match(elemen('teguran-pasal').innerHTML, /<option value="p31">Pasal 31 · Barang &amp; Gudang · Kesalahan kirim dicatat\.<\/option>/);
elemen('teguran-tanggal').value = '2026-12-26';
elemen('teguran-alasan').value = '  Tidak cek ulang resi  ';
elemen('teguran-pasal').value = 'p31';
elemen('teguran-link').value = '';
jawab.beriTeguran = { success: true, id: 'w9', nama: 'Dimas', tingkat: 'SP2', berlakuSampai: '2027-06-25' };
jawab.notifyTeguranTelegram = { success: false, msg: 'TELEGRAM_CHAT_ID salah' };
ctx.simpanFormTeguran();
assert.deepEqual(j(panggilan.find((p) => p[0] === 'beriTeguran')[1]), ['u1', 'SP2', '2026-12-26', 'Tidak cek ulang resi', 'p31', null]);
assert.deepEqual(j(panggilan.find((p) => p[0] === 'notifyTeguranTelegram')[1]), ['w9']);
assert.deepEqual(toast.slice(0, 2), ['SP2 untuk Dimas tersimpan', 'Teguran tersimpan, tapi notifikasi Telegram gagal: TELEGRAM_CHAT_ID salah'],
  'gagal Telegram ditampilkan dengan sebab aslinya, teguran tetap tersimpan');

// Server menolak: pesan asli tampil di form
ctx.bukaFormTeguran('u2');
elemen('teguran-karyawan').value = 'u2';
elemen('teguran-alasan').value = 'Terlambat mulai live';
jawab.beriTeguran = { success: false, msg: 'Akses ditolak: hanya Owner dan Finance yang boleh memberi teguran' };
ctx.simpanFormTeguran();
assert.equal(elemen('teguran-form-error').textContent, 'Gagal menyimpan: Akses ditolak: hanya Owner dan Finance yang boleh memberi teguran');

// Batalkan: alasan wajib, batal = tidak terjadi apa-apa
const nBatal = panggilan.filter((p) => p[0] === 'batalTeguran').length;
jawabPrompt = null; ctx.batalkanTeguran('w1');
jawabPrompt = 'ok'; ctx.batalkanTeguran('w1');
assert.equal(panggilan.filter((p) => p[0] === 'batalTeguran').length, nBatal, 'prompt dibatalkan / alasan pendek tidak dikirim');
jawabPrompt = 'Salah pilih karyawan';
jawab.batalTeguran = { success: true };
ctx.batalkanTeguran('w1');
assert.deepEqual(j(panggilan.filter((p) => p[0] === 'batalTeguran').at(-1)[1]), ['w1', 'Salah pilih karyawan']);

// Karyawan: hanya miliknya; Owner/Finance tidak memuat "Teguran saya"
ctx.currentUser = { id: 'u1', bagian: 'Packing' };
jawab.getTeguranSaya = { success: true, data: [{ tingkat: 'SP1', tanggal: '2026-11-16', berlakuSampai: '2027-05-15', aktif: true, alasan: 'Salah kirim', pasal: 'Pasal 31', link: null }] };
ctx.loadTeguranSaya();
assert.match(elemen('teguran-saya').innerHTML, /Teguran saya[\s\S]*SP1[\s\S]*aktif s\/d 15 Mei 2027[\s\S]*Salah kirim/);
assert.doesNotMatch(elemen('teguran-saya').innerHTML, /Oleh|Sanjaya|Batalkan/, 'karyawan tidak melihat pemberi/tombol admin');
jawab.getTeguranSaya = { success: true, data: [] };
ctx.loadTeguranSaya();
assert.match(elemen('teguran-saya').innerHTML, /Tidak ada teguran\./);
const nSaya = panggilan.filter((p) => p[0] === 'getTeguranSaya').length;
ctx.currentUser = { id: 'o', bagian: 'Owner' };
ctx.loadTeguranSaya();
assert.equal(panggilan.filter((p) => p[0] === 'getTeguranSaya').length, nSaya);
assert.equal(elemen('teguran-saya').innerHTML, '');

// ---------------------------------------------------------------- sambungan aplikasi
const app = fs.readFileSync(new URL('../app/js/app.js', import.meta.url), 'utf8');
const html = fs.readFileSync(new URL('../app/index.html', import.meta.url), 'utf8');
const rb = fs.readFileSync(new URL('../app/js/real-backend.js', import.meta.url), 'utf8');
const sw = fs.readFileSync(new URL('../app/sw.js', import.meta.url), 'utf8');
assert.equal((app.match(/menus\.push\(\{id:'s-teguran'/g) || []).length, 2, 'menu hanya di blok Finance dan Owner');
assert.match(app, /if \(id === 's-teguran'\) loadTeguran\(\);/);
assert.match(app, /if \(id === 's-catatan-kehadiran' && typeof loadTeguranSaya === 'function'\) loadTeguranSaya\(\);/);
assert.match(html, /<div class="screen" id="s-teguran">/);
assert.match(html, /<div id="teguran-saya"><\/div>/);
assert.match(html, /<script src="js\/teguran\.js\?v=/);
for (const [aksi, rpc] of [['getTeguran', "rpc('get_teguran')"], ['beriTeguran', "rpc('beri_teguran'"], ['batalTeguran', "rpc('batal_teguran'"], ['getTeguranSaya', "rpc('get_teguran_saya')"], ['notifyTeguranTelegram', "functions.invoke('notify-teguran'"]]) {
  assert.ok(new RegExp(`${aksi}: async function[\\s\\S]{0,160}${rpc.replace(/[()]/g, '\\$&')}`).test(rb), `${aksi} → ${rpc}`);
}
assert.match(sw, /'\.\/js\/teguran\.js'/);

// ---------------------------------------------------------------- migrasi 080 (statis)
const sql = fs.readFileSync(new URL('../supabase/migrations/20261226000080_teguran_sp.sql', import.meta.url), 'utf8');
const sqlKode = sql.replace(/--[^\n]*/g, ''); // tanpa komentar
assert.match(sql, /alter table public\.employee_warnings enable row level security;/);
assert.match(sql, /for select to authenticated using \(public\.is_payroll_admin\(\)\);/, 'tabel hanya terbaca Owner/Finance; karyawan lewat get_teguran_saya');
assert.match(sql, /revoke insert, update, delete, truncate on public\.employee_warnings from authenticated;/);
assert.doesNotMatch(sql, /delete from public\.employee_warnings|for delete|for all/i, 'teguran tidak bisa dihapus');
assert.doesNotMatch(sqlKode, /insert into public\.warning_history|update public\.warning_history|delete from public\.warning_history/i, 'SP otomatis (payroll) tidak disentuh');
assert.doesNotMatch(sqlKode, /attendance_details|attendance_weekly|payroll_runs|payroll_details|publish_payroll|gaji_bulanan|denda/i, 'teguran manual tidak memicu denda/gaji');
assert.match(sql, /\(p_tanggal \+ interval '6 months' - interval '1 day'\)::date/, 'aktif 6 bulan');
assert.match(sql, /'Tanggal teguran tidak boleh di masa depan'/);
assert.match(sql, /bagian not in \('Owner', 'Finance'\)/, 'Owner/Finance tidak bisa ditegur lewat fitur ini');
for (const fn of ['beri_teguran', 'batal_teguran', 'get_teguran']) {
  assert.match(sql, new RegExp(`function public\\.${fn}\\([\\s\\S]*?if not public\\.is_payroll_admin\\(\\) then`), `${fn} hanya Owner/Finance`);
}
assert.match(sql, /where w\.user_id = auth\.uid\(\) and w\.dibatalkan_at is null/, 'karyawan hanya melihat miliknya, tanpa yang dibatalkan');
assert.match(sql, /grant execute on function public\.agen_beri_teguran\(text, uuid, text, date, text, uuid, text\) to service_role;/);
assert.doesNotMatch(sql, /agen_beri_teguran\([^)]*\) to [^;]*authenticated/);
assert.match(sql, /if not \('BERI_TEGURAN' = any\(v_agen\.hak\)\)/);
assert.match(sql, /grant update \(telegram_terkirim_at\) on public\.employee_warnings to service_role;/);
assert.match(sql, /p\.id <> '7d1e3f88-1b10-4486-9361-e38211376330'/, 'Jaya (akun tes) tidak ikut daftar');
// Saran tingkat: none→LISAN, LISAN→SP1, SP1→SP2, SP2→SP3, SP3→SP3
assert.match(sql, /\(array\['LISAN', 'SP1', 'SP2', 'SP3', 'SP3'\]\)\[coalesce\(max\(public\.teguran_urutan\(w\.tingkat\)\), -1\) \+ 2\]/);

// ---------------------------------------------------------------- notify-teguran (handler)
const UID = (n) => `11111111-1111-4111-8111-${String(n).padStart(12, '0')}`;
function fetchPalsu({ bagian = 'Owner', userOk = true, sudah = null, batal = null, tgOk = true } = {}) {
  const catat = [];
  const impl = async (url, init = {}) => {
    catat.push({ url, init });
    if (url.endsWith('/auth/v1/user')) return new Response(JSON.stringify({ id: UID(1) }), { status: userOk ? 200 : 401 });
    if (url.includes('/rest/v1/profiles?select=bagian')) return Response.json([{ bagian }]);
    if (url.includes('/rest/v1/employee_warnings?select=')) {
      return Response.json([{ id: UID(9), user_id: UID(2), tingkat: 'SP1', tanggal: '2026-12-26', berlaku_sampai: '2027-06-25', alasan: 'Salah kirim <paket>', pasal_teks: 'Pasal 31 (Barang): kirim', link_dokumen: 'https://drive.google.com/file/d/rahasia', diberi_oleh: UID(3), diberi_oleh_agen: null, telegram_terkirim_at: sudah, dibatalkan_at: batal }]);
    }
    if (url.includes('/rest/v1/profiles?select=id,nama,jabatan')) return Response.json([{ id: UID(2), nama: 'Dimas', jabatan: 'Admin Packing 2' }, { id: UID(3), nama: 'Desi', jabatan: 'Finance' }]);
    if (url.startsWith('https://api.telegram.org/')) return new Response(JSON.stringify(tgOk ? { ok: true } : { ok: false, description: 'Bad Request: chat not found bot123:ABCdef' }), { status: tgOk ? 200 : 400 });
    if (url.includes('/rest/v1/employee_warnings?id=eq.') && init.method === 'PATCH') return new Response(null, { status: 204 });
    throw new Error(`url tak terduga: ${url}`);
  };
  return { impl, catat };
}
const cfgDasar = { supabaseUrl: 'https://contoh.supabase.co', serviceKey: 'sb_secret_uji', telegramToken: '123:ABCdef', telegramChatId: '999' };
const panggil = (h, { auth = 'Bearer token-desi', body = { id: UID(9) } } = {}) =>
  h(new Request('http://x/notify-teguran', { method: 'POST', headers: { Authorization: auth, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }));

{
  const f = fetchPalsu({ bagian: 'Finance' });
  const r = await panggil(createNotifyTeguranHandler({ ...cfgDasar, fetchImpl: f.impl }));
  assert.equal(r.status, 200, await r.clone().text());
  const tg = f.catat.find((c) => c.url.startsWith('https://api.telegram.org/'));
  const pesan = JSON.parse(tg.init.body).text;
  assert.match(pesan, /^<b>Teguran baru · SP1<\/b>\nNama: Dimas \(Admin Packing 2\)\nTanggal: 26 Des 2026 · berlaku s\/d 25 Jun 2027\nAlasan: Salah kirim &lt;paket&gt;\nPasal: Pasal 31 \(Barang\): kirim\nOleh: Desi · ada tautan surat$/);
  assert.doesNotMatch(pesan, /drive\.google\.com/, 'tautan surat tidak dikirim ke Telegram');
  const patch = f.catat.find((c) => c.init.method === 'PATCH');
  assert.ok(patch && /telegram_terkirim_at/.test(patch.init.body), 'ditandai terkirim');
  assert.equal(patch.init.headers.apikey, 'sb_secret_uji');
}
{
  const f = fetchPalsu({ bagian: 'Packing' });
  const r = await panggil(createNotifyTeguranHandler({ ...cfgDasar, fetchImpl: f.impl }));
  assert.equal(r.status, 403, 'karyawan biasa (mis. Agus) tidak bisa memicu notifikasi');
  assert.ok(!f.catat.some((c) => c.url.startsWith('https://api.telegram.org/')));
}
{
  const f = fetchPalsu({ sudah: '2026-12-26T03:00:00Z' });
  const r = await (await panggil(createNotifyTeguranHandler({ ...cfgDasar, fetchImpl: f.impl }))).json();
  assert.deepEqual(r, { success: true, sudahTerkirim: true }, 'tidak dikirim dua kali');
}
{
  const f = fetchPalsu({ tgOk: false });
  const r = await panggil(createNotifyTeguranHandler({ ...cfgDasar, fetchImpl: f.impl }));
  const b = await r.json();
  assert.equal(r.status, 502);
  assert.match(b.msg, /chat not found/);
  assert.doesNotMatch(b.msg, /ABCdef/, 'token bot disamarkan');
  assert.ok(!f.catat.some((c) => c.init.method === 'PATCH'), 'gagal kirim = tidak ditandai terkirim');
}
assert.equal((await panggil(createNotifyTeguranHandler({ ...cfgDasar, fetchImpl: fetchPalsu().impl }), { auth: '' })).status, 401);
assert.equal((await panggil(createNotifyTeguranHandler({ ...cfgDasar, fetchImpl: fetchPalsu({ userOk: false }).impl }))).status, 401);
assert.equal((await panggil(createNotifyTeguranHandler({ ...cfgDasar, fetchImpl: fetchPalsu().impl }), { body: { id: 'bukan-uuid' } })).status, 400);
assert.equal((await panggil(createNotifyTeguranHandler({ ...cfgDasar, fetchImpl: fetchPalsu({ batal: '2026-12-26T04:00:00Z' }).impl }))).status, 409);
assert.equal((await panggil(createNotifyTeguranHandler({ ...cfgDasar, telegramChatId: '', fetchImpl: fetchPalsu().impl }))).status, 503);
assert.equal(pesanTeguran({ tingkat: 'LISAN', tanggal: '2026-12-01', berlaku_sampai: '2027-05-31', alasan: 'x' }, 'Rina', '', 'Owner').split('\n')[0], '<b>Teguran baru · Teguran lisan</b>');
const toml = fs.readFileSync(new URL('../supabase/config.toml', import.meta.url), 'utf8');
assert.match(toml, /\[functions\.notify-teguran\][^[]*verify_jwt = false/);

console.log('Teguran & SP: layar, karyawan, sambungan, migrasi 080, notify-teguran: ok');
