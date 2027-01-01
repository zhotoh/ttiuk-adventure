import {nudgeEnemy} from './combat.mjs?v=26';

// All twenty body frames already include the weapons. Feet anchor at y=150 in each 160x160 cell.
export const CHICKEN_HP=12, CHICKEN_DAMAGE=3, CHICKEN_SPEED=164, CHICKEN_SIGHT=550;
export const CHICKEN_CONTACT=72, CHICKEN_STRIKE_RANGE=92, CHICKEN_ATTACK_FRAME_MS=150;
export const CHICKEN_RECOVERY_MS=600, CHICKEN_SWING_MS=320;
export const MOUSE_HP=7, MOUSE_DAMAGE=3, MOUSE_SPEED=155, MOUSE_SIGHT=620;
export const MOUSE_NEAR=205, MOUSE_FAR=410, MOUSE_ATTACK_FRAME_MS=130, MOUSE_RECOVERY_MS=1450;
export const MOUSE_SIZE=.72, STONE_SPEED=295, STONE_LIFETIME_MS=2800, STONE_IMPACT_MS=300;
export const NEW_ENEMY_STAGGER_MS=400, NEW_ENEMY_DYING_MS=500, NEW_ENEMY_CORPSE_MS=1000, NEW_ENEMY_FADE_MS=500;
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const size=b=>b.kind==='mouse'?MOUSE_SIZE:1;
const isMouse=b=>b.kind==='mouse';
function make(kind,x,y,hp){
 return {kind,x,y,hp,maxHp:hp,phase:'idle',elapsed:0,face:-1,aim:{x:-1,y:0},flashMs:0,readyMs:kind==='mouse'?500:0,fired:false,swung:false,hitResolved:false};
}
export function createChicken(x=660,y=350){return make('chicken',x,y,CHICKEN_HP);}
export function createMouse(x=660,y=350){return make('mouse',x,y,MOUSE_HP);}
const weightedGap=(b,p)=>Math.hypot(b.x-p.x,(b.y-p.y)*1.25);
const distance=(b,p)=>Math.hypot(b.x-p.x,b.y-p.y);
function aimAt(b,p){
 const dx=p.x-b.x,dy=p.y-b.y,n=Math.hypot(dx,dy);
 if(n>1e-6)b.aim={x:dx/n,y:dy/n};
 if(Math.abs(dx)>1)b.face=dx>0?1:-1;
}
function startAttack(b,p){aimAt(b,p);b.phase='attack';b.elapsed=0;b.fired=false;b.swung=false;b.hitResolved=false;}
function move(b,room,p,step,away=false){
 const dx=p.x-b.x,dy=p.y-b.y,n=Math.hypot(dx,dy),s=size(b);
 if(n<=1e-6)return false;
 const dir=away?-1:1,ox=b.x,oy=b.y;
 b.x=clamp(b.x+dir*dx/n*step,room.wall.left+26*s,room.w-room.wall.right-26*s);
 b.y=clamp(b.y+dir*dy/n*step,room.wall.top+18*s,room.h-room.wall.bottom-18*s);
 return Math.hypot(b.x-ox,b.y-oy)>step*.05;
}
function animateMove(b,moved){const next=moved?'run':'idle';if(b.phase!==next){b.phase=next;b.elapsed=0;}}
function chickenHits(b,p){
 const dx=p.x-b.x,dy=p.y-b.y,d=Math.hypot(dx,dy);
 return weightedGap(b,p)<=CHICKEN_STRIKE_RANGE&&(d<5||(dx*b.aim.x+dy*b.aim.y)/d>=.3);
}
export function createStone(b,p,room){
 const x=b.x+b.face*30*MOUSE_SIZE,y=b.y-62*MOUSE_SIZE,dx=p.x-x,dy=p.y-58-y,n=Math.hypot(dx,dy)||1;
 return {kind:'stone',room:typeof room==='string'?room:room.id,x,y,dx:dx/n,dy:dy/n,elapsed:0,speed:STONE_SPEED,lifetime:STONE_LIFETIME_MS,damage:MOUSE_DAMAGE};
}
export function advanceNewEnemy(b,room,p,dt,onDamage=()=>{},onEffect=()=>{},onShot=()=>{}){
 const ms=Math.max(0,dt*1000);b.elapsed+=ms;b.flashMs=Math.max(0,b.flashMs-ms);
 if(b.phase==='dead'){b.elapsed=Math.min(b.elapsed,NEW_ENEMY_CORPSE_MS+NEW_ENEMY_FADE_MS);return;}
 if(b.phase==='dying'){
  if(b.elapsed>=NEW_ENEMY_DYING_MS){b.phase='dead';b.elapsed-=NEW_ENEMY_DYING_MS;}
  return;
 }
 b.readyMs=Math.max(0,b.readyMs-ms);
 if(b.phase==='hit'){
  if(b.elapsed>=NEW_ENEMY_STAGGER_MS){b.phase='idle';b.elapsed=0;}
  return;
 }
 if(b.phase==='attack'){
  const frameMS=isMouse(b)?MOUSE_ATTACK_FRAME_MS:CHICKEN_ATTACK_FRAME_MS;
  if(isMouse(b)){
   if(!b.fired)aimAt(b,p);
   // Atlas frame nine (index 8) is the release. The stone exists only from this moment.
   if(!b.fired&&b.elapsed>=3*frameMS){b.fired=true;onShot(createStone(b,p,room));}
  }else{
   // The midpoint of slash art appears on the same frame as the low embedded sickle.
   const cast=3*frameMS,lead=CHICKEN_SWING_MS*.45;
   if(!b.swung&&b.elapsed>=cast-lead){
    b.swung=true;onEffect('chicken-swing',b.x+b.aim.x*52,b.y-60+b.aim.y*52,{aim:{...b.aim},duration:CHICKEN_SWING_MS});
   }
   if(!b.hitResolved&&b.elapsed>=cast){b.hitResolved=true;if(chickenHits(b,p)){onDamage(CHICKEN_DAMAGE);}}
  }
  if(b.elapsed>=5*frameMS){
   b.phase='recover';b.elapsed=0;b.readyMs=isMouse(b)?MOUSE_RECOVERY_MS:CHICKEN_RECOVERY_MS;
  }
  return;
 }
 if(b.phase==='recover'){
  if(b.readyMs>0)return;
  b.phase='idle';b.elapsed=0;
 }
 if(isMouse(b)){
  const d=distance(b,p);aimAt(b,p);
  if(d>MOUSE_SIGHT){animateMove(b,false);return;}
  if(d<MOUSE_NEAR){
   const moved=move(b,room,p,Math.min(MOUSE_SPEED*dt,MOUSE_NEAR-d),true);
   // At a wall the mouse can still defend itself instead of stalling forever.
   if(!moved&&b.readyMs<=0)startAttack(b,p);else animateMove(b,moved);
  }else if(d>MOUSE_FAR){animateMove(b,move(b,room,p,Math.min(MOUSE_SPEED*dt,d-MOUSE_FAR)));}
  else if(b.readyMs<=0)startAttack(b,p);
  else animateMove(b,false);
 }else{
  const d=weightedGap(b,p);
  if(d<=CHICKEN_CONTACT){startAttack(b,p);return;}
  if(d>CHICKEN_SIGHT&&b.phase==='idle')return;
  aimAt(b,p);
  const step=Math.min(CHICKEN_SPEED*dt,Math.max(0,d-CHICKEN_CONTACT+2));
  animateMove(b,move(b,room,p,step));
  if(weightedGap(b,p)<=CHICKEN_CONTACT)startAttack(b,p);
 }
}
export function receiveNewEnemyStrike(b,room,fx,damage){
 if(b.hp<=0||b.phase==='dead'||b.phase==='dying')return 0;
 const dealt=Math.min(b.hp,Math.max(0,damage));if(!dealt)return 0;
 b.hp-=dealt;b.flashMs=250;const s=size(b),stagger=fx.stage===3;
 nudgeEnemy(b,room,fx.aim,26*s,18*s,stagger?12:6);
 if(b.hp<=0){b.phase='dying';b.elapsed=0;}
 else if(stagger){b.phase='hit';b.elapsed=0;b.readyMs=Math.max(b.readyMs,NEW_ENEMY_STAGGER_MS);}
 return dealt;
}
export function newEnemyFrame(b){
 if(b.phase==='dead')return 19;
 if(b.phase==='dying')return 15+Math.min(4,Math.floor(b.elapsed/100));
 if(b.phase==='hit')return 10+Math.min(4,Math.floor(b.elapsed/80));
 if(b.phase==='attack')return 5+Math.min(4,Math.floor(b.elapsed/(isMouse(b)?MOUSE_ATTACK_FRAME_MS:CHICKEN_ATTACK_FRAME_MS)));
 if(b.phase==='run')return [2,3,4,3][Math.floor(b.elapsed/95)%4];
 return Math.floor(b.elapsed/180)%2;
}
export function newEnemyOpacity(b){return b.phase==='dead'?clamp(1-(b.elapsed-NEW_ENEMY_CORPSE_MS)/NEW_ENEMY_FADE_MS,0,1):1;}
function cell(ctx,img,i,x,y,w,h){if(!img)return;ctx.drawImage(img,(i%5)*160,Math.floor(i/5)*160,160,160,x,y,w,h);}
export function drawNewEnemy(ctx,imgs,b){
 const opacity=newEnemyOpacity(b);if(opacity<=0)return;
 const i=newEnemyFrame(b),s=size(b),w=144*s,h=144*s;
 ctx.save();ctx.globalAlpha=opacity;ctx.translate(Math.round(b.x),Math.round(b.y));ctx.scale(-b.face,1);
 cell(ctx,imgs[b.kind],i,-w/2,-h*150/160,w,h);
 if(b.flashMs>0&&b.phase!=='hit'&&b.hp>0&&imgs[b.kind+'-hurt']){
  ctx.globalAlpha=.58*Math.min(1,b.flashMs/180);cell(ctx,imgs[b.kind+'-hurt'],i,-w/2,-h*150/160,w,h);
 }
 ctx.restore();
}
export function drawNewEnemyEffects(ctx,imgs,effects,room){
 for(const fx of effects){
  if(fx.room!==room||fx.elapsed>=fx.duration)continue;
  if(fx.kind==='chicken-swing'){
   const i=Math.min(9,Math.floor(fx.elapsed/fx.duration*10));
   ctx.save();ctx.translate(Math.round(fx.x),Math.round(fx.y));ctx.rotate(Math.atan2(fx.aim.y,fx.aim.x)-Math.PI);
   cell(ctx,imgs.chickenfx,i,-65,-65,130,130);ctx.restore();
  }else if(fx.kind==='stone-impact'){
   const i=Math.min(9,Math.floor(fx.elapsed/fx.duration*10));cell(ctx,imgs.stonefx,i,fx.x-42,fx.y-42,84,84);
  }
 }
}
// Return earliest normalized segment entry into player ellipse; avoids tunneling on large frames.
function playerContact(x0,y0,x1,y1,p){
 const ax=(x0-p.x)/36,ay=(y0-(p.y-58))/46,bx=(x1-x0)/36,by=(y1-y0)/46;
 const c=ax*ax+ay*ay-1;if(c<=0)return 0;
 const a=bx*bx+by*by,b=2*(ax*bx+ay*by),disc=b*b-4*a*c;
 if(!a||disc<0)return Infinity;
 const t=(-b-Math.sqrt(disc))/(2*a);return t>=0&&t<=1?t:Infinity;
}
function wallContact(x,y,dx,dy,r){
 const loX=r.wall.left,hiX=r.w-r.wall.right,loY=r.wall.top,hiY=r.h-r.wall.bottom;
 if(x<loX||x>hiX||y<loY||y>hiY)return 0;
 const tx=dx>0?(hiX-x)/dx:dx<0?(loX-x)/dx:Infinity;
 const ty=dy>0?(hiY-y)/dy:dy<0?(loY-y)/dy:Infinity;
 const t=Math.min(tx,ty);return t>=0&&t<=1?t:Infinity;
}
export function advanceStoneShots(shots,rooms,room,p,dt,onDamage=()=>{},onEffect=()=>{}){
 const live=[];
 for(const s of shots){
  if(s.room!==room)continue;
  const r=rooms[s.room];if(!r)continue;
  const remaining=Math.max(0,s.lifetime-s.elapsed),step=Math.min(dt,remaining/1000),dx=s.dx*s.speed*step,dy=s.dy*s.speed*step;
  const hit=playerContact(s.x,s.y,s.x+dx,s.y+dy,p),wall=wallContact(s.x,s.y,dx,dy,r);
  const t=Math.min(hit,wall,1);s.x+=dx*t;s.y+=dy*t;s.elapsed+=dt*1000;
  if(hit!==Infinity&&hit<=wall){onDamage(s.damage);onEffect('stone-impact',s.x,s.y,{duration:STONE_IMPACT_MS});}
  else if(wall!==Infinity||s.elapsed>=s.lifetime){onEffect('stone-impact',s.x,s.y,{duration:STONE_IMPACT_MS});}
  else live.push(s);
 }
 return live;
}
export function drawStoneShots(ctx,imgs,shots,room){
 if(!imgs.stone)return;
 for(const s of shots){
  if(s.room!==room)continue;
  ctx.save();ctx.translate(Math.round(s.x),Math.round(s.y));ctx.rotate(s.elapsed*.015);ctx.drawImage(imgs.stone,-17,-17,34,34);ctx.restore();
 }
}
