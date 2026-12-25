"use strict";
// ================= state =================
// Saved data lives under trailhead.v1 (the same key since the first version).
// Rules: every saved field is kept, even ones this version doesn't use; nothing is ever reset to fix a problem;
// before an upgrade, a copy of the data as it was is kept on the device; migrate() is safe to run any number of times.
const LS="trailhead.v1";
const SCHEMA=5; // v5 adds saved next steps
const NEXT_STEP_AREAS={today:"Today",reading:"Reading",studio:"Studio",explore:"Explore"};
const PRE_KEY=LS+".before-v"+SCHEMA;  // the data as it was before this upgrade, in backup-file format
const BAD_KEY=LS+".unreadable";       // anything under trailhead.v1 that wasn't valid JSON, kept as-is
const FREE_DEFAULTS=[{id:"games",label:"Video games",cat:"play"},{id:"chores",label:"Chores",cat:"nest"},{id:"reading",label:"Reading",cat:"read"},{id:"cooking",label:"Cooking",cat:"cook"},{id:"crafting",label:"Crafting",cat:"make"}];
function defaults(){return {v:SCHEMA,shelf:DEFAULT_SHELF.slice(),journal:[],custom:[],current:null,time:180,where:"any",mood:"any",skips:0,skipDay:"",todayHistory:[],nextSteps:{},books:[],settings:[],sparks:[],
  interests:{},trailMarks:{},curiosities:[],vault:[],places:{},customPlaces:[],
  prefs:{start:14,newness:"sometimes",family:"off",chores:"rarely",season:"auto"},pending:null,ui:{ex:"wonder",studio:"spark",log:"all",placeFilter:"season"},
  // from the deployed version
  ratings:{},energy:{date:"",level:""},freeTypes:JSON.parse(JSON.stringify(FREE_DEFAULTS)),bookPrefs:{genres:["thriller","action","romance","antihero"],series:false},bookNo:[],bookSuggest:[],
  likes:[],setup:"",unfinished:[],learnedFrom:0,timeDay:"",timeWas:0,freeTime:{weekday:{mins:0,start:0},weekend:{mins:0,start:0},days:{}},readGoal:0,heroLines:true,customCats:[],tone:"cozy",compact:"auto",pet:{kind:"",coat:0,name:""},birthday:"",recapSeen:""}}
