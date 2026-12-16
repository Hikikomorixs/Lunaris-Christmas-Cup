'use client';
import {useEffect,useRef,useState, type CSSProperties} from 'react';
import {Swords, UsersRound, Volume2,VolumeX, Shuffle,PanelRightClose,PanelRightOpen,Search, Snowflake, Maximize, Minimize, Settings, CalendarDays, Check, Clock3, ShieldQuestionMark, Trophy, X, Pencil, CircleAlert, CheckCheck, Play, Radio, LogOut} from 'lucide-react';
import {type Snapshot, type Cup, type Player, type Match,nums,rounds,tree,record,states,stages,stage,label,opponents,nameOf,datePL,winner,validate,editMatch,resetMatch} from '../lib/cup';

import {useFeed} from './use-feed';
import {StreamSetup} from './broadcast';

const tabs=['Start','Drabinka','Mecze','Gracze'];
type Modal={kind:'settings'}|{kind:'stream'}|{kind:'match'|'player', id:number};
type Open=(m:Modal)=>void;

function Crest({player}:{player?:Player}) {
 return player ? <img className="crest" alt="" src={'/clash-'+player.icon+'.png'}/> : <ShieldQuestionMark className="crest unknown" strokeWidth={1.4}/>;
}
function MatchStatus({match:m}:{match:Match}) {
 return <span className={'status '+m.status}>{m.status==='live'?<><i/>Na żywo</>:m.status==='done'?<><CheckCheck/>Zakończony</>:<><Clock3/>{m.time}</>}</span>;
}
function Card({cup:c,id,open}:{cup:Cup,id:number,open:Open}) {
 const m=c.matches[id],won=winner(m);
 return <button className={'game '+m.status+(id===8?' final':'')} onClick={()=>open({kind:'match',id})} aria-label={[label(id),nameOf(c,id,0),nameOf(c,id,1),states[m.status],m.status==='soon'?m.time:m.scores.join(' do '),'BO'+m.bo].join(', ')}>
   <span className="box">
    {opponents(c,id).map((player,k)=><span key={k} className={'line '+(won===k?'won':won>=0?'lost':player<0?'empty':'')}>
     <Crest player={c.players[player]}/><span className={player>=0 && c.players[player].name.length>12?"player-name long":"player-name"}>{player<0?nameOf(c,id,k):c.players[player].name}</span>
     {won===k&&<Check className="check" strokeWidth={2.6}/>}
     <b>{m.status==='soon'?'–':m.scores[k]}</b>
    </span>)}
   </span>
   <span className="under"><MatchStatus match={m}/><span>BO{m.bo}</span></span>
 </button>
}

