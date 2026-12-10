// Checklist kerja: daftar tugas Owner dan jawaban saat absen Pulang.
// Semua keputusan jadwal dan hak akses tetap divalidasi di Supabase.
var _workChecklistOwnerData = { tasks: [], people: [], roles: [] };
var _workChecklistTargets = [];
var _workCheckoutTasks = [];
var _workCheckoutAnswers = [];
var _workChecklistAfterMode = false;
var _workChecklistReportRows = [];
var _workChecklistRefreshTimer = null;
var _workChecklistPreferredRole = null;
var _workChecklistSelectedTasks = new Set();
var _workChecklistBulkDeleting = false;
var _workChecklistBulkStatus = '';
var _workChecklistOwnerView = 'tasks';
var _workChecklistJabatanChoices = [];

function workChecklistEscape(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

function workChecklistDateToday() {
  var parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(new Date());
  var map = {};
  parts.forEach(function (p) { map[p.type] = p.value; });
  return map.year + '-' + map.month + '-' + map.day;
}

function workChecklistScheduleLabel(task) {
  var type = task.schedule_type || task.scheduleType;
  var day = task.weekday || task.month_day;
  var days = ['', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
  var label = type === 'DAILY' ? 'Harian' : type === 'CONDITIONAL' ? 'Saat ada kejadian' :
    type === 'WEEKLY' ? 'Setiap ' + (days[task.weekday] || '-') :
    type === 'MONTHLY' ? 'Setiap tanggal ' + (task.month_day || '-') :
    type === 'MONTH_END' ? 'Hari terakhir bulan' : '-';
  var time = task.due_time || task.dueTime;
  if (time) label += ' · ' + String(time).slice(0, 5) + ' WIB';
  return label;
}

function loadWorkChecklist() {
  var owner = currentUser && currentUser.bagian === 'Owner';
  var ownerSection = document.getElementById('work-checklist-owner');
  var selfSection = document.getElementById('work-checklist-self');
  if (!ownerSection || !selfSection) return;
  ownerSection.style.display = owner ? 'block' : 'none';
  selfSection.style.display = owner ? 'none' : 'block';
  if (owner) {
    workChecklistShowOwnerView(_workChecklistOwnerView, true);
    workChecklistLoadOwner();
  }
  else workChecklistLoadSelf();
}

function workChecklistShowOwnerView(view, skipLoad) {
  if (['tasks', 'monitor', 'roles'].indexOf(view) === -1) view = 'tasks';
  _workChecklistOwnerView = view;
  ['tasks', 'monitor', 'roles'].forEach(function (name) {
    var panel = document.getElementById('work-owner-view-' + name);
    var tab = document.getElementById('work-owner-tab-' + name);
    if (panel) panel.hidden = name !== view;
    if (tab) tab.setAttribute('aria-selected', name === view ? 'true' : 'false');
  });
  if (view === 'monitor' && !skipLoad && document.getElementById('work-report-from').value) workChecklistLoadReport();
}

function workChecklistLoadSelf() {
  if (_workChecklistRefreshTimer) clearTimeout(_workChecklistRefreshTimer);
  var el = document.getElementById('work-checklist-self-list');
  if (!el) return;
  el.textContent = 'Memuat tugas hari ini...';
  gasCall('getMyWorkChecklist', [], function (result) {
    if (!result || !result.success) { el.textContent = (result && result.msg) || 'Tugas belum dapat dimuat.'; return; }
    var allTasks = result.tasks || [];
    var tasks = allTasks.filter(function (task) { return !task.upcoming; });
    var upcoming = allTasks.length - tasks.length;
    if (!allTasks.length) { el.textContent = 'Belum ada tugas checklist untuk jabatan Anda hari ini.'; return; }
    el.innerHTML = '<div class="work-day-label">' + workChecklistEscape(result.date) + ' · ' + tasks.length + ' tugas sudah muncul</div>' +
      tasks.map(function (task) {
        return '<article class="work-task-card"><div class="work-task-top"><b>' + workChecklistEscape(task.title) + '</b><span>' + workChecklistEscape(workChecklistScheduleLabel(task)) + '</span></div>' +
          (task.instructions ? '<p>' + workChecklistEscape(task.instructions) + '</p>' : '') +
          '</article>';
      }).join('') + (upcoming ? '<div class="work-upcoming">' + upcoming + ' tugas terjadwal akan muncul pada jamnya. Jika pulang lebih awal, tugas tersebut tetap perlu dijelaskan saat checklist Pulang.</div>' : '') +
      '<button type="button" class="btn btn-secondary" onclick="workChecklistLoadSelf()">Muat Ulang Tugas</button>';
    if (upcoming) _workChecklistRefreshTimer = setTimeout(function () {
      var screen = document.getElementById('s-work-checklist');
      if (screen && screen.classList.contains('active')) workChecklistLoadSelf();
    }, 60000);
  }, function () { el.textContent = 'Koneksi gagal. Coba buka ulang halaman.'; });
}

function workChecklistLoadOwner() {
  var list = document.getElementById('work-owner-task-list');
  var form = document.getElementById('work-owner-form-card');
  if (list && form && list.contains(form)) workChecklistCancelForm();
  if (list) list.textContent = 'Memuat daftar tugas...';
  gasCall('getOwnerWorkChecklist', [], function (result) {
    if (!result || !result.success) { if (list) list.textContent = (result && result.msg) || 'Gagal memuat tugas.'; return; }
    _workChecklistOwnerData = result;
    workChecklistTargetTypeChanged();
    workChecklistRenderOwnerSelectors();
    workChecklistRenderOwnerTasks();
    workChecklistRenderRoleSelectors();
    workChecklistRenderTargets();
    workChecklistRenderCoverage();
    var from = document.getElementById('work-report-from');
    var to = document.getElementById('work-report-to');
    if (from && !from.value) {
      var start = new Date(workChecklistDateToday() + 'T12:00:00');
      start.setDate(start.getDate() - 6);
      from.value = [start.getFullYear(), String(start.getMonth() + 1).padStart(2, '0'), String(start.getDate()).padStart(2, '0')].join('-');
    }
    if (to && !to.value) to.value = workChecklistDateToday();
    if (_workChecklistOwnerView === 'monitor') workChecklistLoadReport();
  }, function () { if (list) list.textContent = 'Koneksi gagal. Coba buka ulang halaman.'; });
}

function workChecklistSame(a, b) {
  return String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
}

function workChecklistAppliesToRole(task, bagian, jabatan) {
  return (task.target_rules || []).some(function (rule) {
    if (rule.type === 'ALL') return true;
    if (rule.type === 'BAGIAN') return workChecklistSame(rule.bagian, bagian);
    if (rule.type === 'JABATAN') return workChecklistSame(rule.bagian, bagian) && workChecklistSame(rule.jabatan, jabatan);
    if (rule.type === 'USER') return (_workChecklistOwnerData.people || []).some(function (p) {
      return p.id === rule.user_id && workChecklistSame(p.bagian, bagian) && workChecklistSame(p.jabatan, jabatan);
    });
    return false;
  });
}

function workChecklistRenderOwnerSelectors() {
  var bagianSelect = document.getElementById('work-owner-bagian');
  var jabatanSelect = document.getElementById('work-owner-jabatan');
  if (!bagianSelect || !jabatanSelect) return;
  var oldBagian = _workChecklistPreferredRole ? _workChecklistPreferredRole.bagian : bagianSelect.value;
  var oldJabatan = _workChecklistPreferredRole ? _workChecklistPreferredRole.jabatan : jabatanSelect.value;
  _workChecklistPreferredRole = null;
  var roles = (_workChecklistOwnerData.roles || []).concat(_workChecklistOwnerData.people || []);
  var bagian = [];
  roles.forEach(function (r) {
    if (r.bagian && !bagian.some(function (x) { return workChecklistSame(x, r.bagian); })) bagian.push(r.bagian);
  });
  bagian.sort(function (a, b) { return a.localeCompare(b, 'id'); });
  bagianSelect.innerHTML = bagian.map(function (name) {
    return '<option value="' + workChecklistEscape(name) + '">' + workChecklistEscape(name) + '</option>';
  }).join('');
  var chosenBagian = bagian.find(function (x) { return workChecklistSame(x, oldBagian); }) ||
    bagian.find(function (x) { return workChecklistSame(x, 'Gudang'); }) || bagian[0] || '';
  bagianSelect.value = chosenBagian;
  workChecklistRenderJabatanOptions(oldJabatan);
}

function workChecklistRenderJabatanOptions(preferred) {
  var bagian = document.getElementById('work-owner-bagian').value;
  var select = document.getElementById('work-owner-jabatan');
  var roles = (_workChecklistOwnerData.roles || []).concat(_workChecklistOwnerData.people || []);
  var jabatan = [];
  roles.forEach(function (r) {
    if (workChecklistSame(r.bagian, bagian) && r.jabatan &&
        !jabatan.some(function (x) { return workChecklistSame(x, r.jabatan); })) jabatan.push(r.jabatan);
  });
  jabatan.sort(function (a, b) {
    var tasks = _workChecklistOwnerData.tasks || [];
    var countA = tasks.filter(function (t) { return t.active && workChecklistAppliesToRole(t, bagian, a); }).length;
    var countB = tasks.filter(function (t) { return t.active && workChecklistAppliesToRole(t, bagian, b); }).length;
    return countB - countA || a.localeCompare(b, 'id');
  });
  select.innerHTML = jabatan.map(function (name) {
    return '<option value="' + workChecklistEscape(name) + '">' + workChecklistEscape(name) + '</option>';
  }).join('');
  select.value = jabatan.find(function (x) { return workChecklistSame(x, preferred); }) || jabatan[0] || '';
  _workChecklistJabatanChoices = jabatan;
  workChecklistRenderJabatanChoices();
  document.getElementById('work-owner-add').disabled = !select.value;
}

function workChecklistRenderJabatanChoices() {
  var el = document.getElementById('work-owner-jabatan-choices');
  if (!el) return;
  var bagian = document.getElementById('work-owner-bagian').value;
  var selected = document.getElementById('work-owner-jabatan').value;
  if (!_workChecklistJabatanChoices.length) {
    el.innerHTML = '<div class="work-owner-empty">Belum ada jabatan di bagian ini. <button type="button" onclick="workChecklistShowOwnerView(\'roles\')">Tambah jabatan</button></div>';
    return;
  }
  el.innerHTML = _workChecklistJabatanChoices.map(function (name, index) {
    var count = (_workChecklistOwnerData.tasks || []).filter(function (task) {
      return task.active && workChecklistAppliesToRole(task, bagian, name);
    }).length;
    return '<button type="button" class="work-role-choice" aria-pressed="' + (workChecklistSame(name, selected) ? 'true' : 'false') +
      '" onclick="workChecklistChooseJabatan(' + index + ')"><strong>' + workChecklistEscape(name) +
      '</strong><small>' + count + ' pekerjaan</small></button>';
  }).join('');
}

function workChecklistChooseJabatan(index) {
  var name = _workChecklistJabatanChoices[index];
  if (!name) return;
  document.getElementById('work-owner-jabatan').value = name;
  workChecklistOwnerJabatanChanged();
}

function workChecklistOwnerBagianChanged() {
  _workChecklistSelectedTasks.clear();
  _workChecklistBulkStatus = '';
  workChecklistCancelForm();
  workChecklistRenderJabatanOptions('');
  workChecklistRenderOwnerTasks();
}

function workChecklistOwnerJabatanChanged() {
  _workChecklistSelectedTasks.clear();
  _workChecklistBulkStatus = '';
  workChecklistCancelForm();
  workChecklistRenderJabatanChoices();
  workChecklistRenderOwnerTasks();
}

function workChecklistScheduleChanged() {
  var type = document.getElementById('work-task-schedule').value;
  document.getElementById('work-task-weekday-wrap').hidden = type !== 'WEEKLY';
  document.getElementById('work-task-monthday-wrap').hidden = type !== 'MONTHLY';
  if (type === 'CONDITIONAL') document.getElementById('work-task-allow-na').checked = true;
}

function workChecklistTargetTypeChanged() {
  var type = document.getElementById('work-target-type').value;
  var select = document.getElementById('work-target-value');
  var values = [];
  if (type === 'BAGIAN') {
    var seen = {};
    (_workChecklistOwnerData.roles || []).concat(_workChecklistOwnerData.people || []).forEach(function (r) {
      if (r.bagian && !seen[r.bagian]) { seen[r.bagian] = true; values.push({ value: r.bagian, label: r.bagian }); }
    });
  } else if (type === 'JABATAN') {
    (_workChecklistOwnerData.roles || []).forEach(function (r) {
      values.push({ value: r.bagian + '\u0000' + r.jabatan, label: r.bagian + ' / ' + r.jabatan });
    });
  } else if (type === 'USER') {
    (_workChecklistOwnerData.people || []).forEach(function (p) {
      values.push({ value: p.id, label: p.nama + ' · ' + p.bagian + ' / ' + p.jabatan });
    });
  }
  select.innerHTML = type === 'ALL' ? '<option value="ALL">Semua karyawan</option>' :
    '<option value="">Pilih penerima</option>' + values.map(function (v) {
      return '<option value="' + workChecklistEscape(v.value) + '">' + workChecklistEscape(v.label) + '</option>';
    }).join('');
  select.disabled = type === 'ALL';
}

function workChecklistTargetLabel(rule) {
  if (rule.type === 'ALL') return 'Semua karyawan';
  if (rule.type === 'BAGIAN') return 'Bagian ' + rule.bagian;
  if (rule.type === 'JABATAN') return rule.bagian + ' / ' + rule.jabatan;
  var p = (_workChecklistOwnerData.people || []).find(function (x) { return x.id === rule.user_id; });
  return p ? p.nama : 'Karyawan ' + rule.user_id;
}

function workChecklistAddTarget() {
  var type = document.getElementById('work-target-type').value;
  var raw = document.getElementById('work-target-value').value;
  if (!raw) { showToast('Pilih penerima dahulu'); return; }
  var rule = { type: type };
  if (type === 'BAGIAN') rule.bagian = raw;
  if (type === 'JABATAN') { var parts = raw.split('\u0000'); rule.bagian = parts[0]; rule.jabatan = parts[1]; }
  if (type === 'USER') rule.user_id = raw;
  if (_workChecklistTargets.some(function (x) { return JSON.stringify(x) === JSON.stringify(rule); })) return;
  if (type === 'ALL') _workChecklistTargets = [rule];
  else { _workChecklistTargets = _workChecklistTargets.filter(function (x) { return x.type !== 'ALL'; }); _workChecklistTargets.push(rule); }
  workChecklistRenderTargets();
}

function workChecklistRemoveTarget(index) {
  _workChecklistTargets.splice(index, 1);
  workChecklistRenderTargets();
}

function workChecklistRenderTargets() {
  var chips = document.getElementById('work-target-chips');
  var preview = document.getElementById('work-target-preview');
  if (!chips || !preview) return;
  chips.innerHTML = _workChecklistTargets.map(function (rule, i) {
    return '<span class="work-target-chip">' + workChecklistEscape(workChecklistTargetLabel(rule)) +
      ' <button type="button" onclick="workChecklistRemoveTarget(' + i + ')" aria-label="Hapus penerima">×</button></span>';
  }).join('');
  var people = (_workChecklistOwnerData.people || []).filter(function (p) {
    return _workChecklistTargets.some(function (r) {
      return r.type === 'ALL' || (r.type === 'BAGIAN' && r.bagian === p.bagian) ||
        (r.type === 'JABATAN' && r.bagian === p.bagian && r.jabatan === p.jabatan) ||
        (r.type === 'USER' && r.user_id === p.id);
    });
  });
  preview.textContent = people.length ? 'Penerima saat ini (' + people.length + '): ' + people.map(function (p) { return p.nama; }).join(', ') :
    _workChecklistTargets.length ? 'Belum ada karyawan aktif yang cocok. Karyawan baru dengan bagian/jabatan ini akan menerima tugas.' :
    'Pilih penerima untuk melihat karyawan yang akan menerima tugas.';
}

function workChecklistResetForm() {
  document.getElementById('work-task-id').value = '';
  document.getElementById('work-task-title').value = '';
  document.getElementById('work-task-instructions').value = '';
  document.getElementById('work-task-schedule').value = 'DAILY';
  document.getElementById('work-task-weekday').value = '1';
  document.getElementById('work-task-monthday').value = '1';
  document.getElementById('work-task-time').value = '';
  document.getElementById('work-task-effective').value = workChecklistDateToday();
  document.getElementById('work-task-allow-na').checked = true;
  document.getElementById('work-task-active').checked = true;
  var bagian = document.getElementById('work-owner-bagian').value;
  var jabatan = document.getElementById('work-owner-jabatan').value;
  _workChecklistTargets = bagian && jabatan ? [{ type: 'JABATAN', bagian: bagian, jabatan: jabatan }] : [];
  workChecklistScheduleChanged();
  workChecklistRenderTargets();
  document.getElementById('work-task-save').textContent = 'Simpan Tugas';
}

function workChecklistCancelForm() {
  var card = document.getElementById('work-owner-form-card');
  var home = document.getElementById('work-owner-form-home');
  if (card) {
    var row = card.previousElementSibling;
    if (row && row.classList && row.classList.contains('work-owner-task')) {
      row.classList.remove('is-editing');
      var trigger = row.querySelector('.work-owner-task-trigger');
      if (trigger) trigger.setAttribute('aria-expanded', 'false');
    }
    card.hidden = true;
    if (home && card.parentNode !== home) home.appendChild(card);
  }
  workChecklistResetForm();
}

function workChecklistOpenNewTask() {
  if (!document.getElementById('work-owner-jabatan').value) { showToast('Pilih posisi dahulu'); return; }
  workChecklistCancelForm();
  document.getElementById('work-owner-form-title').textContent = 'Tambah Tugas';
  var card = document.getElementById('work-owner-form-card');
  document.getElementById('work-owner-form-home').appendChild(card);
  card.hidden = false;
}

function workChecklistRenderOwnerTasks() {
  var el = document.getElementById('work-owner-task-list');
  if (!el) return;
  var form = document.getElementById('work-owner-form-card');
  if (form && el.contains(form)) workChecklistCancelForm();
  var bagian = document.getElementById('work-owner-bagian').value;
  var jabatan = document.getElementById('work-owner-jabatan').value;
  var selected = document.getElementById('work-owner-selected');
  var count = document.getElementById('work-owner-count');
  if (!bagian || !jabatan) {
    _workChecklistSelectedTasks.clear();
    el.textContent = 'Pilih bagian dan posisi terlebih dahulu.';
    workChecklistUpdateBulkBar();
    return;
  }
  selected.textContent = bagian + ' / ' + jabatan;
  var tasks = (_workChecklistOwnerData.tasks || []).filter(function (task) {
    return workChecklistAppliesToRole(task, bagian, jabatan);
  });
  var active = tasks.filter(function (t) { return t.active; });
  var removed = tasks.filter(function (t) { return !t.active; });
  var activeIds = new Set(active.map(function (t) { return t.id; }));
  _workChecklistSelectedTasks.forEach(function (id) {
    if (!activeIds.has(id)) _workChecklistSelectedTasks.delete(id);
  });
  count.textContent = active.length + ' tugas aktif';
  var showRemoved = document.getElementById('work-show-removed').checked;
  var groups = [
    { key: 'daily', label: 'Harian', types: ['DAILY'] },
    { key: 'weekly', label: 'Mingguan', types: ['WEEKLY'] },
    { key: 'monthly', label: 'Bulanan', types: ['MONTHLY', 'MONTH_END'] },
    { key: 'conditional', label: 'Saat ada kejadian', types: ['CONDITIONAL'] }
  ];
  function row(task) {
    var id = workChecklistEscape(task.id);
    var content = '<span class="work-owner-task-text"><b>' + workChecklistEscape(task.title) + '</b><small>' +
      workChecklistEscape(workChecklistScheduleLabel(task)) + '</small>' +
      (task.instructions ? '<span class="work-task-preview">' + workChecklistEscape(task.instructions) + '</span>' : '') + '</span>';
    var main = task.active ?
      '<button type="button" class="work-owner-task-main work-owner-task-trigger" aria-expanded="false" aria-controls="work-owner-form-card" onclick="workChecklistToggleEditTask(\'' + id + '\')" title="Tekan untuk edit tugas">' +
      content + '<span class="work-owner-task-chevron" aria-hidden="true">⌄</span></button>' :
      '<div class="work-owner-task-main">' + content + '</div>';
    var choice = task.active ?
      '<label class="work-owner-task-select"><input type="checkbox" class="work-owner-task-check" aria-label="Pilih tugas ' + workChecklistEscape(task.title) + '" onchange="workChecklistSelectTask(\'' + id + '\',this.checked)"' +
      (_workChecklistSelectedTasks.has(task.id) ? ' checked' : '') + '></label>' :
      '<span class="work-owner-task-select" aria-hidden="true"></span>';
    return '<article class="work-owner-task' + (task.active ? '' : ' is-inactive') + (_workChecklistSelectedTasks.has(task.id) ? ' is-selected' : '') + '" data-task-id="' + id + '">' +
      choice + main + '<div class="work-owner-task-actions">' +
      (task.active ? '<button type="button" class="work-action-delete" onclick="workChecklistDeleteTask(\'' + id + '\')">Hapus</button>' :
        '<button type="button" class="work-action-edit" onclick="workChecklistRestoreTask(\'' + id + '\')">Pulihkan</button>') +
      '</div></article>';
  }
  el.innerHTML = active.length ? groups.map(function (group) {
    var entries = active.filter(function (task) { return group.types.indexOf(task.schedule_type) !== -1; });
    if (!entries.length) return '';
    entries.sort(function (a, b) {
      var aDay = a.schedule_type === 'WEEKLY' ? Number(a.weekday) || 8 : a.schedule_type === 'MONTHLY' ? Number(a.month_day) || 32 : a.schedule_type === 'MONTH_END' ? 32 : 0;
      var bDay = b.schedule_type === 'WEEKLY' ? Number(b.weekday) || 8 : b.schedule_type === 'MONTHLY' ? Number(b.month_day) || 32 : b.schedule_type === 'MONTH_END' ? 32 : 0;
      return aDay - bDay || a.title.localeCompare(b.title, 'id');
    });
    return '<section class="work-owner-group" aria-labelledby="work-group-' + group.key + '"><div class="work-owner-group-head"><h3 id="work-group-' + group.key + '">' + group.label + '</h3><span>' + entries.length + ' tugas</span></div>' + entries.map(row).join('') + '</section>';
  }).join('') : '<div class="work-owner-empty">Belum ada tugas untuk posisi ini. Tekan Tambah Tugas untuk membuatnya.</div>';
  if (showRemoved && removed.length) el.innerHTML += '<section class="work-owner-group work-owner-group-removed" aria-labelledby="work-group-removed"><div class="work-owner-group-head"><h3 id="work-group-removed">Tugas yang dihapus</h3><span>' + removed.length + ' tugas</span></div>' + removed.map(row).join('') + '</section>';
  var removedLabel = document.querySelector('.work-show-removed');
  if (removedLabel) removedLabel.style.display = removed.length ? 'flex' : 'none';
  workChecklistUpdateBulkBar();
}

function workChecklistFillForm(task, copy) {
  workChecklistCancelForm();
  var card = document.getElementById('work-owner-form-card');
  var row = document.querySelector('#work-owner-task-list [data-task-id="' + task.id + '"]');
  if (row && !copy) {
    row.insertAdjacentElement('afterend', card);
    row.classList.add('is-editing');
    var trigger = row.querySelector('.work-owner-task-trigger');
    if (trigger) trigger.setAttribute('aria-expanded', 'true');
  } else document.getElementById('work-owner-form-home').appendChild(card);
  card.hidden = false;
  document.getElementById('work-owner-form-title').textContent = copy ? 'Salin Tugas' : 'Edit Tugas';
  document.getElementById('work-task-id').value = copy ? '' : task.id;
  document.getElementById('work-task-title').value = copy ? task.title + ' (salinan)' : task.title;
  document.getElementById('work-task-instructions').value = task.instructions || '';
  document.getElementById('work-task-schedule').value = task.schedule_type;
  document.getElementById('work-task-weekday').value = task.weekday || 1;
  document.getElementById('work-task-monthday').value = task.month_day || 1;
  document.getElementById('work-task-time').value = task.due_time ? String(task.due_time).slice(0, 5) : '';
  document.getElementById('work-task-effective').value = copy ? workChecklistDateToday() : task.effective_from;
  document.getElementById('work-task-allow-na').checked = !!task.allow_not_applicable;
  document.getElementById('work-task-active').checked = !!task.active;
  _workChecklistTargets = JSON.parse(JSON.stringify(task.target_rules || []));
  workChecklistScheduleChanged();
  workChecklistRenderTargets();
  document.getElementById('work-task-save').textContent = copy ? 'Simpan Salinan' : 'Simpan Perubahan';
}

function workChecklistToggleEditTask(id) {
  var card = document.getElementById('work-owner-form-card');
  var row = document.querySelector('#work-owner-task-list [data-task-id="' + id + '"]');
  if (card && row && !card.hidden && card.previousElementSibling === row) {
    workChecklistCancelForm();
    return;
  }
  workChecklistEditTask(id);
}

function workChecklistEditTask(id) {
  var task = (_workChecklistOwnerData.tasks || []).find(function (t) { return t.id === id; });
  if (task) workChecklistFillForm(task, false);
}
function workChecklistCopyTask(id) {
  var task = (_workChecklistOwnerData.tasks || []).find(function (t) { return t.id === id; });
  if (task) workChecklistFillForm(task, true);
}

function workChecklistTaskPayload() {
  var type = document.getElementById('work-task-schedule').value;
  return {
    id: document.getElementById('work-task-id').value || null,
    title: document.getElementById('work-task-title').value.trim(),
    instructions: document.getElementById('work-task-instructions').value.trim(),
    scheduleType: type,
    weekday: type === 'WEEKLY' ? Number(document.getElementById('work-task-weekday').value) : null,
    monthDay: type === 'MONTHLY' ? Number(document.getElementById('work-task-monthday').value) : null,
    dueTime: document.getElementById('work-task-time').value || null,
    effectiveFrom: document.getElementById('work-task-effective').value || workChecklistDateToday(),
    allowNotApplicable: document.getElementById('work-task-allow-na').checked,
    active: document.getElementById('work-task-active').checked,
    targetRules: _workChecklistTargets
  };
}

function workChecklistSaveTask() {
  var payload = workChecklistTaskPayload();
  if (payload.title.length < 3) { showToast('Nama tugas minimal 3 karakter'); return; }
  if (!payload.targetRules.length) { showToast('Pilih penerima tugas'); return; }
  var btn = document.getElementById('work-task-save');
  btn.disabled = true;
  gasCall('saveWorkChecklistTask', [payload], function (result) {
    btn.disabled = false;
    if (!result || !result.success) { showToast((result && result.msg) || 'Gagal menyimpan tugas'); return; }
    showToast('Tugas berhasil disimpan');
    workChecklistCancelForm();
    workChecklistLoadOwner();
  }, function () { btn.disabled = false; showToast('Koneksi gagal saat menyimpan'); });
}

function workChecklistTaskActivePayload(task, active) {
  return {
    id: task.id, title: task.title, instructions: task.instructions,
    scheduleType: task.schedule_type, weekday: task.weekday, monthDay: task.month_day,
    dueTime: task.due_time, effectiveFrom: task.effective_from,
    allowNotApplicable: task.allow_not_applicable, active: active,
    targetRules: task.target_rules
  };
}

function workChecklistSetTaskActive(id, active) {
  var task = (_workChecklistOwnerData.tasks || []).find(function (t) { return t.id === id; });
  if (!task || _workChecklistBulkDeleting) return;
  gasCall('saveWorkChecklistTask', [workChecklistTaskActivePayload(task, active)], function (result) {
    if (!result || !result.success) { showToast((result && result.msg) || 'Gagal mengubah tugas'); return; }
    _workChecklistSelectedTasks.delete(id);
    showToast(active ? 'Tugas dipulihkan' : 'Tugas dihapus dari checklist aktif');
    workChecklistCancelForm();
    workChecklistLoadOwner();
  }, function () { showToast('Koneksi gagal'); });
}

function workChecklistUpdateBulkBar() {
  var bar = document.getElementById('work-owner-bulk-bar');
  if (!bar) return;
  var count = _workChecklistSelectedTasks.size;
  bar.hidden = count === 0;
  document.getElementById('work-owner-bulk-count').textContent =
    count + ' tugas dipilih' + (_workChecklistBulkStatus ? ' · ' + _workChecklistBulkStatus : '');
  var deleteButton = document.getElementById('work-owner-bulk-delete');
  deleteButton.textContent = _workChecklistBulkDeleting ? 'Menghapus...' : 'Hapus yang dipilih';
  deleteButton.disabled = _workChecklistBulkDeleting || !count;
  ['work-owner-bulk-all', 'work-owner-bulk-clear', 'work-owner-bagian', 'work-owner-jabatan', 'work-owner-add'].forEach(function (id) {
    var control = document.getElementById(id);
    if (control) control.disabled = _workChecklistBulkDeleting || (id === 'work-owner-add' && !document.getElementById('work-owner-jabatan').value);
  });
  document.querySelectorAll('#work-owner-task-list .work-owner-task-check, #work-owner-task-list .work-owner-task-actions button').forEach(function (control) {
    control.disabled = _workChecklistBulkDeleting;
  });
}

function workChecklistSelectTask(id, checked) {
  if (_workChecklistBulkDeleting) return;
  if (checked) _workChecklistSelectedTasks.add(id);
  else _workChecklistSelectedTasks.delete(id);
  var row = document.querySelector('#work-owner-task-list [data-task-id="' + id + '"]');
  if (row) row.classList.toggle('is-selected', checked);
  _workChecklistBulkStatus = '';
  workChecklistUpdateBulkBar();
}

function workChecklistSelectAllTasks() {
  if (_workChecklistBulkDeleting) return;
  document.querySelectorAll('#work-owner-task-list .work-owner-task-check').forEach(function (checkbox) {
    checkbox.checked = true;
    var row = checkbox.closest('.work-owner-task');
    if (row) {
      _workChecklistSelectedTasks.add(row.dataset.taskId);
      row.classList.add('is-selected');
    }
  });
  _workChecklistBulkStatus = '';
  workChecklistUpdateBulkBar();
}

function workChecklistClearSelection() {
  if (_workChecklistBulkDeleting) return;
  _workChecklistSelectedTasks.clear();
  _workChecklistBulkStatus = '';
  document.querySelectorAll('#work-owner-task-list .work-owner-task-check').forEach(function (checkbox) {
    checkbox.checked = false;
    checkbox.closest('.work-owner-task').classList.remove('is-selected');
  });
  workChecklistUpdateBulkBar();
}

async function workChecklistDeleteSelected() {
  if (_workChecklistBulkDeleting) return;
  var tasks = (_workChecklistOwnerData.tasks || []).filter(function (task) {
    return task.active && _workChecklistSelectedTasks.has(task.id);
  });
  if (!tasks.length) return;
  if (!window.confirm('Hapus ' + tasks.length + ' tugas yang dipilih dari checklist aktif? Tugas yang juga diberikan ke bagian lain akan ikut nonaktif. Riwayat jawaban tetap tersimpan dan tugas bisa dipulihkan.')) return;
  workChecklistCancelForm();
  _workChecklistBulkDeleting = true;
  _workChecklistBulkStatus = '0/' + tasks.length + ' diproses';
  workChecklistUpdateBulkBar();
  var done = 0;
  var failed = 0;
  for (var i = 0; i < tasks.length; i++) {
    var result = await new Promise(function (resolve) {
      try {
        gasCall('saveWorkChecklistTask', [workChecklistTaskActivePayload(tasks[i], false)], resolve,
          function () { resolve({ success: false, msg: 'Koneksi gagal' }); });
      } catch (error) { resolve({ success: false, msg: error.message }); }
    });
    if (result && result.success) {
      done++;
      _workChecklistSelectedTasks.delete(tasks[i].id);
    } else failed++;
    _workChecklistBulkStatus = (i + 1) + '/' + tasks.length + ' diproses';
    workChecklistUpdateBulkBar();
  }
  _workChecklistBulkDeleting = false;
  _workChecklistBulkStatus = failed ? done + ' dihapus, ' + failed + ' gagal. Coba lagi untuk yang tersisa.' : '';
  showToast(failed ? _workChecklistBulkStatus : done + ' tugas dihapus dari checklist aktif');
  workChecklistLoadOwner();
}

function workChecklistDeleteTask(id) {
  var task = (_workChecklistOwnerData.tasks || []).find(function (t) { return t.id === id; });
  if (!task) return;
  if (!window.confirm('Hapus tugas "' + task.title + '" dari checklist aktif? Riwayat jawaban tetap tersimpan.')) return;
  workChecklistSetTaskActive(id, false);
}

function workChecklistRestoreTask(id) {
  workChecklistSetTaskActive(id, true);
}

function workChecklistRenderRoleSelectors() {
  var people = (_workChecklistOwnerData.people || []).filter(function (p) {
    return String(p.bagian || '').toLowerCase() !== 'finance';
  });
  var roles = _workChecklistOwnerData.roles || [];
  document.getElementById('work-role-person').innerHTML = '<option value="">Pilih karyawan</option>' + people.map(function (p) {
    return '<option value="' + workChecklistEscape(p.id) + '">' + workChecklistEscape(p.nama + ' · ' + p.bagian + ' / ' + p.jabatan) + '</option>';
  }).join('');
  document.getElementById('work-role-new').innerHTML = '<option value="">Pilih jabatan baru</option>' + roles.map(function (r) {
    return '<option value="' + workChecklistEscape(r.bagian + '\u0000' + r.jabatan) + '">' + workChecklistEscape(r.bagian + ' / ' + r.jabatan) + '</option>';
  }).join('');
}

function workChecklistRenderCoverage() {
  var el = document.getElementById('work-owner-coverage');
  if (!el) return;
  var rows = _workChecklistOwnerData.todayCoverage || [];
  if (!rows.length) { el.textContent = 'Belum ada karyawan aktif.'; return; }
  var states = rows.map(function (r) {
    var due = Number(r.due) || 0;
    var answered = Number(r.answered) || 0;
    var kind = !due ? 'none' : r.pulang ? (answered >= due ? 'done' : 'action') : 'waiting';
    return { row: r, due: due, answered: answered, kind: kind };
  });
  var counts = { action: 0, waiting: 0, done: 0, none: 0 };
  states.forEach(function (s) { counts[s.kind]++; });
  var order = { action: 0, waiting: 1, done: 2, none: 3 };
  states.sort(function (a, b) { return order[a.kind] - order[b.kind] || String(a.row.nama).localeCompare(String(b.row.nama), 'id'); });
  var labels = { action: 'Perlu diisi', waiting: 'Belum pulang', done: 'Selesai', none: 'Tanpa tugas' };
  el.innerHTML = '<div class="work-coverage-date">' + workChecklistEscape(_workChecklistOwnerData.today || 'Hari ini') + '</div>' +
    '<div class="work-coverage-totals"><div><b>' + counts.action + '</b><span>Perlu diisi</span></div><div><b>' + counts.waiting +
    '</b><span>Belum pulang</span></div><div><b>' + counts.done + '</b><span>Selesai</span></div></div>' +
    '<div class="work-coverage-rows">' + states.map(function (s) {
      var r = s.row;
      return '<article class="work-coverage-row"><div><b>' + workChecklistEscape(r.nama) + '</b><small>' +
        workChecklistEscape(r.bagian + ' / ' + r.jabatan) + '</small><span>' + s.answered + ' dari ' + s.due +
        ' pekerjaan dijawab</span></div><strong class="work-coverage-state is-' + s.kind + '">' + labels[s.kind] + '</strong></article>';
    }).join('') + '</div>';
}

function workChecklistAddRole() {
  var bagian = document.getElementById('work-role-bagian').value.trim();
  var jabatan = document.getElementById('work-role-jabatan').value.trim();
  if (!bagian || !jabatan) { showToast('Isi bagian dan jabatan'); return; }
  gasCall('addWorkChecklistRole', [bagian, jabatan], function (result) {
    if (!result || !result.success) { showToast((result && result.msg) || 'Gagal menambah jabatan'); return; }
    showToast('Jabatan tersedia untuk pendaftaran');
    document.getElementById('work-role-bagian').value = '';
    document.getElementById('work-role-jabatan').value = '';
    _daftarOptions = null;
    _workChecklistPreferredRole = { bagian: bagian, jabatan: jabatan };
    workChecklistLoadOwner();
  }, function () { showToast('Koneksi gagal'); });
}

function workChecklistSetUserRole() {
  var userId = document.getElementById('work-role-person').value;
  var raw = document.getElementById('work-role-new').value;
  if (!userId || !raw) { showToast('Pilih karyawan dan jabatan'); return; }
  var parts = raw.split('\u0000');
  gasCall('setWorkChecklistUserRole', [userId, parts[0], parts[1]], function (result) {
    if (!result || !result.success) { showToast((result && result.msg) || 'Gagal mengubah jabatan'); return; }
    showToast('Jabatan karyawan diperbarui');
    workChecklistLoadOwner();
  }, function () { showToast('Koneksi gagal'); });
}

function workChecklistLoadReport() {
  var from = document.getElementById('work-report-from').value;
  var to = document.getElementById('work-report-to').value;
  var el = document.getElementById('work-report-list');
  if (!from || !to) { el.textContent = 'Pilih rentang tanggal.'; return; }
  if (to < from) { el.textContent = 'Tanggal akhir harus sama atau setelah tanggal awal.'; return; }
  el.textContent = 'Memuat laporan...';
  gasCall('getOwnerWorkChecklistReport', [from, to], function (result) {
    if (!result || !result.success) { el.textContent = (result && result.msg) || 'Gagal memuat laporan'; return; }
    _workChecklistReportRows = result.rows || [];
    workChecklistRenderReport();
  }, function () { el.textContent = 'Koneksi gagal saat memuat laporan.'; });
}

function workChecklistRenderReport() {
    var el = document.getElementById('work-report-list');
    var query = (document.getElementById('work-report-search').value || '').toLowerCase().trim();
    var rows = _workChecklistReportRows.filter(function (r) {
      return !query || [r.name,r.bagian,r.jabatan,r.title].join(' ').toLowerCase().indexOf(query) !== -1;
    });
    if (!rows.length) { el.textContent = 'Belum ada jawaban yang cocok pada rentang ini.'; return; }
    var groups = [], byKey = Object.create(null);
    rows.forEach(function (r) {
      var key = r.attendanceEventId || [r.date, r.name, r.bagian, r.jabatan].join('|');
      if (!byKey[key]) {
        byKey[key] = { date: r.date, name: r.name, bagian: r.bagian, jabatan: r.jabatan,
          answers: [], totals: { SELESAI: 0, TIDAK_TERJADI: 0, KENDALA: 0 } };
        groups.push(byKey[key]);
      }
      byKey[key].answers.push(r);
      if (byKey[key].totals[r.answer] != null) byKey[key].totals[r.answer]++;
    });
    el.innerHTML = '<div class="work-report-summary">' + groups.length + ' catatan karyawan · ' + rows.length + ' jawaban</div>' +
      groups.map(function (group) {
        var totals = group.totals;
        return '<article class="work-answer-group"><div class="work-answer-group-head"><div><b>' + workChecklistEscape(group.name) +
          '</b><small>' + workChecklistEscape(group.date + ' · ' + group.bagian + ' / ' + group.jabatan) + '</small></div>' +
          '<div class="work-answer-counts"><span>' + totals.SELESAI + ' selesai</span><span>' + totals.TIDAK_TERJADI +
          ' tidak terjadi</span><span class="' + (totals.KENDALA ? 'has-issue' : '') + '">' + totals.KENDALA + ' belum selesai</span></div></div>' +
          group.answers.map(function (r) {
            var label = r.answer === 'KENDALA' ? 'Belum selesai' : r.answer === 'TIDAK_TERJADI' ? 'Tidak terjadi' : 'Selesai';
            return '<div class="work-answer-item"><span>' + workChecklistEscape(r.title) + '</span><strong class="work-answer work-answer-' +
              workChecklistEscape(r.answer) + '">' + label + '</strong>' +
              (r.note ? '<p>' + workChecklistEscape(r.note) + '</p>' : '') + '</div>';
          }).join('') + '</article>';
      }).join('');
}

function workChecklistOpenCheckout() {
  var modal = document.getElementById('work-checkout-modal');
  var el = document.getElementById('work-checkout-list');
  if (!modal || !el) return;
  _workCheckoutAnswers = [];
  _workCheckoutTasks = [];
  modal.hidden = false;
  el.textContent = 'Memuat checklist hari ini...';
  document.getElementById('work-checkout-submit').disabled = true;
  gasCall('getMyWorkChecklist', [], function (result) {
    if (!result || !result.success) { el.textContent = (result && result.msg) || 'Checklist gagal dimuat. Coba lagi.'; return; }
    _workCheckoutTasks = result.tasks || [];
    if (!_workCheckoutTasks.length) { modal.hidden = true; submitAttendanceCamera(); return; }
    el.innerHTML = _workCheckoutTasks.map(function (task, i) {
      var name = 'work-answer-' + i;
      return '<article class="work-task-card work-answer-card" data-task-id="' + workChecklistEscape(task.id) + '"><div class="work-task-top"><b>' + workChecklistEscape(task.title) + '</b><span>' + workChecklistEscape(workChecklistScheduleLabel(task)) + '</span></div>' +
        (task.instructions ? '<p>' + workChecklistEscape(task.instructions) + '</p>' : '') +
        (task.upcoming ? '<small class="work-upcoming">Jika pulang sebelum jam tugas, pilih Kendala dan tulis alasannya.</small>' : '') +
        '<div class="work-answer-options"><label><input type="radio" name="' + name + '" value="SELESAI" onchange="workChecklistUpdateProgress()"> Selesai</label>' +
        (task.allowNotApplicable ? '<label><input type="radio" name="' + name + '" value="TIDAK_TERJADI" onchange="workChecklistUpdateProgress()"> Tidak terjadi</label>' : '') +
        '<label><input type="radio" name="' + name + '" value="KENDALA" onchange="workChecklistUpdateProgress()"> Ada kendala</label></div>' +
        '<textarea class="form-input work-answer-note" maxlength="500" rows="2" placeholder="Alasan jika tidak selesai" oninput="workChecklistUpdateProgress()"></textarea></article>';
    }).join('');
    workChecklistUpdateProgress();
  }, function () { el.textContent = 'Koneksi gagal. Tutup dan coba lagi.'; });
}

function workChecklistCloseCheckout(paksa) {
  var modal = document.getElementById('work-checkout-modal');
  if (_workChecklistAfterMode && !paksa) {
    showToast('Checklist hari ini wajib diisi dulu ya.');
    return;
  }
  if (modal) modal.hidden = true;
  var btn = document.getElementById('work-checkout-submit');
  _workChecklistAfterMode = false;
  if (btn) { btn.disabled = false; btn.textContent = 'Kirim Checklist & Absen Pulang'; }
}

function workChecklistCollectAnswers() {
  var cards = document.querySelectorAll('#work-checkout-list .work-answer-card');
  var answers = [], incomplete = 0;
  cards.forEach(function (card, i) {
    var checked = card.querySelector('input[type="radio"]:checked');
    var note = card.querySelector('textarea').value.trim();
    if (!checked || (checked.value !== 'SELESAI' && note.length < 3)) { incomplete++; return; }
    answers.push({ taskId: _workCheckoutTasks[i].id, version: _workCheckoutTasks[i].version,
      answer: checked.value, note: note });
  });
  return { answers: answers, incomplete: incomplete };
}

function workChecklistUpdateProgress() {
  var data = workChecklistCollectAnswers();
  var total = _workCheckoutTasks.length;
  document.getElementById('work-checkout-progress').textContent = (total - data.incomplete) + ' dari ' + total + ' tugas sudah dijawab' +
    (data.incomplete ? '. Isi alasan minimal 3 karakter untuk tugas yang tidak selesai.' : (_workChecklistAfterMode ? '. Siap disimpan.' : '. Siap kirim absensi Pulang.'));
  document.getElementById('work-checkout-submit').disabled = data.incomplete > 0;
}

function workChecklistSubmitCheckout() {
  var data = workChecklistCollectAnswers();
  if (data.incomplete) { showToast('Jawab seluruh tugas dan isi alasan bila perlu'); return; }
  _workCheckoutAnswers = data.answers;
  var btn = document.getElementById('work-checkout-submit');
  btn.disabled = true;

  if (_workChecklistAfterMode) {
    btn.textContent = 'Menyimpan checklist...';
    gasCall('saveWorkChecklistAnswers', [data.answers], function (res) {
      btn.disabled = false;
      btn.textContent = 'Simpan Checklist';
      if (!res || res.success === false) { showToast((res && res.msg) || 'Checklist gagal disimpan'); return; }
      workChecklistCloseCheckout(true);
      showToast('Checklist tersimpan. Makasih sudah jujur!');
    }, function () {
      btn.disabled = false;
      btn.textContent = 'Simpan Checklist';
      showToast('Koneksi gagal menyimpan checklist');
    });
    return;
  }

  btn.textContent = 'Mengirim absensi...';
  submitAttendanceCamera();
}

// Checklist WAJIB setelah absen pulang: HP bergetar, popup muncul, harus diisi.
function workChecklistOpenAfterCheckout() {
  var modal = document.getElementById('work-checkout-modal');
  var el = document.getElementById('work-checkout-list');
  if (!modal || !el) return;

  _workChecklistAfterMode = true;
  _workCheckoutAnswers = [];
  _workCheckoutTasks = [];
  modal.hidden = false;

  // getar singkat (dukungan tergantung browser/HP)
  try { if (navigator.vibrate) navigator.vibrate([120, 80, 160]); } catch (e) {}

  var eyebrow = document.querySelector('#work-checkout-modal .eyebrow');
  var judul = document.getElementById('work-checkout-title');
  var sub = document.querySelector('#work-checkout-modal p');
  var tutup = document.querySelector('#work-checkout-modal .work-checkout-head button');
  var btn = document.getElementById('work-checkout-submit');

  if (eyebrow) eyebrow.textContent = 'WAJIB DIISI · JUJUR APA ADANYA';
  if (judul) judul.textContent = 'Jujur ya — mana yang belum selesai hari ini?';
  if (sub) sub.textContent = 'Centang apa adanya. Checklist ini bukan hukuman, tapi pengingat supaya besok tidak ada pekerjaan yang terlewat.';
  if (tutup) tutup.hidden = true;
  if (btn) { btn.disabled = true; btn.textContent = 'Simpan Checklist (wajib)'; }

  el.textContent = 'Memuat checklist hari ini...';

  gasCall('getMyWorkChecklist', [], function (result) {
    if (!result || !result.success) { el.textContent = (result && result.msg) || 'Checklist gagal dimuat.'; return; }
    _workCheckoutTasks = result.tasks || [];
    if (!_workCheckoutTasks.length) {
      // tidak ada tugas hari ini: tidak perlu mengganggu
      modal.hidden = true;
      workChecklistCloseCheckout();
      return;
    }
    el.innerHTML = _workCheckoutTasks.map(function (task, i) {
      var name = 'work-after-' + i;
      return '<article class="work-task-card work-answer-card" data-task-id="' + workChecklistEscape(task.id) + '">' +
        '<div class="work-task-top"><b>' + workChecklistEscape(task.title) + '</b></div>' +
        (task.instructions ? '<p>' + workChecklistEscape(task.instructions) + '</p>' : '') +
        '<div class="work-answer-options">' +
        '<label><input type="radio" name="' + name + '" value="SELESAI" onchange="workChecklistUpdateProgress()"> Selesai</label>' +
        (task.allowNotApplicable ? '<label><input type="radio" name="' + name + '" value="TIDAK_TERJADI" onchange="workChecklistUpdateProgress()"> Tidak terjadi</label>' : '') +
        '<label><input type="radio" name="' + name + '" value="KENDALA" onchange="workChecklistUpdateProgress()"> Belum selesai</label></div>' +
        '<textarea class="form-input work-answer-note" maxlength="500" rows="2" placeholder="Tulis apa adanya: kenapa belum selesai?" oninput="workChecklistUpdateProgress()"></textarea>' +
        '</article>';
    }).join('');
    workChecklistUpdateProgress();
  }, function () { el.textContent = 'Koneksi gagal. Tutup aplikasi lalu buka lagi.'; });
}

function workChecklistAfterAttendance(result) {
  var btn = document.getElementById('work-checkout-submit');
  if (btn) { btn.disabled = false; btn.textContent = 'Kirim Checklist & Absen Pulang'; }
  if (result && result.success) {
    workChecklistCloseCheckout();
    _workCheckoutAnswers = [];
  } else if (result && result.msg) {
    document.getElementById('work-checkout-progress').textContent = result.msg;
    if (result.code === 'CHECKLIST_CHANGED') {
      document.getElementById('work-checkout-list').textContent = 'Tugas diperbarui Owner. Tutup lalu buka kembali checklist Pulang.';
      if (btn) btn.disabled = true;
    }
  }
}
