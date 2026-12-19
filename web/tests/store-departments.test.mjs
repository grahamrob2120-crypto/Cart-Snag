import test from 'node:test';
import assert from 'node:assert/strict';
import {parseFlyer} from '../../supabase/functions/cart-snag-flyers/flyers.mjs';
const item={name:'Laundry detergent',merchant_name:'Safeway',item_type:'flyer',_L1:'Household',id:112,current_price:4.99,valid_from:'2026-12-10',valid_to:'2026-12-19',clipping_image_url:'https://img.wishabi.net/page_items/1/2/sale.jpg'};
const parse=(extra={},full=true)=>parseFlyer({...item,...extra},'CA','S4P3Y2',Date.parse('2026-12-18'),full);
test('household products and other groceries without changing food mode',()=>{
 assert.equal(parse().food_group,'household');assert.equal(parse({},false),null);
 assert.equal(parse({name:'Potato chips',_L1:'Food, Beverages & Tobacco'}).food_group,'grocery');
 assert.equal(parse({name:'Apples',_L1:'Food, Beverages & Tobacco'}).food_group,'fruits');
});
test('conditional, expired and invalid prices stay out',()=>{
 for(const x of [{sale_story:'digital coupon'},{current_price:0},{valid_to:'2026-12-17'}])assert.equal(parse(x),null);
});
