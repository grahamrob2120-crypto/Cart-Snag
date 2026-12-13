// Server only. Never accept a caller-supplied API host or follow credential redirects.
export function paypalHost(mode) {
  if (mode === 'live') return 'https://api-m.paypal.com';
  if (mode === 'sandbox') return 'https://api-m.sandbox.paypal.com';
  throw Error('PayPal environment unavailable');
}
export async function paypalToken(mode, id, secret, request = fetch) {
  const base = paypalHost(mode);
  if (!id?.trim() || !secret?.trim()) throw Error('PayPal credentials missing');
  const response = await request(base + '/v1/oauth2/token', {
    method:'POST', cache:'no-store', redirect:'error', signal:AbortSignal.timeout(10000),
    headers:{Authorization:'Basic '+btoa(id.trim()+':'+secret.trim()),
      'Content-Type':'application/x-www-form-urlencoded'},
    body:'grant_type=client_credentials'
  });
  if (!response.ok) throw Error('PayPal OAuth HTTP '+response.status);
  const data = await response.json();
  if (typeof data?.access_token !== 'string' || !data.access_token.trim() ||
      data.token_type?.toLowerCase() !== 'bearer') throw Error('Invalid OAuth result');
  return data.access_token;
}
