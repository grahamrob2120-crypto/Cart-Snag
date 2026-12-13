import test from 'node:test';
import assert from 'node:assert/strict';
import {area,parseFlyer,searchFlyers} from '../lib/flyers.mjs';
const now=Date.now();
const row={name:'Fresh chicken breast',merchant_name:'Safeway',item_type:'flyer',_L1:'Food, Beverages & Tobacco',current_price:6.88,post_price_text:'/lb',id:123,
valid_from:new Date(now-60000).toISOString(),valid_to:new Date(now+60000).toISOString(),clipping_image_url:'https://f.wishabi.net/page_items/1/2/extra_large.jpg'};
const parse=(overrides={})=>parseFlyer({...row,...overrides},'CA','S4P3Y2',now);
test('postal and ZIP codes stay in selected country',()=>{
 assert.equal(area('CA','s4p 3y2'),'S4P3Y2');assert.equal(area('US','02120'),'02120');
 assert.equal(area('CA','90210'),'');assert.equal(area('US','S4P 3Y2'),'');
});
test('reject invalid dates, prices, conditional deals and unsafe ad links',()=>{
 for(const invalid of [{valid_to:new Date(now).toISOString()},{valid_from:'bad'},{current_price:0},{current_price:1.999},{pre_price_text:'2 for'},{post_price_text:'with card'},{sale_story:'Member only'},{clipping_image_url:'https://fake.invalid'},{merchant_name:'Pet Valu'}])assert.equal(parse(invalid),null);
});
test('five groups and advertised units',()=>{
 for(const [name,group] of [['Chicken legs','meat'],['Whole milk','dairy'],['Potatoes','vegetables'],['Fresh apples','fruits'],['Brown rice','grains']])assert.equal(parse({name}).food_group,group);
 assert.equal(parse().unit_label,'lb');assert.equal(parse().price_minor,688);
 for(const name of ['Dog chicken treats','Non-dairy cheese','Plant-based milk','Apple cider','Milk chocolate'])assert.equal(parse({name}),null);
});
test('filter duplicate ads, unrelated food and empty results',async()=>{
 const request=async()=>Response.json({items:[row,row,{...row,name:'Bread'}]});
 const found=await searchFlyers('CA','S4P3Y2','chicken','all',request);
 assert.equal(found.length,1);
 assert.equal((await searchFlyers('CA','S4P3Y2','milk','all',request)).length,0);
});
import {parseWalmart} from '../lib/store-catalog.mjs';
test('whole-store search includes pantry and non-food products outside featured groups',async()=>{
 for(const [name,category,group] of [['Peanut butter','Food, Beverages & Tobacco','grocery'],['Laundry detergent','Home & Garden','household']]){
  const request=async()=>Response.json({items:[{...row,name,_L1:category}]});
  const found=await searchFlyers('CA','S4P3Y2',name,'all',request,true);
  assert.equal(found[0].food_group,group);
 }
});
test('national catalog cannot introduce default-store prices or sponsored links',()=>{
 const item={sellerType:'INTERNAL',name:'Pasta',canonicalUrl:'/en/ip/Pasta/123?classType=REGULAR',priceInfo:{linePrice:'$2.99'}};
 const items=[item,{...item,canonicalUrl:'/en/ip/Pasta/987',isSponsoredFlag:true},{...item,canonicalUrl:'https://invalid.example'}];
 const data={props:{pageProps:{initialData:{searchResult:{itemStacks:[{items}]}}}}};
 assert.deepEqual(parseWalmart('<script id="__NEXT_DATA__">'+JSON.stringify(data)+'</script>','pasta'),[{name:'Pasta',url:'https://www.walmart.ca/en/ip/Pasta/123'}]);
});
