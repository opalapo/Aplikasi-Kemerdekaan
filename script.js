// ============================================================
//  LOMBA KEMERDEKAAN — script.js
//  Vanilla JS SPA | localStorage | Web Audio | Clipboard
// ============================================================

// ── State ────────────────────────────────────────────────────
let state = {
  category: 'futsal', // 'futsal' | 'basket'
  currentPage: 'pageTim',
  activeScoredMatchId: null,
  timer: {
    interval: null,
    seconds: 0,
    running: false
  }
};

// ── Storage Layer ────────────────────────────────────────────
const STORAGE_KEY = 'lombaKemerdekaan_v1';

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultData();
    return JSON.parse(raw);
  } catch (e) {
    return defaultData();
  }
}

function saveData(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function defaultData() {
  return {
    futsal: { teams: [], matches: [], history: [] },
    basket: { teams: [], matches: [], history: [] }
  };
}

let appData = loadData();

// ── Helpers ──────────────────────────────────────────────────
function genId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function catData() {
  return appData[state.category];
}

function showToast(msg, duration = 2200) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(el._timeout);
  el._timeout = setTimeout(() => el.classList.remove('show'), duration);
}

function formatTime(totalSec) {
  const m = Math.floor(totalSec / 60).toString().padStart(2, '0');
  const s = (totalSec % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

function timerDuration() {
  return state.category === 'futsal' ? 20 * 60 : 10 * 60;
}

function nowStr() {
  return new Date().toLocaleString('id-ID', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
}

// ── Web Audio — Peluit ───────────────────────────────────────
function playWhistle() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1050, ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(1200, ctx.currentTime + 0.1);
    gain.gain.setValueAtTime(0.6, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.65);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.65);
  } catch (e) {
    console.warn('Audio not available', e);
  }
}

// ── Clipboard ────────────────────────────────────────────────
function copyToClipboard(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => {
      showToast('✅ Hasil disalin ke clipboard!');
    }).catch(() => fallbackCopy(text));
  } else {
    fallbackCopy(text);
  }
}

function fallbackCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.focus(); ta.select();
  try {
    document.execCommand('copy');
    showToast('✅ Hasil disalin ke clipboard!');
  } catch (e) {
    showToast('❌ Gagal menyalin ke clipboard.');
  }
  document.body.removeChild(ta);
}

function buildShareText(match) {
  const winner = match.scoreA > match.scoreB
    ? match.teamAName
    : match.scoreB > match.scoreA
      ? match.teamBName
      : 'Seri';
  return `🏆 [HASIL PERTANDINGAN]
${match.fase || 'Pertandingan'}
${match.teamAName}  ${match.scoreA}  —  ${match.scoreB}  ${match.teamBName}
Kategori: ${match.category === 'futsal' ? '⚽ Futsal' : '🏀 Basket'}
${winner !== 'Seri' ? `🥇 Pemenang: ${winner}` : '🤝 Hasil Seri'}
📅 ${nowStr()}`;
}

// ── Navigation ───────────────────────────────────────────────
function navigateTo(pageId) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById(pageId).classList.add('active');
  document.querySelectorAll('.nav-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.page === pageId);
  });
  state.currentPage = pageId;

  if (pageId === 'pageTim')          renderTim();
  if (pageId === 'pagePertandingan') renderPertandingan();
  if (pageId === 'pageScoreboard')   renderScoreboard();
  if (pageId === 'pageRiwayat')      renderRiwayat();
}

// ── Category ─────────────────────────────────────────────────
function setCategory(cat) {
  state.category = cat;
  // Stop timer if running
  stopTimer();
  state.activeScoredMatchId = null;

  document.querySelectorAll('.cat-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.cat === cat);
  });

  // Re-render active page
  navigateTo(state.currentPage);
}

