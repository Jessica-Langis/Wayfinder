"use strict";
// ================= recommendation engine =================
// Two separate jobs. eligible() (recommend.js) holds the hard rules: things a card must pass to be offered at all.
// Everything here only weighs the cards that passed. Scores are worked out from what's saved, the same way every
// time; the pick itself is a weighted draw, so there's always some chance of something else.
// docs/RECOMMENDATIONS.md lists every factor.

// Cards that are near enough the same activity to share a rest period.
const SIMILAR=[["wu1","w9"],["ws1","w8"],["r9","eve-series"],["r4","r7"],["eve-counter","n12"],["ns5","n6"]];
const similarIds=id=>SIMILAR.find(g=>g.includes(id))||[id];

const HALF_LIFE=45,SKIP_DAYS=14,CAT_CAP=0.45;

// Did this happen after the last "forget what you've learned"?
function sinceReset(row){
  const from=state.learnedFrom;if(!from)return true;
  return row.at?row.at>from:String(row.date)>ymd(new Date(from));
}

// How much each category has been enjoyed, from the log. Older entries count for less.
function learnedScores(){
  const s={};
  for(const j of state.journal){
    const age=daysAgo(j.date);if(!(age>=0)||!sinceReset(j))continue;
    let w=j.free?0.5:1;
    if(j.feel==="again")w=2.5;else if(j.feel==="nope")w=-1.5;
    if(j.verdict==="yes")w+=1;else if(j.verdict==="no")w-=1.5;
    s[j.cat]=(s[j.cat]||0)+w*Math.pow(0.5,age/HALF_LIFE);
  }
  return s;
}
// Bounded on both sides, so learning can tilt the deck but never close off a category.
const affinityWeight=s=>s>0?1+s/(s+4):Math.max(0.5,1/(1-0.25*s));

// Everything the factors need, gathered once per draw.
function scoreContext(){
  const card={},cat={};
  for(const row of state.todayHistory){
    const age=daysAgo(row.date);
    if(!row.passed||!(age>=0&&age<SKIP_DAYS)||!sinceReset(row))continue;
    card[row.id]=(card[row.id]||0)+1;
    const i=findIdea(row.id);if(i)cat[i.cat]=(cat[i.cat]||0)+1;
  }
  const real=state.journal.filter(j=>!j.free);
  const shownCats=state.todayHistory.slice(0,12).map(row=>(findIdea(row.id)||{}).cat);
  const wanted=new Set(state.curiosities.filter(c=>state.interests["curio:"+c.id]!=="no").map(c=>(curioMatch(c.text)||{}).id));
  const enjoyed=state.journal.filter(j=>(j.feel==="again"||j.verdict==="yes"||j.kept)&&daysAgo(j.date)>=0&&daysAgo(j.date)<21&&sinceReset(j));
  return {scores:learnedScores(),skipCard:card,skipCat:cat,
    logged:new Set(state.journal.map(j=>j.cat)),history:real.length,shownCats,wanted,enjoyed,
    lastCats:state.journal.filter(j=>{const a=daysAgo(j.date);return a>=0&&a<4}).slice(0,5).map(j=>j.cat),season:season()};
}

// Every factor that applies to a card, as [name, multiplier].
function scoreFactors(i,ctx=scoreContext()){
  const out=[],add=(k,x)=>{if(x!==1)out.push([k,x])};
  add("season",EDITIONS[ctx.season].boost[i.cat]||1);
  add("variety",Math.pow(0.7,ctx.lastCats.filter(c=>c===i.cat).length));
  if(i.chore)add("chore",i.evening?0.55:0.12);
  if(i.seasons||i.months)add("seasonal",1.3);
  if(isFirstNow(i))add("newness",{rarely:0.35,sometimes:1,often:2.2}[state.prefs.newness]||1);
  const tp=topicOf(i);if(tp&&state.interests[tp]==="yes")add("topic",1.6);
  const tr=TRAIL_OF[i.id];if(tr&&trailStarted(tr.trail))add("trail",1.3);
  if(i.custom)add("yours",1.4);
  if(state.likes.includes(i.cat))add("likes",1.6);
  if(i.fromCurio)add("curio",1.3);
  else if(ctx.wanted.has(i.id))add("interest",1.3);
  if(i.studio)add("studio",0.5);
  add("energy",energyWeight(i));
  if(i.where==="out"&&niceWeather())add("weather",1.4);
  const fl=state.ratings[i.id];if(fl==="again")add("again",1.7);
  add("learned",affinityWeight(ctx.scores[i.cat]||0));
  // Passing on something is a weak, short-lived signal.
  add("skippedCard",Math.max(0.6,Math.pow(0.85,ctx.skipCard[i.id]||0)));
  add("skippedKind",Math.max(0.8,1-0.04*(ctx.skipCat[i.cat]||0)));
  if(ctx.history>=5&&!ctx.logged.has(i.cat))add("untried",1.1);
  if(ctx.shownCats.length>=12&&!ctx.shownCats.includes(i.cat))add("rested",1.2);
  if(!i.open&&!i.evening){const fit=i.mins/state.time;if(fit<0.25)add("timeFit",0.75);else if(fit>=0.5&&fit<=1)add("timeFit",1.15)}
  const lastShown=state.todayHistory.find(row=>row.id===i.id);
  if(lastShown){const age=daysAgo(lastShown.date);if(age>=0&&age<4)add("shownLately",age===0?0.2:fl==="again"?0.9:0.55)}
  return out;
}
function weightOf(i,ctx){return scoreFactors(i,ctx).reduce((x,f)=>x*f[1],1)}

