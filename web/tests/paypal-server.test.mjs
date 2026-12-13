import test from 'node:test';
import assert from 'node:assert/strict';
import {paypalToken} from '../lib/paypal-server.mjs';
for(const [mode,host] of [['live','api-m.paypal.com'],['sandbox','api-m.sandbox.paypal.com']]){
 test(mode+' OAuth restricts host and redirects',async()=>{
  assert.equal(await paypalToken(mode,'client','secret',async(url,init)=>{
    assert.equal(url,'https://'+host+'/v1/oauth2/token');
    assert.equal(init.redirect,'error');
    assert.equal(init.headers.Authorization,'Basic '+btoa('client:secret'));
    return Response.json({access_token:'test',token_type:'Bearer'});
  }),'test');
 });
}
test('reject invalid configuration without network requests',async()=>{
 let n=0;
 for(const args of [['other','a','b'],['live','a',' '],['live','','b']])
   await assert.rejects(paypalToken(...args,()=>n++));
 assert.equal(n,0);
});
test('reject malformed, denied and empty responses without leaking details',async()=>{
 for(const response of [Response.json({access_token:'bad'}),Response.json({error:'private'},{status:401}),Response.json({})])
  await assert.rejects(paypalToken('live','client','secret',async()=>response),/^(Error: )?(PayPal OAuth HTTP 401|Invalid OAuth result)$/);
});
