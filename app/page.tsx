import Tournament from './tournament';
import {readCup} from '../lib/store';
export const dynamic='force-dynamic';
export default async function Page(){
  const date=await readCup().then(s=>s.cup.date).catch(()=>undefined);
  return <Tournament date={date}/>;
}
