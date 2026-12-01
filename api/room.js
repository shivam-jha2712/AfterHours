const backend = 'https://after-hours-deduction.intactlamp8.chatgpt.site';

export default async function room(request, response) {
  response.setHeader('Cache-Control', 'no-store');

  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST');
    return response.status(405).json({ error: 'Use POST.' });
  }

  const origin = request.headers.origin;
  if (origin && origin !== 'https://' + request.headers.host) {
    return response.status(403).json({ error: 'Invalid origin.' });
  }

  const body = typeof request.body === 'string' ? request.body : JSON.stringify(request.body ?? null);
  if (Buffer.byteLength(body) > 2048) {
    return response.status(413).json({ error: 'Request too large.' });
  }

  try {
    const upstream = await fetch(backend + '/api', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: backend },
      body,
      redirect: 'error',
      signal: AbortSignal.timeout(8000)
    });
    const result = await upstream.json();
    return response.status(upstream.status).json(result);
  } catch {
    return response.status(502).json({ error: 'The game server is temporarily unavailable.' });
  }
}