// ── TIM ──────────────────────────────────────────────────────
function renderTim() {
  const teams = catData().teams;
  const list = document.getElementById('listTim');

  if (teams.length === 0) {
    list.innerHTML = `<div class="empty-state"><span class="emoji">👥</span>Belum ada tim.<br>Tambahkan tim pertama!</div>`;
    return;
  }

  list.innerHTML = teams.map(t => `
    <div class="tim-item">
      <div>
        <div class="tim-item-name">${escHtml(t.name)}</div>
        <div class="tim-item-sub">ID: ${t.id}</div>
      </div>
      <div class="tim-item-actions">
        <button class="btn-danger" onclick="deleteTim('${t.id}')" title="Hapus tim">🗑️</button>
      </div>
    </div>
  `).join('');
}

function tambahTim() {
  const inp = document.getElementById('inputNamaTim');
  const name = inp.value.trim();
  if (!name) { showToast('⚠️ Nama tim tidak boleh kosong.'); return; }

  const existing = catData().teams.find(t => t.name.toLowerCase() === name.toLowerCase());
  if (existing) { showToast('⚠️ Nama tim sudah ada.'); return; }

  catData().teams.push({ id: genId(), name });
  saveData(appData);
  inp.value = '';
  renderTim();
  showToast(`✅ Tim "${name}" ditambahkan!`);
}

function deleteTim(id) {
  const cat = catData();
  const tim = cat.teams.find(t => t.id === id);
  if (!tim) return;

  // Check if used in active match
  const inUse = cat.matches.some(m =>
    (m.teamAId === id || m.teamBId === id) && m.status !== 'done'
  );
  if (inUse) {
    showToast('⚠️ Tim masih digunakan di pertandingan aktif!');
    return;
  }

  cat.teams = cat.teams.filter(t => t.id !== id);
  saveData(appData);
  renderTim();
  showToast(`🗑️ Tim "${tim.name}" dihapus.`);
}

// ── PERTANDINGAN ─────────────────────────────────────────────
function renderPertandingan() {
  const cat = catData();
  const selA = document.getElementById('selectTimA');
  const selB = document.getElementById('selectTimB');

  const opts = `<option value="">— Pilih Tim —</option>` +
    cat.teams.map(t => `<option value="${t.id}">${escHtml(t.name)}</option>`).join('');
  selA.innerHTML = opts;
  selB.innerHTML = opts;

  const list = document.getElementById('listPertandingan');

  if (cat.matches.length === 0) {
    list.innerHTML = `<div class="empty-state"><span class="emoji">📋</span>Belum ada pertandingan.<br>Buat pertandingan baru!</div>`;
    return;
  }

  list.innerHTML = cat.matches.map(m => {
    const statusLabel = m.status === 'pending' ? 'Menunggu'
      : m.status === 'live' ? '🔴 Live'
      : '✅ Selesai';
    return `
      <div class="match-item">
        <div class="match-item-head">
          <span class="match-fase">${escHtml(m.fase || 'Umum')}</span>
          <span class="match-status ${m.status}">${statusLabel}</span>
        </div>
        <div class="match-teams">
          <span class="match-team">${escHtml(m.teamAName)}</span>
          <span class="match-skor">${m.scoreA} - ${m.scoreB}</span>
          <span class="match-team">${escHtml(m.teamBName)}</span>
        </div>
        <div class="match-actions">
          ${m.status !== 'done' ? `<button class="btn-primary" onclick="goToScoreboard('${m.id}')">▶ Mulai/Lanjut</button>` : ''}
          ${m.status === 'done' ? `<button class="btn-secondary" onclick="shareMatch('${m.id}')">📋 Salin Hasil</button>` : ''}
          <button class="btn-danger" onclick="deleteMatch('${m.id}')" title="Hapus">🗑️</button>
        </div>
      </div>
    `;
  }).join('');
}

