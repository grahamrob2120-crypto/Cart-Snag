import {createClient} from 'npm:@supabase/supabase-js@2.118.0';
import {searchFlyers,staples} from './flyers.mjs';
Deno.serve(async req=>{
 if(req.method!=='POST')return new Response(null,{status:405});
 const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false}});
 const results=[];
 for(const [country,code,tz] of [['CA','S4P3Y2','America/Regina'],['US','10001','America/New_York']]){
  const now=new Date(),hour=Number(new Intl.DateTimeFormat('en-US',{timeZone:tz,hour:'numeric',hourCycle:'h23'}).format(now));
  const slot=now.toISOString().slice(0,13);
  const source='flyer:'+country+':'+code;
  const {data:last}=await db.from('cart_snag_price_runs').select('*').eq('source',source).order('created_at',{ascending:false}).limit(1).maybeSingle();
  if(last?.status==='success'&&!last.missing_count&&![9,12,17].includes(hour)&&now.getTime()-Date.parse(last.created_at)<16*3600000)continue;
  const claim=await db.from('cart_snag_price_runs').insert({source,slot,status:'running'});
  if(claim.error){if(claim.error.code==='23505')continue;return Response.json({error:'Schedule unavailable'},{status:503})}
  const rows=new Map(),errors=[];
  const terms={...staples,beef:'beef',cheese:'cheese',potatoes:'potatoes',grapes:'grapes',rice:'rice',coffee:'coffee',snacks:'chips',frozen:'pizza',paper:'toilet paper',baby:'diapers',pets:'dog food',cleaning:'detergent',care:'shampoo',health:'toothpaste',kitchen:'foil',home:'batteries'};
  const values=Object.values(terms);
  for(let j=0;j<values.length;j+=3)await Promise.all(values.slice(j,j+3).map(async q=>{
   try{for(const item of await searchFlyers(country,code,q,"all",fetch,true))rows.set(item.source_url,item)}
   catch(e){errors.push(String(e).slice(0,80))}
  }));
  const offers=[...rows.values()].map(({id,...rest})=>rest);
  const missing=Object.keys(staples).filter(k=>!offers.some(o=>o.food_group===k)).length;
  let count=0;
  if(offers.length){
   const saved=await db.from('cart_snag_offers').upsert(offers,{onConflict:'source_url'});
   if(saved.error)errors.push(saved.error.message.slice(0,140));
   else {
    count=offers.length;
    // Earlier observations expire at their own deadline. A partial fetch cannot invalidate them.
   }
  }
  const entry={status:count?'success':'failed',offer_count:count,missing_count:missing+errors.length,error:errors[0]||null};
  await db.from('cart_snag_price_runs').update(entry).eq('source',source).eq('slot',slot);
  results.push({country,count,missing,errors:errors.length});
 }
 return Response.json({results});
});