function Bracket({cup:c,open}:{cup:Cup,open:Open}){
 const active=nums.find(i=>c.matches[i].status==='live')??nums.find(i=>c.matches[i].status==='soon')??8;
 const [round,setRound]=useState(stage(active));
 const win=winner(c.matches[8]);
 return <>
  <div className="round-tabs" aria-label="Runda">{stages.map((s,i)=><button key={i} aria-pressed={i===round} onClick={()=>setRound(i)}>{s}</button>)}</div>
  <div className="tree">
   {rounds.map((ids,i)=><section key={i} className={'phase phase-'+i+(round===i?' current':'')}>
    <h2 className="phase-label">{i===3?'Wielki finał':stages[i]}</h2>
    <div className="tracks">
     {ids.map((id,k)=><div className={'slot slot-'+id} key={id}>
       {id===8&&<div className="prize"><img src="/cup.png" alt="Puchar Freljordu"/></div>}
       <Card cup={c} id={id} open={open}/>
       {i===0&&<div className="feed" aria-hidden/>}
       {i===0&&<span className="destination">Awans do ćwierćfinału {id===0?1:4}</span>}
       {(i===1||i===2)&&k%2===0&&<div className="branch" aria-hidden><i/></div>}
       {id===8&&win!==-1&&<div className="victor"><Trophy/>Zwycięzca<strong>{nameOf(c,8,win)}</strong></div>}
     </div>)}
    </div>
   </section>)}
  </div>
 </>;
}
function Matches({cup:c,open}:{cup:Cup,open:Open}){
 const [filter,setFilter]=useState(0);
 return <div className="pane">
  <div className="filters">{['Wszystkie',...stages].map((s,i)=><button key={i} aria-pressed={filter===i} onClick={()=>setFilter(i)}>{s}</button>)}</div>
  <div className="list">{nums.filter(i=>!filter||stage(i)===filter-1).sort((a,b)=>c.matches[a].time.localeCompare(c.matches[b].time)).map(i=>{
    const m=c.matches[i], w=winner(m),[a,b]=opponents(c,i);
    return <button className="fixture" key={i} onClick={()=>open({kind:'match',id:i})}>
      <span className="when">{m.time}<small>{label(i)}</small></span>
      <span className="duel"><span className={w===0?'gold':''}>{nameOf(c,i,0)}</span><Crest player={c.players[a]}/><b>{m.status==='soon'?'vs':m.scores.join(' : ')}</b><Crest player={c.players[b]}/><span className={w===1?'gold':''}>{nameOf(c,i,1)}</span></span>
      <span className="fixture-end">{m.status==='soon'?states.soon:<MatchStatus match={m}/>}<small>BO{m.bo}</small></span>
    </button>
  })}</div>
  <p className="muted note">Godziny spotkań podano według czasu polskiego.</p>
 </div>
}
function Players({cup:c,open}:{cup:Cup,open:Open}){
 return <div className="pane grid">{c.players.map((player,i)=>{
 const r=record(c,i);
 return <button key={i} onClick={()=>open({kind:'player',id:i})}><span className="medal"><Crest player={player}/></span><strong>{player.name}</strong><small>Wygrane {r.won} <span>·</span> Przegrane {r.lost}</small></button>
 })}</div>
}
function MatchView({c,id,admin,edit,open}:{c:Cup,id:number,admin:boolean,edit:()=>void,open:Open}) {
 const m=c.matches[id];
 return <>
  <div className="match-meta"><MatchStatus match={m}/><span>BO{m.bo}</span></div>
  <div className="versus">{opponents(c,id).map((player,k)=><button key={k} disabled={player<0} onClick={()=>open({kind:'player',id:player})}><Crest player={c.players[player]}/><strong className={winner(m)===k?'gold':''}>{nameOf(c,id,k)}</strong></button>)}
   <b>{m.status==='soon'?'vs':m.scores.join(' : ')}</b>
  </div>
  <p className="note">{datePL(c.date)}, godz. {m.time} <span>·</span> Czas polski</p>
  <div className="format">Mapa<strong>{c.map}</strong></div>
  <div className="format">Format<strong>Do {(m.bo+1)/2} {m.bo===1?'wygranej':'wygranych'}</strong></div>
  {c.rules&&<><h3>Zasady pojedynku</h3><p className="rules">{c.rules}</p></>}
  {admin&&<button className="primary" onClick={edit}><Pencil/>Edytuj mecz</button>}
 </>;
}
function PlayerView({c,id,admin,edit,open}:{c:Cup,id:number,admin:boolean,edit:()=>void,open:Open}) {
 const t=c.players[id];
 return <>
  <div className="player-head"><Crest player={t}/></div>
  <h3>Mecze gracza</h3>
  {nums.filter(i=>opponents(c,i).includes(id)).map(i=>{
   const m=c.matches[i],k=opponents(c,i)[0]===id?1:0;
   return <button className="player-game" key={i} onClick={()=>open({kind:'match',id:i})}><small>{label(i)}</small><b>{nameOf(c,i,k)}</b><span>{m.status==='soon'?m.time:m.scores[1-k]+' : '+m.scores[k]}</span></button>
  })}
  {admin&&<button className="primary" onClick={edit}><Pencil/>Edytuj gracza</button>}
 </>
}

