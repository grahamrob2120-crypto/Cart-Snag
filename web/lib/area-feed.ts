import {area} from './flyers.mjs';
export type Coverage={counts:Record<string,number>;total:number;checked:string|null};
export async function feed(country:string,input:string,q='',group='all',summary=true){
 const key=process.env.CART_SNAG_FEED_TOKEN,anon=process.env.SUPABASE_ANON_KEY;
 const code=area(country,input);
 if(!code||!key||!anon)throw Error('Coverage unavailable');
 const r=await fetch('https://cymrqyxknfocewznwpcn.supabase.co/functions/v1/cart-snag-area',{
  method:'POST',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000),
  headers:{'Content-Type':'application/json',Authorization:'Bearer '+anon,apikey:anon,'x-feed-key':key},
  body:JSON.stringify({country,code,q,group,summary})
 });
 if(!r.ok)throw Error('Feed unavailable');
 return r.json();
}
export function covered(c:Coverage){
 return ['meat','dairy','fruits','vegetables','grains'].every(k=>Number.isSafeInteger(c.counts?.[k])&&c.counts[k]>0);
}
