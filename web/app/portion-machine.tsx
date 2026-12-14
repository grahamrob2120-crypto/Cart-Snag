'use client';
import {useState,useEffect} from 'react';
import {foods,plan,type Row} from './meal-plan';
type Offer={id:number;product_name:string;price_minor:number;expires_at?:string;currency:string};
const field='mt-1 block w-full min-w-0 rounded-lg border border-slate-400 bg-white p-2 text-base text-[#061945]';
export default function PortionMachine({items,country}:{items:Offer[];country:string}){
 const currency=country==='CA'?'CAD':'USD';
 const [budget,B]=useState(''),[people,P]=useState('2'),[rows,R]=useState<Row[]>([]);
 const [show,S]=useState(false),[now,N]=useState(0);
 useEffect(()=>{const t=setInterval(()=>N(Date.now()),15000);return()=>clearInterval(t)},[]);
 const money=(n:number)=>currency+' '+(n/100).toFixed(2);
 function change(i:number,part:Partial<Row>){S(false);R(rows.map((r,j)=>i===j?{...r,...part}:r))}
 function toggle(name:string){
  S(false);
  R(rows.some(r=>r.name===name)?rows.filter(r=>r.name!==name):[...rows,{name,price:'',serves:'',coupon:'',home:false}]);
 }
 const options=items.filter(o=>o.currency===currency&&Number.isSafeInteger(o.price_minor)&&o.price_minor>0);
 const result=show?plan(rows.map(r=>r.source?{...r,expires:options.find(o=>String(o.id)===r.source&&o.price_minor===Math.round(Number(r.price)*100))?.expires_at}:r),Number(people),budget,now):null;
 return <section id="portion-machine" className="mt-6 scroll-mt-4 space-y-4 rounded-2xl bg-white p-4 text-[#07194c] sm:p-6">
 <h2 className="text-3xl font-black">Portion Machine</h2>
 <p>Set your shopping budget and choose ingredients. Use your own prices or match a saved grocery offer to an ingredient.</p>
 <div className="grid grid-cols-2 gap-3 font-bold">
 <label>Total budget ({currency})<input className={field} inputMode="decimal" placeholder="0.00" value={budget} onChange={e=>{B(e.target.value);S(false)}}/></label>
 <label>People to feed<input className={field} type="number" min="1" max="100" value={people} onChange={e=>{P(e.target.value);S(false)}}/></label></div>
 <div className="flex flex-wrap gap-2">{Object.keys(foods).map(n=>{
 const on=rows.some(r=>r.name===n);
 return <button type="button" key={n} aria-pressed={on} onClick={()=>toggle(n)} className={'rounded-full border px-3 py-2 font-bold '+(on?'bg-[#09266c] text-white':'border-blue-200 bg-blue-50')}>{on?'✓ ':''}{n}</button>})}</div>
 <p className="text-sm">Count whole servings per pack using the quantities below. Coupons apply once per ingredient. Check availability and discounts in store. Estimates exclude travel and tax.</p>
 {rows.map((r,i)=><fieldset key={r.name} className="min-w-0 rounded-xl border border-blue-200 p-3">
 <legend className="px-1 font-bold">{r.name} · {foods[r.name][0]} {foods[r.name][1]} per person</legend>
 <label><input type="checkbox" checked={r.home} onChange={e=>change(i,{home:e.target.checked})}/> I have enough at home</label>
 {!r.home&&<>
 {options.length>0&&<label className="mt-2 block">Price source for {r.name}<select className={field} value={r.source||''} onChange={e=>{
 const o=options.find(x=>String(x.id)===e.target.value);
 change(i,{source:e.target.value,price:o?(o.price_minor/100).toFixed(2):'',coupon:'',serves:''})}}>
 <option value="">My own price</option>{options.map(o=><option disabled={rows.some(x=>x!==r&&x.source===String(o.id)&&!x.home)} key={o.id} value={o.id}>{o.product_name} · {money(o.price_minor)}</option>)}</select></label>}
 <div className="mt-2 grid gap-2 sm:grid-cols-3">
 <label>Pack price<input className={field} inputMode="decimal" readOnly={!!r.source} value={r.price} onChange={e=>change(i,{price:e.target.value})}/></label>
 <label>Servings per pack<input className={field} type="number" min="1" value={r.serves} onChange={e=>change(i,{serves:e.target.value})}/></label>
 <label>Coupon (optional)<input className={field} inputMode="decimal" value={r.coupon} onChange={e=>change(i,{coupon:e.target.value})}/></label></div></>}
 </fieldset>)}
 <button type="button" className="w-full rounded-xl bg-[#ffcf44] p-3 text-lg font-black" onClick={()=>{N(Date.now());S(true)}}>Generate recipe</button>
 <div aria-live="polite">{result&&('error' in result?<p className="font-bold text-red-800">{result.error}</p>:
 <div className="space-y-3 rounded-xl bg-blue-50 p-4">
 <p className="font-bold">Shopping total {money(result.total)} · {money(Math.round(result.total/Number(people)))} per person</p>
 <ul>{result.lines.map(l=><li key={l.name}>{l.name} · {l.home?'At home':l.packs+' pack(s) · '+money(l.cost)}</li>)}</ul>
 {result.total>result.cap?<p className="font-bold text-red-800">Over budget by {money(result.total-result.cap)}. Try a lower pack price or remove an ingredient and generate again.</p>:<>
 <p className="font-bold text-green-800">{money(result.cap-result.total)} left in your budget</p>
 <h3 className="text-xl font-black">{result.title} · Serves {people}</h3>
 <ol className="list-decimal space-y-2 pl-5">{Object.keys(foods).filter(n=>rows.some(r=>r.name===n)).map(n=><li key={n}><strong>{n} · {foods[n][0]*Number(people)} {foods[n][1]}</strong> — {foods[n][2]}</li>)}<li>{result.finish} Divide into {people} equal portions.</li></ol>
 </>}</div>)}</div>
 </section>
}