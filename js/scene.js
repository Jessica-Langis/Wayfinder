"use strict";
// ================= living landscape (from the deployed version) =================
// Sunrise and sunset for the Wenatchee, WA area, worked out from the date (NOAA's solar equations).
// Returned as local clock hours. maxE is how high the drawn sun climbs, not an astronomical figure.
const SUN_LAT=47.42,SUN_LON=-120.31;
let sunAt=null; // the place chosen for weather, if any; sunrise and sunset follow it
function sunTimes(d){
  const [lat,lon]=sunAt||[SUN_LAT,SUN_LON];
  const R=Math.PI/180,sin=x=>Math.sin(x*R),y=d.getFullYear(),m=d.getMonth(),day=d.getDate();
  const n=Math.round(Date.UTC(y,m,day,12)/864e5+2440587.5-2451545)-lon/360;
  const M=(357.5291+0.98560028*n)%360,C=1.9148*sin(M)+0.02*sin(2*M)+0.0003*sin(3*M),L=(M+C+282.9372)%360;
  const noon=2451545+n+0.0053*sin(M)-0.0069*sin(2*L),dec=Math.asin(sin(L)*sin(23.4397))/R;
  const w=Math.acos((sin(-0.833)-sin(lat)*sin(dec))/(Math.cos(lat*R)*Math.cos(dec*R)))/R;
  const midnight=new Date(y,m,day),clock=j=>{const t=new Date((j-2440587.5)*864e5);return (t.getDate()===day?t.getHours():t>midnight?24+t.getHours():t.getHours()-24)+t.getMinutes()/60+t.getSeconds()/3600};
  return {rise:clock(noon-w/360),set:clock(noon+w/360),maxE:0.42+0.55*(1-Math.abs(m-5.5)/6)};
}
function fmtClock(h){let hh=Math.floor(h),mm=Math.round((h-hh)*60);if(mm===60){hh++;mm=0}const ap=hh>=12?"PM":"AM";const h12=((hh+11)%12)+1;return h12+":"+String(mm).padStart(2,"0")+" "+ap}
function sunState(d){
  const st=sunTimes(d),h=d.getHours()+d.getMinutes()/60;
  let e,t=0;
  if(h>=st.rise&&h<=st.set){t=(h-st.rise)/(st.set-st.rise);e=Math.sin(Math.PI*t)*st.maxE}
  else{const dist=h>st.set?h-st.set:st.rise-h;e=-Math.min(0.35,dist*0.25);t=h>st.set?1:0}
  return {e,t,h,...st};
}
const SKY=[ // keyframes by sun elevation
  {e:-0.35,top:[10,16,42],bot:[30,40,80],far:[40,50,92],mid:[27,35,70],near:[15,21,44],snow:[120,130,170]},
  {e:-0.12,top:[36,38,92],bot:[196,104,112],far:[104,88,138],mid:[62,56,100],near:[30,30,56],snow:[200,170,200]},
  {e:0,top:[70,92,160],bot:[245,160,92],far:[150,120,150],mid:[88,82,112],near:[40,48,56],snow:[250,205,190]},
  {e:0.18,top:[96,146,196],bot:[248,208,140],far:[140,150,170],mid:[86,110,116],near:[42,66,56],snow:[255,236,214]},
  {e:0.45,top:[84,146,206],bot:[206,228,236],far:[150,176,196],mid:[98,134,136],near:[48,78,60],snow:[245,248,250]},
  {e:1,top:[70,140,210],bot:[200,230,244],far:[156,184,204],mid:[100,140,140],near:[50,82,62],snow:[250,252,255]}
];
function lerp(a,b,f){return a+(b-a)*f}
function palette(e){
  let i=0;while(i<SKY.length-2&&e>SKY[i+1].e)i++;
  const A=SKY[i],B=SKY[i+1],f=Math.max(0,Math.min(1,(e-A.e)/(B.e-A.e)));
  const o={};for(const k of ["top","bot","far","mid","near","snow"])o[k]=A[k].map((v,j)=>Math.round(lerp(v,B[k][j],f)));return o;
}
const rgb=(c,a)=>a==null?`rgb(${c[0]},${c[1]},${c[2]})`:`rgba(${c[0]},${c[1]},${c[2]},${a})`;
function mulberry(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const scene={W:0,H:0,ctx:null,sun:null,pal:null,last:0,raf:0};
function ridgeLine(seed,W,base,amp,step,sharp){
  const pts=[];const r=mulberry(seed);const ph=[r()*6,r()*6,r()*6,r()*6];
  for(let x=-step;x<=W+step;x+=step){const u=x/Math.max(W,1)*6.5;
    let v=0.55*(1-Math.abs(Math.sin(u*0.9+ph[0])))+0.3*(1-Math.abs(Math.sin(u*2.1+ph[1])))+0.15*Math.sin(u*5.3+ph[2])+0.06*Math.sin(u*13+ph[3]);
    if(!sharp)v=0.5+0.35*Math.sin(u*0.8+ph[0])+0.15*Math.sin(u*2.4+ph[1]);
    pts.push([x,base-amp*v])}
  return pts;
}
function buildScene(){
  const c=$("scene"),r=c.getBoundingClientRect(),dpr=Math.min(2,window.devicePixelRatio||1);
  const W=r.width,H=r.height;
  if(!W||!H)return;
  c.width=Math.round(W*dpr);c.height=Math.round(H*dpr);
  const g=c.getContext("2d");g.setTransform(c.width/W,0,0,c.height/H,0,0);
  Object.assign(scene,{W,H,ctx:g});
  buildSceneCore(W,H);
}
function buildSceneCore(W,H){
  buildCabin(W,H);
  buildWx(W,H);
}
// The season's edition: it sets the page colors, the view through the cabin window and some wording.
// (The outdoor scenes these names came from are in archive/outdoor-scenes.)
// Preview with ?season=cabin, ?season=spring, ?season=lake or ?season=fall.
function seasonKind(){
  let f=null;try{f=new URLSearchParams(location.search).get("season")}catch(e){}
  if(f==="cabin"||f==="spring"||f==="lake"||f==="fall")return f;
  return KIND_OF_SEASON[season()]||"cabin";
}
const mix=(a,b,f)=>a.map((v,i)=>Math.round(v+(b[i]-v)*f));
const clamp01=v=>Math.max(0,Math.min(1,v));
const FALL=[[208,84,38],[230,140,44],[186,52,38],[236,184,64],[168,116,48],[214,110,60]];
function buildCabinLegacy(W,H){
  const k=H/470,rb=mulberry(71);
  const contentLeft=Math.max(16,(W-760)/2+16);
  const ww=Math.max(180,Math.min(520,W*0.42)),wx=W-Math.max(16,W*0.06)-ww,wy=H*0.09,wh=H*0.5,fT=9*k;
  const gx=wx+fT,gy=wy+fT,gw=ww-2*fT,gh=wh-2*fT;
  const floorY=H*0.83,fw=Math.max(110,Math.min(250,W*0.24)),fh=H*0.18;
  const fx=Math.max(10*k,Math.min(contentLeft,wx-fw-140*k));
  const stones=[];for(let y=floorY-fh+10*k;y<floorY-4*k;y+=11*k)for(let x=fx+(rb()*8*k);x<fx+fw;x+=14*k+rb()*8*k)stones.push([x,y,6*k+rb()*4*k,4*k+rb()*1.5*k,rb()]);
  const wstars=[];for(let i=0;i<Math.round(gw*gh/1400);i++)wstars.push([rb()*gw,rb()*gh*0.55,rb()*1.2+.3,rb()*6.28]);
  const flakes=[];for(let i=0;i<Math.round(gw*gh/900);i++)flakes.push([rb()*gw,rb()*gh,(0.6+rb()*1.4)*k,0.03+rb()*0.05,rb()*6.28]);
  scene.cab={k,wx,wy,ww,wh,fT,gx,gy,gw,gh,floorY,fx,fw,fh,chairX:wx+ww*0.5,stones,
    far:ridgeLine(13,gw,gh*0.62,gh*0.34,4,true),mid:ridgeLine(31,gw,gh*0.84,gh*0.16,5,true),wstars,flakes};
}
function fillRidge(g,pts,bottom){g.beginPath();g.moveTo(pts[0][0],bottom);for(const p of pts)g.lineTo(p[0],p[1]);g.lineTo(pts[pts.length-1][0],bottom);g.closePath()}
// ---------- tap the scene ----------
// Tap the fire, the sun or moon, the window, or a creature, and the scene answers.
// Drawing code registers tap targets each frame in scene.hot; reactions are timed in scene.fx
// and short-lived effects (sparks, shooting stars, birds) live in scene.bursts.
scene.hot=[];scene.fx={};scene.bursts=[];
function tapProg(id,dur){const t0=scene.fx[id];if(t0==null)return -1;const p=(performance.now()-t0)/dur;if(p>1){delete scene.fx[id];return -1}return p}
function tapBump(id,dur){const p=tapProg(id,dur);return p<0?0:Math.sin(Math.PI*Math.min(1,p*1.6))*(p<0.6?1:1-(p-0.6)/0.4)}
function addBurst(kind,x,y,extra){
  const r=mulberry(Math.floor(performance.now())%100000),parts=[];
  const n={spark:18,birds:5}[kind]||0;
  for(let i=0;i<n;i++)parts.push([r()*2-1,r()*2-1,r(),r()*6.28,Math.floor(r()*6)]);
  scene.bursts.push(Object.assign({kind,x,y,t0:performance.now(),dur:{spark:1600,star:1300,birds:4200,hoo:1700,pulse:1400,hearts:1600}[kind]||1500,parts,seed:r()},extra||{}));
  if(scene.bursts.length>14)scene.bursts.shift();
}
function paintTapFx(g,time){
  if(!scene.bursts.length)return;
  const {W,H}=scene,now=performance.now(),ks=Math.max(0.8,Math.min(1.25,W/900)),night=scene.sun&&scene.sun.e<0.02;
  scene.bursts=scene.bursts.filter(b=>now-b.t0<b.dur);
  for(const b of scene.bursts){const a=(now-b.t0)/b.dur,fade=a<0.75?1:1-(a-0.75)/0.25;
    g.save();if(b.clip){g.beginPath();g.rect(b.clip[0],b.clip[1],b.clip[2],b.clip[3]);g.clip()}
    if(b.kind==="spark"){const sec=a*b.dur/1000;
      for(const [vx,vy,s,ph] of b.parts){const life=Math.max(0,1-a*(1.2+s*0.6));if(!life)continue;
        const x=b.x+vx*22*ks*sec+Math.sin(sec*8+ph)*4*ks,y=b.y-(50+70*s)*ks*sec;
        g.globalAlpha=life;g.fillStyle=s>0.5?"#FFD36E":"#FF9A3D";g.beginPath();g.arc(x,y,(1.2+s*1.4)*ks,0,6.283);g.fill()}}
    else if(b.kind==="star"){const dx=b.dir||1,len=140*ks,x=b.x+dx*a*len*1.6,y=b.y+a*len*0.5;
      const gr=g.createLinearGradient(x,y,x-dx*len*0.5,y-len*0.16);gr.addColorStop(0,`rgba(255,255,240,${fade})`);gr.addColorStop(1,"rgba(255,255,240,0)");
      g.strokeStyle=gr;g.lineWidth=2;g.lineCap="round";g.beginPath();g.moveTo(x,y);g.lineTo(x-dx*len*0.5,y-len*0.16);g.stroke();
      g.fillStyle=`rgba(255,255,250,${fade})`;g.beginPath();g.arc(x,y,1.8,0,6.283);g.fill()}
    else if(b.kind==="birds"){const sec=a*b.dur/1000,dir=b.dir||1;g.strokeStyle=night?"rgba(220,226,240,.8)":"rgba(40,40,48,.75)";g.lineWidth=1.4*ks;g.lineCap="round";
      b.parts.forEach(([vx,vy,s,ph],i)=>{const x=b.x+dir*(sec*(70+s*20)*ks+i*10*ks),y=b.y-sec*(18+s*10)*ks+vy*14*ks+Math.sin(sec*2+ph)*4*ks,f=Math.sin(sec*10+ph)*0.6,w=(5+s*2)*ks;
        g.globalAlpha=fade;g.beginPath();g.moveTo(x-w,y-w*0.3*(1+f));g.quadraticCurveTo(x-w*0.4,y-w*0.45,x,y);g.quadraticCurveTo(x+w*0.4,y-w*0.45,x+w,y-w*0.3*(1+f));g.stroke()})}
    else if(b.kind==="hoo"){g.globalAlpha=fade;g.fillStyle="rgba(255,250,236,.95)";g.font=`italic 600 ${Math.round(14*ks)}px "Source Serif 4", Georgia, serif`;g.textAlign="center";
      g.fillText("hoo",b.x+6*ks,b.y-a*28*ks);if(a>0.35){g.globalAlpha=fade*Math.min(1,(a-0.35)/0.1);g.fillText("hoo",b.x+34*ks,b.y-6*ks-(a-0.35)*28*ks)}}
    else if(b.kind==="hearts"){for(let i=0;i<3;i++){const f=a*1.3-i*0.15;if(f<=0||f>1)continue;const hx=b.x+(i-1)*9*ks+Math.sin(f*6+i)*3*ks,hy=b.y-f*36*ks,sz=(3.2+i*0.6)*ks;
      g.globalAlpha=1-f;g.fillStyle="#E8607A";g.beginPath();g.moveTo(hx,hy+sz);g.bezierCurveTo(hx-sz*1.6,hy,hx-sz*0.9,hy-sz*1.1,hx,hy-sz*0.35);g.bezierCurveTo(hx+sz*0.9,hy-sz*1.1,hx+sz*1.6,hy,hx,hy+sz);g.fill()}}
    else if(b.kind==="pulse"){const r=b.r*(1+a*1.6),gr=g.createRadialGradient(b.x,b.y,b.r*0.6,b.x,b.y,r);
      gr.addColorStop(0,`rgba(255,236,180,${0.55*(1-a)})`);gr.addColorStop(1,"rgba(255,236,180,0)");g.fillStyle=gr;g.fillRect(b.x-r,b.y-r,r*2,r*2)}
    g.restore()}
}
function sceneTap(e){
  if(scene.dragged&&performance.now()-scene.dragged<400)return;
  if(reduceMotion||!scene.ctx)return;
  const c=$("scene"),rc=c.getBoundingClientRect(),x=e.clientX-rc.left,y=e.clientY-rc.top;
  if(x<0||y<0||x>rc.width||y>rc.height)return;
  const now=performance.now(),buzz=()=>{try{navigator.vibrate&&navigator.vibrate(8)}catch(_){}};
  // a named thing first, nearest wins
  let best=null,bd=1e9;for(const h of scene.hot){const d=Math.hypot(x-h.x,y-h.y);if(d<=h.r&&d<bd){best=h;bd=d}}
  if(best){scene.fx[best.id]=now;buzz();
    if(best.id==="fire")addBurst("spark",best.x,best.y);
    else if(best.id==="sun")addBurst("pulse",best.x,best.y,{r:best.r*0.6});
    else if(best.id==="moon"){addBurst("star",x-60,Math.max(10,y-70),{dir:-1});toast(moonNote())}
    else if(best.id==="owl")addBurst("hoo",best.x,best.y-10);
    else if(best.id==="pet"){const pn=petNow();if(pn){if(!(scene.sun&&petAsleep(scene.sun)))addBurst("hearts",best.x,best.y-10);toast(petNote(pn))}}
    return}
  const night=scene.sun&&scene.sun.e<0.02,cb=scene.cab;if(!cb)return;
  if(x>=cb.gx&&x<=cb.gx+cb.gw&&y>=cb.gy&&y<=cb.gy+cb.gh){buzz();const clip=[cb.gx,cb.gy,cb.gw,cb.gh];
    if(night)addBurst("star",x,Math.max(cb.gy+6,y-30),{clip,dir:x<cb.gx+cb.gw/2?1:-1});else addBurst("birds",x,y,{clip,dir:x<cb.gx+cb.gw/2?1:-1})}
}
function sceneHover(e){
  if(reduceMotion)return;const c=$("scene"),rc=c.getBoundingClientRect(),x=e.clientX-rc.left,y=e.clientY-rc.top;
  c.style.cursor=scene.hot.some(h=>Math.hypot(x-h.x,y-h.y)<=h.r)?"pointer":"";
}
function paintScene(time){scene.hot.length=0;paintSceneBase(time);if(scene.ctx)paintTapFx(scene.ctx,time)}
function paintSceneBase(time){if(scene.ctx&&scene.cab)paintCabin(time)}

// ---------- winter: inside the cabin, looking out ----------
const RR=(g,x,y,w,h,r)=>{g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()};
function paintWindowView(g,c,s,p,t,mood){
  const {gx,gy,gw,gh,k}=c;
  g.save();g.beginPath();g.rect(gx,gy,gw,gh);g.clip();g.translate(gx,gy);
  const sky=g.createLinearGradient(0,0,0,gh*0.84);sky.addColorStop(0,rgb(p.top));sky.addColorStop(1,rgb(p.bot));g.fillStyle=sky;g.fillRect(0,0,gw,gh);
  if(s.e<0.02){const a=Math.min(1,(-s.e+0.02)/0.2);g.fillStyle="#FFFFFF";for(const st of c.wstars){g.globalAlpha=a*(0.55+0.45*Math.sin(t/900+st[3]));g.fillRect(st[0],st[1],st[2],st[2])}g.globalAlpha=1}
  if(s.e>-0.06){const sx=gw*(0.1+0.8*s.t),sy=gh*0.8-gh*0.68*Math.max(0,s.e+0.04)/1.04,wm=s.e<0.25?[255,170,90]:[255,236,190];
    const gl=g.createRadialGradient(sx,sy,0,sx,sy,gw*0.6);gl.addColorStop(0,rgb(wm,0.55));gl.addColorStop(0.3,rgb(wm,0.15));gl.addColorStop(1,rgb(wm,0));g.fillStyle=gl;g.fillRect(0,0,gw,gh);
    g.fillStyle=s.e<0.12?"#FFD08A":"#FFF6DE";g.beginPath();g.arc(sx,sy,Math.max(8,gw*0.04),0,6.283);g.fill()}
  else{const mx=gw*0.72,my=gh*0.2,mr=Math.max(8,gw*0.04);paintMoon(g,mx,my,mr,moonPhase(),0.8)}
  paintWxSky(g,gw,gh,gh*0.84,p,s,t,0.55);
  fillRidge(g,c.far,gh);g.fillStyle=rgb(p.far);g.fill();
  g.save();fillRidge(g,c.far,gh);g.clip();const top=Math.min(...c.far.map(q=>q[1]));const sg=g.createLinearGradient(0,top,0,top+gh*0.3);
  sg.addColorStop(0,rgb(p.snow,0.9));sg.addColorStop(1,rgb(p.snow,0));g.fillStyle=sg;g.fillRect(0,top,gw,gh*0.3);g.restore();
  fillRidge(g,c.mid,gh);g.fillStyle=rgb(mix(p.mid,p.snow,0.35));g.fill();
  g.fillStyle=rgb(mix(p.snow,p.mid,0.3));g.fillRect(0,gh*0.86,gw,gh*0.14);
  const pine=(x,base,h)=>{const tiers=4;for(let i=0;i<tiers;i++){const ty=base-h*(i/tiers)-h*0.08,w=h*0.32*(1-i/tiers*0.75);
      g.fillStyle=rgb(p.near);g.beginPath();g.moveTo(x-w,ty);g.lineTo(x,ty-h*0.34);g.lineTo(x+w,ty);g.closePath();g.fill();
      g.fillStyle=rgb(p.snow,0.75);g.beginPath();g.moveTo(x-w*0.55,ty-h*0.12);g.lineTo(x,ty-h*0.33);g.lineTo(x+w*0.55,ty-h*0.12);g.lineTo(x,ty-h*0.2);g.closePath();g.fill()}};
  pine(gw*0.08,gh*1.02,gh*0.55);pine(gw*0.92,gh*1.04,gh*0.7);pine(gw*0.68,gh*0.97,gh*0.3);
  if(mood&&mood.show.includes("learn")){const K=k*1.7,fxx=gw*0.41,fy=gh*0.27+Math.sin(t/1400)*1.5*K;
    g.strokeStyle="rgba(40,30,24,.8)";g.lineWidth=1.2;g.beginPath();g.moveTo(fxx,0);g.lineTo(fxx,fy-8*K);g.stroke();
    g.fillStyle="#7A5236";g.beginPath();g.moveTo(fxx-10*K,fy-2*K);g.lineTo(fxx,fy-9*K);g.lineTo(fxx+10*K,fy-2*K);g.closePath();g.fill();g.fillRect(fxx-8*K,fy-2*K,16*K,8*K);g.fillRect(fxx-11*K,fy+6*K,22*K,2*K);
    [[-7,0],[7,1]].forEach(([dx,i])=>{const bx=fxx+dx*k,by=fy+3*K-Math.abs(Math.sin(t/500+i*2))*1.2*K,dir=dx<0?-1:1;
      g.fillStyle="#9AA0A6";g.beginPath();g.ellipse(bx,by,3.6*K,2.8*K,0,0,6.283);g.fill();g.fillStyle="#F3F0E8";g.beginPath();g.ellipse(bx+dir*1*K,by+0.8*K,2.4*K,1.8*K,0,0,6.283);g.fill();
      g.fillStyle="#1D1D22";g.beginPath();g.arc(bx+dir*2.6*K,by-2.4*K,2*K,0,6.283);g.fill();g.fillStyle="#F3F0E8";g.beginPath();g.arc(bx+dir*3.2*K,by-2.1*K,0.9*K,0,6.283);g.fill()})}
  const wxk=scene.wx&&scene.wx.kind;
  if(!wxk||wxk==="snow"){g.fillStyle="rgba(255,255,255,.85)";const reps=wxk==="snow"?(scene.wx.heavy?3:2):1,push=wxk?scene.wx.wind*0.04:0;
    for(let rr=0;rr<reps;rr++)for(const [x0,y0,r,sp,ph] of c.flakes){const y=(y0+rr*gh*0.5+t*sp*(1+rr*0.3))%gh,x=((x0+rr*gw*0.37+Math.sin(t/1300+ph)*6*k+t*push)%gw+gw)%gw;g.beginPath();g.arc(x,y,r*(wxk==="snow"?1.25:1),0,6.283);g.fill()}}
  else paintWxFront(g,gw,gh,p,s,t,null,0.6);
  paintPetWindow(g,c,gw,gh,t,s);
  paintHolidaySky(g,gw,gh,gh*0.84,s,t,true);
  paintGlassRain(g,gw,gh,t,k);
  for(const [cx,cy] of [[0,0],[gw,0],[0,gh],[gw,gh]]){const fr=g.createRadialGradient(cx,cy,0,cx,cy,gw*0.2);fr.addColorStop(0,"rgba(240,246,255,.55)");fr.addColorStop(1,"rgba(240,246,255,0)");g.fillStyle=fr;g.fillRect(cx-gw*0.2,cy-gw*0.2,gw*0.4,gw*0.4)}
  g.restore();
}
// ---------- the cabin, in layers ----------
// Portrait and wide pixel art, painted back to front with separate scene layers:
//   sky (time of day, sun, moon, stars) -> weather clouds -> terrain (season) -> weather in front
//   -> the cabin, cut out where the glass is -> room light (time of day, fire, lamp).
// Season and time of day combine freely, so autumn can be a night too.
// The art is in scene/cabin-art.js (sources in scene/src). If it can't load, the older drawn cabin is used instead.
const CX={vw:486,vh:260,ready:false,loading:false,img:{}};
const CABIN_LAYOUT={
  room:{w:1086,h:362,view:[563,24,517,251],fire:[110,240,66,66],lamps:[[977,232],[419,180]],chair:[306,337],pic:[144,52],rail:[121,147],wreath:[634,67],pet:[556,335],decor:[891,342],tree:[889,342,126],rug:[[405,362],[467,318],[879,318],[951,362]]},
  phone:{w:470,h:836,view:[179,278,291,264],fire:[78,600,78,78],lamps:[[399,517]],chair:[279,727],pic:[112,368],rail:[88,457],wreath:[383,371],pet:[222,777],decor:[424,746],tree:[411,746,108],rug:[[35,836],[91,739],[411,739],[470,819],[470,836]]}
};
function cabinLoad(){
  const CX_FILES=window.WF_CABIN;if(CX.loading||!CX_FILES)return;CX.loading=true;let left=Object.keys(CX_FILES).length;
  for(const k in CX_FILES){const im=new Image();
    im.onload=()=>{if(--left===0){CX.ready=true;if(scene.cab)paintScene(performance.now())}};
    im.onerror=()=>{CX.failed=true};im.src=CX_FILES[k];CX.img[k]=im}
}
// Which season the window shows: a month for postcards, ?season= for previews, else the edition.
function cabinSeason(){
  if(scene.monthOverride!=null)return seasonOfDate(new Date(2000,scene.monthOverride,15));
  let f=null;try{f=new URLSearchParams(location.search).get("season")}catch(e){}
  return {cabin:"winter",spring:"spring",lake:"summer",fall:"autumn",winter:"winter",summer:"summer",autumn:"autumn"}[f]||season();
}
// Keyframes by sun elevation: [elevation, color, amount]
const CX_GRADE=[[-0.35,[92,106,168],0],[-0.12,[150,124,186],0.1],[0,[238,182,198],0.3],[0.18,[255,238,218],0.12],[0.45,[255,255,255],0]]; // terrain tint, horizon glow
const CX_ROOM=[[-0.35,[255,255,255],0],[-0.12,[236,238,255],0.35],[0,[255,238,232],0.3],[0.18,[255,250,244],0.7],[0.45,[255,255,255],1]];  // room tint, daylight lift (the art is lit for night)
const CX_SKYTOP=[[-0.35,[10,16,42],0],[-0.12,[44,38,108],0],[0,[96,84,172],0],[0.18,[96,146,196],0],[0.45,[84,146,206],0]];
const CX_SKYBOT=[[-0.35,[30,40,80],0],[-0.12,[204,100,128],0],[0,[246,150,112],0],[0.18,[248,208,150],0],[0.45,[206,228,240],0]];
const CX_CLOUD=[[-0.35,[72,86,134],0],[-0.12,[232,122,142],0],[0,[255,150,126],0],[0.18,[255,224,196],0],[0.45,[255,255,255],0]];
const CX_CLOUDSH=[[-0.35,[36,46,88],0],[-0.12,[132,72,132],0],[0,[196,100,150],0],[0.18,[206,176,204],0],[0.45,[204,220,236],0]];
function cxAt(tab,e){let i=0;while(i<tab.length-2&&e>tab[i+1][0])i++;const A=tab[i],B=tab[i+1],f=clamp01((e-A[0])/(B[0]-A[0]));
  return {c:A[1].map((v,j)=>Math.round(lerp(v,B[1][j],f))),a:lerp(A[2],B[2],f)}}
function cxCanvas(w,h){const c=document.createElement("canvas");c.width=w;c.height=h;return c}
function buildCabin(W,H){
  buildCabinLegacy(W,H);scene.cabLegacy=scene.cab;cabinLoad();
  const narrow=scene.monthOverride==null&&matchMedia("(max-width:640px)").matches;
  // If a short viewport can't fit the seating area of the portrait, use the wide room instead.
  const portrait=narrow&&H*CABIN_LAYOUT.phone.w/W>=320;
  const room=portrait?"phone":"room";
  const layout=CABIN_LAYOUT[room],{w,h,view,fire,chair}=layout;
  const desktop=scene.monthOverride==null&&H>=180&&matchMedia("(min-width:901px)").matches;
  // Fit the whole desktop composition inside the banner, including the rafters.
  const S=narrow?W/w:desktop?Math.min(W/w,H/h):Math.max(W/w,H/h);
  const vw=W/S,vh=H/S,range=Math.max(0,w-vw);
  const y0=portrait?Math.max(0,Math.min(h-vh,chair[1]+68-vh)):narrow?Math.min(0,h-vh):desktop?(h-vh)/2:(h-vh)*0.12;
  const foc=Math.max(0,Math.min(range,(room==="phone"?w/2:w*0.56)-vw/2));
  const viewScale=Math.max(view[2]/CX.vw,view[3]/CX.vh);
  const viewX=view[0]+(view[2]-CX.vw*viewScale)/2;
  const viewY=view[1]+(view[3]-CX.vh*viewScale)/2;
  let pp=null;try{pp=parseFloat(new URLSearchParams(location.search).get("pan"))}catch(e){}
  if(pp>=0&&pp<=1)scene.pan=pp;
  const pan=range?(scene.pan!=null?scene.pan:foc/range):0.5,rb=mulberry(71);
  const over=narrow||scene.monthOverride!=null||window.matchMedia("(min-width:901px)").matches;
  const clouds=[];for(let i=0;i<26;i++)clouds.push({x:rb()*(CX.vw+160)-80,y:4+rb()*118,w:30+rb()*110,h:2+Math.floor(rb()*3),sp:0.4+rb()*0.9});
  const stars=[];for(let i=0;i<64;i++)stars.push([Math.floor(rb()*CX.vw),Math.floor(rb()*104),rb()<0.18?2:1,rb()*6.28]);
  // Where things sit in the room, on the art's own grid.
  const G={k:room==="phone"?0.7:1,wx:view[0],wy:view[1],ww:view[2],wh:view[3],gx:view[0],gy:view[1],gw:view[2],gh:view[3],
    floorY:chair[1],fx:fire[0]-fire[2]/2,fw:fire[2],fh:chair[1]-fire[1],chairX:chair[0],sprites:true};
  const c=scene.cab={S,range,pan,x0:desktop?(w-vw)/2:range*pan,y0,over,desktop,k:S*G.k,season:cabinSeason(),clouds,stars,stones:[],grid:G,room,layout,viewX,viewY,viewScale,
    V:cxCanvas(CX.vw,CX.vh),T:cxCanvas(CX.vw,CX.vh),A:cxCanvas(w,h),B:cxCanvas(w,h),props:cxCanvas(w,h),tKey:""};
  c.X=x=>(x-c.x0)*c.S;c.Y=y=>(y-c.y0)*c.S;cabinPlace(c);
}
// Screen positions for the props that are drawn in screen space (they follow the pan).
function cabinPlace(c){
  const {S,X,Y,layout}=c,G=c.grid;
  Object.assign(c,{wx:X(G.wx),wy:Y(G.wy),ww:G.ww*S,wh:G.wh*S,gx:X(G.gx),gy:Y(G.gy),gw:G.gw*S,gh:G.gh*S,
    floorY:Y(G.floorY),fx:X(G.fx),fw:G.fw*S,fh:G.fh*S,chairX:X(G.chairX),pic:{x:X(layout.pic[0]),y:Y(layout.pic[1]),w:44*c.k},bookX:X(layout.lamps[0][0]+25)});
}
// The window view: sky, then terrain, with the weather around them. Drawn behind the cabin.
function cabinView(c,t,s,p){
  const g=c.V.getContext("2d"),VW=CX.vw,VH=CX.vh,night=clamp01((0.15-s.e)/0.35),HZ=125;
  g.globalCompositeOperation="source-over";g.globalAlpha=1;g.imageSmoothingEnabled=false;
  // sky, in bands
  const sTop=cxAt(CX_SKYTOP,s.e).c,sBot=cxAt(CX_SKYBOT,s.e).c;
  for(let y=0;y<VH;y+=4){const f=Math.pow(Math.min(1,y/HZ),1.1);g.fillStyle=rgb(mix(sTop,sBot,f));g.fillRect(0,y,VW,4)}
  if(s.e<0.05){const a=clamp01((0.05-s.e)/0.2);g.fillStyle="#FFFFFF";for(const [x,y,z,ph] of c.stars){g.globalAlpha=a*(0.55+0.45*Math.sin(t/900+ph));g.fillRect(x,y,z,z)}g.globalAlpha=1}
  // sun, or the moon at night
  scene.moonAt=null;c.sun=null;c.moon=null;
  if(s.e>-0.06){const sx=30+430*s.t,sy=118-100*clamp01((s.e+0.04)/0.7),wm=s.e<0.25?[255,170,90]:[255,236,190];
    const gl=g.createRadialGradient(sx,sy,0,sx,sy,70);gl.addColorStop(0,rgb(wm,0.55));gl.addColorStop(0.3,rgb(wm,0.16));gl.addColorStop(1,rgb(wm,0));g.fillStyle=gl;g.fillRect(0,0,VW,VH);
    g.fillStyle=s.e<0.12?"#FFD08A":"#FFF6DE";g.beginPath();g.arc(sx,sy,6,0,6.283);g.fill();c.sun=[sx,sy]}
  else{const mp=moonPhase();paintMoon(g,360,30,11,mp,0.8);c.moon=[360,30];scene.moonAt={x:c.X(c.viewX+360*c.viewScale),lit:moonLit(mp)}}
  // streaky pixel clouds
  const day=clamp01((s.e+0.05)/0.4),cc=cxAt(CX_CLOUD,s.e).c,sd=cxAt(CX_CLOUDSH,s.e).c;
  g.globalAlpha=0.55+0.4*(1-night*0.5);
  for(const o of c.clouds){const x=Math.round(((o.x+t*0.004*o.sp+80)%(VW+160))-80),y=Math.round(o.y),w=Math.round(o.w);
    g.fillStyle=rgb(cc);g.fillRect(x+Math.round(w*0.18),y,Math.round(w*0.64),2);g.fillRect(x,y+2,w,o.h);g.fillStyle=rgb(sd);g.fillRect(x+Math.round(w*0.1),y+2+o.h,Math.round(w*0.78),2)}
  g.globalAlpha=1;
  paintWxSky(g,VW,VH,HZ,p,s,t,0.5);
  paintHolidaySky(g,VW,VH,HZ,s,t,true);
  g.drawImage(cabinTerrain(c,s.e),0,0);
  paintWxFront(g,VW,VH,p,s,t,null,0.5);
  const pet=petNow();
  if(pet?.kind==="fox"){
    const x=c.room==="phone"?318:393,y=224;
    const size=paintCabinAnimal(g,pet,x,y,35,t,s);
    const scale=c.S*c.viewScale;
    scene.hot.push({id:"pet",x:c.X(c.viewX+x*c.viewScale),y:c.Y(c.viewY+(y-size/2)*c.viewScale),r:Math.max(16,size*scale*0.65)});
  }
  paintGlassRain(g,VW,VH,t,0.5);
}
// The land, from the season's picture, tinted for the hour (cached until the hour or season changes).
function cabinTerrain(c,e){
  const key=c.season+":"+Math.round(e*40);if(c.tKey===key)return c.T;
  const im=CX.img[c.season],g=c.T.getContext("2d"),w=c.T.width,h=c.T.height,gr=cxAt(CX_GRADE,e);
  g.globalCompositeOperation="source-over";g.clearRect(0,0,w,h);g.drawImage(im,0,0);
  g.globalCompositeOperation="multiply";g.fillStyle=rgb(gr.c);g.fillRect(0,0,w,h);
  g.globalCompositeOperation="destination-in";g.drawImage(im,0,0);
  if(gr.a>0.01){g.globalCompositeOperation="source-atop";const hg=g.createLinearGradient(0,60,0,170);hg.addColorStop(0,"rgba(255,150,100,0)");hg.addColorStop(0.45,`rgba(255,146,104,${gr.a})`);hg.addColorStop(1,"rgba(255,146,104,0)");g.fillStyle=hg;g.fillRect(0,0,w,h)}
  g.globalCompositeOperation="source-over";c.tKey=key;return c.T;
}
// Paint something onto a canvas, then keep only the parts that fall on the cabin (not the glass).
function cabinMasked(cv,room,draw){const g=cv.getContext("2d");g.globalCompositeOperation="source-over";g.globalAlpha=1;g.clearRect(0,0,cv.width,cv.height);draw(g);
  g.globalCompositeOperation="destination-in";g.drawImage(room,0,0);g.globalCompositeOperation="source-over"}
// Recolor the woven rug without changing the lighting or the surrounding floor.
const RUG_PALETTES={
  winter:[[24,51,47],[229,224,202]],
  spring:[[52,84,52],[241,213,142]],
  summer:[[31,65,101],[209,219,211]],
  autumn:[[96,42,27],[242,170,98]],
  christmas:[[94,30,39],[241,218,173]],
  halloween:[[43,27,61],[240,141,68]],
  thanksgiving:[[98,51,31],[230,179,107]],
  valentine:[[103,41,71],[242,193,187]],
  stpat:[[26,71,47],[231,211,132]],
  easter:[[81,63,108],[238,214,230]],
  july4:[[32,52,92],[234,201,182]],
  newyear:[[31,40,68],[234,201,129]]
};
const RUG_HOLIDAYS=["newyear","christmas","halloween","thanksgiving","valentine","stpat","easter","july4"];
function cabinRug(c,room){
  const holidays=HOL(),key=RUG_HOLIDAYS.find(id=>holidays.has(id))||c.season;
  if(c.rug?.key===key)return c.rug;
  const points=c.layout.rug;
  const x=Math.min(...points.map(p=>p[0])),y=Math.min(...points.map(p=>p[1]));
  const w=Math.max(...points.map(p=>p[0]))-x,h=Math.max(...points.map(p=>p[1]))-y;
  const canvas=cxCanvas(w,h),g=canvas.getContext("2d");
  g.save();g.beginPath();
  points.forEach(([px,py],i)=>i?g.lineTo(px-x,py-y):g.moveTo(px-x,py-y));
  g.closePath();g.clip();g.drawImage(room,-x,-y);g.restore();
  const pixels=g.getImageData(0,0,w,h),data=pixels.data;
  const [dark,light]=RUG_PALETTES[key];
  for(let i=0;i<data.length;i+=4){
    if(!data[i+3])continue;
    const tone=clamp01((data[i]*0.30+data[i+1]*0.59+data[i+2]*0.11-22)/184);
    for(let channel=0;channel<3;channel++)data[i+channel]=lerp(dark[channel],light[channel],tone);
  }
  g.putImageData(pixels,0,0);
  return c.rug={key,canvas,x,y};
}
function paintCabin(time){
  const c=scene.cab;
  if(!CX.ready||!c||!c.V){const keep=scene.cab;scene.cab=scene.cabLegacy||keep;paintCabinLegacy(time);scene.cab=keep;return}
  cabinPlace(c);const {ctx:g,W,H}=scene,s=scene.sun,p=scene.pal,t=reduceMotion?0:time,m=scene.mood,{S,x0,y0,X,Y,k}=c;
  const night=clamp01((0.2-s.e)/0.35),fl=1+0.06*Math.sin(t/90)+0.04*Math.sin(t/37);
  const room=CX.img[c.room],{w,h,fire,lamps}=c.layout;
  cabinView(c,t,s,p);
  g.imageSmoothingEnabled=false;g.fillStyle="#0B120F";g.fillRect(0,0,W,H);
  g.save();g.translate(-x0*S,-y0*S);g.scale(S,S);g.drawImage(c.V,c.viewX,c.viewY,CX.vw*c.viewScale,CX.vh*c.viewScale);g.drawImage(room,0,0);
  const rug=cabinRug(c,room);g.drawImage(rug.canvas,rug.x,rug.y);g.restore();
  paintCabinDecor(g,c,t);
  paintCabinActivity(g,c,t,m,night);
  const pet=petNow();
  if(pet&&pet.kind!=="fox"){
    const [px,py]=c.layout.pet,x=X(px),y=c.desktop?Math.min(Y(py),H-34):Y(py);
    const height=paintCabinAnimal(g,pet,x,y,(pet.kind==="dog"?84:54)*S,t,s);
    scene.hot.push({id:"pet",x,y:y-height/2,r:Math.max(22,height*0.7)});
  }
  // room light: the art is lit for night, so the hour lifts it; the fire and the lantern add warmth
  const L=cxAt(CX_ROOM,s.e);
  cabinMasked(c.A,room,a=>{a.fillStyle=rgb(L.c);a.fillRect(0,0,w,h)});
  cabinMasked(c.B,room,a=>{
    if(L.a>0.01){a.fillStyle=`rgb(${Math.round(58*L.a)},${Math.round(50*L.a)},${Math.round(38*L.a)})`;a.fillRect(0,0,w,h)}
    a.globalCompositeOperation="lighter";
    const flare=1+0.8*tapBump("fire",1800);
    const fireFlicker=0.82+0.13*Math.sin(t/125)+0.08*Math.sin(t/73);
    const fgl=a.createRadialGradient(fire[0],fire[1],0,fire[0],fire[1],fire[2]*2.8*fl*(1+0.3*(flare-1)));
    fgl.addColorStop(0,`rgba(255,150,60,${(0.13+0.22*night)*fireFlicker*Math.min(1.5,flare)})`);
    fgl.addColorStop(0.4,`rgba(255,140,60,${(0.04+0.09*night)*fireFlicker})`);
    fgl.addColorStop(1,"rgba(255,140,60,0)");a.fillStyle=fgl;a.fillRect(0,0,w,h);

    const lampFlicker=0.86+0.09*Math.sin(t/290)+0.05*Math.sin(t/113+1.4);
    for(const [x,y] of lamps){
      const lgl=a.createRadialGradient(x,y,0,x,y,fire[2]*1.9);
      lgl.addColorStop(0,`rgba(255,196,96,${(0.19+0.26*night)*lampFlicker})`);
      lgl.addColorStop(0.16,`rgba(255,182,76,${(0.10+0.17*night)*lampFlicker})`);
      lgl.addColorStop(0.45,`rgba(255,164,72,${(0.04+0.09*night)*lampFlicker})`);
      lgl.addColorStop(1,"rgba(255,140,60,0)");a.fillStyle=lgl;a.fillRect(0,0,w,h);
    }

    // Keep flame tongues inside the firebox glass and above the embers.
    a.save();a.translate(fire[0],fire[1]);a.scale(fire[2]/85,fire[3]/58);a.translate(-118,-242);a.beginPath();
    a.moveTo(76,269);a.lineTo(76,223);a.quadraticCurveTo(108,206,161,219);
    a.lineTo(161,256);a.closePath();a.clip();
    for(let i=0;i<4;i++){
      const x=91+i*16,y=268-i*2,phase=t/152+i*2.4;
      const h=(14+7*Math.sin(phase)+3*Math.sin(t/91+i))*Math.min(1.3,flare);
      const tip=x+Math.sin(phase*0.85)*5;
      a.fillStyle=i%2?"rgba(255,163,48,.58)":"rgba(255,113,28,.52)";
      a.beginPath();a.moveTo(x-7,y);a.quadraticCurveTo(x-6,y-h*.58,tip,y-h);
      a.quadraticCurveTo(x+8,y-h*.38,x+6,y);a.fill();
      a.fillStyle="rgba(255,222,120,.48)";
      a.fillRect(x-2,Math.round(y-h*.48),4,Math.round(h*.38));
    }
    a.restore();
  });
  g.save();g.translate(-x0*S,-y0*S);g.scale(S,S);
  g.globalCompositeOperation="multiply";g.drawImage(c.A,0,0);
  g.globalCompositeOperation="lighter";g.drawImage(c.B,0,0);
  g.restore();
  const fx=X(fire[0]),fy=Y(fire[1]);if(fx>-30&&fx<W+30)scene.hot.push({id:"fire",x:fx,y:fy,r:Math.max(38,50*S)});
  if(c.sun){const sx=X(c.viewX+c.sun[0]*c.viewScale),sy=Y(c.viewY+c.sun[1]*c.viewScale);if(sx>0&&sx<W&&sy>0&&sy<H)scene.hot.push({id:"sun",x:sx,y:sy,r:Math.max(30,22*S)})}
  if(c.moon){const mx=X(c.viewX+c.moon[0]*c.viewScale),my=Y(c.viewY+c.moon[1]*c.viewScale);scene.moonAt.x=mx;if(mx>0&&mx<W)scene.hot.push({id:"moon",x:mx,y:my,r:Math.max(30,26*S)})}
  paintCabinActivity(g,c,t,m,night,true);
  if(c.desktop&&X(0)>1){
    // Let the natural room edges fall away over the extra banner width.
    const edge=Math.min(36,X(0));
    for(const [outer,inner] of [[X(0),X(0)+edge],[X(w),X(w)-edge]]){
      const fade=g.createLinearGradient(outer,0,inner,0);
      fade.addColorStop(0,"#0B120F");fade.addColorStop(1,"#0B120F00");
      g.fillStyle=fade;g.fillRect(Math.min(outer,inner),0,edge,H);
    }
  }
  if(c.over){
    const shadeH=c.room==="phone"||y0<0?Math.min(H,126):H*0.62;
    const sc=g.createLinearGradient(0,0,0,shadeH);
    sc.addColorStop(0,"rgba(5,10,25,.65)");sc.addColorStop(1,"rgba(5,10,25,0)");
    g.fillStyle=sc;g.fillRect(0,0,W,shadeH);
  }
}
// Activity props use the room's pixel grid and share its framing and lighting.
function paintCabinActivity(g,c,t,m,night,glow=false){
  if(glow&&!m)return;
  const {props,S,x0,y0}=c,a=props.getContext("2d");
  a.resetTransform();a.clearRect(0,0,props.width,props.height);
  a.setTransform(1/S,0,0,1/S,x0,y0);
  if(!glow){
    paintSillBooks(a,c);
    if(m)paintCabinPicture(a,c,m,t);
  }
  if(m)for(const name of m.show){
    const prop=CABIN_DRAW[name],draw=glow?prop?.glow:prop?.solid;
    if(!draw)continue;
    a.save();draw.call(prop,a,t,c,(name===m.top?1.1:1)*popScale(name),m,night);a.restore();
  }
  if(!glow&&m&&m.show.some(name=>CATS[name]?.custom)){
    a.save();CUSTOM_CABIN.solid(a,t,c,1,m);a.restore();
  }
  g.save();g.translate(-x0*S,-y0*S);g.scale(S,S);g.drawImage(props,0,0);g.restore();
}
function paintCabinLegacy(time){
  const {ctx:g,W,H,cab:c}=scene,s=scene.sun,p=scene.pal,t=reduceMotion?0:time,m=scene.mood;
  const {k,wx,wy,ww,wh,fT,gx,gy,gw,gh,floorY,fx,fw,fh,chairX}=c;
  const night=clamp01((0.2-s.e)/0.35),dk=0.1+0.5*night,fl=1+0.06*Math.sin(t/90)+0.04*Math.sin(t/37);
  // log walls
  const logH=26*k;
  for(let y=0,i=0;y<floorY;y+=logH,i++){const base=i%2?[120,80,52]:[128,86,56],gr=g.createLinearGradient(0,y,0,y+logH);
    gr.addColorStop(0,rgb(mix(base,[255,230,200],0.12)));gr.addColorStop(0.5,rgb(base));gr.addColorStop(1,rgb(mix(base,[30,18,10],0.35)));
    g.fillStyle=gr;g.fillRect(0,y,W,logH-2*k);g.fillStyle="rgb(176,154,120)";g.fillRect(0,y+logH-2*k,W,2*k)}
  // floor and rug
  const fg=g.createLinearGradient(0,floorY,0,H);fg.addColorStop(0,"rgb(92,62,40)");fg.addColorStop(1,"rgb(60,40,27)");g.fillStyle=fg;g.fillRect(0,floorY,W,H-floorY);
  g.fillStyle="rgba(30,18,10,.35)";for(const f of [0.18,0.42,0.72])g.fillRect(0,floorY+(H-floorY)*f,W,1.2*k);
  const rx=W*0.52,ry=floorY+(H-floorY)*0.55,rw=Math.min(W*0.3,300*k),rh=(H-floorY)*0.38;
  g.fillStyle="rgb(138,52,42)";g.beginPath();g.ellipse(rx,ry,rw,rh,0,0,6.283);g.fill();
  g.strokeStyle="rgb(226,206,170)";g.lineWidth=2*k;g.beginPath();g.ellipse(rx,ry,rw*0.82,rh*0.72,0,0,6.283);g.stroke();
  // window: frame, view, sill
  g.fillStyle="rgb(78,52,34)";g.fillRect(wx,wy,ww,wh);
  paintWindowView(g,c,s,p,t,m);
  g.fillStyle="rgb(78,52,34)";g.fillRect(wx+ww/2-2.5*k,wy,5*k,wh);g.fillRect(wx,gy+gh*0.42,ww,5*k);
  g.fillStyle="rgb(112,78,50)";g.fillRect(wx-8*k,wy+wh,ww+16*k,8*k);
  // curtain rod and curtains
  g.fillStyle="rgb(50,34,24)";g.fillRect(wx-32*k,wy-10*k,ww+64*k,3*k);
  const curtain=(x,dir)=>{const top=wy-8*k,tie=wy+wh*0.6,bot=wy+wh+34*k,w0=30*k;
    g.fillStyle="rgb(150,62,50)";g.beginPath();g.moveTo(x,top);g.lineTo(x+dir*w0,top);g.quadraticCurveTo(x+dir*w0*0.7,tie-wh*0.2,x+dir*w0*0.45,tie);
    g.quadraticCurveTo(x+dir*w0*0.9,tie+wh*0.2,x+dir*w0*1.05,bot);g.lineTo(x,bot);g.closePath();g.fill();
    g.strokeStyle="rgba(70,24,18,.45)";g.lineWidth=1.5*k;for(const f of [0.3,0.6]){g.beginPath();g.moveTo(x+dir*w0*f,top);g.quadraticCurveTo(x+dir*w0*f*0.6,tie,x+dir*w0*f*0.8,bot);g.stroke()}
    g.fillStyle="rgb(214,180,110)";g.fillRect(Math.min(x,x+dir*w0*0.5),tie-2*k,w0*0.5,4*k)};
  curtain(wx-22*k,1);curtain(wx+ww+22*k,-1);
  paintHolidayWindow(g,c,t,night);
  paintSillBooks(g,c);
  // mug on the sill
  const mx=wx+ww*0.84,my=wy+wh;
  g.fillStyle="rgb(230,222,205)";RR(g,mx-5*k,my-11*k,10*k,11*k,2*k);g.fill();g.strokeStyle="rgb(230,222,205)";g.lineWidth=1.8*k;g.beginPath();g.arc(mx+6*k,my-6*k,3*k,-1.3,1.3);g.stroke();
  for(let i=0;i<3;i++){const f=((t/2200)+i/3)%1;g.strokeStyle=`rgba(255,255,255,${0.35*(1-f)})`;g.lineWidth=1.2*k;g.beginPath();g.moveTo(mx-2*k+i*2*k,my-12*k-f*16*k);g.quadraticCurveTo(mx+2*k*Math.sin(f*8+i),my-16*k-f*16*k,mx-1*k+i*2*k,my-20*k-f*16*k);g.stroke()}
  // fireplace
  const top=floorY-fh;
  g.fillStyle="rgb(96,92,88)";g.fillRect(fx,top,fw,fh);
  for(const [x,y,rw2,rh2,v] of c.stones){g.fillStyle=rgb(mix([84,80,76],[150,144,136],v));g.beginPath();g.ellipse(x,y,rw2,rh2,0,0,6.283);g.fill()}
  const ox=fx+fw*0.22,ow=fw*0.56,oy=top+fh*0.36,oh=fh*0.64;
  g.fillStyle="rgb(28,20,16)";g.beginPath();g.moveTo(ox,floorY);g.lineTo(ox,oy+ow*0.2);g.quadraticCurveTo(ox+ow/2,oy-ow*0.12,ox+ow,oy+ow*0.2);g.lineTo(ox+ow,floorY);g.closePath();g.fill();
  g.fillStyle="rgb(96,64,40)";g.fillRect(fx-10*k,top-8*k,fw+20*k,9*k);
  g.fillStyle="rgb(110,104,98)";g.fillRect(fx-8*k,floorY-2*k,fw+16*k,7*k);
  paintHolidayHearth(g,c,t,night);
  // armchair with a plaid throw
  const cx=chairX;
  g.fillStyle="rgb(70,92,80)";RR(g,cx-45*k,floorY-80*k,90*k,56*k,12*k);g.fill();
  RR(g,cx-54*k,floorY-50*k,20*k,44*k,7*k);g.fill();RR(g,cx+34*k,floorY-50*k,20*k,44*k,7*k);g.fill();
  g.fillStyle="rgb(82,106,92)";RR(g,cx-38*k,floorY-40*k,76*k,20*k,6*k);g.fill();
  g.fillStyle="rgb(40,28,20)";g.fillRect(cx-46*k,floorY-6*k,4*k,6*k);g.fillRect(cx+42*k,floorY-6*k,4*k,6*k);
  g.fillStyle="rgb(168,58,48)";g.beginPath();g.moveTo(cx+30*k,floorY-56*k);g.lineTo(cx+56*k,floorY-52*k);g.lineTo(cx+52*k,floorY-12*k);g.lineTo(cx+36*k,floorY-16*k);g.closePath();g.fill();
  g.strokeStyle="rgba(240,220,190,.6)";g.lineWidth=1.4*k;for(const f of [0.35,0.7]){g.beginPath();g.moveTo(cx+30*k+26*k*f,floorY-56*k+4*k*f);g.lineTo(cx+36*k+16*k*f,floorY-16*k+4*k*f);g.stroke()}
  if(m)paintCabinPicture(g,c,m,t);
  // things from lately
  if(m)for(const name of m.show){const f=CABIN_DRAW[name];if(f){g.save();f.solid(g,t,c,(name===m.top?1.1:1)*popScale(name),m,night);g.restore()}}
  if(m&&m.show.some(x=>CATS[x]&&CATS[x].custom)){g.save();CUSTOM_CABIN.solid(g,t,c,1,m);g.restore()}
  paintPetCabin(g,c,t,s);
  // dusk: the room dims, except the window
  g.save();g.beginPath();g.rect(0,0,W,H);g.rect(gx,gy,gw,gh);g.clip("evenodd");g.fillStyle=`rgba(14,8,18,${dk})`;g.fillRect(0,0,W,H);g.restore();
  // firelight
  const fcx=fx+fw/2,fcy=floorY-fh*0.25;
  scene.hot.push({id:"fire",x:fcx,y:fcy,r:Math.max(38,fw*0.42)});const flare=1+0.8*tapBump("fire",1800);
  const fgl=g.createRadialGradient(fcx,fcy,0,fcx,fcy,H*1.1*fl*(1+0.3*(flare-1)));fgl.addColorStop(0,`rgba(255,150,60,${0.22+0.3*night})`);fgl.addColorStop(0.35,`rgba(255,140,60,${0.08+0.12*night})`);fgl.addColorStop(1,"rgba(255,140,60,0)");
  g.fillStyle=fgl;g.fillRect(0,0,W,H);
  g.fillStyle="rgb(60,38,24)";g.save();g.translate(fcx,floorY-4*k);g.rotate(0.12);g.fillRect(-ow*0.36,-3*k,ow*0.72,6*k);g.rotate(-0.24);g.fillRect(-ow*0.36,-8*k,ow*0.72,6*k);g.restore();
  ["#FF8A3D","#FFB347","#FFD36E"].forEach((col,i)=>{for(const dx of [-0.18,0,0.18]){const hh=(oh*0.42-i*oh*0.09+oh*0.06*Math.sin(t/110+i*2+dx*9))*fl*flare,w2=ow*(0.13-i*0.03)*(1+0.25*(flare-1));
    const bx=fcx+dx*ow;g.fillStyle=col;g.beginPath();g.moveTo(bx-w2,floorY-8*k);g.quadraticCurveTo(bx-w2*0.6,floorY-8*k-hh*0.6,bx+Math.sin(t/150+i+dx*5)*2*k,floorY-8*k-hh);g.quadraticCurveTo(bx+w2*0.6,floorY-8*k-hh*0.6,bx+w2,floorY-8*k);g.closePath();g.fill()}});
  if(m)for(const name of m.show){const f=CABIN_DRAW[name];if(f&&f.glow){g.save();f.glow(g,t,c,(name===m.top?1.1:1)*popScale(name),m,night);g.restore()}}
  // afternoon sun on the floor
  if(s.e>0.03){const a=0.1*Math.min(1,s.e*4),sh=(0.5-s.t)*160*k;g.fillStyle=`rgba(255,226,170,${a})`;g.beginPath();
    g.moveTo(gx+sh*0.5,floorY+3*k);g.lineTo(gx+gw+sh*0.5,floorY+3*k);g.lineTo(gx+gw+sh*1.4,H);g.lineTo(gx+sh*1.4,H);g.closePath();g.fill()}
  const sc=g.createLinearGradient(0,0,0,H*0.62);sc.addColorStop(0,"rgba(5,10,25,.38)");sc.addColorStop(1,"rgba(5,10,25,0)");g.fillStyle=sc;g.fillRect(0,0,W,H*0.62);
}
// A framed painting on the open wall beside the fireplace, of whatever you've done most lately.
// It only hangs when there's open wall (wider screens); on narrow ones the hero text covers that wall.
function paintCabinPicture(g,c,m,t){
  const {k,fx,floorY,fh}=c,room=fx-12*k;if(!c.pic&&room<110*k)return;
  const w=c.pic?c.pic.w:Math.min(room-26*k,190*k),h=w*0.78,x=c.pic?c.pic.x:(fx-w)/2-4*k,y=c.pic?c.pic.y:Math.max(scene.H*0.14,floorY-fh-h-70*k);
  // frame, mat, and a little shadow
  g.fillStyle="rgba(20,10,6,.35)";g.fillRect(x+4*k,y+5*k,w,h);
  g.fillStyle="rgb(150,108,60)";g.fillRect(x,y,w,h);g.fillStyle="rgb(196,150,82)";g.fillRect(x,y,w,3*k);g.fillRect(x,y,3*k,h);
  const f=8*k,ix=x+f,iy=y+f,iw=w-2*f,ih=h-2*f;g.fillStyle="rgb(242,234,216)";g.fillRect(ix,iy,iw,ih);
  const px=ix+5*k,py=iy+5*k,pw=iw-10*k,ph=ih-10*k;g.save();g.beginPath();g.rect(px,py,pw,ph);g.clip();
  (CABIN_ART[m.top]||CABIN_ART.nest)(g,px,py,pw,ph,k,t);g.restore();
  g.strokeStyle="rgba(60,40,20,.25)";g.lineWidth=1;g.strokeRect(px,py,pw,ph);
  // picture wire and nail
  g.strokeStyle="rgba(60,40,24,.6)";g.lineWidth=1*k;g.beginPath();g.moveTo(x+w*0.3,y);g.lineTo(x+w/2,y-14*k);g.lineTo(x+w*0.7,y);g.stroke();
  g.fillStyle="rgb(60,44,32)";g.beginPath();g.arc(x+w/2,y-14*k,2*k,0,6.283);g.fill();
}
const tri=(g,a,b,c2,col)=>{g.fillStyle=col;g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.lineTo(c2[0],c2[1]);g.closePath();g.fill()};
const CABIN_ART={
  // a stack of books and a teacup by a window
  read(g,x,y,w,h,k){
    g.fillStyle="#E9D9BE";g.fillRect(x,y,w,h);g.fillStyle="#C9DDE6";g.fillRect(x+w*0.55,y+h*0.1,w*0.36,h*0.5);
    g.strokeStyle="#8A6A48";g.lineWidth=2*k;g.strokeRect(x+w*0.55,y+h*0.1,w*0.36,h*0.5);g.beginPath();g.moveTo(x+w*0.73,y+h*0.1);g.lineTo(x+w*0.73,y+h*0.6);g.stroke();
    g.fillStyle="#A87A50";g.fillRect(x,y+h*0.72,w,h*0.28);
    const cols=["#5B7B4A","#8C4F3A","#3E6273","#9A7424","#6C527F"];cols.forEach((cl,i)=>{g.fillStyle=cl;g.fillRect(x+w*(0.12+(i%2)*0.02),y+h*(0.66-i*0.09),w*0.38,h*0.08)});
    g.fillStyle="#F4EEE2";g.beginPath();g.ellipse(x+w*0.68,y+h*0.72,w*0.09,h*0.025,0,0,6.283);g.fill();
    g.fillStyle="#F8F3EA";g.beginPath();g.moveTo(x+w*0.61,y+h*0.6);g.lineTo(x+w*0.75,y+h*0.6);g.quadraticCurveTo(x+w*0.74,y+h*0.71,x+w*0.68,y+h*0.71);g.quadraticCurveTo(x+w*0.62,y+h*0.71,x+w*0.61,y+h*0.6);g.fill();
    g.strokeStyle="#F8F3EA";g.lineWidth=2*k;g.beginPath();g.arc(x+w*0.765,y+h*0.645,h*0.035,-1.4,1.4);g.stroke();
  },
  // an embroidered sampler: flowers stitched on linen
  make(g,x,y,w,h,k){
    g.fillStyle="#EFE6D2";g.fillRect(x,y,w,h);
    g.strokeStyle="rgba(170,150,120,.25)";g.lineWidth=0.6;for(let i=0;i<w;i+=4*k){g.beginPath();g.moveTo(x+i,y);g.lineTo(x+i,y+h);g.stroke()}
    g.strokeStyle="#6E9A58";g.lineWidth=2*k;const bx=x+w/2,by=y+h*0.88;
    for(const [ex,ey] of [[-0.28,0.3],[0,0.18],[0.26,0.34],[-0.12,0.46],[0.14,0.5]]){g.beginPath();g.moveTo(bx,by);g.quadraticCurveTo(bx+ex*w*0.4,y+h*0.65,bx+ex*w,y+h*ey);g.stroke()}
    const fl=[["#D9706F",-0.28,0.3],["#E3A73F",0,0.18],["#B79BCB",0.26,0.34],["#E88AA6",-0.12,0.46],["#6DB2BE",0.14,0.5]];
    fl.forEach(([cl,ex,ey])=>{const cx=bx+ex*w,cy=y+h*ey,r=w*0.05;g.fillStyle=cl;for(let j=0;j<5;j++){const a=j*1.2566;g.beginPath();g.arc(cx+Math.cos(a)*r,cy+Math.sin(a)*r,r*0.7,0,6.283);g.fill()}g.fillStyle="#F6E3A0";g.beginPath();g.arc(cx,cy,r*0.5,0,6.283);g.fill()});
    g.strokeStyle="#C8443A";g.lineWidth=1.4*k;g.setLineDash([3*k,2*k]);g.strokeRect(x+5*k,y+5*k,w-10*k,h-10*k);g.setLineDash([]);
  },
  // a snowy trail winding up into the mountains
  wander(g,x,y,w,h,k){
    const sky=g.createLinearGradient(0,y,0,y+h);sky.addColorStop(0,"#9FC3DE");sky.addColorStop(1,"#E8EEF2");g.fillStyle=sky;g.fillRect(x,y,w,h);
    g.fillStyle="#F6E2A8";g.beginPath();g.arc(x+w*0.78,y+h*0.2,h*0.08,0,6.283);g.fill();
    tri(g,[x-w*0.1,y+h*0.7],[x+w*0.35,y+h*0.18],[x+w*0.8,y+h*0.7],"#8FA6BE");tri(g,[x+w*0.4,y+h*0.7],[x+w*0.72,y+h*0.28],[x+w*1.1,y+h*0.7],"#7D94AE");
    tri(g,[x+w*0.25,y+h*0.32],[x+w*0.35,y+h*0.18],[x+w*0.45,y+h*0.32],"#F4F6F8");tri(g,[x+w*0.64,y+h*0.38],[x+w*0.72,y+h*0.28],[x+w*0.8,y+h*0.38],"#F4F6F8");
    g.fillStyle="#F4F6F8";g.fillRect(x,y+h*0.66,w,h*0.34);
    g.strokeStyle="#C9B79A";g.lineWidth=3*k;g.beginPath();g.moveTo(x+w*0.3,y+h);g.quadraticCurveTo(x+w*0.65,y+h*0.85,x+w*0.45,y+h*0.76);g.quadraticCurveTo(x+w*0.3,y+h*0.7,x+w*0.52,y+h*0.66);g.stroke();
    for(const [tx,s] of [[0.1,1],[0.18,0.8],[0.84,1.1],[0.92,0.85]]){const bx=x+w*tx,by=y+h*0.86,th=h*0.32*s;tri(g,[bx-th*0.28,by],[bx,by-th],[bx+th*0.28,by],"#3E6A50");tri(g,[bx-th*0.18,by-th*0.5],[bx,by-th],[bx+th*0.18,by-th*0.5],"#F4F6F8")}
  },
  // a chickadee on a snowy branch, like a nature print
  learn(g,x,y,w,h,k){
    g.fillStyle="#EDE6D6";g.fillRect(x,y,w,h);
    g.strokeStyle="#6B4E36";g.lineWidth=4*k;g.lineCap="round";g.beginPath();g.moveTo(x,y+h*0.72);g.quadraticCurveTo(x+w*0.5,y+h*0.6,x+w,y+h*0.66);g.stroke();
    g.lineWidth=2*k;g.beginPath();g.moveTo(x+w*0.7,y+h*0.63);g.lineTo(x+w*0.85,y+h*0.48);g.stroke();g.lineCap="butt";
    g.fillStyle="#FFFFFF";g.beginPath();g.ellipse(x+w*0.5,y+h*0.6,w*0.3,h*0.03,0,Math.PI,0);g.fill();
    const bx=x+w*0.46,by=y+h*0.46,r=h*0.14;
    g.fillStyle="#8C8F92";g.beginPath();g.ellipse(bx-r*0.2,by,r*1.15,r*0.85,-0.2,0,6.283);g.fill();
    g.beginPath();g.moveTo(bx-r*1.1,by+r*0.1);g.lineTo(bx-r*2,by+r*0.5);g.lineTo(bx-r*1.9,by+r*0.1);g.closePath();g.fill();
    g.fillStyle="#F2E7D4";g.beginPath();g.ellipse(bx+r*0.1,by+r*0.3,r*0.8,r*0.55,0,0,6.283);g.fill();
    g.fillStyle="#1E1E22";g.beginPath();g.arc(bx+r*0.65,by-r*0.65,r*0.62,0,6.283);g.fill();
    g.fillStyle="#F8F6F0";g.beginPath();g.ellipse(bx+r*0.75,by-r*0.55,r*0.38,r*0.26,0,0,6.283);g.fill();
    g.fillStyle="#1E1E22";g.beginPath();g.moveTo(bx+r*1.2,by-r*0.75);g.lineTo(bx+r*1.55,by-r*0.65);g.lineTo(bx+r*1.2,by-r*0.55);g.closePath();g.fill();
    g.fillStyle="#1E1E22";g.beginPath();g.arc(bx+r*0.95,by-r*0.78,r*0.08,0,6.283);g.fill();
    g.strokeStyle="#5A4636";g.lineWidth=1.2*k;g.beginPath();g.moveTo(bx,by+r*0.8);g.lineTo(bx-r*0.1,by+r*1.15);g.moveTo(bx+r*0.3,by+r*0.8);g.lineTo(bx+r*0.25,by+r*1.15);g.stroke();
    g.fillStyle="#6B5A48";g.font=`${Math.max(8,6*k)}px "Source Serif 4",Georgia,serif`;g.textAlign="center";g.fillText("Poecile atricapillus",x+w/2,y+h*0.92);g.textAlign="start";
  },
  // a little cabin in the snow, lit up at night
  nest(g,x,y,w,h,k){
    g.fillStyle="#2C3A5E";g.fillRect(x,y,w,h);g.fillStyle="#F4F6F8";for(let i=0;i<18;i++){g.beginPath();g.arc(x+((i*53)%100)/100*w,y+((i*37)%60)/100*h,0.9*k,0,6.283);g.fill()}
    g.fillStyle="#E8EDF4";g.beginPath();g.moveTo(x,y+h*0.72);g.quadraticCurveTo(x+w*0.5,y+h*0.6,x+w,y+h*0.72);g.lineTo(x+w,y+h);g.lineTo(x,y+h);g.closePath();g.fill();
    const cx=x+w*0.5,cy=y+h*0.7,cw=w*0.32,ch=h*0.22;
    g.fillStyle="#7A4E32";g.fillRect(cx-cw/2,cy-ch,cw,ch);tri(g,[cx-cw*0.62,cy-ch],[cx,cy-ch-h*0.16],[cx+cw*0.62,cy-ch],"#F4F6F8");
    g.fillStyle="#5E3C28";g.fillRect(cx+cw*0.22,cy-ch-h*0.16,cw*0.12,h*0.12);
    g.fillStyle="#FFD27A";g.fillRect(cx-cw*0.36,cy-ch*0.7,cw*0.22,ch*0.34);g.fillRect(cx+cw*0.12,cy-ch*0.7,cw*0.22,ch*0.34);
    g.fillStyle="rgba(230,230,240,.5)";for(let i=0;i<3;i++){g.beginPath();g.arc(cx+cw*0.28+i*w*0.02,cy-ch-h*0.2-i*h*0.07,h*0.03+i*h*0.012,0,6.283);g.fill()}
    for(const [tx,s] of [[0.14,1],[0.86,0.9]]){const bx=x+w*tx,by=y+h*0.82,th=h*0.36*s;tri(g,[bx-th*0.3,by],[bx,by-th],[bx+th*0.3,by],"#2F5A44")}
  },
  // dreaming of summer: a lake at sunrise with a paddleboarder
  dream(g,x,y,w,h,k){
    const sky=g.createLinearGradient(0,y,0,y+h*0.55);sky.addColorStop(0,"#F3B98A");sky.addColorStop(1,"#F7DDB0");g.fillStyle=sky;g.fillRect(x,y,w,h*0.55);
    g.fillStyle="#FCE9B8";g.beginPath();g.arc(x+w*0.62,y+h*0.5,h*0.12,0,6.283);g.fill();
    tri(g,[x-w*0.1,y+h*0.56],[x+w*0.28,y+h*0.26],[x+w*0.66,y+h*0.56],"#9C8DAE");tri(g,[x+w*0.4,y+h*0.56],[x+w*0.8,y+h*0.3],[x+w*1.15,y+h*0.56],"#8A7CA0");
    const lake=g.createLinearGradient(0,y+h*0.55,0,y+h);lake.addColorStop(0,"#9CCFD4");lake.addColorStop(1,"#4F9AAA");g.fillStyle=lake;g.fillRect(x,y+h*0.55,w,h*0.45);
    g.fillStyle="rgba(252,233,184,.7)";for(let i=0;i<4;i++)g.fillRect(x+w*(0.55-i*0.02),y+h*(0.62+i*0.08),w*(0.14+i*0.04),1.2*k);
    const bx=x+w*0.32,by=y+h*0.8;g.fillStyle="#F0806E";g.beginPath();g.ellipse(bx,by,w*0.1,h*0.012+0.8*k,0,0,6.283);g.fill();
    g.strokeStyle="#2E3A48";g.lineWidth=1.6*k;g.beginPath();g.moveTo(bx-2*k,by);g.lineTo(bx-1*k,by-h*0.1);g.moveTo(bx+2*k,by);g.lineTo(bx+1*k,by-h*0.1);g.stroke();
    g.fillStyle="#3496C4";g.fillRect(bx-2.6*k,by-h*0.17,5.2*k,h*0.08);g.fillStyle="#2E3A48";g.beginPath();g.arc(bx,by-h*0.2,2.6*k,0,6.283);g.fill();
    g.strokeStyle="#2E3A48";g.lineWidth=1*k;g.beginPath();g.moveTo(bx+4*k,by-h*0.18);g.lineTo(bx+9*k,by+h*0.03);g.stroke();
  }
};
const CABIN_DRAW={
  read:{
    solid(g,t,c,z,m){const {k,floorY:fy,chairX:cx}=c,lx=cx-84*k,tx=cx-66*k;
      // The vector fallback supplies its own floor lamp and table.
      if(!c.layout){
        g.fillStyle="rgb(40,30,24)";g.fillRect(lx-1.2*k,fy-118*k*z,2.4*k,118*k*z);g.beginPath();g.ellipse(lx,fy-1*k,9*k,2.5*k,0,0,6.283);g.fill();
        g.fillStyle="rgb(214,190,150)";g.beginPath();g.moveTo(lx-9*k*z,fy-130*k*z);g.lineTo(lx+9*k*z,fy-130*k*z);g.lineTo(lx+15*k*z,fy-112*k*z);g.lineTo(lx-15*k*z,fy-112*k*z);g.closePath();g.fill();
        g.fillStyle="rgb(112,78,50)";g.beginPath();g.ellipse(tx,fy-34*k,12*k,3*k,0,0,6.283);g.fill();g.fillRect(tx-1.6*k,fy-34*k,3.2*k,34*k);g.fillRect(tx-7*k,fy-2*k,14*k,2*k);
        g.fillStyle="rgb(240,232,214)";RR(g,tx-1*k,fy-44*k,8*k,9*k,1.5*k);g.fill();g.strokeStyle="rgb(240,232,214)";g.lineWidth=1.6*k;g.beginPath();g.arc(tx+8*k,fy-40*k,2.6*k,-1.3,1.3);g.stroke();
        g.fillStyle="rgb(178,52,44)";g.fillRect(tx-1*k,fy-41*k,8*k,1.4*k);
        for(let i=0;i<2;i++){const f=((t/2200)+i/2)%1;g.strokeStyle=`rgba(255,255,255,${0.4*(1-f)})`;g.lineWidth=1*k;g.beginPath();g.moveTo(tx+2*k+i*2*k,fy-45*k-f*10*k);g.quadraticCurveTo(tx+4*k+2*k*Math.sin(f*8+i),fy-49*k-f*10*k,tx+3*k+i*2*k,fy-53*k-f*10*k);g.stroke()}
        for(let i=0;i<m.books;i++){g.fillStyle=SPINE_COLORS[i%SPINE_COLORS.length];g.fillRect(tx-10*k+(i%2)*1.5*k,fy-37*k-(i+1)*4*k,12*k,3.6*k)}
      }
      // her, curled up in the armchair under a plaid blanket
      const skin="rgb(226,176,136)",hair="rgb(96,62,40)";
      g.fillStyle=hair;g.beginPath();g.ellipse(cx,fy-76*k,11*k,13*k,0,0,6.283);g.fill();
      g.fillStyle="rgb(232,214,180)";RR(g,cx-14*k,fy-68*k,28*k,30*k,8*k);g.fill();
      g.strokeStyle="rgba(180,150,110,.6)";g.lineWidth=1*k;for(let i=-2;i<=2;i++){g.beginPath();g.moveTo(cx+i*5*k,fy-64*k);g.lineTo(cx+i*5*k,fy-40*k);g.stroke()}
      g.fillStyle=skin;g.fillRect(cx-3*k,fy-74*k,6*k,6*k);g.beginPath();g.arc(cx,fy-80*k,8*k,0,6.283);g.fill();
      g.fillStyle=hair;g.beginPath();g.arc(cx,fy-83*k,8.6*k,Math.PI*1.02,Math.PI*1.98);g.fill();g.beginPath();g.ellipse(cx-6*k,fy-80*k,3*k,5*k,0.2,0,6.283);g.fill();
      g.fillStyle="rgb(60,40,30)";g.beginPath();g.arc(cx-2.8*k,fy-78*k,0.9*k,0,6.283);g.arc(cx+2.8*k,fy-78*k,0.9*k,0,6.283);g.fill();
      g.fillStyle="rgba(230,120,110,.45)";g.beginPath();g.arc(cx-4.6*k,fy-75.5*k,1.6*k,0,6.283);g.arc(cx+4.6*k,fy-75.5*k,1.6*k,0,6.283);g.fill();
      // blanket over her lap, red plaid
      g.save();g.beginPath();g.moveTo(cx-34*k,fy-46*k);g.quadraticCurveTo(cx,fy-54*k,cx+30*k,fy-46*k);g.lineTo(cx+32*k,fy-20*k);g.lineTo(cx-36*k,fy-20*k);g.closePath();
      g.fillStyle="rgb(168,52,44)";g.fill();g.clip();g.strokeStyle="rgba(30,20,18,.35)";g.lineWidth=3*k;for(let i=-5;i<=5;i++){g.beginPath();g.moveTo(cx+i*8*k,fy-56*k);g.lineTo(cx+i*8*k,fy-18*k);g.stroke()}
      for(let j=0;j<4;j++){g.beginPath();g.moveTo(cx-40*k,fy-48*k+j*8*k);g.lineTo(cx+40*k,fy-48*k+j*8*k);g.stroke()}
      g.strokeStyle="rgba(240,210,150,.55)";g.lineWidth=0.8*k;for(let i=-5;i<=5;i++){g.beginPath();g.moveTo(cx+i*8*k+3*k,fy-56*k);g.lineTo(cx+i*8*k+3*k,fy-18*k);g.stroke()}g.restore();
      // fuzzy socks peeking out
      g.fillStyle="rgb(240,170,190)";g.beginPath();g.ellipse(cx-36*k,fy-24*k,5*k,3.4*k,0.3,0,6.283);g.ellipse(cx-34*k,fy-30*k,5*k,3.4*k,0.2,0,6.283);g.fill();
      // hands and an open book
      g.fillStyle=skin;g.beginPath();g.arc(cx-9*k,fy-50*k,2.6*k,0,6.283);g.arc(cx+9*k,fy-50*k,2.6*k,0,6.283);g.fill();
      g.save();g.translate(cx,fy-48*k);g.fillStyle="rgb(250,244,230)";
      g.beginPath();g.moveTo(0,0);g.lineTo(-11*k,-2*k);g.lineTo(-10*k,-11*k);g.lineTo(0,-9*k);g.closePath();g.fill();
      g.beginPath();g.moveTo(0,0);g.lineTo(11*k,-2*k);g.lineTo(10*k,-11*k);g.lineTo(0,-9*k);g.closePath();g.fill();
      g.strokeStyle="rgb(116,71,154)";g.lineWidth=1.4*k;g.beginPath();g.moveTo(0,0);g.lineTo(0,-9*k);g.stroke();g.restore();},
    glow(g,t,c,z,m,night){if(c.layout)return;const {k,floorY,chairX:cx}=c,lx=cx-84*k,ly=floorY-116*k*z;
      const r=g.createRadialGradient(lx,ly,0,lx,ly,120*k);r.addColorStop(0,warm(0.25+0.45*night));r.addColorStop(1,warm(0));g.fillStyle=r;g.fillRect(lx-120*k,ly-120*k,240*k,240*k);
      g.fillStyle=`rgba(255,224,170,${0.55+0.45*night})`;g.beginPath();g.moveTo(lx-9*k*z,floorY-130*k*z);g.lineTo(lx+9*k*z,floorY-130*k*z);g.lineTo(lx+15*k*z,floorY-112*k*z);g.lineTo(lx-15*k*z,floorY-112*k*z);g.closePath();g.fill()}
  },
  make:{
    solid(g,t,c,z){const {k,wx,wy,ww}=c,rod=wy-9*k,n=5;
      const shapes=["star","tree","mitten","heart","hoop"],cols=["#E3B04B","#4E8A5A","#C8443A","#E88AA6","#F2E8D2"];
      for(let i=0;i<n;i++){const x=wx+ww*(0.12+i*0.19),len=(40+((i*13)%3)*18)*k*z,sw=Math.sin(t/900+i*1.3)*0.06;
        g.save();g.translate(x,rod);g.rotate(sw);g.strokeStyle="rgba(240,230,210,.8)";g.lineWidth=0.8*k;g.beginPath();g.moveTo(0,0);g.lineTo(0,len);g.stroke();
        g.translate(0,len+10*k*z);const s=10*k*z,col=cols[i];g.fillStyle=col;
        if(shapes[i]==="star"){g.beginPath();for(let j=0;j<10;j++){const a=-Math.PI/2+j*Math.PI/5,r=j%2?s*0.45:s;g.lineTo(Math.cos(a)*r,Math.sin(a)*r)}g.closePath();g.fill()}
        if(shapes[i]==="tree"){g.beginPath();g.moveTo(0,-s);g.lineTo(s*0.8,s*0.7);g.lineTo(-s*0.8,s*0.7);g.closePath();g.fill();g.fillStyle="#7A5236";g.fillRect(-s*0.15,s*0.7,s*0.3,s*0.35);
          g.fillStyle="#E3B04B";for(const [a,b] of [[-0.2,0],[0.3,0.35],[-0.4,0.45]]){g.beginPath();g.arc(a*s,b*s,s*0.12,0,6.283);g.fill()}}
        if(shapes[i]==="mitten"){g.beginPath();g.ellipse(0,0,s*0.55,s*0.8,0,0,6.283);g.fill();g.beginPath();g.ellipse(-s*0.55,s*0.05,s*0.22,s*0.38,-0.5,0,6.283);g.fill();g.fillStyle="#F2E8D2";g.fillRect(-s*0.6,s*0.6,s*1.2,s*0.35)}
        if(shapes[i]==="heart"){g.beginPath();g.moveTo(0,s*0.8);g.bezierCurveTo(-s*1.2,-s*0.1,-s*0.5,-s*0.95,0,-s*0.3);g.bezierCurveTo(s*0.5,-s*0.95,s*1.2,-s*0.1,0,s*0.8);g.fill()}
        if(shapes[i]==="hoop"){g.beginPath();g.arc(0,0,s*0.85,0,6.283);g.fill();g.strokeStyle="#B88C5A";g.lineWidth=1.6*k;g.stroke();
          g.strokeStyle="#5A8040";g.lineWidth=0.8*k;g.beginPath();g.moveTo(0,s*0.45);g.lineTo(0,-s*0.1);g.stroke();
          [["#D98C72",0,-0.3],["#E3A73F",-0.3,-0.05],["#B79BCB",0.3,-0.05]].forEach(([cl,a,b])=>{g.fillStyle=cl;g.beginPath();g.arc(a*s,b*s,s*0.17,0,6.283);g.fill()})}
        g.fillStyle="rgba(255,255,255,.5)";g.beginPath();g.arc(0,0,s*0.1,0,6.283);g.fill();g.restore()}}
  },
  wander:{
    solid(g,t,c,z){const {k,fx,fw,floorY}=c,bx=fx+fw+22*k;
      for(const dx of [0,13*k]){g.fillStyle="rgb(70,46,32)";g.beginPath();g.moveTo(bx+dx,floorY-20*k*z);g.lineTo(bx+dx+8*k,floorY-20*k*z);g.lineTo(bx+dx+8*k,floorY-6*k);g.lineTo(bx+dx+15*k,floorY-4*k);g.lineTo(bx+dx+15*k,floorY);g.lineTo(bx+dx,floorY);g.closePath();g.fill();
        g.fillStyle="rgb(168,58,48)";g.fillRect(bx+dx-0.5*k,floorY-24*k*z,9*k,4.5*k)}
      const sx=bx+44*k;
      for(const [dx,rot] of [[0,-0.12],[10*k,-0.05]]){g.save();g.translate(sx+dx,floorY-30*k*z);g.rotate(rot);g.strokeStyle="rgb(120,86,56)";g.lineWidth=2.2*k;
        g.beginPath();g.ellipse(0,0,8*k,30*k*z,0,0,6.283);g.stroke();g.lineWidth=0.8*k;g.strokeStyle="rgba(200,180,150,.8)";
        for(let y=-20;y<=20;y+=8){g.beginPath();g.moveTo(-7*k,y*k*z);g.lineTo(7*k,(y+4)*k*z);g.stroke()}g.restore()}
      // red puffy coat and a beanie on a wall hook
      const hx=sx+34*k,hy=floorY-62*k;
      g.fillStyle="rgb(60,44,32)";g.fillRect(hx-6*k,hy-2*k,12*k,3*k);g.fillRect(hx-1*k,hy-1*k,2*k,5*k);
      g.fillStyle="rgb(196,58,50)";RR(g,hx-10*k,hy+3*k,20*k,36*k*z,5*k);g.fill();
      g.strokeStyle="rgba(120,30,26,.6)";g.lineWidth=1.2*k;for(let j=1;j<5;j++){g.beginPath();g.moveTo(hx-10*k,hy+3*k+j*7*k*z);g.lineTo(hx+10*k,hy+3*k+j*7*k*z);g.stroke()}
      g.beginPath();g.moveTo(hx,hy+5*k);g.lineTo(hx,hy+38*k*z);g.stroke();
      g.fillStyle="rgb(160,44,40)";RR(g,hx-14*k,hy+6*k,5*k,26*k*z,2.5*k);g.fill();RR(g,hx+9*k,hy+6*k,5*k,26*k*z,2.5*k);g.fill();
      g.fillStyle="rgb(60,110,96)";g.beginPath();g.arc(hx,hy+1*k,6*k,Math.PI,0);g.fill();g.fillRect(hx-6.4*k,hy,12.8*k,2.6*k);
      g.fillStyle="rgb(240,232,214)";g.beginPath();g.arc(hx,hy-5.6*k,2.4*k,0,6.283);g.fill();}
  },
  learn:{
    solid(g,t,c,z){const {k,wx,ww,floorY,chairX:cx}=c,tree=Math.min(scene.W-24*k,wx+ww-4*k),x=(cx+54*k+tree-18*k)/2;
      // brass telescope on a tripod, aimed out the window
      g.strokeStyle="rgb(70,52,38)";g.lineWidth=1.8*k;const hy=floorY-40*k*z;
      g.beginPath();g.moveTo(x,hy);g.lineTo(x-12*k,floorY);g.moveTo(x,hy);g.lineTo(x+12*k,floorY);g.moveTo(x,hy);g.lineTo(x+2*k,floorY);g.stroke();
      g.save();g.translate(x,hy);g.rotate(-0.62);
      g.fillStyle="rgb(196,150,72)";RR(g,-14*k,-3.6*k,34*k*z,7.2*k,2*k);g.fill();
      g.fillStyle="rgb(226,186,100)";g.fillRect(-14*k,-3.6*k,34*k*z,1.6*k);
      g.fillStyle="rgb(150,110,52)";g.fillRect(20*k*z-2*k,-4.6*k,4*k,9.2*k);g.fillRect(-16*k,-2.4*k,3*k,4.8*k);
      g.fillStyle="rgb(170,220,255)";g.fillRect(20*k*z+1.6*k,-3.4*k,1.2*k,6.8*k);g.restore();
      g.fillStyle="rgb(70,52,38)";g.beginPath();g.arc(x,hy,2.2*k,0,6.283);g.fill();}
  },
  nest:{
    solid(g,t,c,z){const {k,wx,wy,ww,wh}=c;
      const px=wx+ww*0.14,py=wy+wh;g.fillStyle="rgb(178,96,62)";g.beginPath();g.moveTo(px-7*k,py-11*k);g.lineTo(px+7*k,py-11*k);g.lineTo(px+5*k,py);g.lineTo(px-5*k,py);g.closePath();g.fill();
      g.fillStyle="rgb(86,132,72)";for(const [dx,dy,r] of [[-4,-16,5],[4,-17,5],[0,-22,5.5],[-7,-21,3.5],[7,-22,3.5]]){g.beginPath();g.ellipse(px+dx*k,py+dy*k*z,r*k*0.7,r*k,dx*0.08,0,6.283);g.fill()} }
  },
  dream:{
    solid(g,t,c,z){const {k,wx,wy,wh,floorY}=c;
      // a floor globe, slowly turning
      const x=wx-40*k,gr=17*k*z,gy=floorY-58*k*z;
      g.fillStyle="rgb(96,64,40)";g.beginPath();g.ellipse(x,floorY-1.5*k,14*k,3*k,0,0,6.283);g.fill();
      g.strokeStyle="rgb(96,64,40)";g.lineWidth=2.4*k;g.beginPath();g.moveTo(x,floorY-2*k);g.lineTo(x,gy+gr+4*k);g.moveTo(x-10*k,floorY-1*k);g.lineTo(x,floorY-22*k);g.lineTo(x+10*k,floorY-1*k);g.stroke();
      g.save();g.beginPath();g.arc(x,gy,gr,0,6.283);g.fillStyle="rgb(96,156,186)";g.fill();g.clip();
      const sp=reduceMotion?0:(t/9000)%1;g.fillStyle="rgb(150,182,110)";
      for(const [u,v,rx,ry] of [[0.1,-0.35,0.32,0.28],[0.25,0.3,0.2,0.42],[0.62,-0.3,0.42,0.3],[0.7,0.25,0.16,0.3],[0.9,0.45,0.2,0.14]])for(const off of [0,1]){
        const ux=((u+sp+off)%2)-1;g.beginPath();g.ellipse(x+ux*gr*2,gy+v*gr,rx*gr,ry*gr,0.3,0,6.283);g.fill()}
      g.fillStyle="rgba(255,255,255,.25)";g.beginPath();g.ellipse(x-gr*0.35,gy-gr*0.4,gr*0.35,gr*0.2,-0.6,0,6.283);g.fill();g.restore();
      g.strokeStyle="rgb(196,150,72)";g.lineWidth=2*k;g.beginPath();g.arc(x,gy,gr+3*k,Math.PI*0.62,Math.PI*2.38);g.stroke();
      g.fillStyle="rgb(196,150,72)";g.beginPath();g.arc(x,gy-gr-3*k,1.8*k,0,6.283);g.fill();
      // a dream board under the window: lake postcard, trail map, a circled date, a checklist
      const bw=58*k*z,bh=40*k*z,bx=wx+12*k,by=wy+wh+12*k,u=bw/58;
      g.fillStyle="rgb(112,78,50)";g.fillRect(bx-2*k,by-2*k,bw+4*k,bh+4*k);
      g.fillStyle="rgb(198,156,108)";g.fillRect(bx,by,bw,bh);
      g.fillStyle="rgba(150,110,70,.45)";for(let i=0;i<26;i++){const px=bx+((i*37)%56+1)*u,py=by+((i*23)%38+1)*u;g.fillRect(px,py,0.9*k,0.9*k)}
      const pin=(x,y,col)=>{g.fillStyle=col;g.beginPath();g.arc(x,y,1.5*k,0,6.283);g.fill();g.fillStyle="rgba(255,255,255,.55)";g.beginPath();g.arc(x-0.5*k,y-0.5*k,0.5*k,0,6.283);g.fill()};
      const card=(x,y,w,h,rot,draw)=>{g.save();g.translate(x+w/2,y+h/2);g.rotate(rot);g.translate(-w/2,-h/2);g.fillStyle="rgba(40,24,14,.25)";g.fillRect(1*k,1*k,w,h);draw(w,h);g.restore()};
      // lake postcard
      card(bx+3*u,by+3*u,22*u,15*u,-0.06,(w,h)=>{g.fillStyle="rgb(250,246,236)";g.fillRect(0,0,w,h);
        g.fillStyle="rgb(150,196,226)";g.fillRect(1.5*u,1.5*u,w-3*u,h*0.45);g.fillStyle="rgb(96,130,150)";g.beginPath();g.moveTo(1.5*u,h*0.55);g.lineTo(w*0.35,h*0.25);g.lineTo(w*0.6,h*0.5);g.lineTo(w*0.8,h*0.3);g.lineTo(w-1.5*u,h*0.55);g.closePath();g.fill();
        g.fillStyle="rgb(86,150,170)";g.fillRect(1.5*u,h*0.55,w-3*u,h*0.45-1.5*u);g.fillStyle="rgb(240,128,110)";g.fillRect(w*0.55,h*0.72,5*u,0.9*u)});
      pin(bx+14*u,by+3.5*u,"rgb(200,64,52)");
      // trail map with a red dotted route
      card(bx+28*u,by+2.5*u,26*u,17*u,0.04,(w,h)=>{g.fillStyle="rgb(236,226,198)";g.fillRect(0,0,w,h);
        g.fillStyle="rgb(168,196,140)";g.beginPath();g.ellipse(w*0.3,h*0.4,w*0.22,h*0.28,0,0,6.283);g.fill();
        g.fillStyle="rgb(150,196,206)";g.beginPath();g.ellipse(w*0.72,h*0.62,w*0.18,h*0.22,0.4,0,6.283);g.fill();
        g.strokeStyle="rgb(196,58,50)";g.lineWidth=0.9*k;g.setLineDash([2*k,1.6*k]);g.beginPath();g.moveTo(w*0.1,h*0.85);g.quadraticCurveTo(w*0.35,h*0.1,w*0.6,h*0.45);g.quadraticCurveTo(w*0.7,h*0.55,w*0.82,h*0.3);g.stroke();g.setLineDash([]);
        g.fillStyle="rgb(196,58,50)";g.beginPath();g.arc(w*0.82,h*0.3,1.4*k,0,6.283);g.fill()});
      pin(bx+41*u,by+3*u,"rgb(224,160,48)");
      // calendar page with a circled summer date
      card(bx+5*u,by+21*u,19*u,16*u,0.05,(w,h)=>{g.fillStyle="rgb(255,252,246)";g.fillRect(0,0,w,h);g.fillStyle="rgb(196,58,50)";g.fillRect(0,0,w,4*u);
        g.fillStyle="rgba(90,80,70,.5)";for(let r=0;r<3;r++)for(let q=0;q<5;q++)g.fillRect(2*u+q*3.4*u,6.5*u+r*3*u,1.6*u,1.2*u);
        g.strokeStyle="rgb(196,58,50)";g.lineWidth=0.9*k;g.beginPath();g.ellipse(2.8*u+3*3.4*u,7.1*u+3*u,2.4*u,1.8*u,0,0,6.283);g.stroke()});
      pin(bx+14.5*u,by+22*u,"rgb(86,150,170)");
      // sticky note checklist
      card(bx+31*u,by+22*u,15*u,15*u,-0.07,(w,h)=>{g.fillStyle="rgb(252,226,120)";g.fillRect(0,0,w,h);
        for(let r=0;r<3;r++){g.strokeStyle="rgba(90,70,40,.7)";g.lineWidth=0.6*k;g.strokeRect(2*u,3*u+r*4*u,2.2*u,2.2*u);g.fillStyle="rgba(90,70,40,.45)";g.fillRect(5.6*u,3.8*u+r*4*u,7*u,0.8*u)}
        g.strokeStyle="rgb(196,58,50)";g.lineWidth=0.8*k;g.beginPath();g.moveTo(2.2*u,4.2*u);g.lineTo(3*u,5*u);g.lineTo(4.6*u,2.6*u);g.stroke()});
      pin(bx+38.5*u,by+22.5*u,"rgb(240,128,164)");
      // a little red string between the postcard and the map
      g.strokeStyle="rgba(196,58,50,.8)";g.lineWidth=0.6*k;g.beginPath();g.moveTo(bx+14*u,by+3.5*u);g.quadraticCurveTo(bx+27*u,by+10*u,bx+41*u,by+3*u);g.stroke();}
  }
};

// Games by the fire: a controller and a bowl of popcorn on the rug.
CABIN_DRAW.play={
  // on the armchair cushion, or on the rug in front of it when she's curled up reading there
  spot(c,m){const {k,floorY,chairX}=c;return m&&m.show.includes("read")?{x:chairX-8*k,y:floorY+18*k,k:k*1.6}:{x:chairX-14*k,y:floorY-38*k,k:k*1.7}},
  solid(g,t,c,z,m){const {x,y,k}=this.spot(c,m),u=k*z;
    g.fillStyle="rgba(20,10,6,.3)";g.beginPath();g.ellipse(x,y+5*u,14*u,2.6*u,0,0,6.283);g.fill();
    // controller
    g.fillStyle="rgb(46,48,58)";g.beginPath();g.ellipse(x-6*u,y+1*u,5.5*u,4.6*u,0.3,0,6.283);g.ellipse(x+6*u,y+1*u,5.5*u,4.6*u,-0.3,0,6.283);g.fill();
    RR(g,x-8*u,y-3.6*u,16*u,6*u,2.6*u);g.fill();
    g.fillStyle="rgb(96,100,112)";g.beginPath();g.arc(x-5*u,y,1.6*u,0,6.283);g.arc(x+3*u,y+2*u,1.6*u,0,6.283);g.fill();
    [[x+6.5*u,y-1.8*u,"rgb(214,92,86)"],[x+8.4*u,y,"rgb(96,156,214)"],[x+4.6*u,y,"rgb(232,190,80)"],[x+6.5*u,y+1.8*u,"rgb(110,180,110)"]].forEach(([a,b,col])=>{g.fillStyle=col;g.beginPath();g.arc(a,b,0.8*u,0,6.283);g.fill()});
    // popcorn
    const px=x+20*u;g.fillStyle="rgb(250,244,226)";for(const [dx,dy,r] of [[-4,-4,2.4],[0,-5.4,2.6],[4,-4,2.3],[-2,-3,2.2],[2.4,-2.6,2.2]]){g.beginPath();g.arc(px+dx*u,y+dy*u,r*u,0,6.283);g.fill()}
    g.fillStyle="rgb(196,58,50)";g.beginPath();g.moveTo(px-7*u,y-3*u);g.lineTo(px+7*u,y-3*u);g.lineTo(px+5*u,y+4*u);g.lineTo(px-5*u,y+4*u);g.closePath();g.fill();
    g.fillStyle="rgb(250,244,226)";g.fillRect(px-6.4*u,y-1*u,12.8*u,1.2*u);
  },
  glow(g,t,c,z,m,night){const {x,y,k}=this.spot(c,m),u=k*z;
    g.fillStyle=`rgba(120,190,255,${0.55+0.35*Math.sin(t/700)})`;g.beginPath();g.arc(x,y-2.4*u,0.9*u,0,6.283);g.fill();
    if(night>0.1){const r=g.createRadialGradient(x,y-2*u,0,x,y-2*u,10*u);r.addColorStop(0,`rgba(120,190,255,${0.35*night})`);r.addColorStop(1,"rgba(120,190,255,0)");g.fillStyle=r;g.fillRect(x-10*u,y-12*u,20*u,20*u)}
  }
};
// Soup on the hearth: a cast-iron pot by the fire, steaming.
CABIN_DRAW.cook={
  spot(c){const {k,fx,fw,floorY}=c;return {x:fx+fw*0.86,y:floorY,k:k*1.6}},
  solid(g,t,c,z){const {x,y,k}=this.spot(c),u=k*z;
    g.fillStyle="rgba(20,10,6,.35)";g.beginPath();g.ellipse(x,y+1*u,15*u,2.6*u,0,0,6.283);g.fill();
    g.fillStyle="rgb(38,36,38)";RR(g,x-12*u,y-15*u,24*u,15*u,5*u);g.fill();
    g.fillRect(x-14.5*u,y-13*u,3*u,3*u);g.fillRect(x+11.5*u,y-13*u,3*u,3*u);
    g.fillStyle="rgb(54,52,56)";g.beginPath();g.ellipse(x,y-15*u,13*u,3*u,0,Math.PI,0);g.fill();g.fillRect(x-2.5*u,y-20*u,5*u,2.4*u);
    g.fillStyle="rgba(255,255,255,.12)";g.fillRect(x-9*u,y-11*u,2*u,7*u);
    // wooden spoon leaning on the pot
    g.strokeStyle="rgb(196,150,98)";g.lineWidth=1.6*u;g.lineCap="round";g.beginPath();g.moveTo(x+8*u,y-16*u);g.lineTo(x+18*u,y-30*u);g.stroke();g.lineCap="butt";
    g.fillStyle="rgb(196,150,98)";g.beginPath();g.ellipse(x+7*u,y-14.5*u,2*u,3*u,0.6,0,6.283);g.fill();
  },
  glow(g,t,c,z,m,night){const {x,y,k}=this.spot(c),u=k*z;
    for(let i=0;i<4;i++){const f=((t/2000)+i/4)%1;g.fillStyle=`rgba(250,246,240,${0.55*(1-f)})`;g.beginPath();
      g.arc(x-3*u+Math.sin(f*6+i)*4*u+f*5*u,y-22*u-f*34*u,(2.4+f*6)*u,0,6.283);g.fill()}
  }
};

// ---------- the scene remembers ----------
// What you've spent your afternoons on lately shows up around the cabin.
// Last 30 days of the journal, weighted by each idea's length and how recent it was.
// Preview any scene with ?scene=read (or make, wander, learn, nest, dream, play, cook, all).
const MOOD_LINES={read:"Lately: a lot of reading by the fire",make:"Lately: making things for you",wander:"Lately: plenty of fresh air",
  learn:"Lately: learning something new",nest:"Lately: making the house yours",dream:"Lately: dreaming up summer",
  play:"Lately: a few good hours of games",cook:"Lately: something good cooking"};
const MOOD_SEASON={
  cabin:{read:"Lately: curled up with a good book",make:"Lately: making ornaments by the fire",wander:"Lately: boots by the door, plenty of fresh air",learn:"Lately: stargazing and learning something new",nest:"Lately: making the cabin cozy",dream:"Lately: dreaming up summer and the year ahead",play:"Lately: games by the fire",cook:"Lately: soup on the hearth"},
  spring:{read:"Lately: a good book with the window open",make:"Lately: making things in the sunshine",wander:"Lately: out on the bike, plenty of fresh air",learn:"Lately: learning something new",nest:"Lately: freshening up the house",dream:"Lately: dreaming big",play:"Lately: board games",cook:"Lately: strawberry pie and lemonade"},
  lake:{read:"Lately: long reads on long days",make:"Lately: making things in the sunshine",wander:"Lately: out on the water, plenty of fresh air",learn:"Lately: learning something new",nest:"Lately: making home feel like summer",dream:"Lately: dreaming of the next paddle",play:"Lately: summer games",cook:"Lately: dinner on the grill"},
  fall:{read:"Lately: cozy with a good book",make:"Lately: carving and making things",wander:"Lately: crunching through the leaves",learn:"Lately: learning something new",nest:"Lately: making home feel like fall",dream:"Lately: dreaming big",play:"Lately: games on cool evenings",cook:"Lately: chili weather cooking"}
};
function computeMood(){
  let force=null;try{force=new URLSearchParams(location.search).get("scene")}catch(e){}
  if(force==="all")scene.mood={top:"read",show:Object.keys(CATS)};
  else if(force&&CATS[force])scene.mood={top:force,show:[force]};
  else{
    const w={};
    for(const j of state.journal){const a=daysAgo(j.date);if(a<0||a>30||!CATS[j.cat])continue;
      const f=a<=7?1:a<=14?0.6:0.35,i=findIdea(j.id);w[j.cat]=(w[j.cat]||0)+f*((i&&i.mins)||45)}
    for(const b of state.books)if(b.status==="done"&&b.finished){const a=daysAgo(b.finished);if(a>=0&&a<=30)w.read=(w.read||0)+60}
    const tot=Object.values(w).reduce((a,b)=>a+b,0);
    if(!tot)scene.mood=null;
    else{const order=Object.keys(w).sort((a,b)=>w[b]-w[a]);scene.mood={top:order[0],show:order.filter((k,i)=>i===0||w[k]/tot>=0.15).slice(0,4)}}
  }
  const yr=String(new Date().getFullYear());
  if(scene.mood)scene.mood.books=Math.max(1,Math.min(6,state.books.filter(b=>b.status==="done"&&(b.finished||"").slice(0,4)===yr).length));
  const chip=$("moodchip");
  const lines=Object.assign({},MOOD_LINES,MOOD_SEASON[seasonKind()]||{});
  const moodLine=scene.mood?lines[scene.mood.top]:"";
  $("moodtext").textContent=moodLine||"";chip.hidden=!moodLine;
}
const warm=a=>`rgba(255,200,115,${a})`;
function hex(h){return [parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)]}
function pumpkin(g,x,y,r,col,D){
  g.fillStyle=D(col);for(const dx of [-0.55,0.55,0]){g.beginPath();g.ellipse(x+dx*r,y-r*0.8,r*(dx?0.62:0.7),r*0.8,0,0,6.283);g.fill()}
  g.strokeStyle=D(mix(col,[60,30,10],0.35));g.lineWidth=r*0.08;for(const dx of [-0.3,0.3]){g.beginPath();g.ellipse(x+dx*r,y-r*0.8,r*0.28,r*0.78,0,0,6.283);g.stroke()}
  g.fillStyle=D([96,110,52]);g.fillRect(x-r*0.08,y-r*1.75,r*0.18,r*0.3);
}
// Preview another time of day with ?hour=13 (or 6.5 for 6:30).
function previewHour(){let h=null;try{h=new URLSearchParams(location.search).get("hour")}catch(e){}h=parseFloat(h);return h>=0&&h<24?h:null}
// ---------- weather in the scene ----------
// Turned on per device in Supplies > Weather. Your rough location (rounded to about 7 miles)
// goes to Open-Meteo, a free forecast service with no account. Refreshed every 30 minutes.
// Preview with ?weather=clear|partly|cloudy|fog|rain|snow|storm (add &wind=1 for a windy day).
const WXK="wayfinder.weather";
function wxLoad(){try{return JSON.parse(localStorage.getItem(WXK)||"null")||{}}catch(e){return {}}}
function wxStore(o){try{localStorage.setItem(WXK,JSON.stringify(o))}catch(e){}}
function wxKind(code){
  if(code===0||code===1)return "clear";if(code===2)return "partly";if(code===3)return "cloudy";
  if(code===45||code===48)return "fog";if(code>=95)return "storm";
  if((code>=71&&code<=77)||code===85||code===86)return "snow";
  if(code>=51)return "rain";return "clear";
}
const WX_WORDS={clear:"clear",partly:"partly cloudy",cloudy:"cloudy",fog:"foggy",rain:"rain",snow:"snow",storm:"storms"};
function wxPreview(){let k=null,w=null;try{const q=new URLSearchParams(location.search);k=q.get("weather");w=q.get("wind")}catch(e){}
  return k&&WX_WORDS[k]?{kind:k,wind:w==="1"?1:0,temp:null,heavy:k==="storm"}:null}
