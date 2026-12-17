'use client';
import {useEffect,useRef,useState, type CSSProperties} from 'react';
import {Swords, Check, Plus, Minus, UsersRound, Volume2,VolumeX, Shuffle,PanelRightClose,PanelRightOpen,Search, Snowflake, Maximize, Minimize, Settings, CalendarDays, X, Pencil, CircleAlert, Play, Radio, LogOut} from 'lucide-react';
import {type Snapshot, type Cup, type Match, type Player,bracket,format,icons,ICON_COUNT,MIN_PLAYERS,MAX_PLAYERS,validSize,playerCount,matchCount,countPL,resizeSchedule,record,states,label,opponents,nameOf,datePL,winner,validate,editMatch,resetMatch} from '../lib/cup';

import {featured} from '../lib/air';
import {useFeed} from './use-feed';
import {Bracket,Crest,MatchStatus} from './bracket';
import {StreamSetup} from './broadcast';

const tabs=['Start','Drabinka','Mecze','Gracze'];
type Modal={kind:'add'}|{kind:'settings'}|{kind:'stream'}|{kind:'match'|'player', id:number};
type Open=(m:Modal)=>void;

function Matches({cup:c,open}:{cup:Cup,open:Open}){
 const {stages,stageOf,nums}=format(c);
 const [filter,setFilter]=useState(0);
 return <div className="pane">
  <div className="filters">{['Wszystkie',...stages].map((s,i)=><button key={i} aria-pressed={filter===i} onClick={()=>setFilter(i)}>{s}</button>)}</div>
  <div className="list">{nums.filter(i=>!filter||stageOf[i]===filter-1).sort((a,b)=>c.matches[a].time.localeCompare(c.matches[b].time)).map(i=>{
    const m=c.matches[i], w=winner(m),[a,b]=opponents(c,i);
    return <button className="fixture" key={i} onClick={()=>open({kind:'match',id:i})}>
      <span className="when">{m.time}<small>{label(c,i)}</small></span>
      <span className="duel"><span className={w===0?'gold':''}>{nameOf(c,i,0)}</span><Crest player={c.players[a]}/><b>{m.status==='soon'?'vs':m.scores.join(' : ')}</b><Crest player={c.players[b]}/><span className={w===1?'gold':''}>{nameOf(c,i,1)}</span></span>
      <span className="fixture-end">{m.status==='soon'?states.soon:<MatchStatus match={m}/>}<small>BO{m.bo}</small></span>
    </button>
  })}</div>
  <p className="muted note">Godziny spotkań podano według czasu polskiego.</p>
 </div>
}
function AddButton({cup,open,compact=false}:{cup:Cup,open:Open,compact?:boolean}){
 const full=cup.players.length>=MAX_PLAYERS;
 const title=full?'Osiągnięto limit '+playerCount(MAX_PLAYERS):'Dodaj uczestnika';
 return <button type="button" className={compact?'add-shortcut':'add-participant'} title={title}
   aria-label={compact?'Dodaj uczestnika z listy':undefined} disabled={full} onClick={()=>open({kind:'add'})}>
   <Plus aria-hidden/>{!compact&&title}
 </button>;
}
function Players({cup:c,open,admin}:{cup:Cup,open:Open,admin:boolean}){
 return <>
 {admin&&<AddButton cup={c} open={open}/>}
 <div className="pane grid">{c.players.map((player,i)=>{
 const r=record(c,i);
 return <button key={i} onClick={()=>open({kind:'player',id:i})}><span className="medal"><Crest player={player}/></span><strong>{player.name}</strong><small>Wygrane {r.won} <span>·</span> Przegrane {r.lost}</small></button>
 })}</div>
 </>;
}
function MatchView({c,id,admin,edit,open}:{c:Cup,id:number,admin:boolean,edit:()=>void,open:Open}) {
 const m=c.matches[id];
 const plan=format(c),drop=plan.tree.findIndex(pair=>pair.some(s=>typeof s!=='number'&&s.from===id&&s.loss));
 return <>
  <div className="match-meta"><MatchStatus match={m}/><span>BO{m.bo}</span></div>
  <div className="versus">{opponents(c,id).map((player,k)=><button key={k} disabled={player<0} onClick={()=>open({kind:'player',id:player})}><Crest player={c.players[player]}/><strong className={winner(m)===k?'gold':''}>{nameOf(c,id,k)}</strong></button>)}
   <b>{m.status==='soon'?'vs':m.scores.join(' : ')}</b>
  </div>
  <p className="note">{datePL(c.date)}, godz. {m.time} <span>·</span> Czas polski</p>
  <div className="format">Mapa<strong>{c.map}</strong></div>
  <div className="format">Format<strong>Do {(m.bo+1)/2} {m.bo===1?'wygranej':'wygranych'}</strong></div>
  {c.double&&id<=plan.upper&&<div className="format">Po porażce<strong>{label(c,drop)}</strong></div>}
  {c.double&&id<plan.final&&plan.next[id]!==undefined&&plan.board[id]!=='finals'&&<div className="format">Po wygranej<strong>{label(c,plan.next[id])}</strong></div>}
  {c.double&&id===2*c.players.length-3&&<p className="muted">Wygrana gracza z dolnej drabinki oznacza drugi, decydujący finał.</p>}
  {c.rules&&<><h3>Zasady pojedynku</h3><p className="rules">{c.rules}</p></>}
  {admin&&<button className="primary" onClick={edit}><Pencil/>Edytuj mecz</button>}
 </>;
}
function PlayerView({c,id,admin,edit,open}:{c:Cup,id:number,admin:boolean,edit:()=>void,open:Open}) {
 const t=c.players[id];
 return <>
  <div className="player-head"><Crest player={t}/></div>
  <h3>{record(c,id).title}</h3>
  <h3>Mecze gracza</h3>
  {format(c).nums.filter(i=>opponents(c,i).includes(id)).map(i=>{
   const m=c.matches[i],k=opponents(c,i)[0]===id?1:0;
   return <button className="player-game" key={i} onClick={()=>open({kind:'match',id:i})}><small>{label(c,i)}</small><b>{nameOf(c,i,k)}</b><span>{m.status==='soon'?m.time:m.scores[1-k]+' : '+m.scores[k]}</span></button>
  })}
  {admin&&<button className="primary" onClick={edit}><Pencil/>Edytuj gracza</button>}
 </>
}

