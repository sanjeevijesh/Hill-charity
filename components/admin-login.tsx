'use client';
import { useRef, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { ArrowRight, Eye, EyeOff, LoaderCircle, LockKeyhole } from 'lucide-react';
export function AdminLogin({theme = 'blue',mfa=false}: {theme?: 'warm' | 'blue';mfa?:boolean}) {
  const router=useRouter();const [busy,setBusy]=useState(false);const lock=useRef(false);const [error,setError]=useState('');
  const [showPassword,setShowPassword]=useState(false);
  async function login(e:React.FormEvent<HTMLFormElement>) {
    e.preventDefault();if(lock.current)return;lock.current=true;setBusy(true);setError('');
    try { const r=await fetch('/api/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(e.currentTarget)))});const d=await r.json();if(!r.ok)throw new Error(d.error);router.refresh(); }
    catch(e){setError(e instanceof Error?e.message:'Unable to sign in.');}
    finally{lock.current=false;setBusy(false);}
  }
  return <main className="admin-login" data-theme={theme}><div className="login-story"><Image src="/media/legacy/img-img-slider8.jpg" alt="Hill Charity community" fill sizes="50vw" quality={100} priority/><div><span>HILL CHARITY</span><h1>Care begins<br/>with people.</h1><p>Hill Organisation for People’s Education</p></div></div><div className="login-panel"><form onSubmit={login}><Image src="/media/legacy/img-logo-logo.png" alt="Hill Charity" width={209} height={50} unoptimized/><div className="login-lock"><LockKeyhole size={20}/></div><h2>Welcome back.</h2><p>Sign in to view donation reports.</p><label>Username<input name="username" required autoComplete="username" maxLength={100}/></label><label htmlFor="admin-password">Password</label><div className="password-field"><input id="admin-password" name="password" type={showPassword ? "text" : "password"} required autoComplete="current-password" maxLength={256}/><button type="button" className="password-toggle" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} aria-controls="admin-password" onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}</button></div>{mfa&&<label>Authenticator code (if enabled for your account)<input name="code" inputMode="numeric" pattern="[0-9]{6}" minLength={6} maxLength={6} autoComplete="one-time-code"/></label>}{error&&<p className="form-error" role="alert">{error}</p>}<button className="button" disabled={busy}>{busy?<LoaderCircle className="spin" size={18}/>:<ArrowRight size={18}/>} {busy?'Signing in…':'Sign in'}</button><a className="login-back" href="/">Return to website</a></form></div></main>;
}