function applyWx(){
  const wasBad=!!badWeather();
  const pv=wxPreview(),st=wxLoad();let wx=pv;
  if(!wx&&st.on&&st.cur&&Date.now()-(st.at||0)<3*3600e3){const c=st.cur,kind=wxKind(c.code);
    wx={kind,wind:clamp01((c.wind-12)/18),temp:c.temp,heavy:[65,67,75,82,86,99].includes(c.code)||kind==="storm"}}
  scene.wx=wx;
  sunAt=st.on&&st.lat!=null?[st.lat,st.lon]:null;
  if(scene.sun)updateSun();
  if(!wasBad&&badWeather()&&state.current&&!state.current.started&&state.where!=="out"){const c=findIdea(state.current.id);if(c&&c.where==="out"){draw(c.id);save();renderAll()}}
  renderWxPanel();renderNextSteps();renderWindow();
}
async function wxRefresh(force){
  const st=wxLoad();if(!st.on||st.lat==null){applyWx();return}
  if(!force&&st.at&&Date.now()-st.at<30*60e3){applyWx();return}
  renderWxPanel();
  // A reply that arrives after the town was changed, or weather turned off, is dropped.
  const keep=fill=>{const now=wxLoad();if(!now.on||now.lat!==st.lat||now.lon!==st.lon)return;fill(now);wxStore(now)};
  const ac=window.AbortController?new AbortController():null,to=setTimeout(()=>ac&&ac.abort(),10000);
  try{
    const u="https://api.open-meteo.com/v1/forecast?latitude="+st.lat+"&longitude="+st.lon+"&current=temperature_2m,weather_code,wind_speed_10m&hourly=temperature_2m,precipitation_probability,weather_code,wind_speed_10m&forecast_days=2&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=auto";
    const r=await fetch(u,ac?{signal:ac.signal}:undefined);if(!r.ok)throw new Error("weather "+r.status);const j=await r.json();
    const h=j.hourly;
    keep(now=>{
      now.cur={temp:Math.round(j.current.temperature_2m),code:j.current.weather_code,wind:j.current.wind_speed_10m};
      now.hours=h&&Array.isArray(h.time)?h.time.map((t,k)=>[t,h.temperature_2m[k],(h.precipitation_probability||[])[k],h.weather_code[k],h.wind_speed_10m[k]]):[];
      now.at=Date.now();delete now.err;
    });
  }catch(e){keep(now=>{now.err=Date.now()})}
  clearTimeout(to);
  applyWx();
}
function wxUseLocation(){
  const msg=$("wx-status");
  if(!navigator.geolocation){msg.textContent="This browser can't share a location.";return}
  msg.textContent="Asking for your location…";
  navigator.geolocation.getCurrentPosition(pos=>{
    const st=wxLoad();st.on=true;st.lat=Math.round(pos.coords.latitude*10)/10;st.lon=Math.round(pos.coords.longitude*10)/10;st.at=0;wxStore(st);
    msg.textContent="Getting today's weather…";wxRefresh(true);
  },()=>{msg.textContent="Location wasn't shared, so the scene stays fair-weather. You can allow it in your browser settings and try again."},{maximumAge:6*3600e3,timeout:15000});
}
// A town typed by hand, for people who'd rather not share a location.
async function wxUseTown(name){
  const msg=$("wx-status");msg.textContent="Looking up "+name+"…";
  try{
    const r=await fetch("https://geocoding-api.open-meteo.com/v1/search?count=1&language=en&format=json&name="+encodeURIComponent(name));
    if(!r.ok)throw new Error("geocoding "+r.status);const hit=((await r.json()).results||[])[0];
    if(!hit){msg.textContent="No town by that name. Try the nearest larger one.";return}
    wxStore({on:true,lat:Math.round(hit.latitude*10)/10,lon:Math.round(hit.longitude*10)/10,place:String(hit.name).slice(0,60),at:0});
    wxRefresh(true);
  }catch(e){msg.textContent="Couldn't look that up just now. Check your connection and try again."}
}
// The longest dry, mild, calm stretch of daylight left today, or null. Old forecasts aren't used.
function dryWindow(){
  const st=wxLoad(),now=new Date();
  if(!st.on||!Array.isArray(st.hours)||!(Date.now()-(st.at||0)<6*3600e3))return null;
  const sun=sunTimes(now),day=today(),good=[];
  for(const [t,temp,pop,code,wind] of st.hours){
    if(typeof t!=="string"||t.slice(0,10)!==day)continue;
    const h=+t.slice(11,13),kind=wxKind(code);
    if(h+1<=now.getHours()+now.getMinutes()/60||h<sun.rise||h>sun.set-0.5)continue;
    if(["clear","partly","cloudy"].includes(kind)&&!(pop>=30)&&temp>=35&&temp<=90&&!(wind>=18))good.push(h);
  }
  let best=null,run=null;
  for(const h of good){run=run&&h===run.to?{from:run.from,to:h+1}:{from:h,to:h+1};if(!best||run.to-run.from>best.to-best.from)best=run}
  if(!best)return {none:true,at:st.at};
  return {from:Math.max(best.from,now.getHours()+now.getMinutes()/60),to:Math.min(best.to,sun.set),now:best.from<=now.getHours(),at:st.at};
}
function wxTurnOff(){wxStore({});scene.wx=wxPreview();applyWx()}
function renderWxPanel(){
  const box=$("wx-body");if(!box)return;const st=wxLoad(),wx=scene.wx;
  const on=st.on&&st.lat!=null;
  $("wx-on").hidden=on;$("wx-off").hidden=!on;$("wx-refresh").hidden=!on;
  $("wx-status").textContent=on?(st.cur?"Showing "+(st.place?st.place+": ":"")+(st.cur.temp!=null?st.cur.temp+"° and ":"")+WX_WORDS[wxKind(st.cur.code)]+", updated "+new Date(st.at).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})+".":st.err?"Couldn't reach the weather service. It will try again in a few minutes.":"Getting today's weather…"):"Off. The scene shows fair weather.";
}

