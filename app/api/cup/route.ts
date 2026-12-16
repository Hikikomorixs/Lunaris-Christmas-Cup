import { z } from "zod";
import { organizer, permitted, reply, unavailable } from "../../../lib/auth";
import { saveCup, readCup } from "../../../lib/store";
import { validate } from "../../../lib/cup";
export const dynamic='force-dynamic';
const score=z.number().int().min(0).max(3);
const payload=z.object({
 version:z.number().int().min(0).max(1e8),
 cup:z.object({
  players:z.array(z.object({name:z.string().trim().min(1).max(24),icon:z.number().int().min(0).max(9)})).length(10),
  matches:z.array(z.object({time:z.string().length(5),scores:z.tuple([score,score]),bo:z.union([z.literal(1),z.literal(3),z.literal(5)]),status:z.enum(['live','done','soon'])})).length(9),
  date:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),demo:z.boolean(),map:z.string().trim().min(1).max(44),rules:z.string().trim().max(700)
 })
});
export async function GET(){
  try{
    return Response.json({...await readCup(),admin:false},{
      headers:{'Cache-Control':'public, max-age=0, must-revalidate','Vercel-CDN-Cache-Control':'public, s-maxage=2'}
    });
  }catch{return unavailable()}
}
export async function PUT(req:Request){
 try{
   if(!permitted(req) || !(await organizer())) return reply({error:'Edycja wymaga zalogowania jako organizator.'},403);
   if(!req.headers.get('content-type')?.startsWith('application/json')) return reply({error:'Wymagany JSON.'},415);
   const raw=await req.text();
   if(raw.length>16000) return reply({error:'Zbyt dużo danych.'},413);
   let input;
   try{input=payload.parse(JSON.parse(raw))}catch{return reply({error:'Sprawdź dane turnieju.'},400)}
   const {cup,version}=input, error=validate(cup);
   if(error) return reply({error},400);
   if(!await saveCup(cup,version)) return reply({error:'Dane zmieniły się w innym oknie. Odśwież stronę przed ponowną edycją.'},409);
   return reply({cup,version:version+1,admin:true});
 }catch{return unavailable()}
}
