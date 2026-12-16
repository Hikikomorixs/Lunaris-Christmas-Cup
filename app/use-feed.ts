'use client';
import {useEffect,useState} from 'react';
import type {Snapshot} from '../lib/cup';

export async function fetchFeed(admin:boolean,signal:AbortSignal):Promise<Snapshot>{
  const r=await fetch(admin?'/api/session':'/api/cup',{cache:'no-store',signal});
  if(admin&&r.status===401) window.location.reload();
  if(!r.ok) throw Error('Brak danych');
  return r.json();
}

export function useFeed(initial:Snapshot|null,enabled:boolean,interval=9000){
  const [snap,setSnap]=useState(initial);
  const [offline,setOffline]=useState(false);
  const admin=snap?.admin===true;
  useEffect(()=>{
    if(!enabled)return;
    let stop=false;
    let pending:AbortController|undefined;
    const refresh=async()=>{
      if(pending || (document.hidden && interval>3000))return;
      pending=new AbortController();
      const limit=window.setTimeout(()=>pending?.abort(),9000);
      try{
        const data=await fetchFeed(admin,pending.signal);
        if(!stop){
          setSnap(old=>!old || data.version>=old.version?data:old);
          setOffline(false);
        }
      }catch{if(!stop)setOffline(true)}
      finally{clearTimeout(limit);pending=undefined}
    };
    void refresh();
    const timer=window.setInterval(refresh,interval);
    document.addEventListener('visibilitychange',refresh);
    return ()=>{stop=true;pending?.abort();clearInterval(timer);document.removeEventListener('visibilitychange',refresh)};
  },[enabled,admin,interval]);
  return {snap,setSnap,offline};
}
