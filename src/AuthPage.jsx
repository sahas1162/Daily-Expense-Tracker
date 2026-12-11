import React,{useState}from'react';
import{ArrowRight,Eye,EyeOff,FileJson2,KeyRound,Leaf,LockKeyhole,Mail,UserRound}from'lucide-react';
import'./auth.css';
import BrandLogo from'./BrandLogo.jsx';

export default function AuthPage({onAuthenticate,onResetPassword,fileState,onChooseFile,onCreateFile,onReconnectFile,onUseCachedFile,onCreateFallbackFile,onImportFile,onResetFile}){
 const[mode,setMode]=useState('login'),[name,setName]=useState(''),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[confirmPassword,setConfirmPassword]=useState(''),[code,setCode]=useState(''),[mfaRequired,setMfaRequired]=useState(false),[showPassword,setShowPassword]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 async function submit(event){
  event.preventDefault();
  setError('');
  setNotice('');
  if(mode==='forgot'){
   if(!mfaRequired&&password!==confirmPassword){setError('Passwords do not match.');return}
   setBusy(true);
   try{
    const result=await onResetPassword({email,password,...(mfaRequired?{code}:{})});
    if(result?.mfaRequired){setMfaRequired(true);return}
    setMode('login');
    setMfaRequired(false);
    setPassword('');
    setConfirmPassword('');
    setCode('');
    setNotice('Password updated in your local account file. Sign in with your new password.');
   }catch(exception){setError(exception.message||'Could not reset password. Try again.')}
   finally{setBusy(false)}
   return;
  }
  setBusy(true);
  try{const result=await onAuthenticate({name,email,password,...(mfaRequired?{code}:{})},mode==='register');if(result?.mfaRequired){setMfaRequired(true);return}setMfaRequired(false)}catch(exception){setError(exception.message||'Could not sign in. Try again.')}finally{setBusy(false)}
 }
 async function fileAction(action){setBusy(true);setError('');try{await action()}catch(exception){if(exception.name!=='AbortError')setError(exception.message||'Could not open the account file.')}finally{setBusy(false)}}
 async function importFile(event){const file=event.target.files?.[0];if(file)await fileAction(()=>onImportFile(file));event.target.value=''}
 function changeMode(next){setMode(next);setError('');setNotice('');setMfaRequired(false);setCode('');setPassword('');setConfirmPassword('')}
 const fileReady=fileState.status==='ready'||fileState.status==='fallback-ready';
 const isRegister=mode==='register',isForgot=mode==='forgot';
 return <main className="auth-page"><section className="auth-card"><div className="auth-brand"><span className="auth-brand-icon"><BrandLogo size={32}/></span><span>Personal Ledger</span><small>BETA</small></div>
  {!fileReady?<><div className="auth-intro"><span className="auth-kicker">LOCAL ACCOUNT FILE</span><h1>{fileState.status==='loading'?'Preparing your ledger':fileState.status==='permission'?'Reconnect your file':'Choose an account file'}</h1><p>{fileState.status==='loading'?'Checking this browser for your saved file selection.':'Your account credentials will be saved in a JSON file on this device.'}</p></div>
   {fileState.fileName&&<p className="auth-file-status">Selected file: <b>{fileState.fileName}</b></p>}
   {fileState.error&&<p className="auth-error" role="alert">{fileState.error}</p>}
   {fileState.status==='loading'?<div className="auth-file-loading" aria-label="Loading"/>:<div className="auth-file-actions">
    {fileState.status==='permission'&&<><button type="button" className="auth-submit" disabled={busy} onClick={()=>fileAction(onReconnectFile)}>Allow access to saved file<ArrowRight size={17}/></button>{fileState.hasCachedCopy&&<button type="button" className="secondary" disabled={busy} onClick={()=>fileAction(onUseCachedFile)}>Continue with browser copy (skip refresh prompt)</button>}</>}
    {fileState.status!=='fallback'&&<><button type="button" className="secondary" disabled={busy} onClick={()=>fileAction(onChooseFile)}><FileJson2 size={16}/>Choose existing JSON file</button><button type="button" className="secondary" disabled={busy} onClick={()=>fileAction(onCreateFile)}><FileJson2 size={16}/>Create account JSON file</button></>}
    {fileState.status==='fallback'&&<><label className="secondary auth-file-picker"><FileJson2 size={16}/>Choose an account JSON file<input type="file" accept=".json,application/json" onChange={importFile}/></label><button type="button" className="secondary" disabled={busy} onClick={()=>fileAction(onCreateFallbackFile)}>Create a new account file</button><small>This browser keeps a local working copy after you import the file. Download updates for backup or use in another browser.</small></>}
   </div>}
   <div className="auth-local-note"><LockKeyhole size={14}/><span>Your account file keeps sign-in details and a separate set of ledger data for each account. Keep the JSON file private and make backups.</span></div>
  </>:<><div className="auth-file-banner"><FileJson2 size={15}/><span>{fileState.status==='fallback-ready'?'Browser copy: ':'Account file: '}<b>{fileState.fileName}</b>{fileState.status==='fallback-ready'?' · changes download a new copy':fileState.needsPermission?' · tap Save to sync file':''}</span>{typeof window.showOpenFilePicker==='function'?<button type="button" onClick={()=>fileAction(onChooseFile)}>Change</button>:<label>Change<input type="file" accept=".json,application/json" hidden onChange={importFile}/></label>}<button type="button" onClick={()=>{changeMode('login');fileAction(onResetFile)}}>Start over</button></div><div className="auth-intro"><span className="auth-kicker">{isForgot?'LOCAL PASSWORD RESET':'YOUR MONEY, IN GOOD LIGHT'}</span><h1>{mfaRequired?'Verify it’s you':isForgot?'Reset local password':isRegister?'Create your account':'Welcome back'}</h1><p>{mfaRequired?(isForgot?'Enter the six-digit code from your authenticator app to save your new password.':'Enter the six-digit code from your authenticator app.'):isForgot?'Set a new password for an account in your selected local JSON file. There is no email recovery.':isRegister?'Create an account in your selected local file.':'Sign in with an account in your selected local file.'}</p></div>
   <form className="auth-form" onSubmit={submit}>
    {isRegister&&!mfaRequired&&<label className="auth-field"><span>Your name</span><div><UserRound size={17}/><input autoComplete="name" value={name} onChange={event=>setName(event.target.value)} maxLength={60} required placeholder="Alex Morgan"/></div></label>}
    {!mfaRequired&&<label className="auth-field"><span>Email address</span><div><Mail size={17}/><input autoComplete="email" type="email" value={email} onChange={event=>setEmail(event.target.value)} maxLength={254} required placeholder="you@example.com"/></div></label>}
    {!mfaRequired&&<label className="auth-field"><span className="auth-field-header"><span>{isForgot?'New password':'Password'}</span>{mode==='login'&&<button type="button" className="auth-inline-link" onClick={()=>changeMode('forgot')}>Forgot password?</button>}</span><div><LockKeyhole size={17}/><input autoComplete={isRegister||isForgot?'new-password':'current-password'} type={showPassword?'text':'password'} value={password} onChange={event=>setPassword(event.target.value)} minLength={isRegister||isForgot?12:1} maxLength={128} required placeholder={isRegister||isForgot?'At least 12 characters':'Your password'}/><button type="button" className="auth-password-toggle" aria-label={showPassword?'Hide password':'Show password'} onClick={()=>setShowPassword(value=>!value)}>{showPassword?<EyeOff size={16}/>:<Eye size={16}/>}</button></div>{(isRegister||isForgot)&&<small>Use 12 or more characters.</small>}</label>}
    {isForgot&&!mfaRequired&&<label className="auth-field"><span>Confirm new password</span><div><LockKeyhole size={17}/><input autoComplete="new-password" type={showPassword?'text':'password'} value={confirmPassword} onChange={event=>setConfirmPassword(event.target.value)} minLength={12} maxLength={128} required placeholder="Re-enter new password"/></div></label>}
    {mfaRequired&&<label className="auth-field"><span>Authenticator code</span><div><KeyRound size={17}/><input autoFocus autoComplete="one-time-code" type="text" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={code} onChange={event=>setCode(event.target.value.replace(/\D/g,'').slice(0,6))} required placeholder="000000"/></div></label>}
    {notice&&<p className="auth-notice" role="status">{notice}</p>}
    {error&&<p className="auth-error" role="alert">{error}</p>}
    <button className="auth-submit" disabled={busy}>{busy?'Please wait':mfaRequired?(isForgot?'Verify and reset password':'Verify and sign in'):isForgot?'Reset password':isRegister?'Create account':'Sign in'}{!busy&&<ArrowRight size={17}/>}</button>
   </form>
   <div className="auth-switch">{mfaRequired?<button type="button" onClick={()=>{setMfaRequired(false);setCode('');setError('')}}>{isForgot?'Back to password reset':'Back to sign in'}</button>:isForgot?<>Remembered your password? <button type="button" onClick={()=>changeMode('login')}>Back to sign in</button></>:isRegister?<>Already have an account? <button type="button" onClick={()=>changeMode('login')}>Sign in</button></>:<>New to Personal Ledger? <button type="button" onClick={()=>changeMode('register')}>Create an account</button></>}</div>
   <div className="auth-local-note"><LockKeyhole size={14}/><span>You’ll stay signed in on this browser until you sign out. On another browser, select the latest account JSON file and sign in again. Direct file access saves changes automatically; otherwise, download updates for backup or transfer. Data does not sync between devices.</span></div>
  </>}
 </section><div className="auth-side-note"><span className="auth-leaf-large"><Leaf size={42}/></span><p>A little progress<br/>adds up.</p><small>One clear entry at a time.</small></div></main>
}
