import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.57.0/+esm';
const supabase = createClient('https://cymrqyxknfocewznwpcn.supabase.co','sb_publishable_DyjUfhmrSzg3nGe06OV8Rw_lwmHV4hA');
const $ = id => document.getElementById(id);
const localISODate = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
const groups=[['Meat','🥩'],['Seafood','🐟'],['Dairy','🧀'],['Eggs','🥚'],['Vegetables','🥦'],['Fruits','🍓'],['Grains','🌾'],['Bakery','🍞'],['Frozen foods','🧊'],['Canned goods','🥫'],['Snacks','🍿'],['Beverages','🥤'],['Condiments','🫙'],['Spices','🌶️'],['Baking supplies','🧁'],['Household','🏠'],['Cleaning','🧹'],['Laundry','🧺'],['Paper products','🧻'],['Personal care','🧴'],['Baby care','🍼'],['Pet supplies','🐾']];const mealGroups=['Meat','Dairy','Vegetables','Fruits','Grains'];
let user=null, mode='login', country='CA',receiptRows=[],privateLoadVersion=0,displayedAccountId=null;const currentYear=new Date().getFullYear();for(let year=currentYear;year>=currentYear-5;year--){const option=document.createElement('option');option.value=String(year);option.textContent=String(year);$('receiptYear').append(option)}
const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node};
function msg(text,error=false){$('status').textContent=text;$('status').classList.toggle('error',error)}
function money(value){return new Intl.NumberFormat(country==='CA'?'en-CA':'en-US',{style:'currency',currency:country==='CA'?'CAD':'USD'}).format(Number(value)||0)}
function showAuth(){ $('authBox').classList.remove('hidden');$('authBox').scrollIntoView({behavior:'smooth',block:'center'});}
function updateAuthUI(){ if(displayedAccountId!==user?.id){loadVerifiedPrices();privateLoadVersion++;receiptRows=[];$('receiptList').replaceChildren();$('watchList').replaceChildren();renderReceiptSummary();displayedAccountId=user?.id??null} $('memberArea').classList.toggle('hidden',!user);$('guestCallout').classList.toggle('hidden',!!user);$('accountButton').classList.toggle('hidden',!!user);$('signOut').classList.toggle('hidden',!user);$('authBox').classList.add('hidden');$('userEmail').textContent=user?.email||'';if(user)loadPrivate();}
function updateMode(next){mode=next;$('authSubmit').textContent=mode==='login'?'Sign in':'Create account';$('loginTab').className='btn '+(mode==='login'?'':'light');$('registerTab').className='btn '+(mode==='register'?'':'light');$('password').autocomplete=mode==='login'?'current-password':'new-password';$('password').minLength=mode==='register'?8:0}
function openFlyers(){
 $('verifiedPricesSection').scrollIntoView({behavior:'smooth',block:'start'});
 loadVerifiedPrices(true);
}
function distanceKm(a,b,c,d){
 const rad=Math.PI/180;
 const x=Math.sin((a-c)*rad/2)**2+Math.cos(a*rad)*Math.cos(c*rad)*Math.sin((b-d)*rad/2)**2;
 return 12742*Math.asin(Math.sqrt(Math.min(1,x)));
}
function retailerSearch(root,term,market){
 const links=market==='CA'?[['Walmart Canada','https://www.walmart.ca/search?q='],['Real Canadian Superstore','https://www.realcanadiansuperstore.ca/search?search-bar=']]:
 [['Walmart US','https://www.walmart.com/search?q='],['Target','https://www.target.com/s?searchTerm=']];
 const box=el('div','card');
 box.append(el('strong','',term?'Search retailers for “'+term+'”':'Browse retailers'),el('p','fine','Choose your local store on the retailer site to confirm prices and stock.'));
 for(const [name,base] of links){
  const link=el('a','btn light small',name+' ↗');
  link.href=base+encodeURIComponent(term);link.target='_blank';link.rel='noopener noreferrer';
  link.style.display='inline-block';link.style.margin='4px';box.append(link);
 }
 root.append(box);
}
async function loadVerifiedPrices(search=false){
 const request=++priceLoadVersion,market=country,root=$('verifiedPrices');
 const term=$('searchInput').value.trim().slice(0,100);
 const status=el('p','notice','Select Find deals to check stores within 25 km using your location.');
 root.replaceChildren(status);
 if(search!==true)return;
 retailerSearch(root,term,market);
 if(!user){status.textContent='Sign in with an active membership to check nearby verified prices.';return}
 const current=()=>request===priceLoadVersion&&country===market;
 status.textContent='Checking your location…';
 let coords;
 try{
  ({coords}=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{enableHighAccuracy:true,timeout:10000,maximumAge:60000})));
  if(!Number.isFinite(coords.accuracy)||coords.accuracy>5000)throw Error('Low accuracy');
 }catch{
  if(current())status.textContent='Unavailable at this time. Allow precise location and retry, or choose a retailer.';
  return;
 }
 if(!current())return;
 const {latitude:lat,longitude:lon}=coords;
 status.textContent='Checking nearby prices…';
 const now=new Date().toISOString(),currency=market==='CA'?'CAD':'USD';
 const matches=[],group=({fruits:'fruit',vegetables:'vegetables',meat:'meat',dairy:'dairy',grains:'grains'})[term.toLowerCase()];
 const width=0.24/Math.max(0.001,Math.cos((Math.abs(lat)+0.24)*Math.PI/180));
 try{
  for(let offset=0;offset<5000;offset+=250){
   let query=supabase.from('cart_snag_offers')
    .select('id,product_name,food_group,retailer,store_location,store_latitude,store_longitude,price_minor,currency,verified_at,expires_at')
    .eq('country',market).eq('currency',currency).eq('availability','verified')
    .gt('expires_at',now).lte('verified_at',now).gt('price_minor',0)
    .gte('store_latitude',lat-0.24).lte('store_latitude',lat+0.24);
   if(Math.abs(lon)+width<180)query=query.gte('store_longitude',lon-width).lte('store_longitude',lon+width);
   if(typeof group==='string')query=query.eq('food_group',group);
   else if(term)query=query.ilike('product_name','%'+term.replace(/[\\%_]/g,x=>'\\'+x)+'%');
   const {data,error}=await query.order('price_minor').order('id').range(offset,offset+249).abortSignal(AbortSignal.timeout(10000));
   if(!current())return;
   if(error||!Array.isArray(data))throw Error('Offer query failed');
   for(const item of data){
    const {store_latitude:a,store_longitude:b,price_minor:price}=item;
    if(!Number.isFinite(a)||!Number.isFinite(b)||Math.abs(a)>90||Math.abs(b)>180||!Number.isSafeInteger(price)||price<=0||item.currency!==currency||!(Date.parse(item.verified_at)<=Date.now()&&Date.parse(item.expires_at)>Date.now()))continue;
    const km=distanceKm(lat,lon,a,b);
    if(km<=25)matches.push({item,km});
    if(matches.length===60)break;
   }
   if(matches.length===60||data.length<250)break;
  }
 }catch{
  if(current())status.textContent='Unavailable at this time. Could not retrieve nearby prices. Retry or choose a retailer.';
  return;
 }
 if(!current())return;
 status.textContent=matches.length?'Nearby offers in '+currency+' · straight-line distance':'Unavailable at this time. No matching offers available to this account within 25 km. Check your membership or try a retailer.';
 const list=document.createDocumentFragment();
 for(const {item,km} of matches){
  const row=el('div','entry'),detail=el('div');
  detail.append(el('strong','',item.product_name),el('p','fine',item.retailer+' · '+item.store_location+' · '+km.toFixed(1)+' km · verified '+new Date(item.verified_at).toLocaleString()));
  row.append(detail,el('strong','price',money(item.price_minor/100)));list.append(row);
 }
 status.after(list);
}
function renderGroups(){const root=$('categories');root.replaceChildren();for(const [name,icon] of groups){const card=el('button','card');card.style.textAlign='left';card.append(el('div','emoji',icon),el('h3','',name),el('p','muted','Find current retailer offers'));card.addEventListener('click',()=>{$('searchInput').value=name;openFlyers()});root.append(card)}}
async function loadPrivate(){if(!user)return;const version=++privateLoadVersion,requestUserId=user.id,requestCountry=country;await Promise.all([loadReceipts(version,requestUserId,requestCountry),loadWatches(version,requestUserId,requestCountry)]);}
async function loadReceipts(version=privateLoadVersion,requestUserId=user?.id,requestCountry=country){if(!requestUserId)return;const data=[];let offset=0;while(true){const {data:page,error}=await supabase.from('receipts').select('id,store_name,total,savings,purchased_at,country_code,image_path').eq('user_id',requestUserId).eq('country_code',requestCountry).order('purchased_at',{ascending:false}).order('id',{ascending:false}).range(offset,offset+499);if(version!==privateLoadVersion||requestUserId!==user?.id||requestCountry!==country)return;if(error){msg(error.message,true);return}data.push(...page);if(page.length<500)break;offset+=500;}
 receiptRows=data;renderReceiptSummary();
 const list=$('receiptList');list.replaceChildren();if(!data.length){list.append(el('p','muted','No receipts yet in this country.'));return}
 for(const r of data){const row=el('div','entry');const label=el('div');label.append(el('strong','',r.store_name),el('div','fine',r.purchased_at+' · '+money(r.total)+' total · '+money(r.savings)+' saved'));const actions=el('div','tools');if(r.image_path){const view=el('button','btn light small','View photo');view.addEventListener('click',async()=>{const ownerId=user?.id,selectedCountry=country;if(!ownerId||!r.image_path.startsWith(ownerId+'/')){msg('Receipt photo does not belong to this account.',true);return}const {data,error}=await supabase.storage.from('receipt-images').createSignedUrl(r.image_path,60);if(ownerId!==user?.id||selectedCountry!==country)return;if(error)msg(error.message,true);else window.open(data.signedUrl,'_blank','noopener,noreferrer')});actions.append(view)}const remove=el('button','btn light small','Delete');remove.addEventListener('click',async()=>{const ownerId=user?.id,selectedCountry=country;if(!ownerId||(r.image_path&&!r.image_path.startsWith(ownerId+'/'))){msg('Receipt photo ownership mismatch.',true);return}if(!confirm('Delete this receipt?'))return;const {error}=await supabase.from('receipts').delete().eq('id',r.id).eq('user_id',ownerId).eq('country_code',selectedCountry);if(error){msg(error.message,true);return}if(user?.id!==ownerId||country!==selectedCountry)return;if(r.image_path){const {error:photoError}=await supabase.storage.from('receipt-images').remove([r.image_path]);if(photoError)msg('Receipt deleted, but its photo could not be removed. Please contact support.',true)}await loadReceipts()});actions.append(remove);row.append(label,actions);list.append(row)}
}
function renderReceiptSummary(){const year=Number($('receiptYear').value);const rows=receiptRows.filter(r=>Number(r.purchased_at.slice(0,4))===year);$('count').textContent=String(rows.length);$('spent').textContent=money(rows.reduce((s,r)=>s+Number(r.total),0));$('saved').textContent=money(rows.reduce((s,r)=>s+Number(r.savings),0))}
$('receiptYear').addEventListener('change',renderReceiptSummary);
$('exportReceipts').addEventListener('click',()=>{if(!user)return;const year=Number($('receiptYear').value);const rows=receiptRows.filter(r=>Number(r.purchased_at.slice(0,4))===year);const escapeCSV=v=>'"'+String(v??'').replace(/^[=+@-]/,match=>"'"+match).replaceAll('"','""')+'"';const content=[['Date','Store','Total','Savings','Country'],...rows.map(r=>[r.purchased_at,r.store_name,r.total,r.savings,r.country_code])].map(row=>row.map(escapeCSV).join(',')).join('\r\n');const blob=new Blob([content],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='cart-snag-receipts-'+country+'-'+year+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
async function loadWatches(version=privateLoadVersion,requestUserId=user?.id,requestCountry=country){if(!requestUserId)return;const {data,error}=await supabase.from('saved_searches').select('id,term,created_at').eq('user_id',requestUserId).eq('country_code',requestCountry).order('created_at',{ascending:false}).limit(100);if(version!==privateLoadVersion||requestUserId!==user?.id||requestCountry!==country)return;if(error){msg(error.message,true);return}
 const list=$('watchList');list.replaceChildren();if(!data.length){list.append(el('p','muted','Nothing on your watchlist yet.'));return}
 for(const r of data){const row=el('div','entry');const label=el('div');label.append(el('strong','',r.term),el('div','fine','Saved for future deal alerts'));const remove=el('button','btn light small','Remove');remove.addEventListener('click',async()=>{const ownerId=user?.id;if(!ownerId)return;const selectedCountry=country;const {error}=await supabase.from('saved_searches').delete().eq('id',r.id).eq('user_id',ownerId).eq('country_code',selectedCountry);if(user?.id!==ownerId||country!==selectedCountry)return;if(error)msg(error.message,true);else loadWatches()});row.append(label,remove);list.append(row)}
}
$('accountButton').addEventListener('click',showAuth);$('joinNow').addEventListener('click',()=>{updateMode('register');showAuth()});
$('loginTab').addEventListener('click',()=>updateMode('login'));$('registerTab').addEventListener('click',()=>updateMode('register'));
$('authForm').addEventListener('submit',async e=>{e.preventDefault();const email=$('email').value.trim(),password=$('password').value;$('authSubmit').disabled=true;try{const result=mode==='login'?await supabase.auth.signInWithPassword({email,password}):await supabase.auth.signUp({email,password,options:{emailRedirectTo:location.origin+location.pathname}});if(result.error)throw result.error;msg(mode==='login'?'Signed in.':result.data.session?'Account created.':'Account created. Check your email to confirm your address.');if(result.data.user&&result.data.session){user=result.data.user;updateAuthUI()}}catch(err){msg(err.message||'Authentication failed.',true)}finally{$('authSubmit').disabled=false}});
$('resetPassword').addEventListener('click',async()=>{const email=$('email').value.trim();if(!email){msg('Enter your email address first.',true);return}const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname});msg(error?error.message:'If an account exists, a password reset email will be sent.',!!error)});
supabase.auth.onAuthStateChange((event)=>{if(event==='PASSWORD_RECOVERY'){const password=prompt('Enter a new password (at least 8 characters)');if(password&&password.length>=8)supabase.auth.updateUser({password}).then(({error})=>msg(error?error.message:'Password updated.',!!error));else if(password)msg('Password must be at least 8 characters.',true)}});
$('signOut').addEventListener('click',async()=>{const {error}=await supabase.auth.signOut();if(error){msg(error.message,true);return}user=null;updateAuthUI();msg('Signed out.')});
$('country').addEventListener('change',()=>{country=$('country').value;loadVerifiedPrices();privateLoadVersion++;receiptRows=[];$('receiptList').replaceChildren();$('watchList').replaceChildren();renderReceiptSummary();if(user)loadPrivate();msg(country==='CA'?'Showing Canadian records in CAD.':'Showing US records in USD.')});
$('searchButton').addEventListener('click',()=>openFlyers());$('searchInput').addEventListener('keydown',e=>{if(e.key==='Enter')openFlyers()});
$('receiptForm').addEventListener('submit',async e=>{
 e.preventDefault();
 if(!user){showAuth();return}
 const ownerId=user.id,selectedCountry=country;
 const store=$('store').value.trim(),total=Number($('total').value),savings=Number($('savings').value),purchased_at=$('purchaseDate').value;
 if(store.length>160||!store||!/^\d{4}-\d{2}-\d{2}$/.test(purchased_at)||Number.isNaN(Date.parse(purchased_at+'T00:00:00Z'))||new Date(purchased_at+'T00:00:00Z').toISOString().slice(0,10)!==purchased_at||purchased_at>localISODate()||!Number.isFinite(total)||total<0||total>999999||!Number.isFinite(savings)||savings<0||savings>999999){msg('Check the receipt fields. Future dates and invalid amounts are not allowed.',true);return}
 const submit=$('receiptForm').querySelector('button[type=submit]');
 const file=$('receiptImage').files[0];
 if(file&&(file.size>5242880||!['image/jpeg','image/png','image/webp'].includes(file.type))){msg('Receipt image must be JPG, PNG or WebP under 5 MB.',true);return}
 submit.disabled=true;
 let image_path=null,receiptSaved=false;
 try{
  if(file){
   const ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[file.type];
   image_path=ownerId+'/'+crypto.randomUUID()+'.'+ext;
   const uploaded=await supabase.storage.from('receipt-images').upload(image_path,file,{contentType:file.type,upsert:false});
   if(uploaded.error)throw uploaded.error;
  }
  if(user?.id!==ownerId||country!==selectedCountry)throw new Error('Account or country changed. Please retry your receipt.');
  const {error}=await supabase.from('receipts').insert({user_id:ownerId,store_name:store,total,savings,purchased_at,country_code:selectedCountry,image_path});
  if(error)throw error;
  receiptSaved=true;
  if(user?.id===ownerId&&country===selectedCountry){
   $('receiptForm').reset();
   $('purchaseDate').value=localISODate();
   $('savings').value='0';
   msg('Receipt saved to your private account.');
   await loadReceipts();
  }
 }catch(err){
  msg(err?.message||'Unable to save receipt. Please try again.',true);
 }finally{
  if(image_path&&!receiptSaved){
   const {error:cleanupError}=await supabase.storage.from('receipt-images').remove([image_path]);
   if(cleanupError)msg('Receipt was not saved; uploaded photo cleanup failed. Contact support.',true);
  }
  submit.disabled=false;
 }
});
$('watchForm').addEventListener('submit',async e=>{e.preventDefault();if(!user){showAuth();return}const ownerId=user.id,selectedCountry=country,term=$('watchTerm').value.trim().toLowerCase();if(term.length<2||term.length>120){msg('Search terms must contain 2 to 120 characters.',true);return}const {error}=await supabase.from('saved_searches').insert({user_id:ownerId,term,country_code:selectedCountry});if(user?.id!==ownerId||country!==selectedCountry)return;if(error)msg(error.code==='23505'?'That item is already on your list.':error.message,error.code!=='23505');else{$('watchTerm').value='';msg('Item saved to your watchlist.');loadWatches()}});
async function startStripeCheckout(plan){
 if(!user){updateMode('login');showAuth();msg('Sign in before subscribing.',true);return}
 const button=$(plan==='monthly'?'checkoutMonthly':'checkoutAnnual');
 button.disabled=true;
 try{
  const {data:{session},error:sessionError}=await supabase.auth.getSession();
  if(sessionError||!session?.access_token)throw new Error('Your session expired. Sign in again.');
  const response=await fetch('https://cymrqyxknfocewznwpcn.supabase.co/functions/v1/cart-snag-stripe-checkout',{
   method:'POST',
   headers:{'content-type':'application/json','authorization':'Bearer '+session.access_token,'apikey':'sb_publishable_DyjUfhmrSzg3nGe06OV8Rw_lwmHV4hA'},
   body:JSON.stringify({plan,country})
  });
  const result=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(result.error||'Checkout is currently unavailable.');
  const url=new URL(result.url);
  if(url.protocol!=='https:'||!url.hostname.endsWith('.stripe.com'))throw new Error('Invalid Stripe checkout destination.');
  location.assign(url.href);
 }catch(error){msg(error?.message||'Checkout failed.',true);button.disabled=false}
}
$('checkoutMonthly').addEventListener('click',()=>startStripeCheckout('monthly'));
$('checkoutAnnual').addEventListener('click',()=>startStripeCheckout('annual'));
function renderPlannerMessage(id,message){$(id).replaceChildren(el('p','notice',message))}
$('portionForm').addEventListener('submit',event=>{
 event.preventDefault();
 const budget=Number($('portionBudget').value),portions=Number($('portionCount').value);
 if(!Number.isFinite(budget)||budget<=0||budget>100000||!Number.isInteger(portions)||portions<1||portions>100){renderPlannerMessage('portionResult','Enter a valid budget and portion count.');return}
 const lines=$('portionItems').value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 if(!lines.length||lines.length>60){renderPlannerMessage('portionResult','Enter 1 to 60 priced food items.');return}
 const items=[];
 for(const line of lines){
  const parts=line.split('|').map(x=>x.trim());
  if(parts.length!==4){renderPlannerMessage('portionResult','Use: food group | item | package price | portions per package.');return}
  const group=groups.find(g=>mealGroups.includes(g[0])&&g[0].toLowerCase()===parts[0].toLowerCase());
  const price=Number(parts[2]),yieldCount=Number(parts[3]);
  if(!group||!parts[1]||parts[1].length>80||!Number.isFinite(price)||price<=0||price>100000||!Number.isInteger(yieldCount)||yieldCount<1||yieldCount>10000){renderPlannerMessage('portionResult','Check food groups, names, prices, and package portions.');return}
  items.push({group:group[0],name:parts[1],priceCents:Math.round(price*100),yieldCount});
 }
 const budgetCents=Math.round(budget*100);
 const candidates=items.map(item=>({...item,quantity:Math.ceil(portions/item.yieldCount)})).filter(item=>item.priceCents>0&&item.priceCents*item.quantity<=budgetCents);
 if(!candidates.length){renderPlannerMessage('portionResult','Unavailable at this budget using the entered prices and required portions.');return}
 // Prefer a complete meal with a grain, vegetable and protein where possible.
 const categories=[['Meat','Dairy'],['Vegetables'],['Grains']];
 let best=null;
 for(const protein of [null,...candidates.filter(x=>categories[0].includes(x.group))]){
  for(const vegetable of [null,...candidates.filter(x=>x.group==='Vegetables')]){
   for(const grain of [null,...candidates.filter(x=>x.group==='Grains')]){
    const selected=[protein,vegetable,grain].filter(Boolean);
    if(!selected.length||new Set(selected.map(x=>x.name+'|'+x.group)).size!==selected.length)continue;
    const total=selected.reduce((sum,x)=>sum+x.priceCents*x.quantity,0);
    if(total>budgetCents)continue;
    const score=selected.length*100000000+total;
    if(!best||score>best.score)best={selected,total,score};
   }
  }
 }
 if(!best){renderPlannerMessage('portionResult','No affordable combination found.');return}
 const root=$('portionResult');root.replaceChildren();
 root.append(el('h3','','Suggested grocery basket'),el('p','',money(best.total/100)+' of '+money(budgetCents/100)+' budget · '+portions+' portions per selected food item'));
 for(const item of best.selected)root.append(el('p','',item.quantity+' × '+item.name+' ('+item.group+') — '+money(item.priceCents*item.quantity/100)));
 root.append(el('p','fine','Budget remaining: '+money((budgetCents-best.total)/100)+'. Package portions are user estimates. This is a grocery basket suggestion, not a nutritionally complete recipe or verified retailer quote.'));
});
$('travelForm').addEventListener('submit',event=>{
 event.preventDefault();
 const near=Number($('nearPrice').value),far=Number($('farPrice').value),distance=Number($('extraKm').value),rate=Number($('costPerKm').value);
 if([near,far,distance,rate].some(x=>!Number.isFinite(x)||x<0)||near>100000||far>100000||distance>10000||rate>100){renderPlannerMessage('travelResult','Enter valid nonnegative prices, distance and travel cost.');return}
 const basketSaving=Math.round((near-far)*100),travelCost=Math.round(distance*rate*100),net=basketSaving-travelCost;
 const recommendation=net>0?'Other store saves money after travel.':net<0?'Nearby store costs less overall.':'Both options cost the same under these assumptions.';const breakEven=rate>0&&basketSaving>0?' · Break-even extra distance: '+(basketSaving/100/rate).toFixed(1)+' km':' ';
 const root=$('travelResult');root.replaceChildren(el('h3','',recommendation),el('p','', 'Basket price difference: '+money(basketSaving/100)+' · Additional travel: '+money(travelCost/100)+' · Net saving: '+money(net/100)+breakEven),el('p','fine','Estimates use your own basket prices and extra round-trip distance. No live location, routing or price verification is used.'));
});
let priceLoadVersion=0;
$('refreshVerifiedPrices').addEventListener('click',openFlyers);
$('year').textContent=String(new Date().getFullYear());$('purchaseDate').max=localISODate();$('purchaseDate').value=localISODate();renderGroups();loadVerifiedPrices();$('searchInput').addEventListener('input',()=>loadVerifiedPrices());updateMode('login');
supabase.auth.onAuthStateChange((_event,session)=>{const next=session?.user||null;if(user?.id===next?.id)return;user=next;queueMicrotask(updateAuthUI)});
const {data:{user:currentUser},error:initError}=await supabase.auth.getUser();if(initError&&initError.name!=='AuthSessionMissingError')msg(initError.message,true);user=currentUser||null;updateAuthUI();