import {covered,feed} from '../../../../lib/area-feed';
import {catalog,merchant,matches,record} from '../../../../lib/g-billing';
export const maxDuration=60;
export async function POST(request:Request){
 const reply=(error:string,status:number)=>Response.json({error},{status});
 const body=await request.json().catch(()=>null);
 const meet=body?.app==='meet';
 if(meet?process.env.MEET_CHECKOUT_ENABLED!=='true':process.env.CART_SNAG_CHECKOUT_ENABLED !== 'true')return reply('Checkout is not yet available',503);
 if(!meet&&process.env.CART_SNAG_OFFERS_READY!=='true')return reply('Verified offers unavailable',503);
 if(!process.env.G_PAYPAL_WEBHOOK_ID||!process.env.G_BILLING_BRIDGE)return reply('Payment verification unavailable',503);
 const item=meet?catalog[3]:body?.country==='CA'&&body.interval==='annual'?catalog[1]:
   body?.interval==='monthly'?(body.country==='US'?catalog[2]:body.country==='CA'?catalog[0]:null):null;
 if(!item)return reply('Invalid membership',400);
 const plan=process.env[item[0]],anon=process.env.SUPABASE_ANON_KEY;
 if(!plan||!anon)return reply('Membership unavailable',503);
 const auth=request.headers.get('authorization');
 if(!auth?.startsWith('Bearer ')||auth.length>4096)return reply('Sign in first',401);
 try{
  const base='https://cymrqyxknfocewznwpcn.supabase.co';
  const options={headers:{apikey:anon,Authorization:auth},cache:'no-store' as const,redirect:'error' as const,signal:AbortSignal.timeout(10000)};
  const identity=await fetch(base+'/auth/v1/user',options);
  if(!identity.ok)return reply('Sign in again',401);
  const user=(await identity.json()).id;
  if(!/^[a-f0-9-]{36}$/i.test(user))return reply('Invalid identity',401);
  if(meet){
    const profile=await fetch(base+'/rest/v1/dating_members?select=user_id&user_id=eq.'+user,options);
    if(!profile.ok||!(await profile.json()).length)return reply('Create a Meet Market profile first',403);
  }
  if(!meet&&(typeof body.postal!=='string'||body.postal.length>14||!covered(await feed(body.country,body.postal))))return reply('Choose an area with current offers before subscribing.',409);
  const api=await merchant();
  const details=await api('/v1/billing/plans/'+encodeURIComponent(plan));
  if(details.id!==plan||details.product_id!==(meet?'GSOFTWARE-MEETMARKET':'GSOFTWARE-CARTSNAG')||!matches(details,item))return reply('Membership terms unavailable',503);
  const origin=meet?'https://grahamrob2120-crypto.github.io/Meet-market/':'https://cart-snag-preview.vercel.app/membership/';
  const existing=await record(item,user,'','lookup');
  if(existing&&(existing.status!=='pending'||!/^I-[A-Z0-9]+$/.test(existing.paypal_subscription_id)))return reply('An existing membership requires review',409);
  const requestId=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(user+':'+plan)))).map(n=>n.toString(16).padStart(2,'0')).join('').slice(0,36);
  const sub=existing?await api('/v1/billing/subscriptions/'+existing.paypal_subscription_id):await api('/v1/billing/subscriptions',{plan_id:plan,custom_id:user,
   application_context:{brand_name:item[1],user_action:'SUBSCRIBE_NOW',shipping_preference:'NO_SHIPPING',
     return_url:origin+(meet?'?payment=return':'return'),cancel_url:origin+(meet?'?payment=cancel':'cancel')}},requestId);
  if(existing&&(sub.custom_id!==user||sub.plan_id!==plan||sub.status!=='APPROVAL_PENDING'))return reply('Check your existing membership before retrying',409);
  const approval=new URL(sub.links.find((x:any)=>x.rel==='approve').href);
  if(approval.origin!=='https://www.paypal.com'||!/^I-[A-Z0-9]+$/.test(sub.id))return reply('Invalid approval',502);
  await record(item,user,sub.id,'pending');
  return Response.json({approveUrl:approval.href,url:approval.href},{headers:{'Cache-Control':'no-store'}});
 }catch{return reply('Cannot start a new subscription. Check for a pending membership before retrying.',503)}
}
