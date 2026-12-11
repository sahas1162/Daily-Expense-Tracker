import React,{useEffect,useState}from'react';
import{store}from'./store.js';
import{createLocalAccount,getLocalAccountById,resetLocalPassword,signInLocalAccount}from'./localAuth.js';
import{chooseExistingAccountFile,createAccountFile,createFallbackAccountFile,importAccountFile,initializeAccountFile,reconnectAccountFile,resetAccountFileSelection,useCachedAccountFile}from'./localAccountFile.js';
import AuthPage from'./AuthPage.jsx';

const LOCAL_SESSION_KEY='personal-ledger.active-account';

export default function AuthGate({children}){
 const[user,setUser]=useState(null),[fileState,setFileState]=useState({status:'loading'}),[dataWarning,setDataWarning]=useState(false),[booting,setBooting]=useState(true);
 async function restoreSession(isActive=()=>true){let id;try{id=localStorage.getItem(LOCAL_SESSION_KEY)}catch{return}if(!id)return;try{const account=await getLocalAccountById(id);if(!account){localStorage.removeItem(LOCAL_SESSION_KEY);return}const scope=await store.setAccountScope(id);if(isActive()){setDataWarning(!scope.hasLedgerData);setUser(account)}}catch{try{localStorage.removeItem(LOCAL_SESSION_KEY)}catch{}}}
 useEffect(()=>{let active=true;(async()=>{let next;try{next=await initializeAccountFile();if(['ready','fallback-ready'].includes(next.status))await restoreSession(()=>active);if(active)setFileState(next)}catch(error){if(active)setFileState({status:'error',error:error.message})}finally{if(active)setBooting(false)}})();return()=>{active=false}},[]);
 async function authenticate(values,isNew){const result=isNew?{user:await createLocalAccount(values)}:await signInLocalAccount(values);if(result.mfaRequired)return result;if(isNew)store.migrateLegacyDataToAccount(result.user.id);const scope=await store.setAccountScope(result.user.id);setDataWarning(!isNew&&!scope.hasLedgerData);localStorage.setItem(LOCAL_SESSION_KEY,result.user.id);setUser(result.user);return result}
 async function runFileAction(action){const next=await action();if(['ready','fallback-ready'].includes(next.status))await restoreSession();setFileState(next);return next}
 async function importFile(file){const next=await importAccountFile(file);if(['ready','fallback-ready'].includes(next.status))await restoreSession();setFileState(next);return next}
 async function logout(){localStorage.removeItem(LOCAL_SESSION_KEY);store.clearAccountScope();await store.clearBrowserStore();try{setFileState(await initializeAccountFile())}catch(error){setFileState({status:'error',error:error.message})}setUser(null)}
 function updateUser(account){setUser(account)}
 return user?children({user,onLogout:logout,onUserUpdate:updateUser,dataWarning}):<AuthPage onAuthenticate={authenticate} onResetPassword={resetLocalPassword} fileState={booting?{status:'loading'}:fileState} onChooseFile={()=>runFileAction(chooseExistingAccountFile)} onCreateFile={()=>runFileAction(createAccountFile)} onReconnectFile={()=>runFileAction(reconnectAccountFile)} onUseCachedFile={()=>runFileAction(useCachedAccountFile)} onCreateFallbackFile={()=>runFileAction(async()=>createFallbackAccountFile())} onImportFile={importFile} onResetFile={()=>runFileAction(resetAccountFileSelection)}/>;
}