type Save=(next:Cup)=>Promise<void>;
function MatchEditor({c,id,save,busy}:{c:Cup,id:number,save:Save,busy:boolean}){
 const [m,set]=useState<Match>(c.matches[id]);
 const waiting=opponents(c,id).includes(-1);
 const {next,cleared}=editMatch(c,id,m);
 const error=validate(next);
 return <form onSubmit={e=>{e.preventDefault();if(!error)save(next)}}>
   <div className="fields"><label>Godzina<input required type="time" value={m.time} onChange={e=>set({...m,time:e.target.value})}/></label>
   <label>Format<select value={m.bo} onChange={e=>set({...m,bo:Number(e.target.value) as Match['bo']})}>{[1,3,5].map(b=><option key={b} value={b}>BO{b}</option>)}</select></label></div>
   <label>Status<select value={m.status} disabled={waiting} onChange={e=>set(e.target.value==='soon'?resetMatch(m):{...m,status:e.target.value as Match['status']})}>{Object.entries(states).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>
   {waiting?<p className="muted">Wynik będzie dostępny po wyłonieniu obu graczy.</p>:m.status!=='soon'&&[0,1].map(k=><label key={k} className="edit-score"><Crest player={c.players[opponents(c,id)[k]]}/><strong>{nameOf(c,id,k)}</strong><select value={m.scores[k]} onChange={e=>{const s:[number,number]=[...m.scores];s[k]=Number(e.target.value);set({...m,scores:s})}}>{[0,1,2,3].map(n=><option key={n}>{n}</option>)}</select></label>)}
   {cleared.length>0&&<p className="warn">Zmiana zwycięzcy wyzeruje także wyniki kolejnych spotkań ({cleared.map(label).join(', ')}).</p>}
   {error&&<p className="warn">{error}</p>}
   <button className="primary" disabled={busy||!!error}>{busy?'Zapisywanie…':'Zapisz mecz'}</button>
 </form>
}
function PlayerEditor({c,id,save,busy}:{c:Cup,id:number,save:Save,busy:boolean}){
 const [t,set]=useState(c.players[id]);
 return <form onSubmit={e=>{e.preventDefault();save({...c,players:c.players.map((v,i)=>i===id?t:v)})}}>
  <label>Nick gracza<input value={t.name} required maxLength={24} onChange={e=>set({...t,name:e.target.value})}/></label>
  <div className="emblems">{c.players.map((_,i)=><button key={i} type="button" aria-label={'Ikona '+(i+1)} aria-pressed={t.icon===i} onClick={()=>set({...t,icon:i})}><img alt="" src={'/clash-'+i+'.png'}/></button>)}</div>
  <button className="primary" disabled={busy}>{busy?'Zapisywanie…':'Zapisz gracza'}</button>
 </form>
}
function Setup({c,save,busy}:{c:Cup,save:Save,busy:boolean}){
 const [draft,set]=useState(c), [reset,toggle]=useState(c.demo),[shuffled,setShuffled]=useState(false);
 return <form onSubmit={e=>{e.preventDefault();save({...draft,demo:false,matches:reset?draft.matches.map(resetMatch):draft.matches})}}>
   <p className="muted">Gracze z miejsc 1–6 zaczynają w ćwierćfinałach. O dwa pozostałe miejsca walczą pary 8 i 9 oraz 7 i 10.</p>
   <label>Data turnieju<input type="date" required value={draft.date} onChange={e=>set({...draft,date:e.target.value})}/></label>
   <label>Mapa<input required maxLength={44} value={draft.map} onChange={e=>set({...draft,map:e.target.value})}/></label>
   <label>Zasady pojedynku (opcjonalnie)<textarea rows={2} placeholder="Jak wygrać pojedynek?" maxLength={700} value={draft.rules} onChange={e=>set({...draft,rules:e.target.value})}/></label>
   <div className="seed-heading"><h3>Rozstawienie</h3><button type="button" className="random" disabled={!reset&&c.matches.some(m=>m.status!=='soon')} onClick={()=>{
     const list=draft.players.slice();
     for(let i=list.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[list[i],list[j]]=[list[j],list[i]]}
     set({...draft,players:list});setShuffled(true)
   }}><Shuffle/>Losuj</button></div>
   {[0,1,2,3,4,5].map(n=><fieldset key={n}><legend>{label(n)}</legend><div className="fields">{tree[n].map((seed,k)=>{
    if(typeof seed!=='number')return <span key={k} className="bye">Zwycięzca barażu {seed.from+1}</span>;
    const id=seed-1;
    return <label className="seed" key={k}><span>{seed}</span><Crest player={draft.players[id]}/><input aria-label={'Gracz '+seed} maxLength={24} required value={draft.players[id].name} onChange={e=>set({...draft,players:draft.players.map((v,i)=>i===id?{...v,name:e.target.value}:v)})}/></label>
   })}</div></fieldset>)}
   {!reset&&c.matches.some(m=>m.status!=='soon')&&<p className="muted">Aby wylosować nowe pary, zaznacz opcję wyzerowania wyników.</p>}
   <label className="reset"><input type="checkbox" checked={reset} disabled={shuffled&&c.matches.some(m=>m.status!=='soon')} onChange={e=>toggle(e.target.checked)}/>Wyzeruj wszystkie wyniki i statusy meczów</label>
   {c.demo&&<p className="muted">Zapisanie ustawień usunie oznaczenie danych przykładowych.</p>}
   <button className="primary" disabled={busy}>{busy?'Zapisywanie…':reset?'Zapisz i wyzeruj wyniki':'Zapisz ustawienia'}</button>
 </form>
}
function Overlay({modal,open,close,snap,update}:{modal:Modal,open:Open,close:()=>void,snap:Snapshot,update:(s:Snapshot)=>void}){
 const {cup:c,admin,version}=snap;
 const [editing,edit]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const el=ref.current!;el.showModal();return ()=>el.close()},[]);
 const save:Save=async next=>{
  const msg=validate(next);if(msg){setError(msg);return}
  setBusy(true);setError('');
  try{
   const res=await fetch('/api/cup',{method:'PUT',headers:{'Content-Type':'application/json','X-Cup-Edit':'1'},body:JSON.stringify({cup:next,version})});
   const data=await res.json() as Snapshot & {error?:string};
   if(res.status===403){window.location.reload();return}
   if(!res.ok)setError(data.error||'Nie udało się zapisać zmian.');
   else{update(data);close()}
  }catch{setError('Nie udało się zapisać. Sprawdź połączenie i spróbuj ponownie.')}
  finally{setBusy(false)}
 };
 const leave=async()=>{
  setBusy(true);setError('');
  try{
   const r=await fetch('/api/session',{method:'DELETE',headers:{'X-Cup-Edit':'1'}});
   if(!r.ok)throw Error();
   window.location.replace('/');
  }catch{setError('Wylogowanie nie powiodło się. Spróbuj ponownie.');setBusy(false)}
 };
 const args={c,admin,edit:()=>edit(true),open,save,busy};
 return <dialog ref={ref} aria-labelledby="modal-title" onCancel={e=>{e.preventDefault();if(!busy)close()}} onClick={e=>{if(e.target===ref.current&&!busy)close()}}>
  <section className="modal"><button className="square close" aria-label="Zamknij" disabled={busy} onClick={close}><X/></button>
  <h2 id="modal-title">{modal.kind==='stream'?'Transmisja w OBS':modal.kind==='settings'?'Panel organizatora':modal.kind==='player'?c.players[modal.id].name:label(modal.id)}</h2>
  {admin&&(modal.kind==='settings'||modal.kind==='stream')&&<div className="staff-actions">
    {modal.kind==='settings'?<button onClick={()=>open({kind:'stream'})}><Radio/>Transmisja w OBS</button>:<button onClick={()=>open({kind:'settings'})}><Settings/>Ustawienia</button>}
    <button disabled={busy} onClick={leave}><LogOut/>Wyloguj</button>
  </div>}
  {modal.kind==='stream'?(admin&&<StreamSetup cup={c}/>):modal.kind==='settings'?(admin&&<Setup {...args}/>):modal.kind==='player'?(admin&&editing?<PlayerEditor {...args} id={modal.id}/>:<PlayerView {...args} id={modal.id}/>):(admin&&editing?<MatchEditor {...args} id={modal.id}/>:<MatchView {...args} id={modal.id}/>)}
  {error&&<p role="alert" className="warn">{error}</p>}
  </section>
 </dialog>
}

