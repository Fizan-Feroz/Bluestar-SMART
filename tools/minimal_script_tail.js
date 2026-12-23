/* ========= Controls & rendering ========= */
function getPermissions() {
  const isOnline = hasLiveData && state.online !== false;
  const isOn = isOnline && state.power === 1;
  const isTurbo = isOn && state.turbo === 1;
  const isFanMode = isOn && state.mode === 3;
  const isDry = isOn && state.mode === 2;
  const isAuto = isOn && state.mode === 4;
  return {
    isOnline, isOn,
    canTemp: isOn && !isTurbo && !isFanMode,
    canFan: isOn && !isTurbo && !isDry && !isAuto,
    canMode: isOn,
    canVane: isOn,
    canConv: isOn && !isTurbo && !isFanMode,
    canFeatures: isOn
  };
}
function sendCommand(patch) {
  if (!isUnlocked) { showToast('Unlock the console first'); return false; }
  const perms = getPermissions();
  if (!perms.isOnline) { showToast('AC is offline — connect the bridge'); return false; }
  Object.assign(state, patch);
  renderUI();
  if (mqttClient && mqttClient.connected) {
    const cmd = Object.assign({}, patch, { pin: activePin });
    mqttClient.publish(mqttConfig.username + '/feeds/bluestar-ac-set', JSON.stringify(cmd), { qos: 1 });
    document.getElementById('syncLabel').textContent = 'Sent';
  } else {
    document.getElementById('syncLabel').textContent = 'Sent locally';
  }
  return true;
}
function togglePower() { playAudio('beep'); sendCommand({ power: state.power === 1 ? 0 : 1 }); }
function setTempFromSlider(value) {
  const v = Math.max(16, Math.min(30, Math.round(Number(value))));
  if (!sendCommand({ targetTemp: v })) renderUI();
}
function setMode(m) { playAudio('click'); sendCommand({ mode: m }); }
function setFan(f) { playAudio('click'); sendCommand({ fan: f }); }
function setVane(v) { playAudio('click'); sendCommand({ vane: v }); }
function toggleHSwing() { playAudio('click'); sendCommand({ hSwing: state.hSwing === 1 ? 0 : 1 }); }
function setConvertible(c) { playAudio('click'); sendCommand({ convertible: c }); }
function toggleFeature(k) {
  playAudio('click');
  if (k === 'turbo') sendCommand({ turbo: state.turbo === 1 ? 0 : 1 });
  if (k === 'eco') sendCommand({ eco: state.eco === 1 ? 0 : 1 });
  if (k === 'sleep') sendCommand({ sleep: state.sleep === 1 ? 0 : 1 });
  if (k === 'light') sendCommand({ light: state.light === 1 ? 0 : 1 });
  if (k === 'c1') {
    const next = state.c1Mode === 1 ? 0 : 1;
    showToast(next ? 'C1: setting 17°C and high fan' : 'C1 cancelled');
    sendCommand({ c1Mode: next });
  }
}
function togglePlugRelay() {
  if (!isUnlocked) { showToast('Unlock the console first'); return; }
  const perms = getPermissions();
  if (!perms.isOnline) { showToast('Plug is unavailable while offline'); return; }
  const next = state.p110_relay === 1 ? 0 : 1;
  playAudio('click');
  sendCommand({ p110_relay: next });
  showToast(next ? 'Plug socket on' : 'Plug socket off');
}
function cyclePlugPower() {
  if (!isUnlocked) { showToast('Unlock the console first'); return; }
  if (!getPermissions().isOnline) { showToast('Plug is unavailable while offline'); return; }
  if (!window.confirm('Reboot the AC by cutting plug power for 5 seconds?')) return;
  playAudio('beep');
  sendCommand({ p110_reboot: 1 });
  showToast('Power cycle sent');
}
function updateSliderFill() {
  const slider = document.getElementById('tempSlider');
  if (!slider) return;
  const pct = ((Number(state.targetTemp) - 16) / 14) * 100;
  slider.style.setProperty('--fill', pct + '%');
  slider.value = Math.round(state.targetTemp);
}
function renderUI() {
  const perms = getPermissions();
  document.getElementById('mainPowerBtn').classList.toggle('on', state.power === 1);
  document.getElementById('powerBtnText').textContent = state.power === 1 ? 'On' : 'Off';
  document.getElementById('targetTempNum').textContent = Math.round(state.targetTemp);
  document.getElementById('ambientReadout').textContent = Number(state.roomTemp).toFixed(1) + '°C';
  updateSliderFill();
  const diff = Number((Number(state.roomTemp) - Number(state.targetTemp)).toFixed(1));
  const delta = document.getElementById('climateDeltaBadge');
  if (state.power === 0) delta.textContent = 'Standby';
  else if (Math.abs(diff) <= 0.5) delta.textContent = 'At target';
  else if (diff > 0) delta.textContent = diff.toFixed(1) + '° cooling';
  else delta.textContent = Math.abs(diff).toFixed(1) + '° warming';

  
  const modeNames = ['', 'Cooling', 'Dry', 'Fan only', 'Auto'];
  document.getElementById('modeBadge').textContent = modeNames[state.mode] || 'Cooling';
  for (let i = 1; i <= 4; i++) document.getElementById('modeBtn' + i).classList.toggle('active', state.mode === i);
  const fanNames = ['', 'Quiet', 'Low', 'Medium', 'High', 'Turbo', 'Auto'];
  document.getElementById('fanBadge').textContent = fanNames[state.fan] || 'High';
  for (let i = 1; i <= 6; i++) document.getElementById('fanBtn' + i).classList.toggle('active', state.fan === i);
  [0, 1, 3, 5].forEach(v => { const el = document.getElementById('vaneBtn' + v); if (el) el.classList.toggle('active', state.vane === v); });
  document.getElementById('hSwingBtn').classList.toggle('active', state.hSwing === 1);
  const convNames = ['', '100%', '80%', '60%', '40%'];
  document.getElementById('convBadge').textContent = convNames[state.convertible] || '100%';
  for (let i = 1; i <= 4; i++) document.getElementById('convBtn' + i).classList.toggle('active', state.convertible === i);
  [['cardTurbo', state.turbo], ['cardEco', state.eco], ['cardSleep', state.sleep], ['cardLight', state.light], ['cardC1', state.c1Mode]].forEach(([id, val]) => document.getElementById(id).classList.toggle('on', val === 1));

  document.getElementById('compHzVal').textContent = state.compHz + ' Hz';
  document.getElementById('coilTempVal').textContent = Number(state.coilTemp).toFixed(1) + '°C';
  document.getElementById('compHoursVal').textContent = String(state.compHours) + ' h';
  const filter = document.getElementById('filterConditionVal');
  filter.textContent = state.filterAlert === 1 ? 'Check filter' : 'Clean';
  filter.style.color = state.filterAlert === 1 ? 'var(--warn)' : '';

  const gridPower = state.p110_online === 1 && state.p110_power != null ? Number(state.p110_power) : null;
    document.getElementById('plugPowerVal').textContent = gridPower == null ? '--' : (gridPower >= 100 ? Math.round(gridPower) : gridPower.toFixed(1));
  document.getElementById('plugTodayKwh').textContent = state.p110_todayKwh == null ? '-- kWh' : Number(state.p110_todayKwh).toFixed(3) + ' kWh';
  document.getElementById('plugMonthKwh').textContent = state.p110_monthKwh == null ? '-- kWh' : Number(state.p110_monthKwh).toFixed(2) + ' kWh';
  document.getElementById('plugRuntimeVal').textContent = state.p110_runtime == null ? '--' : state.p110_runtime + ' min';
  document.getElementById('plugStatusBadge').textContent = state.p110_online === 1 ? (state.p110_relay === 1 ? 'Plug on' : 'Plug off') : 'Plug offline';
  const relayBtn = document.getElementById('plugRelayBtn');
  relayBtn.classList.toggle('on', state.p110_relay === 1);
  relayBtn.setAttribute('aria-checked', state.p110_relay === 1 ? 'true' : 'false');

  const disabled = !isUnlocked || !perms.isOnline;
  document.getElementById('mainPowerBtn').disabled = disabled;
  document.getElementById('tempSlider').disabled = disabled || !perms.canTemp;
  document.querySelectorAll('#modeBtn1,#modeBtn2,#modeBtn3,#modeBtn4,#fanBtn1,#fanBtn2,#fanBtn3,#fanBtn4,#fanBtn5,#fanBtn6,#vaneBtn0,#vaneBtn1,#vaneBtn3,#vaneBtn5,#hSwingBtn,#convBtn1,#convBtn2,#convBtn3,#convBtn4,#cardTurbo,#cardEco,#cardSleep,#cardLight,#cardC1,#plugRelayBtn').forEach(el => { el.disabled = disabled; });
  updateFrontLedTexture();
}

