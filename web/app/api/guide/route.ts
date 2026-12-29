import {merchant} from '../../../lib/g-billing';
import {createDecipheriv,createHash,randomBytes} from 'node:crypto';
import asset from './asset.json';
export const dynamic='force-dynamic';
export const maxDuration=60;
const sku='G-CONSTRUCTION-01',amount={value:'45.87',currency_code:'CAD'},title='Construction Business Startup Guide';
const allowed=['https://g-software.ca','https://cart.g-software.ca'];
const headers={'Cache-Control':'private, no-store','Referrer-Policy':'same-origin','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; img-src https://g-software.ca; frame-ancestors 'none'; base-uri 'none'"};
function pdf(){
 const data=Buffer.from(asset,'base64'),key=Buffer.from(process.env.G_CONSTRUCTION_KEY||'','hex');
 const dec=createDecipheriv('aes-256-gcm',key,data.subarray(0,12));
 dec.setAuthTag(data.subarray(-16));
 const file=Buffer.concat([dec.update(data.subarray(12,-16)),dec.final()]);
 if(createHash('sha256').update(file).digest('hex')!=='3fe3680967b6ba1838112033801baa5ff56670caacaeaba2c16dbb338a079427')throw Error('asset');
 return file;
}
function page(content:string,status=200){
 return new Response(`<!doctype html><html lang="en-CA"><meta charset=utf-8><meta name=viewport content="width=device-width, initial-scale=1"><title>${title} | G Hub</title><meta property="og:title" content="From gravel base to finished concrete | G Hub"><meta property="og:description" content="Price a patio step by step. 24 pages and six fillable worksheets for owner-operators. CAD $45.87."><meta property="og:image" content="https://g-software.ca/gold.jpg"><style>*{box-sizing:border-box}body{margin:auto;background:#102022;color:#fcf9ee;font:18px/1.55 system-ui;max-width:800px;padding:5vh 6vw}a,strong{color:#ffc854}a{text-decoration:none}h1{font-size:clamp(36px,6vw,64px);letter-spacing:-.045em;line-height:1.04}article{background:#faf7ed;color:#17272a;padding:22px;margin:26px 0;border-left:6px solid #ffc854}button,.buy{display:inline-block;padding:16px 22px;font:700 18px system-ui;background:#ffc854;color:#102022;border:0;border-radius:6px;cursor:pointer}small{display:block;margin-top:18px;color:#ccd5d2}</style><main><a href="https://g-software.ca/">G HUB &nbsp; / &nbsp; G SOFTWARE DEVELOPMENTS</a><h1>${title}</h1>${content}</main></html>`,{status,headers:{...headers,'Content-Type':'text/html; charset=utf-8'}})
}
const home='<p><a href="?">Return to the guide</a></p>';
function ref(session:string){return sku+'-'+createHash('sha256').update(session).digest('hex')}
const affiliateId=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
function checkoutRef(req:Request,session:string){
 const code=(req.headers.get('cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('__Host-hubref='))?.slice('__Host-hubref='.length)||'';
 return ref(session)+(affiliateId.test(code)?'.'+code:'');
}
function boundRef(value:unknown,session:string){
 if(typeof value!=='string')return false;
 const prefix=ref(session);
 return value===prefix||(value.startsWith(prefix+'.')&&affiliateId.test(value.slice(prefix.length+1)));
}
async function recordReferral(customId:string,id:string,captureId:string){
 const code=customId.split('.')[1];
 if(!code||!affiliateId.test(code))return;
 for(let attempt=0;attempt<2;attempt++){
  try{
   const r=await fetch('https://cymrqyxknfocewznwpcn.supabase.co/rest/v1/rpc/hub_confirm_guide_sale',{
    method:'POST',cache:'no-store',signal:AbortSignal.timeout(2500),
    headers:{'Content-Type':'application/json',apikey:'sb_publishable_DyjUfhmrSzg3nGe06OV8Rw_lwmHV4hA'},
    body:JSON.stringify({p_key:process.env.GUIDE_SALE_WRITE,p_code:code,p_order:id,p_capture:captureId})
   });
   if(r.ok)return;
  }catch{ /* Retry the same unique capture without repeating payment. */ }
 }
 console.error('Guide referral requires merchant reconciliation',id);
}
function price(a:any){return a?.currency_code===amount.currency_code&&a?.value===amount.value}
function sessionFor(req:Request,id:string){return (req.headers.get('cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('__Host-guide'+id+'='))?.split('=')[1]||''}
export async function POST(req:Request){
 const origin=req.headers.get('origin')||'';
 if(!allowed.includes(origin))return page('Open checkout from G Hub.',403);
 const url=new URL(req.url);
 const path=origin==='https://g-software.ca'?'/construction-guide':'/api/guide';
 if(url.searchParams.has('finish'))return finish(req,true);
 try{
  pdf();
  const session=randomBytes(24).toString('hex');
  const api=await merchant();
  const order=await api('/v2/checkout/orders',{intent:'CAPTURE',purchase_units:[{reference_id:sku,custom_id:checkoutRef(req,session),description:title,amount}],payment_source:{paypal:{experience_context:{shipping_preference:'NO_SHIPPING',user_action:'PAY_NOW',return_url:origin+path+'?approved=1',cancel_url:origin+path+'?cancelled=1'}}}},session.slice(0,32));
  const link=new URL(order.links.find((l:any)=>['payer-action','approve'].includes(l.rel)).href);
  if(link.origin!=='https://www.paypal.com'||!valid(order.id))throw Error('approval');
  return new Response(null,{status:303,headers:{...headers,Location:link.href,'Set-Cookie':'__Host-guide'+order.id+'='+session+'; Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age=86400'}})
 }catch{return page('Checkout is temporarily unavailable. No order was captured.'+home,503)}
}
function valid(id:string){return /^[A-Z0-9]{10,32}$/.test(id)}
async function finish(req:Request,capture:boolean){
 const id=new URL(req.url).searchParams.get('token')||'',session=sessionFor(req,id);
 if(!valid(id)||!/^[a-f0-9]{48}$/.test(session))return page('Open the payment return in the original checkout browser. No download was released.',403);
 const retry='<form method="post" action="?finish=1&amp;token='+id+'"><button>Check payment and unlock PDF</button></form>';
 try{
  const file=pdf(),api=await merchant(),path='/v2/checkout/orders/'+id;
  let order=await api(path);
  const matches=(o:any)=>o?.id===id&&o.intent==='CAPTURE'&&o.purchase_units?.length===1&&o.purchase_units[0].reference_id===sku&&boundRef(o.purchase_units[0].custom_id,session)&&price(o.purchase_units[0].amount);
  if(!matches(order))return page('Order mismatch. Download blocked.',403);
  if(capture&&order.status==='APPROVED'){
   await api(path+'/capture',{},'guide-'+id);
   order=await api(path);
  }
  const caps=order?.purchase_units?.[0]?.payments?.captures;
  if(!matches(order)||order.status!=='COMPLETED'||caps?.length!==1||caps[0].status!=='COMPLETED'||!caps[0].id||!price(caps[0].amount))return page('<p>Payment has not been confirmed. Check again before placing another order.</p>'+retry,409);
  await recordReferral(order.purchase_units[0].custom_id,id,caps[0].id);
  if(capture)return page('<strong>Payment confirmed · CAD $45.87</strong><p>Your download is ready. Save a copy now. You can download again in this browser for 24 hours from checkout.</p><a class="buy" href="?download=1&amp;token='+id+'">Download the 24-page PDF</a>');
  return new Response(new Uint8Array(file),{headers:{...headers,'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="Construction-Business-Startup-Guide.pdf"'}})
 }catch{return page('<p>Verification was interrupted. Retry this order before paying again.</p>'+retry,503)}
}
export async function GET(req:Request){
 const q=new URL(req.url).searchParams;
 if(q.has('download'))return finish(req,false);
 if(q.has('approved')){
 const id=q.get('token')||'';
 if(!valid(id)||!sessionFor(req,id))return page('Please return in the same browser you used for checkout.',403);
 const nonce=randomBytes(16).toString('hex');
 const response=page('<p>Confirming your PayPal payment…</p><form method="post" action="?finish=1&amp;token='+id+'"><button>Confirm payment and get PDF</button></form><script nonce="'+nonce+'">document.forms[0].submit()</script>');
 response.headers.set('Content-Security-Policy',headers['Content-Security-Policy']+"; script-src 'nonce-"+nonce+"'");
 return response;
 }
 return page((q.has('cancelled')?'<p>Checkout cancelled.</p>':'')+'<strong>FROM GRAVEL BASE TO FINISHED CONCRETE</strong><p>Follow a 10 × 6 metre patio job from your first equipment decision to the final invoice. Use six fillable worksheets to price labour, organize the pour and compare your bid with actual costs.</p><article><b>Inside the guide &nbsp; / &nbsp; Page 6</b><p>What does a loader hour cost?</p>At 600 productive hours a year, $9,000 in fixed costs adds $15 per hour. Add $24 for fuel and wear and the loader costs $39 an hour. Cut annual work to 300 hours and that same machine costs $54 an hour, before operator pay.</article><form method="post"><button>Buy with PayPal · $45.87 CAD</button></form><small>One payment · 24-page PDF · Instant download after confirmed payment. Return here from PayPal in the same browser. Example prices are illustrative.</small>')
}
