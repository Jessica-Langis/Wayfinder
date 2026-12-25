"use strict";
// ================= helpers =================
function el(tag,attrs,...kids){const e=document.createElement(tag);if(attrs)for(const k in attrs){const v=attrs[k];if(v==null||v===false)continue;if(k==="class")e.className=v;else if(k==="style")e.setAttribute("style",v);else if(k.startsWith("on"))e.addEventListener(k.slice(2),v);else e.setAttribute(k,v)}for(const c of kids.flat()){if(c==null||c===false)continue;e.append(c.nodeType?c:document.createTextNode(String(c)))}return e}
const $=id=>document.getElementById(id);
const supplyName=k=>(SUPPLIES.find(s=>s[0]===k)||[k,k])[1];
const allIdeas=()=>DECK.concat(state.custom);
const findIdea=id=>allIdeas().find(i=>i.id===id);
const readingBooks=()=>state.books.filter(b=>b.status==="reading");
function owned(){const s=new Set(state.shelf);if(readingBooks().length)s.add("book");return s}
function fmtMins(m){return m<60?m+" min":(m%60?Math.floor(m/60)+" hr "+(m%60)+" min":(m/60)+(m===60?" hr":" hrs"))}
function daysAgo(ds){return Math.round((new Date(today()+"T12:00")-new Date(ds+"T12:00"))/864e5)}
function uid(p){return p+Date.now().toString(36)+Math.random().toString(36).slice(2,6)}
function hash(s){let h=0;for(const c of String(s))h=(h*31+c.charCodeAt(0))|0;return Math.abs(h)}
const catVar=c=>`var(${catInfo(c).color})`;
function seasonOfDate(d){const m=d.getMonth();return (m===11||m<=1)?"winter":m<=4?"spring":m<=7?"summer":"autumn"}
function season(){return state.prefs.season&&state.prefs.season!=="auto"?state.prefs.season:seasonOfDate(new Date())}
function seasonStart(){const d=new Date(),m=d.getMonth(),y=d.getFullYear();const starts={winter:[11],spring:[2],summer:[5],autumn:[8]};const sm=starts[seasonOfDate(d)][0];return ymd(new Date(sm===11&&m<2?y-1:y,sm,1))}
const doneIds=()=>new Set(state.journal.map(j=>j.id));
function stageDone(id,done){return (done||doneIds()).has(id)||state.trailMarks[id]==="done"||state.trailMarks[id]==="skip"}
const TRAIL_OF={};TRAILS.forEach(t=>t.stages.forEach((s,i)=>{TRAIL_OF[s]={trail:t,idx:i}}));
function nextStage(t,done){done=done||doneIds();return t.stages.findIndex(s=>!stageDone(s,done))}
function trailStarted(t,done){done=done||doneIds();return t.stages.some(s=>stageDone(s,done))}
function topicOf(card){return card.topic||(TRAIL_OF[card.id]&&TRAIL_OF[card.id].trail.topic)||null}
function isFirstNow(card){return !!card.first&&!state.interests[topicOf(card)]}

// ---- sun & daylight ----
// Established outdoor cards still plan for tomorrow after 6. Evening cards use today's remaining light.
function planWindow(evening=false){
  const d=new Date(),h=d.getHours()+d.getMinutes()/60;
  if(!evening&&h>=18){const t=new Date(d.getTime()+864e5);return {start:state.prefs.start,set:sunTimes(t).set,tomorrow:true}}
  return {start:evening?h:Math.max(h,state.prefs.start),set:sunTimes(d).set,tomorrow:false};
}
const todayWindow=()=>new Date().getHours()>=16?"evening":"day";
function recordToday(id,passed=false){
  if(typeof id!=="string")return false;
  const date=today(),seen=state.todayHistory.find(row=>row.id===id&&row.date===date);
  if(seen&&(!passed||seen.passed))return false;
  if(seen)seen.passed=true;
  else state.todayHistory=[{id,date,passed},...state.todayHistory].slice(0,80);
  return true;
}
function rememberVisibleToday(){
  const current=state.current;
  if(current&&!state.setup&&!current.started&&!state.pending?.verdict&&!$("v-today").hidden&&recordToday(current.id))save();
}
function daylightOK(card,win){
  if(card.where!=="out")return true;
  const span=state.time/60;
  if(card.dark||card.night)return win.start+span>=win.set+0.4;
  if(card.sunset)return win.set>=win.start+0.3&&win.set<=win.start+span+0.2;
  return win.start+card.mins/60<=win.set+0.1;
}