let state=defaults();
let holdSaves=false,dataReady=false,dbRef=null,saveTimer=null,sampleFn=null,downloadsCap=null,sparkCtl=null,preBackup="";
function today(){const d=new Date();return ymd(d)}
function ymd(d){return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")}
const isObj=x=>!!x&&typeof x==="object"&&!Array.isArray(x);
const isDay=s=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(s);
const str=(v,max,dflt)=>typeof v==="string"&&v.trim()?v.slice(0,max||200):(typeof v==="number"?String(v).slice(0,max||200):(dflt||""));
const PLACE_KIND_FROM_V1={Trail:"trail",Lake:"lake",Park:"park",Viewpoint:"view","Café":"cafe",Cafe:"cafe",Other:"other"};
// Keep a broken value instead of dropping it: it rides along in _legacy and in every backup.
function stash(s,key,val){if(val===undefined)return;s._legacy=isObj(s._legacy)?s._legacy:{};const q=s._legacy.quarantine=isObj(s._legacy.quarantine)?s._legacy.quarantine:{};
  const list=q[key]=Array.isArray(q[key])?q[key]:[];const j=JSON.stringify(val);if(!list.some(x=>JSON.stringify(x)===j))list.push(val)}
// Sort an array of records: anything that isn't an object goes to quarantine, objects get fixed in place by fix().
function records(s,key,fix){if(!Array.isArray(s[key])){if(s[key]!=null)stash(s,key,s[key]);s[key]=defaults()[key];return}
  const keep=[];for(const r of s[key]){if(isObj(r)){fix&&fix(r);keep.push(r)}else stash(s,key,r)}s[key]=keep}
function migrate(s){
  const d=defaults(),from=+s.v||1;
  if(!isObj(s._legacy))s._legacy={};
  // ---- v1 to v2: new supplies are added to the shelf (adding twice is harmless)
  if(from<2){const shelf=new Set(Array.isArray(s.shelf)?s.shelf:DEFAULT_SHELF);NEW_IN_V2.forEach(k=>shelf.add(k));s.shelf=[...shelf]}
  // ---- v1 "Your places" (an array) become your own places in the Field Guide; the original list is kept in _legacy.places
  if(Array.isArray(s.places)){
    if(!s._legacy.places)s._legacy.places=s.places;
    else if(JSON.stringify(s._legacy.places)!==JSON.stringify(s.places))stash(s,"places",s.places);
    if(!Array.isArray(s.customPlaces))s.customPlaces=[];
    for(const p of s.places){
      if(!isObj(p)||!str(p.name)){stash(s,"places",p);continue}
      const lid=str(p.id,80)||"v1:"+p.name+"|"+(p.kind||"");
      if(s.customPlaces.some(x=>isObj(x)&&(x.legacyId===lid||(p.id&&x.id===p.id))))continue;
      s.customPlaces.push({id:str(p.id,80)||uid("pl"),legacyId:lid,custom:true,fromYourPlaces:true,name:str(p.name,60),kind:PLACE_KIND_FROM_V1[p.kind]||"other",legacyKind:p.kind,seasons:["any"],note:""});
    }
    s.places={};
  }
  // ---- objects: a wrong type is kept in quarantine and replaced with an empty default
  for(const k of ["interests","trailMarks","places","ratings","prefs","ui","energy","bookPrefs","pet"])
    if(!isObj(s[k])){if(s[k]!=null)stash(s,k,s[k]);s[k]=d[k]}
  s.prefs=Object.assign({},d.prefs,s.prefs);s.ui=Object.assign({},d.ui,s.ui);
  if(!(s.prefs.start>=11&&s.prefs.start<=18))s.prefs.start=14;
  if(!["rarely","sometimes","often"].includes(s.prefs.newness))s.prefs.newness="sometimes";
  if(!["off","on"].includes(s.prefs.family))s.prefs.family="off";
  if(!["rarely","never"].includes(s.prefs.chores))s.prefs.chores="rarely";
  if(!["auto","winter","spring","summer","autumn"].includes(s.prefs.season))s.prefs.season="auto";
  if(!["wonder","trails","places"].includes(s.ui.ex))s.ui.ex="wonder";
  if(!["spark","slate","remix"].includes(s.ui.studio))s.ui.studio="spark";
  if(s.ui.log==="box")s.ui.log="wall"; // the Memory Box is part of Keepsakes now
  if(!["all","wall","cards"].includes(s.ui.log))s.ui.log="all";
  if(!["season","all","someday","been"].includes(s.ui.placeFilter))s.ui.placeFilter="season";
  s.energy={date:isDay(s.energy.date)?s.energy.date:"",level:["low","ok","up"].includes(s.energy.level)?s.energy.level:""};
  if(!Array.isArray(s.bookPrefs.genres))s.bookPrefs.genres=d.bookPrefs.genres;s.bookPrefs.series=!!s.bookPrefs.series;
  s.pet={kind:["cat","dog","fox"].includes(s.pet.kind)?s.pet.kind:"",coat:Math.max(0,Math.min(3,s.pet.coat|0)),name:str(s.pet.name,24)};
  // ---- arrays of records
  records(s,"journal",j=>{if(!isDay(j.date)){if(j.date!==undefined&&j.date!==""&&j._origDate===undefined)j._origDate=j.date;j.date=""}j.t=str(j.t,120,"Something you did");if(typeof j.cat!=="string"){if(j.cat!==undefined&&j._origCat===undefined)j._origCat=j.cat;j.cat=j.cat==null?"dream":String(j.cat)}if(typeof j.id!=="string"&&typeof j.id!=="number")j.id="j:"+j.t;j.note=typeof j.note==="string"?j.note:""});
  records(s,"custom",c=>{if(!str(c.id,80))c.id=uid("c");c.t=str(c.t,120,"Your own idea");if(typeof c.cat!=="string")c.cat="make";const m=Number(c.mins);c.mins=m>0&&m<=600?m:45;
    if(c.where!=="home"&&c.where!=="out")c.where="home";c.needs=Array.isArray(c.needs)?c.needs.filter(n=>typeof n==="string"):[];c.steps=Array.isArray(c.steps)?c.steps.map(x=>String(x)):[];if(c.seasons&&!Array.isArray(c.seasons))delete c.seasons;if(c.months&&!Array.isArray(c.months))delete c.months});
  records(s,"books",b=>{if(!str(b.id,80))b.id=uid("b");b.title=str(b.title,200,"Untitled book");if(!["reading","want","done"].includes(b.status)){if(b._origStatus===undefined)b._origStatus=b.status;b.status="want"}
    if(!Array.isArray(b.lines))b.lines=[];b.lines=b.lines.filter(l=>isObj(l)&&typeof l.text==="string");b.pages=Math.max(0,Number(b.pages)||0);b.page=Math.max(0,Number(b.page)||0);if(b.author!=null&&typeof b.author!=="string")b.author=String(b.author)});
  records(s,"settings",x=>{if(!str(x.id,80))x.id=uid("t");x.mat=str(x.mat,60,"Unnamed material");x.type=str(x.type,60,"Other")});
  records(s,"curiosities",c=>{if(!str(c.id,80))c.id=uid("q");c.text=str(c.text,80,"Something I wondered about")});
  records(s,"vault",v=>{if(!str(v.id,80))v.id=uid("v");if(!isDay(v.date))v.date=today()});
  records(s,"customPlaces",p=>{if(!str(p.id,80))p.id=uid("pl");p.name=str(p.name,60,"A place");p.custom=true;if(!Array.isArray(p.seasons)||!p.seasons.length)p.seasons=["any"]});
  records(s,"customCats",c=>{if(typeof c.id!=="string"||!/^[A-Za-z0-9_-]{1,40}$/.test(c.id)){if(c._origId===undefined)c._origId=c.id;c.id="cc"+hash(JSON.stringify(c)).toString(36)}c.label=str(c.label,20,"Mine")});
  records(s,"freeTypes",f=>{if(!str(f.id,60))f.id="x"+hash(JSON.stringify(f)).toString(36);f.label=str(f.label,30,"Something else");if(typeof f.cat!=="string")f.cat="nest"});
  records(s,"bookNo");records(s,"bookSuggest",x=>{x.title=str(x.title,100,"Untitled")});
  if(!Array.isArray(s.likes)){if(s.likes!=null)stash(s,"likes",s.likes);s.likes=[]}else s.likes=s.likes.filter(k=>typeof k==="string");
  if(s.setup!=="todo")s.setup="";
  records(s,"unfinished",r=>{r.t=str(r.t,120,"Something you started");if(typeof r.cat!=="string")r.cat="make";if(!Array.isArray(r.ticks))r.ticks=[];if(typeof r.draft!=="string")r.draft="";if(typeof r.until!=="string")r.until=""});
  s.learnedFrom=Math.max(0,Number(s.learnedFrom)||0);if(!isDay(s.timeDay))s.timeDay="";s.timeWas=Math.max(0,Number(s.timeWas)||0);
  {const slot=v=>{v=isObj(v)?v:{};return {mins:TIMES.some(t=>t[0]===v.mins)?v.mins:0,start:v.start>=6&&v.start<=21?Math.round(v.start):0}};
    const f=isObj(s.freeTime)?s.freeTime:{},days={};
    if(s.freeTime!=null&&!isObj(s.freeTime))stash(s,"freeTime",s.freeTime);
    for(let n=0;n<7;n++)if(isObj(f.days)&&isObj(f.days[n]))days[n]=slot(f.days[n]);
    s.freeTime={weekday:slot(f.weekday),weekend:slot(f.weekend),days};}
  if(!Array.isArray(s.shelf)){stash(s,"shelf",s.shelf);s.shelf=d.shelf}else s.shelf=s.shelf.filter(k=>typeof k==="string");
  // ---- single values
  if(!TIMES.some(t=>t[0]===s.time))s.time=180;
  if(!["any","home","out"].includes(s.where))s.where="any";
  if(!["any","cozy","curious","restless"].includes(s.mood))s.mood="any";
  if(s.current!=null&&!(isObj(s.current)&&(typeof s.current.id==="string"||typeof s.current.id==="number"))){stash(s,"current",s.current);s.current=null}
  if(s.pending!=null&&!isObj(s.pending))s.pending=null;
  if(s.sparks&&isObj(s.sparks)&&Array.isArray(s.sparks.list)){const ok=s.sparks.list.map(cleanSpark).filter(Boolean);if(ok.length!==s.sparks.list.length)stash(s,"sparks",s.sparks);s.sparks.list=ok}
  if(!Object.prototype.hasOwnProperty.call(TONES,s.tone))s.tone="cozy";
  if(!["auto","on","off"].includes(s.compact))s.compact="auto";
  s.readGoal=Math.max(0,Number(s.readGoal)||0);s.heroLines=s.heroLines!==false;
  if(typeof s.birthday!=="string"||(s.birthday&&!/^\d{2}-\d{2}$/.test(s.birthday))){stash(s,"birthday",s.birthday);s.birthday=""}
  if(typeof s.recapSeen!=="string")s.recapSeen="";
  if(typeof s.skips!=="number")s.skips=0;if(typeof s.skipDay!=="string")s.skipDay="";
  records(s,"todayHistory");
  s.todayHistory=s.todayHistory.filter(row=>{
    if(typeof row.id==="string"&&isDay(row.date))return true;
    stash(s,"todayHistory",row);return false;
  }).slice(0,80);
  if(!isObj(s.nextSteps)){stash(s,"nextSteps",s.nextSteps);s.nextSteps={}}
  for(const area of Object.keys(NEXT_STEP_AREAS)){
    const row=s.nextSteps[area];
    if(row==null)continue;
    if(!isObj(row)||typeof row.title!=="string"||!row.title.trim()||typeof row.step!=="string"||!row.step.trim()||
       !Number.isInteger(row.mins)||row.mins<1||row.mins>180||!["home","out"].includes(row.where)){
      stash(s,"nextSteps",row);delete s.nextSteps[area];
    }
  }
  s.v=Math.max(from,SCHEMA);
  return s;
}
// Start from the defaults, then lay every saved field on top: fields this version doesn't know are kept, not dropped.
function adopt(saved){const s=Object.assign(defaults(),saved);s.v=+saved.v||1;return migrate(s)}
function keepBeforeUpgrade(saved,raw){
  if((+saved.v||1)>=SCHEMA)return;
  try{if(!localStorage.getItem(PRE_KEY))localStorage.setItem(PRE_KEY,JSON.stringify({app:"wayfinder",exported:new Date().toISOString(),note:"Your Wayfinder data exactly as it was before the upgrade to version "+SCHEMA+".",state:saved}));preBackup="kept"}
  catch(e){preBackup="failed"}
}
// Keep unreadable data exactly as it was, under a key that is never overwritten.
function quarantine(raw){
  try{
    let key=BAD_KEY;
    for(let n=2;localStorage.getItem(key)!=null;n++){if(localStorage.getItem(key)===raw)return true;key=BAD_KEY+"."+n}
    localStorage.setItem(key,raw);return localStorage.getItem(key)===raw;
  }catch(e){return false}
}
function loadLocal(){
  let raw=null;try{raw=localStorage.getItem(LS)}catch(e){}
  baseRaw=raw;
  // Only someone with nothing saved is asked the first-run questions.
  if(raw==null){state=defaults();state.setup="todo";return}
  let saved=null;try{saved=JSON.parse(raw)}catch(e){}
  if(!isObj(saved)){
    // Never overwrite data we can't read: set it aside first, then start fresh.
    if(!quarantine(raw))holdSaves=true; // couldn't set it aside, so this session won't write over it
    state=defaults();return;
  }
  keepBeforeUpgrade(saved,raw);
  const aside=x=>JSON.stringify((x&&x._legacy&&x._legacy.quarantine)||{}).length,had=aside(saved);
  state=adopt(saved);
  if(aside(state)>had)setBackupMeta({setAside:true});
}
// The JSON this copy of the app last read or wrote. If storage holds something else, another tab wrote it.
let baseRaw=null,unsaved=false;
const sameData=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
// Three-way merge: what either side added stays, what either side removed stays removed, and this tab wins a true tie.
function merge3(base,mine,theirs){
  if(sameData(mine,theirs)||sameData(theirs,base))return mine;
  if(sameData(mine,base))return theirs;
  if(Array.isArray(mine)&&Array.isArray(theirs))return mergeList(Array.isArray(base)?base:[],mine,theirs);
  if(isObj(mine)&&isObj(theirs)){
    const b=isObj(base)?base:{},out={};
    for(const k of new Set(Object.keys(mine).concat(Object.keys(theirs)))){
      // Today's card is one choice, not a bag of fields: a started card wins over one that was only offered.
      const v=k==="current"||k==="pending"?pickWhole(b[k],mine[k],theirs[k]):merge3(b[k],mine[k],theirs[k]);
      if(v!==undefined)out[k]=v;
    }
    return out;
  }
  return mine;
}
function pickWhole(base,mine,theirs){return sameData(mine,base)||(theirs&&theirs.started&&!(mine&&mine.started))?theirs:mine}
function keyed(list){
  const seen=new Map();
  return list.map(x=>{let k=!isObj(x)?JSON.stringify(x):x.uid?"u:"+x.uid:x.id!=null?"i:"+x.id+"|"+(x.date||""):JSON.stringify(x);
    const n=seen.get(k)||0;seen.set(k,n+1);return [n?k+"#"+n:k,x]});
}
function mergeList(base,mine,theirs){
  const b=new Map(keyed(base)),t=new Map(keyed(theirs)),m=keyed(mine),have=new Set(m.map(x=>x[0]));
  const out=[];
  for(const [k,x] of m){
    if(t.has(k))out.push(merge3(b.get(k),x,t.get(k)));
    else if(!b.has(k)||!sameData(x,b.get(k)))out.push(x);
  }
  const added=[],tail=[];let shared=false;
  for(const [k,x] of keyed(theirs)){
    if(have.has(k))shared=true;
    else if(!b.has(k)||!sameData(x,b.get(k)))(shared?tail:added).push(x);
  }
  return added.concat(out,tail);
}
// Bring another tab's saved data into this one. The state object keeps its identity.
function absorb(raw){
  if(raw===baseRaw)return false;
  let theirs=null,base=null;
  try{theirs=JSON.parse(raw)}catch(e){}
  if(!isObj(theirs)){quarantine(raw);return false}
  try{base=JSON.parse(baseRaw)}catch(e){}
  const merged=merge3(isObj(base)?base:{},state,theirs);
  if(merged!==state){for(const k of Object.keys(state))if(!(k in merged))delete state[k];Object.assign(state,merged)}
  baseRaw=raw;
  return true;
}
function setUnsaved(v){unsaved=v;const w=$("savewarn");if(w)w.hidden=!v}
// Returns false, and shows the warning, if the data did not reach storage.
function save(){
  if(holdSaves){setUnsaved(true);return false}
  let ok=true;
  try{
    const stored=localStorage.getItem(LS);
    if(stored!=null)absorb(stored);
    const next=JSON.stringify(state);localStorage.setItem(LS,next);baseRaw=next;
  }catch(e){ok=false}
  setUnsaved(!ok);
  if(!dbRef)return ok;
  clearTimeout(saveTimer);
  saveTimer=setTimeout(()=>{dbRef.set(JSON.parse(JSON.stringify(state))).catch(()=>setSync("Couldn't sync just now. Your changes are kept on this device."))},600);
  return ok;
}
function setSync(t){$("syncnote").textContent=t}

