// Crow: fast dive with a grounded recovery every third completed attack.
// Ghost: passive wanderer, phase out, relocate, phase back in.
import {nudgeEnemy} from './combat.mjs?v=28';
import {SPARROW_GROUND_MS} from './new-animals.mjs?v=29';

export const CROW_HP=7,CROW_DAMAGE=2,CROW_AIR_MS=2600,CROW_WARNING_MS=700,CROW_DIVE_MS=160,CROW_RISE_MS=180;
export const CROW_RX=60,CROW_RY=42,CROW_ALT=200,CROW_HIT_ALT=36,CROW_DYING_MS=500;
export const GHOST_HP=6,GHOST_SPEED=96,GHOST_VISIBLE_MS=2400,GHOST_FADE_MS=650,GHOST_INVISIBLE_MS=700,GHOST_APPEAR_MS=650,GHOST_DYING_MS=450;
const HIT_MS=400,DEAD_HOLD_MS=1000,DEAD_FADE_MS=500;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const pframe=(elapsed,duration,count)=>Math.min(count-1,Math.floor(clamp(elapsed/duration,0,1)*count));
const crowAirMs=random=>CROW_AIR_MS-480+random()*960;
const ghostVisibleMs=random=>GHOST_VISIBLE_MS-400+random()*800;
const base=(kind,x,y,hp)=>({kind,x,y,hp,maxHp:hp,face:-1,phase:'idle',elapsed:0,flashMs:0,target:null});
export function createCrow(x=640,y=350,random=Math.random){
 return {...base('crow',x,y,CROW_HP),phase:'hidden',airMs:crowAirMs(random),hitAltitude:0,riseFromAlt:0,deathAltitude:0,diveCount:0,groundMs:0,hitFromGround:false};
}
export function createGhost(x=640,y=350,random=Math.random){
 return {...base('ghost',x,y,GHOST_HP),phase:'wander',visibleMs:ghostVisibleMs(random)};
}
export const airGhostScale=b=>b.kind==='crow'?.8:.78;
const bodyRadius=b=>b.kind==='crow'?{x:22,y:16}:{x:23,y:18};
function bounded(b,room,x,y){
 const r=bodyRadius(b);
 return {x:clamp(x,room.wall.left+r.x,room.w-room.wall.right-r.x),
         y:clamp(y,room.wall.top+r.y,room.h-room.wall.bottom-r.y)};
}
function visibleInterval(min,max,vmin,vmax,pad){
 const lo=Math.max(min,vmin+pad),hi=Math.min(max,vmax-pad);
 if(lo<=hi)return [lo,hi];
 const a=Math.max(min,vmin),z=Math.min(max,vmax);
 return a<=z?[a,z]:[min,max];
}
function randomFloor(b,room,view,random,padX=32,padY=24){
 const r=bodyRadius(b),minX=room.wall.left+r.x,maxX=room.w-room.wall.right-r.x,
       minY=room.wall.top+r.y,maxY=room.h-room.wall.bottom-r.y;
 const [a,z]=view?visibleInterval(minX,maxX,view.left,view.right,padX):[minX,maxX];
 const [c,d]=view?visibleInterval(minY,maxY,view.top,view.bottom,padY):[minY,maxY];
 return {x:a+(z-a)*random(),y:c+(d-c)*random()};
}
const enter=(b,phase)=>{b.phase=phase;b.elapsed=0;};
const ellipse=(p,x,y,rx,ry)=>((p.x-x)/rx)**2+((p.y-y)/ry)**2<=1;
export function crowAltitude(b){
 if(b.phase==='warning'||b.phase==='hidden')return CROW_ALT;
 if(b.phase==='dive')return CROW_ALT*(1-clamp(b.elapsed/CROW_DIVE_MS,0,1))**2;
 if(b.phase==='rise')return b.riseFromAlt+(CROW_ALT-b.riseFromAlt)*clamp(b.elapsed/CROW_RISE_MS,0,1)**2;
 if(b.phase==='hit')return b.hitAltitude;
 if(b.phase==='dying')return b.deathAltitude*(1-clamp(b.elapsed/CROW_DYING_MS,0,1))**2;
 return 0;
}
export function ghostOpacity(b){
 if(b.phase==='invisible'||b.phase==='dead')return 0;
 if(b.phase==='fade')return 1-clamp(b.elapsed/GHOST_FADE_MS,0,1);
 if(b.phase==='appear')return clamp(b.elapsed/GHOST_APPEAR_MS,0,1);
 if(b.phase==='dying')return 1-clamp((b.elapsed-GHOST_DYING_MS*.55)/(GHOST_DYING_MS*.45),0,1);
 return 1;
}
export function airGhostHittable(b){
 if(b.hp<=0)return false;
 if(b.kind==='crow')return ['dive','rise','ground','hit'].includes(b.phase)&&crowAltitude(b)<=CROW_HIT_ALT;
 return b.kind==='ghost'&&ghostOpacity(b)>.24;
}
// The grounded third swoop is vulnerable and solid, including hit reactions.
// Flying crows still pass over other bodies. Ghosts are solid only when visible.
export function airGhostSolid(b){return airGhostHittable(b)&&(b.kind==='ghost'||(b.kind==='crow'&&(b.phase==='ground'||(b.phase==='hit'&&b.hitFromGround))));}
function selectCrowTarget(b,room,p,view,random){
 const q=random()<.5?bounded(b,room,p.x,p.y):randomFloor(b,room,view,random,CROW_RX,CROW_RY);
 b.x=q.x;b.y=q.y;b.target=q;b.face=random()<.5?-1:1;
 enter(b,'warning');
}
function beginRise(b,onEffect,alt=0){
 b.riseFromAlt=alt;b.hitFromGround=false;enter(b,'rise');
 onEffect('crow-rise',b.x,b.y,{duration:CROW_RISE_MS,face:b.face,fromAlt:alt});
}
function advanceCrow(b,room,p,ms,onDamage,onEffect,view,random){
 // Consume only the time left in each phase; high-delta frames still resolve the attack exactly once.
 for(let i=0;i<10&&ms>0;i++){
  const duration=b.phase==='hidden'?b.airMs:b.phase==='warning'?CROW_WARNING_MS:b.phase==='dive'?CROW_DIVE_MS:b.phase==='rise'?CROW_RISE_MS:b.phase==='ground'?Math.max(0,SPARROW_GROUND_MS-b.groundMs+b.elapsed):b.phase==='hit'?HIT_MS:b.phase==='dying'?CROW_DYING_MS:DEAD_HOLD_MS+DEAD_FADE_MS;
  const step=Math.min(ms,Math.max(0,duration-b.elapsed));
  if(b.phase==='ground'||(b.phase==='hit'&&b.hitFromGround))b.groundMs+=step;
  b.elapsed+=step;ms-=step;
  if(b.elapsed+1e-7<duration||b.phase==='dead')break;
  if(b.phase==='hidden')selectCrowTarget(b,room,p,view,random);
  else if(b.phase==='warning'){
   enter(b,'dive');onEffect('crow-dive',b.x,b.y,{duration:CROW_DIVE_MS,face:b.face});
  }else if(b.phase==='dive'){
   if(ellipse(p,b.x,b.y,CROW_RX,CROW_RY))onDamage(CROW_DAMAGE);
   b.diveCount++;
   if(b.diveCount%3===0){b.groundMs=0;enter(b,'ground');}
   else beginRise(b,onEffect);
  }else if(b.phase==='ground')beginRise(b,onEffect);
  else if(b.phase==='rise'){
   b.target=null;b.airMs=crowAirMs(random);enter(b,'hidden');
  }else if(b.phase==='hit'){
   if(b.hitFromGround&&b.groundMs<SPARROW_GROUND_MS){b.hitFromGround=false;enter(b,'ground');}
   else beginRise(b,onEffect,b.hitAltitude);
  }
  else if(b.phase==='dying')enter(b,'dead');
  else break;
 }
}
function wander(b,room,dt,random){
 if(!b.target||Math.hypot(b.target.x-b.x,b.target.y-b.y)<8)b.target=randomFloor(b,room,null,random);
 const dx=b.target.x-b.x,dy=b.target.y-b.y,n=Math.hypot(dx,dy);
 if(n<=.01)return;
 if(Math.abs(dx)>2)b.face=dx>0?1:-1;
 const step=Math.min(n,GHOST_SPEED*dt/1000);
 const q=bounded(b,room,b.x+dx/n*step,b.y+dy/n*step);
 b.x=q.x;b.y=q.y;
}
function advanceGhost(b,room,p,ms,view,random){
 for(let i=0;i<10&&ms>0;i++){
  const duration=b.phase==='wander'?b.visibleMs:b.phase==='fade'?GHOST_FADE_MS:b.phase==='invisible'?GHOST_INVISIBLE_MS:b.phase==='appear'?GHOST_APPEAR_MS:b.phase==='hit'?HIT_MS:b.phase==='dying'?GHOST_DYING_MS:DEAD_HOLD_MS+DEAD_FADE_MS;
  const step=Math.min(ms,Math.max(0,duration-b.elapsed));
  if(b.phase==='wander'||b.phase==='fade')wander(b,room,step,random);
  b.elapsed+=step;ms-=step;
  if(b.elapsed+1e-7<duration||b.phase==='dead')break;
  if(b.phase==='wander')enter(b,'fade');
  else if(b.phase==='fade'){
   b.target=null;enter(b,'invisible');
   const q=randomFloor(b,room,view,random);b.x=q.x;b.y=q.y;
  }else if(b.phase==='invisible')enter(b,'appear');
  else if(b.phase==='appear'||b.phase==='hit'){
   b.target=null;b.visibleMs=ghostVisibleMs(random);enter(b,'wander');
  }else if(b.phase==='dying')enter(b,'dead');
  else break;
 }
}
export function advanceAirGhost(b,room,p,dt,onDamage=()=>{},onEffect=()=>{},view=null,random=Math.random){
 const ms=Math.max(0,dt*1000);
 b.flashMs=Math.max(0,b.flashMs-ms);
 if(b.kind==='crow')advanceCrow(b,room,p,ms,onDamage,onEffect,view,random);
 else advanceGhost(b,room,p,ms,view,random);
}
export function receiveAirGhostStrike(b,room,fx,damage){
 if(!airGhostHittable(b))return 0;
 const dealt=Math.min(b.hp,Math.max(0,damage));if(!dealt)return 0;
 const alt=b.kind==='crow'?crowAltitude(b):0;
 b.hp-=dealt;b.flashMs=250;
 if(b.kind==='ghost'||(b.kind==='crow'&&airGhostSolid(b))){
  const r=bodyRadius(b);nudgeEnemy(b,room,fx.aim,r.x,r.y,fx.stage===3?12:6);
 }
 // A living flying crow does not deviate from its warning location on ordinary hits.
 if(b.hp<=0){b.target=null;b.deathAltitude=alt;enter(b,'dying');return dealt;}
 if(fx.stage===3){
  b.target=null;
  b.hitFromGround=b.kind==='crow'&&(b.phase==='ground'||(b.phase==='hit'&&b.hitFromGround));
  b.hitAltitude=b.hitFromGround?0:Math.max(16,alt);enter(b,'hit');
 }
 return dealt;
}
export function airGhostFrame(b){
 if(b.kind==='crow'){
  if(b.phase==='dead')return 19;
  if(b.phase==='dying')return 15+pframe(b.elapsed,CROW_DYING_MS,5);
  if(b.phase==='dive')return 5+pframe(b.elapsed,CROW_DIVE_MS,3);
  if(b.phase==='rise')return 8+pframe(b.elapsed,CROW_RISE_MS,2);
  if(b.phase==='ground')return 7;
  if(b.phase==='hit')return 10+pframe(b.elapsed,HIT_MS,5);
  return Math.floor(b.elapsed/95)%5;
 }
 if(b.phase==='dying'||b.phase==='dead')return 17+pframe(b.elapsed,GHOST_DYING_MS,3);
 if(b.phase==='hit')return 15+pframe(b.elapsed,HIT_MS,2);
 if(b.phase==='fade')return 5+pframe(b.elapsed,GHOST_FADE_MS,5);
 if(b.phase==='appear')return 10+pframe(b.elapsed,GHOST_APPEAR_MS,5);
 return Math.floor(b.elapsed/160)%5;
}
const cell=(ctx,img,i,cols,x,y,w,h)=>ctx.drawImage(img,(i%cols)*160,Math.floor(i/cols)*160,160,160,x,y,w,h);
export function drawAirGhost(ctx,imgs,b){
 if(!imgs[b.kind])return;
 if(b.kind==='crow'&&b.phase==='hidden')return;
 const alpha=b.kind==='ghost'?ghostOpacity(b):b.phase==='dead'?clamp(1-(b.elapsed-DEAD_HOLD_MS)/DEAD_FADE_MS,0,1):1;
 if(alpha<=0)return;
 const sz=144*airGhostScale(b),alt=b.kind==='crow'?crowAltitude(b):b.phase==='dying'?14*(1-clamp(b.elapsed/GHOST_DYING_MS,0,1)):14+3*Math.sin(b.elapsed/150);
 const i=airGhostFrame(b);
 ctx.save();ctx.globalAlpha=alpha;ctx.translate(Math.round(b.x),Math.round(b.y-alt));ctx.scale(-b.face,1);
 cell(ctx,imgs[b.kind],i,5,-sz/2,-sz*150/160,sz,sz);
 if(b.hp>0&&b.flashMs>0&&b.phase!=='hit'&&imgs[b.kind+'-hurt']){
  ctx.globalAlpha=alpha*.55*Math.min(1,b.flashMs/180);cell(ctx,imgs[b.kind+'-hurt'],i,5,-sz/2,-sz*150/160,sz,sz);
 }
 ctx.restore();
}
export function drawAirGhostWarning(ctx,imgs,b){
 if(b.kind!=='crow'||b.phase!=='warning'||!b.target||!imgs['sparrow-warning'])return;
 const {x,y}=b.target;
 ctx.save();ctx.globalAlpha=.7+.3*Math.sin(b.elapsed/75)**2;
 ctx.drawImage(imgs['sparrow-warning'],x-CROW_RX,y-CROW_RY,CROW_RX*2,CROW_RY*2);ctx.restore();
}
export function drawAirGhostEffects(ctx,imgs,effects,roomId){
 if(!imgs.crowfx)return;
 for(const fx of effects){
  if(fx.room!==roomId||fx.elapsed>=fx.duration||!['crow-dive','crow-rise'].includes(fx.kind))continue;
  const rise=fx.kind==='crow-rise',t=clamp(fx.elapsed/fx.duration,0,1);
  const alt=rise?(fx.fromAlt??0)+(CROW_ALT-(fx.fromAlt??0))*t*t:CROW_ALT*(1-t)**2;
  const i=(rise?5:0)+pframe(fx.elapsed,fx.duration,5);
  ctx.save();ctx.translate(Math.round(fx.x),Math.round(fx.y-alt));ctx.scale(-(fx.face??-1),1);
  cell(ctx,imgs.crowfx,i,5,-72,-143,144,144);ctx.restore();
 }
}
