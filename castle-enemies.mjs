import {nudgeEnemy} from './combat.mjs?v=29';
import {playerBodyContact} from './player-hitbox.mjs?v=29';

// All geometry is world-space, with the ground foot anchor used by other enemies.
// The flail's overhead orbit is an area attack, whereas the bolt hits the visible body.
export const FLAIL_HP=16, FLAIL_DAMAGE=2, FLAIL_SPIN_MS=5000, FLAIL_EXHAUST_MS=4000;
export const FLAIL_WINDUP_MS=650, FLAIL_SPEED=105, FLAIL_SPIN_SPEED=78;
export const FLAIL_RADIUS=112, FLAIL_RADIUS_Y=65, FLAIL_HIT_INTERVAL=1000;
export const CROSSBOW_HP=11, CROSSBOW_DAMAGE=3, CROSSBOW_WINDUP_MS=1050;
export const CROSSBOW_FIRE_MS=260, CROSSBOW_RELOAD_MS=1250, CROSSBOW_SPEED=134;
export const CROSSBOW_BOLT_SPEED=760, CROSSBOW_BOLT_LIFETIME=1400, CROSSBOW_BOLT_RADIUS=6;
export const MAX_CASTLE_HAZARDS=96;
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x)),EPS=1e-6;
const config={flail:{hp:FLAIL_HP,scale:1.06,rx:32,ry:22,cols:6,sight:640,deathStart:20,deathFrames:4},
 crossbow:{hp:CROSSBOW_HP,scale:.95,rx:27,ry:19,cols:5,sight:830,deathStart:16,deathFrames:4}};
