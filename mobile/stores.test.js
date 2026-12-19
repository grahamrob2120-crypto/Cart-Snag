const {test}=require('node:test');
const assert=require('node:assert/strict');
const {nearby,couponPage,eligible}=require('./stores');
test('separate US and Canada coupons and escape arbitrary retailer names',()=>{
 assert.equal(new URL(couponPage('Safeway','CA')).host,'www.safeway.ca');
 assert.equal(new URL(couponPage('Safeway','US')).host,'www.safeway.com');
 assert.equal(new URL(couponPage('A&B #1','CA')).searchParams.get('q'),'A&B #1 Canada grocery digital coupons in store');
});
test('entry only, suppress duplicates and GPS jitter',()=>{
 assert.ok(eligible({},true,1));
 assert.ok(!eligible({},false,1));
 assert.ok(!eligible({inside:true},true,1));
 assert.ok(!eligible({last:10},true,100));
 assert.ok(eligible({last:10},true,1800010));
});
test('nearest 20 valid distinct stores',()=>{
 const stores=Array.from({length:30},(_,id)=>({type:'node',id,lat:50+id/500,lon:-104,tags:{name:'Store'}}));
 const list=nearby([null,{},...stores.reverse(),stores.at(-1)],{latitude:50,longitude:-104});
 assert.equal(list.length,20);assert.equal(list[0].identifier,'node0');
});
