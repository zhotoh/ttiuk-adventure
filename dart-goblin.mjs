import {nudgeEnemy} from './combat.mjs?v=26';
import {goblinDeathOpacity,GOBLIN_CORPSE_HOLD_MS,GOBLIN_FADE_MS} from './goblin.mjs?v=26';
export const DART_GOBLIN_HP=9,DART_DAMAGE=2,DART_SPEED=450,DART_LIFETIME_MS=2200*1.4;
export const DART_GOBLIN_SIZE=.8,DART_SIZE=1.4;
export const DART_GOBLIN_SPEED=145,DART_SIGHT=560*1.4,DART_NEAR=160,DART_FAR=340*1.4;
export const DART_ATTACK_FRAME_MS=120,DART_RECOVERY_MS=1250;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function createDartGoblin(x=660,y=350){
 return {x,y,hp:DART_GOBLIN_HP,maxHp:DART_GOBLIN_HP,phase:'idle',elapsed:0,face:-1,flashMs:0,fired:false,readyMs:650};
}
const distance=(g,p)=>Math.hypot(g.x-p.x,g.y-p.y);
function facePlayer(g,p){if(Math.abs(p.x-g.x)>1)g.face=p.x>g.x?1:-1;}
function startAttack(g,p){facePlayer(g,p);g.phase='attack';g.elapsed=0;g.fired=false;}
export function createDart(g,p,room){
 const x=g.x+g.face*26*DART_GOBLIN_SIZE,y=g.y-61*DART_GOBLIN_SIZE,dx=p.x-x,dy=p.y-58-y,n=Math.hypot(dx,dy)||1;
 return {kind:'dart',room,x,y,dx:dx/n,dy:dy/n,elapsed:0,speed:DART_SPEED,lifetime:DART_LIFETIME_MS,damage:DART_DAMAGE};
}
function move(g,p,room,dt,away){
 const dx=p.x-g.x,dy=p.y-g.y,n=Math.hypot(dx,dy)||1,dir=away?-1:1,step=DART_GOBLIN_SPEED*dt;
 const ox=g.x,oy=g.y;
 g.x=clamp(g.x+dir*dx/n*step,room.wall.left+26*DART_GOBLIN_SIZE,room.w-room.wall.right-26*DART_GOBLIN_SIZE);
 g.y=clamp(g.y+dir*dy/n*step,room.wall.top+18*DART_GOBLIN_SIZE,room.h-room.wall.bottom-18*DART_GOBLIN_SIZE);
 return Math.hypot(g.x-ox,g.y-oy)>step*.05;
}
export function advanceDartGoblin(g,room,p,dt,fire=()=>{}){
 const ms=dt*1000;g.elapsed+=ms;g.flashMs=Math.max(0,g.flashMs-ms);
 if(g.phase==='dead'){g.elapsed=Math.min(g.elapsed,GOBLIN_CORPSE_HOLD_MS+GOBLIN_FADE_MS);return;}
 if(g.phase==='dying'){if(g.elapsed>=500){g.phase='dead';g.elapsed=0;}return;}
 g.readyMs=Math.max(0,g.readyMs-ms);
 if(g.phase==='attack'){
  if(!g.fired)facePlayer(g,p);
  if(!g.fired&&g.elapsed>=3*DART_ATTACK_FRAME_MS){g.fired=true;fire(createDart(g,p,room.id));}
  if(g.elapsed>=5*DART_ATTACK_FRAME_MS){g.phase='idle';g.elapsed=0;g.readyMs=DART_RECOVERY_MS;}
  return;
 }
 if(g.phase==='hit'){if(g.elapsed>=400){g.phase='idle';g.elapsed=0;}return;}
 const d=distance(g,p);facePlayer(g,p);
 if(d>DART_SIGHT){g.phase='idle';return;}
 if(d<DART_NEAR){
  const moved=move(g,p,room,dt,true);
  if(!moved&&g.readyMs<=0){startAttack(g,p);return;}
  if(g.phase!=='run'){g.phase='run';g.elapsed=0;}
 }else if(d>DART_FAR){
  move(g,p,room,dt,false);if(g.phase!=='run'){g.phase='run';g.elapsed=0;}
 }else if(g.readyMs<=0)startAttack(g,p);
 else if(g.phase!=='idle'){g.phase='idle';g.elapsed=0;}
}
export function receiveDartGoblinStrike(g,fx,damage,room=null){
 if(g.hp<=0)return 0;const dealt=Math.min(g.hp,Math.max(0,damage));if(!dealt)return 0;
 g.hp-=dealt;g.flashMs=250;nudgeEnemy(g,room,fx.aim,26*DART_GOBLIN_SIZE,18*DART_GOBLIN_SIZE,fx.stage===3?12:6);
 if(g.hp<=0){g.phase='dying';g.elapsed=0;}
 else if(fx.stage===3){g.phase='hit';g.elapsed=0;}
 return dealt;
}
export function dartGoblinFrame(g){
 if(g.phase==='dead')return 19;
 if(g.phase==='dying')return 15+Math.min(4,Math.floor(g.elapsed/100));
 if(g.phase==='hit')return 10+Math.min(4,Math.floor(g.elapsed/80));
 if(g.phase==='attack')return 5+Math.min(4,Math.floor(g.elapsed/DART_ATTACK_FRAME_MS));
 if(g.phase==='run')return [2,3,4,3][Math.floor(g.elapsed/100)%4];
 return Math.floor(g.elapsed/180)%2;
}
const cell=(ctx,img,i,x,y,w,h)=>ctx.drawImage(img,(i%5)*160,Math.floor(i/5)*160,160,160,x,y,w,h);
export function drawDartGoblin(ctx,imgs,g){
 const opacity=goblinDeathOpacity(g);if(opacity<=0)return;
 const i=dartGoblinFrame(g);ctx.save();ctx.globalAlpha=opacity;
 ctx.translate(Math.round(g.x),Math.round(g.y));ctx.scale(-g.face*DART_GOBLIN_SIZE,DART_GOBLIN_SIZE);
 cell(ctx,imgs['dart-goblin'],i,-72,-135,144,144);
 if(g.flashMs>0&&g.phase!=='hit'&&g.hp>0){ctx.globalAlpha=.58*Math.min(1,g.flashMs/180);cell(ctx,imgs['dart-goblin-hurt'],i,-72,-135,144,144);}
 ctx.restore();
}
export function drawDartShots(ctx,imgs,shots,room){
 for(const s of shots){
  if(s.room!==room||s.kind!=='dart')continue;
  ctx.save();ctx.translate(Math.round(s.x),Math.round(s.y));ctx.rotate(Math.atan2(s.dy,s.dx)-Math.PI);
  ctx.drawImage(imgs.dart,-22*DART_SIZE,-6*DART_SIZE,44*DART_SIZE,12*DART_SIZE);ctx.restore();
 }
}
