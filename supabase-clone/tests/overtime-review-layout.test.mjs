import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../app/js/app.js', import.meta.url), 'utf8');
const start = source.indexOf('var _overtimeRows = {};');
const end = source.indexOf('function loadReviewTelat(', start);
assert.ok(start !== -1 && end > start, 'Fungsi review lembur tidak ditemukan');

const list = { innerHTML: '' };
const context = {
  document: {
    getElementById: (id) => id === 'overtime-list' ? list : null,
    querySelectorAll: () => []
  },
  htmlEscape: (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]),
  console
};
vm.runInNewContext(source.slice(start, end), context);

context.renderOvertimeRequests([
  { id: 'a-02', userId: 'agus', nama: 'Agus', bagian: 'Packing', tanggal: '2026-11-02', menitLembur: 60, reward: 20000, keterangan: 'Pulang 19:00, lembur 60 menit' },
  { id: 'd-02', userId: 'dimas', nama: 'Dimas', bagian: 'Packing', tanggal: '2026-11-02', menitLembur: 60, reward: 20000, keterangan: 'Pulang 19:00, lembur 60 menit' },
  { id: 'a-30', userId: 'agus', nama: 'Agus', bagian: 'Packing', tanggal: '2026-11-30', menitLembur: 60, reward: 20000, keterangan: 'Pulang 19:00, lembur 60 menit' }
]);

assert.equal((list.innerHTML.match(/class="overtime-employee-card"/g) || []).length, 2, 'Satu kartu per karyawan');
assert.equal((list.innerHTML.match(/class="overtime-day-row"/g) || []).length, 3, 'Setiap tanggal tetap tampil');
assert.match(list.innerHTML, /Agus[\s\S]*2 tanggal menunggu[\s\S]*Potensi Rp 40\.000/);
assert.match(list.innerHTML, /putuskanLembur\('a-02',true,this\)/);
assert.match(list.innerHTML, /putuskanLembur\('a-30',false,this\)/);
assert.doesNotMatch(list.innerHTML, /Setujui semua|Tolak semua/);

console.log('Review lembur: ringkasan per karyawan, keputusan per tanggal OK');
