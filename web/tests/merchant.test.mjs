import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
import * as auth from '../lib/paypal-server.mjs';
function load(path,dep,env,fetch){
 const js=ts.transpileModule(readFileSync(new URL('../'+path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const exports={};
 new Function('require','exports','process','fetch',js)(()=>dep,exports,{env},fetch);
 return exports;
}
const env={G_PAYPAL_WEBHOOK_ID:'hook',MEET_PAYPAL_PLAN_ID:'P-TEST',PAYPAL_ENVIRONMENT:'live',G_BILLING_BRIDGE:'bridge',SUPABASE_ANON_KEY:'anon'};
const {catalog,matches}=load('lib/g-billing.ts',auth,env);
const now=new Date().toISOString();
const signed={'paypal-auth-algo':'test','paypal-cert-url':'test','paypal-transmission-id':'test','paypal-transmission-sig':'test','paypal-transmission-time':'test'};
for(const [label,signature,price,expected] of [['valid','SUCCESS','9.99',204],['wrong price','SUCCESS','1.19',409],['forged','FAILURE','9.99',401],['unsigned',null,'9.99',401]]){
 test('payment notification: '+label,async()=>{
  const writes=[];
  const merchant=async()=>async path=>{
    if(path.includes('verify-webhook'))return {verification_status:signature};
    if(path.includes('subscriptions/'))return {id:'I-ABC',custom_id:'member',plan_id:'P-TEST',status:'ACTIVE',billing_info:{last_payment:{amount:{currency_code:'CAD',value:'9.99'},time:now},next_billing_time:new Date(Date.now()+86400000).toISOString()}};
    return {id:'SALE1',billing_agreement_id:'I-ABC',state:'completed',amount:{currency:'CAD',total:price},create_time:now};
  };
  const {POST}=load('app/api/paypal/webhook/route.ts',{merchant,catalog,events:['PAYMENT.SALE.COMPLETED'],record:async(...args)=>writes.push(args)},env);
  const result=await POST(new Request('https://example.org',{method:'POST',headers:signature?signed:{},body:JSON.stringify({event_type:'PAYMENT.SALE.COMPLETED',resource:{id:'SALE1',billing_agreement_id:'I-ABC'}})}));
  assert.equal(result.status,expected);
  assert.equal(writes.length,expected===204?1:0);
  if(writes.length)assert.deepEqual(writes[0].slice(0,4),[catalog[3],'member','I-ABC','active']);
 });
}
test('reject unapproved setup charges and currency changes',()=>{
 for(const item of catalog){
  const [,,currency_code,value,interval_unit]=item;
  const plan={status:'ACTIVE',billing_cycles:[{tenure_type:'REGULAR',frequency:{interval_unit,interval_count:1},total_cycles:0,pricing_scheme:{fixed_price:{currency_code,value}}}]};
  assert.ok(matches(plan,item));
  assert.ok(!matches({...plan,payment_preferences:{setup_fee:{value:'1'}}},item));
  plan.billing_cycles[0].pricing_scheme.fixed_price.currency_code='EUR';
  assert.ok(!matches(plan,item));
 }
});
for(const scenario of ['free','paid','retry','wrong currency','wrong amount','wrong job','unapproved']){
 test('Lead Pro '+scenario,async()=>{
 const id='00000000-0000-4000-8000-000000000001';
 let writes=0,captures=0,apiCalls=0;
 const mock=async(url,init)=>{
  if(url.endsWith('/user'))return Response.json({id:'customer'});
  const input=JSON.parse(init.body);
  if(input.status==='publish'){writes++;return Response.json({status:'open',capture_id:'CAP'})}
  if(scenario==='free'||scenario==='retry')return Response.json({status:'open',fee:scenario==='free'?0:2.99});
  return Response.json({status:'pending',fee:2.99,order_id:'ORDER'});
 };
 const merchant=async()=>async path=>{
  apiCalls++;
  if(path.endsWith('/capture')){captures++;return {}}
  const amount={currency_code:scenario==='wrong currency'?'USD':'CAD',value:scenario==='wrong amount'?'1.99':'2.99'};
  return {id:'ORDER',status:captures?'COMPLETED':scenario==='unapproved'?'CREATED':'APPROVED',purchase_units:[{
    reference_id:scenario==='wrong job'?'different':id,custom_id:id,amount,payments:{captures:[{amount,status:'COMPLETED',id:'CAP'}]}
  }]};
 };
 const {POST}=load('app/api/paypal/jobs/route.ts',{merchant},env,mock);
 const result=await POST(new Request('https://example.org',{method:'POST',headers:{Authorization:'Bearer test'},body:JSON.stringify({id,action:scenario==='free'?'create':'capture',job:{title:'job',description:'desc',category:'Other',location:'Regina',budget:null}})}));
 assert.equal(result.status,['paid','free','retry'].includes(scenario)?200:503);
 assert.equal(writes,scenario==='paid'?1:0);
 assert.equal(captures,scenario==='paid'?1:0);
 if(['free','retry'].includes(scenario))assert.equal(apiCalls,0);
 });
}
