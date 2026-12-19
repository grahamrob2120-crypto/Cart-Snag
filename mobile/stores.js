function couponPage(name,market) {
 const chain=name.trim().toLowerCase().replace(/[^a-z0-9]/g,'');
 if(market==='CA'){
  if(/^(nofrills|realcanadiansuperstore|loblaws|maxi|provigo|shoppersdrugmart)$/.test(chain)) return 'https://www.pcoptimum.ca/offers';
  if(chain==='safeway')return 'https://www.safeway.ca/offers';
 }else if(market==='US'){
  if(chain==='kroger')return 'https://www.kroger.com/savings/cl/coupons/';
  if(chain.startsWith('publix'))return 'https://www.publix.com/savings/digital-coupons';
  if(chain==='safeway')return 'https://www.safeway.com/loyalty/coupons-deals';
  if(chain==='target')return 'https://www.target.com/c/top-deals/47-/target-circle/-/N-4xw74Zuj3xg';
 }
 return 'https://www.google.com/search?q='+encodeURIComponent(name+' '+(market==='CA'?'Canada':'USA')+' grocery digital coupons in store');
}
function distance(a,b){
 const rad=Math.PI/180;
 return 6371000*rad*Math.hypot(a.latitude-b.latitude,(a.longitude-b.longitude)*Math.cos(a.latitude*rad));
}
function nearby(elements,origin){
 const result=[];
 for(const item of elements){
  const p=item?.center||item;
  const name=item?.tags?.name;
  if(typeof name!=='string'||!name.trim()||!Number.isFinite(p.lat)||!Number.isFinite(p.lon)||Math.abs(p.lat)>90||Math.abs(p.lon)>180||!Number.isSafeInteger(item.id)||!['node','way','relation'].includes(item.type))continue;
  const location={identifier:item.type+item.id,name:name.trim().replace(/[\x00-\x1f\u202a-\u202e]/g,'').slice(0,70),latitude:p.lat,longitude:p.lon};
  if(distance(origin,location)<=12000)result.push(location);
 }
 const selected=[];
 for(const store of result.sort((a,b)=>distance(origin,a)-distance(origin,b))){
  if(!selected.some(s=>distance(s,store)<120&&s.name.toLowerCase()===store.name.toLowerCase()))selected.push(store);
  if(selected.length===20)break;
 }
 return selected;
}
function eligible(state,enter,now){
 return enter&&!state.inside&&(!state.last||now-state.last>=30*60000);
}
module.exports={nearby,couponPage,eligible};
