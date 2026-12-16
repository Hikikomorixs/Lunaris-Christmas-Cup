import {Broadcast} from '../broadcast';
export const metadata={title:'Transmisja | Lunaris Christmas Cup',robots:{index:false,follow:false}};
export default async function OverlayPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
  const p=await searchParams;
  const pinned=typeof p.mecz==='string' && /^[1-9]$/.test(p.mecz) ? Number(p.mecz)-1 : undefined;
  return <Broadcast pinned={pinned} flip={p.zamien==='1'} bottom={p.dol==='1'}/>;
}
