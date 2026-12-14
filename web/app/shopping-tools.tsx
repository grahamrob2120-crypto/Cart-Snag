'use client';
import {useEffect,useState} from 'react';
import {getAuthClient} from '../lib/auth-client';

type Product={id:number;product_name:string;price_minor:number;expires_at?:string};
type Receipt={id:string;store_name:string;food_total:number|null;total:number;savings:number;purchased_at:string};
type Watch={id:string;term:string};
const input='rounded-lg border border-slate-400 bg-white p-2 w-full';
const button='rounded-lg bg-[#09266c] px-4 py-2 font-bold text-white disabled:opacity-50';
const today=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10)};
export default function ShoppingTools({owner,country,items,offers,query}:{owner:string;country:string;items:Product[];offers:Product[];query:string}){
 const [people,P]=useState(2),[budget,B]=useState(25),[yieldMap,Y]=useState<Record<number,number>>({}),[coupon,C]=useState<Record<number,number>>({});
 const [rows,R]=useState<Receipt[]>([]),[watches,W]=useState<Watch[]>([]),[msg,M]=useState(''),[pending,D]=useState(false),[revision,refresh]=useState(0);
 const [year,setYear]=useState(()=>today().slice(0,4));
 const [loaded,setLoaded]=useState(false);
 const [now,N]=useState(Date.now);
 const money=(n:number)=>(country==='CA'?'CAD ':'USD ')+(n/100).toFixed(2);
 useEffect(()=>{const timer=setInterval(()=>N(Date.now()),15000);return()=>clearInterval(timer)},[]);
 useEffect(()=>{
  let valid=true;
  setLoaded(false);R([]);
  (async()=>{
   const {client}=await getAuthClient();
   const all:Receipt[]=[];
   while(valid){
    const {data,error,count}=await client.from('receipts').select('id,store_name,total,food_total,savings,purchased_at',{count:'exact'}).eq('user_id',owner).eq('country_code',country).gte('purchased_at',year+'-01-01').lte('purchased_at',year+'-12-31').order('purchased_at',{ascending:false}).order('id').range(all.length,all.length+249);
    if(!valid)return;
    if(error||!data||count===null||(!data.length&&all.length<count))throw Error();
    all.push(...data);
    if(all.length>=count)break;
   }
   if(!valid)return;
   R(all);setLoaded(true);
   const terms=await client.from('saved_searches').select('id,term').eq('user_id',owner).eq('country_code',country).limit(100);
   if(valid&&terms.data)W(terms.data);
  })().catch(()=>{if(valid)M('Account history unavailable. Try again later.')});
  return()=>{valid=false};
 },[owner,country,revision,year]);
 async function save(kind:'receipt'|'watch'|'remove',form?:HTMLFormElement,id?:string){
  if(pending)return;D(true);M('');
  try{
   const {client}=await getAuthClient();
   const base={user_id:owner,country_code:country};
   if(kind==='receipt'&&form){
    const data=new FormData(form);
    const store_name=String(data.get('store')).trim(),total=Number(data.get('total')),savings=Number(data.get('savings')),purchased_at=String(data.get('date'));
    if(!store_name||!purchased_at||purchased_at>today()||![total,savings].every(x=>Number.isFinite(x)&&x>=0&&x<1000000))throw Error();
    const nonFood=Number(data.get('other'));
    if(!Number.isFinite(nonFood)||nonFood<0||nonFood>total){M('Non-food spending cannot exceed the receipt total.');return}
    const food_total=(Math.round(total*100)-Math.round(nonFood*100))/100;
    const {error}=await client.from('receipts').insert({...base,store_name,total,food_total,savings,purchased_at});
    if(error)throw error;form.reset();setLoaded(false);setYear(purchased_at.slice(0,4));M('Receipt saved. '+money(Math.round(food_total*100))+' counted toward food.');
   }else if(kind==='watch'){
    const term=query.trim();
    if(term.length<2||term.length>100||watches.some(w=>w.term.toLowerCase()===term.toLowerCase())){M('Enter a new search of 2–100 characters.');return}
    const {error}=await client.from('saved_searches').insert({...base,term});if(error)throw error;M('Search saved.');
   }else if(kind==='remove'&&id){
    const {error}=await client.from('saved_searches').delete().eq('id',id).eq('user_id',owner);if(error)throw error;
   }
   refresh(v=>v+1);
  }catch{M('Could not save. Check your account and try again.')}finally{D(false)}
 }
 const months=Array<number>(12).fill(0);
 let unknown=0;
 for(const r of rows){
   if(r.food_total==null){unknown++;continue}
   months[Number(r.purchased_at.slice(5,7))-1]+=Math.round(r.food_total*100);
 }
 const annual=months.reduce((a,b)=>a+b,0);
 const lines=items.map(item=>{
  const count=Math.ceil(people/(yieldMap[item.id]??1));
  const discount=Math.round((coupon[item.id]??0)*100);
  const cost=count*item.price_minor-discount;
  const valid=Date.parse(item.expires_at??'')>now&&Number.isInteger(yieldMap[item.id]??1)&&(yieldMap[item.id]??1)>0&&discount>=0&&discount<=item.price_minor&&Number.isSafeInteger(cost);
  return {...item,count,cost,valid};
 });
 const total=lines.reduce((sum,x)=>sum+x.cost,0);
 const remaining=Math.round(budget*100)-total;
 const matches=watches.filter(w=>offers.some(o=>Date.parse(o.expires_at??'')>now&&o.product_name.toLowerCase().includes(w.term.toLowerCase())));
 return <section className="mt-5 space-y-5 rounded-xl bg-white p-5 text-[#07194c]">
 <h3 className="text-xl font-black">Portion Machine</h3>
 <p>Use your saved groceries. Enter servings per package and any eligible coupon value once per item. Confirm discounts at the store.</p>
 <div className="grid gap-3 sm:grid-cols-2"><label>Budget ({country==='CA'?'CAD':'USD'})<input className={input} type="number" min="0.01" step="0.01" value={budget||''} onChange={e=>B(Number(e.target.value))}/></label><label>People<input className={input} type="number" min="1" max="100" value={people||''} onChange={e=>P(Number(e.target.value))}/></label></div>
 {lines.map(x=><div key={x.id} className="grid gap-2 border-t pt-3 sm:grid-cols-3"><strong>{x.product_name}<br/>{x.valid&&people>0?x.count+' packs · '+money(x.cost):'Refresh price or check inputs'}</strong>
 <label>Servings per pack<input className={input} type="number" min="1" value={yieldMap[x.id]??1} onChange={e=>Y({...yieldMap,[x.id]:Number(e.target.value)})}/></label>
 <label>Coupon<input className={input} type="number" min="0" step="0.01" value={coupon[x.id]??''} onChange={e=>C({...coupon,[x.id]:Number(e.target.value)})}/></label></div>)}
 <p role="status" className="font-bold">{!items.length?'Add a verified offer to your shopping list to begin.':people>0&&people<=100&&Number.isInteger(people)&&budget>0&&Number.isSafeInteger(remaining)&&lines.every(x=>x.valid)?money(total)+' estimated · '+money(Math.abs(remaining))+(remaining>=0?' left':' over budget'):'Check your inputs and replace expired items.'}</p>
 <h3 className="text-xl font-black">Saved searches</h3>
 <p>Matches appear here when you search current offers.</p>
 <button className={button} disabled={pending||!query.trim()} onClick={()=>void save('watch')}>Watch current search</button>
 {matches.length>0&&<p role="status">Current matches · {matches.map(w=>w.term).join(', ')}</p>}
 {watches.map(w=><div key={w.id}>{w.term} <button disabled={pending} className="underline" onClick={()=>void save('remove',undefined,w.id)}>Remove</button></div>)}
 <div id="receipts" className="scroll-mt-4 rounded-xl bg-[#061e60] p-5 text-white">
 <h3 className="text-2xl font-black text-yellow-300">What did food cost you this year?</h3>
 <p className="my-3">Save every grocery receipt, even the small trips. Your food total adds up month by month. Only purchases you record here count.</p>
 <label>Calendar year <select className="rounded bg-white p-2 text-blue-950" value={year} onChange={e=>{setLoaded(false);setYear(e.target.value);M('')}}>{Array.from({length:Number(today().slice(0,4))-1899},(_,i)=>Number(today().slice(0,4))-i).map(y=><option key={y}>{y}</option>)}</select></label>
 {loaded&&<><p className="mt-4 text-3xl font-black text-yellow-300">{money(annual)}</p>
 <p>Food spending · {year} · {rows.length-unknown} receipts counted</p>
 {unknown>0&&<p className="text-yellow-200">{unknown} older receipts excluded because their food amounts are unknown.</p>}
 <p className="mt-2">Total savings reported on all receipts · {money(rows.reduce((s,r)=>s+Math.round(r.savings*100),0))}</p>
 <details className="mt-3"><summary className="cursor-pointer font-bold">Monthly food spending</summary>{months.map((n,i)=><p key={i}>{new Date(Number(year),i,1).toLocaleString('en',{month:'long'})} · {money(n)}</p>)}</details></>}
 </div>
 <h4 className="text-lg font-bold">Add a receipt ({country==='CA'?'CAD':'USD'})</h4>
 <p>Enter what you actually paid after discounts. Include household items, fees and other non-food charges in the non-food amount. Savings are shown separately.</p>
 <form className="grid gap-3 sm:grid-cols-2" onSubmit={e=>{e.preventDefault();void save('receipt',e.currentTarget)}}>
 <label>Store<input className={input} name="store" required maxLength={120}/></label><label>Purchase date<input className={input} type="date" name="date" min="1900-01-01" max={today()} defaultValue={today()} required/></label>
 <label>Receipt total paid<input className={input} type="number" name="total" min="0" max="999999.99" step="0.01" required/></label><label>Non-food amount included in total<input className={input} type="number" name="other" min="0" step="0.01" defaultValue="0" required/></label><label>Receipt savings<input className={input} type="number" name="savings" min="0" max="999999.99" step="0.01" defaultValue="0" required/></label>
 <button className={button} disabled={pending}>Save receipt</button></form>
 <p role="status">{msg}</p>
 {loaded&&<details><summary>View {rows.length} receipts for {year}</summary>{rows.map(r=><p key={r.id}>{r.purchased_at} · {r.store_name} · Paid {money(Math.round(r.total*100))} · Food {r.food_total==null?'unknown':money(Math.round(r.food_total*100))}</p>)}</details>}
 </section>;
}
