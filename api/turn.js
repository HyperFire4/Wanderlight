/* Vercel serverless function: returns ICE servers for the phone link.
   With CF_TURN_KEY_ID and CF_TURN_API_TOKEN set (Cloudflare Realtime TURN), it hands out short-lived
   TURN credentials so phone and screen can connect directly even across mobile networks.
   Without them it returns public STUN servers only. */
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const stun = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
  const id = process.env.CF_TURN_KEY_ID, token = process.env.CF_TURN_API_TOKEN;
  if (!id || !token) return res.status(200).json({ iceServers: stun, turn: false });
  try {
    const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${id}/credentials/generate-ice-servers`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ttl: 86400 }),
    });
    if (!r.ok) throw new Error('TURN ' + r.status);
    const data = await r.json();
    let list = Array.isArray(data.iceServers) ? data.iceServers : [data.iceServers];
    list = list.map(s => ({ ...s, urls: [].concat(s.urls).filter(u => !/:53(\?|$)/.test(u)) }));
    return res.status(200).json({ iceServers: list, turn: true });
  } catch (e) {
    return res.status(200).json({ iceServers: stun, turn: false });
  }
}