// No category may take more than about half the odds, however much it's liked or however many cards it has.
function balance(pool,w){
  const by={};let total=0;
  pool.forEach((i,k)=>{by[i.cat]=(by[i.cat]||0)+w[k];total+=w[k]});
  if(Object.keys(by).length<3)return w;
  const top=Object.keys(by).find(c=>by[c]>total*CAT_CAP);if(!top)return w;
  const scale=CAT_CAP*(total-by[top])/((1-CAT_CAP)*by[top]);
  return w.map((x,k)=>pool[k].cat===top?x*scale:x);
}

// One short, true reason for the card on screen, or nothing.
function explain(card){
  const cur=state.current;if(!cur||cur.id!==card.id)return "";
  if(cur.resumed)return "Picking up where you left off.";
  if(cur.surprise||cur.chosen)return "";
  const ctx=scoreContext(),has=k=>scoreFactors(card,ctx).some(f=>f[0]===k&&f[1]>1);
  const tr=TRAIL_OF[card.id];
  if(tr&&has("trail"))return "The next stop on your "+tr.trail.name+" trail.";
  if(has("again"))return "You asked to see this one again.";
  if(has("curio")||has("interest"))return "It's something you wondered about.";
  const tp=topicOf(card);
  if(ctx.enjoyed.some(j=>j.id!==card.id&&(tp?j.topic===tp:j.cat===card.cat)))return "You enjoyed something similar recently.";
  if(card.where==="out"){const win=planWindow(card.evening);if(!win.tomorrow&&daylightOK(card,win))return "You have enough daylight for this."}
  if(has("untried"))return "Something a little different for you.";
  if(has("likes"))return "You said "+catInfo(card.cat).label+" sounds good.";
  if((ctx.scores[card.cat]||0)>=2)return "You've been enjoying "+catInfo(card.cat).label+" lately.";
  if(!card.open&&card.mins<=state.time&&card.mins/state.time>=0.6)return "A good fit for the time you have.";
  if(card.needs.length&&card.needs.every(n=>owned().has(n)))return "You already have everything you need.";
  return "";
}

// ================= other ways to spend the same time =================
// The best-scoring card for each intention, using the categories and trails that already exist. No randomness.
const INTENTS=[
  ["Create",i=>["make","cook","build"].includes(i.cat)],
  ["Learn",i=>i.cat==="learn"],
  ["Explore",i=>["wander","dream"].includes(i.cat)],
  ["Make progress",(i,done)=>{const tr=TRAIL_OF[i.id];return (tr&&trailStarted(tr.trail,done))||!!i.custom||!!i.chore}],
  ["Unwind",i=>["read","play","nest"].includes(i.cat)&&!i.chore]
];
function alternatives(){
  const cur=state.current&&state.current.id,ctx=scoreContext(),done=doneIds(),taken=new Set([cur]);
  const pool=eligible().map(i=>({i,w:weightOf(i,ctx)})).sort((a,b)=>b.w-a.w||String(a.i.id).localeCompare(b.i.id));
  // Picked in this order so "Make progress" gets first call on a next trail stop.
  const picks={};
  for(const k of [3,0,1,2,4]){
    const [label,fits]=INTENTS[k];
    const trailFirst=k===3&&pool.find(x=>!taken.has(x.i.id)&&TRAIL_OF[x.i.id]&&trailStarted(TRAIL_OF[x.i.id].trail,done));
    const hit=trailFirst||pool.find(x=>!taken.has(x.i.id)&&fits(x.i,done));
    if(hit){picks[k]={label,card:hit.i};similarIds(hit.i.id).forEach(id=>taken.add(id))}
  }
  return INTENTS.map((_,k)=>picks[k]).filter(Boolean);
}

