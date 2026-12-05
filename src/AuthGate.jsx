import React,{useEffect,useState}from'react';
import{store}from'./store.js';
import{createLocalAccount,signInLocalAccount}from'./localAuth.js';
import{chooseExistingAccountFile,createAccountFile,createFallbackAccountFile,importAccountFile,initializeAccountFile,reconnectAccountFile}from'./localAccountFile.js';
import AuthPage from'./AuthPage.jsx';

export default function AuthGate({children}){
 const[user,setUser]=useState(null),[fileState,setFileState]=useState({status:'loading'});
 useEffect(()=>{initializeAccountFile().then(setFileState).catch(error=>setFileState({status:'error',error:error.message}))},[]);
 async function authenticate(values,isNew){const result=isNew?{user:await createLocalAccount(values)}:await signInLocalAccount(values);if(result.mfaRequired)return result;if(isNew)store.migrateLegacyDataToAccount(result.user.id);store.setAccountScope(result.user.id);setUser(result.user);return result}
 async function runFileAction(action){const next=await action();setFileState(next);return next}
 async function importFile(file){const next=await importAccountFile(file);setFileState(next);return next}
 function logout(){store.clearAccountScope();setUser(null)}
 function updateUser(account){setUser(account)}
 return user?children({user,onLogout:logout,onUserUpdate:updateUser}):<AuthPage onAuthenticate={authenticate} fileState={fileState} onChooseFile={()=>runFileAction(chooseExistingAccountFile)} onCreateFile={()=>runFileAction(createAccountFile)} onReconnectFile={()=>runFileAction(reconnectAccountFile)} onCreateFallbackFile={()=>runFileAction(async()=>createFallbackAccountFile())} onImportFile={importFile}/>;
}
