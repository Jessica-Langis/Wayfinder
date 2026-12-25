"use strict";
// ================= living landscape (from the deployed version) =================
// Sunrise and sunset for the Wenatchee, WA area, worked out from the date (NOAA's solar equations).
// Returned as local clock hours. maxE is how high the drawn sun climbs, not an astronomical figure.
const SUN_LAT=47.42,SUN_LON=-120.31;
function sunTimes(d){
  const R=Math.PI/180,sin=x=>Math.sin(x*R),y=d.getFullYear(),m=d.getMonth(),day=d.getDate();
  const n=Math.round(Date.UTC(y,m,day,12)/864e5+2440587.5-2451545)-SUN_LON/360;
  const M=(357.5291+0.98560028*n)%360,C=1.9148*sin(M)+0.02*sin(2*M)+0.0003*sin(3*M),L=(M+C+282.9372)%360;
  const noon=2451545+n+0.0053*sin(M)-0.0069*sin(2*L),dec=Math.asin(sin(L)*sin(23.4397))/R;
  const w=Math.acos((sin(-0.833)-sin(SUN_LAT)*sin(dec))/(Math.cos(SUN_LAT*R)*Math.cos(dec*R)))/R;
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
const scene={W:0,H:0,ctx:null,far:[],mid:[],near:[],trees:[],stars:[],sun:null,pal:null,last:0,raf:0};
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
  buildSceneCore(W,H,"cabin");
}
function buildSceneCore(W,H,kind){
  scene.lake=H*0.74;
  scene.far=ridgeLine(11,W,H*0.60,H*0.30,5,true);
  scene.mid=ridgeLine(29,W,H*0.70,H*0.16,6,true);
  scene.near=ridgeLine(47,W,H*0.76,H*0.07,8,false);
  const rt=mulberry(91);scene.trees=[];
  for(let x=-10;x<W+10;x+=7+rt()*12){const y=interp(scene.near,x);const h=10+rt()*(W<500?18:28);scene.trees.push([x,y+2,h,4+rt()*5])}
  const rs=mulberry(7);scene.stars=[];for(let k=0;k<Math.round(W*H/2600);k++)scene.stars.push([rs()*W,rs()*H*0.6,rs()*1.3+.3,rs()*6.28]);
  scene.kind=kind;
  if(scene.kind==="spring")buildSpring(W,H);
  if(scene.kind==="cabin")buildCabin(W,H);
  if(scene.kind==="fall")buildFall(W,H);
  buildWx(W,H);
}
// Winter (Nov-Feb) is the cabin, spring (Mar-May) the orchard, summer (Jun-Aug) the lake,
// fall (Sep-Oct) a hillside forest turning color.
// Preview with ?season=cabin, ?season=spring, ?season=lake or ?season=fall.
function seasonKind(){
  let f=null;try{f=new URLSearchParams(location.search).get("season")}catch(e){}
  if(f==="cabin"||f==="spring"||f==="lake"||f==="fall")return f;
  return KIND_OF_SEASON[season()]||"cabin";
}
const mix=(a,b,f)=>a.map((v,i)=>Math.round(v+(b[i]-v)*f));
const clamp01=v=>Math.max(0,Math.min(1,v));
const BLOSSOM=[[247,232,237],[242,211,220],[255,255,255],[233,194,207],[221,232,200]];
function buildSpring(W,H){
  const L=scene.lake,rb=mulberry(53);
  scene.blooms=[];for(let k=0;k<W/5;k++){const x=rb()*W,top=interp(scene.mid,x);scene.blooms.push([x,top+3+rb()*(L-top)*0.9,0.8+rb()*1.6])}
  const cluster=(x,y,r)=>{const out=[];const n=3+Math.floor(rb()*3),base=Math.floor(rb()*BLOSSOM.length);
    for(let i=0;i<n;i++)out.push([x+(rb()-0.5)*r*1.6,y-r*0.6-rb()*r*0.8,r*(0.45+rb()*0.35),(base+Math.floor(rb()*2))%BLOSSOM.length]);return out};
  scene.hillTrees=[];scene.trees.forEach(([x,y,h,w],i)=>{if(i%2)return;const r=w*(0.9+rb()*0.6);scene.hillTrees.push({x,y,r,blobs:cluster(x,y,r)})});
  scene.orch=[];for(let x=-10;x<W+10;x+=22+rb()*10){const y=L+(H-L)*0.08,r=7+rb()*3;scene.orch.push({x,y,r,blobs:cluster(x,y,r)})}
  const tree=(x,cy,R)=>{const blobs=[];for(let k=0;k<110;k++){const a=rb()*6.283,d=Math.sqrt(rb());blobs.push([x+Math.cos(a)*d*R*1.15,cy+Math.sin(a)*d*R*0.72,R*(0.07+rb()*0.11),Math.floor(rb()*BLOSSOM.length)])}
    const limbs=[];for(let k=0;k<5;k++){const a=-Math.PI/2+(rb()-0.5)*2.2;limbs.push([x+Math.cos(a)*R*0.8,cy+Math.sin(a)*R*0.5])}return {x,cy,R,blobs,limbs}};
  scene.big=[tree(W*0.03,H*0.68,H*0.16),tree(W*0.97,H*0.5,H*0.23)];
  scene.petals=[];for(let k=0;k<22;k++)scene.petals.push([rb()*W,rb()*H,0.4+rb()*0.8,rb()*6.28]);
}
const FALL=[[208,84,38],[230,140,44],[186,52,38],[236,184,64],[168,116,48],[214,110,60]];
function buildFall(W,H){
  const L=scene.lake,rb=mulberry(67),n=FALL.length;
  scene.fallDots=[];for(let k=0;k<W/3;k++){const x=rb()*W,top=interp(scene.mid,x);scene.fallDots.push([x,top+2+rb()*(L-top)*0.95,1+rb()*1.8,Math.floor(rb()*n)])}
  const cluster=(x,y,r)=>{const out=[];const c=3+Math.floor(rb()*3),base=Math.floor(rb()*n);
    for(let i=0;i<c;i++)out.push([x+(rb()-0.5)*r*1.6,y-r*0.6-rb()*r*0.8,r*(0.45+rb()*0.35),(base+Math.floor(rb()*2))%n]);return out};
  scene.hillTrees=[];scene.conifers=[];
  scene.trees.forEach(([x,y,h,w],i)=>{if(i%3===0)scene.conifers.push([x,y,h,w]);else{const r=w*(0.9+rb()*0.6);scene.hillTrees.push({x,y,r,blobs:cluster(x,y,r)})}});
  scene.forest=[];
  for(const [row,gap,rr] of [[0.03,13,8],[0.13,17,11]])for(let x=-12;x<W+12;x+=gap+rb()*10){const y=L+(H-L)*row+Math.sin(x/70)*3,r=rr+rb()*4;
    if(rb()<0.25)scene.forest.push({pine:true,x,y,h:r*3.4});else scene.forest.push({x,y,r,blobs:cluster(x,y,r)})}
  const tree=(x,cy,R)=>{const blobs=[];for(let k=0;k<100;k++){const a=rb()*6.283,d=Math.sqrt(rb());blobs.push([x+Math.cos(a)*d*R*1.15,cy+Math.sin(a)*d*R*0.72,R*(0.08+rb()*0.12),Math.floor(rb()*n)])}
    const limbs=[];for(let k=0;k<5;k++){const a=-Math.PI/2+(rb()-0.5)*2.2;limbs.push([x+Math.cos(a)*R*0.8,cy+Math.sin(a)*R*0.5])}return {x,cy,R,blobs,limbs}};
  scene.fallBig=[tree(W*0.03,H*0.68,H*0.16),tree(W*0.97,H*0.5,H*0.23)];
  scene.litter=[];for(let k=0;k<W/4;k++)scene.litter.push([rb()*W,L+(H-L)*(0.22+rb()*0.78),1+rb()*1.6,Math.floor(rb()*n)]);
  scene.leaves=[];for(let k=0;k<26;k++)scene.leaves.push([rb()*W,rb()*H,0.4+rb()*0.8,rb()*6.28,Math.floor(rb()*n)]);
}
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
function interp(pts,x){for(let k=1;k<pts.length;k++)if(pts[k][0]>=x){const a=pts[k-1],b=pts[k],f=(x-a[0])/(b[0]-a[0]||1);return a[1]+(b[1]-a[1])*f}return pts[pts.length-1][1]}
function fillRidge(g,pts,bottom){g.beginPath();g.moveTo(pts[0][0],bottom);for(const p of pts)g.lineTo(p[0],p[1]);g.lineTo(pts[pts.length-1][0],bottom);g.closePath()}
// ---------- tap the scene ----------
// Tap the fire, the sun or moon, the sky, the water, the trees, or a creature, and the scene answers.
// Drawing code registers tap targets each frame in scene.hot; reactions are timed in scene.fx
// and short-lived effects (petals, sparks, ripples, shooting stars, birds) live in scene.bursts.
scene.hot=[];scene.fx={};scene.bursts=[];
function tapProg(id,dur){const t0=scene.fx[id];if(t0==null)return -1;const p=(performance.now()-t0)/dur;if(p>1){delete scene.fx[id];return -1}return p}
function tapBump(id,dur){const p=tapProg(id,dur);return p<0?0:Math.sin(Math.PI*Math.min(1,p*1.6))*(p<0.6?1:1-(p-0.6)/0.4)}
function addBurst(kind,x,y,extra){
  const r=mulberry(Math.floor(performance.now())%100000),parts=[];
  const n={petal:22,leaf:20,spark:18,birds:5}[kind]||0;
  for(let i=0;i<n;i++)parts.push([r()*2-1,r()*2-1,r(),r()*6.28,Math.floor(r()*6)]);
  scene.bursts.push(Object.assign({kind,x,y,t0:performance.now(),dur:{petal:2600,leaf:3000,spark:1600,ring:1800,star:1300,birds:4200,hoo:1700,pulse:1400,hearts:1600}[kind]||1500,parts,seed:r()},extra||{}));
  if(scene.bursts.length>14)scene.bursts.shift();
}
function paintTapFx(g,time){
  if(!scene.bursts.length)return;
  const {W,H}=scene,now=performance.now(),ks=Math.max(0.8,Math.min(1.25,W/900)),night=scene.sun&&scene.sun.e<0.02;
  scene.bursts=scene.bursts.filter(b=>now-b.t0<b.dur);
  for(const b of scene.bursts){const a=(now-b.t0)/b.dur,fade=a<0.75?1:1-(a-0.75)/0.25;
    g.save();if(b.clip){g.beginPath();g.rect(b.clip[0],b.clip[1],b.clip[2],b.clip[3]);g.clip()}
    if(b.kind==="petal"||b.kind==="leaf"){const leaf=b.kind==="leaf",cols=leaf?FALL:BLOSSOM,sec=a*b.dur/1000;
      for(const [vx,vy,s,ph,ci] of b.parts){const x=b.x+vx*60*ks*sec+Math.sin(sec*3+ph)*10*ks,y=b.y+vy*24*ks*sec+(leaf?34:22)*ks*sec*sec;
        g.globalAlpha=fade;g.fillStyle=rgb(cols[ci%cols.length]);g.save();g.translate(x,y);g.rotate(sec*4+ph);g.scale(1,0.55+0.45*Math.sin(sec*6+ph));
        g.strokeStyle=leaf?"rgba(90,40,20,.55)":"rgba(200,120,150,.45)";g.lineWidth=0.8;g.beginPath();g.ellipse(0,0,(leaf?5.6:4)*ks*(0.8+s*0.5),(leaf?2.9:2.1)*ks,0,0,6.283);g.fill();g.stroke();g.restore()}}
    else if(b.kind==="spark"){const sec=a*b.dur/1000;
      for(const [vx,vy,s,ph] of b.parts){const life=Math.max(0,1-a*(1.2+s*0.6));if(!life)continue;
        const x=b.x+vx*22*ks*sec+Math.sin(sec*8+ph)*4*ks,y=b.y-(50+70*s)*ks*sec;
        g.globalAlpha=life;g.fillStyle=s>0.5?"#FFD36E":"#FF9A3D";g.beginPath();g.arc(x,y,(1.2+s*1.4)*ks,0,6.283);g.fill()}}
    else if(b.kind==="ring"){g.strokeStyle="rgba(255,255,255,.7)";g.lineWidth=1.2;
      for(let i=0;i<3;i++){const f=a*1.25-i*0.18;if(f<=0||f>1)continue;const r=(4+f*34)*ks;g.globalAlpha=(1-f)*0.9;g.beginPath();g.ellipse(b.x,b.y,r,r*0.28,0,0,6.283);g.stroke()}
      if(a<0.35){g.fillStyle="rgba(255,255,255,.75)";for(let i=0;i<6;i++){const an=-Math.PI*(0.15+0.7*i/5),d=a*40*ks;g.globalAlpha=1-a/0.35;g.beginPath();g.arc(b.x+Math.cos(an)*d,b.y+Math.sin(an)*d*0.9+a*a*60*ks,1.6*ks,0,6.283);g.fill()}}}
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
    else if(best.id==="loon")addBurst("ring",best.x,best.y+4);
    else if(best.id==="owl")addBurst("hoo",best.x,best.y-10);
    else if(best.id==="pet"){const pn=petNow();if(pn){if(!(scene.sun&&petAsleep(scene.sun)))addBurst("hearts",best.x,best.y-10);toast(petNote(pn))}}
    return}
  const kind=scene.kind,night=scene.sun&&scene.sun.e<0.02;
  if(kind==="cabin"){const cb=scene.cab;if(!cb)return;
    if(x>=cb.gx&&x<=cb.gx+cb.gw&&y>=cb.gy&&y<=cb.gy+cb.gh){buzz();const clip=[cb.gx,cb.gy,cb.gw,cb.gh];
      if(night)addBurst("star",x,Math.max(cb.gy+6,y-30),{clip,dir:x<cb.gx+cb.gw/2?1:-1});else addBurst("birds",x,y,{clip,dir:x<cb.gx+cb.gw/2?1:-1})}
    return}
  const L=scene.lake;buzz();
  if(y<L-scene.H*0.08){if(night)addBurst("star",x,y,{dir:x<scene.W/2?1:-1});else addBurst("birds",x,y,{dir:x<scene.W/2?1:-1});return}
  if(kind==="lake"){if(y>L+2)addBurst("ring",x,y);else addBurst("birds",x,y-20,{dir:x<scene.W/2?1:-1});return}
  addBurst(kind==="fall"?"leaf":"petal",x,y-10);
}
function sceneHover(e){
  if(reduceMotion)return;const c=$("scene"),rc=c.getBoundingClientRect(),x=e.clientX-rc.left,y=e.clientY-rc.top;
  c.style.cursor=scene.hot.some(h=>Math.hypot(x-h.x,y-h.y)<=h.r)?"pointer":"";
}
function paintScene(time){scene.hot.length=0;paintSceneBase(time);if(scene.ctx)paintTapFx(scene.ctx,time)}
function paintSceneBase(time){
  const {ctx:g,W,H}=scene;if(!g)return;
  if(scene.kind==="cabin"&&scene.cab){paintCabin(time);return}
  const s=scene.sun,p=scene.pal,L=scene.lake,spring=scene.kind==="spring"&&scene.big,fall=scene.kind==="fall"&&scene.fallBig;
  const nf=clamp01((0.15-s.e)/0.4);
  // sky
  const sky=g.createLinearGradient(0,0,0,L);sky.addColorStop(0,rgb(p.top));sky.addColorStop(1,rgb(p.bot));g.fillStyle=sky;g.fillRect(0,0,W,H);
  // stars
  if(s.e<0.02){const a=Math.min(1,(-s.e+0.02)/0.2);g.fillStyle="#FFFFFF";for(const st of scene.stars){g.globalAlpha=a*(0.55+0.45*Math.sin(time/900+st[3]));g.fillRect(st[0],st[1],st[2],st[2])}g.globalAlpha=1}
  // sun or moon
  let sx=null,sy=null;scene.moonAt=null;
  if(s.e>-0.06){sx=W*(0.1+0.8*s.t);sy=L-(L-H*0.12)*Math.max(0,s.e+0.04)/1.04-H*0.02;
    const glow=g.createRadialGradient(sx,sy,0,sx,sy,Math.max(W,H)*0.45);
    const warm=s.e<0.25?[255,170,90]:[255,236,190];
    glow.addColorStop(0,rgb(warm,0.55));glow.addColorStop(0.25,rgb(warm,0.18));glow.addColorStop(1,rgb(warm,0));g.fillStyle=glow;g.fillRect(0,0,W,H);
    g.fillStyle=s.e<0.12?"#FFD08A":"#FFF6DE";g.beginPath();g.arc(sx,sy,Math.max(14,W*0.022),0,6.283);g.fill();
    scene.hot.push({id:"sun",x:sx,y:sy,r:Math.max(34,W*0.04)});
  }else{const mx=W*0.82,my=H*(W<600?0.5:0.2),mr=Math.max(13,W*0.02),mp=moonPhase();scene.hot.push({id:"moon",x:mx,y:my,r:Math.max(30,mr*2.6)});
    paintMoon(g,mx,my,mr,mp);scene.moonAt={x:mx,lit:moonLit(mp)}}
  const wks=Math.max(0.75,Math.min(1.2,W/900));
  paintWxSky(g,W,H,L,p,s,time,wks);
  paintHolidaySky(g,W,H,L,s,time,false);
  // far range with snow
  fillRidge(g,scene.far,L);g.fillStyle=rgb(p.far);g.fill();
  if(isSnowSeason()){g.save();fillRidge(g,scene.far,L);g.clip();const top=Math.min(...scene.far.map(q=>q[1]));
    const sg=g.createLinearGradient(0,top,0,top+H*0.12);sg.addColorStop(0,rgb(p.snow,0.85));sg.addColorStop(1,rgb(p.snow,0));g.fillStyle=sg;g.fillRect(0,top,W,H*0.12);g.restore()}
  // haze
  const hz=g.createLinearGradient(0,H*0.45,0,L);hz.addColorStop(0,rgb(p.bot,0));hz.addColorStop(1,rgb(p.bot,0.35));g.fillStyle=hz;g.fillRect(0,H*0.45,W,L-H*0.45);
  fillRidge(g,scene.mid,L);g.fillStyle=rgb(spring?mix(p.mid,[104,132,82],0.45):fall?mix(p.mid,[150,112,64],0.35):p.mid);g.fill();
  if(fall){for(const [x,y,r,ci] of scene.fallDots){g.fillStyle=rgb(mix(FALL[ci],p.mid,0.35+0.5*nf));g.beginPath();g.arc(x,y,r,0,6.283);g.fill()}}
  if(spring){g.fillStyle=`rgba(227,179,58,${0.85-0.6*nf})`;for(const [x,y,r] of scene.blooms){g.beginPath();g.arc(x,y,r,0,6.283);g.fill()}}
  // near ridge + trees (spring: an orchard in bloom on the near hill)
  const near=spring?mix(p.near,[72,108,60],0.4):fall?mix(p.near,[92,72,42],0.35):p.near;
  fillRidge(g,scene.near,L+2);g.fillStyle=rgb(near);g.fill();
  if(spring)paintClusters(g,scene.hillTrees,near,nf,0.3);
  else if(fall){g.fillStyle=rgb(mix(near,[24,40,30],0.5));g.beginPath();for(const [x,y,h,w] of scene.conifers){g.moveTo(x,y-h);g.lineTo(x+w,y);g.lineTo(x-w,y);g.closePath()}g.fill();
    paintClusters(g,scene.hillTrees,near,nf,0.3,FALL)}
  else{g.beginPath();for(const [x,y,h,w] of scene.trees){g.moveTo(x,y-h);g.lineTo(x+w,y);g.lineTo(x-w,y);g.closePath()}g.fill()}
  if(spring){paintSpringFront(g,time,s,p,L,near,nf);paintMood(g,time,s,p,L);paintHolidayFront(g,time,s,p,L);paintStreakOutdoor(g,time,s,p,L);paintPetOutdoor(g,time,s,p,L);paintPetals(g,time,nf);paintWxFront(g,W,H,p,s,time,null,wks);
    const sc=g.createLinearGradient(0,0,0,H*0.62);sc.addColorStop(0,"rgba(5,10,25,.38)");sc.addColorStop(1,"rgba(5,10,25,0)");g.fillStyle=sc;g.fillRect(0,0,W,H*0.62);return}
  if(fall){paintFallFront(g,s,p,L,near,nf);paintMood(g,time,s,p,L);paintHolidayFront(g,time,s,p,L);paintStreakOutdoor(g,time,s,p,L);paintPetOutdoor(g,time,s,p,L);paintLeaves(g,time,near,nf);paintWxFront(g,W,H,p,s,time,null,wks);
    const sc=g.createLinearGradient(0,0,0,H*0.62);sc.addColorStop(0,"rgba(5,10,25,.38)");sc.addColorStop(1,"rgba(5,10,25,0)");g.fillStyle=sc;g.fillRect(0,0,W,H*0.62);return}
  // lake
  const lk=g.createLinearGradient(0,L,0,H);lk.addColorStop(0,rgb(p.bot.map((v,i)=>Math.round(v*0.75+p.near[i]*0.25))));lk.addColorStop(1,rgb(p.near));g.fillStyle=lk;g.fillRect(0,L,W,H-L);
  // reflection of near shore
  g.save();g.globalAlpha=0.45;g.beginPath();g.moveTo(0,L);for(const q of scene.near)g.lineTo(q[0],L+(L-q[1])*0.5+2);g.lineTo(W,L);g.closePath();g.fillStyle=rgb(p.near);g.fill();g.restore();
  // sun path on water
  if(sx!==null&&s.e>-0.04){for(let k=0;k<14;k++){const y=L+6+k*(H-L)/14;const w=(18+k*5)*(0.6+0.4*Math.sin(time/500+k*1.7));g.fillStyle=s.e<0.15?`rgba(255,196,120,${0.5-k*0.03})`:`rgba(255,250,230,${0.4-k*0.025})`;g.fillRect(sx-w/2,y,w,1.6)}}
  if(sx===null&&scene.moonAt&&scene.moonAt.lit>0.08){const ml=scene.moonAt.lit;for(let k=0;k<14;k++){const y=L+6+k*(H-L)/14;const w=(10+k*4)*(0.6+0.4*Math.sin(time/600+k*1.7))*(0.5+0.6*ml);g.fillStyle=`rgba(225,232,255,${(0.42-k*0.026)*ml})`;g.fillRect(scene.moonAt.x-w/2,y,w,1.4)}}
  // shimmer
  g.fillStyle="rgba(255,255,255,.12)";for(let k=0;k<9;k++){const y=L+10+k*(H-L)/9;const x=((time/40+k*137)%(W+200))-100;g.fillRect(x,y,60+k*8,1)}
  if(s.e>0){const bx=((time/90)%(W+120))-60,by=L+(H-L)*0.32;g.fillStyle=rgb(p.near.map(v=>Math.max(0,v-20)));g.fillRect(bx-14,by,28,2.5);g.fillRect(bx-1.5,by-13,3,13);g.beginPath();g.arc(bx,by-15,2.6,0,6.283);g.fill();g.fillRect(bx+2,by-12,1.2,14)}
  paintMood(g,time,s,p,L);
  paintHolidayFront(g,time,s,p,L);paintStreakOutdoor(g,time,s,p,L);paintPetOutdoor(g,time,s,p,L);
  paintWxFront(g,W,H,p,s,time,L,wks);
  // text scrim
  const sc=g.createLinearGradient(0,0,0,H*0.62);sc.addColorStop(0,"rgba(5,10,25,.38)");sc.addColorStop(1,"rgba(5,10,25,0)");g.fillStyle=sc;g.fillRect(0,0,W,H*0.62);
}
function isSnowSeason(){const m=scene.monthOverride!=null?scene.monthOverride:new Date().getMonth();return m>=10||m<=4||scene.kind==="cabin"}

