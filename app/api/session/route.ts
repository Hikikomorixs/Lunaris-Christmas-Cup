import { configured, login, logout, organizer, permitted, reply, unavailable } from '../../../lib/auth';
import { readCup } from '../../../lib/store';

export const dynamic='force-dynamic';

export async function GET(){
  try{
    if(!await organizer()) return reply({error:'Zaloguj się ponownie.'},401);
    return reply({...await readCup(),admin:true});
  }catch{return unavailable()}
}
export async function POST(req:Request){
  if(!permitted(req)) return reply({error:'Odmowa dostępu.'},403);
  if(!configured) return reply({error:'Logowanie nie zostało jeszcze skonfigurowane.'},503);
  if(!req.headers.get('content-type')?.startsWith('application/json') || Number(req.headers.get('content-length'))>2048)
    return reply({error:'Nieprawidłowe dane.'},400);
  const input=await req.json().catch(()=>null);
  if(typeof input?.password!=='string' || input.password.length>256) return reply({error:'Nieprawidłowe dane.'},400);
  try{
    const code=await login(req,input.password);
    if(code===429) return reply({error:'Zbyt wiele prób. Spróbuj ponownie za 5 minut.'},429);
    if(code!==200) return reply({error:'Nieprawidłowe hasło.'},401);
    return reply({ok:true});
  }catch{return unavailable()}
}
export async function DELETE(req:Request){
  if(!permitted(req)) return reply({error:'Odmowa dostępu.'},403);
  try{await logout();return reply({ok:true})}catch{return unavailable()}
}
