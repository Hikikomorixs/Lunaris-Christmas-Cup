import Tournament from './tournament';
import {readCup} from '../lib/store';
export const dynamic='force-dynamic';
export default async function Page(){
  const cup=await readCup().then(s=>s.cup).catch(()=>undefined);
  return <Tournament date={cup?.date} count={cup?.players.length}/>;
}
