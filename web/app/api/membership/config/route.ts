import { NextResponse } from 'next/server';
export const runtime = 'nodejs';
export async function GET() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.json({ error: 'Authentication unavailable' }, { status: 503 });
  return NextResponse.json({ url, anonKey: key, checkoutEnabled: process.env.CART_SNAG_CHECKOUT_ENABLED === 'true' && process.env.PAYPAL_ENVIRONMENT === 'live' && Boolean(process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET && process.env.PAYPAL_PLAN_ID_CA && process.env.PAYPAL_PLAN_ID_US && process.env.PAYPAL_PLAN_ID_CA_ANNUAL && process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.PUBLIC_APP_ORIGIN) }, { headers: { 'Cache-Control': 'no-store' } });
}
