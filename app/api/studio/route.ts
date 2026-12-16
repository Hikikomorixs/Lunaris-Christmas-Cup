import {accept,invite,organizer,permitted,reply,unavailable} from '../../../lib/auth';
export async function POST(req:Request){
  if(!permitted(req))return reply({error:'Odmowa dostępu.'},403);
  const input=await req.json().catch(()=>null);
  try{
    if(input?.action==='join' && typeof input.ticket==='string'){
      return await accept(input.ticket)?reply({ok:true}):reply({error:'Link wygasł lub został wycofany.'},403);
    }
    if(!await organizer())return reply({error:'Tylko dla organizatora.'},403);
    if(input?.action==='invite'||input?.action==='revoke')return reply({ticket:await invite(input.action==='revoke')});
    return reply({error:'Nieprawidłowe polecenie.'},400);
  }catch{return unavailable()}
}
