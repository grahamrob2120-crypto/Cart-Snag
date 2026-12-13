const groups={
 meat:/\b(chicken|pork|beef|steaks?|turkey|lamb|salmon|tuna|fish|shrimp|bacon|ham|sausages?|ribs|veal|cod|haddock|wings|drumsticks|brisket)\b/i,
 dairy:/\b(milk|cheese|yogurt|yoghurt|butter|cream|eggs?|cheddar|mozzarella|kefir)\b/i,
 vegetables:/\b(carrots?|broccoli|potato(es)?|tomato(es)?|spinach|lettuce|cucumbers?|onions?|peppers?|cabbage|mushrooms?|cauliflower|celery|zucchini|peas|asparagus|squash|green beans|yams?|garlic|kale|corn|vegetables?)\b/i,
 fruits:/\b(apples?|oranges?|bananas?|grapes?|blueberries|strawberries|raspberries|blackberries|lemons?|limes?|pears?|peaches|mango(es)?|avocados?|pineapples?|cherries|melon|watermelon|kiwi|clementines?|mandarins?|berries|plums?)\b/i,
 grains:/\b(bread|baguettes?|rice|pasta|oats?|oatmeal|flour|cereal|bagels?|noodles|tortillas?|quinoa|spaghetti|buns|macaroni|penne|barley)\b/i
};
const chains=/^(Walmart( Canada| Supercenter)?|Safeway|Sobeys|No Frills|FreshCo|Food Basics|Real Canadian Superstore|Super C|Metro|IGA|Maxi|Provigo|Loblaws|Save-On-Foods|Giant Tiger|Co-op|Shoppers Drug Mart|Rexall|M&M Food Market|Foodland|Longo's|Fortinos|Zehrs|Atlantic Superstore|Costco|T&T Supermarket|Your Independent Grocer|Target|Kroger|Albertsons|Aldi|Lidl|Publix|Wegmans|Whole Foods Market|Food Lion|Stop & Shop|ShopRite|H Mart|Acme Markets|Weis Markets|Meijer|Hy-Vee|H-E-B|Vons|Ralphs|Jewel-Osco|Harris Teeter|Price Chopper|Giant Food|Giant Eagle|C Town|Bravo Supermarket|Fine Fare Supermarkets|Sprouts Farmers Market|Winn-Dixie|Fred Meyer|King Soopers|BJ's Wholesale Club|Food 4 Less|Smith's|Piggly Wiggly|Market Basket|Tops Friendly Markets|Family Dollar|Dollar General|Sam's Club)$/i;
const exclude=/\b(dog|cat|pet|puppy|kitten|plant.based|vegan|non.dairy|dairy.free|butter chicken|cheese cake|cheesecake|milkshake|apple sauce|apple cider|milk alternative|soy beverage|oat beverage|almond beverage|almond butter|body wash|shower gel|soap|shampoo|cream cheese frosting|lotion|body|candy|cookies?|chocolate bars?|milk chocolate|chips|juice|drink|cider|pie|cake|sauce|broth|soup|pizza|shakes?|almond milk|oat milk|soy milk|coconut milk|peanut butter|ice cream|syrup|flavou?red|toys?|treats?|beer|wine|vodka|cigarettes?|tobacco|detergent|diapers|baby formula)\b/i;
export const staples={meat:'chicken',dairy:'milk',vegetables:'carrots',fruits:'apples',grains:'bread'};
export function area(country,input){
 if(!['US','CA'].includes(country))return '';
 const code=input.trim().toUpperCase().replace(/\s/g,'');
 if(country==='CA'&&code==='REGINA')return 'S4P3Y2';
 if(country==='US'&&['NEWYORK','NYC'].includes(code))return '10001';
 return (country==='CA'?/^[ABCEGHJKLMNPRSTVXY]\d[ABCEGHJKLMNPRSTVWXYZ]\d[ABCEGHJKLMNPRSTVWXYZ]\d$/:/^\d{5}$/).test(code)?code:'';
}
export function parseFlyer(i,country,code,now,full=false){
 if(!i||i.item_type!=='flyer'||(!full&&i._L1!=='Food, Beverages & Tobacco')||!chains.test(i.merchant_name)||!Number.isSafeInteger(i.id)||i.id<=0)return null;
 const n=typeof i.name==='string'?i.name.trim():'';
 if(!n||n.length>200||(!full&&exclude.test(n))||i.pre_price_text||/member|must buy|when you buy|coupon|limit|with card|minimum|buy \d|scene\+|optimum|digital|mix.*match|points|each when/i.test(i.sale_story||''))return null;
 const food=i._L1==='Food, Beverages & Tobacco';
 const group=(food&&!exclude.test(n)&&Object.keys(groups).find(k=>groups[k].test(n)))||
   (full?(food?'grocery':'household'):null);
 const price=i.current_price,from=Date.parse(i.valid_from),to=Date.parse(i.valid_to);
 if(!group||typeof price!=='number'||!(price>0&&price<1000)||Math.abs(price*100-Math.round(price*100))>1e-6||!(from<=now&&now<to))return null;
 const suffix=String(i.post_price_text||'').trim().toLowerCase().replace(/\.$/,'');
 if(!/^(?:\/?(?:ea|each|lb|lbs|kg|100 ?g)|per (?:lb|kg|100 ?g))?$/.test(suffix))return null;
 const label=suffix.replace(/^(\/|per )/,'').replace(/^lbs$/,'lb');
 const unit=!label||['ea','each'].includes(label)?'advertised item (check size)':label;
 const url=i.clipping_image_url;
 if(typeof url!=='string'||url.length>1800||(!/^https:\/\/[a-z0-9-]+\.wishabi\.net\/page_items\/[0-9]+\/[0-9]+\/[a-zA-Z0-9_-]+\.(jpg|png|webp)$/.test(url)&&!/^https:\/\/flipp-image-retrieval\.flipp\.com\/api\/[\w-]+\?Policy=[^#\s]+$/.test(url)))return null;
 const where=code==='S4P3Y2'?'Regina S4P 3Y2':code==='10001'?'New York 10001':code;
 return {id:-i.id,retailer:i.merchant_name,product_name:n,food_group:group,country,currency:country==='CA'?'CAD':'USD',price_minor:Math.round(price*100),
   source_key:'flyer:'+country+':'+code,store_location:where+' flyer area',availability:'verified',unit_quantity:1,unit_label:unit,
   source_url:url+'#'+country+'-'+code,verified_at:new Date(now).toISOString(),expires_at:new Date(Math.min(to,now+86400000)).toISOString()};
}
export async function searchFlyers(country,code,query,group='all',request=fetch,full=false){
 if(!area(country,code)||area(country,code)!==code||!query||query.length>80)throw Error('Invalid search');
 const params=new URLSearchParams({locale:country==='CA'?'en-ca':'en-us',postal_code:code,q:query});
 const r=await request('https://backflipp.wishabi.com/flipp/items/search?'+params,{signal:AbortSignal.timeout(8000),redirect:'error',cache:'no-store'});
 if(!r.ok)throw Error('Flyer HTTP '+r.status);
 const data=await r.json();
 if(!Array.isArray(data.items))throw Error('Invalid flyer response');
 const now=Date.now(),rows=new Map();
 for(const i of data.items){
  const row=parseFlyer(i,country,code,now,full);
  if(row&&(group==='all'||group===row.food_group)&&query.toLowerCase().split(/\s+/).every(word=>row.product_name.toLowerCase().includes(word.replace(/s$/,'')))){
   rows.set([row.retailer,row.product_name.toLowerCase(),row.price_minor,row.unit_label].join('|'),row);
  }
 }
 return [...rows.values()];
}
