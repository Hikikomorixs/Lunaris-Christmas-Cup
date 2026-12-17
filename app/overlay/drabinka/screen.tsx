'use client';
import {useEffect,useState} from 'react';
import {useAir} from '../../on-air';
import {Bracket,Crest} from '../../bracket';
import {type CastFeed,latestWin} from '../../../lib/air';
import {type Board,boardName,nameOf,opponents,label,format,datePL,playerCount,winner} from '../../../lib/cup';

export default function BracketScreen({initial,fixed}:{initial?:CastFeed,fixed?:Board}){
 const {feed,id,offline}=useAir(undefined,initial);
 const [turn,rotate]=useState(0);
 useEffect(()=>{
   rotate(0);
   if(fixed||!feed?.cup.double)return;
   const timer=setInterval(()=>rotate(k=>k+1),12000);
   return ()=>clearInterval(timer);
 },[feed?.version,feed?.cup.double,fixed]);
 if(!feed)return <main className="bracket-screen waiting">Lunaris Christmas Cup</main>;
 const c=feed.cup,plan=format(c),{final,board,sections}=plan,m=c.matches[id];
 const recent=latestWin(feed)??id;
 const main=m.status==='live'||board[id]==='finals'?board[id]:board[recent];
 const options=sections.filter(s=>s!=='finals'||main==='finals');
 const view=fixed&&sections.includes(fixed)?fixed:
   main==='finals'||m.status==='live'?main:options[(options.indexOf(main)+turn)%options.length];
 const rows=view==='lower'?plan.lowerRows:view==='finals'?4:plan.rows;
 const [a,b]=opponents(c,id),win=winner(m);
 return <main className={'bracket-screen hub depth-'+rows}>
   <div className="backdrop" aria-hidden><div className="vista"/><div className="poppy"/><div className="braum"/></div>
   <div className="board-heading">
     <h1>Lunaris <em>Christmas Cup</em></h1>
     <div>{c.double?boardName[view]:'1 vs 1'} {c.demo&&' · Demo'} <span>·</span> {playerCount(c.players.length)} <span>·</span> {datePL(c.date)}</div>
   </div>
   <Bracket cup={c} view={view}/>
   <div className="board-info">
    {offline?<span>Ostatnie zapisane wyniki</span>:win!==-1?
       <><span>{id===final?'Zwycięzca turnieju':label(c,id)+' · Zwycięzca'}</span>
         <strong><Crest player={c.players[win===0?a:b]}/>{nameOf(c,id,win)}</strong><b>{m.scores[win]} : {m.scores[1-win]}</b></>:
       <><span className={m.status}>{m.status==='live'?'Na żywo':'Następny mecz'} <i>·</i> {label(c,id)}</span>
       <strong><Crest player={c.players[a]}/>{nameOf(c,id,0)}</strong><b>{m.status==='live'?m.scores.join(' : '):m.time}</b>
       <strong>{nameOf(c,id,1)}<Crest player={c.players[b]}/></strong></>}
   </div>
 </main>
}
