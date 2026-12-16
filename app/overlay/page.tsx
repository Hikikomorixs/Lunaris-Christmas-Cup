import {readOptions} from '../../lib/air';
import {Broadcast} from '../broadcast';
export const metadata={title:'Transmisja | Lunaris Christmas Cup',robots:{index:false,follow:false}};
export default async function OverlayPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
  return <Broadcast {...readOptions(await searchParams)}/>;
}
