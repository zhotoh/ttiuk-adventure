import {nudgeEnemy} from './combat.mjs?v=28';

// All sprite and effects atlases have 160px square cells. Frame numbers in
// the artist's sheet are one-based; frame helpers below return zero-based.
export const HEALER_HP=8, HEALER_HEAL=2, HEALER_RANGE=300, HEALER_SIGHT=580,
 HEALER_SPEED=135, HEALER_CAST_FRAME_MS=160, HEALER_COOLDOWN_MS=3000;
export const SPIDER_HP=9, SPIDER_SPEED=162, SPIDER_SIGHT=560, SPIDER_TOUCH=53*.7,
 SPIDER_WEB_FRAME_MS=125, SPIDER_WEB_INTERVAL_MS=4000, SPIDER_WEB_LIFETIME_MS=9000,
 SPIDER_WEB_FADE_MS=440, SPIDER_WEB_RX=70, SPIDER_WEB_RY=45, SPIDER_WEB_SLOW=.5,
 SPIDER_BITE_FRAME_MS=135, SPIDER_BITE_COOLDOWN_MS=1200, SPIDER_POISON_TICKS=3;
export const SUPPORT_STAGGER_MS=400, SUPPORT_DYING_MS=500, SUPPORT_CORPSE_MS=1000, SUPPORT_FADE_MS=500;

const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const roomId=r=>typeof r==='string'?r:r?.id;
const gap=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
const biteDistance=(b,p)=>Math.hypot(p.x-b.x,(p.y-b.y)*1.35);
const base=(kind,x,y,hp)=>({kind,x,y,hp,maxHp:hp,phase:'idle',elapsed:0,face:-1,
 flashMs:0,aim:{x:-1,y:0}});