function Snow(){
 return <div className="snow" aria-hidden>{Array.from({length:74},(_,i)=><i key={i} style={{left:((i*71)%101)+'%',animationDelay:-(i*7.23%23)+'s',animationDuration:(14+i%11)+'s',opacity:0.19+i%6*0.095,width:(1.3+i%3)+'px'} as CSSProperties}/>)}</div>
}


function Roster({cup:c,open}:{cup:Cup,open:Open}){
 const [query,search]=useState('');
 const people=c.players.map((p,id)=>({p,id,...record(c,id)})).filter(({p})=>p.name.toLowerCase().includes(query.trim().toLowerCase()));
 const live=people.filter(p=>p.state==='live').length;
 return <aside className="roster" aria-label="Lista graczy">
   <div className="roster-label">Uczestnicy <strong>{c.players.length}</strong></div>
   <label className="search"><Search/><input placeholder="Szukaj gracza" aria-label="Szukaj gracza" type="search" value={query} onChange={e=>search(e.target.value)}/></label>
   <div className="people">
    {people.map(({p,id,title,state,won,lost})=><button className={'person '+state} key={id} onClick={()=>open({kind:'player',id})}>
     <span className="portrait"><Crest player={p}/><i/></span><span className="identity"><b>{p.name}</b><small>{title}</small></span><span className="record" title="Wygrane i przegrane">{won} : {lost}</span>
    </button>)}
    {!people.length&&<p>Brak graczy o takim nicku.</p>}
   </div>
   <div className="roster-foot"><Swords/>{query?'Wyniki wyszukiwania':live?'W grze':'Gracze w turnieju'}<b>{query?people.length:live||people.filter(p=>p.state!=='out').length}</b></div>
 </aside>
}

