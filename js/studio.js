"use strict";
// ================= STUDIO =================
const STUDIO_MODES=[["spark","Design sparks"],["slate","Blank slate"],["remix","Remix"]];
function renderStudioMode(){
  seg("studionav",STUDIO_MODES,state.ui.studio,v=>{state.ui.studio=v;save();renderStudioMode();renderSparks()});
  $("sparkform").hidden=state.ui.studio!=="spark";$("slatebox").hidden=state.ui.studio!=="slate";$("remixform").hidden=state.ui.studio!=="remix";
  if(state.ui.studio==="slate"&&!$("slatetext").textContent)newSlate();
  if(state.ui.studio==="remix")renderRemixSources();
  $("s-prompts").replaceChildren(...EDITIONS[season()].prompts.map(p=>el("button",{class:"pillbtn",type:"button",onclick:()=>{$("s-theme").value=p}},p)));
}
const MOTIFS={
  default:["a single pine","a ridgeline with a small moon","a coffee cup with steam lines","a mushroom cluster","a fern frond","a compass rose","a crescent moon and three stars","a paper boat on a wave"],
  winter:["a snowflake made of pine needles","a sprig of cedar with a ribbon","a mitten","a cabin with smoke curling up"],
  lake:["a paddleboard on still water","rippled water lines","a dock reaching into a lake","a loon"],
  larch:["a golden larch branch","a larch cone","a hillside of larches in gold and green"],
  morning:["a sunrise over hills","a mug and a sun","5:00 in a clean font"],
  bird:["a chickadee on a twig","a heron standing in reeds","a flock of swallows"],
  flower:["arrowleaf balsamroot","a lupine spike","a sprig of sagebrush"]
};
const SEASON_PAL={
  winter:[[["Frost","#DCE4EA"],["Cabin red","#8E3B2E"],["Spruce","#2F4A3E"]],[["Woodsmoke","#7A7470"],["Wool cream","#EDE6D6"],["Night blue","#22304A"]]],
  spring:[[["Balsamroot","#E3B33A"],["New leaf","#8DB255"],["Spring sky","#9CC3DA"]],[["Lupine","#7C6BB0"],["Sage","#8EA37E"],["Rain","#B7C2C6"]]],
  summer:[[["Lake blue","#2E6C7D"],["Midday sun","#F2B544"],["Pine","#2F4A33"]],[["Huckleberry","#4A3A6B"],["Dock wood","#9C7A55"],["Glassy water","#7FB3C0"]]],
  autumn:[[["Larch gold","#C9962B"],["Rust","#A8502F"],["Bark","#6B4A33"]],[["Apple red","#B23A30"],["Harvest moon","#E9C77A"],["Long shadow","#3E3A4A"]]]
};
const EDITION_DOT={winter:"#CFE0F0",spring:"#BFE3A0",summer:"#8FD3E0",autumn:"#F0B54A"};
const PALETTES=[[["Larch gold","#C9962B"],["Forest","#2F4A33"],["Bark","#6B4A33"]],[["Lake blue","#2E6C7D"],["Granite","#7D8582"],["Snow","#F3F1EA"]],[["Sage","#8EA37E"],["Rust","#A8502F"],["Cream","#EDE3CC"]],[["Dusk plum","#5A3F5E"],["Moon","#E9E2C8"],["Night","#1F2838"]],[["Balsamroot","#E3B33A"],["Sagebrush","#9AA68C"],["Basalt","#3A3A38"]]];
const PLACES_ON={
  machine:{me:["the left chest of a sweatshirt","a canvas tote","a cap front"],home:["a flour-sack tea towel","a throw pillow cover","a framed hoop"],gift:["a set of cloth napkins","a felt ornament","a zip pouch"]},
  hand:{me:["a denim jacket pocket","a 6-inch hoop to hang","a tote corner"],home:["a pillowcase hem","a hoop for the hallway","a linen napkin"],gift:["a hoop with a name and date","a bookmark","a small sachet"]},
  adh:{me:["your coffee tumbler","a water bottle","a laptop lid"],home:["a pantry jar set","a mirror corner","a wooden sign"],gift:["a mason jar","a glass candle holder","a ceramic mug"]},
  htv:{me:["a crewneck sweatshirt","a canvas tote","a beanie cuff"],home:["a pillow cover","an apron","a tea towel"],gift:["a kid's tee","a shopping bag","a hoodie sleeve"]},
  draw:{me:["a sketchbook page","a card for your desk","the inside cover of your notebook"],home:["a small frame on a shelf","the fridge","a bookmark"],gift:["a folded card","a gift tag","a small framed print"]},
  web:{me:["a one-page site just for you","a browser start page","a tiny app on your phone"],home:["a page for the family hub","a screen on the kitchen tablet","a little kiosk page"],gift:["a page made for someone you love","an animated card","a playlist page"]}
};
function localSparks(theme,medium,forWho){
  const t=(theme||"").toLowerCase();let pool=MOTIFS.default.slice();
  for(const k in MOTIFS){if(k!=="default"&&(t.includes(k)||(k==="winter"&&/(snow|cold|frost|cabin|wool|december|holiday)/.test(t))||(k==="lake"&&/(water|paddle|chelan|dock|lake)/.test(t))||(k==="morning"&&/(coffee|sunrise|morning|early)/.test(t))||(k==="flower"&&/(spring|bloom|wild|balsam|green)/.test(t))||(k==="larch"&&/(larch|gold|autumn|fall)/.test(t))))pool=MOTIFS[k].concat(pool)}
  const places=PLACES_ON[medium][forWho];const h=hash(t+medium+forWho+Date.now());
  const sizes={machine:["3 x 3 in","4 x 4 in","2.5 in wide"],hand:["4 in hoop","5 in hoop","3 in wide"],adh:["2.5 in tall","4 in wide","3 x 3 in"],htv:["3.5 in left chest","10 in wide center","2 in sleeve"],draw:["a 5 x 7 page","a 4 x 6 card","a 2 x 7 strip"],web:["one screen","a phone-sized page","a small widget"]}[medium];
  return [0,1,2].map(k=>{const sp=SEASON_PAL[season()],m=pool[(h+k*3)%pool.length],pal=k<2?sp[(h+k)%sp.length]:PALETTES[(h+k)%PALETTES.length],on=places[k%places.length],size=sizes[k%3];
    const steps=medium==="web"?["Sketch the layout on paper first","Build "+m+" with HTML and CSS, using the palette below","Add one small animation or interaction","Open it on your phone and enjoy it"]
      :medium==="draw"?["Look up a few photos of "+m+" for reference","Draw it lightly in pencil at "+size,"Add color or ink only where it matters","Stop before it feels finished"]
      :medium==="adh"||medium==="htv"?["Sketch or find a simple silhouette of "+m,"Size it to "+size+(medium==="htv"?" and mirror it":""),"Cut, weed, and apply to "+on]:["Find or build a simple design of "+m,"Size it to "+size,"Stitch it on "+on];
    return {name:(theme?theme.replace(/^\w/,c=>c.toUpperCase())+": ":"")+m,motif:m,size,on,colors:pal.map(([n,x])=>({name:n,hex:x})),steps,
      tip:medium==="draw"?"Wobbly lines have character. It doesn't need to be good.":medium==="web"?"Start ugly and make it pretty last.":"Keep it to two or three colors so it reads from across the room."}});
}
function cleanSpark(x){
  if(!x||typeof x!=="object")return null;const s=v=>typeof v==="string"?v.slice(0,160):"";
  const colors=Array.isArray(x.colors)?x.colors.slice(0,4).map(c=>({name:s(c&&c.name).slice(0,30),hex:/^#[0-9a-fA-F]{6}$/.test(c&&c.hex)?c.hex:"#888888"})):[];
  const steps=Array.isArray(x.steps)?x.steps.slice(0,5).map(s).filter(Boolean):[];
  if(!s(x.name))return null;return {name:s(x.name).slice(0,80),motif:s(x.motif),size:s(x.size).slice(0,40),on:s(x.on).slice(0,80),colors,steps,tip:s(x.tip)};
}
async function runSparks(e){
  e.preventDefault();
  const theme=$("s-theme").value.trim(),medium=$("s-medium").value,forWho=$("s-for").value;
  const btn=$("s-go"),st=$("s-status");
  if(!sampleFn){state.sparks={kind:"spark",medium,theme,list:localSparks(theme,medium,forWho)};save();renderSparks();return}
  btn.disabled=true;st.textContent="Thinking up three ideas…";
  if(sparkCtl)sparkCtl.abort();sparkCtl=new AbortController();
  const shelf=[...owned()].map(supplyName).join(", ");
  const prompt=`You help someone in Chelan County, Washington who loves the outdoors, hiking, paddleboarding, reading and quiet mornings with coffee. Don't assume artistic skill: keep ideas beginner-friendly and forgiving. They mostly make things for themselves and their home.
Suggest exactly 3 distinct, specific project ideas.
Theme or mood: ${theme||"surprise me, something for "+season()}
Season: ${EDITIONS[season()].name} (${EDITIONS[season()].line}). Lean the colors toward this season.
Made with: ${MEDIUM[medium].label}
For: ${forWho==="me"?"themselves":forWho==="home"?"their house":"a gift"}
Supplies on hand: ${shelf}
Only suggest things doable with those supplies and ordinary household items, in one afternoon.${medium==="web"?" For a website or app, keep it to plain HTML/CSS/JS, playful and personal, never work-related.":""}
Reply with JSON only: an array of 3 objects with keys "name","motif","size","on","colors" (2-4 {"name","hex"} with #RRGGBB),"steps" (3-4 short),"tip".`;
  try{
    const out=await sampleFn.json(prompt,{modelTier:"quick",signal:sparkCtl.signal,cache:false});
    const list=(Array.isArray(out)?out:(out&&out.ideas)||[]).map(cleanSpark).filter(Boolean).slice(0,3);
    if(!list.length)throw {code:"empty"};
    state.sparks={kind:"spark",medium,theme,list};st.textContent="";
  }catch(err){
    if(err&&err.code==="aborted")return;
    state.sparks={kind:"spark",medium,theme,list:localSparks(theme,medium,forWho)};
    st.textContent=err&&err.code==="not_granted"?"Using built-in ideas. Allow \"Ask Claude\" in the page's permissions for fresher ones.":"Built-in ideas this time.";
  }finally{btn.disabled=false}
  save();renderSparks();
}
function ideaFrom(sp,medium,cat){
  const m=MEDIUM[medium]||{needs:[],mins:45,cat:cat||"play"};
  return {id:uid("s"),custom:true,spark:true,once:true,cat:cat||m.cat,t:sp.name,mins:m.mins,where:"home",needs:m.needs.slice(),
    why:[sp.motif&&("The idea: "+sp.motif+"."),sp.on&&("Goes on "+sp.on+"."),sp.size&&("About "+sp.size+".")].filter(Boolean).join(" ")||sp.why||"",
    steps:sp.steps&&sp.steps.length?sp.steps:["Make it"],pair:sp.tip||""};
}
function doToday(idea){if(!mayReplaceStarted(idea.id))return;state.current=null;pruneOnce();state.custom.push(idea);const missing=idea.needs.filter(n=>!owned().has(n));setCurrent(idea.id);if(missing.length)toast("Heads up: needs "+missing.map(supplyName).join(", "))}
function saveVault(item){state.vault.unshift(Object.assign({id:uid("v"),date:today()},item));save();renderVault();toast("Saved to the vault.")}
function renderSparks(){
  const box=$("sparks");const sp=state.sparks&&state.sparks.list;
  const mode=state.ui.studio;
  if(mode==="slate"||!sp||!sp.length||(state.sparks.kind||"spark")!==mode){box.replaceChildren(mode==="spark"?el("p",{class:"sub"},"Type a word, or tap a seasonal prompt, then pick a medium. Tap \"Do this today\" on the one you like and it becomes today's card."):mode==="remix"?el("p",{class:"sub"},"Pick something from your Trail Log or describe anything you've made, and get three ways to turn it into something new."):"");return}
  const medium=state.sparks.medium;
  box.replaceChildren(...sp.map(x=>el("article",{class:"spark"},
    el("h3",null,x.name),
    el("dl",{class:"meta"},x.motif?[el("dt",null,"Idea"),el("dd",null,x.motif)]:null,x.on?[el("dt",null,"Goes on"),el("dd",null,x.on)]:null,x.size?[el("dt",null,"Size"),el("dd",null,x.size)]:null),
    x.colors&&x.colors.length?el("div",{class:"swatches"},x.colors.map(c=>{const i=el("i");i.style.background=c.hex;return el("span",{class:"sw"},i,c.name)})):null,
    x.steps&&x.steps.length?el("ol",null,x.steps.map(s=>el("li",null,s))):null,
    x.tip?el("p",{class:"sub",style:"font-style:italic"},x.tip):null,
    el("div",{style:"display:flex;gap:8px;flex-wrap:wrap"},
      el("button",{class:"btn primary small",type:"button",onclick:()=>doToday(ideaFrom(x,medium,state.sparks.kind==="remix"?state.sparks.cat:null))},"Do this today"),
      el("button",{class:"btn small",type:"button",onclick:e=>{saveVault({kind:"idea",title:x.name,spark:x,medium,cat:state.sparks.kind==="remix"?state.sparks.cat:null});e.currentTarget.textContent="Saved";e.currentTarget.disabled=true}},"Save to vault")))));
}
// Blank slate
const SLATE_MEDIA=[["sketch","a pencil and paper"],["pens","whatever pens you can find"],["hoop","a hoop and any floss"],["emb","the embroidery machine and one scrap"],["vinyl","vinyl scraps"],["laptop","a blank web page"],["phone","your phone camera"],["paper","one sheet of paper and scissors"],["watercolor","one color of watercolor"],["clay","a lump of clay"],["yarn","yarn and needles"]];
const SLATE_RULES=["using only two colors","in exactly twenty minutes","using only circles","without lifting your pen","inspired by the view out the nearest window","that's on purpose a little ugly","that you'd never show anyone","about the sound of where you are right now","based on the last thing you ate","in the smallest size you can manage","using your non-dominant hand","that looks like how today feels","from the shapes in one leaf","that includes one thing from outside"];
function newSlate(){const shelf=owned();const media=SLATE_MEDIA.filter(([k])=>shelf.has(k));const m=media.length?media[Math.floor(Math.random()*media.length)]:["","whatever you have"];
  let a=SLATE_RULES[Math.floor(Math.random()*SLATE_RULES.length)],b;do{b=SLATE_RULES[Math.floor(Math.random()*SLATE_RULES.length)]}while(b===a);
  state.slate={media:m[0],text:"With "+m[1]+", make something "+a+", "+b+"."};$("slatetext").textContent=state.slate.text}
function slateIdea(){const s=state.slate||{};return {id:uid("bs"),custom:true,spark:true,once:true,cat:"play",t:"Blank slate: "+(s.text||"make anything").replace(/^With /,"").replace(/\.$/,""),mins:30,where:"home",needs:s.media?[s.media]:[],why:"A nudge, not a project. It doesn't need to be good and it doesn't need to be finished.",steps:[s.text||"Make anything","Set a timer if it helps","Stop whenever you like"],pair:"no expectations"}}
// Remix
const REMIX_LENSES=[
  ["Same design, new medium",(s)=>["Take the core of \""+s+"\"","Make it in a medium you didn't use the first time: thread, vinyl, paper, code or paint","Keep the colors the same so it feels related"]],
  ["Shrink it way down",(s)=>["Make \""+s+"\" tiny: a patch, a sticker, a bookmark, a favicon","Simplify until only the essence is left","Make three in a row"]],
  ["Opposite colors",(s)=>["Redo \""+s+"\" in a palette you'd never pick","Try night colors if it was daytime, or the reverse","Put both side by side"]],
  ["Make it a set of three",(s)=>["Turn \""+s+"\" into a series: three seasons, three times of day, three moods","Keep size and style matching","Display them together"]],
  ["Make it ridiculous",(s)=>["Exaggerate everything about \""+s+"\"","Add one detail that makes you laugh","Keep it or give it away"]],
  ["Hand it to the outdoors",(s)=>["Take \""+s+"\" outside as inspiration: what would it look like as a trail sign, a camp mug, a pack patch?","Make the outdoor version","Use it on your next wander"]]
];
function renderRemixSources(){
  const sel=$("rx-src");const made=state.journal.filter(j=>["make","build","play","learn"].includes(j.cat)).slice(0,30);
  const prev=sel.value;sel.replaceChildren(el("option",{value:""},made.length?"Something from your Trail Log…":"Nothing logged yet, describe it below"),...made.map(j=>el("option",{value:j.uid||j.id},j.t+" ("+new Date(j.date+"T12:00").toLocaleDateString([], {month:"short",day:"numeric"})+")")));
  if(prev)sel.value=prev;
}
async function runRemix(e){
  e.preventDefault();
  const srcId=$("rx-src").value,other=$("rx-other").value.trim();
  const ent=state.journal.find(j=>(j.uid||j.id)===srcId);
  const src=other||(ent&&ent.t);if(!src){$("rx-status").textContent="Pick something or describe it first.";return}
  const cat=ent&&CATS[ent.cat]?ent.cat:"make";
  $("rx-status").textContent=sampleFn?"Remixing…":"";$("rx-go").disabled=true;
  let list=null;
  if(sampleFn){try{const o=await sampleFn.json(`Someone made: "${src}". Suggest 3 playful remixes they could make in one afternoon, beginner-friendly, using supplies they have: ${[...owned()].map(supplyName).join(", ")}. Reply JSON only: array of 3 {"name","motif" (one sentence describing the remix),"steps" (3 short steps),"tip"}.`,{modelTier:"quick",cache:false});
    list=(Array.isArray(o)?o:[]).map(cleanSpark).filter(Boolean).slice(0,3)}catch(err){}}
  if(!list||!list.length){const h=hash(src+Date.now());list=[0,1,2].map(k=>{const L=REMIX_LENSES[(h+k*2)%REMIX_LENSES.length];return {name:L[0]+": "+src,motif:"",size:"",on:"",colors:[],steps:L[1](src),tip:"It's a remix. It doesn't have to beat the original."}})}
  state.sparks={kind:"remix",medium:"",cat,list};$("rx-status").textContent="";$("rx-go").disabled=false;save();renderSparks();
}
function renderVault(){
  $("vaultCount").textContent=state.vault.length?state.vault.length+" kept":"";
  const box=$("vault");
  if(!state.vault.length){box.replaceChildren(el("p",{class:"sub"},"Empty for now. Save ideas from sparks, slates and remixes, or jot anything that inspires you."));return}
  box.replaceChildren(...state.vault.map(v=>{
    const isLink=/^https:\/\/\S+$/.test(v.text||"");
    return el("div",{class:"row-card"},el("div",null,
        el("div",{class:"need"},v.title||(isLink?el("a",{href:v.text,target:"_blank",rel:"noopener"},v.text):v.text)),
        el("div",{class:"unl"},(v.kind==="idea"?"Saved idea":v.kind==="slate"?"Blank slate":"Note")+" · "+new Date(v.date+"T12:00").toLocaleDateString([], {month:"short",day:"numeric"}))),
      el("div",{style:"display:flex;gap:6px;flex-wrap:wrap"},
        v.kind==="idea"?el("button",{class:"btn small primary",type:"button",onclick:()=>doToday(ideaFrom(v.spark,v.medium,v.cat))},"Do this today"):null,
        v.kind==="slate"?el("button",{class:"btn small primary",type:"button",onclick:()=>{state.slate=v.slate;doToday(slateIdea())}},"Do this today"):null,
        el("button",{class:"btn small",type:"button",onclick:()=>{state.vault=state.vault.filter(x=>x.id!==v.id);save();renderVault()}},"Remove")));
  }));
}
function renderSettings(){
  const q=$("setSearch").value.trim().toLowerCase();
  $("setCount").textContent=state.settings.length?"· "+state.settings.length+" saved":"";
  const list=state.settings.filter(s=>!q||[s.mat,s.type,s.on,s.notes].join(" ").toLowerCase().includes(q));
  const box=$("settingsList");
  if(!state.settings.length){box.replaceChildren(el("p",{class:"sub"},"Nothing saved yet. Next time a cut or press comes out right, save it here."));return}
  if(!list.length){box.replaceChildren(el("p",{class:"sub"},"No saved settings match \""+q+"\"."));return}
  const resLabel={good:"Worked",ok:"Tweak",bad:"Failed"};
  box.replaceChildren(...list.map(s=>{const kv=[["Cut",s.cut],["Pressure",s.pres],["Passes",s.pass],["Heat",s.temp?s.temp+"°F":""],["Time",s.time?s.time+"s":""],["Peel",s.peel]].filter(x=>x[1]);
    return el("div",{class:"setting"},el("div",{class:"top"},el("span",{class:"name"},s.mat),el("span",{class:"pill "+s.res},resLabel[s.res]||"")),
      el("div",{class:"mono"},s.type+(s.on?" · on "+s.on:"")),kv.length?el("div",{class:"kv"},kv.map(([k,v])=>el("span",null,el("b",null,k),v))):null,
      s.notes?el("div",{class:"sub"},s.notes):null,
      el("div",null,el("button",{class:"btn small",type:"button",onclick:()=>{state.settings=state.settings.filter(x=>x.id!==s.id);save();renderSettings();renderCard()}},"Delete")))}));
}

