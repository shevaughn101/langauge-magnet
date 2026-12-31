/**
 * Optional HD Neural TTS endpoint for Vercel.
 * Works automatically if OPENAI_API_KEY is added in Vercel Environment Variables.
 * If unset, GET returns { enabled: false } and the client seamlessly uses device voices.
 */
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const apiKey = process.env.OPENAI_API_KEY;

  if (req.method === 'GET') {
    return res.status(200).json({ enabled: Boolean(apiKey) });
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!apiKey) {
    return res.status(503).json({ error: 'Neural TTS is not configured.' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ error: 'Invalid JSON.' });
    }
  }

  const text = typeof body?.text === 'string' ? body.text.trim().slice(0, 600) : '';
  const speed = Number.isFinite(Number(body?.rate)) ? Math.max(0.7, Math.min(1.15, Number(body.rate))) : 0.96;
  if (!text) {
    return res.status(400).json({ error: 'Missing text.' });
  }

  try {
    const upstream = await fetch('https://api.openai.com/v1/audio/speech', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini-tts',
        voice: 'coral',
        input: text,
        speed,
        format: 'mp3',
      }),
    });

    if (!upstream.ok) {
      return res.status(502).json({ error: 'Upstream TTS failed.' });
    }

    const buffer = Buffer.from(await upstream.arrayBuffer());
    res.setHeader('Content-Type', 'audio/mpeg');
    return res.status(200).send(buffer);
  } catch {
    return res.status(502).json({ error: 'Could not reach neural TTS service.' });
  }
}