/* ========= MQTT ========= */
function setConnStatus(status, label) {
  document.getElementById('connStatusText').textContent = label;
  const dot = document.getElementById('connDot');
  dot.className = 'dot' + (status === 'live' ? ' live' : status === 'connecting' ? ' connecting' : '');
}
function applyAcPacket(d) {
  if (d.power !== undefined) state.power = Number(d.power);
  if (d.targetTemp !== undefined) state.targetTemp = Number(d.targetTemp);
  if (d.roomTemp !== undefined) state.roomTemp = parseFloat(d.roomTemp);
  if (d.mode !== undefined) state.mode = Number(d.mode);
  if (d.fan !== undefined) state.fan = Number(d.fan);
  if (d.vane !== undefined) state.vane = Number(d.vane);
  if (d.hSwing !== undefined) state.hSwing = Number(d.hSwing);
  if (d.convertible !== undefined) state.convertible = Number(d.convertible);
  if (d.eco !== undefined) state.eco = Number(d.eco);
  if (d.turbo !== undefined) state.turbo = Number(d.turbo);
  if (d.sleep !== undefined) state.sleep = Number(d.sleep);
  if (d.light !== undefined) state.light = Number(d.light);
  if (d.filterAlert !== undefined) state.filterAlert = Number(d.filterAlert);
  if (d.compHz !== undefined) state.compHz = Number(d.compHz);
  if (d.coilTemp !== undefined) state.coilTemp = parseFloat(d.coilTemp);
  if (d.compHours !== undefined) state.compHours = parseFloat(d.compHours);
  if (d.acHours !== undefined) state.acHours = parseFloat(d.acHours);
  if (d.c1Mode !== undefined) state.c1Mode = Number(d.c1Mode);
  if (d.pinHash !== undefined) state.pinHash = Number(d.pinHash);
  if (d.p110_power !== undefined) state.p110_power = parseFloat(d.p110_power);
  if (d.p110_todayKwh !== undefined) state.p110_todayKwh = parseFloat(d.p110_todayKwh);
  if (d.p110_monthKwh !== undefined) state.p110_monthKwh = parseFloat(d.p110_monthKwh);
  if (d.p110_relay !== undefined) state.p110_relay = Number(d.p110_relay);
  if (d.p110_online !== undefined) state.p110_online = Number(d.p110_online);
  if (d.p110_runtime !== undefined) state.p110_runtime = Number(d.p110_runtime);
  state.online = d.online === false ? false : true;
  hasLiveData = true;
  checkInitialLock();
  renderUI();
  document.getElementById('syncLabel').textContent = 'Synced';
}
async function fetchLastAcStatus() {
  if (!mqttConfig.username || !mqttConfig.password) return;
  try {
    const res = await fetch('https://io.adafruit.com/api/v2/' + mqttConfig.username + '/feeds/bluestar-ac-status/data/last', { headers: { 'X-AIO-Key': mqttConfig.password }, cache: 'no-store' });
    if (!res.ok) return;
    const item = await res.json();
    if (item && item.value) {
      const data = JSON.parse(item.value);
      const ageMin = (Date.now() - new Date(item.created_at || item.updated_at).getTime()) / 60000;
      if (ageMin < 180 && data.online !== false) applyAcPacket(data);
    }
  } catch (e) {}
}
function initMqtt() {
  fetchLastAcStatus();
  if (typeof mqtt === 'undefined') { setConnStatus('offline', 'Offline'); return; }
  if (!mqttConfig.username || !mqttConfig.password) { setConnStatus('offline', 'Offline'); return; }
  setConnStatus('connecting', 'Connecting');
  const url = 'wss://' + mqttConfig.host + ':' + mqttConfig.port + '/mqtt';
  const clientId = 'BlueStarUI-' + Math.random().toString(16).slice(2, 8);
  try {
    mqttClient = mqtt.connect(url, { clientId, username: mqttConfig.username, password: mqttConfig.password, clean: true, connectTimeout: 5000, reconnectPeriod: 5000 });
    mqttClient.on('connect', () => {
      setConnStatus('live', 'Live');
      document.getElementById('syncLabel').textContent = 'Bridge live';
      mqttClient.subscribe(mqttConfig.username + '/feeds/bluestar-ac-status');
    });
    mqttClient.on('message', (topic, message) => {
      try { applyAcPacket(JSON.parse(message.toString())); } catch (e) {}
    });
    mqttClient.on('error', () => setConnStatus('connecting', 'Retrying'));
    mqttClient.on('close', () => { setConnStatus('offline', 'Offline'); state.online = false; renderUI(); });
  } catch (e) { setConnStatus('offline', 'Offline'); }
}

