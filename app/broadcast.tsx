'use client';
import {useEffect,useState} from 'react';
import {Copy,Check} from 'lucide-react';
import {label,nums,nameOf,type Cup} from '../lib/cup';
import {featured,query,type Options} from '../lib/air';
import {Scorebar,Presentation,useAir} from './on-air';

export function Broadcast(options:Options){
  const {feed,id,entry,cue}=useAir(options.pinned);
  const props=feed&&{cup:feed.cup,id,flip:options.flip,pair:entry?.pair};
  return <main className={'broadcast'+(options.bottom?' bottom':'')}>
    {props&&<Scorebar {...props}/>}
    {props&&cue&&<Presentation key={cue.rev} kind={cue.kind} {...props}/>}
  </main>;
}
export function StreamSetup({cup:c}:{cup:Cup}){
  const [match,pin]=useState(''),[flip,swap]=useState(false),[bottom,align]=useState(false);
  const [copied,mark]=useState(false),[origin,setOrigin]=useState('');
  useEffect(()=>setOrigin(window.location.origin),[]);
  const [ticket,setTicket]=useState(''),[note,setNote]=useState(''),[busy,setBusy]=useState(false);
  async function grant(revoke=false){
    setBusy(true);setNote('');
    try{
      const response=await fetch('/api/studio',{method:'POST',headers:{'Content-Type':'application/json','X-Cup-Edit':'1'},body:JSON.stringify({action:revoke?'revoke':'invite'})});
      const data=await response.json();
      if(!response.ok)throw Error(data.error);
      setTicket(data.ticket);
      setNote(revoke?'Dostęp cofnięty.':'Link jest ważny 12 godzin. Przekaż go tylko komentatorce.');
    }catch{setNote('Nie udało się zmienić dostępu. Sprawdź sesję organizatora.')}
    finally{setBusy(false)}
  }
  const search=query({pinned:match?Number(match)-1:undefined,flip,bottom});
  const preview=useAir(match?Number(match)-1:undefined);
  const url=origin+'/overlay'+search;
  const desk=origin+'/studio'+search;
  const guest=desk+'#'+ticket;
  useEffect(()=>{mark(false)},[url]);
  const [manual,setManual]=useState(false);
  async function copy(){
    try{await navigator.clipboard.writeText(url);mark(true);setManual(false)}
    catch{setManual(true);(document.getElementById('overlay-url') as HTMLInputElement)?.select()}
  }
  return <div className="stream-setup">
    <div className="cast-preview"><Scorebar cup={preview.feed?.cup??c} id={preview.feed?preview.id:match?Number(match)-1:featured(c)} pair={preview.entry?.pair} flip={flip}/></div>
    <label>Mecz na transmisji<select value={match} onChange={e=>pin(e.target.value)}>
      <option value="">Automatycznie · na żywo lub następny</option>
      {nums.map(id=><option key={id} value={id+1}>{label(id)} · {nameOf(c,id,0)} vs {nameOf(c,id,1)}</option>)}
    </select></label>
    <label className="reset"><input type="checkbox" checked={flip} onChange={e=>swap(e.target.checked)}/>Zamień strony graczy</label>
    <label className="reset"><input type="checkbox" checked={bottom} onChange={e=>align(e.target.checked)}/>Pokaż pasek u dołu ekranu</label>
    <label>Adres do OBS<input id="overlay-url" value={url} readOnly onFocus={e=>e.target.select()}/></label>
    <p className="muted">W OBS dodaj źródło „Przeglądarka” o wymiarach 1920 × 1080. Wklej adres i zostaw przezroczyste tło. Wyniki odświeżają się co 1,5 sekundy.</p>
    <button className="primary" onClick={copy}>{copied?<><Check/>Skopiowano</>:<><Copy/>Kopiuj adres do OBS</>}</button>
    {manual&&<p role="status">Skopiuj zaznaczony adres.</p>}
    <a className="cast-link" href={url} target="_blank" rel="noreferrer">Podgląd OBS</a>
    <div className="director-links">
      <a className="primary" href={desk} target="_blank" rel="noreferrer">Studio wyboru bohaterów</a>
      <p className="muted">Dostęp dla komentatorki pozwala sterować grafikami bez edytowania wyników. Nowy link unieważnia poprzedni.</p>
      <div>
        <button type="button" disabled={busy} onClick={()=>grant()}>Utwórz link na 12 h</button>
        <button type="button" disabled={busy} onClick={()=>grant(true)}>Cofnij dostęp</button>
      </div>
      {ticket&&<label>Prywatny link do studia<input id="guest-url" value={guest} readOnly onFocus={e=>e.target.select()}/></label>}
      {ticket&&<button type="button" className="primary" onClick={async()=>{try{await navigator.clipboard.writeText(guest);setNote('Skopiowano prywatny link do studia.')}catch{(document.getElementById('guest-url') as HTMLInputElement)?.select();setNote('Skopiuj zaznaczony adres.')}}}><Copy/>Kopiuj link dla komentatorki</button>}
      {note&&<p role="status">{note}</p>}
    </div>
  </div>;
}
