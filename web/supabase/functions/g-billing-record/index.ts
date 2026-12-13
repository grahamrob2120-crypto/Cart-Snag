import {createClient} from 'npm:@supabase/supabase-js@2.118.0';
Deno.serve(async req=>{
 if(req.method!=='POST')return new Response(null,{status:405});
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(req.headers.get('x-billing-key')||''));
 if(Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('')!=='c1dd0e93d883a6ec4a4928fe0826aafae2d65cfca0fbf5fdbb62019f0df56d12')return new Response(null,{status:403});
 const {app,user,id,plan,interval,status,end,job,order,capture}=await req.json();
 if(app==='lead'){
  const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false}});
  const failure=()=>new Response(null,{status:409});
  if(!/^[a-f0-9-]{36}$/.test(user)||!/^[a-f0-9-]{36}$/.test(id))return failure();
  if(status==='create'){
    const {title,description,location,category,budget}=job;
    const row={id,customer_id:user,title,description,location,category,budget};
    const first=await db.from('lead_jobs').insert({...row,status:'open',fee:0});
    if(first.error){
      if(first.error.code!=='23505')return failure();
      const next=await db.from('lead_jobs').insert({...row,fee:2.99,status:'pending'});
      if(next.error&&next.error.code!=='23505')return failure();
    }
  }else if(status==='attach'||status==='publish'){
    if(!/^[A-Z0-9]+$/.test(order))return failure();
    let update=db.from('lead_jobs').update(status==='attach'?{order_id:order}:{capture_id:capture,status:'open'})
     .eq('id',id).eq('customer_id',user).eq('fee',2.99).eq('status','pending');
    update=status==='attach'?update.is('order_id',null):update.eq('order_id',order);
    const {error}=await update;
    if(error)return failure();
  }else if(status!=='read')return failure();
  const {data}=await db.from('lead_jobs').select('status,fee,order_id,capture_id').eq('id',id).eq('customer_id',user).single();
  return data?Response.json(data):failure();
 }

 if(!['meet','cart'].includes(app)||!(/^[a-f0-9-]{36}$/i.test(user)))return new Response(null,{status:400});
 if(status!=='lookup'&&(!/^I-[A-Z0-9]+$/.test(id)||!/^P-[A-Z0-9]+$/.test(plan)||!['pending','active','cancelled','expired','suspended'].includes(status)))return new Response(null,{status:400});
 const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false}});
 const table=app==='meet'?'dating_billing':'cart_snag_subscriptions';
 const reject=()=>new Response(null,{status:409});
 if(status==='lookup'){
   let query=db.from(table).select('paypal_subscription_id,status').eq('user_id',user);
   if(app==='cart')query=query.eq('environment','live');
   const {data,error}=await query.maybeSingle();
   return error?reject():Response.json({ok:true,existing:data});
 }
 if(status==='pending'){
   if(app==='meet'){
     const {data}=await db.from('dating_members').select('user_id').eq('user_id',user).maybeSingle();
     if(!data)return reject();
   }
   const {error}=await db.from(table).insert({user_id:user,paypal_subscription_id:id,status,...(app==='cart'?{environment:'live',paypal_plan_id:plan,billing_interval:interval}:{monthly_price_cents:999,currency:'CAD'})});
   if(error&&error.code!=='23505')return reject();
 }
 const {data:row}=await db.from(table).select('*').eq('user_id',user).eq('paypal_subscription_id',id).maybeSingle();
 if(!row||(app==='cart'&&(row.paypal_plan_id!==plan||row.environment!=='live'||row.billing_interval!==interval)))return reject();
 if(status==='pending')return row.status==='pending'?Response.json({ok:true}):reject();
 if(status==='active'&&(!Number.isFinite(Date.parse(end))||Date.parse(end)<=Date.now()||Date.parse(end)>Date.now()+(interval==='annual'?368:33)*86400000))return reject();
 if(['cancelled','expired'].includes(row.status)&&status==='active')return reject();
 const {data:saved}=await db.from(table).update({status,updated_at:new Date().toISOString(),...(app==='cart'&&status==='active'?{current_period_end:end}:{})})
   .eq('user_id',user).eq('paypal_subscription_id',id).eq('updated_at',row.updated_at).select('user_id').maybeSingle();
 if(!saved)return reject();
 if(app==='meet'&&status!=='cancelled'){
   const {data}=await db.from('dating_members').update({paid_until:status==='active'?end:null}).eq('user_id',user).select('user_id').maybeSingle();
   if(!data)return reject();
 }
 return Response.json({ok:true});
});