// Weather particles, made once per layout.
function buildWx(W,H){
  const r=mulberry(313);
  scene.wxDrops=[];for(let i=0;i<Math.round(W*H/700);i++)scene.wxDrops.push([r()*W,r()*H,0.7+r()*0.6,r()*6.28,r()]);
  scene.wxClouds=[];for(let i=0;i<10;i++)scene.wxClouds.push([r()*(W+400)-200,H*(0.06+r()*0.3),(28+r()*40)*Math.max(0.7,Math.min(1.3,W/900)),0.5+r()*0.8,r()]);
  scene.wxRipples=[];for(let i=0;i<16;i++)scene.wxRipples.push([r()*W,r(),r()]);
}
const WX_COVER={clear:0,partly:0.12,cloudy:0.55,fog:0.5,rain:0.7,snow:0.55,storm:0.88};
const WX_CLOUDS={clear:0,partly:4,cloudy:8,fog:3,rain:10,snow:9,storm:10};
// Overcast and clouds over the sky. w,h: area; hz: horizon; drawn after the sun or moon.
function paintWxSky(g,w,h,hz,p,s,t,ks){
  const wx=scene.wx;if(!wx||wx.kind==="clear")return;
  const day=clamp01((s.e+0.12)/0.3),cov=WX_COVER[wx.kind],speed=0.006*(1+2.5*wx.wind);
  const grey=mix(mix(p.top,p.bot,0.5),[150,156,166],0.55*day);
  const ov=g.createLinearGradient(0,0,0,hz);ov.addColorStop(0,rgb(grey,cov*0.9));ov.addColorStop(1,rgb(grey,cov*0.65));g.fillStyle=ov;g.fillRect(0,0,w,hz);
  const dark=wx.kind==="rain"||wx.kind==="storm"||wx.kind==="snow";
  const base=dark?mix([128,134,146],p.top,0.25+0.5*(1-day)):mix([246,246,248],p.top,0.15+0.6*(1-day));
  const n=WX_CLOUDS[wx.kind],tt=reduceMotion?0:t;
  for(let i=0;i<n;i++){const [x0,y0,r0,sp,ph]=scene.wxClouds[i],r=r0*ks,span=w+r*8,x=((x0*w/scene.W+tt*speed*sp)%span+span)%span-r*4,y=y0*h/scene.H;
    const col=mix(base,[255,255,255],dark?0.06*ph:0.25*ph);
    g.fillStyle=rgb(mix(col,[0,0,0],0.12),0.92);g.beginPath();g.ellipse(x,y+r*0.32,r*1.9,r*0.42,0,0,6.283);g.fill();
    g.fillStyle=rgb(col,0.95);g.beginPath();
    g.arc(x-r*0.9,y+r*0.1,r*0.55,0,6.283);g.arc(x-r*0.2,y-r*0.25,r*0.8,0,6.283);g.arc(x+r*0.7,y,r*0.62,0,6.283);g.arc(x+r*1.3,y+r*0.2,r*0.4,0,6.283);g.fill();
    g.fillRect(x-r*1.3,y+r*0.05,r*2.9,r*0.32)}
}
// Fog, rain, snow and lightning over the whole view. water: y of the lake surface, or null.
function paintWxFront(g,w,h,p,s,t,water,ks){
  const wx=scene.wx;if(!wx||wx.kind==="clear"||wx.kind==="partly"&&!wx.wind)return;
  const day=clamp01((s.e+0.12)/0.3),tt=reduceMotion?0:t,slant=0.12+0.55*wx.wind;
  if(wx.kind==="fog"||wx.kind==="rain"&&wx.heavy){
    const fogCol=mix([226,230,234],p.bot,0.35+0.5*(1-day)),amt=wx.kind==="fog"?1:0.45;
    for(const [fy,fa,fs] of [[0.5,0.5,1],[0.64,0.62,-0.7],[0.8,0.55,0.5]]){const y=h*fy,bh=h*0.16;
      const gr=g.createLinearGradient(0,y-bh,0,y+bh);gr.addColorStop(0,rgb(fogCol,0));gr.addColorStop(0.5,rgb(fogCol,fa*amt*(0.85+0.15*Math.sin(tt/3000*fs))));gr.addColorStop(1,rgb(fogCol,0));
      g.fillStyle=gr;g.fillRect(0,y-bh,w,bh*2)}}
  const drops=scene.wxDrops,heavy=wx.heavy?1:0.55;
  if(wx.kind==="rain"||wx.kind==="storm"){
    const n=Math.round(drops.length*(wx.kind==="storm"?0.9:0.55*heavy+0.2));
    g.strokeStyle=day>0.4?"rgba(220,230,242,.62)":"rgba(196,210,236,.45)";g.lineWidth=Math.max(1,ks*0.9);g.beginPath();
    for(let i=0;i<n;i++){const [x0,y0,sp]=drops[i],len=(9+sp*7)*ks,y=((y0*h/scene.H+tt*0.55*sp)%(h+len))-len,x=((x0*w/scene.W-y*slant)%w+w)%w;
      g.moveTo(x,y);g.lineTo(x-len*slant,y+len)}
    g.stroke();
    if(water!=null){g.strokeStyle="rgba(220,230,240,.4)";g.lineWidth=0.8;
      for(const [rx,ry,ph] of scene.wxRipples){const f=((tt/700)+ph)%1,y=water+8+ry*(h-water-14),r=(1.5+f*9)*ks;
        g.globalAlpha=0.9*(1-f);g.beginPath();g.ellipse(rx*w/scene.W,y,r,r*0.3,0,0,6.283);g.stroke()}g.globalAlpha=1}
  }
  if(wx.kind==="snow"){
    g.fillStyle="rgba(255,255,255,.9)";const n=Math.round(drops.length*(wx.heavy?0.7:0.35));
    for(let i=0;i<n;i++){const [x0,y0,sp,ph,sz]=drops[i],y=((y0*h/scene.H+tt*0.035*sp*(1+wx.wind))%(h+10))-5,
      x=((x0*w/scene.W+Math.sin(tt/1300+ph)*8*ks+tt*0.03*wx.wind*sp)%w+w)%w;g.beginPath();g.arc(x,y,(0.8+sz*1.6)*ks,0,6.283);g.fill()}
  }
  if(wx.kind==="storm"&&!reduceMotion){const c=t%8200;
    const a=c<90?0.45:c>180&&c<260?0.3:0;
    if(a){g.fillStyle=`rgba(235,240,255,${a})`;g.fillRect(0,0,w,h);
      if(c<90){const bx=w*(0.3+0.4*((Math.floor(t/8200)*0.618)%1));g.strokeStyle="rgba(255,255,240,.9)";g.lineWidth=2;g.beginPath();g.moveTo(bx,0);
        let x=bx,y=0;while(y<h*0.5){x+=(Math.sin(y*0.3+bx)*14);y+=h*0.07;g.lineTo(x,y)}g.stroke()}}}
}
// Rain beading and running down the cabin glass.
function paintGlassRain(g,gw,gh,t,k){
  const wx=scene.wx;if(!wx||(wx.kind!=="rain"&&wx.kind!=="storm"))return;
  const tt=reduceMotion?0:t,drops=scene.wxDrops,n=wx.heavy?60:38;
  for(let i=0;i<n;i++){const [x0,y0,sp,ph]=drops[i],x=(x0*7.3)%gw,still=i%3===0,
    y=still?(y0*3.1)%gh:((y0*3.1+tt*0.04*sp*(0.4+0.6*Math.abs(Math.sin(tt/1500+ph))))%(gh+20))-10,r=(1.6+sp*1.2)*k;
    if(!still){g.strokeStyle="rgba(235,244,252,.4)";g.lineWidth=r*0.8;g.beginPath();g.moveTo(x,y-r*7);g.lineTo(x,y);g.stroke()}
    g.fillStyle="rgba(200,214,230,.55)";g.beginPath();g.arc(x,y+r*0.15,r,0,6.283);g.fill();g.fillStyle="rgba(240,247,253,.6)";g.beginPath();g.arc(x,y,r*0.85,0,6.283);g.fill();
    g.fillStyle="rgba(255,255,255,.8)";g.beginPath();g.arc(x-r*0.35,y-r*0.35,r*0.35,0,6.283);g.fill()}
}
// ---------- month in a postcard ----------
// A keepsake card for any month: that season's scene at golden hour, with the month's own
// decorations, plus what you did, books you finished and a favorite note. Save or share it.
const CAT_HEX={build:"#3B4756",make:"#B8760C",learn:"#1F7486",wander:"#447F24",nest:"#AD4E2C",read:"#74479A",dream:"#355DB0",play:"#A83E6E",cook:"#5F6B12"};
const PAPER={cabin:"#F2EBE3",spring:"#F6ECEE",lake:"#E9F1F2",fall:"#F3ECE0"};
const PAPER_INK={cabin:"#2A2420",spring:"#2B2226",lake:"#1E2A30",fall:"#2A2418"};
const PAPER_ACC={cabin:"#A8322C",spring:"#C2557A",lake:"#1F7486",fall:"#B8571C"};
function kindForMonth(m){return KIND_OF_SEASON[seasonOfDate(new Date(2000,m,15))]}
function monthKey(d){return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")}
function monthStats(key){
  const es=state.journal.filter(j=>(j.date||"").slice(0,7)===key);
  const w={},count={};let mins=0;const days=new Set();
  for(const j of es){days.add(j.date);const i=findIdea(j.id),m=(i&&i.mins)||45;mins+=m;
    if(CATS[j.cat]){w[j.cat]=(w[j.cat]||0)+m;count[j.cat]=(count[j.cat]||0)+1}}
  const books=state.books.filter(b=>b.status==="done"&&(b.finished||"").slice(0,7)===key);
  if(books.length)w.read=(w.read||0)+60*books.length;
  const tot=Object.values(w).reduce((a,b)=>a+b,0),order=Object.keys(w).sort((a,b)=>w[b]-w[a]);
  const mood=tot?{top:order[0],show:order.filter((k,i)=>i===0||w[k]/tot>=0.15).slice(0,4)}:null;
  if(mood){const yr=key.slice(0,4);mood.books=Math.max(1,Math.min(6,state.books.filter(b=>b.status==="done"&&(b.finished||"").slice(0,4)===yr&&b.finished.slice(0,7)<=key).length))}
  const noted=es.filter(j=>j.note&&!j.free);
  const fav=(noted.find(j=>j.feel==="again")||noted.slice().sort((a,b)=>b.note.length-a.note.length)[0])||null;
  return {entries:es,days:days.size,mins,count,books,mood,fav};
}
// Paint the hero scene for another month into an offscreen canvas, then put everything back.
function renderSceneFor(W,H,mood,month){
  const c=document.createElement("canvas"),dpr=2;c.width=W*dpr;c.height=H*dpr;
  const g=c.getContext("2d");g.setTransform(dpr,0,0,dpr,0,0);
  const keep=Object.assign({},scene);
  try{
    Object.assign(scene,{W,H,ctx:g,wx:null,bursts:[],fx:{},hot:[],monthOverride:month,hol:new Set()});
    buildSceneCore(W,H);
    const d=new Date();d.setMonth(month,15);const st=sunTimes(d);d.setHours(Math.floor(st.set-0.9),Math.round(((st.set-0.9)%1)*60),0,0);
    scene.sun=sunState(d);scene.pal=palette(scene.sun.e);scene.mood=mood;
    paintSceneBase(2400);
  }catch(e){console.warn("postcard scene",e)}
  finally{for(const k of Object.keys(scene))if(!(k in keep))delete scene[k];Object.assign(scene,keep)}
  return c;
}
function wrapText(g,text,maxW){const words=String(text).split(/\s+/),lines=[];let line="";
  for(const w of words){const t=line?line+" "+w:w;if(g.measureText(t).width>maxW&&line){lines.push(line);line=w}else line=t}
  if(line)lines.push(line);return lines}
function drawPostcard(key){
  const [y,m]=key.split("-").map(Number),month=m-1,kind=kindForMonth(month),st=monthStats(key);
  const W=600,H=760,S=2,c=document.createElement("canvas");c.width=W*S;c.height=H*S;
  const g=c.getContext("2d");g.scale(S,S);
  const paper=PAPER[kind],ink=PAPER_INK[kind],acc=PAPER_ACC[kind],name=new Date(y,month,1).toLocaleDateString(undefined,{month:"long"});
  g.fillStyle=paper;g.fillRect(0,0,W,H);
  // the scene, with a thin white mat
  const sx=22,sy=22,sw=W-44,sh=420;
  g.fillStyle="#FFFFFF";g.fillRect(sx-6,sy-6,sw+12,sh+12);
  g.drawImage(renderSceneFor(sw,sh,st.mood,month),sx,sy,sw,sh);
  const shade=g.createLinearGradient(0,sy,0,sy+150);shade.addColorStop(0,"rgba(5,10,25,.45)");shade.addColorStop(1,"rgba(5,10,25,0)");g.fillStyle=shade;g.fillRect(sx,sy,sw,150);
  g.fillStyle="#FFFFFF";g.shadowColor="rgba(5,10,25,.45)";g.shadowBlur=14;
  g.font='700 58px "Familjen Grotesk", "Helvetica Neue", Arial, sans-serif';g.fillText(name,sx+22,sy+72);
  g.font='600 15px "JetBrains Mono", monospace';g.fillText(String(y)+" · "+({cabin:"WINTER",spring:"SPRING",lake:"SUMMER",fall:"FALL"}[kind]),sx+26,sy+100);
  g.shadowBlur=0;g.shadowColor="transparent";
  // postage stamp with the count
  const px=W-22-96,py=sy+18,pw=82,ph=96;
  g.fillStyle="#FFFFFF";g.beginPath();for(let i=0;i<=8;i++){g.arc(px+i*pw/8,py,2.6,0,6.283);g.arc(px+i*pw/8,py+ph,2.6,0,6.283)}for(let i=0;i<=9;i++){g.arc(px,py+i*ph/9,2.6,0,6.283);g.arc(px+pw,py+i*ph/9,2.6,0,6.283)}g.fill();
  g.fillRect(px,py,pw,ph);g.fillStyle=acc;g.fillRect(px+6,py+6,pw-12,ph-12);
  g.fillStyle="#FFFFFF";g.textAlign="center";g.font='700 30px "Familjen Grotesk", Arial, sans-serif';g.fillText(name.slice(0,3).toUpperCase(),px+pw/2,py+52);
  g.font='600 9px "JetBrains Mono", monospace';g.fillText("WAYFINDER",px+pw/2,py+72);g.textAlign="left";
  // the back of the card
  let ty=sy+sh+54;const tx=34,tw=W-68;
  g.fillStyle=ink;
  if(!st.entries.length){g.font='600 26px "Familjen Grotesk", Arial, sans-serif';g.fillText("A quiet month.",tx,ty);ty+=30;
    g.font='400 18px "Source Serif 4", Georgia, serif';g.fillStyle=ink+"B3";g.fillText("Quiet months count too.",tx,ty)}
  else{
    g.font='700 28px "Familjen Grotesk", Arial, sans-serif';
    g.fillText("A few afternoons that were yours.",tx,ty);ty+=34;
    // category chips
    g.font='600 14px "JetBrains Mono", monospace';let cx=tx;
    for(const k of Object.keys(st.count).sort((a,b)=>st.count[b]-st.count[a])){const label=catInfo(k).label.toUpperCase(),w=g.measureText(label).width+34;
      if(cx+w>tx+tw){cx=tx;ty+=30}
      g.fillStyle=CAT_HEX[k]||acc;RR(g,cx,ty-17,w,26,13);g.fill();g.fillStyle="#FFFFFF";g.beginPath();g.arc(cx+13,ty-4,3.5,0,6.283);g.fill();g.fillText(label,cx+23,ty+1);cx+=w+8}
    ty+=38;g.fillStyle=ink;
    if(st.books.length){g.font='600 16px "Familjen Grotesk", Arial, sans-serif';const ls=wrapText(g,"Finished: "+st.books.map(b=>b.title).join(", "),tw).slice(0,2);
      for(const l of ls){g.fillText(l,tx,ty);ty+=22}ty+=6}
    if(st.fav){g.font='italic 400 19px "Source Serif 4", Georgia, serif';g.fillStyle=ink+"D9";
      const ls=wrapText(g,"“"+st.fav.note+"”",tw).slice(0,3);for(const l of ls){g.fillText(l,tx,ty);ty+=26}
      g.font='600 12px "JetBrains Mono", monospace';g.fillStyle=ink+"99";g.fillText(("— "+(st.fav.t||"")).toUpperCase().slice(0,60),tx,ty+2)}
  }
  g.strokeStyle=ink+"33";g.lineWidth=1;g.beginPath();g.moveTo(tx,H-46);g.lineTo(W-34,H-46);g.stroke();
  g.fillStyle=ink+"99";g.font='600 12px "JetBrains Mono", monospace';g.fillText("WAYFINDER · "+name.toUpperCase()+" "+y,tx,H-24);
  return c;
}
let recapKey=null,recapDirty=true;
function recapMonths(){const now=new Date(),cur=monthKey(now);let first=cur;
  for(const j of state.journal){const k=(j.date||"").slice(0,7);if(k&&k<first)first=k}
  const out=[];const d=new Date(+first.slice(0,4),+first.slice(5,7)-1,1);
  while(monthKey(d)<=cur&&out.length<120){out.push(monthKey(d));d.setMonth(d.getMonth()+1)}return out}
function defaultRecapKey(){const d=new Date();if(d.getDate()<=7){const p=new Date(d.getFullYear(),d.getMonth()-1,1);if(state.journal.some(j=>(j.date||"").startsWith(monthKey(p))))return monthKey(p)}return monthKey(d)}
function renderRecap(force){
  if(!$("rc-card"))return;
  if(($("v-log").hidden||state.ui.log!=="cards")&&!force){recapDirty=true;return}
  const months=recapMonths();if(!recapKey||!months.includes(recapKey))recapKey=defaultRecapKey();
  const i=months.indexOf(recapKey),cur=recapKey===monthKey(new Date());
  $("rc-prev").disabled=i<=0;$("rc-next").disabled=i>=months.length-1;
  const [y,m]=recapKey.split("-").map(Number);
  $("rc-label").textContent=new Date(y,m-1,1).toLocaleDateString(undefined,{month:"long",year:"numeric"})+(cur?" · so far":"");
  const draw=()=>{const c=drawPostcard(recapKey),img=$("rc-card");img.src=c.toDataURL("image/png");img.alt="Postcard for "+$("rc-label").textContent;recapDirty=false;$("rc-card").dataset.key=recapKey};
  (document.fonts&&document.fonts.ready?document.fonts.ready:Promise.resolve()).then(draw);
  $("rc-share").hidden=!(navigator.canShare&&navigator.share);
}
function recapStep(d){const months=recapMonths(),i=months.indexOf(recapKey);const j=Math.max(0,Math.min(months.length-1,i+d));recapKey=months[j];renderRecap(true)}
function recapBlob(){return new Promise(res=>drawPostcard(recapKey).toBlob(res,"image/png"))}
async function recapSave(){const b=await recapBlob();if(!b)return;const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="wayfinder-"+recapKey+".png";document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000)}
async function recapShare(){try{const b=await recapBlob();const f=new File([b],"wayfinder-"+recapKey+".png",{type:"image/png"});
  if(navigator.canShare&&navigator.canShare({files:[f]}))await navigator.share({files:[f],title:"My "+$("rc-label").textContent.replace(" · so far","")+" in Wayfinder"});else recapSave()}catch(e){}}
