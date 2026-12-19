import React,{useEffect,useState} from 'react';
import {Pressable,ScrollView,Text,TextInput,Linking,View,StyleSheet} from 'react-native';
import * as Notifications from 'expo-notifications';
import {config,member,login,enable,disable} from './alerts';
import {couponPage} from './stores';
function Button({title,action,disabled}){
 return <Pressable accessibilityRole="button" disabled={disabled} onPress={action} style={[s.button,{opacity:disabled?0.5:1}]}><Text style={s.label}>{title}</Text></Pressable>
}
export default function App(){
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[signed,setSigned]=useState(false);
 const [area,setArea]=useState(null),[country,setCountry]=useState('CA'),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 async function run(fn){
  setBusy(true);setMessage('');
  try{await fn()}catch(e){setMessage(e.message||'Please retry.')}finally{setBusy(false)}
 }
 async function open(id){
  const cfg=await config();
  if(!cfg||cfg.user!==await member())throw Error('Sign in and refresh nearby stores.');
  const store=cfg.stores.find(x=>x.identifier===id);
  if(!store)throw Error('Refresh nearby stores to see this location.');
  await Linking.openURL(couponPage(store.name,cfg.country));
 }
 useEffect(()=>{
  let last;
  function tap(r){
   if(!r||last===r.notification.date)return;
   last=r.notification.date;
   Notifications.clearLastNotificationResponseAsync().catch(()=>{});
   run(()=>open(r.notification.request.content.data.store));
  }
  const listener=Notifications.addNotificationResponseReceivedListener(tap);
  run(async()=>{
   const cfg=await config();
   setArea(cfg);if(cfg)setCountry(cfg.country);
   try{const id=await member();setSigned(true);if(cfg&&cfg.user!==id){await disable();setArea(null)}}catch{setMessage('Sign in with an active subscription.')}
   tap(await Notifications.getLastNotificationResponseAsync());
  });
  return ()=>listener.remove();
 },[]);
 return <ScrollView style={{backgroundColor:'#07194c'}} contentContainerStyle={{padding:24,paddingVertical:70,gap:14}} keyboardShouldPersistTaps="handled">
 <Text style={{fontSize:16,color:'#ffe28b',fontWeight:'800'}}>G SOFTWARE DEVELOPMENTS</Text>
 <Text style={{fontWeight:'900',fontSize:38,color:'white'}}>Cart Snag</Text>
 <Text style={{color:'#ffe28b',fontSize:25,fontWeight:'800'}}>Store coupon alerts</Text>
 <Text style={s.text}>Get a phone alert near a grocery store. Tap it to open the retailer’s offers or a public web search. Check dates and local eligibility. Some offers require clipping or a loyalty account.</Text>
 {!signed?<View style={{gap:12}}>
 <TextInput style={s.input} accessibilityLabel="Email" keyboardType="email-address" autoCapitalize="none" placeholder="Email" value={email} onChangeText={setEmail}/>
 <TextInput style={s.input} accessibilityLabel="Password" secureTextEntry placeholder="Password" value={password} onChangeText={setPassword}/>
 <Button title="Sign in" disabled={busy} action={()=>run(async()=>{try{const id=await login(email,password);if(area&&area.user!==id){await disable();setArea(null)}setSigned(true)}finally{setPassword('')}})}/>
 </View>:<>
 <Button title={country==='CA'?'Canada · Switch to USA':'USA · Switch to Canada'} disabled={busy||!!area} action={()=>setCountry(country==='CA'?'US':'CA')}/>
 <Text style={s.text}>When you enable or refresh alerts, your approximate area goes to OpenStreetMap’s Overpass service. Your phone monitors up to 20 nearby stores within 12 km using background location, while the app is in the background. Reopen after force-closing the app. Arrivals require internet to check membership. Refresh after travel. Turn off alerts to change country.</Text>
 <Button title={area?'Refresh nearby stores':'Enable store alerts'} disabled={busy} action={()=>run(async()=>setArea(await enable(country)))}/>
 </>}
 {area&&<Button title="Turn off alerts" disabled={busy} action={()=>run(async()=>{await disable();setArea(null)})}/>}
 {signed&&<Button title="Sign out" disabled={busy} action={()=>run(async()=>{await disable(true);setArea(null);setSigned(false)})}/>}
 <Text accessibilityLiveRegion="polite" style={s.text}>{busy?'Checking…':message}</Text>
 {signed&&area&&<><Text style={s.text}>{area.stores.length} stores selected · Tap to check coupons</Text>
 {area.stores.map(x=><Button key={x.identifier} title={x.name} disabled={busy} action={()=>run(()=>open(x.identifier))}/>)}</>}
 <Button title="Open Cart Snag shopping" action={()=>run(()=>Linking.openURL('https://cart-snag-preview.vercel.app/'))}/>
 <Text accessibilityRole="link" style={s.text} onPress={()=>run(()=>Linking.openURL('https://www.openstreetmap.org/copyright'))}>Store data © OpenStreetMap contributors</Text>
 </ScrollView>
}
const s=StyleSheet.create({button:{backgroundColor:'#f3c653',borderRadius:18,padding:15},label:{color:'#07194c',textAlign:'center',fontSize:16,fontWeight:'800'},text:{color:'white',fontSize:16,lineHeight:23},input:{padding:15,backgroundColor:'white',color:'#07194c',borderRadius:14}});
