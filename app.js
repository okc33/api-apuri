import { fetchWeatherData, fetchWeatherDataByCoordinates, DEMO_PRESETS } from './weather.js?v=20261204';
import { determineMission } from './mission.js?v=20261204';
import { generateMissionCandidates, checkAiHealth, diagnosePilot } from './ai.js?v=20261204';
import { MOODS, PERSONAS, getPersona, applyMissionResult, loadProfile, saveProfile, setMood, personaLine } from './profile.js?v=20261204';
import { speak, vibrate, stopSpeaking, createShakeDetector, createOrientationDetector, loadInterventionSettings, saveInterventionSettings, requestSensorPermission, requestNotificationPermission, notifyUser } from './intervention.js?v=20261204';

const HISTORY_KEY = 'weather_mission_completed_log_v1';
const state = { screen: 'title-screen', city: 'nagoya', locationMode: 'city', coordinates: null, weather: null, mission: null, aiCandidates: [], selectedCandidateIndex: 0, aiMessage: '', profile: loadProfile(), history: [], timer: null, remaining: 0, total: 0, intervention: loadInterventionSettings(), sensors: { motion: false, orientation: false }, orientation: { supported: false, flat: null } };
const $ = (id) => document.getElementById(id);
const els = { loading: $('loading-view'), loadingMessage: $('loading-message'), error: $('error-view'), city: $('city-select'), demo: $('demo-select'), homeCity: $('home-city'), homeTemp: $('home-temp'), homeRain: $('home-rain'), homeWeatherIcon: $('home-weather-icon'), missionWeatherIcon: $('mission-weather-icon'), missionWeatherLabel: $('mission-weather-label'), missionWeatherDetail: $('mission-weather-detail'), missionAiStatus: $('mission-ai-status'), missionCandidateTabs: $('mission-candidate-tabs'), missionSourceBadge: $('mission-source-badge'), missionTitle: $('mission-title'), missionDesc: $('mission-desc'), missionDuration: $('mission-duration'), missionCategory: $('mission-category'), missionReason: $('mission-reason'), missionStatus: $('mission-status'), timer: $('mission-timer'), progress: $('mission-progress') };
function showScreen(id) { const normalized = id === 'settings' ? 'settings-screen' : id === 'home' ? 'home-screen' : id; state.screen = normalized; document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active-screen', s.id === normalized)); if (normalized === 'mission-screen') renderMission(); }
function setLoading(on, message = '今日のミッションを探しています…') { if (els.loadingMessage) els.loadingMessage.textContent = message; els.loading.style.display = on ? 'grid' : 'none'; if (on) els.error.style.display = 'none'; }
function renderHistory() { $('history-count').textContent = state.history.length; $('history-list').innerHTML = state.history.length ? state.history.slice(0, 10).map((x) => `<li>${escapeHtml(x.dateStr)}　${escapeHtml(x.missionTitle)}</li>`).join('') : '<li>まだ達成ログはありません。</li>'; }
function loadHistory() { try { state.history = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]'); } catch { state.history = []; } renderHistory(); }
function selectedPersona() { return getPersona(state.profile.personaId); }
function versionedAsset(path) { return `${path}${path.includes('?') ? '&' : '?'}v=20261204`; }
function renderPersona() { const p = selectedPersona(); document.querySelectorAll('[data-persona-name]').forEach((e) => e.textContent = p.name); document.querySelectorAll('[data-persona-icon]').forEach((e) => e.textContent = p.icon); document.querySelectorAll('[data-persona-art]').forEach((e) => { e.src = versionedAsset(p.art); e.alt = p.name; }); document.querySelectorAll('[data-persona-color]').forEach((e) => e.style.color = p.color); $('home-dialogue').textContent = p.lines.normal; $('mission-dialogue').textContent = personaLine(p, 'mission'); $('mission-speaker').textContent = p.name; $('complete-dialogue').textContent = p.lines.complete; }
function renderProfilePanel() { const p = selectedPersona(); $('selected-persona').innerHTML = `<img class="pilot-summary-icon" src="${versionedAsset(p.art)}" alt="${p.name}の立ち絵"> <span>${p.name}</span>`; $('selected-persona-meta').textContent = `${p.type}　${p.stars}　${p.commandStyle}`; $('diagnosis-result').textContent = state.profile.diagnosis ? `${state.profile.diagnosis.type}：${state.profile.diagnosis.analysis}` : 'まだ診断していません。'; }
function ensureInterventionUi() { const settings = document.getElementById('settings-screen'); if (!settings.querySelector('#speech-toggle')) { const card = document.createElement('div'); card.className = 'settings-card intervention-settings'; card.innerHTML = '<h3>介入機能</h3><label class="toggle-row"><input id="speech-toggle" type="checkbox"> 音声読み上げ</label><label class="toggle-row"><input id="vibration-toggle" type="checkbox"> バイブレーション</label><label class="toggle-row"><input id="shake-toggle" type="checkbox"> シェイク検知</label><label class="toggle-row"><input id="orientation-toggle" type="checkbox"> 水平設置判定</label><label class="toggle-row"><input id="notification-toggle" type="checkbox"> ブラウザ通知（対応時）</label><button id="enable-sensors-btn" class="game-btn ghost">センサー権限を確認</button><p id="settings-sensor-status" class="status-text"></p>'; settings.insertBefore(card, settings.querySelector('.settings-card')); } const active = document.querySelector('#active-screen .active-scene'); if (active && !active.querySelector('#orientation-status')) { const status = document.createElement('div'); status.className = 'sensor-readout'; status.innerHTML = '<p id="orientation-status">水平設置判定：待機中</p><p id="sensor-status">センサー：待機中</p><p id="speech-status">音声案内：待機中</p>'; active.appendChild(status); } for (const key of ['speech', 'vibration', 'shake', 'orientation', 'notifications']) { const el = $(`${key === 'notifications' ? 'notification' : key}-toggle`); if (el) el.checked = Boolean(state.intervention[key]); } }
function renderMissionCandidates() {
  if (!els.missionCandidateTabs) return;
  if (state.aiCandidates.length <= 1) {
    els.missionCandidateTabs.innerHTML = '';
    return;
  }
  els.missionCandidateTabs.innerHTML = state.aiCandidates
    .map((candidate, index) => {
      const active = index === state.selectedCandidateIndex ? 'active' : '';
      return `<button type="button" class="candidate-tab ${active}" data-candidate-index="${index}">候補 ${index + 1}</button>`;
    })
    .join('');
}
function renderMission() {
  renderWeatherViews();
  const m = state.mission;
  if (!m) return;
  if (els.missionSourceBadge) {
    els.missionSourceBadge.textContent = m.source === 'ai' ? '[GEMINI AI MISSION]' : '[SAFE MISSION]';
  }
  if (els.missionAiStatus) {
    els.missionAiStatus.textContent = state.aiMessage || (m.source === 'ai'
      ? `${selectedPersona().name}のAIミッション候補`
      : '安全基準ミッションを表示中（「別の候補を再生成」でAI生成できます）');
  }
  els.missionTitle.textContent = m.title;
  els.missionDesc.textContent = m.description;
  els.missionDuration.textContent = m.durationMinutes;
  els.missionReason.textContent = m.reason;
  els.missionCategory.textContent = ({ outdoor_walk: '屋外ウォーキング', indoor_stretch: '室内ストレッチ', indoor_exercise: '室内フィットネス', indoor_warmup: '室内ウォームアップ' })[m.category] || m.category;
  els.missionStatus.textContent = m.completed ? 'CLEAR' : '未達成';
  renderMissionCandidates();
  renderPersona();
}
function renderWeatherViews() {
  const w = state.weather;
  if (!w) return;
  els.homeCity.textContent = w.city.name;
  els.homeTemp.textContent = Number(w.current.temperature).toFixed(1);
  els.homeRain.textContent = w.daily.precipProbMax ?? '--';
  els.homeWeatherIcon.textContent = w.current.weatherIcon;
  if (els.missionWeatherIcon) els.missionWeatherIcon.textContent = w.current.weatherIcon;
  if (els.missionWeatherLabel) els.missionWeatherLabel.textContent = `${w.city.name}・${w.current.weatherLabel}`;
  if (els.missionWeatherDetail) {
    const temp = Number(w.current.temperature).toFixed(1);
    const rain = w.daily.precipProbMax ?? '--';
    els.missionWeatherDetail.textContent = `現在 ${temp}℃ / 降水 ${rain}%`;
  }
}
function applyMood(mood) {
  state.profile = saveProfile(setMood(state.profile, mood));
  document.querySelectorAll('.condition-item').forEach((b) => b.classList.toggle('selected', b.dataset.mood === mood));
  const p = selectedPersona();
  $('home-dialogue').textContent = p.lines.normal;
  state.aiCandidates = [];
  state.selectedCandidateIndex = 0;
  state.aiMessage = '';
  if (state.weather) {
    state.mission = determineMission(state.weather, mood);
    renderMission();
  }
}
async function loadWeather({ showOverlay = true } = {}) {
  if (showOverlay) setLoading(true, '天気データを取得しています…');
  try {
    state.weather = state.locationMode === 'current' && state.coordinates
      ? await fetchWeatherDataByCoordinates(state.coordinates.latitude, state.coordinates.longitude, { timeoutMs: 8000 })
      : await fetchWeatherData(state.city, { timeoutMs: 8000 });
    state.mission = determineMission(state.weather, state.profile.mood);
    state.aiCandidates = [];
    state.selectedCandidateIndex = 0;
    state.aiMessage = '';
    renderWeatherViews();
    renderMission();
    if (showOverlay) setLoading(false);
    return true;
  } catch (e) {
    if (showOverlay) setLoading(false);
    $('error-title').textContent = '天気データを取得できません';
    $('error-message').textContent = e.message;
    els.error.style.display = 'grid';
    return false;
  }
}
function applyDemo(key) {
  const preset = DEMO_PRESETS[key];
  if (!preset) return;
  state.weather = JSON.parse(JSON.stringify(preset.data));
  state.mission = determineMission(state.weather, state.profile.mood);
  state.aiCandidates = [];
  state.selectedCandidateIndex = 0;
  state.aiMessage = '';
  renderWeatherViews();
  renderMission();
  setLoading(false);
}
const shakeDetector = createShakeDetector({ onShake: ({ magnitude }) => { if (state.screen !== 'active-screen') return; $('sensor-status').textContent = `揺れを検知しました（${Math.round(magnitude)}）。機体を落ち着かせてください。`; if (state.intervention.vibration) vibrate([35]); } });
const orientationDetector = createOrientationDetector({ onChange: (reading) => { state.orientation = reading; const status = $('orientation-status'); if (!status) return; status.textContent = !reading.supported ? '水平設置判定：非対応（手動で完了できます）' : reading.flat ? '水平設置判定：安定' : '水平設置判定：スマホを机に置いてください'; status.classList.toggle('sensor-ok', Boolean(reading.flat)); } });
async function prepareSensors() { const permission = await requestSensorPermission(); state.sensors.motion = permission.motion === 'granted'; state.sensors.orientation = permission.orientation === 'granted'; if (state.intervention.shake && state.sensors.motion) shakeDetector.start(); if (state.intervention.orientation && state.sensors.orientation) orientationDetector.start(); $('sensor-status').textContent = state.sensors.motion || state.sensors.orientation ? 'センサーを有効化しました。非対応機能は手動操作に切り替わります。' : 'センサーは利用せず、手動操作で進行します。'; return permission; }
function announce(text, options = {}) { if (state.intervention.speech && speak(text, options)) $('speech-status').textContent = '音声案内：ON'; }
function startMission() { if (!state.mission) return; const p = selectedPersona(); $('mission-dialogue').textContent = p.lines.start; announce(p.lines.start); if (state.intervention.vibration) vibrate([90, 70, 90]); prepareSensors(); state.total = Math.max(1, Number(state.mission.durationMinutes || 10) * 60); state.remaining = state.total; updateTimer(); showScreen('active-screen'); clearInterval(state.timer); state.timer = setInterval(() => { state.remaining -= 1; updateTimer(); if (state.remaining <= 0) completeMission(); }, 1000); }
function updateTimer() { els.timer.textContent = `${Math.floor(state.remaining / 60).toString().padStart(2, '0')}:${Math.max(0, state.remaining % 60).toString().padStart(2, '0')}`; els.progress.style.width = `${Math.max(0, ((state.total - state.remaining) / state.total) * 100)}%`; }
function completeMission() { if (!state.mission || state.mission.completed) return; clearInterval(state.timer); state.timer = null; shakeDetector.stop(); orientationDetector.stop(); stopSpeaking(); state.mission.completed = true; state.profile = saveProfile(applyMissionResult(state.profile, true)); const now = new Date(); state.history.unshift({ dateStr: now.toLocaleDateString('ja-JP'), missionTitle: state.mission.title }); localStorage.setItem(HISTORY_KEY, JSON.stringify(state.history.slice(0, 30))); renderHistory(); $('sync-reward').textContent = `${Math.max(0, state.profile.syncRate - 5)}% ▶ ${state.profile.syncRate}%`; $('debt-reward').textContent = `${state.profile.debt} ▶ ${state.profile.debt}`; $('complete-dialogue').textContent = selectedPersona().lines.complete; announce(selectedPersona().lines.complete); if (state.intervention.vibration) vibrate([80, 60, 140]); if (state.intervention.notifications) notifyUser('ミッション達成！', { body: selectedPersona().lines.complete }); showScreen('complete-screen'); }
function cancelMission() { clearInterval(state.timer); state.timer = null; shakeDetector.stop(); orientationDetector.stop(); stopSpeaking(); $('mission-dialogue').textContent = selectedPersona().lines.cancel; announce(selectedPersona().lines.cancel); showScreen('mission-screen'); }
function escapeHtml(v) { return String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
async function generateMissionsForCurrentState({ navigate = true } = {}) {
  const confirmBtn = $('condition-confirm');
  const regenBtn = $('regenerate-mission-btn');
  if (confirmBtn) confirmBtn.disabled = true;
  if (regenBtn) regenBtn.disabled = true;
  setLoading(true, 'Geminiが今日のミッションを考案中…');
  try {
    if (!state.weather) {
      const ok = await loadWeather({ showOverlay: false });
      if (!ok || !state.weather) {
        setLoading(false);
        return;
      }
    }
    const baseMission = determineMission(state.weather, state.profile.mood);
    const candidates = await generateMissionCandidates({
      weather: state.weather,
      baseMission,
      preferences: {
        environment: $('preference-environment')?.value || 'any',
        durationMinutes: Number($('preference-duration')?.value || 10),
        intensity: 'light',
        mood: state.profile.mood,
        personaId: state.profile.personaId,
        personaTone: selectedPersona().tone,
        commandStyle: selectedPersona().commandStyle,
        syncRate: state.profile.syncRate,
        debt: state.profile.debt
      }
    });
    state.aiCandidates = candidates;
    state.selectedCandidateIndex = 0;
    state.mission = { ...candidates[0], completed: false };
    state.aiMessage = `${selectedPersona().name}が${candidates.length}件のミッションを提案しました。`;
  } catch (e) {
    state.aiCandidates = [];
    state.selectedCandidateIndex = 0;
    if (state.weather) {
      state.mission = determineMission(state.weather, state.profile.mood);
    }
    state.aiMessage = `${e.message || 'AIを利用できません'}（安全ミッションを表示中）`;
  } finally {
    if (confirmBtn) confirmBtn.disabled = false;
    if (regenBtn) regenBtn.disabled = false;
    setLoading(false);
    renderMission();
    if (navigate && state.mission) showScreen('mission-screen');
  }
}
async function runDiagnosis() { const answers = Object.fromEntries([...document.querySelectorAll('[data-diagnosis-question]')].map((e) => [e.dataset.diagnosisQuestion, e.value])); $('diagnosis-submit').disabled = true; $('diagnosis-status').textContent = '相性を分析しています…'; const result = await diagnosePilot(answers); const persona = getPersona(result.recommendedPersonaId); state.profile = saveProfile({ ...state.profile, diagnosis: result, personaId: persona.id }); $('diagnosis-type').textContent = result.type; $('diagnosis-analysis').textContent = result.analysis; $('diagnosis-reason').textContent = result.reason; $('diagnosis-greeting').textContent = `${persona.name}「${result.greeting}」`; $('diagnosis-status').textContent = result.source === 'gemini' ? 'Geminiによる診断が完了しました。' : 'ローカル診断で結果を作成しました。'; renderPersona(); renderProfilePanel(); renderCharacters(); showScreen('diagnosis-result-screen'); $('diagnosis-submit').disabled = false; }
function renderCharacters() { const list = $('character-list'); list.innerHTML = Object.values(PERSONAS).map((p) => `<article class="character-card ${p.id === state.profile.personaId ? 'selected' : ''}"><img class="character-icon" src="${versionedAsset(p.art)}" alt="${p.name}の立ち絵"><div><h3>${p.name}</h3><small>${p.type}　${p.stars}</small><p>${p.tone}</p><button class="game-btn secondary" data-select-persona="${p.id}">${p.id === state.profile.personaId ? '選択中' : 'このパイロットにする'}</button></div></article>`).join(''); }
function bindEvents() { document.addEventListener('click', (e) => { const screen = e.target.closest('[data-screen]'); if (screen) { if (screen.dataset.screen === 'characters-screen') renderCharacters(); showScreen(screen.dataset.screen); } const pick = e.target.closest('[data-select-persona]'); if (pick) { state.profile = saveProfile({ ...state.profile, personaId: pick.dataset.selectPersona }); renderPersona(); renderProfilePanel(); renderCharacters(); showScreen('home-screen'); } }); document.querySelector('.bottom-nav button[data-screen="home-screen"]')?.addEventListener('click', () => showScreen('home-screen')); $('boot-btn').addEventListener('click', () => { showScreen('home-screen'); if (!state.weather) loadWeather(); }); document.querySelectorAll('.condition-item').forEach((b) => b.addEventListener('click', () => applyMood(b.dataset.mood))); $('condition-confirm').addEventListener('click', () => generateMissionsForCurrentState({ navigate: true })); $('regenerate-mission-btn')?.addEventListener('click', () => generateMissionsForCurrentState({ navigate: false })); $('mission-candidate-tabs')?.addEventListener('click', (e) => { const tab = e.target.closest('[data-candidate-index]'); if (!tab) return; const index = Number(tab.dataset.candidateIndex); const candidate = state.aiCandidates[index]; if (!candidate) return; state.selectedCandidateIndex = index; state.mission = { ...candidate, completed: false }; renderMission(); }); $('start-mission-btn').addEventListener('click', startMission); $('finish-mission-btn').addEventListener('click', completeMission); $('cancel-active-btn').addEventListener('click', cancelMission); $('mission-back-btn').addEventListener('click', () => showScreen('home-screen')); $('next-mission-btn').addEventListener('click', () => showScreen('home-screen')); $('home-refresh').addEventListener('click', loadWeather); $('refresh-btn').addEventListener('click', loadWeather); $('location-btn').addEventListener('click', requestLocation); $('city-select').addEventListener('change', (e) => { state.city = e.target.value; state.locationMode = 'city'; state.coordinates = null; loadWeather(); }); $('demo-select').addEventListener('change', (e) => e.target.value === 'live' ? loadWeather() : applyDemo(e.target.value)); $('retry-btn').addEventListener('click', loadWeather); $('fallback-demo-btn').addEventListener('click', () => applyDemo('outdoor_clear')); $('diagnosis-submit').addEventListener('click', runDiagnosis); $('rerun-diagnosis').addEventListener('click', () => showScreen('diagnosis-screen')); $('clear-history-btn').addEventListener('click', () => { state.history = []; localStorage.removeItem(HISTORY_KEY); renderHistory(); }); ['speech','vibration','shake','orientation','notifications'].forEach((key) => { const el = $(`${key === 'notifications' ? 'notification' : key}-toggle`); el?.addEventListener('change', async () => { state.intervention[key] = el.checked; if (key === 'notifications' && el.checked) { const permission = await requestNotificationPermission(); if (permission !== 'granted') { state.intervention.notifications = false; el.checked = false; } } saveInterventionSettings(state.intervention); }); }); $('enable-sensors-btn')?.addEventListener('click', async () => { const permission = await prepareSensors(); $('settings-sensor-status').textContent = `モーション: ${permission?.motion || '確認済み'} / 傾き: ${permission?.orientation || '確認済み'}`; }); }
function requestLocation() { if (!navigator.geolocation) return; navigator.geolocation.getCurrentPosition(({ coords }) => { state.locationMode = 'current'; state.coordinates = coords; loadWeather(); }, () => { $('location-status').textContent = '現在地を取得できないため、選択エリアを使います。'; }); }
function updateClock() { $('clock').textContent = new Date().toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit', hour12: false }); }
loadHistory(); ensureInterventionUi(); bindEvents(); renderPersona(); renderProfilePanel(); renderCharacters(); applyMood(state.profile.mood); updateClock(); if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js?v=20261205', { updateViaCache: 'none' }).catch(() => {}); setInterval(updateClock, 1000);
