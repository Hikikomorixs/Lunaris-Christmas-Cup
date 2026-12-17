import {readBroadcast} from '../../../lib/store';
import BracketScreen from './screen';
import './screen.css';

export const dynamic='force-dynamic';
export const metadata={title:'Drabinka OBS | Lunaris Christmas Cup',robots:{index:false,follow:false}};

export default async function Screen({searchParams}:{searchParams:Promise<{widok?:string}>}){
 const {widok}=await searchParams;
 const fixed=widok==='wygrani'?'upper':widok==='przegrani'?'lower':widok==='final'?'finals':undefined;
 const state=await readBroadcast().catch(()=>null);
 return <BracketScreen fixed={fixed} initial={state?{...state,now:Date.now()}:undefined}/>;
}
