import os
import re

def patch_dashboard(filepath):
    print(f"Patching {filepath}...")
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()

    # 1. Add CSS for .spinning and .sync-reconnect-btn before </style>
    css_patch = """
    /* Reconnect button & animations */
    @keyframes spin-anim {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }
    .spinning svg,
    .icon-btn.spinning svg {
      animation: spin-anim 0.85s linear infinite !important;
    }
    .sync-reconnect-btn {
      background: transparent;
      border: none;
      color: inherit;
      font: inherit;
      padding: 0;
      margin: 0;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      transition: color 150ms ease, opacity 150ms ease;
    }
    .sync-reconnect-btn:hover {
      color: var(--primary, #0070f3);
    }
    .sync-reconnect-btn:hover .sync-reconnect-icon {
      transform: rotate(180deg);
    }
    .sync-reconnect-icon {
      display: inline-block;
      font-size: 13px;
      line-height: 1;
      transition: transform 300ms ease;
    }
    .dock-readout {
      cursor: pointer;
    }
  </style>"""

    if "/* Reconnect button & animations */" not in content:
        content = content.replace("  </style>", css_patch, 1)

    # 2. Add Reconnect button to top bar nav-actions
    old_pill = """      <button class="status-pill" id="connPill" type="button" onclick="openConfigModal()" title="MQTT connection settings" aria-label="Connection status. Open MQTT settings." aria-haspopup="dialog">
        <span class="status-dot" aria-hidden="true"></span>
        <span class="status-text" id="connStatusText" aria-live="polite">Connecting</span>
      </button>"""

    new_pill = """      <button class="status-pill" id="connPill" type="button" onclick="handlePillClick()" title="Connection status. Click to reconnect." aria-label="Connection status. Click to reconnect.">
        <span class="status-dot" aria-hidden="true"></span>
        <span class="status-text" id="connStatusText" aria-live="polite">Connecting</span>
      </button>

      <button class="icon-btn" id="reconnectBtn" type="button" title="Reconnect to device" aria-label="Reconnect to device" onclick="reconnectDevice(true)">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.65 6.35A7.958 7.958 0 0 0 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0 1 12 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z"/></svg>
      </button>"""

    if old_pill in content:
        content = content.replace(old_pill, new_pill, 1)
        print(" -> Replaced connPill and added reconnectBtn in header")
    else:
        print(" -> Warning: old_pill not found")

    # 3. Add Reconnect action in Config Modal buttons
    old_btn_row = """      <div class="btn-row">
        <button class="btn-secondary" type="button" onclick="closeConfigModal()">Cancel</button>
        <button class="btn-primary" type="button" onclick="saveConfigModal()">Save and connect</button>
      </div>"""

    new_btn_row = """      <div class="btn-row">
        <button class="btn-secondary" type="button" onclick="closeConfigModal()">Cancel</button>
        <button class="btn-secondary" type="button" onclick="reconnectDevice(true); closeConfigModal();" title="Test & Reconnect now">
          <svg viewBox="0 0 24 24" style="width:14px;height:14px;vertical-align:-2px;margin-right:4px;" aria-hidden="true"><path fill="currentColor" d="M17.65 6.35A7.958 7.958 0 0 0 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0 1 12 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z"/></svg>
          Reconnect now
        </button>
        <button class="btn-primary" type="button" onclick="saveConfigModal()">Save and connect</button>
      </div>"""

    if old_btn_row in content:
        content = content.replace(old_btn_row, new_btn_row, 1)
        print(" -> Added 'Reconnect now' button in config modal")
    else:
        print(" -> Warning: old_btn_row not found")

    # 4. Enhance panel footer syncLabel with clickable button
    old_foot = """        <span>Megmeet MD50BS</span>
        <span aria-hidden="true">·</span>
        <span id="syncLabel">Offline</span>
      </footer>"""

    new_foot = """        <span>Megmeet MD50BS</span>
        <span aria-hidden="true">·</span>
        <button class="sync-reconnect-btn" id="syncReconnectBtn" type="button" onclick="reconnectDevice(true)" title="Click to reconnect / sync with device">
          <span id="syncLabel">Offline</span>
          <span class="sync-reconnect-icon" aria-hidden="true">↻</span>
        </button>
      </footer>"""

    if old_foot in content:
        content = content.replace(old_foot, new_foot, 1)
        print(" -> Enhanced syncLabel in panel footer")
    else:
        print(" -> Warning: old_foot not found")

    # 5. Mobile dock readout click-to-reconnect
    old_dock_readout = """    <div class="dock-readout" aria-live="polite">"""
    new_dock_readout = """    <div class="dock-readout" aria-live="polite" onclick="if (!state.online) reconnectDevice(true)" title="Status (tap to reconnect if offline)">"""
    if old_dock_readout in content:
        content = content.replace(old_dock_readout, new_dock_readout, 1)
        print(" -> Enhanced mobile dock readout")

    # 6. JavaScript reconnectDevice, handlePillClick, and fetchLastAcStatus update
    old_fetch = """    async function fetchLastAcStatus() {
      if (!mqttConfig.username || !mqttConfig.password) return;
      try {
        const url = `https://io.adafruit.com/api/v2/${mqttConfig.username}/feeds/bluestar-ac-status/data/last`;
        const resp = await fetch(url, {
          headers: { 'X-AIO-Key': mqttConfig.password },
          cache: 'no-store'
        });
        if (!resp.ok) return;
        const item = await resp.json();
        if (item && item.value) {
          const data = JSON.parse(item.value);
          const recordTime = new Date(item.created_at || item.updated_at).getTime();
          const ageSeconds = (Date.now() - recordTime) / 1000;
          if (ageSeconds < 60 && data.online !== false) {
            lastTelemetryTime = recordTime;
            applyAcPacket(data);
          } else {
            state.online = false;
            hasLiveData = false;
            updateConnectionStatus("offline", "AC Mains Off");
            setSyncLabel("Offline (Mains Cut)");
            renderUI();
            updateDisplayTexture();
          }
        }
      } catch (err) {
        console.warn("Bootstrap status fetch failed:", err);
      }
    }"""

    new_fetch_and_reconnect = """    let isReconnecting = false;
    let watchdogTimer = null;

    async function fetchLastAcStatus() {
      if (!mqttConfig.username || !mqttConfig.password) return false;
      try {
        const url = `https://io.adafruit.com/api/v2/${mqttConfig.username}/feeds/bluestar-ac-status/data/last`;
        const resp = await fetch(url, {
          headers: { 'X-AIO-Key': mqttConfig.password },
          cache: 'no-store'
        });
        if (!resp.ok) return false;
        const item = await resp.json();
        if (item && item.value) {
          const data = JSON.parse(item.value);
          const recordTime = new Date(item.created_at || item.updated_at).getTime();
          const ageSeconds = (Date.now() - recordTime) / 1000;
          if (ageSeconds < 90 && data.online !== false) {
            lastTelemetryTime = Date.now(); // Give fresh timeout window to prevent false watchdog trip
            applyAcPacket(data);
            return true;
          } else {
            state.online = false;
            hasLiveData = false;
            updateConnectionStatus("offline", "AC Mains Off");
            setSyncLabel("Offline (Mains Cut)");
            renderUI();
            updateDisplayTexture();
            return false;
          }
        }
      } catch (err) {
        console.warn("Bootstrap status fetch failed:", err);
        return false;
      }
      return false;
    }

    async function reconnectDevice(showFeedback = true) {
      if (isReconnecting) return;
      isReconnecting = true;

      const btn = document.getElementById("reconnectBtn");
      if (btn) btn.classList.add("spinning");

      if (showFeedback) {
        showToast("Reconnecting to AC device...");
        if (typeof playAudio === 'function') playAudio('click');
      }

      updateConnectionStatus("connecting", "Syncing");
      setSyncLabel("Syncing with bridge...");

      // 1. Tear down existing MQTT WebSocket cleanly
      if (mqttClient) {
        try {
          mqttClient.removeAllListeners();
          mqttClient.end(true);
        } catch (e) {
          console.warn("MQTT teardown error:", e);
        }
        mqttClient = null;
      }

      // 2. Fetch fresh state immediately from Adafruit IO REST API
      let synced = false;
      try {
        synced = await fetchLastAcStatus();
      } catch (err) {
        console.warn("REST sync failed:", err);
      }

      // 3. Connect live WebSocket MQTT
      initMqtt();

      // 4. Update UI feedback
      setTimeout(() => {
        if (btn) btn.classList.remove("spinning");
        isReconnecting = false;
        if (state.online) {
          if (showFeedback) showToast("Connected to Blue Star AC (Live)");
          if (typeof playAudio === 'function') playAudio('click');
        } else {
          if (showFeedback) {
            showToast(synced ? "Connected to bridge, waiting for AC signal" : "AC device is offline / unreachable");
          }
        }
      }, 1100);
    }

    function handlePillClick() {
      const statusTxt = document.getElementById("connStatusText");
      const isDisconnected = !state.online || (statusTxt && (statusTxt.textContent.includes("Off") || statusTxt.textContent.includes("Retrying") || statusTxt.textContent.includes("Failed")));
      if (isDisconnected) {
        reconnectDevice(true);
      } else {
        openConfigModal();
      }
    }"""

    if old_fetch in content:
        content = content.replace(old_fetch, new_fetch_and_reconnect, 1)
        print(" -> Replaced fetchLastAcStatus and added reconnectDevice & handlePillClick")
    else:
        print(" -> Warning: old_fetch not found")

    # 7. Clear old watchdog before creating new one in initMqtt
    old_watchdog = """        // Watchdog: detect real power cut (no telemetry for > 40s) without false trips during temp stepping
        setInterval(() => {
          if (state.online && lastTelemetryTime && (Date.now() - lastTelemetryTime > 40000)) {
            state.online = false;
            updateConnectionStatus("offline", "AC Mains Off");
            setSyncLabel("Offline (no power/signal)");
            renderUI();
            updateDisplayTexture();
          }
        }, 3000);"""

    new_watchdog = """        // Watchdog: detect real power cut (no telemetry for > 40s) without false trips during temp stepping
        if (watchdogTimer) clearInterval(watchdogTimer);
        watchdogTimer = setInterval(() => {
          if (state.online && lastTelemetryTime && (Date.now() - lastTelemetryTime > 40000)) {
            state.online = false;
            updateConnectionStatus("offline", "AC Mains Off");
            setSyncLabel("Offline (no power/signal)");
            renderUI();
            updateDisplayTexture();
          }
        }, 3000);"""

    if old_watchdog in content:
        content = content.replace(old_watchdog, new_watchdog, 1)
        print(" -> Patched watchdog timer to prevent duplicate intervals")

    with open(filepath, 'w', encoding='utf-8') as f:
        f.write(content)
    print(f"Finished patching {filepath} successfully.")

