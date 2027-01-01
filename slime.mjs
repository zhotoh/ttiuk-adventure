import {nudgeEnemy} from './combat.mjs?v=26';
// Hop and bite use the supplied 6+6 sprite frames, preserving their baseline.
export const SLIME_MAX_HP=7, SLIME_DAMAGE=1, SLIME_TOUCH=53, SLIME_JUMP_MS=650, SLIME_JUMP_DISTANCE=82*.4;
export const SLIME_ATTACK_FRAME_MS=90, SLIME_HIT_MS=400, SLIME_RECOVERY_MS=300, SLIME_LANDING_PAUSE_MS=700, SLIME_CONTACT_WAIT_MS=700;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const PLAYER_RADIUS=13,SLIME_RADIUS=27;
export function createSlime(x=660,y=360){
 return {x,y,hp:SLIME_MAX_HP,maxHp:SLIME_MAX_HP,phase:'idle',elapsed:0,face:-1,flashMs:0,attackResolved:false};
}
const distance=(s,p)=>Math.hypot(s.x-p.x,(s.y-p.y)*1.35);
const isTouching=(s,p)=>distance(s,p)<=SLIME_TOUCH;
function facePlayer(s,p){if(Math.abs(p.x-s.x)>1)s.face=p.x>s.x?1:-1;}
function clampPosition(x,y,room){
 return {x:clamp(x,room.wall.left+SLIME_RADIUS,room.w-room.wall.right-SLIME_RADIUS),
         y:clamp(y,room.wall.top+SLIME_RADIUS,room.h-room.wall.bottom-SLIME_RADIUS)};
}
function beginContactWait(s,p){facePlayer(s,p);s.phase='windup';s.elapsed=0;}
function startAttack(s,p){
 facePlayer(s,p);s.phase='attack';s.elapsed=0;s.attackResolved=false;
}
function startHop(s,room,p){
 facePlayer(s,p);
 const dx=p.x-s.x,dy=p.y-s.y,n=Math.hypot(dx,dy),touch=distance(s,p);
 const d=Math.min(SLIME_JUMP_DISTANCE,Math.max(0,touch?n*(1-(SLIME_TOUCH-5)/touch):0));
 s.from={x:s.x,y:s.y};s.to=clampPosition(s.x+(n?dx/n*d:0),s.y+(n?dy/n*d:0),room);
 s.phase='hop';s.elapsed=0;s.tookOff=false;
}
export function advanceSlime(s,room,p,dt,onDamage=()=>{},onEffect=()=>{}){
 if(s.phase==='dead')return;
 const ms=dt*1000;s.flashMs=Math.max(0,s.flashMs-ms);s.elapsed+=ms;
 switch(s.phase){
  case 'idle':
   if(isTouching(s,p))beginContactWait(s,p);
   else if(s.elapsed>=SLIME_LANDING_PAUSE_MS)startHop(s,room,p);
   break;
  case 'hop': {
   // Compress on the ground, move during takeoff/airborne/landing frames.
   if(!s.tookOff&&s.elapsed>=SLIME_JUMP_MS/3){
    s.tookOff=true;onEffect('slime-hop',s.x,s.y);
   }
   const t=clamp((s.elapsed-SLIME_JUMP_MS/3)/(SLIME_JUMP_MS*.5),0,1);
   s.x=s.from.x+(s.to.x-s.from.x)*t;s.y=s.from.y+(s.to.y-s.from.y)*t;
   if(s.elapsed>=SLIME_JUMP_MS){
    if(isTouching(s,p))beginContactWait(s,p);else {s.phase='idle';s.elapsed=0;}
   }
   break;
  }
  case 'windup':
   if(!isTouching(s,p)){s.phase='idle';s.elapsed=0;}
   else {facePlayer(s,p);if(s.elapsed>=SLIME_CONTACT_WAIT_MS)startAttack(s,p);}
   break;
  case 'attack':
   // A single impact on frame 4; a player who steps away before it lands is safe.
   if(!s.attackResolved&&s.elapsed>=3*SLIME_ATTACK_FRAME_MS){
    s.attackResolved=true;
    if(isTouching(s,p))onDamage(SLIME_DAMAGE);
   }
   if(s.elapsed>=6*SLIME_ATTACK_FRAME_MS){s.phase='recover';s.elapsed=0;}
   break;
  case 'recover':
   if(s.elapsed>=SLIME_RECOVERY_MS){
    if(isTouching(s,p))beginContactWait(s,p);else startHop(s,room,p);
   }
   break;
  case 'hit': {
   const t=clamp(s.elapsed/SLIME_HIT_MS,0,1),ease=1-(1-t)**2;
   s.x=s.hitFrom.x+(s.hitTo.x-s.hitFrom.x)*ease;s.y=s.hitFrom.y+(s.hitTo.y-s.hitFrom.y)*ease;
   if(t>=1){s.phase='idle';s.elapsed=0;}
   break;
  }
 }
}
export function receiveSlimeStrike(s,room,fx,damage){
 if(s.phase==='dead')return 0;
 const dealt=Math.min(s.hp,Math.max(0,damage));if(!dealt)return 0;
 s.hp-=dealt;s.flashMs=SLIME_HIT_MS;
 if(fx.stage!==3||s.hp<=0)nudgeEnemy(s,room,fx.aim,SLIME_RADIUS,SLIME_RADIUS);
 if(s.hp<=0){s.phase='dead';s.elapsed=0;return dealt;}
 if(fx.stage===3){
  s.hitFrom={x:s.x,y:s.y};s.hitTo=clampPosition(s.x+fx.aim.x*10,s.y+fx.aim.y*10,room);
  s.phase='hit';s.elapsed=0;
 }
 return dealt;
}
export function slimeFrame(s){
 if(s.phase==='hop')return Math.min(5,Math.floor(s.elapsed/SLIME_JUMP_MS*6));
 if(s.phase==='attack')return 6+Math.min(5,Math.floor(s.elapsed/SLIME_ATTACK_FRAME_MS));
 return 0;
}
const cell=(ctx,img,i,cols,size,x,y,w,h)=>ctx.drawImage(img,(i%cols)*size,Math.floor(i/cols)*size,size,size,x,y,w,h);
export function drawSlime(ctx,imgs,s){
 if(s.phase==='dead')return;
 ctx.save();ctx.translate(Math.round(s.x),Math.round(s.y));ctx.scale(-s.face,1);
 if(s.phase==='hit'){
  cell(ctx,imgs['slime-hit'],Math.min(3,Math.floor(s.elapsed/100)),4,128,-56,-107,112,112);
 }else{
  const i=slimeFrame(s);cell(ctx,imgs.slime,i,6,128,-56,-107,112,112);
  if(s.flashMs>0){ctx.globalAlpha=.58*Math.min(1,s.flashMs/140);cell(ctx,imgs['slime-hurt'],i,6,128,-56,-107,112,112);}
 }
 ctx.restore();
}
export function spawnEnemyEffect(room,kind,x,y){
 return {room,kind,x,y,elapsed:0,duration:kind==='slime-hop'?150:kind==='poison-splash'?250:500};
}
export function advanceEnemyEffects(effects,dt){
 for(const fx of effects)fx.elapsed+=dt*1000;
 return effects.filter(fx=>fx.elapsed<fx.duration);
}
export function drawEnemyEffects(ctx,imgs,effects,room){
 for(const fx of effects){
  if(!['boar-death','mushroom-death','poison-splash','slime-hop','slime-death'].includes(fx.kind)||fx.room!==room||fx.elapsed>=fx.duration)continue;
  const n=fx.kind==='boar-death'?8:fx.kind==='mushroom-death'?4:fx.kind==='poison-splash'?5:6,i=Math.min(n-1,Math.floor(fx.elapsed/fx.duration*n));
  const x=Math.round(fx.x),y=Math.round(fx.y);
  if(fx.kind==='boar-death')cell(ctx,imgs['boar-death'],i,4,160,x-100,y-175,200,200);
  else if(fx.kind==='mushroom-death')cell(ctx,imgs.mushroom,12+i,4,128,x-60,y-111,120,120);
  else if(fx.kind==='poison-splash')cell(ctx,imgs['poison-fx'],5+i,5,128,x-45,y-67,90,90);
  else if(fx.kind==='slime-hop')cell(ctx,imgs['slime-fx'],i,6,128,x-42,y-68,84,84);
  else cell(ctx,imgs['slime-fx'],i+6,6,128,x-60,y-98,120,120);
 }
}