// Early in a month, Today points to last month's finished postcard until you've seen it.
function renderBirthday(){const i=$("bd-input");if(!i)return;const b=state.birthday;
  if(document.activeElement!==i)i.value=b?"2000-"+b:"";$("bd-clear").hidden=!b;
  $("bd-status").textContent=b?"Balloons on "+new Date(2000,+b.slice(0,2)-1,+b.slice(3)).toLocaleDateString(undefined,{month:"long",day:"numeric"})+".":""}
function renderRecapNudge(){
  const el=$("rc-nudge");if(!el)return;const d=new Date();
  const p=new Date(d.getFullYear(),d.getMonth()-1,1),key=monthKey(p);
  const show=d.getDate()<=7&&state.recapSeen!==key&&state.journal.some(j=>(j.date||"").startsWith(key));
  el.hidden=!show;if(show)el.textContent="Your "+p.toLocaleDateString(undefined,{month:"long"})+" postcard is ready →";
}
// ---------- holidays and special days ----------
// Little touches on the days that matter. Preview with ?date=2026-10-31 or ?holiday=halloween
// (newyear, valentine, stpat, easter, solstice, july4, halloween, thanksgiving, christmas, xmaseve, xmas, birthday).
function easterDate(y){const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),
  h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),mo=Math.floor((h+l-7*m+114)/31),da=((h+l-7*m+114)%31)+1;return new Date(y,mo-1,da)}
