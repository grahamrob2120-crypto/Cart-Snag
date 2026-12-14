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

import {merchant,catalog,matches,callback,events} from '../../../lib/g-billing';
export const maxDuration=35;
let cached: {until:number, result:Promise<boolean>} | undefined;
async function verifyBilling(){
  try{
    if(process.env.CART_SNAG_CHECKOUT_ENABLED!=='true'||process.env.CART_SNAG_OFFERS_READY!=='true'||!requiredServerConfiguration.every(k=>process.env[k]?.trim()))return false;
    const api=await merchant();
    const [hook,...plans]=await Promise.all([
      api('/v1/notifications/webhooks/'+encodeURIComponent(process.env.G_PAYPAL_WEBHOOK_ID!)),
      ...catalog.slice(0,3).map(item=>api('/v1/billing/plans/'+encodeURIComponent(process.env[item[0]]!)))
    ]);
    const notifications=hook.id===process.env.G_PAYPAL_WEBHOOK_ID && hook.url===callback &&
      events.every(name=>hook.event_types?.some((e:{name:string})=>e.name===name||e.name==='*'));
    const valid=plans.every((plan,i)=>plan.id===process.env[catalog[i][0]]&&plan.product_id==='GSOFTWARE-CARTSNAG'&&matches(plan,catalog[i]));
    if(!valid||!notifications)console.warn('Cart Snag billing check',{valid,notifications});
    return Boolean(valid&&notifications);
  }catch{console.warn('Cart Snag payment provider check unavailable');return false}
}
export async function GET(){
  if(!cached||cached.until<=Date.now())cached={until:Date.now()+300000,result:verifyBilling()};
  const ready=await cached.result;
  return NextResponse.json({status:'ok',service:'cart-snag-web',billing:{ready}},{headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}