/* ========= Theme & modal ========= */
function currentTheme() { return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'; }
function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem('bluestar_theme', theme); } catch (e) {}
  if (typeof THREE !== 'undefined' && scene) {
    const light = theme === 'light';
    if (scene.fog) scene.fog.color.set(light ? 0xf5f7fb : 0x0b0e13);
    if (renderer) renderer.toneMappingExposure = light ? 1.0 : 0.9;
    if (airflowParticles) {
      airflowParticles.material.color.set(light ? 0x0066cc : 0x5aa9ff);
      airflowParticles.material.blending = light ? THREE.NormalBlending : THREE.AdditiveBlending;
      airflowParticles.material.needsUpdate = true;
    }
  }
  updateFrontLedTexture();
}
function toggleTheme() { playAudio('click'); setTheme(currentTheme() === 'light' ? 'dark' : 'light'); }
function openConfigModal() {
  document.getElementById('cfgHost').value = mqttConfig.host || 'io.adafruit.com';
  document.getElementById('cfgPort').value = mqttConfig.port || 443;
  document.getElementById('cfgUser').value = mqttConfig.username || '';
  document.getElementById('cfgPass').value = mqttConfig.password || '';
  document.getElementById('cfgModal').classList.add('open');
}
function closeConfigModal() { document.getElementById('cfgModal').classList.remove('open'); }
function saveMqttConfig() {
  mqttConfig.host = document.getElementById('cfgHost').value.trim() || 'io.adafruit.com';
  mqttConfig.port = parseInt(document.getElementById('cfgPort').value, 10) || 443;
  mqttConfig.username = document.getElementById('cfgUser').value.trim();
  mqttConfig.password = document.getElementById('cfgPass').value.trim();
  try { localStorage.setItem('bluestar_mqtt_cfg', JSON.stringify(mqttConfig)); } catch (e) {}
  closeConfigModal();
  showToast('MQTT settings saved');
  if (mqttClient) { mqttClient.end(true); mqttClient = null; }
  initMqtt();
}

window.addEventListener('DOMContentLoaded', () => {
  init3D();
  renderUI();
  checkInitialLock();
  initMqtt();
});
