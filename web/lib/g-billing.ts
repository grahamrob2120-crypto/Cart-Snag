import {paypalToken,paypalHost} from './paypal-server.mjs';
export const catalog = [
  ['PAYPAL_PLAN_ID_CA','Cart Snag','CAD','0.99','MONTH'],
  ['PAYPAL_PLAN_ID_CA_ANNUAL','Cart Snag','CAD','10.99','YEAR'],
  ['PAYPAL_PLAN_ID_US','Cart Snag','USD','1.19','MONTH'],
  ['MEET_PAYPAL_PLAN_ID','Meet Market','CAD','9.99','MONTH']
] as const;
export async function merchant(){
  if(process.env.PAYPAL_ENVIRONMENT!=='live') throw Error('environment');
  const token=await paypalToken('live',process.env.PAYPAL_CLIENT_ID,process.env.PAYPAL_CLIENT_SECRET);
  return async (path:string,body?:unknown,key?:string)=>{
    const r=await fetch(paypalHost('live')+path,{
      method:body?'POST':'GET',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000),
      headers:{Authorization:'Bearer '+token,'Content-Type':'application/json',Prefer:'return=representation',...(key?{'PayPal-Request-Id':key}:{})},
      body:body?JSON.stringify(body):undefined
    });
    const data=await r.json().catch(()=>null);
    if(!r.ok || !data) throw Error('PayPal HTTP '+r.status+' '+String(data?.name||'').replace(/[^A-Z_]/g,'').slice(0,40));
    return data;
  }
}
export function matches(plan:any,item:typeof catalog[number]){
  const [,,currency,price,unit]=item;
  const c=plan.billing_cycles?.[0];
  return plan.status==='ACTIVE' && plan.billing_cycles.length===1 && c.tenure_type==='REGULAR' &&
    c.frequency?.interval_unit===unit && c.frequency.interval_count===1 && c.total_cycles===0 &&
    c.pricing_scheme?.fixed_price?.currency_code===currency && c.pricing_scheme.fixed_price.value===price &&
    Number(plan.payment_preferences?.setup_fee?.value??0)===0 && Number(plan.taxes?.percentage??0)===0;
}
export const callback='https://cart-snag-preview.vercel.app/api/paypal/webhook';
export const events=['PAYMENT.SALE.COMPLETED','PAYMENT.SALE.REFUNDED','PAYMENT.SALE.REVERSED','BILLING.SUBSCRIPTION.CANCELLED','BILLING.SUBSCRIPTION.EXPIRED','BILLING.SUBSCRIPTION.SUSPENDED'];
export async function record(item:typeof catalog[number],user:string,id:string,status:string,end?:string){
  const bridge=process.env.G_BILLING_BRIDGE, anon=process.env.SUPABASE_ANON_KEY;
  if(!bridge||!anon) throw Error('bridge');
  const response=await fetch('https://cymrqyxknfocewznwpcn.supabase.co/functions/v1/g-billing-record',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),
    headers:{'x-billing-key':bridge,apikey:anon,Authorization:'Bearer '+anon,'Content-Type':'application/json'},
    body:JSON.stringify({app:item[1]==='Meet Market'?'meet':'cart',user,id,status,end,
      plan:process.env[item[0]],interval:item[4]==='YEAR'?'annual':'monthly'})
  });
  if(!response.ok)throw Error('record');
  const result=await response.json();
  if(!result.ok)throw Error('record');
  return result.existing;
}
