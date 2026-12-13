// Catalog links are separate from verified area offers, even when a default store supplies a price.
export function parseWalmart(html,q){
 const json=html.match(/<script[^>]*id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)?.[1];
 if(!json)return [];
 const stacks=JSON.parse(json)?.props?.pageProps?.initialData?.searchResult?.itemStacks;
 if(!Array.isArray(stacks))return [];
 const result=new Map();
 for(const stack of stacks)for(const item of stack.items||[]){
   const name=item?.name,path=typeof item?.canonicalUrl==='string'?item.canonicalUrl.split(/[?#]/)[0]:'';
   if(item?.sellerType!=='INTERNAL'||item.isSponsoredFlag===true||item.isSponsoredFlag==='true'||typeof name!=='string'||name.length>240||
     typeof path!=='string'||!/^\/en\/ip\/[^?#]+\/[\w-]+$/.test(path))continue;
   if(!q.toLowerCase().split(/\s+/).every(w=>name.toLowerCase().includes(w.replace(/s$/,''))))continue;
   const url=new URL(path,'https://www.walmart.ca');
   if(url.origin!=='https://www.walmart.ca'||!url.pathname.startsWith('/en/ip/'))continue;
   result.set(url.href,{name,url:url.href});
 }
 return Array.from(result.values()).sort((a,b)=>a.name.localeCompare(b.name));
}
export async function storeCatalog(country,q){
 if(country!=='CA'||!q||q.length>80)return [];
 try{
  const r=await fetch('https://www.walmart.ca/en/search?q='+encodeURIComponent(q),{redirect:'error',signal:AbortSignal.timeout(7500)});
  if(!r.ok)return [];
  return parseWalmart(await r.text(),q);
 }catch{return []}
}
