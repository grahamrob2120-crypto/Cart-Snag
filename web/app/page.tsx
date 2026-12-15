'use client';
import {useState,useEffect,useRef} from 'react';
import WeeklyFlyers from './weekly-flyers';
import MembershipCheckout from './membership-checkout';
import VerifiedOffers from './verified-offers';
import TravelCalculator from './travel-calculator';
const groups = [
  {name:'Meat',photo:'https://images.unsplash.com/photo-1607623814075-e51df1bdc82f?auto=format&fit=crop&w=720&q=85',detail:'Fresh cuts and family packs'},
  {name:'Dairy',photo:'https://images.unsplash.com/photo-1486297678162-eb2a19b0a32d?auto=format&fit=crop&w=720&q=85',detail:'Milk, cheese and yogurt'},
  {name:'Vegetables',photo:'https://images.unsplash.com/photo-1447175008436-054170c2e979?auto=format&fit=crop&w=720&q=85',detail:'Fresh vegetables'},
  {name:'Fruits',photo:'https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?auto=format&fit=crop&w=720&q=85',detail:'Fresh seasonal fruit'},
  {name:'Grains',photo:'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=720&q=85',detail:'Bread and pantry grains'},
] as const;
export type Market={group:string;setGroup:(g:string)=>void;country:'CA'|'US';postal:string;switchCountry:(next:'CA'|'US')=>void;setPostal:(v:string)=>void;available:boolean};
const cityDirectory = ["Regina SK S4P3Y2|Saskatoon SK S7K0J5|Toronto ON M5H2N2|Montréal QC H2Y1C6|Vancouver BC V5Y1V4|Calgary AB T2P2M5|Edmonton AB T5J2R7|Winnipeg MB R3B1B9|Ottawa ON K1P1J1|Québec City QC G1R4S9|Hamilton ON L8P4Y5|Kitchener ON N2G4G7|Waterloo ON N2J4A8|Cambridge ON N1R5W8|London ON N6B1Z2|Windsor ON N9A6S1|Oshawa ON L1H3Z7|Mississauga ON L5B3C1|Brampton ON L6Y4R2|Markham ON L3R9W3|Vaughan ON L6A1T1|Richmond Hill ON L4B3P4|Oakville ON L6J5A6|Burlington ON L7R3Z6|Barrie ON L4M4T5|Guelph ON N1H3A1|Kingston ON K7L2Z3|Sudbury ON P3A5P3|Thunder Bay ON P7E5V3|St. Catharines ON L2R7C2|Niagara Falls ON L2E6X5|Peterborough ON K9H3R9|Brantford ON N3T2J2|Gatineau QC J8X3Y9|Laval QC H7V2Z6|Longueuil QC J4N1A2|Sherbrooke QC J1H5H9|Trois-Rivières QC G9A5H3|Saguenay QC G7H1S2|Lévis QC G6V4J8|Victoria BC V8W1P6|Surrey BC V3T1V8|Burnaby BC V5G1M2|Richmond BC V6Y2C1|Kelowna BC V1Y1J4|Abbotsford BC V2T1W7|Coquitlam BC V3B7N2|Nanaimo BC V9R5J6|Kamloops BC V2C1A2|Prince George BC V2L3V9|Chilliwack BC V2P8A4|Red Deer AB T4N3T4|Lethbridge AB T1J0P6|Medicine Hat AB T1A0C5|Halifax NS B3J3A5|Sydney NS B1P7B9|Moncton NB E1C1E8|Fredericton NB E3B1B5|Saint John NB E2L4L1|St. John's NL A1C5M2|Charlottetown PE C1A2B7|Whitehorse YT Y1A1C2|Yellowknife NT X1A2N4|Iqaluit NU X0A0H0","New York NY 10001|Los Angeles CA 90012|Chicago IL 60602|Houston TX 77002|Phoenix AZ 85004|Philadelphia PA 19107|San Antonio TX 78205|San Diego CA 92101|Dallas TX 75201|Jacksonville FL 32202|Fort Worth TX 76102|San Jose CA 95113|Austin TX 78701|Charlotte NC 28202|Columbus OH 43215|Indianapolis IN 46204|San Francisco CA 94103|Seattle WA 98101|Denver CO 80202|Oklahoma City OK 73102|Nashville TN 37219|Washington DC 20001|El Paso TX 79901|Las Vegas NV 89101|Boston MA 02108|Detroit MI 48226|Louisville KY 40202|Portland OR 97204|Memphis TN 38103|Baltimore MD 21202|Milwaukee WI 53202|Albuquerque NM 87102|Tucson AZ 85701|Fresno CA 93721|Sacramento CA 95814|Mesa AZ 85201|Atlanta GA 30303|Kansas City MO 64106|Colorado Springs CO 80903|Omaha NE 68102|Raleigh NC 27601|Miami FL 33130|Virginia Beach VA 23451|Long Beach CA 90802|Oakland CA 94612|Minneapolis MN 55401|Bakersfield CA 93301|Tulsa OK 74103|Tampa FL 33602|Arlington TX 76010|Aurora CO 80012|Wichita KS 67202|Cleveland OH 44114|New Orleans LA 70112|Henderson NV 89015|Honolulu HI 96813|Anaheim CA 92805|Orlando FL 32801|Lexington KY 40507|Stockton CA 95202|Riverside CA 92501|Corpus Christi TX 78401|Irvine CA 92606|Santa Ana CA 92701|Cincinnati OH 45202|Newark NJ 07102|Saint Paul MN 55102|Pittsburgh PA 15222|Greensboro NC 27401|Durham NC 27701|Lincoln NE 68508|Jersey City NJ 07302|Plano TX 75074|Anchorage AK 99501|St. Louis MO 63101|Madison WI 53703|Buffalo NY 14202|Boise ID 83702|Salt Lake City UT 84101|Birmingham AL 35203|Little Rock AR 72201|Bridgeport CT 06604|Hartford CT 06103|Wilmington DE 19801|Des Moines IA 50309|Portland ME 04101|Jackson MS 39201|Billings MT 59101|Manchester NH 03101|Fargo ND 58102|Providence RI 02903|Columbia SC 29201|Charleston SC 29401|Sioux Falls SD 57104|Burlington VT 05401|Richmond VA 23219|Charleston WV 25301|Cheyenne WY 82001|Spokane WA 99201|Tacoma WA 98402|Rochester NY 14604|Albany NY 12207|Baton Rouge LA 70802|Knoxville TN 37902|Chattanooga TN 37402|Dayton OH 45402|Toledo OH 43604|Akron OH 44308|Reno NV 89501|Grand Rapids MI 49503|Fort Wayne IN 46802|Boulder CO 80302|Sarasota FL 34236|Fort Lauderdale FL 33301|St. Petersburg FL 33701|West Palm Beach FL 33401|Naples FL 34102|Savannah GA 31401|Greenville SC 29601|Winston-Salem NC 27101|Huntsville AL 35801|Augusta GA 30901|Worcester MA 01608|New Haven CT 06510|Syracuse NY 13202|Tallahassee FL 32301|Chandler AZ 85225|Scottsdale AZ 85251|Gilbert AZ 85296|Glendale AZ 85301|Lubbock TX 79401|Laredo TX 78040|Lafayette LA 70501|Norfolk VA 23510"].map(line=>line.split('|').map(entry=>{
 const code=entry.slice(entry.lastIndexOf(' ')+1);
 const label=entry.slice(0,-code.length-1);
 return {label,code,name:label.slice(0,-3)};
}).sort((a,b)=>a.label.localeCompare(b.label)));
function normalizeCity(s:string){return s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'')}
function resolveCity(input:string,country:string){
 const cities=cityDirectory[country==='CA'?0:1];
 const key=normalizeCity(input);
 const alias:Record<string,string>=country==='CA'?{quebec:'quebeccity'}:{nyc:'newyork',la:'losangeles',dc:'washingtondc'};
 const wanted=Object.hasOwn(alias,key)?alias[key]:key;
 const matches=cities.filter(c=>normalizeCity(c.label)===wanted||normalizeCity(c.name)===wanted);
 return matches.length===1?matches[0]:null;
}
export default function Home() {
 const [country,setCountry]=useState<'CA'|'US'>('CA');
 const [group,setGroup]=useState('all');
 const [input,writePostal]=useState('');
 const city=resolveCity(input,country);
 const postal=city?.code??input.trim();
 const cities=cityDirectory[country==='CA'?0:1];
 const [locating,setLocating]=useState(false);
 const [locationNote,setLocationNote]=useState('');
 const attempt=useRef(0);
 function setPostal(value:string){
   attempt.current++;
   setLocating(false);
   setLocationNote('');
   writePostal(value);
 }
 async function locate(){
   if(!navigator.geolocation){setLocationNote('Location is unavailable. Enter your postal or ZIP code.');return}
   const id=++attempt.current;
   setLocating(true);
   setLocationNote('Finding your shopping area…');
   writePostal('');
   setCoverage(null);
   try{
     const {coords}=await new Promise<GeolocationPosition>((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{enableHighAccuracy:true,timeout:12000,maximumAge:0}));
     if(id!==attempt.current)return;
     if(!Number.isFinite(coords.accuracy)||coords.accuracy>3000)throw Error();
     const params=new URLSearchParams({latitude:coords.latitude.toFixed(3),longitude:coords.longitude.toFixed(3),localityLanguage:'en'});
     const response=await fetch('https://api.bigdatacloud.net/data/reverse-geocode-client?'+params,{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(8500)});
     if(!response.ok)throw Error();
     const result=await response.json();
     if(id!==attempt.current)return;
     const region=result.countryCode;
     if(region!=='CA'&&region!=='US'){setLocationNote('Location could not be matched to Canada or the US. Select your country and enter your code.');return}
     const code=String(result.postcode??'').toUpperCase().replace(/\s/g,'');
     const valid=region==='CA'?/^[ABCEGHJKLMNPRSTVXY]\d[ABCEGHJKLMNPRSTVWXYZ]\d[ABCEGHJKLMNPRSTVWXYZ]\d$/.test(code):/^\d{5}(-\d{4})?$/.test(code);
     setCountry(region);
     if(!valid){
       const prefix=region==='CA'&&/^[A-Z]\d[A-Z]$/.test(code)?code:'';
       writePostal(prefix);
       setLocationNote(prefix?'Complete your postal code with the last three characters.':'Enter your full postal or ZIP code to see local flyers.');
       return
     }
     const value=region==='US'?code.slice(0,5):code.slice(0,3)+' '+code.slice(3);
     writePostal(value);
     setLocationNote('Estimated area · '+value+' · Edit the code if needed.');
   }catch(error){
     if(id===attempt.current)setLocationNote((error&&typeof error==='object'&&'code' in error&&error.code===1?'Location permission denied.':'Location lookup unavailable.')+' Enter your postal or ZIP code.');
   }finally{if(id===attempt.current)setLocating(false)}
 }
 const [coverage,setCoverage]=useState<{key:string;counts:Record<string,number>;total:number;available:boolean;checked:string|null;error?:string}|null>(null);
 const key=country+postal;
 const active=coverage?.key===key?coverage:null;
 function switchCountry(next:'CA'|'US'){if(next!==country){setCountry(next);setPostal('');setCoverage(null)}}
 const market={group,setGroup,country,postal,switchCountry,setPostal,available:!!active?.available};
 useEffect(()=>{
  if(!postal.trim()||/^[a-z]\d[a-z]$/i.test(postal.trim()))return;
  if(!(country==='CA'?/^[a-z]\d[a-z]\s?\d[a-z]\d$/i:/^\d{5}$/).test(postal)){
   setCoverage({key,counts:{},total:0,available:false,checked:null,error:'Select a city with its province or state, or enter your full postal or ZIP code.'});return;
  }
  const controller=new AbortController();
  const id=setTimeout(async()=>{
   try{
    const r=await fetch('/api/coverage',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({country,postal}),signal:controller.signal});
    const data=await r.json();
    if(!controller.signal.aborted)setCoverage({...data,key});
   }catch{if(!controller.signal.aborted)setCoverage({key,counts:{},total:0,available:false,checked:null,error:'Coverage check unavailable.'})}
  },550);
  return ()=>{clearTimeout(id);controller.abort()};
 },[key,postal,country]);
  return <main className="min-h-screen bg-[#f6f8ff] text-[#07194d]">
    <header className="bg-[#031550] text-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2 text-xs font-black">
        <a href="https://g-software-developments.grahamrob2120.chatgpt.site/" className="text-[#ffda64]">G SOFTWARE DEVELOPMENTS · G HUB</a>
        <a className="rounded-full bg-gradient-to-b from-[#fff199] to-[#eaa315] px-5 py-2 text-[#07194d]" href="#membership">Join now</a>
      </div>
      <p aria-label="Our oath" className="border-t border-[#ffda52]/40 px-3 py-4 text-center text-[clamp(1.1rem,2.25vw,2rem)] font-black leading-tight tracking-tight">
        <span className="block lg:inline">Created for the people.</span>{" "}
        <span className="block lg:inline">Founded by the people.</span>{" "}
        <span className="block text-[#ffda52] lg:inline">Built to serve the people.</span>
      </p>
      <div className="border-y-2 border-[#ffd158] bg-[radial-gradient(ellipse_at_center,#1267dc,#08298f_50%,#020d41)]">
        <div className="mx-auto grid max-w-7xl grid-cols-[46%_54%] items-center sm:grid-cols-[42%_35%_23%]">
          <img src="/cart-snag-varsity.webp" alt="Cart Snag Bandit racing away with groceries" width={1536} height={1024} className="w-full" />
          <div className="p-3 text-center">
            <h1 className="text-[clamp(2rem,6vw,5.6rem)] font-black uppercase italic leading-[.85] tracking-tighter text-[#ffda52] drop-shadow-[2px_4px_1px_#041348]">Cart <span className="block text-white">Snag</span></h1>
            <a href="#giveaway-heading" className="mt-4 inline-block rounded-2xl border-2 border-[#ffda52] bg-[#051961] px-3 py-2 text-xs font-black uppercase italic text-[#ffdf72] md:text-xl">Loyalty Jackpot<br/>Coming soon</a>
          </div>
          <div className="hidden p-4 text-center sm:block">
            <p className="text-lg font-bold italic">Membership from</p>
            <p className="text-4xl font-black text-[#ffe16a] lg:text-6xl">{country==='CA'?'$0.99':'$1.19'}</p>
            <p className="mt-1 font-bold">{country==='CA'?'CAD':'USD'} / month</p>
            <a href="#membership" className="mt-4 inline-block rounded-full bg-gradient-to-b from-[#fff7b0] to-[#ffb000] px-5 py-2 font-black text-[#051853]">View plans</a>
          </div>
        </div>
      </div>
      <div id="coverage" className="mx-auto grid max-w-7xl grid-cols-2 gap-3 bg-[#0733a2] px-4 py-3 sm:grid-cols-[2fr_1fr_1fr]">
        <a href="#verified-offers" onClick={()=>{setGroup('all');document.querySelector<HTMLInputElement>('#verified-offers input[type=search]')?.focus({preventScroll:true})}} className="col-span-2 flex items-center justify-between rounded-full border-2 border-yellow-400 bg-white pl-4 text-sm text-[#324569] sm:col-span-1">Search groceries by name <strong className="rounded-full bg-gradient-to-b from-yellow-100 to-yellow-500 px-4 py-3 text-[#051853]">Search deals</strong></a>
        <label className="text-xs font-bold">{country==='CA'?'City or postal code':'City or ZIP code'}<input className="block w-full rounded-lg bg-white p-2 text-sm text-[#051853]" list="city-areas" value={input} maxLength={64} autoComplete="off" placeholder={country==='CA'?'Toronto or M5H 2N2':'Chicago or 60602'} onChange={e=>setPostal(e.target.value)}/><datalist id="city-areas">{cities.map(c=><option key={c.code} value={c.label}>{c.code}</option>)}</datalist></label>
        <label className="text-xs font-bold">Shop in<select className="block w-full rounded-lg bg-white p-2 text-sm text-[#051853]" value={country} onChange={e=>switchCountry(e.target.value as 'CA'|'US')}><option value="CA">Canada · CAD</option><option value="US">USA · USD</option></select></label>
        <div className="col-span-full flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
          <button type="button" aria-describedby="location-privacy" onClick={locate} disabled={locating} className="rounded-full bg-yellow-300 px-5 py-2 text-sm font-black text-blue-950 disabled:opacity-70">{locating?'Locating…':'Use my location'}</button>
          <p className="text-sm font-bold">{city?city.label+' · '+postal+' is a sample area. Enter your own code for neighbourhood prices.':'Choose a city for a sample flyer area or use your own postal or ZIP code.'}</p>
          <p id="location-privacy" className="max-w-2xl">Optional one-time lookup. BigDataCloud receives your rounded location and IP address to find your area and improve its location data. Flipp receives your postal or ZIP code for flyers. You can enter your code manually instead.</p>
          <p role="status" className="font-bold text-yellow-200">{locationNote}</p>
        </div>
      </div>
      <nav className="flex flex-wrap justify-center gap-x-6 gap-y-2 border-y-2 border-[#ffd258] px-3 py-3 text-sm font-bold"><a className="text-yellow-300" href="#deals-heading">Today’s Deals</a><a href="#food-groups">Shop by Food Group</a><a href="#verified-offers">Grocery Prices</a><a href="#portion-machine">Portion Machine</a><a href="#travel-calculator">Travel Savings</a><a href="#membership-signin" onClick={e=>{if(document.getElementById("receipts")){e.preventDefault();document.getElementById("receipts")?.scrollIntoView()}}}>Receipt Tracker</a><a href="#giveaway-heading">Loyalty Jackpot</a><a href="#savings-engine">How It Works</a></nav>
    </header>
    <div className="mx-auto max-w-7xl px-3 py-4 text-white">
      <section aria-labelledby="deals-heading" className="rounded-2xl border-2 border-[#dfa72b] bg-[radial-gradient(ellipse_at_top,#155bea,#031652_65%)] p-4">
        <h2 id="deals-heading" className="text-center font-serif text-3xl font-black italic text-[#ffde74] drop-shadow-md sm:text-5xl">Hottest Deals of the Day</h2>
        <div className="text-center text-xs">
          <p role="status" className="mt-3 font-bold">{!postal.trim()||/^[a-z]\d[a-z]$/i.test(postal.trim())?'Enter your full postal or ZIP code.':!active?'Checking current flyers…':active.error||((city?city.label+' · '+postal:postal.toUpperCase())+' · '+active.total+' current listings in our sample'+(active.checked?' · checked '+new Date(active.checked).toLocaleString():'') )}</p>
          <p className="mt-2 text-sm">Flipp uses your area to find advertised prices. Check local availability before travelling.</p>
        </div>
        <div id="food-groups" className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-5">
          {groups.map(g=><article key={g.name} className="flex min-w-0 flex-col overflow-hidden rounded-2xl border-[3px] border-[#e8ba4c] bg-gradient-to-b from-white to-[#e9edf7] p-3 text-[#07194d] shadow-[0_8px_0_#5e400c,0_12px_18px_rgba(0,0,0,.35)]">
            <div className="relative h-28 overflow-hidden rounded-xl bg-[#dce3ef]"><img src={g.photo} alt={g.detail} loading="lazy" className="h-full w-full object-cover" /><div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#07194d]/90 to-transparent px-3 pb-2 pt-8 text-xs font-bold uppercase tracking-wider text-white">Grocery flyers</div></div>
            <h3 className="mt-3 text-lg font-black">{g.name}</h3>
            <p className="mt-1 text-xs font-medium text-[#485477]">{country==='CA'?'Canada · CAD':'United States · USD'}</p>
            <p className="mt-auto pt-2 text-base font-extrabold">{active?.counts?.[g.name.toLowerCase()] ? active.counts[g.name.toLowerCase()]+' flyer listings' : 'Unavailable at this time'}</p>
            <span className="mt-3 rounded-full border border-[#f8df7c] bg-gradient-to-b from-[#fff1a4] to-[#e8ac12] px-3 py-2 text-center text-xs font-black text-[#09194c]"><a href="#verified-offers" onClick={()=>setGroup(g.name.toLowerCase())}>View deals ↓</a></span>
          </article>)}
        </div>
        <p className="mt-5 text-center font-bold text-yellow-200">Keep your grocery receipts. Enter each trip manually in Receipt Tracker to see your monthly and yearly food spending.</p><p className="mt-6 text-center text-xs text-[#f1dc9b]">These five groups are highlights. Members can search all departments, including household products. Flipp flyer listings vary by area. Regular shelf prices are not available for every item.</p>
      </section>
      <section id="savings-engine" aria-labelledby="savings-engine-title" className="mt-8 overflow-hidden rounded-[24px] border-[3px] border-[#e9ba4e] bg-gradient-to-br from-[#103ca2] via-[#09266c] to-[#03123e] px-5 py-8 shadow-[0_12px_28px_rgba(0,0,0,.35)] sm:px-9">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="max-w-3xl">
            <p className="text-xs font-black uppercase tracking-[.24em] text-[#f8d67c]">The Cart Snag advantage</p>
            <h2 id="savings-engine-title" className="mt-2 font-serif text-3xl font-black text-white sm:text-5xl">The Engine That Finds Your Real Savings</h2>
            <p className="mt-4 text-base leading-7 text-[#e5ecff]">A low shelf price isn't always the cheapest shopping trip. Cart Snag is being built to compare verified local grocery prices, account for the cost of travel, and show where your grocery budget goes further.</p>
          </div>
          <a href="#travel-calculator" className="rounded-full border-2 border-[#fff0b2] bg-gradient-to-b from-[#fff1ad] to-[#e2a820] px-6 py-3 text-center text-sm font-black text-[#07194c] shadow-[0_5px_0_#80550d]">Explore the savings calculator</a>
        </div>
        <div className="mt-7 grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-[#d8b65a] bg-white/95 p-5 text-[#07194c]"><p className="text-xs font-black uppercase tracking-widest text-[#7e580c]">01 · Compare</p><h3 className="mt-2 text-xl font-black">Find the lowest verified price</h3><p className="mt-2 text-sm leading-6 text-[#46516a]">Compare equivalent groceries across supported major retailers, with store and location matching.</p></div>
          <div className="rounded-2xl border border-[#d8b65a] bg-white/95 p-5 text-[#07194c]"><p className="text-xs font-black uppercase tracking-widest text-[#7e580c]">02 · Calculate</p><h3 className="mt-2 text-xl font-black">Subtract the cost of getting there</h3><p className="mt-2 text-sm leading-6 text-[#46516a]">Estimate whether a farther store or a multi-store route is worth the additional travel.</p></div>
          <div className="rounded-2xl border border-[#d8b65a] bg-white/95 p-5 text-[#07194c]"><p className="text-xs font-black uppercase tracking-widest text-[#7e580c]">03 · Save</p><h3 className="mt-2 text-xl font-black">Shop to your budget</h3><p className="mt-2 text-sm leading-6 text-[#46516a]">Choose ingredients, enter pack prices and get a recipe scaled to your budget and household.</p></div>
        </div>
        <p className="mt-5 text-xs text-[#f3dda6]">Travel comparisons use your fuel and distance estimates. No live savings results are claimed for routes.</p>
      </section>
      <WeeklyFlyers />
      <VerifiedOffers market={market} />
      <div id="travel-calculator" className="scroll-mt-6"><TravelCalculator /></div>
      <section id="membership" aria-label="Cart Snag membership" className="mt-8 rounded-2xl border-2 border-[#f5d77b] bg-gradient-to-r from-[#092a86] to-[#07194c] p-6 text-center">
        <p className="text-sm font-bold uppercase tracking-[.2em] text-[#ffe28b]">More savings. Less spending.</p>
        <h2 className="mt-2 text-3xl font-black text-white">Your grocery savings membership</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-[#f5d77b] bg-[#07194c] p-5">
            <p className="text-sm font-bold uppercase tracking-widest text-[#ffe28b]">Canada</p>
            <p className="mt-2 text-5xl font-black text-white">$0.99 <span className="text-base font-semibold">CAD / month</span></p>
            <p className="mt-2 text-sm text-[#f4e8bd]">Or $10.99 CAD per year.</p>
          </div>
          <div className="rounded-2xl border border-[#f5d77b] bg-[#07194c] p-5">
            <p className="text-sm font-bold uppercase tracking-widest text-[#ffe28b]">United States</p>
            <p className="mt-2 text-5xl font-black text-white">$1.19 <span className="text-base font-semibold">USD / month</span></p>
            <p className="mt-2 text-sm text-[#f4e8bd]">Billed monthly in US dollars.</p>
          </div>
        </div>
        <p className="mx-auto mt-3 max-w-xl text-sm text-[#f4e8bd]">Confirm your recurring price and currency before approving in PayPal.</p>
        <div className="mx-auto mt-6 flex max-w-xl flex-col items-center gap-4 rounded-2xl border border-[#f5d77b] bg-[#041950] p-5 sm:flex-row"><img src="/cart-snag-varsity.webp" alt="Cart Snag Bandit mascot with groceries" width={180} height={120} className="w-40 rounded-xl border border-[#f5d77b] object-cover" /><div className="text-left"><p className="text-lg font-black text-[#ffe28b]">Bandit says: save more on groceries!</p><p className="mt-2 text-sm text-white">Membership provides area flyer searches. Some products have only a retailer link. Regular prices and stock are not guaranteed. Your membership will be activated only after payment confirmation. Subscriptions renew automatically until cancelled through PayPal.</p></div></div><MembershipCheckout market={market} />
      </section>
      <section aria-labelledby="giveaway-heading" className="mt-8 rounded-2xl border-2 border-[#d9ad37] bg-[#09266c] p-6 text-center">
        <p className="text-sm font-bold uppercase tracking-widest text-[#f8d76e]">G SOFTWARE DEVELOPMENTS</p>
        <h2 id="giveaway-heading" className="mt-2 font-serif text-3xl font-bold text-[#f8d76e]">Cart Snag Loyalty Jackpot Giveaway</h2>
        <div aria-label="Every membership grows the pot" className="mt-4 flex items-center justify-center gap-2 text-4xl font-black text-[#f8d76e]"><span>P</span><span aria-label="pot of gold" role="img" className="relative inline-flex h-16 w-20 items-center justify-center rounded-[50%] border-[5px] border-[#ffe59c] bg-gradient-to-br from-[#ffefad] via-[#efb72e] to-[#9d5d0c] text-[#422608] shadow-[inset_0_3px_7px_#fff4b5,0_6px_10px_#06163c]"><span className="absolute -top-3 h-5 w-16 rounded-[50%] border-4 border-[#ffe59c] bg-[#c78313]"></span><span className="relative z-10 text-3xl font-black">$</span></span><span>T</span></div>
        <p className="mt-2 text-xl font-bold">A member-funded reward, designed to help someone who needs it.</p>
        <p className="mt-3 text-sm font-semibold text-white">Coming soon · No active giveaway or prize balance</p>
        <p className="mt-2 text-sm text-[#f8e4a7]">Cart Snag membership: $0.99 CAD/month or $10.99 CAD/year in Canada or $1.19 USD/month in the United States. Jackpot funding terms are under review and will be published before launch. One eligible recipient receives the available fund balance when an award is made.</p>
        <p className="mt-3 text-xs text-[#eadba7]">The live counter will activate only after verified payment, refund and allocation records are connected. Award eligibility and selection rules will be published before launch. Awards are based on eligibility and confidential hardship assessment, not a random draw. Recipient assessment is confidential, and sharing an award publicly is never required.</p>
      </section>
      <p className="mt-10 text-center text-xs text-[#263865]">Advertised prices can change. Compare the same size and unit before shopping.</p>
    </div>
  </main>;
}
