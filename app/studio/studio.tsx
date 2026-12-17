'use client';
import {useEffect,useRef,useState} from 'react';
import {Check, Copy, MonitorPlay, Radio, RotateCcw, Search, X} from 'lucide-react';
import {label,format,nameOf,opponents,states,type Cup} from '../../lib/cup';
import {query,type CastFeed,type Options,type Pair} from '../../lib/air';
import {BoardSwitch} from '../broadcast';
import {art,hero,heroes,Icon,Presentation,Scorebar,useAir} from '../on-air';

export function Join(){
  const [message,setMessage]=useState('Sprawdzam dostęp…');
  useEffect(()=>{
    const ticket=window.location.hash.slice(1);
    if(!/^[a-f0-9]{64}$/.test(ticket)){setMessage('Otwórz prywatny link od organizatora turnieju.');return}
    fetch('/api/studio',{method:'POST',headers:{'X-Cup-Edit':'1','Content-Type':'application/json'},body:JSON.stringify({action:'join',ticket})})
      .then(async r=>{
        if(!r.ok){setMessage((await r.json()).error);return}
        history.replaceState(null,'',location.pathname+location.search);
        location.reload();
      }).catch(()=>setMessage('Nie udało się otworzyć studia. Spróbuj ponownie.'));
  },[]);
  return <main className="staff"><section><img src="/cup.png" alt=""/><p>Lunaris Christmas Cup</p><h1>Studio transmisji</h1><p role="status">{message}</p></section></main>;
}

export function Studio({options,initial}:{options:Options,initial:CastFeed}){
  const [selected,select]=useState(options.pinned);
  const {feed,id,entry,cue,receive,offline}=useAir(selected,initial);
  const [message,notify]=useState('');
  const [copy,setCopy]=useState(false);
  const [origin,setOrigin]=useState('');
  const [changed,setChanged]=useState(false);

  useEffect(()=>{
    if(location.hash)history.replaceState(null,'',location.pathname+location.search);
    setOrigin(location.origin);
  },[]);
  if(!feed)return null;
  const c=feed.cup;
  const target=options.pinned!==undefined&&options.pinned<=format(c).final?options.pinned:undefined;
  const link=origin+'/overlay'+query({...options,pinned:target});
  const props={id,cup:c,pair:entry?.pair,flip:options.flip};
  return <main className="desk">
    <div className="desk-nav">
      <div className="desk-brand"><img src="/cup.png" alt=""/><div>Lunaris <em>Christmas Cup</em><small>Studio transmisji</small></div></div>
      <div className="desk-source-links"><a href="/overlay/drabinka" target="_blank" rel="noreferrer">Drabinka OBS</a>
      <button onClick={async()=>{try{await navigator.clipboard.writeText(link);setCopy(true);setTimeout(()=>setCopy(false),2600)}catch{notify(link)}}}>{copy?<Check/>:<Copy/>}{copy?'Skopiowano':'Kopiuj adres OBS'}</button></div>
    </div>
    <div className="desk-grid">
      <section className="programme">
        <div className="desk-heading"><h1>Podgląd OBS</h1><span className={offline?'air-off':''}><Radio/>{offline?'Brak połączenia':cue?.kind==='win'?'Winner':cue?'Prezentacja':'Pasek wyników'}</span></div>
        <div className={'desk-stage'+(options.bottom?' low':'')}>
          <Scorebar {...props}/>
          {cue&&<Presentation {...props} key={cue.rev} kind={cue.kind}/>}
        </div>
        <BoardSwitch feed={feed} receive={receive} offline={offline}/>
        <label className="studio-match">Mecz do obsługi
          <select value={selected!==undefined&&selected<=format(c).final?selected:''} onChange={e=>{
            const v=e.target.value===''?undefined:Number(e.target.value);
            select(v);setChanged(v!==target);notify('');
          }}>
            <option value="">Automatycznie · {label(c,id)}</option>
            {format(c).nums.map(i=><option key={i} value={i}>{label(c,i)} · {nameOf(c,i,0)} vs {nameOf(c,i,1)}</option>)}
          </select>
        </label>
        {changed&&<p className="studio-note">Wybór dotyczy obsługi meczu. Źródło OBS zachowuje {target===undefined?'tryb automatyczny':'przypisany mecz'}. <button onClick={()=>{select(target);setChanged(false)}}>Wróć do źródła</button></p>}
        <div className="studio-info"><span>{label(c,id)}</span><span>{states[c.matches[id].status]}</span><span>BO{c.matches[id].bo}</span></div>
        <p className="studio-note">Po zakończeniu meczu zwycięzca pojawia się na 8 sekund. Przy kolejnym meczu lub zmianie wyniku w serii wybierz bohaterów od nowa.</p>
        <a className="cast-link" target="_blank" rel="noreferrer" href={link}>Otwórz nakładkę OBS</a>
      </section>
      <Picker key={c.players.length+'-'+id+'-'+(entry?.rev??'')+'-'+opponents(c,id).join('-')+'-'+c.matches[id].scores.join('-')}
        c={c} id={id} flip={options.flip} offline={offline} feed={feed} receive={receive} notify={notify} message={message} />
    </div>
  </main>;
}

