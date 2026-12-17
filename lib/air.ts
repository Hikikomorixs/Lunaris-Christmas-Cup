import {format,MAX_PLAYERS,opponents,type Cup} from './cup';
export type Pair=[string|null,string|null];
export type Selection={pair:Pair;intro:number;won:number;rev:string};
export type CastState={cup:Cup;version:number;picks:Record<number,Selection|undefined>};
export type CastFeed=CastState & {now:number};
export type Options={pinned?:number,flip:boolean,bottom:boolean};
export const INTRO_MS=6000,WIN_MS=8000;
export function latestWin(feed:CastFeed){
  let last:number|undefined,time=0;
  for(const id of format(feed.cup).nums){
    const stamp=feed.picks[id]?.won;
    if(stamp&&stamp>=time){last=id;time=stamp}
  }
  return last;
}
export function featured(c:Cup){
  const ordered=[...format(c).nums].sort((a,b)=>c.matches[a].time.localeCompare(c.matches[b].time));
  return ordered.find(i=>c.matches[i].status==='live')
    ?? ordered.find(i=>c.matches[i].status==='soon'&&!opponents(c,i).includes(-1)) ?? format(c).final;
}
export function readOptions(p:Record<string,string|string[]|undefined>):Options{
  const pinned=typeof p.mecz==='string' && /^[1-9]\d*$/.test(p.mecz) && Number(p.mecz)<2*MAX_PLAYERS ? Number(p.mecz)-1 : undefined;
  return {pinned,flip:p.zamien==='1',bottom:p.dol==='1'};
}
export function query({pinned,flip,bottom}:Options){
  const q=new URLSearchParams();
  if(pinned!==undefined)q.set('mecz',String(pinned+1));
  if(flip)q.set('zamien','1');
  if(bottom)q.set('dol','1');
  return q.toString()?'?'+q:'';
}
