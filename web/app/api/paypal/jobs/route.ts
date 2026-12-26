import {merchant} from '../../../../lib/g-billing';
export const maxDuration=60;
const legacy='https://grahamrob2120-crypto.github.io';
const current='https://lead.g-software.ca';
function cors(request:Request){
 const origin=request.headers.get('origin')===legacy?legacy:current;
return {Vary:'Origin','Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'OPTIONS,POST','Cache-Control':'no-store'};
}
export function OPTIONS(request:Request){return new Response(null,{status:204,headers:cors(request)})}
export async function POST(request:Request){
 const headers=cors(request);
 const reply=(data:object,status=200)=>Response.json(data,{status,headers});
 const auth=request.headers.get('authorization');
 if(!auth?.startsWith('Bearer '))return reply({error:'Sign in first'},401);
 const base='https://cymrqyxknfocewznwpcn.supabase.co';
 const anon=process.env.SUPABASE_ANON_KEY,bridge=process.env.G_BILLING_BRIDGE;
 if(!anon||!bridge)return reply({error:'Posting unavailable'},503);
 try{
  const identity=await fetch(base+'/auth/v1/user',{headers:{apikey:anon,Authorization:auth},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)});
  if(!identity.ok)return reply({error:'Sign in again'},401);
  const user=(await identity.json()).id;
  const {action,id,job}=await request.json();
  if(!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(id)||!['create','capture'].includes(action))return reply({error:'Invalid request'},400);
  if(action==='create'&&(!job||[job.title,job.description,job.category,job.location].some(x=>typeof x!=='string'||!x.trim())||
    job.title.length>140||job.location.length>140||job.description.length>4000||job.category.length>48||
    (job.budget!==null&&(!Number.isFinite(job.budget)||job.budget<0||job.budget>=1e10))))return reply({error:'Check job details and budget'},400);
  async function store(status:string,order?:string,capture?:string){
   const r=await fetch(base+'/functions/v1/g-billing-record',{method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),
    headers:{apikey:anon!,Authorization:'Bearer '+anon,'x-billing-key':bridge!,'Content-Type':'application/json'},
    body:JSON.stringify({app:'lead',status,user,id,job,order,capture})});
   if(!r.ok)throw Error('storage');
   return r.json();
  }
  const row=await store(action==='create'?'create':'read');
  if(row.status==='open')return reply({published:true,fee:row.fee});
  if(row.status!=='pending'||Number(row.fee)!==2.99)throw Error('invalid fee');
  const api=await merchant();
  const root='/v2/checkout/orders';
  if(action==='create'){
   const back=(request.headers.get('origin')===legacy?legacy+'/Lead-pro/':current+'/')+'?job='+id;
   const o=row.order_id?await api(root+'/'+row.order_id):await api(root,{intent:'CAPTURE',
    purchase_units:[{reference_id:id,custom_id:id,description:'Lead Pro – one job post',amount:{currency_code:'CAD',value:'2.99'}}],
    payment_source:{paypal:{experience_context:{user_action:'PAY_NOW',shipping_preference:'NO_SHIPPING',return_url:back,cancel_url:back+'&cancel=1'}}}},id);
   const url=new URL(o.links.find((x:any)=>['approve','payer-action'].includes(x.rel)).href);
   if(url.origin!=='https://www.paypal.com'||!o.id)throw Error('approval');
   if(!row.order_id&&(await store('attach',o.id)).order_id!==o.id)throw Error('order mismatch');
   return reply({approve:url.href});
  }
  if(!row.order_id)throw Error('order');
  const path=root+'/'+row.order_id;
  const verify=(o:any)=>{
   const u=o.purchase_units?.[0];
   if(o.id!==row.order_id||o.purchase_units?.length!==1||u.reference_id!==id||u.custom_id!==id||u.amount?.value!=='2.99'||u.amount.currency_code!=='CAD')throw Error('terms');
   return u;
  };
  let o=await api(path);
  verify(o);
  if(o.status==='APPROVED'){await api(path+'/capture',{},'lp-'+row.order_id);o=await api(path)}
  const captures=verify(o).payments?.captures;
  const cap=captures?.[0];
  if(o.status!=='COMPLETED'||captures?.length!==1||cap.status!=='COMPLETED'||cap.amount?.currency_code!=='CAD'||cap.amount.value!=='2.99'||!cap.id)throw Error('capture');
  const saved=await store('publish',o.id,cap.id);
  if(saved.status!=='open'||saved.capture_id!==cap.id)throw Error('publish');
  return reply({published:true,fee:2.99});
 }catch{return reply({error:'Could not confirm publication. If you approved PayPal, refresh this page to check again before paying.'},503)}
}
