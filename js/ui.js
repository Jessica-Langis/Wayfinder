"use strict";
// ================= routing =================
const VIEWS=["today","explore","studio","reading","vision","log","basecamp"];
// Studio, Reading and Vision share the "Make & Read" tab. Their old links still work.
const MAKE=[["studio","Studio"],["reading","Reading"],["vision","Vision"]];
function route(){
  let v=(location.hash||"").slice(1);if(v==="journal")v="log";if(v==="supplies"||v==="settings")v="basecamp";
  if(v==="make")v=MAKE.some(m=>m[0]===state.ui.make)?state.ui.make:"studio";
  if(!VIEWS.includes(v))v="today";
  const inMake=MAKE.some(m=>m[0]===v);
  if(inMake&&state.ui.make!==v){state.ui.make=v;save()}
  document.documentElement.setAttribute("data-view",v);
  $("makenav").hidden=!inMake;if(inMake)seg("makenav",MAKE,v,go);
  VIEWS.forEach(x=>{$("v-"+x).hidden=x!==v});
  if(v==="log"&&state.ui.log==="cards"&&recapDirty)renderRecap(true);
  if(v==="vision"&&typeof vbFreshen==="function")vbFreshen();
  if(v==="today")rememberVisibleToday();
  const tab=inMake?"make":v;
  document.querySelectorAll("nav.tabs a").forEach(a=>{if(a.dataset.v===tab)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current")});
  if(v==="basecamp")$("gear").setAttribute("aria-current","page");else $("gear").removeAttribute("aria-current");
  if(v==="basecamp")foldSettings();
}
// Settings opens as a short list of headings; each section unfolds when tapped.
function foldSettings(){
  for(const p of document.querySelectorAll("#v-basecamp > section.panel")){
    const h=p.querySelector(".head h2");if(!h||p.classList.contains("fold"))continue;
    p.classList.add("fold");
    const b=el("button",{type:"button",class:"foldbtn","aria-expanded":"false",onclick:()=>openSection(p,!p.classList.contains("open"))});
    b.append(...h.childNodes);h.append(b);
  }
}
function openSection(p,open){p.classList.toggle("open",open);const b=p.querySelector(".foldbtn");if(b)b.setAttribute("aria-expanded",String(open))}
$("vb-gosetup").addEventListener("click",()=>setTimeout(()=>{openSection($("vblink"),true);$("vblink").scrollIntoView({block:"start"})},50));
function go(v){if(location.hash==="#"+v)route();else location.hash=v;window.scrollTo({top:0})}
window.addEventListener("hashchange",route);

// ================= glyphs =================
const GLYPHS={
 make:'<path d="M7 3h10M7 21h10M8.5 3v18M15.5 3v18M8.5 8h7M8.5 12h7M8.5 16h7"/>',
 build:'<path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14"/>',
 learn:'<circle cx="12" cy="12" r="8"/><path d="M5 9c4 1 9 5 11 10M8 5c3 3 6 9 6 15M13 4.2c3 3 5 7 6.8 9.8M4.3 14c3-.5 7 1 9 6"/>',
 wander:'<path d="M2 20 9 8l4 6 3-4 6 10z"/><path d="M7.4 10.7 9 12l1.6-1.4"/>',
 nest:'<path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/>',
 read:'<path d="M3 5.5h6.5A2.5 2.5 0 0 1 12 8v12a2 2 0 0 0-2-2H3z"/><path d="M21 5.5h-6.5A2.5 2.5 0 0 0 12 8v12a2 2 0 0 1 2-2h7z"/>',
 dream:'<path d="M12 3l2.5 5.5 6 .7-4.5 4.1 1.3 5.9L12 16.3 6.7 19.2 8 13.3 3.5 9.2l6-.7z"/>',
 play:'<rect x="4" y="4" width="16" height="16" rx="3.5"/><circle cx="9" cy="9" r=".9" fill="currentColor"/><circle cx="15" cy="15" r=".9" fill="currentColor"/><circle cx="15" cy="9" r=".9" fill="currentColor"/><circle cx="9" cy="15" r=".9" fill="currentColor"/>',
 keep:'<path d="M6 3h12v18l-6-4-6 4z"/>'
};
function glyph(cat){const sp=document.createElement("span");sp.style.display="inline-flex";sp.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+(GLYPHS[cat]||GLYPHS.dream)+'</svg>';return sp}
const reduceMotion=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;
function dealCard(){const cd=$("card");if(reduceMotion)return;cd.classList.remove("deal");void cd.offsetWidth;cd.classList.add("deal")}
let toastT;
function toast(t,undo){
  const e=$("toast"),hide=()=>e.classList.remove("show","has-undo");
  e.replaceChildren(unsaved?"Not saved. See the warning at the top.":t);
  if(undo)e.append(el("button",{type:"button",class:"undo",onclick:()=>{hide();undo()}},"Undo"));
  e.classList.add("show");e.classList.toggle("has-undo",!!undo);clearTimeout(toastT);toastT=setTimeout(hide,undo?8000:2600);
}
// Take one record out of a saved list, and offer to put it back where it was.
function removeItem(key,item,label,after){
  const at=state[key].indexOf(item);if(at<0)return;
  state[key].splice(at,1);save();after();
  toast(label,()=>{if(!state[key].some(x=>x===item||sameData(x,item)))state[key].splice(Math.min(at,state[key].length),0,item);save();after();toast("Back again.")});
}
function seg(id,opts,cur,onPick){$(id).replaceChildren(...opts.map(([v,l])=>el("button",{type:"button","aria-pressed":String(cur===v),onclick:()=>onPick(v)},l)))}

// ================= photos (kept on this device) =================
const photos=(()=>{
  let dbp=null;
  function open(){if(dbp)return dbp;dbp=new Promise((res,rej)=>{try{const r=indexedDB.open("wayfinder-photos",1);r.onupgradeneeded=()=>r.result.createObjectStore("p");r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}catch(e){rej(e)}});return dbp}
  const urls={};
  return {
    ok:typeof indexedDB!=="undefined",
    async put(id,blob){const d=await open();return new Promise((res,rej)=>{const tx=d.transaction("p","readwrite");tx.objectStore("p").put(blob,id);tx.oncomplete=res;tx.onerror=()=>rej(tx.error)})},
    async url(id){if(urls[id])return urls[id];try{const d=await open();const b=await new Promise((res,rej)=>{const q=d.transaction("p").objectStore("p").get(id);q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)});if(!b)return null;urls[id]=URL.createObjectURL(b);return urls[id]}catch(e){return null}},
    async del(id){try{const d=await open();d.transaction("p","readwrite").objectStore("p").delete(id)}catch(e){}},
    async blob(id){const d=await open();return new Promise((res,rej)=>{const q=d.transaction("p").objectStore("p").get(id);q.onsuccess=()=>res(q.result||null);q.onerror=()=>rej(q.error)})},
    async keys(){const d=await open();return new Promise((res,rej)=>{const q=d.transaction("p").objectStore("p").getAllKeys();q.onsuccess=()=>res(q.result.map(String));q.onerror=()=>rej(q.error)})}
  };
})();
async function shrinkPhoto(file,max=900,quality=0.78){
  const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=URL.createObjectURL(file)});
  const s=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));const c=document.createElement("canvas");
  c.width=Math.round(img.naturalWidth*s);c.height=Math.round(img.naturalHeight*s);c.getContext("2d").drawImage(img,0,0,c.width,c.height);
  URL.revokeObjectURL(img.src);
  return await new Promise(res=>c.toBlob(res,"image/jpeg",quality));
}
async function attachPhoto(entry,input){
  const f=input&&input.files&&input.files[0];if(!f||!photos.ok)return true;
  try{const b=await shrinkPhoto(f);const id="ph"+(entry.uid||entry.id);await photos.put(id,b);entry.photo=id;return true}
  catch(e){toast("Couldn't save that photo. Try another, or remove it to log without one.");return false}
}
function photoImg(id,alt){const img=el("img",{alt:alt||"",loading:"lazy"});photos.url(id).then(u=>{if(u)img.src=u;else img.remove()});return img}

