const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const source=fs.readFileSync(__dirname+'/alerts.js','utf8').replace(/^import .*$/gm,'').replace(/^export /gm,'');
for(const OS of ['ios','android']){
 test(OS+' arrival dispatch checks membership, permission, sign-out and repeated events',async()=>{
  let task,allowed=true,paid=true;
  let config=JSON.stringify({user:'subscriber',country:'US',stores:[{identifier:'node1',name:'Kroger'}]});
  const sent=[];
  const query={select:()=>query,eq:()=>query,gt:()=>query,limit:()=>query,abortSignal:async()=>({data:paid?[{id:1}]:[]})};
  const db={auth:{getSession:async()=>({data:{session:{user:{id:'subscriber'}}}})},from:()=>query};
  vm.runInNewContext(source,{...require('./stores'),Platform:{OS},L:{GeofencingEventType:{Enter:1}},
   Vault:{getItemAsync:async()=>config,setItemAsync:async(k,v)=>{config=v}},
   T:{defineTask:(k,t)=>task=t},N:{setNotificationHandler:()=>{},getPermissionsAsync:async()=>({granted:allowed}),scheduleNotificationAsync:async n=>sent.push(n)},
   createClient:()=>db,setTimeout:()=>{},AbortController});
  const enter=()=>task({data:{region:{identifier:'node1'},eventType:1}});
  paid=false;await enter();assert.equal(sent.length,0);
  paid=true;allowed=false;await enter();assert.equal(sent.length,0);
  allowed=true;await Promise.all([enter(),enter()]);assert.equal(sent.length,1);
  assert.equal(sent[0].content.data.store,'node1');
  assert.equal(sent[0].trigger?.channelId,OS==='android'?'coupons':undefined);
  config=null;await enter();assert.equal(sent.length,1);
 });
}
