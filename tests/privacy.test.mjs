import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const source=readFileSync(new URL('../app.js',import.meta.url),'utf8');
const tick=()=>new Promise(resolve=>setImmediate(resolve));

async function setup(){
  const nodes={}, listeners=[];
  function element(){
    return { style:{},children:[], classList:{toggle(){},add(){},remove(){}},
      append(...items){this.children.push(...items)},replaceChildren(){this.children=[]},
      addEventListener(name,fn){this[name]=fn},reset(){this.cleared=true},
      querySelector(){return {}},files:[] };
  }
  const get=id=>nodes[id]??=element();
  get('receiptYear').value=String(new Date().getFullYear());
  const inserts=[];
  let finishUpload;
  const upload=new Promise(resolve=>{finishUpload=resolve});
  let fail=false;
  const db={
    auth:{onAuthStateChange(fn){listeners.push(fn)},getUser:async()=>({data:{user:{id:'a'}}})},
    storage:{from:()=>({upload:()=>upload,remove:async()=>({})})},
    from:()=>({select(){return this},eq(){return this},order(){return this},
      limit:async()=>fail?{error:{message:'offline'}}:
        {data:[{store_name:'Private',term:'Private',purchased_at:get('receiptYear').value+'-01-01',total:10,savings:1}]},
      insert:async row=>{inserts.push(row);return {}}
    })
  };
  const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
  const rows=await new AsyncFunction('supabase','document','crypto',
    source.replace(/^import .*\nconst supabase = .*\n/,'')+'\nreturn ()=>receiptRows.length;'
  )(db,{getElementById:get,createElement:element},{randomUUID:()=> 'uuid'});
  await tick();
  assert.equal(rows(),1);
  return {get,rows,inserts,finishUpload,switchTo(target){
    fail=true;
    if(target==='country'){get('country').value='US';get('country').change()}
    else for(const fn of listeners)fn('SIGNED_IN',{user:{id:'b'}});
  }};
}
for(const target of ['account','country']){
  test(target+' switch clears rendered records and export cache even if refresh fails',async()=>{
    const {get,rows,switchTo}=await setup();
    switchTo(target);
    for(const phase of ['immediate','offline']){
      assert.equal(rows(),0,phase);
      assert.equal(get('count').textContent,'0');
      for(const id of ['receiptList','watchList'])assert.equal(get(id).children.length,0);
      await tick();
    }
    if(target==='account')assert.ok(get('receiptForm').cleared&&get('watchForm').cleared);
  });
  test(target+' switch during upload cannot reassign receipt',async()=>{
    const {get,inserts,finishUpload,switchTo}=await setup();
    get('store').value='Private';
    get('total').value='10';
    get('savings').value='1';
    get('receiptImage').files=[{size:100,type:'image/jpeg'}];
    const pending=get('receiptForm').submit({preventDefault(){}});
    switchTo(target);
    finishUpload({});
    await pending;
    assert.deepEqual(inserts,[]);
  });
}