// ================= picking =================
// "Not for me" on a card, or "not my thing" on its topic, keeps it out of everything Wayfinder offers.
// The card itself is kept: it can be opened by hand, or brought back in Basecamp.
function turnedDown(card){
  if(!card)return false;
  if(state.ratings[card.id]==="nope")return true;
  const tp=topicOf(card);return !!tp&&state.interests[tp]==="no";
}
function stepTurnedDown(row){
  if(row.cardId&&state.ratings[row.cardId]==="nope")return true;
  return allIdeas().some(i=>i.t===row.title&&turnedDown(i));
}
// opts.loose: "Surprise me" ignores time, where and mood (but still respects supplies, season, daylight and weather).
function eligible(opts){
  opts=opts||{};
  const shelf=owned(),done=doneIds(),sea=season(),win=planWindow(),month=new Date().getMonth();
  const recent=new Map();
  for(const entry of state.journal){
    const age=daysAgo(entry.date);
    if(age>=0&&age<10)recent.set(entry.id,Math.min(age,recent.get(entry.id)??10));
  }
  const passed=new Set(state.todayHistory.filter(row=>row.passed&&row.date===today()).map(row=>row.id));
  const wet=badWeather()&&state.where!=="out";
  return allIdeas().filter(i=>{
    if(!i||!Array.isArray(i.needs))return false;
    if(!i.needs.every(n=>shelf.has(n)))return false;
    if(!opts.loose){
      if(i.mins>state.time)return false;
      if(state.where!=="any"&&i.where!==state.where)return false;
      if(state.mood!=="any"&&!moodsOf(i).includes(state.mood))return false;
    }
    if(Array.isArray(i.seasons)&&!i.seasons.includes(sea))return false;
    if(Array.isArray(i.months)&&!i.months.includes(month))return false;
    if(wet&&i.where==="out")return false;
    if(!daylightOK(i,i.evening?planWindow(true):win))return false;
    if(passed.has(i.id))return false;
    const cooldown=state.ratings[i.id]==="again"?1:i.evening?2:10;
    if((recent.get(i.id)??10)<cooldown)return false;
    if(i.chore&&state.prefs.chores==="never")return false;
    if(turnedDown(i))return false;
    const tr=TRAIL_OF[i.id];
    if(tr&&!tr.trail.open){
      if(stageDone(i.id,done))return false;
      const nx=nextStage(tr.trail,done);
      if(!(nx===tr.idx||(i.first&&!trailStarted(tr.trail,done))))return false;
    }
    if(i.once)return false;
    if(i.studio&&opts.noStudio)return false;
    return true;
  });
}
function moodsOf(i){const m=new Set(Array.isArray(i.moods)?i.moods:catInfo(i.cat).mood);if(i.first)m.add("curious");if(i.where==="out")m.add("restless");return [...m]}
function weightOf(i){
  const ed=EDITIONS[season()],lastCats=state.journal.slice(0,5).map(j=>j.cat);
  let x=(ed.boost[i.cat]||1);
  x*=Math.pow(0.6,lastCats.filter(c=>c===i.cat).length);
  if(i.chore)x*=i.evening?0.55:0.12;
  if(i.seasons)x*=1.3;
  if(isFirstNow(i))x*={rarely:0.35,sometimes:1,often:2.2}[state.prefs.newness]||1;
  const tp=topicOf(i);if(tp&&state.interests[tp]==="yes")x*=1.6;
  const tr=TRAIL_OF[i.id];if(tr&&trailStarted(tr.trail))x*=1.3;
  if(i.custom)x*=1.4;
  if(state.likes.includes(i.cat))x*=1.6;
  if(i.fromCurio)x*=1.3;
  if(i.studio)x*=0.5;
  x*=energyWeight(i);
  if(i.where==="out"&&niceWeather())x*=1.4;
  const fl=state.ratings[i.id];if(fl==="again")x*=1.7;
  const lastShown=state.todayHistory.find(row=>row.id===i.id);
  if(lastShown){const age=daysAgo(lastShown.date);if(age>=0&&age<4)x*=age===0?0.2:fl==="again"?0.9:0.55;}
  return x;
}
// Energy is how much effort you have today (mood is what sounds good). It leans the deck; it never hides anything. Resets each morning.
const ENERGY=[["low","Low"],["ok","Okay"],["up","Up for it"]];
function energyNow(){const e=state.energy||{};return e.date===today()?e.level:""}
function energyWeight(i){const e=energyNow();if(!e||e==="ok")return 1;let x=1;
  if(e==="low"){if(i.energy==="ok")x*=0.25;if(i.mins>60)x*=0.25;else if(i.mins<=30)x*=1.8;if(i.where==="out")x*=0.5;if(["read","play","cook","nest"].includes(i.cat))x*=1.4;if(["wander","learn","build"].includes(i.cat))x*=0.7}
  else{if(i.where==="out")x*=1.6;if(i.mins>=60)x*=1.4;if(["wander","make","dream","build"].includes(i.cat))x*=1.3;if(i.cat==="play")x*=0.7}
  return x}
