import {merchant,record,events,catalog} from '../../../../lib/g-billing';
export const maxDuration=60;
export async function POST(request:Request){
 const reject=(status:number)=>new Response(null,{status});
 const headers:Record<string,string>={};
 for(const key of ['auth-algo','cert-url','transmission-id','transmission-sig','transmission-time']){
  const value=request.headers.get('paypal-'+key);
  if(!value||value.length>4096)return reject(401);
  headers[key.replaceAll('-','_')]=value;
 }
 const hook=process.env.G_PAYPAL_WEBHOOK_ID;
 if(!hook)return reject(503);
 try{
  const raw=await request.text();
  if(raw.length>100000)return reject(413);
  const event=JSON.parse(raw);
  const api=await merchant();
  const check=await api('/v1/notifications/verify-webhook-signature',{...headers,webhook_id:hook,webhook_event:event});
  if(check.verification_status!=='SUCCESS')return reject(401);
  const type=event.event_type;
  if(!events.includes(type))return reject(204);
  const r=event.resource;
  const id=type.startsWith('BILLING.')?r.id:r.billing_agreement_id;
  if(!id||!/^I-[A-Z0-9]+$/.test(id))return reject(204);
  const sub=await api('/v1/billing/subscriptions/'+id);
  const item=catalog.find(x=>process.env[x[0]]&&process.env[x[0]]===sub.plan_id);
  if(!item)return reject(204);
  if(sub.id!==id||!sub.custom_id)return reject(409);
  if(type==='PAYMENT.SALE.COMPLETED'){
    if(!/^[A-Z0-9]+$/.test(r.id))return reject(400);
    const sale=await api('/v1/payments/sale/'+r.id);
    const last=sub.billing_info?.last_payment;
    if(sale.state!=='completed'||sale.id!==r.id||sale.billing_agreement_id!==id||sale.amount?.currency!==item[2]||
      sale.amount.total!==item[3]||sub.status!=='ACTIVE'||last?.amount?.currency_code!==item[2]||last.amount.value!==item[3]||
      !Number.isFinite(Date.parse(last.time))||!Number.isFinite(Date.parse(sale.create_time))||
      Math.abs(Date.parse(last.time)-Date.parse(sale.create_time))>3600000)return reject(409);
    await record(item,sub.custom_id,id,'active',sub.billing_info.next_billing_time);
  }else{
    const status=type.startsWith('PAYMENT.')?'suspended':sub.status.toLowerCase();
    if(!['cancelled','expired','suspended'].includes(status))return reject(409);
    await record(item,sub.custom_id,id,status);
  }
  return reject(204);
 }catch{return reject(503)}
}
