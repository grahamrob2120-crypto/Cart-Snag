import {createClient} from 'npm:@supabase/supabase-js@2.118.0';
import {area,staples,searchFlyers} from './flyers.mjs';
const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false}});
Deno.serve(async req=>{
 if(req.method!=='POST')return new Response(null,{status:405});
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(req.headers.get('x-feed-key')||''));
 if(Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('')!=='30b114d1adb58147e02254ba2b62bac7fea5a864341a42c9f5f1fe9094532f61')return new Response(null,{status:403});
 const {country,code,q='',group='all',summary=true}=await req.json();
 if(!code||area(country,code)!==code||typeof q!=='string'||q.length>80||!['all','grocery','household',...Object.keys(staples)].includes(group))return new Response(null,{status:400});
 const now=new Date().toISOString();
 const source='flyer:'+country+':'+code;
 let rows:any[]=[];
 const catalogTask=(async()=>{
   if(summary||group!=='all'||!q||country!=='CA')return [];
   const words=q.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).slice(0,8);
   if(!words.length)return [];
   let filter=db.from('cart_snag_catalog_links').select('url,name').gte('checked_at',new Date(Date.now()-30*86400000).toISOString());
   for(const w of words)filter=filter.ilike('name','%'+w+'%');
   const {data}=await filter.order('name').limit(80);
   return data||[];
 })();
 const wide=group==='grocery'||group==='household';
 if(['flyer:CA:S4P3Y2','flyer:US:10001'].includes(source)){
   const {data,error}=await db.from('cart_snag_offers').select('id,product_name,food_group,retailer,price_minor,unit_quantity,unit_label,store_location,country,currency,verified_at,expires_at,source_url,availability')
    .eq('source_key',source).eq('availability','verified').gt('expires_at',now).lte('verified_at',now).gte('verified_at',new Date(Date.now()-86400000).toISOString());
   if(error)return new Response(null,{status:503});
   rows=(data||[]).filter(o=>(group==='all'||o.food_group===group)&&o.product_name.toLowerCase().includes(q.toLowerCase()));
 }
 if(q||!rows.length){
   const terms=q?[q]:wide?(group==='grocery'?['coffee','peanut butter','soup','juice','chips']:['laundry detergent','toilet paper','shampoo','diapers','dog food']):group==='all'?Object.values(staples):[staples[group]];
   const results=await Promise.allSettled(terms.map(term=>searchFlyers(country,code,term,group,fetch,!summary&&(wide||!!q))));
   if(!rows.length&&results.every(r=>r.status==='rejected')&&!(await catalogTask).length)return new Response(null,{status:503});
   for(const r of results)if(r.status==='fulfilled')rows.push(...r.value);
 }
 const unique=new Map();
 for(const r of rows)unique.set([r.retailer,r.product_name.toLowerCase(),r.price_minor,r.unit_label].join('|'),r);
 rows=[...unique.values()];
 const counts=Object.fromEntries(Object.keys(staples).map(k=>[k,rows.filter(r=>r.food_group===k).length]));
 return Response.json(summary?{counts,total:rows.length,checked:rows.map(r=>r.verified_at).sort().at(-1)||null}:{catalog:await catalogTask,offers:rows.sort((a,b)=>a.price_minor-b.price_minor).slice(0,500)},{headers:{'Cache-Control':'no-store'}});
});
