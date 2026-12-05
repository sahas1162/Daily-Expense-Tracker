export const targetPeriods=['daily','monthly','yearly','custom'];
export const CREDIT_TARGET_CATEGORY='__credit_usage__';
export const targetCategoryLabel=(category)=>category===CREDIT_TARGET_CATEGORY?'Credit':category;
export function localDateKey(date=new Date()){
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}
let formDefaultDate=localDateKey();
export function setFormDefaultDate(date){if(/^\d{4}-\d{2}-\d{2}$/.test(date||''))formDefaultDate=date;}
export function getFormDefaultDate(){return formDefaultDate;}
export function targetRange(target,now=new Date()){
  const today=localDateKey(now),year=now.getFullYear(),month=String(now.getMonth()+1).padStart(2,'0');
  if(target.period==='daily')return{start:today,end:today,label:'Today'};
  if(target.period==='monthly')return{start:`${year}-${month}-01`,end:`${year}-${month}-${String(new Date(year,now.getMonth()+1,0).getDate()).padStart(2,'0')}`,label:new Intl.DateTimeFormat('en',{month:'long',year:'numeric'}).format(now)};
  if(target.period==='yearly')return{start:`${year}-01-01`,end:`${year}-12-31`,label:String(year)};
  return{start:target.startDate,end:target.endDate,label:`${target.startDate} – ${target.endDate}`};
}
export function targetSpent(items,target,now=new Date()){
  const range=targetRange(target,now);
  return items.filter(item=>item.type==='expense'&&!item.purseId&&(target.category===CREDIT_TARGET_CATEGORY?item.paidByCredit===true:item.category===target.category)&&item.date>=range.start&&item.date<=range.end).reduce((sum,item)=>sum+item.amount,0);
}
export function targetAlertKey(target,now=new Date()){
  const range=targetRange(target,now);
  return `${target.id}:${range.start}:${range.end}:${target.amount}`;
}
