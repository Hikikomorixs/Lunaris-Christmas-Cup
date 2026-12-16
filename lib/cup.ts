export type Player = {name:string, icon:number}
export type Match = {time:string, scores:[number,number], status:'soon'|'live'|'done', bo:1|3|5}
export type Cup = {players:Player[], matches:Match[], date:string, demo:boolean, map:string, rules:string}
export type Snapshot = {cup:Cup, version:number, admin:boolean}
export const states = {soon:'Zaplanowany',live:'Na żywo',done:'Zakończony'};
export const stages=['Baraże','Ćwierćfinały','Półfinały','Finał'];
export const rounds=[[0,1],[2,3,4,5],[6,7],[8]];
export const nums=rounds.flat();
export const stage=(id:number)=>rounds.findIndex(r=>r.includes(id));
export const label=(id:number)=>['Baraż 1','Baraż 2','Ćwierćfinał 1','Ćwierćfinał 2','Ćwierćfinał 3','Ćwierćfinał 4','Półfinał 1','Półfinał 2','Wielki finał'][id];

// Numbers indicate one-based player seeds. A source resolves to the winner of a previous match.
type Slot=number|{from:number};
export const tree:[Slot,Slot][]=[
 [8,9],[7,10],
 [1,{from:0}],[4,5],[3,6],[2,{from:1}],
 [{from:2},{from:3}],[{from:4},{from:5}],
 [{from:6},{from:7}]
];
export const sources=(i:number)=>tree[i].flatMap(slot=>typeof slot==='number'?[]:[slot.from]);
export function winner(m:Match){return m.status!=='done'?-1:m.scores[0]>m.scores[1]?0:1}
export function side(c:Cup,id:number,pos:number):number{
 const slot=tree[id][pos];
 if(typeof slot==='number')return slot-1;
 const won=winner(c.matches[slot.from]);
 return won===-1?-1:side(c,slot.from,won);
}
export function opponents(c:Cup,i:number){return [side(c,i,0),side(c,i,1)]}
export function nameOf(c:Cup,i:number,k:number){
 const slot=tree[i][k], player=c.players[side(c,i,k)];
 if(player)return player.name;
 if(typeof slot==='number')return 'Gracz '+slot;
 return 'Zwycięzca '+['barażu 1','barażu 2','ĆF 1','ĆF 2','ĆF 3','ĆF 4','PF 1','PF 2'][slot.from];
}
export function record(c:Cup,id:number){
 const games=nums.filter(n=>opponents(c,n).includes(id));
 const ended=games.filter(i=>c.matches[i].status==='done');
 const won=ended.filter(n=>opponents(c,n)[winner(c.matches[n])]===id).length;
 const lost=ended.length-won;
 const live=games.some(i=>c.matches[i].status==='live');
 const state=live?'live':lost?'out':ended.includes(8)?'champion':'ready';
 const title=({live:'W grze',out:'Poza turniejem',champion:'Zwycięzca',ready:'W turnieju'})[state];
 return {won,lost,state,title}
}
export function datePL(date:string) {
  const [y,m,d]=date.split('-');
  return Number(d)+' '+['stycznia','lutego','marca','kwietnia','maja','czerwca','lipca','sierpnia','września','października','listopada','grudnia'][Number(m)-1]+' '+y
}
export function validate(c:Cup) {
 if(c.players.length!==10||c.matches.length!==9)return 'Drabinka wymaga 10 graczy i 9 meczów.';
 if(!c.map.trim()) return "Podaj nazwę mapy.";
 if(!c.date || !Number.isFinite(Date.parse(c.date)) || new Date(c.date).toISOString().slice(0,10)!==c.date) return 'Wybierz prawidłową datę turnieju.';
 if(c.players.some(t=>!t.name.trim())) return 'Uzupełnij wszystkie nicki graczy.';
 if(new Set(c.players.map(t=>t.name.trim().toLowerCase())).size!==10) return 'Każdy gracz musi mieć inny nick.';
 for(const [i,m] of c.matches.entries()){
   const [a,b]=m.scores, toWin=(m.bo+1)/2;
   if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(m.time)) return label(i)+' wymaga godziny startu.';
   if(sources(i).some(s=>c.matches[s].time>=m.time)) return label(i)+' musi się zacząć później niż poprzednia runda.';
   if(m.status!=='soon' && opponents(c,i).includes(-1)) return label(i)+' czeka na obu graczy.';
   if(m.status==='soon' && (a||b)) return 'Zaplanowany mecz musi mieć wynik 0 do 0.';
   if(m.status==='live' && Math.max(a,b)>=toWin) return label(i)+' ma już zwycięzcę. Wybierz status „Zakończony”.';
   if(m.status==='done' && (Math.max(a,b)!==toWin || a===b)) return label(i)+' wymaga wygranej jednego gracza w formacie BO'+m.bo+'.';
 }
 return '';
}
export function resetMatch(m:Match):Match {return {...m,scores:[0,0],status:'soon'}}
export function editMatch(c:Cup,i:number,match:Match) {
  const matches=c.matches.slice(), cleared:number[]=[];
  matches[i]=match;
  if(winner(match)!==winner(c.matches[i])){
    let child=nums.find(n=>sources(n).includes(i));
    while(child!==undefined && matches[child].status!=='soon'){
      cleared.push(child);
      matches[child]=resetMatch(matches[child]);
      const prev:number=child;
      child=nums.find(n=>sources(n).includes(prev));
    }
  }
  return {next:{...c,matches},cleared}
}
export const sample:Cup={
 date:'2026-12-18',demo:true,map:'Howling Abyss',rules:'',
 players:['Frosty','Ragnar','Lumi','Viper','Void','Atlas','Raptor','Ember','Snowie','Aurora'].map((name,i)=>({name,icon:[0,4,5,3,2,6,7,1,8,9][i]})),
 matches:['17:00','17:00','17:25','17:25','17:50','17:50','18:30','19:15','20:00'].map((time,i)=>({
    time,status:i<6?'done':i===6?'live':'soon',bo:i===8?5:3,
    scores:([[2,1],[2,0],[2,1],[2,0],[1,2],[2,0],[1,1],[0,0],[0,0]] as [number,number][])[i]
 }))
};
