/* Vercel serverless function: returns ICE servers (STUN + TURN) for the phone link.
   Set ONE of these in Vercel → Settings → Environment Variables, then redeploy:
   1) METERED_TURN_URL  — the "credentials API" URL from a free Metered / Open Relay account
                          (looks like https://<app>.metered.live/api/v1/turn/credentials?apiKey=...)
   2) TURN_URLS + TURN_USERNAME + TURN_CREDENTIAL — fixed credentials from any provider
                          (e.g. ExpressTURN). TURN_URLS is comma-separated.
   3) CF_TURN_KEY_ID + CF_TURN_API_TOKEN — Cloudflare Realtime TURN key
   With none set it returns public STUN servers only. */
const STUN = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
const noPort53 = list => list.map(s => ({ ...s, urls: [].concat(s.urls).filter(u => !/:53(\?|$)/.test(u)) }))
  .filter(s => s.urls.length);

async function getTurn(env) {
  if (env.METERED_TURN_URL) {
    const r = await fetch(env.METERED_TURN_URL);
    if (!r.ok) throw new Error('Metered ' + r.status);
    const data = await r.json();
    return { provider: 'metered', list: Array.isArray(data) ? data : data.iceServers };
  }
  if (env.TURN_URLS && env.TURN_USERNAME && env.TURN_CREDENTIAL) {
    const urls = env.TURN_URLS.split(',').map(u => u.trim()).filter(Boolean);
    return { provider: 'static', list: [...STUN, { urls, username: env.TURN_USERNAME, credential: env.TURN_CREDENTIAL }] };
  }
  if (env.CF_TURN_KEY_ID && env.CF_TURN_API_TOKEN) {
    const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.CF_TURN_KEY_ID}/credentials/generate-ice-servers`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.CF_TURN_API_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ttl: 86400 }),
    });
    if (!r.ok) throw new Error('Cloudflare ' + r.status);
    const data = await r.json();
    return { provider: 'cloudflare', list: Array.isArray(data.iceServers) ? data.iceServers : [data.iceServers] };
  }
  return null;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const t = await getTurn(process.env);
    if (t && Array.isArray(t.list) && t.list.length)
      return res.status(200).json({ iceServers: noPort53(t.list), turn: true, provider: t.provider });
  } catch (e) {
    return res.status(200).json({ iceServers: STUN, turn: false, error: String(e.message || e) });
  }
  return res.status(200).json({ iceServers: STUN, turn: false });
}
