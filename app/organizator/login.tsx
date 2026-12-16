'use client';
import {useState,type FormEvent} from 'react';
import {LockKeyhole} from 'lucide-react';

export default function Login({disabled,offline}:{disabled?:boolean;offline?:boolean}){
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    const password=new FormData(e.currentTarget).get('password');
    setError('');setBusy(true);
    try{
      const response=await fetch('/api/session',{method:'POST',
        headers:{'Content-Type':'application/json','X-Cup-Edit':'1'},body:JSON.stringify({password})});
      if(response.ok){window.location.replace('/organizator');return}
      setError((await response.json()).error);
    }catch{setError('Brak połączenia. Spróbuj ponownie.')}
    setBusy(false);
  }
  return <main className="staff">
    <section>
      <img src="/cup.png" alt=""/>
      <p>Lunaris Christmas Cup</p>
      <h1>Panel organizatora</h1>
      {disabled?<p>Logowanie nie jest jeszcze skonfigurowane. Sprawdź ustawienia projektu.</p>:
       offline?<p>Nie można połączyć się z bazą. <a href="/organizator">Ponów próbę</a></p>:
       <form onSubmit={submit}>
        <input type="hidden" readOnly name="username" value="Organizator" autoComplete="username"/>
        <label>Hasło organizatora<input autoComplete="current-password" type="password" name="password" maxLength={256} required/></label>
        {error&&<p role="alert" className="warn">{error}</p>}
        <button className="primary" disabled={busy}><LockKeyhole/>{busy?'Logowanie…':'Zaloguj się'}</button>
       </form>}
      <a href="/">Wróć do turnieju</a>
    </section>
  </main>
}
