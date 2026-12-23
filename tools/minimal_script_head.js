/* ========= State & bridge ========= */
const state = {
  power: 1, targetTemp: 24, roomTemp: 27.0,
  mode: 1, fan: 4, vane: 0, hSwing: 0,
  turbo: 0, eco: 0, sleep: 0, light: 1, c1Mode: 0, convertible: 1,
  compHz: 48, coilTemp: 7.8, compHours: 1248, acHours: 0,
  filterAlert: 0, online: false, pinHash: 2088290703,
  p110_power: null, p110_todayKwh: null, p110_monthKwh: null, p110_relay: 1, p110_online: 0, p110_runtime: null
};
let hasLiveData = false;
let isUnlocked = false;
let activePin = '';
let pinBuffer = '';
let isMuted = false;
let mqttClient = null;
const DEFAULT_MQTT = { host: 'io.adafruit.com', port: 443, username: '', password: '' };
let mqttConfig = { ...DEFAULT_MQTT };
try {
  const saved = JSON.parse(localStorage.getItem('bluestar_mqtt_cfg') || 'null');
  if (saved) mqttConfig = { ...mqttConfig, ...saved };
  activePin = localStorage.getItem('bluestar_device_pin') || '';
} catch (e) {}

function hashPin(p) {
  let h = 5381;
  for (let i = 0; i < p.length; i++) h = ((h << 5) + h) + p.charCodeAt(i);
  return h >>> 0;
}

/* ========= Audio & toast ========= */
let audioContext = null;
function getAudioCtx() {
  if (!audioContext) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioContext = new AC();
  }
  if (audioContext && audioContext.state === 'suspended') audioContext.resume();
  return audioContext;
}
function playAudio(type) {
  if (isMuted) return;
  try {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const tone = (freq, duration, gainValue, typeName) => {
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = typeName || 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(80, freq * 0.28), now + duration);
      gain.gain.setValueAtTime(gainValue, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(now); osc.stop(now + duration);
    };
    if (type === 'click') tone(1400, 0.03, 0.08, 'sine');
    else if (type === 'beep') tone(880, 0.05, 0.09, 'sine');
    else if (type === 'error') tone(180, 0.16, 0.12, 'sawtooth');
    else if (type === 'chime') [880, 1174.66, 1760].forEach((f, i) => setTimeout(() => tone(f, 0.22, 0.06, 'triangle'), i * 60));
  } catch (e) {}
}
function toggleSound() {
  isMuted = !isMuted;
  document.getElementById('soundBtn').textContent = isMuted ? 'Sound off' : 'Sound on';
  showToast(isMuted ? 'Sound off' : 'Sound on');
}
function showToast(text) {
  const shelf = document.getElementById('toastShelf');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = text;
  shelf.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 300); }, 2800);
}

/* ========= PIN ========= */
function updatePinDots() {
  for (let i = 0; i < 4; i++) {
    const dot = document.getElementById('dot' + i);
    if (dot) dot.classList.toggle('filled', i < pinBuffer.length);
  }
}
function pressPin(d) {
  if (isUnlocked || pinBuffer.length >= 4) return;
  pinBuffer += d;
  updatePinDots();
  playAudio('click');
  if (pinBuffer.length === 4) setTimeout(() => validatePin(pinBuffer), 120);
}
function clearPin() { pinBuffer = ''; updatePinDots(); }
function backspacePin() { pinBuffer = pinBuffer.slice(0, -1); updatePinDots(); }
function validatePin(candidate) {
  if (hashPin(candidate) === (state.pinHash || 2088290703)) {
    playAudio('chime');
    activePin = candidate;
    isUnlocked = true;
    if (document.getElementById('chkRemember').checked) localStorage.setItem('bluestar_device_pin', candidate);
    else localStorage.removeItem('bluestar_device_pin');
    document.getElementById('lockScreen').classList.remove('open');
    document.getElementById('lockNavBtn').hidden = false;
    pinBuffer = '';
    updatePinDots();
    showToast('Unlocked');
    renderUI();
  } else {
    playAudio('error');
    document.getElementById('lockStatusMsg').textContent = 'Incorrect PIN. Try again.';
    pinBuffer = '';
    updatePinDots();
  }
}
function lockConsole() {
  activePin = '';
  isUnlocked = false;
  localStorage.removeItem('bluestar_device_pin');
  pinBuffer = '';
  updatePinDots();
  document.getElementById('lockScreen').classList.add('open');
  document.getElementById('lockNavBtn').hidden = true;
  renderUI();
}
function checkInitialLock() {
  if (activePin && hashPin(activePin) === (state.pinHash || 2088290703)) {
    isUnlocked = true;
    document.getElementById('lockScreen').classList.remove('open');
    document.getElementById('lockNavBtn').hidden = false;
  }
}
