import {paypalHost,paypalToken} from './paypal-server.mjs';
// Read-only merchant check. Never emit tokens, account details, IDs or response bodies.
const env=process.env;
if(env.VERCEL_ENV==='production'){
  const mode=env.PAYPAL_ENVIRONMENT;
  try {
    const token=await paypalToken(mode,env.PAYPAL_CLIENT_ID,env.PAYPAL_CLIENT_SECRET);
    console.info('Billing preflight: OAuth OK, mode='+mode);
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
