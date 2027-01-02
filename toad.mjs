import {nudgeEnemy} from './combat.mjs?v=29';
import {playerBodyContact} from './player-hitbox.mjs?v=29';

// User-provided 5x4 body sheet: resting/hop, tongue attack, hit, death.
// User-provided 4x2 effects: tongue extension, standalone head/shaft, impact.
export const TOAD_HP=12, TOAD_DAMAGE=2, TOAD_SIGHT=565, TOAD_RANGE=315,
 TOAD_AIM_MS=500, TOAD_EXTEND_SPEED=1050, TOAD_TONGUE_LENGTH=330,
 TOAD_PULL_MS=300, TOAD_PULL_DISTANCE=125, TOAD_RETRACT_MS=180,
 TOAD_HOP_MS=380, TOAD_HOP_DISTANCE=86, TOAD_HOP_REST_MS=420, TOAD_RECOVERY_MS=850,
 TOAD_STAGGER_MS=400, TOAD_DYING_MS=500, TOAD_CORPSE_MS=1000, TOAD_FADE_MS=500;
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const enter=(b,phase)=>{b.phase=phase;b.elapsed=0;};
const roomId=room=>typeof room==='string'?room:room.id;
export const toadScale=()=>.90;
const RX=30,RY=21,PLAYER_R=13;
export function createToad(x=660,y=350){
 return {kind:'toad',x,y,hp:TOAD_HP,maxHp:TOAD_HP,phase:'idle',elapsed:0,face:-1,flashMs:0,
  aim:{x:-1,y:0},tongueLength:0,tongueMax:0,latch:null,pullLeft:0,tip:null,from:null,to:null};
}
function direction(x,y,tx,ty,face=-1){
 const dx=tx-x,dy=ty-y,d=Math.hypot(dx,dy);
 return d>.001?{x:dx/d,y:dy/d}:{x:face,y:0};
}
function face(b,p){if(Math.abs(p.x-b.x)>1)b.face=p.x<b.x?-1:1;}
function bounds(room,x,y,rx=RX,ry=RY){
 return {x:clamp(x,room.wall.left+rx,room.w-room.wall.right-rx),
  y:clamp(y,room.wall.top+ry,room.h-room.wall.bottom-ry)};
}
// Tongue art is anchored to the actual mouth, not the center or feet.
export function toadMouth(b){
 // Open-mouth frame 8 has the lip near cell (35,103); raised-mouth frame
 // 9 during retraction shifts it slightly in and up. Feet are at (80,150).
 const raised=b.phase==='retract'||(b.phase==='pull'&&b.elapsed>=TOAD_PULL_MS*.5);
 return {x:b.x+b.face*(raised?32:36),y:b.y-(raised?49:38)};
}
function endLength(room,origin,dir,max){
 const left=room.wall.left,right=room.w-room.wall.right,
       top=room.wall.top-125,bottom=room.h-room.wall.bottom;
 let l=max;
 if(dir.x>1e-8)l=Math.min(l,(right-origin.x)/dir.x);
 else if(dir.x<-1e-8)l=Math.min(l,(left-origin.x)/dir.x);
 if(dir.y>1e-8)l=Math.min(l,(bottom-origin.y)/dir.y);
 else if(dir.y<-1e-8)l=Math.min(l,(top-origin.y)/dir.y);
 return Math.max(0,l);
}
function beginAttack(b,room,p){
 face(b,p);const m=toadMouth(b);
 b.aim=direction(m.x,m.y,p.x,p.y-77,b.face);
 b.tongueLength=0;b.tongueMax=endLength(room,m,b.aim,TOAD_TONGUE_LENGTH);
 b.tip=null;b.latch=null;b.pullLeft=0;enter(b,'warning');
}
function beginHop(b,room,p){
 face(b,p);const dist=Math.hypot(p.x-b.x,p.y-b.y),d=direction(b.x,b.y,p.x,p.y,b.face);
 const step=Math.min(TOAD_HOP_DISTANCE,Math.max(0,dist-TOAD_RANGE+12));
 b.from={x:b.x,y:b.y};b.to=bounds(room,b.x+d.x*step,b.y+d.y*step);
 enter(b,'hop');
}
function cancelAttack(b){b.tongueLength=0;b.tongueMax=0;b.latch=null;b.tip=null;b.pullLeft=0;b.from=null;b.to=null;}
function retract(b){
 const t=b.tip;enter(b,'retract');const m=toadMouth(b);
 if(t){b.aim=direction(m.x,m.y,t.x,t.y,b.face);b.tongueLength=Math.hypot(t.x-m.x,t.y-m.y);}
 b.tongueMax=b.tongueLength;b.latch=null;b.pullLeft=0;
}
function extend(b,room,p,dt,onDamage,onEffect){
 const m=toadMouth(b);
 b.tongueMax=Math.min(b.tongueMax,endLength(room,m,b.aim,TOAD_TONGUE_LENGTH));
 b.tongueLength=Math.min(b.tongueMax,b.tongueLength+TOAD_EXTEND_SPEED*dt);
 b.tip={x:m.x+b.aim.x*b.tongueLength,y:m.y+b.aim.y*b.tongueLength};
 // A swept contact check against actual pig head and torso, excluding feet/ears.
 const contact=playerBodyContact(p,m.x,m.y,b.tip.x,b.tip.y,6);
 if(Number.isFinite(contact)){
  b.tongueLength*=contact;
  b.tip={x:m.x+b.aim.x*b.tongueLength,y:m.y+b.aim.y*b.tongueLength};
  b.latch={x:b.tip.x-p.x,y:b.tip.y-p.y};
  b.pullLeft=TOAD_PULL_DISTANCE;
  enter(b,'pull');onDamage(TOAD_DAMAGE);
  onEffect('toad-impact',b.tip.x,b.tip.y,{duration:280});
 }else if(b.tongueLength>=b.tongueMax-.01)retract(b);
}
function pull(b,room,p,dt,onPull){
 const d=Math.hypot(p.x-b.x,p.y-b.y);
 const step=Math.min(b.pullLeft,Math.max(0,d-67),TOAD_PULL_DISTANCE*dt/(TOAD_PULL_MS/1000));
 if(step>.001){
  const v=direction(p.x,p.y,b.x,b.y,b.face),target=bounds(room,p.x+v.x*step,p.y+v.y*step,PLAYER_R,PLAYER_R);
  // Callback applies absolute foot-anchor position. Parent handles room constraints.
  onPull(target.x,target.y);
  b.pullLeft=Math.max(0,b.pullLeft-step);
 }
 // The latch follows the current player contact while the tongue draws it closer.
 b.tip={x:p.x+b.latch.x,y:p.y+b.latch.y};
 if(b.elapsed>=TOAD_PULL_MS||b.pullLeft<=.01||d<=67.01)retract(b);
}
export function advanceToad(b,room,p,dt,onDamage=()=>{},onEffect=()=>{},onPull=()=>{}){
 dt=Math.max(0,dt);const ms=dt*1000;
 b.elapsed+=ms;b.flashMs=Math.max(0,b.flashMs-ms);
 if(b.phase==='dead'){b.elapsed=Math.min(b.elapsed,TOAD_CORPSE_MS+TOAD_FADE_MS);return;}
 if(b.phase==='dying'){
  if(b.elapsed>=TOAD_DYING_MS){const extra=b.elapsed-TOAD_DYING_MS;enter(b,'dead');b.elapsed=Math.min(extra,TOAD_CORPSE_MS+TOAD_FADE_MS);}
  return;
 }
 if(b.phase==='hit'){
  if(b.elapsed>=TOAD_STAGGER_MS)enter(b,'recover');
  return;
 }
 if(b.phase==='warning'){
  if(b.elapsed>=TOAD_AIM_MS)enter(b,'extend');
  return;
 }
 if(b.phase==='extend'){extend(b,room,p,dt,onDamage,onEffect);return;}
 if(b.phase==='pull'){pull(b,room,p,dt,onPull);return;}
 if(b.phase==='retract'){
  const frac=clamp(1-b.elapsed/TOAD_RETRACT_MS,0,1),m=toadMouth(b);
  b.tongueLength=b.tongueMax*frac;b.tip={x:m.x+b.aim.x*b.tongueLength,y:m.y+b.aim.y*b.tongueLength};
  if(frac<=0){cancelAttack(b);enter(b,'recover');}
  return;
 }
 if(b.phase==='recover'){if(b.elapsed>=TOAD_RECOVERY_MS)enter(b,'idle');else return;}
 if(b.phase==='hop'){
  const f=clamp(b.elapsed/TOAD_HOP_MS,0,1),q=f*f*(3-2*f);
  b.x=b.from.x+(b.to.x-b.from.x)*q;b.y=b.from.y+(b.to.y-b.from.y)*q;
  const a=bounds(room,b.x,b.y);b.x=a.x;b.y=a.y;
  if(f>=1){b.from=null;b.to=null;enter(b,'hopRest');}
  return;
 }
 if(b.phase==='hopRest'&&b.elapsed<TOAD_HOP_REST_MS)return;
 const dist=Math.hypot(p.x-b.x,p.y-b.y);
 if(dist<=TOAD_RANGE){beginAttack(b,room,p);return;}
 if(dist<=TOAD_SIGHT){beginHop(b,room,p);return;}
 if(b.phase!=='idle')enter(b,'idle');
}
export function receiveToadStrike(b,room,fx,damage){
 if(b.hp<=0||b.phase==='dead'||b.phase==='dying')return 0;
 const dealt=Math.min(b.hp,Math.max(0,damage));if(!dealt)return 0;
 b.hp-=dealt;b.flashMs=250;
 nudgeEnemy(b,room,fx.aim,RX,RY,fx.stage===3?12:6);
 if(b.hp<=0){cancelAttack(b);enter(b,'dying');}
 else if(fx.stage===3){cancelAttack(b);enter(b,'hit');}
 return dealt;
}
export function toadFrame(b){
 if(b.phase==='dead')return 19;
 if(b.phase==='dying')return 15+Math.min(4,Math.floor(b.elapsed/100));
 if(b.phase==='hit')return 10+Math.min(4,Math.floor(b.elapsed/80));
 if(b.phase==='hop')return 1+Math.min(3,Math.floor(b.elapsed/TOAD_HOP_MS*4));
 if(b.phase==='warning')return b.elapsed<TOAD_AIM_MS*.5?5:6;
 if(b.phase==='extend')return b.elapsed<100?6:7;
 if(b.phase==='pull')return b.elapsed<TOAD_PULL_MS*.5?7:8;
 if(b.phase==='retract')return 8;
 if(b.phase==='recover')return b.elapsed<150?9:0;
 return Math.floor(b.elapsed/240)%2;
}
export const toadOpacity=b=>b.phase==='dead'?clamp(1-(b.elapsed-TOAD_CORPSE_MS)/TOAD_FADE_MS,0,1):1;
function cell(ctx,img,i,cols,x,y,w,h){
 if(img)ctx.drawImage(img,(i%cols)*160,Math.floor(i/cols)*160,160,160,x,y,w,h);
}
export function drawToad(ctx,imgs,b){
 const opacity=toadOpacity(b);if(opacity<=0)return;const size=144*toadScale(b),i=toadFrame(b);
 const alt=b.phase==='hop'?Math.sin(Math.PI*clamp(b.elapsed/TOAD_HOP_MS,0,1))*14:0;
 ctx.save();ctx.globalAlpha=opacity;ctx.translate(Math.round(b.x),Math.round(b.y-alt));ctx.scale(-b.face,1);
 cell(ctx,imgs.toad,i,5,-size/2,-size*150/160,size,size);
 if(b.flashMs>0&&b.hp>0&&b.phase!=='hit'&&imgs['toad-hurt']){
  ctx.globalAlpha=.58*Math.min(1,b.flashMs/180);cell(ctx,imgs['toad-hurt'],i,5,-size/2,-size*150/160,size,size);
 }
 ctx.restore();
}
// Frame crops are exact alpha extents in the supplied spritesheet, finalized against atlas.
const FX_BOUNDS=[[52,62,108,98],[33,63,127,97],[8,66,152,94],[17,52,144,108],[42,46,117,114],[8,60,152,100],[8,19,152,142],[29,43,132,117]];
function fxCrop(ctx,img,i,x,y,w,h){
 if(!img)return;
 const [left,top,right,bottom]=FX_BOUNDS[i];
 ctx.drawImage(img,(i%4)*160+left,Math.floor(i/4)*160+top,right-left,bottom-top,x,y,w,h);
}
// Draw after the body pass, so a tongue remains connected to the mouth and
// visibly wraps the player's contacted body point while pulling.
export function drawToadWarning(ctx,imgs,b){
 if(!['extend','pull','retract'].includes(b.phase)||!b.tip||b.tongueLength<=.01)return;
 const m=toadMouth(b),dx=b.tip.x-m.x,dy=b.tip.y-m.y,len=Math.hypot(dx,dy);
 if(len<.5)return;
 const img=imgs.toadfx;if(!img)return;
 ctx.save();ctx.translate(m.x,m.y);ctx.rotate(Math.atan2(dy,dx)-Math.PI);
 if(b.phase==='extend'&&len<115){
  const i=clamp(Math.floor(len/29),0,3);
  const h=Math.min(27,Math.max(16,len*.35));
  fxCrop(ctx,img,i,-len,-h/2,len,h);
 }else{
  const headW=Math.min(26,len),headH=22,shaftW=Math.max(0,len-headW*.18),shaftH=9;
  if(shaftW>.5)fxCrop(ctx,img,5,-shaftW,-shaftH/2,shaftW,shaftH);
  fxCrop(ctx,img,4,-len-headW*.5,-headH/2,headW,headH);
 }
 ctx.restore();
}
export function drawToadEffects(ctx,imgs,effects,room){
 for(const fx of effects){
  if(fx.kind!=='toad-impact'||fx.room!==roomId(room)||fx.elapsed>=fx.duration)continue;
  const i=fx.elapsed<fx.duration*.5?6:7;
  cell(ctx,imgs.toadfx,i,4,fx.x-43,fx.y-43,86,86);
 }
}
