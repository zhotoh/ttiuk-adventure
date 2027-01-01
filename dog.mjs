import {nudgeEnemy} from './combat.mjs?v=27';

// One axe belongs to an individual dog. The atlas already contains the held axe.
export const DOG_HP=10, DOG_DAMAGE=3, DOG_SIZE=1;
export const DOG_SPEED=170, DOG_RETRIEVE_SPEED=240, DOG_SIGHT=650, DOG_THROW_RANGE=480;
export const DOG_THROW_WINDUP_MS=340, DOG_THROW_FOLLOW_MS=260, DOG_PICKUP_MS=390, DOG_REARM_MS=650;
export const DOG_AXE_SPEED=380, DOG_AXE_DISTANCE=620, DOG_AXE_IMPACT_MS=300;
export const DOG_STAGGER_MS=400, DOG_DYING_MS=600, DOG_CORPSE_MS=1000, DOG_FADE_MS=500;
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function createDog(x=660,y=350){
 return {kind:'dog',x,y,hp:DOG_HP,maxHp:DOG_HP,phase:'idle',elapsed:0,face:-1,aim:{x:-1,y:0},flashMs:0,readyMs:500,armed:true,axe:null,throwAim:null};
}
function faceAt(b,p){
 const dx=p.x-b.x,dy=p.y-b.y,n=Math.hypot(dx,dy);
 if(n>1e-6)b.aim={x:dx/n,y:dy/n};
 if(Math.abs(dx)>1)b.face=dx>0?1:-1;
}
function bounds(room){
 // Grounded axe and dog's feet must share the same walkable bounds.
 return {left:room.wall.left+30,right:room.w-room.wall.right-30,top:room.wall.top+21,bottom:room.h-room.wall.bottom-21};
}
function point(b,room){
 const r=bounds(room);
 return {x:clamp(b.x,r.left,r.right),y:clamp(b.y,r.top,r.bottom)};
}
function move(b,p,room,speed,dt){
 const dx=p.x-b.x,dy=p.y-b.y,n=Math.hypot(dx,dy),step=Math.min(n,speed*dt);
 if(n<1e-6)return false;
 const target=point({x:b.x+dx/n*step,y:b.y+dy/n*step},room);
 const moved=Math.hypot(target.x-b.x,target.y-b.y)>1e-6;b.x=target.x;b.y=target.y;
 return moved;
}
function phase(b,name){if(b.phase!==name){b.phase=name;b.elapsed=0;}}
function startThrow(b,p,room){
 faceAt(b,p);
 // The direction is decided when windup begins, and will never home toward
 // the player during either the windup or the projectile's flight.
 const origin=point({x:b.x+b.face*30,y:b.y},room),dx=p.x-origin.x,dy=p.y-origin.y,n=Math.hypot(dx,dy);
 b.throwAim=n>1e-6?{x:dx/n,y:dy/n}:{x:b.face,y:0};
 phase(b,'throw');
}
function releaseAxe(b,room){
 if(!b.armed||b.axe)return false;
 const origin=point({x:b.x+b.face*30,y:b.y},room),aim=b.throwAim??b.aim;
 b.armed=false;b.axe={...origin,phase:'air',dx:aim.x,dy:aim.y,travel:0,angle:0};
 return true;
}
function playerContact(x,y,dx,dy,p){
 // Swept ellipse in foot-anchor (ground-plane) coordinates. Include the axe radius.
 const a=(x-p.x)/40,b=(y-p.y)/34,c=dx/40,d=dy/34;
 const n=a*a+b*b-1;if(n<=0)return 0;
 const aa=c*c+d*d,bb=2*(a*c+b*d),disc=bb*bb-4*aa*n;
 if(aa<=0||disc<0)return Infinity;
 const t=(-bb-Math.sqrt(disc))/(2*aa);
 return t>=0&&t<=1?t:Infinity;
}
function wallContact(x,y,dx,dy,r){
 if(x<r.left||x>r.right||y<r.top||y>r.bottom)return 0;
 const tx=dx>0?(r.right-x)/dx:dx<0?(r.left-x)/dx:Infinity;
 const ty=dy>0?(r.bottom-y)/dy:dy<0?(r.top-y)/dy:Infinity;
 const t=Math.min(tx,ty);return t>=0&&t<=1?t:Infinity;
}
function advanceAxe(b,room,p,dt,onDamage,onEffect){
 const a=b.axe;if(a?.phase!=='air')return;
 const step=Math.min(DOG_AXE_SPEED*Math.max(0,dt),Math.max(0,DOG_AXE_DISTANCE-a.travel));
 const dx=a.dx*step,dy=a.dy*step;
 const wall=wallContact(a.x,a.y,dx,dy,bounds(room)),hit=playerContact(a.x,a.y,dx,dy,p);
 const t=Math.min(1,hit,wall);a.x+=dx*t;a.y+=dy*t;a.travel+=step*t;a.angle+=step*t*.06;
 if(hit!==Infinity&&hit<=wall){onDamage(DOG_DAMAGE);a.phase='ground';}
 else if(wall!==Infinity||a.travel>=DOG_AXE_DISTANCE-1e-6){a.phase='ground';}
 if(a.phase==='ground'){
  const q=point(a,room);a.x=q.x;a.y=q.y;a.angle=Math.PI/4;
  onEffect('dog-impact',a.x,a.y-12,{duration:DOG_AXE_IMPACT_MS});
 }
}
function startPickup(b){
 // Frame 13 is a bare-handed crouch while the axe is still on the ground.
 // At frame 14 the atlas contains the axe, so swap the external sprite exactly then.
 if(b.axe?.phase!=='ground')return;
 faceAt(b,b.axe);
 phase(b,'pickup');
}
function unarmed(b,room){
 if(b.axe?.phase==='ground')phase(b,'retrieve');
 else phase(b,'wait');
}
export function advanceDog(b,room,p,dt,onDamage=()=>{},onEffect=()=>{}){
 const ms=Math.max(0,dt*1000);b.elapsed+=ms;b.flashMs=Math.max(0,b.flashMs-ms);
 if(b.phase==='dead'){b.elapsed=Math.min(b.elapsed,DOG_CORPSE_MS+DOG_FADE_MS);return;}
 if(b.phase==='dying'){
  if(b.elapsed>=DOG_DYING_MS){b.phase='dead';b.elapsed-=DOG_DYING_MS;}
  return;
 }
 b.readyMs=Math.max(0,b.readyMs-ms);
 // Flight is independent of the windup, retrieval, and stun state of its owner.
 advanceAxe(b,room,p,dt,onDamage,onEffect);
 if(b.phase==='hit'){
  if(b.elapsed>=DOG_STAGGER_MS){if(b.armed)phase(b,'idle');else unarmed(b,room);}
  return;
 }
 if(b.phase==='throw'){
  if(b.armed&&b.elapsed>=DOG_THROW_WINDUP_MS){
   releaseAxe(b,room);
   // Simulate only the fraction of this frame AFTER actual release.
   advanceAxe(b,room,p,Math.max(0,Math.min(ms,b.elapsed-DOG_THROW_WINDUP_MS))/1000,onDamage,onEffect);
  }
  if(b.elapsed>=DOG_THROW_WINDUP_MS+DOG_THROW_FOLLOW_MS)unarmed(b,room);
  return;
 }
 if(b.phase==='pickup'){
  if(!b.armed&&b.elapsed>=DOG_PICKUP_MS/3&&b.axe?.phase==='ground'){b.axe=null;b.armed=true;}
  if(b.elapsed>=DOG_PICKUP_MS){b.readyMs=DOG_REARM_MS;phase(b,'idle');}
  return;
 }
 if(!b.armed){
  if(b.axe?.phase==='ground'){
   phase(b,'retrieve');const a=b.axe;
   faceAt(b,a);move(b,a,room,DOG_RETRIEVE_SPEED,dt);
   if(dist(b,a)<=10){startPickup(b);}
  }else phase(b,'wait');
  return;
 }
 const d=dist(b,p);
 if(d>DOG_SIGHT&&b.phase==='idle')return;
 faceAt(b,p);
 if(d<=DOG_THROW_RANGE&&b.readyMs<=0){startThrow(b,p,room);return;}
 if(d>DOG_THROW_RANGE){
  if(move(b,p,room,DOG_SPEED,Math.min(dt,(d-DOG_THROW_RANGE+1)/DOG_SPEED)))phase(b,'run');
  else phase(b,'idle');
 }else phase(b,'idle');
}
export function receiveDogStrike(b,room,fx,damage){
 if(b.hp<=0||b.phase==='dead'||b.phase==='dying')return 0;
 const dealt=Math.min(b.hp,Math.max(0,damage));if(!dealt)return 0;
 b.hp-=dealt;b.flashMs=250;const stagger=fx.stage===3;
 nudgeEnemy(b,room,fx.aim,30,21,stagger?12:6);
 if(b.hp<=0){
  // Dispose of the unique axe safely; corpses cannot leave active hazards.
  b.axe=null;b.armed=false;b.throwAim=null;phase(b,'dying');
 }else if(stagger){b.throwAim=null;phase(b,'hit');}
 return dealt;
}
export function dogFrame(b){
 if(b.phase==='dead')return 23;
 if(b.phase==='dying')return 18+Math.min(5,Math.floor(b.elapsed/100));
 if(b.phase==='hit')return b.armed?15:16;
 if(b.phase==='pickup')return 12+Math.min(2,Math.floor(b.elapsed/(DOG_PICKUP_MS/3)));
 if(b.phase==='throw'){
  if(b.armed)return 4+Math.min(1,Math.floor(b.elapsed/(DOG_THROW_WINDUP_MS/2)));
  return 6+Math.min(1,Math.floor(Math.max(0,b.elapsed-DOG_THROW_WINDUP_MS)/(DOG_THROW_FOLLOW_MS/2)));
 }
 if(!b.armed)return b.phase==='retrieve'?8+Math.floor(b.elapsed/100)%4:17;
 return b.phase==='run'?2+Math.floor(b.elapsed/100)%2:Math.floor(b.elapsed/180)%2;
}
export function dogOpacity(b){return b.phase==='dead'?clamp(1-(b.elapsed-DOG_CORPSE_MS)/DOG_FADE_MS,0,1):1;}
function cell(ctx,img,i,cols,x,y,w,h){
 if(img)ctx.drawImage(img,(i%cols)*160,Math.floor(i/cols)*160,160,160,x,y,w,h);
}
export function drawDog(ctx,imgs,b){
 const op=dogOpacity(b);if(op<=0)return;
 const frame=dogFrame(b),w=150*DOG_SIZE,h=150*DOG_SIZE;
 ctx.save();ctx.globalAlpha=op;ctx.translate(Math.round(b.x),Math.round(b.y));ctx.scale(-b.face,1);
 cell(ctx,imgs.dog,frame,6,-w/2,-h*150/160,w,h);
 if(b.flashMs>0&&b.phase!=='hit'&&b.hp>0&&imgs['dog-hurt']){
  ctx.globalAlpha=.58*Math.min(1,b.flashMs/180);cell(ctx,imgs['dog-hurt'],frame,6,-w/2,-h*150/160,w,h);
 }
 ctx.restore();
}
export function drawDogAxe(ctx,imgs,b){
 const a=b.axe;if(!a||!imgs.axe)return;
 const h=a.phase==='air'?54:10,sz=a.phase==='air'?50:44;
 // The first six supplied FX frames are spinning air around the airborne axe.
 // They follow the unique projectile rather than persisting at its launch site.
 if(a.phase==='air'&&imgs.dogfx){
  const frame=Math.floor(a.travel/32)%6;
  ctx.save();ctx.translate(Math.round(a.x-a.dx*14),Math.round(a.y-h-a.dy*14));
  ctx.rotate(Math.atan2(a.dy,a.dx)-Math.PI);
  cell(ctx,imgs.dogfx,frame,5,-45,-45,90,90);ctx.restore();
 }
 ctx.save();ctx.translate(Math.round(a.x),Math.round(a.y-h));ctx.rotate(a.angle);
 ctx.drawImage(imgs.axe,-sz/2,-sz/2,sz,sz);ctx.restore();
}
export function drawDogEffects(ctx,imgs,effects,room){
 for(const fx of effects){
  if(fx.room!==room||fx.elapsed>=fx.duration)continue;
  if(fx.kind==='dog-impact'){
   const i=6+Math.min(3,Math.floor(fx.elapsed/fx.duration*4));
   ctx.save();ctx.translate(Math.round(fx.x),Math.round(fx.y));
   cell(ctx,imgs.dogfx,i,5,-46,-46,92,92);ctx.restore();
  }
 }
}
