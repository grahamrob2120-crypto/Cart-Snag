'use client';
import { useEffect, useState, useRef } from 'react';
import PortionMachine from './portion-machine';
import ShoppingTools from './shopping-tools';
import { getAuthClient } from '../lib/auth-client';
type Offer={id:number;food_group?:string;retailer:string;store_location:string;product_name:string;currency:string;price_minor:number;unit_quantity:number;unit_label:string;source_url:string;verified_at:string;expires_at?:string};
export default function VerifiedOffers({market}:{market:import('./page').Market}) {
 const {country,switchCountry:setCountry,postal:store,setPostal:setStore}=market;
 const {group,setGroup}=market;
 const [catalog,setCatalog]=useState<{name:string;url:string}[]>([]);
 const [query,setQuery]=useState('');

 const previousGroup=useRef(group);
 useEffect(()=>{if(previousGroup.current!==group && group!=='all')setQuery('');previousGroup.current=group},[group]);

 const [maxPrice,setMaxPrice]=useState('');
 const [sort,setSort]=useState<'price'|'recent'>('price');
 const [token,setToken]=useState('');
 const [owner,setOwner]=useState('');
 const currency=country==='CA'?'CAD':'USD';
 const listKey=owner ? 'cart-snag-shopping-list:'+owner+':'+currency : '';
 const [clock,setClock]=useState(0);
 useEffect(()=>{setClock(Date.now());const timer=setInterval(()=>setClock(Date.now()),30000);return ()=>clearInterval(timer)},[]);
 const current=(o:Offer)=>!!o.expires_at && Date.parse(o.expires_at)>clock && Date.parse(o.verified_at)>clock-86400000;
 const [saved,setSaved]=useState<{key:string;items:Offer[]}>({key:'',items:[]});
 const shoppingList=saved.key===listKey?saved.items:[];
 useEffect(() => { const setShoppingList=(items:Offer[])=>setSaved({key:listKey,items}); if(!listKey){setShoppingList([]);return;} try { const raw=window.localStorage.getItem(listKey); const data=raw?JSON.parse(raw):[]; if(Array.isArray(data))setShoppingList(data.filter((x:unknown):x is Offer=>{if(!x||typeof x!=='object')return false;const o=x as Record<string,unknown>;return typeof o.id==='number'&&Number.isSafeInteger(o.id)&&typeof o.price_minor==='number'&&Number.isSafeInteger(o.price_minor)&&o.price_minor>=0&&['retailer','store_location','product_name','currency','unit_label','source_url','verified_at'].every(k=>typeof o[k]==='string')&&typeof o.unit_quantity==='number'&&Number.isFinite(o.unit_quantity)&&o.unit_quantity>0&&o.currency===currency;}).slice(0,100)); } catch { setShoppingList([]); } },[listKey,currency]);
 function saveList(next:Offer[]){if(!listKey||saved.key!==listKey)return;setSaved({key:listKey,items:next});try{window.localStorage.setItem(listKey,JSON.stringify(next));}catch{setMessage('Shopping list could not be saved on this device.');}}
 function addItem(offer:Offer){const rest=shoppingList.filter(x=>x.id!==offer.id);if(rest.length>=100){setMessage('List full. Remove an item before adding another.');return}saveList([...rest,offer]);}
 function removeItem(id:number){saveList(shoppingList.filter(x=>x.id!==id));}
 const generation = useRef(0);
 useEffect(() => {
  let active = true;
  let unsubscribe: (()=>void) | undefined;
  getAuthClient().then(({client}) => {
   if (!active) return;
   const {data} = client.auth.onAuthStateChange((_event,session) => {
    if (!active) return;
    generation.current++;
    setOwner(session?.user.id || ''); setToken(session?.access_token || ''); setOffers([]);setCatalog([]); setBusy(false);
    setMessage(session ? 'Search for current verified prices.' : 'Verified prices require an active membership.');
   });
   unsubscribe = () => data.subscription.unsubscribe();
  }).catch(()=>{if(active)setMessage('Authentication unavailable');});
  return ()=>{active=false;unsubscribe?.();};
 },[]);
 const [retailer,setRetailer]=useState('');
 const [shown,setShown]=useState(40);
 const [offers,setOffers]=useState<Offer[]>([]);
 const liveOffers=offers.filter(current);
 const stores=Array.from(new Set(liveOffers.map(o=>o.retailer))).sort();
 const filtered=retailer ? liveOffers.filter(o=>o.retailer===retailer) : liveOffers;
 const [message,setMessage]=useState('Verified prices require an active membership.');
 const [busy,setBusy]=useState(false);
 useEffect(() => {
  generation.current++;
  setOffers([]);setCatalog([]);
  setBusy(false);
  setMessage('Search for current verified prices in the selected country and department.');
 }, [country, group, query, store, maxPrice, sort]);
 async function search(e:React.FormEvent){e.preventDefault();setRetailer('');setShown(40);const requestGeneration=++generation.current;setBusy(true);setOffers([]);setCatalog([]);try{
 const {client}=await getAuthClient();const {data:auth,error}=await client.auth.getSession();if(error||!auth.session||auth.session.user.id!==owner)throw new Error('Sign in required');
 const headers:Record<string,string>={Authorization:'Bearer '+auth.session.access_token};
 if(!store.trim())throw Error('Select a city above or enter a postal or ZIP code.');
 if(requestGeneration!==generation.current)return;
 setMessage('Checking current prices…');
 const response=await fetch('/api/offers?'+new URLSearchParams({country,group,sort,q:query.trim(),store:store.trim()}),{headers,cache:'no-store',signal:AbortSignal.timeout(35000)});
 const data=await response.json();if(requestGeneration!==generation.current)return;if(!response.ok)throw new Error(data.error||'Offers unavailable');
 const verified: Offer[] = Array.isArray(data.offers) ? data.offers : [];
 const cap = maxPrice.trim() === '' ? null : Math.round(Number(maxPrice) * 100);
 if (cap !== null && (!Number.isSafeInteger(cap) || cap < 0)) throw new Error('Enter a valid maximum price');
 const affordable = verified.filter(o => o.currency===currency && Number.isSafeInteger(o.price_minor) && (cap === null || o.price_minor <= cap)).sort((a,b) => sort === 'price' ? a.price_minor - b.price_minor || a.product_name.localeCompare(b.product_name) : Date.parse(b.verified_at) - Date.parse(a.verified_at));
 setCatalog(Array.isArray(data.catalog)?data.catalog:[]);setOffers(affordable);setMessage(affordable.length ? 'Current advertised offers within your budget' : 'Unavailable at this time');
 }catch(error){if(requestGeneration===generation.current)setMessage(error instanceof Error?error.message:'Offers unavailable')}finally{if(requestGeneration===generation.current)setBusy(false)}}
 return <section id="verified-offers" className="mt-8 rounded-2xl border-2 border-[#e9ba4e] bg-[#09266c] p-6"><h2 className="text-2xl font-black text-[#ffe28b]">Search all departments</h2><p className="mt-2 text-sm">Search any product or brand, including pantry, frozen, cleaning, pet and personal care items. Leave the product blank to browse local flyer offers across departments. Search by name for more items. Stock varies by store and is not tracked here. Prices are per advertised unit, not normalized.</p><div className="mt-4 flex flex-wrap gap-2" aria-label="Quick product searches">{['Coffee','Frozen pizza','Dish soap','Laundry detergent','Toilet paper','Diapers','Pet food','Shampoo','Toothpaste','Vitamins','Batteries','Light bulbs','Aluminum foil','Flowers','Toys','Socks','School supplies'].map(term=><button key={term} type="button" className="rounded-full border border-yellow-300 px-3 py-2 text-sm" onClick={()=>{setGroup('all');setQuery(term);}}>{term}</button>)}</div><form onSubmit={search} className="mt-4 grid gap-3 sm:grid-cols-2"><label className="sm:col-span-2">Product or brand<input type="search" maxLength={80} placeholder="e.g. peanut butter, detergent, milk" value={query} onChange={e=>setQuery(e.target.value)} className="mt-1 block w-full rounded p-2 text-black" /></label><a className="sm:col-span-2 underline text-yellow-200" href="#coverage">Use my location or choose a city for local flyers</a><label className="sm:col-span-2">Postal code or ZIP code<input type="search" required maxLength={14} placeholder="S4P 3Y2 or 10001" value={store} onChange={e=>setStore(e.target.value)} className="mt-1 block w-full rounded p-2 text-black" /></label><label>Maximum item price (optional)<input type="number" min="0" max="100000" step="0.01" inputMode="decimal" value={maxPrice} onChange={e=>setMaxPrice(e.target.value)} className="mt-1 block w-full rounded p-2 text-black" placeholder="e.g. 5.00" /></label><label>Sort results<select value={sort} onChange={e=>setSort(e.target.value as 'price'|'recent')} className="mt-1 block w-full rounded p-2 text-black"><option value="price">Lowest price first</option><option value="recent">Recently verified first</option></select></label><label>Country<select className="mt-1 block w-full rounded p-2 text-black" value={country} onChange={e=>{setStore('');setCountry(e.target.value as 'CA'|'US')}}><option value="CA">Canada</option><option value="US">United States</option></select></label><label>Department<select className="mt-1 block w-full rounded p-2 text-black" value={group} onChange={e=>setGroup(e.target.value)}><option value="all">All products</option><option value="grocery">Other groceries</option><option value="household">Household and non-food</option>{['meat','dairy','vegetables','fruits','grains'].map(x=><option key={x} value={x}>{x}</option>)}</select></label><button className="rounded bg-[#f8d76e] p-3 font-bold text-[#07194c] disabled:opacity-50 sm:col-span-2" disabled={busy||!token}>{busy?'Searching…':'Search or browse offers'}</button></form>{!token && <a className="mt-4 inline-block font-bold underline" href="#membership-signin">Sign in or create an account</a>}<p role="status" className="mt-4">{message}</p>
 {query.trim() && !busy && <aside className="mt-4 rounded-lg bg-white p-4 text-[#07194c]">
 <p>Check regular prices for “{query.trim()}” directly with a retailer. Select your store there to confirm price and stock. These links are not verified offers.</p>
 {(country==='CA'?[['Walmart Canada','https://www.walmart.ca/search?q='],['Real Canadian Superstore','https://www.realcanadiansuperstore.ca/search?search-bar=']]:[['Walmart US','https://www.walmart.com/search?q='],['Target','https://www.target.com/s?searchTerm=']]).map(([name,url])=><a key={name} className="mr-4 inline-block py-2 font-bold underline" href={url+encodeURIComponent(query.trim())} target="_blank" rel="noopener noreferrer">{name} ↗</a>)}
 </aside>}
 {catalog.length>0&&<details className="mt-4 rounded-xl bg-white p-4 text-[#07194c]">
 <summary className="cursor-pointer font-bold">Walmart Canada · {catalog.length} more catalog matches</summary>
 <p className="py-2 text-sm">Local price unavailable at this time. Select your store on Walmart.ca to check regular prices. These items are excluded from savings estimates.</p>
 <ul>{catalog.map(item=><li key={item.url} className="border-t py-2"><a href={item.url} className="underline" target="_blank" rel="noopener noreferrer">{item.name} ↗</a></li>)}</ul></details>}
 {offers.length>0&&<div className="mt-4 flex flex-wrap items-center gap-3"><label>Retailer <select className="rounded bg-white p-2 text-[#07194c]" value={retailer} onChange={e=>{setRetailer(e.target.value);setShown(40)}}><option value="">All retailers ({stores.length})</option>{stores.map(name=><option key={name} value={name}>{name}</option>)}</select></label><span role="status">Showing {Math.min(shown,filtered.length)} of {filtered.length} advertised offers</span></div>}
 <ul className="mt-4 grid gap-3">{filtered.slice(0,shown).map(o=><li key={o.id} className="rounded-lg bg-white p-3 text-[#07194c]"><strong>{o.product_name}</strong> — {o.retailer}, {o.store_location}<p>{new Intl.NumberFormat(country==='CA'?'en-CA':'en-US',{style:'currency',currency:o.currency}).format(o.price_minor/100)} per {o.unit_quantity} {o.unit_label}</p><a href={o.source_url} target="_blank" rel="noopener noreferrer" className="underline">View flyer ad</a><button type="button" onClick={()=>addItem(o)} disabled={shoppingList.some(x=>x.id===o.id&&current(x))} className="ml-3 rounded bg-[#07194c] px-3 py-2 text-white disabled:opacity-50">{shoppingList.some(x=>x.id===o.id&&current(x))?"Added to list":"Add to shopping list"}</button><p className="text-xs">Verified {new Date(o.verified_at).toLocaleString()}</p></li>)}</ul>{shown<filtered.length&&<button type="button" className="mt-4 rounded bg-yellow-300 p-3 font-bold text-blue-950" onClick={()=>setShown(n=>n+40)}>Show more offers</button>}{listKey && <section aria-label="Saved shopping list" className="mt-6 rounded-xl bg-white p-4 text-[#07194c]"><h3 className="text-xl font-black">My shopping list</h3><p className="mt-1 text-sm">Saved on this device for your account and selected country. Check prices before shopping.</p><ul className="mt-3 space-y-2">{shoppingList.map(o=><li key={o.id} className="flex flex-wrap items-center justify-between gap-2 border-b pb-2"><span>{o.product_name} — {o.retailer} {current(o)?'('+o.currency+' '+(o.price_minor/100).toFixed(2)+')':' — expired, check again'}</span><button type="button" onClick={()=>removeItem(o.id)} className="rounded border px-3 py-1">Remove</button></li>)}</ul><p className="mt-3 font-bold">Current items only ({shoppingList.filter(current).length} of {shoppingList.length}): {shoppingList.length && shoppingList.every(o=>o.currency===shoppingList[0].currency) ? shoppingList[0].currency+" "+(shoppingList.filter(current).reduce((sum,o)=>sum+o.price_minor,0)/100).toFixed(2) : shoppingList.length ? "Mixed currencies — select one country" : "0.00"}</p></section>}<PortionMachine key={listKey+country} country={country} items={owner?shoppingList.filter(current).filter(o=>o.food_group!=='household'):[]} />{owner && <ShoppingTools key={listKey} owner={owner} country={country} offers={liveOffers} query={query}/>}</section>;
}