def patch_redesign(filepath):
    print(f"Patching {filepath}...")
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()

    # In redesign.html:
    # 1. Add reconnect button in header
    old_nav = """      <button class="nav-btn status-btn" id="connPill" type="button" onclick="openConfigModal()" title="MQTT connection — open settings"><span class="dot" id="connDot"></span><span id="connStatusText">Offline</span></button>
      <button class="nav-btn" id="themeBtn" type="button" onclick="toggleTheme()">Theme</button>"""

    new_nav = """      <button class="nav-btn status-btn" id="connPill" type="button" onclick="handlePillClick()" title="MQTT connection. Click to reconnect."><span class="dot" id="connDot"></span><span id="connStatusText">Offline</span></button>
      <button class="nav-btn" id="reconnectBtn" type="button" onclick="reconnectDevice(true)" title="Reconnect to AC">↻ Reconnect</button>
      <button class="nav-btn" id="themeBtn" type="button" onclick="toggleTheme()">Theme</button>"""

    if old_nav in content:
        content = content.replace(old_nav, new_nav, 1)
        print(" -> Added reconnect button in redesign nav")

    # 2. Add reconnectDevice function in redesign script
    reconnect_script = """
async function reconnectDevice(showFeedback = true) {
  const btn = document.getElementById("reconnectBtn");
  if (btn) btn.textContent = "↻ Syncing...";
  setConnStatus('connecting', 'Syncing');
  if (mqttClient) {
    try { mqttClient.removeAllListeners(); mqttClient.end(true); } catch(e) {}
    mqttClient = null;
  }
  try { await fetchLastAcStatus(); } catch(e) {}
  initMqtt();
  setTimeout(() => {
    if (btn) btn.textContent = "↻ Reconnect";
    if (state.online) {
      setConnStatus('live', 'Live');
    }
  }, 1000);
}

function handlePillClick() {
  if (!state.online) {
    reconnectDevice(true);
  } else {
    openConfigModal();
  }
}
"""
    if "async function reconnectDevice" not in content:
        # insert before function initMqtt()
        content = content.replace("function initMqtt() {", reconnect_script + "\nfunction initMqtt() {", 1)
        print(" -> Added reconnectDevice and handlePillClick to redesign script")

    with open(filepath, 'w', encoding='utf-8') as f:
        f.write(content)
    print(f"Finished patching {filepath} successfully.")

if __name__ == '__main__':
    patch_dashboard('dashboard.html')
    patch_dashboard('web-dashboard/index.html')
    patch_redesign('redesign.html')
    patch_redesign('web-dashboard/redesign.html')
