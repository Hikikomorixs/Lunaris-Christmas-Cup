'use client';
import {ShieldQuestionMark} from 'lucide-react';
import {useEffect,useRef,useState} from 'react';
import {label,format,opponents,nameOf,winner,type Cup} from '../lib/cup';
import {latestWin,featured,INTRO_MS,WIN_MS,type CastFeed,type Pair} from '../lib/air';
import champions from '../lib/champions.json';

export const heroes=champions;
export type Hero=typeof champions[number];
const byId=new Map(heroes.map(h=>[h.id,h]));
export const hero=(id:string|null)=>id?byId.get(id):undefined;
export const art=(h:Hero)=>'/champions/'+h.id+'.jpg';
export function Icon({character:h}:{character:Hero}){
  return <i className="champ-icon" aria-hidden style={{backgroundImage:'url(/champions/champion'+h.sheet+'.png)',backgroundPosition:(h.x/432*100)+'% '+(h.y/96*100)+'%'}}/>;
}

type Graphic={cup:Cup;id:number;flip:boolean;pair?:Pair};
export function Scorebar({cup:c,id,flip,pair=[null,null]}:Graphic){
  const m=c.matches[id], players=opponents(c,id),a=flip?1:0,b=1-a;
  function side(k:number){
    const player=c.players[players[k]],name=nameOf(c,id,k),ch=hero(pair[k]);
    return <div className={'cast-side'+(winner(m)===k?' winner':'')+(ch?' picked':'')}>
      {ch?<><img className="champ-strip" alt="" src={art(ch)}/><Icon character={ch}/></>:player?<img alt="" src={'/clash-'+player.icon+'.png'}/>:<ShieldQuestionMark/>}
      <div className="cast-identity">
        <strong style={{fontSize:Math.min(ch?3.2:3.75,47/Math.max(1,name.length))+'cqw'}}>{name}</strong>
        {ch&&<span>{ch.name}</span>}
      </div>
    </div>;
  }
  return <div className="scorebar" aria-live="polite">
    <div className="cast-row">
      {side(a)}
      <div className="cast-score">{m.status==='soon'?<em>vs</em>:<>{m.scores[a]}<span>:</span>{m.scores[b]}</>}</div>
      {side(b)}
    </div>
    <div className="cast-label">
      <b>Lunaris Christmas Cup</b>
      <span>{label(c,id)} · BO{m.bo}</span>
      <span className={'cast-'+m.status}>{m.status==='live'?'Na żywo':m.status==='done'?'Koniec':'Mecz '+(id+1)}</span>
      {c.demo&&<span>Demo</span>}
    </div>
  </div>;
}

export function Presentation({cup:c,id,pair=[null,null],flip,kind}:{kind:'win'|'intro'}&Graphic){
  const match=c.matches[id],win=winner(match),a=flip?1:0;
  if(kind==='win' && win!==-1){
    const h=hero(pair[win]),player=c.players[opponents(c,id)[win]],name=nameOf(c,id,win);
    return <div className="tv-winner" role="status">
      <div className={'victory-panel'+(h?'':' crest-only')}>
        <div className="victory-picture">{h?<img src={art(h)} alt=""/>:player&&<img src={'/clash-'+player.icon+'.png'} alt=""/>}</div>
        <div className="victory-type">
          <div className="tv-stage">{label(c,id)} · BO{match.bo}</div>
          <div className="tv-win">WINNER</div>
          <strong style={{fontSize:Math.min(9.4,62/name.length)+'cqw'}}>{name}</strong>
          <div className="tv-score"><b>{match.scores[win]} : {match.scores[1-win]}</b>{h&&<><Icon character={h}/>{h.name}</>}</div>
        </div>
      </div>
      <div className="tv-sign">Lunaris <em>Christmas Cup</em></div>
    </div>;
  }
  if(kind!=='intro'||!pair[0]||!pair[1])return null;
  return <div className="tv-versus" role="status">
    <div className="tv-round">{label(c,id)} · BO{match.bo} · Gra {1+match.scores[0]+match.scores[1]}</div>
    <div className="tv-versus-row">{[a,1-a].map(k=>{
      const h=hero(pair[k]),name=nameOf(c,id,k);
      return h&&<div className="tv-fighter" key={k}>
        <img src={art(h)} alt=""/>
        <div><span className="fighter-name" style={{fontSize:Math.min(2.4,50/name.length)+'cqw'}}>{name}</span><strong>{h.name}</strong></div>
      </div>;
    })}<div className="tv-vs">vs</div></div>
    <div className="tv-sign">Lunaris <em>Christmas Cup</em></div>
  </div>;
}

// Use the server clock only to reject expired events. Hold a fresh cue for its
// full duration on the OBS machine, independent of the next polling response.
type Cue={kind:'win'|'intro';id:number;rev:string;end:number};
export function useAir(pinned?:number,initial?:CastFeed){
  const [feed,setFeed]=useState(initial),[offline,setOffline]=useState(false);
  const [cue,setCue]=useState<Cue|null>(null);
  const last=useRef(-1),seen=useRef(new Set<string>());
  const since=useRef(0);
  function receive(next:CastFeed){
    if(next.now<since.current)return;
    since.current=next.now;
    setFeed(next);setOffline(false);
  }
  useEffect(()=>{
    let stop=false,pending=false;
    const controller=new AbortController();
    async function refresh(){
      if(stop||pending)return;
      pending=true;
      const request=new AbortController();
      const cancel=()=>request.abort();
      controller.signal.addEventListener('abort',cancel);
      const timeout=setTimeout(cancel,6500);
      try{
        const r=await fetch('/api/broadcast',{cache:'no-store',signal:request.signal});
        if(!r.ok)throw Error();
        const value:CastFeed=await r.json();
        if(!stop)receive(value);
      }catch{if(!stop)setOffline(true)}
      finally{clearTimeout(timeout);controller.signal.removeEventListener('abort',cancel);pending=false}
    }
    void refresh();
    const timer=setInterval(refresh,1500);
    return ()=>{stop=true;controller.abort();clearInterval(timer)};
  },[]);
  const pin=pinned!==undefined&&feed&&pinned<=format(feed.cup).final?pinned:undefined;
  const auto=feed?(pin??featured(feed.cup)):-1;
  const latest=feed?latestWin(feed):undefined;
  const result=latest===undefined?undefined:feed?.picks[latest];
  const newWin=feed&&result?.won&&!seen.current.has(result.rev)&&
    feed.now-result.won<(last.current===latest?WIN_MS:3500);
  const held=cue&&cue.kind==='win'&&cue.rev===feed?.picks[cue.id]?.rev&&Date.now()<cue.end;
  const id=pin??(newWin&&latest!==undefined?latest:held&&cue?cue.id:auto);
  const entry=feed?.picks[id];
  const active=cue&&cue.id===id&&entry?.rev===cue.rev?cue:null;
  useEffect(()=>{
    if(!feed)return;
    last.current=id;
    if(!entry||seen.current.has(entry.rev))return;
    if(entry.won||entry.intro){
      const kind=entry.won?'win':'intro',ms=entry.won?WIN_MS:INTRO_MS;
      seen.current.add(entry.rev);
      if(feed.now-(entry.won||entry.intro)<ms){
        setCue({id,kind,rev:entry.rev,end:Date.now()+ms});
      }
    }
  },[feed,id,entry]);
  useEffect(()=>{
    if(!cue)return;
    const timer=setTimeout(()=>setCue(null),Math.max(0,cue.end-Date.now()));
    return ()=>clearTimeout(timer);
  },[cue]);
  return {feed,id,entry,cue:active,receive,offline};
}