export function createHealer(x=660,y=350){
 return {...base('healer',x,y,HEALER_HP),readyMs:0,castResolved:false};
}
export function createSpider(x=660,y=350){
 return {...base('spider',x,y,SPIDER_HP),webReadyMs:1300,biteReadyMs:0,
  webTarget:null,webPlaced:false,biteResolved:false};
}
export function supportScale(b){return b.kind==='spider'?.82*.7:1;}
const radii=b=>b.kind==='spider'?{x:26*.7,y:19*.7}:{x:28,y:20};
const enter=(b,phase)=>{if(b.phase!==phase){b.phase=phase;b.elapsed=0;}};
function face(b,p){
 const dx=p.x-b.x,dy=p.y-b.y,n=Math.hypot(dx,dy);
 if(n>1e-6)b.aim={x:dx/n,y:dy/n};
 if(Math.abs(dx)>1)b.face=dx>0?1:-1;
}
function move(b,room,p,step){
 if(step<=0)return false;
 face(b,p);
 const r=radii(b),ox=b.x,oy=b.y;
 b.x=clamp(b.x+b.aim.x*step,room.wall.left+r.x,room.w-room.wall.right-r.x);
 b.y=clamp(b.y+b.aim.y*step,room.wall.top+r.y,room.h-room.wall.bottom-r.y);
 return Math.hypot(b.x-ox,b.y-oy)>.01;
}
function woundTargets(b,allies,range){
 const unique=new Set();
 return (allies||[]).filter(e=>{
  const a=e?.b;
  if(!a||a===b||unique.has(a)||!Number.isFinite(a.hp)||!Number.isFinite(a.maxHp)||
     a.hp<=0||a.maxHp<=a.hp||a.phase==='dead'||a.phase==='dying'||gap(b,a)>range)return false;
  unique.add(a);return true;
 }).map(e=>e.b).sort((a,c)=>(a.hp/a.maxHp-c.hp/c.maxHp)||gap(b,a)-gap(b,c));
}
const canBite=(b,p)=>biteDistance(b,p)<=SPIDER_TOUCH;
function beginHeal(b,target,onEffect){
 face(b,target);enter(b,'heal');b.castResolved=false;b.readyMs=HEALER_COOLDOWN_MS;
 onEffect('healer-charge',b.x,b.y-65,{duration:HEALER_CAST_FRAME_MS*3});
}
function retreat(b,room,p,step){
 if(step<=0)return false;
 const r=radii(b),ox=b.x,oy=b.y;
 const dx=b.x-p.x,dy=b.y-p.y;
 const theta=Math.hypot(dx,dy)>.01?Math.atan2(dy,dx):(b.face===1?0:Math.PI);
 let best=null;
 // A blocked direct retreat becomes a slide along the wall. Choose the
 // direction that maximizes distance from the player without crossing walls.
 for(const offset of [0,Math.PI/4,-Math.PI/4,Math.PI/2,-Math.PI/2,3*Math.PI/4,-3*Math.PI/4]){
  const a=theta+offset;
  const x=clamp(ox+Math.cos(a)*step,room.wall.left+r.x,room.w-room.wall.right-r.x);
  const y=clamp(oy+Math.sin(a)*step,room.wall.top+r.y,room.h-room.wall.bottom-r.y);
  const moved=Math.hypot(x-ox,y-oy),d=Math.hypot(x-p.x,y-p.y);
  if(moved>.01&&d>Math.hypot(dx,dy)+.001&&(!best||d>best.d))best={x,y,d,moved};
 }
 if(!best)return false;
 b.aim={x:(best.x-ox)/best.moved,y:(best.y-oy)/best.moved};
 if(Math.abs(best.x-ox)>.01)b.face=best.x>ox?1:-1;
 b.x=best.x;b.y=best.y;return true;
}
function advanceHealer(b,room,p,dt,onEffect,allies){
 if(b.phase==='heal'){
  if(!b.castResolved&&b.elapsed>=HEALER_CAST_FRAME_MS*3){
   b.castResolved=true;
   // Recheck at impact: only living wounded targets still within range qualify.
   const targets=woundTargets(b,allies,HEALER_RANGE).slice(0,2);
   for(const t of targets){
    t.hp=Math.min(t.maxHp,t.hp+HEALER_HEAL);
    const y=t.y-56*supportScale(t);
    onEffect('healer-beam',b.x,b.y-65,{toX:t.x,toY:y,duration:440});
    onEffect('healer-cross',t.x,y,{duration:550});
   }
  }
  if(b.elapsed>=HEALER_CAST_FRAME_MS*5)enter(b,'idle');
  return;
 }
 const near=woundTargets(b,allies,HEALER_RANGE);
 if(b.readyMs<=0&&near.length){beginHeal(b,near[0],onEffect);return;}
 // The healer avoids the player at all other times; it never approaches
 // enemies to deal damage and never stands still merely for cooldown.
 enter(b,retreat(b,room,p,HEALER_SPEED*dt)?'run':'idle');
}
function beginWeb(b,onEffect){
 enter(b,'web');b.webTarget={x:b.x,y:b.y};b.webPlaced=false;
 b.webReadyMs=SPIDER_WEB_INTERVAL_MS;
 onEffect('web-install',b.x,b.y,{duration:SPIDER_WEB_FRAME_MS*3});
}
function beginBite(b,p){
 face(b,p);enter(b,'attack');b.biteResolved=false;b.biteReadyMs=SPIDER_BITE_COOLDOWN_MS;
}
function advanceSpider(b,room,p,dt,onEffect,onHazard,onPoison){
 if(b.phase==='web'){
  // Exactly on entry to frame ten, after all six installation FX cells.
  if(!b.webPlaced&&b.elapsed>=SPIDER_WEB_FRAME_MS*3){
   b.webPlaced=true;
   onHazard({kind:'spider-web',room:roomId(room),x:b.webTarget.x,y:b.webTarget.y,
    elapsed:0,lifetime:SPIDER_WEB_LIFETIME_MS,fade:SPIDER_WEB_FADE_MS,
    rx:SPIDER_WEB_RX,ry:SPIDER_WEB_RY});
  }
  if(b.elapsed>=SPIDER_WEB_FRAME_MS*5){b.webTarget=null;enter(b,'idle');}
  return;
 }
 if(b.phase==='attack'){
  if(!b.biteResolved&&b.elapsed>=SPIDER_BITE_FRAME_MS*2){
   b.biteResolved=true;
   const aim={...b.aim};
   onEffect('spider-bite',b.x+aim.x*27*.7,b.y-22*.7+aim.y*27*.7,{aim,duration:340});
   if(canBite(b,p))onPoison(SPIDER_POISON_TICKS);
  }
  if(b.elapsed>=SPIDER_BITE_FRAME_MS*4)enter(b,'idle');
  return;
 }
 const d=biteDistance(b,p);
 if(b.webReadyMs<=0&&d<=SPIDER_SIGHT){face(b,p);beginWeb(b,onEffect);return;}
 if(canBite(b,p)){
  face(b,p);
  if(b.biteReadyMs<=0)beginBite(b,p);else enter(b,'idle');
  return;
 }
 if(d>SPIDER_SIGHT){enter(b,'idle');return;}
 const n=gap(b,p),step=Math.min(SPIDER_SPEED*dt,Math.max(0,n*(1-(SPIDER_TOUCH-3)/d)));
 enter(b,move(b,room,p,step)?'run':'idle');
 if(canBite(b,p)&&b.biteReadyMs<=0)beginBite(b,p);
}
export function advanceSupport(b,room,p,dt,onDamage=()=>{},onEffect=()=>{},onHazard=()=>{},onPoison=()=>{},allies=[]){
 // onDamage intentionally unwired: healers deal no damage, spiders only poison.
 const safeDt=Math.max(0,dt),ms=safeDt*1000;
 b.elapsed+=ms;b.flashMs=Math.max(0,b.flashMs-ms);
 if(b.phase==='dead'){b.elapsed=Math.min(b.elapsed,SUPPORT_CORPSE_MS+SUPPORT_FADE_MS);return;}
 if(b.phase==='dying'){
  if(b.elapsed>=SUPPORT_DYING_MS){const extra=b.elapsed-SUPPORT_DYING_MS;enter(b,'dead');b.elapsed=Math.min(extra,SUPPORT_CORPSE_MS+SUPPORT_FADE_MS);}
  return;
 }
 if(b.kind==='spider'){
  b.webReadyMs=Math.max(0,b.webReadyMs-ms);b.biteReadyMs=Math.max(0,b.biteReadyMs-ms);
 }else b.readyMs=Math.max(0,b.readyMs-ms);
 if(b.phase==='hit'){
  if(b.elapsed>=SUPPORT_STAGGER_MS)enter(b,'idle');
  return;
 }
 if(b.kind==='healer')advanceHealer(b,room,p,safeDt,onEffect,allies);
 else if(b.kind==='spider')advanceSpider(b,room,p,safeDt,onEffect,onHazard,onPoison);
}
export function receiveSupportStrike(b,room,fx,damage){
 if(b.hp<=0||b.phase==='dying'||b.phase==='dead')return 0;
 const dealt=Math.min(b.hp,Math.max(0,damage));if(!dealt)return 0;
 b.hp-=dealt;b.flashMs=250;
 const r=radii(b),stagger=fx.stage===3;
 nudgeEnemy(b,room,fx.aim,r.x,r.y,stagger?12:6);
 if(b.hp<=0){b.webTarget=null;enter(b,'dying');}
 else if(stagger){b.webTarget=null;enter(b,'hit');b.elapsed=0;}
 return dealt;
}
export function supportFrame(b){
 const spider=b.kind==='spider';
 if(b.phase==='dead')return spider?23:19;
 if(b.phase==='dying')return (spider?19:15)+Math.min(4,Math.floor(b.elapsed/100));
 if(b.phase==='hit')return (spider?15:10)+Math.min(spider?3:4,Math.floor(b.elapsed/(spider?100:80)));
 if(b.phase==='heal')return 5+Math.min(4,Math.floor(b.elapsed/HEALER_CAST_FRAME_MS));
 if(b.phase==='web')return 6+Math.min(4,Math.floor(b.elapsed/SPIDER_WEB_FRAME_MS));
 if(b.phase==='attack')return 11+Math.min(3,Math.floor(b.elapsed/SPIDER_BITE_FRAME_MS));
 if(b.phase==='run')return Math.floor(b.elapsed/105)%(spider?6:5);
 return Math.floor(b.elapsed/200)%(spider?6:5);
}
export function supportOpacity(b){
 return b.phase==='dead'?clamp(1-(b.elapsed-SUPPORT_CORPSE_MS)/SUPPORT_FADE_MS,0,1):1;
}
function cell(ctx,img,i,cols,x,y,w,h){
 if(!img)return;
 ctx.drawImage(img,(i%cols)*160,Math.floor(i/cols)*160,160,160,x,y,w,h);
}
function frameOf(fx,n){return Math.max(0,Math.min(n-1,Math.floor(fx.elapsed/fx.duration*n)));}
export function drawSupport(ctx,imgs,b){
 const opacity=supportOpacity(b);if(opacity<=0)return;
 const i=supportFrame(b),size=144*supportScale(b),cols=b.kind==='spider'?6:5;
 ctx.save();ctx.globalAlpha=opacity;ctx.translate(Math.round(b.x),Math.round(b.y));ctx.scale(-b.face,1);
 cell(ctx,imgs[b.kind],i,cols,-size/2,-size*150/160,size,size);
 if(b.flashMs>0&&b.hp>0&&b.phase!=='hit'&&imgs[b.kind+'-hurt']){
  ctx.globalAlpha=.58*Math.min(1,b.flashMs/180);
  cell(ctx,imgs[b.kind+'-hurt'],i,cols,-size/2,-size*150/160,size,size);
 }
 ctx.restore();
}
// Hazards do not retain an owner reference: killing the spider does not destroy
// its placed webs. Every room's clock advances, including while out of view.
export function advanceSupportHazards(hazards,dt){
 const ms=Math.max(0,dt)*1000;
 for(const h of hazards)h.elapsed+=ms;
 return hazards.filter(h=>h.elapsed<h.lifetime+h.fade);
}
export function webSlowFactor(hazards,room,p){
 return hazards.some(h=>h.kind==='spider-web'&&h.room===roomId(room)&&h.elapsed<h.lifetime&&
  ((p.x-h.x)/h.rx)**2+((p.y-h.y)/h.ry)**2<=1)?SPIDER_WEB_SLOW:1;
}
export function drawSupportHazards(ctx,imgs,hazards,room){
 for(const h of hazards){
  if(h.kind!=='spider-web'||h.room!==roomId(room)||h.elapsed>=h.lifetime+h.fade)continue;
  const i=h.elapsed<h.lifetime?6:7+Math.min(3,Math.floor((h.elapsed-h.lifetime)/h.fade*4));
  // Fitting the web graphic to this ellipse keeps the actual slow zone obvious.
  cell(ctx,imgs.webfx,i,4,h.x-h.rx,h.y-h.ry,h.rx*2,h.ry*2);
 }
}
export function drawSupportEffects(ctx,imgs,effects,room){
 for(const fx of effects){
  if(fx.room!==roomId(room)||fx.elapsed>=fx.duration)continue;
  const x=Math.round(fx.x),y=Math.round(fx.y);
  if(fx.kind==='healer-charge'){
   cell(ctx,imgs.healerfx,frameOf(fx,6),6,x-82,y-82,164,164);
  }else if(fx.kind==='healer-beam'){
   const dx=fx.toX-fx.x,dy=fx.toY-fx.y,n=Math.hypot(dx,dy);
   if(n<.5)continue;
   ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(dy,dx));
   cell(ctx,imgs.healerfx,6+frameOf(fx,6),6,0,-38,n,76);ctx.restore();
  }else if(fx.kind==='healer-cross'){
   cell(ctx,imgs.healerfx,12+frameOf(fx,6),6,x-60,y-60,120,120);
  }else if(fx.kind==='web-install'){
   cell(ctx,imgs.webfx,frameOf(fx,6),4,x-SPIDER_WEB_RX,y-SPIDER_WEB_RY,2*SPIDER_WEB_RX,2*SPIDER_WEB_RY);
  }else if(fx.kind==='spider-bite'){
   ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(fx.aim.y,fx.aim.x)-Math.PI);
   cell(ctx,imgs.webfx,11+frameOf(fx,5),4,-47*.7,-47*.7,94*.7,94*.7);ctx.restore();
  }
 }
}
