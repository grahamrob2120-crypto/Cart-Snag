import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const requiredServerConfiguration = [
  'SUPABASE_URL',
  'SUPABASE_ANON_KEY',
  'G_BILLING_BRIDGE','G_PAYPAL_WEBHOOK_ID','CART_SNAG_OFFERS_READY',
  'PAYPAL_CLIENT_ID',
  'PAYPAL_CLIENT_SECRET',
  'PAYPAL_PLAN_ID_CA',
  'PAYPAL_PLAN_ID_US',
  'PAYPAL_PLAN_ID_CA_ANNUAL',
  'PUBLIC_APP_ORIGIN',
] as const;

export function GET() {
  const configured = requiredServerConfiguration.every((key) =>
    Boolean(process.env[key]?.trim()),
  );
  const checkoutEnabled = process.env.CART_SNAG_CHECKOUT_ENABLED === 'true' && process.env.CART_SNAG_OFFERS_READY === 'true';
  const environment = process.env.PAYPAL_ENVIRONMENT;
  const billingReady =
    configured &&
    checkoutEnabled &&
    environment === 'live';

  // Public health checks must not disclose individual secret/configuration state.
  // This indicates configuration presence, not payment or database connectivity.
  return NextResponse.json(
    {
      status: 'ok',
      service: 'cart-snag-web',
      billing: { ready: billingReady },
    },
    {
      headers: {
        'Cache-Control': 'no-store, max-age=0',
        'X-Content-Type-Options': 'nosniff',
      },
    },
  );
}