function buatMatch() {
  const cat = catData();
  const aId = document.getElementById('selectTimA').value;
  const bId = document.getElementById('selectTimB').value;
  const fase = document.getElementById('inputFase').value.trim();

  if (!aId || !bId) { showToast('⚠️ Pilih 2 tim terlebih dahulu.'); return; }
  if (aId === bId)   { showToast('⚠️ Pilih tim yang berbeda.'); return; }

  const teamA = cat.teams.find(t => t.id === aId);
  const teamB = cat.teams.find(t => t.id === bId);

  const match = {
    id: genId(),
    category: state.category,
    teamAId: aId, teamAName: teamA.name,
    teamBId: bId, teamBName: teamB.name,
    scoreA: 0, scoreB: 0,
    fase: fase || 'Umum',
    status: 'pending',
    createdAt: nowStr()
  };

  cat.matches.push(match);
  saveData(appData);
  document.getElementById('selectTimA').value = '';
  document.getElementById('selectTimB').value = '';
  document.getElementById('inputFase').value = '';
  renderPertandingan();
  showToast(`✅ Pertandingan ${teamA.name} vs ${teamB.name} dibuat!`);
}

function deleteMatch(id) {
  const cat = catData();
  cat.matches = cat.matches.filter(m => m.id !== id);
  if (state.activeScoredMatchId === id) {
    stopTimer();
    state.activeScoredMatchId = null;
  }
  saveData(appData);
  renderPertandingan();
  showToast('🗑️ Pertandingan dihapus.');
}

function goToScoreboard(id) {
  state.activeScoredMatchId = id;
  stopTimer();
  state.timer.seconds = timerDuration();
  state.timer.running = false;
  navigateTo('pageScoreboard');
}

function shareMatch(id) {
  const cat = catData();
  const m = cat.matches.find(x => x.id === id) ||
            cat.history.find(x => x.id === id);
  if (!m) return;
  copyToClipboard(buildShareText(m));
}

// ── SCOREBOARD ───────────────────────────────────────────────
function renderScoreboard() {
  const card = document.getElementById('scoreboardCard');

  const id = state.activeScoredMatchId;
  if (!id) {
    card.innerHTML = `<div class="sb-no-match">Belum ada pertandingan aktif.<br>Pilih dari tab Pertandingan.</div>`;
    document.getElementById('scoreboardFase').textContent = '— Pilih Pertandingan —';
    return;
  }

  const cat = catData();
  const m = cat.matches.find(x => x.id === id);
  if (!m) {
    card.innerHTML = `<div class="sb-no-match">Pertandingan tidak ditemukan.</div>`;
    return;
  }

  document.getElementById('scoreboardFase').textContent =
    `${m.teamAName} vs ${m.teamBName}`;

  // Render timer
  if (!state.timer.seconds) state.timer.seconds = timerDuration();

  const timerSec = state.timer.seconds;
  const warn = timerSec <= 60;
  const dur = timerDuration();
  const pct = (timerSec / dur) * 100;

  card.innerHTML = `
    <div class="sb-header">
      <span class="sb-fase">${escHtml(m.fase)}</span>
      <span class="sb-cat">${m.category === 'futsal' ? '⚽ Futsal' : '🏀 Basket'}</span>
    </div>

    <div class="sb-score-row">
      <!-- Team A -->
      <div class="sb-team">
        <div class="sb-team-name">${escHtml(m.teamAName)}</div>
        <div class="sb-score" id="scoreA">${m.scoreA}</div>
        <div class="sb-score-btns">
          <button class="sb-btn-plus" onclick="changeScore('A',1)">+</button>
          <button class="sb-btn-minus" onclick="changeScore('A',-1)">−</button>
        </div>
      </div>

      <div class="sb-score-sep">:</div>

      <!-- Team B -->
      <div class="sb-team">
        <div class="sb-team-name">${escHtml(m.teamBName)}</div>
        <div class="sb-score" id="scoreB">${m.scoreB}</div>
        <div class="sb-score-btns">
          <button class="sb-btn-plus" onclick="changeScore('B',1)">+</button>
          <button class="sb-btn-minus" onclick="changeScore('B',-1)">−</button>
        </div>
      </div>
    </div>

    <div class="sb-divider"></div>

    <div class="sb-timer-section">
      <div class="sb-timer-display ${warn ? 'warning' : ''}" id="timerDisplay">
        ${formatTime(timerSec)}
      </div>
      <div class="sb-timer-btns">
        <button class="sb-timer-btn ${state.timer.running ? 'pause' : 'start'}" id="btnStartPause"
          onclick="toggleTimer()">
          ${state.timer.running ? '⏸ Pause' : '▶ Start'}
        </button>
        <button class="sb-timer-btn reset" onclick="resetTimer()">🔄 Reset</button>
        <button class="sb-timer-btn whistle" onclick="playWhistle()" title="Peluit">🔊</button>
      </div>
    </div>

    <button class="sb-finish-btn" onclick="finishMatch()">🏁 SELESAI</button>
  `;

  // Mark as live
  if (m.status === 'pending') {
    m.status = 'live';
    saveData(appData);
  }
}

