import { availablePlans } from '../../../../lib/billing';
import { NextResponse } from 'next/server';
export const runtime = 'nodejs';
export async function GET() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.json({ error: 'Authentication unavailable' }, { status: 503 });
  const plans = availablePlans(process.env);
  return NextResponse.json({ url, anonKey: key, plans, checkoutEnabled: Object.values(plans).some(Boolean) },
    { headers: { 'Cache-Control': 'no-store' } });
}