// ---------- spring: orchard in bloom ----------
function paintSpringFront(g,time,s,p,L,near,nf){
  const {W,H}=scene;
  const md=g.createLinearGradient(0,L,0,H);md.addColorStop(0,rgb(mix(mix(p.mid,[120,150,88],0.5),[30,34,50],nf*0.4)));md.addColorStop(1,rgb(mix(near,[20,26,24],0.3)));
  g.fillStyle=md;g.fillRect(0,L,W,H-L);
  paintClusters(g,scene.orch,near,nf,0.15);
  paintBigTrees(g,scene.big,BLOSSOM,near,nf,0.06);
}
function paintBigTrees(g,trees,pal,near,nf,haze){
  const {H}=scene;
  for(const tr of trees){
    g.strokeStyle=rgb(mix([66,48,38],near,0.3*nf));g.lineCap="round";
    g.lineWidth=tr.R*0.16;g.beginPath();g.moveTo(tr.x,H+4);g.lineTo(tr.x,tr.cy+tr.R*0.2);g.stroke();
    g.lineWidth=tr.R*0.07;for(const [lx,ly] of tr.limbs){g.beginPath();g.moveTo(tr.x,tr.cy+tr.R*0.25);g.quadraticCurveTo(tr.x+(lx-tr.x)*0.3,ly+tr.R*0.3,lx,ly);g.stroke()}
    g.lineCap="butt";
    for(const [bx,by,br,ci] of tr.blobs){g.fillStyle=rgb(mix(pal[ci],near,haze+0.55*nf),0.88);g.beginPath();g.arc(bx,by,br,0,6.283);g.fill()}
  }
}
function paintClusters(g,trees,near,nf,haze,pal=BLOSSOM){
  const bark=rgb(mix([74,56,44],near,0.5));
  for(const tr of trees){g.fillStyle=bark;g.fillRect(tr.x-0.8,tr.y-tr.r*0.6,1.6,tr.r*0.65);
    for(const [bx,by,br,ci] of tr.blobs){g.fillStyle=rgb(mix(pal[ci],near,haze+0.55*nf));g.beginPath();g.arc(bx,by,br,0,6.283);g.fill()}}
}
function paintPetals(g,time,nf){
  const {W,H}=scene,t=reduceMotion?0:time;
  g.fillStyle=rgb(mix([250,222,232],[120,110,130],nf),0.85);
  for(const [x0,y0,sp,ph] of scene.petals){const y=(y0+t*0.02*sp)%(H+20)-10,x=(x0+t*0.012*sp*(1+3*((scene.wx&&scene.wx.wind)||0))+Math.sin(t/900+ph)*14)%(W+20)-10;
    g.save();g.translate(x,y);g.rotate(t/700+ph);g.beginPath();g.ellipse(0,0,2.6,1.4,0,0,6.283);g.fill();g.restore()}
}

// ---------- fall: a hillside forest turning color ----------
function paintFallFront(g,s,p,L,near,nf){
  const {W,H}=scene;
  const md=g.createLinearGradient(0,L,0,H);md.addColorStop(0,rgb(mix(mix(p.mid,[178,142,72],0.5),[30,34,50],nf*0.4)));md.addColorStop(1,rgb(mix(near,[46,32,20],0.3)));
  g.fillStyle=md;g.fillRect(0,L,W,H-L);
  for(const [x,y,r,ci] of scene.litter){g.fillStyle=rgb(mix(FALL[ci],near,0.25+0.55*nf),0.8);g.beginPath();g.ellipse(x,y,r*1.4,r*0.7,0,0,6.283);g.fill()}
  const pineCol=rgb(mix([34,56,42],near,0.25+0.5*nf));
  for(const tr of scene.forest){
    if(tr.pine){const {x,y,h}=tr;g.fillStyle=pineCol;for(let i=0;i<3;i++){const ty=y-h*i*0.26,w=h*0.3*(1-i*0.25);g.beginPath();g.moveTo(x-w,ty);g.lineTo(x,ty-h*0.42);g.lineTo(x+w,ty);g.closePath();g.fill()}}
    else paintClusters(g,[tr],near,nf,0.12,FALL)}
  paintBigTrees(g,scene.fallBig,FALL,near,nf,0.04);
}
function paintLeaves(g,time,near,nf){
  const {W,H}=scene,t=reduceMotion?0:time;
  for(const [x0,y0,sp,ph,ci] of scene.leaves){const y=(y0+t*0.025*sp)%(H+20)-10,x=(x0+t*0.015*sp*(1+3*((scene.wx&&scene.wx.wind)||0))+Math.sin(t/800+ph)*18)%(W+20)-10;
    g.fillStyle=rgb(mix(FALL[ci],near,0.1+0.5*nf),0.9);
    g.save();g.translate(x,y);g.rotate(t/600+ph);g.scale(1,0.55+0.45*Math.sin(t/400+ph));g.beginPath();g.ellipse(0,0,3.4,1.8,0,0,6.283);g.fill();g.restore()}
}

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
  paintStreakWindow(g,gw,gh,t);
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
    im.onload=()=>{if(--left===0){CX.ready=true;if(scene.kind==="cabin")paintScene(performance.now())}};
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
  const desktop=scene.monthOverride==null&&matchMedia("(min-width:901px)").matches;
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
    paintStreakCabin(a,c,t,night);paintSillBooks(a,c);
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
  paintStreakCabin(g,c,t,night);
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
// What you've spent your afternoons on lately shows up on the lakeshore.
// Last 30 days of the journal, weighted by each idea's length and how recent it was.
// Preview any scene with ?scene=read (or make, wander, learn, nest, dream, play, cook, all).
const MOOD_LINES={read:"Lately: a lot of reading by the fire",make:"Lately: making things for you",wander:"Lately: plenty of fresh air",
  learn:"Lately: learning something new",nest:"Lately: making the house yours",dream:"Lately: dreaming up summer",
  play:"Lately: a few good hours of games",cook:"Lately: something good cooking"};
