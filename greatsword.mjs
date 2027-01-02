import {nudgeEnemy} from './combat.mjs?v=29';

export const GREATSWORD_HP=18,GREATSWORD_DAMAGE=4,GREATSWORD_SPEED=118;
export const GREATSWORD_WINDUP_MS=1300,GREATSWORD_SLAM_MS=300,GREATSWORD_RECOVER_MS=1700;
export const GREATSWORD_RADIUS_X=112,GREATSWORD_RADIUS_Y=79,GREATSWORD_REACH=94;
const SIGHT=655,CONTACT=148,RX=36,RY=25,SCALE=1.16,EPS=1e-6;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const phase=(b,name)=>{b.phase=name;b.elapsed=0;};
const distance=(b,p)=>Math.hypot(p.x-b.x,p.y-b.y);
export const greatswordScale=()=>SCALE;
export function createGreatsword(x=660,y=350){
 return {kind:'greatsword',x,y,hp:GREATSWORD_HP,maxHp:GREATSWORD_HP,
  phase:'idle',elapsed:0,readyMs:350,face:-1,flashMs:0,attack:null};
}
function facing(b,p){if(Math.abs(p.x-b.x)>1)b.face=p.x>b.x?1:-1;}
function startAttack(b,room,p){
 facing(b,p);
 const dx=p.x-b.x,dy=p.y-b.y,len=Math.hypot(dx,dy);
 const aim=len>EPS?{x:dx/len,y:dy/len}:{x:b.face,y:0};
 // Lock target in world coordinates, so subsequent player movement cannot drag the warning.
 const reach=GREATSWORD_REACH;
 b.attack={aim,x:clamp(b.x+aim.x*reach,room.wall.left,room.w-room.wall.right),
  y:clamp(b.y+aim.y*reach,room.wall.top,room.h-room.wall.bottom),resolved:false};
 phase(b,'windup');
}
function advanceWindup(b,p,onDamage,onEffect){
 if(b.elapsed+EPS<GREATSWORD_WINDUP_MS)return;
 const a=b.attack;
 if(!a){phase(b,'idle');return;}
 if(!a.resolved){
  a.resolved=true;
  // Damage occurs exactly once at the slam contact frame; the ground circle is authoritative.
  if(((p.x-a.x)/GREATSWORD_RADIUS_X)**2+((p.y-a.y)/GREATSWORD_RADIUS_Y)**2<=1)onDamage(GREATSWORD_DAMAGE);
  onEffect('greatsword-slash',a.x,a.y-47,{aim:{...a.aim},duration:390});
  onEffect('greatsword-shockwave',a.x,a.y,{duration:560,radiusX:GREATSWORD_RADIUS_X,radiusY:GREATSWORD_RADIUS_Y});
 }
 phase(b,'slam');
}
export function advanceGreatsword(b,room,p,dt,onDamage=()=>{},onEffect=()=>{}){
 const ms=Math.max(0,dt*1000);
 b.elapsed+=ms;b.readyMs=Math.max(0,b.readyMs-ms);b.flashMs=Math.max(0,b.flashMs-ms);
 if(b.phase==='dead'){b.elapsed=Math.min(1500,b.elapsed);return;}
 if(b.phase==='dying'){if(b.elapsed+EPS>=480){b.phase='dead';b.elapsed=Math.max(0,b.elapsed-480);}return;}
 if(b.phase==='hit'){
  if(b.elapsed+EPS>=400){phase(b,b.resumeRecover?'recover':'idle');b.resumeRecover=false;b.readyMs=350;}
  return;
 }
 if(b.phase==='windup'){advanceWindup(b,p,onDamage,onEffect);return;}
 if(b.phase==='slam'){
  if(b.elapsed+EPS>=GREATSWORD_SLAM_MS){phase(b,'recover');b.attack=null;}
  return;
 }
 if(b.phase==='recover'){
  if(b.elapsed+EPS>=GREATSWORD_RECOVER_MS){phase(b,'idle');b.readyMs=200;}
  return;
 }
 const gap=distance(b,p);
 if(gap>SIGHT){if(b.phase!=='idle')phase(b,'idle');return;}
 facing(b,p);
 if(gap<=CONTACT&&b.readyMs<=0){startAttack(b,room,p);return;}
 const move=Math.min(GREATSWORD_SPEED*dt,Math.max(0,gap-CONTACT+4)),ox=b.x,oy=b.y;
 if(gap>EPS&&move>0){
  b.x=clamp(b.x+(p.x-b.x)/gap*move,room.wall.left+RX,room.w-room.wall.right-RX);
  b.y=clamp(b.y+(p.y-b.y)/gap*move,room.wall.top+RY,room.h-room.wall.bottom-RY);
 }
 const name=Math.hypot(b.x-ox,b.y-oy)>.01?'run':'idle';
 if(name!==b.phase)phase(b,name);
}
export function receiveGreatswordStrike(b,room,fx,damage){
 if(b.hp<=0)return 0;
 const dealt=Math.min(b.hp,Math.max(0,damage));if(!dealt)return 0;
 b.hp-=dealt;b.flashMs=250;
 const stagger=fx.stage===3;
 nudgeEnemy(b,room,fx.aim,RX,RY,stagger?12:6);
 if(b.hp<=0){b.attack=null;b.resumeRecover=false;phase(b,'dying');}
 else if(stagger){
  b.resumeRecover=['windup','slam','recover'].includes(b.phase);
  b.attack=null;phase(b,'hit');
 }
 return dealt;
}
export function greatswordFrame(b){
 const t=b.elapsed;
 if(b.phase==='dead')return 19;
 if(b.phase==='dying')return 16+Math.min(3,Math.floor(t/120));
 if(b.phase==='hit')return 13+Math.min(2,Math.floor(t/(400/3)));
 if(b.phase==='windup')return 5+Math.min(2,Math.floor(t/(GREATSWORD_WINDUP_MS/3)));
 if(b.phase==='slam')return 8+Math.min(1,Math.floor(t/(GREATSWORD_SLAM_MS/2)));
 if(b.phase==='recover')return 10+Math.min(2,Math.floor(t/(GREATSWORD_RECOVER_MS/3)));
 if(b.phase==='run')return [1,2,3,4][Math.floor(t/165)%4];
 return Math.floor(t/300)%2;
}
function cell(ctx,img,i,x,y,w,h){
 if(img)ctx.drawImage(img,(i%5)*160,Math.floor(i/5)*160,160,160,x,y,w,h);
}
export function drawGreatswordWarning(ctx,imgs,b){
 if(b.phase!=='windup'||!b.attack)return;
 const a=b.attack,t=clamp(b.elapsed/GREATSWORD_WINDUP_MS,0,1);
 ctx.save();ctx.globalAlpha=.14+.15*t;ctx.fillStyle='#e65e35';ctx.beginPath();
 ctx.ellipse(a.x,a.y,GREATSWORD_RADIUS_X,GREATSWORD_RADIUS_Y,0,0,Math.PI*2);ctx.fill();
 ctx.globalAlpha=.55+.35*t;ctx.strokeStyle='#ef6c41';ctx.lineWidth=2.5;ctx.stroke();
 // An inner expansion communicates exactly when the attack is about to land.
 ctx.globalAlpha=.45;ctx.lineWidth=1.5;ctx.beginPath();
 ctx.ellipse(a.x,a.y,GREATSWORD_RADIUS_X*Math.max(.05,t),GREATSWORD_RADIUS_Y*Math.max(.05,t),0,0,Math.PI*2);ctx.stroke();
 ctx.restore();
}
export function drawGreatsword(ctx,imgs,b){
 const op=b.phase==='dead'?clamp(1-(b.elapsed-1000)/500,0,1):1;if(op<=0)return;
 const s=144*SCALE,i=greatswordFrame(b);
 ctx.save();ctx.globalAlpha=op;ctx.translate(Math.round(b.x),Math.round(b.y));ctx.scale(-b.face,1);
 cell(ctx,imgs.greatsword,i,-s/2,-s*150/160,s,s);
 if(b.flashMs>0&&b.hp>0&&b.phase!=='hit'&&imgs['greatsword-hurt']){
  ctx.globalAlpha=.58*Math.min(1,b.flashMs/180);cell(ctx,imgs['greatsword-hurt'],i,-s/2,-s*150/160,s,s);
 }
 ctx.restore();
}
export function drawGreatswordEffects(ctx,imgs,effects,roomId){
 for(const fx of effects){
  if(fx.room!==roomId||fx.elapsed>=fx.duration)continue;
  const t=clamp(fx.elapsed/fx.duration,0,1);
  if(fx.kind==='greatsword-slash'){
   const i=Math.min(4,Math.floor(t*5));ctx.save();ctx.translate(fx.x,fx.y);ctx.scale(fx.aim?.x>0?-1:1,1);
   cell(ctx,imgs.greatswordfx,i,-110,-107,220,214);ctx.restore();
  }else if(fx.kind==='greatsword-shockwave'){
   const i=5+Math.min(4,Math.floor(t*5)),rx=fx.radiusX??GREATSWORD_RADIUS_X,ry=fx.radiusY??GREATSWORD_RADIUS_Y;
   ctx.save();ctx.globalAlpha=1-t*.7;
   cell(ctx,imgs.greatswordfx,i,fx.x-rx*1.15,fx.y-ry*1.45,rx*2.3,ry*2.9);ctx.restore();
  }
 }
}
