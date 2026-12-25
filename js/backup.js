"use strict";
// ================= backup, restore and storage care =================
const BACKUP_META="wayfinder.backup"; // reminder settings for this device; never part of the data itself
function backupMeta(){let m=null;try{m=JSON.parse(localStorage.getItem(BACKUP_META))}catch(e){}return Object.assign({every:14,since:0,last:0,snooze:0,seenBad:[],setAside:false},isObj(m)?m:{})}
function setBackupMeta(patch){try{localStorage.setItem(BACKUP_META,JSON.stringify(Object.assign(backupMeta(),patch)))}catch(e){}}
const blobDataURL=b=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(r.error);r.readAsDataURL(b)});
function downloadText(filename,data){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([data],{type:"application/json"}));a.download=filename;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000)}
// Everything in one file: the data, plus every photo a journal entry points to.
async function exportBackup(){
  if(!dataReady){toast("Still loading your data. Try again in a moment.");return}
  const snapshot=JSON.parse(JSON.stringify(state)),pics={};let missing=0;
  for(const id of new Set(snapshot.journal.concat(snapshot.unfinished||[],snapshot.current||[]).map(j=>j.photo).filter(Boolean))){
    try{const b=await photos.blob(id);if(b)pics[id]=await blobDataURL(b);else missing++}catch(e){missing++}
  }
  const data=JSON.stringify({app:"wayfinder",exported:new Date().toISOString(),state:snapshot,photos:pics},null,1);
  const filename="wayfinder-backup-"+today()+".json";
  try{
    if(downloadsCap)await downloadsCap.save({filename,data});else downloadText(filename,data);
  }catch(e){toast(e&&e.code==="declined"?"Backup not saved.":e&&e.code==="rate_limited"?"One moment, then try again.":"Couldn't save the file here. Try on a computer.");return}
  setBackupMeta({last:Date.now()});renderBackup();askToPersist();
  toast(missing?"Backup saved, but "+missing+" photo"+(missing>1?"s are":" is")+" no longer on this device.":"Backup saved. Keep the file somewhere safe.");
}
let persistAsked=false;
function askToPersist(){
  const st=navigator.storage;if(persistAsked||!st||!st.persist)return;persistAsked=true;
  Promise.resolve(st.persisted?st.persisted():false).then(p=>p||st.persist()).then(()=>renderBackup()).catch(()=>{});
}
function renderBackup(){
  const meta=backupMeta();if(!meta.since&&state.journal.length){setBackupMeta({since:Date.now()});meta.since=Date.now()}
  $("backupEvery").value=String(meta.every);
  $("backupLast").textContent=meta.last?"Last backup from this device: "+new Date(meta.last).toLocaleDateString()+".":"No backup saved from this device yet.";
  const due=meta.every>0&&state.journal.length>0&&Date.now()-(meta.last||meta.since)>=meta.every*864e5&&Date.now()>=meta.snooze;
  const nudge=$("backupnudge");nudge.hidden=!due;
  nudge.replaceChildren(...(due?[el("span",null,meta.last?"It's been a while since your last backup.":"Your afternoons are only saved in this browser so far."),
    el("button",{class:"btn small primary",type:"button",onclick:()=>exportBackup()},"Save a backup"),
    el("button",{class:"btn small",type:"button",onclick:()=>{setBackupMeta({snooze:Date.now()+2*864e5});renderBackup()}},"Later")]:[]));
  const st=navigator.storage;
  if(st&&st.persisted)st.persisted().then(p=>{$("storageStatus").textContent=p?"This browser has agreed to keep Wayfinder's data.":"This browser may clear Wayfinder's data if space runs low or the site goes unused. Keep a backup, and add it to your home screen."}).catch(()=>{});
  else $("storageStatus").textContent="This browser may clear site data on its own. Keep a backup.";
  renderRecovered();
}
const badKeys=()=>{try{return Object.keys(localStorage).filter(k=>k===BAD_KEY||k.startsWith(BAD_KEY+"."))}catch(e){return []}};
// Tell the person when something couldn't be read, so a fresh-looking app isn't a mystery.
function renderRecovered(){
  const meta=backupMeta(),box=$("recovered"),fresh=badKeys().filter(k=>!meta.seenBad.includes(k)),kids=[];
  if(fresh.length)kids.push(el("span",null,"Some saved data on this device couldn't be read. It has been set aside, unchanged."),
    el("button",{class:"btn small primary",type:"button",onclick:()=>fresh.forEach(k=>downloadText("wayfinder-"+k.replace(/^trailhead\.v1\./,"")+"-"+today()+".txt",localStorage.getItem(k)))},"Download"));
  else if(meta.setAside)kids.push(el("span",null,"A few saved items couldn't be read as written. They're kept, unchanged, inside your data and every backup."),
    el("button",{class:"btn small primary",type:"button",onclick:()=>exportBackup()},"Save a backup"));
  if(kids.length)kids.push(el("button",{class:"btn small",type:"button",onclick:()=>{setBackupMeta({seenBad:badKeys(),setAside:false});renderRecovered()}},"OK"));
  box.hidden=!kids.length;box.replaceChildren(...kids);
}
$("backupEvery").addEventListener("change",e=>{setBackupMeta({every:+e.target.value,snooze:0});renderBackup()});
$("savewarn-export").addEventListener("click",()=>exportBackup());
$("exportBtn").addEventListener("click",()=>exportBackup());
// A photo is in use if any entry, or any safety copy kept on this device, mentions it. Vision pictures (vb:) are a cache of Drive.
async function unusedPhotos(){
  let text=JSON.stringify(state);
  for(const k of Object.keys(localStorage))if(k.startsWith(LS))text+=localStorage.getItem(k);
  const list=[];let bytes=0;
  for(const id of await photos.keys()){
    if(id.startsWith("vb:")||text.includes(id))continue;
    const b=await photos.blob(id);list.push(id);bytes+=b?b.size:0;
  }
  return {list,bytes};
}
$("photoScan").addEventListener("click",async()=>{
  const box=$("photoScanResult");
  try{
    const {list,bytes}=await unusedPhotos();
    if(!list.length){box.replaceChildren(el("p",{class:"sub"},"Every photo belongs to an entry or a safety copy."));return}
    box.replaceChildren(el("div",{class:"row-card"},el("span",null,list.length+" photo"+(list.length>1?"s aren't":" isn't")+" attached to any entry or safety copy ("+Math.max(1,Math.round(bytes/1024))+" KB). Delete for good?"),
      el("div",{style:"display:flex;gap:6px"},el("button",{class:"btn small primary",type:"button",onclick:async()=>{
          const again=await unusedPhotos();for(const id of again.list)if(list.includes(id))await photos.del(id);
          box.replaceChildren(el("p",{class:"sub"},"Deleted."))}},"Delete"),
        el("button",{class:"btn small",type:"button",onclick:()=>box.replaceChildren()},"Keep"))));
  }catch(e){box.replaceChildren(el("p",{class:"sub"},"Couldn't check photos on this device. Nothing was deleted."))}
});
// Puts a backup's photos on this device without replacing any that are already here.
async function restorePhotos(pics){
  if(!isObj(pics))return;
  const have=new Set(await photos.keys());
  for(const [id,url] of Object.entries(pics))
    if(!have.has(id)&&typeof url==="string"&&url.startsWith("data:image/"))await photos.put(id,await (await fetch(url)).blob());
}
async function applyRestore(s,pics){
  const box=$("importConfirm"),fail=why=>box.replaceChildren(el("p",{class:"sub",style:"color:var(--bad)"},why+" Nothing was changed."));
  // 1. keep what is here, under a new name every time
  let key=LS+".before-restore."+Date.now();
  try{while(localStorage.getItem(key)!=null)key+="x";
    localStorage.setItem(key,JSON.stringify({app:"wayfinder",exported:new Date().toISOString(),note:"What was on this device just before a restore.",state}))}
  catch(e){fail("There isn't room to keep a copy of what's here.");return}
  // 2. photos first, so restored entries never point at nothing
  try{await restorePhotos(pics)}catch(e){fail("The photos in that file couldn't be saved.");return}
  // 3. swap the data, and swap back if it doesn't reach storage
  const before=state;
  try{baseRaw=localStorage.getItem(LS)}catch(e){}
  state=adopt(JSON.parse(JSON.stringify(s)));registerCustomCats();state.curiosities.forEach(c=>{TOPIC_NAMES["curio:"+c.id]=c.text});
  if(!state.current||!findIdea(state.current.id))draw();
  if(!save()){state=before;registerCustomCats();renderAll();setUnsaved(false);fail("The backup didn't fit on this device.");return}
  logForm=null;box.replaceChildren();renderAll();topo();toast("Backup restored.");
}
$("importFile").addEventListener("change",async e=>{
  const f=e.target.files&&e.target.files[0];if(!f)return;
  let parsed=null;try{parsed=JSON.parse(await f.text())}catch(err){}
  const box=$("importConfirm");e.target.value="";
  // A Wayfinder backup from any version: {app:"wayfinder",state:{...}}; the very first version could also save the bare state.
  const s=isObj(parsed)&&parsed.app==="wayfinder"&&isObj(parsed.state)?parsed.state:isObj(parsed)&&Array.isArray(parsed.journal)&&Array.isArray(parsed.shelf)?parsed:null;
  if(!s){box.replaceChildren(el("p",{class:"sub",style:"color:var(--bad)"},"That file doesn't look like a Wayfinder backup. Nothing was changed."));return}
  const n=Array.isArray(s.journal)?s.journal.length:0,nb=Array.isArray(s.books)?s.books.length:0,np=isObj(parsed.photos)?Object.keys(parsed.photos).length:0;
  box.replaceChildren(el("div",{class:"row-card"},el("span",null,"Replace what's here with the backup from "+(parsed.exported?new Date(parsed.exported).toLocaleDateString():"that file")+" ("+n+" logged afternoons, "+nb+" books, "+np+" photos)? What's here now is kept on this device in case you change your mind."),
    el("div",{style:"display:flex;gap:6px"},el("button",{class:"btn small primary",type:"button",onclick:e=>{e.currentTarget.disabled=true;applyRestore(s,parsed.photos)}},"Replace"),
      el("button",{class:"btn small",type:"button",onclick:()=>box.replaceChildren()},"Cancel"))));
});
// Safety copies: from before an upgrade, before each restore, and data that couldn't be read. Only you delete them.
function renderPremigrate(){
  const box=$("premigrate");if(!box)return;const kids=[];
  const offer=(key,label)=>{let v=null;try{v=localStorage.getItem(key)}catch(e){}if(!v)return;
    kids.push(el("div",{class:"row-card"},el("span",{class:"unl"},label),el("div",{style:"display:flex;gap:6px"},
      el("button",{class:"btn small",type:"button",onclick:()=>downloadText(key.replace(/^trailhead\.v1\./,"wayfinder-")+"-"+today()+".json",v)},"Download"),
      el("button",{class:"btn small",type:"button",onclick:()=>{if(window.confirm("Delete this safety copy for good?")){localStorage.removeItem(key);renderPremigrate()}}},"Delete"))))};
  for(let v=SCHEMA;v>=2;v--)offer(LS+".before-v"+v,"Backup from before data version "+v+".");
  let keys=[];try{keys=Object.keys(localStorage)}catch(e){}
  keys.filter(k=>k===LS+".before-restore"||k.startsWith(LS+".before-restore.")).sort().reverse().forEach(k=>{
    const when=+(k.split(".").pop().replace(/x/g,""))||0;offer(k,"What was here before a restore"+(when?" on "+new Date(when).toLocaleString():"")+".")});
  badKeys().forEach(k=>offer(k,"Saved data that couldn't be read, set aside untouched."));
  if(preBackup==="failed")kids.push(el("p",{class:"sub",style:"color:var(--bad)"},"This device didn't have room to keep a copy from before the upgrade. Your data was upgraded without losing anything, but saving a backup now is a good idea."));
  box.replaceChildren(...kids);
}

