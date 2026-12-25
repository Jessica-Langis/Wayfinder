"use strict";
// ================= vision board (your own Google Drive, through vision_gas_script.gs) =================
// The script link and sign-in session live under their own key, never in state, so they stay out of backups.
const VBL="wayfinder.visionlink",VBC="wayfinder.vision";
const VB_STATUS=[["idea","Idea"],["planned","Planned"],["done","Done"]];
const VB_IDEAS=["Living room","Kitchen","Bedroom","Bathroom","Outside","Goals"];
const VB_URL_RE=/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/;
const vb={boards:[],pins:[],board:null,filter:"all",edit:null,loaded:false,loading:false,at:0,err:"",pending:[],confirmDel:null};
try{const c=JSON.parse(localStorage.getItem(VBC)||"null");if(c){vb.boards=c.boards||[];vb.pins=c.pins||[];vb.board=c.board||null}}catch(e){}
function vbLink(){try{return JSON.parse(localStorage.getItem(VBL)||"null")||{}}catch(e){return {}}}
function vbSetLink(l){try{if(l&&l.url)localStorage.setItem(VBL,JSON.stringify(l));else localStorage.removeItem(VBL)}catch(e){}}
function vbOn(){const l=vbLink();return !!(l.url&&l.session)}
function vbDropSession(){const l=vbLink();if(l.url)vbSetLink({url:l.url,clientId:l.clientId});}
{const l=vbLink();if(l.key)vbSetLink({url:l.url})} // sign-in replaced the old passphrase
function vbStore(){try{localStorage.setItem(VBC,JSON.stringify({boards:vb.boards,pins:vb.pins,board:vb.board}))}catch(e){}}
function vbBoards(){return [...vb.boards].sort((a,b)=>a.order-b.order||String(a.created).localeCompare(String(b.created)))}
function vbBoardPins(id){return vb.pins.filter(p=>p.board===id).sort((a,b)=>a.order-b.order)}
function vbPickBoard(){const bs=vbBoards();if(!bs.some(b=>b.id===vb.board))vb.board=bs.length?bs[0].id:null}
function vbErrText(e){const m=String(e&&e.message||e);
  if(m==="offline")return "Couldn't reach Google. Check your connection and try again.";
  if(m==="signed out")return "You're signed out. Sign in again in Basecamp → Vision board.";
  if(m.startsWith("not allowed"))return "That Google account"+(m.slice(13)?" ("+m.slice(13)+")":"")+" isn't on the script's ALLOWED_EMAILS list.";
  if(m==="wrong app")return "That sign-in was made for a different app. Check CLIENT_ID in the script's Script Properties matches the sign-in client.";
  if(m==="sign-in not valid"||m==="no sign-in")return "Google couldn't confirm that sign-in. Try again.";
  if(m==="bad reply")return "The script answered with something unexpected. Check it's deployed as a Web app with access set to Anyone.";
  if(/not set up/.test(m))return "The script isn't set up yet: "+m.replace(/^script not set up: /,"")+".";
  if(/no sheet/.test(m))return "The script can't find its sheet. Open it from the sheet (Extensions → Apps Script) or add SHEET_ID.";
  return "Something went wrong: "+m}
async function vbCall(action,data,link){
  const l=link||vbLink(),open=action==="config"||action==="signin";
  if(!l.url||(!open&&!l.session))throw new Error("signed out");
  let r;try{r=await fetch(l.url,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify(Object.assign({},data||{},{session:open?undefined:l.session,action}))})}catch(e){throw new Error("offline")}
  let j;try{j=await r.json()}catch(e){throw new Error("bad reply")}
  if(!j||!j.ok){
    if(j&&j.error==="signed out"&&!link){vbDropSession();vb.loaded=false;setTimeout(()=>{renderVision();renderVbLink()},0)}
    throw new Error(j&&j.error||"failed");
  }
  if(Array.isArray(j.boards)){vb.boards=j.boards;vb.pins=Array.isArray(j.pins)?j.pins:[];vb.loaded=true;vb.at=Date.now();vb.err="";vbPickBoard();vbStore()}
  return j;
}
function vbMsg(t){const m=$("vb-msg");if(m)m.textContent=t||""}
function vbLoad(){
  if(!vbOn()||vb.loading)return;vb.loading=true;vbMsg(vb.loaded?"":"Loading your boards…");
  vbCall("list").catch(e=>{vb.err=vbErrText(e)}).finally(()=>{vb.loading=false;renderVision()});
}
function vbFreshen(){if(vbOn()&&Date.now()-vb.at>60000)vbLoad()}

