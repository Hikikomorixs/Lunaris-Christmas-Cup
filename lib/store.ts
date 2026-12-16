import 'server-only';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { sample, type Cup } from './cup';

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

export async function readCup():Promise<{cup:Cup;version:number}>{
  const raw=local ? onDisk(db=>db[stateKey]?.value,false)
    : ready ? await redis<string|null>('GET',stateKey) : null;
  if(!raw) return {cup:sample,version:0};
  const {cup,version}=JSON.parse(raw);
  return {cup,version};
}

export async function saveCup(cup:Cup,version:number){
  const value=JSON.stringify({cup,version:version+1});
  if(local) return onDisk(db=>{
    const current=db[stateKey];
    if((current?JSON.parse(current.value).version:0)!==version) return false;
    db[stateKey]={value,until:0};
    return true;
  });
  // Compare and replace in a single Redis operation, even across instances.
  return (await redis<number>('EVAL',`
    local raw=redis.call('GET',KEYS[1])
    local version=raw and cjson.decode(raw).version or 0
    if version~=tonumber(ARGV[1]) then return 0 end
    redis.call('SET',KEYS[1],ARGV[2])
    return 1`,1,stateKey,version,value))===1;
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
