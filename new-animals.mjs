import {nudgeEnemy} from './combat.mjs?v=28';

export const SPARROW_HP=6, SPARROW_DAMAGE=2, SPARROW_AIR_MS=3000;
export const SPARROW_WARNING_MS=800, SPARROW_DIVE_MS=200, SPARROW_GROUND_MS=3500, SPARROW_RISE_MS=300;
export const COW_HP=16,COW_DAMAGE=3,COW_READY_MS=1000,COW_SPEED=308,COW_SIGHT=575,COW_CONTACT=78;
export const COW_WARN_MS=850,COW_SLAM_MS=350,COW_RECOVERY_MS=650,COW_ATTACK_SCALE=3.96;
export const ANIMAL_STAGGER_MS=400,CORPSE_HOLD_MS=1000,CORPSE_FADE_MS=500;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const chooseAirTime=(random=Math.random)=>SPARROW_AIR_MS-400+random()*800;
const base=(kind,x,y,hp)=>({kind,x,y,hp,maxHp:hp,phase:'idle',elapsed:0,face:-1,flashMs:0});
export function createSparrow(x=660,y=350,random=Math.random){
 return {...base('sparrow',x,y,SPARROW_HP),phase:'hidden',airMs:chooseAirTime(random),groundMs:0,target:null};
}
export function createCow(x=660,y=350){
 return {...base('cow',x,y,COW_HP),aim:{x:-1,y:0},target:null,engaged:false};
}
export const bodyScale=b=>b.kind==='sparrow'?.68:1.12*1.3;
export const animalHittable=b=>b.hp>0&&(b.kind==='cow'||b.phase==='ground'||b.phase==='hit');
const radius=b=>b.kind==='sparrow'?{x:20,y:15}:{x:32*1.3,y:22*1.3};
function bounded(b,room,x,y,margin=0){
 const r=radius(b);
 return {x:clamp(x,room.wall.left+r.x+margin,room.w-room.wall.right-r.x-margin),
  y:clamp(y,room.wall.top+r.y+margin,room.h-room.wall.bottom-r.y-margin)};
}
const enter=(b,phase)=>{b.phase=phase;b.elapsed=0;};
const ellipse=(p,x,y,rx,ry)=>((p.x-x)/rx)**2+((p.y-y)/ry)**2<=1;
const facePlayer=(b,p)=>{if(Math.abs(p.x-b.x)>1)b.face=p.x>b.x?1:-1;};
const direction=(b,p)=>{
 const dx=p.x-b.x,dy=p.y-b.y,n=Math.hypot(dx,dy);
 return n>1?{x:dx/n,y:dy/n}:{x:b.face,y:0};
};
const dist=(b,p)=>Math.hypot(b.x-p.x,(b.y-p.y)*1.25);
function advanceSparrow(b,room,p,ms,onDamage,onEffect,random,view){
 if(b.phase==='hidden'){
  if(b.elapsed>=b.airMs){
   // A fixed floor location is chosen ONCE per dive, not a tracking marker.
   const r=radius(b),loX=room.wall.left+r.x+20,hiX=room.w-room.wall.right-r.x-20,
      loY=room.wall.top+r.y+20,hiY=room.h-room.wall.bottom-r.y-20;
   // Intersect the walkable floor with the actual camera viewport, keeping
   // the entire attack warning visible where possible (not merely near the player).
   function visibleInterval(lo,hi,viewLo,viewHi,padding){
    const a=Math.max(lo,viewLo+padding),z=Math.min(hi,viewHi-padding);
    if(a<=z)return [a,z];
    const c=Math.max(lo,viewLo),d=Math.min(hi,viewHi);
    return c<=d?[c,d]:[lo,hi];
   }
   const [vx0,vx1]=view?visibleInterval(loX,hiX,view.left,view.right,60):[loX,hiX];
   const [vy0,vy1]=view?visibleInterval(loY,hiY,view.top,view.bottom,42):[loY,hiY];
   const position=random()<.5?bounded(b,room,p.x,p.y):{x:vx0+random()*(vx1-vx0),y:vy0+random()*(vy1-vy0)};
   b.target=position;b.x=position.x;b.y=position.y;b.face=random()<.5?-1:1;
   enter(b,'warning');
  }
 }else if(b.phase==='warning'&&b.elapsed>=SPARROW_WARNING_MS){
  enter(b,'dive');onEffect('sparrow-dive',b.x,b.y,{duration:SPARROW_DIVE_MS,face:b.face});
 }else if(b.phase==='dive'&&b.elapsed>=SPARROW_DIVE_MS){
  if(ellipse(p,b.x,b.y,60,42))onDamage(SPARROW_DAMAGE);
  b.groundMs=0;enter(b,'ground');onEffect('sparrow-land',b.x,b.y,{duration:300,face:b.face});
 }else if(b.phase==='ground'||b.phase==='hit'){
  b.groundMs+=ms;
  if(b.phase==='hit'&&b.elapsed<ANIMAL_STAGGER_MS)return;
  if(b.groundMs>=SPARROW_GROUND_MS){
   enter(b,'rise');onEffect('sparrow-rise',b.x,b.y,{duration:SPARROW_RISE_MS,face:b.face});
  }else if(b.phase==='hit')enter(b,'ground');
 }else if(b.phase==='rise'&&b.elapsed>=SPARROW_RISE_MS){
  b.target=null;b.airMs=chooseAirTime(random);enter(b,'hidden');
 }
}
function startCowWarning(b,room,p){
 facePlayer(b,p);b.aim=direction(b,p);
 // Impact is in front of the actual swing and fixed at the warning moment.
 b.target=bounded(b,room,b.x+b.aim.x*62,b.y+b.aim.y*62);
 enter(b,'warning');
}
function advanceCow(b,room,p,ms,onDamage,onEffect){
 if(b.phase==='idle'){
  if(dist(b,p)<=COW_SIGHT){b.engaged=true;facePlayer(b,p);enter(b,'ready');}
 }else if(b.phase==='ready'){
  facePlayer(b,p);
  if(b.elapsed>=COW_READY_MS)enter(b,'run');
 }else if(b.phase==='run'){
  facePlayer(b,p);b.aim=direction(b,p);
  const d=dist(b,p);
  if(d<=COW_CONTACT){startCowWarning(b,room,p);return;}
  const n=Math.hypot(p.x-b.x,p.y-b.y);
  const step=Math.min(COW_SPEED*ms/1000,Math.max(0,n*(1-(COW_CONTACT-2)/d)));
  const q=bounded(b,room,b.x+b.aim.x*step,b.y+b.aim.y*step);b.x=q.x;b.y=q.y;
  if(dist(b,p)<=COW_CONTACT)startCowWarning(b,room,p);
 }else if(b.phase==='warning'&&b.elapsed>=COW_WARN_MS){
  // The first frame of slam is the actual impact pose (frame 12).
  enter(b,'slam');
  const {x,y}=b.target;
  onEffect('cow-impact',x,y,{duration:440,face:b.face});
  if(ellipse(p,x,y,78*COW_ATTACK_SCALE,53*COW_ATTACK_SCALE))onDamage(COW_DAMAGE);
 }else if(b.phase==='slam'&&b.elapsed>=COW_SLAM_MS){
  b.target=null;enter(b,'recover');
 }else if(b.phase==='recover'&&b.elapsed>=COW_RECOVERY_MS){
  enter(b,'ready');
 }else if(b.phase==='hit'&&b.elapsed>=ANIMAL_STAGGER_MS){
  enter(b,b.engaged?'ready':'idle');
 }
}
export function advanceAnimal(b,room,p,dt,onDamage=()=>{},onEffect=()=>{},random=Math.random,view=null){
 const ms=dt*1000;b.elapsed+=ms;b.flashMs=Math.max(0,b.flashMs-ms);
 if(b.phase==='dead'){b.elapsed=Math.min(b.elapsed,CORPSE_HOLD_MS+CORPSE_FADE_MS);return;}
 if(b.phase==='dying'){
  if(b.elapsed>=(b.kind==='sparrow'?320:500))enter(b,'dead');
  return;
 }
 if(b.kind==='sparrow')advanceSparrow(b,room,p,ms,onDamage,onEffect,random,view);
 else advanceCow(b,room,p,ms,onDamage,onEffect);
}
export function receiveAnimalStrike(b,room,fx,damage){
 if(!animalHittable(b))return 0;
 const dealt=Math.min(b.hp,Math.max(0,damage));if(!dealt)return 0;
 b.hp-=dealt;b.flashMs=250;
 const r=radius(b);nudgeEnemy(b,room,fx.aim,r.x,r.y,fx.stage===3?12:6);
 if(b.hp<=0){b.target=null;enter(b,'dying');return dealt;}
 if(fx.stage===3){b.target=null;enter(b,'hit');}
 return dealt;
}
export function animalFrame(b){
 if(b.phase==='dead')return 19;
 if(b.kind==='sparrow'){
  if(b.phase==='dive')return Math.min(3,Math.floor(b.elapsed/SPARROW_DIVE_MS*4));
  if(b.phase==='ground')return Math.min(9,4+Math.floor(b.elapsed/140)%6);
  if(b.phase==='rise')return 10+Math.min(4,Math.floor(b.elapsed/SPARROW_RISE_MS*5));
  if(b.phase==='hit')return 15+Math.min(2,Math.floor(b.elapsed/(ANIMAL_STAGGER_MS/3)));
  if(b.phase==='dying')return 18+Math.min(1,Math.floor(b.elapsed/160));
  return 4;
 }
 if(b.phase==='ready')return Math.min(4,Math.floor(b.elapsed/COW_READY_MS*5));
 if(b.phase==='run')return [5,6,7,8][Math.floor(b.elapsed/105)%4];
 if(b.phase==='warning')return b.elapsed<COW_WARN_MS*.5?9:10;
 if(b.phase==='slam')return 11+Math.min(1,Math.floor(b.elapsed/(COW_SLAM_MS/2)));
 if(b.phase==='recover')return 14;
 if(b.phase==='hit')return b.elapsed<ANIMAL_STAGGER_MS*.7?13:14;
 if(b.phase==='dying')return 15+Math.min(4,Math.floor(b.elapsed/100));
 return Math.floor(b.elapsed/220)%2;
}
const cell=(ctx,img,i,cols,x,y,w,h)=>ctx.drawImage(img,(i%cols)*160,Math.floor(i/cols)*160,160,160,x,y,w,h);
// The supplied warning rings drift left within the atlas, and the impact dust
// is drawn above the bottom margin. Use measured art bounds, not cell bounds,
// to align both to the same floor point as the actual collision ellipse.
const COW_WARN_X=[[38,145],[31,141],[24,136],[19,131],[12,126]];
const COW_WARN_RING_Y=[[98,131],[98,131],[98,132],[96,133],[95,133]];
const COW_IMPACT_BOUNDS=[[71,110],[38,130],[17,134],[19,123],[26,97]];
function drawCowWarning(ctx,img,i,x,y){
 const [left,right]=COW_WARN_X[i], [top,bottom]=COW_WARN_RING_Y[i];
 const rx=78*COW_ATTACK_SCALE,ry=53*COW_ATTACK_SCALE;
 ctx.drawImage(img,i*160+left,top,right-left,bottom-top,x-rx,y-ry,2*rx,2*ry);
 // Keep the exclamation mark above the floor ring without stretching it to
 // the ring's large vertical radius. The visible red rim stays centered.
 const w=right-left,h=top-60,s=Math.min(2.1,2*rx/w);
 ctx.drawImage(img,i*160+left,60,w,h,x-w*s/2,y-h*s-h*.22,w*s,h*s);
}
function drawCowImpact(ctx,img,i,x,y){
 const [left,right]=COW_IMPACT_BOUNDS[i],cx=(left+right)/2;
 const sx=156*COW_ATTACK_SCALE/117,sy=COW_ATTACK_SCALE*.75;
 // Ground contact of the particles is the lower visible edge, not the
 // transparent atlas cell's baseline. Keep it below the warning center.
 const foot=113,ground=y+53*COW_ATTACK_SCALE*.22;
 ctx.drawImage(img,i*160,160,160,160,x-cx*sx,ground-foot*sy,160*sx,160*sy);
}
export function drawAnimal(ctx,imgs,b){
 if(b.kind==='sparrow'&&(b.phase==='hidden'||b.phase==='warning'))return;
 const opacity=b.phase==='dead'?clamp(1-(b.elapsed-CORPSE_HOLD_MS)/CORPSE_FADE_MS,0,1):1;
 if(opacity<=0)return;
 const scale=bodyScale(b),i=animalFrame(b),size=144*scale;
 let altitude=0;
 if(b.kind==='sparrow'){
  if(b.phase==='dive')altitude=200*(1-clamp(b.elapsed/SPARROW_DIVE_MS,0,1))**1.35;
  else if(b.phase==='rise')altitude=200*clamp(b.elapsed/SPARROW_RISE_MS,0,1)**1.4;
 }
 ctx.save();ctx.globalAlpha=opacity;ctx.translate(Math.round(b.x),Math.round(b.y-altitude));ctx.scale(-b.face,1);
 cell(ctx,imgs[b.kind],i,5,-size/2,-size*150/160,size,size);
 if(b.flashMs>0&&b.hp>0&&b.phase!=='hit'&&imgs[b.kind+'-hurt']){
  ctx.globalAlpha=.55*Math.min(1,b.flashMs/180);cell(ctx,imgs[b.kind+'-hurt'],i,5,-size/2,-size*150/160,size,size);
 }
 ctx.restore();
}
export function drawAnimalWarning(ctx,imgs,b){
 if(b.phase!=='warning'||!b.target)return;
 const {x,y}=b.target;
 if(b.kind==='sparrow'){
  // Shape corresponds to the same ellipse used for impact hit detection.
  ctx.save();ctx.globalAlpha=.7+.3*Math.sin(b.elapsed/80)**2;
  ctx.drawImage(imgs['sparrow-warning'],x-60,y-42,120,84);ctx.restore();
 }else{
  const i=Math.min(4,Math.floor(b.elapsed/COW_WARN_MS*5));
  drawCowWarning(ctx,imgs.cowfx,i,x,y);
 }
}
export function drawAnimalEffects(ctx,imgs,effects,room){
 for(const fx of effects){
  if(fx.room!==room||fx.elapsed>=fx.duration)continue;
  const i4=Math.min(3,Math.floor(fx.elapsed/fx.duration*4));
  const x=Math.round(fx.x),y=Math.round(fx.y);
  if(fx.kind==='sparrow-dive'){
   const alt=200*(1-fx.elapsed/fx.duration)**1.35;
   cell(ctx,imgs.sparrowfx,i4,4,x-55,y-alt-132,110,132);
  }else if(fx.kind==='sparrow-land'){
   cell(ctx,imgs.sparrowfx,4+i4,4,x-76,y-130,152,152);
  }else if(fx.kind==='sparrow-rise'){
   const alt=200*(fx.elapsed/fx.duration)**1.4;
   cell(ctx,imgs.sparrowfx,8+i4,4,x-55,y-alt-118,110,132);
  }else if(fx.kind==='cow-impact'){
   const i=Math.min(4,Math.floor(fx.elapsed/fx.duration*5));
   drawCowImpact(ctx,imgs.cowfx,i,x,y);
  }
 }
}