// Pictures are fetched through the script (they stay private in Drive) a few at a time, then kept on this device.
const vbImgQ=new Map();let vbImgT=null;
function vbFetchImg(id){
  if(vbImgQ.has(id))return vbImgQ.get(id).p;
  let res;const p=new Promise(r=>res=r);vbImgQ.set(id,{p,res,sent:false});
  clearTimeout(vbImgT);vbImgT=setTimeout(vbFlushImgs,30);return p;
}
async function vbFlushImgs(){
  const waiting=[...vbImgQ.entries()].filter(([,v])=>!v.sent);waiting.forEach(([,v])=>v.sent=true);
  for(let i=0;i<waiting.length;i+=4){
    const chunk=waiting.slice(i,i+4);let imgs={};
    try{imgs=(await vbCall("images",{fileIds:chunk.map(([id])=>id)})).images||{}}catch(e){}
    for(const [id,v] of chunk){
      let url=null;const g=imgs[id];
      if(g&&g.data){try{const b=await (await fetch("data:"+g.mime+";base64,"+g.data)).blob();url=vbKeep(id,b)}catch(e){}}
      vbImgQ.delete(id);v.res(url);
    }
  }
}
// The on-device copy is only a speed-up: if this browser's storage is slow or stuck
// (some private modes), go to Drive instead of waiting on it.
const vbMem={};
function vbCached(id){if(vbMem[id])return Promise.resolve(vbMem[id]);return Promise.race([photos.url("vb:"+id).catch(()=>null),new Promise(r=>setTimeout(()=>r(null),1500))])}
function vbKeep(id,blob){vbMem[id]=URL.createObjectURL(blob);try{photos.put("vb:"+id,blob).catch(()=>{})}catch(e){}return vbMem[id]}
function vbImg(fileId,alt){
  const img=el("img",{alt:alt||"Vision board picture",loading:"lazy",decoding:"async"});
  vbCached(fileId).then(u=>u||vbFetchImg(fileId)).then(u=>{if(u)img.src=u;else img.alt="Picture couldn't load"});
  return img;
}
function blobB64(b){return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result).split(",")[1]);r.onerror=()=>rej(r.error);r.readAsDataURL(b)})}
function safeLink(u){u=String(u||"").trim();return /^https?:\/\//i.test(u)?u:""}
function linkHost(u){try{return new URL(u).hostname.replace(/^www\./,"")}catch(e){return "Link"}}

async function vbSavePin(pin,file){
  let blob=null,image=null;
  if(file){
    try{blob=await shrinkPhoto(file,1600,0.82);image={mime:"image/jpeg",data:await blobB64(blob)}}
    catch(e){toast("That picture couldn't be read. Try a JPG or PNG.");return false}
  }
  try{
    await vbCall("savePin",{pin,image});
    const np=vb.pins.find(p=>p.id===pin.id);
    if(blob&&np&&np.fileId)vbKeep(np.fileId,blob);
    return true;
  }catch(e){toast(vbErrText(e));return false}
}
async function vbReorder(id,dir){
  const list=vbBoardPins(vb.board),i=list.findIndex(p=>p.id===id),j=i+dir;
  if(i<0||j<0||j>=list.length)return;
  [list[i],list[j]]=[list[j],list[i]];list.forEach((p,k)=>p.order=k);
  vbStore();renderVision();
  try{await vbCall("reorder",{items:list.map(p=>({id:p.id,order:p.order}))})}catch(e){toast(vbErrText(e))}
  renderVision();
}
async function vbDeletePin(p){
  if(vb.confirmDel!==p.id){vb.confirmDel=p.id;renderVision();return}
  vb.confirmDel=null;vb.edit=null;vb.pins=vb.pins.filter(x=>x.id!==p.id);renderVision();
  try{await vbCall("deletePin",{id:p.id});if(p.fileId)photos.del("vb:"+p.fileId);toast("Removed. The picture is in your Drive trash for 30 days.")}
  catch(e){toast(vbErrText(e));vbLoad()}
  renderVision();
}

function vbEditForm(p){
  if(vb.editNode&&vb.editNode.id===p.id&&vb.editNode.board===vb.board)return vb.editNode.node;
  const cap=el("input",{type:"text",maxlength:"120",value:p.caption||"","aria-label":"Caption"});
  const note=el("textarea",{maxlength:"2000","aria-label":"Notes"});note.value=p.note||"";
  const link=el("input",{type:"url",maxlength:"500",value:p.link||"",placeholder:"https://","aria-label":"Where you found it"});
  const st=el("select",{"aria-label":"Status"},VB_STATUS.map(([v,l])=>el("option",{value:v,selected:p.status===v?"selected":null},l)));
  const bd=el("select",{"aria-label":"Board"},vbBoards().map(b=>el("option",{value:b.id,selected:b.id===p.board?"selected":null},b.name)));
  const file=el("input",{type:"file",accept:"image/*"});
  const list=vbBoardPins(vb.board),idx=list.findIndex(x=>x.id===p.id);
  const save=el("button",{type:"submit",class:"btn primary"},"Save");
  const form=el("form",{class:"vbedit",onsubmit:async e=>{
    e.preventDefault();
    const f=file.files&&file.files[0];
    if(!cap.value.trim()&&!p.fileId&&!f){toast("Add a caption or a picture.");return}
    save.disabled=true;save.textContent=f?"Uploading…":"Saving…";
    const ok=await vbSavePin({id:p.id,board:bd.value,caption:cap.value.trim(),note:note.value.trim(),link:safeLink(link.value),status:st.value},f);
    if(ok){if(bd.value!==vb.board)toast("Moved to "+(vb.boards.find(b=>b.id===bd.value)||{}).name+".");vb.edit=null;vb.editNode=null}
    else{save.disabled=false;save.textContent="Save"}
    renderVision();
  }},
    el("label",{class:"f"},"Caption",cap),
    el("label",{class:"f"},"Notes",note),
    el("div",{class:"grid2"},el("label",{class:"f"},"Where you found it",link),el("label",{class:"f"},"Status",st)),
    el("div",{class:"grid2"},el("label",{class:"f"},"Board",bd),el("label",{class:"f"},p.fileId?"Replace picture":"Add a picture",file)),
    el("div",{class:"vbrow"},save,
      el("button",{type:"button",class:"btn small",disabled:idx<=0?"disabled":null,onclick:()=>vbReorder(p.id,-1)},"Move earlier"),
      el("button",{type:"button",class:"btn small",disabled:idx<0||idx>=list.length-1?"disabled":null,onclick:()=>vbReorder(p.id,1)},"Move later"),
      el("span",{style:"flex:1"}),
      el("button",{type:"button",class:"btn small danger",onclick:e=>{e.currentTarget.textContent="Tap again to delete";vbDeletePin(p)}},vb.confirmDel===p.id?"Tap again to delete":"Delete")));
  vb.editNode={id:p.id,board:vb.board,node:form};
  return form;
}
function vbPinCard(p){
  const editing=vb.edit===p.id,label=(VB_STATUS.find(s=>s[0]===p.status)||VB_STATUS[0])[1];
  const toggle=()=>{vb.editNode=null;vb.edit=editing?null:p.id;vb.confirmDel=null;renderVision()};
  const card=el("article",{class:"vbpin"+(editing?" editing":"")+(p.fileId?"":" noimg"),"data-s":p.status||"idea"});
  if(p.fileId)card.append(el("button",{type:"button",class:"vbph","aria-label":(editing?"Close ":"Edit ")+(p.caption||"picture"),onclick:toggle},vbImg(p.fileId,p.caption)));
  const link=safeLink(p.link);
  card.append(el("div",{class:"vbcap"},
    p.caption?el("strong",null,p.caption):null,
    p.note&&!editing?el("p",null,p.note):null,
    el("div",{class:"vbmeta"},el("span",{class:"vbst"},label),
      link?el("a",{href:link,target:"_blank",rel:"noopener noreferrer"},linkHost(link)):null,
      el("button",{type:"button",class:"btn small",onclick:toggle},editing?"Close":"Edit"))));
  if(editing)card.append(vbEditForm(p));
  return card;
}
function renderVision(){
  const on=vbOn();$("vb-setup").hidden=on;$("vb-main").hidden=!on;
  if(!on){
    const linked=!!vbLink().url;$("vb-count").textContent="";
    $("vb-gosetup").textContent=linked?"Sign in in Basecamp":"Connect it in Basecamp";
    $("vb-setuptext").textContent=linked?"You're signed out of your vision board on this device. Sign in with an approved Google account to see it.":"Collect pictures and notes for what you're dreaming up: a room you want to redo, a project, a goal. They're saved to a folder in your own Google Drive, so your phone and computer see the same board.";
    return;
  }
  if(!vb.loaded&&!vb.loading&&!vb.err)vbLoad();
  vbPickBoard();
  const boards=vbBoards(),board=boards.find(b=>b.id===vb.board);
  const nHere=board?vbBoardPins(board.id).length:0;
  $("vb-count").textContent=nHere?nHere+(nHere===1?" pin":" pins"):"";
  $("vb-boards").replaceChildren(...boards.map(b=>el("button",{type:"button","aria-pressed":String(b.id===vb.board),onclick:()=>{vb.board=b.id;vb.edit=null;vb.confirmDel=null;vbStore();renderVision()}},b.name)));
  $("vb-boards").hidden=!boards.length;
  const showForm=!boards.length&&vb.loaded||$("vb-boardform").dataset.open==="1";
  $("vb-boardform").hidden=!showForm;
  $("vb-boardideas").replaceChildren(...(!boards.length?VB_IDEAS:[]).map(n=>el("button",{type:"button",class:"tog",onclick:()=>{$("vb-boardname").value=n;$("vb-boardname").focus()}},n)));
  $("vb-boardarea").hidden=!board;
  vbMsg(vb.err||(vb.loading&&!vb.loaded?"Loading your boards…":!boards.length&&vb.loaded?"Start with a board, one for each room or goal.":""));
  if(!board)return;
  seg("vb-filter",[["all","All"],...VB_STATUS],vb.filter,v=>{vb.filter=v;renderVision()});
  const all=vbBoardPins(board.id),shown=all.filter(p=>vb.filter==="all"||p.status===vb.filter);
  const grid=$("vb-grid");
  const pending=vb.pending.filter(x=>x.board===board.id).map(x=>el("article",{class:"vbpin uploading"},
    x.url?el("div",{class:"vbph"},el("img",{src:x.url,alt:""})):null,el("div",{class:"vbcap"},el("strong",null,x.caption||"Uploading…"),el("span",{class:"thinking"},"Saving to Drive…"))));
  grid.replaceChildren(...pending,...shown.map(vbPinCard));
  if(!all.length&&!pending.length)grid.append(el("p",{class:"sub",style:"grid-column:1/-1"},"Nothing pinned here yet. Add a picture you love, a screenshot, or just a note."));
  else if(!shown.length&&!pending.length)grid.append(el("p",{class:"sub",style:"grid-column:1/-1"},"No pins marked "+(VB_STATUS.find(s=>s[0]===vb.filter)||["",""])[1]+" on this board."));
  if(document.activeElement!==$("vb-rename"))$("vb-rename").value=board.name;
  $("vb-delboard").textContent=vb.confirmDel===board.id?"Tap again to delete":"Delete this board";
  $("vb-delnote").textContent=vb.confirmDel===board.id?(all.length?"This deletes "+all.length+(all.length===1?" pin":" pins")+" too. Pictures go to your Drive trash, where you can get them back for 30 days.":"The board is empty."):"";
}
// Google's sign-in button is only loaded when it's needed, never on a normal visit.
let gsiP=null,gsiFor=null;
function loadGsi(){
  if(window.google&&google.accounts&&google.accounts.id)return Promise.resolve();
  if(gsiP)return gsiP;
  gsiP=new Promise((res,rej)=>{const s=document.createElement("script");s.src="https://accounts.google.com/gsi/client";s.async=true;
    s.onload=()=>res();s.onerror=()=>{gsiP=null;rej(new Error("offline"))};document.head.append(s)});
  return gsiP;
}
function vbSignInOk(){return location.protocol==="https:"||location.hostname==="localhost"||location.hostname==="127.0.0.1"}
async function vbShowSignIn(){
  const l=vbLink(),box=$("vb-gsi"),st=$("vb-linkstatus");
  if(!l.url||!l.clientId||vbOn()){box.hidden=true;return}
  box.hidden=false;
  if(!vbSignInOk()){box.replaceChildren();st.textContent="Google sign-in only works from Wayfinder's web address (or localhost), not from a file opened on this computer.";return}
  if(gsiFor===l.clientId&&box.childElementCount)return;
  try{await loadGsi()}catch(e){st.textContent="Couldn't load Google sign-in. Check your connection.";return}
  gsiFor=l.clientId;box.replaceChildren();
  google.accounts.id.initialize({client_id:l.clientId,callback:vbOnCredential,auto_select:false,cancel_on_tap_outside:true});
  google.accounts.id.renderButton(box,{theme:"outline",size:"large",text:"signin_with",shape:"pill"});
  st.textContent="Sign in with a Google account on the script's approved list. If the button says this site isn't allowed, add "+location.origin+" to the sign-in client's Authorized JavaScript origins.";
}
async function vbOnCredential(resp){
  const st=$("vb-linkstatus"),l=vbLink();
  if(!resp||!resp.credential||!l.url)return;
  st.dataset.busy="1";st.textContent="Signing in…";
  try{
    const j=await vbCall("signin",{idToken:resp.credential},{url:l.url});
    vbSetLink({url:l.url,clientId:l.clientId,session:j.session,email:String(j.email||""),expires:j.expires,folder:String(j.folder||"").slice(0,80)});
    vb.loaded=false;vb.err="";vb.at=0;delete st.dataset.busy;renderAll();vbLoad();toast("Signed in. Vision board connected.");
  }catch(err){st.textContent=vbErrText(err)}
  finally{delete st.dataset.busy}
}
function renderVbLink(){
  const l=vbLink(),on=vbOn();
  if(document.activeElement!==$("vb-url"))$("vb-url").value=l.url||"";
  $("vb-connect").hidden=on;$("vb-url").disabled=on;$("vb-off").hidden=!on;
  if(on){$("vb-gsi").hidden=true;if(!$("vb-linkstatus").dataset.busy)$("vb-linkstatus").textContent="Signed in as "+(l.email||"you")+(l.folder?", saving to the “"+l.folder+"” folder":"")+".";return}
  if(l.url&&l.clientId){vbShowSignIn();return}
  $("vb-gsi").hidden=true;
  if(!$("vb-linkstatus").dataset.busy)$("vb-linkstatus").textContent="Not connected.";
}

$("vb-linkform").addEventListener("submit",async e=>{
  e.preventDefault();
  const url=$("vb-url").value.trim(),st=$("vb-linkstatus");
  if(!VB_URL_RE.test(url)){st.textContent="That doesn't look like an Apps Script web app link. It starts with https://script.google.com/macros/s/ and ends with /exec.";return}
  st.dataset.busy="1";st.textContent="Checking…";$("vb-connect").disabled=true;
  try{
    const j=await vbCall("config",{},{url});
    if(!j.clientId)throw new Error("script not set up: add CLIENT_ID in Script Properties");
    vbSetLink({url,clientId:String(j.clientId)});gsiFor=null;
    delete st.dataset.busy;renderVbLink();
  }catch(err){st.textContent=vbErrText(err)}
  finally{delete st.dataset.busy;$("vb-connect").disabled=false}
});
$("vb-off").addEventListener("click",async()=>{
  const l=vbLink();
  vbCall("signout").catch(()=>{});
  try{if(window.google&&google.accounts&&google.accounts.id)google.accounts.id.disableAutoSelect()}catch(e){}
  vbSetLink({url:l.url,clientId:l.clientId});try{localStorage.removeItem(VBC)}catch(e){}
  Object.assign(vb,{boards:[],pins:[],board:null,edit:null,loaded:false,err:"",at:0});
  renderAll();toast("Signed out on this device. Your pictures are still in Drive.");
});
$("vb-refresh").addEventListener("click",()=>{vb.err="";vbLoad()});
$("vb-newbtn").addEventListener("click",()=>{const f=$("vb-boardform");f.dataset.open=f.dataset.open==="1"?"":"1";renderVision();if(f.dataset.open)$("vb-boardname").focus()});
$("vb-boardform").addEventListener("submit",async e=>{
  e.preventDefault();const name=$("vb-boardname").value.trim();if(!name)return;
  const btn=e.target.querySelector("button[type=submit]");btn.disabled=true;
  const id=uid("b"),max=vb.boards.reduce((m,b)=>Math.max(m,b.order||0),0);
  try{await vbCall("saveBoard",{board:{id,name,order:max+1}});vb.board=id;vbStore();$("vb-boardname").value="";$("vb-boardform").dataset.open=""}
  catch(err){toast(vbErrText(err))}
  btn.disabled=false;renderVision();
});
$("vb-renameform").addEventListener("submit",async e=>{
  e.preventDefault();const name=$("vb-rename").value.trim(),b=vb.boards.find(x=>x.id===vb.board);if(!name||!b||name===b.name)return;
  try{await vbCall("saveBoard",{board:{id:b.id,name}});toast("Renamed.")}catch(err){toast(vbErrText(err))}
  renderVision();
});
$("vb-delboard").addEventListener("click",async()=>{
  const b=vb.boards.find(x=>x.id===vb.board);if(!b)return;
  if(vb.confirmDel!==b.id){vb.confirmDel=b.id;renderVision();return}
  vb.confirmDel=null;$("vb-delboard").disabled=true;
  const gone=vbBoardPins(b.id);
  try{await vbCall("deleteBoard",{id:b.id});gone.forEach(p=>p.fileId&&photos.del("vb:"+p.fileId));$("vb-boardbox").open=false;toast("Board deleted.")}
  catch(err){toast(vbErrText(err))}
  $("vb-delboard").disabled=false;renderVision();
});
$("vb-form").addEventListener("submit",async e=>{
  e.preventDefault();
  const f=$("vb-file").files&&$("vb-file").files[0],caption=$("vb-caption").value.trim();
  if(!f&&!caption){toast("Add a picture or a caption.");return}
  const top=vbBoardPins(vb.board)[0];
  const pin={id:uid("p"),board:vb.board,caption,note:$("vb-note").value.trim(),link:safeLink($("vb-link").value),status:$("vb-status").value,order:top?top.order-1:0};
  const pend={id:pin.id,board:pin.board,caption,url:f?URL.createObjectURL(f):null};
  const form=e.target,btn=form.querySelector("[type=submit]");
  if(btn)btn.disabled=true;
  vb.pending.push(pend);renderVision();
  if(await vbSavePin(pin,f)){form.reset();$("vb-addbox").open=false}
  if(btn)btn.disabled=false;
  vb.pending=vb.pending.filter(x=>x!==pend);if(pend.url)URL.revokeObjectURL(pend.url);
  renderVision();
});

