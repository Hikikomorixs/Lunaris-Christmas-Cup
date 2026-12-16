'use client';
import {useEffect,useState} from 'react';
import {Copy, Check, ShieldQuestionMark} from 'lucide-react';
import {label,nums,opponents,nameOf,winner,type Cup} from '../lib/cup';
import {useFeed} from './use-feed';

type Options={pinned?:number,flip:boolean,bottom:boolean};
function featured(c:Cup){
  const ordered=[...nums].sort((a,b)=>c.matches[a].time.localeCompare(c.matches[b].time));
  return ordered.find(i=>c.matches[i].status==='live')
    ?? ordered.find(i=>c.matches[i].status==='soon'&&!opponents(c,i).includes(-1)) ?? 8;
}
function Scorebar({cup:c,pinned,flip}:{cup:Cup,pinned?:number,flip:boolean}){
  const id=pinned??featured(c);
  const m=c.matches[id], players=opponents(c,id),a=flip?1:0,b=1-a;
  function side(k:number){
    const player=c.players[players[k]],name=nameOf(c,id,k);
    return <div className={'cast-side'+(winner(m)===k?' winner':'')}>
      {player?<img alt="" src={'/clash-'+player.icon+'.png'}/>:<ShieldQuestionMark/>}
      <strong style={{fontSize:Math.min(3.75,50/Math.max(1,name.length))+'cqw'}}>{name}</strong>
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
      <span>{label(id)} · BO{m.bo}</span>
      <span className={'cast-'+m.status}>{m.status==='live'?'Na żywo':m.status==='done'?'Koniec':m.time}</span>
      {c.demo&&<span>Demo</span>}
    </div>
  </div>;
}
export function Broadcast(options:Options){
  const {snap}=useFeed(null,true,3000);
  return <main className={'broadcast'+(options.bottom?' bottom':'')}>
    {snap&&<Scorebar cup={snap.cup} {...options}/>}
  </main>;
}
export function StreamSetup({cup:c}:{cup:Cup}){
  const [match,pin]=useState(''),[flip,swap]=useState(false),[bottom,align]=useState(false);
  const [copied,mark]=useState(false),[origin,setOrigin]=useState('');
  useEffect(()=>setOrigin(window.location.origin),[]);
  const params=new URLSearchParams();
  if(match)params.set('mecz',match);
  if(flip)params.set('zamien','1');
  if(bottom)params.set('dol','1');
  const url=origin+'/overlay'+(params.toString()?'?'+params:'');
  useEffect(()=>{mark(false)},[url]);
  const [manual,setManual]=useState(false);
  async function copy(){
    try{await navigator.clipboard.writeText(url);mark(true);setManual(false)}
    catch{setManual(true);(document.getElementById('overlay-url') as HTMLInputElement)?.select()}
  }
  return <div className="stream-setup">
    <div className="cast-preview"><Scorebar cup={c} pinned={match?Number(match)-1:undefined} flip={flip}/></div>
    <label>Mecz na transmisji<select value={match} onChange={e=>pin(e.target.value)}>
      <option value="">Automatycznie · na żywo lub następny</option>
      {nums.map(id=><option key={id} value={id+1}>{label(id)} · {nameOf(c,id,0)} vs {nameOf(c,id,1)}</option>)}
    </select></label>
    <label className="reset"><input type="checkbox" checked={flip} onChange={e=>swap(e.target.checked)}/>Zamień strony graczy</label>
    <label className="reset"><input type="checkbox" checked={bottom} onChange={e=>align(e.target.checked)}/>Pokaż pasek u dołu ekranu</label>
    <label>Adres do OBS<input id="overlay-url" value={url} readOnly onFocus={e=>e.target.select()}/></label>
    <p className="muted">W OBS dodaj źródło „Przeglądarka” o wymiarach 1920 × 1080. Wklej adres i zostaw przezroczyste tło. Wyniki odświeżają się co 3 sekundy.</p>
    <button className="primary" onClick={copy}>{copied?<><Check/>Skopiowano</>:<><Copy/>Kopiuj adres do OBS</>}</button>
    {manual&&<p role="status">Skopiuj zaznaczony adres.</p>}
    <a className="cast-link" href={url} target="_blank" rel="noreferrer">Otwórz podgląd</a>
  </div>;
}