function holDate(){let q=null;try{q=new URLSearchParams(location.search).get("date")}catch(e){}
  if(q&&/^\d{4}-\d{2}-\d{2}$/.test(q)){const [y,m,d]=q.split("-").map(Number);return new Date(y,m-1,d,12)}return new Date()}
function holidaysOn(d){
  const out=new Set(),y=d.getFullYear(),m=d.getMonth()+1,day=d.getDate(),md=m*100+day,same=(a,b)=>Math.round((a-b)/864e5)===0;
  if(md===1231||md===101)out.add("newyear");
  if(md===214)out.add("valentine");
  if(md===317)out.add("stpat");
  const ez=easterDate(y),dd=Math.round((new Date(y,m-1,day)-ez)/864e5);if(dd>=-1&&dd<=1)out.add("easter");
  if(md===620||md===621)out.add("solstice");
  if(md===703||md===704)out.add("july4");
  if(md>=1024&&md<=1031)out.add("halloween");
  const nov1=new Date(y,10,1),tg=1+((4-nov1.getDay()+7)%7)+21;if(m===11&&(day===tg||day===tg+1))out.add("thanksgiving");
  if(m===12&&day<=26)out.add("christmas");if(md===1224)out.add("xmaseve");if(md===1224||md===1225)out.add("xmas");
  if(state.birthday&&state.birthday===String(m).padStart(2,"0")+"-"+String(day).padStart(2,"0"))out.add("birthday");
  let f=null;try{f=new URLSearchParams(location.search).get("holiday")}catch(e){}
  if(f){out.clear();out.add(f);if(f==="xmaseve"||f==="xmas")out.add("christmas");if(f==="xmaseve")out.add("xmas")}
  return out;
}
function holidayGreeting(h,d){
  if(h.has("birthday"))return "Happy birthday! Today's adventure is all yours.";
  if(h.has("newyear"))return d.getMonth()===11?"Last afternoon of the year. One small adventure to see it out.":"Happy New Year. A fresh page, and one small adventure to start it.";
  if(h.has("valentine"))return "Happy Valentine's Day. Something small and lovely for this afternoon.";
  if(h.has("stpat"))return "Happy St. Patrick's Day. A little luck for this afternoon's adventure.";
  if(h.has("easter"))return "Happy Easter. Spring is here, and so is one small adventure.";
  if(h.has("solstice"))return "The longest light of the year. Plenty of it for one small adventure.";
  if(h.has("july4"))return "Happy Fourth of July. Fireworks later, one small adventure first.";
  if(h.has("halloween"))return d.getDate()===31?"Happy Halloween. One small adventure before the trick-or-treaters.":"Spooky season. One small adventure for this afternoon.";
  if(h.has("thanksgiving"))return "Happy Thanksgiving. Grateful for afternoons like this one.";
  if(h.has("xmaseve"))return "Merry Christmas Eve. One small, cozy adventure for this afternoon.";
  if(h.has("xmas"))return "Merry Christmas. Today's adventure can be as small as you like.";
  return null;
}
const HOL=()=>scene.hol||new Set();
// Fireworks: bursts that bloom and fall, a new spot each cycle.
function paintFireworks(g,w,h,t,ks,cols,y0,y1){if(y0==null){y0=0.12;y1=0.34}
  for(let b=0;b<3;b++){const per=2900,tt=t+b*970,n=Math.floor(tt/per),a=(tt%per)/per,r=mulberry(n*7+b*131);
    const x=w*(0.15+0.7*r()),y=h*(y0+(y1-y0)*r()),col=cols[Math.floor(r()*cols.length)];
    if(a<0.18){g.strokeStyle=`rgba(255,240,210,${0.8})`;g.lineWidth=1.4;g.beginPath();g.moveTo(x,y+(1-a/0.18)*h*0.35);g.lineTo(x,y+(1-a/0.18)*h*0.35+8);g.stroke();continue}
    const f=(a-0.18)/0.82,rad=(18+r()*16)*ks*Math.sqrt(f)*1.6,al=f<0.6?1:1-(f-0.6)/0.4;
    for(let i=0;i<24;i++){const an=i/24*6.283,px=x+Math.cos(an)*rad,py=y+Math.sin(an)*rad+f*f*14*ks;
      g.fillStyle=rgb(col,al);g.beginPath();g.arc(px,py,1.6*ks*(1-f*0.5),0,6.283);g.fill();
      g.fillStyle=rgb(col,al*0.35);g.beginPath();g.arc(x+Math.cos(an)*rad*0.7,y+Math.sin(an)*rad*0.7+f*f*10*ks,1.1*ks,0,6.283);g.fill()}
    if(f<0.15){const gl=g.createRadialGradient(x,y,0,x,y,40*ks);gl.addColorStop(0,rgb(col,0.35*(1-f/0.15)));gl.addColorStop(1,rgb(col,0));g.fillStyle=gl;g.fillRect(x-40*ks,y-40*ks,80*ks,80*ks)}}
}
// Sky touches in the cabin window (win=true): fireworks, Santa's sleigh.
function paintHolidaySky(g,w,h,hz,s,t,win){
  const hs=HOL();if(!hs.size)return;const night=s.e<0.05,ks=win?0.7:Math.max(0.8,Math.min(1.2,w/900));
  if(night&&win&&(hs.has("newyear")||hs.has("july4"))){g.save();g.beginPath();g.rect(0,0,w,hz);g.clip();
    paintFireworks(g,w,hz,reduceMotion?1400:t,ks,hs.has("july4")?[[235,70,70],[245,245,255],[90,140,240]]:[[255,214,110],[255,170,200],[170,220,255],[200,255,200]]);g.restore()}
  if(hs.has("stpat")&&!win&&s.e>0.05){const R=h*0.46,cx=Math.min(w*0.72,w*0.9-R),cy=hz+h*0.02;g.save();g.lineWidth=Math.max(4,h*0.016);
    [[230,80,80],[240,160,60],[245,220,90],[110,190,110],[90,150,220],[150,110,200]].forEach((c,i)=>{g.strokeStyle=rgb(c,0.32);g.beginPath();g.arc(cx,cy,R-i*g.lineWidth,Math.PI,0);g.stroke()});g.restore()}
  if(hs.has("xmaseve")&&night){const per=11000,a=((reduceMotion?3000:t)%per)/per,x=-60+a*(w+120),y=h*0.26-Math.sin(a*Math.PI)*h*0.08,u=win?0.8:1.2;
    g.fillStyle="rgba(20,18,30,.85)";
    for(let i=0;i<3;i++){const rx=x+(14+i*11)*u,ry=y-2*u+Math.sin(t/180+i)*1.2*u;g.beginPath();g.ellipse(rx,ry,4.4*u,1.8*u,0,0,6.283);g.fill();
      g.fillRect(rx+2.6*u,ry-4*u,1.2*u,3*u);g.beginPath();g.arc(rx+4.2*u,ry-4.4*u,1.4*u,0,6.283);g.fill();g.fillRect(rx-3*u,ry,0.8*u,3*u);g.fillRect(rx+2.4*u,ry,0.8*u,3*u)}
    g.beginPath();g.moveTo(x-8*u,y-4*u);g.lineTo(x+8*u,y-4*u);g.lineTo(x+6*u,y+2*u);g.lineTo(x-6*u,y+2*u);g.closePath();g.fill();
    g.fillRect(x-9*u,y+3*u,19*u,1*u);g.beginPath();g.arc(x-2*u,y-6*u,2.4*u,0,6.283);g.fill();
    g.strokeStyle="rgba(20,18,30,.6)";g.lineWidth=0.6;g.beginPath();g.moveTo(x+8*u,y-3*u);g.lineTo(x+14*u,y-2*u);g.stroke();
    if(hs.has("xmaseve")){g.fillStyle="rgba(255,90,80,.9)";g.beginPath();g.arc(x+38*u+4.6*u,y-6.4*u,0.9*u,0,6.283);g.fill()}}
}
function paintBalloons(g,t,k,D,x,y){
  const cols=[[236,96,120],[247,196,72],[110,170,230],[150,200,120]];
  [[-9,-62,0],[3,-70,1],[13,-58,2],[-2,-52,3]].forEach(([dx,dy,ci],i)=>{const bx=x+dx*k+Math.sin(t/900+i)*2.5*k,by=y+dy*k+Math.sin(t/700+i*2)*2*k;
    g.strokeStyle=D([240,240,240],0.8);g.lineWidth=0.7*k;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo((x+bx)/2+3*k,(y+by)/2,bx,by+9*k);g.stroke();
    g.fillStyle=D(cols[ci]);g.beginPath();g.ellipse(bx,by,7*k,8.6*k,0,0,6.283);g.fill();
    g.beginPath();g.moveTo(bx-1.4*k,by+9.4*k);g.lineTo(bx+1.4*k,by+9.4*k);g.lineTo(bx,by+8*k);g.closePath();g.fill();
    g.fillStyle="rgba(255,255,255,.45)";g.beginPath();g.ellipse(bx-2.4*k,by-3*k,1.6*k,2.8*k,-0.4,0,6.283);g.fill()});
}
// Cabin: on the window and its frame.
function paintHolidayWindow(g,c,t,night){
  const hs=HOL();if(!hs.size)return;const {k,wx,wy,ww,wh,gx,gy,gw,gh}=c,tt=reduceMotion?0:t;
  const garland=(cols,shape)=>{const x0=wx+6*k,x1=wx+ww-6*k,y0=wy+6*k,sag=16*k,pt=u=>[x0+(x1-x0)*u,y0+Math.sin(u*Math.PI)*sag];
    g.strokeStyle="rgba(240,230,210,.8)";g.lineWidth=1*k;g.beginPath();for(let i=0;i<=30;i++){const [x,y]=pt(i/30);if(!i)g.moveTo(x,y);else g.lineTo(x,y)}g.stroke();
    const n=Math.max(7,Math.round(ww/(26*k)));for(let i=1;i<n;i++){const [x,y]=pt(i/n);shape(x,y+1*k,cols[i%cols.length],i)}};
  if(hs.has("valentine"))garland([[220,60,80],[240,128,164],[255,255,255]],(x,y,col,i)=>{const s=4.2*k,sw=Math.sin(tt/700+i)*0.15;g.save();g.translate(x,y+s*0.6);g.rotate(sw);
    g.fillStyle=rgb(col);g.beginPath();g.moveTo(0,s*1.1);g.bezierCurveTo(-s*1.6,0,-s*0.9,-s*1.1,0,-s*0.35);g.bezierCurveTo(s*0.9,-s*1.1,s*1.6,0,0,s*1.1);g.fill();g.restore()});
  if(hs.has("newyear"))garland([[255,214,110],[240,240,250],[255,190,90]],(x,y,col,i)=>{const s=4.4*k;g.save();g.translate(x,y+s);g.rotate(Math.sin(tt/600+i)*0.2);g.fillStyle=rgb(col);g.beginPath();
    for(let j=0;j<10;j++){const a=-Math.PI/2+j*Math.PI/5,r=j%2?s*0.45:s;g.lineTo(Math.cos(a)*r,Math.sin(a)*r)}g.closePath();g.fill();g.restore()});
  if(hs.has("christmas")&&!c.sprites){const x=wx+ww/2,y=gy+gh*0.42+2.5*k,R=22*k;
    for(let i=0;i<22;i++){const a=i/22*6.283;g.fillStyle=i%3?"rgb(46,104,64)":"rgb(62,128,78)";g.beginPath();g.ellipse(x+Math.cos(a)*R,y+Math.sin(a)*R,6.6*k,4.4*k,a+1.2,0,6.283);g.fill()}
    for(let i=0;i<9;i++){const a=i/9*6.283+0.3;g.fillStyle="rgb(200,40,46)";g.beginPath();g.arc(x+Math.cos(a)*R*1.05,y+Math.sin(a)*R*1.05,1.8*k,0,6.283);g.fill()}
    g.fillStyle="rgb(196,36,44)";g.beginPath();g.moveTo(x,y+R);g.lineTo(x-10*k,y+R-6*k);g.lineTo(x-10*k,y+R+5*k);g.closePath();g.moveTo(x,y+R);g.lineTo(x+10*k,y+R-6*k);g.lineTo(x+10*k,y+R+5*k);g.closePath();g.fill();
    g.fillRect(x-2.4*k,y+R-2.4*k,4.8*k,4.8*k);g.beginPath();g.moveTo(x-1.5*k,y+R+2*k);g.lineTo(x-6*k,y+R+16*k);g.lineTo(x-2*k,y+R+15*k);g.closePath();g.moveTo(x+1.5*k,y+R+2*k);g.lineTo(x+5*k,y+R+16*k);g.lineTo(x+1*k,y+R+15*k);g.closePath();g.fill()}
  if(hs.has("birthday")){paintBalloons(g,tt,k*1.1,(c,a)=>rgb(c,a),c.chairX+44*k,c.floorY-46*k)}
}
// The vector cabin draws its Christmas tree when the illustrated assets aren't available.
function paintLegacyChristmasTree(g,c,t,night){
  const {k,wx,wy,ww,floorY}=c,n=Math.max(6,Math.floor(ww/22/k));
  const cols=["255,200,115","255,150,120","170,220,255","200,255,170"];
  const x=Math.min(scene.W-24*k,wx+ww-4*k),h=78*k;
  g.fillStyle="rgb(150,60,50)";RR(g,x-9*k,floorY-12*k,18*k,12*k,2*k);g.fill();g.fillStyle="rgb(214,180,110)";g.fillRect(x-9*k,floorY-9*k,18*k,2*k);
  g.fillStyle="rgb(96,64,40)";g.fillRect(x-2*k,floorY-16*k,4*k,5*k);
  for(const [f,w] of [[0,24],[0.3,20],[0.56,15],[0.78,10]]){const ty=floorY-14*k-h*f;g.fillStyle=f%0.56?"rgb(58,102,64)":"rgb(66,116,72)";
    g.beginPath();g.moveTo(x,ty-h*0.36);g.lineTo(x+w*k,ty);g.lineTo(x-w*k,ty);g.closePath();g.fill()}
  g.strokeStyle="rgb(214,180,110)";g.lineWidth=1.2*k;g.beginPath();g.moveTo(x-18*k,floorY-22*k);g.quadraticCurveTo(x,floorY-16*k,x+20*k,floorY-28*k);
  g.moveTo(x-13*k,floorY-44*k);g.quadraticCurveTo(x,floorY-38*k,x+14*k,floorY-48*k);g.stroke();
  [["#C8443A",-10,-30],["#E3B04B",8,-36],["#6DB2BE",-4,-52],["#C8443A",6,-60],["#E88AA6",12,-22],["#E3B04B",-14,-18]].forEach(([cl,dx,dy])=>{g.fillStyle=cl;g.beginPath();g.arc(x+dx*k,floorY+dy*k,2.4*k,0,6.283);g.fill()});
  const sy=floorY-14*k-h*0.78-h*0.36;g.fillStyle="#F2C94C";g.beginPath();for(let j=0;j<10;j++){const a=-Math.PI/2+j*Math.PI/5,r=j%2?2.4*k:5.6*k;g.lineTo(x+Math.cos(a)*r,sy+Math.sin(a)*r)}g.closePath();g.fill();
  for(let i=0;i<=n;i++){const x=wx-20*k+i*(ww+40*k)/n,y=wy-6*k+Math.sin(i/n*Math.PI)*8*k,a=(0.45+0.55*night)*(0.7+0.3*Math.sin(t/500+i*1.7));
    const r=g.createRadialGradient(x,y,0,x,y,6*k);r.addColorStop(0,`rgba(${cols[i%4]},${a})`);r.addColorStop(1,`rgba(${cols[i%4]},0)`);g.fillStyle=r;g.fillRect(x-6*k,y-6*k,12*k,12*k);
    g.fillStyle=`rgba(${cols[i%4]},${0.6+0.4*night})`;g.beginPath();g.arc(x,y,1.6*k,0,6.283);g.fill()}
  const tl=[[-12,-24],[10,-30],[-6,-42],[8,-46],[-2,-60],[4,-70],[-14,-34],[14,-20]];
  const r=g.createRadialGradient(x,floorY-40*k,0,x,floorY-40*k,70*k);r.addColorStop(0,warm(0.12+0.3*night));r.addColorStop(1,warm(0));g.fillStyle=r;g.fillRect(x-70*k,floorY-110*k,140*k,140*k);
  tl.forEach(([dx,dy],i)=>{const a=(0.55+0.45*night)*(0.6+0.4*Math.sin(t/380+i*2.1));g.fillStyle=`rgba(${cols[i%4]},${a})`;g.beginPath();g.arc(x+dx*k,floorY+dy*k,1.5*k,0,6.283);g.fill()});
  const sr=g.createRadialGradient(x,sy,0,x,sy,14*k);sr.addColorStop(0,`rgba(255,220,120,${0.3+0.5*night})`);sr.addColorStop(1,"rgba(255,220,120,0)");g.fillStyle=sr;g.fillRect(x-14*k,sy-14*k,28*k,28*k);
}
// Cabin: on the mantel, hearth and floor.
function paintHolidayHearth(g,c,t,night){
  const hs=HOL();if(!hs.size)return;const {k,fx,fw,fh,floorY}=c,top=floorY-fh,tt=reduceMotion?0:t;
  if(hs.has("christmas")&&!c.sprites){paintLegacyChristmasTree(g,c,tt,night);[[0.2,[196,40,46]],[0.5,[46,110,70]],[0.8,[196,40,46]]].forEach(([f,col],i)=>{const x=fx+fw*f,y=top+1*k,sw=Math.sin(tt/1500+i)*0.03;g.save();g.translate(x,y);g.rotate(sw);
      g.fillStyle="rgb(230,222,205)";g.fillRect(-5*k,0,10*k,5*k);g.fillStyle=rgb(col);g.beginPath();g.moveTo(-4.5*k,5*k);g.lineTo(4.5*k,5*k);g.lineTo(4.5*k,17*k);
      g.quadraticCurveTo(4.5*k,22*k,9*k,22*k);g.quadraticCurveTo(13*k,22*k,13*k,25*k);g.quadraticCurveTo(13*k,28*k,8*k,28*k);g.lineTo(-1*k,28*k);g.quadraticCurveTo(-4.5*k,28*k,-4.5*k,24*k);g.closePath();g.fill();
      g.fillStyle="rgba(255,255,255,.9)";g.fillRect(-4.5*k,10*k,9*k,1.4*k);g.restore()});
    // garland along the mantel with lights
    g.fillStyle="rgb(46,104,64)";for(let x=fx-8*k;x<fx+fw+8*k;x+=5*k){g.beginPath();g.ellipse(x,top-9*k,4*k,3*k,0,0,6.283);g.fill()}
    const lc=[[255,90,80],[255,214,110],[120,200,255],[150,230,140]];let i=0;for(let x=fx-4*k;x<fx+fw+6*k;x+=11*k,i++){const on=0.55+0.45*Math.sin(tt/400+i*1.3);g.fillStyle=rgb(lc[i%4],on);g.beginPath();g.arc(x,top-8*k,1.8*k,0,6.283);g.fill()}}
  if(hs.has("xmas")){const bx=fx+fw+22*k;[[0,14,[196,40,46],[240,210,120]],[16*k,10,[46,110,70],[230,60,60]],[7*k,9,[110,150,210],[255,255,255]]].forEach(([dx,s,box,rib],i)=>{const w=s*1.7*k,h=s*1.4*k,x=bx+dx,y=floorY-(i===2?14*k*1.4:0)-h;
      g.fillStyle=rgb(box);g.fillRect(x,y,w,h);g.fillStyle=rgb(rib);g.fillRect(x+w/2-1.2*k,y,2.4*k,h);g.fillRect(x,y+h/2-1.2*k,w,2.4*k);
      g.beginPath();g.ellipse(x+w/2-3*k,y-1.6*k,3*k,1.8*k,0.4,0,6.283);g.ellipse(x+w/2+3*k,y-1.6*k,3*k,1.8*k,-0.4,0,6.283);g.fill()})}
  if(hs.has("thanksgiving")){for(let i=0;i<14;i++){const u=i/13,x=fx-6*k+u*(fw+12*k),y=top-6*k+Math.sin(u*Math.PI)*7*k;g.fillStyle=rgb(FALL[i%FALL.length]);g.save();g.translate(x,y);g.rotate(i*0.9);g.beginPath();g.ellipse(0,0,4.6*k,2.4*k,0,0,6.283);g.fill();g.restore()}
    const px=fx+fw*0.12,py=floorY-2*k;g.fillStyle="rgb(214,160,90)";g.beginPath();g.moveTo(px-11*k,py);g.lineTo(px+11*k,py);g.lineTo(px+9*k,py-5*k);g.lineTo(px-9*k,py-5*k);g.closePath();g.fill();
    g.fillStyle="rgb(200,110,50)";g.beginPath();g.ellipse(px,py-5*k,9*k,2.2*k,0,0,6.283);g.fill();g.fillStyle="rgb(250,244,230)";g.beginPath();g.arc(px,py-6*k,2*k,0,6.283);g.fill()}
  if(hs.has("halloween")){const x=fx+fw*0.86,y=floorY-2*k,rr=7*k;pumpkin(g,x,y,rr,[226,118,40],(c,a)=>rgb(c,a));g.fillStyle="rgba(255,214,110,.95)";
    g.beginPath();g.moveTo(x-rr*0.5,y-rr*1.05);g.lineTo(x-rr*0.2,y-rr*1.05);g.lineTo(x-rr*0.35,y-rr*1.35);g.closePath();g.moveTo(x+rr*0.2,y-rr*1.05);g.lineTo(x+rr*0.5,y-rr*1.05);g.lineTo(x+rr*0.35,y-rr*1.35);g.closePath();
    g.moveTo(x-rr*0.5,y-rr*0.62);g.quadraticCurveTo(x,y-rr*0.2,x+rr*0.5,y-rr*0.62);g.closePath();g.fill()}
}
// ---------- the real moon ----------
// Phase from the date: 0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter.
// Counted from the new moon of 6 Jan 2000, 18:14 UTC; good to within a few hours.
// Preview with ?moon=0.5 (any 0-1), or ?date=2026-12-24.
const SYNODIC=29.530588853;
function moonPhase(){
  let q=null;try{q=new URLSearchParams(location.search).get("moon")}catch(e){}
  if(q!=null&&!isNaN(+q))return ((+q%1)+1)%1;
  let d=holDate();if(!/[?&]date=/.test(location.search))d=new Date();
  const days=(d.getTime()-Date.UTC(2000,0,6,18,14))/864e5;return ((days/SYNODIC)%1+1)%1;
}
function moonLit(p){return (1-Math.cos(p*6.2832))/2}
function moonName(p){
  if(p<0.03||p>0.97)return "New moon";if(p<0.22)return "Waxing crescent";if(p<0.28)return "First quarter";if(p<0.47)return "Waxing gibbous";
  if(p<0.53)return "Full moon";if(p<0.72)return "Waning gibbous";if(p<0.78)return "Last quarter";return "Waning crescent";
}
function moonNote(){const p=moonPhase(),lit=Math.round(moonLit(p)*100),toFull=Math.round(((0.5-p+1)%1)*SYNODIC),toNew=Math.round(((1-p)%1)*SYNODIC);
  const name=moonName(p);
  if(name==="Full moon")return "Full moon tonight, "+lit+"% lit.";
  if(name==="New moon")return "New moon tonight. Darkest skies of the month for stars.";
  return name+", "+lit+"% lit. "+(p<0.5?"Full moon in "+toFull+(toFull===1?" day.":" days."):"New moon in "+toNew+(toNew===1?" day.":" days."));
}
// Draw the moon with its real phase: lit on the right while waxing, the left while waning.
function paintMoon(g,x,y,r,p,glowMul){
  const lit=moonLit(p);
  const R=r*(5+3*lit),mg=g.createRadialGradient(x,y,0,x,y,R);mg.addColorStop(0,`rgba(220,228,255,${(0.06+0.3*lit)*(glowMul||1)})`);mg.addColorStop(1,"rgba(220,228,255,0)");g.fillStyle=mg;g.fillRect(x-R,y-R,R*2,R*2);
  // the unlit part, faint earthshine
  g.fillStyle="rgba(200,206,230,.14)";g.beginPath();g.arc(x,y,r,0,6.283);g.fill();
  if(lit<0.01)return;
  // lit shape: the limb on the lit side, closed by the terminator, whose offset follows cos(phase)
  const waxing=p<0.5,c=Math.cos(p*6.2832);
  g.fillStyle="#EEEAD8";g.beginPath();
  const side=waxing?1:-1;
  for(let i=0;i<=40;i++){const a=-Math.PI/2+i/40*Math.PI;g.lineTo(x+side*Math.cos(a)*r,y+Math.sin(a)*r)}
  for(let i=40;i>=0;i--){const a=-Math.PI/2+i/40*Math.PI;g.lineTo(x+side*c*Math.cos(a)*r,y+Math.sin(a)*r)}
  g.closePath();g.fill();
  // a few soft seas, only where it's lit
  g.save();g.clip();g.fillStyle="rgba(150,150,140,.22)";
  for(const [dx,dy,rr] of [[-0.3,-0.25,0.28],[0.2,0.15,0.22],[-0.05,0.4,0.16],[0.35,-0.3,0.12]]){g.beginPath();g.arc(x+dx*r,y+dy*r,rr*r,0,6.283);g.fill()}
  g.restore();
}
// ---------- a pet in the scene ----------
// Pick a cat, a dog or a fox in Supplies > A pet in the scene. It naps by the fire in the cabin
// and curls up asleep once it's dark.
// The fox is a wild friend: in winter it sits in the snow outside the window. Tap it to say hi.
// Preview with ?pet=cat (or dog, fox) and &coat=0..3.
const PET_COATS={
  cat:[["Orange tabby",[226,140,64],[250,226,196],[190,104,40]],["Black",[44,42,46],[70,66,72],[30,28,32]],["Gray",[140,142,150],[220,220,226],[110,112,120]],["Calico",[240,232,220],[255,250,244],[214,120,60]]],
  dog:[["Golden",[214,164,92],[244,220,176],[186,132,66]],["Black",[46,42,42],[90,84,80],[30,28,28]],["Brown",[132,88,56],[210,170,130],[104,66,40]],["White",[236,232,224],[255,252,246],[200,192,180]]],
  fox:[["Red fox",[214,106,44],[250,244,236],[40,30,28]]]
};
function petNow(){let k=null,c=null;try{const q=new URLSearchParams(location.search);k=q.get("pet");c=q.get("coat")}catch(e){}
  if(k&&PET_COATS[k])return {kind:k,coat:+c||0,name:(state.pet&&state.pet.name)||""};
  const p=state.pet||{};return p.kind&&PET_COATS[p.kind]?{kind:p.kind,coat:p.coat||0,name:p.name||""}:null}
