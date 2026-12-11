import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const fixtures = {
  profiles: [
    { id: 'u-1', nama: 'Ayu', bagian: 'Packing', jabatan: 'Admin Packing' },
  ],
  attendance_events: [
    { id: 'e-1', user_id: 'u-1', tanggal: '2026-10-06', jam: '08:12:00', tipe: 'MASUK', status: 'DITERIMA', source: 'CAMERA', catatan: '' },
    { id: 'e-2', user_id: 'u-1', tanggal: '2026-10-06', jam: '19:05:00', tipe: 'PULANG', status: 'DITERIMA', source: 'CAMERA', catatan: '' },
    { id: 'e-3', user_id: 'u-1', tanggal: '2026-10-07', jam: '', tipe: 'ABSEN', status: 'DITERIMA', source: 'REKAP', catatan: '' },
    { id: 'e-4', user_id: 'u-1', tanggal: '2026-10-08', jam: '', tipe: 'ABSEN', status: 'DITERIMA', source: 'REKAP', catatan: '' },
  ],
  attendance_details: [
    { id: 'd-1', user_id: 'u-1', tanggal: '2026-10-06', waktu: '08:12:00', tipe: 'TELAT', keterangan: 'Telat 12 menit' },
    { id: 'd-2', user_id: 'u-1', tanggal: '2026-10-06', waktu: '19:05:00', tipe: 'LEMBUR_PULANG', keterangan: 'Lembur 1 jam' },
    { id: 'd-3', user_id: 'u-1', tanggal: '2026-10-07', waktu: '', tipe: 'ABSEN', keterangan: 'Alfa' },
    { id: 'd-4', user_id: 'u-1', tanggal: '2026-10-08', waktu: '', tipe: 'ABSEN', keterangan: 'Alfa' },
  ],
  leave_requests: [
    { id: 'l-1', user_id: 'u-1', tanggal: '2026-10-07', jenis: 'SAKIT', keterangan: 'Surat dokter', status: 'DISETUJUI', profiles: { nama: 'Ayu' } },
    { id: 'l-2', user_id: 'u-1', tanggal: '2026-10-08', jenis: 'IZIN', keterangan: 'Urusan keluarga', status: 'MENUNGGU', profiles: { nama: 'Ayu' } },
  ],
  attendance_anomalies: [],
  work_schedules: [
    { dari: '2026-10-01', sampai: '2026-10-31', jam_masuk: '08:00:00', jam_pulang: '18:00:00', urutan: 1 },
  ],
};

let missingStartDateColumn = false;
function queryFor(table) {
  const result = { data: [...(fixtures[table] || [])], error: null };
  const chain = {
    select(columns) {
      if (table === 'profiles' && missingStartDateColumn && columns.includes('tgl_masuk')) {
        result.error = { message: 'column profiles.tgl_masuk does not exist' };
      }
      return chain;
    },
    eq(column, value) { if (table === 'leave_requests') result.data = result.data.filter(row => row[column] === value); return chain; },
    in(column, values) { if (table === 'leave_requests') result.data = result.data.filter(row => values.includes(row[column])); return chain; },
    range(start, end) { result.data = result.data.slice(start, end + 1); return chain; },
    not() { return chain; },
    gte() { return chain; },
    lte() { return chain; },
    order() { return chain; },
    then(resolve, reject) { return Promise.resolve(result).then(resolve, reject); },
  };
  return chain;
}

const rpcCalls = [];
const window = {
  sb: {
    from: queryFor,
    rpc: async (name, args) => {
      rpcCalls.push({ name, args });
      if (name === 'get_absensi_rekap') return { data: { bulanIni: '2026-10', data: [] }, error: null };
      if (name === 'get_all_absensi_rekap') return { data: { minggu: 'Okt 2026', data: [] }, error: null };
      if (name === 'get_employee_schedule_month') return {
        data: [{ userId: 'u-1', tanggal: '2026-10-06', shiftName: 'Shift Pagi', jamMasuk: '08:00', jamPulang: '18:00', sumber: 'DEFAULT' }],
        error: null,
      };
      return { data: { success: true }, error: null };
    },
    auth: { getUser: async () => ({ data: { user: { id: 'u-1' } } }) },
    functions: { invoke: async () => ({ data: {}, error: null }) },
  },
};

const context = vm.createContext({ window, console, Date, Promise, String, Array, Object, Math, parseInt, isNaN });
vm.runInContext(fs.readFileSync(new URL('../app/js/real-backend.js', import.meta.url), 'utf8'), context);
const appSource = fs.readFileSync(new URL('../app/js/app.js', import.meta.url), 'utf8');
assert.doesNotMatch(appSource, /<span>'\+u\.id\+'<\/span>/, 'UUID karyawan tidak boleh ditampilkan di kartu Catatan Kehadiran');

const matrix = await window.realBackend('getAbsensiMatrix', ['2026-10']);
assert.equal(matrix.success, true);
assert.equal(matrix.days, 31);
assert.equal(matrix.users.length, 1);
assert.equal(matrix.users[0].days[6].masuk, '08:12:00');
assert.equal(matrix.users[0].days[6].pulang, '19:05:00');
assert.equal(matrix.users[0].days[6].telat, true);
assert.equal(matrix.users[0].days[6].lembur, true);
assert.equal(matrix.users[0].days[7].leaveApproved, 'SAKIT', 'izin disetujui harus menandai tanggal absen');
assert.equal(matrix.users[0].days[7].leaveApprovedReason, 'Surat dokter');
assert.equal(matrix.users[0].days[8].leaveApproved, undefined, 'izin menunggu tidak boleh menjadi I');
assert.equal(matrix.users[0].days[8].absen, true);
assert.equal(matrix.totalMasuk, 1);
assert.equal(matrix.totalPulang, 1);