function changeScore(team, delta) {
  const id = state.activeScoredMatchId;
  if (!id) return;
  const m = catData().matches.find(x => x.id === id);
  if (!m) return;

  if (team === 'A') m.scoreA = Math.max(0, m.scoreA + delta);
  else              m.scoreB = Math.max(0, m.scoreB + delta);

  saveData(appData);

  // Update score display without full re-render
  const elA = document.getElementById('scoreA');
  const elB = document.getElementById('scoreB');
  if (elA) elA.textContent = m.scoreA;
  if (elB) elB.textContent = m.scoreB;
}

// Timer
function toggleTimer() {
  if (state.timer.running) pauseTimer();
  else startTimer();
}

function startTimer() {
  if (state.timer.running) return;
  if (state.timer.seconds <= 0) state.timer.seconds = timerDuration();
  state.timer.running = true;

  state.timer.interval = setInterval(() => {
    if (state.timer.seconds <= 0) {
      stopTimer();
      playWhistle();
      showToast('⏰ Waktu habis! Peluit berbunyi.');
      updateTimerUI();
      return;
    }
    state.timer.seconds--;
    updateTimerUI();
  }, 1000);

  updateTimerUI();
}

function pauseTimer() {
  clearInterval(state.timer.interval);
  state.timer.interval = null;
  state.timer.running = false;
  updateTimerUI();
}

function stopTimer() {
  clearInterval(state.timer.interval);
  state.timer.interval = null;
  state.timer.running = false;
}

function resetTimer() {
  stopTimer();
  state.timer.seconds = timerDuration();
  updateTimerUI();
}

function updateTimerUI() {
  const disp = document.getElementById('timerDisplay');
  const btn  = document.getElementById('btnStartPause');
  if (!disp || !btn) return;

  disp.textContent = formatTime(state.timer.seconds);
  disp.className = `sb-timer-display ${state.timer.seconds <= 60 ? 'warning' : ''}`;
  btn.textContent = state.timer.running ? '⏸ Pause' : '▶ Start';
  btn.className   = `sb-timer-btn ${state.timer.running ? 'pause' : 'start'}`;
}

function finishMatch() {
  const id = state.activeScoredMatchId;
  if (!id) return;
  const cat = catData();
  const idx = cat.matches.findIndex(x => x.id === id);
  if (idx < 0) return;

  stopTimer();
  const m = cat.matches[idx];
  m.status = 'done';
  m.finishedAt = nowStr();

  // Move to history
  cat.history.unshift({ ...m });
  cat.matches.splice(idx, 1);
  saveData(appData);

  const shareText = buildShareText(m);
  copyToClipboard(shareText);

  state.activeScoredMatchId = null;
  state.timer.seconds = 0;

  showToast('🏁 Pertandingan selesai! Hasil disalin.', 3000);
  setTimeout(() => navigateTo('pageRiwayat'), 600);
}

