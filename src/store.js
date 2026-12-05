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
const storageKey=k=>activeAccountId?`${KEY}account.${encodeURIComponent(activeAccountId)}.${k}`:`${KEY}${k}`;
const read=(k,f)=>{try{return JSON.parse(localStorage.getItem(storageKey(k)))??f}catch{return f}};
export const defaultsBudgets=[{name:'Food & drink',limit:12000},{name:'Transport',limit:6000},{name:'Shopping',limit:8000},{name:'Bills',limit:5000}];
export const defaultCategories=['Food & drink','Transport','Shopping','Bills','Health','Other'];
// Expense data remains in this browser, scoped to the signed-in account.
const dataKeys=['transactions','budgets','categories','targets','dues','monthly-savings-targets','purses','prefs','alerted-targets','target-alert-cursors','income-sources','notices'];
export const store={
 setAccountScope(id){activeAccountId=id||null},
 clearAccountScope(){activeAccountId=null},
 migrateLegacyDataToAccount(id){if(localStorage.getItem(`${KEY}legacy-account-migrated`)==='true')return;const previous=activeAccountId;activeAccountId=id;for(const key of dataKeys){const legacyKey=`${KEY}${key}`,scoped=storageKey(key),legacy=localStorage.getItem(legacyKey);if(legacy===null)continue;if(localStorage.getItem(scoped)!==null){localStorage.removeItem(legacyKey);continue}localStorage.removeItem(legacyKey);try{localStorage.setItem(scoped,legacy)}catch(error){localStorage.setItem(legacyKey,legacy);activeAccountId=previous;throw error}}localStorage.setItem(`${KEY}legacy-account-migrated`,'true');activeAccountId=previous},
 getTransactions:()=>read('transactions',activeAccountId?[]:seedTransactions),saveTransactions:v=>localStorage.setItem(storageKey('transactions'),JSON.stringify(v)),
 getBudgets:()=>read('budgets',defaultsBudgets),saveBudgets:v=>localStorage.setItem(storageKey('budgets'),JSON.stringify(v)),
 getCategories:()=>read('categories',defaultCategories),saveCategories:v=>localStorage.setItem(storageKey('categories'),JSON.stringify(v)),
 getTargets:()=>read('targets',[]),saveTargets:v=>localStorage.setItem(storageKey('targets'),JSON.stringify(v)),
 getDues:()=>read('dues',[]),saveDues:v=>localStorage.setItem(storageKey('dues'),JSON.stringify(v)),
 getMonthlySavingsTargets:()=>read('monthly-savings-targets',{}),saveMonthlySavingsTargets:v=>localStorage.setItem(storageKey('monthly-savings-targets'),JSON.stringify(v)),
 getPurses:()=>read('purses',[]),savePurses:v=>localStorage.setItem(storageKey('purses'),JSON.stringify(v)),
 getIncomeSources:()=>read('income-sources',[]),saveIncomeSources:v=>localStorage.setItem(storageKey('income-sources'),JSON.stringify(v)),
 getPrefs:()=>read('prefs',{currency:'INR',locale:'en-IN'}),savePrefs:v=>localStorage.setItem(storageKey('prefs'),JSON.stringify(v)),
 getAlertedTargets:()=>read('alerted-targets',[]),getTargetAlertCursors:()=>read('target-alert-cursors',{}),
 saveTargetAlertCursor:(key,channel,cursor)=>{const cursors=store.getTargetAlertCursors();localStorage.setItem(storageKey('target-alert-cursors'),JSON.stringify({...cursors,[key]:{...cursors[key],[channel]:cursor}}))},
 getNotices:()=>read('notices',[]),saveNotices:v=>localStorage.setItem(storageKey('notices'),JSON.stringify(v)),
 markTargetAlerted:key=>{const keys=store.getAlertedTargets();if(!keys.includes(key))localStorage.setItem(storageKey('alerted-targets'),JSON.stringify([...keys,key].slice(-500)))},
 writeAll(data){const values={transactions:data.transactions,budgets:data.budgets,categories:data.categories,targets:data.targets||[],dues:data.dues||[],'monthly-savings-targets':data.monthlySavingsTargets||{},purses:data.purses||[],'income-sources':data.incomeSources||[],prefs:data.preferences};const serialized=Object.fromEntries(Object.entries(values).map(([key,value])=>[storageKey(key),JSON.stringify(value)]));if(Object.values(serialized).reduce((total,value)=>total+value.length,0)>2200000)throw new Error('This backup is too large for this browser’s local storage. Export it for safekeeping, then try a backup without some receipt images.');const previous=Object.keys(serialized).map(key=>[key,localStorage.getItem(key)]);try{for(const[key,value]of Object.entries(serialized))localStorage.setItem(key,value);for(const key of ['alerted-targets','target-alert-cursors','notices'])localStorage.removeItem(storageKey(key))}catch(error){for(const[key,value]of previous){if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value)}throw new Error('The backup could not be saved. This browser may be low on storage space. Your existing data was kept.')}},
 reset:()=>dataKeys.forEach(key=>localStorage.removeItem(storageKey(key))),
};
