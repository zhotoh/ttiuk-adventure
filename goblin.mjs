import {sectorHitsPlayer} from './player-hit-shapes.mjs?v=29';
import {nudgeEnemy} from './combat.mjs?v=26';
// Goblin art: two idle, three run, five club swing, five hit, five death frames.
export const GOBLIN_HP=12,GOBLIN_DAMAGE=2,GOBLIN_SPEED=196*.9,GOBLIN_SIGHT=540,GOBLIN_CONTACT=60,GOBLIN_SIZE=.9;
export const GOBLIN_ATTACK_FRAME_MS=120,GOBLIN_SWING_MS=240,GOBLIN_RECOVERY_MS=500;
export const GOBLIN_CORPSE_HOLD_MS=1000,GOBLIN_FADE_MS=500;
export function goblinDeathOpacity(g){return g.phase==='dead'?Math.max(0,Math.min(1,1-(g.elapsed-GOBLIN_CORPSE_HOLD_MS)/GOBLIN_FADE_MS)):1;}
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function createGoblin(x=660,y=350){
 return {x,y,hp:GOBLIN_HP,maxHp:GOBLIN_HP,phase:'idle',elapsed:0,face:-1,aim:{x:-1,y:0},flashMs:0,swung:false,hitResolved:false};
}
const gap=(g,p)=>Math.hypot(g.x-p.x,(g.y-p.y)*1.25);
function aimAt(g,p){
 const dx=p.x-g.x,dy=p.y-g.y,n=Math.hypot(dx,dy);
 if(n>1){g.aim={x:dx/n,y:dy/n};if(Math.abs(dx)>1)g.face=dx>0?1:-1;}
}
function clampPoint(x,y,room){
 return {x:clamp(x,room.wall.left+26*GOBLIN_SIZE,room.w-room.wall.right-26*GOBLIN_SIZE),y:clamp(y,room.wall.top+18*GOBLIN_SIZE,room.h-room.wall.bottom-18*GOBLIN_SIZE)};
}
function startAttack(g,p){aimAt(g,p);g.phase='attack';g.elapsed=0;g.swung=false;g.hitResolved=false;}
function strikeInRange(g,p){
 return sectorHitsPlayer(p,g.x,g.y-63*GOBLIN_SIZE,g.aim.x,g.aim.y,78,.35);
}
export function advanceGoblin(g,room,p,dt,onDamage=()=>{},onSwing=()=>{}){
 if(g.phase==='dead'){g.elapsed=Math.min(g.elapsed+dt*1000,GOBLIN_CORPSE_HOLD_MS+GOBLIN_FADE_MS);return;}
 const ms=dt*1000;g.elapsed+=ms;g.flashMs=Math.max(0,g.flashMs-ms);
 if(g.phase==='dying'){
  if(g.elapsed>=500){g.phase='dead';g.elapsed=0;}
  return;
 }
 if(g.phase==='idle'||g.phase==='run'){
  const weighted=gap(g,p);
  if(weighted<=GOBLIN_CONTACT){startAttack(g,p);return;}
  if(weighted>GOBLIN_SIGHT&&g.phase==='idle')return;
  if(g.phase!=='run'){g.phase='run';g.elapsed=0;}
  aimAt(g,p);
  const n=Math.hypot(p.x-g.x,p.y-g.y),dist=Math.min(GOBLIN_SPEED*dt,Math.max(0,n*(1-(GOBLIN_CONTACT-2)/weighted)));
  const q=clampPoint(g.x+g.aim.x*dist,g.y+g.aim.y*dist,room);g.x=q.x;g.y=q.y;
  if(gap(g,p)<=GOBLIN_CONTACT)startAttack(g,p);
 }else if(g.phase==='attack'){
  // The 3rd of 6 swing-effect frames coincides with body frame 9.
  if(!g.swung&&g.elapsed>=280){
   g.swung=true;onSwing(g.x+g.aim.x*48,g.y-63*GOBLIN_SIZE+g.aim.y*48,{...g.aim});
  }
  if(!g.hitResolved&&g.elapsed>=3*GOBLIN_ATTACK_FRAME_MS){
   g.hitResolved=true;if(strikeInRange(g,p))onDamage(GOBLIN_DAMAGE);
  }
  if(g.elapsed>=5*GOBLIN_ATTACK_FRAME_MS){g.phase='recover';g.elapsed=0;}
 }else if(g.phase==='recover'){
  if(g.elapsed>=GOBLIN_RECOVERY_MS){if(gap(g,p)<=GOBLIN_CONTACT)startAttack(g,p);else {g.phase='run';g.elapsed=0;}}
 }else if(g.phase==='hit'){
  const t=clamp(g.elapsed/400,0,1),ease=1-(1-t)**2;
  g.x=g.hitFrom.x+(g.hitTo.x-g.hitFrom.x)*ease;g.y=g.hitFrom.y+(g.hitTo.y-g.hitFrom.y)*ease;
  if(t>=1){g.phase='idle';g.elapsed=0;}
 }
}
export function receiveGoblinStrike(g,room,fx,damage){
 if(g.phase==='dead'||g.phase==='dying'||g.hp<=0)return 0;
 const dealt=Math.min(g.hp,Math.max(0,damage));if(!dealt)return 0;
 g.hp-=dealt;g.flashMs=250;
 if(fx.stage!==3||g.hp<=0)nudgeEnemy(g,room,fx.aim,26*GOBLIN_SIZE,18*GOBLIN_SIZE);
 if(g.hp<=0){g.phase='dying';g.elapsed=0;return dealt;}
 if(fx.stage===3){
  g.hitFrom={x:g.x,y:g.y};g.hitTo=clampPoint(g.x+fx.aim.x*12,g.y+fx.aim.y*12,room);
  g.phase='hit';g.elapsed=0;
 }
 return dealt;
}
export function goblinFrame(g){
 if(g.phase==='dead')return 19;
 if(g.phase==='dying')return 15+Math.min(4,Math.floor(g.elapsed/100));
 if(g.phase==='hit')return 10+Math.min(4,Math.floor(g.elapsed/80));
 if(g.phase==='attack')return 5+Math.min(4,Math.floor(g.elapsed/GOBLIN_ATTACK_FRAME_MS));
 if(g.phase==='run')return [2,3,4,3][Math.floor(g.elapsed/85)%4];
 return Math.floor(g.elapsed/180)%2;
}
// Separate club, pivot aligned to the actual raised or extended hand per body frame.
const HANDS=[
 [-24,-38,-.28],[-24,-38,-.28],[-24,-40,-.46],[-25,-39,-.12],[-23,-42,-.43],
 [-24,-38,-.28],[43,-95,.58],[30,-116,.19],[-44,-36,-1.72],[-27,-38,-.42],
 [-24,-38,-.24],[-24,-39,-.32],[-24,-40,-.43],[-24,-39,-.3],[-24,-38,-.28],
];
export function goblinClubPose(g){
 const i=goblinFrame(g);
 if(i>=15)return {x:34*GOBLIN_SIZE,y:-7*GOBLIN_SIZE,angle:Math.PI/2};
 const h=HANDS[i];let angle=h[2];
 if(g.phase==='attack'&&i===7){
  const t=clamp((g.elapsed-2*GOBLIN_ATTACK_FRAME_MS)/GOBLIN_ATTACK_FRAME_MS,0,1);
  angle=.19-1.91*t*t;
 }else if(g.phase==='attack'&&i===8)angle=-1.72;
 return {x:h[0]*GOBLIN_SIZE,y:h[1]*GOBLIN_SIZE,angle};
}
function cell(ctx,img,i,cols,size,x,y,w,h){
 ctx.drawImage(img,(i%cols)*size,Math.floor(i/cols)*size,size,size,x,y,w,h);
}
export function drawGoblin(ctx,imgs,g){
 const opacity=goblinDeathOpacity(g);if(opacity<=0)return;
 const i=goblinFrame(g);
 ctx.save();ctx.globalAlpha=opacity;ctx.translate(Math.round(g.x),Math.round(g.y));ctx.scale(-g.face*GOBLIN_SIZE,GOBLIN_SIZE);
 cell(ctx,imgs.goblin,i,5,160,-72,-135,144,144);
 if(g.flashMs>0&&g.phase!=='hit'&&g.phase!=='dying'&&g.phase!=='dead'){
  ctx.globalAlpha=.58*Math.min(1,g.flashMs/180);cell(ctx,imgs['goblin-hurt'],i,5,160,-72,-135,144,144);ctx.globalAlpha=1;
 }
 ctx.restore();
}
export function drawGoblinSwings(ctx,imgs,effects,room){
 for(const fx of effects){
  if(fx.kind!=='goblin-swing'||fx.room!==room||fx.elapsed>=fx.duration)continue;
  const i=Math.min(5,Math.floor(fx.elapsed/GOBLIN_SWING_MS*6));
  ctx.save();ctx.translate(Math.round(fx.x),Math.round(fx.y));ctx.rotate(Math.atan2(fx.aim.y,fx.aim.x)-Math.PI);
  cell(ctx,imgs['club-fx'],i,6,128,-48,-48,96,96);ctx.restore();
 }
}
