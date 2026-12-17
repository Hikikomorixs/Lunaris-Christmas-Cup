'use client';
import {useState,type CSSProperties} from 'react';
import {ShieldQuestionMark,Check,CheckCheck,Trophy} from 'lucide-react';
import {type Board,boardName,type Cup,type Player,type Match,format,opponents,nameOf,states,label,winner} from '../lib/cup';
import {featured} from '../lib/air';
import './bracket.css';

type Open=(modal:{kind:'match';id:number})=>void;

export function Crest({player}:{player?:Player}) {
 return player ? <img className="crest" alt="" src={'/clash-'+player.icon+'.png'}/> : <ShieldQuestionMark className="crest unknown" strokeWidth={1.4}/>;
}
export function MatchStatus({match:m}:{match:Match}) {
 return <span className={'status '+m.status}>{m.status==='live'?<><i/>Na żywo</>:m.status==='done'?<><CheckCheck/>Zakończony</>:states.soon}</span>;
}
function Card({cup:c,id,open}:{cup:Cup,id:number,open?:Open}) {
 const m=c.matches[id],won=winner(m);
 const Tag=open?'button':'div';
 const compact=!open&&format(c).rows>=16;
 const display=(k:number)=>{
   const name=nameOf(c,id,k);
   return compact?name.replace('Zwycięzca ','W · ').replace('Przegrany z górnej','P · Góra').replace('Przegrany ','P · ').replace('Wygrany ','W · ').replace('barażu ','B '):name;
 };
 return <Tag className={'game '+m.status+(id===format(c).final?' final':'')} onClick={open?()=>open({kind:'match',id}):undefined} aria-label={[label(c,id),nameOf(c,id,0),nameOf(c,id,1),'Mecz '+(id+1),states[m.status],...(m.status==='soon'?[]:[m.scores.join(' do ')]),'BO'+m.bo].join(', ')}>
   <span className="box">
    {opponents(c,id).map((player,k)=><span key={k} className={'line '+(won===k?'won':won>=0?'lost':player<0?'empty':'')}>
     <Crest player={c.players[player]}/><span className={player>=0 && c.players[player].name.length>12?"player-name long":"player-name"}>{player<0?display(k):c.players[player].name}</span>
     {won===k&&<Check className="check" strokeWidth={2.6}/>}
     <b>{m.status==='soon'?'–':m.scores[k]}</b>
    </span>)}
   </span>
   <span className="under">{m.status==='soon'?<span>Mecz {id+1}</span>:<MatchStatus match={m}/>}<span>BO{m.bo}</span></span>
 </Tag>
}

export function Bracket({cup:c,open,view}:{cup:Cup,open?:Open,view?:Board}){
 const plan=format(c),{sections,board,stageOf}=plan;
 const [chosen,setBoard]=useState<Board>();
 const active=featured(c);
 const current=view??chosen??board[active];
 const phases=plan.rounds.map((_,i)=>i).filter(i=>board[plan.rounds[i][0]]===current);
 const rows=current==='lower'?plan.lowerRows:current==='finals'?4:plan.rows;
 return <div className={'draw draw-'+current+(phases.length>4?' dense':'')}>
  {open&&c.double&&<div className="board-tabs" aria-label="Drabinki">{sections.map(section=>
    <button key={section} aria-pressed={section===current} onClick={()=>setBoard(section)}>{boardName[section]}</button>
  )}</div>}
  <Tree key={current} cup={c} open={open} rows={rows} phases={phases}
    active={phases.includes(stageOf[active])?stageOf[active]:phases.find(i=>plan.rounds[i].some(k=>c.matches[k].status!=='done'))??phases[phases.length-1]}/>
 </div>;
}
function Tree({cup:c,open,rows,phases,active}:{cup:Cup,open?:Open,rows:number,phases:number[],active:number}){
 const {stages,rounds,positions,final,next}=format(c);
 const [selection,select]=useState<number|null>(null);
 const round=selection??active;
 const win=winner(c.matches[final]),large=rows>4||phases.length>5;
 return <div className={'bracket'+(large?' large':'')+(selection!==null?' focus-stage':'')}>
  {open&&<div className="round-tabs" aria-label="Runda">
    {large&&<button className="all-rounds" aria-pressed={selection===null} onClick={()=>select(null)}>Cała drabinka</button>}
    {phases.map(i=><button key={i} aria-pressed={i===round} className={selection===null?'default-round':''} onClick={()=>select(i)}>{stages[i]}</button>)}
  </div>}
  <div className="tree-viewport">
   <div className="tree" style={{'--cols':phases.length,'--rows':rows} as CSSProperties}>
    {phases.map(i=><section key={i} className={'phase'+(i===round?' current':'')+(rounds[i].includes(final)?' final-phase':'')}>
     <h2 className="phase-label">{rounds[i].includes(final)&&!c.double?'Wielki finał':stages[i]}</h2>
     <div className="tracks">
      {rounds[i].map(id=>{
        const {span,start,link,offset}=positions[id];
        return <div className={'slot slot-'+id} key={id} style={{gridRow:start+' / span '+span,'--span':span} as CSSProperties}>
          {id===final&&<div className="prize"><img src="/cup.png" alt="Puchar Freljordu"/></div>}
          <Card cup={c} id={id} open={open}/>
          {link==='feed'&&<div className="feed" aria-hidden/>}
          {(link==='branch'||link==='elbow')&&<div className={'branch '+link+(offset&&offset>0?' downward':'')} aria-hidden><i/></div>}
          {open&&id!==final&&<span className="destination">{label(c,id)} · awans do {format(c).targets[next[id]]}</span>}
          {id===final&&win!==-1&&<div className="victor"><Trophy/>Zwycięzca<strong>{nameOf(c,final,win)}</strong></div>}
        </div>;
      })}
     </div>
    </section>)}
   </div>
  </div>
 </div>;
}
