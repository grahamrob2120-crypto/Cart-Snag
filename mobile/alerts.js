import 'react-native-url-polyfill/auto';
import * as L from 'expo-location';
import * as N from 'expo-notifications';
import * as T from 'expo-task-manager';
import * as Vault from 'expo-secure-store';
import {Platform} from 'react-native';
import {createClient} from '@supabase/supabase-js';
import {nearby,eligible} from './stores';
function timeoutSignal(ms){const c=new AbortController();setTimeout(()=>c.abort(),ms);return c.signal}
const S={getItemAsync:Vault.getItemAsync,deleteItemAsync:Vault.deleteItemAsync,setItemAsync:(k,v)=>Vault.setItemAsync(k,v,{keychainAccessible:Vault.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY})};
const task='cart-snag-arrival', key='arrivalConfig';
const db=createClient('https://cymrqyxknfocewznwpcn.supabase.co','sb_publishable_DyjUfhmrSzg3nGe06OV8Rw_lwmHV4hA',{
 auth:{storage:{getItem:S.getItemAsync,setItem:S.setItemAsync,removeItem:S.deleteItemAsync},autoRefreshToken:false,persistSession:true,detectSessionInUrl:false}
});
export async function member(){
 const {data:{session},error}=await db.auth.getSession();
 if(error||!session)throw Error('Sign in with your Cart Snag account.');
 const {data,error:issue}=await db.from('cart_snag_subscriptions').select('id').eq('user_id',session.user.id).eq('status','active').eq('environment','live').gt('current_period_end',new Date().toISOString()).limit(1).abortSignal(timeoutSignal(8000));
 if(issue)throw Error('Cannot check membership. Check your connection.');
 if(!data.length)throw Error('An active Cart Snag subscription is required.');
 return session.user.id;
}
export async function login(email,password){
 const {error}=await db.auth.signInWithPassword({email:email.trim(),password});
 if(error)throw Error('Sign-in failed. Check your email, password and connection.');
 return member();
}
export async function config(){return JSON.parse(await S.getItemAsync(key)||'null')}
let queue=Promise.resolve();
function serial(fn){const next=queue.then(fn);queue=next.catch(()=>{});return next}
N.setNotificationHandler({handleNotification:async()=>({shouldShowBanner:true,shouldShowList:true,shouldPlaySound:true,shouldSetBadge:false})});
T.defineTask(task,({data,error})=>serial(async()=>{
 if(error||!data?.region)return;
 const cfg=await config();
 const store=cfg?.stores.find(s=>s.identifier===data.region.identifier);
 if(!store)return;
 const enter=data.eventType===L.GeofencingEventType.Enter;
 const send=eligible(store,enter,Date.now());
 store.inside=enter;
 if(send){
  try{
   if(await member()!==cfg.user)return;
   if(!(await N.getPermissionsAsync()).granted)return;
   await N.scheduleNotificationAsync({identifier:store.identifier,content:{title:'Check coupons at '+store.name,body:'Tap for online offers. Some require sign-in or clipping.',sound:'default',data:{store:store.identifier}},trigger:Platform.OS==='android'?{channelId:'coupons'}:null});
   store.last=Date.now();
  }catch{return}
 }
 await S.setItemAsync(key,JSON.stringify(cfg));
}));
export async function enable(country){
 const user=await member();
 if(Platform.OS==='android')await N.setNotificationChannelAsync('coupons',{name:'Store coupons',importance:N.AndroidImportance.HIGH});
 if(!(await N.requestPermissionsAsync()).granted)throw Error('Allow notifications in Settings for coupon alerts.');
 if(!(await L.requestForegroundPermissionsAsync()).granted||!(await L.requestBackgroundPermissionsAsync()).granted)throw Error('Choose Always or Allow all the time in location settings.');
 const {coords}=await L.getCurrentPositionAsync({accuracy:L.Accuracy.High});
 if(coords.accuracy==null||coords.accuracy>500)throw Error('Location is too imprecise. Try again outdoors.');
 const query='[out:json][timeout:12];nwr["shop"~"^(supermarket|grocery|wholesale)$"]["name"](around:13000,'+coords.latitude.toFixed(2)+','+coords.longitude.toFixed(2)+');out center 500;';
 const response=await fetch('https://overpass-api.de/api/interpreter',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'data='+encodeURIComponent(query),signal:timeoutSignal(18000)});
 if(!response.ok)throw Error('Store map unavailable. Try again later.');
 const stores=nearby((await response.json()).elements,coords);
 if(!stores.length)throw Error('No mapped grocery stores nearby. Try another area.');
 return serial(async()=>{
  const old=await config();
  const regions=stores.map(({name,...r})=>({...r,radius:110,notifyOnEnter:true,notifyOnExit:true}));
  const cfg={country,user,stores:stores.map(({identifier,name})=>{
   const prev=old?.user===user&&old.stores.find(s=>s.identifier===identifier);
   return {identifier,name,inside:!!prev?.inside,last:prev?.last||0};
  })};
  await S.setItemAsync(key,JSON.stringify(cfg));
  try{await L.startGeofencingAsync(task,regions)}
  catch(e){if(old)await S.setItemAsync(key,JSON.stringify(old));else await S.deleteItemAsync(key);throw e}
  return cfg;
 });
}
export function disable(logout=false){return serial(async()=>{
 await S.deleteItemAsync(key);
 await N.dismissAllNotificationsAsync();
 if(await L.hasStartedGeofencingAsync(task))await L.stopGeofencingAsync(task);
 if(logout)await db.auth.signOut({scope:'local'});
})}
