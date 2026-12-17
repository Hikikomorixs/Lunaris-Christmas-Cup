export type Player = {name:string, icon:number}
export type Match = {time:string, scores:[number,number], status:'soon'|'live'|'done', bo:1|3|5}
export type Cup = {double?:boolean, players:Player[], matches:Match[], date:string, demo:boolean, map:string, rules:string}
export type Snapshot = {cup:Cup, version:number, admin:boolean}
export const states = {soon:'Zaplanowany',live:'Na żywo',done:'Zakończony'};
export const MIN_PLAYERS=2,MAX_PLAYERS=64,ICON_COUNT=10;
export const icons=Array.from({length:ICON_COUNT},(_,i)=>i);
export function countPL(n:number,one:string,few:string,many:string){
 const mod=n%10;
 return n+' '+(n===1?one:mod>=2&&mod<=4&&(n%100<12||n%100>14)?few:many);
}
export const playerCount=(n:number)=>countPL(n,'gracz','graczy','graczy');
export const matchCount=(n:number)=>countPL(n,'mecz','mecze','meczów');
export const validSize=(n:number)=>Number.isInteger(n)&&n>=MIN_PLAYERS&&n<=MAX_PLAYERS;

// A number is a one-based seed. Only real matches get an ID; byes are direct seeds.
export type Board='upper'|'lower'|'finals';
export const boardName={upper:'Drabinka wygranych',lower:'Drabinka przegranych',finals:'Wielki finał'};
type Feed={from:number;loss?:true};
type Slot=number|Feed;
type Link='none'|'feed'|'branch'|'elbow';
type Position={start:number;span:number;link:Link;index:number;offset?:number};
function seedOrder(size:number):number[]{
 // Keep the original ten-player quarterfinals: 1/8, 4/5, 3/6, 2/7.
 if(size===2)return [1,2];
 if(size===4)return [1,4,3,2];
 return seedOrder(size/2).flatMap(seed=>[seed,size+1-seed]);
}
function build(n:number,double:boolean,rematch:boolean){
 if(!validSize(n))throw new RangeError('Nieprawidłowa liczba miejsc.');
 const capacity=2**Math.ceil(Math.log2(n));
 const byes=capacity-n,playIn=byes>0;
 const compressed=playIn&&n<=capacity*.75;
 const depth=capacity/(compressed?4:2),rows=Math.max(depth,4);
 const tree:[Slot,Slot][]=[],rounds:number[][]=[],stages:string[]=[],stageOf:number[]=[];
 const names:string[]=[],targets:string[]=[],refs:string[]=[],next:number[]=[],positions:Position[]=[];
 let level:Slot[]=seedOrder(capacity);
 while(level.length>1){
   const round=rounds.length,slots=level.length/2,ids:number[]=[],advance:Slot[]=[];
   const prelim=round===0&&playIn;
   const title=prelim?'Baraże':slots===1?'Finał':slots===2?'Półfinały':slots===4?'Ćwierćfinały':'1/'+slots+' finału';
   const single=prelim?'Baraż':slots===1?'Wielki finał':slots===2?'Półfinał':slots===4?'Ćwierćfinał':title;
   const ref=prelim?'barażu':slots===2?'PF':slots===4?'ĆF':'1/'+slots;
   for(let j=0;j<slots;j++){
     const a=level[2*j],b=level[2*j+1];
     if(typeof b==='number'&&b>n){advance.push(a);continue}
     const id=tree.length;
     tree.push([a,b]);ids.push(id);stageOf.push(round);
     names.push(slots===1?single:single+' '+ids.length);
     targets.push(slots===1?'finału':(slots===2?'półfinału':slots===4?'ćwierćfinału':title)+' '+ids.length);
     refs.push('Zwycięzca '+ref+' '+ids.length);
     const span=rows/slots;
     positions.push({start:1+j*span,span,link:'none',index:j});
     if(typeof a!=='number'){next[a.from]=id;positions[a.from].link='branch'}
     if(typeof b!=='number'){
       next[b.from]=id;
       if(typeof a==='number'){
         const source=positions[b.from];
         source.link=compressed?'feed':'elbow';
         if(compressed){source.start=positions[id].start;source.span=span}
       }
     }
     advance.push({from:id});
   }
   rounds.push(ids);stages.push(title);level=advance;
 }
 const upper=tree.length-1,upperRounds=rounds.length;
 const board:Board[]=tree.map(()=>'upper');
 const lowerRows=Math.max(4,capacity/4);
 const sections:Board[]=['upper'];
 let final=upper;
 if(double){
   names[upper]='Finał górnej drabinki';
   stages[upperRounds-1]='Finał górny';
   refs[upper]='Zwycięzca górnej';
   targets[upper]='finału górnej drabinki';
   // Preserve empty seed positions while building the lower bracket. A bye
   // never produces a loser. Cross incoming players to avoid direct rematches.
   type Entry=Feed|null;
   const drops=(round:number)=>{
     const out=Array<Entry>(capacity/2**(round+1)).fill(null);
     for(const id of rounds[round])out[positions[id].index]={from:id,loss:true};
     return out;
   };
   let lowerRound=0;
   function lowerStep(field:Entry[],incoming?:Entry[]){
     const slots=incoming?field.length:field.length/2,ids:number[]=[],advance:Entry[]=[];
     const span=lowerRows/slots;
     for(let j=0;j<slots;j++){
       const a=field[incoming?j:j*2],b=incoming?incoming[j]:field[j*2+1];
       if(!a||!b){advance.push(a||b);continue}
       const id=tree.length,short=(lowerRound+1)+'.'+(ids.length+1);
       tree.push([a,b]);ids.push(id);board.push('lower');stageOf.push(rounds.length);
       positions.push({start:1+j*span,span,link:'none',index:j});
       names.push('Dolna '+short);targets.push('meczu '+short);refs.push('Wygrany '+short);
       for(const entry of [a,b])if(!entry.loss){
         const src=positions[entry.from],dest=positions[id];
         next[entry.from]=id;
         src.offset=dest.start-src.start+(span-src.span)/2;
         src.link=src.offset?'elbow':'feed';
       }
       advance.push({from:id});
     }
     if(ids.length){rounds.push(ids);stages.push('Dolna '+(++lowerRound));}
     return advance;
   }
   let field=drops(0);
   for(let r=1;r<upperRounds;r++){
     field=lowerStep(field);
     field=lowerStep(field,drops(r).reverse());
   }
   const survivor=field[0]!;
   if(!survivor.loss){
     sections.push('lower');
     names[survivor.from]='Finał dolnej drabinki';
     stages[stages.length-1]='Finał dolny';
     targets[survivor.from]='finału dolnej drabinki';
     refs[survivor.from]='Zwycięzca dolnej';
     next[survivor.from]=tree.length;
   }
   sections.push('finals');
   const grand=tree.length;
   next[upper]=grand;
   for(const second of [false,true]){
     const id=tree.length;
     tree.push(second?[{from:grand,loss:true},{from:grand}]:[{from:upper},survivor]);
     board.push('finals');stageOf.push(rounds.length);
     names.push(second?'Decydujący finał':'Wielki finał');
     refs.push('Zwycięzca finału');targets.push(second?'decydującego finału':'wielkiego finału');
     positions.push({start:1,span:4,index:0,link:'none'});
     // The second series only exists if the undefeated finalist just lost.
     if(second&&!rematch)break;
     if(second){next[grand]=id;positions[grand].link='feed'}
     final=id;
     rounds.push([id]);stages.push(names[id]);
   }
 }
 const nums=tree.map((_,i)=>i).slice(0,final+1);
 return {capacity,byes,rows,lowerRows,board,sections,tree,rounds,stages,stageOf,names,targets,refs,next,positions,nums,final,upper};
}
const cache=new Map<string,ReturnType<typeof build>>();
export function bracket(n:number,double=false,rematch=false){
 const key=[n,double,rematch].join('-');
 let data=cache.get(key);
 if(!data){data=build(n,double,rematch);cache.set(key,data)}
 return data;
}
export function format(c:Cup){
 const first=c.matches[2*c.players.length-3];
 return bracket(c.players.length,!!c.double,!!(c.double&&first&&winner(first)===1));
}
export const label=(c:Cup,id:number)=>format(c).names[id];
export const sources=(c:Cup,id:number)=>format(c).tree[id].flatMap(slot=>typeof slot==='number'?[]:[slot.from]);
export function winner(m:Match){return m.status!=='done'?-1:m.scores[0]>m.scores[1]?0:1}
export function side(c:Cup,id:number,pos:number):number{
 const slot=format(c).tree[id][pos];
 if(typeof slot==='number')return slot-1;
 const won=winner(c.matches[slot.from]);
 return won===-1?-1:side(c,slot.from,slot.loss?1-won:won);
}
export function opponents(c:Cup,i:number){return [side(c,i,0),side(c,i,1)]}
export function nameOf(c:Cup,i:number,k:number){
 const slot=format(c).tree[i][k], player=c.players[side(c,i,k)];
 if(player)return player.name;
 if(typeof slot==='number')return 'Gracz '+slot;
 const f=format(c);
 if(slot.loss)return slot.from===f.upper?'Przegrany z górnej':slot.from>f.upper?'Przegrany finału':f.refs[slot.from].replace('Zwycięzca','Przegrany');
 return f.refs[slot.from];
}
export function record(c:Cup,id:number){
 const games=format(c).nums.filter(n=>opponents(c,n).includes(id));
 const ended=games.filter(i=>c.matches[i].status==='done');
 const won=ended.filter(n=>opponents(c,n)[winner(c.matches[n])]===id).length;
 const lost=ended.length-won;
 const live=games.some(i=>c.matches[i].status==='live');
 const state=live?'live':lost>=(c.double?2:1)?'out':ended.includes(format(c).final)?'champion':lost?'lower':'ready';
 const title=({live:'W grze',out:'Poza turniejem',lower:'Dolna drabinka',champion:'Zwycięzca',ready:'W turnieju'})[state];
 return {won,lost,state,title}
}
export function datePL(date:string) {
  const [y,m,d]=date.split('-');
  return Number(d)+' '+['stycznia','lutego','marca','kwietnia','maja','czerwca','lipca','sierpnia','września','października','listopada','grudnia'][Number(m)-1]+' '+y
}
export function validate(c:Cup) {
 if(!validSize(c.players.length)||c.matches.length!==(c.double?2:1)*c.players.length-1)return 'Liczba meczów nie pasuje do drabinki.';
 if(!c.map.trim()) return "Podaj nazwę mapy.";
 if(!c.date || !Number.isFinite(Date.parse(c.date)) || new Date(c.date).toISOString().slice(0,10)!==c.date) return 'Wybierz prawidłową datę turnieju.';
 if(c.players.some(t=>!t.name.trim())) return 'Uzupełnij wszystkie nicki graczy.';
 if(new Set(c.players.map(t=>t.name.trim().toLowerCase())).size!==c.players.length) return 'Każdy gracz musi mieć inny nick.';
 for(const [i,m] of c.matches.entries()){
   const [a,b]=m.scores, toWin=(m.bo+1)/2;
   if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(m.time)) return label(c,i)+' wymaga godziny startu.';
   if(i>format(c).final){
     if(m.status!=='soon'||a||b)return 'Decydujący finał nie jest potrzebny.';
     continue;
   }
   if(sources(c,i).some(s=>c.matches[s].time>=m.time)) return label(c,i)+' musi się zacząć później niż poprzednia runda.';
   if(m.status!=='soon' && opponents(c,i).includes(-1)) return label(c,i)+' czeka na obu graczy.';
   if(m.status==='soon' && (a||b)) return 'Zaplanowany mecz musi mieć wynik 0 do 0.';
   if(m.status==='live' && Math.max(a,b)>=toWin) return label(c,i)+' ma już zwycięzcę. Wybierz status „Zakończony”.';
   if(m.status==='done' && (Math.max(a,b)!==toWin || a===b)) return label(c,i)+' wymaga wygranej jednego gracza w formacie BO'+m.bo+'.';
 }
 return '';
}
const toMinutes=(t:string)=>Number(t.slice(0,2))*60+Number(t.slice(3));
const clock=(m:number)=>[Math.floor(m/60),m%60].map(t=>String(t).padStart(2,'0')).join(':');
export function resetMatch(m:Match):Match {return {...m,scores:[0,0],status:'soon'}}
export function editMatch(c:Cup,i:number,match:Match) {
  const matches=c.matches.slice(), cleared:number[]=[];
  matches[i]=match;
  // A hidden deciding series should not prevent a later grand final kickoff.
  if(c.double&&i===matches.length-2&&winner(match)===1&&matches[i+1].time<=match.time){
    const minutes=Math.min(1439,toMinutes(match.time)+25);
    matches[i+1]={...matches[i+1],time:clock(minutes)};
  }
  if(winner(match)!==winner(c.matches[i])){
    // A changed result affects both the winner's and the loser's paths.
    const changed=new Set([i]);
    for(let id=i+1;id<matches.length;id++){
      if(matches[id].status==='soon'||!sources(c,id).some(src=>changed.has(src)))continue;
      changed.add(id);
      cleared.push(id);
      matches[id]=resetMatch(matches[id]);
    }
  }
  return {next:{...c,matches},cleared}
}
// Match settings follow their position in the tree. New fixtures take their
// round's kickoff time, with an earlier slot reserved for each dependency.
export function resizeSchedule(c:Cup,n:number,double=!!c.double):Match[]{
 const old=bracket(c.players.length,!!c.double,true),plan=bracket(n,double,true);
 if(n===c.players.length&&double===!!c.double)return c.matches.map(resetMatch);
 const first=Math.min(...c.matches.map(m=>toMinutes(m.time)),1440-plan.rounds.length);
 const step=Math.min(25,Math.floor((1439-first)/Math.max(1,plan.rounds.length-1)));
 const schedule:Match[]=[];
 for(const id of plan.nums){
   const round=plan.stageOf[id],distance=plan.rounds.length-1-round;
   const fromEnd=plan.stageOf[plan.upper]-round;
   const oldRound=plan.board[id]==='upper'?old.rounds[old.stageOf[old.upper]-fromEnd]??[]:[];
   const sibling=oldRound.find(k=>old.positions[k].index===plan.positions[id].index);
   const other=sibling??oldRound[0];
   let time=first+(plan.board[id]==='upper'?step*round:0);
   if(plan.stageOf[plan.upper]===old.stageOf[old.upper]&&other!==undefined)time=toMinutes(c.matches[other].time);
   for(const slot of plan.tree[id]){
     if(typeof slot!=='number')time=Math.max(time,toMinutes(schedule[slot.from].time)+(plan.board[id]==='upper'?1:step));
   }
   schedule.push({time:clock(Math.min(1439-distance,time)),scores:[0,0],status:'soon',
     bo:plan.board[id]==='finals'?5:c.matches[other]?.bo??(id===plan.final?5:3)});
 }
 return schedule;
}
// Initial roster for a new database. Never overwrites an existing tournament.
const initial:Cup={
 date:'2026-12-18',demo:false,map:'Howling Abyss',rules:'',
 players:["mateochad","impostorpiotrus","v0ke____","szczvr","dancinwithcats","Spoffort","Monka962","hikikomori","patrico9","Kiyanek"].map((name,i)=>({name,icon:[2,7,1,4,5,6,1,9,8,3][i]})),
 matches:['18:30','18:30','18:55','18:55','19:20','19:20','20:00','20:45','21:30'].map((time,i)=>({
    time,status:'soon',bo:i===8?5:3,scores:[0,0]
 }))
};
export const sample:Cup={...initial,double:true,matches:resizeSchedule(initial,initial.players.length,true)};
