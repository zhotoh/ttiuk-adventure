import {nudgeEnemy} from './combat.mjs?v=28';

export const BOMB_MOUSE_HP=8,BOMB_DAMAGE=3,BOMB_FUSE_MS=2000,BOMB_FLIGHT_MS=650,BOMB_RADIUS=94,BOMB_RADIUS_Y=51;
export const BOMB_MOUSE_SPEED=146,BOMB_MOUSE_SIGHT=660,BOMB_MOUSE_NEAR=180,BOMB_MOUSE_FAR=435;
export const BOMB_ATTACK_FRAME_MS=130,BOMB_RECOVERY_MS=1450;
export const MAGE_HP=11,MAGE_ORB_DAMAGE=2,MAGE_BEAM_DAMAGE=3,MAGE_SPEED=138,MAGE_SIGHT=760;
export const MAGE_NEAR=190,MAGE_FAR=570,MAGE_ORB_FRAME_MS=135,MAGE_BEAM_FRAME_MS=140,MAGE_RECOVERY_MS=1450;
export const MAGE_ORB_SPEED=330,MAGE_ORB_LIFETIME_MS=2200,MAGE_BEAM_SHORT=410,MAGE_BEAM_LONG=710;
export const MAGE_BEAM_ACTIVE_MS=320,MAGE_BEAM_HALF_WIDTH=34;
export const RANGED_STAGGER_MS=400,MAX_RANGED_HAZARDS=96;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)), eps=1e-7;
const enter=(b,phase)=>{b.phase=phase;b.elapsed=0;};
function base(kind,x,y,hp){return{kind,x,y,hp,maxHp:hp,phase:'idle',elapsed:0,face:-1,flashMs:0,readyMs:650,fired:false,beam:null,nextSpell:'orb'};}
export function createBombMouse(x=660,y=350){return base('bombMouse',x,y,BOMB_MOUSE_HP);}
export function createMage(x=660,y=350){return base('mage',x,y,MAGE_HP);}
export const rangedScale=b=>b.kind==='bombMouse'?.73:1;
const playerDist=(b,p)=>Math.hypot(b.x-p.x,b.y-p.y);
const faceAt=(b,p)=>{if(Math.abs(p.x-b.x)>1)b.face=p.x>b.x?1:-1;};
const unit=(x,y,fallback=-1)=>{const n=Math.hypot(x,y);return n>eps?{x:x/n,y:y/n}:{x:fallback,y:0};};
function bounds(r,x,y,padX=0,padY=padX){return{x:clamp(x,r.wall.left+padX,r.w-r.wall.right-padX),y:clamp(y,r.wall.top+padY,r.h-r.wall.bottom-padY)};}
function move(b,r,p,step,away=false){
 const u=unit(p.x-b.x,p.y-b.y,b.face),dir=away?-1:1,s=rangedScale(b),ox=b.x,oy=b.y;
 const q=bounds(r,b.x+u.x*step*dir,b.y+u.y*step*dir,26*s,18*s);
 b.x=q.x;b.y=q.y;return Math.hypot(b.x-ox,b.y-oy)>step*.05;
}
const animMove=(b,moved)=>{if(b.phase!==(moved?'run':'idle'))enter(b,moved?'run':'idle');};
function wallDistance(r,x,y,dx,dy){
 if(x<r.wall.left||x>r.w-r.wall.right||y<r.wall.top||y>r.h-r.wall.bottom)return 0;
 const qx=dx>eps?(r.w-r.wall.right-x)/dx:dx<-eps?(r.wall.left-x)/dx:Infinity;
 const qy=dy>eps?(r.h-r.wall.bottom-y)/dy:dy<-eps?(r.wall.top-y)/dy:Infinity;
 return Math.min(qx,qy);
}
export function createBomb(b,r,p){
 const target=bounds(r,p.x,p.y,16);
 return{kind:'bomb',room:r.id,x:b.x+b.face*21,y:b.y-43,fromX:b.x+b.face*21,fromY:b.y-43,targetX:target.x,targetY:target.y,elapsed:0,duration:BOMB_FUSE_MS,damage:BOMB_DAMAGE};
}
export function createMageOrb(b,r,p){
 const q=bounds(r,b.x+b.face*26,b.y-68,1),u=unit(p.x-q.x,p.y-58-q.y,b.face);
 return{kind:'mage-orb',room:r.id,x:q.x,y:q.y,dx:u.x,dy:u.y,elapsed:0,duration:MAGE_ORB_LIFETIME_MS,damage:MAGE_ORB_DAMAGE,speed:MAGE_ORB_SPEED};
}
function createMageBeam(b,r,p){
 // A fixed heading and muzzle, not a homing ray. Short/long selection is made only on cast.
 const q=bounds(r,b.x+b.face*28,b.y-58,1),u=unit(p.x-q.x,p.y-58-q.y,b.face);
 const short=playerDist(b,p)<=MAGE_BEAM_SHORT-45,range=short?MAGE_BEAM_SHORT:MAGE_BEAM_LONG;
 const length=Math.min(range,wallDistance(r,q.x,q.y,u.x,u.y));
 return{kind:'mage-beam',room:r.id,x:q.x,y:q.y,dx:u.x,dy:u.y,length,elapsed:0,activeElapsed:0,armed:false,resolved:false,owner:b,damage:MAGE_BEAM_DAMAGE};
}
function startAttack(b,r,p,onHazard){
 faceAt(b,p);b.fired=false;
 if(b.kind==='bombMouse'){enter(b,'attack');return;}
 if(b.nextSpell==='orb'){enter(b,'orb-cast');return;}
 enter(b,'beam-cast');b.beam=createMageBeam(b,r,p);onHazard(b.beam);
}
function finishAttack(b){
 b.beam=null;enter(b,'recover');b.readyMs=b.kind==='bombMouse'?BOMB_RECOVERY_MS:MAGE_RECOVERY_MS;
}
export function advanceRanged(b,r,p,dt,onDamage=()=>{},onEffect=()=>{},onHazard=()=>{}){
 const ms=Math.max(0,dt*1000);
 b.elapsed+=ms;b.flashMs=Math.max(0,b.flashMs-ms);b.readyMs=Math.max(0,b.readyMs-ms);
 if(b.phase==='dead'){b.elapsed=Math.min(1500,b.elapsed);return;}
 if(b.phase==='dying'){
  if(b.elapsed>=500){b.elapsed-=500;b.phase='dead';}
  return;
 }
 if(b.phase==='hit'){if(b.elapsed>=RANGED_STAGGER_MS)enter(b,'idle');return;}
 if(b.phase==='attack'){
  if(!b.fired)faceAt(b,p);
  // Frame 9: release stone-sized bomb. The fuse starts NOW, not at landing.
  if(!b.fired&&b.elapsed>=3*BOMB_ATTACK_FRAME_MS){b.fired=true;onHazard(createBomb(b,r,p));}
  if(b.elapsed>=5*BOMB_ATTACK_FRAME_MS)finishAttack(b);
  return;
 }
 if(b.phase==='orb-cast'){
  if(!b.fired)faceAt(b,p);
  // Mage frame 9 is the orb's release.
  if(!b.fired&&b.elapsed>=2*MAGE_ORB_FRAME_MS){b.fired=true;b.nextSpell='beam';onHazard(createMageOrb(b,r,p));}
  if(b.elapsed>=4*MAGE_ORB_FRAME_MS)finishAttack(b);
  return;
 }
 if(b.phase==='beam-cast'){
  // Aim is locked at start of warning. Exactly mage frame 15 unleashes the beam.
  if(!b.fired&&b.elapsed>=4*MAGE_BEAM_FRAME_MS){
   b.fired=true;b.nextSpell='orb';if(b.beam){b.beam.armed=true;b.beam.owner=null;}
  }
  if(b.elapsed>=6*MAGE_BEAM_FRAME_MS)finishAttack(b);
  return;
 }
 if(b.phase==='recover'){if(b.readyMs>0)return;enter(b,'idle');}
 const mouse=b.kind==='bombMouse',near=mouse?BOMB_MOUSE_NEAR:MAGE_NEAR,far=mouse?BOMB_MOUSE_FAR:MAGE_FAR,
 speed=mouse?BOMB_MOUSE_SPEED:MAGE_SPEED,sight=mouse?BOMB_MOUSE_SIGHT:MAGE_SIGHT,d=playerDist(b,p);
 faceAt(b,p);
 if(d>sight){animMove(b,false);return;}
 if(d<near){
  const moved=move(b,r,p,Math.min(speed*dt,near-d),true);
  if(!moved&&b.readyMs<=0)startAttack(b,r,p,onHazard);else animMove(b,moved);
 }else if(d>far){
  animMove(b,move(b,r,p,Math.min(speed*dt,d-far)));
 }else if(b.readyMs<=0)startAttack(b,r,p,onHazard);else animMove(b,false);
}
export function receiveRangedStrike(b,r,fx,damage){
 if(b.hp<=0)return 0;
 const dealt=Math.min(b.hp,Math.max(0,damage));if(!dealt)return 0;
 b.hp-=dealt;b.flashMs=250;
 const s=rangedScale(b),stagger=fx.stage===3;
 nudgeEnemy(b,r,fx.aim,26*s,18*s,stagger?12:6);
 // A beam in windup is cancellable, but its active blast, bombs, and orbs are not.
 if(b.hp<=0||stagger){
  if(b.beam&&!b.beam.armed)b.beam.cancelled=true;
  b.beam=null;
  if(b.hp<=0)enter(b,'dying');else{enter(b,'hit');b.readyMs=Math.max(b.readyMs,RANGED_STAGGER_MS);}
 }
 return dealt;
}
function playerContact(x0,y0,x1,y1,p){
 const ax=(x0-p.x)/36,ay=(y0-(p.y-58))/47,bx=(x1-x0)/36,by=(y1-y0)/47;
 const c=ax*ax+ay*ay-1;if(c<=0)return 0;
 const a=bx*bx+by*by,b=2*(ax*bx+ay*by),disc=b*b-4*a*c;
 if(!a||disc<0)return Infinity;
 const t=(-b-Math.sqrt(disc))/(2*a);return t>=0&&t<=1?t:Infinity;
}
function bombHits(h,p){return ((p.x-h.targetX)/BOMB_RADIUS)**2+((p.y-h.targetY)/BOMB_RADIUS_Y)**2<=1;}
function beamHits(h,p){
 if(h.length<=0)return false;
 // The ray/front is rendered in the same world-space coordinates; use the center of the player sprite.
 const px=p.x-h.x,py=p.y-58-h.y,u=px*h.dx+py*h.dy,v=-px*h.dy+py*h.dx;
 return u>=0&&u<=h.length&&Math.abs(v)<=MAGE_BEAM_HALF_WIDTH;
}
export function advanceRangedHazards(hazards,room,p,dt,onDamage=()=>{},onEffect=()=>{}){
 const live=[],ms=Math.max(0,dt*1000);
 const roomId=room.id;
 // Retain only the earliest 96 live hazards. The cap prevents accumulating unbounded FX during tests.
 for(const h of hazards){
  if(h.cancelled)continue;
  const here=h.room===roomId,old=h.elapsed;
  h.elapsed+=ms;
  if(h.kind==='bomb'){
   const t=clamp(h.elapsed/BOMB_FLIGHT_MS,0,1);
   h.x=h.fromX+(h.targetX-h.fromX)*t;h.y=h.fromY+(h.targetY-h.fromY)*t;
   if(h.elapsed+eps>=BOMB_FUSE_MS){
    if(here){if(bombHits(h,p))onDamage(h.damage);onEffect('bomb-blast',h.targetX,h.targetY,{duration:450,radius:BOMB_RADIUS});}
   }else live.push(h);
  }else if(h.kind==='mage-orb'){
   if(!here){if(h.elapsed<h.duration){h.x+=h.dx*h.speed*dt;h.y+=h.dy*h.speed*dt;live.push(h);}continue;}
   const step=Math.min(dt,Math.max(0,(h.duration-old)/1000)),dist=h.speed*step;
   const dx=h.dx*dist,dy=h.dy*dist,contact=playerContact(h.x,h.y,h.x+dx,h.y+dy,p),wall=dist>0?wallDistance(room,h.x,h.y,h.dx,h.dy)/dist:Infinity;
   const t=clamp(Math.min(contact,wall,1),0,1);h.x+=dx*t;h.y+=dy*t;
   if(contact<=1&&contact<=wall){onDamage(h.damage);onEffect('mage-orb-burst',h.x,h.y,{duration:180});}
   else if(wall<=1||h.elapsed>=h.duration){onEffect('mage-orb-burst',h.x,h.y,{duration:180});}
   else live.push(h);
  }else if(h.kind==='mage-beam'){
   // A room transition during windup must never leave a live warning permanently.
   if(!h.armed){
    if(h.owner?.hp<=0||(h.owner&&h.owner.phase!=='beam-cast')||h.elapsed>=1400)continue;
    live.push(h);continue;
   }
   if(!h.resolved){h.resolved=true;if(here&&beamHits(h,p))onDamage(h.damage);}
   h.activeElapsed+=ms;if(h.activeElapsed<MAGE_BEAM_ACTIVE_MS)live.push(h);
  }
 }
 return live.slice(0,MAX_RANGED_HAZARDS);
}
export function rangedFrame(b){
 const mouse=b.kind==='bombMouse';
 if(b.phase==='dead')return mouse?19:23;
 if(b.phase==='dying')return mouse?15+Math.min(4,Math.floor(b.elapsed/100)):20+Math.min(3,Math.floor(b.elapsed/125));
 if(b.phase==='hit')return mouse?10+Math.min(4,Math.floor(b.elapsed/80)):16+Math.min(3,Math.floor(b.elapsed/100));
 if(b.phase==='attack')return 5+Math.min(4,Math.floor(b.elapsed/BOMB_ATTACK_FRAME_MS));
 if(b.phase==='orb-cast')return 6+Math.min(3,Math.floor(b.elapsed/MAGE_ORB_FRAME_MS));
 if(b.phase==='beam-cast')return 10+Math.min(5,Math.floor(b.elapsed/MAGE_BEAM_FRAME_MS));
 if(b.phase==='run')return (mouse?[2,3,4,3]:[2,3,4,5])[Math.floor(b.elapsed/105)%4];
 return Math.floor(b.elapsed/220)%2;
}
const cell=(ctx,img,i,cols,x,y,w,h)=>{if(img)ctx.drawImage(img,(i%cols)*160,Math.floor(i/cols)*160,160,160,x,y,w,h);};
export function drawRanged(ctx,imgs,b){
 const opacity=b.phase==='dead'?clamp(1-(b.elapsed-1000)/500,0,1):1;if(opacity<=0)return;
 const i=rangedFrame(b),cols=b.kind==='bombMouse'?5:6,s=144*rangedScale(b),x=-s/2,y=-s*150/160;
 ctx.save();ctx.globalAlpha=opacity;ctx.translate(Math.round(b.x),Math.round(b.y));ctx.scale(-b.face,1);
 cell(ctx,imgs[b.kind],i,cols,x,y,s,s);
 if(b.flashMs>0&&b.hp>0&&b.phase!=='hit'&&imgs[b.kind+'-hurt']){
  ctx.globalAlpha=.55*Math.min(1,b.flashMs/180);cell(ctx,imgs[b.kind+'-hurt'],i,cols,x,y,s,s);
 }
 ctx.restore();
}
export function drawRangedHazards(ctx,imgs,hazards,roomId){
 for(const h of hazards){
  if(h.room!==roomId||h.cancelled)continue;
  if(h.kind==='bomb'){
   const t=clamp(h.elapsed/BOMB_FLIGHT_MS,0,1),altitude=100*4*t*(1-t);
   const phase=clamp(h.elapsed/BOMB_FUSE_MS,0,.999999),i=1+Math.floor(phase*4);
   // Same radius for the visible warning and point-in-circle blast.
   // Atlas warning is a ground ellipse; crop its common bounds to match the hurt ellipse.
   if(imgs.bombfx)ctx.drawImage(imgs.bombfx,i*160+22,59,117,64,h.targetX-BOMB_RADIUS,h.targetY-BOMB_RADIUS_Y,2*BOMB_RADIUS,2*BOMB_RADIUS_Y);
   ctx.save();ctx.translate(h.x,h.y-altitude-18*t);if(t<1)ctx.rotate(t*Math.PI*3);cell(ctx,imgs.bombfx,0,5,-31,-31,62,62);ctx.restore();
  }else if(h.kind==='mage-orb'){
   const i=[2,3,4,3][Math.floor(h.elapsed/80)%4];cell(ctx,imgs.mageorb,i,3,h.x-34,h.y-34,68,68);
  }else if(h.kind==='mage-beam'){
   if(h.length<=0)continue;
   const progress=h.owner?clamp(h.owner.elapsed/(4*MAGE_BEAM_FRAME_MS),0,.999999):clamp(h.elapsed/(4*MAGE_BEAM_FRAME_MS),0,.999999);
   const i=h.armed?4+Math.min(5,Math.floor(h.activeElapsed/MAGE_BEAM_ACTIVE_MS*6)):Math.min(1,Math.floor(progress*2));
   ctx.save();ctx.translate(h.x,h.y);ctx.rotate(Math.atan2(h.dy,h.dx));
   // A thin guide matches the full hit centerline throughout warning, including short art frames.
   if(!h.armed){ctx.globalAlpha=.5;ctx.fillStyle='#dcafff';ctx.fillRect(0,-1,h.length,2);ctx.globalAlpha=1;}
   // The supplied art has its emitter on the right, so mirror it to cast along +x.
   // Consistent tight bounds put the visible thick core near the exact hurt width.
   if(imgs.magebeam){
    ctx.translate(h.length,0);ctx.scale(-1,1);
    ctx.drawImage(imgs.magebeam,(i%5)*160+2,Math.floor(i/5)*160+65,156,45,0,-MAGE_BEAM_HALF_WIDTH*1.15,h.length,2*MAGE_BEAM_HALF_WIDTH*1.15);
   }
   ctx.restore();
  }
 }
}
export function drawRangedEffects(ctx,imgs,effects,roomId){
 for(const fx of effects){
  if(fx.room!==roomId||fx.elapsed>=fx.duration)continue;
  if(fx.kind==='bomb-blast'){
   const i=5+Math.min(4,Math.floor(fx.elapsed/fx.duration*5)),s=2*(fx.radius??BOMB_RADIUS);
   cell(ctx,imgs.bombfx,i,5,fx.x-s/2,fx.y-s/2,s,s);
  }else if(fx.kind==='mage-orb-burst'){
   const s=90*(.7+fx.elapsed/fx.duration*.4);
   ctx.save();ctx.globalAlpha=1-fx.elapsed/fx.duration;
   cell(ctx,imgs.mageorb,5,3,fx.x-s/2,fx.y-s/2,s,s);ctx.restore();
  }
 }
}
