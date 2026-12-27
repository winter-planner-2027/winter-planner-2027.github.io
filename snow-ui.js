'use strict';
let snowReactionTimer=null,snowSpeechTimer=null,snowSignature='',snowTapCount=0;
const snowLines={
 happy:['Отлично идём!','Кажется, я стал ещё снежнее!','Маленькие шаги складываются в большой результат.'],
 calm:['Спокойно, у нас свой темп.','Давай начнём с одной небольшой задачи.','Я рядом, когда захочешь позаниматься.'],
 sad:['Можно сделать паузу и вернуться позже.','Ещё одно маленькое задание — когда будешь готов.','Даже небольшой шаг имеет значение.'],
 melting:['Я немного подтаял. Начнём снова, когда захочешь.','Нет спешки. Давай попробуем что-нибудь простое.','Мне нравится наш спокойный темп.'],
 melted:['Я не исчез! Любой новый шаг поможет мне восстановиться.','Можно начать с чистого листа. Я рядом.'],
 reward:['Ого, ещё одна задача позади!','Ура! Ещё немного снега.','Отличная работа! Кажется, я стал снежнее.'],
 taps:['Привет! Рад тебя видеть.','Лови снежное настроение!','Хорошо, что ты заглянул.','Пусть сегодня будет комфортный темп.']
};
function snowReact(kind){
 const ch=$('snowCharacter');clearTimeout(snowReactionTimer);ch.dataset.reaction='none';
 // A fresh animation is useful even for two consecutive rewards.
 void ch.offsetWidth;ch.dataset.reaction=kind;
 snowReactionTimer=setTimeout(()=>{ch.dataset.reaction='none'},1500)
}
function snowSay(message,temporary=false){
 clearTimeout(snowSpeechTimer);$('snowSpeech').textContent=message;
 if(temporary)snowSpeechTimer=setTimeout(()=>{snowSignature='';renderSnow()},4500)
}
function statMeter(prefix,data,caption){
 $(prefix).textContent=data.percent===null?'—':data.percent+'%';
 $(prefix+'Bar').style.width=(data.percent??0)+'%';
 $(prefix+'Caption').textContent=caption;
}
function renderSnow(event=null,force=false){
 const g=state.snow,today=SnowGame.clock(),stats=SnowGame.stats(state,today,t=>lookupTask(t)?.month?.startsWith('2026-'));
 const active=g.enabled,paused=g.activated&&!active,visual=SnowGame.visual(g.health);
 $('snowScene').hidden=paused;$('snowPaused').hidden=!paused;
 $('snowEnable').hidden=active||paused;$('snowDisable').hidden=!active;$('snowSettings').hidden=!active;
 $('snowCharacter').dataset.state=visual;$('snowName').textContent=g.name;$('snowHealth').textContent=g.health+'%';
 $('snowHealthTrack').dataset.state=visual;$('snowHealthTrack').setAttribute('aria-valuenow',g.health);$('snowHealthBar').style.width=g.health+'%';
 const brief=(v,empty)=>v.total?v.done+' из '+v.total:empty;
 statMeter('snowToday',stats.daily,today===0?'Каникулы начнутся 1 января':today===11?'Каникулы завершились':brief(stats.daily,day(today,false).rest?'День отдыха':'Нет задач'));
 statMeter('snowWeek',stats.week,stats.weekFrom+'–'+stats.weekTo+' января · '+brief(stats.week,'нет задач'));
 statMeter('snowAll',stats.all,brief(stats.all,'Нет задач')+' · 1–10 января');
 $('snowTasks').textContent=stats.all.done;$('snowArchives').textContent=stats.archives;$('snowStreak').textContent=stats.streak;
 const current=today>=1&&today<=10?day(today,false):null;
 const signature=[g.enabled,g.activated,g.health,g.name,today,stats.daily.done,stats.daily.total,current?.rest].join('|');
 if(event?.bonus){snowReact('celebrate');snowSay('Весь учебный день выполнен! Снежный бонус +10%.',true)}
 else if(event?.earned){snowReact('reward');snowSay(snowLines.reward[(stats.all.done+today)%snowLines.reward.length],true)}
 else if(event?.missed&&event.delta<0){snowReact('melt');snowSay(g.health===0?'Я немного растаял. Можно восстановиться, когда захочешь.':'Я немного подтаял. Новый день — новый шанс.',true)}
 else if(force||signature!==snowSignature){
  if(!active)snowSay('Привет! Давай проведём каникулы вместе.');
  else if(today===0)snowSay('До каникул можно составить свой план. Я буду ждать!');
  else if(today===11)snowSay('Каникулы закончились. Можно отметить выполненное и восстановить снеговичка.');
  else if(current?.rest)snowSay('Ура, сегодня можно отдыхать!');
  else if(stats.daily.total&&stats.daily.percent===100)snowSay('Весь план на сегодня выполнен! Время отдохнуть.');
  else {const lines=snowLines[visual];snowSay(lines[(today+stats.all.done)%lines.length])}
 }
 snowSignature=signature;
}
function openSnowName(){
 $('snowNameInput').value=state.snow.name;$('snowDialog').showModal();$('snowNameInput').focus();$('snowNameInput').select()
}
function engageSnow(chooseName){
 SnowGame.enable(state);persist({skipSnow:true});renderSnow(null,true);if(chooseName)openSnowName()
}
$('snowEnable').onclick=()=>engageSnow(true);
$('snowReenable').onclick=()=>engageSnow(false);
$('snowDisable').onclick=()=>{SnowGame.disable(state);persist({skipSnow:true});renderSnow(null,true)};
$('snowSettings').onclick=openSnowName;
function saveSnowName(){
 const value=$('snowNameInput').value.trim().slice(0,30);
 state.snow.name=value||'Снежок';persist({skipSnow:true});$('snowDialog').close();renderSnow(null,true)
}
$('snowNameSave').onclick=saveSnowName;
$('snowNameInput').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();saveSnowName()}});
$('snowCharacter').onclick=()=>{snowReact('tap');snowSay(snowLines.taps[snowTapCount++%snowLines.taps.length],true)};
function snowTick(){
 const today=SnowGame.clock(),g=state.snow;
 if(g.enabled&&g.checkedThrough<Math.max(0,Math.min(10,today-1)))persist();
 else renderSnow();
}
snowTick();
window.addEventListener('focus',snowTick);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)snowTick()});
setInterval(()=>{if(!document.hidden)snowTick()},60000);

if('IntersectionObserver' in window){const observer=new IntersectionObserver(entries=>{for(const entry of entries)entry.target.classList.toggle('snow-offscreen',!entry.isIntersecting)});observer.observe($('snowCharacter'))}
