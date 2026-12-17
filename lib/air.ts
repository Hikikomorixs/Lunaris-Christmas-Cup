import {format,MAX_PLAYERS,opponents,type Board,type Cup} from './cup';
export type Pair=[string|null,string|null];
export type Selection={pair:Pair;intro:number;won:number;rev:string};
export type CastState={cup:Cup;version:number;board:Board;picks:Record<number,Selection|undefined>};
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
export function matchOrder(c:Cup,view?:Board){
  const live:number[]=[],ready:number[]=[],waiting:number[]=[],done:number[]=[];
  const plan=format(c);
  for(const id of plan.order){
    if(view&&plan.board[id]!==view)continue;
    const status=c.matches[id].status;
    if(status==='live')live.push(id);
    else if(status==='done')done.push(id);
    else if(opponents(c,id).includes(-1))waiting.push(id);
    else ready.push(id);
  }
  return {live,ready,waiting,done};
}
export function featured(c:Cup){
  const {live,ready}=matchOrder(c);
  return live[0]??ready[0]??format(c).final;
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
