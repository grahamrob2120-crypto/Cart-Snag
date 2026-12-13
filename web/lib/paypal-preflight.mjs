import {paypalHost,paypalToken} from './paypal-server.mjs';
// Read-only merchant check. Never emit tokens, account details, IDs or response bodies.
const env=process.env;
if(env.VERCEL_ENV==='production'){
  const mode=env.PAYPAL_ENVIRONMENT;
  try {
    const token=await paypalToken(mode,env.PAYPAL_CLIENT_ID,env.PAYPAL_CLIENT_SECRET);
    console.info('Billing preflight: OAuth OK, mode='+mode);
    const read=async path=>{
      const r=await fetch(paypalHost(mode)+'/v1/'+path,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(10000),redirect:'error'});
      if(!r.ok)throw Error('read failed');
      return r.json();
    };
    await Promise.all([
      ['PAYPAL_PLAN_ID_CA','CAD','0.99','MONTH'],
      ['PAYPAL_PLAN_ID_CA_ANNUAL','CAD','10.99','YEAR'],
      ['PAYPAL_PLAN_ID_US','USD','1.19','MONTH']
    ].map(async ([key,currency,amount,unit])=>{
      const plan=await read('billing/plans/'+encodeURIComponent(env[key]));
      const cycle=plan.billing_cycles?.[0];
      const ok=plan.id===env[key]&&plan.product_id==='GSOFTWARE-CARTSNAG'&&plan.status==='ACTIVE'&&
        plan.billing_cycles.length===1&&cycle.tenure_type==='REGULAR'&&cycle.total_cycles===0&&
        cycle.frequency.interval_count===1&&cycle.frequency.interval_unit===unit&&
        cycle.pricing_scheme.fixed_price.currency_code===currency&&cycle.pricing_scheme.fixed_price.value===amount&&
        Number(plan.payment_preferences?.setup_fee?.value??0)===0&&Number(plan.taxes?.percentage??0)===0;
      console.info('Plan verification '+currency+' '+amount+' '+unit+' '+(ok?'ACTIVE':'FAILED'));
    }));
    const hook=await read('notifications/webhooks/'+encodeURIComponent(env.G_PAYPAL_WEBHOOK_ID));
    const validHook=hook.url==='https://cart-snag-preview.vercel.app/api/paypal/webhook'&&
      ['PAYMENT.SALE.COMPLETED','PAYMENT.SALE.REFUNDED','PAYMENT.SALE.REVERSED','BILLING.SUBSCRIPTION.CANCELLED','BILLING.SUBSCRIPTION.EXPIRED','BILLING.SUBSCRIPTION.SUSPENDED'].every(name=>hook.event_types.some(e=>e.name===name));
    console.info('Plan verification webhook '+(validHook?'OK':'FAILED'));
    for(const path of ['billing/plans?page_size=20&total_required=true','notifications/webhooks']){
      const response=await fetch(paypalHost(mode)+'/v1/'+path,{
        headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(8000),redirect:'error'
      });
      const data=response.ok?await response.json():{};
      console.info('Billing preflight: '+path.split('/')[0]+' HTTP '+response.status+
        ' count='+(data.total_items??data.webhooks?.length??'unknown'));
    }
  } catch(e) {
    console.warn('Billing preflight: '+(/^PayPal (OAuth HTTP \d{3}|environment unavailable|credentials missing)$/.test(e.message)?e.message:'check failed'));
  }
}
if(env.VERCEL_ENV==='production'&&env.G_BILLING_BRIDGE){
 for(const app of ['cart','meet']){
   const anon=env.SUPABASE_ANON_KEY;
   const r=await fetch('https://cymrqyxknfocewznwpcn.supabase.co/functions/v1/g-billing-record',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),
    headers:{apikey:anon,Authorization:'Bearer '+anon,'x-billing-key':env.G_BILLING_BRIDGE,'Content-Type':'application/json'},
    body:JSON.stringify({app,user:'00000000-0000-0000-0000-000000000000',status:'lookup'})
   });
   console.info('Billing preflight: '+app+' record lookup HTTP '+r.status);
   if(!r.ok||!(await r.json()).ok)throw Error('Account record lookup unavailable');
 }
}
if(env.VERCEL_ENV==='production'&&env.CART_SNAG_FEED_TOKEN){
 await Promise.all([['CA','S4P3Y2','laundry detergent'],['CA','S4P3Y2','peanut butter'],['US','10001','milk']].map(async([country,code,q])=>{
  try{
   const r=await fetch('https://cymrqyxknfocewznwpcn.supabase.co/functions/v1/cart-snag-area',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(14000),
    headers:{apikey:env.SUPABASE_ANON_KEY,Authorization:'Bearer '+env.SUPABASE_ANON_KEY,'x-feed-key':env.CART_SNAG_FEED_TOKEN,'Content-Type':'application/json'},
    body:JSON.stringify({country,code,q,group:'all',summary:false})
   });
   const result=await r.json();
   console.info('Catalog check '+country+' '+q+' HTTP '+r.status+' ads='+result.offers?.length+' catalog='+result.catalog?.length);
  }catch{console.warn('Catalog check unavailable for '+q)}
 }));
}