const MOOD_SEASON={
  cabin:{read:"Lately: curled up with a good book",make:"Lately: making ornaments by the fire",wander:"Lately: boots by the door, plenty of fresh air",learn:"Lately: stargazing and learning something new",nest:"Lately: making the cabin cozy",dream:"Lately: dreaming up summer and the year ahead",play:"Lately: games by the fire",cook:"Lately: soup on the hearth"},
  spring:{read:"Lately: picnics and a good book",make:"Lately: making things in the sunshine",wander:"Lately: out on the bike, plenty of fresh air",learn:"Lately: learning something new, with the birds",nest:"Lately: planting tulips",dream:"Lately: dreaming big",play:"Lately: board games on the picnic blanket",cook:"Lately: strawberry pie and lemonade"},
  lake:{read:"Lately: reading on the dock",make:"Lately: making things in the sunshine",wander:"Lately: out on the water, plenty of fresh air",learn:"Lately: learning something new, with the loons",nest:"Lately: making the lake feel like home",dream:"Lately: dreaming of the next paddle",play:"Lately: games on the dock",cook:"Lately: dinner on the grill"},
  fall:{read:"Lately: cozy by the fire pit with a good book",make:"Lately: carving and making things",wander:"Lately: crunching through the leaves",learn:"Lately: learning something new, with the owls",nest:"Lately: pumpkins and hay bales",dream:"Lately: dreaming big",play:"Lately: games on the hay bales",cook:"Lately: chili over the fire"}
};
const FLAGS=["#E3A73F","#6DB2BE","#93C06A","#D98C72","#B79BCB","#8FA9DD"];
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
function groundAt(x,L){if(scene.kind==="spring"||scene.kind==="fall")return L+(scene.H-L)*0.34+Math.sin(x/90)*2;return Math.min(interp(scene.near,x)+2,L+1)}
const warm=a=>`rgba(255,200,115,${a})`;
const MOOD_DRAW={
  nest(g,t,k,glow,sil,L,W){
    const x=W*0.1,y=groundAt(x,L),w=30*k,h=20*k;
    if(glow>0){const r=g.createRadialGradient(x,y-h/2,0,x,y-h/2,55*k);r.addColorStop(0,warm(0.35*glow));r.addColorStop(1,warm(0));g.fillStyle=r;g.fillRect(x-55*k,y-h/2-55*k,110*k,110*k)}
    for(let i=0;i<4;i++){const f=((t/2600)+i/4)%1;g.fillStyle=`rgba(235,235,240,${0.28*(1-f)})`;g.beginPath();
      g.arc(x+w*0.22+2.5*k+Math.sin(f*6+i)*4*k+f*10*k,y-h-16*k-f*40*k,(3+f*7)*k,0,6.283);g.fill()}
    g.fillStyle=rgb(sil);g.fillRect(x-w/2,y-h,w,h);g.fillRect(x+w*0.22,y-h-14*k,5*k,12*k);
    g.beginPath();g.moveTo(x-w/2-4*k,y-h+1);g.lineTo(x,y-h-14*k);g.lineTo(x+w/2+4*k,y-h+1);g.closePath();g.fill();
    g.fillStyle=warm(0.45+0.55*glow);g.fillRect(x-w*0.34,y-h*0.7,6*k,6*k);g.fillRect(x+w*0.12,y-h*0.7,6*k,6*k);
    g.strokeStyle="#93C06A";g.lineWidth=1.6*k;g.beginPath();g.arc(x-w*0.08,y-h*0.32,2.6*k,0,6.283);g.stroke();
  },
  read(g,t,k,glow,sil,L,W,H,m){
    const x=W*0.3,y=groundAt(x,L),fl=1+0.08*Math.sin(t/90)+0.05*Math.sin(t/37);
    if(scene.kind==="spring"){const bx=x+18*k;
      g.fillStyle="rgb(168,58,48)";g.beginPath();g.moveTo(bx-24*k,y+2*k);g.lineTo(bx+20*k,y+2*k);g.lineTo(bx+15*k,y-5*k);g.lineTo(bx-19*k,y-5*k);g.closePath();g.fill();
      g.strokeStyle="rgba(240,220,190,.7)";g.lineWidth=1.2*k;for(const f of [-0.5,0,0.5]){g.beginPath();g.moveTo(bx+f*36*k,y+2*k);g.lineTo(bx+f*30*k,y-5*k);g.stroke()}
      g.beginPath();g.moveTo(bx-21*k,y-1.5*k);g.lineTo(bx+17*k,y-1.5*k);g.stroke();g.fillStyle=rgb(sil);}
    else{
    const r=g.createRadialGradient(x,y-4*k,0,x,y-4*k,70*k*fl);r.addColorStop(0,`rgba(255,150,60,${(0.3+0.45*glow)})`);r.addColorStop(1,"rgba(255,150,60,0)");
    g.fillStyle=r;g.fillRect(x-70*k,y-74*k,140*k,140*k);
    ["#FF8A3D","#FFB347","#FFD36E"].forEach((c,i)=>{const hh=(11-i*2.5+3*Math.sin(t/110+i*2))*k*fl,ww=(7-i*1.6)*k;
      g.fillStyle=c;g.beginPath();g.moveTo(x-ww,y-2*k);g.quadraticCurveTo(x-ww*0.6,y-hh*0.6,x+Math.sin(t/150+i)*1.5*k,y-2*k-hh);g.quadraticCurveTo(x+ww*0.6,y-hh*0.6,x+ww,y-2*k);g.closePath();g.fill()});
    g.fillStyle=rgb(sil);g.save();g.translate(x,y-1*k);g.rotate(0.35);g.fillRect(-9*k,-1.5*k,18*k,3*k);g.rotate(-0.7);g.fillRect(-9*k,-1.5*k,18*k,3*k);g.restore();
    }
    const rx=x+22*k;
    g.beginPath();g.arc(rx,y-19*k,3.6*k,0,6.283);g.fill();
    g.beginPath();g.moveTo(rx-3*k,y-15*k);g.lineTo(rx+3.5*k,y-15*k);g.lineTo(rx+4.5*k,y-3*k);g.lineTo(rx-4*k,y-3*k);g.closePath();g.fill();
    g.beginPath();g.moveTo(rx-3*k,y-6*k);g.lineTo(rx-9*k,y-9*k);g.lineTo(rx-12*k,y);g.lineTo(rx-9.5*k,y);g.lineTo(rx-8*k,y-5*k);g.lineTo(rx+2*k,y-1*k);g.closePath();g.fill();
    g.save();g.translate(rx-6.5*k,y-12*k);g.rotate(-0.5);g.fillStyle=`rgba(244,234,210,${0.75+0.25*glow})`;g.fillRect(-3.5*k,-2.5*k,7*k,4.5*k);g.restore();
    for(let i=0;i<m.books;i++){g.fillStyle=SPINE_COLORS[i%SPINE_COLORS.length];g.fillRect(rx+8*k+(i%2)*1.2*k,y-(i+1)*2.8*k,10*k,2.4*k)}
  },
  make(g,t,k,glow,sil,L,W){
    const x1=W*0.5,x2=W*0.64,y1=groundAt(x1,L)-28*k,y2=groundAt(x2,L)-28*k;
    g.fillStyle=rgb(sil);g.fillRect(x1-1.2*k,y1,2.4*k,groundAt(x1,L)-y1);g.fillRect(x2-1.2*k,y2,2.4*k,groundAt(x2,L)-y2);
    const cx=(x1+x2)/2,cy=(y1+y2)/2+12*k,pt=u=>[(1-u)*(1-u)*x1+2*(1-u)*u*cx+u*u*x2,(1-u)*(1-u)*y1+2*(1-u)*u*cy+u*u*y2];
    g.strokeStyle=rgb(sil);g.lineWidth=1*k;g.beginPath();g.moveTo(x1,y1);g.quadraticCurveTo(cx,cy,x2,y2);g.stroke();
    const n=7;
    for(let i=0;i<n;i++){const [px,py]=pt((i+0.5)/n),sw=Math.sin(t/700+i)*0.18;
      g.save();g.translate(px,py);g.rotate(sw);g.globalAlpha=0.95-0.35*glow;g.fillStyle=FLAGS[i%FLAGS.length];
      g.beginPath();g.moveTo(-3.6*k,0);g.lineTo(3.6*k,0);g.lineTo(0,9*k);g.closePath();g.fill();g.restore()}
    g.globalAlpha=1;
    if(glow>0.2)for(let i=0;i<=n;i++){const [px,py]=pt(i/n),a=glow*(0.6+0.4*Math.sin(t/400+i*1.3));
      const r=g.createRadialGradient(px,py,0,px,py,5*k);r.addColorStop(0,warm(a));r.addColorStop(1,warm(0));g.fillStyle=r;g.fillRect(px-5*k,py-5*k,10*k,10*k)}
  },
  wander(g,t,k,glow,sil,L,W){
    const x=W*0.86,y=groundAt(x,L),w=36*k,h=22*k;
    if(glow>0){const r=g.createRadialGradient(x,y-6*k,0,x,y-6*k,45*k);r.addColorStop(0,warm(0.4*glow));r.addColorStop(1,warm(0));g.fillStyle=r;g.fillRect(x-45*k,y-51*k,90*k,90*k)}
    const tent=[201,138,58].map((v,i)=>Math.round(v*(1-0.45*glow)+sil[i]*0.45*glow));
    g.fillStyle=rgb(tent);g.beginPath();g.moveTo(x-w/2,y);g.lineTo(x,y-h);g.lineTo(x+w/2,y);g.closePath();g.fill();
    g.fillStyle=glow>0.15?warm(0.5+0.5*glow):rgb(sil);g.beginPath();g.moveTo(x-6*k,y);g.lineTo(x,y-12*k);g.lineTo(x+6*k,y);g.closePath();g.fill();
    g.strokeStyle=rgb(sil);g.lineWidth=1.2*k;g.beginPath();g.moveTo(x,y-h);g.lineTo(x,y-h-8*k);g.stroke();
    g.fillStyle="#E3A73F";g.beginPath();g.moveTo(x,y-h-8*k);g.lineTo(x+6*k+Math.sin(t/300)*k,y-h-6*k);g.lineTo(x,y-h-4*k);g.closePath();g.fill();
  },
  learn(g,t,k,glow,sil,L,W,H){
    const span=W*0.5,cx=reduceMotion?W*0.75:W*0.55+((t/120)%(span+120))-60,cy=H*0.44;
    g.strokeStyle=glow>0.6?"rgba(225,230,245,.55)":"rgba(28,34,44,.7)";g.lineWidth=1.6*k;g.lineCap="round";
    [[0,0],[-11,-5],[-11,5],[-22,-10],[-22,10]].forEach(([dx,dy],i)=>{const bx=cx+dx*k,by=cy+dy*k+Math.sin(t/900+i)*1.5*k,a=(2.5+2.5*Math.sin(t/160+i*1.1))*k;
      g.beginPath();g.moveTo(bx-6*k,by-a);g.quadraticCurveTo(bx-3*k,by-1*k,bx,by);g.quadraticCurveTo(bx+3*k,by-1*k,bx+6*k,by-a);g.stroke()});
    g.lineCap="butt";
  },
  dream(g,t,k,glow,sil,L,W,H){
    if(scene.kind==="spring"||scene.kind==="fall"){const px=W*0.6,py=groundAt(px,L),kx=W*0.72+Math.sin(t/1700)*10*k,ky=H*0.36+Math.sin(t/1100)*6*k;
      g.fillStyle=rgb(sil);g.fillRect(px-1.6*k,py-15*k,3.2*k,15*k);g.beginPath();g.arc(px,py-18*k,3*k,0,6.283);g.fill();
      g.strokeStyle="rgba(240,240,240,.6)";g.lineWidth=0.8;g.beginPath();g.moveTo(px+2*k,py-14*k);g.quadraticCurveTo((px+kx)/2,py-10*k,kx,ky+10*k);g.stroke();
      g.save();g.translate(kx,ky);g.rotate(Math.sin(t/900)*0.15);
      g.fillStyle="#E3A73F";g.beginPath();g.moveTo(0,-12*k);g.lineTo(8*k,0);g.lineTo(0,10*k);g.lineTo(-8*k,0);g.closePath();g.fill();
      g.fillStyle="#D98C72";g.beginPath();g.moveTo(0,-12*k);g.lineTo(8*k,0);g.lineTo(0,0);g.closePath();g.fill();
      g.strokeStyle="#6DB2BE";g.lineWidth=1.2*k;g.beginPath();g.moveTo(0,10*k);for(let i=1;i<=4;i++)g.lineTo(Math.sin(t/300+i)*4*k,10*k+i*7*k);g.stroke();g.restore();return}
    const x=W*(0.44+0.12*Math.sin(t/9000)),y=L+(H-L)*0.34;
    g.globalAlpha=0.3;g.fillStyle=rgb(sil);g.fillRect(x-1.2*k,y+2*k,2.4*k,14*k);g.globalAlpha=1;
    g.fillStyle="#E3A73F";g.beginPath();g.ellipse(x,y,16*k,1.8*k,0,0,6.283);g.fill();
    g.fillStyle=rgb(sil);g.fillRect(x-1.6*k,y-17*k,3.2*k,16*k);g.beginPath();g.arc(x,y-20*k,3*k,0,6.283);g.fill();
    g.strokeStyle=rgb(sil);g.lineWidth=1.2*k;g.beginPath();g.moveTo(x+1*k,y-13*k);g.lineTo(x+9*k,y+5*k);g.stroke();
    g.fillRect(x+8*k,y+2*k,2.6*k,5*k);
    if(glow>0.5&&!reduceMotion){const ph=(t%11000)/11000;if(ph<0.06){const f=ph/0.06,sx=W*(0.62+0.2*f),sy=H*(0.12+0.12*f);
      const gr=g.createLinearGradient(sx-40*k,sy-24*k,sx,sy);gr.addColorStop(0,"rgba(255,255,255,0)");gr.addColorStop(1,`rgba(255,255,255,${0.9*(1-f)})`);
      g.strokeStyle=gr;g.lineWidth=1.5*k;g.beginPath();g.moveTo(sx-40*k,sy-24*k);g.lineTo(sx,sy);g.stroke()}}
  }
};
// ---------- spring: the orchard remembers, in full color ----------
// Each category leaves something cheerful in the meadow. Colors dim toward the hillside at dusk.
const PASTEL=["#F4A7B9","#FFD98A","#A8D8B9","#9EC9E8","#C9B3E6","#F7C59F"];
function hex(h){return [parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)]}
function tulip(g,x,y,h,col,k,D){
  g.strokeStyle=D([92,140,70]);g.lineWidth=1.3*k;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+1*k,y-h*0.5,x,y-h);g.stroke();
  g.fillStyle=D([110,160,82]);g.beginPath();g.ellipse(x-2.2*k,y-h*0.35,1.4*k,4*k,-0.5,0,6.283);g.fill();
  g.fillStyle=D(col);g.beginPath();g.moveTo(x-3*k,y-h-4.5*k);g.lineTo(x-1.5*k,y-h-2.5*k);g.lineTo(x,y-h-5*k);g.lineTo(x+1.5*k,y-h-2.5*k);g.lineTo(x+3*k,y-h-4.5*k);
  g.quadraticCurveTo(x+3.4*k,y-h+1*k,x,y-h+1.2*k);g.quadraticCurveTo(x-3.4*k,y-h+1*k,x-3*k,y-h-4.5*k);g.fill();
}
const SPRING_DRAW={
  read(g,t,k,glow,D,L,W,H,m){
    const x=W*0.28,y=groundAt(x,L);
    // gingham blanket
    const quad=()=>{g.beginPath();g.moveTo(x-32*k,y+5*k);g.lineTo(x+32*k,y+5*k);g.lineTo(x+25*k,y-8*k);g.lineTo(x-25*k,y-8*k);g.closePath()};
    g.save();quad();g.fillStyle=D([250,244,236]);g.fill();g.clip();g.fillStyle=D([214,74,82],0.42);
    for(let i=-6;i<=6;i++)g.fillRect(x+i*7*k-1.8*k,y-9*k,3.6*k,15*k);
    for(let j=0;j<3;j++)g.fillRect(x-33*k,y-6.5*k+j*4.4*k,66*k,2*k);
    g.restore();
    // picnic basket
    const bx=x-15*k,by=y-4*k;
    g.strokeStyle=D([150,104,58]);g.lineWidth=1.6*k;g.beginPath();g.arc(bx,by-9*k,7*k,Math.PI,0);g.stroke();
    g.fillStyle=D([200,152,92]);RR(g,bx-10*k,by-10*k,20*k,11*k,2*k);g.fill();
    g.strokeStyle=D([160,114,64]);g.lineWidth=0.8*k;
    for(const f of [-6,-2,2,6]){g.beginPath();g.moveTo(bx+f*k,by-10*k);g.lineTo(bx+f*k,by+1*k);g.stroke()}
    g.beginPath();g.moveTo(bx-10*k,by-5*k);g.lineTo(bx+10*k,by-5*k);g.stroke();
    g.fillStyle=D([214,74,82]);g.beginPath();g.moveTo(bx-6*k,by-10*k);g.lineTo(bx+3*k,by-10*k);g.lineTo(bx-2*k,by-5*k);g.closePath();g.fill();
    // open book
    g.save();g.translate(x+3*k,y-1.5*k);g.fillStyle=D([255,252,244]);
    g.beginPath();g.moveTo(0,0);g.lineTo(-9*k,-1.5*k);g.lineTo(-8*k,-6*k);g.lineTo(0,-4.5*k);g.closePath();g.fill();
    g.beginPath();g.moveTo(0,0);g.lineTo(9*k,-1.5*k);g.lineTo(8*k,-6*k);g.lineTo(0,-4.5*k);g.closePath();g.fill();
    g.strokeStyle=D([116,71,154]);g.lineWidth=1*k;g.beginPath();g.moveTo(0,0);g.lineTo(0,-4.5*k);g.stroke();g.restore();
    // jar of tulips
    const jx=x+16*k,jy=y-3*k;
    [[-2.5,13,[240,128,164]],[0,16,[247,196,72]],[2.5,12,[226,84,84]]].forEach(([dx,h,c])=>tulip(g,jx+dx*k,jy-6*k,h*k*0.6,c,k,D));
    g.fillStyle=D([214,232,238],0.85);RR(g,jx-4*k,jy-8*k,8*k,9*k,1.5*k);g.fill();
    g.fillStyle=D([180,205,215]);g.fillRect(jx-4.4*k,jy-9*k,8.8*k,1.6*k);
    // finished books, stacked
    for(let i=0;i<m.books;i++){g.fillStyle=D(hex(SPINE_COLORS[i%SPINE_COLORS.length]));g.fillRect(x+21*k+(i%2)*1.2*k,y-(i+1)*3*k,11*k,2.6*k)}
    // a little jar lantern at dusk
    if(glow>0){const lx=jx-9*k,ly=jy-1*k,r=g.createRadialGradient(lx,ly,0,lx,ly,36*k);r.addColorStop(0,warm(0.45*glow));r.addColorStop(1,warm(0));
      g.fillStyle=r;g.fillRect(lx-36*k,ly-36*k,72*k,72*k);
      g.fillStyle=`rgba(255,226,150,${0.6+0.4*glow})`;g.beginPath();g.arc(lx,ly,1.8*k,0,6.283);g.fill()}
  },
  make(g,t,k,glow,D,L,W){
    const x1=W*0.56,x2=W*0.68,top=30*k,y1=groundAt(x1,L)-top,y2=groundAt(x2,L)-top;
    for(const [x,y] of [[x1,y1],[x2,y2]]){
      g.fillStyle=D([244,236,222]);g.fillRect(x-1.6*k,y,3.2*k,top);
      g.fillStyle=D([240,128,164]);g.beginPath();g.arc(x,y-1*k,3*k,0,6.283);g.fill();
      g.fillStyle=D([255,240,200]);g.beginPath();g.arc(x,y-1*k,1.2*k,0,6.283);g.fill()}
    const cx=(x1+x2)/2,cy=(y1+y2)/2+14*k,pt=u=>[(1-u)*(1-u)*x1+2*(1-u)*u*cx+u*u*x2,(1-u)*(1-u)*y1+2*(1-u)*u*cy+u*u*y2];
    g.strokeStyle=D([120,100,90]);g.lineWidth=0.9*k;g.beginPath();g.moveTo(x1,y1);g.quadraticCurveTo(cx,cy,x2,y2);g.stroke();
    const n=8;
    for(let i=0;i<n;i++){const [px,py]=pt((i+0.5)/n),sw=Math.sin(t/700+i)*0.16;
      g.save();g.translate(px,py);g.rotate(sw);g.fillStyle=D(hex(PASTEL[i%PASTEL.length]));
      g.beginPath();g.moveTo(-4.6*k,0);g.lineTo(4.6*k,0);g.lineTo(0,12*k);g.closePath();g.fill();
      g.fillStyle=D([255,255,255],0.55);g.beginPath();g.arc(0,3.5*k,1.1*k,0,6.283);g.fill();g.restore()}
    // a finished hoop hung on the first post
    const hx=x1,hy=y1+16*k,hr=6*k;
    g.fillStyle=D([250,246,236]);g.beginPath();g.arc(hx,hy,hr,0,6.283);g.fill();
    g.strokeStyle=D([190,146,96]);g.lineWidth=1.6*k;g.beginPath();g.arc(hx,hy,hr,0,6.283);g.stroke();
    g.strokeStyle=D([92,140,70]);g.lineWidth=0.9*k;g.beginPath();g.moveTo(hx,hy+3.5*k);g.lineTo(hx,hy-1*k);g.stroke();
    [[0,-2.4,[240,128,164]],[-2.2,-0.6,[247,196,72]],[2.2,-0.6,[158,201,232]]].forEach(([dx,dy,c])=>{g.fillStyle=D(c);g.beginPath();g.arc(hx+dx*k,hy+dy*k,1.5*k,0,6.283);g.fill()});
    if(glow>0.2)for(let i=0;i<=n;i++){const [px,py]=pt(i/n),a=glow*(0.6+0.4*Math.sin(t/400+i*1.3));
      const r=g.createRadialGradient(px,py,0,px,py,5*k);r.addColorStop(0,warm(a));r.addColorStop(1,warm(0));g.fillStyle=r;g.fillRect(px-5*k,py-5*k,10*k,10*k)}
  },
  wander(g,t,k,glow,D,L,W){
    const x=W*0.83,y=groundAt(x,L),r=9*k,rx=x-13*k,fx=x+13*k,wy=y-r;
    for(const cx of [rx,fx]){
      g.strokeStyle=D([56,52,58]);g.lineWidth=1.9*k;g.beginPath();g.arc(cx,wy,r,0,6.283);g.stroke();
      g.strokeStyle=D([200,200,205],0.8);g.lineWidth=0.5*k;
      for(let i=0;i<6;i++){const a=i*Math.PI/3;g.beginPath();g.moveTo(cx,wy);g.lineTo(cx+Math.cos(a)*r*0.9,wy+Math.sin(a)*r*0.9);g.stroke()}}
    const seat=[x-5*k,y-25*k],head=[x+8*k,y-26*k],crank=[x-1*k,wy];
    g.strokeStyle=D([110,192,176]);g.lineWidth=2.1*k;g.lineCap="round";g.lineJoin="round";g.beginPath();
    g.moveTo(rx,wy);g.lineTo(seat[0],seat[1]);g.lineTo(crank[0],crank[1]);g.lineTo(rx,wy);
    g.moveTo(seat[0],seat[1]);g.lineTo(head[0],head[1]);g.lineTo(crank[0],crank[1]);
    g.moveTo(head[0],head[1]);g.lineTo(fx,wy);g.stroke();
    g.strokeStyle=D([70,60,56]);g.lineWidth=1.4*k;g.beginPath();g.moveTo(head[0],head[1]);g.lineTo(head[0]-1*k,head[1]-4*k);
    g.quadraticCurveTo(head[0]-5*k,head[1]-5*k,head[0]-6*k,head[1]-3*k);g.stroke();
    g.fillStyle=D([120,78,52]);g.beginPath();g.ellipse(seat[0]-1*k,seat[1]-2*k,4.5*k,1.6*k,0,0,6.283);g.fill();
    g.lineCap="butt";g.lineJoin="miter";
    // flower basket on the front
    const bx=head[0]+6*k,by=head[1]+1*k;
    [[-3,-1,[240,128,164]],[0,-3,[255,255,255]],[3,-1.5,[247,196,72]],[-1,-4,[240,160,190]],[2.5,-4,[200,180,230]]].forEach(([dx,dy,c])=>{g.fillStyle=D(c);g.beginPath();g.arc(bx+dx*k,by+dy*k,2.2*k,0,6.283);g.fill()});
    g.fillStyle=D([110,160,82]);g.beginPath();g.ellipse(bx-5*k,by-1*k,1.4*k,3*k,-0.8,0,6.283);g.fill();
    g.fillStyle=D([200,152,92]);RR(g,bx-6*k,by,12*k,8*k,1.5*k);g.fill();
    g.strokeStyle=D([160,114,64]);g.lineWidth=0.7*k;for(const f of [-3,0,3]){g.beginPath();g.moveTo(bx+f*k,by);g.lineTo(bx+f*k,by+8*k);g.stroke()}
    g.strokeStyle=D([56,52,58]);g.lineWidth=1*k;g.beginPath();g.moveTo(crank[0],crank[1]);g.lineTo(crank[0]+5*k,y);g.stroke();
  },
  learn(g,t,k,glow,D,L,W,H,m){
    MOOD_DRAW.learn(g,t,k*0.8,glow,m._sil,L,W,H);
    const x=W*0.5,y=groundAt(x,L),pt=30*k,hw=15*k,hh=14*k,top=y-pt-hh;
    g.fillStyle=D([150,110,72]);g.fillRect(x-1.6*k,y-pt,3.2*k,pt);
    g.fillStyle=D([158,201,232]);g.fillRect(x-hw/2,top,hw,hh);
    g.fillStyle=D([226,110,92]);g.beginPath();g.moveTo(x-hw/2-3*k,top+1*k);g.lineTo(x,top-9*k);g.lineTo(x+hw/2+3*k,top+1*k);g.closePath();g.fill();
    g.fillStyle=D([60,48,42]);g.beginPath();g.arc(x,top+hh*0.42,2.6*k,0,6.283);g.fill();
    g.strokeStyle=D([150,110,72]);g.lineWidth=1*k;g.beginPath();g.moveTo(x,top+hh*0.72);g.lineTo(x+4*k,top+hh*0.72);g.stroke();
    tulip(g,x-5*k,y,8*k,[240,128,164],k*0.8,D);tulip(g,x+5*k,y,6*k,[247,196,72],k*0.8,D);
    // a bluebird on the roof, bobbing now and then
    const bob=Math.max(0,Math.sin(t/650))*1.4*k,bx=x+3*k,by=top-8*k-bob;
    g.fillStyle=D([84,132,206]);g.beginPath();g.ellipse(bx,by,4.6*k,3.4*k,0,0,6.283);g.fill();
    g.beginPath();g.moveTo(bx-4*k,by-0.5*k);g.lineTo(bx-8*k,by-2.5*k);g.lineTo(bx-7.5*k,by+0.8*k);g.closePath();g.fill();
    g.fillStyle=D([242,160,96]);g.beginPath();g.ellipse(bx+1.6*k,by+1.2*k,2.6*k,2*k,0,0,6.283);g.fill();
    g.fillStyle=D([84,132,206]);g.beginPath();g.arc(bx+3.4*k,by-2.6*k,2.5*k,0,6.283);g.fill();
    g.fillStyle=D([30,30,36]);g.beginPath();g.arc(bx+4.3*k,by-3*k,0.7*k,0,6.283);g.fill();
    g.fillStyle=D([240,180,70]);g.beginPath();g.moveTo(bx+5.6*k,by-2.8*k);g.lineTo(bx+7.6*k,by-2.2*k);g.lineTo(bx+5.6*k,by-1.8*k);g.closePath();g.fill();
  },
  nest(g,t,k,glow,D,L,W){
    const x=W*0.1,y=groundAt(x,L),cols=[[240,128,164],[247,196,72],[226,84,84],[200,170,230],[255,250,240],[240,128,164],[247,196,72]];
    g.fillStyle=D([138,98,64]);RR(g,x-26*k,y-5*k,52*k,8*k,1.5*k);g.fill();
    g.fillStyle=D([110,76,50]);g.fillRect(x-26*k,y-1*k,52*k,1*k);
    cols.forEach((c,i)=>{const tx=x-21*k+i*7*k,h=(9+((i*5)%4)*2)*k;tulip(g,tx,y-4*k,h,c,k,D)});
    // watering can
    const wx=x+34*k,wy=y;
    g.fillStyle=D([128,178,166]);RR(g,wx-6*k,wy-11*k,12*k,11*k,2*k);g.fill();
    g.strokeStyle=D([128,178,166]);g.lineWidth=1.6*k;g.beginPath();g.moveTo(wx-5*k,wy-4*k);g.lineTo(wx-13*k,wy-13*k);g.stroke();
    g.beginPath();g.arc(wx+1*k,wy-11*k,4.5*k,Math.PI,0);g.stroke();
    g.fillStyle=D([108,158,146]);g.beginPath();g.ellipse(wx-13.5*k,wy-13.5*k,1.5*k,2.4*k,0.8,0,6.283);g.fill();
    g.fillStyle=D([255,255,255],0.35);g.fillRect(wx-4*k,wy-9*k,2*k,6*k);
  },
  dream(g,t,k,glow,D,L,W,H){
    const px=W*0.74,py=groundAt(px,L),lp=Math.max(0,tapProg("kite",1800));let kx=W*0.78+Math.sin(t/1700)*10*k,ky=H*0.3+Math.sin(t/1100)*6*k;
    if(lp>0){const e=lp<0.5?4*lp*lp*lp:1-Math.pow(-2*lp+2,3)/2,a=e*6.283;kx+=Math.sin(a)*24*k;ky-=(1-Math.cos(a))*24*k}scene.hot.push({id:"kite",x:kx,y:ky,r:26*k});
    g.fillStyle=D([150,110,72]);g.fillRect(px-1*k,py-6*k,2*k,7*k);
    g.fillStyle=D([240,128,164]);g.beginPath();g.ellipse(px-2*k,py-6*k,2.4*k,1.4*k,0.4,0,6.283);g.ellipse(px+2*k,py-6*k,2.4*k,1.4*k,-0.4,0,6.283);g.fill();
    g.strokeStyle="rgba(250,250,250,.75)";g.lineWidth=0.8;g.beginPath();g.moveTo(px,py-6*k);g.quadraticCurveTo((px+kx)/2-6*k,(py+ky)/2+20*k,kx,ky+14*k);g.stroke();
    g.save();g.translate(kx,ky);g.rotate(Math.sin(t/900)*0.15+(lp>0?(lp<0.5?4*lp*lp*lp:1-Math.pow(-2*lp+2,3)/2)*6.283:0));
    const tw=11*k,tt=15*k,tb=14*k;
    [[[0,-tt],[tw,0],[240,128,164]],[[0,-tt],[-tw,0],[247,196,72]],[[0,tb],[tw,0],[158,201,232]],[[0,tb],[-tw,0],[168,216,185]]].forEach(([a,b,col])=>{
      g.fillStyle=D(col);g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.lineTo(0,0);g.closePath();g.fill()});
    g.strokeStyle=D([255,255,255],0.7);g.lineWidth=0.8*k;g.beginPath();g.moveTo(0,-tt);g.lineTo(0,tb);g.moveTo(-tw,0);g.lineTo(tw,0);g.stroke();
    g.strokeStyle=D([200,200,210]);g.lineWidth=0.8*k;g.beginPath();g.moveTo(0,tb);
    const tail=[];for(let i=1;i<=5;i++){const p=[Math.sin(t/300+i)*4*k,tb+i*7*k];tail.push(p);g.lineTo(p[0],p[1])}g.stroke();
    tail.forEach(([bx,by],i)=>{g.fillStyle=D(hex(PASTEL[(i+1)%PASTEL.length]));g.beginPath();
      g.moveTo(bx,by);g.lineTo(bx-3.2*k,by-2*k);g.lineTo(bx-3.2*k,by+2*k);g.closePath();
      g.moveTo(bx,by);g.lineTo(bx+3.2*k,by-2*k);g.lineTo(bx+3.2*k,by+2*k);g.closePath();g.fill()});
    g.restore();
  }
};
// ---------- summer: a dock in the foreground, and the lake remembers ----------
// The dock is the stage; each category leaves something on it or out on the water.
function lakeDock(g,k,D,W,H,m){
  const dy=H*0.825,x1=W*0.40,pA=W*0.035,pB=W*0.385,postH=34*k;
  for(let x=8*k;x<x1;x+=34*k){g.fillStyle=D([96,70,48]);g.fillRect(x-2*k,dy,4*k,20*k);
    g.fillStyle="rgba(20,30,34,.22)";g.fillRect(x-2*k,dy+20*k,4*k,10*k)}
  g.fillStyle=D([120,86,58]);g.fillRect(-2,dy,x1+2,4*k);
  g.fillStyle=D([180,138,96]);g.fillRect(-2,dy-5*k,x1+2,5*k);
  g.fillStyle=D([150,110,74]);for(let x=6*k;x<x1;x+=11*k)g.fillRect(x,dy-5*k,0.8*k,5*k);
  g.fillStyle="rgba(20,30,34,.18)";g.fillRect(-2,dy+4*k,x1+2,3*k);
  const tall=m.show.includes("make")||m.show.includes("nest");
  if(tall)for(const x of [pA,pB]){g.fillStyle=D([150,112,76]);g.fillRect(x-1.8*k,dy-5*k-postH,3.6*k,postH);
    g.fillStyle=D([120,86,58]);g.fillRect(x-2.6*k,dy-5*k-postH-2*k,5.2*k,2.4*k)}
  const ty=dy-5*k-postH,line=sag=>{const cx=(pA+pB)/2,cy=ty+sag;return u=>[(1-u)*(1-u)*pA+2*(1-u)*u*cx+u*u*pB,(1-u)*(1-u)*ty+2*(1-u)*u*cy+u*u*ty]};
  return {dy,x1,pA,pB,ty,line};
}
const LAKE_DRAW={
  read(g,t,k,glow,D,L,W,H,m,dk){
    const x=W*0.27,y=dk.dy-5*k,skin=[226,176,136],suit=[236,104,132];
    // striped towel spread out on the dock
    [[226,96,84],[255,248,236],[86,170,180],[255,248,236],[226,96,84]].forEach((c,i)=>{g.fillStyle=D(c);g.fillRect(x-16*k+i*6.4*k,y,6.4*k,5*k)});
    // feet dangling over the edge, toes in the water
    const kick=Math.sin(t/900)*1*k,wl=dk.dy+11*k;
    g.strokeStyle="rgba(255,255,255,.4)";g.lineWidth=0.8*k;for(const fx of [x-3*k,x+3*k]){g.beginPath();g.ellipse(fx,wl,4.5*k,1.1*k,0,0,6.283);g.stroke()}
    g.strokeStyle=D(skin);g.lineWidth=2.6*k;g.lineCap="round";g.beginPath();
    g.moveTo(x-3*k,y+3*k);g.lineTo(x-3*k+kick*0.4,wl-1*k);g.moveTo(x+3*k,y+3*k);g.lineTo(x+3*k-kick*0.4,wl-1*k);g.stroke();
    // sitting at the edge, swimsuit and sunhat
    g.fillStyle=D(skin);RR(g,x-5.4*k,y-1*k,10.8*k,5*k,2.4*k);g.fill();
    g.fillStyle=D([96,62,40]);g.beginPath();g.ellipse(x,y-17.5*k,4.6*k,5.6*k,0,0,6.283);g.fill();
    g.fillStyle=D(suit);g.beginPath();g.moveTo(x-4*k,y-15*k);g.lineTo(x+4*k,y-15*k);g.quadraticCurveTo(x+4.6*k,y-6*k,x+5*k,y+1*k);g.lineTo(x-5*k,y+1*k);g.quadraticCurveTo(x-4.6*k,y-6*k,x-4*k,y-15*k);g.fill();
    g.fillStyle=D(skin);g.fillRect(x-1.3*k,y-18*k,2.6*k,3*k);g.beginPath();g.arc(x,y-20.5*k,3.3*k,0,6.283);g.fill();
    g.fillStyle=D([236,206,140]);g.beginPath();g.ellipse(x,y-22.6*k,8*k,1.8*k,0,0,6.283);g.fill();g.beginPath();g.ellipse(x,y-24*k,3.8*k,2.8*k,0,Math.PI,0);g.fill();
    g.fillStyle=D([86,170,180]);g.fillRect(x-3.8*k,y-23.6*k,7.6*k,1.1*k);
    g.fillStyle=D([30,30,36]);g.fillRect(x-2.8*k,y-21*k,2.4*k,1.2*k);g.fillRect(x+0.4*k,y-21*k,2.4*k,1.2*k);
    // arms and an open book in her lap
    g.strokeStyle=D(skin);g.lineWidth=1.8*k;g.beginPath();g.moveTo(x-4*k,y-13*k);g.lineTo(x-4.6*k,y-6*k);g.lineTo(x-2*k,y-6*k);g.moveTo(x+4*k,y-13*k);g.lineTo(x+4.6*k,y-6*k);g.lineTo(x+2*k,y-6*k);g.stroke();g.lineCap="butt";
    g.save();g.translate(x,y-5.5*k);g.fillStyle=D([255,252,244]);
    g.beginPath();g.moveTo(0,0);g.lineTo(-5.5*k,-1*k);g.lineTo(-5*k,-5*k);g.lineTo(0,-4*k);g.closePath();g.fill();
    g.beginPath();g.moveTo(0,0);g.lineTo(5.5*k,-1*k);g.lineTo(5*k,-5*k);g.lineTo(0,-4*k);g.closePath();g.fill();
    g.strokeStyle=D([116,71,154]);g.lineWidth=0.9*k;g.beginPath();g.moveTo(0,0);g.lineTo(0,-4*k);g.stroke();g.restore();
    // iced coffee and the stack of finished books on the towel
    const cx=x+11*k;
    g.fillStyle=D([196,146,104],0.92);g.beginPath();g.moveTo(cx-2.6*k,y-9*k);g.lineTo(cx+2.6*k,y-9*k);g.lineTo(cx+2*k,y);g.lineTo(cx-2*k,y);g.closePath();g.fill();
    g.fillStyle=D([255,255,255],0.5);g.fillRect(cx-2.6*k,y-9*k,5.2*k,1.2*k);
    g.strokeStyle=D([86,170,180]);g.lineWidth=0.9*k;g.beginPath();g.moveTo(cx+0.6*k,y-9*k);g.lineTo(cx+1.8*k,y-13*k);g.stroke();
    for(let i=0;i<m.books;i++){g.fillStyle=D(hex(SPINE_COLORS[i%SPINE_COLORS.length]));g.fillRect(x-19*k+(i%2)*1.2*k,y-(i+1)*3*k,10*k,2.6*k)}
  },
  make(g,t,k,glow,D,L,W,H,m,dk){
    const pt=dk.line(12*k),n=9;
    g.strokeStyle=D([120,100,90]);g.lineWidth=0.9*k;g.beginPath();for(let i=0;i<=20;i++){const [x,y]=pt(i/20);i?g.lineTo(x,y):g.moveTo(x,y)}g.stroke();
    for(let i=0;i<n;i++){const [px,py]=pt((i+0.5)/n),sw=Math.sin(t/700+i)*0.16;
      g.save();g.translate(px,py);g.rotate(sw);g.fillStyle=D(hex(PASTEL[i%PASTEL.length]));
      g.beginPath();g.moveTo(-4.4*k,0);g.lineTo(4.4*k,0);g.lineTo(0,11*k);g.closePath();g.fill();g.restore()}
  },
  nest(g,t,k,glow,D,L,W,H,m,dk){
    const y=dk.dy-5*k;
    // a donut pool float, propped against the post
    const fx=W*0.10,fy=y-9*k,R=9*k;
    g.fillStyle=D([246,150,178]);g.beginPath();g.arc(fx,fy,R,0,6.283);g.arc(fx,fy,R*0.42,0,6.283,true);g.fill();
    g.fillStyle=D([255,255,255],0.35);g.beginPath();g.ellipse(fx-3.6*k,fy-4.6*k,3*k,1.4*k,-0.6,0,6.283);g.fill();
    PASTEL.concat(["#FFFFFF"]).forEach((c,i)=>{const a=i*0.9+0.3,r=R*0.72;g.save();g.translate(fx+Math.cos(a)*r,fy+Math.sin(a)*r);g.rotate(a*2);g.fillStyle=D(hex(c==="#F4A7B9"?"#FFFFFF":c));g.fillRect(-1.3*k,-0.45*k,2.6*k,0.9*k);g.restore()});
    // flip-flops by the float
    for(const dx of [12,16.5]){g.fillStyle=D([86,170,180]);g.beginPath();g.ellipse(fx+dx*k,y-0.8*k,1.7*k,0.9*k,0,0,6.283);g.fill()}
    // string lights between the dock posts
    const pt=dk.line(20*k),n=12,cols=["255,200,115","255,150,120","170,220,255","200,255,170"];
    g.strokeStyle=D([70,60,56]);g.lineWidth=0.7*k;g.beginPath();for(let i=0;i<=20;i++){const [x,y]=pt(i/20);i?g.lineTo(x,y):g.moveTo(x,y)}g.stroke();
    for(let i=1;i<n;i++){const [x,y0]=pt(i/n),yy=y0+2*k,a=(0.35+0.65*glow)*(0.75+0.25*Math.sin(t/500+i*1.7));
      if(glow>0){const r=g.createRadialGradient(x,yy,0,x,yy,7*k);r.addColorStop(0,`rgba(${cols[i%4]},${a})`);r.addColorStop(1,`rgba(${cols[i%4]},0)`);g.fillStyle=r;g.fillRect(x-7*k,yy-7*k,14*k,14*k)}
      g.fillStyle=`rgba(${cols[i%4]},${0.75+0.25*glow})`;g.beginPath();g.arc(x,yy,1.7*k,0,6.283);g.fill()}
  },
  wander(g,t,k,glow,D,L,W,H,m,dk){
    const x=W*0.5,y=dk.dy+3*k+Math.sin(t/900)*0.8*k;
    g.fillStyle="rgba(20,30,34,.22)";g.beginPath();g.ellipse(x,y+5*k,28*k,3*k,0,0,6.283);g.fill();
    g.fillStyle=D([200,64,52]);g.beginPath();g.moveTo(x-30*k,y-7*k);g.quadraticCurveTo(x-26*k,y+5*k,x,y+5*k);g.quadraticCurveTo(x+26*k,y+5*k,x+30*k,y-7*k);
    g.quadraticCurveTo(x,y-1*k,x-30*k,y-7*k);g.closePath();g.fill();
    g.strokeStyle=D([236,206,160]);g.lineWidth=1.3*k;g.beginPath();g.moveTo(x-30*k,y-7*k);g.quadraticCurveTo(x,y-1*k,x+30*k,y-7*k);g.stroke();
    g.fillStyle=D([168,46,38]);g.beginPath();g.moveTo(x-22*k,y+1*k);g.quadraticCurveTo(x,y+5*k,x+22*k,y+1*k);g.quadraticCurveTo(x,y+3.4*k,x-22*k,y+1*k);g.fill();
    // paddle resting across
    g.save();g.translate(x+4*k,y-6*k);g.rotate(-0.12);g.fillStyle=D([206,164,112]);g.fillRect(-18*k,-0.8*k,30*k,1.6*k);
    g.beginPath();g.ellipse(15*k,0,5*k,2.2*k,0,0,6.283);g.fill();g.fillStyle=D([180,140,92]);g.fillRect(-20*k,-1.4*k,3*k,2.8*k);g.restore();
  },
  learn(g,t,k,glow,D,L,W,H,m,dk){
    MOOD_DRAW.learn(g,t,k*0.75,glow,m._sil,L,W,H);
    const x=W*0.65+Math.sin(t/4000)*8*k,y=H*0.81;
    scene.hot.push({id:"loon",x:x+3*k,y:y-4*k,r:22*k});const dv=tapProg("loon",2800);
    if(dv>=0){const sink=(dv<0.3?dv/0.3:dv<0.7?1:1-(dv-0.7)/0.3)*18*k;g.save();g.beginPath();g.rect(0,0,W,y+1.6*k);g.clip();g.translate(0,sink)}
    g.strokeStyle="rgba(255,255,255,.35)";g.lineWidth=0.8*k;for(const r of [16,22]){g.beginPath();g.ellipse(x-4*k,y+2*k,r*k,2*k,0,0.2,2.9);g.stroke()}
    g.fillStyle=D([30,32,36]);g.beginPath();g.ellipse(x,y,12*k,4.2*k,0,Math.PI,0);g.lineTo(x+12*k,y+1*k);g.quadraticCurveTo(x,y+3*k,x-12*k,y+1*k);g.closePath();g.fill();
    g.fillStyle=D([240,240,236]);for(let i=0;i<7;i++){g.fillRect(x-8*k+i*2.4*k,y-2.6*k+(i%2)*1.2*k,1*k,1*k)}
    g.fillStyle=D([30,32,36]);g.fillRect(x+8*k,y-9*k,3*k,8*k);g.beginPath();g.arc(x+10*k,y-10*k,3.4*k,0,6.283);g.fill();
    g.fillStyle=D([240,240,236]);for(let i=0;i<3;i++)g.fillRect(x+8*k+i*1.1*k,y-6*k,0.7*k,1.6*k);
    g.fillStyle=D([30,32,36]);g.beginPath();g.moveTo(x+13*k,y-11*k);g.lineTo(x+18*k,y-9.6*k);g.lineTo(x+13*k,y-9*k);g.closePath();g.fill();
    g.fillStyle=D([210,40,40]);g.beginPath();g.arc(x+11*k,y-11*k,0.8*k,0,6.283);g.fill();
    // a chick riding on its back
    const cx=x-3*k,cy=y-6*k-Math.max(0,Math.sin(t/700))*0.6*k;
    g.fillStyle=D([96,86,80]);g.beginPath();g.ellipse(cx,cy,4*k,2.4*k,0,0,6.283);g.fill();g.beginPath();g.arc(cx+3.4*k,cy-2*k,2*k,0,6.283);g.fill();
    g.fillStyle=D([30,30,30]);g.beginPath();g.moveTo(cx+5*k,cy-2.3*k);g.lineTo(cx+7*k,cy-1.8*k);g.lineTo(cx+5*k,cy-1.3*k);g.closePath();g.fill();
    if(dv>=0)g.restore();
  },
  dream(g,t,k,glow,D,L,W,H){
    const x=W*0.82+Math.sin(t/5000)*14*k,y=H*0.79+Math.sin(t/1000)*0.6*k;
    g.fillStyle="rgba(20,30,34,.2)";g.beginPath();g.ellipse(x,y+3*k,22*k,2*k,0,0,6.283);g.fill();
    g.fillStyle=D([240,128,110]);g.beginPath();g.ellipse(x,y,22*k,2.2*k,0,0,6.283);g.fill();
    g.fillStyle=D([255,240,220]);g.fillRect(x-14*k,y-0.6*k,28*k,1*k);
    // a woman in a swimsuit, ponytail swinging a little
    const skin=[226,176,136],suit=[52,150,196];
    g.strokeStyle=D(skin);g.lineWidth=2.3*k;g.lineCap="round";g.beginPath();g.moveTo(x-2.6*k,y-1*k);g.lineTo(x-1.4*k,y-12*k);g.moveTo(x+2.6*k,y-1*k);g.lineTo(x+1.4*k,y-12*k);g.stroke();
    g.fillStyle=D(suit);g.beginPath();g.moveTo(x-3.2*k,y-22*k);g.lineTo(x+3.2*k,y-22*k);g.quadraticCurveTo(x+3.6*k,y-16*k,x+3*k,y-12*k);g.lineTo(x,y-10.5*k);g.lineTo(x-3*k,y-12*k);g.quadraticCurveTo(x-3.6*k,y-16*k,x-3.2*k,y-22*k);g.fill();
    g.strokeStyle=D(suit);g.lineWidth=0.9*k;g.beginPath();g.moveTo(x-2.4*k,y-22*k);g.lineTo(x-1.6*k,y-24.4*k);g.moveTo(x+2.4*k,y-22*k);g.lineTo(x+1.6*k,y-24.4*k);g.stroke();
    g.fillStyle=D(skin);g.fillRect(x-1.2*k,y-25.5*k,2.4*k,2*k);g.beginPath();g.arc(x,y-27.6*k,3.1*k,0,6.283);g.fill();
    const tail=Math.sin(t/700)*1.2*k;
    g.fillStyle=D([96,62,40]);g.beginPath();g.arc(x,y-28.6*k,3.3*k,Math.PI*0.95,Math.PI*2.05);g.fill();
    g.beginPath();g.moveTo(x-2.6*k,y-29.5*k);g.quadraticCurveTo(x-6.5*k+tail,y-27*k,x-5*k+tail,y-22*k);g.quadraticCurveTo(x-4*k,y-26*k,x-1.8*k,y-28*k);g.closePath();g.fill();
    g.fillStyle=D([30,30,36]);g.fillRect(x+0.6*k,y-28.4*k,2.8*k,1.2*k);
    const sw=Math.sin(t/1200)*0.15;g.save();g.translate(x+2*k,y-18*k);g.rotate(0.45+sw);
    g.strokeStyle=D(skin);g.lineWidth=1.8*k;g.beginPath();g.moveTo(-4*k,-2*k);g.lineTo(0,0);g.stroke();
    g.strokeStyle=D([60,60,64]);g.lineWidth=1.3*k;g.beginPath();g.moveTo(0,-8*k);g.lineTo(0,26*k);g.stroke();
    g.fillStyle=D([60,60,64]);g.beginPath();g.ellipse(0,26*k,2*k,5*k,0,0,6.283);g.fill();g.restore();g.lineCap="butt";
  }
};
// ---------- fall: cozy things in the meadow ----------
const AUTUMN=["#C8502A","#E0A030","#A8323C","#D9772E","#8E6A2A"];
function pumpkin(g,x,y,r,col,D){
  g.fillStyle=D(col);for(const dx of [-0.55,0.55,0]){g.beginPath();g.ellipse(x+dx*r,y-r*0.8,r*(dx?0.62:0.7),r*0.8,0,0,6.283);g.fill()}
  g.strokeStyle=D(mix(col,[60,30,10],0.35));g.lineWidth=r*0.08;for(const dx of [-0.3,0.3]){g.beginPath();g.ellipse(x+dx*r,y-r*0.8,r*0.28,r*0.78,0,0,6.283);g.stroke()}
  g.fillStyle=D([96,110,52]);g.fillRect(x-r*0.08,y-r*1.75,r*0.18,r*0.3);
}
const FALL_DRAW={
  read(g,t,k,glow,D,L,W,H,m){
    const x=W*0.27,y=groundAt(x,L),skin=[226,176,136];
    // fire pit
    const fx=x+20*k,fl=1+0.08*Math.sin(t/90)+0.05*Math.sin(t/37);
    const r=g.createRadialGradient(fx,y-4*k,0,fx,y-4*k,45*k*fl);r.addColorStop(0,`rgba(255,150,60,${0.18+0.4*glow})`);r.addColorStop(1,"rgba(255,150,60,0)");g.fillStyle=r;g.fillRect(fx-45*k,y-49*k,90*k,90*k);
    g.fillStyle=D([120,116,110]);for(let i=0;i<7;i++){g.beginPath();g.ellipse(fx-9*k+i*3*k,y-1*k,2*k,1.6*k,0,0,6.283);g.fill()}
    g.fillStyle=D([96,62,40]);g.save();g.translate(fx,y-3*k);g.rotate(0.3);g.fillRect(-6*k,-1.2*k,12*k,2.4*k);g.rotate(-0.6);g.fillRect(-6*k,-1.2*k,12*k,2.4*k);g.restore();
    ["#FF8A3D","#FFB347","#FFD36E"].forEach((c,i)=>{const hh=(10-i*2.4+2.5*Math.sin(t/110+i*2))*k*fl,ww=(5.5-i*1.3)*k;
      g.fillStyle=c;g.beginPath();g.moveTo(fx-ww,y-3*k);g.quadraticCurveTo(fx-ww*0.6,y-3*k-hh*0.6,fx+Math.sin(t/150+i)*1.2*k,y-3*k-hh);g.quadraticCurveTo(fx+ww*0.6,y-3*k-hh*0.6,fx+ww,y-3*k);g.closePath();g.fill()});
    // camp chair
    g.strokeStyle=D([60,60,64]);g.lineWidth=1.2*k;g.beginPath();g.moveTo(x-7*k,y);g.lineTo(x+6*k,y-9*k);g.moveTo(x+6*k,y);g.lineTo(x-7*k,y-9*k);g.stroke();
    g.fillStyle=D([60,110,96]);g.beginPath();g.moveTo(x-8*k,y-9*k);g.lineTo(x+7*k,y-9*k);g.lineTo(x+6*k,y-12*k);g.lineTo(x-8*k,y-12*k);g.closePath();g.fill();
    g.fillRect(x-9*k,y-26*k,3*k,16*k);
    // her, wrapped in a plaid blanket, reading
    g.fillStyle=D([96,62,40]);g.beginPath();g.ellipse(x-1*k,y-23*k,4.4*k,5.4*k,0,0,6.283);g.fill();
    const blanket=[178,52,44];g.fillStyle=D(blanket);g.beginPath();g.moveTo(x-6*k,y-20*k);g.quadraticCurveTo(x+1*k,y-23*k,x+6*k,y-19*k);g.lineTo(x+7*k,y-10*k);g.lineTo(x+4*k,y-4*k);g.lineTo(x-6*k,y-6*k);g.closePath();g.fill();
    g.save();g.clip();g.strokeStyle=D([240,200,120],0.7);g.lineWidth=0.8*k;for(let i=-3;i<=3;i++){g.beginPath();g.moveTo(x+i*3*k,y-24*k);g.lineTo(x+i*3*k,y-2*k);g.stroke()}
    g.strokeStyle=D([40,30,30],0.4);g.lineWidth=1.2*k;for(let j=0;j<4;j++){g.beginPath();g.moveTo(x-8*k,y-19*k+j*4*k);g.lineTo(x+8*k,y-19*k+j*4*k);g.stroke()}g.restore();
    g.strokeStyle=D([60,44,36]);g.lineWidth=2.2*k;g.lineCap="round";g.beginPath();g.moveTo(x+3*k,y-6*k);g.lineTo(x+4*k,y-1*k);g.moveTo(x-1*k,y-6*k);g.lineTo(x,y-1*k);g.stroke();g.lineCap="butt";
    g.fillStyle=D(skin);g.beginPath();g.arc(x,y-25*k,3.2*k,0,6.283);g.fill();
    g.fillStyle=D([96,62,40]);g.beginPath();g.arc(x-0.6*k,y-26.2*k,3.3*k,Math.PI*1.05,Math.PI*1.95);g.fill();
    g.fillStyle=D([224,160,48]);g.beginPath();g.ellipse(x-0.3*k,y-27.8*k,3.6*k,2.6*k,0,Math.PI,0);g.fill();g.beginPath();g.arc(x-0.3*k,y-31*k,1.3*k,0,6.283);g.fill();
    g.save();g.translate(x+3*k,y-15*k);g.fillStyle=D([255,252,244]);
    g.beginPath();g.moveTo(0,0);g.lineTo(-4.5*k,-1*k);g.lineTo(-4*k,-4.5*k);g.lineTo(0,-3.6*k);g.closePath();g.fill();
    g.beginPath();g.moveTo(0,0);g.lineTo(4.5*k,-1*k);g.lineTo(4*k,-4.5*k);g.lineTo(0,-3.6*k);g.closePath();g.fill();
    g.strokeStyle=D([116,71,154]);g.lineWidth=0.8*k;g.beginPath();g.moveTo(0,0);g.lineTo(0,-3.6*k);g.stroke();g.restore();
    // cider mug, steaming, and the stack of finished books
    const mx=x-13*k;g.fillStyle=D([236,226,206]);RR(g,mx-2.6*k,y-6*k,5.2*k,6*k,1*k);g.fill();
    g.strokeStyle=D([236,226,206]);g.lineWidth=1*k;g.beginPath();g.arc(mx+3*k,y-3*k,1.8*k,-1.3,1.3);g.stroke();
    for(let i=0;i<2;i++){const f=((t/2200)+i/2)%1;g.strokeStyle=`rgba(255,255,255,${0.4*(1-f)})`;g.lineWidth=0.8*k;g.beginPath();g.moveTo(mx-0.5*k+i*1.4*k,y-7*k-f*7*k);g.quadraticCurveTo(mx+1.5*k*Math.sin(f*8+i),y-9*k-f*7*k,mx+i*1.4*k,y-11*k-f*7*k);g.stroke()}
    for(let i=0;i<m.books;i++){g.fillStyle=D(hex(SPINE_COLORS[i%SPINE_COLORS.length]));g.fillRect(x-26*k+(i%2)*1.2*k,y-(i+1)*3*k,10*k,2.6*k)}
  },
  make(g,t,k,glow,D,L,W){
    const x1=W*0.56,x2=W*0.69,top=30*k,y1=groundAt(x1,L)-top,y2=groundAt(x2,L)-top;
    for(const [x,y] of [[x1,y1],[x2,y2]]){g.fillStyle=D([120,86,58]);g.fillRect(x-1.6*k,y,3.2*k,top)}
    const cx=(x1+x2)/2,cy=(y1+y2)/2+12*k,pt=u=>[(1-u)*(1-u)*x1+2*(1-u)*u*cx+u*u*x2,(1-u)*(1-u)*y1+2*(1-u)*u*cy+u*u*y2];
    g.strokeStyle=D([110,90,70]);g.lineWidth=0.9*k;g.beginPath();g.moveTo(x1,y1);g.quadraticCurveTo(cx,cy,x2,y2);g.stroke();
    const n=9;for(let i=0;i<n;i++){const [px,py]=pt((i+0.5)/n),sw=Math.sin(t/700+i)*0.2;
      g.save();g.translate(px,py+4*k);g.rotate(sw+(i%2?0.4:-0.4));g.fillStyle=D(hex(AUTUMN[i%AUTUMN.length]));
      g.beginPath();g.moveTo(0,-4.5*k);g.quadraticCurveTo(4*k,-2*k,0,4.5*k);g.quadraticCurveTo(-4*k,-2*k,0,-4.5*k);g.fill();
      g.strokeStyle=D([255,240,210],0.6);g.lineWidth=0.5*k;g.beginPath();g.moveTo(0,-3.5*k);g.lineTo(0,3.5*k);g.stroke();g.restore()}
    // carved jack-o'-lantern
    const jx=(x1+x2)/2,jy=groundAt(jx,L),r=8*k;
    if(glow>0){const gr=g.createRadialGradient(jx,jy-r,0,jx,jy-r,34*k);gr.addColorStop(0,`rgba(255,160,60,${0.5*glow})`);gr.addColorStop(1,"rgba(255,160,60,0)");g.fillStyle=gr;g.fillRect(jx-34*k,jy-r-34*k,68*k,68*k)}
    pumpkin(g,jx,jy,r,[226,118,40],D);
    const lit=`rgba(255,${200+Math.round(30*Math.sin(t/120))},90,${0.55+0.45*glow})`;g.fillStyle=glow>0.05?lit:D([70,36,16]);
    for(const dx of [-3.2,3.2]){g.beginPath();g.moveTo(jx+dx*k-2*k,jy-r*1.05);g.lineTo(jx+dx*k+2*k,jy-r*1.05);g.lineTo(jx+dx*k,jy-r*1.35);g.closePath();g.fill()}
    g.beginPath();g.moveTo(jx-4.5*k,jy-r*0.62);g.quadraticCurveTo(jx,jy-r*0.2,jx+4.5*k,jy-r*0.62);g.lineTo(jx+2*k,jy-r*0.5);g.lineTo(jx+1*k,jy-r*0.66);g.lineTo(jx-1*k,jy-r*0.5);g.lineTo(jx-2.5*k,jy-r*0.6);g.closePath();g.fill();
  },
  wander(g,t,k,glow,D,L,W){
    const x=W*0.84,y=groundAt(x,L);
    g.fillStyle=D([120,86,58]);g.fillRect(x-1.8*k,y-34*k,3.6*k,34*k);
    g.fillStyle=D([168,124,80]);g.beginPath();g.moveTo(x-14*k,y-34*k);g.lineTo(x+12*k,y-34*k);g.lineTo(x+17*k,y-29.5*k);g.lineTo(x+12*k,y-25*k);g.lineTo(x-14*k,y-25*k);g.closePath();g.fill();
    g.fillStyle=D([250,240,220]);g.font=`600 ${5.4*k}px "JetBrains Mono",monospace`;g.textBaseline="middle";g.fillText("TRAIL",x-11*k,y-29.5*k);
    g.fillStyle=D([168,124,80]);g.beginPath();g.moveTo(x+14*k,y-22*k);g.lineTo(x-12*k,y-22*k);g.lineTo(x-16*k,y-18.5*k);g.lineTo(x-12*k,y-15*k);g.lineTo(x+14*k,y-15*k);g.closePath();g.fill();
    g.fillStyle=D([250,240,220]);g.font=`600 ${4.4*k}px "JetBrains Mono",monospace`;g.fillText("LAKE",x-9*k,y-18.5*k);
    // backpack and walking stick
    const bx=x+9*k;g.fillStyle=D([60,110,96]);RR(g,bx-5*k,y-14*k,10*k,14*k,3*k);g.fill();
    g.fillStyle=D([48,90,78]);RR(g,bx-3.6*k,y-7*k,7.2*k,5*k,1.5*k);g.fill();
    g.fillStyle=D([224,160,48]);g.fillRect(bx-5*k,y-11*k,10*k,1.2*k);
    g.strokeStyle=D([140,100,64]);g.lineWidth=1.4*k;g.beginPath();g.moveTo(x+21*k,y);g.lineTo(x+15*k,y-26*k);g.stroke();
    g.fillStyle=D([178,52,44]);g.fillRect(x+15.4*k,y-21*k,2.6*k,3*k);
  },
  learn(g,t,k,glow,D,L,W,H,m){
    const x=W*0.49,y=groundAt(x,L),top=y-24*k;
    g.fillStyle=D([120,86,58]);g.fillRect(x-2.6*k,top,5.2*k,24*k);g.fillStyle=D([100,70,48]);g.fillRect(x-14*k,y-15*k,28*k,2.4*k);
    // owl, blinking now and then
    const ob=tapProg("owl",1400),oy=top-(ob>=0?Math.sin(ob*Math.PI)*5*k:0),blink=(t%5200)<160||(ob>=0&&ob<0.12);scene.hot.push({id:"owl",x,y:top-8*k,r:20*k});
    g.fillStyle=D([138,98,64]);g.beginPath();g.ellipse(x,oy-8*k,6.6*k,8.6*k,0,0,6.283);g.fill();
    g.beginPath();g.moveTo(x-6*k,oy-14*k);g.lineTo(x-5*k,oy-19.5*k);g.lineTo(x-2*k,oy-15*k);g.closePath();g.fill();
    g.beginPath();g.moveTo(x+6*k,oy-14*k);g.lineTo(x+5*k,oy-19.5*k);g.lineTo(x+2*k,oy-15*k);g.closePath();g.fill();
    g.fillStyle=D([222,198,156]);g.beginPath();g.ellipse(x,oy-4.6*k,4*k,4.6*k,0,0,6.283);g.fill();
    g.strokeStyle=D([170,130,90]);g.lineWidth=0.6*k;for(const [dx,dy] of [[-1.6,-6],[1.6,-6],[0,-4],[-1.6,-2],[1.6,-2]]){g.beginPath();g.arc(x+dx*k,oy+dy*k,0.9*k,0.2,2.9);g.stroke()}
    for(const dx of [-2.6,2.6]){g.fillStyle=D([250,240,220]);g.beginPath();g.arc(x+dx*k,oy-11.5*k,2.6*k,0,6.283);g.fill();
      if(blink){g.strokeStyle=D([60,40,30]);g.lineWidth=0.8*k;g.beginPath();g.moveTo(x+dx*k-2*k,oy-11.5*k);g.lineTo(x+dx*k+2*k,oy-11.5*k);g.stroke()}
      else{g.fillStyle=D([224,160,48]);g.beginPath();g.arc(x+dx*k,oy-11.5*k,1.5*k,0,6.283);g.fill();g.fillStyle=D([30,24,20]);g.beginPath();g.arc(x+dx*k,oy-11.5*k,0.8*k,0,6.283);g.fill()}}
    g.fillStyle=D([224,160,48]);g.beginPath();g.moveTo(x-1*k,oy-9.6*k);g.lineTo(x+1*k,oy-9.6*k);g.lineTo(x,oy-7.6*k);g.closePath();g.fill();
    g.fillStyle=D([96,70,40]);for(const dx of [-2,2]){g.fillRect(x+dx*k-1*k,oy-0.6*k,2*k,1.2*k)}
  },
  nest(g,t,k,glow,D,L,W){
    const x=W*0.1,y=groundAt(x,L);
    g.fillStyle=D([218,180,96]);RR(g,x-16*k,y-13*k,32*k,13*k,2*k);g.fill();
    g.strokeStyle=D([186,146,70]);g.lineWidth=0.7*k;for(let i=0;i<9;i++){g.beginPath();g.moveTo(x-15*k+i*3.6*k,y-12*k);g.lineTo(x-14*k+i*3.6*k,y-1*k);g.stroke()}
    g.strokeStyle=D([150,110,60]);g.lineWidth=0.9*k;for(const f of [-8,8]){g.beginPath();g.moveTo(x+f*k,y-13*k);g.lineTo(x+f*k,y);g.stroke()}
    pumpkin(g,x-8*k,y-13*k,6*k,[226,118,40],D);pumpkin(g,x+3*k,y-13*k,4.6*k,[240,226,200],D);
    pumpkin(g,x+20*k,y,6.4*k,[214,100,36],D);pumpkin(g,x+29*k,y,3.6*k,[236,176,60],D);
    // lantern on the bale
    const lx=x+11*k,ly=y-13*k;
    if(glow>0){const r=g.createRadialGradient(lx,ly-5*k,0,lx,ly-5*k,40*k);r.addColorStop(0,warm(0.5*glow));r.addColorStop(1,warm(0));g.fillStyle=r;g.fillRect(lx-40*k,ly-45*k,80*k,80*k)}
    g.fillStyle=D([40,40,44]);g.fillRect(lx-3*k,ly-9*k,6*k,1.2*k);g.fillRect(lx-3*k,ly-1.2*k,6*k,1.2*k);
    g.fillStyle=`rgba(255,214,130,${0.6+0.4*glow})`;g.fillRect(lx-2.4*k,ly-7.8*k,4.8*k,6.6*k);
    g.strokeStyle=D([40,40,44]);g.lineWidth=0.7*k;g.beginPath();g.arc(lx,ly-9*k,2.4*k,Math.PI,0);g.stroke();
  },
  dream(g,t,k,glow,D,L,W,H){
    const x=W*0.7+Math.sin(t/6000)*16*k,y=H*0.2+Math.sin(t/2400)*4*k,R=13*k;
    const cols=[[200,80,42],[236,176,60],[168,50,60],[236,226,206],[86,150,150]];
    for(let i=0;i<5;i++){g.save();g.beginPath();g.ellipse(x,y,R,R*1.12,0,0,6.283);g.clip();g.fillStyle=D(cols[i]);
      g.beginPath();g.ellipse(x,y,R*(1-i*0.2),R*1.12,0,0,6.283);g.fill();g.restore()}
    g.fillStyle=D([200,80,42]);g.beginPath();g.moveTo(x-R*0.62,y+R*0.85);g.lineTo(x+R*0.62,y+R*0.85);g.lineTo(x+R*0.28,y+R*1.32);g.lineTo(x-R*0.28,y+R*1.32);g.closePath();g.fill();
    g.strokeStyle=D([90,70,50]);g.lineWidth=0.6*k;g.beginPath();g.moveTo(x-R*0.28,y+R*1.32);g.lineTo(x-3*k,y+R*1.32+6*k);g.moveTo(x+R*0.28,y+R*1.32);g.lineTo(x+3*k,y+R*1.32+6*k);g.stroke();
    g.fillStyle=D([150,108,66]);RR(g,x-3.6*k,y+R*1.32+5*k,7.2*k,5*k,1*k);g.fill();
    if(glow>0.3){const fy=y+R*1.15,r=g.createRadialGradient(x,fy,0,x,fy,9*k);r.addColorStop(0,`rgba(255,180,80,${0.7*glow*(0.6+0.4*Math.sin(t/200))})`);r.addColorStop(1,"rgba(255,180,80,0)");g.fillStyle=r;g.fillRect(x-9*k,fy-9*k,18*k,18*k)}
  }
};
// Play and Cook props, shared by the outdoor scenes. D lights a color for the hour.
function propHandheld(g,t,k,glow,D,x,y){
  // a folded plaid blanket
  g.fillStyle=D([62,104,140]);g.beginPath();g.moveTo(x-18*k,y);g.lineTo(x+18*k,y);g.lineTo(x+14*k,y-5*k);g.lineTo(x-14*k,y-5*k);g.closePath();g.fill();
  g.strokeStyle=D([236,226,204],0.55);g.lineWidth=0.9*k;for(const f of [-0.5,0,0.5]){g.beginPath();g.moveTo(x+f*34*k,y);g.lineTo(x+f*27*k,y-5*k);g.stroke()}
  g.beginPath();g.moveTo(x-16*k,y-2.5*k);g.lineTo(x+16*k,y-2.5*k);g.stroke();
  // a handheld game, screen on
  const bx=x-10*k,by=y-15*k;
  if(glow>0.15){const r=g.createRadialGradient(x,by+4*k,0,x,by+4*k,26*k);r.addColorStop(0,`rgba(130,200,255,${0.35*glow})`);r.addColorStop(1,"rgba(130,200,255,0)");g.fillStyle=r;g.fillRect(x-26*k,by-22*k,52*k,52*k)}
  g.fillStyle=D([44,46,56]);RR(g,bx,by,20*k,10*k,3.5*k);g.fill();
  g.fillStyle=`rgba(150,215,255,${0.75+0.25*glow})`;g.fillRect(bx+5*k,by+1.8*k,10*k,6.4*k);
  const px=bx+6*k+((t/400)%1)*7*k;g.fillStyle="rgba(255,226,120,.95)";g.fillRect(px,by+5.4*k,1.6*k,1.6*k);
  g.fillStyle="rgba(120,200,120,.9)";g.fillRect(bx+5*k,by+7.2*k,10*k,1*k);
  g.fillStyle=D([210,90,90]);g.beginPath();g.arc(bx+17.4*k,by+4*k,0.9*k,0,6.283);g.fill();
  g.fillStyle=D([90,150,210]);g.beginPath();g.arc(bx+16.2*k,by+6.2*k,0.9*k,0,6.283);g.fill();
  g.fillStyle=D([150,150,160]);g.fillRect(bx+1.6*k,by+4.4*k,2.4*k,0.8*k);g.fillRect(bx+2.4*k,by+3.6*k,0.8*k,2.4*k);
  // a mug beside it
  g.fillStyle=D([214,120,72]);RR(g,x+9*k,y-11*k,5*k,6*k,1*k);g.fill();
  g.strokeStyle=D([214,120,72]);g.lineWidth=1*k;g.beginPath();g.arc(x+14.4*k,y-8*k,1.6*k,-1.4,1.4);g.stroke();
}
function propGrill(g,t,k,glow,D,x,y){
  // smoke
  for(let i=0;i<4;i++){const f=((t/2200)+i/4)%1;g.fillStyle=`rgba(232,232,236,${0.32*(1-f)})`;g.beginPath();
    g.arc(x+Math.sin(f*5+i)*4*k+f*6*k,y-26*k-f*36*k,(2.5+f*6)*k,0,6.283);g.fill()}
  // legs
  g.strokeStyle=D([46,46,50]);g.lineWidth=1.4*k;g.beginPath();
  g.moveTo(x-6*k,y-12*k);g.lineTo(x-9*k,y);g.moveTo(x+6*k,y-12*k);g.lineTo(x+9*k,y);g.moveTo(x,y-11*k);g.lineTo(x,y);g.stroke();
  // bowl and lid, lid propped open a crack
  g.fillStyle=D([48,48,54]);g.beginPath();g.ellipse(x,y-17*k,10*k,7*k,0,0,Math.PI);g.closePath();g.fill();
  if(glow>0.1){g.fillStyle=`rgba(255,140,60,${0.5+0.4*glow*(0.7+0.3*Math.sin(t/160))})`;g.fillRect(x-8*k,y-18.5*k,16*k,1.6*k)}
  g.save();g.translate(x-10*k,y-18*k);g.rotate(-0.22);g.fillStyle=D([58,58,66]);g.beginPath();g.ellipse(10*k,0,10*k,7*k,0,Math.PI,0);g.closePath();g.fill();
  g.fillStyle=D([150,150,158]);g.fillRect(9*k,-8.6*k,2*k,2*k);g.restore();
  g.fillStyle=D([120,120,128]);g.fillRect(x-1*k,y-11*k,2*k,1.4*k);
  if(glow>0.3){const r=g.createRadialGradient(x,y-18*k,0,x,y-18*k,20*k);r.addColorStop(0,`rgba(255,160,70,${0.35*glow})`);r.addColorStop(1,"rgba(255,160,70,0)");g.fillStyle=r;g.fillRect(x-20*k,y-38*k,40*k,40*k)}
}
// Seasonal Play and Cook props for the outdoor scenes.
function handheld(g,t,k,glow,D,cx,cy,s){
  // a handheld game, screen on, centered at cx,cy; s scales it
  const u=k*s,bx=cx-10*u,by=cy-5*u;
  if(glow>0.15){const r=g.createRadialGradient(cx,cy,0,cx,cy,26*u);r.addColorStop(0,`rgba(130,200,255,${0.4*glow})`);r.addColorStop(1,"rgba(130,200,255,0)");g.fillStyle=r;g.fillRect(cx-26*u,cy-26*u,52*u,52*u)}
  g.fillStyle=D([44,46,56]);RR(g,bx,by,20*u,10*u,3.5*u);g.fill();
  g.fillStyle=`rgba(150,215,255,${0.8+0.2*glow})`;g.fillRect(bx+5*u,by+1.8*u,10*u,6.4*u);
  const px=bx+6*u+((t/400)%1)*7*u;g.fillStyle="rgba(255,226,120,.95)";g.fillRect(px,by+5.2*u,1.6*u,1.6*u);
  g.fillStyle="rgba(120,200,120,.9)";g.fillRect(bx+5*u,by+7*u,10*u,1.2*u);
  g.fillStyle=D([226,92,92]);g.beginPath();g.arc(bx+17.2*u,by+3.8*u,1.1*u,0,6.283);g.fill();
  g.fillStyle=D([90,150,220]);g.beginPath();g.arc(bx+15.6*u,by+6.4*u,1.1*u,0,6.283);g.fill();
  g.fillStyle=D([160,160,170]);g.fillRect(bx+1.4*u,by+4.4*u,3*u,1*u);g.fillRect(bx+2.4*u,by+3.4*u,1*u,3*u);
}
function groundBlanket(g,k,D,x,y,w,d,base,stripe){
  // a blanket laid flat on the ground, seen at a low angle
  g.fillStyle="rgba(20,20,20,.12)";g.beginPath();g.ellipse(x,y+1*k,w*0.56,2.4*k,0,0,6.283);g.fill();
  g.fillStyle=D(base);g.beginPath();g.moveTo(x-w/2,y);g.lineTo(x+w/2,y);g.lineTo(x+w*0.4,y-d);g.lineTo(x-w*0.4,y-d);g.closePath();g.fill();
  g.save();g.clip();g.fillStyle=D(stripe,0.55);
  for(let i=-4;i<=4;i++){const f=i/8;g.beginPath();g.moveTo(x+f*w-w*0.03,y);g.lineTo(x+f*w+w*0.03,y);g.lineTo(x+f*w*0.8+w*0.024,y-d);g.lineTo(x+f*w*0.8-w*0.024,y-d);g.closePath();g.fill()}
  for(const f of [0.25,0.62]){g.fillRect(x-w,y-d*f-d*0.08,w*2,d*0.16)}
  g.restore();
}
// Spring play: a board game on a gingham picnic blanket.
function propBoardGame(g,t,k,glow,D,x,y){
  groundBlanket(g,k,D,x,y,62*k,14*k,[236,120,150],[255,246,240]);
  // the board, in perspective
  const bw=24*k,bd=8*k,bx=x-4*k,by=y-3*k;
  g.fillStyle=D([120,82,52]);g.beginPath();g.moveTo(bx-bw/2-1*k,by+1*k);g.lineTo(bx+bw/2+1*k,by+1*k);g.lineTo(bx+bw*0.4+1*k,by-bd-1*k);g.lineTo(bx-bw*0.4-1*k,by-bd-1*k);g.closePath();g.fill();
  for(let r=0;r<4;r++)for(let c=0;c<6;c++){
    const v0=r/4,v1=(r+1)/4,wA=bw*(1-0.2*v0),wB=bw*(1-0.2*v1),yA=by-bd*v0,yB=by-bd*v1;
    g.fillStyle=D((r+c)%2?[240,226,200]:[200,70,62]);g.beginPath();
    g.moveTo(bx-wA/2+wA*c/6,yA);g.lineTo(bx-wA/2+wA*(c+1)/6,yA);g.lineTo(bx-wB/2+wB*(c+1)/6,yB);g.lineTo(bx-wB/2+wB*c/6,yB);g.closePath();g.fill()}
  // a few pieces
  for(const [dx,dy,col] of [[-7,-2,[40,40,44]],[-2,-6,[40,40,44]],[5,-3,[250,246,236]],[8,-6.5,[250,246,236]]]){
    g.fillStyle=D(col);g.beginPath();g.ellipse(bx+dx*k,by+dy*k,1.9*k,1*k,0,0,6.283);g.fill();g.fillRect(bx+dx*k-1.9*k,by+dy*k-1.4*k,3.8*k,1.4*k);
    g.beginPath();g.ellipse(bx+dx*k,by+dy*k-1.4*k,1.9*k,1*k,0,0,6.283);g.fill()}
  // two dice and a lemonade glass
  for(const [dx,a] of [[16,0.2],[21,-0.15]]){g.save();g.translate(x+dx*k,y-5*k);g.rotate(a);g.fillStyle=D([255,255,255]);RR(g,-2.2*k,-2.2*k,4.4*k,4.4*k,0.8*k);g.fill();
    g.fillStyle=D([40,40,44]);g.beginPath();g.arc(0,0,0.6*k,0,6.283);g.arc(-1.1*k,-1.1*k,0.5*k,0,6.283);g.arc(1.1*k,1.1*k,0.5*k,0,6.283);g.fill();g.restore()}
  g.fillStyle=D([250,224,110],0.9);RR(g,x-26*k,y-14*k,5*k,9*k,1*k);g.fill();
  g.fillStyle=D([255,255,255],0.45);g.fillRect(x-25.2*k,y-13*k,1*k,7*k);
  g.fillStyle=D([244,210,70]);g.beginPath();g.arc(x-21*k,y-14*k,1.8*k,Math.PI*0.9,Math.PI*2.1);g.fill();
}
// Spring cook: a strawberry pie cooling on an upturned crate, with lemonade.
function propPicnic(g,t,k,glow,D,x,y){
  g.fillStyle="rgba(20,20,20,.14)";g.beginPath();g.ellipse(x+2*k,y+1*k,24*k,2.6*k,0,0,6.283);g.fill();
  // crate
  const cx=x-6*k,top=y-14*k;
  g.fillStyle=D([196,150,96]);g.fillRect(cx-14*k,top,28*k,14*k);
  g.fillStyle=D([168,124,76]);for(const f of [0.33,0.66])g.fillRect(cx-14*k,top+14*k*f-0.6*k,28*k,1.2*k);
  g.fillStyle=D([150,108,64]);g.fillRect(cx-14*k,top,2.4*k,14*k);g.fillRect(cx+11.6*k,top,2.4*k,14*k);
  g.fillStyle=D([214,170,112]);g.fillRect(cx-15*k,top-1.6*k,30*k,2*k);
  // gingham napkin and the pie
  g.fillStyle=D([236,120,150]);g.beginPath();g.moveTo(cx-12*k,top-1.6*k);g.lineTo(cx+12*k,top-1.6*k);g.lineTo(cx+9*k,top+3*k);g.lineTo(cx-9*k,top+3*k);g.closePath();g.fill();
  g.fillStyle=D([255,246,240],0.6);for(const f of [-6,0,6])g.fillRect(cx+f*k-1*k,top-1.6*k,2*k,4.6*k);
  const py=top-2*k;
  g.fillStyle=D([214,160,90]);g.beginPath();g.moveTo(cx-11*k,py);g.lineTo(cx+11*k,py);g.lineTo(cx+9*k,py-5*k);g.lineTo(cx-9*k,py-5*k);g.closePath();g.fill();
  g.fillStyle=D([206,52,70]);g.beginPath();g.ellipse(cx,py-5*k,9*k,2.4*k,0,0,6.283);g.fill();
  g.strokeStyle=D([236,196,130]);g.lineWidth=1.1*k;g.save();g.beginPath();g.ellipse(cx,py-5*k,9*k,2.4*k,0,0,6.283);g.clip();
  for(const f of [-6,-2,2,6]){g.beginPath();g.moveTo(cx+f*k-2*k,py-7.6*k);g.lineTo(cx+f*k+2*k,py-2.4*k);g.stroke()}
  g.beginPath();g.moveTo(cx-10*k,py-5*k);g.lineTo(cx+10*k,py-5*k);g.stroke();g.restore();
  g.fillStyle=D([236,196,130]);g.beginPath();g.ellipse(cx,py-5*k,9.6*k,2.8*k,0,0,6.283);g.lineWidth=1.2*k;g.strokeStyle=D([226,178,110]);g.stroke();
  // a strawberry on top and a little steam
  g.fillStyle=D([226,52,64]);g.beginPath();g.ellipse(cx+1*k,py-7*k,1.6*k,1.9*k,0,0,6.283);g.fill();g.fillStyle=D([110,170,90]);g.fillRect(cx+0.2*k,py-9.2*k,1.6*k,0.8*k);
  for(let i=0;i<2;i++){const f=((t/2000)+i/2)%1;g.fillStyle=`rgba(255,255,255,${0.35*(1-f)})`;g.beginPath();g.arc(cx-3*k+i*6*k+Math.sin(f*6+i)*1.4*k,py-10*k-f*10*k,(1+f*2.2)*k,0,6.283);g.fill()}
  // lemonade pitcher and glass beside the crate
  const px=x+16*k;
  g.fillStyle=D([255,255,255],0.35);RR(g,px-5*k,y-18*k,10*k,18*k,2*k);g.fill();
  g.fillStyle=D([250,224,110],0.92);RR(g,px-4.4*k,y-13*k,8.8*k,12.4*k,1.6*k);g.fill();
  g.strokeStyle=D([255,255,255],0.6);g.lineWidth=1.4*k;g.beginPath();g.arc(px+6*k,y-10*k,4*k,-1.3,1.3);g.stroke();
  g.fillStyle=D([255,255,255],0.6);g.fillRect(px-3*k,y-11*k,1.2*k,8*k);
  g.fillStyle=D([244,210,70]);g.beginPath();g.arc(px-1*k,y-8*k,2*k,0,6.283);g.fill();g.fillStyle=D([255,246,200]);g.beginPath();g.arc(px-1*k,y-8*k,1.1*k,0,6.283);g.fill();
  g.fillStyle=D([250,224,110],0.9);RR(g,px+9*k,y-8*k,4.4*k,8*k,0.8*k);g.fill();
  g.fillStyle=D([120,180,100]);g.beginPath();g.ellipse(px+11*k,y-8.4*k,1.6*k,0.8*k,0.4,0,6.283);g.fill();
}
// Summer play: the handheld on a striped beach towel, with a cold drink.
function propTowelGame(g,t,k,glow,D,x,y){
  // towel lies flat on the deck boards
  g.fillStyle=D([255,255,255]);g.beginPath();g.moveTo(x-30*k,y);g.lineTo(x+30*k,y);g.lineTo(x+27*k,y-5*k);g.lineTo(x-27*k,y-5*k);g.closePath();g.fill();
  g.save();g.clip();const cols=[[70,170,200],[255,255,255],[250,190,70],[255,255,255],[236,104,132]];
  for(let i=0;i<12;i++){g.fillStyle=D(cols[i%5]);g.fillRect(x-30*k+i*5*k,y-6*k,5*k,7*k)}g.restore();
  g.fillStyle=D([255,255,255],0.8);for(let i=0;i<10;i++)g.fillRect(x-29*k+i*6.4*k,y,1*k,1.6*k);
  handheld(g,t,k,glow,D,x-4*k,y-9*k,1.35);
  // sunglasses
  g.strokeStyle=D([40,40,44]);g.lineWidth=0.8*k;g.fillStyle=D([40,40,44]);
  g.beginPath();g.ellipse(x+14*k,y-6*k,2.6*k,1.6*k,0,0,6.283);g.ellipse(x+20*k,y-6*k,2.6*k,1.6*k,0,0,6.283);g.fill();
  g.beginPath();g.moveTo(x+16.4*k,y-6.4*k);g.lineTo(x+17.6*k,y-6.4*k);g.stroke();
  // a cold drink with a straw
  const cx=x+25*k;g.fillStyle=D([236,104,132],0.92);RR(g,cx-2.6*k,y-14*k,5.2*k,9*k,1*k);g.fill();
  g.fillStyle=D([255,255,255],0.45);g.fillRect(cx-1.8*k,y-13*k,1*k,7*k);
  g.strokeStyle=D([255,255,255]);g.lineWidth=0.9*k;g.beginPath();g.moveTo(cx+0.6*k,y-13*k);g.lineTo(cx+2.4*k,y-19*k);g.stroke();
}
// Fall play: the handheld on a hay bale, with a plaid throw and cider.
function propHayGame(g,t,k,glow,D,x,y){
  g.fillStyle="rgba(20,14,8,.18)";g.beginPath();g.ellipse(x,y+1*k,26*k,2.6*k,0,0,6.283);g.fill();
  g.fillStyle=D([214,176,96]);RR(g,x-22*k,y-15*k,44*k,15*k,2*k);g.fill();
  g.strokeStyle=D([176,138,66]);g.lineWidth=0.8*k;for(let i=0;i<7;i++){g.beginPath();g.moveTo(x-20*k+i*6.5*k,y-14*k);g.lineTo(x-18*k+i*6.5*k,y-1*k);g.stroke()}
  g.strokeStyle=D([150,110,60]);g.lineWidth=1*k;for(const f of [-10,10]){g.beginPath();g.moveTo(x+f*k,y-15*k);g.lineTo(x+f*k,y);g.stroke()}
  // plaid throw over one end
  g.fillStyle=D([176,58,48]);g.beginPath();g.moveTo(x+4*k,y-15.5*k);g.lineTo(x+22.5*k,y-15.5*k);g.lineTo(x+22.5*k,y-2*k);g.lineTo(x+16*k,y-4*k);g.lineTo(x+10*k,y-1*k);g.lineTo(x+4*k,y-15.5*k);g.closePath();g.fill();
  g.strokeStyle=D([240,214,170],0.55);g.lineWidth=0.9*k;for(const f of [9,15,20]){g.beginPath();g.moveTo(x+f*k,y-15.5*k);g.lineTo(x+f*k,y-3*k);g.stroke()}
  g.beginPath();g.moveTo(x+5*k,y-11*k);g.lineTo(x+22.5*k,y-11*k);g.moveTo(x+7*k,y-6*k);g.lineTo(x+22.5*k,y-6*k);g.stroke();
  handheld(g,t,k,glow,D,x-8*k,y-21.8*k,1.35);
  // a mug of cider, steaming
  const mx=x+14*k,my=y-15.5*k;g.fillStyle=D([226,124,60]);RR(g,mx-3*k,my-8*k,6*k,8*k,1.2*k);g.fill();
  g.strokeStyle=D([226,124,60]);g.lineWidth=1.2*k;g.beginPath();g.arc(mx+3.4*k,my-4*k,2*k,-1.4,1.4);g.stroke();
  for(let i=0;i<2;i++){const f=((t/1800)+i/2)%1;g.fillStyle=`rgba(245,240,235,${0.35*(1-f)})`;g.beginPath();g.arc(mx+Math.sin(f*6+i)*1.6*k,my-10*k-f*12*k,(1.2+f*2.4)*k,0,6.283);g.fill()}
}
// Fall cook: a pot of chili hanging over a little fire ring.
function propChili(g,t,k,glow,D,x,y){
  // smoke and steam
  for(let i=0;i<4;i++){const f=((t/2200)+i/4)%1;g.fillStyle=`rgba(236,232,228,${0.32*(1-f)})`;g.beginPath();
    g.arc(x+Math.sin(f*5+i)*4*k+f*6*k,y-34*k-f*36*k,(2.5+f*6)*k,0,6.283);g.fill()}
  if(glow>0.05){const r=g.createRadialGradient(x,y-6*k,0,x,y-6*k,50*k);r.addColorStop(0,`rgba(255,150,60,${0.55*glow})`);r.addColorStop(1,"rgba(255,150,60,0)");g.fillStyle=r;g.fillRect(x-50*k,y-56*k,100*k,100*k)}
  // tripod
  g.strokeStyle=D([60,48,40]);g.lineWidth=1.4*k;g.beginPath();
  g.moveTo(x-16*k,y);g.lineTo(x,y-40*k);g.lineTo(x+16*k,y);g.moveTo(x,y-40*k);g.lineTo(x+3*k,y+1*k);g.stroke();
  g.lineWidth=0.7*k;g.beginPath();g.moveTo(x,y-40*k);g.lineTo(x,y-25*k);g.stroke();
  // logs and flames
  g.fillStyle=D([96,62,40]);g.save();g.translate(x,y-2*k);g.rotate(0.15);g.fillRect(-12*k,-2*k,24*k,4*k);g.rotate(-0.3);g.fillRect(-12*k,-4*k,24*k,4*k);g.restore();
  ["#FF8A3D","#FFB347","#FFD36E"].forEach((col,i)=>{for(const dx of [-5,0,5]){const hh=(10-i*2.6+2*Math.sin(t/120+i*2+dx))*k,w2=(3.4-i*0.8)*k;
    g.fillStyle=col;g.beginPath();g.moveTo(x+dx*k-w2,y-3*k);g.quadraticCurveTo(x+dx*k-w2*0.5,y-3*k-hh*0.6,x+dx*k+Math.sin(t/150+i+dx)*0.8*k,y-3*k-hh);g.quadraticCurveTo(x+dx*k+w2*0.5,y-3*k-hh*0.6,x+dx*k+w2,y-3*k);g.closePath();g.fill()}});
  // stone ring
  for(let i=0;i<7;i++){const a=i/6,sx=x-18*k+a*36*k;g.fillStyle=D(i%2?[128,124,118]:[150,146,138]);g.beginPath();g.ellipse(sx,y-1*k,3.6*k,3*k,0,0,6.283);g.fill()}
  // the pot
  const py=y-16*k;
  g.strokeStyle=D([40,38,40]);g.lineWidth=0.9*k;g.beginPath();g.arc(x,py-6*k,8*k,Math.PI,0);g.stroke();
  g.fillStyle=D([42,40,44]);g.beginPath();g.ellipse(x,py-6*k,9*k,2.4*k,0,0,6.283);g.fill();
  g.beginPath();g.moveTo(x-9*k,py-6*k);g.quadraticCurveTo(x-9*k,py+4*k,x,py+4*k);g.quadraticCurveTo(x+9*k,py+4*k,x+9*k,py-6*k);g.fill();
  g.fillStyle=D([170,62,36]);g.beginPath();g.ellipse(x,py-6.2*k,7.6*k,1.7*k,0,0,6.283);g.fill();
  g.fillStyle=D([214,120,60]);for(const [dx,dy] of [[-3,-6.4],[2,-6],[4.5,-6.6]]){g.beginPath();g.arc(x+dx*k,py+dy*k,0.8*k,0,6.283);g.fill()}
  g.fillStyle="rgba(255,255,255,.12)";g.fillRect(x-6.5*k,py-4*k,1.6*k,5*k);
  // a bowl and spoon waiting on a stump
  const sx=x+28*k;g.fillStyle=D([120,86,58]);g.fillRect(sx-6*k,y-9*k,12*k,9*k);g.fillStyle=D([176,140,100]);g.beginPath();g.ellipse(sx,y-9*k,6*k,1.8*k,0,0,6.283);g.fill();
  g.fillStyle=D([236,226,206]);g.beginPath();g.moveTo(sx-5*k,y-12.6*k);g.quadraticCurveTo(sx,y-6*k,sx+5*k,y-12.6*k);g.closePath();g.fill();
  g.fillStyle=D([170,62,36]);g.beginPath();g.ellipse(sx,y-12.6*k,5*k,1.2*k,0,0,6.283);g.fill();
  g.strokeStyle=D([196,150,98]);g.lineWidth=1*k;g.beginPath();g.moveTo(sx+2*k,y-13*k);g.lineTo(sx+6*k,y-18*k);g.stroke();
}
const OUT_SPOT={spring:{play:0.42,cook:0.765},fall:{play:0.4,cook:0.75},lake:{play:0.165,cook:0.345},plain:{play:0.45,cook:0.62}};
const OUT_PROP={
  spring:{play:propBoardGame,cook:propPicnic},
  fall:{play:propHayGame,cook:propChili},
  lake:{play:propTowelGame,cook:(g,t,k,glow,D,x,y)=>propGrill(g,t,k*1.45,glow,D,x,y)},
  plain:{play:propHandheld,cook:propGrill}
};
function outProp(which){return function(g,t,k,glow,D,L,W,H,m,dk){
  const kind=OUT_SPOT[scene.kind]?scene.kind:"plain",x=W*OUT_SPOT[kind][which];
  const y=scene.kind==="lake"&&dk?dk.dy-5*k:groundAt(x,L);
  OUT_PROP[kind][which](g,t,k,glow,D,x,y);
}}
for(const set of [SPRING_DRAW,FALL_DRAW,LAKE_DRAW]){set.play=outProp("play");set.cook=outProp("cook")}
MOOD_DRAW.play=(g,t,k,glow,sil,L,W,H,m)=>outProp("play")(g,t,k,glow,(c,a)=>rgb(mix(c,sil,0.55),a),L,W,H,m);
MOOD_DRAW.cook=(g,t,k,glow,sil,L,W,H,m)=>outProp("cook")(g,t,k,glow,(c,a)=>rgb(mix(c,sil,0.55),a),L,W,H,m);
function paintMood(g,time,s,p,L){
  const m=scene.mood;if(!m)return;
  const {W,H}=scene,k0=Math.min(H/470,Math.max(0.7,W/540)),t=reduceMotion?0:time;
  const glow=Math.max(0,Math.min(1,(0.2-s.e)/0.3));
  const sil=p.near.map(v=>Math.round(v*0.55));
  if(scene.kind==="lake"){const D=(c,a)=>rgb(mix(c,sil,glow*0.5),a);m._sil=sil;const kb=k0*1.35,dk=lakeDock(g,kb,D,W,H,m);
    for(const c of m.show){const f=LAKE_DRAW[c]||(CATS[c]&&CATS[c].custom?customDraw("lake",c,m):null);if(!f)continue;g.save();f(g,t,k0*(c===m.top?1.55:1.35)*popScale(c),glow,D,L,W,H,m,dk);g.restore()}return}
  if(scene.kind==="fall"){const D=(c,a)=>rgb(mix(c,sil,glow*0.5),a);m._sil=sil;
    for(const c of m.show){const f=FALL_DRAW[c]||(CATS[c]&&CATS[c].custom?customDraw("fall",c,m):null);if(!f)continue;g.save();f(g,t,k0*(c===m.top?1.55:1.35)*popScale(c),glow,D,L,W,H,m);g.restore()}return}
  if(scene.kind==="spring"){const D=(c,a)=>rgb(mix(c,sil,glow*0.5),a);m._sil=sil;
    for(const c of m.show){const f=SPRING_DRAW[c]||(CATS[c]&&CATS[c].custom?customDraw("spring",c,m):null);if(!f)continue;g.save();f(g,t,k0*(c===m.top?1.55:1.35)*popScale(c),glow,D,L,W,H,m);g.restore()}return}
  for(const c of m.show){const f=MOOD_DRAW[c]||(CATS[c]&&CATS[c].custom?customDraw("plain",c,m):null);if(!f)continue;g.save();f(g,t,k0*(c===m.top?1.15:0.9),glow,sil,L,W,H,m);g.restore()}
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
  if(scene.sun)updateSun();
  if(!wasBad&&badWeather()&&state.current&&!state.current.started&&state.where!=="out"){const c=findIdea(state.current.id);if(c&&c.where==="out"){draw(c.id);save();renderAll()}}
  renderWxPanel();renderNextSteps();
}
async function wxRefresh(force){
  const st=wxLoad();if(!st.on||st.lat==null){applyWx();return}
  if(!force&&st.at&&Date.now()-st.at<30*60e3){applyWx();return}
  renderWxPanel();
  const ac=window.AbortController?new AbortController():null,to=setTimeout(()=>ac&&ac.abort(),10000);
  try{
    const u="https://api.open-meteo.com/v1/forecast?latitude="+st.lat+"&longitude="+st.lon+"&current=temperature_2m,weather_code,wind_speed_10m&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=auto";
    const r=await fetch(u,ac?{signal:ac.signal}:undefined);if(!r.ok)throw new Error("weather "+r.status);const j=await r.json();
    st.cur={temp:Math.round(j.current.temperature_2m),code:j.current.weather_code,wind:j.current.wind_speed_10m};st.at=Date.now();wxStore(st);
  }catch(e){st.err=Date.now();wxStore(st)}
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
function wxTurnOff(){wxStore({});scene.wx=wxPreview();applyWx()}
function renderWxPanel(){
  const box=$("wx-body");if(!box)return;const st=wxLoad(),wx=scene.wx;
  const on=st.on&&st.lat!=null;
  $("wx-on").hidden=on;$("wx-off").hidden=!on;$("wx-refresh").hidden=!on;
  $("wx-status").textContent=on?(st.cur?"Showing "+(st.cur.temp!=null?st.cur.temp+"° and ":"")+WX_WORDS[wxKind(st.cur.code)]+", updated "+new Date(st.at).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})+".":st.err?"Couldn't reach the weather service. It will try again in a few minutes.":"Getting today's weather…"):"Off. The scene shows fair weather.";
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
function renderSceneFor(W,H,kind,mood,month){
  const c=document.createElement("canvas"),dpr=2;c.width=W*dpr;c.height=H*dpr;
  const g=c.getContext("2d");g.setTransform(dpr,0,0,dpr,0,0);
  const keep=Object.assign({},scene);
  try{
    Object.assign(scene,{W,H,ctx:g,wx:null,bursts:[],fx:{},hot:[],monthOverride:month,hol:new Set(),streak:0});
    buildSceneCore(W,H,"cabin");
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
  g.drawImage(renderSceneFor(sw,sh,kind,st.mood,month),sx,sy,sw,sh);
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
function holK(){const {W,H}=scene;return Math.min(H/470,Math.max(0.7,W/540))*1.35}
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
// Sky touches: fireworks, a rainbow, Santa's sleigh. Outdoors, or inside the cabin window (win=true).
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
// Things on the ground outdoors.
function paintHolidayFront(g,t,s,p,L){
  const hs=HOL();if(!hs.size)return;const {W,H}=scene,k=holK(),glow=clamp01((0.2-s.e)/0.3),sil=p.near.map(v=>Math.round(v*0.55)),D=(c,a)=>rgb(mix(c,sil,glow*0.5),a),tt=reduceMotion?0:t;
  const lake=scene.kind==="lake",gy=x=>lake?Math.min(interp(scene.near,x)+2,L+1):groundAt(x,L);
  if(hs.has("easter")&&scene.kind==="spring"){const cols=[[247,196,72],[240,128,164],[158,201,232],[168,216,185],[200,170,230],[255,180,120]];
    [[0.18,0],[0.36,1],[0.47,2],[0.62,3],[0.88,4],[0.71,5]].forEach(([fx,ci])=>{const x=W*fx,y=gy(x)+6*k+(ci%2)*5*k;
      g.fillStyle=D(cols[ci]);g.beginPath();g.ellipse(x,y-5*k,4.4*k,5.6*k,0,0,6.283);g.fill();
      g.strokeStyle=D([255,255,255],0.85);g.lineWidth=0.9*k;g.beginPath();g.moveTo(x-4.2*k,y-5*k);g.quadraticCurveTo(x,y-7*k,x+4.2*k,y-5*k);g.stroke();
      g.fillStyle=D([90,140,70]);for(const dx of [-4,-2,3,5])g.fillRect(x+dx*k,y-2.4*k,0.8*k,3*k)});
    const bx=W*0.31+Math.sin(tt/3000)*30*k,hop=Math.abs(Math.sin(tt/260))*5*k,by=gy(bx)+4*k-hop;
    g.fillStyle=D([236,230,222]);g.beginPath();g.ellipse(bx,by-5*k,6*k,4.4*k,0,0,6.283);g.fill();g.beginPath();g.arc(bx+5*k,by-8*k,3.2*k,0,6.283);g.fill();
    g.beginPath();g.ellipse(bx+4.4*k,by-14*k,1.1*k,3.6*k,-0.15,0,6.283);g.ellipse(bx+6.4*k,by-13.6*k,1.1*k,3.4*k,0.2,0,6.283);g.fill();
    g.fillStyle=D([255,255,255]);g.beginPath();g.arc(bx-6*k,by-5*k,1.8*k,0,6.283);g.fill();
    g.fillStyle=D([240,150,170]);g.beginPath();g.ellipse(bx+4.6*k,by-13.6*k,0.4*k,2.2*k,-0.15,0,6.283);g.fill();
    g.fillStyle=D([40,30,30]);g.beginPath();g.arc(bx+6.2*k,by-8.6*k,0.6*k,0,6.283);g.fill()}
  if(hs.has("stpat")){for(const fx of [0.16,0.33,0.58,0.79,0.93]){const x=W*fx,y=gy(x)+5*k;g.fillStyle=D([70,160,80]);
      for(const a of [-1.57,-1.57+2.09,-1.57+4.19]){g.beginPath();g.arc(x+Math.cos(a)*2.2*k,y-6*k+Math.sin(a)*2.2*k,2.2*k,0,6.283);g.fill()}
      g.strokeStyle=D([60,130,60]);g.lineWidth=0.8*k;g.beginPath();g.moveTo(x,y-5*k);g.lineTo(x+1*k,y);g.stroke()}
    if(s.e>0.05&&!lake){const R=H*0.46,cx=Math.min(W*0.72,W*0.9-R),x=cx+R-6*k;if(x<W-8*k){const y=gy(x)+2*k;
      g.fillStyle=D([40,40,44]);g.beginPath();g.ellipse(x,y-6*k,8*k,6*k,0,0,6.283);g.fill();g.fillRect(x-9*k,y-12.6*k,18*k,2.4*k);
      g.fillStyle=D([244,200,60]);for(const [dx,dy] of [[-4,-13],[0,-14.6],[4,-13],[-1.6,-15.8],[2.4,-15.4]]){g.beginPath();g.arc(x+dx*k,y+dy*k,1.8*k,0,6.283);g.fill()}}}}
  if(hs.has("halloween")&&!lake){
    for(const [fx,r] of [[0.06,7.5],[0.2,5.5],[0.95,6.5]]){const x=W*fx,y=gy(x)+6*k,rr=r*k;pumpkin(g,x,y,rr,[226,118,40],D);
      const lit=0.55+0.45*glow;g.fillStyle=`rgba(255,${190+40*glow|0},90,${lit})`;
      g.beginPath();g.moveTo(x-rr*0.5,y-rr*1.05);g.lineTo(x-rr*0.2,y-rr*1.05);g.lineTo(x-rr*0.35,y-rr*1.35);g.closePath();
      g.moveTo(x+rr*0.2,y-rr*1.05);g.lineTo(x+rr*0.5,y-rr*1.05);g.lineTo(x+rr*0.35,y-rr*1.35);g.closePath();
      g.moveTo(x-rr*0.55,y-rr*0.7);for(let i=0;i<=6;i++)g.lineTo(x-rr*0.55+i*rr*0.183,y-rr*(i%2?0.5:0.62));g.lineTo(x+rr*0.55,y-rr*0.45);g.quadraticCurveTo(x,y-rr*0.15,x-rr*0.55,y-rr*0.45);g.closePath();g.fill();
      if(glow>0.1){const gl=g.createRadialGradient(x,y-rr,0,x,y-rr,rr*4);gl.addColorStop(0,`rgba(255,170,60,${0.35*glow})`);gl.addColorStop(1,"rgba(255,170,60,0)");g.fillStyle=gl;g.fillRect(x-rr*4,y-rr*5,rr*8,rr*8)}}
    if(s.e<0.18){g.fillStyle="rgba(24,20,30,.9)";for(let i=0;i<4;i++){const per=9000+i*1700,a=((tt+i*2300)%per)/per,x=W*(1.05-a*1.1),y=H*(0.18+0.1*i)+Math.sin(tt/400+i)*8*k,f=Math.sin(tt/90+i)*0.8,u=k*0.9;
      g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x-4*u,y-4*u*f-2*u,x-9*u,y-3*u*f);g.quadraticCurveTo(x-5*u,y+1*u,x,y+1.6*u);g.quadraticCurveTo(x+5*u,y+1*u,x+9*u,y-3*u*f);g.quadraticCurveTo(x+4*u,y-4*u*f-2*u,x,y);g.fill();
      g.beginPath();g.arc(x,y,1.6*u,0,6.283);g.fill()}}}
  if(hs.has("solstice")&&s.e<0.15){for(let i=0;i<28;i++){const r=mulberry(i*17+3),x=W*r()+Math.sin(tt/1700+i)*20*k,y=L-H*0.06+r()*H*0.22+Math.cos(tt/1300+i*2)*10*k,a=0.4+0.6*Math.max(0,Math.sin(tt/500+i*1.7));
      const gl=g.createRadialGradient(x,y,0,x,y,6*k);gl.addColorStop(0,`rgba(230,255,140,${0.9*a})`);gl.addColorStop(1,"rgba(230,255,140,0)");g.fillStyle=gl;g.fillRect(x-6*k,y-6*k,12*k,12*k)}}
  if(hs.has("july4")&&lake){const x=W*0.93,base=Math.min(interp(scene.near,x)+2,L+1),top=base-60*k;
    g.fillStyle=D([200,200,206]);g.fillRect(x-0.9*k,top,1.8*k,base-top);g.beginPath();g.arc(x,top,1.6*k,0,6.283);g.fill();
    const fw=26*k,fh=16*k,fx=x+0.9*k,fy=top+2*k;for(let i=0;i<7;i++){g.fillStyle=D(i%2?[255,255,255]:[200,50,60]);g.beginPath();
      for(let j=0;j<=10;j++){const u=j/10,wv=Math.sin(tt/300+u*5)*2*k*u;if(!j)g.moveTo(fx,fy+i*fh/7+wv);else g.lineTo(fx+u*fw,fy+i*fh/7+wv)}
      for(let j=10;j>=0;j--){const u=j/10,wv=Math.sin(tt/300+u*5)*2*k*u;g.lineTo(fx+u*fw,fy+(i+1)*fh/7+wv)}g.closePath();g.fill()}
    g.fillStyle=D([50,70,150]);g.fillRect(fx,fy,fw*0.42,fh*4/7)}
  if(s.e<0.05&&(hs.has("newyear")||hs.has("july4"))){const cols=hs.has("july4")?[[235,70,70],[245,245,255],[90,140,240]]:[[255,214,110],[255,170,200],[170,220,255],[200,255,200]];
    g.save();g.beginPath();g.rect(0,0,W,L);g.clip();paintFireworks(g,W,L,tt||1400,Math.max(0.8,Math.min(1.2,W/900)),cols,W<600?0.66:0.28,W<600?0.88:0.6);g.restore()}
  if(hs.has("july4")&&lake&&s.e<0.05){g.save();g.globalAlpha=0.35;g.translate(0,2*L);g.scale(1,-1);g.beginPath();g.rect(0,L-(H-L),W,H-L);g.clip();
    paintFireworks(g,W,L,tt||1400,Math.max(0.8,Math.min(1.2,W/900)),[[235,70,70],[245,245,255],[90,140,240]],W<600?0.66:0.28,W<600?0.88:0.6);g.restore()}
  if(hs.has("birthday")&&scene.kind!=="cabin"){if(lake)paintBalloons(g,tt,k*1.3,D,W*0.86,H*0.98);else{const x=W*0.9,y=gy(x)+4*k;paintBalloons(g,tt,k,D,x,y)}}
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
// ---------- the lantern: showing up, day after day ----------
// No counters and nothing to lose. Log something two days running and a lantern appears in the
// scene; it burns brighter the longer you keep showing up (brightest at two weeks). A pair of
// birds settles in at three days, and a little one joins them at a week. Today doesn't count
// against you until it's over. Tap the lantern to hear how long it's been lit.
// Preview with ?streak=7.
function streakDays(){return 0;
  let f=null;try{f=new URLSearchParams(location.search).get("streak")}catch(e){}
  if(f!=null&&!isNaN(+f))return Math.max(0,+f);
  const days=new Set(state.journal.map(j=>j.date));
  const d=new Date(today()+"T12:00");if(!days.has(today()))d.setDate(d.getDate()-1);
  let n=0;while(n<400){const k=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");if(!days.has(k))break;n++;d.setDate(d.getDate()-1)}
  return n;
}
function lanternLevel(n){return n<2?0:Math.min(1,0.2+0.8*(n-2)/12)}
const BIRD_COLS={cabin:[[200,40,46],[214,70,60]],spring:[[70,120,200],[236,150,96]],lake:[[44,70,120],[236,226,214]],fall:[[110,90,80],[226,110,60]]};
function paintBird(g,x,y,u,back,belly,dir,t,ph){
  const hop=Math.max(0,Math.sin(t/650+ph))>0.97?1.6*u:0,tilt=Math.sin(t/1400+ph)*0.12;y-=hop;
  g.save();g.translate(x,y);g.scale(dir,1);g.rotate(tilt);
  g.fillStyle=rgb(back);g.beginPath();g.ellipse(0,-4*u,5*u,4*u,0,0,6.283);g.fill();
  g.beginPath();g.moveTo(-4*u,-4*u);g.lineTo(-9*u,-6.4*u);g.lineTo(-8.6*u,-3*u);g.closePath();g.fill();
  g.fillStyle=rgb(belly);g.beginPath();g.ellipse(1.4*u,-2.6*u,3.2*u,2.6*u,0,0,6.283);g.fill();
  g.fillStyle=rgb(back);g.beginPath();g.arc(3.4*u,-7.4*u,3*u,0,6.283);g.fill();
  g.fillStyle="#1D1D22";g.beginPath();g.arc(4.6*u,-8*u,0.8*u,0,6.283);g.fill();
  g.fillStyle="rgb(236,170,60)";g.beginPath();g.moveTo(6.2*u,-7.8*u);g.lineTo(8.4*u,-7.2*u);g.lineTo(6.2*u,-6.6*u);g.closePath();g.fill();
  g.strokeStyle="rgb(60,40,30)";g.lineWidth=0.6*u;g.beginPath();g.moveTo(0,-0.4*u);g.lineTo(-0.4*u,1*u);g.moveTo(1.6*u,-0.4*u);g.lineTo(1.6*u,1*u);g.stroke();
  g.restore();
}
// A lantern hanging from (x,y). lv 0..1 sets how bright it burns.
function paintLantern(g,x,y,u,lv,night,t,id){
  const flick=0.92+0.08*Math.sin(t/120)+0.04*Math.sin(t/47),cy=y+12*u;
  const glowA=(0.12+0.5*lv)*(0.35+0.65*night)*flick,R=(16+46*lv)*u*(0.8+0.4*night);
  const gl=g.createRadialGradient(x,cy,0,x,cy,R);gl.addColorStop(0,`rgba(255,200,110,${glowA})`);gl.addColorStop(1,"rgba(255,200,110,0)");g.fillStyle=gl;g.fillRect(x-R,cy-R,R*2,R*2);
  g.strokeStyle="rgb(50,44,40)";g.lineWidth=0.8*u;g.beginPath();g.moveTo(x,y);g.lineTo(x,y+4*u);g.stroke();
  g.beginPath();g.arc(x,y+5.4*u,1.4*u,0,6.283);g.stroke();
  g.fillStyle="rgb(46,42,40)";g.beginPath();g.moveTo(x-5*u,y+8.6*u);g.lineTo(x+5*u,y+8.6*u);g.lineTo(x+2.6*u,y+6.4*u);g.lineTo(x-2.6*u,y+6.4*u);g.closePath();g.fill();
  g.fillStyle=`rgba(255,${206+30*lv|0},${120+60*lv|0},${0.35+0.6*lv*flick})`;g.fillRect(x-4*u,y+8.6*u,8*u,9*u);
  g.fillStyle=`rgba(255,240,190,${0.5+0.5*lv})`;g.beginPath();g.ellipse(x,cy+1*u,1.2*u,(2+lv*1.4)*u*flick,0,0,6.283);g.fill();
  g.strokeStyle="rgb(46,42,40)";g.lineWidth=0.9*u;g.strokeRect(x-4*u,y+8.6*u,8*u,9*u);g.beginPath();g.moveTo(x,y+8.6*u);g.lineTo(x,y+17.6*u);g.stroke();
  g.fillStyle="rgb(46,42,40)";g.fillRect(x-5*u,y+17.6*u,10*u,1.8*u);
  if(lv>=0.75){for(let i=0;i<5;i++){const a=((t/2600)+i/5)%1,px=x+Math.sin(t/700+i*2)*10*u,py=cy-a*26*u;g.fillStyle=`rgba(255,230,160,${0.7*(1-a)})`;g.beginPath();g.arc(px,py,0.9*u,0,6.283);g.fill()}}
  scene.hot.push({id:"lantern",x,y:cy,r:Math.max(26,16*u)});
}
function paintStreakOutdoor(g,t,s,p,L){return;
  const n=scene.streak||0,lv=lanternLevel(n);if(!lv)return;
  const {W,H}=scene,k=Math.min(H/470,Math.max(0.7,W/540))*1.35,night=clamp01((0.15-s.e)/0.35),tt=reduceMotion?0:t,kind=scene.kind,cols=BIRD_COLS[kind]||BIRD_COLS.spring;
  let hx,hy,perch;
  if(kind==="lake"){if(!scene.mood)return;const dy=H*0.825,px=W*0.045;
    g.fillStyle="rgb(150,112,76)";g.fillRect(px-1.8*k,dy-5*k-46*k,3.6*k,46*k);g.fillRect(px-1.8*k,dy-5*k-46*k,13*k,2.6*k);
    hx=px+10*k;hy=dy-5*k-44*k;perch=[px,dy-5*k-46*k]}
  else{const x=W*0.965,y=groundAt(x,L)+2*k;
    g.strokeStyle="rgb(46,42,40)";g.lineWidth=1.6*k;g.beginPath();g.moveTo(x,y);g.lineTo(x,y-56*k);g.quadraticCurveTo(x,y-64*k,x-6*k,y-64*k);g.quadraticCurveTo(x-12*k,y-64*k,x-12*k,y-58*k);g.stroke();
    hx=x-12*k;hy=y-58*k;perch=[x-2*k,y-60*k]}
  paintLantern(g,hx,hy,k,lv,night,tt);
  if(n>=3){const u=k*0.75,[bx,by]=perch;paintBird(g,bx-3*u,by,u,cols[0],cols[1],1,tt,0);paintBird(g,bx+7*u,by,u,cols[0],cols[1],-1,tt,2.1);
    if(n>=7)paintBird(g,bx+2*u,by-0.2*u,u*0.6,mix(cols[0],[255,255,255],0.25),cols[1],1,tt,4.2)}
}
function paintStreakCabin(g,c,t,night){return;
  const n=scene.streak||0,lv=lanternLevel(n);if(!lv)return;
  const {k,wx,wy,ww,wh}=c,tt=reduceMotion?0:t;
  // hangs from the curtain rod, just inside the right curtain (the left side sits under the title on a phone)
  const x=wx+ww-18*k,y=wy-8*k;g.strokeStyle="rgb(50,34,24)";g.lineWidth=1*k;g.beginPath();g.moveTo(x,y);g.lineTo(x,y+14*k);g.stroke();
  paintLantern(g,x,y+14*k,k*1.45,lv,0.4+0.6*night,tt);
}
// Birds on the snowy bank outside the cabin window (drawn inside the window view).
function paintStreakWindow(g,gw,gh,t){return;
  const n=scene.streak||0;if(n<3)return;const cols=BIRD_COLS.cabin,tt=reduceMotion?0:t,u=Math.max(1.2,gw/200),y=gh*0.9,x=gw*0.56;
  paintBird(g,x,y,u,cols[0],cols[1],1,tt,0);paintBird(g,x+16*u,y,u,[150,110,90],[200,150,120],-1,tt,2.1);
  if(n>=7)paintBird(g,x+8*u,y+1*u,u*0.6,[214,90,80],cols[1],1,tt,4.2);
}
function lanternNote(){const n=scene.streak||0;
  if(n>=14)return n+" days in a row. The lantern's burning as bright as it gets.";
  if(n>=7)return n+" days in a row. A little one has joined the birds.";
  if(n>=3)return n+" days in a row. The birds have settled in.";
  return n+" days in a row. The lantern's lit. It glows brighter the more days you show up.";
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
// Pick a cat, a dog or a fox in Supplies > A pet in the scene. It naps by the fire in the cabin,
// lounges in the meadow, keeps you company on the dock, and curls up asleep once it's dark.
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
// Outdoors: lounging in the near meadow, or at the end of the dock.
function paintPetOutdoor(g,t,s,p,L){
  const pet=petNow();if(!pet)return;const {W,H}=scene,kk=Math.min(H/470,Math.max(0.7,W/540))*1.35,glow=clamp01((0.2-s.e)/0.3),sil=p.near.map(v=>Math.round(v*0.55)),D=(c,a)=>rgb(mix(c,sil,glow*0.5),a),tt=reduceMotion?0:t;
  let x,y,u=kk*0.95;
  if(scene.kind==="lake"){if(!scene.mood)return;x=W*0.385;y=H*0.825-5*kk;u=kk*0.8}
  else{x=W*0.6;y=L+(H-L)*0.6;u=kk*1.05}
  paintPet(g,pet,x,y,u,-1,tt,petAsleep(s),D);petHit(x,y,u);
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
