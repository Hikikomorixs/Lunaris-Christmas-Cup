import 'server-only';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { format, opponents, sample, winner, type Board, type Cup } from './cup';

import type {CastState,Selection,Pair} from './air';

const url=process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const token=process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const local=!process.env.VERCEL && !url && !token &&
  (process.env.NODE_ENV==='development' || process.env.LUNARIS_LOCAL==='1');
export const ready=local || !!(url?.startsWith('https://') && token);
const prefix='lunaris:christmas:';
const stateKey=prefix+'cup';

async function redis<T>(...command:(string|number)[]):Promise<T>{
  if(!ready || !url || !token) throw new Error('Storage unavailable');
  const response=await fetch(url,{
    method:'POST', cache:'no-store', redirect:'error', signal:AbortSignal.timeout(6000),
    headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
    body:JSON.stringify(command)
  });
  if(!response.ok) throw new Error('Storage request failed');
  const data=await response.json();
  if(data.error || !('result' in data)) throw new Error('Storage error');
  return data.result;
}

// Local development only. No filesystem writes on Vercel.
type LocalDB=Record<string,{value:string,until:number}>;
function onDisk<T>(operation:(db:LocalDB)=>T,write=true):T{
  const path=join(process.cwd(),'.data','cup.json');
  const db:LocalDB=existsSync(path)?JSON.parse(readFileSync(path,'utf8')):{};
  for(const key in db) if(db[key].until && db[key].until<=Date.now()) delete db[key];
  const result=operation(db);
  if(write){
    mkdirSync(join(process.cwd(),'.data'),{recursive:true});
    writeFileSync(path+'.new',JSON.stringify(db),{mode:0o600});
    renameSync(path+'.new',path);
  }
  return result;
}

async function stored(){
  const raw=local ? onDisk(db=>db[stateKey]?.value,false)
    : ready ? await redis<string|null>('GET',stateKey) : null;
  const data=raw?JSON.parse(raw):{cup:ready?sample:{...sample,demo:true},version:0};
  // Accept saved tournaments from the timed version. Keep raw intact for CAS.
  const cup:Cup=data.cup;
  if(raw)for(const match of cup.matches)if('time' in match)delete match.time;
  const board:Board=format(cup).sections.includes(data.board)?data.board:'upper';
  const state:CastState={cup,version:data.version,picks:data.picks??{},board};
  return {raw:raw||'',state};
}
export async function readCup(){
  const {state:{cup,version}}=await stored();
  return {cup,version};
}
export async function readBroadcast(){
  return (await stored()).state;
}

// Compare the entire record so neither a simultaneous score nor an OBS cue is lost.
// The organizer's version changes only for tournament edits.
async function commit(raw:string,next:CastState){
  const value=JSON.stringify(next);
  if(local) return onDisk(db=>{
    if((db[stateKey]?.value||'')!==raw)return false;
    db[stateKey]={value,until:0};
    return true;
  });
  return (await redis<number>('EVAL',`
    local current=redis.call('GET',KEYS[1]) or ''
    if current~=ARGV[1] then return 0 end
    redis.call('SET',KEYS[1],ARGV[2])
    return 1`,1,stateKey,raw,value))===1;
}

export async function saveCup(cup:Cup,version:number,confirmReset=false){
  for(let n=0;n<3;n++){
    const {raw,state}=await stored();
    if(state.version!==version)return false;
    const prev=state.cup,picks:CastState['picks']={};
    if(prev.players.length!==cup.players.length||!!prev.double!==!!cup.double){
      if(cup.matches.some(m=>m.status!=='soon')||
        (!confirmReset&&!prev.demo&&prev.matches.some(m=>m.status!=='soon')))return 'reset';
      // IDs change when a different number of players enter the bracket.
      const board=format(cup).sections.includes(state.board)?state.board:'upper';
      if(await commit(raw,{cup,version:version+1,picks:{},board}))return true;
      continue;
    }
    for(const id of format(cup).nums){
      const a=prev.matches[id],b=cup.matches[id],entry=state.picks[id];
      const old=opponents(prev,id),players=opponents(cup,id);
      const samePair=prev.date===cup.date && prev.demo===cup.demo &&
        players.every((p,i)=>p>=0 && old[i]===p && prev.players[p].name===cup.players[p].name);
      if(b.status==='done' && (a.status!=='done'||winner(a)!==winner(b))){
        picks[id]={pair:samePair&&entry?entry.pair:[null,null],intro:0,won:Date.now(),rev:crypto.randomUUID()};
      }else if(entry && samePair && a.scores.join()===b.scores.join() && !(a.status==='live' && b.status==='soon')){
        picks[id]=entry;
      }
    }
    if(await commit(raw,{cup,version:version+1,picks,board:state.board}))return true;
  }
  return false;
}

// Switching the on-air board never changes the tournament version or match cues.
export async function setBoard(board:Board,previous:Board){
  for(let n=0;n<3;n++){
    const {raw,state}=await stored();
    if(!format(state.cup).sections.includes(board))return false;
    if(state.board===board)return state;
    if(state.board!==previous)return false;
    const updated={...state,board};
    if(await commit(raw,updated))return updated;
  }
  return false;
}

export async function setPicks(id:number,pair:Pair,intro:boolean,version:number,rev:string){
  const {raw,state}=await stored();
  if(state.version!==version || (state.picks[id]?.rev??'')!==rev)return false;
  if(id>format(state.cup).final||!state.cup.matches[id]||state.cup.matches[id].status==='done'||opponents(state.cup,id).includes(-1))return false;
  const next:Selection={pair,intro:intro?Date.now():0,won:0,rev:crypto.randomUUID()};
  state.picks[id]=next;
  return await commit(raw,state)?state:false;
}

const accessKey=prefix+'studio-key';
export async function rotateAccess(value:string,ttl:number){
  if(local)return onDisk(db=>{
    if(value)db[accessKey]={value,until:Date.now()+ttl*1000};
    else delete db[accessKey];
  });
  if(value)await redis('SET',accessKey,value,'EX',ttl);
  else await redis('DEL',accessKey);
}
export async function checkAccess(value:string){
  const saved=local?onDisk(db=>db[accessKey]?.value,false):await redis<string|null>('GET',accessKey);
  return !!saved && saved===value;
}

export async function hasSession(id:string){
  const key=prefix+'session:'+id;
  return local?onDisk(db=>!!db[key],false):(await redis<number>('EXISTS',key))===1;
}
export async function session(id:string,seconds:number){
  const key=prefix+'session:'+id;
  if(local) return onDisk(db=>{
    if(seconds) db[key]={value:'1',until:Date.now()+seconds*1000};
    else delete db[key];
  });
  if(seconds) await redis('SET',key,1,'EX',seconds);
  else await redis('DEL',key);
}
export async function allowAttempt(id:string){
  const key=prefix+'login:'+id;
  const count=local ? onDisk(db=>{
    const entry=db[key]??{value:'0',until:Date.now()+300000};
    entry.value=String(Number(entry.value)+1);
    db[key]=entry;
    return Number(entry.value);
  }) : await redis<number>('EVAL',`
    local n=redis.call('INCR',KEYS[1])
    if n==1 then redis.call('EXPIRE',KEYS[1],300) end
    return n`,1,key);
  return count<=8;
}