function petColors(p){const set=PET_COATS[p.kind];return set[Math.min(set.length-1,Math.max(0,p.coat|0))]}
// Draw the pet facing right (dir -1 for left). u is its scale. asleep curls it up.
function paintPet(g,p,x,y,u,dir,t,asleep,D){
  D=D||((c,a)=>rgb(c,a));const [,base,belly,mark]=petColors(p),tap=tapBump("pet",1400),k=p.kind;
  g.save();g.translate(x,y);g.scale(dir,1);
  g.fillStyle="rgba(20,14,10,.18)";g.beginPath();g.ellipse(0,0,15*u,2.6*u,0,0,6.283);g.fill();
  if(asleep){
    // curled into a ball, tail wrapped round, slow breathing
    const br=1+0.04*Math.sin(t/900);g.save();g.scale(1,br);
    g.fillStyle=D(base);g.beginPath();g.ellipse(0,-6*u,13*u,7*u,0,0,6.283);g.fill();
    if(k==="cat"&&p.coat===3){g.fillStyle=D(mark);g.beginPath();g.ellipse(-4*u,-9*u,5*u,3*u,0.3,0,6.283);g.fill();g.fillStyle=D([50,44,44]);g.beginPath();g.ellipse(5*u,-5*u,4*u,2.6*u,-0.2,0,6.283);g.fill()}
    else if(k==="cat"&&p.coat===0){g.strokeStyle=D(mark);g.lineWidth=1.3*u;for(const dx of [-6,-2,2]){g.beginPath();g.moveTo(dx*u,-12.6*u);g.quadraticCurveTo((dx+1)*u,-9*u,dx*u,-6*u);g.stroke()}}
    g.fillStyle=D(base);g.beginPath();g.ellipse(9*u,-5*u,6*u,4.6*u,0.1,0,6.283);g.fill();
    if(k==="cat"||k==="fox"){g.beginPath();g.moveTo(6*u,-8.6*u);g.lineTo(7.4*u,-13.4*u);g.lineTo(10*u,-9*u);g.closePath();g.moveTo(10.6*u,-9*u);g.lineTo(13.4*u,-12.6*u);g.lineTo(13.6*u,-7.6*u);g.closePath();g.fill()}
    else{g.fillStyle=D(mark);g.beginPath();g.ellipse(7*u,-6.6*u,3*u,4.4*u,0.5,0,6.283);g.fill()}
    // tail over the nose
    g.fillStyle=D(k==="fox"?base:base);g.beginPath();g.moveTo(-12*u,-4*u);g.quadraticCurveTo(-6*u,2*u,6*u,-0.6*u);g.quadraticCurveTo(13*u,-1.4*u,14*u,-3.4*u);g.quadraticCurveTo(8*u,-2.6*u,0,-1.6*u);g.closePath();g.fill();
    if(k==="fox"){g.fillStyle=D(belly);g.beginPath();g.ellipse(13*u,-2.8*u,2.6*u,1.6*u,0,0,6.283);g.fill()}
    g.strokeStyle=D([40,30,30]);g.lineWidth=0.8*u;g.beginPath();g.arc(10.6*u,-5.4*u,1.4*u,0.2,2.6);g.stroke();
    g.restore();
    // drifting z's
    const a=(t%3000)/3000;g.scale(dir,1);g.fillStyle=`rgba(255,255,255,${0.75*(1-a)})`;g.font=`600 ${Math.round(6*u+a*3*u)}px "Familjen Grotesk", Arial, sans-serif`;g.fillText("z",dir*(10*u)+a*6*u,-16*u-a*12*u);
    g.restore();return}
  const hop=tap>0&&k==="dog"?Math.abs(Math.sin(tap*9))*3*u:0;g.translate(0,-hop);
  // tail: cats swish slowly, dogs wag (fast when greeted), foxes sweep a big brush
  const sw=k==="dog"?Math.sin(t/(tap>0?60:180))*0.5:Math.sin(t/900)*0.35;
  g.save();g.translate(-8*u,-6*u);g.rotate(sw);g.fillStyle=D(base);
  if(k==="fox"){g.beginPath();g.ellipse(-8*u,-2*u,9*u,4.4*u,-0.5,0,6.283);g.fill();g.fillStyle=D(belly);g.beginPath();g.ellipse(-15*u,-6.2*u,3*u,2.4*u,-0.5,0,6.283);g.fill()}
  else if(k==="cat"){g.strokeStyle=D(p.coat===3?mark:base);g.lineWidth=2.6*u;g.lineCap="round";g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(-8*u,-2*u,-7*u,-12*u);g.stroke();g.lineCap="butt"}
  else{g.strokeStyle=D(base);g.lineWidth=2.4*u;g.lineCap="round";g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(-5*u,-4*u,-6*u,-10*u);g.stroke();g.lineCap="butt"}
  g.restore();
  // body, sitting
  g.fillStyle=D(base);g.beginPath();g.ellipse(-2*u,-8*u,9*u,8.4*u,0,0,6.283);g.fill();
  g.beginPath();g.ellipse(3*u,-13*u,5.4*u,8*u,0.2,0,6.283);g.fill();
  g.fillStyle=D(belly);g.beginPath();g.ellipse(5*u,-11*u,3.4*u,6*u,0.2,0,6.283);g.fill();
  if(k==="cat"&&p.coat===3){g.fillStyle=D(mark);g.beginPath();g.ellipse(-5*u,-11*u,4.4*u,3.6*u,0.3,0,6.283);g.fill();g.fillStyle=D([50,44,44]);g.beginPath();g.ellipse(-3*u,-4*u,3.6*u,2.4*u,0,0,6.283);g.fill()}
  if(k==="cat"&&p.coat===0){g.strokeStyle=D(mark);g.lineWidth=1.3*u;for(const dy of [-12,-8,-4]){g.beginPath();g.moveTo(-9*u,dy*u);g.quadraticCurveTo(-5*u,(dy-1)*u,-2*u,dy*u);g.stroke()}}
  // legs
  g.fillStyle=D(k==="fox"?mark:base);g.fillRect(2*u,-3*u,2.6*u,3*u);g.fillRect(6*u,-3*u,2.6*u,3*u);
  if(k!=="fox"){g.fillStyle=D(belly);g.fillRect(2*u,-1*u,2.6*u,1*u);g.fillRect(6*u,-1*u,2.6*u,1*u)}
  // head
  const hx=6*u,hy=-22*u,tilt=Math.sin(t/2600)*0.08+(tap>0&&k==="cat"?Math.sin(tap*Math.PI)*0.25:0);
  g.save();g.translate(hx,hy);g.rotate(tilt);g.fillStyle=D(base);
  if(k==="dog"){g.beginPath();g.ellipse(0,0,6*u,5.6*u,0,0,6.283);g.fill();g.beginPath();g.ellipse(5*u,2*u,4*u,3*u,0,0,6.283);g.fill();
    g.fillStyle=D(mark);g.beginPath();g.ellipse(-3.4*u,1.6*u,2.4*u,5*u,0.35+Math.sin(t/700)*0.05,0,6.283);g.fill();
    g.fillStyle=D([30,26,26]);g.beginPath();g.arc(8.4*u,1.2*u,1.3*u,0,6.283);g.fill();
    if(tap>0){g.fillStyle=D([226,96,110]);g.beginPath();g.ellipse(6.4*u,5.2*u,1.4*u,2.2*u,0,0,6.283);g.fill()}
    g.fillStyle=D([200,50,50]);g.fillRect(-4*u,5.4*u,8*u,1.8*u)}
  else{g.beginPath();g.ellipse(0,0,6*u,5.4*u,0,0,6.283);g.fill();
    if(k==="fox"){g.beginPath();g.moveTo(3*u,-1*u);g.lineTo(10.6*u,2.2*u);g.lineTo(3*u,4.4*u);g.closePath();g.fill();g.fillStyle=D(belly);g.beginPath();g.moveTo(2*u,2.6*u);g.lineTo(10*u,2.6*u);g.lineTo(2*u,5.6*u);g.closePath();g.fill();
      g.fillStyle=D([30,26,26]);g.beginPath();g.arc(10.4*u,2.2*u,1*u,0,6.283);g.fill()}
    g.fillStyle=D(base);g.beginPath();g.moveTo(-4.6*u,-2*u);g.lineTo(-3.4*u,-9.6*u);g.lineTo(0.4*u,-4.4*u);g.closePath();g.moveTo(1*u,-4.6*u);g.lineTo(4.4*u,-9.4*u);g.lineTo(5*u,-2.4*u);g.closePath();g.fill();
    g.fillStyle=D(k==="fox"?[40,30,28]:[236,170,170],0.8);g.beginPath();g.moveTo(-3.8*u,-3*u);g.lineTo(-3.2*u,-7.6*u);g.lineTo(-1*u,-4.6*u);g.closePath();g.fill();
    if(k==="cat"){g.fillStyle=D([226,140,140]);g.beginPath();g.arc(5.4*u,1.2*u,0.8*u,0,6.283);g.fill();g.strokeStyle=D([255,255,255],0.6);g.lineWidth=0.4*u;
      for(const dy of [0.8,2]){g.beginPath();g.moveTo(5*u,dy*u);g.lineTo(10*u,(dy-0.6)*u);g.stroke()}}}
  // eye, blinking now and then
  const blink=(t%4300)<140||(tap>0&&k==="cat"&&tap<0.5);
  if(blink){g.strokeStyle=D([30,26,26]);g.lineWidth=0.8*u;g.beginPath();g.moveTo(1.4*u,-0.6*u);g.lineTo(3.8*u,-0.6*u);g.stroke()}
  else{g.fillStyle=D(k==="cat"?[120,180,80]:[40,30,26]);g.beginPath();g.ellipse(2.6*u,-0.8*u,1.2*u,1.4*u,0,0,6.283);g.fill();g.fillStyle=D([20,18,18]);g.beginPath();g.ellipse(2.8*u,-0.8*u,0.5*u,1.2*u,0,0,6.283);g.fill()}
  g.restore();g.restore();
}
// The layered cabin uses pixel sprites. Legacy canvases retain the vector animals.
const cabinAnimalSprites=new Map();
// Small, fixed shade steps give the fur the same grain as the wood and wool.
const CABIN_FUR_DITHER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
function cabinAnimalArt(p,asleep,elevation){
  const pose=asleep?"Rest":"Sit",source=CX.img[p.kind+pose];
  const coatIndex=Math.max(0,Math.min(PET_COATS[p.kind].length-1,p.coat|0));
  const nightStep=Math.round(clamp01((0.22-elevation)/0.52)*4);
  const key=`${p.kind}:${pose}:${coatIndex}:${nightStep}`;
  if(cabinAnimalSprites.has(key))return cabinAnimalSprites.get(key);
  const {width:w,height:h}=source,canvas=cxCanvas(w,h),g=canvas.getContext("2d");
  g.drawImage(source,0,0);
  const image=g.getImageData(0,0,w,h),data=image.data,[,base,belly,mark]=petColors(p);
  const night=nightStep/4,outside=p.kind==="fox";
  const saturation=outside?lerp(0.84,0.57,night):lerp(0.82,0.72,night);
  const daylight=outside?[0.94,0.96,1]:[0.96,0.91,0.84];
  const dusk=outside?[0.50,0.61,0.82]:[0.82,0.72,0.60];
  const light=daylight.map((v,k)=>lerp(v,dusk[k],night));
  for(let i=0;i<data.length;i+=4){
    if(!data[i+3])continue;
    const r=data[i],green=data[i+1],b=data[i+2];
    const fur=r>=green*1.08&&green>=r*0.45&&green>=b;
    const px=(i/4)%w,py=Math.floor(i/4/w),x=px/w,y=py/h;
    if(coatIndex&&fur){
      const t=clamp01(((0.3*r+0.59*green+0.11*b)/255-0.09)/0.8);
      const calico=p.kind==="cat"&&coatIndex===3&&(x+y<0.63||x>0.63&&y>0.38);
      for(let k=0;k<3;k++)data[i+k]=calico?lerp(12,mark[k],t):t<0.58?lerp(12,base[k],t/0.58):lerp(base[k],belly[k],(t-0.58)/0.42);
    }
    // Indoor highlights face the hearth. The fox is lit by the outside sky.
    const gray=data[i]*0.3+data[i+1]*0.59+data[i+2]*0.11;
    const hearth=outside?1:lerp(1.08,0.97,x);
    const threshold=CABIN_FUR_DITHER[(py%4)*4+px%4]/16;
    for(let k=0;k<3;k++){
      const shaded=lerp(gray,data[i+k],saturation)*light[k]*hearth;
      // Keep the silhouette, eyes and small facial details from the source sprite.
      data[i+k]=fur&&data[i+3]===255?Math.floor(shaded/8+threshold)*8:shaded;
    }
  }
  g.putImageData(image,0,0);
  cabinAnimalSprites.set(key,canvas);
  return canvas;
}
function paintCabinAnimal(g,p,x,y,width,t,sun){
  const asleep=petAsleep(sun),im=cabinAnimalArt(p,asleep,sun.e);
  const height=width*im.height/im.width;
  const idle=Math.sin(t/(asleep?1250:780));
  const hop=asleep?0:Math.abs(Math.sin(tapBump("pet",1400)*9))*width*0.07;
  const drawHeight=height*(1+idle*(asleep?0.025:0.015));
  g.save();
  g.imageSmoothingEnabled=false;
  g.fillStyle="#140d0977";g.beginPath();
  g.ellipse(x,y-1,width*.43,width*.075,0,0,Math.PI*2);g.fill();
  g.drawImage(im,Math.round(x-width/2),Math.round(y-hop-drawHeight),Math.round(width),Math.round(drawHeight));
  g.restore();
  return height;
}
function paintCabinDecor(g,c,t){
  const holidays=HOL();
  if(!holidays.size)return;
  const {S,x0,y0,layout,grid}=c,I=CX.img,[dx,dy]=layout.decor;
  g.save();g.translate(-x0*S,-y0*S);g.scale(S,S);
  const place=(im,x,y,width)=>{
    const h=width*im.height/im.width;
    g.drawImage(im,Math.round(x-width/2),Math.round(y-h),Math.round(width),Math.round(h));
  };
  if(holidays.has("christmas")){
    const [treeX,treeY,treeWidth]=layout.tree;
    const lightY=treeY-treeWidth*0.65;
    const glow=g.createRadialGradient(treeX,lightY,0,treeX,lightY,treeWidth*0.72);
    const twinkle=0.08+0.025*Math.sin(t/550);
    glow.addColorStop(0,warm(twinkle));glow.addColorStop(1,warm(0));
    g.fillStyle=glow;
    g.fillRect(treeX-treeWidth,lightY-treeWidth,treeWidth*2,treeWidth*2);
    place(I.tree,treeX,treeY,treeWidth);
    if(holidays.has("xmas")||holidays.has("xmaseve"))place(I.presents,treeX-treeWidth*0.46,treeY+4,45);
    [I.sock1,I.sock2,I.sock3].forEach((im,i)=>{
      g.save();g.translate(layout.rail[0]+i*21*grid.k,layout.rail[1]);
      g.rotate(Math.sin(t/1700+i*2)*0.023);
      place(im,0,im.height*grid.k*.62,im.width*grid.k*.62);g.restore();
    });
    const size=I.wreath.width*grid.k*.82;
    const top=Math.min(grid.gy+grid.gh-size,Math.max(layout.wreath[1],y0+11/S));
    place(I.wreath,layout.wreath[0],top+I.wreath.height*size/I.wreath.width,size);
  }
  if(holidays.has("halloween"))place(I.pumpkin,dx,dy,56);
  if(holidays.has("thanksgiving"))place(I.harvest,dx,dy,56);
  const garland=holidays.has("valentine")?I.hearts:holidays.has("newyear")?I.stars:null;
  if(garland){
    const width=grid.ww*0.46,top=Math.max(grid.wy+10,y0+12/S);
    place(garland,grid.wx+grid.ww*0.63,top+width*garland.height/garland.width,width);
  }
  if(holidays.has("birthday"))paintBalloons(g,t,grid.k*1.1,rgb,dx,dy-40);
  g.restore();
}
function petHit(x,y,u){scene.hot.push({id:"pet",x,y:y-12*u,r:Math.max(26,18*u)})}
function petAsleep(s){return s.e<0.02}
function petNote(p){const n=p.name||({cat:"The cat",dog:"The dog",fox:"The fox"})[p.kind],asleep=scene.sun&&petAsleep(scene.sun);
  if(asleep)return n+" is resting quietly.";
  return p.kind==="cat"?n+" blinks slowly at you. That's a cat hello.":p.kind==="dog"?n+" is so happy you're here.":n+" tilts its head, then goes back to watching the trees.";
}
// Cabin: by the fire. The fox stays outside, in the snow below the window.
function paintPetCabin(g,c,t,s){
  const pet=petNow();if(!pet||pet.kind==="fox")return;const {k,fx,fw,floorY}=c,u=k*1.25,x=c.petX!=null?c.petX:fx+fw+16*k,y=c.petY!=null?c.petY:floorY+14*k;
  paintPet(g,pet,x,y,u,-1,reduceMotion?0:t,petAsleep(s));petHit(x,y,u);
}
function paintPetWindow(g,c,gw,gh,t,s){
  const pet=petNow();if(!pet||pet.kind!=="fox")return;const u=Math.max(1,gw/220),x=gw*0.36,y=gh*0.9;
  paintPet(g,pet,x,y,u,1,reduceMotion?0:t,petAsleep(s));petHit(c.gx+x,c.gy+y,u);
}
function renderPetPanel(){
  const box=$("pet-kind");if(!box)return;const p=state.pet||{kind:"",coat:0,name:""};
  box.replaceChildren(...[["","None"],["cat","Cat"],["dog","Dog"],["fox","Fox"]].map(([v,l])=>el("button",{type:"button","aria-pressed":String((p.kind||"")===v),onclick:()=>{state.pet=Object.assign({},p,{kind:v,coat:0});save();renderPetPanel();topo()}},l)));
  const coats=p.kind&&PET_COATS[p.kind]&&PET_COATS[p.kind].length>1?PET_COATS[p.kind]:[];
  $("pet-coatrow").hidden=!coats.length;$("pet-namerow").hidden=!p.kind;
  $("pet-coat").replaceChildren(...coats.map(([l,b],i)=>el("button",{type:"button","aria-pressed":String((p.coat|0)===i),onclick:()=>{state.pet=Object.assign({},p,{coat:i});save();renderPetPanel();topo()}},
    el("i",{class:"petsw",style:"background:"+rgb(b)}),l)));
  const n=$("pet-name");if(document.activeElement!==n)n.value=p.name||"";
}
