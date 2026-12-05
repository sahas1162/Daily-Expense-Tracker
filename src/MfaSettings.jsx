import React,{useState}from'react';
import{KeyRound,ShieldCheck}from'lucide-react';
import{createAuthenticatorSetup,disableLocalMfa,enableLocalMfa}from'./localAuth.js';
import'./account.css';

export default function MfaSettings({user,onUserUpdate}){
 const[setup,setSetup]=useState(null),[code,setCode]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function run(action){setBusy(true);setError('');try{await action()}catch(exception){setError(exception.message||'Could not update authenticator settings.')}finally{setBusy(false)}}
 function begin(){setError('');setSetup(createAuthenticatorSetup(user))}
 function enable(event){event.preventDefault();run(async()=>{const updated=await enableLocalMfa(user,setup.secret,code);onUserUpdate(updated);setSetup(null);setCode('')})}
 function disable(event){event.preventDefault();run(async()=>{const updated=await disableLocalMfa(user,code);onUserUpdate(updated);setCode('')})}
 return <div className="mfa-settings"><div className="mfa-settings-copy"><span className="mfa-icon"><KeyRound size={16}/></span><div><b>Authenticator app</b><small>{user.mfaEnabled?'Two-step sign-in is enabled.':'Optional: ask for an authenticator code at sign-in.'}</small></div><span className={`mfa-state ${user.mfaEnabled?'enabled':''}`}>{user.mfaEnabled?'On':'Off'}</span></div>
  {user.mfaEnabled?<form className="mfa-code-form" onSubmit={disable}><label>Enter a current authenticator code to turn MFA off<input autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={code} onChange={event=>setCode(event.target.value.replace(/\D/g,'').slice(0,6))} placeholder="000000" required/></label><button className="secondary" disabled={busy}>{busy?'Saving…':'Turn off MFA'}</button></form>:setup?<form className="mfa-setup-form" onSubmit={enable}><p>Add this account to an authenticator app using the setup key, or open the authenticator link on a compatible device.</p><a className="mfa-otpauth" href={setup.otpauth}>Open authenticator app</a><label className="mfa-secret-label">Setup key<code>{setup.secret}</code></label><label className="mfa-code-label">Enter the six-digit code to confirm<input autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={code} onChange={event=>setCode(event.target.value.replace(/\D/g,'').slice(0,6))} placeholder="000000" required/></label><div className="mfa-actions"><button type="button" className="secondary" onClick={()=>{setSetup(null);setCode('');setError('')}}>Cancel</button><button className="primary" disabled={busy}>{busy?'Checking…':'Confirm setup'}</button></div></form>:<button className="secondary mfa-start" onClick={begin} disabled={busy}><ShieldCheck size={15}/>{busy?'Preparing…':'Set up authenticator'}</button>}
  {error&&<p className="error mfa-error" role="alert">{error}</p>}
 </div>
}