const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const unit=(dx,dy,face=-1)=>{const n=Math.hypot(dx,dy);return n>EPS?{x:dx/n,y:dy/n}:{x:face,y:0};};
const phase=(b,s)=>{b.phase=s;b.elapsed=0;};
function create(kind,x,y){
 const hp=config[kind].hp;
 return {kind,x,y,hp,maxHp:hp,phase:'idle',elapsed:0,face:-1,flashMs:0,readyMs:450,aim:{x:-1,y:0},nextHit:200};
}
export const createFlail=(x=660,y=350)=>create('flail',x,y);
export const createCrossbow=(x=660,y=350)=>create('crossbow',x,y);
export const castleScale=b=>config[b.kind].scale;
function faceAt(b,p){if(Math.abs(p.x-b.x)>1)b.face=p.x>b.x?1:-1;}
function move(b,r,p,dt,speed,stop=0,away=false){
 const q=config[b.kind],u=unit(p.x-b.x,p.y-b.y,b.face),gap=d(b,p);
 const step=Math.min(speed*dt,Math.max(0,away?stop-gap:gap-stop));
 if(step<=0)return false;
 let ox=b.x,oy=b.y;
 b.x=clamp(b.x+u.x*step*(away?-1:1),r.wall.left+q.rx,r.w-r.wall.right-q.rx);
 b.y=clamp(b.y+u.y*step*(away?-1:1),r.wall.top+q.ry,r.h-r.wall.bottom-q.ry);
 return Math.hypot(b.x-ox,b.y-oy)>.01;
}
export function castleMuzzle(b,r){
 // Crossbow points left in the supplied atlas. Mirror only for right-facing characters.
 const s=castleScale(b);
 return{x:clamp(b.x+b.face*43*s,r.wall.left+1,r.w-r.wall.right-1),y:clamp(b.y-64*s,r.wall.top+1,r.h-r.wall.bottom-1)};
}
function wallDistance(r,x,y,dx,dy){
 if(x<r.wall.left||x>r.w-r.wall.right||y<r.wall.top||y>r.h-r.wall.bottom)return 0;
 const a=dx>EPS?(r.w-r.wall.right-x)/dx:dx<-EPS?(r.wall.left-x)/dx:Infinity;
 const b=dy>EPS?(r.h-r.wall.bottom-y)/dy:dy<-EPS?(r.wall.top-y)/dy:Infinity;
 return Math.max(0,Math.min(a,b));
}
function lockAim(b,r,p){
 faceAt(b,p);
 const m=castleMuzzle(b,r);
 b.aim=unit(p.x-m.x,p.y-62-m.y,b.face);
 b.aimLocked=true;
}
export function createCastleBolt(b,r){
 const m=castleMuzzle(b,r);
 return {kind:'crossbow-bolt',room:r.id,x:m.x,y:m.y,dx:b.aim.x,dy:b.aim.y,speed:CROSSBOW_BOLT_SPEED,
  damage:CROSSBOW_DAMAGE,elapsed:0,duration:CROSSBOW_BOLT_LIFETIME};
}
function flailInRange(b,p){
 return ((p.x-b.x)/FLAIL_RADIUS)**2+((p.y-b.y)/FLAIL_RADIUS_Y)**2<=1;
}
function advanceFlail(b,r,p,dt,onDamage,onEffect){
 if(b.phase==='windup'){
  faceAt(b,p);
  if(b.elapsed+EPS>=FLAIL_WINDUP_MS){
   phase(b,'spin');b.nextHit=200;
  }
  return;
 }
 if(b.phase==='spin'){
  // Five seconds of active rotation. The one-second contact interval gives
  // the player an escape window, rather than dealing damage every frame.
  faceAt(b,p);move(b,r,p,dt,FLAIL_SPIN_SPEED,43);
  while(b.nextHit<=Math.min(b.elapsed,FLAIL_SPIN_MS)+EPS){
   b.nextHit+=FLAIL_HIT_INTERVAL;
   if(flailInRange(b,p)){onDamage(FLAIL_DAMAGE);onEffect('flail-impact',p.x,p.y-70,{duration:300});}
  }
  if(b.elapsed+EPS>=FLAIL_SPIN_MS)phase(b,'exhausted');
  return;
 }
 if(b.phase==='exhausted'){
  if(b.elapsed+EPS>=FLAIL_EXHAUST_MS){phase(b,'idle');b.readyMs=300;}
  return;
 }
 const gap=d(b,p);
 if(gap>config.flail.sight){if(b.phase!=='idle')phase(b,'idle');return;}
 faceAt(b,p);
 if(gap<=145&&b.readyMs<=0){phase(b,'windup');return;}
 const moving=move(b,r,p,dt,FLAIL_SPEED,95);
 if(b.phase!==(moving?'run':'idle'))phase(b,moving?'run':'idle');
}
function advanceCrossbow(b,r,p,dt,onEffect,onHazard){
 if(b.phase==='aim'){
  // Aim is fixed well before release; moving out of the line avoids the bolt.
  if(!b.aimLocked)lockAim(b,r,p);
  if(b.elapsed+EPS>=CROSSBOW_WINDUP_MS){
   const bolt=createCastleBolt(b,r);onHazard(bolt);
   onEffect('crossbow-release',bolt.x,bolt.y,{aim:{...b.aim},duration:120});
   phase(b,'fire');
  }
  return;
 }
 if(b.phase==='fire'){
  if(b.elapsed+EPS>=CROSSBOW_FIRE_MS)phase(b,'reload');
  return;
 }
 if(b.phase==='reload'){
  if(b.elapsed+EPS>=CROSSBOW_RELOAD_MS){phase(b,'idle');b.readyMs=250;b.aimLocked=false;}
  return;
 }
 const q=config.crossbow,gap=d(b,p);
 if(gap>q.sight){if(b.phase!=='idle')phase(b,'idle');return;}
 faceAt(b,p);
 // Maintain distance before taking the next shot. If cornered, shoot instead of stalling.
 const moving=gap<235?move(b,r,p,dt,CROSSBOW_SPEED,235,true):gap>580?move(b,r,p,dt,CROSSBOW_SPEED,580):false;
 if(b.readyMs<=0&&gap<=660&&(!moving||gap>=235)){
  lockAim(b,r,p);b.aimRoom=r;phase(b,'aim');return;
 }
 if(b.phase!==(moving?'run':'idle'))phase(b,moving?'run':'idle');
}
export function advanceCastle(b,r,p,dt,onDamage=()=>{},onEffect=()=>{},onHazard=()=>{}){
 const ms=Math.max(0,dt*1000);b.elapsed+=ms;
 b.flashMs=Math.max(0,b.flashMs-ms);b.readyMs=Math.max(0,b.readyMs-ms);
 if(b.phase==='dead'){b.elapsed=Math.min(1500,b.elapsed);return;}
 if(b.phase==='dying'){
  const deathMS=config[b.kind].deathFrames*120;
  if(b.elapsed+EPS>=deathMS){b.elapsed=Math.max(0,b.elapsed-deathMS);b.phase='dead';}return;
 }
 if(b.phase==='hit'){
  if(b.elapsed+EPS>=400){
   // A canceled rotation must still leave the knight visibly vulnerable.
   if(b.resumeExhaust){const prior=b.resumeExhaust;b.resumeExhaust=null;phase(b,'exhausted');b.elapsed=prior.elapsed;}
   else phase(b,'idle');
   b.readyMs=Math.max(300,b.readyMs);
  }return;
 }
 if(b.kind==='flail')advanceFlail(b,r,p,dt,onDamage,onEffect);
 else advanceCrossbow(b,r,p,dt,onEffect,onHazard);
}
export function receiveCastleStrike(b,r,fx,damage){
 if(b.hp<=0)return 0;
 const dealt=Math.min(b.hp,Math.max(0,damage));if(!dealt)return 0;
 b.hp-=dealt;b.flashMs=250;
 const q=config[b.kind],stagger=fx.stage===3;
 nudgeEnemy(b,r,fx.aim,q.rx,q.ry,stagger?12:6);
 if(b.hp<=0){phase(b,'dying');b.resumeExhaust=null;b.aimLocked=false;return dealt;}
 if(stagger){
  if(b.kind==='flail'&&['spin','windup','exhausted'].includes(b.phase))
   b.resumeExhaust={elapsed:b.phase==='exhausted'?Math.min(b.elapsed,FLAIL_EXHAUST_MS):0};
  phase(b,'hit');b.readyMs=400;b.aimLocked=false;
 }
 return dealt;
}
export function advanceCastleHazards(hazards,r,p,dt,onDamage=()=>{},onEffect=()=>{}){
 const live=[];
 for(const h of hazards){
  if(h.kind!=='crossbow-bolt'||h.cancelled)continue;
  const old=h.elapsed;h.elapsed+=Math.max(0,dt*1000);
  const step=h.speed*Math.max(0,Math.min(dt,(h.duration-old)/1000));
  if(h.room!==r.id){h.x+=h.dx*step;h.y+=h.dy*step;if(h.elapsed<h.duration)live.push(h);continue;}
  const dx=h.dx*step,dy=h.dy*step;
  const contact=playerBodyContact(p,h.x,h.y,h.x+dx,h.y+dy,CROSSBOW_BOLT_RADIUS),wall=step>EPS?wallDistance(r,h.x,h.y,h.dx,h.dy)/step:Infinity;
  const t=clamp(Math.min(1,wall,contact),0,1);h.x+=dx*t;h.y+=dy*t;
  if(contact<=1&&contact<=wall){onDamage(h.damage);onEffect('crossbow-impact',h.x,h.y,{duration:280});}
  else if(wall<=1||h.elapsed+EPS>=h.duration){onEffect('crossbow-impact',h.x,h.y,{duration:280});}
  else live.push(h);
 }
 return live.slice(0,MAX_CASTLE_HAZARDS);
}
export function castleFrame(b){
 const q=config[b.kind],t=b.elapsed;
 if(b.phase==='dead')return q.deathStart+q.deathFrames-1;
 if(b.phase==='dying')return q.deathStart+Math.min(q.deathFrames-1,Math.floor(t/120));
 if(b.kind==='flail'){
  if(b.phase==='windup')return 4+Math.min(1,Math.floor(t/(FLAIL_WINDUP_MS/2)));
  if(b.phase==='spin')return 6+Math.floor(t/95)%6;
  if(b.phase==='exhausted')return t<300?12+Math.min(1,Math.floor(t/150)):14+Math.floor(t/350)%2;
  if(b.phase==='hit')return [16,17,18,19][Math.min(3,Math.floor(t/100))];
  if(b.phase==='run')return 1+Math.floor(t/150)%3;
 }else{
  if(b.phase==='aim')return 5+Math.min(2,Math.floor(t/(CROSSBOW_WINDUP_MS/3)));
  if(b.phase==='fire')return 8+Math.min(1,Math.floor(t/(CROSSBOW_FIRE_MS/2)));
  if(b.phase==='reload')return 10+Math.min(2,Math.floor(t/(CROSSBOW_RELOAD_MS/3)));
  if(b.phase==='hit')return 13+Math.min(2,Math.floor(t/(400/3)));
  if(b.phase==='run')return 1+Math.floor(t/115)%4;
 }
 return Math.floor(t/230)%2;
}
const cell=(ctx,img,i,cols,x,y,w,h)=>{if(img)ctx.drawImage(img,i%cols*160,Math.floor(i/cols)*160,160,160,x,y,w,h);};
export function drawCastle(ctx,imgs,b){
 const op=b.phase==='dead'?clamp(1-(b.elapsed-1000)/500,0,1):1;if(op<=0)return;
 const s=144*castleScale(b),i=castleFrame(b),q=config[b.kind];
 // The overhead art remains above the head; a subtle ground perimeter shows
 // the exact horizontal area involved before contact ticks begin.
 if(b.kind==='flail'&&['windup','spin'].includes(b.phase)){
  ctx.save();ctx.globalAlpha=b.phase==='windup'?.56:.28;ctx.strokeStyle='#d9c2a1';ctx.lineWidth=2;
  ctx.beginPath();ctx.ellipse(b.x,b.y,FLAIL_RADIUS,FLAIL_RADIUS_Y,0,0,Math.PI*2);ctx.stroke();ctx.restore();
 }
 // Show fixed, thin aim guide from the actual muzzle until firing.
 if(b.kind==='crossbow'&&b.phase==='aim'&&b.aimRoom){
  const m=castleMuzzle(b,b.aimRoom),len=Math.min(CROSSBOW_BOLT_SPEED*CROSSBOW_BOLT_LIFETIME/1000,
   wallDistance(b.aimRoom,m.x,m.y,b.aim.x,b.aim.y));
  ctx.save();ctx.translate(m.x,m.y);ctx.rotate(Math.atan2(b.aim.y,b.aim.x));
  ctx.globalAlpha=.35+.45*clamp(b.elapsed/CROSSBOW_WINDUP_MS,0,1);
  ctx.fillStyle='#e44c39';for(let x=0;x<len;x+=20)ctx.fillRect(x,-1,Math.min(10,len-x),2);
  ctx.restore();
 }
 ctx.save();ctx.globalAlpha=op;ctx.translate(Math.round(b.x),Math.round(b.y));ctx.scale(-b.face,1);
 cell(ctx,imgs[b.kind],i,q.cols,-s/2,-s*150/160,s,s);
 if(b.flashMs>0&&b.hp>0&&b.phase!=='hit'){
  ctx.globalAlpha=.58*Math.min(1,b.flashMs/180);
  cell(ctx,imgs[b.kind+'-hurt'],i,q.cols,-s/2,-s*150/160,s,s);
 }
 ctx.restore();
 if(b.kind==='flail'&&b.phase==='spin'){
  // Keep the orbit directly above the helmet, not attached to any single pose.
  const frame=Math.floor(b.elapsed/85)%8,w=FLAIL_RADIUS*2,h=FLAIL_RADIUS_Y*2;
  cell(ctx,imgs.flailfx,frame,4,b.x-w/2,b.y-115-h/2,w,h);
 }
}
export function drawCastleHazards(ctx,imgs,hazards,roomId){
 for(const h of hazards){
  if(h.room!==roomId||h.cancelled||h.kind!=='crossbow-bolt')continue;
  const i=h.elapsed<70?1:0;
  ctx.save();ctx.translate(h.x,h.y);ctx.rotate(Math.atan2(h.dy,h.dx)-Math.PI);
  cell(ctx,imgs.crossbowfx,i,4,-47,-24,94,48);ctx.restore();
 }
}
export function drawCastleEffects(ctx,imgs,fxs,roomId){
 for(const fx of fxs){
  if(fx.room!==roomId||fx.elapsed>=fx.duration)continue;
  const t=fx.elapsed/fx.duration;
  if(fx.kind==='flail-impact'){
   const i=8+Math.min(3,Math.floor(t*4));cell(ctx,imgs.flailfx,i,4,fx.x-48,fx.y-48,96,96);
  }else if(fx.kind==='crossbow-impact'){
   const i=4+Math.min(3,Math.floor(t*4));cell(ctx,imgs.crossbowfx,i,4,fx.x-40,fx.y-40,80,80);
  }else if(fx.kind==='crossbow-release'&&fx.aim){
   const i=2+Math.min(1,Math.floor(t*2));ctx.save();ctx.translate(fx.x,fx.y);
   ctx.rotate(Math.atan2(fx.aim.y,fx.aim.x)-Math.PI);
   cell(ctx,imgs.crossbowfx,i,4,-68,-34,136,68);ctx.restore();
  }
 }
}
