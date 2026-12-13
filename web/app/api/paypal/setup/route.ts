import {timingSafeEqual} from 'node:crypto';
import {catalog,merchant,matches,callback,events} from '../../../../lib/g-billing';
export const maxDuration=60;
export async function POST(req:Request){
 const expected=Buffer.from(process.env.G_BILLING_ADMIN||'');
 const presented=Buffer.from(req.headers.get('x-g-admin')||'');
 if(expected.length<32||expected.length!==presented.length||!timingSafeEqual(expected,presented))return new Response(null,{status:403});
 const ids:Record<string,string>={};
 let stage='auth';
 try{
  const api=await merchant();
  stage='catalog';
  const products=(await api('/v1/catalogs/products?page_size=20')).products||[];
  const plans=(await api('/v1/billing/plans?page_size=20')).plans||[];
  for(const [index,item] of catalog.entries()){
    const [env,app,currency,price,unit]=item;
    stage='product '+app;
    const id=app==='Cart Snag'?'GSOFTWARE-CARTSNAG':'GSOFTWARE-MEETMARKET';
    if(!products.some((p:any)=>p.id===id)){
      products.push(await api('/v1/catalogs/products',{id,name:app+' membership',type:'SERVICE'},id+'-product-v1'));
    }
    const name=app+' '+currency+' '+price+' per '+unit.toLowerCase();
    stage='plan '+env;
    const plan=plans.find((p:any)=>p.product_id===id&&p.name===name)??await api('/v1/billing/plans',{
      product_id:id,name,status:'ACTIVE',
      billing_cycles:[{frequency:{interval_unit:unit,interval_count:1},tenure_type:'REGULAR',sequence:1,total_cycles:0,
        pricing_scheme:{fixed_price:{currency_code:currency,value:price}}}],
      payment_preferences:{auto_bill_outstanding:false,payment_failure_threshold:1}
    },id+'-plan-'+index+'-v1');
    const detail=await api('/v1/billing/plans/'+encodeURIComponent(plan.id));
    if(detail.product_id!==id||!matches(detail,item))throw Error('terms');
    ids[env]=detail.id;
  }
  stage='notifications';
  const hooks=(await api('/v1/notifications/webhooks')).webhooks;
  const hook=hooks.find((h:any)=>h.url===callback)??await api('/v1/notifications/webhooks',{url:callback,event_types:events.map(name=>({name}))},'gs-paypal-hook-1');
  const saved=await api('/v1/notifications/webhooks/'+encodeURIComponent(hook.id));
  if(saved.url!==callback||!events.every(name=>saved.event_types.some((e:any)=>e.name===name)))throw Error('notification mismatch');
  return Response.json({ids,hook:saved.id});
 }catch(e){
  const message=e instanceof Error && /^PayPal HTTP/.test(e.message)?e.message:'unverified';
  return Response.json({stage,message,ids},{status:502});
 }
}