type PickerProps={c:Cup,id:number,flip:boolean,offline:boolean,feed:CastFeed,receive:(s:CastFeed)=>void,notify:(s:string)=>void,message:string};
const plain=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g,'');
function Picker({c,id,flip,offline,feed,receive,notify,message}:PickerProps){
  const [pair,pick]=useState<Pair>(feed.picks[id]?.pair??[null,null]);
  const [active,focus]=useState(flip?1:0),[filter,search]=useState(''),[busy,lock]=useState(false);
  const [preview,setPreview]=useState(false);
  const field=useRef<HTMLInputElement>(null);
  const available=heroes.filter(h=>plain(h.name).includes(plain(filter))||plain(h.id).includes(plain(filter)));
  const waiting=opponents(c,id).includes(-1),finished=c.matches[id].status==='done';
  const disabled=waiting||finished||busy||offline;
  const both=!!(pair[0]&&pair[1]);
  const order=flip?[1,0]:[0,1];
  function choose(value:string|null,k=active){
    const result:Pair=[...pair];result[k]=value;
    pick(result);search('');notify('');
    if(value&&!result[1-k])focus(1-k);
    else focus(k);
    if(window.innerWidth>=960)field.current?.focus({preventScroll:true});
  }
  async function send(intro:boolean,clear=false){
    lock(true);notify('');
    try{
      const data={id,pair:clear?[null,null]:pair,intro,version:feed.version,rev:feed.picks[id]?.rev??''};
      const r=await fetch('/api/broadcast',{method:'PUT',headers:{'Content-Type':'application/json','X-Cup-Edit':'1'},body:JSON.stringify(data)});
      const value=await r.json();
      if(!r.ok){notify(value.error);return}
      receive(value);notify(clear?'Wyczyszczono bohaterów.':intro?'Plansza VS wysłana na 6 s.':'Pasek został zaktualizowany.');
    }catch{notify('Nie udało się wysłać wyboru. Sprawdź połączenie.')}
    finally{lock(false)}
  }
  return <section className="picks">
    <div className="desk-heading"><h2>Wybór bohaterów</h2><button className="clear-picks" disabled={disabled} onClick={()=>send(false,true)}><RotateCcw/>Wyczyść pasek</button></div>
    <div className="pick-slots">{order.map(k=>{
      const h=hero(pair[k]),name=nameOf(c,id,k);
      return <div key={k} className={'pick-slot'+(active===k?' chosen':'')}>
        <button disabled={disabled} aria-pressed={active===k} aria-label={'Wybierz dla '+name} onClick={()=>{focus(k);search('');field.current?.focus({preventScroll:true})}}>
          {h&&<img alt="" src={art(h)}/>}
          <span>{name}</span><b>{h?.name??'Wybierz postać'}</b>
        </button>
        {h&&<button className="remove" aria-label={'Usuń wybór dla '+name} disabled={disabled} onClick={()=>choose(null,k)}><X/></button>}
      </div>
    })}</div>
    {finished||waiting?<div className="picks-wait">{finished?'Mecz zakończony. Wybierz kolejne spotkanie.':'Wybór bohaterów będzie dostępny, gdy poznamy obu graczy.'}</div>:<>
      <label className="hero-filter"><Search/><input ref={field} aria-label="Szukaj bohatera" placeholder={'Szukaj postaci dla '+nameOf(c,id,active)} type="search" autoComplete="off" value={filter}
        onKeyDown={e=>{if(e.key==='Enter'&&available.length&&!disabled){e.preventDefault();choose(available[0].id)}}}
        onChange={e=>search(e.target.value)}/><small>{available.length}</small></label>
      <div className="champ-grid" key={filter?'filtered':'all'}>
        {available.map(h=><button key={h.id} type="button" disabled={disabled} title={h.name} aria-pressed={pair[active]===h.id} onClick={()=>choose(h.id)}><Icon character={h}/><span>{h.name}</span></button>)}
        {!available.length&&<p>Brak bohaterów o tej nazwie.</p>}
      </div>
      <div className="cue-buttons">
       <button className="test-vs" title="Podgląd bez emisji" disabled={!both} onClick={()=>setPreview(true)}><MonitorPlay/>Podgląd VS</button>
       <button disabled={disabled||!pair.some(Boolean)} onClick={()=>send(false)}>Pokaż na pasku</button>
       <button disabled={disabled||!both} onClick={()=>send(true)} className="take"><Radio/>Pokaż VS · 6 s</button>
      </div>
    </>}
    <p className="studio-note" role="status">{message||'Wybór pozostaje w studiu do momentu wysłania na transmisję.'}</p>
    {preview&&<Preview close={()=>setPreview(false)}><Presentation kind="intro" id={id} cup={c} flip={flip} pair={pair}/></Preview>}
  </section>;
}
function Preview({children,close}:{children:React.ReactNode,close:()=>void}){
  const modal=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const el=modal.current!;el.showModal();return ()=>el.close()},[]);
  return <dialog className="studio-preview" ref={modal} onCancel={close}>
    <div className="desk-heading"><span>Podgląd bez emisji</span><button aria-label="Zamknij podgląd" onClick={close}><X/></button></div>
    <div className="desk-stage">{children}</div>
  </dialog>
}
