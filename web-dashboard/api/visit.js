// Records which device unlocked the dashboard. The caller must send its own Adafruit IO key,
// so only someone who can already control the AC can write here, and Vercel stores no secret.
const FEED = "bluestar-ac-access";

const clean = (v, max) => String(v || "").replace(/[^\x20-\x7e]/g, "").slice(0, max);

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).end();
  const key = req.headers["x-aio-key"];
  const body = req.body || {};
  const user = clean(body.user, 40);
  if (!key || !/^[\w-]+$/.test(user)) return res.status(400).end();

  const h = req.headers;
  let city = h["x-vercel-ip-city"] || "";
  try { city = decodeURIComponent(city); } catch (e) {}
  const visit = {
    id: clean(body.id, 8),
    ip: clean(h["x-real-ip"] || (h["x-forwarded-for"] || "").split(",")[0], 45),
    place: clean([city, h["x-vercel-ip-country-region"], h["x-vercel-ip-country"]].filter(Boolean).join(", "), 60),
    ua: clean(h["user-agent"], 250),
    model: clean(body.model, 40),
    screen: clean(body.screen, 16),
    lang: clean(body.lang, 12),
    tz: clean(body.tz, 40),
    app: body.app ? 1 : 0
  };

  const api = `https://io.adafruit.com/api/v2/${user}/feeds`;
  const headers = { "X-AIO-Key": key, "Content-Type": "application/json" };
  const save = () => fetch(`${api}/${FEED}/data`, {
    method: "POST", headers, body: JSON.stringify({ value: JSON.stringify(visit) })
  });

  let result = await save();
  if (result.status === 404) { // First visit ever: make the feed
    await fetch(api, { method: "POST", headers, body: JSON.stringify({ feed: { name: FEED } }) });
    result = await save();
  }
  return res.status(result.ok ? 204 : 502).end();
};
