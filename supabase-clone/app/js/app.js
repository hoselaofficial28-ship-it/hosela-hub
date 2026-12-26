var GAS_URL = 'https://script.google.com/macros/s/AKfycbw6q_5ZaIGrekeBwZ5TKh6X1GpWkFHsa5i6whdwacQkTEa-vvNezHlxFMEQFKZkmm5ffQ/exec';
var APP_VERSION = '20261226d';
var currentUser = null;
var currentBagian = null;
var pinBuffer = '';
var currentLang = localStorage.getItem('hh_lang') || 'id';
var AVT_BG = ['#dbeafe','#d1fae5','#fef3c7','#ede9fe','#fce7f3','#fee2e2'];
var AVT_TXT = ['#1d4ed8','#065f46','#92400e','#5b21b6','#9d174d','#991b1b'];

var ICONS = {
 home:'M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3V10.5z',
 clipboard:'M9 4h6l1 2h3v15H5V6h3l1-2zm0 5h6M9 13h6M9 17h4',
 megaphone:'M4 13h3l10 4V7L7 11H4v2zm3 0v5',
 idea:'M9 18h6M10 21h4M8 10a4 4 0 118 0c0 2-2 3-2 5h-4c0-2-2-3-2-5z',
 trophy:'M8 4h8v3a4 4 0 01-8 0V4zm0 1H4v2a4 4 0 004 4m8-6h4v2a4 4 0 01-4 4M12 15v4m-4 2h8',
 file:'M6 3h9l3 3v15H6V3zm9 0v4h4M9 12h6M9 16h6',
 bell:'M6 17h12l-1.5-2V10a4.5 4.5 0 00-9 0v5L6 17zm4 2a2 2 0 004 0',
 edit:'M4 20h4L19 9l-4-4L4 16v4zm11-15l4 4',
 receipt:'M6 3l2 1.5L10 3l2 1.5L14 3l2 1.5L18 3v18l-2-1.5L14 21l-2-1.5L10 21l-2-1.5L6 21V3zm3 6h6M9 13h6M9 17h4',
 calendar:'M7 3v4m10-4v4M4 8h16M5 5h14v16H5V5z',
 upload:'M12 16V5m-4 4l4-4 4 4M5 19h14',
 check:'M5 12l4 4L19 6',
 scale:'M12 3v18M6 7h12M6 7l-3 6h6L6 7zm12 0l-3 6h6l-3-6z',
 chart:'M4 19V5m0 14h16M8 16v-5m4 5V8m4 8v-7',
 users:'M8 11a4 4 0 100-8 4 4 0 000 8zm8 2a3 3 0 100-6m-14 13a6 6 0 0112 0m2 0a5 5 0 00-3-4',
 card:'M3 6h18v12H3V6zm0 4h18M7 15h4',
 package:'M21 8l-9-5-9 5 9 5 9-5zM3 8v8l9 5 9-5V8M12 13v8',
 cart:'M6 6h15l-2 8H8L6 3H3m6 17h.01M18 20h.01',
 target:'M12 21a9 9 0 100-18 9 9 0 000 18zm0-4a5 5 0 100-10 5 5 0 000 10zm0-2a3 3 0 100-6 3 3 0 000 6z',
 camera:'M4 8h3l2-3h6l2 3h3v11H4V8zm8 8a4 4 0 100-8 4 4 0 000 8z',
 money:'M4 7h16v10H4V7zm4 5h.01M16 12h.01M12 15a3 3 0 100-6 3 3 0 000 6z',
 lock:'M7 10V7a5 5 0 0110 0v3M6 10h12v11H6V10z',
 book:'M5 4h11a3 3 0 013 3v13H8a3 3 0 00-3 3V4zm0 0v19',
 mail:'M4 6h16v12H4V6zm0 1l8 6 8-6',
 logout:'M10 17l5-5-5-5m5 5H3m8 8h8V4h-8',
 alert:'M12 3l10 18H2L12 3zm0 6v5m0 3h.01',
 user:'M12 12a4 4 0 100-8 4 4 0 000 8zm-7 9a7 7 0 0114 0',
 building:'M4 21V7l8-4 8 4v14M8 21v-8h8v8M8 9h.01M12 9h.01M16 9h.01',
 trash:'M4 7h16M9 7V4h6v3m-8 0l1 14h8l1-14',
 doc:'M6 3h9l3 3v15H6V3zm9 0v4h4',
 refresh:'M20 6v6h-6M4 18v-6h6M19 12a7 7 0 00-12-5M5 12a7 7 0 0012 5'
 ,clock:'M12 21a9 9 0 100-18 9 9 0 000 18zm0-13v5l3 2'
 ,trend:'M4 17l6-6 4 4 6-7m-5 0h5v5'
 ,star:'M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.6l6.2-.9L12 3z'
 ,close:'M6 6l12 12M18 6L6 18'
};

function uiIcon(name, cls) {
 var path = ICONS[name] || ICONS.file;
 return '<svg class="svg-icon '+(cls||'')+'" viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"></path></svg>';
}

var I18N = {
 id: {
  searchMenu:'Cari menu',
  dashboard:'Dasbor',
  jobdesk:'Jobdesk',
  announcements:'Pengumuman',
  ideas:'Ide Tim',
  desktopHeroKicker:'Ringkasan Operasional',
  desktopHeroTitle:'Hosela Dashboard',
  desktopHeroSub:'Pantau absensi, KPI, payroll, pengumuman, dan aktivitas tim dalam satu layar kerja.',
  metricAttendance:'Absensi',
  metricAttendanceSub:'Riwayat tim',
  metricKpi:'KPI',
  metricKpiSub:'Checklist',
  metricPayroll:'Payroll',
  metricPayrollSub:'Slip gaji',
  categoriesTitle:'Kategori Menu',
  categoriesSub:'Pilih area kerja yang ingin dibuka',
  backCategory:'Kembali ke kategori',
  catAttendance:'Kehadiran & Personal',
  catAttendanceSub:'Absensi, riwayat, izin, gaji',
  catWork:'Kerja & Produktivitas',
  catWorkSub:'Tugas, KPI, aturan kerja',
  catComms:'Komunikasi Tim',
  catCommsSub:'Info, ide, dan notifikasi',
  catFinance:'Finance & Owner',
  catFinanceSub:'Kontrol data dan payroll',
  catAccount:'Akun',
  catAccountSub:'Pengaturan akses'
 },
 en: {
  searchMenu:'Search menu',
  dashboard:'Dashboard',
  jobdesk:'Jobdesk',
  announcements:'Announcements',
  ideas:'Team Ideas',
  desktopHeroKicker:'Operations Summary',
  desktopHeroTitle:'Hosela Dashboard',
  desktopHeroSub:'Track attendance, KPI, payroll, announcements, and team activity in one workspace.',
  metricAttendance:'Attendance',
  metricAttendanceSub:'Team history',
  metricKpi:'KPI',
  metricKpiSub:'Checklist',
  metricPayroll:'Payroll',
  metricPayrollSub:'Payslips',
  categoriesTitle:'Menu Categories',
  categoriesSub:'Choose the work area to open',
  backCategory:'Back to categories',
  catAttendance:'Attendance & Personal',
  catAttendanceSub:'Attendance, history, leave, payroll',
  catWork:'Work & Productivity',
  catWorkSub:'Tasks, KPI, work rules',
  catComms:'Team Communication',
  catCommsSub:'Updates, ideas, and notifications',
  catFinance:'Finance & Owner',
  catFinanceSub:'Data control and payroll',
  catAccount:'Account',
  catAccountSub:'Access settings'
 },
 zh: {
  searchMenu:'搜索菜单',
  dashboard:'仪表盘',
  jobdesk:'岗位职责',
  announcements:'公告',
  ideas:'团队想法',
  desktopHeroKicker:'运营摘要',
  desktopHeroTitle:'Hosela 仪表盘',
  desktopHeroSub:'在一个工作界面查看考勤、KPI、薪资、公告和团队动态。',
  metricAttendance:'考勤',
  metricAttendanceSub:'团队记录',
  metricKpi:'KPI',
  metricKpiSub:'检查清单',
  metricPayroll:'薪资',
  metricPayrollSub:'工资单',
  categoriesTitle:'菜单分类',
  categoriesSub:'选择要打开的工作区域',
  backCategory:'返回分类',
  catAttendance:'考勤与个人',
  catAttendanceSub:'考勤、记录、请假、薪资',
  catWork:'工作与效率',
  catWorkSub:'任务、KPI、工作规则',
  catComms:'团队沟通',
  catCommsSub:'公告、想法和通知',
  catFinance:'财务与老板',
  catFinanceSub:'数据控制和薪资',
  catAccount:'账户',
  catAccountSub:'访问设置'
 }
};

var MENU_I18N = {
 's-jobdesk': { en:['Jobdesk','Tasks & responsibilities'], zh:['岗位职责','任务与责任'] },
 's-pengumuman': { en:['Announcements','Owner updates'], zh:['公告','老板通知'] },
 's-ide': { en:['Team Ideas','Share your ideas'], zh:['团队想法','提交建议'] },
 's-papan-peringkat': { en:['Leaderboard','Team performance'], zh:['排行榜','团队表现'] },
 's-peraturan': { en:['Rules','Office regulations'], zh:['规章制度','办公室规则'] },
 's-notifikasi': { en:['Notifications','Alerts & updates'], zh:['通知','提醒与信息'] },
 's-absensi-camera': { en:['Camera Attendance','Photo & office location'], zh:['拍照考勤','照片与办公地点'] },
 's-catatan-kehadiran': { en:['Attendance Log','Check-in & check-out history'], zh:['考勤记录','上下班记录'] },
 's-absensi-saya': { en:['My Attendance','Corrections, check-out, overtime'], zh:['我的考勤','补卡、下班确认、加班'] },
 's-persetujuan-absensi': { en:['Attendance Approval','Check-out, corrections, overtime'], zh:['考勤审批','下班确认、补卡、加班'] },
 's-izin': { en:['Leave / Sick','Submit absence request'], zh:['请假 / 病假','提交缺勤申请'] },
 's-slip-gaji': { en:['Payslip','Your salary history'], zh:['工资单','薪资记录'] },
 's-kalender': { en:['Holiday Calendar','Manage holidays'], zh:['假期日历','管理假期'] },
 's-setting-gaji': { en:['Salary Settings','Edit employee salary'], zh:['薪资设置','修改员工工资'] },
 's-kelola-izin': { en:['Leave Approval','Approve requests'], zh:['请假审批','批准申请'] },
 's-kpi-check': { en:['KPI Checklist','Update your KPI'], zh:['KPI清单','更新KPI'] },
 's-sanksi-manual': { en:['Rewards & Fines','Manual adjustments'], zh:['奖励与罚款','手动调整'] },
 's-review-telat': { en:['Late Review','Late tolerance'], zh:['迟到审核','迟到宽限'] },
 's-payroll': { en:['Payroll','Review and publish payslips'], zh:['薪资发放','审核并发布工资单'] },
 's-kontrak': { en:['Employee Contracts','Training & contracts'], zh:['员工合同','试用期与合同'] },
 's-teguran': { en:['Warnings & SP','Verbal warning to SP3'], zh:['警告与警告信','口头警告至SP3'] },
 's-tambah-pengumuman': { en:['Create Announcement','New update'], zh:['新建公告','发布新信息'] },
 's-manage-users': { en:['Manage Team','Activate / deactivate'], zh:['团队管理','启用 / 停用'] },
 's-shift-settings': { en:['Shift Settings','Assign employee work hours'], zh:['班次设置','安排员工工作时间'] },
 's-laporan-absensi': { en:['Attendance Report','Attendance recap'], zh:['考勤报告','考勤汇总'] },
 's-ganti-pin': { en:['Change Password','Update your login password'], zh:['修改密码','更新登录密码'] }
};

function tr(key) {
 return (I18N[currentLang] && I18N[currentLang][key]) || I18N.id[key] || key;
}

function menuLabel(m) {
 var hit = MENU_I18N[m.id] && MENU_I18N[m.id][currentLang];
 return hit ? hit[0] : m.label;
}

function menuSub(m) {
 var hit = MENU_I18N[m.id] && MENU_I18N[m.id][currentLang];
 return hit ? hit[1] : m.sub;
}

function categoryLabel(cat) {
 var key = {
  'Kehadiran & Personal':'catAttendance',
  'Kerja & Produktivitas':'catWork',
  'Komunikasi Tim':'catComms',
  'Finance & Owner':'catFinance',
  'Akun':'catAccount'
 }[cat];
 return key ? tr(key) : cat;
}

function categoryDesc(cat) {
 var key = {
  'Kehadiran & Personal':'catAttendanceSub',
  'Kerja & Produktivitas':'catWorkSub',
  'Komunikasi Tim':'catCommsSub',
  'Finance & Owner':'catFinanceSub',
  'Akun':'catAccountSub'
 }[cat];
 return key ? tr(key) : '';
}

function applyLanguageText() {
 document.querySelectorAll('[data-i18n]').forEach(function(el) {
  var key = el.getAttribute('data-i18n');
  el.textContent = tr(key);
 });
 var sel = document.getElementById('desktop-lang-select');
 if (sel) sel.value = currentLang;
 var input = document.getElementById('home-menu-search-input');
 if (input) input.placeholder = tr('searchMenu');
 var navText = [tr('dashboard'), tr('jobdesk'), tr('announcements'), tr('ideas')];
 document.querySelectorAll('.navbar').forEach(function(navbar) {
  navbar.querySelectorAll('.nav-label').forEach(function(el, index) {
   if (navText[index]) el.textContent = navText[index];
  });
 });
}

function setAppLanguage(lang) {
 currentLang = I18N[lang] ? lang : 'id';
 try { localStorage.setItem('hh_lang', currentLang); } catch(e) {}
 applyLanguageText();
 var el = document.getElementById('home-menu');
 if (el && window._homeMenuGroups) {
  el.innerHTML = isDesktopLayout() ? renderHomeMenuSectionList() : renderHomeCategoryIndex();
  applyLanguageText();
 }
}

// Cache sistem — simpan data di memori supaya tidak fetch ulang
var _cache = {};
var _cacheExpiry = {};
var CACHE_TTL = 5 * 60 * 1000;
var CACHE_PREFIX = 'hh_cache_';
var _prefetchStarted = false;
var CAMERA_UNMIRROR = true;
var SESSION_TTL = 10 * 24 * 60 * 60 * 1000;
var _gotoAwal = (function () {
 try { return (new URLSearchParams(location.search).get('goto') || '').toLowerCase(); } catch (e) { return ''; }
})();
var _sideMenuOpen = false;
var _deferredInstallPrompt = null;
var _homeCategoryOpen = false;
var _lastHomeBackAt = 0;
var _allowAppExit = false;
var _homeLoaded = false;
var _homeLoadedUserId = '';
var HOME_EXIT_TOAST = 'Tekan kembali sekali lagi untuk keluar dari Hosela Hub.';

function ensureFreshRuntime() {
 try {
 if (location.search.indexOf('reset=1') !== -1) {
 var resetDone = Promise.resolve();
 try { localStorage.clear(); } catch(e) {}
 if (window.caches && caches.keys) {
 resetDone = resetDone.then(function(){ return caches.keys().then(function(keys) { return Promise.all(keys.map(function(k) { return caches.delete(k); })); }); });
 }
 if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations) {
 resetDone = resetDone.then(function(){ return navigator.serviceWorker.getRegistrations().then(function(regs) { return Promise.all(regs.map(function(r) { return r.unregister(); })); }); });
 }
 resetDone.finally(function() {
 location.replace(location.pathname + '?v=' + APP_VERSION + '&clean=' + Date.now());
 });
 return;
 }
 var key = 'hh_app_version';
 var current = localStorage.getItem(key);
 if (current === APP_VERSION) return;
 localStorage.setItem(key, APP_VERSION);
 Object.keys(localStorage).forEach(function(k) {
 if (k.indexOf('hh_') === 0 && k !== key && k !== 'hh_username' && k !== 'hh_session' && k !== 'hh_pc_sidebar_width' && k.indexOf('hh_sb_session') !== 0) localStorage.removeItem(k);
 });
 if (window.caches && caches.keys) {
 caches.keys().then(function(keys) { keys.forEach(function(k) { caches.delete(k); }); });
 }
 if (location.hostname.indexOf('github.io') !== -1 && location.search.indexOf('v=' + APP_VERSION) === -1) {
 location.replace(location.pathname + '?v=' + APP_VERSION + '&t=' + Date.now());
 }
 } catch(e) {}
}
ensureFreshRuntime();

// Simpan error terakhir apa adanya (dipakai laporan halaman utama + pemanggilan ulang
// lewat chrome://... console). Jangan disamarkan: pesan + stack asli ikut disimpan.
window._lastRuntimeError = null;
function catatRuntimeError(sumber, err) {
 var pesan = (err && err.message) ? err.message : String(err);
 var stack = (err && err.stack) ? String(err.stack) : '(tanpa stack)';
 window._lastRuntimeError = { sumber: sumber, pesan: pesan, stack: stack, waktu: new Date().toISOString() };
 console.error('[RUNTIME ' + sumber + '] ' + pesan + '\n' + stack);
 return window._lastRuntimeError;
}
window.addEventListener('unhandledrejection', function(e) {
 catatRuntimeError('promise', e.reason);
});

window.addEventListener('error', function(e) {
 catatRuntimeError('error', e.error || e.message);
 var loading = document.getElementById('loading');
 if (loading) loading.style.display = 'none';
 var active = document.querySelector('.screen.active');
 if (!active) {
 var login = document.getElementById('s-login');
 if (login) login.classList.add('active');
 }
 try { showToast('Terjadi error tampilan. Coba buka ulang menu.'); } catch(err) {}
});

function cacheGet(key) {
 if (_cache[key] && _cacheExpiry[key] > Date.now()) return _cache[key];
 try {
 var raw = localStorage.getItem(CACHE_PREFIX + key);
 if (!raw) return null;
 var parsed = JSON.parse(raw);
 if (!parsed || !parsed.expires || parsed.expires <= Date.now()) {
 localStorage.removeItem(CACHE_PREFIX + key);
 return null;
 }
 _cache[key] = parsed.value;
 _cacheExpiry[key] = parsed.expires;
 return parsed.value;
 } catch(e) {}
 return null;
}
function cacheSet(key, val, ttl) {
 var expires = Date.now() + (ttl || CACHE_TTL);
 _cache[key] = val;
 _cacheExpiry[key] = expires;
 try { localStorage.setItem(CACHE_PREFIX + key, JSON.stringify({ value: val, expires: expires })); } catch(e) {}
}
function cacheClear(key) {
 delete _cache[key];
 delete _cacheExpiry[key];
 try { localStorage.removeItem(CACHE_PREFIX + key); } catch(e) {}
}
function cacheClearAction(action) {
 var prefix = action + '[';
 Object.keys(_cache).forEach(function(key) {
  if (key === action || key.indexOf(prefix) === 0) cacheClear(key);
 });
 try {
  Object.keys(localStorage).forEach(function(storageKey) {
   if (storageKey.indexOf(CACHE_PREFIX + prefix) === 0 || storageKey === CACHE_PREFIX + action) {
    localStorage.removeItem(storageKey);
   }
  });
 } catch(e) {}
}

function saveLoginSession(user, username) {
 try {
 localStorage.setItem('hh_session', JSON.stringify({
 user: user,
 username: username,
 createdAt: Date.now(),
 expiresAt: Date.now() + SESSION_TTL
 }));
 } catch(e) {}
}

function getLoginSession() {
 try {
 var raw = localStorage.getItem('hh_session');
 if (!raw) return null;
 var s = JSON.parse(raw);
 if (!s || !s.user || !s.expiresAt || Date.now() > s.expiresAt) {
 localStorage.removeItem('hh_session');
 return null;
 }
 return s;
 } catch(e) {
 localStorage.removeItem('hh_session');
 return null;
 }
}

function clearLoginSession() {
 localStorage.removeItem('hh_session');
}

// Actions yang boleh di-cache (read-only)
var CACHEABLE = [
 'getHomeData','getJobdeskList','getStaffByBagian','getJobdeskByBagian','getJobdeskByJabatan',
 'getUserKPI','getKalenderLibur','getAllUsers','getOwnerAccounts','getPengumuman','getIde','getAbsensiRekap',
 'getRekapBulananSemua','getPayrollPreview','getPapanPeringkat','getKPILaporan',
 'getNotifikasi','getIzinKaryawan','getIzinPendingCount','getSanksiManual',
 'getAbsensiMatrix','getAbsensiMatrixUser','getAllAbsensiRekap','getKPITemplate','getIzinPending',
 'getAnomaliPending','getPengaturan','getAbsensiCameraToday','getPayrollDetail',
 'getIzinTelatReview','getShiftManagementData'
];

var CACHE_TTL_BY_ACTION = {
 getHomeData: 2 * 60 * 1000,
 getNotifikasi: 60 * 1000,
 getIzinKaryawan: 2 * 60 * 1000,
 getIzinPendingCount: 60 * 1000,
 getIzinPending: 60 * 1000,
 getAnomaliPending: 60 * 1000,
 getAbsensiCameraToday: 45 * 1000,
 getAbsensiMatrix: 2 * 60 * 1000,
 getAbsensiMatrixUser: 2 * 60 * 1000,
 getAbsensiRekap: 10 * 60 * 1000,
 getRekapBulananSemua: 10 * 60 * 1000,
 getAllAbsensiRekap: 5 * 60 * 1000,
 getAllUsers: 15 * 60 * 1000,
 getOwnerAccounts: 2 * 60 * 1000,
 getJobdeskList: 30 * 60 * 1000,
 getStaffByBagian: 15 * 60 * 1000,
 getJobdeskByBagian: 30 * 60 * 1000,
 getJobdeskByJabatan: 30 * 60 * 1000,
 getPengumuman: 5 * 60 * 1000,
 getIde: 5 * 60 * 1000,
 getKalenderLibur: 30 * 60 * 1000,
 getPengaturan: 30 * 60 * 1000,
 getKPITemplate: 30 * 60 * 1000,
 getKPILaporan: 5 * 60 * 1000,
 getPapanPeringkat: 10 * 60 * 1000,
 getSanksiManual: 2 * 60 * 1000,
 getIzinTelatReview: 60 * 1000,
 getPayrollPreview: 5 * 60 * 1000,
 getPayrollDetail: 5 * 60 * 1000
 ,getShiftManagementData: 60 * 1000
};

function cacheTtlForAction(action) {
 return CACHE_TTL_BY_ACTION[action] || CACHE_TTL;
}

function invalidateReadCacheAfterMutation(action) {
 var affected = {
  addPengumuman: ['getHomeData','getPengumuman'],
  addIde: ['getIde'],
  addLibur: ['getKalenderLibur','getAbsensiRekap','getRekapBulananSemua','getPayrollPreview'],
  hapusLibur: ['getKalenderLibur','getAbsensiRekap','getRekapBulananSemua','getPayrollPreview'],
  nonaktifkanUser: ['getAllUsers','getStaffByBagian','getRekapBulananSemua'],
  setUserAccess: ['getOwnerAccounts','getAllUsers','getStaffByBagian','getRekapBulananSemua','getHomeData'],
  updateSalaryUsersBatch: ['getSalaryUsers','getAllUsers','getAbsensiRekap','getAllAbsensiRekap','getRekapBulananSemua','getPayrollPreview','getPayrollDetail','getPayrollEmployeeSlip','getPayrollEmployeeSlipDetail','getPublishedPayrollSlips'],
  updateUserSalary: ['getSalaryUsers','getAllUsers','getAbsensiRekap','getAllAbsensiRekap','getRekapBulananSemua','getPayrollPreview','getPayrollDetail','getPayrollEmployeeSlip','getPayrollEmployeeSlipDetail','getPublishedPayrollSlips'],
  deactivateSalaryUser: ['getSalaryUsers','getAllUsers','getStaffByBagian','getRekapBulananSemua','getPayrollPreview','getHomeData'],
  createPayrollDraft: ['getPayrollPreview','getPayrollDetail'],
  syncPayrollAttendance: ['getPayrollPreview','getPayrollDetail','getPayrollEmployeeSlip','getPayrollEmployeeSlipDetail','getPublishedPayrollSlips'],
  confirmPayroll: ['getPayrollPreview','getPayrollDetail','getPayrollEmployeeSlip','getPayrollEmployeeSlipDetail','getPublishedPayrollSlips'],
  publishPayroll: ['getPayrollPreview','getPayrollDetail','getPayrollEmployeeSlip','getPayrollEmployeeSlipDetail','getPublishedPayrollSlips','getNotifikasi','getHomeData'],
  cancelPayroll: ['getPayrollPreview','getPayrollDetail','getPayrollEmployeeSlip','getPayrollEmployeeSlipDetail','getPublishedPayrollSlips','getNotifikasi','getHomeData'],
  submitKPILaporan: ['getKPILaporan','getPapanPeringkat','getHomeData'],
  submitIzin: ['getIzinKaryawan','getIzinPending','getIzinPendingCount','getHomeData','getNotifikasi'],
  approveIzin: ['getIzinKaryawan','getIzinPending','getIzinPendingCount','getAbsensiMatrix','getAbsensiMatrixUser','getAbsensiRekap','getRekapBulananSemua','getHomeData','getNotifikasi'],
  konfirmasiAnomali: ['getAnomaliPending','getAbsensiMatrix','getAbsensiMatrixUser','getAbsensiRekap','getRekapBulananSemua','getHomeData','getNotifikasi'],
  addSanksiManual: ['getSanksiManual','getAbsensiRekap','getRekapBulananSemua','getPayrollPreview'],
  batalSanksiManual: ['getSanksiManual','getAbsensiRekap','getRekapBulananSemua','getPayrollPreview'],
  reviewIzinTelat: ['getAllAbsensiRekap','getPublishedPayrollSlips','getPayrollEmployeeSlipDetail','getIzinTelatReview','getAbsensiRekap','getRekapBulananSemua','getPayrollPreview','getPayrollDetail','getAbsensiMatrix','getAbsensiMatrixUser','getHomeData','getNotifikasi'],
  updatePayrollAdjustment: ['getPayrollPreview','getPayrollDetail','getPayrollEmployeeSlip','getPayrollEmployeeSlipDetail','getPublishedPayrollSlips'],
  gantiPIN: ['getHomeData'],
  updateEmail: ['getHomeData','getAllUsers'],
  hapusNotifikasi: ['getNotifikasi','getHomeData'],
  hapusSemuaNotifikasi: ['getNotifikasi','getHomeData'],
  tandaiDibaca: ['getNotifikasi','getHomeData'],
  tandaiMenuDibaca: ['getNotifikasi','getHomeData'],
  submitAbsensiCamera: ['getAbsensiCameraToday','getAbsensiMatrix','getAbsensiMatrixUser','getHomeData'],
  attachAbsensiPhoto: ['getAbsensiCameraToday'],
  markAbsensiPhotoFailed: ['getAbsensiCameraToday'],
  updateAbsensiMatrixDay: ['getAbsensiMatrix','getAbsensiMatrixUser','getAbsensiRekap','getRekapBulananSemua','getAllAbsensiRekap','getHomeData','getPayrollPreview'],
  importAbsensiUploadToApp: ['getAbsensiMatrix','getAbsensiMatrixUser'],
  processAttendanceAppRecap: ['getAbsensiMatrix','getAbsensiMatrixUser','getAbsensiRekap','getRekapBulananSemua','getAllAbsensiRekap','getHomeData','getPayrollPreview'],
  processAbsensiUpload: ['getAbsensiRekap','getRekapBulananSemua','getAllAbsensiRekap','getHomeData','getPayrollPreview']
  ,bulkAssignEmployeeShift: ['getShiftManagementData','getAbsensiMatrix','getAbsensiMatrixUser','getAbsensiRekap','getRekapBulananSemua','getPayrollPreview']
  ,saveEmployeeShiftOverride: ['getShiftManagementData','getAbsensiMatrix','getAbsensiMatrixUser','getAbsensiRekap','getRekapBulananSemua','getPayrollPreview']
  ,saveShiftTemplate: ['getShiftManagementData']
  ,ajukanKonfirmasiPulang: ['getAbsensiCameraToday','getAbsensiMatrix','getAbsensiMatrixUser','getNotifikasi','getHomeData']
  ,ajukanKoreksiAbsensi: ['getAbsensiMatrix','getAbsensiMatrixUser','getNotifikasi','getHomeData']
  ,ajukanLembur: ['getNotifikasi','getHomeData']
  ,jawabLemburAtasan: ['getNotifikasi','getHomeData']
  ,putuskanPengajuanAbsensi: ['getAbsensiMatrix','getAbsensiMatrixUser','getAbsensiRekap','getRekapBulananSemua','getAllAbsensiRekap','getPayrollPreview','getPayrollDetail','getHomeData','getNotifikasi']
  ,putuskanLemburPengajuan: ['getAbsensiMatrix','getAbsensiMatrixUser','getAbsensiRekap','getRekapBulananSemua','getAllAbsensiRekap','getPayrollPreview','getPayrollDetail','getHomeData','getNotifikasi']
  ,simpanShiftRentang: ['getShiftManagementData','getAbsensiMatrix','getAbsensiMatrixUser','getAbsensiRekap','getRekapBulananSemua','getAllAbsensiRekap','getPayrollPreview','getPayrollDetail']
 };
 (affected[action] || []).forEach(cacheClearAction);
}

function gasJsonp(action, args, success, failure) {
 var cbName = 'hh_jsonp_' + Date.now() + '_' + Math.floor(Math.random() * 100000);
 var script = document.createElement('script');
 var done = false;
 var cleanup = function() {
 done = true;
 if (script.parentNode) script.parentNode.removeChild(script);
 try { delete window[cbName]; } catch(e) { window[cbName] = undefined; }
 };
 window[cbName] = function(data) {
 cleanup();
 if (success) success(data);
 };
 script.onerror = function() {
 cleanup();
 if (failure) failure(new Error('JSONP request failed'));
 };
 var ts = CACHEABLE.indexOf(action) !== -1 ? '' : '&_t=' + Date.now();
 script.src = GAS_URL + '?action=' + encodeURIComponent(action) +
 '&args=' + encodeURIComponent(JSON.stringify(args || [])) +
 '&callback=' + encodeURIComponent(cbName) + ts;
 document.head.appendChild(script);
 setTimeout(function() {
 if (!done) {
 cleanup();
 if (failure) failure(new Error('JSONP timeout'));
 }
 }, 20000);
}

function gasFetchGet(action, args, success, failure) {
 var ts = CACHEABLE.indexOf(action) !== -1 ? '' : '&_t=' + Date.now();
 var url = GAS_URL + '?action=' + encodeURIComponent(action) + '&args=' + encodeURIComponent(JSON.stringify(args || [])) + ts;
 fetch(url, { redirect: 'follow', cache: 'no-store' })
 .then(function(r) {
 return r.text().then(function(text) {
 if (!r.ok) throw new Error('HTTP ' + r.status + ': ' + text.slice(0, 160));
 try {
 return JSON.parse(text);
 } catch(e) {
 throw new Error('Response GAS bukan JSON: ' + text.slice(0, 160));
 }
 });
 })
 .then(function(data) {
 if (success) success(data);
 })
 .catch(function(err) {
 if (failure) failure(err);
 });
}

function gasFormPost(action, args, success, failure) {
 var iframeName = 'hh_post_' + Date.now() + '_' + Math.floor(Math.random() * 100000);
 var iframe = document.createElement('iframe');
 var form = document.createElement('form');
 var finished = false;

 function addField(name, value) {
 var input = document.createElement('input');
 input.type = 'hidden';
 input.name = name;
 input.value = value;
 form.appendChild(input);
 }
 function cleanup() {
 setTimeout(function() {
 if (form.parentNode) form.parentNode.removeChild(form);
 if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
 }, 800);
 }
 function verifyAttendance(attempt) {
 if (finished) return;
 attempt = attempt || 1;
 gasFetchGet('getAbsensiCameraToday', [args && args[0]], function(res) {
 var latest = res && res.data && res.data[0];
 if (!latest) {
 if (attempt < 4) {
 setTimeout(function() { verifyAttendance(attempt + 1); }, 600);
 return;
 }
 finished = true;
 cleanup();
 if (failure) failure(new Error('Absensi belum tercatat'));
 return;
 }
 finished = true;
 cleanup();
 if (success) success({
 success: latest.status === 'DITERIMA',
 status: latest.status,
 distance: latest.distance || latest.jarak || 0,
 radius: latest.radius || 0,
 msg: latest.catatan || (latest.status === 'DITERIMA' ? 'Absensi diterima' : 'Absensi ditolak')
 });
 }, function(err) {
 if (attempt < 4) {
 setTimeout(function() { verifyAttendance(attempt + 1); }, 600);
 return;
 }
 finished = true;
 cleanup();
 if (failure) failure(err);
 });
 }

 iframe.name = iframeName;
 iframe.style.display = 'none';
 form.method = 'POST';
 form.action = GAS_URL;
 form.target = iframeName;
 form.style.display = 'none';
 addField('action', action);
 addField('args', JSON.stringify(args || []));
 document.body.appendChild(iframe);
 document.body.appendChild(form);
 iframe.onload = function() { setTimeout(function() { verifyAttendance(1); }, 2500); };
 form.submit();
 setTimeout(function() { verifyAttendance(1); }, 700);
 setTimeout(function() {
 if (finished) return;
 finished = true;
 cleanup();
 if (success) success({ success: true, status: 'TERKIRIM', distance: 0, msg: 'Absensi dikirim. Status akan tersinkron otomatis.' });
 }, 3500);
}

// Aksi yang sama tidak dijalankan dua kali bersamaan (prefetch + halaman sering meminta aksi
// yang sama pada pembukaan pertama sehingga Supabase kebanjiran request). Setiap permintaan
// juga diberi batas waktu supaya skeleton/loading tidak menggantung selamanya bila tidak ada
// balasan — kegagalan dilaporkan apa adanya, bukan didiamkan.
var _gasInFlight = {};
var GAS_TIMEOUT_MS = 25000;

// Sesi Supabase bisa kedaluwarsa walau tampilan masih menyimpan data user lama.
// Kalau server menjawab "permission denied"/401, kita paksa kembali ke layar login.
var _paksaLoginUlangTerakhir = 0;
function paksaLoginUlang(pesan) {
 var sekarang = Date.now();
 if (sekarang - _paksaLoginUlangTerakhir < 4000) return;
 _paksaLoginUlangTerakhir = sekarang;
 try {
  if (window.sb && window.sb.auth) window.sb.auth.signOut().catch(function () {});
 } catch (e) {}
 try { localStorage.removeItem('hh_session'); } catch (e) {}
 currentUser = null;
 showToast(pesan || 'Sesi login berakhir. Silakan masuk lagi.');
 openInitialLogin();
}

function pesanSesiTidakValid(payload) {
 var teks = '';
 try {
  teks = String((payload && (payload.message || payload.msg)) || payload || '');
 } catch (e) { teks = ''; }
 if (!teks) return false;
 return /permission denied|JWT|42501|Harus login|Akses ditolak|invalid claim|session/i.test(teks);
}

function gasCall(action, args, success, failure) {
 var cacheKey = action + JSON.stringify(args || []);
 function applyCache(data) {
  if (CACHEABLE.indexOf(action) !== -1) cacheSet(cacheKey, data, cacheTtlForAction(action));
  else invalidateReadCacheAfterMutation(action);
 }
 // Cek cache dulu
 if (CACHEABLE.indexOf(action) !== -1) {
  var cached = cacheGet(cacheKey);
  if (cached) {
   // Balasan cache SELALU dikirim pada tick berikutnya, tidak sinkron. Pemanggil biasanya
   // baru menyiapkan variabel/fungsi setelah memanggil gasCall; balasan sinkron membuat
   // variabel itu belum siap -> "render is not a function" dan skeleton menggantung.
   setTimeout(function () {
    try { if (success) success(cached); } catch (e) { console.error('Callback error [' + action + ']:', e); }
   }, 0);
   return;
  }
 }
 // Gabungkan dengan permintaan yang masih berjalan untuk aksi+argumen yang sama
 var waiters = _gasInFlight[cacheKey];
 if (waiters) { waiters.push({ success: success, failure: failure }); return; }
 waiters = _gasInFlight[cacheKey] = [{ success: success, failure: failure }];

 var selesai = false;
 var jam = setTimeout(function () {
  tutup(false, new Error('Tidak ada balasan dalam ' + (GAS_TIMEOUT_MS / 1000) + ' detik untuk aksi "' + action + '". Periksa koneksi lalu muat ulang halaman.'));
 }, GAS_TIMEOUT_MS);

 function tutup(ok, payload) {
  if (selesai) return;
  selesai = true;
  clearTimeout(jam);
  delete _gasInFlight[cacheKey];
  if (ok) applyCache(payload);
  waiters.forEach(function (w) {
   try {
    if (ok) { if (w.success) w.success(payload); }
    else {
     if (pesanSesiTidakValid(payload)) { paksaLoginUlang('Sesi login berakhir. Silakan masuk lagi.'); return; }
     if (w.failure) w.failure(payload);
    }
   } catch (e) {
    console.error('Callback error [' + action + ']:', e);
   }
  });
 }

 // ====== SUPABASE ASLI dulu (js/real-backend.js), baru fallback DEMO ======
 if (window.realBackendHandles && window.realBackendHandles(action)) {
  window.realBackend(action, args || []).then(function (result) {
   tutup(true, result);
  }).catch(function (err) {
   console.error('[REAL] error, action=' + action, err);
   tutup(false, err);
  });
  return;
 }
 // Data contoh hanya boleh hidup saat pengembangan lokal. Di domain produksi,
 // aksi yang belum tersambung harus gagal terang-terangan agar tidak pernah
 // menampilkan status sukses palsu kepada Owner/karyawan.
 var host = String(window.location.hostname || '').toLowerCase();
 var localDemo = window.location.protocol === 'file:' || host === 'localhost' || host === '127.0.0.1';
 if (!localDemo) {
  tutup(false, new Error('Fitur "' + action + '" belum tersambung ke layanan produksi.'));
  return;
 }
 setTimeout(function () {
  try {
   if (typeof window.mockBackend !== 'function') throw new Error('mock-backend.js belum termuat');
   tutup(true, window.mockBackend(action, args || []));
  } catch (e) {
   console.error('[LOCAL DEMO] mockBackend error, action=' + action, e);
   tutup(false, e);
  }
 }, 220 + Math.random() * 180);
}

// Warm up GAS saat app dibuka — ping dulu supaya tidak cold start saat login
function prefetchCommonData() {
 if (_prefetchStarted || !currentUser) return;
 _prefetchStarted = true;
 var u = currentUser;
 var now = new Date();
 var bulanKey = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
 var jobs = [
 ['getPengumuman', [u.bagian]],
 ['getJobdeskList', []],
 ['getPeraturan', []],
 ['getPapanPeringkat', []],
 ['getNotifikasi', [u.id]]
 ];
 if (u.bagian !== 'Owner' && u.bagian !== 'Finance') {
 jobs.push(['getIzinKaryawan', [u.id]]);
 jobs.push(['getAbsensiMatrixUser', [u.id, bulanKey]]);
 jobs.push(['getPayrollEmployeeSlip', [u.id]]);
 }
 if (u.bagian === 'Owner' || u.bagian === 'Finance') {
 jobs.push(['getKalenderLibur', []]);
 jobs.push(['getIzinPendingCount', []]);
 jobs.push(['getPayrollPreview', [bulanKey]]);
 jobs.push(['getAbsensiMatrix', [bulanKey]]);
 }
 jobs.forEach(function(job, idx) {
 setTimeout(function() { gasCall(job[0], job[1], function(){}, function(){}); }, 650 + idx * 220);
 });
}

function warmUpGAS() {
 if (window.google && google.script && google.script.run) {
 gasCall('ping', [], function(){}, function(){});
 return;
 }
 if (location.hostname.indexOf('github.io') !== -1) {
 gasJsonp('ping', [], function(){}, function(){});
 return;
 }
 fetch(GAS_URL + '?action=ping&args=[]', { redirect: 'follow' }).catch(function(){ gasJsonp('ping', [], function(){}, function(){}); });
}

// Banner pasang aplikasi: muncul hanya saat browser menawarkan install.
function tampilkanBannerInstall() {
 var el = document.getElementById('pwa-install-banner');
 if (!el) return;
 if (isPWAInstalled()) { el.hidden = true; return; }
 var tolak = 0;
 try { tolak = Number(localStorage.getItem('hh_install_ditolak') || 0); } catch (e) {}
 if (tolak && Date.now() - tolak < 7 * 24 * 60 * 60 * 1000) { el.hidden = true; return; }
 el.hidden = false;
}

function tutupBannerInstall() {
 try { localStorage.setItem('hh_install_ditolak', String(Date.now())); } catch (e) {}
 var el = document.getElementById('pwa-install-banner');
 if (el) el.hidden = true;
}

function setupPWAInstall() {
 updatePWAInstallUI();
 if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
 navigator.serviceWorker.register('/sw.js?v=' + APP_VERSION, { scope: '/' }).catch(function(err){ console.warn('Service worker gagal:', err); });
 }
 window.addEventListener('beforeinstallprompt', function(e) {
 e.preventDefault();
 _deferredInstallPrompt = e;
 updatePWAInstallUI();
 });
 window.addEventListener('appinstalled', function() {
 _deferredInstallPrompt = null;
 updatePWAInstallUI();
 showToast('Hosela Hub berhasil diinstall.');
 });
 if (window.matchMedia) {
 var displayMode = window.matchMedia('(display-mode: standalone)');
 if (displayMode.addEventListener) displayMode.addEventListener('change', updatePWAInstallUI);
 }
}

function isPWAInstalled() {
 return !!(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
}

function updatePWAInstallUI() {
 var installed = isPWAInstalled();
 var loginPanel = document.getElementById('login-install-panel');
 var row = document.getElementById('install-app-row');
 if (loginPanel) loginPanel.style.display = installed ? 'none' : 'block';
 if (row) row.style.display = installed ? 'none' : 'flex';
}

function pwaInstallInstruction() {
 var ua = navigator.userAgent || '';
 if (/iphone|ipad|ipod/i.test(ua)) return 'Di iPhone/iPad: tekan tombol Bagikan di Safari, lalu pilih Tambahkan ke Layar Utama.';
 return 'Di Android: buka menu browser (tiga titik), lalu pilih Instal aplikasi atau Tambahkan ke layar utama.';
}

function showPWAInstallHelp(message) {
 var help = document.getElementById('pwa-install-help');
 if (help) {
 help.textContent = message;
 help.style.display = 'block';
 }
 showToast(message);
}

function installApp() {
 if (isPWAInstalled()) {
 showToast('Hosela Hub sudah terinstall di perangkat ini.');
 updatePWAInstallUI();
 return;
 }
 if (!_deferredInstallPrompt) {
 showPWAInstallHelp(pwaInstallInstruction());
 return;
 }
 _deferredInstallPrompt.prompt();
 _deferredInstallPrompt.userChoice.then(function(choice) {
 if (choice && choice.outcome === 'dismissed') showPWAInstallHelp(pwaInstallInstruction());
 }).finally(function() {
 _deferredInstallPrompt = null;
 updatePWAInstallUI();
 });
}

// Navigation history stack untuk swipe back
var _navHistory = [];
var _isBackNavigation = false;

function activeScreenId() {
 var active = document.querySelector('.screen.active');
 return active ? active.id : '';
}

function ensureHomeBackGuard() {
 if (activeScreenId() !== 's-home') return;
 try {
 var state = history.state || {};
 if (state.appGuard) return;
 history.replaceState({ screen: 's-home', homeBase: true }, '', '#home');
 history.pushState({ screen: 's-home', appGuard: true }, '', '#home');
 } catch(e) {}
}

function pcReadSidebarScrollTop(screen) {
 var list = screen && screen.querySelector ? screen.querySelector('.pc-nav-scroll') : null;
 return list ? list.scrollTop : null;
}

function pcRestoreSidebarScroll(screen, scrollTop, activeId) {
 if (scrollTop === null || scrollTop === undefined || !screen) return;
 var list = screen.querySelector('.pc-nav-scroll');
 if (!list) return;
 list.scrollTop = scrollTop;

 // Biasanya menu yang baru ditekan sudah berada di area yang terlihat sehingga
 // posisi tidak berubah sama sekali. Koreksi kecil hanya dilakukan bila tujuan
 // dibuka dari tombol lain dan menu aktif berada di luar viewport sidebar.
 var activeItem = activeId ? list.querySelector('.pc-nav-item[data-screen="' + activeId + '"]') : null;
 if (!activeItem) return;
 var itemTop = activeItem.offsetTop;
 var itemBottom = itemTop + activeItem.offsetHeight;
 if (itemTop < list.scrollTop) list.scrollTop = Math.max(0, itemTop - 8);
 else if (itemBottom > list.scrollTop + list.clientHeight) list.scrollTop = itemBottom - list.clientHeight + 8;
}

function goTo(id) {
 if (id !== 's-absensi-camera') keluarLayarPenuhKamera();
  var prev = document.querySelector('.screen.active');
  var prevId = prev ? prev.id : null;
  var previousSidebarTop = pcReadSidebarScrollTop(prev);
  if (prevId === 's-absensi-camera' && id !== 's-absensi-camera') stopAttendanceCamera();
  if (id !== 's-home') _homeCategoryOpen = false;
  document.querySelectorAll('.screen').forEach(function(s){ s.classList.remove('active'); });
 var el = document.getElementById(id);
 if (!el) return;
 el.classList.add('active');
 updateDesktopNavActive(id);
 pcRestoreSidebarScroll(el, previousSidebarTop, id);
 if (id === 's-home') loadDesktopReports(false);
 try {
  window.scrollTo(0, 0);
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;
 } catch(e) {}
 var c = el.querySelector('.content');
 if (c) c.scrollTop = 0;
 if (prevId && prevId !== id) {
 var skipHistoryPush = false;
 if (_isBackNavigation) {
 skipHistoryPush = true;
 } else if (id === 's-home' && (prevId === 's-login' || prevId === 's-force-pin')) {
 _navHistory = [];
 skipHistoryPush = true;
 } else if (prevId === 's-login' || prevId === 's-force-pin') {
 _navHistory = [];
 skipHistoryPush = true;
 }
 if (!skipHistoryPush && _navHistory[_navHistory.length - 1] !== prevId) _navHistory.push(prevId);
 try {
  if (_isBackNavigation) history.replaceState({ screen: id }, '', '#' + id);
  else history.pushState({ screen: id }, '', '#' + id);
 } catch(e) {}
 }
 // Hapus badge menu yang dibuka + tandai notif menu tsb sebagai dibaca
 if (currentUser && id !== 's-home') {
 document.querySelectorAll('.menu-card').forEach(function(card) {
 var onclick = card.getAttribute('onclick') || '';
 if (onclick.includes("'"+id+"'")) {
 var badge = card.querySelector('.menu-badge');
 if (badge) badge.remove();
 }
 });
 if (id !== 's-notifikasi') {
 gasCall('tandaiMenuDibaca', [currentUser.id, id], function(){});
 }
 }
 try {
 if (id === 's-pengumuman') loadPengumuman();
 if (id === 's-ide') loadIde();
 if (id === 's-jobdesk') loadJobdeskList();
 if (id === 's-kontrak') loadKontrakKaryawan();
 if (id === 's-teguran') loadTeguran();
 if (id === 's-work-checklist') loadWorkChecklist();
 if (id === 's-kalender') loadKalender();
 if (id === 's-manage-users') loadUsers();
 if (id === 's-shift-settings') loadShiftSettings();
 if (id === 's-laporan-absensi') loadLaporanAbsensi();
 if (id === 's-peraturan') loadPeraturan();
 if (id === 's-kpi-check') loadKPICheck();
 if (id === 's-papan-peringkat') loadPapanPeringkat();
 if (id === 's-notifikasi') loadNotifikasi();
 if (id === 's-izin') loadIzin();
 if (id === 's-absensi-camera') loadAbsensiCamera();
 if (id === 's-sanksi-manual') loadSanksiManual();
 if (id === 's-review-telat') loadReviewTelat();
 if (id === 's-catatan-kehadiran') loadAttendanceMatrix();
 if (id === 's-catatan-kehadiran' && typeof loadTeguranSaya === 'function') loadTeguranSaya();
 if (id === 's-shift-saya') loadShiftSayaLayar();
 if (id === 's-absensi-saya' && typeof loadAbsensiSaya === 'function') loadAbsensiSaya(true);
 if (id === 's-persetujuan-absensi' && typeof loadPersetujuanAbsensi === 'function') loadPersetujuanAbsensi();
 if (id === 's-notifikasi' && typeof renderKartuNotifikasiHp === 'function') renderKartuNotifikasiHp();
 if (id === 's-setting-gaji') loadSalarySettings();
 if (id === 's-payroll') loadPayroll();
 if (id === 's-slip-gaji') loadSlipGaji();
 if (id === 's-kelola-izin') { loadKelolaIzin(); }
 if (id === 's-home') loadHome();
 if (id === 's-daftar') loadDaftarOptions();
 } catch(routeErr) {
 console.error('Route error:', id, routeErr);
 showToast('Menu gagal dibuka. Coba lagi.');
 }
 if (id === 's-home') setTimeout(ensureHomeBackGuard, 50);
}

function goBack() {
 var target = _navHistory.length ? _navHistory.pop() : 's-home';
 if (!document.getElementById(target)) target = 's-home';
 _isBackNavigation = true;
 try {
  goTo(target);
 } finally {
  _isBackNavigation = false;
 }
}

document.querySelectorAll('.back-btn').forEach(function(button) {
 button.setAttribute('aria-label', 'Kembali ke halaman sebelumnya');
 button.setAttribute('title', 'Kembali');
});

// Handle browser back button / swipe back
window.addEventListener('popstate', function(e) {
 if (_allowAppExit) return;
 if (_sideMenuOpen) {
 closeSideMenu(true);
 setTimeout(ensureHomeBackGuard, 20);
 return;
 }
 if (_homeCategoryOpen) {
 closeHomeCategory(true);
 setTimeout(ensureHomeBackGuard, 20);
 return;
 }
 var activeId = activeScreenId();
 if (activeId === 's-home') {
 var now = Date.now();
 if (now - _lastHomeBackAt < 2200) {
 _lastHomeBackAt = 0;
 _allowAppExit = true;
 setTimeout(function(){ history.back(); }, 0);
 return;
 }
 _lastHomeBackAt = now;
 showToast(HOME_EXIT_TOAST);
 ensureHomeBackGuard();
 return;
 }
 if (_navHistory.length > 0) {
 goBack();
 } else {
 // Tidak ada history — push state lagi supaya tidak keluar app
 try { history.pushState({ screen: activeId || 's-home', appGuard: true }, '', location.href); } catch(err) {}
 }
});

// Deteksi touch device untuk preview button
var isTouchDevice = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);

function showPinLoading(loading) {
 var spinner = document.getElementById('pin-spinner');
 var btn = document.getElementById('login-btn');
 if (spinner) spinner.style.display = loading ? 'flex' : 'none';
 if (btn) { btn.textContent = loading ? 'Memverifikasi...' : 'Masuk'; btn.disabled = loading; }
}

function gantiAkun() {
 localStorage.removeItem('hh_username');
 clearLoginSession();
 if (window.sb && window.sb.auth) window.sb.auth.signOut().catch(function(){});
 _prefetchStarted = false;
 _homeLoaded = false;
 _homeLoadedUserId = '';
 document.getElementById('login-username').value = '';
 document.getElementById('username-group').style.display = 'block';
 document.getElementById('login-username').focus();
}

var DAFTAR_BAGIAN_ORDER = [
 'Gudang',
 'Live Streaming',
 'Content Creator',
 'Marketplace & Ecommerce',
 'Digital Marketing',
 'Customer Service',
 'Purchasing & Inventory',
 'Operasional & Fulfillment',
 'Keuangan & Administrasi',
 'HR & General Affairs',
 'Product & Merchandising'
];

var DEFAULT_DAFTAR_OPTIONS = {
 'Gudang': [
  'Admin Gudang & Stok', 'Staff Inbound', 'Picker', 'Admin Packing',
  'Quality Control Packing', 'Kepala Gudang'
 ],
 'Live Streaming': [
  'Live Streamer', 'Moderator Live', 'Operator Live', 'Koordinator Live Streaming'
 ],
 'Content Creator': [
  'Content Creator', 'Scriptwriter / Copywriter', 'Video Editor',
  'Graphic Designer', 'Fotografer Produk', 'Content Lead'
 ],
 'Marketplace & Ecommerce': [
  'Admin Marketplace', 'Customer Service Marketplace', 'Listing Specialist',
  'Promo & Campaign Specialist', 'Marketplace Ads Specialist', 'Ecommerce Supervisor'
 ],
 'Digital Marketing': [
  'Social Media Specialist', 'Performance Ads Specialist',
  'Affiliate & KOL Specialist', 'CRM & Retention Specialist', 'Digital Marketing Lead'
 ],
 'Customer Service': [
  'Customer Service Chat', 'Customer Service Komplain & Retur',
  'Customer Experience Specialist', 'Customer Service Lead'
 ],
 'Purchasing & Inventory': [
  'Purchasing Staff', 'Supplier Coordinator', 'Inventory Control', 'Purchasing Supervisor'
 ],
 'Operasional & Fulfillment': [
  'Admin Pesanan', 'Fulfillment Staff', 'Staff Retur & Refund',
  'Koordinator Operasional', 'Operations Manager'
 ],
 'Keuangan & Administrasi': [
  'Admin Keuangan', 'Accounting Staff', 'Accounts Payable / Receivable',
  'Admin Pajak', 'Supervisor Keuangan'
 ],
 'HR & General Affairs': [
  'HR Admin', 'Recruitment & People Operations', 'General Affairs Staff', 'HRGA Supervisor'
 ],
 'Product & Merchandising': [
  'Product Research', 'Merchandiser', 'Product Development',
  'Catalog Specialist', 'Product Lead'
 ]
};

var DAFTAR_BAGIAN_ALIASES = {
 'packing': 'Gudang',
 'live': 'Live Streaming',
 'ecommerce': 'Marketplace & Ecommerce'
};

var _daftarOptions = null;

function mergeDaftarOptions(serverData) {
 var merged = {};
 DAFTAR_BAGIAN_ORDER.forEach(function(bagian) {
  merged[bagian] = (DEFAULT_DAFTAR_OPTIONS[bagian] || []).slice();
 });
 Object.keys(serverData || {}).forEach(function(bagian) {
  var cleanBagian = String(bagian || '').trim();
  var normalizedBagian = cleanBagian.toLowerCase();
  if (!cleanBagian || normalizedBagian === 'owner' || normalizedBagian === 'finance') return;
  cleanBagian = DAFTAR_BAGIAN_ALIASES[normalizedBagian] || cleanBagian;
  if (!merged[cleanBagian]) merged[cleanBagian] = [];
  var list = Array.isArray(serverData[bagian]) ? serverData[bagian] : [];
  list.forEach(function(jabatan) {
   jabatan = String(jabatan || '').trim();
   if (jabatan && merged[cleanBagian].indexOf(jabatan) === -1) merged[cleanBagian].push(jabatan);
  });
 });
 return merged;
}

function normalizeDaftarBagianName(bagian) {
 var clean = String(bagian || '').trim();
 return DAFTAR_BAGIAN_ALIASES[clean.toLowerCase()] || clean;
}

function getOrderedDaftarBagian(data) {
 var keys = Object.keys(data || {});
 keys.sort(function(a, b) {
  var ai = DAFTAR_BAGIAN_ORDER.indexOf(a), bi = DAFTAR_BAGIAN_ORDER.indexOf(b);
  if (ai === -1) ai = 999;
  if (bi === -1) bi = 999;
  return ai === bi ? a.localeCompare(b, 'id') : ai - bi;
 });
 return keys;
}

function setDaftarSelectOptions(selectEl, placeholder, values) {
 selectEl.innerHTML = '';
 var first = document.createElement('option');
 first.value = '';
 first.textContent = placeholder;
 selectEl.appendChild(first);
 (values || []).forEach(function(value) {
  var option = document.createElement('option');
  option.value = value;
  option.textContent = value;
  selectEl.appendChild(option);
 });
}

function loadDaftarOptions() {
 var bagianEl = document.getElementById('daftar-bagian');
 var jabatanEl = document.getElementById('daftar-jabatan');
 if (!bagianEl || !jabatanEl) return;
 if (_daftarOptions) { populateDaftarBagian(_daftarOptions); return; }
 _daftarOptions = mergeDaftarOptions();
 populateDaftarBagian(_daftarOptions);
 jabatanEl.disabled = true;
 bagianEl.setAttribute('aria-busy', 'true');
 gasCall('getDaftarOptions', [], function(r) {
  if (r && r.success && r.data) _daftarOptions = mergeDaftarOptions(r.data);
  bagianEl.removeAttribute('aria-busy');
  populateDaftarBagian(_daftarOptions);
 }, function() {
  bagianEl.removeAttribute('aria-busy');
  populateDaftarBagian(_daftarOptions);
 });
}

function populateDaftarBagian(data) {
 var el = document.getElementById('daftar-bagian');
 if (!el) return;
 var current = el.value;
 var keys = getOrderedDaftarBagian(data);
 setDaftarSelectOptions(el, '-- Pilih Bagian --', keys);
 if (current && data[current]) el.value = current;
 onDaftarBagianChange();
}

function onDaftarBagianChange() {
 var bagian = document.getElementById('daftar-bagian').value;
 var jabEl = document.getElementById('daftar-jabatan');
 if (!bagian || !_daftarOptions || !_daftarOptions[bagian]) {
  setDaftarSelectOptions(jabEl, '-- Pilih Bagian dulu --', []);
  jabEl.disabled = true;
  return;
 }
 var jabatanList = _daftarOptions[bagian];
 setDaftarSelectOptions(jabEl, jabatanList.length ? '-- Pilih Jabatan --' : '-- Jabatan belum tersedia --', jabatanList);
 jabEl.disabled = !jabatanList.length;
}

function submitDaftarAkun() {
 var nama    = (document.getElementById('daftar-nama').value || '').trim();
 var email   = (document.getElementById('daftar-email').value || '').trim();
 var bagian  = (document.getElementById('daftar-bagian').value || '').trim();
 var jabatan = (document.getElementById('daftar-jabatan').value || '').trim();
 var sandi   = document.getElementById('daftar-sandi').value || '';
 var sandi2  = document.getElementById('daftar-sandi2').value || '';
 var errEl   = document.getElementById('daftar-error');
 var btn     = document.getElementById('daftar-btn');
 errEl.textContent = ''; errEl.style.color = '#dc2626';
 if (!nama)   { errEl.textContent = 'Nama lengkap wajib diisi'; return; }
 if (!email || email.indexOf('@') === -1) { errEl.textContent = 'Email valid wajib diisi'; return; }
 if (!bagian) { errEl.textContent = 'Silakan pilih bagian'; return; }
 if (!jabatan){ errEl.textContent = 'Silakan pilih jabatan'; return; }
 if (!sandi)  { errEl.textContent = 'Kata sandi tidak boleh kosong'; return; }
 if (sandi.length < 6) { errEl.textContent = 'Kata sandi minimal 6 karakter'; return; }
 if (sandi !== sandi2) { errEl.textContent = 'Konfirmasi kata sandi tidak cocok'; return; }
 btn.disabled = true;
 document.getElementById('daftar-spinner').style.display = 'flex';
 gasCall('daftarAkun', [nama, bagian, jabatan, sandi, email], function(r) {
  btn.disabled = false;
  document.getElementById('daftar-spinner').style.display = 'none';
  if (r && r.success) {
   errEl.style.color = '#16a34a';
   errEl.textContent = r.msg || 'Akun berhasil dibuat!';
   document.getElementById('daftar-nama').value = '';
   document.getElementById('daftar-email').value = '';
   document.getElementById('daftar-bagian').value = '';
   setDaftarSelectOptions(document.getElementById('daftar-jabatan'), '-- Pilih Bagian dulu --', []);
   document.getElementById('daftar-jabatan').disabled = true;
   document.getElementById('daftar-sandi').value = '';
   document.getElementById('daftar-sandi2').value = '';
   setTimeout(function() { goTo('s-login'); errEl.textContent = ''; }, 2500);
  } else {
   errEl.textContent = (r && r.msg) ? r.msg : 'Pendaftaran gagal, coba lagi.';
  }
 }, function() {
  btn.disabled = false;
  document.getElementById('daftar-spinner').style.display = 'none';
  errEl.textContent = 'Koneksi gagal. Periksa internet dan coba lagi.';
 });
}

// Tombol "Lihat" pada kolom sandi (membantu karyawan memeriksa ketikan).
function toggleLihatSandi() {
 var input = document.getElementById('login-password');
 var btn = document.getElementById('login-password-toggle');
 if (!input || !btn) return;
 var tampil = input.type === 'password';
 input.type = tampil ? 'text' : 'password';
 btn.textContent = tampil ? 'Sembunyi' : 'Lihat';
}

// Saat keyboard HP terbuka, gulir kolom yang sedang diisi ke tengah layar.
function siapkanScrollLogin() {
 ['login-username', 'login-password', 'lupa-sandi-input'].forEach(function(id) {
  var el = document.getElementById(id);
  if (!el || el.getAttribute('data-scroll') === '1') return;
  el.setAttribute('data-scroll', '1');
  el.addEventListener('focus', function() {
   setTimeout(function() {
    try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { el.scrollIntoView(); }
   }, 260);
  });
 });
}

// Lupa sandi: kirim tautan reset ke Gmail terdaftar.
function setStatusLupa(teks, error) {
 var el = document.getElementById('lupa-sandi-status');
 if (!el) return;
 el.textContent = teks || '';
 el.classList.toggle('is-error', !!error);
}

function bukaLupaSandi() {
 var panel = document.getElementById('lupa-sandi-panel');
 if (panel) panel.hidden = false;
 setStatusLupa('');
 var isi = document.getElementById('lupa-sandi-input');
 if (isi) {
  isi.value = (document.getElementById('login-username') || {}).value || '';
  isi.focus();
 }
}

function tutupLupaSandi() {
 var panel = document.getElementById('lupa-sandi-panel');
 if (panel) panel.hidden = true;
 setStatusLupa('');
}

// Kirim tautan reset ke email terdaftar. Tautan dibuka -> aplikasi menampilkan
// layar "Sandi Baru" (tanpa kode OTP, karena Supabase mengirim tautan).
function kirimTautanReset() {
 var input = document.getElementById('lupa-sandi-input');
 var btn = document.getElementById('lupa-sandi-btn');
 var nilai = ((input && input.value) || '').trim();
 if (!nilai) { setStatusLupa('Isi email atau nama pengguna dulu.', true); return; }
 if (btn) { btn.disabled = true; btn.textContent = 'Mengirim...'; }
 setStatusLupa('Mengirim tautan reset...');
 gasCall('resetPasswordEmail', [nilai], function(r) {
  if (btn) { btn.disabled = false; btn.textContent = 'Kirim tautan reset'; }
  if (!r || r.success === false) {
   setStatusLupa((r && r.msg) || 'Gagal mengirim tautan reset.', true);
   return;
  }
  setStatusLupa('Tautan reset sudah dikirim ke ' + (r.email || 'email terdaftar') +
   '. Buka Gmail (cek juga Spam), lalu klik tautannya untuk membuat sandi baru.');
  showToast('Tautan reset dikirim ke email terdaftar.');
 }, function() {
  if (btn) { btn.disabled = false; btn.textContent = 'Kirim tautan reset'; }
  setStatusLupa('Koneksi gagal. Coba lagi.', true);
 });
}

// Layar "buat sandi baru" (dibuka dari tautan reset di email).
function tampilkanResetSandi() {
 document.querySelectorAll('.screen').forEach(function(s){ s.classList.remove('active'); s.style.display = 'none'; });
 var sc = document.getElementById('s-reset-sandi');
 if (sc) { sc.classList.add('active'); sc.style.display = 'block'; }
 if (window.sb && window.sb.auth) {
  window.sb.auth.getUser().then(function(r) {
   var el = document.getElementById('sandi-baru-email');
   if (el && r && r.data && r.data.user) el.textContent = r.data.user.email || '-';
  }).catch(function(){});
 }
}

// Supabase menolak sandi yang sama dengan sandi saat ini. Supaya karyawan bebas
// memakai sandi apa pun (termasuk sandi lama), lakukan dua langkah: set sandi acak
// sementara lalu set sandi yang diinginkan.
function simpanSandiTanpaBatas(sandi) {
 return window.sb.auth.updateUser({ password: sandi }).then(function(r) {
  if (r.error) {
   var pesan = String(r.error.message || '');
   if (/different from the old password|should be different|sama dengan/i.test(pesan)) {
    var sementara = 'Hosela-' + Math.random().toString(36).slice(2, 10) + '!' + Date.now().toString().slice(-4);
    return window.sb.auth.updateUser({ password: sementara }).then(function() {
     return window.sb.auth.updateUser({ password: sandi });
    });
   }
  }
  return r;
 });
}

function simpanSandiBaru() {
 var a = (document.getElementById('sandi-baru') || {}).value || '';
 var b = (document.getElementById('sandi-baru-ulang') || {}).value || '';
 var err = document.getElementById('sandi-baru-error');
 var btn = document.getElementById('sandi-baru-btn');
 if (err) err.textContent = '';
 if (a.length < 6) { if (err) err.textContent = 'Sandi minimal 6 karakter.'; return; }
 if (a !== b) { if (err) err.textContent = 'Ulangan sandi tidak sama.'; return; }
 if (btn) { btn.disabled = true; btn.textContent = 'Menyimpan...'; }
 simpanSandiTanpaBatas(a).then(function(r) {
  if (btn) { btn.disabled = false; btn.textContent = 'Simpan sandi baru'; }
  if (r.error) { if (err) err.textContent = r.error.message; return; }
  showToast('Sandi baru tersimpan. Silakan masuk.');
  window.sb.auth.signOut().catch(function(){});
  try { history.replaceState(null, '', location.pathname); } catch (e) {}
  document.querySelectorAll('.screen').forEach(function(s){ s.classList.remove('active'); s.style.display = 'none'; });
  var login = document.getElementById('s-login');
  if (login) { login.classList.add('active'); login.style.display = 'block'; }
 }).catch(function(e) {
  if (btn) { btn.disabled = false; btn.textContent = 'Simpan sandi baru'; }
  if (err) err.textContent = (e && e.message) || 'Gagal menyimpan sandi.';
 });
}

function doLogin() {
 var username = document.getElementById('login-username').value.trim();
 var password = (document.getElementById('login-password').value || '').trim();
 var errEl = document.getElementById('pin-error');
 if (!username) { errEl.textContent = 'Nama pengguna tidak boleh kosong'; return; }
 if (!password) { errEl.textContent = 'Kata sandi tidak boleh kosong'; return; }
 errEl.textContent = '';
 showPinLoading(true);
 gasCall('validateLogin', [username, password], function(r) {
 showPinLoading(false);
 if (r.success) {
 currentUser = r.user;
 // Simpan username di localStorage supaya tidak perlu ketik lagi
 localStorage.setItem('hh_username', username);
 document.getElementById('login-password').value = '';
 if (r.isDefaultPassword) {
 document.querySelectorAll('.screen').forEach(function(s){ s.classList.remove('active'); });
 document.getElementById('s-paksa-ganti-pin').classList.add('active');
 return;
 }
 saveLoginSession(r.user, username);
 _navHistory = [];
 history.replaceState({ screen: 's-home' }, '', '#home');
 goTo('s-home');
 } else {
 errEl.textContent = (r && r.msg) ? (r.msg + ' — periksa huruf besar/kecil dan spasi di akhir sandi.') : 'Nama pengguna atau kata sandi salah.';
 document.getElementById('login-password').value = '';
 }
 }, function() {
 showPinLoading(false);
 document.getElementById('pin-error').textContent = 'Koneksi gagal. Coba lagi.';
 });
}

// Pengingat wajib baca peraturan: tampil sampai karyawan menekan "Saya sudah membaca".
// Sumber kebenaran = server (rule_acknowledgements). Bila fitur belum aktif (migrasi 057
// belum dijalankan) pengingat disembunyikan agar tidak muncul pengingat yang tak bisa hilang.
var _wajibBaca = { dicek: false, sudah: null };

function sembunyikanWajibBaca() {
 var el = document.getElementById('wajib-baca-peraturan');
 if (el) el.hidden = true;
}

function tampilkanWajibBaca() {
 var el = document.getElementById('wajib-baca-peraturan');
 if (!el) return;
 var ikon = document.getElementById('wajib-baca-icon');
 if (ikon && !ikon.innerHTML.trim()) ikon.innerHTML = uiIcon('file');
 el.hidden = false;
}

function refreshWajibBacaPeraturan(paksa) {
 if (!currentUser) { sembunyikanWajibBaca(); return; }
 if (_wajibBaca.dicek && !paksa) {
  if (_wajibBaca.sudah) sembunyikanWajibBaca(); else tampilkanWajibBaca();
  return;
 }
 _wajibBaca.dicek = true;
 gasCall('getStatusBacaPeraturan', [], function(status) {
  if (status && status.tanggal) {
   _wajibBaca.sudah = true;
   sembunyikanWajibBaca();
  } else {
   _wajibBaca.sudah = false;
   tampilkanWajibBaca();
  }
 }, function() {
  _wajibBaca.sudah = true;
  sembunyikanWajibBaca();
 });
}

// Shortcut PWA & tombol notifikasi HP: /?goto=... membuka layar terkait.
// (26 Des: sebelumnya fungsi ini tidak pernah dipanggil, kini dipanggil saat Beranda siap.)
var PETA_GOTO = {
 camera: 's-absensi-camera',
 absensi: 's-absensi-camera',
 slip: 's-slip-gaji',
 gaji: 's-slip-gaji',
 peraturan: 's-peraturan',
 aturan: 's-peraturan',
 notifikasi: 's-notifikasi',
 'absensi-saya': 's-absensi-saya',
 persetujuan: 's-persetujuan-absensi'
};
var GOTO_FORM_ABSENSI = { 'konfirmasi-pulang': 'konfirmasi', 'ajukan-lembur': 'lembur', 'pengingat-pulang': 'pengingat' };

function bukaTautanAplikasi(params) {
 if (!params || !currentUser) return false;
 var goto = String((params.get && params.get('goto')) || '').toLowerCase();
 if (!goto) return false;
 var tgl = String((params.get && params.get('tgl')) || '');
 if (GOTO_FORM_ABSENSI[goto] && typeof bukaAbsensiSayaDengan === 'function') {
  if (currentUser.bagian === 'Owner' || currentUser.bagian === 'Finance') { goTo('s-home'); return true; }
  bukaAbsensiSayaDengan(GOTO_FORM_ABSENSI[goto], /^\d{4}-\d{2}-\d{2}$/.test(tgl) ? tgl : '');
  return true;
 }
 var tujuan = PETA_GOTO[goto];
 if (!tujuan || !document.getElementById(tujuan)) return false;
 goTo(tujuan);
 return true;
}

function bukaGotoAwal() {
 if (!_gotoAwal) return;
 var params;
 try { params = new URLSearchParams(location.search || ''); } catch (e) { params = null; }
 if (!params || !params.get('goto')) { params = new URLSearchParams('goto=' + encodeURIComponent(_gotoAwal)); }
 _gotoAwal = '';
 try { history.replaceState({ screen: 's-home' }, '', location.pathname + '#home'); } catch (e) {}
 setTimeout(function() { bukaTautanAplikasi(params); }, 120);
}

// Siapa yang boleh melihat menu "Shift Saya": karyawan (bukan Owner/Finance)
// yang sudah dicentang "Izinkan pilih shift sendiri" oleh Owner.
function bolehMenuShiftSaya(u) {
 if (!u) return false;
 if (u.bagian === 'Owner' || u.bagian === 'Finance') return false;
 return u.boleh_pilih_shift === true || u.bolehPilihShift === true;
}

// Kalau karyawan sudah absen pulang tetapi checklist belum diisi (mis. aplikasi
// ditutup sebelum mengisi), popup wajib dimunculkan lagi saat Home dibuka.
var _checklistTertundaDitanya = false;
function cekChecklistTertunda() {
 if (_checklistTertundaDitanya) return;
 if (!currentUser || currentUser.bagian === 'Owner' || currentUser.bagian === 'Finance') return;
 if (typeof workChecklistOpenAfterCheckout !== 'function') return;
 gasCall('checkMyChecklistPending', [], function (r) {
  if (r && r.pending) {
   _checklistTertundaDitanya = true;
   setTimeout(function () { workChecklistOpenAfterCheckout(); }, 700);
  }
 }, function () {});
}

function loadHome(forceRefresh) {
 var u = currentUser;
 if (!u) return;
 if (!forceRefresh && _homeLoaded && _homeLoadedUserId === u.id) {
 startHomeClock();
 return;
 }
 _homeLoaded = true;
 _homeLoadedUserId = u.id;
 // GAS CacheService mengelola cache server-side — tidak perlu bust dari frontend

 // Kata-kata semangat rotasi harian
 var quotes = [
 'Kerja keras hari ini adalah fondasi sukses hari esok.',
 'Setiap paket yang dikirim adalah bukti kerja kerasmu.',
 'Tim yang solid dimulai dari dirimu sendiri.',
 'Fokus, konsisten, dan hasil terbaik akan mengikuti.',
 'Hari baru, semangat baru. Yuk tunjukkan yang terbaik!',
 'Keberhasilan tim adalah keberhasilan kita bersama.',
 'Kerjakan dengan hati, hasilnya pasti luar biasa.',
 'Setiap langkah kecilmu membawa Hosela makin maju.',
 'Pelanggan puas dimulai dari kamu yang bekerja sungguh-sungguh.',
 'Jadilah yang terbaik di posisimu hari ini.',
 'Semangat pagi! Mari berikan yang terbaik untuk tim.',
 'Konsistensi kecil setiap hari menghasilkan perubahan besar.',
 'Tugasmu hari ini adalah investasi terbaik untuk masa depanmu.',
 'Satu pekerjaan selesai dengan baik lebih berharga dari seribu rencana.',
 'Kamu adalah bagian penting dari kesuksesan Hosela.',
 'Lakukan yang terbaik hari ini, biarkan hasil berbicara sendiri.',
 'Semangat yang kamu bawa hari ini menular ke seluruh tim.',
 'Tidak ada kerja keras yang sia-sia, semuanya akan terbayar.',
 'Bangga dengan pekerjaanmu, karena kamu yang membuatnya berarti.',
 'Bersama kita bisa, bersama kita maju. Selamat bekerja!',
 ];
 var today = new Date();
 var dayIndex = today.getFullYear() * 365 + today.getMonth() * 31 + today.getDate();
 var quote = quotes[dayIndex % quotes.length];

 document.getElementById('home-name').textContent = u.nama;

 // Jabatan badge
 var jabatanConfig = {
 'Owner': { cls:'jab-owner', icon:'user' },
 'Finance': { cls:'jab-finance', icon:'card' },
 'Kepala Gudang': { cls:'jab-kepala', icon:'building' },
 'Admin Ecommerce': { cls:'jab-ecommerce',icon:'cart' },
 'Host Live': { cls:'jab-live', icon:'target' },
 'Admin Packing': { cls:'jab-packing', icon:'package' },
 };
 var jabConf = jabatanConfig[u.jabatan] || { cls:'jab-packing', icon:'user' };
 document.getElementById('home-jabatan-badge').innerHTML =
 '<span class="jabatan-badge '+jabConf.cls+'">'+uiIcon(jabConf.icon)+' '+u.jabatan.toUpperCase()+'</span>';

 // Quote motivasi
 document.getElementById('home-quote').textContent = '"'+quote+'"';
 startHomeClock();

 var menus = [
 {id:'s-jobdesk', icon:'clipboard', bg:'#dbeafe', label:'Jobdesk', sub:'Tugas & tanggung jawab'},
 {id:'s-work-checklist', icon:'check', bg:'#dcfce7', label:'Checklist Kerja', sub:'Tugas harian & terjadwal'},
 {id:'s-pengumuman', icon:'megaphone', bg:'#fef3c7', label:'Pengumuman', sub:'Info dari owner'},
 {id:'s-ide', icon:'idea', bg:'#d1fae5', label:'Ide Tim', sub:'Sampaikan idemu'},
 {id:'s-papan-peringkat', icon:'trophy', bg:'#fef3c7', label:'Papan Peringkat', sub:'Kinerja tim'},
 {id:'s-peraturan', icon:'file', bg:'#ede9fe', label:'Peraturan', sub:'Tata tertib kantor'},
 ];
 menus.push({id:'s-notifikasi', icon:'bell', bg:'#fee2e2', label:'Notifikasi', sub:'Peringatan & info'});
 menus.push({id:'s-absensi-camera', icon:'camera', bg:'#e8f0ff', label:'Absensi Kamera', sub:'Foto & lokasi kantor'});
 menus.push({id:'s-catatan-kehadiran', icon:'calendar', bg:'#e8f0ff', label:'Catatan Kehadiran', sub:'Riwayat masuk & pulang'});
 // Absensi Saya (26 Des): koreksi, konfirmasi pulang, lembur. Owner/Finance tidak memakai absensi.
 if (u.bagian !== 'Owner' && u.bagian !== 'Finance')
  menus.push({id:'s-absensi-saya', icon:'calendar', bg:'#fee2e2', label:'Absensi Saya', sub:'Koreksi, konfirmasi pulang, lembur'});
 // Penyetuju konfirmasi pulang, koreksi, dan lembur = Ko + Desi (keputusan Ko 26 Des).
 if (u.bagian === 'Owner' || u.bagian === 'Finance')
  menus.push({id:'s-persetujuan-absensi', icon:'check', bg:'#dcfce7', label:'Persetujuan Absensi', sub:'Konfirmasi pulang, koreksi, lembur'});
 menus.push({id:'s-izin', icon:'edit', bg:'#d1fae5', label:'Izin / Sakit', sub:'Ajukan ketidakhadiran'});
  // Menu Shift Saya HANYA untuk karyawan yang diizinkan Owner (boleh_pilih_shift).
  if (bolehMenuShiftSaya(u))
   menus.push({id:'s-shift-saya', icon:'clock', bg:'#e0f2fe', label:'Shift Saya', sub:'Atur shift kemarin/hari ini/besok'});
if (u.bagian !== 'Owner' && u.bagian !== 'Finance')
menus.push({id:'s-slip-gaji', icon:'receipt', bg:'#e0f2fe', label:'Slip Gaji', sub:'Riwayat gaji kamu'});
 if (u.bagian === 'Owner' || u.bagian === 'Finance')
 menus.push({id:'s-kalender', icon:'calendar', bg:'#fee2e2', label:'Kalender Libur', sub:'Atur hari libur'});
 if (u.bagian === 'Finance') {
 menus.push({id:'s-shift-settings', icon:'clock', bg:'#e0f2fe', label:'Pengaturan Shift', sub:'Atur jam kerja tim'});
 menus.push({id:'s-kelola-izin', icon:'check', bg:'#d1fae5', label:'Kelola Izin', sub:'Setujui pengajuan'});
 menus.push({id:'s-kpi-check', icon:'clipboard', bg:'#fef3c7', label:'KPI Checklist', sub:'Update KPI kamu'});
 menus.push({id:'s-sanksi-manual', icon:'scale', bg:'#fce7f3', label:'Penghargaan & Denda', sub:'Denda dan penghargaan manual'});
 menus.push({id:'s-review-telat', icon:'check', bg:'#fff7ed', label:'Review Telat', sub:'Toleransi izin telat'});
 menus.push({id:'s-payroll', icon:'card', bg:'#ede9fe', label:'Penggajian', sub:'Pratinjau dan terbitkan slip'});
 menus.push({id:'s-kontrak', icon:'file', bg:'#ede9fe', label:'Kontrak Karyawan', sub:'Training & kontrak tim'});
 menus.push({id:'s-teguran', icon:'alert', bg:'#fee2e2', label:'Teguran & SP', sub:'Teguran lisan sampai SP3'});
 }
 if (u.bagian === 'Owner') {
 menus.push({id:'s-shift-settings', icon:'clock', bg:'#e0f2fe', label:'Pengaturan Shift', sub:'Atur jam kerja tim'});
 menus.push({id:'s-manage-users', icon:'users', bg:'#fef3c7', label:'Pendaftar & Akses', sub:'Pantau dan kelola akun'});
 // Owner sebelumnya TIDAK punya cara melihat/menyetujui pengajuan izin (menu itu
 // hanya ada untuk Finance). Ko minta bisa melihatnya sendiri.
 menus.push({id:'s-kelola-izin', icon:'check', bg:'#d1fae5', label:'Kelola Izin', sub:'Setujui pengajuan karyawan'});
 menus.push({id:'s-laporan-absensi', icon:'chart', bg:'#e0f2fe', label:'Laporan Absensi', sub:'Rekap kehadiran'});
 menus.push({id:'s-sanksi-manual', icon:'scale', bg:'#fce7f3', label:'Penghargaan & Denda', sub:'Denda dan penghargaan manual'});
 menus.push({id:'s-review-telat', icon:'check', bg:'#fff7ed', label:'Review Telat', sub:'Toleransi izin telat'});
 menus.push({id:'s-payroll', icon:'card', bg:'#ede9fe', label:'Penggajian', sub:'Tinjau gaji tim'});
 menus.push({id:'s-kontrak', icon:'file', bg:'#ede9fe', label:'Kontrak Karyawan', sub:'Training & kontrak tim'});
 menus.push({id:'s-teguran', icon:'alert', bg:'#fee2e2', label:'Teguran & SP', sub:'Teguran lisan sampai SP3'});
 }
 menus.push({id:'s-ganti-pin', icon:'lock', bg:'#f1f5f9', label:'Ganti Sandi', sub:'Ubah PIN login kamu'});
 var prevBtn = document.querySelector('.preview-btn');
 if (prevBtn) prevBtn.style.display = (!isTouchDevice && (u.bagian === 'Owner' || u.bagian === 'Finance')) ? 'flex' : 'none';
 document.getElementById('home-menu').innerHTML = renderHomeMenuSections(menus);
 window._homeMenus = menus;
 applyDesktopNavigation();
 loadDesktopReports(true);
 if (typeof cekChecklistTertunda === 'function') setTimeout(cekChecklistTertunda, 1200);
 setTimeout(function () { if (typeof terapkanBadgePersetujuan === 'function') terapkanBadgePersetujuan(); }, 900);
 if (typeof cekTanggalMulaiKerja === 'function') cekTanggalMulaiKerja();
 if (typeof pastikanLanggananPush === 'function') setTimeout(pastikanLanggananPush, 700);
 bukaGotoAwal();
 applyLanguageText();
 setTimeout(prefetchCommonData, 450);

 // Reward dilengkapi saat data Home tiba; jangan bikin halaman awal terasa tertahan.
 var rewardSection = document.getElementById('reward-section');
 if (rewardSection && !rewardSection.querySelector('.reward-card')) rewardSection.innerHTML = renderRewardLoading();

 // Spinner profile card hanya untuk karyawan biasa
 if (u.bagian !== 'Owner' && u.bagian !== 'Finance') {
 document.getElementById('profile-card').innerHTML =
 '<div style="background:#fff;border-radius:14px;border:1px solid var(--gray-border);padding:16px;margin-bottom:10px;display:flex;align-items:center;gap:14px">'+
 '<div style="width:54px;height:54px;border-radius:50%;background:var(--blue-light);display:flex;align-items:center;justify-content:center;flex-shrink:0">'+
 '<div style="width:24px;height:24px;border:3px solid rgba(14,79,163,0.2);border-top:3px solid var(--blue);border-radius:50%;animation:spin .7s linear infinite"></div></div>'+
 '<div style="flex:1"><div class="skeleton" style="height:14px;width:60%;margin-bottom:8px"></div>'+
 '<div class="skeleton" style="height:10px;width:40%;margin-bottom:8px"></div>'+
 '<div class="skeleton" style="height:16px;width:80%"></div></div></div>';
 }

 gasCall('getHomeData', [u.id, u.bagian], function(d) {
 window._lastHomeData = d;
 // Pengumuman — index 0 adalah terbaru (sudah di-reverse di GAS)
 if (d.pengumuman && d.pengumuman.length > 0) {
 var latestPeng = d.pengumuman[0];
 document.getElementById('home-ann-text').textContent = latestPeng.judul;
 document.getElementById('home-ann-banner').style.display = 'flex';
 }
 // Reward slider - hanya tampilkan karyawan ranking 1
 var rwdList = (d.rewards && d.rewards.length > 0) ? d.rewards : (d.reward ? [d.reward] : []);
 if (rwdList.length > 0) {
 var cards = rwdList.map(function(r, i) {
 return '<div style="min-width:100%;padding:0 2px">'+
 '<div class="reward-card" style="margin:0">'+
 '<div class="reward-label">BINTANG BULAN INI &middot; '+cleanDisplayText(r.bulan)+'</div>'+
 '<div class="reward-avatar-big">'+initials(r.nama)+'</div>'+
 '<div class="reward-name">'+cleanDisplayText(r.nama)+'</div>'+
 '<div class="reward-sub">'+cleanDisplayText(r.bagian)+'</div>'+
 '<div class="reward-alasan"><span class="reward-reason-icon">'+uiIcon('trend')+'</span><span>'+cleanDisplayText(r.alasan)+'</span></div>'+
 '<div class="reward-pesan">'+cleanDisplayText(r.pesan)+'</div>'+
 '</div></div>';
 }).join('');
 var dots = rwdList.length > 1
 ? '<div id="rwd-dots" style="display:flex;justify-content:center;gap:8px;margin-top:10px">' +
 rwdList.map(function(_,i){ return '<div onclick="showReward('+i+')" style="width:8px;height:8px;border-radius:50%;background:'+(i===0?'#0e4fa3':'#cbd5e1')+';cursor:pointer;transition:background .2s"></div>'; }).join('') + '</div>'
 : '';
 document.getElementById('reward-section').innerHTML =
 '<div style="overflow:hidden;border-radius:14px">'+
 '<div id="reward-track" style="display:flex;transition:transform .35s cubic-bezier(.4,0,.2,1);will-change:transform">'+
 cards+'</div></div>'+dots;
 window._rewardData = rwdList;
 window._rewardIdx = 0;
 var track = document.getElementById('reward-track');
 var _sx = 0;
 track.addEventListener('touchstart', function(e){ _sx = e.touches[0].clientX; }, {passive:true});
 track.addEventListener('touchend', function(e){
 if (!window._rewardData || window._rewardData.length <= 1) return;
 var diff = _sx - e.changedTouches[0].clientX;
 if (Math.abs(diff) > 40) {
 var next = (window._rewardIdx + (diff > 0 ? 1 : -1) + window._rewardData.length) % window._rewardData.length;
 showReward(next);
 }
 }, {passive:true});
 } else {
 // Tidak ada data reward — sembunyikan section
 document.getElementById('reward-section').innerHTML = '';
 }
 if (d.notifCountByMenu) updateAllMenuBadges(d.notifCountByMenu);
 // Badge Kelola Izin untuk Finance/Owner
 if (u.bagian === 'Finance' || u.bagian === 'Owner') {
 gasCall('getIzinPendingCount', [], function(res) {
 if (res && res.count > 0) {
 document.querySelectorAll('.menu-card').forEach(function(card) {
 if (card.textContent.includes('Kelola Izin')) {
 var existing = card.querySelector('.izin-badge');
 if (existing) existing.remove();
 var badge = document.createElement('div');
 badge.className = 'izin-badge';
 badge.style.cssText = 'position:absolute;top:-4px;right:-4px;background:#dc2626;color:#fff;border-radius:50%;width:18px;height:18px;font-size:10px;font-weight:700;display:flex;align-items:center;justify-content:center';
 badge.textContent = res.count > 9 ? '9+' : res.count;
 card.style.position = 'relative';
 card.appendChild(badge);
 }
 });
 }
 });
 }

 terapkanBadgePersetujuan();

// Profile card — hanya untuk staff biasa
 if (u.bagian !== 'Owner' && u.bagian !== 'Finance') {
 var p = d.profile || {};
 var bintang = p.bintang || 0;
 var stars = '';
 for (var si = 0; si < 5; si++) stars += '<span class="'+(si < bintang ? 'star-filled' : 'star-empty')+'">'+uiIcon('star', 'rating-star')+'</span>';
 document.getElementById('profile-card').innerHTML =
 '<div class="profile-card" onclick="goTo(\'s-kpi-check\')">'+
 '<div class="profile-avatar-lg">'+initials(u.nama)+'</div>'+
 '<div class="profile-info">'+
 '<div class="profile-name">'+u.nama+'</div>'+
 '<div class="profile-jabatan">'+u.jabatan+' · '+u.bagian+'</div>'+
 '<div class="profile-stars">'+stars+
 '<span class="profile-skor">'+(p.skor||0)+'/100</span></div>'+
 '<div style="font-size:11px;color:var(--blue);margin-top:4px;font-weight:600"> Isi KPI Checklist →</div>'+
 '</div></div>';
 }

 var financeNotif = document.getElementById('finance-notif');
 if (financeNotif) financeNotif.style.display = 'none';

 // Banner anomali tap
 if (d.anomaliPending && d.anomaliPending.length > 0) {
 var banner = document.getElementById('anomali-banner');
 var earliest = d.anomaliPending[0];
 document.getElementById('anomali-banner-title').textContent = ' '+d.anomaliPending.length+'x tap fingerprint perlu dikonfirmasi ke Finance!';
 document.getElementById('anomali-banner-sub').textContent = 'Batas waktu terdekat: '+earliest.deadline+' · Klik untuk lihat detail';
 banner.style.display = 'block';
 } else {
 document.getElementById('anomali-banner').style.display = 'none';
 }
 // Load pengaturan (link panduan dll)
 gasCall('getPengaturan', [], function(cfg){ window._cfg = cfg||{}; });
 // Load notifikasi badge
 gasCall('getNotifikasi', [u.id], function(notifs) {
 if (!notifs) return;
 var belumDibaca = notifs.filter(function(n){ return !n.dibaca; }).length;
 if (belumDibaca > 0) updateNotifBadge(belumDibaca);
 });
 }, function(){});
}

// Badge angka pada kartu menu (Home) DAN sidebar untuk hal yang menunggu persetujuan.
function setMenuBadgeJumlah(screenId, jumlah) {
 // Bersihkan badge lama di semua salinan menu (tiap layar punya salinan sidebar),
 // lalu pasang HANYA pada sidebar layar yang sedang aktif.
 // Angka badge disimpan supaya ikut dirender oleh menu sidebar.
 window._badgePersetujuan = {
  review: (Number(r.overtime) || 0) + (Number(r.lateLeave) || 0),
  izin: Number(r.izin) || 0
 };
 if (typeof applyDesktopNavigation === 'function') applyDesktopNavigation();

 document.querySelectorAll('.menu-card').forEach(function (card) {
  var oc = card.getAttribute('onclick') || '';
  if (oc.indexOf("goTo('" + screenId + "')") === -1) return;
  var lama = card.querySelector('.menu-badge');
  if (lama) lama.remove();
  if (jumlah > 0) {
   var badge = document.createElement('div');
   badge.className = 'menu-badge';
   badge.style.cssText = 'position:absolute;top:-4px;right:-4px;background:#dc2626;color:#fff;border-radius:50%;min-width:18px;height:18px;font-size:10px;font-weight:700;display:flex;align-items:center;justify-content:center;padding:0 4px';
   badge.textContent = jumlah > 99 ? '99+' : jumlah;
   card.style.position = 'relative';
   card.appendChild(badge);
  }
 });
}

// Hitung semua yang menunggu: lembur + izin kedatangan + izin/sakit.
function terapkanBadgePersetujuan() {
 if (!currentUser || (currentUser.bagian !== 'Owner' && currentUser.bagian !== 'Finance')) return;
 gasCall('getPersetujuanPendingCount', [], function (r) {
  if (!r) return;
  window._badgePersetujuan = {
   review: (Number(r.overtime) || 0) + (Number(r.lateLeave) || 0),
   izin: Number(r.izin) || 0
  };
  window._badgePersetujuan.absensi = Number(r.absensi) || 0;
  setMenuBadgeJumlah('s-review-telat', window._badgePersetujuan.review);
  setMenuBadgeJumlah('s-persetujuan-absensi', window._badgePersetujuan.absensi);
  setMenuBadgeJumlah('s-kelola-izin', window._badgePersetujuan.izin);
  if (typeof applyDesktopNavigation === 'function') applyDesktopNavigation();
 }, function () {});
}

function updateAllMenuBadges(counts) {
 document.querySelectorAll('.menu-card').forEach(function(card) {
 var onclick = card.getAttribute('onclick') || '';
 var match = onclick.match(/goTo\('([^']+)'\)/);
 if (!match) return;
 var mid = match[1];
 var count = (counts && counts[mid]) || 0;
 var existing = card.querySelector('.menu-badge');
 if (existing) existing.remove();
 if (count > 0) {
 var badge = document.createElement('div');
 badge.className = 'menu-badge';
 badge.style.cssText = 'position:absolute;top:-4px;right:-4px;background:#dc2626;color:#fff;border-radius:50%;min-width:18px;height:18px;font-size:10px;font-weight:700;display:flex;align-items:center;justify-content:center;padding:0 3px;box-sizing:border-box';
 badge.textContent = count > 9 ? '9+' : count;
 card.style.position = 'relative';
 card.appendChild(badge);
 }
 });
}

function showReward(idx) {
 if (!window._rewardData) return;
 window._rewardIdx = idx;
 var track = document.getElementById('reward-track');
 if (track) track.style.transform = 'translateX(-' + (idx * 100) + '%)';
 var dotEls = document.querySelectorAll('#rwd-dots div');
 dotEls.forEach(function(d, i) {
 d.style.background = i === idx ? '#0e4fa3' : '#cbd5e1';
 });
}

// Swipe gesture untuk reward slider


function kpiRow(k) {
 var cls = k.status==='TERCAPAI'?'kpi-ok':k.status==='PERLU PERHATIAN'?'kpi-warn':'kpi-bad';
 var icon = k.status==='TERCAPAI'?'':k.status==='PERLU PERHATIAN'?'':'';
 var lbl = k.status==='TERCAPAI'?'Tercapai':k.status==='PERLU PERHATIAN'?'Perlu Perhatian':'Tidak Tercapai';
 return '<div class="kpi-row"><div class="kpi-label">'+k.indikator+'</div><div class="kpi-val '+cls+'">'+icon+' '+lbl+'</div></div>';
}

function skelCards(n) {
 var html = '';
 for (var i = 0; i < n; i++) {
 html += '<div class="card" style="margin-bottom:10px"><div class="skeleton skel-text"></div><div class="skeleton skel-text-sm"></div><div class="skeleton skel-text-sm" style="width:40%"></div></div>';
 }
 return html;
}

function loadJobdeskList() {
 var list = document.getElementById('jobdesk-list');
 if (!list || !currentUser) return;
 var isOwner = currentUser.bagian === 'Owner';
 var ownerPanel = document.getElementById('jobdesk-owner-panel');
 var subtitle = document.getElementById('jobdesk-subtitle');
 if (ownerPanel) ownerPanel.style.display = isOwner ? 'block' : 'none';
 if (subtitle) subtitle.textContent = isOwner ? 'Atur dokumen kerja setiap bagian dan jabatan' : 'Hanya jobdesk bagian dan jabatan Anda';
 list.innerHTML = skelCards(isOwner ? 4 : 1);

 if (isOwner) {
   loadOwnerJobdeskOptions(function(options) {
     gasCall('getOwnerJobdesks', [], function(res) {
       renderOwnerJobdeskList(res && (res.data || res.items) || [], options);
     }, function(){
       renderOwnerJobdeskList([], options);
       showToast('Link tersimpan belum dapat dimuat. Daftar jabatan tetap ditampilkan.');
     });
   });
   return;
 }

 gasCall('getMyJobdesk', [], function(res) {
   var jd = res && (res.data || res);
   var bagian = jobdeskSafe((jd && jd.bagian) || currentUser.bagian || '-');
   var jabatan = jobdeskSafe((jd && jd.jabatan) || currentUser.jabatan || '-');
   var link = jd && /^https?:\/\//i.test(String(jd.link || '')) ? String(jd.link) : '';
   list.innerHTML = '<section class="jobdesk-self-card">'+
     '<div class="jobdesk-self-icon">'+uiIcon('clipboard')+'</div>'+
     '<div class="eyebrow">JOBDESK ANDA</div><h2>'+jabatan+'</h2><p>'+bagian+'</p>'+
     (link
       ? '<a class="btn btn-primary jobdesk-open-link" href="'+jobdeskSafe(link)+'" target="_blank" rel="noopener noreferrer">Buka Dokumen Jobdesk</a>'
       : '<div class="form-alert form-alert-info"><strong>Dokumen belum tersedia</strong><span>Owner belum memasang link jobdesk untuk jabatan ini.</span></div>')+
     '</section>';
 }, function(){ list.innerHTML = '<div class="empty-state">Gagal memuat jobdesk Anda.</div>'; });
}

function jobdeskSafe(value) {
 return String(value == null ? '' : value).replace(/[&<>"']/g, function(ch) {
   return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch];
 });
}

function loadOwnerJobdeskOptions(done) {
 function applyOptions(serverOptions) {
   var options = mergeDaftarOptions(serverOptions || {});
   _daftarOptions = options;
   window._ownerJobdeskOptions = options;
   var bagianEl = document.getElementById('jobdesk-admin-bagian');
   if (bagianEl) {
     var selected = bagianEl.value;
     bagianEl.innerHTML = '<option value="">Pilih bagian</option>' + getOrderedDaftarBagian(options).map(function(b) {
       return '<option value="'+jobdeskSafe(b)+'">'+jobdeskSafe(b)+'</option>';
     }).join('');
     if (selected && options[selected]) bagianEl.value = selected;
     updateOwnerJobdeskRoles();
   }
   if (typeof done === 'function') done(options);
 }
 if (_daftarOptions) { applyOptions(_daftarOptions); return; }
 gasCall('getDaftarOptions', [], function(res) {
   applyOptions(res && (res.data || res) || {});
 }, function() { applyOptions({}); });
}

function updateOwnerJobdeskRoles() {
 var bagian = document.getElementById('jobdesk-admin-bagian').value;
 var jabatanEl = document.getElementById('jobdesk-admin-jabatan');
 var roles = (window._ownerJobdeskOptions && window._ownerJobdeskOptions[bagian]) || [];
 jabatanEl.innerHTML = '<option value="">'+(bagian ? 'Pilih jabatan' : 'Pilih bagian dahulu')+'</option>' + roles.map(function(j) {
   return '<option value="'+jobdeskSafe(j)+'">'+jobdeskSafe(j)+'</option>';
 }).join('');
}

function renderOwnerJobdeskList(items, options) {
 var list = document.getElementById('jobdesk-list');
 if (!list) return;
 options = options || window._ownerJobdeskOptions || mergeDaftarOptions({});
 var grouped = {};
 var saved = {};
 (items || []).forEach(function(item) {
   var bagian = normalizeDaftarBagianName(item.bagian);
   var jabatan = String(item.jabatan || '').trim();
   if (!bagian || !jabatan) return;
   saved[bagian+'\u0000'+jabatan] = item;
 });
 getOrderedDaftarBagian(options).forEach(function(bagian) {
   grouped[bagian] = (options[bagian] || []).map(function(jabatan) {
     return saved[bagian+'\u0000'+jabatan] || { bagian:bagian, jabatan:jabatan, link:'' };
   });
 });
 (items || []).forEach(function(item) {
   var bagian = normalizeDaftarBagianName(item.bagian);
   var jabatan = String(item.jabatan || '').trim();
   if (!bagian || !jabatan) return;
   if (!grouped[bagian]) grouped[bagian] = [];
   if (!grouped[bagian].some(function(row) { return row.jabatan === jabatan; })) {
     grouped[bagian].push({ bagian:bagian, jabatan:jabatan, link:item.link || '' });
   }
 });
 var bagianKeys = getOrderedDaftarBagian(grouped);
 var totalJabatan = 0, totalSiap = 0;
 bagianKeys.forEach(function(bagian) {
   totalJabatan += grouped[bagian].length;
   grouped[bagian].forEach(function(item) {
     if (/^https?:\/\//i.test(String(item.link || ''))) totalSiap++;
   });
 });
 var html = '<div class="jobdesk-list-head"><div><div class="eyebrow">DAFTAR JOBDESK</div><h2>Dokumen kerja semua tim</h2><p>Bagian dan jabatan mengikuti pilihan pada formulir pendaftaran akun.</p></div>'+
   '<div class="jobdesk-list-stats"><span class="status-pill status-pill-info">'+bagianKeys.length+' bagian</span><span class="status-pill status-pill-success">'+totalSiap+' / '+totalJabatan+' siap</span></div></div>'+
   '<div class="jobdesk-groups-grid">';
 bagianKeys.forEach(function(bagian) {
   html += '<section class="jobdesk-group"><div class="jobdesk-group-head"><h3>'+jobdeskSafe(bagian)+'</h3><span>'+grouped[bagian].length+' jabatan</span></div>';
   grouped[bagian].forEach(function(item) {
     var hasLink = /^https?:\/\//i.test(String(item.link || ''));
     html += '<div class="jobdesk-admin-row"><div class="jobdesk-admin-info"><strong>'+jobdeskSafe(item.jabatan)+'</strong><span>'+(hasLink ? 'Link Drive sudah terpasang' : 'Belum ada link dokumen')+'</span></div>'+
       '<span class="status-pill '+(hasLink?'status-pill-success':'status-pill-muted')+'">'+(hasLink?'Siap':'Kosong')+'</span>'+
       '<button class="btn btn-sm btn-secondary" data-bagian="'+encodeURIComponent(item.bagian)+'" data-jabatan="'+encodeURIComponent(item.jabatan)+'" data-link="'+encodeURIComponent(item.link || '')+'" onclick="editOwnerJobdeskFromButton(this)">'+(hasLink?'Ubah':'Isi Link')+'</button></div>';
   });
   html += '</section>';
 });
 list.innerHTML = html + '</div>';
}

function editOwnerJobdeskFromButton(btn) {
 editOwnerJobdesk(
   decodeURIComponent(btn.getAttribute('data-bagian') || ''),
   decodeURIComponent(btn.getAttribute('data-jabatan') || ''),
   decodeURIComponent(btn.getAttribute('data-link') || '')
 );
}

function editOwnerJobdesk(bagian, jabatan, link) {
 var bagianEl = document.getElementById('jobdesk-admin-bagian');
 bagianEl.value = bagian;
 updateOwnerJobdeskRoles();
 document.getElementById('jobdesk-admin-jabatan').value = jabatan;
 document.getElementById('jobdesk-admin-link').value = link || '';
 document.getElementById('jobdesk-owner-panel').scrollIntoView({ behavior:'smooth', block:'start' });
}

function saveOwnerJobdesk() {
 var bagian = document.getElementById('jobdesk-admin-bagian').value;
 var jabatan = document.getElementById('jobdesk-admin-jabatan').value;
 var link = document.getElementById('jobdesk-admin-link').value.trim();
 var btn = document.getElementById('jobdesk-save-btn');
 if (!bagian || !jabatan) { showToast('Pilih bagian dan jabatan'); return; }
 if (!/^https?:\/\//i.test(link)) { showToast('Masukkan link Google Drive yang valid'); return; }
 btn.disabled = true; btn.textContent = 'Menyimpan...';
 gasCall('saveOwnerJobdesk', [bagian, jabatan, link], function(res) {
   btn.disabled = false; btn.textContent = 'Simpan Jobdesk';
   if (!res || res.success === false) { showToast((res && res.msg) || 'Gagal menyimpan jobdesk'); return; }
   showToast('Link jobdesk berhasil disimpan');
   document.getElementById('jobdesk-admin-link').value = '';
   loadJobdeskList();
 }, function(){ btn.disabled = false; btn.textContent = 'Simpan Jobdesk'; showToast('Koneksi gagal'); });
}

function openBagian(bagian) {
 currentBagian = bagian;
 document.getElementById('staff-bagian-title').textContent = bagian;
 var list = document.getElementById('staff-list');
 list.innerHTML = '<div class="empty-state"><div class="empty-icon"></div>Memuat...</div>';
 goTo('s-staff');
 gasCall('getStaffByBagian', [bagian], function(staff) {
 if (!staff || !staff.length) { list.innerHTML = '<div class="empty-state">Tidak ada anggota aktif</div>'; return; }
 var isPrivileged = currentUser.bagian === 'Owner' || currentUser.bagian === 'Finance';
 list.innerHTML = '<div class="section-label">Anggota Tim</div>' + staff.map(function(s,i) {
 var ci = i % AVT_BG.length;
 var isSelf = s.id === currentUser.id;
 var canOpen = isPrivileged || isSelf;
 var lockIcon = canOpen ? '<div class="list-arr">›</div>' : '<div style="font-size:16px"></div>';
 var onclick = canOpen
 ? 'onclick="openDetail(\''+s.id+'\',\''+esc(s.nama)+'\',\''+esc(s.jabatan)+'\',\''+bagian+'\')"'
 : 'onclick="showToast(\'Kamu hanya bisa melihat jobdesk milikmu sendiri\')"';
 return '<div class="list-item" '+onclick+' style="'+(canOpen?'':'opacity:0.7')+'">'+
 '<div class="avatar" style="background:'+AVT_BG[ci]+';color:'+AVT_TXT[ci]+'">'+initials(s.nama)+'</div>'+
 '<div class="list-info"><h4>'+s.nama+'</h4><p>'+s.jabatan+' · '+(isSelf?'<span style="color:var(--blue);font-weight:600">Kamu</span>':'Aktif')+'</p></div>'+
 lockIcon+'</div>';
 }).join('');
 }, function(){ list.innerHTML = '<div class="empty-state">Gagal memuat</div>'; });
}

function openDetail(userId, nama, jabatan, bagian) {
 document.getElementById('detail-nama').textContent = nama;
 document.getElementById('detail-jabatan').textContent = jabatan;
 document.getElementById('detail-badges').innerHTML = '<span class="badge badge-blue">Aktif</span> <span class="badge badge-gold">'+bagian+'</span>';
 document.getElementById('detail-jobdesk-content').innerHTML = '<div style="font-size:12px;color:var(--text-muted);text-align:center;padding:8px">Memuat...</div>';
 document.getElementById('detail-doc-link').style.display = 'none';
 goTo('s-detail');

 gasCall('getJobdeskByJabatan', [jabatan], function(jd) {
 var el = document.getElementById('detail-jobdesk-content');
 if (jd && jd.link) {
 el.innerHTML = '<div style="font-size:12px;color:var(--text-muted);text-align:center;padding:8px">Klik tombol di bawah untuk buka jobdesk lengkap</div>';
 var link = document.getElementById('detail-doc-link');
 link.href = jd.link; link.style.display = 'block';
 } else {
 el.innerHTML = '<div class="empty-state" style="padding:10px"><div style="font-size:12px">Jobdesk belum ditambahkan.</div></div>';
 }
 });

 // Rekap kehadiran dipusatkan di menu Catatan Kehadiran agar Jobdesk tetap ringan.
}

function toggleDropdown(id) {
 var el = document.getElementById(id);
 var arr = document.getElementById(id+'-arr');
 if (!el) return;
 var isOpen = el.style.display !== 'none';
 el.style.display = isOpen ? 'none' : 'block';
 if (arr) arr.innerHTML = arr.innerHTML.replace(isOpen ? '▲' : '▼', isOpen ? '▼' : '▲');
}

function renderAbsensiDetailHtml(res, bulanKey, scopeId) {
 var requestedMonth = String(bulanKey || '');
 if (!res || !res.data || !res.data.length) {
 return '<div class="att-recap att-recap-muted">Rekap '+(requestedMonth ? labelBulanKey(requestedMonth) : 'kehadiran')+' belum tersedia.</div>';
 }
 var bulanList = res.data;
 var b = requestedMonth
 ? bulanList.find(function(x){ return x.bulan === requestedMonth; })
 : (bulanList.find(function(x){ return x.bulan === res.bulanIni; }) || bulanList[0]);
 if (requestedMonth && !b) {
 return '<div class="att-recap att-recap-muted">Rekap '+labelBulanKey(requestedMonth)+' belum tersedia.</div>';
 }
 var mingguList = b.mingguList || [];
 var dropId = 0;
 scopeId = scopeId || ('abs-' + Date.now());

 function money(n) { return (parseInt(n, 10) || 0).toLocaleString('id-ID'); }
 function detailLine(item, withMoney) {
 var text = cleanAbsensiText(item.keterangan || '');
 // Angka desimal panjang dari mesin (mis. lembur 1.00000000000000000000 jam) dirapikan.
 text = text.replace(/(\d+)\.0+\s*jam/gi, '$1 jam').replace(/(\d+)\.\d{2,}\s*jam/gi, '$1 jam');
 if (withMoney && item.nilai) text += ' &rarr; Rp ' + money(item.nilai);
 return text;
 }
 function dropdown(label, bgColor, textColor, items, total) {
 var id = scopeId + '-drp-' + (++dropId);
 var totalStr = total > 0 ? ' <span style="font-weight:800;color:'+textColor+'">Rp '+money(total)+'</span>' : '';
 var html = '<div style="margin-top:8px;background:'+bgColor+';border-radius:8px;overflow:hidden">';
 html += '<div onclick="toggleDropdown(\''+id+'\')" style="padding:10px 12px;display:flex;justify-content:space-between;align-items:center;cursor:pointer">';
 html += '<span style="font-size:12px;color:'+textColor+';font-weight:600">'+label+'</span>';
 html += '<span id="'+id+'-arr" style="font-size:11px;color:'+textColor+'">'+totalStr+' ▼</span></div>';
 html += '<div id="'+id+'" style="display:none;padding:0 12px 10px;border-top:1px solid rgba(0,0,0,0.05)">';
 if (!items.length) html += '<div style="font-size:11px;color:'+textColor+';opacity:.7;padding-top:8px">Tidak ada</div>';
 else items.forEach(function(item){ html += '<div style="font-size:11px;color:'+textColor+';padding-top:6px">&bull; '+item+'</div>'; });
 html += '</div></div>';
 return html;
 }

 var totalHariKerja = (b.totalHadir || 0) + (b.totalAbsen || 0);
 var persen = totalHariKerja > 0 ? Math.round(((b.totalHadir || 0) / totalHariKerja) * 100) : 0;
 var barColor = persen >= 90 ? '#22c55e' : persen >= 75 ? '#f59e0b' : '#ef4444';
 var totalLemburDisplay = (b.lemburMinggu || 0) + (b.lemburLibur || 0) + (b.detailLemburPulang ? b.detailLemburPulang.length : 0);

 var html = '<div style="background:var(--blue-light);border-radius:10px;padding:14px;margin:10px 0 12px">';
 html += '<div class="attendance-month-title">'+uiIcon('calendar', 'inline-icon')+'<span>'+(b.label || b.bulan)+'</span></div>';
 html += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px">';
 html += '<div style="background:#fff;border-radius:8px;padding:8px;text-align:center"><div style="font-size:20px;font-weight:800;color:#22c55e">'+(b.totalHadir || 0)+'</div><div style="font-size:10px;color:var(--text-muted)">Hari Hadir</div></div>';
 html += '<div style="background:#fff;border-radius:8px;padding:8px;text-align:center"><div style="font-size:20px;font-weight:800;color:#ef4444">'+(b.totalAbsen || 0)+'</div><div style="font-size:10px;color:var(--text-muted)">Hari Absen</div></div>';
 html += '<div style="background:#fff;border-radius:8px;padding:8px;text-align:center"><div style="font-size:20px;font-weight:800;color:#f59e0b">'+(b.totalTelat || 0)+'</div><div style="font-size:10px;color:var(--text-muted)">Kali Telat</div></div>';
 html += '<div style="background:#fff;border-radius:8px;padding:8px;text-align:center"><div style="font-size:20px;font-weight:800;color:var(--blue)">'+totalLemburDisplay+'</div><div style="font-size:10px;color:var(--text-muted)">Lembur</div></div>';
 html += '</div><div style="font-size:11px;color:var(--text-muted);margin-bottom:4px">Kehadiran: '+persen+'%</div>';
 html += '<div style="background:#e2e8f0;border-radius:4px;height:8px"><div style="background:'+barColor+';height:8px;border-radius:4px;width:'+persen+'%"></div></div>';

 // Satu tanggal/tipe bisa punya baris ganda di database (rekap + review).
 // Daftar denda digabung per teks yang sama supaya alasan/potongan tidak dobel.
 var dendaItems = [];
 var _dendaTeks = Object.create(null);
 var _dendaUnik = 0;
 function kunciItem(d) {
  return String(((d && (d.tanggal || d.tgl)) || "") + "|" + ((d && (d.jam || d.waktu)) || "") + "|" + ((d && d.keterangan) || "") + "|" + ((d && d.nilai) || ""));
 }
 // Kunci memakai tanggal+jam+teks supaya dua hari berbeda tidak saling menimpa.
 function tambahDenda(teks, nominal, kunciData) {
  var kunci = String(kunciData || teks || "").trim();
  if (!kunci) return;
  if (_dendaTeks[kunci]) return;
   _dendaTeks[kunci] = 1;
   _dendaUnik += Number(nominal) || 0;
  dendaItems.push(teks);
 }
 mingguList.forEach(function(w){ if (w.detail && w.detail.telat) w.detail.telat.forEach(function(d){ tambahDenda(detailLine(d, true), d.nilai, kunciItem(d)); }); });
 if (b.detailPotonganAbsen) b.detailPotonganAbsen.forEach(function(d){ tambahDenda("Potongan Absen: "+detailLine(d, true), d.nilai, kunciItem(d)); });
 if (b.detailDendaSP) b.detailDendaSP.forEach(function(d){ tambahDenda("SP: "+detailLine(d, true), d.nilai, kunciItem(d)); });
 if (b.detailDendaManual && b.detailDendaManual.length) {
  dendaItems.push("Denda Manual");
  b.detailDendaManual.forEach(function(d){ tambahDenda(formatTglJam(d.tanggal, d.jam)+detailLine(d, true), d.nilai, kunciItem(d)); });
 }
 if (b.detailPotonganIzin) b.detailPotonganIzin.forEach(function(d){ tambahDenda(formatTglJam(d.tanggal,d.jam)+detailLine(d,true), d.nilai, kunciItem(d)); });
   var totalDendaTampil = Math.max(0, _dendaUnik);
 if (totalDendaTampil > 0) html += dropdown("Estimasi Denda & Potongan Izin", "#fee2e2", "#991b1b", dendaItems, totalDendaTampil);

 var rewardItems = [];
 if (b.detailLemburPulang) b.detailLemburPulang.forEach(function(d){ rewardItems.push('Lembur Pulang: '+detailLine(d, true)); });
 if (b.detailLemburMinggu) b.detailLemburMinggu.forEach(function(d){ rewardItems.push('Lembur Minggu: '+detailLine(d, true)); });
 if (b.detailLemburLibur) b.detailLemburLibur.forEach(function(d){ rewardItems.push('Lembur Hari Libur: '+detailLine(d, true)); });
 if (b.detailRewardManual && b.detailRewardManual.length) {
 rewardItems.push('Penghargaan Manual');
 b.detailRewardManual.forEach(function(d){ rewardItems.push(formatTglJam(d.tanggal, d.jam)+detailLine(d, true)); });
 }
 if (b.bonusKerajinan > 0) rewardItems.push('Bonus Kerajinan &rarr; Rp '+money(b.bonusKerajinan));
 var totalReward = (b.totalRewardLembur || 0) + (b.bonusKerajinan || 0);
 if (totalReward > 0) html += dropdown('Estimasi Penghargaan Bulan Ini', '#d1fae5', '#065f46', rewardItems, totalReward);

 var absenItems = [];
 if (b.detailAbsen && b.detailAbsen.length) b.detailAbsen.forEach(function(d){ absenItems.push(cleanAbsensiText(d.keterangan)); });
 else mingguList.forEach(function(w){ if (w.detail && w.detail.absen) w.detail.absen.forEach(function(d){ absenItems.push(cleanAbsensiText(d.keterangan)); }); });
 if (b.totalAbsen > 0) html += dropdown('Hari Absen ('+(b.totalAbsen || 0)+' hari)', '#fff7f7', '#991b1b', absenItems, 0);
 html += '</div>';

 var allTelat = [], allAbsen = b.detailAbsen || [], allLembur = [];
 mingguList.forEach(function(w){ if (w.detail && w.detail.telat) allTelat = allTelat.concat(w.detail.telat); });
 if (!allAbsen.length) mingguList.forEach(function(w){ if (w.detail && w.detail.absen) allAbsen = allAbsen.concat(w.detail.absen); });
 ['detailLemburPulang','detailLemburMinggu','detailLemburLibur'].forEach(function(k){ if (b[k]) allLembur = allLembur.concat(b[k]); });
 var bStatus = 'BAIK', bColor = '#22c55e';
 if ((b.totalAbsen || 0) >= 3 || (b.totalTelat || 0) >= 5) { bStatus = 'MERAH'; bColor = '#ef4444'; }
 else if ((b.totalAbsen || 0) >= 2 || (b.totalTelat || 0) >= 3) { bStatus = 'KUNING'; bColor = '#f59e0b'; }

 html += '<div style="font-size:11px;font-weight:700;color:var(--text-muted);margin-bottom:6px;letter-spacing:.05em">DETAIL BULAN INI</div>';
 html += '<div style="border:1px solid var(--gray-border);border-radius:8px;padding:10px;margin-bottom:8px;background:#fff">';
 html += '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><div style="font-size:11px;font-weight:600;color:var(--text-dark)">'+(b.label || b.bulan)+'</div>';
 html += '<span style="font-size:10px;background:'+bColor+'22;color:'+bColor+';padding:2px 8px;border-radius:10px;font-weight:700">'+bStatus+'</span></div>';
 html += '<div style="font-size:11px;color:var(--text-muted)">Hadir '+(b.totalHadir || 0)+' hari &nbsp;&middot;&nbsp; Telat '+(b.totalTelat || 0)+'x &nbsp;&middot;&nbsp; Absen '+(b.totalAbsen || 0)+'x';
 if (allTelat.length || (b.detailPotonganAbsen && b.detailPotonganAbsen.length)) {
 html += '<br><span style="color:#dc2626;font-weight:600">Denda: Rp '+money(b.totalDenda)+'</span>';
 allTelat.forEach(function(d){ html += '<br><span style="color:#dc2626;font-size:10px">&nbsp;&nbsp;&bull; '+cleanAbsensiText(d.keterangan)+'</span>'; });
 if (b.detailPotonganAbsen) b.detailPotonganAbsen.forEach(function(d){ html += '<br><span style="color:#dc2626;font-size:10px">&nbsp;&nbsp;&bull; '+cleanAbsensiText(d.keterangan)+' - Rp '+money(d.nilai)+'</span>'; });
 }
 allAbsen.forEach(function(d){ html += '<br><span style="color:#991b1b;font-size:10px">&nbsp;&nbsp;&bull; '+cleanAbsensiText(d.keterangan)+'</span>'; });
 allLembur.forEach(function(d){ html += '<br><span style="color:#065f46;font-size:10px">Lembur: '+detailLine(d, true)+'</span>'; });
 html += '</div></div>';
 return html;
}

var _homeClockTimer = null;
function startHomeClock() {
 function tick() {
 var now = new Date();
 var timeEl = document.getElementById('home-clock-time');
 var dateEl = document.getElementById('home-clock-date');
 if (!timeEl || !dateEl) return;
 var dayNames = ['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];
 var monthNames = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
 timeEl.textContent = String(now.getHours()).padStart(2,'0') + ':' + String(now.getMinutes()).padStart(2,'0') + ':' + String(now.getSeconds()).padStart(2,'0');
 dateEl.textContent = dayNames[now.getDay()] + ', ' + now.getDate() + ' ' + monthNames[now.getMonth()] + ' ' + now.getFullYear();
 }
 tick();
 if (_homeClockTimer) clearInterval(_homeClockTimer);
 _homeClockTimer = setInterval(tick, 1000);
}

function menuCategory(m) {
 if (['s-absensi-camera','s-catatan-kehadiran','s-absensi-saya','s-izin','s-slip-gaji'].indexOf(m.id) !== -1) return 'Kehadiran & Personal';
 if (['s-persetujuan-absensi','s-kelola-izin','s-payroll','s-kontrak','s-teguran','s-setting-gaji','s-sanksi-manual','s-review-telat','s-laporan-absensi','s-kalender','s-shift-settings'].indexOf(m.id) !== -1) return 'Finance & Owner';
 if (['s-jobdesk','s-work-checklist','s-kpi-check','s-papan-peringkat','s-peraturan'].indexOf(m.id) !== -1) return 'Kerja & Produktivitas';
 if (['s-pengumuman','s-ide','s-notifikasi','s-tambah-pengumuman'].indexOf(m.id) !== -1) return 'Komunikasi Tim';
 return 'Akun';
}

function renderHomeMenuSections(menus) {
 var order = ['Kehadiran & Personal','Kerja & Produktivitas','Komunikasi Tim','Finance & Owner','Akun'];
 var desc = {
 'Kehadiran & Personal':'Absensi, riwayat, izin, gaji',
 'Kerja & Produktivitas':'Tugas, KPI, aturan kerja',
 'Komunikasi Tim':'Info, ide, dan notifikasi',
 'Finance & Owner':'Kontrol data dan payroll',
 'Akun':'Pengaturan akses'
 };
 var groups = {};
 menus.forEach(function(m) {
 var cat = menuCategory(m);
 if (!groups[cat]) groups[cat] = [];
 groups[cat].push(m);
 });
 window._homeMenuGroups = groups;
 window._homeMenuOrder = order.filter(function(cat){ return groups[cat] && groups[cat].length; });
 window._homeMenuDesc = desc;
 _homeMenuLayoutDesktop = isDesktopLayout();
 return _homeMenuLayoutDesktop ? renderHomeMenuSectionList() : renderHomeCategoryIndex();
}

function renderRewardLoading() {
 return '<div class="reward-loading-card" aria-label="Memuat bintang bulan ini">'+
 '<div class="reward-loading-orbit"><span></span><span></span><span></span></div>'+
 '<div class="reward-loading-copy">'+
 '<div class="reward-loading-label">Menghubungkan table reward</div>'+
 '<div class="reward-loading-title">Menyiapkan Bintang Bulan Ini</div>'+
 '<div class="reward-loading-bars"><i></i><i></i><i></i></div>'+
 '</div>'+
 '</div>';
}

function isDesktopLayout() {
 return !!(window.matchMedia && window.matchMedia('(min-width: 900px)').matches && !document.body.classList.contains('phone-mode'));
}

function homeCategoryIcon(cat) {
 if (cat === 'Kehadiran & Personal') return 'camera';
 if (cat === 'Kerja & Produktivitas') return 'clipboard';
 if (cat === 'Komunikasi Tim') return 'megaphone';
 if (cat === 'Finance & Owner') return 'card';
 return 'user';
}

function renderHomeCategoryIndex() {
 var order = window._homeMenuOrder || [];
 return '<section class="home-menu-section home-category-section">'+
 '<div class="home-section-head"><span></span><div><h2>'+tr('categoriesTitle')+'</h2><p>'+tr('categoriesSub')+'</p></div></div>'+
 '<div class="home-category-grid">'+order.map(function(cat) {
 var count = ((window._homeMenuGroups || {})[cat] || []).length;
 return '<button class="home-category-card" onclick="openHomeCategory(&quot;'+cat+'&quot;)">'+
 '<div class="home-category-icon">'+uiIcon(homeCategoryIcon(cat))+'</div>'+
 '<b>'+categoryLabel(cat)+'</b><small>'+categoryDesc(cat)+'</small><em>'+count+' menu</em></button>';
 }).join('')+'</div></section>';
}

function renderHomeMenuSectionList() {
 var order = window._homeMenuOrder || [];
 var groups = window._homeMenuGroups || {};
 var html = '<div class="home-menu-search"><span></span><input id="home-menu-search-input" placeholder="'+tr('searchMenu')+'" oninput="filterHomeMenus()"></div>';
 html += order.map(function(cat) {
 var menus = groups[cat] || [];
 return '<section class="home-menu-section" data-menu-section="'+cat.toLowerCase()+'">'+
 '<div class="home-section-head"><span></span><div><h2>'+categoryLabel(cat)+'</h2><p>'+categoryDesc(cat)+'</p></div></div>'+
 '<div class="home-menu-grid">'+menus.map(function(m) {
 return '<button class="menu-card" data-menu-search="'+(menuLabel(m)+' '+menuSub(m)+' '+categoryLabel(cat)).toLowerCase()+'" onclick="goTo(\''+m.id+'\')"><div class="menu-icon">'+uiIcon(m.icon)+'</div><h3>'+menuLabel(m)+'</h3><p>'+menuSub(m)+'</p></button>';
 }).join('')+'</div></section>';
 }).join('');
 return html;
}

function filterHomeMenus() {
 var input = document.getElementById('home-menu-search-input');
 var q = input ? input.value.toLowerCase().trim() : '';
 document.querySelectorAll('.home-menu-section').forEach(function(section) {
 var visibleCount = 0;
 section.querySelectorAll('.menu-card').forEach(function(card) {
 var show = !q || (card.getAttribute('data-menu-search') || '').indexOf(q) !== -1;
 card.style.display = show ? 'flex' : 'none';
 if (show) visibleCount++;
 });
 section.style.display = visibleCount ? 'block' : 'none';
 });
}

function openHomeCategory(cat) {
 var groups = window._homeMenuGroups || {};
 var menus = groups[cat] || [];
 var el = document.getElementById('home-menu');
 if (!el) return;
 _homeCategoryOpen = true;
 try { history.pushState({ screen: 's-home', category: cat }, '', '#home-category'); } catch(e) {}
 el.innerHTML = '<section class="home-menu-section home-menu-detail">'+
 '<button class="home-category-back" onclick="closeHomeCategory()">'+uiIcon('home')+' '+tr('backCategory')+'</button>'+
 '<div class="home-section-head"><span></span><div><h2>'+categoryLabel(cat)+'</h2><p>'+categoryDesc(cat)+'</p></div></div>'+
 '<div class="home-menu-grid">'+menus.map(function(m) {
 return '<button class="menu-card" onclick="goTo(\''+m.id+'\')"><div class="menu-icon">'+uiIcon(m.icon)+'</div><h3>'+menuLabel(m)+'</h3><p>'+menuSub(m)+'</p></button>';
 }).join('')+'</div></section>';
}

function closeHomeCategory(fromHistory) {
 var el = document.getElementById('home-menu');
 _homeCategoryOpen = false;
 if (el) el.innerHTML = isDesktopLayout() ? renderHomeMenuSectionList() : renderHomeCategoryIndex();
 if (!fromHistory) {
 try { history.replaceState({ screen: 's-home' }, '', '#s-home'); } catch(e) {}
 }
}

// ===== Tampilan PC: seluruh menu dipindah ke sidebar + laporan di halaman utama
var _pcNavApplied = false;
var _pcReportsLoading = false;
var _pcReportsLoadedAt = 0;
var _pcReportsStartedAt = 0;
var PC_SIDEBAR_WIDTH_KEY = 'hh_pc_sidebar_width';
var PC_SIDEBAR_DEFAULT_WIDTH = 256;
var PC_SIDEBAR_MIN_WIDTH = 228;

function pcSidebarMaxWidth() {
 return Math.max(PC_SIDEBAR_MIN_WIDTH, Math.min(380, Math.floor(window.innerWidth * 0.38)));
}

function pcClampSidebarWidth(value, maxWidth) {
 var max = Number(maxWidth) || pcSidebarMaxWidth();
 var width = (value === null || value === '') ? PC_SIDEBAR_DEFAULT_WIDTH : Number(value);
 if (!isFinite(width)) width = PC_SIDEBAR_DEFAULT_WIDTH;
 return Math.max(PC_SIDEBAR_MIN_WIDTH, Math.min(max, Math.round(width)));
}

function pcStoredSidebarWidth() {
 try { return pcClampSidebarWidth(localStorage.getItem(PC_SIDEBAR_WIDTH_KEY)); }
 catch (e) { return PC_SIDEBAR_DEFAULT_WIDTH; }
}

function pcApplySidebarWidth(value, persist) {
 var max = pcSidebarMaxWidth();
 var width = pcClampSidebarWidth(value, max);
 document.documentElement.style.setProperty('--pc-sidebar-width', width + 'px');
 document.documentElement.style.setProperty('--pc-sidebar-track', (width + 38) + 'px');
 document.querySelectorAll('.pc-sidebar-resizer').forEach(function (handle) {
  handle.setAttribute('aria-valuemin', String(PC_SIDEBAR_MIN_WIDTH));
  handle.setAttribute('aria-valuemax', String(max));
  handle.setAttribute('aria-valuenow', String(width));
  handle.setAttribute('aria-valuetext', width + ' piksel');
 });
 if (persist) {
  try { localStorage.setItem(PC_SIDEBAR_WIDTH_KEY, String(width)); } catch (e) {}
 }
 return width;
}

function pcAttachSidebarResizer(nav) {
 if (!nav || nav.querySelector('.pc-sidebar-resizer')) return;
 var handle = document.createElement('div');
 handle.className = 'pc-sidebar-resizer';
 handle.setAttribute('role', 'separator');
 handle.setAttribute('aria-orientation', 'vertical');
 handle.setAttribute('aria-label', 'Atur lebar sidebar');
 handle.setAttribute('tabindex', '0');
 handle.setAttribute('title', 'Tarik untuk mengubah lebar. Klik dua kali untuk kembali ke ukuran awal.');
 nav.appendChild(handle);
 pcApplySidebarWidth(parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--pc-sidebar-width')) || pcStoredSidebarWidth(), false);

 handle.addEventListener('pointerdown', function (event) {
  if (event.button !== undefined && event.button !== 0) return;
  event.preventDefault();
  var startX = event.clientX;
  var startWidth = nav.getBoundingClientRect().width;
  document.body.classList.add('pc-sidebar-resizing');
  try { handle.setPointerCapture(event.pointerId); } catch (e) {}

  function onMove(moveEvent) {
   pcApplySidebarWidth(startWidth + moveEvent.clientX - startX, false);
  }
  function onEnd() {
   window.removeEventListener('pointermove', onMove);
   window.removeEventListener('pointerup', onEnd);
   window.removeEventListener('pointercancel', onEnd);
   document.body.classList.remove('pc-sidebar-resizing');
   pcApplySidebarWidth(parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--pc-sidebar-width')), true);
  }
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onEnd);
  window.addEventListener('pointercancel', onEnd);
 });

 handle.addEventListener('keydown', function (event) {
  var current = pcStoredSidebarWidth();
  var next = current;
  if (event.key === 'ArrowLeft') next = current - 12;
  else if (event.key === 'ArrowRight') next = current + 12;
  else if (event.key === 'Home') next = PC_SIDEBAR_MIN_WIDTH;
  else if (event.key === 'End') next = pcSidebarMaxWidth();
  else return;
  event.preventDefault();
  pcApplySidebarWidth(next, true);
 });

 handle.addEventListener('dblclick', function () {
  pcApplySidebarWidth(PC_SIDEBAR_DEFAULT_WIDTH, true);
 });
}

// Layar yang memang tidak boleh punya sidebar (sebelum login / wajib ganti sandi).
var PC_SIDEBAR_SKIP = ['s-login', 's-daftar', 's-paksa-ganti-pin'];

function pcNavbarEls() {
 return Array.prototype.slice.call(document.querySelectorAll('.navbar'));
}

// Sebagian layar (Catatan Kehadiran, Payroll, dll) belum punya kartu navbar sama
// sekali sehingga sidebar-nya hilang saat dibuka. Di tampilan PC kita tambahkan
// navbar kosong di layar itu supaya sidebar tampil sama seperti di beranda.
function pcEnsureSidebars() {
 Array.prototype.slice.call(document.querySelectorAll('.screen')).forEach(function (s) {
  if (PC_SIDEBAR_SKIP.indexOf(s.id) !== -1) return;
  var punya = Array.prototype.some.call(s.children, function (c) {
   return c.classList && c.classList.contains('navbar');
  });
  if (punya) return;
  var nav = document.createElement('div');
  nav.className = 'navbar pc-nav-injected';
  nav.setAttribute('data-pc-sidebar', '1');
  s.appendChild(nav);
 });
}

function pcRemoveInjectedSidebars() {
 Array.prototype.slice.call(document.querySelectorAll('.navbar[data-pc-sidebar]')).forEach(function (nav) {
  if (nav.parentNode) nav.parentNode.removeChild(nav);
 });
}

function pcActiveScreenId() {
 var aktif = document.querySelector('.screen.active');
 return aktif ? aktif.id : 's-home';
}

function pcSidebarModel() {
 return {
  menus: window._homeMenus || [],
  activeId: pcActiveScreenId(),
  urutan: window._homeMenuOrder || [],
  kategoriDari: menuCategory,
  labelKategori: categoryLabel,
  beranda: { id: 's-home', label: 'Beranda', icon: 'home' }
 };
}

// Tempel daftar menu lengkap ke kartu sidebar (hanya tampilan PC). Saat kembali
// ke tampilan HP, navbar aslinya (4 menu bawah) dipulihkan apa adanya dan navbar
// tambahan dibuang supaya bar bawah HP tidak jadi kosong.
function applyDesktopNavigation() {
 if (!isDesktopLayout()) {
  pcRemoveInjectedSidebars();
  pcNavbarEls().forEach(function (nav) {
   if (nav.__pcOriginalHtml !== undefined) nav.innerHTML = nav.__pcOriginalHtml;
   nav.classList.remove('pc-nav-full');
  });
  _pcNavApplied = false;
  return;
 }
 if (!window._homeMenus || !window._homeMenus.length) return;
 pcEnsureSidebars();
 var navs = pcNavbarEls();
 if (!navs.length) return;
 navs.forEach(function (nav) {
  if (nav.__pcOriginalHtml === undefined && !nav.getAttribute('data-pc-sidebar')) {
   nav.__pcOriginalHtml = nav.innerHTML;
  }
 });
 var html = pcRenderSidebarNav(pcSidebarModel());
 pcApplySidebarWidth(pcStoredSidebarWidth(), false);
 navs.forEach(function (nav) {
  nav.innerHTML = html;
  nav.classList.add('pc-nav-full');
  pcAttachSidebarResizer(nav);
 });
 _pcNavApplied = true;
}

function updateDesktopNavActive(activeId) {
 if (!_pcNavApplied || !activeId) return;
 pcNavbarEls().forEach(function (nav) {
  nav.querySelectorAll('.pc-nav-item').forEach(function (btn) {
   btn.classList.toggle('active', btn.getAttribute('data-screen') === activeId);
  });
 });
}

function pcSetReportHead(kicker, judul, sub) {
 var k = document.getElementById('pc-reports-kicker');
 var t = document.getElementById('pc-reports-title');
 var s = document.getElementById('pc-reports-sub');
 if (k) k.textContent = kicker;
 if (t) t.textContent = judul;
 if (s) s.textContent = sub;
}

// Laporan halaman utama (tampilan PC saja). Owner/Finance melihat laporan tim,
// karyawan melihat ringkasan pribadi. Semua data diambil dari aksi yang sudah
// ada, jadi tidak ada query baru yang perlu dipasang di Supabase.
function loadDesktopReports(force) {
 var sec = document.getElementById('pc-reports');
 var grid = document.getElementById('pc-reports-grid');
 if (!sec || !grid) return;
 if (!isDesktopLayout() || !currentUser) { sec.hidden = true; return; }
 sec.hidden = false;
 if (_pcReportsLoading && (Date.now() - _pcReportsStartedAt) < 30000) return;
 if (!force && _pcReportsLoadedAt && (Date.now() - _pcReportsLoadedAt) < 60 * 1000) return;
 _pcReportsLoading = true;
 _pcReportsStartedAt = Date.now();

 var bulanKey = attendanceMonthKey(new Date());
 var todayKey = pcTodayKey(new Date());
 var jamSekarang = pcUpdatedText(new Date());
 var isTeam = currentUser.bagian === 'Owner' || currentUser.bagian === 'Finance';
 var judul = isTeam ? 'Ringkasan Tim Hari Ini' : 'Ringkasan Saya';
 var kicker = isTeam ? 'LAPORAN OPERASIONAL' : 'RINGKASAN SAYA';

 pcSetReportHead(kicker, judul, 'Memuat data...');
 grid.innerHTML = skelCards(3);

 var gagal = [];
 var selesai = 0;
 var target = isTeam ? 5 : 3;

 function langkah() {
  selesai++;
  if (selesai < target) return;
  _pcReportsLoading = false;
  _pcReportsLoadedAt = Date.now();
  if (gagal.length) {
   pcSetReportHead(kicker, judul, 'Diperbarui ' + jamSekarang + ' · Sebagian data gagal dimuat: ' + gagal.join(' | '));
  } else {
   pcSetReportHead(kicker, judul, 'Diperbarui pukul ' + jamSekarang + ' · ' + labelBulanKey(bulanKey));
  }
  try {
   render();
  } catch (e) {
   // Jangan biarkan skeleton menggantung: tampilkan sebab aslinya.
   var info = catatRuntimeError('laporan-utama', e);
   gagal.push('tampilan: ' + info.pesan);
   grid.innerHTML = '<div class="empty-state" role="alert"><strong>Laporan gagal ditampilkan</strong><br><small>' +
    jobdeskSafe(info.pesan) + '</small></div>';
   pcSetReportHead(kicker, judul, 'Diperbarui ' + jamSekarang + ' · gagal: ' + info.pesan);
  }
 }

 function ambil(nama, action, args, simpan) {
  gasCall(action, args, function (res) {
   try { simpan(res); } catch (e) { gagal.push(nama + ': ' + ((e && e.message) ? e.message : 'gagal dibaca')); }
   langkah();
  }, function (err) {
   gagal.push(nama + ': ' + ((err && err.message) ? err.message : 'koneksi gagal'));
   langkah();
  });
 }

 if (isTeam) {
  var bag = { matrix: null, rekap: null, izin: [], peng: [], libur: [] };
  ambil('kehadiran', 'getAbsensiMatrix', [bulanKey], function (r) {
   bag.matrix = r;
   if (r && r.success === false) gagal.push('kehadiran: ' + (r.msg || 'gagal dimuat'));
  });
  ambil('kinerja bulan ini', 'getRekapBulananSemua', [bulanKey], function (r) {
   bag.rekap = r;
   if (r && r.success === false) gagal.push('kinerja: ' + (r.msg || 'gagal dimuat'));
  });
  ambil('antrian izin', 'getIzinPending', [], function (r) { bag.izin = r || []; });
  ambil('pengumuman', 'getPengumuman', [currentUser.bagian], function (r) { bag.peng = r || []; });
  ambil('kalender libur', 'getKalenderLibur', [], function (r) { bag.libur = r || []; });

  var render = function () {
   var liburNama = pcLiburHariIni(bag.libur, todayKey);
   var sum = pcAttendanceSummary(bag.matrix, todayKey, { liburNama: liburNama });
   var perf = pcPerformanceSummary(bag.rekap);
   grid.innerHTML =
    pcAttendanceCardHtml(sum, { jamSekarang: jamSekarang }) +
    pcPerformanceCardHtml(perf, labelBulanKey(bulanKey)) +
    pcActionCardHtml({ izinPending: bag.izin, pengumuman: bag.peng });
  };
 } else {
  var sendiri = { matrix: null, izin: [], slip: [] };
  ambil('absensi saya', 'getAbsensiMatrixUser', [currentUser.id, bulanKey], function (r) {
   sendiri.matrix = r;
   if (r && r.success === false) gagal.push('absensi: ' + (r.msg || 'gagal dimuat'));
  });
  ambil('izin saya', 'getIzinKaryawan', [currentUser.id], function (r) { sendiri.izin = r || []; });
  ambil('slip gaji', 'getPayrollEmployeeSlip', [currentUser.id], function (r) {
   sendiri.slip = (r && r.data) ? r.data : [];
  });

  var render = function () {
   var sum = pcPersonalSummary(sendiri.matrix, todayKey);
   var prof = (window._lastHomeData && window._lastHomeData.profile) || {};
   var statusText = sum.masuk
    ? (sum.telat ? 'Masuk ' + sum.masuk + ' — terlambat dari jadwal ' + (sum.jadwal || '08:00') : 'Masuk ' + sum.masuk + ' — tepat waktu')
    : 'Belum ada absensi hari ini';
   grid.innerHTML = pcPersonalReportsHtml({
    attendance: { statusText: statusText, masuk: sum.masuk, pulang: sum.pulang, jadwal: sum.jadwal },
    performance: {
     skor: (prof.skor === undefined || prof.skor === null) ? null : prof.skor,
     bintang: prof.bintang || 0,
     hadir: sum.hadir, telat: sum.telatCount, absen: sum.absen
    },
    izin: sendiri.izin,
    slip: sendiri.slip
   });
  };
 }
}

var _homeMenuLayoutDesktop = null;
window.addEventListener('resize', function() {
 var el = document.getElementById('home-menu');
 if (!el || !window._homeMenuGroups) return;
 var nowDesktop = isDesktopLayout();
 if (_homeMenuLayoutDesktop === null) {
 _homeMenuLayoutDesktop = nowDesktop;
 return;
 }
 if (_homeMenuLayoutDesktop === nowDesktop) return;
 _homeMenuLayoutDesktop = nowDesktop;
 _homeCategoryOpen = false;
 el.innerHTML = nowDesktop ? renderHomeMenuSectionList() : renderHomeCategoryIndex();
 applyDesktopNavigation();
 loadDesktopReports(true);
});

function refreshHomeData() {
 var btn = document.querySelector('.home-refresh-btn');
 if (btn) btn.classList.add('loading');
 window.location.reload();
}

function showBulanPicker() {
 var picker = document.getElementById('bulan-picker');
 if (picker) picker.style.display = picker.style.display === 'none' ? 'block' : 'none';
}

var _announcementUsers = [];

function loadPengumumanComposer() {
 var panel = document.getElementById('announcement-owner-panel');
 var isOwner = currentUser && currentUser.bagian === 'Owner';
 if (panel) panel.style.display = isOwner ? 'block' : 'none';
 if (!isOwner) return;
 updatePengumumanTargetFields();
 gasCall('getAllUsers', [], function(data) {
  _announcementUsers = (data || []).filter(function(user) { return user.status === 'AKTIF'; });
  var bagianOptions = _daftarOptions || mergeDaftarOptions();
  var bagianList = getOrderedDaftarBagian(bagianOptions);
  var bagianEl = document.getElementById('peng-target-bagian');
  var userEl = document.getElementById('peng-target-user');
  setDaftarSelectOptions(bagianEl, 'Pilih bagian', bagianList);
  userEl.innerHTML = '<option value="">Pilih orang</option>';
  _announcementUsers.forEach(function(user) {
   if (user.bagian === 'Owner') return;
   var option = document.createElement('option');
   option.value = user.id;
   option.textContent = user.nama + ' — ' + normalizeDaftarBagianName(user.bagian) + ' / ' + user.jabatan;
   userEl.appendChild(option);
  });
 }, function() {
  var userEl = document.getElementById('peng-target-user');
  if (userEl) userEl.innerHTML = '<option value="">Daftar karyawan gagal dimuat</option>';
 });
}

function getPengumumanTargetMode() {
 var checked = document.querySelector('input[name="peng-target-mode"]:checked');
 return checked ? checked.value : 'ALL';
}

function updatePengumumanTargetFields() {
 var mode = getPengumumanTargetMode();
 var bagianGroup = document.getElementById('peng-target-bagian-group');
 var userGroup = document.getElementById('peng-target-user-group');
 var summary = document.getElementById('peng-target-summary');
 if (bagianGroup) bagianGroup.style.display = mode === 'BAGIAN' ? 'block' : 'none';
 if (userGroup) userGroup.style.display = mode === 'USER' ? 'block' : 'none';
 if (summary) summary.textContent = mode === 'ALL' ? 'Akan dikirim ke seluruh anggota tim.' : mode === 'BAGIAN' ? 'Hanya anggota pada bagian yang dipilih yang dapat melihat.' : 'Hanya orang yang dipilih yang dapat melihat.';
}

function formatAnnouncementTarget(target) {
 target = String(target || 'ALL');
 if (target === 'ALL') return 'Semua Tim';
 if (target.indexOf('USER:') === 0) {
  var id = target.slice(5);
  var user = _announcementUsers.find(function(item){ return item.id === id; });
  return user ? user.nama : 'Orang Tertentu';
 }
 return normalizeDaftarBagianName(target);
}

function loadPengumuman() {
 var list = document.getElementById('pengumuman-list');
 list.innerHTML = skelCards(3);
 loadPengumumanComposer();
 gasCall('getPengumuman', [currentUser ? currentUser.bagian : 'ALL'], function(data) {
 var totalEl = document.getElementById('announcement-total');
 var importantEl = document.getElementById('announcement-important');
 var feedStatus = document.getElementById('announcement-feed-status');
 var rows = data || [];
 if (totalEl) totalEl.textContent = rows.length;
 if (importantEl) importantEl.textContent = rows.filter(function(p){ return p.kategori === 'PENTING'; }).length;
 if (feedStatus) feedStatus.textContent = rows.length + ' pengumuman';
 if (!rows.length) { list.innerHTML = '<div class="empty-state"><div class="empty-icon"></div><strong>Belum ada pengumuman</strong><br><small>Informasi terbaru dari Owner akan muncul di sini.</small></div>'; return; }
 var bdg = {PENTING:'badge-red', INFO:'badge-blue', UMUM:'badge-green'};
 list.innerHTML = rows.map(function(p) {
 var targetLabel = formatAnnouncementTarget(p.targetBagian);
 return '<article class="peng-card announcement-card"><div class="peng-header"><div class="announcement-card-badges"><span class="badge '+(bdg[p.kategori]||'badge-gray')+'">'+jobdeskSafe(p.kategori)+'</span><span class="announcement-target-badge">'+uiIcon('users')+' '+jobdeskSafe(targetLabel)+'</span></div><time class="peng-tgl">'+jobdeskSafe(p.tgl)+'</time></div>'+
 '<h3 class="peng-title">'+jobdeskSafe(p.judul)+'</h3><div class="peng-isi">'+jobdeskSafe(p.isi)+'</div></article>';
 }).join('');
 }, function(){ var feedStatus=document.getElementById('announcement-feed-status'); if(feedStatus) feedStatus.textContent='Gagal'; list.innerHTML = '<div class="empty-state">Gagal memuat pengumuman. Silakan coba lagi.</div>'; });
}

function submitPengumuman() {
 var judul = document.getElementById('peng-judul').value.trim();
 var isi = document.getElementById('peng-isi').value.trim();
 var kategori = document.getElementById('peng-kategori').value;
 var mode = getPengumumanTargetMode();
 var target = 'ALL';
 if (mode === 'BAGIAN') target = document.getElementById('peng-target-bagian').value;
 if (mode === 'USER') target = 'USER:' + document.getElementById('peng-target-user').value;
 if (!judul || !isi) { showToast('Judul dan isi wajib diisi'); return; }
 if ((mode === 'BAGIAN' && !target) || (mode === 'USER' && target === 'USER:')) { showToast('Pilih penerima pengumuman'); return; }
 var btn = document.getElementById('peng-submit-btn');
 btn.disabled = true; btn.textContent = 'Mengirim...';
 gasCall('addPengumuman', [judul, isi, kategori, target, currentUser.nama], function(res) {
 btn.disabled = false; btn.textContent = 'Kirim Pengumuman';
 if (!res || res.success === false) { showToast((res && res.msg) || 'Pengumuman gagal dikirim'); return; }
 document.getElementById('peng-judul').value = '';
 document.getElementById('peng-isi').value = '';
 showToast('Pengumuman berhasil dikirim');
 loadPengumuman();
 }, function(){ btn.disabled = false; btn.textContent = 'Kirim Pengumuman'; showToast('Gagal mengirim. Coba lagi.'); });
}

function loadIde() {
 var list = document.getElementById('ide-list');
 list.innerHTML = skelCards(3);
 gasCall('getIde', [], function(data) {
 if (!data || !data.length) { list.innerHTML = '<div class="empty-state"><div class="empty-icon"></div>Belum ada ide masuk</div>'; return; }
 var stMap = {BARU:['badge-blue','Baru'], DITINJAU:['badge-gold','Ditinjau'], DITERIMA:['badge-green','Diterima'], DITOLAK:['badge-red','Ditolak']};
 list.innerHTML = data.map(function(ide) {
 var sm = stMap[ide.status] || ['badge-gray', ide.status];
 return '<div class="ide-card">'+
 '<div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:4px">'+
 '<div class="ide-title" style="flex:1;margin-right:8px">'+ide.judul+'</div>'+
 '<span class="badge '+sm[0]+'">'+sm[1]+'</span></div>'+
 '<div class="ide-meta">'+ide.nama+' · '+ide.bagian+' · '+ide.tgl+'</div>'+
 (ide.feedback ? '<div style="font-size:11px;color:var(--blue);margin-top:6px;font-style:italic"> '+ide.feedback+'</div>' : '')+
 '</div>';
 }).join('');
 }, function(){});
}

function submitIde() {
 var judul = document.getElementById('ide-judul').value.trim();
 var desk = document.getElementById('ide-deskripsi').value.trim();
 if (!judul || !desk) { showToast('Judul dan deskripsi wajib diisi'); return; }
 var btn = event.target;
 btn.textContent = 'Mengirim...'; btn.disabled = true;
 gasCall('addIde', [currentUser.id, currentUser.nama, judul, desk], function() {
 btn.textContent = 'Kirim Ide'; btn.disabled = false;
 document.getElementById('ide-judul').value = '';
 document.getElementById('ide-deskripsi').value = '';
 showToast('Ide berhasil dikirim! ');
 loadIde();
 }, function(){
 btn.textContent = 'Kirim Ide'; btn.disabled = false;
 showToast('Gagal. Coba lagi.');
 });
}

function loadKalender() {
 var list = document.getElementById('kalender-list');
 gasCall('getKalenderLibur', [], function(data) {
 if (!data || !data.length) { list.innerHTML = '<div class="empty-state"><div class="empty-icon"></div>Belum ada hari libur</div>'; return; }
 list.innerHTML = data.map(function(l) {
 var safeId = String(l.id || '').replace(/'/g, "\\'");
 var safeNama = String(l.nama || '').replace(/'/g, "\\'");
 var safeTgl = String(l.tanggal || '').replace(/'/g, "\\'");
 return '<div class="list-item" style="cursor:default">'+
 '<div class="list-icon" style="background:#fee2e2"></div>'+
 '<div class="list-info"><h4>'+l.nama+'</h4><p>'+l.tanggal+'</p></div>'+
 '<span class="badge badge-red" style="margin-right:6px">Difasilitasi</span>'+
 '<button class="btn btn-sm btn-danger icon-only-btn" title="Hapus" aria-label="Hapus hari libur" '+
 'onclick="hapusLibur(\''+safeId+'\',\''+safeNama+'\',\''+safeTgl+'\', this)">'+uiIcon('close')+'</button>'+
 '</div>';
 }).join('');
 }, function(){});
}

function submitLibur() {
 var tgl = document.getElementById('libur-tgl').value;
 var nama = document.getElementById('libur-nama').value.trim();
 var btn = document.getElementById('btn-add-libur');
 if (!tgl || !nama) { showToast('Tanggal dan nama wajib diisi'); return; }
 if (btn && btn.disabled) return; // sudah lagi proses, abaikan double click
 if (btn) {
  btn.disabled = true;
  btn.dataset.originalText = btn.textContent;
  btn.textContent = 'Menambahkan...';
  btn.style.opacity = '0.6';
  btn.style.cursor = 'not-allowed';
 }
 function resetBtn() {
  if (!btn) return;
  btn.disabled = false;
  btn.textContent = btn.dataset.originalText || 'Tambah';
  btn.style.opacity = '';
  btn.style.cursor = '';
 }
 gasCall('addLibur', [tgl, nama, currentUser.nama], function(res) {
  resetBtn();
  if (!res || res.success === false || res.error) {
   var errMsg = (res && (res.msg || res.error)) || 'Gagal menambah hari libur';
   if (String(errMsg).indexOf('Unknown action') !== -1) {
    errMsg = 'Backend Apps Script belum di-deploy versi baru. Buka Apps Script → Deploy → Manage deployments → New version.';
   }
   showToast(errMsg);
   return;
  }
  document.getElementById('libur-tgl').value = '';
  document.getElementById('libur-nama').value = '';
  showToast('Hari libur berhasil ditambahkan!');
  loadKalender();
 }, function() {
  resetBtn();
  showToast('Gagal. Coba lagi.');
 });
}

function hapusLibur(id, nama, tgl, btn) {
 if (!id) { showToast('ID libur tidak valid'); return; }
 if (!confirm('Hapus hari libur "'+nama+'" pada '+tgl+'?')) return;
 if (btn) {
  btn.disabled = true;
  btn.textContent = '...';
  btn.style.opacity = '0.6';
 }
 var actor = (currentUser && currentUser.nama) ? currentUser.nama : '';
 gasCall('hapusLibur', [id, actor], function(res) {
  // Perlakukan error / success:false / respon kosong sebagai gagal
  if (!res || res.success === false || res.error) {
   var errMsg = (res && (res.msg || res.error)) || 'Gagal menghapus hari libur';
   if (String(errMsg).indexOf('Unknown action') !== -1) {
    errMsg = 'Backend Apps Script belum di-deploy versi baru. Buka Apps Script → Deploy → Manage deployments → New version.';
   }
   showToast(errMsg);
   if (btn) { btn.disabled = false; btn.innerHTML = uiIcon('close'); btn.style.opacity = ''; }
   return;
  }
  showToast('Hari libur berhasil dihapus');
  loadKalender();
 }, function() {
  showToast('Gagal. Coba lagi.');
  if (btn) { btn.disabled = false; btn.innerHTML = uiIcon('close'); btn.style.opacity = ''; }
 });
}

var _ownerAccounts = [];

// Popup tanggal mulai kerja untuk karyawan yang belum mengisinya.
var _startDateDitanya = '';
function cekTanggalMulaiKerja() {
 if (!currentUser || currentUser.bagian === 'Owner' || currentUser.bagian === 'Finance') return;
 if (_startDateDitanya === String(currentUser.id)) return;
 _startDateDitanya = String(currentUser.id);
 gasCall('getMyStartDate', [], function (r) {
  if (!r || r.success === false || !r.harusIsi || r.tglMasuk) return;
  bukaTanggalMulaiKerja();
 }, function () { _startDateDitanya = ''; });
}

function bukaTanggalMulaiKerja() {
 var modal = document.getElementById('start-date-modal');
 var input = document.getElementById('start-date-input');
 if (!modal || !input) return;
 var hariIni = new Date();
 var iso = hariIni.getFullYear() + '-' + String(hariIni.getMonth() + 1).padStart(2, '0') + '-' + String(hariIni.getDate()).padStart(2, '0');
 input.value = iso;
 var status = document.getElementById('start-date-status');
 if (status) status.textContent = '';
 modal.hidden = false;
}

function simpanTanggalMulaiKerja() {
 var input = document.getElementById('start-date-input');
 var status = document.getElementById('start-date-status');
 var btn = document.getElementById('start-date-save');
 var nilai = input ? input.value : '';
 if (!nilai) { if (status) status.textContent = 'Isi tanggal mulai kerja dulu.'; return; }
 if (btn) btn.disabled = true;
 gasCall('setMyStartDate', [nilai], function (r) {
  if (btn) btn.disabled = false;
  if (!r || r.success === false) { if (status) status.textContent = (r && r.msg) || 'Gagal menyimpan.'; return; }
  var modal = document.getElementById('start-date-modal');
  if (modal) modal.hidden = true;
  showToast('Tanggal mulai kerja tersimpan: ' + nilai);
 }, function () {
  if (btn) btn.disabled = false;
  if (status) status.textContent = 'Koneksi gagal menyimpan.';
 });
}

// Owner mengatur/memperbaiki tanggal mulai kerja karyawan.
function aturTanggalMulaiKerja(userId, nama) {
 var input = document.getElementById('owner-start-date-' + userId);
 var nilai = input ? input.value : '';
 if (!/^\d{4}-\d{2}-\d{2}$/.test(nilai)) { showToast('Pilih tanggal mulai kerja lebih dulu'); return; }
 gasCall('setUserStartDate', [userId, nilai], function (r) {
  if (!r || r.success === false) { showToast((r && r.msg) || 'Gagal menyimpan tanggal'); return; }
  if (r.reprocessMonth) {
   clearAttendanceMatrixCache(null, r.reprocessMonth);
   cacheClearAction('getAbsensiRekap');
   cacheClearAction('getPayrollPreview');
   showToast('Tanggal dan rekap ' + r.reprocessMonth + ' tersimpan');
  } else {
   showToast('Tanggal mulai kerja ' + (r.nama || '') + ' tersimpan');
  }
  loadUsers(true);
 }, function () { showToast('Koneksi gagal menyimpan tanggal'); });
}

function loadUsers(force) {
 var list = document.getElementById('users-list');
 if (!list) return;
 if (!currentUser || currentUser.bagian !== 'Owner') {
  list.innerHTML = '<div class="empty-state">Menu ini khusus Owner.</div>';
  return;
 }
 list.innerHTML = '<div class="empty-state"><div class="empty-icon"></div>Memuat akun terdaftar...</div>';
 if (force) cacheClear('getOwnerAccounts' + JSON.stringify([]));
 gasCall('getOwnerAccounts', [], function(data) {
  _ownerAccounts = Array.isArray(data) ? data : [];
  renderOwnerAccounts();
 }, function() {
  list.innerHTML = '<div class="empty-state">Gagal memuat akun. Periksa koneksi lalu coba lagi.</div>';
 });
}

function renderOwnerAccounts() {
 var list = document.getElementById('users-list');
 if (!list) return;
 var searchEl = document.getElementById('owner-user-search');
 var filterEl = document.getElementById('owner-user-filter');
 var query = String(searchEl ? searchEl.value : '').trim().toLowerCase();
 var filter = filterEl ? filterEl.value : 'ALL';
 var total = _ownerAccounts.length;
 var aktif = _ownerAccounts.filter(function(u){ return u.status === 'AKTIF'; }).length;
 var nonaktif = total - aktif;
 document.getElementById('owner-users-total').textContent = total;
 document.getElementById('owner-users-active').textContent = aktif;
 document.getElementById('owner-users-inactive').textContent = nonaktif;
 var shown = _ownerAccounts.filter(function(u) {
  if (filter !== 'ALL' && u.status !== filter) return false;
  if (!query) return true;
  return [u.nama,u.bagian,u.jabatan,u.email].join(' ').toLowerCase().indexOf(query) !== -1;
 });
 if (!shown.length) {
  list.innerHTML = '<div class="empty-state">Tidak ada akun yang cocok dengan pencarian atau filter.</div>';
  return;
 }
 list.innerHTML = shown.map(ownerAccountCard).join('');
}

function ownerAccountCard(u, i) {
 var ci = (i || 0) % AVT_BG.length;
 var nama = htmlEscape(cleanDisplayText(u.nama));
 var bagian = htmlEscape(cleanDisplayText(u.bagian));
 var jabatan = htmlEscape(cleanDisplayText(u.jabatan));
 var email = htmlEscape(cleanDisplayText(u.email || 'Email tidak tersedia'));
 var tanggal = htmlEscape(cleanDisplayText(u.createdAt || 'Tanggal tidak tersedia'));
 var isOwner = u.bagian === 'Owner';
 var statusBadge = u.status === 'AKTIF'
  ? '<span class="badge badge-green">Aktif</span>'
  : '<span class="badge badge-red">Nonaktif</span>';
 var action = '';
 var telegramAction = !isOwner && u.status === 'AKTIF'
  ? '<button class="btn btn-light btn-sm" aria-label="Uji laporan absensi Telegram '+nama+'" onclick="testEmployeeAttendanceTelegram(\''+u.id+'\',\''+esc(u.nama)+'\',this)">Uji Absensi Telegram</button>'
  : '';
 if (isOwner || (currentUser && u.id === currentUser.id)) {
  action = '<span class="badge badge-gray">Akun Owner</span>';
 } else if (u.status === 'AKTIF') {
  action = '<button class="btn btn-danger btn-sm" aria-label="Nonaktifkan '+nama+'" onclick="setUserAccess(\''+u.id+'\',false,\''+esc(u.nama)+'\')">Kick / Nonaktifkan</button>';
 } else {
  action = '<button class="btn btn-primary btn-sm" aria-label="Aktifkan kembali '+nama+'" onclick="setUserAccess(\''+u.id+'\',true,\''+esc(u.nama)+'\')">Aktifkan Kembali</button>';
 }
 return '<div class="list-item owner-user-card" style="cursor:default">'+
  '<div class="avatar" style="background:'+AVT_BG[ci]+';color:'+AVT_TXT[ci]+'">'+htmlEscape(initials(u.nama))+'</div>'+
  '<div class="list-info"><h4>'+nama+'</h4><p>'+jabatan+' · '+bagian+'</p>'+
  '<p class="owner-user-meta">'+email+' · Terdaftar '+tanggal+'</p>'+
  (isOwner ? '' : '<div class="owner-start-date"><label for="owner-start-date-'+u.id+'">Tanggal pertama mulai kerja</label>'+
   '<div><input id="owner-start-date-'+u.id+'" type="date" class="form-input" value="'+(u.tglMasuk ? htmlEscape(u.tglMasuk) : '')+'" aria-label="Tanggal mulai kerja '+nama+'">'+
   '<button type="button" class="btn btn-light btn-sm" onclick="aturTanggalMulaiKerja(\''+u.id+'\',\''+esc(u.nama)+'\')">Simpan</button></div></div>')+'</div>'+
  '<div class="owner-user-actions">'+statusBadge+
 (!isOwner && currentUser && u.id !== currentUser.id ? '<button class="btn btn-danger btn-sm" onclick="hapusAkunKaryawan(\''+u.id+'\',\''+esc(u.nama)+'\')">Hapus</button>' : '')+
 telegramAction+action+'</div></div>';
}

// Hapus akun karyawan permanen (Owner), termasuk slip yang terhubung.
function hapusAkunKaryawan(userId, nama) {
 if (!window.confirm('Hapus akun "' + (nama || '') + '" PERMANEN?\n\nLogin, profil, absensi, izin, checklist, dan slip gaji ikut terhapus. Tindakan ini tidak bisa dibatalkan.')) return;
 var ketik = window.prompt('Ketik nama karyawan untuk konfirmasi:');
 if (ketik === null) return;
 if (String(ketik).trim().toLowerCase() !== String(nama || '').trim().toLowerCase()) { showToast('Nama tidak cocok, penghapusan dibatalkan'); return; }
 gasCall('hapusAkunKaryawan', [userId], function (r) {
  if (!r || r.success === false) { showToast((r && r.msg) || 'Gagal menghapus akun'); return; }
  showToast('Akun ' + (r.nama || '') + ' dihapus');
  loadUsers(true);
 }, function () { showToast('Koneksi gagal menghapus akun'); });
}

function setUserAccess(userId, makeActive, nama) {
 var actionLabel = makeActive ? 'Aktifkan kembali' : 'Kick / nonaktifkan';
 var effect = makeActive ? 'Akun dapat login kembali.' : 'Akun tidak dapat login atau memakai fitur terlindungi, tetapi histori tetap tersimpan.';
 if (!confirm(actionLabel+' akses '+nama+'?\n'+effect)) return;
 gasCall('setUserAccess', [userId, makeActive], function(r) {
  if (!r || r.success === false) { showToast((r && r.msg) || 'Perubahan akses gagal'); return; }
  showToast(r.msg || (nama + (makeActive ? ' berhasil diaktifkan' : ' berhasil dinonaktifkan')));
  loadUsers(true);
 }, function(){ showToast('Gagal mengubah akses. Coba lagi.'); });
}

function userCard(u, i) { return ownerAccountCard(u, i); }
function tendang(userId, nama) { setUserAccess(userId, false, nama); }

function testAttendanceTelegram(btn) {
 if (!currentUser || currentUser.bagian !== 'Owner') { showToast('Menu ini khusus Owner'); return; }
 if (btn && btn.disabled) return;
 var originalText = btn ? btn.textContent : 'Uji Telegram';
 if (btn) { btn.disabled = true; btn.textContent = 'Mengirim tes...'; }
 gasCall('testAttendanceTelegram', [], function(res) {
  if (btn) { btn.disabled = false; btn.textContent = originalText; }
  if (!res || res.success === false) { showToast((res && res.msg) || 'Uji Telegram gagal'); return; }
  showToast('Pesan uji Telegram berhasil dikirim');
 }, function() {
  if (btn) { btn.disabled = false; btn.textContent = originalText; }
  showToast('Uji Telegram gagal. Periksa koneksi dan secret Supabase.');
 });
}

function testEmployeeAttendanceTelegram(userId, nama, btn) {
 if (!currentUser || currentUser.bagian !== 'Owner') { showToast('Menu ini khusus Owner'); return; }
 if (btn && btn.disabled) return;
 var originalText = btn ? btn.textContent : 'Uji Absensi Telegram';
 if (btn) { btn.disabled = true; btn.textContent = 'Mengirim...'; }
 gasCall('testEmployeeAttendanceTelegram', [userId, 'MASUK'], function(res) {
  if (btn) { btn.disabled = false; btn.textContent = originalText; }
  if (!res || res.success === false) { showToast((res && res.msg) || 'Uji laporan absensi gagal'); return; }
  showToast('Contoh laporan absensi '+nama+' berhasil dikirim');
 }, function() {
  if (btn) { btn.disabled = false; btn.textContent = originalText; }
  showToast('Uji laporan absensi gagal. Periksa koneksi Telegram.');
 });
}

function submitTambahKaryawan() {
 var nama = (document.getElementById('tk-nama').value || '').trim();
 var bagian = (document.getElementById('tk-bagian').value || '').trim();
 var jabatan = (document.getElementById('tk-jabatan').value || '').trim();
 var email = (document.getElementById('tk-email').value || '').trim();
 var errEl = document.getElementById('tk-error');
 var btn = document.getElementById('tk-btn');
 errEl.textContent = '';
 if (!nama) { errEl.textContent = 'Nama wajib diisi'; return; }
 if (!bagian) { errEl.textContent = 'Bagian wajib diisi'; return; }
 if (!jabatan) { errEl.textContent = 'Jabatan wajib diisi'; return; }
 if (!email) { errEl.textContent = 'Email wajib diisi (dipakai untuk login)'; return; }
 btn.disabled = true; btn.textContent = 'Mendaftarkan...';
 gasCall('addKaryawanBaru', [nama, bagian, jabatan, email], function(res) {
  btn.disabled = false; btn.textContent = 'Daftarkan Karyawan';
  if (res && res.success) {
   document.getElementById('tk-nama').value = '';
   document.getElementById('tk-bagian').value = '';
   document.getElementById('tk-jabatan').value = '';
   document.getElementById('tk-email').value = '';
   cacheClear('getAllUsers' + JSON.stringify([]));
   showToast(nama + ' berhasil didaftarkan! Password: hosela');
   goTo('s-manage-users');
  } else {
   errEl.textContent = (res && res.msg) ? res.msg : 'Gagal mendaftarkan. Coba lagi.';
  }
 }, function() {
  btn.disabled = false; btn.textContent = 'Daftarkan Karyawan';
  errEl.textContent = 'Koneksi gagal. Coba lagi.';
 });
}

function prosesAbsensi() {
 var btn = document.getElementById('proses-btn');
 var resultEl = document.getElementById('upload-result');
 var titleEl = document.getElementById('upload-result-title');
 var msgEl = document.getElementById('upload-result-msg');
 btn.textContent = 'Memproses... Harap tunggu';
 btn.disabled = true;
 resultEl.style.display = 'none';
 gasCall('processAbsensiUpload', [], function(r) {
 btn.textContent = 'Proses Data Absensi';
 btn.disabled = false;
 resultEl.style.display = 'block';
 if (r.success) {
 resultEl.style.cssText = 'display:block;background:#f0fdf4;border:1px solid #86efac;border-radius:10px;padding:12px;margin-bottom:10px';
 titleEl.style.color = '#166534'; titleEl.textContent = ' Berhasil!';
 msgEl.style.color = '#166534'; msgEl.textContent = r.msg;
 var oldUploadNotif = document.getElementById('finance-notif');
 if (oldUploadNotif) oldUploadNotif.style.display = 'none';
 } else {
 resultEl.style.cssText = 'display:block;background:#fff7ed;border:1px solid #fed7aa;border-radius:10px;padding:12px;margin-bottom:10px';
 titleEl.style.color = '#c2410c'; titleEl.textContent = ' Gagal';
 msgEl.style.color = '#92400e'; msgEl.textContent = r.msg;
 }
 }, function() {
 btn.textContent = 'Proses Data Absensi';
 btn.disabled = false;
 resultEl.style.cssText = 'display:block;background:#fff7ed;border:1px solid #fed7aa;border-radius:10px;padding:12px;margin-bottom:10px';
 document.getElementById('upload-result-title').textContent = ' Error';
 document.getElementById('upload-result-msg').textContent = 'Koneksi gagal. Coba lagi.';
 });
}

function loadLaporanAbsensi() {
 var list = document.getElementById('laporan-list');
 if (!cacheGet('getAllAbsensiRekap' + JSON.stringify([]))) {
 list.innerHTML = '<div class="empty-state"><div class="empty-icon"></div>Memuat...</div>';
 }
 gasCall('getAllAbsensiRekap', [], function(result) {
 if (!result.data || !result.data.length) {
 list.innerHTML = '<div class="empty-state"><div class="empty-icon"></div>Belum ada data absensi</div>'; return;
 }
 document.getElementById('laporan-minggu-label').textContent = 'Minggu ' + result.minggu;
 var stCls = {BAIK:'badge-green', KUNING:'badge-gold', ORANGE:'badge-orange', MERAH:'badge-red'};
 var grouped = {};
 result.data.forEach(function(d){ if (!grouped[d.bagian]) grouped[d.bagian] = []; grouped[d.bagian].push(d); });
 var html = '';
 Object.keys(grouped).forEach(function(bag) {
 html += '<div class="section-label">'+bag+'</div>';
 grouped[bag].forEach(function(d) {
 var lembur = (d.lemburMinggu > 0 ? ' · Lembur Minggu '+d.lemburMinggu+'x' : '') + (d.lemburLibur > 0 ? ' · Lembur Libur '+d.lemburLibur+'x' : '');
 html += '<div class="card" style="margin-bottom:8px;padding:12px">'+
 '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">'+
 '<div style="font-size:13px;font-weight:600;color:var(--text-dark)">'+d.nama+'</div>'+
 '<span class="badge '+(stCls[d.status]||'badge-gray')+'">'+d.status+'</span></div>'+
 '<div style="font-size:11px;color:var(--text-muted)">Hadir '+d.hadir+'h · Telat '+d.telat+'x · Absen '+d.absen+'x'+lembur+'</div></div>';
 });
 });
 list.innerHTML = html;
 }, function(){ list.innerHTML = '<div class="empty-state">Gagal memuat laporan</div>'; });
}

// ─── KPI CHECK ───────────────────────────────────
var _kpiItems = [];

function loadKPICheck() {
 var el = document.getElementById('kpi-check-content');
 el.innerHTML = skelCards(4);
 var now = new Date();
 var weekStr = getWeekStrJS(now);
 document.getElementById('kpi-check-minggu').textContent = weekStr;
 _kpiItems = [];

 gasCall('getKPITemplate', [currentUser.jabatan], function(tmpl) {
 if (!tmpl || !tmpl.length) {
 el.innerHTML = '<div class="empty-state"><div class="empty-icon"></div>Belum ada KPI untuk jabatan ini.<br><small>Hubungi owner untuk setup KPI.</small></div>';
 return;
 }
 // Cek laporan minggu ini
 gasCall('getKPILaporan', [currentUser.id], function(laporan) {
 var thisWeek = {};
 if (laporan && laporan.length) {
 var thisWeekData = laporan.find(function(l){ return l.minggu === weekStr; });
 if (thisWeekData) {
 thisWeekData.items.forEach(function(it){ thisWeek[it.kpiId] = it; });
 }
 }
 tmpl.forEach(function(k){ _kpiItems.push({ kpiId: k.id, indikator: k.indikator, keterangan: k.keterangan, selesai: thisWeek[k.id] ? thisWeek[k.id].selesai : null, catatan: thisWeek[k.id] ? thisWeek[k.id].catatan : '' }); });

 var html = '<div style="font-size:12px;color:var(--text-muted);margin-bottom:12px">Centang KPI yang sudah kamu jalankan dengan baik minggu ini:</div>';
 html += tmpl.map(function(k, i) {
 var existing = thisWeek[k.id];
 var selesai = existing ? existing.selesai : null;
 var catatan = existing ? (existing.catatan||'') : '';
 return '<div class="kpi-check-item" id="kpi-item-'+i+'">'+
 '<div class="kpi-check-header">'+
 '<div class="kpi-check-no"><span class="kpi-star-symbol">'+uiIcon('star', 'rating-star')+'</span><small>'+(i+1)+'</small></div>'+
 '<div><div class="kpi-check-title">'+k.indikator+'</div>'+
 '<div class="kpi-check-desc">'+k.keterangan+'</div></div></div>'+
 '<div class="kpi-toggle">'+
 '<button class="kpi-btn kpi-btn-ya'+(selesai===true?' active':'')+'" onclick="setKPI('+i+',true)"> Sudah Dikerjakan</button>'+
 '<button class="kpi-btn kpi-btn-tidak'+(selesai===false?' active':'')+'" onclick="setKPI('+i+',false)"> Belum</button>'+
 '</div>'+
 '<textarea class="kpi-catatan'+(selesai!==null?' show':'')+'" id="kpi-cat-'+i+'" placeholder="Catatan singkat (wajib diisi)...">'+catatan+'</textarea>'+
 '</div>';
 }).join('');

 var sudahAdaLaporan = Object.keys(thisWeek).length > 0;
 html += '<button class="btn btn-primary" style="margin-top:4px" onclick="submitKPI()">'+
 (sudahAdaLaporan ? ' Perbarui Laporan KPI' : ' Kirim Laporan KPI')+'</button>';
 if (sudahAdaLaporan) {
 var selesaiCount = Object.values(thisWeek).filter(function(it){ return it.selesai; }).length;
 html = '<div style="background:#d1fae5;border-radius:10px;padding:10px 14px;margin-bottom:12px;font-size:12px;color:#065f46"><b> Kamu sudah submit '+selesaiCount+'/'+tmpl.length+' KPI minggu ini.</b> Bisa diperbarui di sini.</div>' + html;
 }
 el.innerHTML = html;
 });
 });
}

function setKPI(idx, val) {
 _kpiItems[idx].selesai = val;
 var item = document.getElementById('kpi-item-'+idx);
 item.querySelector('.kpi-btn-ya').classList.toggle('active', val === true);
 item.querySelector('.kpi-btn-tidak').classList.toggle('active', val === false);
 item.querySelector('.kpi-catatan').classList.add('show');
}

function submitKPI() {
 var allSet = _kpiItems.every(function(it){ return it.selesai !== null; });
 if (!allSet) { showToast('Semua KPI harus diisi dulu'); return; }
 var allHasCatatan = _kpiItems.every(function(it, i){
 var cat = document.getElementById('kpi-cat-'+i);
 return cat && cat.value.trim().length >= 3;
 });
 if (!allHasCatatan) { showToast('Wajib isi catatan untuk setiap KPI'); return; }

 _kpiItems.forEach(function(it, i){
 var cat = document.getElementById('kpi-cat-'+i);
 it.catatan = cat ? cat.value.trim() : '';
 });

 var weekStr = getWeekStrJS(new Date());
 var btn = event.target;
 btn.textContent = 'Mengirim...'; btn.disabled = true;
 gasCall('submitKPILaporan', [currentUser.id, weekStr, _kpiItems], function(r) {
 btn.disabled = false;
 if (r.success) {
 showToast('KPI berhasil dikirim! ');
 cacheClear('getHomeData'+JSON.stringify([currentUser.id, currentUser.bagian]));
 goTo('s-home');
 } else {
 btn.textContent = ' Kirim Laporan KPI';
 showToast('Gagal kirim. Coba lagi.');
 }
 }, function(){
 btn.disabled = false;
 btn.textContent = ' Kirim Laporan KPI';
 showToast('Koneksi gagal.');
 });
}

function getWeekStrJS(date) {
 var d = new Date(date);
 d.setHours(0,0,0,0);
 d.setDate(d.getDate()+3-(d.getDay()+6)%7);
 var w1 = new Date(d.getFullYear(),0,4);
 var wn = 1+Math.round(((d-w1)/86400000-3+(w1.getDay()+6)%7)/7);
 return d.getFullYear()+'-W'+String(wn).padStart(2,'0');
}

// ─── PAPAN PERINGKAT ─────────────────────────────
function loadPapanPeringkat() {
 var el = document.getElementById('papan-content');
 el.innerHTML = skelCards(5);
 gasCall('getPapanPeringkat', [], function(data) {
 if (!data || !data.length) { el.innerHTML = '<div class="empty-state"><div class="empty-icon"></div>Belum ada data penilaian</div>'; return; }
 var html = '<div style="font-size:12px;color:var(--text-muted);margin-bottom:12px">Diperbarui setiap tanggal 10. Berdasarkan KPI + kehadiran bulan lalu.</div>';
 html += data.map(function(d, i) {
 var rank = d.ranking || i+1;
 var rankClass = rank===1?'rank-1':rank===2?'rank-2':rank===3?'rank-3':'rank-other';
 var rankIcon = rank===1?'':rank===2?'':rank===3?'':'#'+rank;
 var stars = '';
 for (var si = 0; si < 5; si++) stars += '<span class="'+(si < d.bintang ? 'star-filled' : 'star-empty')+'">'+uiIcon('star', 'rating-star')+'</span>';
 var isSelf = d.id === currentUser.id;
 var apresiasiHtml = isSelf ? '<div style="font-size:11px;color:var(--blue);font-weight:600;margin-top:3px">'+cleanDisplayText(d.apresiasi)+'</div>' : '';
 return '<div class="rank-card"'+(isSelf?' style="border:2px solid var(--blue);background:#f0f7ff"':'')+'>'+
 '<div class="rank-num '+rankClass+'">'+rankIcon+'</div>'+
 '<div class="avatar" style="background:'+AVT_BG[i%AVT_BG.length]+';color:'+AVT_TXT[i%AVT_TXT.length]+'">'+initials(d.nama)+'</div>'+
 '<div style="flex:1">'+
 '<div style="font-size:13px;font-weight:600;color:var(--text-dark)">'+d.nama+(isSelf?' <span style="font-size:10px;color:var(--blue)">(Kamu)</span>':'')+' </div>'+
 '<div style="font-size:11px;color:var(--text-muted)">'+d.jabatan+'</div>'+
 '<div>'+stars+'<span style="font-size:11px;color:var(--text-muted);margin-left:4px">'+d.skor+'/100</span></div>'+
 apresiasiHtml+
 '</div></div>';
 }).join('');
 el.innerHTML = html;
 }, function(){ el.innerHTML = '<div class="empty-state">Gagal memuat</div>'; });
}

// ─── GANTI PIN ───────────────────────────────────
function submitGantiPIN() {
 var lama = document.getElementById('pin-lama').value.trim();
 var baru = document.getElementById('pin-baru').value.trim();
 var konfirm = document.getElementById('pin-konfirm').value.trim();
 if (!lama || !baru || !konfirm) { showToast('Semua kolom wajib diisi'); return; }
 if (!baru) { showToast('Kata sandi tidak boleh kosong'); return; }
 if (baru !== konfirm) { showToast('Konfirmasi PIN tidak cocok'); return; }
 if (baru === 'hosela') { showToast('Kata sandi tidak boleh \'hosela\' (default)'); return; }
 var btn = event.target;
 btn.textContent = 'Menyimpan...'; btn.disabled = true;
 gasCall('gantiPIN', [currentUser.id, lama, baru], function(r) {
 btn.textContent = 'Simpan PIN Baru'; btn.disabled = false;
 if (r.success) {
 document.getElementById('pin-lama').value = '';
 document.getElementById('pin-baru').value = '';
 document.getElementById('pin-konfirm').value = '';
 showToast('PIN berhasil diubah! ');
 goTo('s-home');
 } else { showToast(r.msg || 'PIN lama tidak cocok'); }
 }, function(){
 btn.textContent = 'Simpan PIN Baru'; btn.disabled = false;
 showToast('Koneksi gagal');
 });
}

function submitPaksaGantiPIN() {
 var baru = document.getElementById('paksa-pin-baru').value.trim();
 var konfirm = document.getElementById('paksa-pin-konfirm').value.trim();
 if (!baru || !konfirm) { showToast('Semua kolom wajib diisi'); return; }
 if (baru !== konfirm) { showToast('Konfirmasi PIN tidak cocok'); return; }
 if (baru === 'hosela') { showToast('Kata sandi tidak boleh \'hosela\' (default)'); return; }
 var btn = event.target;
 btn.textContent = 'Menyimpan...'; btn.disabled = true;
 gasCall('gantiPIN', [currentUser.id, 'hosela', baru], function(r) {
 btn.textContent = 'Simpan & Masuk'; btn.disabled = false;
 if (r.success) {
 showToast('PIN berhasil dibuat! Selamat datang ');
 _navHistory = [];
 history.replaceState({ screen: 's-home' }, '', '#home');
 goTo('s-home');
 } else { showToast('Gagal menyimpan PIN. Coba lagi.'); }
 }, function(){
 btn.textContent = 'Simpan & Masuk'; btn.disabled = false;
 showToast('Koneksi gagal');
 });
}

// ─── IZIN / SAKIT ────────────────────────────────
var _izinPhotoData = '';
var _izinPhotoTakenAt = '';

function loadIzin() {
 // Pakai tanggal lokal agar tidak bergeser sehari karena zona waktu UTC.
 var now = new Date();
 var today = now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0');
 document.getElementById('izin-tanggal').value = today;
 document.getElementById('izin-tanggal-akhir').value = today;
 sesuaikanTanggalIzin();
 toggleFotoField(document.getElementById('izin-jenis').value);
 // Load riwayat
 var hist = document.getElementById('izin-history');
 hist.innerHTML = skelCards(3);
 gasCall('getIzinKaryawan', [currentUser.id], function(data) {
 if (!data || !data.length) { hist.innerHTML = '<div class="empty-state">Belum ada pengajuan</div>'; return; }
 hist.innerHTML = data.map(function(d) {
 var statusClass = d.status === 'DISETUJUI' ? 'success' : d.status === 'DITOLAK' ? 'danger' : 'warning';
 return '<article class="izin-history-item">'+
 '<div class="izin-history-main"><strong>'+jobdeskSafe(d.jenis)+' · '+jobdeskSafe(d.tanggal)+'</strong>'+
 '<p>'+jobdeskSafe(d.keterangan || '-')+(d.hasPhoto ? ' · Bukti terlampir' : '')+'</p></div>'+
 '<span class="status-pill status-pill-'+statusClass+'">'+jobdeskSafe(d.status || 'MENUNGGU')+'</span></article>';
 }).join('');
 });
}

function sesuaikanTanggalIzin(pertahankanAkhir) {
 var mulai = document.getElementById('izin-tanggal').value;
 var akhir = document.getElementById('izin-tanggal-akhir');
 akhir.min = mulai;
 if (mulai && (!pertahankanAkhir || !akhir.value || akhir.value < mulai)) akhir.value = mulai;
}

function daftarTanggalIzin(mulai, akhir) {
 if (!/^\d{4}-\d{2}-\d{2}$/.test(mulai) || !/^\d{4}-\d{2}-\d{2}$/.test(akhir)) return [];
 var awal = new Date(mulai + 'T00:00:00Z');
 var selesai = new Date(akhir + 'T00:00:00Z');
 if (isNaN(awal.getTime()) || isNaN(selesai.getTime()) || awal.toISOString().slice(0, 10) !== mulai || selesai.toISOString().slice(0, 10) !== akhir || selesai < awal) return [];
 var tanggal = [];
 for (var hari = awal; hari <= selesai; hari.setUTCDate(hari.getUTCDate() + 1)) tanggal.push(hari.toISOString().slice(0, 10));
 return tanggal;
}

function submitIzin() {
 var mulai = document.getElementById('izin-tanggal').value;
 var akhir = document.getElementById('izin-tanggal-akhir').value;
 var tanggal = daftarTanggalIzin(mulai, akhir);
 var jenis = document.getElementById('izin-jenis').value;
 var ket = document.getElementById('izin-keterangan').value.trim();
 if (!mulai || !akhir) { showToast('Pilih tanggal mulai dan akhir'); return; }
 if (!tanggal.length) { showToast('Tanggal akhir harus sama atau setelah tanggal mulai'); return; }
 if (!ket) { showToast('Keterangan wajib diisi'); return; }
 if (jenis === 'SAKIT' && !_izinPhotoData) { showToast('Foto surat dokter wajib untuk izin SAKIT'); return; }
 var btn = document.querySelector('.izin-submit-btn');
 btn.textContent = jenis === 'SAKIT' ? 'Mengunggah bukti...' : 'Mengirim...'; btn.disabled = true;

 function kirimPengajuan(fotoLocator) {
  var terkirim = 0;
  function gagal(pesan) {
   btn.textContent = 'Kirim Pengajuan'; btn.disabled = false;
   if (terkirim) {
    document.getElementById('izin-tanggal').value = tanggal[terkirim];
    sesuaikanTanggalIzin(true);
    showToast(terkirim + ' tanggal berhasil. Periksa riwayat sebelum lanjut dari ' + tanggal[terkirim] + '. ' + pesan);
   } else showToast(pesan);
  }
  function kirimBerikutnya() {
   if (terkirim === tanggal.length) {
    btn.textContent = 'Kirim Pengajuan'; btn.disabled = false;
    document.getElementById('izin-keterangan').value = '';
    document.getElementById('izin-foto').value = '';
    _izinPhotoData = '';
    _izinPhotoTakenAt = '';
    var preview = document.getElementById('izin-foto-preview');
    var status = document.getElementById('izin-foto-status');
    if (preview) { preview.src = ''; preview.style.display = 'none'; }
    if (status) { status.textContent = ''; status.style.display = 'none'; }
    showToast('Pengajuan untuk ' + tanggal.length + ' tanggal berhasil dikirim!');
    loadIzin();
    return;
   }
   btn.textContent = 'Mengirim ' + (terkirim + 1) + '/' + tanggal.length + '...';
   gasCall('submitIzin', [currentUser.id, tanggal[terkirim], jenis, ket, fotoLocator || ''], function(r) {
    if (!r || !r.success) { gagal((r && r.msg) || 'Gagal mengirim. Coba lagi.'); return; }
    terkirim++;
    kirimBerikutnya();
   }, function(){ gagal('Koneksi gagal'); });
  }
  kirimBerikutnya();
 }

 if (jenis !== 'SAKIT') { kirimPengajuan(''); return; }
 var uploadId = (window.crypto && typeof window.crypto.randomUUID === 'function')
  ? window.crypto.randomUUID()
  : String(Date.now()) + '-' + Math.random().toString(16).slice(2);
 photoStorageUpload({
  userId: currentUser.id,
  eventId: uploadId,
  tipe: 'SAKIT',
  dataUrl: _izinPhotoData,
  takenAt: _izinPhotoTakenAt || new Date().toISOString()
 }, function(err, uploaded) {
  if (err || !uploaded || !uploaded.path) {
   btn.textContent = 'Kirim Pengajuan'; btn.disabled = false;
   showToast((err && err.message) || 'Gagal menyimpan foto surat dokter');
   return;
  }
  kirimPengajuan('supabase://attendance-photos/' + uploaded.path);
 });
}

function handleIzinFoto(input) {
 var file = input && input.files && input.files[0];
 var preview = document.getElementById('izin-foto-preview');
 var status = document.getElementById('izin-foto-status');
 _izinPhotoData = '';
 _izinPhotoTakenAt = '';
 if (!file) {
  if (preview) { preview.src = ''; preview.style.display = 'none'; }
  if (status) status.style.display = 'none';
  return;
 }
 if (!/^image\//i.test(file.type || '')) { showToast('Pilih file gambar surat dokter'); input.value = ''; return; }
 if (status) { status.textContent = 'Menyiapkan dan mengompres foto...'; status.style.display = 'block'; }
 var reader = new FileReader();
 reader.onerror = function() { if (status) status.textContent = 'Foto tidak dapat dibaca.'; input.value = ''; };
 reader.onload = function() {
  var img = new Image();
  img.onerror = function() { if (status) status.textContent = 'Format foto tidak didukung.'; input.value = ''; };
  img.onload = function() {
   var canvas = document.createElement('canvas');
   var scale = Math.min(1, 1400 / Math.max(img.width, img.height));
   canvas.width = Math.max(1, Math.round(img.width * scale));
   canvas.height = Math.max(1, Math.round(img.height * scale));
   canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
   _izinPhotoData = encodeIzinPhoto(canvas);
   var photoBytes = attendanceDataUrlByteLength(_izinPhotoData);
   if (!_izinPhotoData || photoBytes > 180 * 1024) {
    _izinPhotoData = '';
    _izinPhotoTakenAt = '';
    if (preview) { preview.src = ''; preview.style.display = 'none'; }
    if (status) status.textContent = 'Foto belum dapat diperkecil. Coba ambil ulang dengan pencahayaan lebih baik.';
    input.value = '';
    return;
   }
   _izinPhotoTakenAt = new Date().toISOString();
   var kb = Math.round(photoBytes / 1024);
   if (preview) { preview.src = _izinPhotoData; preview.style.display = 'block'; }
   if (status) status.textContent = 'Foto siap diunggah (' + kb + ' KB).';
  };
  img.src = String(reader.result || '');
 };
 reader.readAsDataURL(file);
}

function encodeIzinPhoto(sourceCanvas) {
 var hardLimit = 180 * 1024;
 var canvas = sourceCanvas;
 var quality = 0.76;
 var data = canvas.toDataURL('image/jpeg', quality);
 while (attendanceDataUrlByteLength(data) > hardLimit && quality > 0.42) {
  quality = Math.max(0.42, quality - 0.06);
  data = canvas.toDataURL('image/jpeg', quality);
 }
 while (attendanceDataUrlByteLength(data) > hardLimit && Math.max(canvas.width, canvas.height) > 480) {
  var smaller = document.createElement('canvas');
  smaller.width = Math.max(1, Math.round(canvas.width * 0.84));
  smaller.height = Math.max(1, Math.round(canvas.height * 0.84));
  smaller.getContext('2d').drawImage(canvas, 0, 0, smaller.width, smaller.height);
  canvas = smaller;
  data = canvas.toDataURL('image/jpeg', 0.48);
 }
 quality = 0.44;
 while (attendanceDataUrlByteLength(data) > hardLimit && quality >= 0.28) {
  data = canvas.toDataURL('image/jpeg', quality);
  quality -= 0.04;
 }
 return data;
}

function hapusSemuaNotif() {
 if (!confirm('Hapus semua notifikasi?')) return;
 gasCall('hapusSemuaNotifikasi', [currentUser.id], function(r) {
 if (r && r.success) {
 document.getElementById('notif-list').innerHTML = '<div class="empty-state"><div class="empty-icon"></div>Tidak ada notifikasi</div>';
 updateNotifBadge(0);
 showToast('Semua notifikasi dihapus');
 }
 });
}

function hapusSemuaNotif() {
 if (!confirm('Hapus semua notifikasi?')) return;
 gasCall('hapusSemuaNotifikasi', [currentUser.id], function(r) {
 if (r && r.success) {
 document.getElementById('notif-list').innerHTML = '<div class="empty-state"><div class="empty-icon"></div>Tidak ada notifikasi</div>';
 updateNotifBadge(0);
 updateAllMenuBadges({});
 } else { showToast('Gagal menghapus'); }
 });
}

function toggleFotoField(jenis) {
 var fg = document.getElementById('foto-group');
 if (fg) fg.style.display = jenis === 'SAKIT' ? 'block' : 'none';
 if (jenis !== 'SAKIT') {
  _izinPhotoData = '';
  _izinPhotoTakenAt = '';
  var input = document.getElementById('izin-foto');
  var preview = document.getElementById('izin-foto-preview');
  var status = document.getElementById('izin-foto-status');
  if (input) input.value = '';
  if (preview) { preview.src = ''; preview.style.display = 'none'; }
  if (status) { status.textContent = ''; status.style.display = 'none'; }
 }
}

function switchKelolaTab(tab) {
 document.getElementById('kelola-izin-list').style.display = tab === 'izin' ? 'block' : 'none';
 document.getElementById('kelola-anomali-list').style.display = tab === 'anomali' ? 'block' : 'none';
 document.getElementById('tab-izin').style.cssText = 'flex:1;padding:12px;text-align:center;font-size:12px;cursor:pointer;font-weight:'+(tab==='izin'?'700':'600')+';color:'+(tab==='izin'?'var(--blue)':'var(--text-muted)')+';border-bottom:'+(tab==='izin'?'2px solid var(--blue)':'none');
 document.getElementById('tab-anomali').style.cssText = 'flex:1;padding:12px;text-align:center;font-size:12px;cursor:pointer;font-weight:'+(tab==='anomali'?'700':'600')+';color:'+(tab==='anomali'?'var(--blue)':'var(--text-muted)')+';border-bottom:'+(tab==='anomali'?'2px solid var(--blue)':'none');
 if (tab === 'anomali') loadAnomaliPending();
 else loadKelolaIzin();
}

function loadKelolaIzin() {
 var list = document.getElementById('kelola-izin-list');
 list.innerHTML = '<div class="card-title"><div class="card-dot"></div>Menunggu persetujuan</div>'+
 '<div id="kelola-izin-pending">'+skelCards(3)+'</div>'+
 '<div class="card-title" style="margin-top:20px"><div class="card-dot"></div>Riwayat keputusan</div>'+
 '<div id="kelola-izin-history-list">'+skelCards(2)+'</div>'+
 '<button type="button" class="btn btn-secondary" id="kelola-izin-history-more" style="display:none;width:100%" onclick="loadKelolaIzinHistory()">Muat riwayat lainnya</button>';
 var pendingList = document.getElementById('kelola-izin-pending');
 gasCall('getIzinPending', [], function(data) {
 if (document.getElementById('kelola-izin-pending') !== pendingList) return;
 if (!data || !data.length) {
 pendingList.innerHTML = '<div class="empty-state"><div class="empty-icon"></div>Tidak ada pengajuan yang menunggu</div>';
 return;
 }
 pendingList.innerHTML = data.map(function(d) {
 var fotoHtml = d.linkFoto ? '<button type="button" class="btn btn-secondary" style="padding:7px 10px;font-size:11px" onclick="openIzinPhoto(\''+attendancePhotoAttr(d.linkFoto)+'\')">Lihat Surat Dokter</button>' : '';
 return '<div class="card" style="margin-bottom:10px">'+
 '<div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px">'+
 '<div><div style="font-size:13px;font-weight:700;color:var(--text-dark)">'+d.nama+'</div>'+
 '<div style="font-size:11px;color:var(--text-muted)">'+d.jenis+' · '+d.tanggal+'</div>'+
 '<div style="font-size:12px;color:var(--text-dark);margin-top:4px">'+d.keterangan+'</div>'+
 (fotoHtml?'<div style="margin-top:4px">'+fotoHtml+'</div>':'')+
 '</div>'+
 '<span style="font-size:10px;background:#fff7ed;color:#f59e0b;padding:3px 8px;border-radius:10px;font-weight:700;flex-shrink:0">MENUNGGU</span></div>'+
 '<div style="display:flex;gap:8px">'+
 '<button class="btn btn-primary" style="flex:1;padding:8px;font-size:12px" onclick="prosesIzin(\''+d.id+'\',\'DISETUJUI\')"> Setujui</button>'+
 '<button class="btn" style="flex:1;padding:8px;font-size:12px;background:#fee2e2;color:#dc2626;border:none;border-radius:8px;font-weight:600;cursor:pointer" onclick="prosesIzin(\''+d.id+'\',\'DITOLAK\')"> Tolak</button>'+
 '</div></div>';
 }).join('');
 }, function(){ if (document.getElementById('kelola-izin-pending') === pendingList) pendingList.innerHTML = '<div class="empty-state">Gagal memuat</div>'; });
 loadKelolaIzinHistory(true);
}

var _izinHistoryOffset = 0;
function loadKelolaIzinHistory(ulang) {
 var list = document.getElementById('kelola-izin-history-list');
 var more = document.getElementById('kelola-izin-history-more');
 if (!list || !more) return;
 if (ulang) { _izinHistoryOffset = 0; list.innerHTML = skelCards(2); }
 more.disabled = true;
 gasCall('getIzinHistory', [_izinHistoryOffset], function(result) {
  if (document.getElementById('kelola-izin-history-list') !== list) return;
  more.disabled = false;
  if (!result || !result.success) {
   if (ulang) list.innerHTML = '<div class="empty-state">'+esc(result && result.msg || 'Gagal memuat riwayat izin')+'</div>';
   else showToast(result && result.msg || 'Gagal memuat riwayat izin');
   return;
  }
  var rows = result.rows || [];
  var html = rows.map(function(d) {
   var approved = d.status === 'DISETUJUI';
   var fotoHtml = d.linkFoto ? '<button type="button" class="btn btn-secondary" style="padding:7px 10px;font-size:11px" onclick="openIzinPhoto(\''+attendancePhotoAttr(d.linkFoto)+'\')">Lihat Surat Dokter</button>' : '';
   return '<div class="card" style="margin-bottom:10px">'+
    '<div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start">'+
    '<div><b>'+esc(d.nama)+'</b><div style="font-size:11px;color:var(--text-muted)">'+esc(d.jenis)+' · '+esc(d.tanggal)+'</div>'+
    '<div style="font-size:12px;margin-top:4px">'+esc(d.keterangan || '-')+'</div>'+
    (fotoHtml ? '<div style="margin-top:6px">'+fotoHtml+'</div>' : '')+'</div>'+
    '<span class="status-pill status-pill-'+(approved ? 'success' : 'danger')+'">'+(approved ? 'DISETUJUI' : 'DITOLAK')+'</span></div></div>';
  }).join('');
  if (ulang) list.innerHTML = html || '<div class="empty-state">Belum ada pengajuan yang diproses</div>';
  else list.insertAdjacentHTML('beforeend', html);
  _izinHistoryOffset += rows.length;
  more.style.display = rows.length === 50 ? 'block' : 'none';
 }, function() {
  if (document.getElementById('kelola-izin-history-list') !== list) return;
  more.disabled = false;
  if (ulang) list.innerHTML = '<div class="empty-state">Koneksi gagal saat memuat riwayat</div>';
  else showToast('Koneksi gagal saat memuat riwayat');
 });
}

function openIzinPhoto(locator) {
 var value = String(locator || '').trim();
 var prefix = 'supabase://attendance-photos/';
 if (value.indexOf(prefix) === 0) {
  var popup = window.open('', '_blank');
  photoStorageCreateSignedUrl(value.substring(prefix.length), function(err, signedUrl) {
   if (err || !signedUrl) {
    if (popup) popup.close();
    showToast((err && err.message) || 'Foto surat dokter tidak dapat dibuka');
    return;
   }
   if (popup) popup.location.href = signedUrl;
   else window.open(signedUrl, '_blank', 'noopener');
  });
  return;
 }
 if (/^https?:\/\//i.test(value)) window.open(value, '_blank', 'noopener');
}

function loadAnomaliPending() {
 var list = document.getElementById('kelola-anomali-list');
 list.innerHTML = skelCards(3);
 gasCall('getAnomaliPending', [], function(data) {
 if (!data || !data.length) {
 list.innerHTML = '<div class="empty-state"><div class="empty-icon"></div>Tidak ada tap anomali yang menunggu konfirmasi</div>';
 return;
 }
 list.innerHTML = data.map(function(d) {
 return '<div class="card" style="margin-bottom:10px;border-left:3px solid #f59e0b">'+
 '<div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px">'+
 '<div><div style="font-size:13px;font-weight:700;color:var(--text-dark)">'+d.nama+'</div>'+
 '<div style="font-size:11px;color:var(--text-muted)">'+d.tanggal+' · Jam '+d.jam+'</div>'+
 '<div style="font-size:12px;color:#92400e;margin-top:4px;font-weight:600">'+d.tipe+'</div>'+
 '<div style="font-size:10px;color:var(--text-muted);margin-top:2px"> Deadline konfirmasi: '+d.deadline+'</div></div>'+
 '<span style="font-size:10px;background:#fff7ed;color:#f59e0b;padding:3px 8px;border-radius:10px;font-weight:700;flex-shrink:0">MENUNGGU</span></div>'+
 '<div style="display:flex;gap:8px">'+
 '<button class="btn btn-primary" style="flex:1;padding:8px;font-size:12px" onclick="prosesAnomali(\''+d.id+'\',\'NORMAL\')"> Normal (Hadir)</button>'+
 '<button class="btn" style="flex:1;padding:8px;font-size:12px;background:#fee2e2;color:#dc2626;border:none;border-radius:8px;font-weight:600;cursor:pointer" onclick="prosesAnomali(\''+d.id+'\',\'DENDA\')"> Kenakan Denda</button>'+
 '</div></div>';
 }).join('');
 }, function(){ list.innerHTML = '<div class="empty-state">Gagal memuat</div>'; });
}

function prosesAnomali(anomId, status) {
 var btn = event.target;
 btn.textContent = 'Memproses...'; btn.disabled = true;
 gasCall('konfirmasiAnomali', [anomId, status], function(r) {
 btn.disabled = false;
 if (r.success) {
 showToast(status === 'NORMAL' ? 'Dikonfirmasi hadir ' : 'Denda dikenakan ');
 loadAnomaliPending();
 } else { btn.textContent = status === 'NORMAL' ? ' Normal (Hadir)' : ' Kenakan Denda'; showToast('Gagal. Coba lagi.'); }
 }, function(){ btn.disabled = false; showToast('Koneksi gagal'); });
}

function prosesIzin(izinId, status) {
 var btn = event.target;
 var originalText = btn.textContent;
 btn.textContent = ' Memproses...';
 btn.disabled = true;
 // Disable tombol pasangan juga
 var parentDiv = btn.parentElement;
 if (parentDiv) parentDiv.querySelectorAll('button').forEach(function(b){ b.disabled = true; });
 gasCall('approveIzin', [izinId, status, currentUser.nama], function(r) {
 btn.disabled = false;
 if (parentDiv) parentDiv.querySelectorAll('button').forEach(function(b){ b.disabled = false; });
 if (r.success) {
 _attendanceMatrixCache = {};
 _attendanceRecapCache = {};
 _attendanceEmployeeRecapCache = {};
 _ownerAbsensiCache = {};
 showToast(status === 'DISETUJUI' ? 'Izin disetujui ' : 'Izin ditolak ');
 loadKelolaIzin();
 } else {
 btn.textContent = originalText;
 showToast('Gagal. Coba lagi.');
 }
 }, function(){
 btn.textContent = originalText;
 btn.disabled = false;
 if (parentDiv) parentDiv.querySelectorAll('button').forEach(function(b){ b.disabled = false; });
 showToast('Koneksi gagal');
 });
}

// ─── NOTIFIKASI ───────────────────────────────────
function loadNotifikasi() {
 var list = document.getElementById('notif-list');
 list.innerHTML = skelCards(3);
 gasCall('getNotifikasi', [currentUser.id], function(data) {
 if (!data || !data.length) {
 list.innerHTML = '<div class="empty-state"><div class="empty-icon"></div>Tidak ada notifikasi</div>';
 updateNotifBadge(0); return;
 }
 var tipeStyle = {
 SP3: ['#7f1d1d','#fee2e2',''],
 SP2: ['#dc2626','#fff7f7',''],
 SP1: ['#f59e0b','#fffbeb',''],
 PERINGATAN: ['#f59e0b','#fffbeb',''],
 INFO: ['#0e4fa3','#dbeafe','']
 };
 list.innerHTML = data.map(function(n) {
 var st = tipeStyle[n.tipe] || ['#6b7280','#f9fafb',''];
 var opacity = n.dibaca ? 'opacity:0.6' : '';
 return '<div id="notif-'+n.id+'" style="border-left:3px solid '+st[0]+';background:'+st[1]+';border-radius:0 8px 8px 0;padding:12px;margin-bottom:8px;'+opacity+'">'+
 '<div style="display:flex;justify-content:space-between;align-items:flex-start">'+
 '<div style="font-size:12px;font-weight:700;color:'+st[0]+';flex:1"'+(!n.dibaca?' onclick="bacaNotif(\''+n.id+'\')"':'')+'>'+st[2]+' '+n.judul+'</div>'+
 '<div style="display:flex;align-items:center;gap:6px;flex-shrink:0">'+
 (!n.dibaca?'<div style="width:8px;height:8px;border-radius:50%;background:'+st[0]+'"></div>':'')+
 '<button onclick="hapusNotif(\''+n.id+'\')" style="background:none;border:none;cursor:pointer;font-size:14px;padding:0 2px;opacity:0.5"></button>'+
 '</div></div>'+
 '<div style="font-size:11px;color:var(--text-dark);margin-top:4px">'+n.isi+'</div>'+
 '<div style="font-size:10px;color:var(--text-muted);margin-top:4px">'+n.tgl+'</div>'+
 '</div>';
 }).join('');
 var belumDibaca = data.filter(function(n){ return !n.dibaca; }).length;
 updateNotifBadge(belumDibaca);
 }, function(){ list.innerHTML = '<div class="empty-state">Gagal memuat</div>'; });
}

function hapusNotif(id) {
 var el = document.getElementById('notif-'+id);
 if (el) { el.style.opacity = '0.3'; }
 gasCall('hapusNotifikasi', [id], function(r) {
 if (r && r.success && el) el.remove();
 else if (el) el.style.opacity = '1';
 });
}

function bacaNotif(id) {
 var el = document.getElementById('notif-'+id);
 if (el) el.style.opacity = '0.6';
 gasCall('tandaiDibaca', [id], function(){});
}


function updateNotifBadge(count) {
 // Update badge notifikasi umum
 _updateMenuBadge('Notifikasi', count);
}

function updateAllMenuBadges(countByMenu) {
 if (!countByMenu) return;
 // Map menu id ke label menu card
 var menuMap = {
 's-notifikasi': 'Notifikasi',
 's-izin': 'Izin / Sakit',
 's-papan-peringkat': 'Papan Peringkat',
 's-peraturan': 'Peraturan',
 's-kelola-izin': 'Kelola Izin'
 };
 Object.keys(menuMap).forEach(function(menuId) {
 var count = countByMenu[menuId] || 0;
 _updateMenuBadge(menuMap[menuId], count);
 });
}

function _updateMenuBadge(menuLabel, count) {
 document.querySelectorAll('.menu-card').forEach(function(card) {
 if (card.textContent.trim().startsWith(menuLabel) || card.querySelector('h3') && card.querySelector('h3').textContent === menuLabel) {
 var existing = card.querySelector('.menu-badge');
 if (existing) existing.remove();
 if (count > 0) {
 var badge = document.createElement('div');
 badge.className = 'menu-badge';
 badge.style.cssText = 'position:absolute;top:-8px;right:-8px;z-index:30;background:#dc2626;color:#fff;border:2px solid #fff;border-radius:999px;min-width:22px;height:22px;font-size:10px;font-weight:800;display:flex;align-items:center;justify-content:center;padding:0 5px;box-shadow:0 8px 18px rgba(220,38,38,.28)';
 badge.textContent = count > 9 ? '9+' : count;
 card.style.position = 'relative';
 card.appendChild(badge);
 }
 }
 });
}

var PERATURAN_DRIVE_CATEGORY = 'DOKUMEN PERATURAN';

var _peraturanState = { rules: [], order: [], total: 0, terbaca: {}, io: null, ack: null };

function peraturanKunciBaca() {
 var uid = (currentUser && currentUser.id) || 'tamu';
 return 'hh_peraturan_terbaca_' + uid;
}

function muatProgresPeraturan() {
 try {
  var raw = localStorage.getItem(peraturanKunciBaca());
  var arr = raw ? JSON.parse(raw) : [];
  var map = {};
  (Array.isArray(arr) ? arr : []).forEach(function(id) { map[String(id)] = 1; });
  return map;
 } catch (e) { return {}; }
}

function simpanProgresPeraturan() {
 try { localStorage.setItem(peraturanKunciBaca(), JSON.stringify(Object.keys(_peraturanState.terbaca))); } catch (e) {}
}

function getPeraturanDriveItem(data) {
 return (data || []).find(function(item) {
  return String(item.kategori || '').trim().toUpperCase() === PERATURAN_DRIVE_CATEGORY;
 }) || null;
}

function renderPeraturanDriveCard(item, isOwner) {
 var card = document.getElementById('peraturan-drive-card');
 var link = item && /^https?:\/\//i.test(String(item.isi || '')) ? String(item.isi) : '';
 var editor = document.getElementById('peraturan-drive-link');
 if (editor) editor.value = link;
 var buka = document.getElementById('peraturan-drive-open');
 if (buka) {
  if (link) { buka.href = link; buka.style.display = 'inline-flex'; }
  else { buka.style.display = 'none'; }
 }
 if (!card) return;
 if (!link) { card.hidden = true; card.innerHTML = ''; return; }
 card.hidden = false;
 card.className = 'peraturan-drive-card has-document';
 card.innerHTML = '<div class="peraturan-drive-icon">'+uiIcon('book')+'</div><div class="peraturan-drive-copy">'+
  '<div class="eyebrow">DOKUMEN RESMI</div><h3>Dokumen peraturan lengkap</h3>'+
  '<p>Versi resmi dalam Google Drive — dipakai bila tim perlu dokumen cetak atau lampiran.</p></div>'+
  '<a class="btn btn-secondary peraturan-open-btn" href="'+jobdeskSafe(link)+'" target="_blank" rel="noopener noreferrer">Buka dokumen</a>';
}


function renderPeraturanHero() {
 var totalKat = _peraturanState.order.length;
 var total = _peraturanState.total;
 var kata = _peraturanState.rules.reduce(function(n, p) { return n + String(p.isi || '').split(/\s+/).length; }, 0);
 var menit = Math.max(1, Math.round(kata / 180));
 var meta = document.getElementById('peraturan-meta');
 if (meta) {
  meta.innerHTML = '<span class="peraturan-meta-chip">'+total+' pasal</span>' +
   '<span class="peraturan-meta-chip">'+totalKat+' kategori</span>' +
   '<span class="peraturan-meta-chip">± '+menit+' menit baca</span>' +
   '<span class="peraturan-meta-chip">Berlaku untuk seluruh tim</span>';
 }
 var sub = document.getElementById('peraturan-hero-sub');
 if (sub) sub.textContent = 'Baca berurutan sampai pasal terakhir. Progres Ko tersimpan otomatis dan tombol konfirmasi aktif setelah semua pasal terbaca.';
}

function updatePeraturanProgress() {
 var total = _peraturanState.total;
 var terbaca = Object.keys(_peraturanState.terbaca).length;
 if (terbaca > total) terbaca = total;
 var persen = total ? Math.round((terbaca / total) * 100) : 0;
 ['peraturan-progress-label', 'peraturan-sticky-label'].forEach(function(id) {
  var el = document.getElementById(id);
  if (el) el.textContent = 'Terbaca ' + terbaca + ' dari ' + total + ' pasal';
 });
 ['peraturan-progress-persen', 'peraturan-sticky-persen'].forEach(function(id) {
  var el = document.getElementById(id);
  if (el) el.textContent = persen + '%';
 });
 ['peraturan-progress-fill', 'peraturan-sticky-fill'].forEach(function(id) {
  var el = document.getElementById(id);
  if (el) el.style.width = persen + '%';
 });
 // hitungan per kategori
 _peraturanState.order.forEach(function(kat) {
  var list = _peraturanState.rules.filter(function(p) { return p.kategori === kat; });
  var sudah = list.filter(function(p) { return _peraturanState.terbaca[String(p.id)]; }).length;
  var el = document.getElementById('kat-state-' + pId(kat));
  if (el) {
   el.textContent = sudah + '/' + list.length;
   el.classList.toggle('is-done', list.length > 0 && sudah === list.length);
  }
  var card = document.getElementById('kat-card-' + pId(kat));
  if (card) card.classList.toggle('is-done', list.length > 0 && sudah === list.length);
 });
 cekBisaKonfirmasiPeraturan();
}

function pId(teks) {
 return String(teks || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function renderPeraturanList() {
 var ikonAck = document.getElementById('peraturan-ack-icon');
 if (ikonAck) ikonAck.innerHTML = uiIcon('check');
 var el = document.getElementById('peraturan-content');
 if (!el) return;
 var html = '';
 _peraturanState.order.forEach(function(kat, ki) {
  var list = _peraturanState.rules.filter(function(p) { return p.kategori === kat; });
  var nomorKat = String(ki + 1).padStart(2, '0');
  html += '<section class="peraturan-kategori" id="kat-card-' + pId(kat) + '">' +
   '<button type="button" class="peraturan-kat-head" aria-expanded="true" onclick="togglePeraturanKategori(\'' + jobdeskSafe(pId(kat)) + '\')">' +
   '<span class="peraturan-kat-no">' + nomorKat + '</span>' +
   '<span class="peraturan-kat-title">' + jobdeskSafe(kat) + '<small>' + list.length + ' pasal</small></span>' +
   '<span class="peraturan-kat-state" id="kat-state-' + pId(kat) + '">0/' + list.length + '</span>' +
   '<span class="peraturan-kat-caret" aria-hidden="true"></span></button>' +
   '<ol class="peraturan-pasal-list" id="kat-list-' + pId(kat) + '">';
  list.forEach(function(p) {
   var sudah = !!_peraturanState.terbaca[String(p.id)];
   html += '<li class="peraturan-pasal' + (sudah ? ' is-read' : '') + '" data-rule-id="' + jobdeskSafe(String(p.id || '')) + '" id="pasal-' + pId(String(p.id || '')) + '">' +
    '<span class="peraturan-pasal-no">' + String(p.no || '').padStart(2, '0') + '</span>' +
    '<div class="peraturan-pasal-body"><p>' + jobdeskSafe(p.isi) + '</p></div>' +
    '<span class="peraturan-pasal-check" aria-hidden="true">' + uiIcon('check', 'peraturan-check-svg') + '</span>' +
    (currentUser && currentUser.bagian === 'Owner'
     ? '<button type="button" class="peraturan-pasal-edit" data-rule-id="' + jobdeskSafe(String(p.id || '')) + '" onclick="editPeraturan(this.getAttribute(\'data-rule-id\'))">Edit</button>'
     : '') +
    '</li>';
  });
  html += '</ol></section>';
 });
 el.innerHTML = html;
 pasangObserverPeraturan();
 pasangStickyPeraturan();
 updatePeraturanProgress();
}

function pasangStickyPeraturan() {
 var hero = document.getElementById('peraturan-hero');
 var sticky = document.getElementById('peraturan-sticky');
 if (!hero || !sticky) return;
 if (!('IntersectionObserver' in window)) { sticky.hidden = false; return; }
 if (_peraturanState.heroIo) { try { _peraturanState.heroIo.disconnect(); } catch (e) {} }
 _peraturanState.heroIo = new IntersectionObserver(function(entries) {
  entries.forEach(function(e) { sticky.hidden = e.isIntersecting; });
 }, { threshold: 0.15 });
 _peraturanState.heroIo.observe(hero);
 sticky.hidden = true;
}

function togglePeraturanKategori(kunci) {
 var list = document.getElementById('kat-list-' + kunci);
 var head = document.querySelector('#kat-card-' + kunci + ' .peraturan-kat-head');
 if (!list) return;
 var tutup = list.style.display === 'none';
 list.style.display = tutup ? '' : 'none';
 if (head) head.setAttribute('aria-expanded', tutup ? 'true' : 'false');
}

function tandaiTerbaca(id) {
 var kunci = String(id || '');
 if (!kunci || _peraturanState.terbaca[kunci]) return;
 _peraturanState.terbaca[kunci] = 1;
 simpanProgresPeraturan();
 var li = document.getElementById('pasal-' + pId(kunci));
 if (li) li.classList.add('is-read');
 updatePeraturanProgress();
}

function pasangObserverPeraturan() {
 if (_peraturanState.io) { try { _peraturanState.io.disconnect(); } catch (e) {} }
 var items = document.querySelectorAll('.peraturan-pasal');
 if (!items.length) return;
 if (!('IntersectionObserver' in window)) {
  // browser lama: anggap semua terbaca supaya tombol konfirmasi tetap bisa dipakai
  items.forEach(function(el) { tandaiTerbaca(el.getAttribute('data-rule-id')); });
  return;
 }
 _peraturanState.io = new IntersectionObserver(function(entries) {
  entries.forEach(function(e) {
   if (e.isIntersecting && e.intersectionRatio >= 0.55) tandaiTerbaca(e.target.getAttribute('data-rule-id'));
  });
 }, { threshold: [0.55, 0.9], rootMargin: '0px 0px -8% 0px' });
 items.forEach(function(el) { _peraturanState.io.observe(el); });
}

function lanjutBacaPeraturan() {
 var belum = null;
 var items = document.querySelectorAll('.peraturan-pasal');
 for (var i = 0; i < items.length; i++) {
  if (!_peraturanState.terbaca[items[i].getAttribute('data-rule-id')]) { belum = items[i]; break; }
 }
 if (belum) {
  var list = belum.closest('.peraturan-pasal-list');
  if (list && list.style.display === 'none') list.style.display = '';
  belum.scrollIntoView({ behavior: 'smooth', block: 'center' });
  return;
 }
 var ack = document.getElementById('peraturan-ack');
 if (ack) ack.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function cekBisaKonfirmasiPeraturan() {
 var total = _peraturanState.total;
 var terbaca = Object.keys(_peraturanState.terbaca).length;
 var semua = total > 0 && terbaca >= total;
 var check = document.getElementById('peraturan-ack-check');
 var btn = document.getElementById('peraturan-ack-btn');
 var ack = document.getElementById('peraturan-ack');
 var sub = document.getElementById('peraturan-ack-sub');
 if (ack) ack.hidden = false;
 if (btn) btn.disabled = !(semua && check && check.checked);
 if (sub) {
  if (!semua) {
   sub.textContent = 'Masih ada ' + (total - terbaca) + ' pasal belum terbaca — tombol konfirmasi aktif setelah semua pasal terbaca.';
  } else if (_peraturanState.ack) {
   sub.textContent = 'Sudah tercatat pada ' + _peraturanState.ack + '.';
  } else if (_peraturanState.ackUsang) {
   sub.textContent = 'Peraturan telah diperbarui (konfirmasi sebelumnya ' + _peraturanState.ackUsang + '). Mohon konfirmasi ulang.';
  } else {
   sub.textContent = 'Semua pasal sudah terbaca. Centang pernyataan untuk mengaktifkan tombol.';
  }
 }
}

function catatBacaPeraturan() {
 var btn = document.getElementById('peraturan-ack-btn');
 if (btn) { btn.disabled = true; btn.textContent = 'Menyimpan...'; }
 gasCall('catatBacaPeraturan', [_peraturanState.total], function(res) {
  if (btn) { btn.disabled = false; btn.textContent = 'Saya sudah membaca'; }
  if (!res || res.success === false) {
   var pesan = (res && res.msg) || 'Gagal menyimpan konfirmasi baca';
   if (/does not exist|schema cache|PGRST202|tidak ada/i.test(pesan)) {
    showToast('Fitur konfirmasi belum aktif. Jalankan migrasi 057_baca_peraturan di Supabase.');
   } else {
    showToast(pesan);
   }
   return;
  }
  _peraturanState.ack = res.tanggal || new Date().toLocaleString('id-ID');
  tampilkanAckSelesai(_peraturanState.ack);
  _wajibBaca.sudah = true;
  _wajibBaca.dicek = true;
  sembunyikanWajibBaca();
  showToast('Terima kasih — konfirmasi baca peraturan tersimpan.');
 }, function() {
  if (btn) { btn.disabled = false; btn.textContent = 'Saya sudah membaca'; }
  showToast('Koneksi gagal menyimpan konfirmasi');
 });
}

function tampilkanAckSelesai(tanggal) {
 var ack = document.getElementById('peraturan-ack');
 var done = document.getElementById('peraturan-ack-done');
 var check = document.getElementById('peraturan-ack-check');
 var btn = document.getElementById('peraturan-ack-btn');
 var heroDone = document.getElementById('peraturan-hero-done');
 if (check) { check.checked = true; check.disabled = true; }
 if (btn) { btn.disabled = true; btn.textContent = 'Sudah dikonfirmasi'; }
 if (done) { done.hidden = false; done.innerHTML = '<b>Sudah dikonfirmasi</b><span>' + jobdeskSafe(tanggal || '') + '</span>'; }
 if (heroDone) {
  heroDone.hidden = false;
  heroDone.innerHTML = '<span class="peraturan-hero-done-icon">' + uiIcon('check') + '</span><div><b>Peraturan sudah dibaca & dikonfirmasi</b><span>Dicatat pada ' + jobdeskSafe(tanggal || '') + '</span></div>';
 }
 if (ack) ack.classList.add('is-done');
}
function loadPeraturan() {
 var el = document.getElementById('peraturan-content');
 if (el) el.innerHTML = skelCards(4);
 var heroDone = document.getElementById('peraturan-hero-done');
 if (heroDone) heroDone.hidden = true;
 var isOwner = currentUser && currentUser.bagian === 'Owner';
 var notifBtn = document.getElementById('peraturan-notif-btn');
 var ownerTools = document.getElementById('peraturan-owner-tools');
 if (notifBtn) notifBtn.style.display = isOwner ? 'block' : 'none';
 if (ownerTools) ownerTools.style.display = isOwner ? 'grid' : 'none';

 gasCall('getPeraturan', [], function(data) {
  window._peraturanData = data || [];
  var driveItem = getPeraturanDriveItem(data);
  renderPeraturanDriveCard(driveItem, isOwner);
  var rules = (data || []).filter(function(item) { return item !== driveItem; });
  terapkanDataPeraturan(rules);
  gasCall('getStatusBacaPeraturan', [], function(status) {
   if (status && status.tanggal) {
    var jumlahSaatKonfirmasi = parseInt(status.totalPasal, 10) || 0;
    if (jumlahSaatKonfirmasi >= _peraturanState.total && _peraturanState.total > 0) {
     _peraturanState.ack = status.tanggal;
     tampilkanAckSelesai(status.tanggal);
    } else {
     // peraturan sudah diperbarui/ditambah -> karyawan perlu membaca & konfirmasi ulang
     _peraturanState.ackUsang = status.tanggal;
     _peraturanState.ack = null;
     cekBisaKonfirmasiPeraturan();
    }
   }
   // Owner/Finance: lihat berapa karyawan yang sudah membaca (pendorong kepatuhan)
   if (status && status.admin && status.targetKaryawan > 0) {
    var meta = document.getElementById('peraturan-meta');
    if (meta && !document.getElementById('peraturan-meta-kepatuhan')) {
     var chip = document.createElement('span');
     chip.className = 'peraturan-meta-chip is-owner';
     chip.id = 'peraturan-meta-kepatuhan';
     chip.textContent = status.sudahBaca + '/' + status.targetKaryawan + ' karyawan sudah membaca';
     meta.appendChild(chip);
    }
   }
  });
 }, function() { renderPeraturanDriveCard(null, isOwner); el.innerHTML = '<div class="empty-state">Gagal memuat peraturan</div>'; });
}

function terapkanDataPeraturan(rules) {
 var el = document.getElementById('peraturan-content');
 _peraturanState.rules = Array.isArray(rules) ? rules.slice() : [];
 _peraturanState.total = _peraturanState.rules.length;
 _peraturanState.terbaca = muatProgresPeraturan();
 _peraturanState.order = [];
 _peraturanState.rules.forEach(function(p) {
  if (_peraturanState.order.indexOf(p.kategori) === -1) _peraturanState.order.push(p.kategori);
 });
 renderPeraturanHero();
 if (!_peraturanState.total) {
  if (el) el.innerHTML = '<div class="empty-state">Belum ada poin tata tertib ringkas.</div>';
  var ack = document.getElementById('peraturan-ack');
  if (ack) ack.hidden = true;
  return;
 }
 renderPeraturanList();
}

function savePeraturanDriveLink() {
 var input = document.getElementById('peraturan-drive-link');
 var link = (input && input.value || '').trim();
 var btn = document.getElementById('peraturan-drive-save-btn');
 var drivePattern = /^https:\/\/(drive|docs)\.google\.com\//i;
 if (!drivePattern.test(link)) { showToast('Masukkan link Google Drive yang valid'); return; }
 var existing = getPeraturanDriveItem(window._peraturanData || []);
 btn.disabled = true; btn.textContent = 'Menyimpan...';
 gasCall('savePeraturan', [existing && existing.id || null, PERATURAN_DRIVE_CATEGORY, link], function(res) {
  btn.disabled = false; btn.textContent = 'Simpan Link Drive';
  if (!res || res.success === false) { showToast((res && res.msg) || 'Gagal menyimpan link Drive'); return; }
  showToast('Link peraturan kantor berhasil disimpan');
  loadPeraturan();
 }, function() { btn.disabled = false; btn.textContent = 'Simpan Link Drive'; showToast('Koneksi gagal'); });
}

function editPeraturan(id) {
 var item = (window._peraturanData || []).find(function(p){ return String(p.id) === String(id); });
 if (!item) { showToast('Data peraturan tidak ditemukan'); return; }
 document.getElementById('peraturan-edit-id').value = item.id || '';
 document.getElementById('peraturan-kategori').value = item.kategori || '';
 document.getElementById('peraturan-isi').value = item.isi || '';
 document.getElementById('peraturan-cancel-btn').style.display = 'inline-flex';
 document.getElementById('peraturan-save-btn').textContent = 'Simpan Perubahan';
 document.getElementById('peraturan-owner-panel').scrollIntoView({ behavior:'smooth', block:'start' });
}

function cancelEditPeraturan() {
 document.getElementById('peraturan-edit-id').value = '';
 document.getElementById('peraturan-kategori').value = '';
 document.getElementById('peraturan-isi').value = '';
 document.getElementById('peraturan-cancel-btn').style.display = 'none';
 document.getElementById('peraturan-save-btn').textContent = 'Tambah Peraturan';
}

function savePeraturan() {
 var id = document.getElementById('peraturan-edit-id').value || null;
 var kategori = document.getElementById('peraturan-kategori').value.trim();
 var isi = document.getElementById('peraturan-isi').value.trim();
 var btn = document.getElementById('peraturan-save-btn');
 if (!kategori || !isi) { showToast('Kategori dan isi peraturan wajib diisi'); return; }
 btn.disabled = true; btn.textContent = 'Menyimpan...';
 gasCall('savePeraturan', [id, kategori, isi], function(res) {
   btn.disabled = false; btn.textContent = id ? 'Simpan Perubahan' : 'Tambah Peraturan';
   if (!res || res.success === false) { showToast((res && res.msg) || 'Gagal menyimpan peraturan'); return; }
   showToast(res.msg || 'Peraturan berhasil disimpan');
   cancelEditPeraturan();
   loadPeraturan();
 }, function(){ btn.disabled = false; btn.textContent = id ? 'Simpan Perubahan' : 'Tambah Peraturan'; showToast('Koneksi gagal'); });
}

function kirimNotifPeraturan() {
 var ket = prompt('Keterangan peraturan yang diperbarui (opsional):') || 'Ada peraturan baru yang perlu dibaca dan dipahami.';
 if (ket === null) return; // user cancel
 var btn = document.querySelector('#peraturan-notif-btn button');
 if (btn) { btn.textContent = 'Mengirim...'; btn.disabled = true; }
 gasCall('triggerNotifPeraturan', [ket], function(r) {
 if (btn) { btn.textContent = ' Kirim Notif Peraturan Baru ke Tim'; btn.disabled = false; }
 if (r && r.success) showToast('Notifikasi berhasil dikirim ke tim ');
 else showToast('Gagal kirim notifikasi');
 });
}

function isiIdentitasSideMenu() {
 var u = currentUser;
 if (!u) return;
 var nama = u.nama || '';
 var elNama = document.getElementById('sm-nama');
 var elJab = document.getElementById('sm-jabatan');
 var avatar = document.getElementById('sm-avatar');
 var versi = document.getElementById('sm-version');
 if (elNama) elNama.textContent = nama || '—';
 var bagian = u.bagian || '';
 var jabatan = u.jabatan || '';
 var roleTeks = (jabatan && bagian && jabatan !== bagian) ? (jabatan + ' · ' + bagian) : (jabatan || bagian || 'Karyawan');
 if (elJab) elJab.textContent = roleTeks;
 var chip = document.getElementById('sm-id-chip');
 if (chip) {
  var kode = u.legacyId || u.legacy_id || '';
  if (kode) { chip.hidden = false; chip.textContent = kode; } else { chip.hidden = true; }
 }
 if (avatar) {
  var inisial = nama.trim().split(/\s+/).map(function(k){ return k.charAt(0); }).join('').slice(0, 2).toUpperCase();
  avatar.textContent = inisial || '?';
 }
 if (versi) versi.textContent = 'Hosela Hub · v' + (typeof APP_VERSION === 'string' ? APP_VERSION : '');
}

function openSideMenu() {
 var menu = document.getElementById('side-menu');
 var overlay = document.getElementById('side-menu-overlay');
 if (_sideMenuOpen) return;
 _sideMenuOpen = true;
 try { history.pushState({ sideMenu: true }, '', location.href); } catch(e) {}
 overlay.style.zIndex = '9000';
 menu.style.zIndex = '9001';
 menu.style.display = 'flex';
 overlay.style.display = 'block';
 overlay.classList.add('is-open');
 setTimeout(function(){ menu.style.transform = 'translateX(0)'; }, 10);
 // Isi data user
 if (currentUser) {
 isiIdentitasSideMenu();
 // Load email dari USERS
 gasCall('getPengaturan', [], function(cfg){ /* panduan link */ window._cfg = cfg||{}; });
 }
}

function closeSideMenu(fromHistory) {
 var menu = document.getElementById('side-menu');
 var overlay = document.getElementById('side-menu-overlay');
 if (!_sideMenuOpen && (!menu || menu.style.display === 'none')) return;
 if (!fromHistory && _sideMenuOpen) {
 try { history.back(); } catch(e) {}
 return;
 }
 _sideMenuOpen = false;
 menu.style.transform = 'translateX(100%)';
 overlay.classList.remove('is-open');
 overlay.style.display = 'none';
 setTimeout(function(){ menu.style.display = 'none'; }, 280);
}

function openPanduan() {
 closeSideMenu();
 var link = (window._cfg && window._cfg['LINK_PANDUAN']) || '';
 if (link) { window.open(link, '_blank'); }
 else { showToast('Link panduan belum diset di sheet PENGATURAN'); }
}

function bukaEmailSettings() {
 var form = document.getElementById('sm-email-form');
 form.style.display = form.style.display === 'none' ? 'block' : 'none';
}

function simpanEmail() {
 var email = document.getElementById('sm-email-input').value.trim();
 if (!email || !email.includes('@')) { showToast('Email tidak valid'); return; }
 gasCall('updateEmail', [currentUser.id, email], function(r) {
 if (r.success) {
 document.getElementById('sm-email').textContent = email;
 document.getElementById('sm-email-form').style.display = 'none';
 // Supabase mengirim tautan konfirmasi ke email baru; pesan dari server
 // ditampilkan apa adanya supaya tidak terkesan "langsung aktif".
 showToast(r.msg || 'Email berhasil disimpan ');
 } else { showToast(r.msg || 'Gagal simpan email'); }
 });
}

function doLogout() {
 if (!confirm('Yakin ingin logout?')) return;
 closeSideMenu();
 currentUser = null;
 _homeLoaded = false;
 _homeLoadedUserId = '';
 _prefetchStarted = false;
 // Lepas langganan notifikasi HP dulu (butuh sesi login), baru keluar dari Supabase.
 var keluarSupabase = function(){ if (window.sb && window.sb.auth) window.sb.auth.signOut().catch(function(){}); };
 clearLoginSession();
 if (typeof lepasLanggananPushSaatKeluar === 'function') lepasLanggananPushSaatKeluar(keluarSupabase); else keluarSupabase();
 localStorage.removeItem('hh_username');
 goTo('s-login');
 document.getElementById('login-password').value = '';
}

// ─── REWARD & PENALTY MANUAL ─────────────────────
function fillSanksiMonthSelect() {
 var sel = document.getElementById('sanksi-bulan');
 if (!sel) return;
 var selected = sel.value || attendanceMonthKey(new Date());
 sel.innerHTML = '';
 var now = new Date();
 var names = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
 for (var i = 0; i < 8; i++) {
 var d = new Date(now.getFullYear(), now.getMonth() - i, 1);
 var key = d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0');
 var opt = document.createElement('option');
 opt.value = key;
 opt.textContent = names[d.getMonth()] + ' ' + d.getFullYear();
 sel.appendChild(opt);
 }
 if ([].some.call(sel.options, function(o){ return o.value === selected; })) sel.value = selected;
}

function labelBulanKey(bulanKey) {
 var parts = String(bulanKey || '').split('-');
 var y = parseInt(parts[0], 10);
 var m = parseInt(parts[1], 10);
 var names = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
 if (!y || !m || m < 1 || m > 12) return bulanKey || '-';
 return names[m - 1] + ' ' + y;
}

function loadSanksiManual() {
 fillSanksiMonthSelect();
 // Load karyawan list
 var sel = document.getElementById('sanksi-user');
 sel.innerHTML = '<option value="">Pilih karyawan...</option>';
 gasCall('getAllUsers', [], function(users) {
 if (!users) return;
 users.filter(function(u){ return u.status === 'AKTIF' && u.bagian !== 'Owner' && u.bagian !== 'Finance'; })
 .forEach(function(u) {
 var opt = document.createElement('option');
 opt.value = u.id; opt.textContent = u.nama + ' (' + u.jabatan + ')';
 sel.appendChild(opt);
 });
 });
 // Load riwayat
 var hist = document.getElementById('sanksi-history');
 hist.innerHTML = skelCards(3);
 gasCall('getSanksiManual', [], function(data) {
 if (!data || !data.length) { hist.innerHTML = '<div class="empty-state">Belum ada data</div>'; return; }
 hist.innerHTML = data.map(function(s) {
 var isDenda = s.tipe === 'DENDA_MANUAL';
 var color = isDenda ? '#dc2626' : '#065f46';
 var label = isDenda ? 'Denda' : 'Penghargaan';
 return '<div style="border:1px solid var(--gray-border);border-radius:8px;padding:10px;margin-bottom:8px;border-left:3px solid '+(isDenda?'#dc2626':'#22c55e')+'">'+
 '<div style="display:flex;justify-content:space-between;align-items:flex-start">'+
 '<div><div style="font-size:11px;font-weight:700;color:'+color+'">'+label+' · '+s.nama+'</div>'+
 '<div style="font-size:10px;color:var(--text-muted)">'+s.tgl+' &middot; Berlaku: '+labelBulanKey(s.bulan || '')+'</div>'+
 '<div style="font-size:11px;color:var(--text-dark);margin-top:2px">'+s.keterangan+'</div></div>'+
 '<div style="text-align:right;flex-shrink:0;margin-left:8px">'+
 '<div style="font-size:13px;font-weight:800;color:'+color+'">'+(isDenda?'-':'+')+'Rp '+parseInt(s.nominal).toLocaleString('id-ID')+'</div>'+
 '<button onclick="batalkanSanksi(\''+s.id+'\')" style="background:#fee2e2;color:#dc2626;border:none;border-radius:6px;padding:3px 8px;font-size:10px;cursor:pointer;margin-top:4px">Batalkan</button>'+
 '</div></div></div>';
 }).join('');
 }, function(){ hist.innerHTML = '<div class="empty-state">Gagal memuat</div>'; });
}

function submitSanksiManual() {
 var userId = document.getElementById('sanksi-user').value;
 var tipe = document.getElementById('sanksi-tipe').value;
 var nominal = document.getElementById('sanksi-nominal').value;
 var bulanKey = document.getElementById('sanksi-bulan') ? document.getElementById('sanksi-bulan').value : attendanceMonthKey(new Date());
 var ket = document.getElementById('sanksi-keterangan').value.trim();
 if (!userId) { showToast('Pilih karyawan dulu'); return; }
 if (!/^\d{4}-\d{2}$/.test(String(bulanKey || ''))) { showToast('Pilih bulan berlaku dulu'); return; }
 if (!nominal || parseInt(nominal) <= 0) { showToast('Nominal harus lebih dari 0'); return; }
 if (!ket) { showToast('Keterangan wajib diisi'); return; }
 var btn = event.target;
 btn.textContent = ' Memproses...'; btn.disabled = true;
 // Backend menyimpan tanggal transaksi ke bulan berlaku yang dipilih.
 gasCall('addSanksiManual', [currentUser.nama, userId, tipe, nominal, ket, bulanKey], function(r) {
 btn.textContent = 'Terapkan'; btn.disabled = false;
 if (r.success) {
 document.getElementById('sanksi-nominal').value = '';
 document.getElementById('sanksi-keterangan').value = '';
 document.getElementById('sanksi-user').value = '';
 showToast((tipe==='DENDA_MANUAL'?'Denda':'Penghargaan')+' '+labelBulanKey(bulanKey)+' berhasil diterapkan');
 loadSanksiManual();
 } else { showToast('Gagal. Coba lagi.'); }
 }, function(){ btn.textContent = 'Terapkan'; btn.disabled = false; showToast('Koneksi gagal'); });
}

function batalkanSanksi(id) {
 if (!confirm('Batalkan ini?')) return;
 gasCall('batalSanksiManual', [id], function(r) {
 if (r.success) { showToast('Dibatalkan '); loadSanksiManual(); }
 else showToast(r.msg || 'Gagal membatalkan');
 });
}

// ─── REKAP BULANAN ───────────────────────────────
// Absensi kamera disimpan terpisah dulu agar tidak mengubah rekap fingerprint lama.

// Menu Review Telat kini memakai ledger Supabase. Keputusan disimpan per
// karyawan + tanggal agar tetap berlaku saat rekap absensi diproses ulang.
var REVIEW_TELAT_TERSAMBUNG = true;

// ===== Pengajuan lembur pulang (persetujuan Owner) =====
var _overtimeRows = {};

function loadOvertimeRequests() {
 var list = document.getElementById('overtime-list');
 if (!list) return;
 list.innerHTML = '<div class="field-help">Memuat...</div>';
 var bulan = (document.getElementById('izin-telat-bulan') || {}).value || 'ALL';
 gasCall('getOvertimeRequests', [bulan || 'ALL'], function(r) {
  if (!r || r.success === false) {
   list.innerHTML = '<div class="field-help">Gagal memuat: ' + htmlEscape((r && r.msg) || 'tidak diketahui') + '</div>';
   return;
  }
  renderOvertimeRequests(r.data || []);
 }, function() {
  list.innerHTML = '<div class="field-help">Koneksi gagal memuat pengajuan lembur.</div>';
 });
}

function renderOvertimeRequests(rows) {
  var list = document.getElementById('overtime-list');
  if (!list) return;
  _overtimeRows = {};
  if (!rows.length) { list.innerHTML = '<div class="field-help">Tidak ada pengajuan lembur yang menunggu.</div>'; return; }

  var groups = [];
  var byUser = {};
  rows.forEach(function(row) {
    _overtimeRows[row.id] = row;
    var key = String(row.userId || (row.nama || '') + '|' + (row.bagian || ''));
    if (!byUser[key]) { byUser[key] = { nama: row.nama || 'Karyawan', bagian: row.bagian || '', rows: [], reward: 0 }; groups.push(byUser[key]); }
    byUser[key].rows.push(row);
    byUser[key].reward += Number(row.reward) || 0;
  });
  groups.sort(function(a, b) { return a.nama.localeCompare(b.nama, 'id'); });

  list.innerHTML = '<p class="overtime-review-summary">' + groups.length + ' karyawan &middot; ' + rows.length + ' hari menunggu keputusan. Ketuk nama untuk melihat tanggalnya.</p>' +
    groups.map(function(group) {
      group.rows.sort(function(a, b) { return String(a.tanggal).localeCompare(String(b.tanggal)); });
      return '<details class="overtime-employee-card" data-search="' + htmlEscape((group.nama + ' ' + group.bagian).toLowerCase()) + '"' + (groups.length === 1 ? ' open' : '') + '>' +
        '<summary class="overtime-employee-head"><div><h3>' + htmlEscape(group.nama) + '</h3>' +
        '<p>' + htmlEscape(group.bagian) + ' &middot; ' + group.rows.length + ' tanggal menunggu</p></div>' +
        '<span>Potensi Rp ' + Math.round(group.reward).toLocaleString('id-ID') + '</span></summary>' +
        '<div class="overtime-day-list">' +
        group.rows.map(function(row) {
          var id = String(row.id || '').replace(/[^a-zA-Z0-9-]/g, '');
          var date = String(row.tanggal || '');
          var dateLabel = overtimeReviewDateLabel(date);
          var pulang = String(row.keterangan || '').match(/pulang\s+(\d{1,2}:\d{2})/i);
          var detail = (pulang ? 'Pulang ' + pulang[1].replace(':', '.') + ' &middot; ' : '') + (Number(row.menitLembur) || 0) + ' menit';
          return '<div class="overtime-day-row" data-search="' + htmlEscape((group.nama + ' ' + group.bagian + ' ' + date + ' ' + dateLabel).toLowerCase()) + '">' +
            '<div class="overtime-day-date"><strong>' + htmlEscape(dateLabel) + '</strong><small>' + htmlEscape(date) + '</small></div>' +
            '<div class="overtime-day-detail">' + detail + '</div>' +
            '<b class="overtime-day-reward">Rp ' + Math.round(Number(row.reward) || 0).toLocaleString('id-ID') + '</b>' +
            (row.terkunci
              ? '<span class="overtime-day-locked">Slip sudah terbit; batalkan penerbitan untuk memutuskan.</span>'
              : '<div class="overtime-day-actions"><button type="button" class="btn btn-primary" aria-label="Setujui lembur ' + htmlEscape(group.nama) + ' tanggal ' + htmlEscape(dateLabel) + '" onclick="putuskanLembur(\'' + id + '\',true,this)">Setujui</button>' +
                '<button type="button" class="btn btn-secondary" aria-label="Tolak lembur ' + htmlEscape(group.nama) + ' tanggal ' + htmlEscape(dateLabel) + '" onclick="putuskanLembur(\'' + id + '\',false,this)">Tolak</button></div>') +
            '</div>';
        }).join('') + '</div></details>';
    }).join('');

  filterOvertimeRequests();
}

function overtimeReviewDateLabel(value) {
 var m = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
 if (!m) return value || '-';
 return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

function filterOvertimeRequests() {
 var input = document.getElementById('izin-telat-search');
 var q = input ? input.value.toLowerCase().trim() : '';
 document.querySelectorAll('.overtime-employee-card').forEach(function(card) {
  var nameMatch = (card.getAttribute('data-search') || '').indexOf(q) !== -1;
  var visible = 0;
  card.querySelectorAll('.overtime-day-row').forEach(function(day) {
   var match = !q || nameMatch || (day.getAttribute('data-search') || '').indexOf(q) !== -1;
   day.hidden = !match;
   if (match) visible++;
  });
  card.hidden = visible === 0;
 });
}

function putuskanLembur(id, setuju, button) {
 var row = _overtimeRows[id];
 var nama = row ? row.nama : 'karyawan';
 var pesan = setuju
  ? ('Setujui lembur ' + nama + ' tanggal ' + (row ? row.tanggal : '') + ' (Rp ' + Math.round(Number(row && row.reward) || 0).toLocaleString('id-ID') + ')?')
  : ('Tolak pengajuan lembur ' + nama + ' tanggal ' + (row ? row.tanggal : '') + '?');
 if (!confirm(pesan)) return;
 var actions = button && button.closest('.overtime-day-actions');
 var actionButtons = actions ? actions.querySelectorAll('button') : [];
 actionButtons.forEach(function(item) { item.disabled = true; });
 gasCall('decideOvertimeRequest', [id, !!setuju], function(r) {
  if (!r || r.success === false) {
   actionButtons.forEach(function(item) { item.disabled = false; });
   showToast((r && r.msg) || 'Gagal memutuskan lembur');
   return;
  }
  showToast(setuju ? 'Lembur disetujui' : 'Pengajuan lembur ditolak');
  if (row && row.tanggal) clearAttendanceMatrixCache(row.userId, String(row.tanggal).slice(0, 7));
  cacheClearAction('getAbsensiMatrix');
  cacheClearAction('getAbsensiMatrixUser');
  cacheClearAction('getAbsensiRekap');
  cacheClearAction('getRekapBulananSemua');
  cacheClearAction('getPayrollPreview');
  loadOvertimeRequests();
 }, function() {
  actionButtons.forEach(function(item) { item.disabled = false; });
  showToast('Koneksi gagal memutuskan lembur');
 });
}

function loadReviewTelat(force) {
 if (typeof loadOvertimeRequests === 'function') loadOvertimeRequests();
 var list = document.getElementById('review-telat-list');
 if (!list) return;
 if (!REVIEW_TELAT_TERSAMBUNG) {
 fillReviewTelatMonthSelect();
 list.innerHTML = '<div class="empty-state"><div class="empty-icon"></div>Menu Review Telat belum tersambung ke database.<br><span style="font-size:11px;color:var(--text-muted)">Aturannya masih menunggu keputusan Owner (lihat catatan pengembangan), jadi belum ada data yang bisa ditampilkan.</span></div>';
 return;
 }
 fillReviewTelatMonthSelect();
 var statusSel = document.getElementById('izin-telat-status');
 var bulanSel = document.getElementById('izin-telat-bulan');
 var status = statusSel ? statusSel.value : 'MENUNGGU';
 var bulanKey = bulanSel ? bulanSel.value : 'ALL';
 if (force) cacheClear('getIzinTelatReview' + JSON.stringify([status, bulanKey]));
 list.innerHTML = skelCards(3);
 gasCall('getIzinTelatReview', [status, bulanKey], function(data) {
 if (!data || !data.length) {
 list.innerHTML = '<div class="empty-state"><div class="empty-icon"></div>Tidak ada review telat</div>';
 return;
 }
 list.innerHTML = renderLateLeaveReviews(data);
 filterReviewTelatList();
 }, function() {
 list.innerHTML = '<div class="empty-state">Gagal memuat review telat</div>';
 });
}

function filterReviewTelatList() {
 var input = document.getElementById('izin-telat-search');
 var list = document.getElementById('review-telat-list');
 var q = input ? input.value.toLowerCase().trim() : '';
 var visible = 0;
 document.querySelectorAll('.review-telat-card').forEach(function(card) {
 var match = !q || (card.getAttribute('data-search') || '').indexOf(q) !== -1;
 card.style.display = match ? 'block' : 'none';
 if (match) visible++;
 });
 var empty = document.getElementById('review-telat-empty-filter');
 if (!empty && list) {
 empty = document.createElement('div');
 empty.id = 'review-telat-empty-filter';
 empty.className = 'empty-state';
 empty.textContent = 'Tidak ada data yang cocok dengan pencarian.';
 list.appendChild(empty);
 }
 if (empty) empty.style.display = q && visible === 0 ? 'block' : 'none';
 filterOvertimeRequests();
}

function fillReviewTelatMonthSelect() {
 var sel = document.getElementById('izin-telat-bulan');
 if (!sel || sel.getAttribute('data-ready') === '1') return;
 var names = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
 sel.innerHTML = '<option value="ALL">Semua Bulan</option>';
 var now = new Date();
 for (var i = 0; i < 24; i++) {
 var d = new Date(now.getFullYear(), now.getMonth() - i, 1);
 var key = d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0');
 var opt = document.createElement('option');
 opt.value = key;
 opt.textContent = names[d.getMonth()] + ' ' + d.getFullYear();
 sel.appendChild(opt);
 }
 sel.value = 'ALL';
 sel.setAttribute('data-ready', '1');
}

function submitReviewTelat(id, safeId) {
 if (!REVIEW_TELAT_TERSAMBUNG) {
 showToast('Menu Review Telat belum tersambung ke database');
 return;
 }
 var jenis = document.getElementById('izin-telat-jenis-' + safeId).value;
 var durasi = document.getElementById('izin-telat-durasi-' + safeId).value || 0;
 var sifatEl = document.getElementById('izin-telat-sifat-' + safeId);
 var sifat = sifatEl ? sifatEl.value : '';
 var alasan = document.getElementById('izin-telat-alasan-' + safeId).value.trim();
 var catatan = document.getElementById('izin-telat-catatan-' + safeId).value.trim();
 if (jenis === 'IZIN_KHUSUS' && (!durasi || parseFloat(durasi) <= 0)) { showToast('Durasi izin khusus wajib diisi'); return; }
 if (jenis !== 'NORMAL' && !alasan && sifat === 'Lainnya') { showToast('Alasan wajib diisi'); return; }
 var alasanFinal = sifat ? (sifat + (alasan ? ': ' + alasan : '')) : alasan;
 gasCall('reviewIzinTelat', [id, jenis, durasi, alasanFinal, catatan, currentUser ? currentUser.nama : 'Finance'], function(r) {
 if (r && r.success) {
 showToast('Keputusan telat disimpan');
 loadReviewTelat(true);
 } else {
 showToast((r && r.msg) || 'Gagal menyimpan keputusan');
 }
 }, function() { showToast('Koneksi gagal'); });
}

var _attendanceStream = null;
var _attendancePhotoData = '';
var _attendancePhotoTakenAt = '';
var _attendanceLocation = null;
var _attendanceSubmitting = false;
var _attendanceLocationWatchId = null;
var _attendanceLocationTimer = null;
var _officeLocationWatchId = null;
var _officeLocationTimer = null;
var MAX_ATTENDANCE_LOCATION_ACCURACY_M = 100;
var MAX_OFFICE_LOCATION_ACCURACY_M = 100;
// Foto yang sudah diambil tapi belum berhasil tersimpan di penyimpanan. Disimpan
// di memori saja (bukan database) supaya tombol "Kirim Ulang Foto" bisa dipakai
// kalau unggahan gagal. Konsekuensinya: kalau halaman di-refresh, foto hilang.
var _pendingAttendancePhoto = null;
var _attendancePhotoUploading = false;

// ===== Kartu "Shift Saya" di layar Absen Kamera (16 Nov 2026) =====
// Karyawan memilih Pagi/Siang SEKALI; pilihan berlaku terus sampai diganti.
// Kalau hari ini sudah absen masuk, pilihan baru berlaku besok.
var _shiftSayaState = { data: null, terbuka: false };

function loadShiftSaya() {
 var card = document.getElementById('shift-saya-card');
 if (!card) return;
 if (!currentUser || currentUser.bagian === 'Owner' || currentUser.bagian === 'Finance') { card.style.display = 'none'; return; }
 cacheClearAction('getShiftSaya');
 gasCall('getShiftSaya', [], function(res) {
  if (!res || res.success === false || !res.shift) { card.style.display = 'none'; return; }
  _shiftSayaState.data = res;
  renderShiftSaya();
 }, function() { card.style.display = 'none'; });
}

function renderShiftSaya() {
 var card = document.getElementById('shift-saya-card');
 var d = _shiftSayaState.data;
 if (!card || !d) return;
 card.style.display = 'block';
 var nama = document.getElementById('shift-saya-nama');
 var jam = document.getElementById('shift-saya-jam');
 var tombol = document.getElementById('shift-saya-ganti');
 var note = document.getElementById('shift-saya-note');
 var box = document.getElementById('shift-saya-pilih');
 if (nama) nama.textContent = d.shift.nama;
 if (jam) jam.textContent = d.shift.jamMasuk + ' - ' + d.shift.jamPulang;
 if (tombol) {
  tombol.style.display = d.bolehGanti ? 'inline-flex' : 'none';
  tombol.textContent = _shiftSayaState.terbuka ? 'Tutup' : 'Ganti';
 }
 if (note) {
  if (!d.bolehGanti) note.textContent = '';
  else if (d.terkunci) note.textContent = 'Sudah absen masuk hari ini — kalau diganti, shift baru berlaku besok.';
  else note.textContent = 'Pilih Pagi atau Siang. Pilihan ini berlaku terus sampai diganti lagi.';
 }
 if (box) {
  if (_shiftSayaState.terbuka && d.bolehGanti) {
   box.hidden = false;
   box.innerHTML = (d.pilihan || []).map(function(p) {
    var aktif = String(p.nama) === String(d.shift.nama);
    return '<button type="button" class="shift-pilih-btn'+(aktif ? ' is-on' : '')+'" onclick="pilihShiftSaya(\''+p.kode+'\')">' +
     '<strong>'+p.nama+'</strong><span>'+p.jamMasuk+' - '+p.jamPulang+'</span>' +
     (p.khususHariIni ? '<em>khusus hari ini</em>' : '') + '</button>';
   }).join('');
  } else { box.hidden = true; box.innerHTML = ''; }
 }
}

function bukaPilihShift() {
 _shiftSayaState.terbuka = !_shiftSayaState.terbuka;
 renderShiftSaya();
}

function pilihShiftSaya(kode) {
 if (!kode) return;
 gasCall('pilihShiftSaya', [kode], function(res) {
  if (!res || res.success === false) { showToast((res && res.msg) || 'Shift gagal diganti'); return; }
  _shiftSayaState.terbuka = false;
  showToast(res.berlakuHariIni
   ? ('Shift diganti ke ' + res.shift + '.')
   : ('Shift ' + res.shift + ' berlaku mulai besok.'));
  loadShiftSaya();
 }, function() { showToast('Shift gagal diganti'); });
}

// Layar kamera dipakai penuh (tanpa header) supaya wajah + oval jadi pusat perhatian.
function masukLayarPenuhKamera() {
 var sc = document.getElementById('s-absensi-camera');
 if (sc) sc.classList.add('cam-fs');
}

function keluarLayarPenuhKamera() {
 var sc = document.getElementById('s-absensi-camera');
 if (sc) sc.classList.remove('cam-fs');
}

function loadAbsensiCamera() {
 if (typeof workChecklistCloseCheckout === 'function') workChecklistCloseCheckout();
 // Kamera dipakai layar penuh supaya wajah + oval jadi pusat perhatian.
 masukLayarPenuhKamera();
 // Kamera ada di paling atas: pastikan layar tidak terbuka pada posisi scroll lama.
 var isiKamera = document.querySelector('#s-absensi-camera .content');
 if (isiKamera) isiKamera.scrollTop = 0;
 try { window.scrollTo(0, 0); } catch (e) {}
 loadShiftSaya();
 resetCameraUi();
 _attendancePhotoData = '';
 _attendanceLocation = null;
 var video = document.getElementById('attendance-video');
 var placeholder = document.getElementById('attendance-camera-placeholder');
 var submitBtn = document.getElementById('attendance-submit-btn');
 if (video) video.style.display = 'block';
 // Panel Lokasi Kantor (khusus Owner) tetap ada, tapi kamera langsung menyala.
 var officeCard = document.getElementById('office-setting-card');
 var isOwner = currentUser && currentUser.bagian === 'Owner';
 if (officeCard) officeCard.style.display = isOwner ? 'block' : 'none';
 if (isOwner) loadOfficeSettings();
 if (placeholder) placeholder.style.display = 'none';
 if (submitBtn) submitBtn.disabled = true;
 startAttendanceCamera();
 updateAttendanceLocationStatus('Membaca lokasi...', '');
 updateAttendancePhotoStatus('', '');
 getAttendanceLocation();
 loadAttendanceToday();
}

function loadOfficeSettings() {
 var state = document.getElementById('office-setting-state');
 if (state) { state.className = 'status-pill status-pill-muted'; state.textContent = 'Memuat...'; }
 gasCall('getOfficeSettings', [], function(res) {
   var data = res && (res.data || res) || {};
   var lat = data.OFFICE_LAT || '';
   var lng = data.OFFICE_LNG || '';
   var radius = data.OFFICE_RADIUS_M || 120;
   document.getElementById('office-lat').value = lat;
   document.getElementById('office-lng').value = lng;
   document.getElementById('office-radius').value = radius;
   var ready = lat !== '' && lng !== '';
   if (state) {
     state.className = 'status-pill '+(ready ? 'status-pill-success' : 'status-pill-warning');
     state.textContent = ready ? 'Sudah diset' : 'Belum diset';
   }
   renderOfficeSummary(ready ? lat : '', ready ? lng : '', radius);
   setOfficeSettingsCollapsed(ready);
 }, function(){
   if (state) { state.className = 'status-pill status-pill-danger'; state.textContent = 'Gagal dimuat'; }
   renderOfficeSummary('', '', 120);
   setOfficeSettingsCollapsed(false);
 });
}

// Ringkasan singkat lokasi kantor yang tampil saat panel editor ditutup.
function renderOfficeSummary(lat, lng, radius) {
 var el = document.getElementById('office-summary');
 if (!el) return;
 el.textContent = '';
 var ready = lat !== '' && lat !== null && typeof lat !== 'undefined' && lng !== '' && lng !== null && typeof lng !== 'undefined';
 var item = document.createElement('span');
 item.className = 'office-summary-item';
 if (ready) {
   item.textContent = 'Titik kantor: ' + lat + ', ' + lng;
   var radiusItem = document.createElement('span');
   radiusItem.className = 'office-summary-item';
   radiusItem.textContent = 'Radius diterima: ' + (radius || 120) + ' m';
   el.appendChild(item);
   el.appendChild(radiusItem);
   return;
 }
 item.className = 'office-summary-item office-summary-empty';
 item.textContent = 'Lokasi kantor belum diset. Isi koordinat lalu tekan Simpan Lokasi Kantor.';
 el.appendChild(item);
}

// Panel pengaturan lokasi bisa ditutup supaya halaman absensi tetap ringkas.
function setOfficeSettingsCollapsed(collapsed) {
 var card = document.getElementById('office-setting-card');
 var body = document.getElementById('office-editor-body');
 var summary = document.getElementById('office-summary');
 var btn = document.getElementById('office-toggle-btn');
 if (!card || !body) return;
 var isCollapsed = !!collapsed;
 card.classList.toggle('is-collapsed', isCollapsed);
 body.hidden = isCollapsed;
 if (summary) summary.hidden = !isCollapsed;
 if (btn) {
   btn.textContent = isCollapsed ? 'Ubah' : 'Tutup';
   btn.setAttribute('aria-expanded', isCollapsed ? 'false' : 'true');
 }
}

function toggleOfficeSettings() {
 var body = document.getElementById('office-editor-body');
 if (!body) return;
 setOfficeSettingsCollapsed(!body.hidden);
}

function useCurrentLocationForOffice() {
 if (!navigator.geolocation) { showToast('Browser tidak mendukung lokasi'); return; }
 clearOfficeLocationReading();
 var button = document.getElementById('office-current-location-btn');
 var hint = document.getElementById('office-location-hint');
 var bestPosition = null;
 if (button) { button.disabled = true; button.textContent = 'Mencari GPS...'; }
 if (hint) hint.textContent = 'Mencari lokasi presisi. Tunggu sampai akurasi maksimal ±100 meter.';
 showToast('Sedang mencari lokasi kantor yang akurat...');
 function finishOfficeLocation(position, error) {
   clearOfficeLocationReading();
   if (button) { button.disabled = false; button.textContent = 'Gunakan Lokasi Saya'; }
   if (!position || !position.coords) {
     var errorText = locationPermissionMessage(error);
     if (hint) hint.textContent = errorText;
     showToast(errorText);
     return;
   }
   var acc = Math.round(position.coords.accuracy || 99999);
   if (acc > MAX_OFFICE_LOCATION_ACCURACY_M) {
     var coarseText = 'Lokasi belum disimpan karena akurasi masih ±' + acc + ' meter. Aktifkan lokasi presisi dan coba lewat HP atau dekat jendela.';
     if (hint) hint.textContent = coarseText;
     showToast(coarseText);
     return;
   }
   document.getElementById('office-lat').value = Number(position.coords.latitude).toFixed(7);
   document.getElementById('office-lng').value = Number(position.coords.longitude).toFixed(7);
   if (hint) hint.textContent = 'Akurasi bacaan: ±' + acc + ' meter — koordinat siap disimpan.';
   showToast('Koordinat akurat ±' + acc + ' m. Tekan Simpan Lokasi Kantor.');
 }
 _officeLocationWatchId = navigator.geolocation.watchPosition(function(pos) {
   var acc = Number(pos.coords && pos.coords.accuracy) || 99999;
   if (!bestPosition || acc < Number(bestPosition.coords.accuracy || 99999)) bestPosition = pos;
   if (hint) hint.textContent = 'Mencari GPS... akurasi terbaik saat ini ±' + Math.round(acc) + ' meter.';
   if (acc <= MAX_OFFICE_LOCATION_ACCURACY_M) finishOfficeLocation(pos, null);
 }, function(error) {
   if (error && error.code === 1) finishOfficeLocation(null, error);
 }, { enableHighAccuracy: true, timeout: 25000, maximumAge: 0 });
 _officeLocationTimer = setTimeout(function() { finishOfficeLocation(bestPosition, null); }, 25000);
}

function clearOfficeLocationReading() {
 if (_officeLocationWatchId !== null && navigator.geolocation) navigator.geolocation.clearWatch(_officeLocationWatchId);
 if (_officeLocationTimer) clearTimeout(_officeLocationTimer);
 _officeLocationWatchId = null;
 _officeLocationTimer = null;
}

function locationPermissionMessage(error) {
 if (error && error.code === 1) return 'Akses lokasi ditolak. Tekan ikon setelan di kiri alamat web, ubah Lokasi menjadi Izinkan, lalu muat ulang halaman.';
 if (error && error.code === 2) return 'Sinyal lokasi tidak tersedia. Aktifkan GPS/Layanan Lokasi dan Lokasi Presisi, lalu coba lagi.';
 if (error && error.code === 3) return 'GPS terlalu lama merespons. Coba dekat jendela atau gunakan HP.';
 return 'Lokasi belum dapat dibaca. Pastikan izin lokasi dan GPS aktif.';
}

function saveOfficeSettings() {
 var lat = parseFloat(document.getElementById('office-lat').value);
 var lng = parseFloat(document.getElementById('office-lng').value);
 var radius = parseInt(document.getElementById('office-radius').value, 10);
 var btn = document.getElementById('office-save-btn');
 if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
   showToast('Latitude atau longitude tidak valid'); return;
 }
 if (!Number.isFinite(radius) || radius < 20 || radius > 2000) { showToast('Radius harus 20–2000 meter'); return; }
 btn.disabled = true; btn.textContent = 'Menyimpan...';
 gasCall('setOfficeSettings', [lat, lng, radius], function(res) {
   btn.disabled = false; btn.textContent = 'Simpan Lokasi Kantor';
   if (!res || res.success === false) { showToast((res && res.msg) || 'Gagal menyimpan lokasi kantor'); return; }
   showToast('Lokasi kantor berhasil disimpan');
   loadOfficeSettings();
 }, function(){ btn.disabled = false; btn.textContent = 'Simpan Lokasi Kantor'; showToast('Koneksi gagal'); });
}

function getAttendanceLocation() {
 if (!navigator.geolocation) { updateAttendanceLocationStatus('Browser tidak mendukung lokasi.', 'bad'); return; }
 clearAttendanceLocationReading();
 _attendanceLocation = null;
 syncAttendanceSubmitState();
 var bestAccuracy = null;
 updateAttendanceLocationStatus('Mencari lokasi presisi. Mohon tunggu...', '');
 function acceptPosition(pos) {
 if (!pos || !pos.coords) return;
 var acc = Number(pos.coords.accuracy) || 99999;
 if (bestAccuracy === null || acc < bestAccuracy) bestAccuracy = acc;
 if (acc > MAX_ATTENDANCE_LOCATION_ACCURACY_M) {
   updateAttendanceLocationStatus('GPS belum cukup akurat (±'+Math.round(acc)+' m). Menunggu lokasi presisi; coba dekat jendela atau gunakan HP.', 'bad');
   return;
 }
 _attendanceLocation = { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: acc };
 updateAttendanceLocationStatus('Lokasi siap. Akurasi sekitar '+Math.round(acc)+' m.', 'ok');
 syncAttendanceSubmitState();
 clearAttendanceLocationReading();
 }
 _attendanceLocationWatchId = navigator.geolocation.watchPosition(acceptPosition, function(error) {
   if (error && error.code === 1) {
     clearAttendanceLocationReading();
     updateAttendanceLocationStatus(locationPermissionMessage(error), 'bad');
   }
 }, { enableHighAccuracy: true, timeout: 25000, maximumAge: 0 });
 _attendanceLocationTimer = setTimeout(function() {
   clearAttendanceLocationReading();
   if (!_attendanceLocation) {
     var suffix = bestAccuracy === null ? '' : ' Akurasi terbaik baru ±' + Math.round(bestAccuracy) + ' m.';
     updateAttendanceLocationStatus('Lokasi belum cukup akurat untuk absensi.' + suffix + ' Aktifkan Lokasi Presisi, lalu tekan Baca Ulang Lokasi.', 'bad');
   }
 }, 25000);
}

function clearAttendanceLocationReading() {
 if (_attendanceLocationWatchId !== null && navigator.geolocation) navigator.geolocation.clearWatch(_attendanceLocationWatchId);
 if (_attendanceLocationTimer) clearTimeout(_attendanceLocationTimer);
 _attendanceLocationWatchId = null;
 _attendanceLocationTimer = null;
}

function updateAttendanceLocationStatus(text, state) {
 var el = document.getElementById('attendance-location-status');
 if (!el) return;
 el.className = 'camera-status' + (state ? ' ' + state : '');
 el.textContent = text;
}

// ===== Kamera absensi: pindai wajah otomatis + pilih Masuk/Pulang (17 Nov 2026) =====
var _camScanTimer = null;
var _camJejakBagus = 0;
var _camSudahAmbil = false;
var _camDetektor = (typeof window !== 'undefined' && window.FaceDetector)
 ? new window.FaceDetector({ fastMode: true, maxDetectedFaces: 1 }) : null;

// Kartu data absensi (nama, ID, status, waktu) — muncul setelah wajah tertangkap.
function jamAbsenSekarang() {
 var d = new Date();
 return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

function kodeKaryawan() {
 if (!currentUser) return '-';
 if (currentUser.legacyId) return String(currentUser.legacyId);
 if (currentUser.legacy_id) return String(currentUser.legacy_id);
 return String(currentUser.id || '').slice(0, 8).toUpperCase() || '-';
}

function tampilkanKartuAbsen(status) {
 var kartu = document.getElementById('cam-card');
 if (!kartu) return;
 kartu.hidden = false;
 var nama = document.getElementById('cam-card-nama');
 var id = document.getElementById('cam-card-id');
 var st = document.getElementById('cam-card-status');
 var waktu = document.getElementById('cam-card-waktu');
 if (nama) nama.textContent = (currentUser && currentUser.nama) || '-';
 if (id) id.textContent = kodeKaryawan();
 if (st) {
  st.textContent = status || 'Menunggu pilihan';
  st.className = status ? 'ok' : '';
 }
 if (waktu) waktu.textContent = jamAbsenSekarang() + ' WIB';
}

function sembunyikanKartuAbsen() {
 var kartu = document.getElementById('cam-card');
 if (kartu) kartu.hidden = true;
}

// ===== Hasil tap jelas (25 Des 2026) =====
// Setelah server menjawab, karyawan langsung melihat kotak besar:
// hijau "Tap berhasil HH:MM" atau merah "Tap ditolak" + alasannya.
// Kalau koneksi putus sebelum jawaban diterima, kotak kuning jujur bilang
// statusnya belum pasti (tidak pernah pura-pura berhasil).
var _hasilTapTerakhir = null;
var _attendanceTodayRows = [];

function jamTapTeks(value) {
 var m = String(value || '').match(/^(\d{1,2}):(\d{2})/);
 return m ? (m[1].length < 2 ? '0' + m[1] : m[1]) + ':' + m[2] : '';
}

function labelTipeTap(tipe) {
 return tipe === 'PULANG' ? 'pulang' : 'masuk';
}

// Jam tap DITERIMA dengan tipe yang sama hari ini (dari "Status Hari Ini").
function jamTapDiterimaHariIni(tipe) {
 var row = (_attendanceTodayRows || []).find(function(r) { return r.tipe === tipe && r.status === 'DITERIMA'; });
 return row ? jamTapTeks(row.jam) : '';
}

// Ubah jawaban server menjadi alasan yang dimengerti karyawan.
function alasanTapDitolak(res, tipe) {
 res = res || {};
 var jarak = Number(res.distance);
 var radius = Number(res.radius);
 if (res.code === 'DUPLICATE_TAP') {
  var jamLama = jamTapDiterimaHariIni(tipe);
  return 'Tap ' + labelTipeTap(tipe) + ' hari ini sudah tercatat' + (jamLama ? ' jam ' + jamLama : '') + '. Tidak perlu tap lagi.';
 }
 if (res.code === 'MAX_TAP_HARIAN') return 'Hari ini sudah ada tap masuk dan tap pulang.';
 if (res.status === 'DITOLAK' && isFinite(jarak) && jarak > 0 && (radius > 0 ? jarak > radius : /radius/i.test(String(res.msg || '')))) {
  return 'Di luar radius kantor: jarak ' + Math.round(jarak) + ' m' + (radius > 0 ? ', batas ' + Math.round(radius) + ' m' : '') + '. Dekati kantor lalu tap ulang.';
 }
 return String(res.msg || 'Server tidak mengirim alasan penolakan.');
}

function tapBolehDiulang(res) {
 return !(res && (res.code === 'DUPLICATE_TAP' || res.code === 'MAX_TAP_HARIAN'));
}

// Pesan dari browser/Supabase saat jaringan putus (bukan keputusan server).
function pesanKoneksiGagal(msg) {
 return /failed to fetch|networkerror|network request failed|load failed|timed? ?out|koneksi|jaringan/i.test(String(msg || ''));
}

// Satu baris "Status Hari Ini": hasil tap dengan bahasa yang sama seperti kotak hasil.
function alasanBarisTapDitolak(r) {
 var alasan = String((r && r.catatan) || 'Ditolak sistem');
 var jarak = Number(r && (r.distance !== undefined ? r.distance : r.jarak));
 if (/radius/i.test(alasan) && isFinite(jarak) && jarak > 0) alasan += ': jarak ' + Math.round(jarak) + ' m';
 return alasan;
}

function barisStatusHariIniHtml(r) {
 var ok = r.status === 'DITERIMA';
 var jam = jamTapTeks(r.jam);
 var tipe = r.tipe === 'PULANG' ? 'Pulang' : (r.tipe === 'MASUK' ? 'Masuk' : String(r.tipe || ''));
 var judul = (ok ? 'Tap berhasil' : 'Tap ditolak') + (jam ? ' ' + jam : '');
 return '<div class="attendance-row tap-row ' + (ok ? 'ok' : 'bad') + '"><div><b>' + htmlEscape(tipe) + '</b>' +
  '<div class="tap-row-title">' + htmlEscape(judul) + '</div>' +
  (ok ? '' : '<div class="tap-row-reason">' + htmlEscape(alasanBarisTapDitolak(r)) + '</div>') +
  attendancePhotoRowHtml(r) + '</div>' +
  '<span class="badge ' + (ok ? 'badge-green' : 'badge-red') + '">' + (ok ? 'Berhasil' : 'Ditolak') + '</span></div>';
}

// hasil: { jenis: 'ok'|'bad'|'warn', tipe, jam, detail, eventId, ulang }
function tampilkanHasilTap(hasil) {
 _hasilTapTerakhir = hasil || null;
 var box = document.getElementById('cam-result');
 if (!box || !hasil) return;
 var jenis = hasil.jenis === 'ok' || hasil.jenis === 'bad' ? hasil.jenis : 'warn';
 var judul = jenis === 'ok' ? 'Tap berhasil ' + (hasil.jam || jamAbsenSekarang())
  : jenis === 'bad' ? 'Tap ditolak' : 'Status tap belum pasti';
 box.className = 'cam-result ' + jenis;
 box.hidden = false;
 // Toast "Absensi sedang dikirim..." jangan sampai menutupi hasil.
 var toast = document.getElementById('toast');
 if (toast && toast.classList) toast.classList.remove('show');
 var t = document.getElementById('cam-result-title');
 var d = document.getElementById('cam-result-detail');
 var ulang = document.getElementById('cam-result-retry');
 if (t) t.textContent = judul;
 if (d) d.textContent = hasil.detail || '';
 if (ulang) ulang.hidden = !hasil.ulang;
 var pilih = document.getElementById('cam-submit');
 if (pilih) pilih.hidden = true;
 var st = document.getElementById('cam-card-status');
 if (st) {
  st.textContent = jenis === 'ok' ? 'Berhasil ' + (hasil.jam || jamAbsenSekarang()) : jenis === 'bad' ? 'Ditolak' : 'Belum pasti';
  st.className = jenis === 'ok' ? 'ok' : (jenis === 'bad' ? 'bad' : '');
 }
}

function sembunyikanHasilTap() {
 _hasilTapTerakhir = null;
 var box = document.getElementById('cam-result');
 if (box) box.hidden = true;
}

// Jam di kotak hijau memakai jam server begitu "Status Hari Ini" termuat.
function sesuaikanJamHasilTap(rows) {
 var h = _hasilTapTerakhir;
 if (!h || h.jenis !== 'ok' || !h.eventId) return;
 var row = (rows || []).find(function(r) { return r.id === h.eventId; });
 var jamServer = row ? jamTapTeks(row.jam) : '';
 if (jamServer && jamServer !== h.jam) { h.jam = jamServer; tampilkanHasilTap(h); }
}

function tapUlangSetelahDitolak() {
 sembunyikanHasilTap();
 // Lokasi dibaca ulang: penolakan paling sering karena posisi di luar radius.
 getAttendanceLocation();
 ulangiFotoAbsen();
}

// ===== Face Oval Cutout Overlay + Color Flash Liveness (17 Nov 2026) =====
// Kanvas overlay menutup seluruh bingkai kamera dengan warna solid, menyisakan
// lubang oval transparan sebagai panduan wajah, plus cincin progres + badge teks.
// Oval: lebar 68% bingkai, rasio lebar:tinggi 0.78 (lebih lega, wajah & dagu masuk)
var _camOval = { cx: 0.5, cy: 0.5, lebarRasio: 0.74, rasio: 0.95 };
// Analisis cahaya: gelap / normal / silau -> filter video & palet warna flash
var _camCahaya = { rata: 128, level: 'normal' };
var _camGeo = { w: 0, h: 0, cx: 0, cy: 0, rx: 0, ry: 0, dpr: 1 };
var _camSesi = 0;
var _camSedangDeteksi = false;
var _camFlashColors = ['#ec4899', '#3b82f6', '#22c55e', '#f59e0b'];
var _camFlashIndex = 0;
var _camFlashTimer = null;
var _camProgress = 0;
var _camRaf = null;
var _camDeteksiLib = null;
var _camDeteksiGagal = false;
var _camDeteksiMulai = 0;
var _camSumberDeteksi = '';
var _camHasilDeteksi = null;

function ukuranOverlayCam() {
 var frame = document.getElementById('cam-frame');
 var cv = document.getElementById('cam-overlay');
 if (!frame || !cv) return;
 var r = frame.getBoundingClientRect();
 if (!r.width || !r.height) return;
 var dpr = Math.min(2, window.devicePixelRatio || 1);
 _camGeo.w = r.width; _camGeo.h = r.height; _camGeo.dpr = dpr;
 cv.width = Math.round(r.width * dpr);
 cv.height = Math.round(r.height * dpr);
 cv.style.width = r.width + 'px';
 cv.style.height = r.height + 'px';

 // Area gambar kamera sebenarnya di dalam bingkai (video memakai object-fit: contain).
 // Oval harus berada di atas gambar kamera, bukan di atas bagian hitam.
 var vw = r.width, vh = r.height, vx = 0, vy = 0;
 var video = document.getElementById('attendance-video');
 if (video && video.videoWidth && video.videoHeight) {
  var skala = Math.min(r.width / video.videoWidth, r.height / video.videoHeight);
  vw = video.videoWidth * skala;
  vh = video.videoHeight * skala;
  vx = (r.width - vw) / 2;
  vy = (r.height - vh) / 2;
 }
 _camGeo.vx = vx; _camGeo.vy = vy; _camGeo.vw = vw; _camGeo.vh = vh;

 // oval: lebar 74% area video, rasio 0.95 (agak gendut), maksimum 46% tinggi area video
 _camGeo.rx = (vw * _camOval.lebarRasio) / 2;
 _camGeo.ry = _camGeo.rx / _camOval.rasio;
 var maksRy = vh * 0.46;
 if (_camGeo.ry > maksRy) { _camGeo.ry = maksRy; _camGeo.rx = _camGeo.ry * _camOval.rasio; }
 _camGeo.cx = vx + vw / 2;
 _camGeo.cy = vy + vh / 2;
 gambarOverlayCam();
}

// Gambar backdrop + lubang oval + cincin + tanda centang.
// Palet warna flash: pekat saat silau, terang saat gelap.
function paletFlashCam() {
 if (_camCahaya.level === 'silau') return ['#c2185b', '#1233a8', '#0b6b2f', '#a86b00'];
 if (_camCahaya.level === 'gelap') return ['#ffffff', '#fff2a8', '#ff4fa3', '#ffe066'];
 return ['#ec4899', '#2563eb', '#16a34a', '#eab308'];
}

function warnaBackdropCam() {
 var stage = document.getElementById('cam-stage');
 var state = stage ? stage.getAttribute('data-state') : 'idle';
 if (state === 'verified') return '#064e3b';
 if (state === 'liveness') return paletFlashCam()[_camFlashIndex % 4];
 if (state === 'fitting') return '#1b2a44';
 if (state === 'error') return '#2b1416';
 return '#0b1220';
}

// Ukur kecerahan rata-rata frame video, lalu set filter video + filter capture.
function analisaCahayaCam() {
 var video = document.getElementById('attendance-video');
 if (!video || !video.videoWidth) return;
 if (!_camKecilCahaya) {
  _camKecilCahaya = document.createElement('canvas');
  _camKecilCahaya.width = 40; _camKecilCahaya.height = 40;
 }
 var ctx = _camKecilCahaya.getContext('2d', { willReadFrequently: true });
 try { ctx.drawImage(video, 0, 0, 40, 40); } catch (e) { return; }
 var data;
 try { data = ctx.getImageData(0, 0, 40, 40).data; } catch (e) { return; }
 var total = 0, n = 0;
 for (var i = 0; i < data.length; i += 4) {
  total += data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
  n++;
 }
 var rata = n ? total / n : 128;
 _camCahaya.rata = Math.round(rata);
 var level = 'normal';
 var filterVideo = 'brightness(1.03) contrast(1.06) saturate(1.05)';
 if (rata < 62) {
  level = 'gelap';
  filterVideo = 'brightness(1.5) contrast(1.04) saturate(1.08)';
 } else if (rata > 188) {
  level = 'silau';
  filterVideo = 'brightness(0.74) contrast(1.22) saturate(1.02)';
 }
 var berubah = _camCahaya.level !== level;
 _camCahaya.level = level;
 _camFilterVideo = filterVideo;
 _camFilterCapture = filterVideo;
 if (video.style.filter !== filterVideo) video.style.filter = filterVideo;
 if (berubah) gambarOverlayCam();
}
var _camKecilCahaya = null;
var _camFilterVideo = 'none';
var _camFilterCapture = 'none';

function gambarOverlayCam() {
 var cv = document.getElementById('cam-overlay');
 if (!cv || !_camGeo.w) return;
 var ctx = cv.getContext('2d');
 var dpr = _camGeo.dpr;
 ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
 ctx.clearRect(0, 0, _camGeo.w, _camGeo.h);

 var stage = document.getElementById('cam-stage');
 var state = stage ? stage.getAttribute('data-state') : 'idle';
 var backdrop = warnaBackdropCam();
 var ring = state === 'verified' ? '#22c55e'
  : (state === 'liveness' ? paletFlashCam()[_camFlashIndex % 4] : (state === 'fitting' ? '#f59e0b' : '#ec4899'));

 // BACKDROP 100% SOLID: hanya lubang oval yang memperlihatkan video
 ctx.save();
 ctx.beginPath();
 ctx.rect(0, 0, _camGeo.w, _camGeo.h);
 ctx.ellipse(_camGeo.cx, _camGeo.cy, _camGeo.rx, _camGeo.ry, 0, 0, Math.PI * 2);
 ctx.fillStyle = backdrop;
 ctx.fill('evenodd');
 ctx.restore();

 // cincin luar oval
 ctx.beginPath();
 ctx.ellipse(_camGeo.cx, _camGeo.cy, _camGeo.rx, _camGeo.ry, 0, 0, Math.PI * 2);
 ctx.lineWidth = 4;
 ctx.strokeStyle = ring;
 ctx.stroke();

 // busur progres
 if (state === 'liveness' || state === 'verified') {
  ctx.beginPath();
  ctx.ellipse(_camGeo.cx, _camGeo.cy, _camGeo.rx + 7, _camGeo.ry + 7, 0, -Math.PI / 2,
   -Math.PI / 2 + Math.PI * 2 * Math.max(0.02, Math.min(1, _camProgress)));
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.strokeStyle = state === 'verified' ? '#22c55e' : ring;
  ctx.stroke();
 }

 // tanda centang saat terverifikasi
 if (state === 'verified') {
  ctx.beginPath();
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#22c55e';
  ctx.moveTo(_camGeo.cx - 18, _camGeo.cy + 2);
  ctx.lineTo(_camGeo.cx - 5, _camGeo.cy + 17);
  ctx.lineTo(_camGeo.cx + 23, _camGeo.cy - 16);
  ctx.stroke();
 }
}

function badgeCam(teks) {
 var el = document.getElementById('cam-status-chip');
 if (el) el.textContent = teks;
}

// Suara singkat saat verifikasi berhasil (tanpa file audio).
function bunyiSuksesCam() {
 try {
  var AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  var ac = new AC();
  var t = ac.currentTime;
  [880, 1320].forEach(function(frek, i) {
   var osc = ac.createOscillator();
   var gain = ac.createGain();
   osc.type = 'sine';
   osc.frequency.value = frek;
   gain.gain.setValueAtTime(0.0001, t + i * 0.11);
   gain.gain.exponentialRampToValueAtTime(0.16, t + i * 0.11 + 0.02);
   gain.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.11 + 0.16);
   osc.connect(gain); gain.connect(ac.destination);
   osc.start(t + i * 0.11); osc.stop(t + i * 0.11 + 0.18);
  });
  setTimeout(function() { try { ac.close(); } catch (e) {} }, 600);
 } catch (e) {}
}

// Muat MediaPipe Face Detection (paling ringan untuk web: 1 skrip + wasm, model "short").
// Kalau gagal (offline/CDN diblokir), sistem otomatis memakai analisis area oval.
function muatDeteksiWajah() {
 if (_camDeteksiLib || _camDeteksiGagal) return Promise.resolve(_camDeteksiLib);
 var VERSI = '0.4.1646425229';
 var DASAR = 'https://cdn.jsdelivr.net/npm/@mediapipe/face_detection@' + VERSI + '/';
 return new Promise(function(resolve) {
  if (typeof window.FaceDetection === 'function') {
   siapkanDeteksi();
   return resolve(_camDeteksiLib);
  }
  var skrip = document.createElement('script');
  skrip.src = DASAR + 'face_detection.js';
  skrip.crossOrigin = 'anonymous';
  skrip.onload = function() { siapkanDeteksi(); resolve(_camDeteksiLib); };
  skrip.onerror = function() { _camDeteksiGagal = true; resolve(null); };
  document.head.appendChild(skrip);

  function siapkanDeteksi() {
   try {
    var FD = window.FaceDetection;
    if (!FD) throw new Error('FaceDetection tidak tersedia');
    var det = new FD({ locateFile: function(f) { return DASAR + f; } });
    det.setOptions({ model: 'short', minDetectionConfidence: 0.55 });
    det.onResults(function(r) {
     var bb = r && r.detections && r.detections[0] && r.detections[0].boundingBox;
     _camHasilDeteksi = bb ? { x: bb.xCenter, y: bb.yCenter, w: bb.width, h: bb.height } : null;
    });
    _camDeteksiLib = det;
   } catch (e) { _camDeteksiGagal = true; _camDeteksiLib = null; }
  }
 });

}

// Apakah wajah berada di dalam oval dan ukurannya wajar?
function rasioOvalCam() {
 // Deteksi wajah (MediaPipe & analisis gambar) memakai koordinat gambar video,
 // jadi oval dikonversi ke koordinat video, bukan koordinat bingkai.
 var vw = _camGeo.vw || _camGeo.w;
 var vh = _camGeo.vh || _camGeo.h;
 if (vw && vh && _camGeo.rx) {
  return {
   cx: (_camGeo.cx - (_camGeo.vx || 0)) / vw,
   cy: (_camGeo.cy - (_camGeo.vy || 0)) / vh,
   rx: _camGeo.rx / vw,
   ry: _camGeo.ry / vh,
  };
 }
 return { cx: 0.5, cy: 0.5, rx: 0.37, ry: 0.39 };
}

function wajahDalamOval(wajah) {
 if (!wajah) return false;
 var o = rasioOvalCam();
 var dx = (wajah.x - o.cx) / (o.rx * 0.95);
 var dy = (wajah.y - o.cy) / (o.ry * 0.95);
 var dekatTengah = Math.sqrt(dx * dx + dy * dy) <= 1;
 var rasio = wajah.h / (o.ry * 2);
 var ukuranWajar = rasio > 0.28 && rasio < 1.9;
 return dekatTengah && ukuranWajar;
}

// Deteksi wajah: MediaPipe kalau tersedia, kalau tidak pakai analisis terang/kontras
// di dalam area oval (bukan pengenalan identitas, hanya "ada wajah di depan kamera").
function deteksiWajahCam(video, ctx, kecil, callback) {
 // Jangan pernah menahan proses: kalau frame sebelumnya belum selesai lebih dari 1,5 detik,
 // anggap macet lalu pindah ke analisis gambar (penyebab kamera "tidak mau scan").
 if (_camSedangDeteksi) {
  if (Date.now() - (_camDeteksiMulai || 0) < 1500) return;
  _camSedangDeteksi = false;
  _camDeteksiLib = null;
  _camDeteksiGagal = true;
 }
 if (_camDeteksiLib) {
  _camSedangDeteksi = true;
  _camDeteksiMulai = Date.now();
  var selesai = false;
  var tutup = function(hasil) {
   if (selesai) return;
   selesai = true;
   _camSedangDeteksi = false;
   callback(hasil);
  };
  setTimeout(function() {
   if (!selesai) {
    _camSedangDeteksi = false;
    _camDeteksiLib = null;
    _camDeteksiGagal = true;
    tutup(heuristikWajahCam(ctx, kecil));
   }
  }, 1600);
  try {
   Promise.resolve(_camDeteksiLib.send({ image: video })).then(function() {
    // MediaPipe kadang tidak menemukan wajah walau wajah jelas ada di depan kamera
    // (cahaya redup / model belum siap). Analisis gambar dipakai sebagai cadangan.
    if (_camHasilDeteksi) { _camSumberDeteksi = 'mediapipe'; tutup(_camHasilDeteksi); }
    else tutup(heuristikWajahCam(ctx, kecil));
   }).catch(function() {
    _camDeteksiLib = null;
    _camDeteksiGagal = true;
    tutup(heuristikWajahCam(ctx, kecil));
   });
   return;
  } catch (e) { _camSedangDeteksi = false; _camDeteksiLib = null; _camDeteksiGagal = true; }
 }
 callback(heuristikWajahCam(ctx, kecil));
}

// Analisis cadangan: hitung proporsi warna kulit di dalam oval.
// Kalau tidak ada kulit sama sekali (mis. layar hijau/kosong), wajah dianggap TIDAK ada
// sehingga kedap-kedip warna tidak akan dipicu sembarangan.
function proporsiKulitCam(data, w, h, o) {
 var x0 = o.cx * w, y0 = o.cy * h, rx = o.rx * w, ry = o.ry * h;
 var kulit = 0, total = 0;
 for (var i = 0; i < data.length; i += 4) {
  var px = (i / 4) % w, py = ((i / 4) / w) | 0;
  var dx = (px - x0) / rx, dy = (py - y0) / ry;
  if (dx * dx + dy * dy > 1) continue;
  total++;
  var r = data[i], g = data[i + 1], b = data[i + 2];
  var maks = Math.max(r, g, b), min = Math.min(r, g, b);
  if (r > 60 && g > 30 && b > 15 && r > g && r >= b && (r - Math.min(g, b)) > 12 && maks - min > 12) kulit++;
 }
 return total ? kulit / total : 0;
}

function heuristikWajahCam(ctx, kecil) {
 var w = kecil.width, h = kecil.height;
 try { ctx.drawImage(document.getElementById('attendance-video'), 0, 0, w, h); } catch (e) { return null; }
 var data;
 try { data = ctx.getImageData(0, 0, w, h).data; } catch (e) { return null; }
 var o = rasioOvalCam();
 var j1 = 0, j2 = 0, n = 0, o1 = 0, on = 0;
 var x0 = o.cx * w, y0 = o.cy * h, rx = o.rx * w, ry = o.ry * h;
 for (var i = 0; i < data.length; i += 4) {
  var px = (i / 4) % w, py = ((i / 4) / w) | 0;
  var l = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
  var dx = (px - x0) / (rx * 0.8), dy = (py - y0) / (ry * 0.8);
  if (dx * dx + dy * dy <= 1) { j1 += l; j2 += l * l; n++; }
  else { o1 += l; on++; }
 }
 if (!n) return null;
 var rata = j1 / n;
 var simpang = Math.sqrt(Math.max(0, j2 / n - rata * rata));
 var rataLuar = on ? o1 / on : 0;
 var terang = rata > 45 && rata < 235 && simpang > 10;
 var beda = rata - rataLuar;
 var rasioKulit = proporsiKulitCam(data, w, h, o);
 // Wajah harus benar-benar berisi area kulit (>=22% oval) supaya kedap-kedip tidak
 // dipicu oleh layar kosong, dinding, atau objek lain.
 if (!terang || rasioKulit < 0.10) return null;
 _camSumberDeteksi = 'kulit';
 return { x: o.cx, y: o.cy, w: o.rx * 1.15, h: o.ry * (beda > 8 ? 1.25 : 0.95), rasioKulit: rasioKulit };
}

function mulaiFlashLiveness() {
 _camFlashIndex = 0;
 _camProgress = 0;
 var mulai = Date.now();
 var durasi = 2400;
 if (_camFlashTimer) clearInterval(_camFlashTimer);
 _camFlashTimer = setInterval(function() {
  var lewat = Date.now() - mulai;
  _camProgress = Math.min(1, lewat / durasi);
  _camFlashIndex++;
  gambarOverlayCam();
  if (lewat >= durasi) {
   clearInterval(_camFlashTimer);
   _camFlashTimer = null;
   selesaikanVerifikasiCam();
  }
 }, 240);
}

function hentikanFlashLiveness() {
 if (_camFlashTimer) { clearInterval(_camFlashTimer); _camFlashTimer = null; }
 _camProgress = 0;
}

function selesaikanVerifikasiCam() {
 setCamState('verified', 'Verifikasi berhasil');
 bunyiSuksesCam();
 gambarOverlayCam();
 setTimeout(function() {
  if (_camSudahAmbil) return;
  captureAttendancePhoto(true);
 }, 420);
}

function setCamState(state, teks) {
 var stage = document.getElementById('cam-stage');
 if (stage) stage.setAttribute('data-state', state);
 if (teks) badgeCam(teks);
 gambarOverlayCam();
}

function hentikanPindai() {
 if (_camScanTimer) { clearTimeout(_camScanTimer); _camScanTimer = null; }
 hentikanFlashLiveness();
 _camJejakBagus = 0;
}

function resetCameraUi() {
 _camSudahAmbil = false;
 sembunyikanKartuAbsen();
 sembunyikanHasilTap();
 _attendancePhotoData = '';
 var sub = document.getElementById('cam-submit');
 if (sub) sub.hidden = true;
 var retake = document.getElementById('camera-retake-btn');
 if (retake) retake.style.display = 'none';
 var startBtn = document.getElementById('camera-start-btn');
 if (startBtn) startBtn.style.display = 'none';
 var img = document.getElementById('attendance-photo-preview');
 if (img) { img.style.display = 'none'; img.removeAttribute('src'); }
 var video = document.getElementById('attendance-video');
 if (video) video.style.display = 'block';
 var placeholder = document.getElementById('attendance-camera-placeholder');
 if (placeholder) placeholder.style.display = 'none';
 updateAttendancePhotoStatus('', '');
 syncAttendanceSubmitState();
}

// Pindai berulang: terang + kontras area tengah sebagai penanda wajah terlihat.
// Kalau browser punya FaceDetector, dipakai sebagai penentu tambahan.
// Jaring pengaman: kalau 8 detik wajah tidak terdeteksi juga, tampilkan tombol
// "Ambil foto manual" supaya karyawan tidak terjebak. Hilang lagi begitu wajah terdeteksi.
var _camTimerManual = null;

function sembunyikanTombolManualKamera() {
 var btn = document.getElementById('camera-manual-btn');
 if (btn) btn.style.display = 'none';
 if (_camTimerManual) { clearTimeout(_camTimerManual); _camTimerManual = null; }
}

function jadwalkanTombolManualKamera() {
 sembunyikanTombolManualKamera();
 _camTimerManual = setTimeout(function() {
  if (_camSudahAmbil) return;
  var btn = document.getElementById('camera-manual-btn');
  var stage = document.getElementById('cam-stage');
  var state = stage ? stage.getAttribute('data-state') : '';
  if (btn && state !== 'verified' && state !== 'liveness') btn.style.display = 'inline-flex';
 }, 8000);
}

function mulaiPindaiWajah() {
 hentikanPindai();
 _camSudahAmbil = false;
 _camProgress = 0;
 ukuranOverlayCam();
 setCamState('scanning', 'Posisikan wajah di dalam lingkaran');

 var video = document.getElementById('attendance-video');
 if (!video) return;

 var kecil = document.createElement('canvas');
 kecil.width = 96; kecil.height = 128;
 var ctx = kecil.getContext('2d', { willReadFrequently: true });
 var faseLiveness = false;

 muatDeteksiWajah();

 function lanjut() {
  if (_camSudahAmbil) return;
  _camScanTimer = setTimeout(analisa, 220);
 }

 function analisa() {
  if (_camSudahAmbil) return;
  if (!_camGeo.w) ukuranOverlayCam();
  if (!video.videoWidth || video.paused || video.readyState < 2) { lanjut(); return; }

  deteksiWajahCam(video, ctx, kecil, function(wajah) {
   if (_camSudahAmbil) return;
   var pas = wajahDalamOval(wajah);

   if (!wajah) {
    if (faseLiveness) { faseLiveness = false; hentikanFlashLiveness(); }
    _camJejakBagus = 0;
    setCamState('scanning', 'Posisikan wajah di dalam lingkaran');
    lanjut();
    return;
   }

   if (!pas) {
    if (faseLiveness) { faseLiveness = false; hentikanFlashLiveness(); }
    _camJejakBagus = 0;
    setCamState('fitting', 'Isi lingkaran dengan wajah, jangan terlalu jauh');
    lanjut();
    return;
   }

   // Wajah pas di dalam oval -> kedap-kedip baru dimulai setelah terdeteksi mantap
   // (2 putaran berturut-turut), bukan langsung begitu ada objek di depan kamera.
   if (!faseLiveness) {
    _camJejakBagus = (_camJejakBagus || 0) + 1;
    if (_camJejakBagus < 2) {
     setCamState('fitting', 'Wajah terdeteksi — tahan posisi…');
     lanjut();
     return;
    }
    faseLiveness = true;
    setCamState('liveness', 'Tahan sebentar…');
    mulaiFlashLiveness();
    return;
   }
   lanjut();
  });
 }

 analisa();
}

function ulangiFotoAbsen() {
 resetCameraUi();
 startAttendanceCamera();
}

function kirimAbsenDariKamera(tipe) {
 var t = document.getElementById('attendance-type');
 if (t) t.value = tipe === 'PULANG' ? 'PULANG' : 'MASUK';
 tampilkanKartuAbsen(tipe === 'PULANG' ? 'Pulang' : 'Masuk');
 if (!_attendancePhotoData) { showToast('Foto belum siap'); return; }
 if (!_attendanceLocation) { showToast('Membaca lokasi, tunggu sebentar…'); getAttendanceLocation(); return; }
 // Absen pulang dikirim lebih dulu; checklist muncul SETELAH diterima (pengingat).
 submitAttendanceCamera();
}

function startAttendanceCamera() {
 var video = document.getElementById('attendance-video');
 var placeholder = document.getElementById('attendance-camera-placeholder');
 var startBtn = document.getElementById('camera-start-btn');
 hentikanPindai();
 if (startBtn) startBtn.style.display = 'none';
 if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
  setCamState('error', 'Browser tidak mendukung kamera');
  if (placeholder) { placeholder.style.display = 'flex'; placeholder.textContent = 'Browser ini tidak mendukung kamera.'; }
  return;
 }
 if (_attendanceStream) { _attendanceStream.getTracks().forEach(function(t){ t.stop(); }); _attendanceStream = null; }
 setCamState('scanning', 'Menyiapkan kamera…');
 navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 }, aspectRatio: { ideal: 4 / 3 } }, audio: false })
 .then(function(stream) {
  _attendanceStream = stream;
  if (video) { video.srcObject = stream; video.style.display = 'block'; video.play().catch(function(){}); }
  if (placeholder) placeholder.style.display = 'none';
  ukuranOverlayCam();
  setCamState('scanning', 'Posisikan wajah di dalam lingkaran');
  jadwalkanTombolManualKamera();
  mulaiPindaiWajah();
 })
 .catch(function(e) {
  setCamState('error', 'Kamera tidak bisa dibuka');
  if (placeholder) {
   placeholder.style.display = 'flex';
   placeholder.textContent = (e && /denied|NotAllowed/i.test(String(e.name || e.message)))
    ? 'Akses kamera ditolak. Izinkan kamera di pengaturan browser, lalu coba lagi.'
    : 'Kamera tidak bisa dibuka. Tutup aplikasi lain yang memakai kamera.';
  }
  if (startBtn) startBtn.style.display = 'inline-flex';
 });
}

function captureAttendancePhoto(otomatis) {
 if (_camSudahAmbil) return;
 var video = document.getElementById('attendance-video');
 var canvas = document.getElementById('attendance-canvas');
 var img = document.getElementById('attendance-photo-preview');
 if (!video || !canvas || !video.videoWidth) { if (!otomatis) showToast('Kamera belum siap'); return; }
 // Lebar 640 px cukup untuk mengenali wajah, tetapi jauh lebih hemat daripada
 // menyimpan resolusi kamera asli. JPEG dikompres adaptif sampai sekitar
 // 40–110 KB; kualitas tidak diturunkan di bawah batas yang membuat wajah pecah.
 var scale = Math.min(1, 640 / video.videoWidth);
 canvas.width = Math.round(video.videoWidth * scale);
 canvas.height = Math.round(video.videoHeight * scale);
 var ctx = canvas.getContext('2d');
 ctx.save();
 if (CAMERA_UNMIRROR) {
 ctx.translate(canvas.width, 0);
 ctx.scale(-1, 1);
 }
 // Filter mengikuti hasil analisis cahaya supaya foto sama dengan yang terlihat di layar.
 try { if (_camFilterCapture && _camFilterCapture !== 'none') ctx.filter = _camFilterCapture; } catch (e) {}
 ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
 ctx.restore();
 _camSudahAmbil = true;
 hentikanPindai();
 _attendancePhotoData = encodeAttendancePhoto(canvas);
 _attendancePhotoTakenAt = new Date().toISOString();
 if (img) { img.src = _attendancePhotoData; img.style.display = 'block'; }
 video.style.display = 'none';
 stopAttendanceCamera();
 var ukuranKb = Math.round(attendanceDataUrlByteLength(_attendancePhotoData) / 1024);
 setCamState('verified', 'Verifikasi berhasil');
 tampilkanKartuAbsen('Menunggu pilihan');
 var kotakPilih = document.getElementById('cam-submit');
 if (kotakPilih) kotakPilih.hidden = false;
 var ulangiBtn = document.getElementById('camera-retake-btn');
 if (ulangiBtn) ulangiBtn.style.display = 'inline-flex';
 updateAttendancePhotoStatus('Foto siap dikirim (' + ukuranKb + ' KB).', 'ok');
 syncAttendanceSubmitState();
}

function attendanceDataUrlByteLength(dataUrl) {
 var base64 = String(dataUrl || '').split(',')[1] || '';
 if (!base64) return 0;
 var padding = base64.endsWith('==') ? 2 : (base64.endsWith('=') ? 1 : 0);
 return Math.max(0, Math.floor(base64.length * 3 / 4) - padding);
}

function encodeAttendancePhoto(sourceCanvas) {
 var targetBytes = 110 * 1024;
 var hardLimit = 180 * 1024;
 var quality = 0.66;
 var data = sourceCanvas.toDataURL('image/jpeg', quality);
 while (attendanceDataUrlByteLength(data) > targetBytes && quality > 0.42) {
  quality = Math.max(0.42, quality - 0.06);
  data = sourceCanvas.toDataURL('image/jpeg', quality);
 }
 // Foto dengan latar sangat ramai kadang masih besar. Kecilkan sedikit sekali
 // sebagai jaring pengaman, bukan langsung merusak kualitas JPEG.
 if (attendanceDataUrlByteLength(data) > hardLimit) {
  var compact = document.createElement('canvas');
  var compactScale = Math.min(1, 560 / sourceCanvas.width);
  compact.width = Math.round(sourceCanvas.width * compactScale);
  compact.height = Math.round(sourceCanvas.height * compactScale);
  compact.getContext('2d').drawImage(sourceCanvas, 0, 0, compact.width, compact.height);
  quality = 0.50;
  data = compact.toDataURL('image/jpeg', quality);
  while (attendanceDataUrlByteLength(data) > hardLimit && quality > 0.36) {
   quality = Math.max(0.36, quality - 0.05);
   data = compact.toDataURL('image/jpeg', quality);
  }
 }
 return data;
}

function stopAttendanceCamera() {
 sembunyikanTombolManualKamera();
 if (_attendanceStream) {
 _attendanceStream.getTracks().forEach(function(t){ t.stop(); });
 _attendanceStream = null;
 }
}

function syncAttendanceSubmitState() {
 var btn = document.getElementById('attendance-submit-btn');
 if (btn) btn.disabled = !(_attendancePhotoData && _attendanceLocation);
}

function submitAttendanceCamera() {
 if (_attendanceSubmitting) return;
 if (!_attendancePhotoData) { showToast('Ambil foto dulu'); return; }
 if (!_attendanceLocation) { showToast('Lokasi belum terbaca'); getAttendanceLocation(); return; }
 var btn = document.getElementById('attendance-submit-btn');
 var tipe = document.getElementById('attendance-type').value;
 _attendanceSubmitting = true;
 if (btn) { btn.textContent = 'Mengirim...'; btn.disabled = true; btn.classList.add('btn-loading'); }
 updateAttendanceLocationStatus('Mengirim absensi '+tipe.toLowerCase()+'. Mohon tunggu...', '');
 showToast('Absensi sedang dikirim...');
 function resetAttendanceButton() {
 _attendanceSubmitting = false;
 if (btn) { btn.textContent = 'Kirim Absensi'; btn.disabled = false; btn.classList.remove('btn-loading'); }
 }
 function doSubmitAttendance() {
 if (btn) { btn.textContent = 'Mengirim...'; btn.disabled = true; btn.classList.add('btn-loading'); }
 gasCall('submitAbsensiCamera', [currentUser.id, currentUser.nama, tipe, '', _attendanceLocation.lat, _attendanceLocation.lng, _attendanceLocation.accuracy, new Date().toISOString(), tipe === 'PULANG' ? _workCheckoutAnswers : []], function(res) {
 // Gangguan koneksi bukan penolakan server: cek dulu apakah tap sudah tercatat.
 if (res && res.success === false && !res.status && !res.code && pesanKoneksiGagal(res.msg)) { cekTapSetelahKoneksiPutus(res.msg); return; }
 finishAttendanceSubmit(res);
 }, function(err) {
 cekTapSetelahKoneksiPutus(err && err.message);
 });
 }
 function cekTapSetelahKoneksiPutus(pesanAsli) {
 gasCall('getAbsensiCameraToday', [currentUser.id], function(check) {
 var latest = check && check.data && check.data.find(function(item) { return item.tipe === tipe; });
 if (latest) {
 finishAttendanceSubmit({
 success: latest.status === 'DITERIMA',
 status: latest.status,
 jam: latest.jam,
 distance: latest.distance || latest.jarak || 0,
 radius: latest.radius || 0,
 msg: latest.catatan || (latest.status === 'DITERIMA' ? 'Absensi diterima' : 'Absensi ditolak')
 });
 return;
 }
 resetAttendanceButton();
 if (tipe === 'PULANG' && typeof workChecklistAfterAttendance === 'function') workChecklistAfterAttendance({ success:false, msg:'Status absensi belum pasti. Periksa Status Hari Ini sebelum mengirim ulang.' });
 tapBelumPasti(pesanAsli);
 }, function() {
 resetAttendanceButton();
 if (tipe === 'PULANG' && typeof workChecklistAfterAttendance === 'function') workChecklistAfterAttendance({ success:false, msg:'Koneksi gagal. Periksa Status Hari Ini sebelum mengirim ulang.' });
 tapBelumPasti(pesanAsli);
 });
 }
 function tapBelumPasti(pesanAsli) {
 keluarLayarPenuhKamera();
 tampilkanHasilTap({
  jenis: 'warn', tipe: tipe, ulang: true,
  detail: 'Koneksi terputus sebelum server menjawab' + (pesanAsli ? ' (' + pesanAsli + ')' : '') + '. Lihat "Status Hari Ini" di bawah. Kalau tap ' + labelTipeTap(tipe) + ' belum muncul, tekan Tap ulang.'
 });
 updateAttendanceLocationStatus('Status tap belum pasti. Periksa Status Hari Ini.', '');
 showToast('Status tap belum pasti');
 loadAttendanceToday(true);
 }
 function finishAttendanceSubmit(res) {
 if (typeof workChecklistAfterAttendance === 'function' && tipe === 'PULANG') workChecklistAfterAttendance(res);
 if (res && res.success && typeof tipe !== 'undefined' && tipe === 'PULANG' && typeof workChecklistOpenAfterCheckout === 'function') {
  setTimeout(workChecklistOpenAfterCheckout, 900);
 }
 if (res && res.success && typeof tipe !== 'undefined' && tipe === 'MASUK') { setTimeout(cekShiftPopupAbsen, 1200); }
 resetAttendanceButton();
 if (!res || res.success === false) {
 var alasan = alasanTapDitolak(res, tipe);
 // Tanpa toast: alasan sudah tertulis besar di kotak merah, toast justru menutupinya.
 tampilkanHasilTap({ jenis: 'bad', tipe: tipe, detail: alasan, ulang: tapBolehDiulang(res) });
 updateAttendanceLocationStatus('Tap ditolak: ' + alasan, 'bad');
 loadAttendanceToday(true);
 return;
 }
 var jamTap = jamTapTeks(res.jam) || jamAbsenSekarang();
 tampilkanHasilTap({
  jenis: 'ok', tipe: tipe, jam: jamTap, eventId: res.id || '',
  detail: 'Absen ' + labelTipeTap(tipe) + ' tercatat' + (res.distance !== undefined && res.distance !== null ? '. Jarak dari kantor ' + Math.round(res.distance || 0) + ' m.' : '.')
 });
 updateAttendanceLocationStatus('Tap berhasil ' + jamTap + '. Jarak kantor: '+Math.round(res.distance || 0)+' meter.', 'ok');
 var bulanKey = attendanceMonthKey(new Date());
 clearAttendanceMatrixCache(currentUser.id, bulanKey);
 showToast('Tap berhasil ' + jamTap);
 keluarLayarPenuhKamera();
 loadShiftSaya();
 notifyAttendanceOwner(res.id || '');
 // Foto jangan dibuang: simpan di memori untuk diunggah ke penyimpanan. Kalau
 // unggahan gagal, tombol "Kirim Ulang Foto" memakai data ini.
 _pendingAttendancePhoto = _attendancePhotoData ? {
  eventId: res.id || '',
  tipe: tipe,
  dataUrl: _attendancePhotoData,
  takenAt: _attendancePhotoTakenAt || new Date().toISOString()
 } : null;
 _attendancePhotoData = '';
 _attendancePhotoTakenAt = '';
 syncAttendanceSubmitState();
 sendAttendancePhoto();
 loadAttendanceToday();
 refreshAttendanceMatrixIfOpen(currentUser.id, bulanKey);
 }
 setTimeout(doSubmitAttendance, 0);
}

// Notifikasi Owner tidak boleh menggagalkan atau memperlambat absensi karyawan.
// Edge Function melakukan validasi event + pencegahan kirim ganda. Bila layanan
// Telegram sedang bermasalah, absensi tetap sah dan kegagalan tercatat di server.
function notifyAttendanceOwner(eventId) {
 if (!eventId) {
  console.warn('Notifikasi Telegram dilewati: ID absensi tidak tersedia.');
  return;
 }
 gasCall('notifyAttendanceTelegram', [eventId], function(res) {
  if (!res || res.success === false) {
   console.warn('Notifikasi Telegram belum terkirim:', (res && res.msg) || 'balasan tidak valid');
  }
 }, function(err) {
  console.warn('Notifikasi Telegram gagal dipanggil:', err && err.message ? err.message : err);
 });
}

// ===== Unggah foto absensi ke penyimpanan (Supabase Storage) =================
// Alur: tap absensi diterima server -> foto diunggah ke penyimpanan
// (js/photo-storage.js) -> metadata + tautan dicatat lewat RPC attachAbsensiPhoto.
// Kalau gagal, penyebab ASLI ditampilkan dan foto bisa dikirim ulang selama
// halaman belum di-refresh (foto disimpan di memori, bukan database).
function updateAttendancePhotoStatus(text, state) {
 var el = document.getElementById('attendance-photo-status');
 if (!el) return;
 if (!text) {
  el.style.display = 'none';
  el.textContent = '';
  el.className = 'camera-status';
  return;
 }
 el.style.display = 'block';
 el.className = 'camera-status' + (state ? ' ' + state : '');
 el.textContent = text;
}

function sendAttendancePhoto() {
 var p = _pendingAttendancePhoto;
 if (!p || _attendancePhotoUploading) return;
 // Fitur belum diaktifkan Owner -> tidak ada unggahan dan tidak ada pesan,
 // supaya tampilan absensi karyawan tetap bersih.
 if (!photoStorageEnabled()) return;
 if (!p.eventId) {
  updateAttendancePhotoStatus('Foto belum bisa disimpan: server tidak mengirim ID absensi. Tarik layar untuk memuat ulang, lalu hubungi Owner.', 'bad');
  return;
 }
 if (!photoStorageConfigured()) {
  updateAttendancePhotoStatus('Foto belum tersimpan: koneksi Supabase Storage belum tersedia.', '');
  return;
 }
 _attendancePhotoUploading = true;
 updateAttendancePhotoStatus('Menyimpan foto ke penyimpanan... Mohon tunggu.', '');
 photoStorageUpload({ userId: currentUser.id, eventId: p.eventId, tipe: p.tipe, dataUrl: p.dataUrl, takenAt: p.takenAt }, function(err, up) {
  if (err) {
   _attendancePhotoUploading = false;
   markAttendancePhotoFailed(err.message);
   return;
  }
  gasCall('attachAbsensiPhoto', [p.eventId, up.path, up.url, up.mime, up.size, up.sha256, up.provider || 'SUPABASE', p.takenAt], function(r) {
   _attendancePhotoUploading = false;
   if (!r || r.success === false) {
    markAttendancePhotoFailed((r && r.msg) || 'Gagal mencatat tautan foto ke database.');
    return;
   }
   _pendingAttendancePhoto = null;
   updateAttendancePhotoStatus('Foto absensi tersimpan.', 'ok');
   showToast('Foto absensi tersimpan');
   cacheClear('getAbsensiCameraToday' + JSON.stringify([currentUser.id]));
   loadAttendanceToday(true);
  }, function() {
   _attendancePhotoUploading = false;
   markAttendancePhotoFailed('Foto terkirim ke penyimpanan, tapi tautannya gagal dicatat ke database (koneksi ke server terputus).');
  });
 });
}

function markAttendancePhotoFailed(message) {
 var p = _pendingAttendancePhoto;
 var pesan = String(message || 'Penyebab tidak diketahui');
 updateAttendancePhotoStatus('Foto GAGAL disimpan: ' + pesan, 'bad');
 showToast('Foto absensi belum tersimpan');
 if (p && p.eventId) {
  gasCall('markAbsensiPhotoFailed', [p.eventId, pesan.slice(0, 500)], function() { loadAttendanceToday(); }, function() { loadAttendanceToday(); });
 }
}

function retryAttendancePhoto(eventId) {
 if (!_pendingAttendancePhoto) {
  showToast('Foto sudah tidak ada di perangkat ini, tidak bisa dikirim ulang');
  return;
 }
 if (eventId && _pendingAttendancePhoto.eventId && eventId !== _pendingAttendancePhoto.eventId) {
  showToast('Foto yang tersimpan di perangkat bukan untuk absensi ini');
  return;
 }
 sendAttendancePhoto();
}

function attendancePhotoAttr(url) {
 return String(url || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function openAttendancePhoto(path) {
 var popup = null;
 try { popup = window.open('', '_blank'); } catch (e) { popup = null; }
 photoStorageCreateSignedUrl(path, function(err, signedUrl) {
  if (err || !signedUrl) {
   if (popup) popup.close();
   showToast((err && err.message) || 'Foto tidak dapat dibuka');
   return;
  }
  if (popup) {
   popup.opener = null;
   popup.location.replace(signedUrl);
  } else {
   window.location.href = signedUrl;
  }
 });
}

function attendancePhotoRowHtml(r) {
 if (!r || r.status !== 'DITERIMA') return '';
 if (r.provider === 'SUPABASE' && r.photoPath) {
  return '<div style="margin-top:4px"><button type="button" class="btn btn-secondary attendance-retry-btn" onclick="openAttendancePhoto(\'' + attendancePhotoAttr(r.photoPath) + '\')">Lihat Foto Absensi</button></div>';
 }
 if (r.fotoUrl) {
  return '<div style="margin-top:4px"><a href="' + attendancePhotoAttr(r.fotoUrl) + '" target="_blank" rel="noopener" style="font-size:11px;color:var(--blue);font-weight:600">Lihat Foto Absensi</a></div>';
 }
 // Selama penyimpanan foto belum diaktifkan, jangan tampilkan status foto sama
 // sekali (biar tidak ada tulisan "belum tersimpan" di layar karyawan).
 if (!photoStorageEnabled()) return '';
 // Foto yang sudah dihapus otomatis: tidak ada tulisan apa pun. Keputusan Ko 26 Des 2026:
 // lama penyimpanan foto cukup diatur sistem, tidak ditampilkan di layar karyawan.
 if (r.uploadStatus === 'EXPIRED') return '';
 var bisaKirimUlang = !!(_pendingAttendancePhoto && r.id && _pendingAttendancePhoto.eventId === r.id);
 var teks = r.uploadStatus === 'FAILED'
  ? 'Foto belum tersimpan: ' + (r.uploadError || 'penyebab tidak dicatat')
  : 'Foto belum tersimpan (menunggu dikirim)';
 return '<div style="margin-top:4px;font-size:11px;color:#b42318;font-weight:600">' + attendancePhotoAttr(teks) + '</div>' +
  (bisaKirimUlang ? '<button type="button" class="btn btn-secondary attendance-retry-btn" onclick="retryAttendancePhoto(\'' + esc(r.id) + '\')">Kirim Ulang Foto</button>' : '');
}

function loadAttendanceToday(forceFresh) {
 var el = document.getElementById('attendance-today');
 if (!el || !currentUser) return;
 el.innerHTML = '<div class="empty-state"><div class="empty-icon"></div>Memuat...</div>';
 // Token tambahan membuat pembacaan setelah unggah foto tidak bergabung dengan
 // request PENDING lama yang mungkin masih berjalan. Backend hanya memakai argumen pertama.
 var requestArgs = forceFresh ? [currentUser.id, 'fresh-' + Date.now()] : [currentUser.id];
 gasCall('getAbsensiCameraToday', requestArgs, function(res) {
 var data = (res && res.data) || [];
 _attendanceTodayRows = data;
 sesuaikanJamHasilTap(data);
 if (!data.length) {
 el.innerHTML = '<div class="empty-state"><div class="empty-icon"></div>Belum ada absensi kamera hari ini</div>';
 return;
 }
 el.innerHTML = data.map(barisStatusHariIniHtml).join('');
 }, function() { el.innerHTML = '<div class="empty-state">Gagal memuat status hari ini</div>'; });
}

var _ownerAbsensiCache = {};

function toggleOwnerRekapDetail(userId, bulanKey, targetId, btnId) {
 var target = document.getElementById(targetId);
 var btn = document.getElementById(btnId);
 if (!target || !btn) return;
 if (!userId) {
 showToast('ID karyawan tidak ditemukan di data rekap');
 return;
 }
 if (target.style.display === 'block') {
 target.style.display = 'none';
 btn.textContent = 'Lihat Detail';
 return;
 }
 target.style.display = 'block';
 btn.textContent = 'Tutup Detail';

 var cacheKey = userId;
 var matrixUser = getAttendanceMatrixUserFromCache(userId, bulanKey);
 if (_ownerAbsensiCache[cacheKey]) {
 if (hasAbsensiRecapMonth(_ownerAbsensiCache[cacheKey], bulanKey)) {
 target.innerHTML = renderAbsensiDetailHtml(attendanceRecapWithoutApprovedAbsences(_ownerAbsensiCache[cacheKey], matrixUser && matrixUser.user, bulanKey), bulanKey, targetId);
 } else {
 target.innerHTML = renderAttendanceLiveDetailForUser(userId, bulanKey, targetId);
 }
 return;
 }

 target.innerHTML = skelCards(2);
 gasCall('getAbsensiRekap', [userId], function(res) {
 _ownerAbsensiCache[cacheKey] = res;
 if (hasAbsensiRecapMonth(res, bulanKey)) {
 target.innerHTML = renderAbsensiDetailHtml(attendanceRecapWithoutApprovedAbsences(res, matrixUser && matrixUser.user, bulanKey), bulanKey, targetId);
 } else {
 target.innerHTML = renderAttendanceLiveDetailForUser(userId, bulanKey, targetId);
 }
 }, function() {
 var liveHtml = renderAttendanceLiveDetailForUser(userId, bulanKey, targetId);
 target.innerHTML = liveHtml || '<div class="empty-state" style="padding:12px">Gagal memuat detail absensi</div>';
 });
}

var _attendanceMatrixCache = {};
var _attendanceRecapCache = {};
var _attendanceEmployeeRecapCache = {};

var _attendanceMatrixCanEdit = false;

function attendanceMonthKey(dateObj) {
 dateObj = dateObj || new Date();
 return dateObj.getFullYear() + '-' + String(dateObj.getMonth() + 1).padStart(2, '0');
}

function clearAttendanceMatrixCache(userId, bulanKey) {
 bulanKey = bulanKey || attendanceMonthKey(new Date());
 Object.keys(_attendanceMatrixCache).forEach(function(key) {
 if (key === 'all:' + bulanKey || key === String(userId) + ':' + bulanKey) delete _attendanceMatrixCache[key];
 });
 delete _attendanceRecapCache[bulanKey];
 if (userId) delete _attendanceEmployeeRecapCache[String(userId)];
 cacheClear('getAbsensiMatrix' + JSON.stringify([bulanKey]));
 cacheClear('getRekapBulananSemua' + JSON.stringify([bulanKey]));
 if (userId) cacheClear('getAbsensiMatrixUser' + JSON.stringify([userId, bulanKey]));
 if (userId) cacheClear('getAbsensiRekap' + JSON.stringify([userId]));
}

function refreshAttendanceMatrixIfOpen(userId, bulanKey) {
 clearAttendanceMatrixCache(userId, bulanKey);
 var active = document.querySelector('.screen.active');
 if (active && active.id === 's-catatan-kehadiran') loadAttendanceMatrix(true);
}

function fillAttendanceMonthSelect() {
 var sel = document.getElementById('att-matrix-bulan');
 if (!sel || sel.options.length) return;
 var now = new Date();
 var names = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
 for (var i = 0; i < 6; i++) {
 var d = new Date(now.getFullYear(), now.getMonth() - i, 1);
 var key = d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0');
 var opt = document.createElement('option');
 opt.value = key;
 opt.textContent = names[d.getMonth()] + ' ' + d.getFullYear();
 sel.appendChild(opt);
 }
}

function loadAttendanceMatrix(force) {
 if (!currentUser) return;
 fillAttendanceMonthSelect();
 var sel = document.getElementById('att-matrix-bulan');
 var bulanKey = sel ? sel.value : '';
 var el = document.getElementById('att-matrix-content');
 var summary = document.getElementById('att-matrix-summary');
 _attendanceMatrixCanEdit = currentUser.bagian === 'Owner' || currentUser.bagian === 'Finance';
 if (!el) return;
 if (summary) summary.innerHTML = '';
 var cacheKey = (_attendanceMatrixCanEdit ? 'all' : currentUser.id) + ':' + bulanKey;
 if (force) {
  clearAttendanceMatrixCache(_attendanceMatrixCanEdit ? null : currentUser.id, bulanKey);
 }
 if (!force && _attendanceMatrixCache[cacheKey]) {
 renderAttendanceMatrixWithRecap(_attendanceMatrixCache[cacheKey], bulanKey);
 return;
 }
 el.innerHTML = skelCards(5);
 var action = _attendanceMatrixCanEdit ? 'getAbsensiMatrix' : 'getAbsensiMatrixUser';
 var args = _attendanceMatrixCanEdit ? [bulanKey] : [currentUser.id, bulanKey];
 gasCall(action, args, function(res) {
 if (!res || !res.success) {
 var msg = res && (res.msg || res.error) ? (res.msg || res.error) : 'Gagal memuat catatan kehadiran';
 if (msg.indexOf('Unknown action') !== -1) msg = 'Endpoint Catatan Kehadiran belum ada di GAS. Paste dan deploy Code.gs terbaru dulu.';
 el.innerHTML = '<div class="empty-state"><div class="empty-icon"></div>'+msg+'</div>';
 return;
 }
 _attendanceMatrixCache[cacheKey] = res;
 renderAttendanceMatrixWithRecap(res, bulanKey);
 }, function() {
 el.innerHTML = '<div class="empty-state">Koneksi gagal saat memuat catatan</div>';
 });
}

function buildAttendanceRecapMap(res) {
 var map = {};
 ((res && res.data) || []).forEach(function(r) {
 var userId = r.id || r.userId || r.user_id || r.ID || '';
 if (userId) map[String(userId)] = r;
 });
 return map;
}

function renderAttendanceMatrixWithRecap(matrixRes, bulanKey) {
 if (!_attendanceMatrixCanEdit) {
 var employeeKey = currentUser ? String(currentUser.id) : '';
 if (!employeeKey) {
 renderAttendanceMatrix(matrixRes);
 return;
 }
 if (_attendanceEmployeeRecapCache[employeeKey]) {
 matrixRes.employeeAbsensiRekap = _attendanceEmployeeRecapCache[employeeKey];
 matrixRes.employeeRecapLoading = false;
 renderAttendanceMatrix(matrixRes);
 return;
 }
 matrixRes.employeeRecapLoading = true;
 renderAttendanceMatrix(matrixRes);
 gasCall('getAbsensiRekap', [employeeKey], function(res) {
 _attendanceEmployeeRecapCache[employeeKey] = res;
 matrixRes.employeeAbsensiRekap = res;
 matrixRes.employeeRecapLoading = false;
 var active = document.querySelector('.screen.active');
 var sel = document.getElementById('att-matrix-bulan');
 if (active && active.id === 's-catatan-kehadiran' && (!sel || sel.value === bulanKey)) {
 renderAttendanceMatrix(matrixRes);
 }
 }, function() {
 matrixRes.employeeRecapLoading = false;
 renderAttendanceMatrix(matrixRes);
 });
 return;
 }
 var cached = _attendanceRecapCache[bulanKey];
 if (cached) {
 matrixRes.rekapByUser = cached;
 matrixRes.rekapLoading = false;
 renderAttendanceMatrix(matrixRes);
 return;
 }
 matrixRes.rekapByUser = {};
 matrixRes.rekapLoading = true;
 renderAttendanceMatrix(matrixRes);
 gasCall('getRekapBulananSemua', [bulanKey], function(res) {
 _attendanceRecapCache[bulanKey] = buildAttendanceRecapMap(res);
 matrixRes.rekapByUser = _attendanceRecapCache[bulanKey];
 matrixRes.rekapLoading = false;
 var active = document.querySelector('.screen.active');
 var sel = document.getElementById('att-matrix-bulan');
 if (active && active.id === 's-catatan-kehadiran' && (!sel || sel.value === bulanKey)) {
 renderAttendanceMatrix(matrixRes);
 }
 }, function() {
 matrixRes.rekapLoading = false;
 renderAttendanceMatrix(matrixRes);
 });
}

function attendanceTimeToMinutes(value) {
 var match = String(value || '').match(/^(\d{1,2}):(\d{2})/);
 if (!match) return null;
 var hours = parseInt(match[1], 10);
 var minutes = parseInt(match[2], 10);
 if (isNaN(hours) || isNaN(minutes)) return null;
 return (hours * 60) + minutes;
}

function attendanceDayIsLate(item, dateObj) {
 if (item && item.izinTelat) return false;
 if (!item) return false;
 if (item.telat === true || String(item.telat).toLowerCase() === 'true') return true;
 if (!item.masuk || (dateObj && dateObj.getDay() === 0)) return false;
 var actualMinutes = attendanceTimeToMinutes(item.masuk);
 var scheduleMinutes = attendanceTimeToMinutes(item.jadwalMasuk || '08:00');
 return actualMinutes !== null && scheduleMinutes !== null && actualMinutes > scheduleMinutes;
}

function renderAttendanceMatrix(res) {
 window.lateLeaveMatrix = res;
 var el = document.getElementById('att-matrix-content');
 var summary = document.getElementById('att-matrix-summary');
 if (!el) return;
 var users = res.users || [];
 if (summary) {
 summary.innerHTML =
 '<div class="attendance-summary-grid">'+
 '<div class="card"><b>'+users.length+'</b><span>Karyawan</span></div>'+
 '<div class="card"><b>'+((res.totalMasuk||0)+(res.totalPulang||0))+'</b><span>Total Tap</span></div>'+
 '</div>'+
 (_attendanceMatrixCanEdit ? '<div class="attendance-action-row"><button class="btn btn-gold attendance-import-btn" onclick="importAttendanceUploadToApp()">Impor Fingerprint</button><button class="btn btn-primary attendance-process-btn" onclick="processAttendanceAppRecap()">Proses ke Rekap Resmi</button></div>' : '');
 }
 if (!users.length) {
 el.innerHTML = '<div class="empty-state"><div class="empty-icon"></div>Belum ada data absensi bulan ini</div>';
 return;
 }
 var monthParts = String(res.bulan || '').split('-');
 var year = parseInt(monthParts[0], 10);
 var month = parseInt(monthParts[1], 10);
 var firstDay = new Date(year, month - 1, 1).getDay();
 var leadingBlank = (firstDay + 6) % 7; // Monday-first calendar
 var dayNames = ['Sen','Sel','Rab','Kam','Jum','Sab','Min'];
 function attendanceDayStatus(item, masuk, pulang, dateObj) {
 var hasTap = !!(masuk || pulang);
 if (item.leaveApproved && !hasTap) return { cls:' filled leave-approved', symbol:'I', title:item.leaveApproved === 'SAKIT' ? 'Sakit disetujui' : 'Izin disetujui' };
 if (item.izinTelat) return {cls:" filled leave-approved",symbol:"I",title:"Izin datang terlambat"};
 if (item.anomali && !hasTap) return { cls:' anomaly', symbol:'!', title:'Tap anomali' };
 if (item.rejected && !hasTap) return { cls:' rejected', symbol:'&times;', title:'Ditolak' };
 if (item.absen && !hasTap) return { cls:' absent', symbol:'A', title:'Absen' };
 if (attendanceDayIsLate(item, dateObj)) return { cls:' filled late', symbol:'!', title:item.lembur ? 'Telat dan lembur' : 'Telat' };
 if (item.lembur) return { cls:' filled overtime', symbol:'+', title:'Lembur' };
 if (masuk && pulang) return { cls:' filled complete', symbol:uiIcon('check', 'attendance-state-icon'), title:'Lengkap' };
 if (masuk) return { cls:' filled partial', symbol:'&hellip;', title:'Belum pulang' };
 if (pulang) return { cls:' filled partial', symbol:'?', title:'Tanpa masuk' };
 return { cls:'', symbol:'&middot;', title:'Belum ada data' };
 }
 var html = users.map(function(u) {
 var days = '';
 dayNames.forEach(function(name) {
 days += '<div class="att-weekday">'+name+'</div>';
 });
 for (var b = 0; b < leadingBlank; b++) {
 days += '<div class="att-day att-blank"></div>';
 }
 for (var d = 1; d <= res.days; d++) {
 if (u.tglMasuk && res.bulan + '-' + String(d).padStart(2, '0') < u.tglMasuk) {
  days += '<div class="att-day att-not-employed" title="Belum mulai bekerja"><span>'+d+'</span><small>-</small><small>-</small><em>-</em></div>';
  continue;
 }
 var item = (u.days && u.days[d]) || {};
 var masuk = item.masuk || '';
 var pulang = item.pulang || '';
 var hasTap = !!(masuk || pulang);
 var dateObj = new Date(year, month - 1, d);
 var status = attendanceDayStatus(item, masuk, pulang, dateObj);
 var statusClass = status.cls;
 var statusSymbol = status.symbol;
 var statusTitle = status.title;
 if (dateObj.getDay() === 0) statusClass += ' sunday';
 var click = ' onclick="openAttendanceDayInfo(&quot;'+esc(u.id)+'&quot;,'+d+')"';
 days += '<button class="att-day'+statusClass+'" title="'+statusTitle+'"'+click+(_attendanceMatrixCanEdit?'':' type="button"')+'>'+
 '<span>'+d+'</span><small>'+(masuk ? masuk.substring(0,5) : '-')+'</small><small>'+(pulang ? pulang.substring(0,5) : '-')+'</small><em>'+statusSymbol+'</em>'+(item.leaveNote?'<small class="att-leave-note">'+esc(lateLeaveStatus(item.leaveNote.status))+': '+esc(item.leaveNote.alasan)+'</small>':'')+'</button>';
 }
 return '<div class="card att-user-card" data-search="'+(u.nama+' '+u.bagian+' '+u.jabatan).toLowerCase()+'">'+
 '<div class="att-user-head"><div><b>'+u.nama+'</b><p>'+u.jabatan+' · '+u.bagian+'</p></div></div>'+
 '<div class="att-grid">'+days+'</div>'+
 renderAttendanceUserRecap(u, res)+
 '</div>';
 }).join('');
 if (_attendanceMatrixCanEdit) {
 el.innerHTML = '<div class="att-desktop-layout"><div class="att-desktop-main">'+html+'</div><aside class="att-desktop-side">'+renderAttendanceLegend()+'</aside></div>';
 } else {
 el.innerHTML = html;
 }
 filterAttendanceMatrix();
}

function estimateAttendanceScoreFromLiveRecap(liveRecap) {
 if (!liveRecap || !liveRecap.hasData) return null;
 var score = 100;
 score -= (parseInt(liveRecap.absen || 0, 10) || 0) * 15;
 score -= (parseInt(liveRecap.telat || 0, 10) || 0) * 2;
 return Math.max(0, Math.min(100, score));
}

function attendanceScoreLabel(r, liveRecap) {
 var raw = r && (r.skor != null && r.skor !== '' ? r.skor : (r.finalScore != null && r.finalScore !== '' ? r.finalScore : null));
 var score = parseInt(raw, 10);
 if (!isNaN(score) && score > 0) return score + '/100';
 var estimated = estimateAttendanceScoreFromLiveRecap(liveRecap);
 if (estimated != null) return estimated + '/100';
 return '-/100';
}

function renderAttendanceUserRecap(u, res) {
 if (!_attendanceMatrixCanEdit) {
 var employeeLiveRecap = buildAttendanceMatrixRecap(u, res);
 if (res.employeeRecapLoading && !employeeLiveRecap.hasData) return '<div class="att-recap att-recap-muted">Memuat rekap kehadiran...</div>';
 if (res.employeeAbsensiRekap && hasAbsensiRecapMonth(res.employeeAbsensiRekap, res.bulan)) {
 return '<div class="att-recap">'+renderAbsensiDetailHtml(attendanceRecapWithoutApprovedAbsences(res.employeeAbsensiRekap, u, res.bulan), res.bulan, 'att-personal-rekap')+'</div>';
 }
 if (employeeLiveRecap.hasData) return renderAttendanceLivePersonalRecap(u, res, employeeLiveRecap);
 return '<div class="att-recap att-recap-muted">Rekap '+labelBulanKey(res.bulan || '')+' belum tersedia.</div>';
 }
 var liveRecap = buildAttendanceMatrixRecap(u, res);
 if (res.rekapLoading && !liveRecap.hasData) return '<div class="att-recap att-recap-muted">Memuat ringkasan rekap...</div>';
 var r = res.rekapByUser && res.rekapByUser[String(u.id)];
 if (!r && !liveRecap.hasData) return '<div class="att-recap att-recap-muted">Rekap bulanan belum tersedia.</div>';
 if (!r) r = { nama: u.nama, jabatan: u.jabatan, bagian: u.bagian };
 var hadir = parseInt(r.hadir || 0, 10) || 0;
 var telat = parseInt(r.telat || 0, 10) || 0;
 var absen = parseInt(r.absen || 0, 10) || 0;
 if (res.rekapByUser && res.rekapByUser[String(u.id)]) absen = Math.max(0, absen - attendanceApprovedAbsenceDates(u, res.bulan).length);
 var lembur = (parseInt(r.lemburPulang || 0, 10) || 0) + (parseInt(r.lemburMinggu || 0, 10) || 0) + (parseInt(r.lemburLibur || 0, 10) || 0);
 if (liveRecap.hasData) {
 hadir = Math.max(hadir, liveRecap.hadir);
 telat = Math.max(telat, liveRecap.telat);
 absen = Math.max(absen, liveRecap.absen);
 lembur = Math.max(lembur, liveRecap.lembur);
 }
 var denda = parseInt(r.totalDenda || 0, 10) || 0;
 var reward = (parseInt(r.totalReward || 0, 10) || 0) + (parseInt(r.bonusKerajinan || 0, 10) || 0);
 var skorLabel = attendanceScoreLabel(r, liveRecap);
 var userId = r.id || r.userId || r.user_id || r.ID || u.id || '';
 var safeId = String(userId || u.nama || '').replace(/[^a-zA-Z0-9_-]/g, '');
 var bulanKey = res.bulan || '';
 var safeMonth = String(bulanKey).replace(/[^a-zA-Z0-9_-]/g, '');
 var detailId = 'att-rekap-detail-' + safeId + '-' + safeMonth;
 var btnId = 'att-rekap-btn-' + safeId + '-' + safeMonth;
 return '<div class="att-recap">'+
 '<div class="att-recap-head"><div><b>'+cleanDisplayText(r.nama || u.nama || '')+'</b><p>'+cleanDisplayText(r.jabatan || u.jabatan || '')+' &middot; '+cleanDisplayText(r.bagian || u.bagian || '')+'</p></div><span>'+skorLabel+'</span></div>'+ 
 '<div class="att-recap-grid">'+
 '<div class="att-recap-metric att-recap-green"><b>'+hadir+'</b><span>Hadir</span></div>'+
 '<div class="att-recap-metric att-recap-yellow"><b>'+telat+'</b><span>Telat</span></div>'+
 '<div class="att-recap-metric att-recap-red"><b>'+absen+'</b><span>Absen</span></div>'+
 '<div class="att-recap-metric att-recap-purple"><b>'+lembur+'</b><span>Lembur</span></div>'+
 '</div>'+
 '<div class="att-recap-row att-recap-denda"><span>Denda & Potongan Izin</span><b>- Rp '+denda.toLocaleString('id-ID')+'</b></div>'+
 '<div class="att-recap-row att-recap-reward"><span>Estimasi Penghargaan</span><b>+ Rp '+reward.toLocaleString('id-ID')+'</b></div>'+
 '<button id="'+btnId+'" class="btn btn-sm btn-primary att-recap-btn" onclick="toggleOwnerRekapDetail(\''+esc(userId)+'\',\''+esc(bulanKey)+'\',\''+detailId+'\',\''+btnId+'\')">Lihat Detail</button>'+
 '<div id="'+detailId+'" class="att-recap-detail" style="display:none"></div>'+
 '</div>';
}

function hasAbsensiRecapMonth(absensiRes, bulanKey) {
 var requestedMonth = String(bulanKey || '');
 if (!requestedMonth || !absensiRes || !absensiRes.data || !absensiRes.data.length) return false;
 return absensiRes.data.some(function(x){ return String(x.bulan || '') === requestedMonth; });
}

function attendanceApprovedAbsenceDates(u, bulanKey) {
 var dates = [];
 Object.keys(u && u.days || {}).forEach(function(day) {
  var item = u.days[day];
  if (item.leaveApproved && item.absen && !item.masuk && !item.pulang)
   dates.push(bulanKey + '-' + String(day).padStart(2, '0'));
 });
 return dates;
}

// Koreksi tampilan rekap tanpa mengubah ledger absensi atau perhitungan payroll.
function attendanceRecapWithoutApprovedAbsences(rekap, u, bulanKey) {
 var dates = attendanceApprovedAbsenceDates(u, bulanKey);
 if (!rekap || !rekap.data || !dates.length) return rekap;
 var approved = Object.create(null);
 dates.forEach(function(date) { approved[date] = true; });
 var copy = Object.assign({}, rekap);
 copy.data = rekap.data.map(function(month) {
  if (month.bulan !== bulanKey) return month;
  var adjusted = Object.assign({}, month);
  var details = Array.isArray(month.detailAbsen) ? month.detailAbsen : [];
  var matched = Object.create(null);
  details.forEach(function(row) {
   var date = String(row.tanggal || row.tgl || '').slice(0, 10);
   if (approved[date]) matched[date] = true;
  });
  var count = details.length ? Object.keys(matched).length : dates.length;
  adjusted.totalAbsen = Math.max(0, (Number(month.totalAbsen) || 0) - count);
  adjusted.detailAbsen = details.filter(function(row) { return !approved[String(row.tanggal || row.tgl || '').slice(0, 10)]; });
  if (Array.isArray(month.mingguList)) adjusted.mingguList = month.mingguList.map(function(week) {
   if (!week.detail || !Array.isArray(week.detail.absen)) return week;
   return Object.assign({}, week, { detail: Object.assign({}, week.detail, {
    absen: week.detail.absen.filter(function(row) { return !approved[String(row.tanggal || row.tgl || '').slice(0, 10)]; })
   }) });
  });
  return adjusted;
 });
 return copy;
}

function renderAttendanceLivePersonalRecap(u, res, liveRecap) {
 var userId = u.id || (currentUser && currentUser.id) || '';
 var bulanKey = res.bulan || '';
 var safeId = String(userId || u.nama || '').replace(/[^a-zA-Z0-9_-]/g, '');
 var safeMonth = String(bulanKey).replace(/[^a-zA-Z0-9_-]/g, '');
 var detailId = 'att-live-detail-' + safeId + '-' + safeMonth;
 var btnId = 'att-live-btn-' + safeId + '-' + safeMonth;
 return '<div class="att-recap">'+
 '<div class="att-recap-head"><div><b>'+cleanDisplayText(u.nama || '')+'</b><p>'+cleanDisplayText(u.jabatan || '')+' &middot; '+cleanDisplayText(u.bagian || '')+'</p></div></div>'+
 '<div class="att-recap-grid">'+
 '<div class="att-recap-metric att-recap-green"><b>'+liveRecap.hadir+'</b><span>Hadir</span></div>'+
 '<div class="att-recap-metric att-recap-yellow"><b>'+liveRecap.telat+'</b><span>Telat</span></div>'+
 '<div class="att-recap-metric att-recap-red"><b>'+liveRecap.absen+'</b><span>Absen</span></div>'+
 '<div class="att-recap-metric att-recap-purple"><b>'+liveRecap.lembur+'</b><span>Lembur</span></div>'+
 '</div>'+
 '<button id="'+btnId+'" class="btn btn-sm btn-primary att-recap-btn" onclick="toggleLiveAttendanceDetail(\''+esc(userId)+'\',\''+esc(bulanKey)+'\',\''+detailId+'\',\''+btnId+'\')">Lihat Detail</button>'+
 '<div id="'+detailId+'" class="att-recap-detail" style="display:none"></div>'+
 '</div>';
}

function toggleLiveAttendanceDetail(userId, bulanKey, targetId, btnId) {
 var target = document.getElementById(targetId);
 var btn = document.getElementById(btnId);
 if (!target || !btn) return;
 if (target.style.display === 'block') {
 target.style.display = 'none';
 btn.textContent = 'Lihat Detail';
 return;
 }
 target.style.display = 'block';
 btn.textContent = 'Tutup Detail';
 target.innerHTML = renderAttendanceLiveDetailForUser(userId, bulanKey, targetId);
}

function getAttendanceMatrixUserFromCache(userId, bulanKey) {
 userId = String(userId || '');
 bulanKey = String(bulanKey || '');
 var cacheKeys = ['all:' + bulanKey, userId + ':' + bulanKey];
 for (var k = 0; k < cacheKeys.length; k++) {
 var matrix = _attendanceMatrixCache[cacheKeys[k]];
 var users = (matrix && matrix.users) || [];
 for (var i = 0; i < users.length; i++) {
 if (String(users[i].id || '') === userId) return { user: users[i], matrix: matrix };
 }
 }
 return null;
}

function renderAttendanceLiveDetailForUser(userId, bulanKey, scopeId) {
 var found = getAttendanceMatrixUserFromCache(userId, bulanKey);
 if (!found) return '<div class="att-recap att-recap-muted">Detail '+labelBulanKey(bulanKey)+' belum tersedia.</div>';
 return renderAttendanceLiveDetailHtml(found.user, found.matrix, scopeId);
}

function renderAttendanceLiveDetailHtml(u, res, scopeId) {
 var monthParts = String((res && res.bulan) || '').split('-');
 var year = parseInt(monthParts[0], 10);
 var month = parseInt(monthParts[1], 10);
 var totalDays = parseInt((res && res.days) || 0, 10) || 0;
 if (!year || !month || !totalDays || !u) return '<div class="att-recap att-recap-muted">Detail belum tersedia.</div>';
 var recap = buildAttendanceMatrixRecap(u, res);
 var rows = [];
 function rowStatus(item, dateObj) {
 var masuk = item.masuk || '';
 var pulang = item.pulang || '';
 var hasTap = !!(masuk || pulang);
 if (item.leaveApproved && !hasTap) return [item.leaveApproved === 'SAKIT' ? 'Sakit disetujui' : 'Izin disetujui', '#1d4ed8'];
 if (item.anomali && !hasTap) return ['Tap anomali', '#f59e0b'];
 if (item.rejected && !hasTap) return ['Ditolak', '#64748b'];
 if (item.absen && !hasTap) return ['Absen', '#ef4444'];
 if (item.izinTelat) return ['Izin datang terlambat', '#1d4ed8'];
 if (attendanceDayIsLate(item, dateObj)) return [item.lembur ? 'Telat dan lembur' : 'Telat', '#be123c'];
 if (item.lembur) return ['Lembur', '#7c3aed'];
 if (masuk && pulang) return ['Hadir lengkap', '#16a34a'];
 if (masuk) return ['Belum pulang', '#0e4fa3'];
 if (pulang) return ['Tanpa masuk', '#f59e0b'];
 return ['', ''];
 }
 for (var d = 1; d <= totalDays; d++) {
 var item = (u.days && u.days[d]) || {};
 var dateObj = new Date(year, month - 1, d);
 var status = rowStatus(item, dateObj);
 if (!status[0]) continue;
 rows.push({ day:d, masuk:item.masuk || '-', pulang:item.pulang || '-', label:status[0], color:status[1] });
 }
 if (!rows.length) return '<div class="att-recap att-recap-muted">Belum ada detail untuk '+labelBulanKey(res.bulan || '')+'.</div>';
 var html = '<div style="background:var(--blue-light);border-radius:10px;padding:14px;margin:10px 0 12px">';
 html += '<div class="attendance-month-title">'+uiIcon('calendar', 'inline-icon')+'<span>'+labelBulanKey(res.bulan || '')+'</span></div>';
 html += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px">';
 html += '<div style="background:#fff;border-radius:8px;padding:8px;text-align:center"><div style="font-size:20px;font-weight:800;color:#22c55e">'+recap.hadir+'</div><div style="font-size:10px;color:var(--text-muted)">Hari Hadir</div></div>';
 html += '<div style="background:#fff;border-radius:8px;padding:8px;text-align:center"><div style="font-size:20px;font-weight:800;color:#ef4444">'+recap.absen+'</div><div style="font-size:10px;color:var(--text-muted)">Hari Absen</div></div>';
 html += '<div style="background:#fff;border-radius:8px;padding:8px;text-align:center"><div style="font-size:20px;font-weight:800;color:#f59e0b">'+recap.telat+'</div><div style="font-size:10px;color:var(--text-muted)">Kali Telat</div></div>';
 html += '<div style="background:#fff;border-radius:8px;padding:8px;text-align:center"><div style="font-size:20px;font-weight:800;color:var(--blue)">'+recap.lembur+'</div><div style="font-size:10px;color:var(--text-muted)">Lembur</div></div>';
 html += '</div></div>';
 html += '<div style="font-size:11px;font-weight:700;color:var(--text-muted);margin-bottom:6px;letter-spacing:.05em">DETAIL HARIAN</div>';
 html += rows.map(function(r) {
 return '<div style="display:flex;justify-content:space-between;align-items:center;border:1px solid var(--gray-border);border-radius:8px;padding:9px 10px;margin-bottom:6px;background:#fff">'+
 '<div><div style="font-size:12px;font-weight:700;color:var(--text-dark)">Tanggal '+r.day+'</div><div style="font-size:11px;color:var(--text-muted);margin-top:2px">Masuk '+r.masuk.substring(0,5)+' &middot; Pulang '+r.pulang.substring(0,5)+'</div></div>'+
 '<span style="font-size:10px;background:'+r.color+'22;color:'+r.color+';padding:3px 8px;border-radius:999px;font-weight:800">'+r.label+'</span>'+
 '</div>';
 }).join('');
 return html;
}

function buildAttendanceMatrixRecap(u, res) {
 var out = { hadir: 0, telat: 0, absen: 0, lembur: 0, hasData: false };
 var monthParts = String(res.bulan || '').split('-');
 var year = parseInt(monthParts[0], 10);
 var month = parseInt(monthParts[1], 10);
 var totalDays = parseInt(res.days || 0, 10) || 0;
 if (!year || !month || !totalDays || !u || !u.days) return out;
 for (var d = 1; d <= totalDays; d++) {
 if (u.tglMasuk && res.bulan + '-' + String(d).padStart(2, '0') < u.tglMasuk) continue;
 var item = u.days[d] || {};
 var masuk = item.masuk || '';
 var pulang = item.pulang || '';
 var hasTap = !!(masuk || pulang);
 var isSunday = new Date(year, month - 1, d).getDay() === 0;
 if (item.leaveApproved && !hasTap) { out.hasData = true; continue; }
 if (item.absen && !hasTap) {
 out.absen++;
 out.hasData = true;
 continue;
 }
 if (item.lembur) {
 out.lembur++;
 out.hasData = true;
 }
 if (masuk && !isSunday) {
 out.hadir++;
 out.hasData = true;
 if (attendanceDayIsLate(item, new Date(year, month - 1, d))) out.telat++;
 }
 }
 return out;
}

function renderAttendanceLegend() {
 var rows = [
 { cls:'filled complete', symbol:uiIcon('check', 'attendance-state-icon'), title:'Hadir lengkap', desc:'Ada jam masuk dan jam pulang.' },
 { cls:'filled late', symbol:'!', title:'Telat', desc:'Jam masuk melewati jadwal.' },
 { cls:'anomaly', symbol:'!', title:'Tap anomali', desc:'Perlu dicek atau dikonfirmasi Finance.' },
 { cls:'filled overtime', symbol:'+', title:'Lembur', desc:'Ada catatan lembur pada hari tersebut.' },
 { cls:'absent', symbol:'A', title:'Absen', desc:'Tidak masuk atau tidak ada tap masuk.' },
 { cls:'filled leave-approved', symbol:'I', title:'Izin/Sakit disetujui', desc:'Pengajuan tidak masuk pada tanggal tersebut sudah disetujui.' },
 { cls:'rejected', symbol:'&times;', title:'Ditolak', desc:'Absensi ditolak oleh sistem.' },
 { cls:'filled partial', symbol:'&hellip;', title:'Belum pulang', desc:'Sudah tap masuk, belum ada tap pulang.' },
 { cls:'filled partial', symbol:'?', title:'Tanpa masuk', desc:'Ada tap pulang, tapi tidak ada tap masuk.' },
 { cls:'', symbol:'&middot;', title:'Belum ada data', desc:'Belum ada catatan pada tanggal itu.' },
 { cls:'sunday', symbol:'Min', title:'Hari Minggu', desc:'Kotak oranye menandai hari Minggu.' }
 ];
 return '<div class="card att-legend-card">'+
 '<div class="card-title"><div class="card-dot"></div>Keterangan Simbol</div>'+
 '<div class="att-legend-list">'+rows.map(function(r) {
 return '<div class="att-legend-item">'+
 '<span class="att-day '+r.cls+'"><em>'+r.symbol+'</em></span>'+
 '<div><b>'+r.title+'</b><p>'+r.desc+'</p></div>'+
 '</div>';
 }).join('')+'</div>'+
 '</div>';
}

function filterAttendanceMatrix() {
 var input = document.getElementById('att-matrix-search');
 var q = input ? input.value.toLowerCase().trim() : '';
 document.querySelectorAll('.att-user-card').forEach(function(card) {
 card.style.display = !q || (card.getAttribute('data-search') || '').indexOf(q) !== -1 ? 'block' : 'none';
 });
}

function openAttendanceEdit(userId, nama, bulanKey, day, masuk, pulang) {
 if (!_attendanceMatrixCanEdit) return;
 var tanggal = bulanKey + '-' + String(day).padStart(2,'0');
 var html =
 '<div class="att-modal-backdrop" id="att-edit-modal">'+
 '<div class="att-modal">'+
 '<h3>Edit Kehadiran</h3>'+
 '<p>'+nama+' · '+tanggal+'</p>'+
 '<button class="btn btn-secondary" onclick="openLateLeaveForDay(&quot;'+userId+'&quot;,&quot;'+tanggal+'&quot;,this)">Atur Izin Kedatangan</button>'+
 '<label>Jam Masuk</label><input class="form-input" id="att-edit-masuk" type="time" value="'+(masuk ? masuk.substring(0,5) : '')+'">'+
 '<label>Jam Pulang</label><input class="form-input" id="att-edit-pulang" type="time" value="'+(pulang ? pulang.substring(0,5) : '')+'">'+
 '<label>Catatan</label><input class="form-input" id="att-edit-note" placeholder="Contoh: koreksi manual Finance">'+
 '<div style="display:flex;gap:8px;margin-top:14px">'+
 '<button class="btn" id="att-edit-cancel" style="background:#eef2f6;color:#344054" onclick="closeAttendanceEdit()">Batal</button>'+
 '<button class="btn btn-primary" id="att-edit-save" onclick="saveAttendanceEdit(&quot;'+userId+'&quot;,&quot;'+tanggal+'&quot;)">Simpan</button>'+
 '<div id="att-edit-status" style="display:none;width:100%;font-size:12px;color:var(--text-muted);margin-top:2px;text-align:center">Menyimpan koreksi...</div>'+
 '</div></div></div>';
 document.body.insertAdjacentHTML('beforeend', html);
}

function closeAttendanceEdit() {
 var m = document.getElementById('att-edit-modal');
 if (m) m.remove();
}

function saveAttendanceEdit(userId, tanggal) {
 var masuk = document.getElementById('att-edit-masuk').value;
 var pulang = document.getElementById('att-edit-pulang').value;
 var note = document.getElementById('att-edit-note').value || '';
 var saveBtn = document.getElementById('att-edit-save');
 var cancelBtn = document.getElementById('att-edit-cancel');
 var statusEl = document.getElementById('att-edit-status');
 if (saveBtn) { saveBtn.textContent = 'Menyimpan...'; saveBtn.disabled = true; saveBtn.classList.add('btn-loading'); }
 if (cancelBtn) cancelBtn.disabled = true;
 if (statusEl) statusEl.style.display = 'block';
 gasCall('updateAbsensiMatrixDay', [userId, tanggal, masuk, pulang, note, currentUser ? currentUser.nama : '', true], function(res) {
 if (!res || !res.success) {
 if (saveBtn) { saveBtn.textContent = 'Simpan'; saveBtn.disabled = false; saveBtn.classList.remove('btn-loading'); }
 if (cancelBtn) cancelBtn.disabled = false;
 if (statusEl) statusEl.style.display = 'none';
 showToast(res && res.msg ? res.msg : 'Gagal menyimpan');
 return;
 }
 closeAttendanceEdit();
 var sel = document.getElementById('att-matrix-bulan');
 var bulanKey = sel ? sel.value : tanggal.substring(0, 7);
 clearAttendanceMatrixCache(userId, bulanKey);
 cacheClear('getAbsensiCameraToday'+JSON.stringify([userId]));
 cacheClearAction('getAbsensiRekap');
 cacheClearAction('getRekapBulananSemua');
 cacheClearAction('getPayrollPreview');
 cacheClearAction('getHomeData');
 showToast('Catatan kehadiran disimpan');
 loadAttendanceMatrix(true);
 }, function() {
 if (saveBtn) { saveBtn.textContent = 'Simpan'; saveBtn.disabled = false; saveBtn.classList.remove('btn-loading'); }
 if (cancelBtn) cancelBtn.disabled = false;
 if (statusEl) statusEl.style.display = 'none';
 showToast('Koneksi gagal saat menyimpan');
 });
}

function importAttendanceUploadToApp() {
 var sel = document.getElementById('att-matrix-bulan');
 var bulanKey = sel ? sel.value : '';
 if (!bulanKey) return;
 if (!confirm('Import data fingerprint dari sheet ABSENSI_UPLOAD ke absensi app bulan '+bulanKey+'? Data yang sudah ada akan dilewati agar tidak dobel.')) return;
 var btn = document.querySelector('.attendance-import-btn');
 if (btn) { btn.textContent = 'Mengimpor...'; btn.disabled = true; }
 gasCall('importAbsensiUploadToApp', [bulanKey, currentUser ? currentUser.nama : ''], function(res) {
 if (btn) { btn.textContent = 'Impor Fingerprint'; btn.disabled = false; }
 if (!res || !res.success) { showToast((res && res.msg) || 'Import gagal'); return; }
 clearAttendanceMatrixCache(null, bulanKey);
 showToast(res.msg || 'Import fingerprint selesai');
 loadAttendanceMatrix(true);
 }, function() {
 if (btn) { btn.textContent = 'Impor Fingerprint'; btn.disabled = false; }
 showToast('Koneksi gagal saat import fingerprint');
 });
}

function processAttendanceAppRecap() {
 if (!currentUser || (currentUser.bagian !== 'Owner' && currentUser.bagian !== 'Finance')) return;
 var sel = document.getElementById('att-matrix-bulan');
 var bulanKey = sel ? sel.value : attendanceMonthKey(new Date());
 if (!confirm('Proses absensi kamera bulan '+bulanKey+' ke rekap resmi? Data bulan ini akan disinkronkan ulang, SEKALIGUS menghitung SP & denda SP.')) return;
 var btn = document.querySelector('.attendance-process-btn');
 if (btn) { btn.textContent = 'Memproses...'; btn.disabled = true; }
 gasCall('processAbsensiAppToRekap', [bulanKey, currentUser.nama], function(res) {
 if (btn) { btn.textContent = 'Proses ke Rekap Resmi'; btn.disabled = false; }
 if (!res || !res.success) { showToast((res && res.msg) || 'Gagal proses rekap'); return; }
 clearAttendanceMatrixCache(null, bulanKey);
 cacheClear('getRekapBulananSemua' + JSON.stringify([bulanKey]));
 showToast('Rekap diperbarui: '+(res.rekapRows || 0)+' minggu · SP: '+(res.spEntries || 0)+' · Sanksi Berulang: '+(res.sanksiBerulang || 0));
 loadAttendanceMatrix(true);
 }, function() {
 if (btn) { btn.textContent = 'Proses ke Rekap Resmi'; btn.disabled = false; }
 showToast('Koneksi gagal saat proses rekap');
 });
}

// ===== PENGATURAN SHIFT ====================================================
var _shiftManagement = { shifts: [], employees: [] };
var _shiftSelectedEmployees = {};

function shiftTodayKey() {
 var d = new Date();
 return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}

// ===== Owner/Finance: izin "pilih shift sendiri" per karyawan (16 Nov 2026) =====
function loadShiftSelfList() {
 var box = document.getElementById('shift-self-list');
 if (!box) return;
 gasCall('getKaryawanPilihShift', [], function(res) {
  var rows = Array.isArray(res) ? res : (res && (res.data || res.rows)) || [];
  if (!rows.length) { box.innerHTML = '<div class="empty-state">Belum ada karyawan aktif</div>'; return; }
  box.innerHTML = rows.map(function(r) {
   var aktif = !!r.boleh_pilih_shift || !!r.bolehPilihShift;
   var nama = r.nama || '-';
   var ket = [r.jabatan, r.bagian].filter(Boolean).join(' - ');
   var shift = r.shift_hari_ini || r.shiftHariIni || '';
   var jam = r.jam_hari_ini || r.jamHariIni || '';
   return '<div class="shift-self-row">' +
    '<div class="shift-self-info"><b>'+nama+'</b><small>'+(ket || '-')+'</small>' +
    (shift ? '<small class="shift-self-now">'+shift+(jam ? ' · '+jam : '')+'</small>' : '') +
    '</div>' +
    '<button type="button" class="shift-self-toggle'+(aktif ? ' is-on' : '')+'" onclick="togglePilihShift(\''+(r.user_id || r.userId)+'\', '+(aktif ? 'false' : 'true')+')">' +
    (aktif ? 'Boleh (klik untuk matikan)' : 'Tidak boleh (klik untuk izinkan)') + '</button></div>';
  }).join('');
 }, function() {
  box.innerHTML = '<div class="empty-state">Gagal memuat daftar karyawan</div>';
 });
}

function togglePilihShift(userId, boleh) {
 if (!userId) return;
 gasCall('setBolehPilihShift', [userId, !!boleh], function(res) {
  if (!res || res.success === false) { showToast((res && res.msg) || 'Gagal mengubah izin'); return; }
  showToast((res.nama || 'Karyawan') + (res.boleh_pilih_shift ? ': boleh pilih shift sendiri' : ': tidak boleh pilih shift sendiri'));
  siapkanAccordionShift();
 loadShiftSelfList();
  cacheClearAction('getShiftSaya');
 }, function() { showToast('Gagal mengubah izin'); });
}

// Accordion Pengaturan Shift: hanya satu terbuka, dan panel yang dibuka
// otomatis digulir ke layar supaya isinya tidak terlihat terpotong.
function siapkanAccordionShift() {
 var semua = document.querySelectorAll('#s-shift-settings .shift-advanced-card');
 if (!semua.length) return;
 semua.forEach(function(d) {
  if (d.getAttribute('data-acc') === '1') return;
  d.setAttribute('data-acc', '1');
  d.addEventListener('toggle', function() {
   if (!d.open) return;
   semua.forEach(function(lain) { if (lain !== d && lain.open) lain.open = false; });
   setTimeout(function() {
    try { d.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { d.scrollIntoView(); }
   }, 80);
  });
 });
}

// Isi pilihan karyawan & shift pada panel "Atur shift beberapa tanggal".
// Pratinjau: shift apa yang SEKARANG berlaku pada tanggal mulai rentang.






// Setelah shift diubah, matriks kehadiran yang sedang terbuka harus ikut diperbarui.
function refreshCatatanKehadiranJikaAktif() {
 try {
  var aktif = document.querySelector('.screen.active');
  var id = aktif ? aktif.id : '';
  if (id === 's-catatan-kehadiran') {
   if (typeof clearAttendanceMatrixCache === 'function') clearAttendanceMatrixCache(null, null);
   if (typeof loadAttendanceMatrix === 'function') { loadAttendanceMatrix(true); return; }
  }
  if (id === 's-laporan-absensi' && typeof loadLaporanAbsensi === 'function') loadLaporanAbsensi(true);
 } catch (e) {}
}

// ===== Kalender pengaturan shift per tanggal =====
var _kalShift = { items: {}, jadwal: {}, user: '', bulan: '' };

function renderShiftKalender() {
 var userSel = document.getElementById('shift-kal-user');
 var bulanEl = document.getElementById('shift-kal-bulan');
 var grid = document.getElementById('shift-kal-grid');
 var status = document.getElementById('shift-kal-status');
 if (!userSel || !bulanEl || !grid) return;

 if (userSel.options.length === 0) {
  userSel.innerHTML = '<option value="">— Pilih karyawan —</option>' + (_shiftManagement.employees || []).map(function(e) {
   return '<option value="' + e.id + '">' + htmlEscape(e.nama) + (e.bagian ? ' — ' + htmlEscape(e.bagian) : '') + '</option>';
  }).join('');
 }
 if (!bulanEl.value) {
  var d = new Date();
  bulanEl.value = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
 }

 var userId = userSel.value;
 var bulan = bulanEl.value;
 if (!userId) { grid.innerHTML = '<div class="shift-kal-kosong" style="grid-column:1/-1;height:auto">Pilih karyawan dulu.</div>'; if (status) status.textContent = ''; return; }

 if (_kalShift.user !== userId || _kalShift.bulan !== bulan) {
  _kalShift = { items: {}, jadwal: {}, user: userId, bulan: bulan };
 }

 gasCall('getJadwalKaryawanBulan', [bulan, userId], function(r) {
  var map = {};
  (r && r.data ? r.data : []).forEach(function(x) {
   var tgl = String(x.tanggal || '').slice(0, 10);
   if (tgl) map[tgl] = x;
  });
  _kalShift.jadwal = map;
  gambarKalenderShift();
 }, function() {
  grid.innerHTML = '<div class="shift-kal-kosong" style="grid-column:1/-1;height:auto">Gagal memuat jadwal.</div>';
 });
}

function gambarKalenderShift() {
 var grid = document.getElementById('shift-kal-grid');
 var status = document.getElementById('shift-kal-status');
 var bulan = _kalShift.bulan;
 if (!grid || !bulan) return;

 var tahun = Number(bulan.slice(0, 4));
 var bln = Number(bulan.slice(5, 7));
 var jumlahHari = new Date(tahun, bln, 0).getDate();
 var hariPertama = new Date(tahun, bln - 1, 1).getDay(); // 0=Min
 var kosongAwal = (hariPertama + 6) % 7;                  // Senin=0

 var html = '';
 for (var i = 0; i < kosongAwal; i++) html += '<div class="shift-kal-kosong"></div>';

 for (var tgl = 1; tgl <= jumlahHari; tgl++) {
  var iso = bulan + '-' + String(tgl).padStart(2, '0');
  var jadwal = _kalShift.jadwal[iso] || null;
  var minggu = new Date(tahun, bln - 1, tgl).getDay() === 0;
  var ubah = _kalShift.items[iso];               // {kode} atau {hapus:true}
  var kodeSkrg = jadwal ? String(jadwal.shiftName || '').toLowerCase().indexOf('siang') !== -1 ? 'SIANG' : 'PAGI' : '';
  var kodeTampil = ubah ? (ubah.hapus ? '' : ubah.kode) : kodeSkrg;
  var kelas = 'shift-kal-hari';
  if (minggu) kelas += ' is-minggu';
  if (kodeTampil === 'PAGI') kelas += ' is-pagi';
  if (kodeTampil === 'SIANG') kelas += ' is-siang';
  if (ubah) kelas += ' is-ubah';
  var label = kodeTampil === 'SIANG' ? 'Siang' : (kodeTampil === 'PAGI' ? 'Pagi' : 'ikut jadwal');
  html += '<button type="button" class="' + kelas + '" onclick="ketukTanggalShift(' + tgl + ')">' +
   '<b>' + tgl + '</b><small>' + label + '</small></button>';
 }
 grid.innerHTML = html;
 if (status) {
  var jumlah = Object.keys(_kalShift.items).length;
  status.textContent = jumlah ? jumlah + ' tanggal diubah — tekan Simpan untuk menerapkan.' : 'Ketuk tanggal untuk memilih shift.';
 }
}

// Ketuk tanggal: ikut jadwal -> Pagi -> Siang -> ikut jadwal
function ketukTanggalShift(tgl) {
 var bulan = _kalShift.bulan;
 if (!bulan) return;
 var iso = bulan + '-' + String(tgl).padStart(2, '0');
 var jadwal = _kalShift.jadwal[iso] || null;
 var sekarang = jadwal && String(jadwal.shiftName || '').toLowerCase().indexOf('siang') !== -1 ? 'SIANG' : 'PAGI';
 var ubah = _kalShift.items[iso];
 var kodeSekarang = ubah ? (ubah.hapus ? '' : ubah.kode) : sekarang;
 var berikut = kodeSekarang === '' ? 'PAGI' : (kodeSekarang === 'PAGI' ? 'SIANG' : '');
 if (berikut === '') _kalShift.items[iso] = { hapus: true };
 else _kalShift.items[iso] = { kode: berikut };
 gambarKalenderShift();
}

function simpanShiftKalender() {
 var userId = _kalShift.user;
 var status = document.getElementById('shift-kal-status');
 var btn = document.getElementById('shift-kal-btn');
 var daftar = Object.keys(_kalShift.items).map(function(tgl) {
  return { tanggal: tgl, kode: _kalShift.items[tgl].hapus ? '' : _kalShift.items[tgl].kode };
 });
 if (!userId) { if (status) status.textContent = 'Pilih karyawan dulu.'; return; }
 if (!daftar.length) { if (status) status.textContent = 'Belum ada tanggal yang diubah.'; return; }

 var userSel = document.getElementById('shift-kal-user');
 var nama = userSel ? (userSel.options[userSel.selectedIndex] || {}).textContent : '';
 if (!confirm('Simpan perubahan untuk ' + nama + '?\n' + daftar.length + ' tanggal akan diperbarui.')) return;

 if (btn) btn.disabled = true;
 if (status) status.textContent = 'Menyimpan...';
 gasCall('simpanShiftHarian', [userId, daftar], function(r) {
  if (btn) btn.disabled = false;
  if (!r || r.success === false) {
   if (status) status.textContent = (r && r.msg) || 'Gagal menyimpan.';
   showToast((r && r.msg) || 'Gagal menyimpan shift');
   return;
  }
  if (status) status.textContent = 'Tersimpan: ' + r.diatur + ' tanggal diatur, ' + r.dikosongkan + ' dikosongkan.';
  showToast('Shift ' + r.nama + ' tersimpan (' + r.diatur + ' tanggal).');
  _kalShift.items = {};
  refreshCatatanKehadiranJikaAktif();
  renderShiftKalender();
 }, function() {
  if (btn) btn.disabled = false;
  if (status) status.textContent = 'Koneksi gagal menyimpan.';
 });
}

// ===== Menu "Shift Saya": atur shift kemarin / hari ini / besok =====
function tanggalLokalShift(offsetHari) {
 var d = new Date();
 d.setDate(d.getDate() + (offsetHari || 0));
 return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

// ===== Shift Saya (versi sederhana): satu pilihan berlaku terus =====
function renderShiftSticky(res) {
 var nama = document.getElementById('shift-now-nama');
 var jam = document.getElementById('shift-now-jam');
 var info = document.getElementById('shift-now-berlaku');
 var btnPagi = document.getElementById('btn-shift-pagi');
 var btnSiang = document.getElementById('btn-shift-siang');
 if (!nama) return;
 if (!res || res.success === false || !res.shift) {
  nama.textContent = 'Belum ada shift';
  if (jam) jam.textContent = '-';
  if (info) info.textContent = '';
  return;
 }
 // get_shift_saya mengembalikan { shift: { nama, masuk, pulang } }, pilihShiftSaya: { shift: "Shift Pagi" }
 var namaShift = (typeof res.shift === 'object' && res.shift) ? (res.shift.nama || res.shift.shiftName || '-') : String(res.shift || '-');
 var jamMasuk = (typeof res.shift === 'object' && res.shift) ? (res.shift.masuk || res.shift.jamMasuk || '') : (res.jamMasuk || '');
 var jamPulang = (typeof res.shift === 'object' && res.shift) ? (res.shift.pulang || res.shift.jamPulang || '') : (res.jamPulang || '');
 nama.textContent = namaShift;
 if (jam) jam.textContent = (jamMasuk && jamPulang) ? (String(jamMasuk).slice(0,5) + ' - ' + String(jamPulang).slice(0,5)) : '';
 if (info) info.textContent = res.terkunci ? 'Hari ini sudah absen masuk — perubahan berlaku besok.' : '';
 var siang = String(namaShift).toLowerCase().indexOf('siang') !== -1;
 if (btnPagi) btnPagi.classList.toggle('is-on', !siang);
 if (btnSiang) btnSiang.classList.toggle('is-on', siang);
}

function setShiftSticky(kode) {
 var status = document.getElementById('shift-sticky-status');
 if (status) status.textContent = 'Menyimpan...';
 gasCall('pilihShiftSaya', [kode], function(res) {
  if (!res || res.success === false) {
   if (status) status.textContent = (res && res.msg) || 'Gagal menyimpan shift.';
   showToast((res && res.msg) || 'Gagal menyimpan shift');
   return;
  }
  if (status) {
   status.textContent = 'Tersimpan: ' + res.shift + (res.berlakuHariIni ? ' mulai hari ini.' : ' mulai ' + res.berlakuMulai + ' (hari ini sudah absen masuk).');
  }
  showToast('Shift ' + res.shift + ' tersimpan');
  cacheClearAction('getShiftSaya');
  cacheClearAction('getAbsensiMatrixUser');
  cacheClearAction('getAbsensiMatrix');
  loadShiftSayaLayar();
  if (typeof loadShiftSaya === 'function') loadShiftSaya();
 }, function() {
  if (status) status.textContent = 'Koneksi gagal menyimpan shift.';
 });
}

// ===== Popup konfirmasi shift saat absen masuk =====
// Aturan: lateness normal hanya puluhan menit, jadi kalau jam masuk menjauh
// (>90 menit) dari shift yang tercatat, tanya karyawan shift sebenarnya.
var _shiftPopup = { tanggal: '', kode: '', menitJadwal: 0, menitMasuk: 0 };

function cekShiftPopupAbsen() {
 if (!currentUser || currentUser.bagian === 'Owner' || currentUser.bagian === 'Finance') return;
 var hariIni = tanggalLokalShift(0);
 gasCall('getShiftSayaRentang', [hariIni, hariIni], function(r) {
  if (!r || r.success === false || !Array.isArray(r.data) || !r.data.length) return;
  var row = r.data[0];
  if (!row || !row.jamMasuk) return;

  var sekarang = new Date();
  var menitMasuk = sekarang.getHours() * 60 + sekarang.getMinutes();
  var bagian = String(row.jamMasuk).split(':');
  var menitJadwal = parseInt(bagian[0], 10) * 60 + parseInt(bagian[1] || '0', 10);
  var selisih = menitMasuk - menitJadwal;
  if (Math.abs(selisih) <= 90) return; // telat wajar -> tidak perlu tanya

  // shift yang paling dekat dengan jam masuk
  var kandidat = selisih > 0 ? 'SIANG' : 'PAGI';
  _shiftPopup.tanggal = hariIni;
  _shiftPopup.kode = kandidat;
  _shiftPopup.menitJadwal = menitJadwal;
  _shiftPopup.menitMasuk = menitMasuk;

  var namaKandidat = kandidat === 'SIANG' ? 'Shift Siang (14.00–22.00)' : 'Shift Pagi (08.00–18.00)';
  var desc = document.getElementById('shift-popup-desc');
  var btn = document.getElementById('popup-btn-cocok');
  var btnTelat = document.getElementById('popup-btn-telat');
  if (btn) btn.textContent = 'Ya, hari ini saya ' + (kandidat === 'SIANG' ? 'Shift Siang' : 'Shift Pagi');
  if (btnTelat) btnTelat.textContent = 'Saya telat (' + Math.floor(Math.abs(selisih) / 60) + ' jam ' + (Math.abs(selisih) % 60) + ' menit) — hitung sesuai peraturan';
  if (desc) {
   desc.innerHTML = 'Kamu tercatat <b>' + htmlEscape(row.shiftName) + ' (' + row.jamMasuk + '–' + row.jamPulang + ')</b>, ' +
    'tetapi absen masuk <b>' + duaAngka(sekarang.getHours()) + ':' + duaAngka(sekarang.getMinutes()) + '</b>.<br>' +
    'Kalau hari ini kamu sebenarnya ' + namaKandidat + ', pilih tombol pertama. Kalau memang telat, pilih tombol kedua. ' +
    'Kalau berhalangan, catat alasannya.';
  }
  var alasanBox = document.getElementById('shift-popup-alasan-box');
  if (alasanBox) alasanBox.hidden = true;
  // hanya karyawan yang boleh memilih shift sendiri yang melihat tombol ganti shift
  var bolehPilih = !!(currentUser && (currentUser.boleh_pilih_shift === true || currentUser.bolehPilihShift === true));
  if (btn) btn.hidden = !bolehPilih;
  var popup = document.getElementById('shift-popup');
  if (popup) popup.hidden = false;
 }, function() {});
}

function duaAngka(n) { return String(n).padStart(2, '0'); }

function tutupShiftPopup() {
 var popup = document.getElementById('shift-popup');
 if (popup) popup.hidden = true;
}

function popupShiftHariIni() {
 var kode = _shiftPopup.kode || 'SIANG';
 var tanggal = _shiftPopup.tanggal || tanggalLokalShift(0);
 tutupShiftPopup();
 gasCall('pilihShiftTanggal', [tanggal, kode], function(r) {
  if (!r || r.success === false) { showToast((r && r.msg) || 'Gagal menyimpan'); return; }
  showToast('Shift hari ini: ' + (r.shift || kode));
  cacheClearAction('getShiftSaya');
  cacheClearAction('getAbsensiMatrixUser');
  if (typeof loadAttendanceToday === 'function') loadAttendanceToday();
 }, function() { showToast('Koneksi gagal menyimpan shift'); });
}

function popupTelat() {
 var selisih = (_shiftPopup.menitMasuk || 0) - (_shiftPopup.menitJadwal || 0);
 var jam = Math.floor(Math.abs(selisih) / 60);
 var menit = Math.abs(selisih) % 60;
 tutupShiftPopup();
 showToast('Telat ' + jam + ' jam ' + menit + ' menit — dihitung sesuai peraturan.');
}

function popupMintaAlasan() {
 var box = document.getElementById('shift-popup-alasan-box');
 if (box) {
  box.hidden = false;
  var ta = document.getElementById('shift-popup-alasan');
  if (ta) { ta.value = ''; ta.focus(); }
 }
}

function popupSimpanIzin() {
 var ta = document.getElementById('shift-popup-alasan');
 var btn = document.getElementById('popup-btn-simpan-izin');
 var alasan = ((ta && ta.value) || '').trim();
 if (!alasan) { showToast('Tulis alasan dulu'); return; }
 if (btn) btn.disabled = true;
 gasCall('catatKeteranganAbsen', [_shiftPopup.tanggal || tanggalLokalShift(0), alasan], function(r) {
  if (btn) btn.disabled = false;
  if (!r || r.success === false) { showToast((r && r.msg) || 'Gagal menyimpan alasan'); return; }
  tutupShiftPopup();
  showToast(r.msg || 'Pengajuan izin dikirim ke Owner.');
  clearAttendanceMatrixCache(null,null);
  if (typeof loadAttendanceToday === 'function') loadAttendanceToday();
 }, function() {
  if (btn) btn.disabled = false;
  showToast('Koneksi gagal menyimpan alasan');
 });
}

function loadShiftSayaLayar() {
 var list = document.getElementById('shift-saya-hari-list');
 // setelan utama (berlaku terus)
 gasCall('getShiftSaya', [], function(res) { renderShiftSticky(res); }, function() {
  var nama = document.getElementById('shift-now-nama');
  if (nama) nama.textContent = 'Gagal memuat shift';
 });
 if (currentUser && currentUser.boleh_pilih_shift === false) {
  if (list) list.innerHTML = '<div class="field-help">Kamu belum diizinkan memilih shift sendiri. Hubungi Owner untuk mengaktifkan di Pengaturan Shift.</div>';
  return;
 }
 var status = document.getElementById('shift-saya-status');
 if (!list) return;
 list.innerHTML = '<div class="field-help">Memuat jadwal...</div>';
 if (status) status.textContent = '';
 var dari = tanggalLokalShift(-1), sampai = tanggalLokalShift(1);
 gasCall('getShiftSayaRentang', [dari, sampai], function(r) {
  if (!r || r.success === false || !Array.isArray(r.data)) {
   list.innerHTML = '<div class="field-help">Gagal memuat jadwal: ' + htmlEscape((r && r.msg) || 'tidak diketahui') + '</div>';
   return;
  }
  renderShiftSayaHari(r.data);
 }, function() {
  list.innerHTML = '<div class="field-help">Koneksi gagal memuat jadwal.</div>';
 });
}

function renderShiftSayaHari(data) {
 var list = document.getElementById('shift-saya-hari-list');
 if (!list) return;
 var map = {};
 (data || []).forEach(function(x) { map[String(x.tanggal).slice(0, 10)] = x; });

 var hariIni = tanggalLokalShift(0);
 var definisi = [{ offset: -1, judul: 'Kemarin' }, { offset: 0, judul: 'Hari ini' }, { offset: 1, judul: 'Besok' }];
 var html = '';

 definisi.forEach(function(d) {
  var iso = tanggalLokalShift(d.offset);
  var row = map[iso] || null;
  var nama = row ? row.shiftName : '-';
  var jam = row ? (row.jamMasuk + '-' + row.jamPulang) : '-';
  var kodeSkrg = row && String(row.shiftName || '').toLowerCase().indexOf('siang') !== -1 ? 'SIANG' : (row ? 'PAGI' : '');
  var tglTeks = new Date(iso + 'T12:00:00').toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short' });
  var kelas = 'shift-saya-baris' + (iso === hariIni ? ' is-now' : '');
  html += '<div class="' + kelas + '" data-tanggal="' + iso + '">' +
   '<div class="shift-saya-label"><b>' + d.judul + ' · ' + htmlEscape(tglTeks) + '</b><span>' + htmlEscape(nama) + ' ' + htmlEscape(jam) + '</span></div>' +
   '<div class="shift-saya-opsi">' +
    '<button type="button" class="btn btn-sm btn-secondary' + (kodeSkrg === 'PAGI' ? ' is-on' : '') + '" onclick="pilihShiftTanggalSaya(\'' + iso + '\',\'PAGI\')">Shift Pagi</button>' +
    '<button type="button" class="btn btn-sm btn-secondary' + (kodeSkrg === 'SIANG' ? ' is-on' : '') + '" onclick="pilihShiftTanggalSaya(\'' + iso + '\',\'SIANG\')">Shift Siang</button>' +
    (row && row.pengecualian ? '<button type="button" class="btn btn-sm kosong" title="Kembali ikut jadwal" onclick="pilihShiftTanggalSaya(\'' + iso + '\',\'\')">Reset</button>' : '') +
   '</div></div>';
 });
 list.innerHTML = html;
}

function pilihShiftTanggalSaya(tanggal, kode) {
 var status = document.getElementById('shift-saya-status');
 if (status) status.textContent = 'Menyimpan...';
 gasCall('pilihShiftTanggal', [tanggal, kode], function(r) {
  if (!r || r.success === false) {
   if (status) status.textContent = (r && r.msg) || 'Gagal menyimpan shift.';
   showToast((r && r.msg) || 'Gagal menyimpan shift');
   return;
  }
  if (status) status.textContent = r.shift ? ('Tersimpan: ' + r.shift + ' pada ' + tanggal + '.') : 'Tanggal dikembalikan mengikuti jadwal.';
  showToast(r.shift ? ('Shift ' + r.shift + ' tersimpan') : 'Kembali ikut jadwal');
  cacheClearAction('getShiftSaya');
  loadShiftSayaLayar();
  if (typeof loadShiftSaya === 'function') loadShiftSaya();
 }, function() {
  if (status) status.textContent = 'Koneksi gagal menyimpan shift.';
 });
}

function loadShiftSettings(force) {
 var list = document.getElementById('shift-employee-list');
 if (!list) return;
 if (!currentUser || (currentUser.bagian !== 'Owner' && currentUser.bagian !== 'Finance')) {
  list.innerHTML = '<div class="empty-state">Menu ini hanya dapat dibuka oleh Owner atau Finance.</div>';
  return;
 }
 if (force) cacheClear('getShiftManagementData'+JSON.stringify([shiftTodayKey()]));
 list.innerHTML = '<div class="empty-state">Memuat jadwal tim...</div>';
 var effective = document.getElementById('shift-effective-date');
 var overrideDate = document.getElementById('shift-override-date');
 if (effective && !effective.value) effective.value = shiftTodayKey();
 if (overrideDate && !overrideDate.value) overrideDate.value = shiftTodayKey();

 loadShiftSelfList();
 gasCall('getShiftManagementData', [shiftTodayKey()], function(res) {
  if (!res || res.success === false) {
   var msg = (res && res.msg) || 'Data shift gagal dimuat.';
   list.innerHTML = '<div class="shift-error-state"><b>Pengaturan shift belum siap</b><p>'+htmlEscape(msg)+'</p><button class="btn btn-secondary" onclick="loadShiftSettings(true)">Coba Lagi</button></div>';
   return;
  }
  _shiftManagement = { shifts: res.shifts || [], employees: res.employees || [] };
  _shiftSelectedEmployees = {};
  prepareShiftFilters();
  renderShiftSummary();
  renderShiftChoices();
  renderShiftEmployees();
  renderShiftOverrideOptions();
  renderShiftTemplates();
  renderShiftKalender();
 }, function(err) {
  list.innerHTML = '<div class="shift-error-state"><b>Database belum dapat dihubungi</b><p>'+htmlEscape((err && err.message) || 'Periksa koneksi lalu coba lagi.')+'</p><button class="btn btn-secondary" onclick="loadShiftSettings(true)">Coba Lagi</button></div>';
 });
}

function prepareShiftFilters() {
 var dept = document.getElementById('shift-department-filter');
 var current = document.getElementById('shift-current-filter');
 if (dept) {
  var departments = [];
  _shiftManagement.employees.forEach(function(e){ if (departments.indexOf(e.bagian) === -1) departments.push(e.bagian); });
  departments.sort();
  dept.innerHTML = '<option value="ALL">Semua bagian</option>'+departments.map(function(v){ return '<option value="'+htmlEscape(v)+'">'+htmlEscape(v)+'</option>'; }).join('');
 }
 if (current) {
  current.innerHTML = '<option value="ALL">Semua shift</option>'+_shiftManagement.shifts.filter(function(s){ return s.aktif; }).map(function(s){ return '<option value="'+s.id+'">'+htmlEscape(s.nama)+'</option>'; }).join('');
 }
}

function renderShiftSummary() {
 var el = document.getElementById('shift-summary');
 if (!el) return;
 var cards = _shiftManagement.shifts.filter(function(s){ return s.aktif; }).map(function(s) {
  var count = _shiftManagement.employees.filter(function(e){ return e.shiftId === s.id; }).length;
  return '<article><span>'+uiIcon('clock')+'</span><div><b>'+count+'</b><small>'+htmlEscape(s.nama)+'</small><em>'+htmlEscape(s.jamMasuk)+'–'+htmlEscape(s.jamPulang)+'</em></div></article>';
 });
 cards.push('<article><span>'+uiIcon('users')+'</span><div><b>'+_shiftManagement.employees.length+'</b><small>Total Karyawan</small><em>Aktif</em></div></article>');
 el.innerHTML = cards.join('');
}

function renderShiftChoices() {
 var el = document.getElementById('shift-choice-list');
 if (!el) return;
 var active = _shiftManagement.shifts.filter(function(s){ return s.aktif; });
 el.innerHTML = active.map(function(s, i) {
  return '<label class="shift-choice"><input type="radio" name="shift-target" value="'+s.id+'" '+(i===0?'checked':'')+' onchange="updateShiftApplyState()"><span class="shift-choice-icon">'+uiIcon('clock')+'</span><span><b>'+htmlEscape(s.nama)+'</b><small>'+htmlEscape(s.jamMasuk)+' sampai '+htmlEscape(s.jamPulang)+'</small></span><i></i></label>';
 }).join('');
 updateShiftApplyState();
}

function filteredShiftEmployees() {
 var q = String((document.getElementById('shift-search') || {}).value || '').trim().toLowerCase();
 var dept = String((document.getElementById('shift-department-filter') || {}).value || 'ALL');
 var shift = String((document.getElementById('shift-current-filter') || {}).value || 'ALL');
 return _shiftManagement.employees.filter(function(e) {
  if (dept !== 'ALL' && e.bagian !== dept) return false;
  if (shift !== 'ALL' && e.shiftId !== shift) return false;
  return !q || [e.nama,e.bagian,e.jabatan,e.shiftName].join(' ').toLowerCase().indexOf(q) !== -1;
 });
}

function renderShiftEmployees() {
 var list = document.getElementById('shift-employee-list');
 if (!list) return;
 var rows = filteredShiftEmployees();
 if (!rows.length) {
  list.innerHTML = '<div class="empty-state">Tidak ada karyawan yang cocok dengan filter.</div>';
 } else {
  list.innerHTML = rows.map(function(e) {
   var selected = !!_shiftSelectedEmployees[e.id];
   return '<label class="shift-employee-row '+(selected?'is-selected':'')+'"><input type="checkbox" value="'+e.id+'" '+(selected?'checked':'')+' onchange="toggleShiftEmployee(\''+e.id+'\',this.checked)"><span class="shift-avatar">'+htmlEscape(initials(e.nama))+'</span><span class="shift-person"><b>'+htmlEscape(e.nama)+'</b><small>'+htmlEscape(e.jabatan)+' · '+htmlEscape(e.bagian)+'</small></span><span class="shift-current"><b>'+htmlEscape(e.shiftName || 'Shift Pagi')+'</b><small>'+htmlEscape(e.jamMasuk || '08:00')+'–'+htmlEscape(e.jamPulang || '18:00')+'</small></span></label>';
  }).join('');
 }
 syncShiftSelectionControls(rows);
}

function toggleShiftEmployee(userId, checked) {
 if (checked) _shiftSelectedEmployees[userId] = true;
 else delete _shiftSelectedEmployees[userId];
 renderShiftEmployees();
}

function toggleAllVisibleShiftEmployees(checked) {
 filteredShiftEmployees().forEach(function(e) {
  if (checked) _shiftSelectedEmployees[e.id] = true;
  else delete _shiftSelectedEmployees[e.id];
 });
 renderShiftEmployees();
}

function syncShiftSelectionControls(visibleRows) {
 var count = Object.keys(_shiftSelectedEmployees).length;
 var countEl = document.getElementById('shift-selected-count');
 var selectAll = document.getElementById('shift-select-all');
 if (countEl) countEl.textContent = count+' dipilih';
 if (selectAll) {
  var selectedVisible = visibleRows.filter(function(e){ return !!_shiftSelectedEmployees[e.id]; }).length;
  selectAll.checked = visibleRows.length > 0 && selectedVisible === visibleRows.length;
  selectAll.indeterminate = selectedVisible > 0 && selectedVisible < visibleRows.length;
 }
 updateShiftApplyState();
}

function updateShiftApplyState() {
 var btn = document.getElementById('shift-apply-btn');
 var radio = document.querySelector('input[name="shift-target"]:checked');
 if (btn) btn.disabled = !radio || Object.keys(_shiftSelectedEmployees).length === 0;
}

function applySelectedShift() {
 var ids = Object.keys(_shiftSelectedEmployees);
 var radio = document.querySelector('input[name="shift-target"]:checked');
 var date = (document.getElementById('shift-effective-date') || {}).value;
 var note = (document.getElementById('shift-assignment-note') || {}).value || '';
 if (!ids.length) { showToast('Pilih minimal satu karyawan'); return; }
 if (!radio || !date) { showToast('Pilih shift dan tanggal mulai'); return; }
 var shift = _shiftManagement.shifts.find(function(s){ return s.id === radio.value; });
 if (!confirm('Terapkan '+(shift ? shift.nama : 'shift ini')+' kepada '+ids.length+' karyawan mulai '+date+'?')) return;
 var btn = document.getElementById('shift-apply-btn');
 btn.disabled = true; btn.textContent = 'Menyimpan Jadwal...';
 gasCall('bulkAssignEmployeeShift', [ids, radio.value, date, note], function(res) {
  if (!res || !res.success) { btn.disabled = false; btn.textContent = 'Terapkan ke Karyawan Terpilih'; showToast((res && res.msg) || 'Jadwal gagal disimpan'); return; }
  function done(message) {
   showToast(message || res.msg || 'Jadwal berhasil disimpan');
   btn.textContent = 'Terapkan ke Karyawan Terpilih';
   loadShiftSettings(true);
  }
  if (res.reprocessMonth) {
   btn.textContent = 'Menyelaraskan Absensi...';
   gasCall('processAbsensiAppToRekap', [res.reprocessMonth, currentUser.nama], function(sync) {
    done(sync && sync.success ? res.msg+' Absensi '+res.reprocessMonth+' ikut diselaraskan.' : res.msg+' Namun rekap perlu diproses ulang dari Catatan Kehadiran.');
   }, function(){ done(res.msg+' Namun rekap perlu diproses ulang dari Catatan Kehadiran.'); });
  } else done(res.msg);
 }, function() {
  btn.disabled = false; btn.textContent = 'Terapkan ke Karyawan Terpilih'; showToast('Koneksi gagal saat menyimpan jadwal');
 });
}

function renderShiftOverrideOptions() {
 var user = document.getElementById('shift-override-user');
 var shift = document.getElementById('shift-override-shift');
 if (user) user.innerHTML = '<option value="">Pilih karyawan</option>'+_shiftManagement.employees.map(function(e){ return '<option value="'+e.id+'">'+htmlEscape(e.nama)+' · '+htmlEscape(e.bagian)+'</option>'; }).join('');
 if (shift) shift.innerHTML = '<option value="">Pilih shift</option>'+_shiftManagement.shifts.filter(function(s){ return s.aktif; }).map(function(s){ return '<option value="'+s.id+'">'+htmlEscape(s.nama)+' · '+htmlEscape(s.jamMasuk)+'–'+htmlEscape(s.jamPulang)+'</option>'; }).join('');
}

function saveShiftOverride() {
 var userId = (document.getElementById('shift-override-user') || {}).value;
 var shiftId = (document.getElementById('shift-override-shift') || {}).value;
 var date = (document.getElementById('shift-override-date') || {}).value;
 var note = (document.getElementById('shift-override-note') || {}).value || '';
 if (!userId || !shiftId || !date) { showToast('Pilih karyawan, tanggal, dan shift'); return; }
 var btn = document.getElementById('shift-override-btn');
 btn.disabled = true; btn.textContent = 'Menyimpan...';
 gasCall('saveEmployeeShiftOverride', [userId, shiftId, date, note], function(res) {
  if (!res || !res.success) { btn.disabled = false; btn.textContent = 'Simpan Pengecualian'; showToast((res && res.msg) || 'Pengecualian gagal disimpan'); return; }
  function doneOverride(message) {
   btn.disabled = false; btn.textContent = 'Simpan Pengecualian';
   showToast(message || res.msg); loadShiftSettings(true);
  }
  if (res.reprocessMonth) {
   btn.textContent = 'Menyelaraskan Absensi...';
   gasCall('processAbsensiAppToRekap', [res.reprocessMonth, currentUser.nama], function(sync) {
    doneOverride(sync && sync.success ? res.msg+' Absensi bulan itu ikut diselaraskan.' : res.msg+' Namun rekap perlu diproses ulang dari Catatan Kehadiran.');
   }, function(){ doneOverride(res.msg+' Namun rekap perlu diproses ulang dari Catatan Kehadiran.'); });
  } else doneOverride(res.msg);
 }, function(){ btn.disabled = false; btn.textContent = 'Simpan Pengecualian'; showToast('Koneksi gagal'); });
}

function renderShiftTemplates() {
 var el = document.getElementById('shift-template-list');
 if (!el) return;
 el.innerHTML = _shiftManagement.shifts.filter(function(s){ return s.aktif; }).map(function(s) {
  return '<article class="shift-template-row"><div><b>'+htmlEscape(s.nama)+'</b><small>Perubahan berlaku untuk penempatan baru</small></div><label><span>Masuk</span><input id="shift-start-'+s.id+'" class="form-input" type="time" value="'+htmlEscape(s.jamMasuk)+'"></label><label><span>Pulang</span><input id="shift-end-'+s.id+'" class="form-input" type="time" value="'+htmlEscape(s.jamPulang)+'"></label><button class="btn btn-secondary" onclick="saveShiftTemplateRow(\''+s.id+'\',this)">Simpan Jam</button></article>';
 }).join('');
}

function saveShiftTemplateRow(shiftId, btn) {
 var shift = _shiftManagement.shifts.find(function(s){ return s.id === shiftId; });
 var start = (document.getElementById('shift-start-'+shiftId) || {}).value;
 var end = (document.getElementById('shift-end-'+shiftId) || {}).value;
 if (!shift || !start || !end) { showToast('Jam masuk dan pulang wajib diisi'); return; }
 btn.disabled = true; btn.textContent = 'Menyimpan...';
 gasCall('saveShiftTemplate', [shiftId, shift.nama, start, end], function(res) {
  btn.disabled = false; btn.textContent = 'Simpan Jam';
  if (!res || !res.success) { showToast((res && res.msg) || 'Jam shift gagal disimpan'); return; }
  showToast(res.msg); loadShiftSettings(true);
 }, function(){ btn.disabled = false; btn.textContent = 'Simpan Jam'; showToast('Koneksi gagal'); });
}

function initials(nama) { return (nama||'').split(' ').map(function(w){return w[0];}).join('').substring(0,2).toUpperCase(); }
function esc(s) { return (s||'').replace(/'/g,"\\'"); }
function htmlEscape(s) {
 return String(s == null ? '' : s).replace(/[&<>"']/g, function(ch) {
  return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch];
 });
}
function formatTglShort(tglStr) {
 if (!tglStr) return '';
 var m = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
 var parts = String(tglStr).split('-');
 if (parts.length >= 3) return parseInt(parts[2])+' '+m[parseInt(parts[1])-1];
 return tglStr;
}
function cleanDisplayText(text) {
 return String(text || '')
  .replace(new RegExp(['\u00c3\u00a2\u00e2\u201a\u00ac\u00e2\u20ac\u009d','\u00c3\u00a2\u00e2\u201a\u00ac\u00e2\u20ac\u0153','\u00e2\u20ac\u201d','\u00e2\u20ac\u201c'].join('|'), 'g'), ' - ')
  .replace(new RegExp(['\u00c3\u201a\u00c2\u00b7','\u00c2\u00b7'].join('|'), 'g'), ' · ')
  .replace(new RegExp(['\u00c3\u00b0\u00c5\u00b8\u00c2\u008f\u00e2\u20ac\u00a0','\u00c3\u00b0\u00c5\u00b8\u00c2\u00a5\u00e2\u20ac\u00a1','\u00c3\u00b0\u00c5\u00b8\u00e2\u20ac\u2122\u00c2\u00aa','\u00c3\u00b0\u00c5\u00b8\u00e2\u20ac\u0153\u00cb\u2020','\u00c3\u00b0\u00c5\u00b8\u00e2\u20ac\u009d\u00e2\u20ac\u009d'].join('|'), 'g'), '')
  .replace(new RegExp(['\u00f0\u0178\u008f\u2020','\u00f0\u0178\u00a5\u2021','\u00f0\u0178\u2019\u00aa','\u00f0\u0178\u201c\u02c6','\u00f0\u0178\u201d\u201d'].join('|'), 'g'), '')
  .replace(/[\p{Extended_Pictographic}\u2600-\u27BF]/gu, '')
  .replace(/[\uFE0E\uFE0F\u200D]/g, '')
  .replace(/\u00e2\u2013\u00bc/g, '▼')
  .replace(/\s+/g, ' ')
  .trim();
}
function formatJamText(text) {
 return String(text || '').replace(/(-?\d+(?:[.,]\d+)?)\s+jam\b/gi, function(match, rawValue) {
  var hours = Number(String(rawValue).replace(',', '.'));
  if (!Number.isFinite(hours)) return match;
  return hours.toLocaleString('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + ' jam';
 });
}
function cleanAbsensiText(text) {
 return formatJamText(cleanDisplayText(text))
  .replace(/\[[A-Z_]*SYNC\]\s*/gi, '')
  .replace(/\bLEMBUR_PULANG\b/g, 'Lembur pulang')
  .replace(/\bLEMBUR_MINGGU\b/g, 'Lembur hari Minggu')
  .replace(/\bLEMBUR_LIBUR\b/g, 'Lembur hari libur')
  .replace(/\bDENDA_MANUAL\b/g, 'Denda manual')
  .replace(/\bREWARD_MANUAL\b/g, 'Penghargaan manual')
  .replace(/\bPOTONGAN_ABSEN\b/g, 'Potongan absen')
  .replace(/\bDENDA_SP\b/g, 'Denda SP')
  .replace(/\bDENDA_ANOMALI\b/g, 'Denda tap anomali')
  .replace(/\s+/g, ' ')
  .trim();
}
function formatTglJam(tglStr, jamStr) {
 // "2026-04-09" + "17:35" → "09 Apr 17:35 · "
 var tgl = formatTglShort(tglStr);
 var jam = jamStr || '';
 if (!tgl && !jam) return '';
 return (tgl + (jam ? ' '+jam : '') + ' · ');
}
function showToast(msg) {
 var t = document.getElementById('toast');
 t.textContent = msg; t.classList.add('show');
 setTimeout(function(){ t.classList.remove('show'); }, 2500);
}

function openInitialLogin() {
 goTo('s-login');
 var input = document.getElementById('login-username');
 var savedUsername = localStorage.getItem('hh_username');
 if (savedUsername && input) input.value = savedUsername;
 // Tautan khusus (?u=nama) supaya karyawan tidak perlu mengetik username.
 try {
  var qp = new URLSearchParams(location.search || '');
  var dariTautan = (qp.get('u') || qp.get('username') || '').trim();
  if (dariTautan && input) {
   input.value = dariTautan;
   try { localStorage.setItem('hh_username', dariTautan); } catch (e) {}
  }
 } catch (e) {}
 var pwd = document.getElementById('login-password');
 if (pwd) pwd.focus();
}

function restoreVerifiedLogin(session) {
 // Validasi sesi Supabase sebelum memakai data user lama.
 var lanjut = function () {
  currentUser = session.user;
  if (session.username) localStorage.setItem('hh_username', session.username);
  if (currentUser && currentUser.bagian !== 'Owner' && currentUser.bagian !== 'Finance' && typeof currentUser.boleh_pilih_shift === 'undefined') {
   gasCall('getBolehPilihShift', [], function(r) {
    if (r && r.success) {
     currentUser.boleh_pilih_shift = !!r.boleh;
     try { saveLoginSession(currentUser, session.username || ''); } catch (e) {}
     var aktif = document.querySelector('.screen.active');
     if (aktif && aktif.id === 's-home' && typeof loadHome === 'function') loadHome(true);
    }
   }, function() {});
  }
  _navHistory = [];
  history.replaceState({ screen: 's-home' }, '', '#home');
  goTo('s-home');
 };
 var periksa = function () {
  try {
   if (!window.sb || !window.sb.auth) { lanjut(); return; }
   window.sb.auth.getSession().then(function (r) {
    if (r && r.data && r.data.session) { lanjut(); return; }
    try { localStorage.removeItem('hh_session'); } catch (e) {}
    currentUser = null;
    showToast('Sesi login berakhir. Silakan masuk lagi.');
    openInitialLogin();
   }).catch(function () { lanjut(); });
  } catch (e) { lanjut(); }
 };
 periksa();
}

window.onload = function() {
 setupPWAInstall();
 siapkanScrollLogin();
 // Tautan reset dari email membawa #...type=recovery -> tampilkan layar sandi baru
 try {
  if ((location.hash || '').indexOf('type=recovery') !== -1 || (location.search || '').indexOf('type=recovery') !== -1) {
   setTimeout(tampilkanResetSandi, 900);
  }
 } catch (e) {}
 warmUpGAS();
 setTimeout(function() {
 document.getElementById('loading').style.display = 'none';
 var session = getLoginSession();
 if (session && session.user) {
 if (!window.sb || !window.sb.auth || !window.sb.auth.getSession) {
  clearLoginSession();
  openInitialLogin();
  return;
 }
 window.sb.auth.getSession().then(function(result) {
  if (result && !result.error && result.data && result.data.session) {
   restoreVerifiedLogin(session);
   return;
  }
  clearLoginSession();
  openInitialLogin();
  showToast('Sesi login berakhir. Silakan masuk kembali.');
 }).catch(function() {
  clearLoginSession();
  openInitialLogin();
 });
 return;
 }
 openInitialLogin();
 }, 450);

};


// overlay kamera ikut menyesuaikan ukuran layar (HP diputar / keyboard muncul)
(function () {
 if (typeof window === 'undefined') return;
 window.addEventListener('resize', function () { if (typeof ukuranOverlayCam === 'function') ukuranOverlayCam(); });
 window.addEventListener('orientationchange', function () { setTimeout(function () { if (typeof ukuranOverlayCam === 'function') ukuranOverlayCam(); }, 250); });
})();