const attendanceHelpers = vm.createContext({});
vm.runInContext(appSource.slice(
  appSource.indexOf('function attendanceApprovedAbsenceDates('),
  appSource.indexOf('function renderAttendanceLivePersonalRecap(')
), attendanceHelpers);
assert.deepEqual(Array.from(attendanceHelpers.attendanceApprovedAbsenceDates(matrix.users[0], '2026-10')), ['2026-10-07']);
const displayedRecap = attendanceHelpers.attendanceRecapWithoutApprovedAbsences({ data: [{
  bulan: '2026-10', totalAbsen: 2, detailAbsen: [
    { tanggal: '2026-10-07', keterangan: 'Alfa' }, { tanggal: '2026-10-08', keterangan: 'Alfa' },
  ],
}] }, matrix.users[0], '2026-10');
assert.equal(displayedRecap.data[0].totalAbsen, 1, 'rekap tampilan tidak menghitung izin disetujui sebagai alfa');
assert.equal(displayedRecap.data[0].detailAbsen.length, 1);
assert.equal(displayedRecap.data[0].detailAbsen[0].tanggal, '2026-10-08');
Object.assign(attendanceHelpers, {
  _attendanceMatrixCanEdit: true,
  buildAttendanceMatrixRecap: () => ({ hadir: 1, telat: 0, absen: 1, lembur: 0, hasData: true }),
  attendanceScoreLabel: () => '100/100', cleanDisplayText: value => String(value), esc: value => String(value),
});
vm.runInContext(appSource.slice(
  appSource.indexOf('function renderAttendanceUserRecap('),
  appSource.indexOf('function hasAbsensiRecapMonth(')
), attendanceHelpers);
const summaryHtml = attendanceHelpers.renderAttendanceUserRecap(matrix.users[0], {
  bulan: '2026-10', rekapByUser: { 'u-1': { id: 'u-1', nama: 'Ayu', absen: 2, hadir: 1 } },
});
assert.match(summaryHtml, /att-recap-red"><b>1<\/b><span>Absen/);

const matrixUi = { html: '' };
const uiContext = vm.createContext({
  window: {}, _attendanceMatrixCanEdit: false,
  document: { getElementById: id => id === 'att-matrix-content' ? matrixUi : null },
  uiIcon: () => '✓', esc: value => String(value), attendanceDayIsLate: () => false,
  renderAttendanceUserRecap: () => '', filterAttendanceMatrix: () => {},
});
vm.runInContext(appSource.slice(
  appSource.indexOf('function renderAttendanceMatrix(res)'),
  appSource.indexOf('function estimateAttendanceScoreFromLiveRecap(')
), uiContext);
uiContext.renderAttendanceMatrix(matrix);
assert.match(matrixUi.innerHTML, /title="Sakit disetujui"[^>]*><span>7<\/span>/);
assert.match(matrixUi.innerHTML, /title="Absen"[^>]*><span>8<\/span>/);

missingStartDateColumn = true;
const beforeMigration = await window.realBackend('getAbsensiMatrix', ['2026-10']);
assert.equal(beforeMigration.success, true, 'kalender tetap terbuka sebelum kolom tanggal masuk dipasang');
missingStartDateColumn = false;

// Akun baru mulai 8 Oktober: tanggal 6-7 harus hilang dari hitungan dan
// kalender, sedangkan alfa pada tanggal 8 tetap berlaku.
fixtures.profiles[0].tgl_masuk = '2026-10-08';
const newEmployee = await window.realBackend('getAbsensiMatrix', ['2026-10']);
assert.equal(newEmployee.users[0].days[6], undefined);
assert.equal(newEmployee.users[0].days[7], undefined);
assert.equal(newEmployee.users[0].days[8].absen, true);
uiContext.renderAttendanceMatrix(newEmployee);
assert.match(matrixUi.innerHTML, /title="Belum mulai bekerja"><span>6<\/span>/);
assert.match(matrixUi.innerHTML, /title="Absen"[^>]*><span>8<\/span>/);
delete fixtures.profiles[0].tgl_masuk;

const history = await window.realBackend('getIzinHistory', [0]);
assert.equal(history.success, true);
assert.equal(history.rows.length, 1);
assert.equal(history.rows[0].nama, 'Ayu');
assert.equal(history.rows[0].status, 'DISETUJUI');

fixtures.attendance_details[0].tipe = 'IZIN_TELAT';
const approvedLeave = await window.realBackend('getAbsensiMatrix', ['2026-10']);
assert.equal(approvedLeave.users[0].days[6].izinTelat, true);
assert.equal(approvedLeave.users[0].days[6].telat, false, 'izin must not be reclassified by comparing raw clock time');
assert.equal(approvedLeave.users[0].days[6].masuk, '08:12:00', 'raw time preserved');
fixtures.attendance_details[0].tipe = 'TELAT';

const personal = await window.realBackend('getAbsensiRekap', ['u-1']);
assert.equal(personal.bulanIni, '2026-10');
assert.equal(rpcCalls.at(-1).name, 'get_absensi_rekap');

await window.realBackend('updateAbsensiMatrixDay', ['u-1', '2026-10-06', '08:00', '18:00', 'koreksi']);
assert.deepEqual(JSON.parse(JSON.stringify(rpcCalls.at(-1))), {
  name: 'update_absensi_matrix_day',
  args: { p_user_id: 'u-1', p_tanggal: '2026-10-06', p_jam_masuk: '08:00', p_jam_pulang: '18:00', p_catatan: 'koreksi' },
});

console.log('attendance-matrix tests: OK');
