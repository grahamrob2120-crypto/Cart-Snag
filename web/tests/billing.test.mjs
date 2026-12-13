import {test} from 'node:test';
import assert from 'node:assert/strict';
import {availablePlans} from '../lib/billing.ts';
const env = {CART_SNAG_CHECKOUT_ENABLED:'true', PAYPAL_ENVIRONMENT:'live',
 SUPABASE_URL:'url', SUPABASE_ANON_KEY:'anon', G_BILLING_BRIDGE:'server',G_PAYPAL_WEBHOOK_ID:'hook',CART_SNAG_OFFERS_READY:'true',
 PAYPAL_CLIENT_ID:'client', PAYPAL_CLIENT_SECRET:'secret', PUBLIC_APP_ORIGIN:'https://example.org'};
test('each recurring plan can be enabled independently',()=>{
 for(const [key,plan] of [['CA','CA'],['CA_ANNUAL','CAAnnual'],['US','US']]){
  const result=availablePlans({...env,['PAYPAL_PLAN_ID_'+key]:'plan'});
  assert.deepEqual(Object.keys(result).filter(k=>result[k]),[plan]);
 }
});
test('missing prerequisites and sandbox prevent public checkout',()=>{
 for(const key of Object.keys(env)){
  assert.equal(availablePlans({...env,PAYPAL_PLAN_ID_CA:'plan',[key]:key==='PAYPAL_ENVIRONMENT'?'sandbox':' '}).CA,false);
 }
});
