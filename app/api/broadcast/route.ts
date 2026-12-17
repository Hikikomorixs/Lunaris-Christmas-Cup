import {z} from 'zod';
import {MAX_PLAYERS} from '../../../lib/cup';
import {allowedStudio,permitted,reply,unavailable} from '../../../lib/auth';
import {readBroadcast,setBoard,setPicks} from '../../../lib/store';
import champions from '../../../lib/champions.json';

const ids=new Set(champions.map(ch=>ch.id));
const champion=z.string().refine(id=>ids.has(id)).nullable();
const payload=z.object({
  id:z.number().int().min(0).max(2*MAX_PLAYERS-2), pair:z.tuple([champion,champion]), intro:z.boolean(),
  version:z.number().int().nonnegative(),rev:z.string().max(64)
}).strict();
export const dynamic='force-dynamic';
export async function GET(){
  try{return reply({...await readBroadcast(),now:Date.now()})}
  catch{return unavailable()}
}
export async function PUT(req:Request){
  try{
    if(!permitted(req)||!await allowedStudio())return reply({error:'Dostęp do studia wygasł. Poproś o nowy link.'},403);
    const input=payload.safeParse(await req.json().catch(()=>null));
    if(!input.success)return reply({error:'Niepoprawny wybór bohaterów.'},400);
    const {id,pair,intro,version,rev}=input.data;
    if(intro&&(!pair[0]||!pair[1]))return reply({error:'Wybierz obu bohaterów.'},400);
    const saved=await setPicks(id,pair,intro,version,rev);
    if(!saved)return reply({error:'Mecz lub wybór uległ zmianie. Sprawdź najnowszy stan i spróbuj ponownie.'},409);
    return reply({...saved,now:Date.now()});
  }catch{return unavailable()}
}

const board=z.enum(['upper','lower','finals']);
const changeBoard=z.object({board,previous:board}).strict();
export async function PATCH(req:Request){
  try{
    if(!permitted(req)||!await allowedStudio())return reply({error:'Dostęp do studia wygasł. Zaloguj się ponownie lub poproś o nowy link.'},403);
    const input=changeBoard.safeParse(await req.json().catch(()=>null));
    if(!input.success)return reply({error:'Nieprawidłowy widok drabinki.'},400);
    const saved=await setBoard(input.data.board,input.data.previous);
    if(!saved)return reply({error:'Widok zmienił się w innym oknie. Sprawdź bieżący wybór.'},409);
    return reply({...saved,now:Date.now()});
  }catch{return unavailable()}
}
