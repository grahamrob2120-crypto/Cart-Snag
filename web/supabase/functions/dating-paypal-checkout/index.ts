const headers={"Content-Type":"application/json","Cache-Control":"no-store","Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info","Access-Control-Allow-Methods":"POST,OPTIONS"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response(null,{headers});
 if(req.method!=="POST")return reply({error:"Method not allowed"},405);
 const authorization=req.headers.get("Authorization");
 if(!authorization?.startsWith("Bearer "))return reply({error:"Sign in first"},401);
 try{
  const response=await fetch("https://cart-snag-preview.vercel.app/api/paypal/subscriptions",{
   method:"POST",redirect:"error",signal:AbortSignal.timeout(50000),
   headers:{Authorization:authorization,"Content-Type":"application/json"},
   body:JSON.stringify({app:"meet"})
  });
  return reply(await response.json(),response.status);
 }catch{return reply({error:"Payment service unavailable"},503)}
});
