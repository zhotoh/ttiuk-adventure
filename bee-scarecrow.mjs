import {nudgeEnemy} from './combat.mjs?v=29';
import {segmentHitsPlayerBody} from './player-hitbox.mjs?v=29';

// Each atlas is 160px square per cell, left-facing artwork; indices below are zero-based.
export const BEE_HP=7, BEE_DAMAGE=2, BEE_SPEED=175, BEE_SIGHT=560, BEE_AIM_RANGE=245,
 BEE_AIM_MS=550, BEE_DASH_SPEED=680, BEE_DASH_MAX=285,
 BEE_RETREAT_SPEED=320, BEE_RETREAT_DIST=90, BEE_REST_MS=750, BEE_HOVER=14;
export const SCARECROW_HP=12, SCARECROW_RANGE=580, SCARECROW_SUMMON_MS=880,
 SCARECROW_SPAWN_AT=440, SCARECROW_COOLDOWN_MS=4000, SCARECROW_MAX_BIRDS=3;
export const BEE_CROW_STAGGER_MS=400, BEE_CROW_DYING_MS=500, BEE_CROW_CORPSE_MS=1000, BEE_CROW_FADE_MS=500;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const roomId=room=>typeof room==='string'?room:room.id;
const base=(kind,x,y,hp)=>({kind,x,y,hp,maxHp:hp,phase:'idle',elapsed:0,face:-1,flashMs:0,aim:{x:-1,y:0}});
export function createBee(x=660,y=350){
 return {...base('bee',x,y,BEE_HP),dashRemaining:0,retreatRemaining:0,playerHit:false};
}
export function createScarecrow(x=660,y=350){
 return {...base('scarecrow',x,y,SCARECROW_HP),readyMs:750,summonTarget:null,summoned:false,summonCount:0,summonAttempt:0};
}
export const beeScarecrowScale=b=>b.kind==='bee'?.68:1;
export const beeScarecrowSolid=b=>b.hp>0;
const radii=b=>b.kind==='bee'?{x:21,y:15}:{x:30,y:21};
const enter=(b,phase)=>{if(b.phase!==phase){b.phase=phase;b.elapsed=0;}};
function bounded(b,room,x,y){
 const r=radii(b);
 return {x:clamp(x,room.wall.left+r.x,room.w-room.wall.right-r.x),
  y:clamp(y,room.wall.top+r.y,room.h-room.wall.bottom-r.y)};
}
function direction(b,p){
 const dx=p.x-b.x,dy=p.y-b.y,n=Math.hypot(dx,dy);
 return n>.001?{x:dx/n,y:dy/n}:{x:b.face,y:0};
}
function setFace(b,aim){if(Math.abs(aim.x)>.02)b.face=aim.x<0?-1:1;}
function move(b,room,aim,step){
 const x=b.x,y=b.y,wantedX=x+aim.x*step,wantedY=y+aim.y*step;
 const q=bounded(b,room,wantedX,wantedY);
 b.x=q.x;b.y=q.y;
 return {x,y,moved:Math.hypot(q.x-x,q.y-y),wall:Math.hypot(q.x-wantedX,q.y-wantedY)>.01};
}
// The stretched dash sprite has a low, horizontal body.  Three swept contact
// circles follow that body (not the wings) through the pig's anatomical hitbox.
export function beeDashHitsPlayer(x0,y0,x1,y1,p){
 return [-20,0,20].some(offset=>segmentHitsPlayerBody(p,x0+offset,y0-34,x1+offset,y1-34,12));
}
function beginBeeDash(b){
 b.playerHit=false;enter(b,'dash');
}
function beginBeeRetreat(b){b.retreatRemaining=BEE_RETREAT_DIST;enter(b,'retreat');}
function advanceBee(b,room,p,dt,onDamage,onEffect){
 if(b.phase==='aim'){
  if(b.elapsed>=BEE_AIM_MS)beginBeeDash(b);
  return;
 }
 if(b.phase==='dash'){
  const step=Math.min(b.dashRemaining,BEE_DASH_SPEED*dt);
  const m=move(b,room,b.aim,step);b.dashRemaining=Math.max(0,b.dashRemaining-m.moved);
  if(!b.playerHit&&beeDashHitsPlayer(m.x,m.y,b.x,b.y,p)){
   b.playerHit=true;onDamage(BEE_DAMAGE);
   onEffect('bee-impact',p.x,p.y-48,{duration:300});
   beginBeeRetreat(b);return;
  }
  if(m.wall){
   onEffect('bee-impact',b.x,b.y-30,{duration:300});
   beginBeeRetreat(b);return;
  }
  if(b.dashRemaining<=.01)beginBeeRetreat(b);
  return;
 }
 if(b.phase==='retreat'){
  const step=Math.min(b.retreatRemaining,BEE_RETREAT_SPEED*dt);
  const m=move(b,room,{x:-b.aim.x,y:-b.aim.y},step);
  b.retreatRemaining=Math.max(0,b.retreatRemaining-m.moved);
  if(m.wall||b.retreatRemaining<=.01)enter(b,'rest');
  return;
 }
 if(b.phase==='rest'){
  if(b.elapsed>=BEE_REST_MS)enter(b,'idle');
  return;
 }
 const dist=Math.hypot(p.x-b.x,p.y-b.y);
 if(dist>BEE_SIGHT){enter(b,'idle');return;}
 b.aim=direction(b,p);setFace(b,b.aim);
 if(dist<=BEE_AIM_RANGE){
  b.dashRemaining=Math.min(BEE_DASH_MAX,Math.max(90,dist+40));
  enter(b,'aim');return;
 }
 enter(b,'approach');
 move(b,room,b.aim,Math.min(BEE_SPEED*dt,Math.max(0,dist-BEE_AIM_RANGE)));
}
function ownedLivingBirds(b,allies){
 return (allies||[]).filter(e=>{
  const a=e?.b??e;
  return a?.kind==='sparrow'&&a.hp>0&&a.summoner===b;
 }).length;
}
function startSummon(b,room,p){
 // Rotate spawn locations around the fixed scarecrow while keeping all targets on the floor.
 const angle=b.summonAttempt++*2.399963;
 b.summonTarget=bounded(b,room,b.x+Math.cos(angle)*112,b.y+Math.sin(angle)*78);
 b.summoned=false;
 b.readyMs=SCARECROW_COOLDOWN_MS;setFace(b,direction(b,p));enter(b,'cast');
}
function advanceScarecrow(b,room,p,onSummon,allies){
 if(b.phase==='cast'){
  if(!b.summoned&&b.elapsed>=SCARECROW_SPAWN_AT){
   // Recheck cap at the actual cast frame, not merely on cast start.
   b.summoned=true;
   if(ownedLivingBirds(b,allies)<SCARECROW_MAX_BIRDS&&b.summonTarget){
    const {x,y}=b.summonTarget;
    if(onSummon(x,y,b)!==false)b.summonCount++;
   }
  }
  if(b.elapsed>=SCARECROW_SUMMON_MS){b.summonTarget=null;enter(b,'idle');}
  return;
 }
 if(b.readyMs<=0&&Math.hypot(p.x-b.x,p.y-b.y)<=SCARECROW_RANGE&&ownedLivingBirds(b,allies)<SCARECROW_MAX_BIRDS){
  startSummon(b,room,p);
 }else enter(b,'idle');
}
// onSummon(x,y,owner) may return false if the room-wide cap prevents spawning.
// Caller attaches owner to summoned sparrow's .summoner and adds it to allies.
export function advanceBeeScarecrow(b,room,p,dt,onDamage=()=>{},onEffect=()=>{},onSummon=()=>false,allies=[]){
 dt=Math.max(0,dt);const ms=dt*1000;
 b.elapsed+=ms;b.flashMs=Math.max(0,b.flashMs-ms);
 if(b.phase==='dead'){b.elapsed=Math.min(b.elapsed,BEE_CROW_CORPSE_MS+BEE_CROW_FADE_MS);return;}
 if(b.phase==='dying'){
  if(b.elapsed>=BEE_CROW_DYING_MS){
   const extra=b.elapsed-BEE_CROW_DYING_MS;enter(b,'dead');b.elapsed=Math.min(extra,BEE_CROW_CORPSE_MS+BEE_CROW_FADE_MS);
  }
  return;
 }
 if(b.kind==='scarecrow')b.readyMs=Math.max(0,b.readyMs-ms);
 if(b.phase==='hit'){
  if(b.elapsed>=BEE_CROW_STAGGER_MS)enter(b,b.kind==='bee'?'rest':'idle');
  return;
 }
 if(b.kind==='bee')advanceBee(b,room,p,dt,onDamage,onEffect);
 else if(b.kind==='scarecrow')advanceScarecrow(b,room,p,onSummon,allies);
}
export function receiveBeeScarecrowStrike(b,room,fx,damage){
 if(b.hp<=0||b.phase==='dying'||b.phase==='dead')return 0;
 const dealt=Math.min(b.hp,Math.max(0,damage));if(!dealt)return 0;
 b.hp-=dealt;b.flashMs=250;
 // The scarecrow stays planted even when hit, unlike mobile monsters.
 if(b.kind==='bee'){const r=radii(b);nudgeEnemy(b,room,fx.aim,r.x,r.y,fx.stage===3?12:6);}
 if(b.hp<=0){b.summonTarget=null;enter(b,'dying');}
 else if(fx.stage===3){b.summonTarget=null;b.phase='hit';b.elapsed=0;}
 return dealt;
}
export function beeScarecrowFrame(b){
 if(b.phase==='dead')return 19;
 if(b.phase==='dying')return 15+Math.min(4,Math.floor(b.elapsed/100));
 if(b.phase==='hit')return 10+Math.min(4,Math.floor(b.elapsed/80));
 if(b.phase==='cast')return 5+Math.min(4,Math.floor(b.elapsed/(SCARECROW_SUMMON_MS/5)));
 if(b.phase==='aim')return [5,6,7][Math.min(2,Math.floor(b.elapsed/(BEE_AIM_MS/3)))];
 if(b.phase==='dash')return 8;
 if(b.phase==='retreat')return 9;
 if(b.kind==='bee')return [0,1,2,1,3,4][Math.floor(b.elapsed/80)%6];
 return Math.floor(b.elapsed/200)%5;
}
export const beeScarecrowOpacity=b=>b.phase==='dead'?clamp(1-(b.elapsed-BEE_CROW_CORPSE_MS)/BEE_CROW_FADE_MS,0,1):1;
function cell(ctx,img,i,cols,x,y,w,h){
 if(img)ctx.drawImage(img,(i%cols)*160,Math.floor(i/cols)*160,160,160,x,y,w,h);
}
function frameOf(t,duration,count){return clamp(Math.floor(t/duration*count),0,count-1);}
function hovering(b){
 if(b.kind!=='bee'||b.phase==='dead')return 0;
 if(b.phase==='dying')return BEE_HOVER*(1-clamp(b.elapsed/BEE_CROW_DYING_MS,0,1));
 return BEE_HOVER + 2*Math.sin(b.elapsed/120);
}
// Ground pass: render before y-sorted characters so the summoning circle lies
// beneath all sprites, even when spawned behind the scarecrow or another enemy.
export function drawBeeScarecrowGround(ctx,imgs,b){
 if(b.kind==='scarecrow'&&b.phase==='cast'&&b.summonTarget){
  const {x,y}=b.summonTarget;
  cell(ctx,imgs.scarecrowfx,frameOf(b.elapsed,SCARECROW_SUMMON_MS,8),4,x-70,y-70,140,140);
 }
}
// Inline telegraphs disappear immediately if the corresponding move is interrupted.
export function drawBeeScarecrow(ctx,imgs,b){
 const opacity=beeScarecrowOpacity(b);if(opacity<=0)return;
 const size=144*beeScarecrowScale(b),alt=hovering(b),i=beeScarecrowFrame(b);
 if(b.kind==='bee'&&b.phase==='aim'){
  const {x,y}=b.aim;
  ctx.save();ctx.translate(b.x+x*66,b.y-alt-size*.45+y*66);ctx.rotate(Math.atan2(y,x)-Math.PI);
  cell(ctx,imgs.beefx,frameOf(b.elapsed,BEE_AIM_MS,3),3,-36,-36,72,72);ctx.restore();
 }
 if(b.kind==='bee'&&b.phase==='dash'){
  const {x,y}=b.aim;
  ctx.save();ctx.translate(b.x-x*64,b.y-alt-size*.42-y*64);ctx.rotate(Math.atan2(y,x)-Math.PI);
  cell(ctx,imgs.beefx,3+(Math.floor(b.elapsed/45)%3),3,-75,-75,150,150);ctx.restore();
 }
 ctx.save();ctx.globalAlpha=opacity;ctx.translate(Math.round(b.x),Math.round(b.y-alt));ctx.scale(-b.face,1);
 cell(ctx,imgs[b.kind],i,5,-size/2,-size*150/160,size,size);
 if(b.flashMs>0&&b.hp>0&&b.phase!=='hit'&&imgs[b.kind+'-hurt']){
  ctx.globalAlpha=.58*Math.min(1,b.flashMs/180);
  cell(ctx,imgs[b.kind+'-hurt'],i,5,-size/2,-size*150/160,size,size);
 }
 ctx.restore();
}
export function drawBeeScarecrowEffects(ctx,imgs,effects,room){
 for(const fx of effects){
  if(fx.kind!=='bee-impact'||fx.room!==roomId(room)||fx.elapsed>=fx.duration)continue;
  const size=108;
  cell(ctx,imgs.beefx,6+frameOf(fx.elapsed,fx.duration,3),3,fx.x-size/2,fx.y-size/2,size,size);
 }
}
