// Gives a new device the Adafruit IO key once it sends the right PIN. The key lives only in
// Vercel's AIO_KEY environment variable. The PIN is the one the ESP32 currently holds: its hash
// is in the status feed, so changing the PIN on the dashboard changes it here too.
//
// Guessing is limited by a log in the guard feed. Each attempt is written BEFORE the PIN is
// compared and then counted, so requests sent in parallel cannot slip past the limit.
const GUARD = "bluestar-ac-guard";
const WINDOW_MS = 15 * 60 * 1000;
const MAX_IN_WINDOW = 5;   // wrong tries in a row within 15 minutes
const MAX_PER_DAY = 20;    // wrong tries in 24 hours

const hashPin = (p) => {
  let h = 5381;
  for (let i = 0; i < p.length; i++) h = (((h << 5) + h) + p.charCodeAt(i)) >>> 0;
  return h;
};

// rows are newest first; "try" = an attempt, "ok" = the attempt after it succeeded
const overLimit = (rows, now, extra) => {
  let streak = 0;
  for (const row of rows) {
    if (row.value !== "try" || now - Date.parse(row.created_at) > WINDOW_MS) break;
    streak++;
  }
  const day = rows.filter((row) => now - Date.parse(row.created_at) < 24 * 60 * 60 * 1000);
  const wrong = day.filter((row) => row.value === "try").length - day.filter((row) => row.value === "ok").length;
  return streak >= MAX_IN_WINDOW + extra || wrong >= MAX_PER_DAY + extra;
};

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).end();
  const key = (process.env.AIO_KEY || "").trim();
  const user = (process.env.AIO_USERNAME || "fizan_feroz").trim();
  if (!key) return res.status(503).json({ error: "not-configured" });
  const pin = String((req.body || {}).pin || "");
  if (!/^\d{4}$/.test(pin)) return res.status(400).json({ error: "bad-pin" });

  const api = `https://io.adafruit.com/api/v2/${user}/feeds`;
  const headers = { "X-AIO-Key": key, "Content-Type": "application/json" };
  const log = async (value) => {
    const save = () => fetch(`${api}/${GUARD}/data`, { method: "POST", headers, body: JSON.stringify({ value }) });
    let r = await save();
    if (r.status === 404) {
      await fetch(api, { method: "POST", headers, body: JSON.stringify({ feed: { name: GUARD } }) });
      r = await save();
    }
    if (!r.ok) throw new Error("guard write " + r.status);
  };
  const history = async () => {
    const r = await fetch(`${api}/${GUARD}/data?limit=100`, { headers });
    if (r.status === 404) return [];
    if (!r.ok) throw new Error("guard read " + r.status);
    return r.json();
  };

  // Anything unexpected refuses the request: never hand out the key without the limit working
  try {
    if (overLimit(await history(), Date.now(), 0)) return res.status(429).json({ error: "locked" });
    // The newest report that carries the PIN hash. The "mains off" message has none.
    const status = await fetch(`${api}/bluestar-ac-status/data?limit=50`, { headers });
    if (!status.ok) throw new Error("status " + status.status);
    let expected = 0;
    for (const row of await status.json()) {
      try { expected = JSON.parse(row.value).pinHash || 0; } catch (e) {}
      if (expected) break;
    }
    if (!expected) throw new Error("no pinHash yet");
    // 1234 is public knowledge, so it never unlocks a new device
    if (expected === hashPin("1234")) return res.status(403).json({ error: "default-pin" });

    await log("try");
    if (overLimit(await history(), Date.now(), 1)) return res.status(429).json({ error: "locked" });

    if (hashPin(pin) !== expected) return res.status(401).json({ error: "wrong-pin" });

    await log("ok");
    return res.status(200).json({ user, key });
  } catch (e) {
    console.error("unlock:", e.message);
    return res.status(502).json({ error: "unavailable" });
  }
};
