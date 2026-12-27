'use strict';
// A local, deterministic holiday companion. No data leaves this browser.
const SnowGame=(()=>{
 const START='2027-01-01',END='2027-01-10',DAYS=10;
 const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
 const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
 const int=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
 const fresh=()=>({version:1,enabled:false,activated:false,name:'Снежок',health:100,checkedThrough:0,awarded:[],bonusDays:[],observed:[]});
 const clock=(date=new Date())=>{
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date).filter(x=>x.type!=='literal').map(x=>[x.type,x.value]));
  const iso=parts.year+'-'+parts.month+'-'+parts.day;return iso<START?0:iso>END?11:Number(parts.day);
 };
 const past=t=>clamp(t-1,0,DAYS);
 const key=t=>t.session?'s:'+t.session:'t:'+t.id;
 const valid=g=>obj(g)&&g.version===1&&typeof g.enabled==='boolean'&&typeof g.activated==='boolean'&&(!g.enabled||g.activated)&&typeof g.name==='string'&&g.name.trim().length>0&&g.name.length<=30&&int(g.health,0,100)&&int(g.checkedThrough,0,DAYS)&&Array.isArray(g.awarded)&&g.awarded.length<=100000&&g.awarded.every(v=>typeof v==='string'&&v.length<=124&&/^[st]:.+/.test(v))&&Array.isArray(g.bonusDays)&&g.bonusDays.every(d=>int(d,1,DAYS))&&g.bonusDays.length<=DAYS&&Array.isArray(g.observed)&&(g.observed.length===0||g.observed.length===DAYS)&&(!g.enabled||g.observed.length===DAYS)&&g.observed.every(d=>obj(d)&&typeof d.rest==='boolean'&&int(d.total,0,100)&&int(d.done,0,d.total));
 function normalize(g){
  if(!valid(g))return fresh();
  return {version:1,enabled:g.enabled,activated:g.activated,name:g.name,health:g.health,checkedThrough:g.checkedThrough,awarded:[...new Set(g.awarded)],bonusDays:[...new Set(g.bonusDays)],observed:g.observed.map(({rest,total,done})=>({rest,total,done}))};
 }
 const getDay=(plan,d)=>plan.days?.[d]||{rest:false,tasks:[]};
 function snapshot(plan){
  return Array.from({length:DAYS},(_,i)=>{const d=getDay(plan,i+1),tasks=d.tasks||[];return {rest:!!d.rest,total:tasks.length,done:tasks.filter(t=>t.done).length}});
 }
 // Existing accomplishments are baselined, not repeatedly rewarded after re-checking or pausing.
 function baseline(g,plan){const paid=new Set(g.awarded);for(const d of Object.values(plan.days||{}))for(const t of d.tasks||[])if(t.done)paid.add(key(t));g.awarded=[...paid]}
 function enable(plan,today=clock()){
  const g=plan.snow;g.enabled=true;g.activated=true;g.checkedThrough=Math.max(g.checkedThrough,past(today));g.observed=snapshot(plan);baseline(g,plan);return g;
 }
 function disable(plan,today=clock()){
  const g=plan.snow;g.enabled=false;g.checkedThrough=Math.max(g.checkedThrough,past(today));g.observed=snapshot(plan);baseline(g,plan);return g;
 }
 function sync(plan,today=clock(),completion=null){
  const g=plan.snow;if(!g?.enabled)return {changed:false,delta:0,earned:false,bonus:false,missed:0};
  const before=JSON.stringify(g),oldHealth=g.health,obs=g.observed.length===DAYS?g.observed:snapshot(plan);
  let missed=0,earned=false,bonus=false;
  // Close each elapsed day only once, using the last saved plan before the current edit.
  for(let d=g.checkedThrough+1;d<=past(today);d++){
   const x=obs[d-1];if(x&&!x.rest&&x.total&&x.done<x.total){const cost=x.done===0?20:10;g.health=clamp(g.health-cost,0,100);missed+=cost}
  }
  g.checkedThrough=Math.max(g.checkedThrough,past(today));
  if(completion&&completion.task?.done){
   const d=completion.day,t=completion.task,k=key(t);
   // A check is explicit: moving/deleting/adding tasks never creates a reward.
   if(today>=1&&int(d,1,DAYS)&&d<=today&&!g.awarded.includes(k)){
    g.awarded.push(k);g.health=clamp(g.health+10,0,100);earned=true;
    const day=getDay(plan,d);
    if(!day.rest&&day.tasks.length&&day.tasks.every(x=>x.done)&&!g.bonusDays.includes(d)){
     g.bonusDays.push(d);g.health=clamp(g.health+10,0,100);bonus=true;
    }
   }else if(!g.awarded.includes(k)){g.awarded.push(k)} // early/future or outside-season checks never earn a delayed reward
  }
  g.observed=snapshot(plan);
  return {changed:before!==JSON.stringify(g),delta:g.health-oldHealth,earned,bonus,missed};
 }
 // A restored file starts at exactly its saved health; elapsed unsynced days are not charged on import.
 function rebaseRestore(plan,today=clock()){
  const g=plan.snow;if(!g?.activated)return;g.checkedThrough=Math.max(g.checkedThrough,past(today));g.observed=snapshot(plan);baseline(g,plan);
 }
 function stats(plan,today=clock(),isArchive=t=>t.source?.month?.startsWith('2026-')){
  const arr=snapshot(plan),n=clamp(today,1,DAYS);
  const from=n-((n+3)%7),to=from+6; // Jan 1, 2027 was Friday; week is Monday–Sunday.
  const aggregate=(a,b)=>{if(a>b)return {total:0,done:0,percent:null};let total=0,done=0;for(let i=a;i<=b;i++){const x=arr[i-1];total+=x.total;done+=x.done}return{total,done,percent:total?Math.round(done/total*100):null}};
  const all=aggregate(1,DAYS),week=aggregate(Math.max(1,from),Math.min(DAYS,to)),daily=today>=1&&today<=DAYS?aggregate(today,today):aggregate(1,0);
  let archives=0,streak=0;for(let d=1;d<=DAYS;d++)for(const t of getDay(plan,d).tasks||[])if(t.done&&isArchive(t))archives++;
  for(let d=Math.min(DAYS,today);d>=1;d--){const x=arr[d-1];if(x.rest||!x.total)continue;if(x.done===x.total){streak++;continue}if(d===today)continue;break}
  return {daily,week,all,archives,streak,today,weekFrom:Math.max(1,from),weekTo:Math.min(DAYS,to)};
 }
 const visual=h=>h>=80?'happy':h>=60?'calm':h>=40?'sad':h>=1?'melting':'melted';
 return {fresh,clock,valid,normalize,snapshot,enable,disable,sync,rebaseRestore,stats,visual,key};
})();