const artNames=['Braum','Poppy','Jinx'];
function CupTitle(){
 return <h1 className="cup-title"><span>Lunaris</span>{' '}<em>Christmas Cup</em></h1>
}

function Home({cup:c,open,art,setArt}:{cup:Cup,open:Open,art:number,setArt:(n:number)=>void}){
 const live=nums.find(i=>c.matches[i].status==='live');
 const next=nums.filter(i=>c.matches[i].status==='soon').sort((a,b)=>c.matches[a].time.localeCompare(c.matches[b].time))[0];
 const id=live??next??8,m=c.matches[id];
 return <section className={'lobby art'+art}>
   <div className="scene" key={art} aria-hidden/>
   <div className="event">
    <CupTitle/>
    <p className="lobby-meta">League of Legends <span>·</span> 1 vs 1 <span>·</span> {datePL(c.date)}</p>
    <button className="feature" onClick={()=>open({kind:'match',id})}>
     <span className="feature-label">{live!=null?<MatchStatus match={m}/>:next!=null?'Najbliższy mecz':'Zakończono'}<span>·</span>{label(id)}</span>
     <span className="duel"><span>{nameOf(c,id,0)}</span><b>{m.status==='soon'?m.time:m.scores.join(' : ')}</b><span>{nameOf(c,id,1)}</span></span>
    </button>
   </div>
   <div className="scenes" aria-label="Wybór tła">{artNames.map((name,i)=><button key={i} title={name} onClick={()=>setArt(i)} aria-label={'Tło '+name} aria-pressed={art===i}><img alt="" src={'/'+name.toLowerCase()+'.jpg'}/></button>)}</div>
 </section>
}

