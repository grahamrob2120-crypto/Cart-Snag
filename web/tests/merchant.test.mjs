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
