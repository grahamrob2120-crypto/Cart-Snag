import {feed} from '../../../lib/area-feed';
import {area} from '../../../lib/flyers.mjs';
import { NextRequest, NextResponse } from 'next/server';
import { isFoodGroup } from '../../../lib/catalog';
export const runtime = 'nodejs';
export async function GET(request: NextRequest) {
  const url = process.env.SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY;
  if (!url || !anonKey) return NextResponse.json({ error: 'Service unavailable' }, { status: 503 });
  const token = request.headers.get('authorization');
  if (!token?.startsWith('Bearer ') || token.length > 4096 || !token.slice(7).trim()) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
  // Validate identity and paid entitlement on the server; a bearer token alone is insufficient.
  let userId: string;
  try {
    const identity = await fetch(new URL('/auth/v1/user', url), {
      headers: { apikey: anonKey, authorization: token }, cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    });
    if (!identity.ok) return NextResponse.json({ error: 'Invalid or expired session' }, { status: 401 });
    const user: unknown = await identity.json();
    if (!user || typeof user !== 'object' || !('id' in user) ||
        typeof user.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(user.id))
      return NextResponse.json({ error: 'Invalid session' }, { status: 401 });
    userId = user.id;
    const membershipUrl = new URL('/rest/v1/cart_snag_subscriptions', url);
    membershipUrl.searchParams.set('select', 'status,current_period_end,environment');
    membershipUrl.searchParams.set('user_id', 'eq.' + userId);
    membershipUrl.searchParams.set('status', 'eq.active');
    membershipUrl.searchParams.set('environment','eq.live');
    membershipUrl.searchParams.set('current_period_end','gt.'+new Date().toISOString());
    membershipUrl.searchParams.set('limit', '1');
    const membership = await fetch(membershipUrl, {
      headers: { apikey: anonKey, authorization: token },
      cache: 'no-store', signal: AbortSignal.timeout(10000),
    });
    if (!membership.ok) return NextResponse.json({ error: 'Membership verification unavailable' }, { status: 503 });
    const records: unknown = await membership.json();
    if (!Array.isArray(records)) return NextResponse.json({ error: 'Membership verification unavailable' }, { status: 503 });
    const entitled = records.some((record: unknown) => {
      if (!record || typeof record !== 'object' || !('environment' in record) || record.environment !== 'live' ||
          !('status' in record) || record.status !== 'active' || !('current_period_end' in record)) return false;
      const end = record.current_period_end;
      return typeof end === 'string' && Number.isFinite(Date.parse(end)) && Date.parse(end) > Date.now();
    });
    if (!entitled) return NextResponse.json({ error: 'Active membership required' }, { status: 403 });
  } catch {
    return NextResponse.json({ error: 'Membership verification unavailable' }, { status: 503 });
  }
  const group = request.nextUrl.searchParams.get('group');
  const country = request.nextUrl.searchParams.get('country');
  const search = (request.nextUrl.searchParams.get('q') ?? '').trim();
  const store = (request.nextUrl.searchParams.get('store') ?? '').trim();
  if (store.length > 120 || /[\u0000-\u001f\u007f]/.test(store)) return NextResponse.json({ error: 'Invalid store location' }, { status: 400 });
  if (search.length > 80 || /[\u0000-\u001f\u007f]/.test(search)) return NextResponse.json({ error: 'Invalid product search' }, { status: 400 });
  if ((group !== 'all' && group!=='grocery' && group!=='household' && !isFoodGroup(group)) || (country !== 'CA' && country !== 'US')) return NextResponse.json({ error: 'Invalid search filters' }, { status: 400 });
  try {
    const now = Date.now();
    const recent = new Date(now - 24 * 60 * 60 * 1000).toISOString();
    const params = new URLSearchParams({ verified_at: 'gte.' + recent, availability:'eq.verified',currency:country==='CA'?'eq.CAD':'eq.USD',price_minor:'gt.0',select: 'id,country,availability,store_latitude,store_longitude,retailer,store_location,product_name,food_group,currency,price_minor,unit_quantity,unit_label,source_url,verified_at,expires_at', country: 'eq.' + country, expires_at: 'gt.' + new Date().toISOString(), order: request.nextUrl.searchParams.get('sort')==='recent'?'verified_at.desc,id.asc':'price_minor.asc,id.asc', limit: '1000' });
    params.append('verified_at','lte.'+new Date(now).toISOString());
    if(group!=='all') params.set('food_group','eq.'+group);
    const coords=request.headers.get('x-shopping-area');
    let near: ((a:unknown,b:unknown)=>boolean)|undefined;
    if(coords!==null){
      if(!/^-?\d{1,2}\.\d{2},-?\d{1,3}\.\d{2}$/.test(coords))return NextResponse.json({error:'Invalid location'},{status:400});
      const [lat,lon]=coords.split(',').map(Number);
      if(Math.abs(lat)>90||Math.abs(lon)>180)return NextResponse.json({error:'Invalid location'},{status:400});
      const r=Math.PI/180,width=.24/Math.max(.001,Math.cos((Math.abs(lat)+.24)*r));
      params.append('store_latitude','gte.'+(lat-.24));params.append('store_latitude','lte.'+(lat+.24));
      if(Math.abs(lon)+width<180){
        params.append('store_longitude','gte.'+(lon-width));params.append('store_longitude','lte.'+(lon+width));
      }
      near=(a,b)=>typeof a==='number'&&typeof b==='number'&&Math.abs(a)<=90&&Math.abs(b)<=180&&
        Math.sin((lat-a)*r/2)**2+Math.cos(lat*r)*Math.cos(a*r)*Math.sin((lon-b)*r/2)**2<=Math.sin(25/12742)**2;
    }
    if(!near&&!store)return NextResponse.json({error:'Choose a city or enable nearby search'},{status:400});
    const safeSearch = search.replace(/[*,().%_\\]/g, '').trim();
    const safeStore = store.replace(/[*,().%_\\]/g, '').trim();
    if (store && !safeStore) return NextResponse.json({ error: 'Enter a valid store location' }, { status: 400 });
    if (safeStore) params.set('store_location', 'ilike.*' + safeStore + '*');
    if (search && !safeSearch) return NextResponse.json({ error: 'Enter a searchable product name' }, { status: 400 });
    if (safeSearch) params.set('product_name', 'ilike.*' + safeSearch + '*');
    if(!near&&!area(country,store))return NextResponse.json({error:'Enter a postal or ZIP code.'},{status:400});
    const remote=near?null:await feed(country,store,search,group,false);
    const catalog=Array.isArray(remote?.catalog)?remote.catalog.filter((x:{name:string;url:string})=>typeof x?.name==='string'&&typeof x.url==='string'&&x.url.startsWith('https://www.walmart.ca/en/ip/')):[];
    const result = near ? await fetch(url + '/rest/v1/cart_snag_offers?' + params.toString(), { headers: { apikey: anonKey, authorization: token }, cache: 'no-store', signal: AbortSignal.timeout(10000) }) : Response.json(remote.offers);
    if (!result.ok) return NextResponse.json({ error: result.status === 401 ? 'Session expired' : 'Offers unavailable', offers: [] }, { status: result.status === 401 ? 401 : 503 });
    const data: unknown = await result.json();
    if (!Array.isArray(data)) return NextResponse.json({ error: 'Invalid offers response', offers: [] }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
    // On-demand flyer rows are stamped while the upstream request is in flight.
    const receivedAt = Date.now();
    const offers = data.filter((offer): offer is Record<string, unknown> => {
      if (!offer || typeof offer !== 'object') return false;
      const row = offer as Record<string, unknown>;
      const verified = typeof row.verified_at === 'string' ? Date.parse(row.verified_at) : NaN;
      const source = typeof row.source_url === 'string' ? row.source_url : '';
      const expiry = typeof row.expires_at === 'string' ? Date.parse(row.expires_at) : NaN;
      let validSource = false;
      try { const parsed = new URL(source); validSource = parsed.protocol === 'https:' && Boolean(parsed.hostname) && !parsed.username && !parsed.password; } catch { /* invalid source */ }
      return row.country===country && row.availability==='verified' && (!near||near(row.store_latitude,row.store_longitude)) && validSource && Number.isFinite(expiry) && expiry > receivedAt && Number.isFinite(verified) && verified >= receivedAt - 86400000 && verified <= receivedAt &&
        typeof row.price_minor === 'number' && Number.isSafeInteger(row.price_minor) && row.price_minor > 0 &&
        (isFoodGroup(row.food_group)||row.food_group==='grocery'||row.food_group==='household') && (group==='all'||row.food_group === group) && row.currency === (country === 'CA' ? 'CAD' : 'USD') &&
        typeof row.unit_quantity === 'number' && Number.isFinite(row.unit_quantity) && row.unit_quantity > 0;
    });
    if(request.nextUrl.searchParams.get('sort')==='recent')offers.sort((a,b)=>Date.parse(String(b.verified_at))-Date.parse(String(a.verified_at)));
    return NextResponse.json({ catalog,offers:offers.map(({store_latitude,store_longitude,...item})=>item), message: offers.length ? undefined : 'Unavailable at this time' }, { headers: { 'Cache-Control': 'no-store' } });
  } catch { return NextResponse.json({ error: 'Offers unavailable', offers: [] }, { status: 503 }); }
}
