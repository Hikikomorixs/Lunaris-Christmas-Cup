'use client';
import {useEffect,useState} from 'react';
import {Copy,Check} from 'lucide-react';
import {label,format,nameOf,type Board,type Cup} from '../lib/cup';
import {featured,query,type CastFeed,type Options} from '../lib/air';
import {Scorebar,Presentation,useAir} from './on-air';

export function Broadcast(options:Options){
  const {feed,id,entry,cue}=useAir(options.pinned);
  const props=feed&&{cup:feed.cup,id,flip:options.flip,pair:entry?.pair};
  return <main className={'broadcast'+(options.bottom?' bottom':'')}>
    {props&&<Scorebar {...props}/>}
    {props&&cue&&<Presentation key={cue.rev} kind={cue.kind} {...props}/>}
  </main>;
}
const boardTitles={upper:'Wygrani',lower:'Przegrani',finals:'Wielki finał'};
type SwitchProps={feed?:CastFeed;receive:(next:CastFeed)=>void;offline:boolean};
export function BoardSwitch({feed,receive,offline}:SwitchProps){
  const [pending,setPending]=useState<Board|null>(null);
  const [error,setError]=useState('');
  if(!feed)return <p className="muted">{offline?'Brak połączenia z OBS.':'Wczytywanie widoku…'}</p>;
  if(!feed.cup.double)return null;
  const previous=feed.board;
  async function change(board:Board){
    if(offline||pending||previous===board)return;
    setPending(board);setError('');
    try{
      const response=await fetch('/api/broadcast',{method:'PATCH',
        headers:{'Content-Type':'application/json','X-Cup-Edit':'1'},
        body:JSON.stringify({board,previous})});
      const data=await response.json();
      if(!response.ok){setError(data.error||'Nie udało się przełączyć planszy.');return}
      receive(data);
    }catch{setError('Sprawdź połączenie i spróbuj ponownie.')}
    finally{setPending(null)}
  }
  return <fieldset className="obs-board-control">
    <legend>Drabinka w OBS</legend>
    <div>{format(feed.cup).sections.map(b=>
      <button key={b} type="button" aria-pressed={previous===b} disabled={offline||!!pending} onClick={()=>change(b)}>
        {previous===b&&<Check aria-hidden/>}{boardTitles[b]}
      </button>
    )}</div>
    <small role="status" className={error||offline?'switch-error':''}>
      {offline?'Brak połączenia z turniejem.':error||(pending?'Przełączanie…':'Kliknięcie zmienia widok na żywo. Wyniki odświeżają się automatycznie.')}
    </small>
  </fieldset>;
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
  const pinned=match&&Number(match)<=format(c).final?Number(match)-1:undefined;
  const search=query({pinned,flip,bottom});
  const preview=useAir(pinned);
  const url=origin+'/overlay'+search;
  const desk=origin+'/studio'+search;
  const guest=desk+'#'+ticket;
  const [boardCopied,markBoard]=useState(false);
  const boardUrl=origin+'/overlay/drabinka';
  async function copyBoard(){
    try{await navigator.clipboard.writeText(boardUrl);markBoard(true);setTimeout(()=>markBoard(false),2500)}
    catch{(document.getElementById('board-url') as HTMLInputElement)?.select()}
  }
  useEffect(()=>{mark(false)},[url]);
  const [manual,setManual]=useState(false);
  async function copy(){
    try{await navigator.clipboard.writeText(url);mark(true);setManual(false)}
    catch{setManual(true);(document.getElementById('overlay-url') as HTMLInputElement)?.select()}
  }
  return <div className="stream-setup">
    <div className="cast-preview"><Scorebar cup={preview.feed?.cup??c} id={preview.feed?preview.id:pinned??featured(c)} pair={preview.entry?.pair} flip={flip}/></div>
    <label>Mecz na transmisji<select value={pinned===undefined?'':pinned+1} onChange={e=>pin(e.target.value)}>
      <option value="">Automatycznie · na żywo lub następny</option>
      {format(c).nums.map(id=><option key={id} value={id+1}>{label(c,id)} · {nameOf(c,id,0)} vs {nameOf(c,id,1)}</option>)}
    </select></label>
    <label className="reset"><input type="checkbox" checked={flip} onChange={e=>swap(e.target.checked)}/>Zamień strony graczy</label>
    <label className="reset"><input type="checkbox" checked={bottom} onChange={e=>align(e.target.checked)}/>Pokaż pasek u dołu ekranu</label>
    <label>Adres do OBS<input id="overlay-url" value={url} readOnly onFocus={e=>e.target.select()}/></label>
    <p className="muted">W OBS dodaj źródło „Przeglądarka” o wymiarach 1920 × 1080. Wklej adres i zostaw przezroczyste tło. Wyniki odświeżają się co 1,5 sekundy.</p>
    <button className="primary" onClick={copy}>{copied?<><Check/>Skopiowano</>:<><Copy/>Kopiuj adres do OBS</>}</button>
    {manual&&<p role="status">Skopiuj zaznaczony adres.</p>}
    <a className="cast-link" href={url} target="_blank" rel="noreferrer">Podgląd paska</a>
    <div className="director-links second-source">
      <h3>Drabinka między meczami</h3>
      <p className="muted">Osobne źródło przeglądarkowe 1920 × 1080. Pokazuje tylko zapisane wyniki, bez panelu i edycji.</p>
      {c.double&&<BoardSwitch feed={preview.feed} receive={preview.receive} offline={preview.offline}/>}
      <label>Adres drabinki do OBS<input id="board-url" value={boardUrl} readOnly onFocus={e=>e.target.select()}/></label>
      <button className="primary" type="button" onClick={copyBoard}>{boardCopied?<><Check/>Skopiowano</>:<><Copy/>Kopiuj adres drabinki</>}</button>
      <a className="cast-link" href={boardUrl} target="_blank" rel="noreferrer">Podgląd drabinki</a>
    </div>
    <CameraLinks/>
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

// Created only in the organizer's browser. Never put camera links in the cup,
 // guest studio, public overlay, query log or persistent browser storage.
function CameraLinks(){
  const [session,setSession]=useState(''),[audio,withAudio]=useState(false);
  const [copied,mark]=useState(''),[manual,show]=useState('');
  function create(){
    const token=()=>crypto.randomUUID().replaceAll('-','');
    setSession(token()+'&password='+token());
    mark('');show('');
  }
  async function copy(sender:boolean){
    const link='https://vdo.ninja/?'+(sender?'push=':'view=')+session+
      (audio?'':sender?'&audiodevice=0':'&noaudio');
    mark('');show('');
    try{await navigator.clipboard.writeText(link);mark(sender?'Skopiowano link dla Kini.':'Skopiowano źródło kamery do OBS.')}
    catch{show(link)}
  }
  return <div className="director-links second-source camera-links">
    <h3>Kamera Kini · VDO.Ninja</h3>
    <p className="muted">Wyślij Kini pierwszy link prywatnie. Po wybraniu kamery klika Start i zostawia kartę otwartą. Drugi link wklej w OBS Lunaris jako źródło „Przeglądarka” 1280 × 720.</p>
    <label className="reset"><input type="checkbox" checked={audio} onChange={e=>{withAudio(e.target.checked);setSession('');mark('');show('')}}/>Prześlij też mikrofon Kini</label>
    <p className="muted">{audio?'Wyłącz drugi tor głosu Kini w OBS, żeby uniknąć echa.':'Jeśli głos Kini słychać na Discordzie, zostaw sam obraz i dodaj dźwięk Discorda do OBS.'}</p>
    {!session?<button type="button" className="primary" onClick={create}>Utwórz linki do kamery</button>:<>
      <div>
        <button type="button" onClick={()=>copy(true)}><Copy/>Link dla Kini</button>
        <button type="button" onClick={()=>copy(false)}><Copy/>Kamera do OBS</button>
      </div>
      {copied&&<p role="status">{copied}</p>}
      {manual&&<label>Skopiuj adres<input readOnly value={manual} onFocus={e=>e.target.select()}/></label>}
      <p className="muted">Skopiuj obydwa linki przed zamknięciem panelu. Nowa para wymaga zmiany obu adresów. Poprzednie połączenie kończy Kinia, zamykając kartę.</p>
    </>}
  </div>;
}
