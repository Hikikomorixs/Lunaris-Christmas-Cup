import 'server-only';
import { cookies } from 'next/headers';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { checkAccess, rotateAccess, allowAttempt, hasSession, ready, session } from './store';

const password=process.env.ORGANIZER_PASSWORD ?? '';
const secure=!!process.env.VERCEL || process.env.NODE_ENV==='production';
const cookie=secure?'__Host-lunaris':'lunaris-dev';
const lifetime=12*60*60;
const options={httpOnly:true,secure,sameSite:'strict',path:'/'} as const;
export const configured=ready && password.trim().length>=16 && password.length<=256;

const digest=(s:string)=>createHash('sha256').update(s).digest();
const key=(value:string)=>createHmac('sha256',password).update('session:'+value).digest('hex');
export function permitted(req:Request){
  const origin=req.headers.get('origin');
  const site=req.headers.get('sec-fetch-site');
  if(!origin || (site && site!=='same-origin') || req.headers.get('x-cup-edit')!=='1') return false;
  const protocol=secure?'https:':new URL(req.url).protocol;
  return origin===protocol+'//'+req.headers.get('host') ||
    (!process.env.VERCEL && origin==='http://'+req.headers.get('host') && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin));
}
export async function organizer(){
  if(!configured) return false;
  const value=(await cookies()).get(cookie)?.value;
  return !!value && /^[a-f0-9]{64}$/.test(value) && await hasSession(key(value));
}
export async function login(req:Request,input:string){
  const ip=process.env.VERCEL ? req.headers.get('x-vercel-forwarded-for')?.split(',')[0].trim() : 'local';
  if(!await allowAttempt(digest(ip||'unknown').toString('hex'))) return 429;
  if(!configured || !timingSafeEqual(digest(input),digest(password))) return 401;
  const jar=await cookies();
  const value=randomBytes(32).toString('hex');
  await session(key(value),lifetime);
  jar.set(cookie,value,{...options,maxAge:lifetime});
  return 200;
}
export async function logout(){
  const jar=await cookies();
  const value=jar.get(cookie)?.value;
  if(configured && value) await session(key(value),0);
  jar.set(cookie,'',{...options,maxAge:0});
}
export function reply(body:unknown,status=200){
  return Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
}
export const unavailable=()=>reply({error:'Nie udało się połączyć z bazą. Spróbuj ponownie.'},503);

// A separate revocable grant for the broadcast desk. It cannot be used to edit the cup.
const studioCookie=secure?'__Host-lunaris-studio':'lunaris-studio-dev';
const validGrant=async (value?:string)=>!!(configured && value && /^[a-f0-9]{64}$/.test(value) && await checkAccess(key('studio:'+value)));
export async function allowedStudio(){
  return await organizer() || await validGrant((await cookies()).get(studioCookie)?.value);
}
export async function invite(revoke:boolean){
  const value=revoke?'':randomBytes(32).toString('hex');
  await rotateAccess(value?key('studio:'+value):'',lifetime);
  return value;
}
export async function accept(value:string){
  if(!await validGrant(value))return false;
  (await cookies()).set(studioCookie,value,{...options,maxAge:lifetime});
  return true;
}
