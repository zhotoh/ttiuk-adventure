import {nudgeEnemy} from './combat.mjs?v=26';
// Stationary ranged enemy. Sprite indices 0..3 idle, 4..7 attack, 8..11 hurt, 12..15 death.
export const MUSHROOM_HP=9, MUSHROOM_DAMAGE=3, MUSHROOM_RANGE=540;
export const MUSHROOM_ATTACK_FRAME_MS=140, MUSHROOM_IDLE_MS=900, MUSHROOM_RECOVERY_MS=1450;
export const POISON_SPEED=300*.7, POISON_LIFETIME_MS=2400/.7, POISON_SPLASH_MS=250;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function createMushroom(x=660,y=350){
 return {x,y,hp:MUSHROOM_HP,maxHp:MUSHROOM_HP,phase:'idle',elapsed:0,face:-1,flashMs:0,fired:false};
}
const playerInRange=(m,p)=>Math.hypot(p.x-m.x,p.y-m.y)<=MUSHROOM_RANGE;
function facePlayer(m,p){if(Math.abs(p.x-m.x)>1)m.face=p.x>m.x?1:-1;}
function startAttack(m,p){facePlayer(m,p);m.phase='attack';m.elapsed=0;m.fired=false;}
export function createPoison(m,p,room){
 const x=m.x+m.face*12,y=m.y-25,dx=p.x-x,dy=p.y-58-y,n=Math.hypot(dx,dy)||1;
 return {kind:'poison',room,x,y,dx:dx/n,dy:dy/n,elapsed:0,speed:POISON_SPEED,lifetime:POISON_LIFETIME_MS,damage:MUSHROOM_DAMAGE};
}
export function advanceMushroom(m,room,p,dt,fire=()=>{}){
 if(m.phase==='dead')return;
 const ms=dt*1000;m.elapsed+=ms;m.flashMs=Math.max(0,m.flashMs-ms);
 if(m.phase==='idle'){
  facePlayer(m,p);
  if(m.elapsed>=MUSHROOM_IDLE_MS&&playerInRange(m,p))startAttack(m,p);
 }else if(m.phase==='attack'){
  if(!m.fired)facePlayer(m,p);
  // Index 6 == the seventh supplied image: fire exactly once at its start.
  if(!m.fired&&m.elapsed>=MUSHROOM_ATTACK_FRAME_MS*2){
   m.fired=true;fire(createPoison(m,p,room));
  }
  if(m.elapsed>=MUSHROOM_ATTACK_FRAME_MS*4){m.phase='recover';m.elapsed=0;}
 }else if(m.phase==='recover'){
  facePlayer(m,p);
  if(m.elapsed>=MUSHROOM_RECOVERY_MS){if(playerInRange(m,p))startAttack(m,p);else {m.phase='idle';m.elapsed=0;}}
 }else if(m.phase==='hit'&&m.elapsed>=400){m.phase='idle';m.elapsed=0;}
}
export function receiveMushroomStrike(m,fx,damage,room=null){
 if(m.phase==='dead')return 0;
 const dealt=Math.min(m.hp,Math.max(0,damage));if(!dealt)return 0;
 m.hp-=dealt;m.flashMs=200;nudgeEnemy(m,room,fx.aim,28,20,fx.stage===3?12:6);
 if(m.hp<=0){m.phase='dead';m.elapsed=0;}
 else if(fx.stage===3){m.phase='hit';m.elapsed=0;}
 return dealt;
}
export function mushroomFrame(m){
 if(m.phase==='attack')return 4+Math.min(3,Math.floor(m.elapsed/MUSHROOM_ATTACK_FRAME_MS));
 if(m.phase==='hit')return 8+Math.min(3,Math.floor(m.elapsed/100));
 return Math.floor(m.elapsed/150)%4;
}
function sweepPlayer(x0,y0,x1,y1,p){
 const a=(x0-p.x)/34,b=(y0-(p.y-58))/44,c=(x1-p.x)/34,d=(y1-(p.y-58))/44;
 const dx=c-a,dy=d-b,den=dx*dx+dy*dy,t=den?clamp(-(a*dx+b*dy)/den,0,1):0;
 return (a+dx*t)**2+(b+dy*t)**2<=1;
}
export function advancePoisonShots(shots,rooms,activeRoom,player,dt,onDamage=()=>{},onSplash=()=>{}){
 const live=[];
 for(const shot of shots){
  if(shot.room!==activeRoom)continue;
  const r=rooms[shot.room],ox=shot.x,oy=shot.y;shot.elapsed+=dt*1000;
  const speed=shot.speed??POISON_SPEED;shot.x+=shot.dx*speed*dt;shot.y+=shot.dy*speed*dt;
  // Larger dart artwork extends forward; use its leading section for contact.
  const tip=shot.kind==='dart'?23:0,tx=shot.dx*tip,ty=shot.dy*tip;
  const hit=sweepPlayer(ox+tx,oy+ty,shot.x+tx,shot.y+ty,player);
  const wall=shot.x<r.wall.left||shot.x>r.w-r.wall.right||shot.y<r.wall.top||shot.y>r.h-r.wall.bottom;
  if(hit){onDamage(shot.damage,shot.kind??'poison');onSplash(shot.x,shot.y,shot.kind??'poison');continue;}
  if(wall||shot.elapsed>=(shot.lifetime??POISON_LIFETIME_MS)){onSplash(clamp(shot.x,r.wall.left,r.w-r.wall.right),clamp(shot.y,r.wall.top,r.h-r.wall.bottom),shot.kind??'poison');continue;}
  live.push(shot);
 }
 return live;
}
function cell(ctx,img,i,cols,size,x,y,w,h){
 ctx.drawImage(img,(i%cols)*size,Math.floor(i/cols)*size,size,size,x,y,w,h);
}
export function drawMushroom(ctx,imgs,m){
 if(m.phase==='dead')return;
 const i=mushroomFrame(m);ctx.save();ctx.translate(Math.round(m.x),Math.round(m.y));ctx.scale(-m.face,1);
 cell(ctx,imgs.mushroom,i,4,128,-60,-111,120,120);
 if(m.phase!=='hit'&&m.flashMs>0){ctx.globalAlpha=.58*Math.min(1,m.flashMs/140);cell(ctx,imgs['mushroom-hurt'],i,4,128,-60,-111,120,120);}
 ctx.restore();
}
export function drawPoisonShots(ctx,imgs,shots,room){
 for(const s of shots){
  if(s.room!==room||s.kind==='dart')continue;
  const i=Math.floor(s.elapsed/75)%5;
  ctx.save();ctx.translate(Math.round(s.x),Math.round(s.y));ctx.rotate(Math.atan2(s.dy,s.dx)-Math.PI);
  cell(ctx,imgs['poison-fx'],i,5,128,-34,-34,68,68);ctx.restore();
 }
}
