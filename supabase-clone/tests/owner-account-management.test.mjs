import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const migration = fs.readFileSync(new URL('../supabase/migrations/20261012000023_auto_activate_owner_account_management.sql', import.meta.url), 'utf8');
const realBackend = fs.readFileSync(new URL('../app/js/real-backend.js', import.meta.url), 'utf8');
const app = fs.readFileSync(new URL('../app/js/app.js', import.meta.url), 'utf8');

assert.match(migration, /where status = 'PENDING'/i, 'akun pending lama harus diaktifkan');
assert.match(migration, /'AKTIF'\s*\)\s*on conflict/i, 'pendaftaran baru harus langsung aktif');
assert.match(migration, /create or replace function public\.get_owner_accounts/i);
assert.match(migration, /create or replace function public\.set_user_access/i);
assert.match(migration, /p_user_id = auth\.uid\(\)/i, 'akun Owner aktif harus terlindungi');
assert.match(migration, /v_bagian = 'Owner'/i, 'semua akun Owner harus terlindungi');
assert.match(migration, /status = 'AKTIF'/i, 'role akun nonaktif harus dicabut');
assert.match(realBackend, /getOwnerAccounts: async function/);
assert.match(realBackend, /setUserAccess: async function/);
assert.match(realBackend, /Akun langsung aktif/i);
assert.match(app, /Pendaftar & Akses/);
assert.doesNotMatch(app, /Menunggu Persetujuan \(/, 'antrean persetujuan tidak boleh muncul lagi');

const cardContext = vm.createContext({
  AVT_BG: ['#eee'], AVT_TXT: ['#111'], currentUser: { id: 'owner', bagian: 'Owner' },
  htmlEscape: value => String(value), cleanDisplayText: value => String(value),
  initials: () => 'I', esc: value => String(value),
});
vm.runInContext(app.slice(app.indexOf('function ownerAccountCard('), app.indexOf('// Hapus akun karyawan permanen')), cardContext);
const irpan = { id: 'employee-1', nama: 'Irpan', bagian: 'Gudang', jabatan: 'Admin Packing', email: 'i@example.com', status: 'AKTIF', tglMasuk: '2026-11-30' };
const activeCard = cardContext.ownerAccountCard(irpan, 0);
assert.match(activeCard, /type="date"[^>]*value="2026-11-30"/, 'Owner bisa melihat dan mengubah tanggal mulai kerja');
assert.match(activeCard, />Hapus<\/button>/, 'akun aktif dapat dipilih untuk penghapusan');
assert.match(cardContext.ownerAccountCard({ ...irpan, status: 'NONAKTIF' }, 0), />Hapus<\/button>/, 'akun nonaktif tetap dapat dipilih untuk penghapusan');

console.log('owner-account-management tests: OK');
