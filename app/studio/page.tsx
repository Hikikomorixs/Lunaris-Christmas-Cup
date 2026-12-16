import {allowedStudio} from '../../lib/auth';
import {readBroadcast} from '../../lib/store';
import {readOptions} from '../../lib/air';
import {Join,Studio} from './studio';

export const metadata={title:'Studio | Lunaris Christmas Cup',robots:{index:false,follow:false}};
export const dynamic='force-dynamic';
export default async function StudioPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
  const options=readOptions(await searchParams);
  try{
    if(await allowedStudio())return <Studio options={options} initial={{...await readBroadcast(),now:Date.now()}}/>;
  }catch{return <main className="staff"><section><p>Nie można połączyć się z bazą. Odśwież stronę, aby spróbować ponownie.</p></section></main>}
  return <Join/>;
}