export default function Tournament({initial,date}:{initial?:Snapshot,date?:string}){
 const [entered,enter]=useState(!!initial),[tab,setTab]=useState(1),[modal,show]=useState<Modal|null>(null),[snow,setSnow]=useState(true),[full,setFull]=useState(false),[canFull,enableFull]=useState(true);
 const {snap,setSnap,offline}=useFeed(initial??null,entered&&(!initial||!modal||modal.kind==='stream'));
 const c=snap?.cup;
 const [audio,setAudio]=useState(true),[rail,setRail]=useState(true),[art,setArt]=useState(0);
 const sounds=useRef<Record<string,HTMLAudioElement>>({});
 const play=(name:string)=>{
   const sound=sounds.current[name];
   if(!sound)return;
   sound.currentTime=0;
   sound.play().catch(()=>{});
 };
 useEffect(()=>{
  setAudio(localStorage.getItem('cupAudio')!=='off');
  for(const name of ['play','tab','click','hover']){
    const el=new Audio('/'+name+'.ogg');el.preload='auto';
    el.volume=name==='hover'?0.055:name==='play'?0.23:0.14;
    sounds.current[name]=el;
  }
  setSnow(!window.matchMedia('(prefers-reduced-motion: reduce)').matches&&localStorage.getItem('cupSnow')!=='off');
  enableFull(!!document.fullscreenEnabled);
  const onFull=()=>setFull(Boolean(document.fullscreenElement));
  document.addEventListener('fullscreenchange',onFull);
  return ()=>document.removeEventListener('fullscreenchange',onFull)
 },[]);
 const controls=<>
    <button className="square" title={audio?'Wycisz dźwięki':'Włącz dźwięki'} data-mute aria-label="Dźwięki interfejsu" aria-pressed={audio} onClick={()=>{localStorage.setItem('cupAudio',audio?'off':'on');if(!audio)play('tab');setAudio(!audio)}}>{audio?<Volume2/>:<VolumeX/>}</button>
    <button className="square" title={snow?'Wyłącz śnieg':'Włącz śnieg'} aria-label="Padający śnieg" aria-pressed={snow} onClick={()=>{localStorage.setItem('cupSnow',snow?'off':'on');setSnow(!snow)}}><Snowflake/></button>
    {canFull&&<button className="square" aria-label={full?'Zamknij pełny ekran':'Pełny ekran'} title={full?'Zamknij pełny ekran':'Pełny ekran'} onClick={()=>{(full?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>enableFull(false))}}>{full?<Minimize/>:<Maximize/>}</button>}
   </>;

 const [percent,setPercent]=useState(0);
 useEffect(()=>{
   if(initial || entered) return;
   let active=true,loaded=0;
   const sources=['/braum.jpg','/poppy.jpg','/freljord.jpg','/cup.png','/king.jpg','/play.png','/jinx.jpg',...Array.from({length:10},(_,i)=>'/clash-'+i+'.png')];
   const jobs:Promise<unknown>[]=sources.map(url=>{const img=new Image();img.src=url;return img.decode()});
   jobs.push(document.fonts.load('400 64px Newsreader'),document.fonts.load('italic 400 48px Newsreader'),document.fonts.load('500 16px Inter'));
   const showProgress=()=>{loaded+=1;if(active)setPercent(old=>Math.max(old,Math.round(loaded/jobs.length*95)))};
   const timer=window.setTimeout(()=>{if(active)setPercent(100)},5500);
   const minTime=window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:1050;
   const start=performance.now();
   let done=0;
   Promise.all(jobs.map(p=>p.then(showProgress,showProgress))).then(()=>{
     if(active)done=window.setTimeout(()=>{if(active)setPercent(100)},Math.max(0,minTime-(performance.now()-start)));
   });
   return ()=>{active=false;window.clearTimeout(timer);window.clearTimeout(done)};
 },[initial,entered]);

 if(!entered||!snap||!c){
   const ready=percent===100&&!entered;
   return <main className={'patcher art'+art}>
     <div className="splash" key={art} aria-hidden/>
     {snow&&<Snow/>}
     <div className="patch-header">
       <div className="game-title"><span><img src="/king.jpg" alt=""/></span>League of Legends</div>
       <div className="tools">{controls}</div>
     </div>
     <section className="patch-center">
       <CupTitle/>
       <div className="meta"><span><Swords/>1 vs 1</span><span><UsersRound/>10 graczy</span>{date&&<span><CalendarDays/>{datePL(date)}</span>}</div>
     </section>
     <div className="patch-choices" aria-label="Wybór tła">{artNames.map((name,i)=><button key={i} title={name} onClick={()=>{setArt(i);if(audio)play('tab')}} aria-label={'Tło '+name} aria-pressed={art===i}><img alt="" src={'/'+name.toLowerCase()+'.jpg'}/></button>)}</div>
     <div className="patch-tray">
       <div className="patch-progress">
         <div role="status">{offline?<><CircleAlert/>Brak połączenia z turniejem</>:ready?<><Check/>Gotowe do gry</>:entered?'Otwieranie drabinki…':'Wczytywanie turnieju…'}<span>{percent}%</span></div>
         <div className="gauge" role="progressbar" aria-label="Wczytywanie turnieju" aria-valuenow={percent} aria-valuemax={100}><i style={{width:percent+'%'}}/></div>
       </div>
       <button className="launch" disabled={!ready&&!offline} onMouseEnter={()=>{if(audio&&ready)play('hover')}} onClick={()=>{
         if(offline){window.location.reload();return}
         if(audio)play('play');
         enter(true);window.scrollTo(0,0);
       }}>
         <span>{offline?'Ponów':<><Play fill="currentColor"/>Graj</>}</span>
       </button>
     </div>
   </main>;
 }
 const props={cup:c,open:show};
 const go=(n:number)=>{setTab(n);window.scrollTo(0,0)};
 return <div className={'shell '+(rail?'with-rail ':'')+(tab===0?'welcome':'hub')}
   onClickCapture={e=>{const btn=(e.target as HTMLElement).closest('button');if(audio&&btn&&!btn.disabled&&!btn.hasAttribute('data-mute'))play(btn.classList.contains('play-client')?'play':btn.closest('nav')?'tab':'click')}}>
   <header className="client-head">
     <button className="play-client" aria-label={tab===0?'Graj':'Powrót na start'} onMouseEnter={()=>{if(audio)play('hover')}} onClick={()=>go(tab===0?1:0)}>
       <span className="blazon"><Swords/></span><b>{tab===0?'Graj':'Powrót'}</b>
     </button>
     <nav aria-label="Turniej">{tabs.map((s,i)=><button key={s} onClick={()=>go(i)} aria-current={tab===i?'page':undefined}>{s}</button>)}</nav>
     <div className="tools">
       {controls}
       {snap.admin&&<button className="square cast-switch" aria-label="Transmisja w OBS" title="Transmisja w OBS" onClick={()=>show({kind:'stream'})}><Radio/></button>}
       {snap.admin&&<button className="square" aria-label="Panel organizatora" title="Panel organizatora" onClick={()=>show({kind:'settings'})}><Settings/></button>}
       <button className="square rail-switch" aria-label="Lista uczestników" aria-pressed={rail} title={rail?'Ukryj uczestników':'Pokaż uczestników'} onClick={()=>setRail(!rail)}>{rail?<PanelRightClose/>:<PanelRightOpen/>}</button>
     </div>
   </header>
   <div className="profile">
     <div className="summoner"><img src="/king.jpg" alt=""/><span>1v1</span></div>
     <div><strong>Lunaris</strong><small className={offline?'disconnected':''}><i/>{offline?'Offline':snap.admin?'Organizator':'Widz'}</small></div>
   </div>
   <main className="workspace">
    {snow&&<Snow/>}
    {offline&&<p className="offline"><CircleAlert/>Brak połączenia. Wyświetlam ostatnie wyniki.</p>}
    {tab===0?<Home {...props} art={art} setArt={setArt}/>:<>
     <div className="backdrop" aria-hidden><div className="vista"/><div className="poppy"/><div className="braum"/></div>
     <div className="hero">
      <CupTitle/>
      <div className="meta"><span><Swords/>1 vs 1</span><span><UsersRound/>{c.players.length} graczy</span><span><CalendarDays/>{datePL(c.date)}</span></div>
     </div>
     <div className="content" key={tab}>{tab===1?<Bracket {...props}/>:tab===2?<Matches {...props}/>:<Players {...props}/>}</div>
    </>}
    <footer>{c.demo&&<span>Dane przykładowe</span>}<a href="https://www.riotgames.com/pl/legal" target="_blank" rel="noreferrer">Projekt fanowski z materiałami Riot Games. Riot Games nie wspiera ani nie sponsoruje projektu.</a></footer>
   </main>
   {rail&&<Roster {...props}/>}
   {modal&&<Overlay key={JSON.stringify(modal)} modal={modal} open={show} close={()=>show(null)} snap={snap} update={setSnap}/>}
 </div>;
}
