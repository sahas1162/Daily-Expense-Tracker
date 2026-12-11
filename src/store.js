import { clearBrowserAccountStore, downloadCurrentAccountFile, flushLocalAccountData, flushPendingAccountFileSave, getAccountFileSaveState, linkAndSaveAccountFile, readLocalAccountData, reconnectAccountFile, saveLocalAccountData, subscribeAccountFileSaveState } from './localAccountFile.js';

const KEY='daylight.v1.';
const now=new Date();
const date=(n)=>{const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()-n);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
export const seedTransactions=[
 {id:'s1',type:'income',title:'Monthly salary',category:'Other',amount:85000,date:date(12),note:'Northstar Studio',createdAt:12},
 {id:'s2',type:'expense',title:'Sunday market',category:'Food & drink',amount:1480,date:date(0),note:'Fresh fruit & flowers',createdAt:11},
 {id:'s3',type:'expense',title:'Metro card top-up',category:'Transport',amount:600,date:date(1),note:'Monthly commute',createdAt:10},
 {id:'s4',type:'expense',title:'Groceries at Nature’s Basket',category:'Food & drink',amount:2260,date:date(2),note:'Weekly shop',createdAt:9},
 {id:'s5',type:'expense',title:'Electricity bill',category:'Bills',amount:1840,date:date(4),note:'Monthly utilities',recurring:true,createdAt:8},
 {id:'s6',type:'income',title:'Design project',category:'Other',amount:12500,date:date(6),note:'Project milestone',createdAt:7},
 {id:'s7',type:'expense',title:'A good book',category:'Shopping',amount:780,date:date(7),note:'The Art of Noticing',createdAt:6},
 {id:'s8',type:'expense',title:'Lunch at Oota',category:'Food & drink',amount:1250,date:date(9),note:'With Kavya',createdAt:5},
 {id:'s9',type:'expense',title:'Yoga studio',category:'Health',amount:2200,date:date(11),note:'Class pack',createdAt:4},
 {id:'s10',type:'expense',title:'Cab home',category:'Transport',amount:420,date:date(13),note:'After a late evening',createdAt:3},
 {id:'s11',type:'expense',title:'Coffee & pastry',category:'Food & drink',amount:360,date:date(15),note:'A slow morning',createdAt:2},
 {id:'s12',type:'expense',title:'Streaming subscription',category:'Bills',amount:499,date:date(19),note:'Monthly plan',recurring:true,createdAt:1},
];
let activeAccountId=null;
export const defaultsBudgets=[{name:'Food & drink',limit:12000},{name:'Transport',limit:6000},{name:'Shopping',limit:8000},{name:'Bills',limit:5000}];
export const defaultCategories=['Food & drink','Transport','Shopping','Bills','Health','Other'];
const dataKeys=['transactions','budgets','categories','targets','dues','monthly-savings-targets','purses','prefs','alerted-targets','target-alert-cursors','income-sources','notices'];
const storageKey=(id,k)=>id?`${KEY}account.${encodeURIComponent(id)}.${k}`:`${KEY}${k}`;
const fields={transactions:'transactions',budgets:'budgets',categories:'categories',targets:'targets',dues:'dues','monthly-savings-targets':'monthlySavingsTargets',purses:'purses',prefs:'prefs','alerted-targets':'alertedTargets','target-alert-cursors':'targetAlertCursors','income-sources':'incomeSources',notices:'notices'};
const defaultData=()=>({transactions:[],budgets:defaultsBudgets,categories:defaultCategories,targets:[],dues:[],monthlySavingsTargets:{},purses:[],prefs:{currency:'INR',locale:'en-IN'},alertedTargets:[],targetAlertCursors:{},incomeSources:[],notices:[]});
let activeData=defaultData();
function persistActive(){if(activeAccountId)saveLocalAccountData(activeAccountId,activeData).catch(()=>{})}
function readLegacyAccountData(id){const data={};let found=false;for(const key of dataKeys){const value=localStorage.getItem(storageKey(id,key));if(value===null)continue;try{data[fields[key]]=JSON.parse(value);found=true}catch{}}return found?data:null}
function clearLegacyAccountData(id){for(const key of dataKeys)localStorage.removeItem(storageKey(id,key))}
export const store={
 async setAccountScope(id){activeAccountId=id||null;if(!activeAccountId){activeData=defaultData();return{hasLedgerData:false}}const saved=await readLocalAccountData(activeAccountId),legacy=saved?null:readLegacyAccountData(activeAccountId),hasLedgerData=Boolean(saved||legacy);activeData={...defaultData(),...(saved||legacy||{})};if(!saved){await saveLocalAccountData(activeAccountId,activeData);if(legacy&&getAccountFileSaveState().status==='saved')clearLegacyAccountData(activeAccountId)}return{hasLedgerData}},
 clearAccountScope(){activeAccountId=null;activeData=defaultData()},
 migrateLegacyDataToAccount(id){if(localStorage.getItem(`${KEY}legacy-account-migrated`)==='true')return;for(const key of dataKeys){const legacyKey=storageKey(null,key),scoped=storageKey(id,key),legacy=localStorage.getItem(legacyKey);if(legacy===null)continue;if(localStorage.getItem(scoped)!==null){localStorage.removeItem(legacyKey);continue}try{localStorage.setItem(scoped,legacy);localStorage.removeItem(legacyKey)}catch(error){throw new Error('Existing browser data could not be moved to the account. '+error.message)}}localStorage.setItem(`${KEY}legacy-account-migrated`,'true')},
 getTransactions:()=>activeData.transactions,saveTransactions:v=>{activeData.transactions=v;persistActive()},
 getBudgets:()=>activeData.budgets,saveBudgets:v=>{activeData.budgets=v;persistActive()},
 getCategories:()=>activeData.categories,saveCategories:v=>{activeData.categories=v;persistActive()},
 getTargets:()=>activeData.targets,saveTargets:v=>{activeData.targets=v;persistActive()},
 getDues:()=>activeData.dues,saveDues:v=>{activeData.dues=v;persistActive()},
 getMonthlySavingsTargets:()=>activeData.monthlySavingsTargets,saveMonthlySavingsTargets:v=>{activeData.monthlySavingsTargets=v;persistActive()},
 getPurses:()=>activeData.purses,savePurses:v=>{activeData.purses=v;persistActive()},
 getIncomeSources:()=>activeData.incomeSources,saveIncomeSources:v=>{activeData.incomeSources=v;persistActive()},
 getPrefs:()=>activeData.prefs,savePrefs:v=>{activeData.prefs=v;persistActive()},
 getAlertedTargets:()=>activeData.alertedTargets,getTargetAlertCursors:()=>activeData.targetAlertCursors,
 saveTargetAlertCursor:(key,channel,cursor)=>{const cursors=store.getTargetAlertCursors();activeData.targetAlertCursors={...cursors,[key]:{...cursors[key],[channel]:cursor}};persistActive()},
 getNotices:()=>activeData.notices,saveNotices:v=>{activeData.notices=v;persistActive()},
 markTargetAlerted:key=>{const keys=store.getAlertedTargets();if(!keys.includes(key)){activeData.alertedTargets=[...keys,key].slice(-500);persistActive()}},
  // Import writes the full validated backup to the selected account file.
  // Reset rewrites this account's data section in the JSON file.
  async writeAll(data){if(!activeAccountId)throw new Error('Sign in before importing ledger data.');const previous=activeData;activeData={...activeData,transactions:data.transactions,budgets:data.budgets,categories:data.categories,targets:data.targets||[],dues:data.dues||[],monthlySavingsTargets:data.monthlySavingsTargets||{},purses:data.purses||[],incomeSources:data.incomeSources||[],prefs:data.preferences,alertedTargets:[],targetAlertCursors:{},notices:[]};try{await saveLocalAccountData(activeAccountId,activeData)}catch(error){activeData=previous;throw error}},
  async reset(){if(!activeAccountId)return;const previous=activeData;activeData=defaultData();try{await saveLocalAccountData(activeAccountId,activeData)}catch(error){activeData=previous;throw error}},
  reconnectFile:async()=>{await reconnectAccountFile();if(activeAccountId)await flushLocalAccountData(activeAccountId,activeData)},
  linkAndSaveFile:async()=>{await linkAndSaveAccountFile();if(activeAccountId)await flushLocalAccountData(activeAccountId,activeData)},
  flushFile:()=>flushPendingAccountFileSave(),
  clearBrowserStore:()=>clearBrowserAccountStore(),
  getFileSaveState:()=>getAccountFileSaveState(),subscribeFileSaveState:listener=>subscribeAccountFileSaveState(listener),downloadFileCopy:()=>downloadCurrentAccountFile(),
};
