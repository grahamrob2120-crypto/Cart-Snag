import {feed,covered} from '../../../lib/area-feed';
import {area} from '../../../lib/flyers.mjs';
export async function POST(req:Request){
 try{
  const {country,postal}=await req.json();
  if(typeof postal!=='string'||postal.length>14||!area(country,postal))return Response.json({error:'Enter a Canadian postal code or US ZIP code.'},{status:400});
  const c=await feed(country,postal);
  return Response.json({counts:c.counts,total:c.total,checked:c.checked,available:covered(c)},{headers:{'Cache-Control':'no-store'}});
 }catch{return Response.json({error:'Unable to confirm local coverage. Please retry.'},{status:503})}
}
