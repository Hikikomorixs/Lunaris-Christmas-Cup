'use client';
import {useAir} from '../../on-air';
import {Bracket,Crest} from '../../bracket';
import {type CastFeed,matchOrder} from '../../../lib/air';
import {type Board,type Cup,boardName,nameOf,opponents,label,format,datePL,playerCount,winner} from '../../../lib/cup';

export default function BracketScreen({initial,fixed}:{initial?:CastFeed,fixed?:Board}){
 const {feed,id:airId,cue,offline}=useAir(undefined,initial);
 if(!feed)return <main className="bracket-screen waiting">Lunaris Christmas Cup</main>;
 const c=feed.cup,plan=format(c);
 const requested=fixed??feed.board;
 const view=plan.sections.includes(requested)?requested:'upper';
 const rows=view==='lower'?plan.lowerRows:view==='finals'?4:plan.rows;

 return <main className={'bracket-screen hub depth-'+rows}>
   <div className="backdrop" aria-hidden><div className="vista"/><div className="poppy"/><div className="braum"/></div>
   <div className="board-heading">
     <h1>Lunaris <em>Christmas Cup</em></h1>
     <div>{c.double?boardName[view]:'1 vs 1'} {c.demo&&' · Demo'} <span>·</span> {playerCount(c.players.length)} <span>·</span> {datePL(c.date)}</div>
   </div>
   <Bracket cup={c} view={view}/>
   <div className="board-info">
    {offline?<span>Ostatnie zapisane wyniki</span>:<BoardInfo cup={c} view={view} recent={cue?.kind==='win'?airId:undefined}/>}
   </div>
 </main>
}

function BoardInfo({cup:c,view,recent}:{cup:Cup,view:Board,recent?:number}){
 const plan=format(c);
 const {live,ready,waiting,done}=matchOrder(c,view);
 const last=done[done.length-1];
 const completed=!waiting.length&&!live.length&&!ready.length;
 const id=recent!==undefined&&plan.board[recent]===view?recent:
   live[0]??ready[0]??(completed?last:undefined);
 if(id===undefined)return <span>{view==='finals'?'Czekamy na finalistów':'Czekamy na wyniki poprzednich meczów'}</span>;
 const m=c.matches[id],win=winner(m),[a,b]=opponents(c,id);
 if(win!==-1){
   const title=id===plan.final?'Zwycięzca turnieju':completed&&id===last?
     (view==='lower'?'Zwycięzca dolnej drabinki':'Zwycięzca górnej drabinki'):label(c,id)+' · Zwycięzca';
   return <><span>{title}</span>
     <strong><Crest player={c.players[win===0?a:b]}/>{nameOf(c,id,win)}</strong><b>{m.scores[win]} : {m.scores[1-win]}</b></>;
 }
 return <><span className={m.status}>{m.status==='live'?'Na żywo':'Następny mecz'} <i>·</i> {label(c,id)}</span>
   <strong><Crest player={c.players[a]}/>{nameOf(c,id,0)}</strong><b>{m.status==='live'?m.scores.join(' : '):'vs'}</b>
   <strong>{nameOf(c,id,1)}<Crest player={c.players[b]}/></strong></>;
}
