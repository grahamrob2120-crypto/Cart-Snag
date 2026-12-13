import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

type Country = 'CA' | 'US';
const plans: Record<Country, { currency: string; amount: string; planEnv: string }> = {
  CA: { currency: 'CAD', amount: '0.99', planEnv: 'PAYPAL_PLAN_ID_CA' },
  US: { currency: 'USD', amount: '1.19', planEnv: 'PAYPAL_PLAN_ID_US' },
};

function error(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } });
}

function paypalBase() {
  const mode = process.env.PAYPAL_ENVIRONMENT;
  if (mode === 'live') return 'https://api-m.paypal.com';
  throw new Error('PayPal environment is not configured');
}

async function accessToken(base: string): Promise<string> {
  const id = process.env.PAYPAL_CLIENT_ID;
  const secret = process.env.PAYPAL_CLIENT_SECRET;
  if (!id || !secret) throw new Error('PayPal credentials are not configured');
  const credentials = Buffer.from(id + ':' + secret).toString('base64');
  const response = await fetch(base + '/v1/oauth2/token', {
    method: 'POST',
    headers: { Authorization: 'Basic ' + credentials, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=client_credentials',
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error('PayPal authentication failed');
  const data: unknown = await response.json();
  if (!data || typeof data !== 'object' || !('access_token' in data) || typeof data.access_token !== 'string') throw new Error('Invalid PayPal authentication response');
  return data.access_token;
}

export async function POST(request: NextRequest) {
  // Explicitly disabled until subscription reconciliation and end-to-end billing tests pass.
  if (process.env.CART_SNAG_CHECKOUT_ENABLED !== 'true') return error('Checkout is not yet available', 503);
  // No anonymous paid subscriptions: user identity must be verified before checkout.
  const auth = request.headers.get('authorization');
  if (!auth?.startsWith('Bearer ') || auth.length > 4096) return error('Sign in before subscribing', 401);
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) return error('Membership authentication is not configured', 503);
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) return error('Membership persistence is not configured', 503);
  let userId: string;
  try {
    const userResponse = await fetch(new URL('/auth/v1/user', supabaseUrl), {
      headers: { apikey: supabaseAnonKey, Authorization: auth },
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    });
    if (!userResponse.ok) return error('Invalid or expired session', 401);
    const user: unknown = await userResponse.json();
    if (!user || typeof user !== 'object' || !('id' in user) || typeof user.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(user.id)) return error('Invalid session', 401);
    userId = user.id;
  } catch {
    return error('Membership authentication is temporarily unavailable', 503);
  }

  let country: Country;
  let annual = false;
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== 'object' || !('country' in body) || (body.country !== 'CA' && body.country !== 'US')) return error('Country must be CA or US', 400);
    country = body.country;
    if ('interval' in body && body.interval !== 'monthly' && body.interval !== 'annual') return error('Invalid billing interval',400);
    annual = 'interval' in body && body.interval === 'annual';
    if (annual && country !== 'CA') return error('Annual billing unavailable for this country',400);
  } catch {
    return error('Invalid request body', 400);
  }

  const plan = annual ? {planEnv:'PAYPAL_PLAN_ID_CA_ANNUAL',currency:'CAD',amount:'10.99'} : plans[country];
  const planId = process.env[plan.planEnv];
  if (!planId) return error('Subscription plan is not configured', 503);
  const origin = process.env.PUBLIC_APP_ORIGIN;
  if (!origin) return error('Checkout return origin is not configured', 503);
  let appOrigin: string;
  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== 'https:' || parsed.origin !== origin) throw new Error('Invalid origin');
    appOrigin = parsed.origin;
  } catch {
    return error('Checkout return origin is invalid', 503);
  }
  const dbUrl = new URL('/rest/v1/cart_snag_subscriptions', supabaseUrl);
  const dbHeaders = { apikey: serviceKey, Authorization: 'Bearer ' + serviceKey, 'Content-Type': 'application/json' };
  const environment = process.env.PAYPAL_ENVIRONMENT;
  if (environment !== 'live') return error('PayPal environment is not configured', 503);
  try {
    const existingUrl = new URL(dbUrl);
    existingUrl.searchParams.set('select', 'paypal_subscription_id,status');
    existingUrl.searchParams.set('user_id', 'eq.' + userId);
    existingUrl.searchParams.set('environment', 'eq.' + environment);
    existingUrl.searchParams.set('status', 'in.(pending,active,suspended)');
    const existingResponse = await fetch(existingUrl, { headers: dbHeaders, cache: 'no-store', signal: AbortSignal.timeout(10000) });
    if (!existingResponse.ok) return error('Unable to verify existing memberships', 503);
    const existing: unknown = await existingResponse.json();
    if (!Array.isArray(existing)) return error('Invalid membership response', 503);
    if (existing.length > 0) return error('An existing membership requires review before another checkout', 409);
    const base = paypalBase();
    const token = await accessToken(base);
    const check = await fetch(base + '/v1/billing/plans/' + encodeURIComponent(planId), {
      headers:{Authorization:'Bearer '+token}, cache:'no-store', signal:AbortSignal.timeout(10000)
    });
    if (!check.ok) return error('Plan verification unavailable',503);
    const details = await check.json();
    const cycle = details.billing_cycles?.[0];
    const price = cycle?.pricing_scheme?.fixed_price;
    if (details.id !== planId || details.status !== 'ACTIVE' || details.billing_cycles?.length !== 1 ||
        cycle?.tenure_type !== 'REGULAR' || cycle.total_cycles !== 0 ||
        cycle.frequency?.interval_unit !== (annual ? 'YEAR' : 'MONTH') || cycle.frequency?.interval_count !== 1 ||
        price?.currency_code !== plan.currency || price.value !== plan.amount ||
        Number(details.payment_preferences?.setup_fee?.value ?? 0) !== 0 || Number(details.taxes?.percentage ?? 0) !== 0)
      return error('Billing terms do not match the selected membership',503);
    const response = await fetch(base + '/v1/billing/subscriptions', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'PayPal-Request-Id': crypto.randomUUID(),
      },
      body: JSON.stringify({
        plan_id: planId,
        custom_id: userId,
        application_context: {
          brand_name: 'Cart Snag',
          user_action: 'SUBSCRIBE_NOW',
          return_url: appOrigin + '/membership/return',
          cancel_url: appOrigin + '/membership/cancel',
        },
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) return error('PayPal could not create the subscription', 502);
    const data: unknown = await response.json();
    if (!data || typeof data !== 'object' || !('id' in data) || typeof data.id !== 'string' || !('links' in data) || !Array.isArray(data.links)) return error('Unexpected PayPal response', 502);
    const approve = data.links.find((link: unknown) => link && typeof link === 'object' && 'rel' in link && link.rel === 'approve' && 'href' in link && typeof link.href === 'string');
    if (!approve || !('href' in approve) || typeof approve.href !== 'string') return error('PayPal approval link missing', 502);
    const approveUrl = new URL(approve.href);
    if (approveUrl.protocol !== 'https:' || !(approveUrl.hostname === 'paypal.com' || approveUrl.hostname.endsWith('.paypal.com'))) return error('Invalid PayPal approval destination', 502);
    // Persist the customer association before returning an approval URL.
    const save = await fetch(dbUrl, {
      method: 'POST',
      headers: { ...dbHeaders, Prefer: 'return=minimal' },
      body: JSON.stringify({ user_id: userId, paypal_subscription_id: data.id, paypal_plan_id: planId, billing_interval: annual ? 'annual' : 'monthly', status: 'pending', environment }),
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    }).catch(() => null);
    if (!save?.ok) {
      // Best-effort cancellation of the unapproved PayPal subscription; never return approval URL.
      await fetch(base + '/v1/billing/subscriptions/' + encodeURIComponent(data.id) + '/cancel', {
        method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'Cart Snag membership persistence failed' }),
        signal: AbortSignal.timeout(10000),
      }).catch(() => undefined);
      return error('Unable to secure membership record; checkout was not started', 503);
    }
    return NextResponse.json({ subscriptionId: data.id, approveUrl: approveUrl.href, country, currency: plan.currency, amount: plan.amount }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return error('Subscription service is temporarily unavailable', 503);
  }
}