// Weather: on a wet or wild day outdoor ideas sit out (unless you picked "Get out"); a fair, mild day nudges them up.
function badWeather(){const w=scene.wx;if(!w)return null;
  if(w.kind==="storm")return "Storms today";if(w.kind==="rain")return "Rain today";if(w.kind==="snow"&&w.heavy)return "Heavy snow today";
  if(w.temp!=null&&w.temp<22)return "Bitter cold today";if(w.temp!=null&&w.temp>95)return "Scorching today";return null}
function niceWeather(){const w=scene.wx;return !!w&&(w.kind==="clear"||w.kind==="partly")&&(w.temp==null||(w.temp>=55&&w.temp<=85))&&!w.wind}
// Surprise me: anything you have the things for, any length, in or out, any mood.
function surprise(){
  const cur=state.current&&state.current.id;
  if(state.current?.started)return;
  const pool=eligible({loose:true,noStudio:true}).filter(i=>i.id!==cur);
  if(!pool.length){toast("Nothing new to surprise you with right now.");return}
  const pick=pool[Math.floor(Math.random()*pool.length)];state.current={id:pick.id,date:today(),started:null,surprise:true};state.pending=null;pruneOnce();save();renderAll();dealCard();
  const cd=$("card");if(cd.scrollIntoView)cd.scrollIntoView({behavior:reduceMotion?"auto":"smooth",block:"start"});toast("Surprise! "+pick.t+".");
}
// From 4 pm, gentle cards (short evening invitations and favorites) get half of the odds. Nothing else is shut out.
function leanEvening(pool,w){
  let gentle=0,rest=0;
  const is=pool.map(i=>!!(i.evening||state.ratings[i.id]==="again"));
  w.forEach((x,k)=>{if(is[k])gentle+=x;else rest+=x});
  if(!gentle||!rest)return w;
  const lift=Math.max(1,rest/gentle); // no single card may take more than about one draw in five
  return w.map((x,k)=>is[k]?Math.min(x*lift,Math.max(x,rest/4)):x);
}
function draw(excludeId){
  let pool=eligible().filter(i=>i.id!==excludeId);
  if(!pool.length)pool=eligible();
  if(!pool.length){state.current=null;pruneOnce();return}
  const evening=todayWindow()==="evening";
  if(new Date().getHours()>=18){const now=pool.filter(i=>i.where!=="out"||i.evening);if(now.length)pool=now} // no "for tomorrow" outings tonight
  let w=pool.map(weightOf);if(evening)w=leanEvening(pool,w);
  let r=Math.random()*w.reduce((a,b)=>a+b,0),pick=pool[0];
  for(let k=0;k<pool.length;k++){r-=w[k];if(r<=0){pick=pool[k];break}}
  state.current={id:pick.id,date:today(),started:null,window:todayWindow()};
  pruneOnce();
}
function pruneOnce(){state.custom=state.custom.filter(c=>!c.once||(state.current&&state.current.id===c.id))}
function mayReplaceStarted(nextId){
  const c=state.current,card=c&&c.started&&findIdea(c.id);
  return !card||c.id===nextId||window.confirm("You've started \u201c"+card.t+"\u201d. Set it aside and switch?");
}
// Opens a card you picked yourself. Returns false if you chose to keep the one you started.
function setCurrent(id){
  if(!mayReplaceStarted(id))return false;
  if(!(state.current&&state.current.id===id&&state.current.started))state.current={id,date:today(),started:null,chosen:true};
  state.pending=null;save();renderAll();go("today");dealCard();return true;
}