type Save=(next:Cup,confirmReset?:boolean)=>Promise<void>;
function MatchEditor({c,id,save,busy}:{c:Cup,id:number,save:Save,busy:boolean}){
 const [m,set]=useState<Match>(c.matches[id]);
 const waiting=opponents(c,id).includes(-1);
 const {next,cleared}=editMatch(c,id,m);
 const error=validate(next);
 return <form onSubmit={e=>{e.preventDefault();if(!error)save(next)}}>
   <div className="fields"><label>Godzina<input required type="time" value={m.time} onChange={e=>set({...m,time:e.target.value})}/></label>
   <label>Format<select value={m.bo} onChange={e=>set({...m,bo:Number(e.target.value) as Match['bo']})}>{[1,3,5].map(b=><option key={b} value={b}>BO{b}</option>)}</select></label></div>
   <label>Status<select aria-label="Status" value={m.status} disabled={waiting} onChange={e=>set(e.target.value==='soon'?resetMatch(m):{...m,status:e.target.value as Match['status']})}>{Object.entries(states).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>
   {waiting?<p className="muted">Wynik będzie dostępny po wyłonieniu obu graczy.</p>:m.status!=='soon'&&[0,1].map(k=><label key={k} className="edit-score"><Crest player={c.players[opponents(c,id)[k]]}/><strong>{nameOf(c,id,k)}</strong><select value={m.scores[k]} onChange={e=>{const s:[number,number]=[...m.scores];s[k]=Number(e.target.value);set({...m,scores:s})}}>{[0,1,2,3].map(n=><option key={n}>{n}</option>)}</select></label>)}
   {cleared.length>0&&<p className="warn">Zmiana zwycięzcy wyzeruje także wyniki kolejnych spotkań ({cleared.map(i=>label(c,i)).join(', ')}).</p>}
   {error&&<p className="warn">{error}</p>}
   <button className="primary" disabled={busy||!!error}>{busy?'Zapisywanie…':'Zapisz mecz'}</button>
 </form>
}
function Emblems({value,choose}:{value:number,choose:(icon:number)=>void}){
 return <div className="emblems">{icons.map(i=><button key={i} type="button" aria-label={'Ikona '+(i+1)} aria-pressed={value===i} onClick={()=>choose(i)}><img alt="" src={'/clash-'+i+'.png'}/></button>)}</div>
}

function AddPlayers({c,save,busy}:{c:Cup,save:Save,busy:boolean}){
 const initial=c.players.length;
 const [added,setAdded]=useState<Player[]>([{name:'',icon:initial%ICON_COUNT}]);
 const [picker,pick]=useState<number|null>(null);
 const [reset,confirmReset]=useState(false);
 const list=useRef<HTMLDivElement>(null);
 const count=initial+added.length;
 const players=c.players.concat(added.map(p=>({...p,name:p.name.trim()})));
 const next:Cup={...c,players,matches:resizeSchedule(c,count),demo:false};
 const plan=format(next);
 const started=!c.demo&&c.matches.some(m=>m.status!=='soon');
 const incomplete=added.some(p=>!p.name.trim());
 const error=incomplete?'':validate(next);
 const blocked=busy||incomplete||!!error||(started&&!reset);
 const opening=plan.nums.filter(id=>plan.tree[id].some(slot=>typeof slot==='number'&&slot>initial));
 function update(i:number,change:Partial<Player>){
   setAdded(old=>old.map((p,j)=>j===i?{...p,...change}:p));
 }
 function changeRows(rows:Player[]){
   pick(null);confirmReset(false);setAdded(rows);
 }
 return <form className="add-form" onSubmit={e=>{e.preventDefault();if(!blocked)save(next,reset)}}>
   <fieldset disabled={busy}>
     <legend>Nick gracza</legend>
     <div ref={list} className="new-names">
       {added.map((p,i)=>{
         const seed=initial+i+1;
         return <div key={seed}>
           <div className="new-player">
             <button type="button" title="Zmień emblemat" aria-label={'Emblemat gracza '+seed} aria-expanded={picker===i} onClick={()=>pick(picker===i?null:i)}>
               <Crest player={p}/>
             </button>
             <input autoComplete="off" placeholder="Wpisz nick" value={p.name} aria-label={'Nick gracza '+seed} required maxLength={24} onChange={e=>update(i,{name:e.target.value})}/>
             {added.length>1&&<button type="button" aria-label={'Usuń pole '+seed} onClick={()=>changeRows(added.filter((_,k)=>k!==i))}><X/></button>}
           </div>
           {picker===i&&<Emblems value={p.icon} choose={icon=>{update(i,{icon});pick(null)}}/>}
         </div>
       })}
     </div>
     {count<MAX_PLAYERS&&<button type="button" className="more-names" onClick={()=>{
       changeRows([...added,{name:'',icon:count%ICON_COUNT}]);
       requestAnimationFrame(()=>list.current?.querySelector<HTMLInputElement>(':scope > div:last-child input')?.focus());
     }}><Plus/>Dodaj kolejny nick</button>}
   </fieldset>
   {error&&<p role="alert" className="warn">{error}</p>}
   <div className="registration-summary">
     <strong aria-live="polite">{initial} → {playerCount(count)}</strong>
     <span>{plan.byes?countPL(plan.rounds[0].length,'baraż','baraże','baraży'):'Bez baraży'} · {matchCount(plan.nums.length)}{c.double?' + możliwy rewanż':''}</span>
     {!incomplete&&!error&&<div className="seed-preview">{opening.map(id=><div key={id}>
       <small>{label(next,id)}</small>
       <span>{nameOf(next,id,0)} <em>vs</em> {nameOf(next,id,1)}</span>
     </div>)}</div>}
   </div>
   {started&&<label className="reset caution"><input type="checkbox" checked={reset} disabled={busy} onChange={e=>confirmReset(e.target.checked)}/><span>Turniej już trwa. Potwierdzam wyzerowanie wszystkich wyników i przebudowę drabinki.</span></label>}
   <button className="primary" disabled={blocked}>{busy?'Zapisywanie…':started?'Wyzeruj wyniki i dodaj':'Dodaj do drabinki'}</button>
 </form>
}

function PlayerEditor({c,id,save,busy}:{c:Cup,id:number,save:Save,busy:boolean}){
 const [t,set]=useState(c.players[id]);
 return <form onSubmit={e=>{e.preventDefault();save({...c,players:c.players.map((v,i)=>i===id?t:v)})}}>
  <label>Nick gracza<input value={t.name} required maxLength={24} onChange={e=>set({...t,name:e.target.value})}/></label>
  <Emblems value={t.icon} choose={icon=>set({...t,icon})}/>
  <button className="primary" disabled={busy}>{busy?'Zapisywanie…':'Zapisz gracza'}</button>
 </form>
}
function Setup({c,save,busy}:{c:Cup,save:Save,busy:boolean}){
 const initial=c.players.length;
 const [raw,setRaw]=useState(String(initial)),[draft,set]=useState(c);
 const [reset,toggle]=useState(c.demo),[shuffled,setShuffled]=useState(false);
 const [confirmed,confirm]=useState(false);
 const valid=validSize(Number(raw)),count=valid?Number(raw):initial;
 const dual=!!draft.double,plan=bracket(count,dual);
 const resized=count!==initial||dual!==!!c.double,shrinking=count<initial;
 const started=!c.demo&&c.matches.some(m=>m.status!=='soon');
 const needsReset=started&&(resized||shuffled);
 const players=draft.players.slice(0,count);
 const matches=resizeSchedule(c,count,dual);
 const next:Cup={...draft,players,demo:false,matches:reset||resized?matches:c.matches};
 const error=validate(next);
 function changeCount(value:string){
   setRaw(value);confirm(false);
   const size=Number(value);
   if(!validSize(size))return;
   set(old=>{
     if(old.players.length>=size)return old;
     // Keep removed names in the draft until save, so stepping back is reversible.
     const list=old.players.slice();
     while(list.length<size){
       const i=list.length;
       let name='Gracz '+(i+1);
       while(list.some(p=>p.name.toLowerCase()===name.toLowerCase()))name+='_';
       list.push({name,icon:i%ICON_COUNT});
     }
     return {...old,players:list};
   });
 }
 function shuffle(){
   const list=players.slice();
   for(let i=list.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[list[i],list[j]]=[list[j],list[i]]}
   set({...draft,players:[...list,...draft.players.slice(count)]});setShuffled(true);
 }
 const blocked=busy||!valid||!!error||(needsReset&&!reset)||(shrinking&&!confirmed);
 const prelim=plan.rounds[0].length;
 return <form onSubmit={e=>{e.preventDefault();if(!blocked)save(next,reset)}}>
   <div className="cup-size">
     <div><label htmlFor="size">Liczba miejsc</label>
       <span aria-live="polite">{valid?dual?matchCount(2*count-2)+' + ew. rewanż':matchCount(count-1)+' · '+countPL(plan.rounds.length,'runda','rundy','rund'):'Wpisz od '+MIN_PLAYERS+' do '+MAX_PLAYERS}</span>
     </div>
     <div className="step-count">
       <button type="button" aria-label="Odejmij miejsce" disabled={count<=MIN_PLAYERS} onClick={()=>changeCount(String(count-1))}><Minus/></button>
       <input id="size" inputMode="numeric" type="number" step={1} min={MIN_PLAYERS} max={MAX_PLAYERS} required value={raw} onFocus={e=>e.target.select()} onChange={e=>changeCount(e.target.value)}/>
       <button type="button" aria-label="Dodaj miejsce" disabled={count>=MAX_PLAYERS} onClick={()=>changeCount(String(count+1))}><Plus/></button>
     </div>
   </div>
   <label className="reset double-toggle"><input type="checkbox" checked={dual} onChange={e=>{set({...draft,double:e.target.checked});confirm(false)}}/>Drabinka przegranych</label>
   <p className="size-summary">{dual?'Gracz odpada po dwóch porażkach. Jeśli finalista z dolnej drabinki wygra wielki finał, pojawi się mecz rozstrzygający.':'Gracz odpada po pierwszej porażce.'}</p>
   {valid&&<p className="size-summary">{plan.byes?
     <>{countPL(prelim,'baraż','baraże','baraży')}. {plan.byes===1?'Gracz z miejsca 1 przechodzi od razu do drugiej rundy.':'Miejsca 1–'+plan.byes+' przechodzą od razu do drugiej rundy.'}</>:
     count===2&&!dual?'Obaj gracze zagrają w finale.':'Wszyscy zaczynają w pierwszej rundzie.'}</p>}
   {shrinking&&<label className="reset caution"><input type="checkbox" checked={confirmed} onChange={e=>confirm(e.target.checked)}/><span>Potwierdzam usunięcie {initial-count===1?'ostatniego miejsca':'miejsc '+(count+1)+'–'+initial} ({draft.players.slice(count,initial).map(p=>p.name).join(', ')}).</span></label>}
   {(started||c.demo)&&<label className={'reset'+(needsReset?' caution':'')}><input type="checkbox" checked={reset} disabled={shuffled&&started} onChange={e=>toggle(e.target.checked)}/><span>{needsReset?'Potwierdzam wyzerowanie wyników i przebudowę drabinki.':c.demo?'Usuń wyniki przykładowe przy zapisie':'Wyzeruj wszystkie wyniki i statusy meczów'}</span></label>}
   {needsReset&&!reset&&<p className="warn">Zmiana formatu lub rozstawienia po starcie wymaga potwierdzenia resetu.</p>}
   <label>Data turnieju<input type="date" required value={draft.date} onChange={e=>set({...draft,date:e.target.value})}/></label>
   <label>Mapa<input required maxLength={44} value={draft.map} onChange={e=>set({...draft,map:e.target.value})}/></label>
   <label>Zasady pojedynku (opcjonalnie)<textarea rows={2} placeholder="Jak wygrać pojedynek?" maxLength={700} value={draft.rules} onChange={e=>set({...draft,rules:e.target.value})}/></label>
   <div className="seed-heading"><h3>Rozstawienie</h3><button type="button" className="random" disabled={!valid||(!reset&&started)} onClick={shuffle}><Shuffle/>Losuj</button></div>
   {started&&!reset&&<p className="muted">Przed ponownym losowaniem zaznacz opcję wyzerowania wyników.</p>}
   <div className="seed-list">
   {players.map((p,id)=><label className={'seed'+(id>=initial?' new-seed':'')} key={id}>
     <span>{id+1}</span><Crest player={p}/>
     <input aria-label={'Gracz '+(id+1)} maxLength={24} required value={p.name} onFocus={e=>{if(p.name==='Gracz '+(id+1))e.target.select()}} onChange={e=>set({...draft,players:draft.players.map((v,i)=>i===id?{...v,name:e.target.value}:v)})}/>
   </label>)}
   </div>
   {valid&&<details className="seed-preview"><summary>Pary po rozstawieniu</summary>
     {plan.nums.filter(id=>plan.tree[id].some(slot=>typeof slot==='number')).map(id=><div key={id}>
       <small>{plan.names[id]}</small>
       <span>{nameOf(next,id,0)} <em>vs</em> {nameOf(next,id,1)}</span>
     </div>)}
   </details>}
   {error&&<p role="alert" className="warn">{error}</p>}
   <button className="primary" disabled={blocked}>{busy?'Zapisywanie…':resized?'Zapisz drabinkę · '+playerCount(count):reset?'Zapisz i wyzeruj wyniki':'Zapisz ustawienia'}</button>
 </form>
}
function Overlay({modal,open,close,snap,update}:{modal:Modal,open:Open,close:()=>void,snap:Snapshot,update:(s:Snapshot)=>void}){
 const {cup:c,admin,version}=snap;
 const [editing,edit]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const el=ref.current!;el.showModal();el.querySelector<HTMLInputElement>('.new-player input')?.focus();return ()=>el.close()},[]);
 const save:Save=async (next,confirmReset=false)=>{
  const msg=validate(next);if(msg){setError(msg);return}
  setBusy(true);setError('');
  try{
   const res=await fetch('/api/cup',{method:'PUT',headers:{'Content-Type':'application/json','X-Cup-Edit':'1'},body:JSON.stringify({cup:next,version,confirmReset})});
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
  <h2 id="modal-title">{modal.kind==='add'?'Dodaj uczestnika':modal.kind==='stream'?'Transmisja w OBS':modal.kind==='settings'?'Panel organizatora':modal.kind==='player'?c.players[modal.id].name:label(c,modal.id)}</h2>
  {admin&&(modal.kind==='settings'||modal.kind==='stream')&&<div className="staff-actions">
    {modal.kind==='settings'?<button onClick={()=>open({kind:'stream'})}><Radio/>Transmisja w OBS</button>:<button onClick={()=>open({kind:'settings'})}><Settings/>Ustawienia</button>}
    <button disabled={busy} onClick={leave}><LogOut/>Wyloguj</button>
  </div>}
  {modal.kind==='add'?(admin&&<AddPlayers {...args}/>):modal.kind==='stream'?(admin&&<StreamSetup cup={c}/>):modal.kind==='settings'?(admin&&<Setup {...args}/>):modal.kind==='player'?(admin&&editing?<PlayerEditor {...args} id={modal.id}/>:<PlayerView {...args} id={modal.id}/>):(admin&&editing?<MatchEditor {...args} id={modal.id}/>:<MatchView {...args} id={modal.id}/>)}
  {error&&<p role="alert" className="warn">{error}</p>}
  </section>
 </dialog>
}

function Snow(){
 return <div className="snow" aria-hidden>{Array.from({length:74},(_,i)=><i key={i} style={{left:((i*71)%101)+'%',animationDelay:-(i*7.23%23)+'s',animationDuration:(14+i%11)+'s',opacity:0.19+i%6*0.095,width:(1.3+i%3)+'px'} as CSSProperties}/>)}</div>
}


function Roster({cup:c,open,admin}:{cup:Cup,open:Open,admin:boolean}){
 const [query,search]=useState('');
 const people=c.players.map((p,id)=>({p,id,...record(c,id)})).filter(({p})=>p.name.toLowerCase().includes(query.trim().toLowerCase()));
 const live=people.filter(p=>p.state==='live').length;
 return <aside className="roster" aria-label="Lista graczy">
   <div className="roster-label">Uczestnicy <strong>{c.players.length}</strong>{admin&&<AddButton cup={c} open={open} compact/>}</div>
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
 const id=featured(c),m=c.matches[id];
 return <section className={'lobby art'+art}>
   <div className="scene" key={art} aria-hidden/>
   <div className="event">
    <CupTitle/>
    <p className="lobby-meta">League of Legends <span>·</span> 1 vs 1 <span>·</span> {datePL(c.date)}</p>
    <button className="feature" onClick={()=>open({kind:'match',id})}>
     <span className="feature-label">{m.status==='live'?<MatchStatus match={m}/>:m.status==='soon'?'Najbliższy mecz':'Zakończono'}<span>·</span>{label(c,id)}</span>
     <span className="duel"><span>{nameOf(c,id,0)}</span><b>{m.status==='soon'?m.time:m.scores.join(' : ')}</b><span>{nameOf(c,id,1)}</span></span>
    </button>
   </div>
   <div className="scenes" aria-label="Wybór tła">{artNames.map((name,i)=><button key={i} title={name} onClick={()=>setArt(i)} aria-label={'Tło '+name} aria-pressed={art===i}><img alt="" src={'/'+name.toLowerCase()+'.jpg'}/></button>)}</div>
 </section>
}

export default function Tournament({initial,date,count}:{initial?:Snapshot,date?:string,count?:number}){
 const [entered,enter]=useState(!!initial),[tab,setTab]=useState(1),[modal,show]=useState<Modal|null>(null),[snow,setSnow]=useState(true),[full,setFull]=useState(false),[canFull,enableFull]=useState(true);
 const {snap,setSnap,offline}=useFeed(initial??null,entered&&(!initial||!modal||modal.kind==='stream'));
 const c=snap?.cup;
 const shape=c?c.players.length+'-'+format(c).final:'';
 const lastSize=useRef(shape);
 const sizeChanged=!!c&&lastSize.current!==shape;
 useEffect(()=>{
   if(sizeChanged){lastSize.current=shape;show(null)}
 },[sizeChanged,shape]);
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
   const sources=['/braum.jpg','/poppy.jpg','/freljord.jpg','/cup.png','/king.jpg','/play.png','/jinx.jpg',...icons.map(i=>'/clash-'+i+'.png')];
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
       <div className="meta"><span><Swords/>1 vs 1</span>{count&&<span><UsersRound/>{playerCount(count)}</span>}{date&&<span><CalendarDays/>{datePL(date)}</span>}</div>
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
      <div className="meta"><span><Swords/>1 vs 1</span><span><UsersRound/>{playerCount(c.players.length)}</span><span><CalendarDays/>{datePL(c.date)}</span></div>
     </div>
     <div className="content" key={tab+'-'+shape}>{tab===1?<Bracket {...props}/>:tab===2?<Matches {...props}/>:<Players {...props} admin={snap.admin}/>}</div>
    </>}
    <footer>{c.demo&&<span>Dane przykładowe</span>}<a href="https://www.riotgames.com/pl/legal" target="_blank" rel="noreferrer">Projekt fanowski z materiałami Riot Games. Riot Games nie wspiera ani nie sponsoruje projektu.</a></footer>
   </main>
   {rail&&<Roster {...props} admin={snap.admin}/>}
   {modal&&!sizeChanged&&<Overlay key={JSON.stringify(modal)} modal={modal} open={show} close={()=>show(null)} snap={snap} update={setSnap}/>}
 </div>;
}