// ── RIWAYAT ──────────────────────────────────────────────────
function renderRiwayat() {
  const history = catData().history;
  const list = document.getElementById('listRiwayat');

  if (history.length === 0) {
    list.innerHTML = `<div class="empty-state"><span class="emoji">📜</span>Belum ada riwayat pertandingan.</div>`;
    return;
  }

  list.innerHTML = history.map(m => {
    const winner = m.scoreA > m.scoreB ? m.teamAName
      : m.scoreB > m.scoreA ? m.teamBName : 'Seri 🤝';
    return `
      <div class="riwayat-item">
        <div class="riwayat-header">
          <span class="riwayat-fase">${escHtml(m.fase || 'Umum')}</span>
          <span class="riwayat-cat">${m.category === 'futsal' ? '⚽' : '🏀'} ${m.category}</span>
        </div>
        <div class="riwayat-teams">
          <span class="riwayat-team">${escHtml(m.teamAName)}</span>
          <span class="riwayat-skor">${m.scoreA} — ${m.scoreB}</span>
          <span class="riwayat-team">${escHtml(m.teamBName)}</span>
        </div>
        <div class="riwayat-winner">🥇 ${escHtml(winner)}</div>
        <div class="riwayat-actions">
          <button class="btn-secondary" onclick="copyRiwayat('${m.id}')">📋 Salin</button>
          <button class="btn-danger" onclick="deleteRiwayat('${m.id}')">🗑️</button>
        </div>
        <div class="riwayat-time">📅 ${m.finishedAt || m.createdAt}</div>
      </div>
    `;
  }).join('');
}

function copyRiwayat(id) {
  const m = catData().history.find(x => x.id === id);
  if (!m) return;
  copyToClipboard(buildShareText(m));
}

function deleteRiwayat(id) {
  catData().history = catData().history.filter(x => x.id !== id);
  saveData(appData);
  renderRiwayat();
  showToast('🗑️ Riwayat dihapus.');
}

// ── IMPORT / EXPORT ──────────────────────────────────────────
function exportData() {
  const json = JSON.stringify(appData, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = `lomba-kemerdekaan-backup-${Date.now()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast('✅ Data berhasil diexport!');
}

function importData(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const parsed = JSON.parse(e.target.result);
      // Validate structure
      if (!parsed.futsal || !parsed.basket) throw new Error('Format tidak valid');
      ['futsal', 'basket'].forEach(cat => {
        if (!Array.isArray(parsed[cat].teams))   parsed[cat].teams   = [];
        if (!Array.isArray(parsed[cat].matches)) parsed[cat].matches = [];
        if (!Array.isArray(parsed[cat].history)) parsed[cat].history = [];
      });

      appData = parsed;
      saveData(appData);
      navigateTo(state.currentPage);
      showToast('✅ Data berhasil diimport!', 3000);
    } catch (err) {
      showToast('❌ File tidak valid. Pastikan format JSON benar.');
    }
  };
  reader.readAsText(file);
}

// ── Security helper ───────────────────────────────────────────
function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// ── Init & Event Bindings ────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {

  // Bottom nav
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => navigateTo(btn.dataset.page));
  });

  // Category toggle
  document.querySelectorAll('.cat-btn').forEach(btn => {
    btn.addEventListener('click', () => setCategory(btn.dataset.cat));
  });

  // Tambah tim
  document.getElementById('btnTambahTim').addEventListener('click', tambahTim);
  document.getElementById('inputNamaTim').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') tambahTim();
  });

  // Buat match
  document.getElementById('btnBuatMatch').addEventListener('click', buatMatch);

  // Export
  document.getElementById('btnExport').addEventListener('click', exportData);

  // Import
  document.getElementById('inputImport').addEventListener('change', (e) => {
    importData(e.target.files[0]);
    e.target.value = ''; // reset so same file can be imported again
  });

  // Initial render
  state.timer.seconds = timerDuration();
  navigateTo('pageTim');
});
