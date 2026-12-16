import {configured, organizer} from '../../lib/auth';
import {readCup} from '../../lib/store';
import Tournament from '../tournament';
import Login from './login';

export const dynamic='force-dynamic';
export const metadata={title:'Organizator | Lunaris Christmas Cup', robots:{index:false,follow:false}};
export default async function AdminPage(){
  if(!configured) return <Login disabled/>;
  try{
    if(await organizer()){
      const data=await readCup();
      return <Tournament initial={{...data,admin:true}}/>;
    }
  }catch{return <Login offline/>}
  return <Login/>;
}
