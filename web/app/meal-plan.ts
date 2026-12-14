export const foods:Record<string,[number,string,string]>={
 Rice:[65,'g dry','Cook in water according to the package. Rest covered for 5 minutes and fluff.'],
 Pasta:[85,'g dry','Boil in water according to the package. Drain, saving a little cooking water.'],
 Potatoes:[200,'g','Dice and simmer in water until fork tender, about 15 minutes. Drain.'],
 Tortillas:[2,'pieces','Warm in a dry skillet for 20 seconds per side.'],
 Chicken:[120,'g cooked','Use fully cooked chicken. Shred and heat through according to the package.'],
 Eggs:[2,'eggs','Beat and scramble in a nonstick pan until fully set.'],
 'Canned beans':[120,'g drained','Drain, rinse and warm through with a splash of water.'],
 'Canned lentils':[120,'g drained','Drain, rinse and heat through in a small saucepan.'],
 Tofu:[120,'g','Cube and brown in a nonstick skillet, turning occasionally, about 8 minutes.'],
 Broccoli:[80,'g','Cut into florets and steam until tender, about 5 minutes.'],
 Carrots:[70,'g','Thinly slice and steam until tender, about 7 minutes.'],
 Spinach:[50,'g','Wilt in a pan with a splash of water for 2 minutes.'],
 Tomatoes:[100,'g','Chop and simmer for 10 minutes, crushing with a spoon to make a sauce.'],
 Peas:[70,'g','Simmer in water until cooked through, then drain.'],
 Onion:[35,'g','Finely dice and soften in a covered pan with a little water for 6 minutes.'],
 Cheddar:[20,'g','Grate and sprinkle over the hot filling just before serving.']
};
export type Row={name:string;price:string;serves:string;coupon:string;home:boolean;expires?:string;source?:string};
export function cents(s:string){
 return /^(?:\d{1,7}(?:\.\d{0,2})?|\.\d{1,2})$/.test(s)?Math.round(Number(s)*100):NaN;
}
export function plan(rows:Row[],people:number,budget:string,now:number){
 const cap=cents(budget);
 if(!Number.isInteger(people)||people<1||people>100||!(cap>0))return {error:'Enter a positive budget and 1 to 100 people.'};
 if(rows.length<2)return {error:'Choose at least two different ingredients.'};
 const sources=rows.filter(r=>!r.home&&r.source).map(r=>r.source);
 if(new Set(sources).size!==sources.length)return {error:'Use a saved offer only once.'};
 const names=rows.map(r=>r.name);
 if(names.some(n=>!foods[n])||new Set(names).size!==names.length)return {error:'Choose a different ingredient for each pack.'};
 const lines=rows.map(r=>{
  const price=cents(r.price),coupon=cents(r.coupon||'0'),serves=Number(r.serves);
  const packs=r.home?0:Math.ceil(people/serves);
  const valid=r.home||((!r.source||Date.parse(r.expires||'')>now)&&price>0&&coupon>=0&&coupon<=price&&Number.isSafeInteger(serves)&&serves>0);
  return {...r,packs,cost:r.home?0:packs*price-coupon,valid};
 });
 const bad=lines.find(l=>!l.valid);
 if(bad)return {error:bad.source&&!(Date.parse(bad.expires||'')>now)?'Refresh the expired or undated offer for '+bad.name+'.':'Check the pack price, whole servings and coupon for '+bad.name+'.'};
 const total=lines.reduce((sum,l)=>sum+l.cost,0);
 const base=['Tortillas','Pasta','Rice','Potatoes'].find(n=>names.includes(n));
 const filling=names.filter(n=>n!==base&&n!=='Cheddar');
 const title=base==='Tortillas'?'Warm wraps':base==='Pasta'?'Pasta':base==='Rice'?'Rice bowls':base==='Potatoes'?'Warm potato plates':'Skillet supper';
 const finish=base==='Tortillas'?'Divide the filling among the warm tortillas and roll tightly.':base==='Pasta'?'Toss the toppings with the pasta, adding a spoonful of cooking water to coat.':base?'Spoon the warm toppings over the '+base.toLowerCase()+'.':'Combine the cooked ingredients in a skillet and warm through together.';
 return {lines,total,cap,title:title+' with '+(filling.slice(0,2).join(' and ')||'cheddar').toLowerCase(),finish};
}