// ================= unfinished activities =================
// One record per card, each with its own note, ticked steps and photo. Nothing here has a due date.
const tomorrow=()=>ymd(new Date(Date.now()+864e5));
const hasProgress=c=>!!c&&!c.logged&&!!(c.started||c.draft||(c.ticks&&c.ticks.length)||c.photo);
// Called before today's card is replaced, so work in progress is never thrown away.
// why: "interrupted" (moved on without saying) or "postponed" (chose to come back). until: a date, or "later" for "only when I ask".
function keepCurrent(why="interrupted",until=""){
  const c=state.current;if(!hasProgress(c))return null;
  const card=findIdea(c.id);if(!card)return null;
  const old=state.unfinished.find(r=>r.id===c.id);
  const rec={id:c.id,t:card.t,cat:card.cat,started:c.started||"",since:c.since||c.date,touched:today(),why,until,
    draft:c.draft||"",ticks:(c.ticks||[]).slice(),photo:c.photo||"",postpones:old?old.postpones||0:0};
  state.unfinished=[rec,...state.unfinished.filter(r=>r.id!==c.id)];
  return rec;
}
function postpone(rec,until){
  rec.why="postponed";rec.postpones=(rec.postpones||0)+1;rec.touched=today();
  // Put off three times: stop bringing it up, but keep it in the list.
  rec.until=rec.postpones>=3?"later":until;
}
const resumeFits=(rec,card)=>{
  const shelf=owned();
  return card.needs.every(n=>shelf.has(n))&&(state.where==="any"||card.where===state.where)&&
    (card.where!=="out"||(!badWeather()&&daylightOK(card,planWindow(card.evening))));
};
// The one thing worth bringing up today, if any.
function resumeOffer(){
  return state.unfinished
    .map(rec=>({rec,card:findIdea(rec.id)}))
    .filter(({rec,card})=>card&&!turnedDown(card)&&!(rec.until&&rec.until>today())&&resumeFits(rec,card))
    .sort((a,b)=>(a.rec.why==="interrupted"?0:1)-(b.rec.why==="interrupted"?0:1)||String(b.rec.touched).localeCompare(a.rec.touched))[0]||null;
}
function resume(id){
  const rec=state.unfinished.find(r=>r.id===id),card=findIdea(id);
  if(!rec||!card||!mayReplaceStarted(id))return false;
  keepCurrent();
  state.current={id,date:today(),started:rec.started||new Date().toLocaleTimeString([], {hour:"numeric",minute:"2-digit"}),
    since:rec.since,draft:rec.draft,ticks:rec.ticks,photo:rec.photo,chosen:true,resumed:true};
  state.unfinished=state.unfinished.filter(r=>r!==rec);
  state.pending=null;save();renderAll();go("today");return true;
}

// ================= free time =================
// Optional. A usual length and start hour for weekdays and weekends, or for single days.
function profileFor(d){
  const f=state.freeTime,dow=d.getDay();
  const base=dow===0||dow===6?f.weekend:f.weekday,own=f.days[dow];
  return own?{mins:own.mins||base.mins,start:own.start||base.start}:base;
}
const startHour=(d=new Date())=>profileFor(d).start||state.prefs.start;
// Sets today's time from the profile, unless a time has already been chosen today.
function applyProfile(){
  if(state.timeDay===today())return false;
  const now=new Date(),mins=profileFor(now).mins;
  if(mins){state.time=mins;state.timeDay=today();return true}
  // Nothing set: start no longer than 30 minutes in the evening, and put your own choice back the next day.
  const before=state.time;
  if(now.getHours()>=17){if(before>30){state.timeWas=before;state.time=30}}
  else if(state.timeWas){state.time=state.timeWas;state.timeWas=0}
  return state.time!==before;
}

function resetLearned(){
  const before=state.learnedFrom;
  state.learnedFrom=Date.now();save();renderAll();
  toast("Forgot what it had picked up.",()=>{state.learnedFrom=before;save();renderAll()});
}
