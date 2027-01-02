import {nudgeEnemy} from './combat.mjs?v=29';
import {orientedRectHitsPlayer,sectorHitsPlayer} from './player-hit-shapes.mjs?v=29';

// Frames in each atlas retain embedded weapons; only supplied effect sprites are separate.
export const MELEE_STAGGER_MS=400, MELEE_CORPSE_MS=1000, MELEE_FADE_MS=500;
export const SHIELD_GUARD_MS=4000, SHIELD_WINDUP_MS=480, SHIELD_PICKUP_MS=240, SHIELD_BLOCK_FX_MS=250;
export const VIKING_HP=14,VIKING_DAMAGE=2,KNIGHT_HP=14,KNIGHT_DAMAGE=3,SPEAR_HP=12,SPEAR_DAMAGE=3,SHIELD_HP=16;
const specs={
 viking:{hp:VIKING_HP,speed:160,sight:600,contact:76,range:105,cols:6,attackMS:120,attackFrames:6,recovery:550,dyingFrames:6,deathStart:18},
 knight:{hp:KNIGHT_HP,speed:155,sight:570,contact:82,range:108,cols:5,attackMS:150,attackFrames:5,recovery:625,dyingFrames:5,deathStart:15},
 spear:{hp:SPEAR_HP,speed:147,sight:620,contact:132,range:184,cols:5,attackMS:160,attackFrames:5,recovery:700,dyingFrames:5,deathStart:15},
 shield:{hp:SHIELD_HP,speed:127,sight:580,contact:96,range:0,cols:6,attackMS:120,attackFrames:4,recovery:1000,dyingFrames:4,deathStart:20}
};
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const spec=b=>specs[b.kind];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export const meleeScale=b=>1;
function make(kind,x,y){
 const hp=specs[kind].hp;
 return {kind,x,y,hp,maxHp:hp,phase:'idle',elapsed:0,face:-1,aim:{x:-1,y:0},flashMs:0,readyMs:450,attack:null};
}
export function createViking(x=660,y=350){return make('viking',x,y);}
export function createKnight(x=660,y=350){return make('knight',x,y);}
export function createSpear(x=660,y=350){return make('spear',x,y);}
export function createShield(x=660,y=350){return make('shield',x,y);}
function faceAt(b,p){
 const dx=p.x-b.x,dy=p.y-b.y,n=Math.hypot(dx,dy);
 if(n>1e-6)b.aim={x:dx/n,y:dy/n};
 if(Math.abs(dx)>1)b.face=dx>0?1:-1;
}
function phase(b,name){if(b.phase!==name){b.phase=name;b.elapsed=0;}}
function chase(b,room,p,dt){
 const s=spec(b),d=distance(b,p),step=Math.min(s.speed*dt,Math.max(0,d-s.contact+2));
 if(d<1e-6||step<=0)return false;
 faceAt(b,p);const ox=b.x,oy=b.y;
 b.x=clamp(b.x+b.aim.x*step,room.wall.left+30,room.w-room.wall.right-30);
 b.y=clamp(b.y+b.aim.y*step,room.wall.top+21,room.h-room.wall.bottom-21);
 return distance(b,{x:ox,y:oy})>1e-6;
}
function startAttack(b,p,onEffect){
 faceAt(b,p);
 b.attack={origin:{x:b.x,y:b.y},aim:{...b.aim},hits:0,fx:0,cancelled:false};
 phase(b,b.kind==='shield'?'plant':'attack');
 if(b.kind==='spear'){
  const a=b.attack,m=spec(b).attackMS;
  onEffect('spear-thrust',a.origin.x+a.aim.x*100,a.origin.y-58+a.aim.y*100,
   {aim:a.aim,duration:3*m+380,windup:3*m,attackState:a});
 }
}
function strikeInRange(b,p,narrow=false){
 const a=b.attack,s=spec(b),x=a.origin.x,y=a.origin.y-(narrow?58:60);
 // Actual swing/thrust centerline is rendered at this height, not on the feet.
 // Preserve locked aim and blade range, but test against the visible body.
 return narrow?orientedRectHitsPlayer(p,x,y,a.aim.x,a.aim.y,s.range,29)
  :sectorHitsPlayer(p,x,y,a.aim.x,a.aim.y,s.range,.24);
}
function advanceAttack(b,p,onDamage,onEffect){
 const a=b.attack,s=spec(b),ms=s.attackMS;
 if(!a){phase(b,'idle');return;}
 // Lock the strike origin and facing to the telegraphed direction for each attack.
 if(b.kind==='viking'){
  // The raised poses are frames 7 and 10, extension is frames 8 and 11.
  const deadlines=[ms,ms*4];
  for(let i=0;i<2;i++){
   const bit=1<<i;
   if(!(a.fx&bit)&&b.elapsed>=deadlines[i]-75){
    a.fx|=bit;
    onEffect(i?'viking-swing2':'viking-swing1',a.origin.x+a.aim.x*50,a.origin.y-60+a.aim.y*50,{aim:a.aim,duration:250});
   }
   if(!(a.hits&bit)&&b.elapsed>=deadlines[i]){
    a.hits|=bit;
    if(strikeInRange(b,p))onDamage(VIKING_DAMAGE);
   }
  }
 }else if(b.kind==='knight'){
  if(!a.fx&&b.elapsed>=ms*3-125){
   a.fx=1;onEffect('knight-swing',a.origin.x+a.aim.x*54,a.origin.y-60+a.aim.y*54,{aim:a.aim,duration:320});
  }
  if(!a.hits&&b.elapsed>=ms*3){a.hits=1;if(strikeInRange(b,p))onDamage(KNIGHT_DAMAGE);}
 }else if(b.kind==='spear'){
  // First three FX frames are a telegraph only. Hit once during the thrust (frame 9).
  if(!a.hits&&b.elapsed>=ms*3){a.hits=1;if(strikeInRange(b,p,true))onDamage(SPEAR_DAMAGE);}
 }
 if(b.elapsed>=s.attackFrames*ms){b.attack=null;phase(b,'recover');b.readyMs=s.recovery;}
}
export function advanceMelee(b,room,p,dt,onDamage=()=>{},onEffect=()=>{}){
 const s=spec(b),ms=Math.max(0,dt*1000);
 b.elapsed+=ms;b.flashMs=Math.max(0,b.flashMs-ms);b.readyMs=Math.max(0,b.readyMs-ms);
 if(b.phase==='dead'){b.elapsed=Math.min(b.elapsed,MELEE_CORPSE_MS+MELEE_FADE_MS);return;}
 if(b.phase==='dying'){
  if(b.elapsed>=s.dyingFrames*100){b.phase='dead';b.elapsed-=s.dyingFrames*100;}
  return;
 }
 if(b.phase==='hit'){
  if(b.elapsed>=MELEE_STAGGER_MS)phase(b,'idle');
  return;
 }
 if(b.phase==='plant'){
  if(b.elapsed>=SHIELD_WINDUP_MS){
   phase(b,'guard');onEffect('shield-slam',b.x+b.face*30,b.y-14,{face:b.face,duration:420});
  }
  return;
 }
 if(b.phase==='guard'){
  // Do not update aim, facing, or position while the shield is planted.
  if(b.elapsed>=SHIELD_GUARD_MS)phase(b,'unplant');
  return;
 }
 if(b.phase==='unplant'){
  if(b.elapsed>=SHIELD_PICKUP_MS){phase(b,'recover');b.readyMs=s.recovery;}
  return;
 }
 if(b.phase==='attack'){advanceAttack(b,p,onDamage,onEffect);return;}
 if(b.phase==='recover'){
  if(b.readyMs>0)return;
  phase(b,'idle');
 }
 const d=distance(b,p);
 if(d>s.sight&&b.phase==='idle')return;
 if(d<=s.contact&&b.readyMs<=0){startAttack(b,p,onEffect);return;}
 if(d>s.contact){if(chase(b,room,p,dt))phase(b,'run');else phase(b,'idle');}
 else {faceAt(b,p);phase(b,'idle');}
}
export function meleeBlocks(b,fx){
 if(b.kind!=='shield'||b.phase!=='guard'||b.hp<=0||!fx.aim)return false;
 // Incoming sword direction is opposite the direction of the attacker from
 // the guard. Rear and oblique side attacks do not intersect the shield.
 return (fx.aim.x/(Math.hypot(fx.aim.x,fx.aim.y)||1))*b.face<-.5;
}
export function shieldBlockEffect(b){return {kind:'shield-block',x:b.x+b.face*30,y:b.y-60,face:b.face,duration:SHIELD_BLOCK_FX_MS};}
export function receiveMeleeStrike(b,room,fx,damage){
 if(b.hp<=0||b.phase==='dead'||b.phase==='dying'||meleeBlocks(b,fx))return 0;
 const dealt=Math.min(b.hp,Math.max(0,damage));if(!dealt)return 0;
 b.hp-=dealt;b.flashMs=250;const stagger=fx.stage===3;
 // A planted shield is immobile for its full four seconds, even when
 // rear strikes fill the poise meter; only death can end the guard early.
 if(b.phase!=='guard')nudgeEnemy(b,room,fx.aim,30,21,stagger?12:6);
 if(b.hp<=0||(stagger&&b.phase!=='guard')){
  if(b.attack)b.attack.cancelled=true;
  b.attack=null;
  phase(b,b.hp<=0?'dying':'hit');
 }
 return dealt;
}
export function meleeFrame(b){
 const s=spec(b);
 if(b.phase==='dead')return s.deathStart+s.dyingFrames-1;
 if(b.phase==='dying')return s.deathStart+Math.min(s.dyingFrames-1,Math.floor(b.elapsed/100));
 if(b.kind==='shield'){
  if(b.phase==='plant')return 6+Math.min(3,Math.floor(b.elapsed/(SHIELD_WINDUP_MS/4)));
  if(b.phase==='guard')return 10+Math.floor(b.elapsed/240)%4;
  if(b.phase==='unplant')return 14+Math.min(1,Math.floor(b.elapsed/(SHIELD_PICKUP_MS/2)));
  if(b.phase==='hit')return 16+Math.min(3,Math.floor(b.elapsed/100));
 }else if(b.kind==='viking'){
  if(b.phase==='attack')return 6+Math.min(5,Math.floor(b.elapsed/s.attackMS));
  if(b.phase==='recover')return 12;
  if(b.phase==='hit')return 13+Math.min(4,Math.floor(b.elapsed/80));
 }else{
  if(b.phase==='attack')return 5+Math.min(4,Math.floor(b.elapsed/s.attackMS));
  if(b.phase==='hit')return 10+Math.min(4,Math.floor(b.elapsed/80));
 }
 if(b.phase==='run')return s.cols===6?2+Math.floor(b.elapsed/95)%4:[2,3,4,3][Math.floor(b.elapsed/95)%4];
 return Math.floor(b.elapsed/180)%2;
}
export function meleeOpacity(b){return b.phase==='dead'?clamp(1-(b.elapsed-MELEE_CORPSE_MS)/MELEE_FADE_MS,0,1):1;}
function cell(ctx,img,i,cols,x,y,w,h,cw=160,ch=160){
 if(img)ctx.drawImage(img,(i%cols)*cw,Math.floor(i/cols)*ch,cw,ch,x,y,w,h);
}
export function drawMelee(ctx,imgs,b){
 const op=meleeOpacity(b);if(op<=0)return;
 const frame=meleeFrame(b),s=spec(b),spear=b.kind==='spear',cw=spear?288:160;
 const w=cw*.9,h=144,x=spear?-187.2:-72;
 // Spear atlas uses a wider cell, with its body foot anchor at (208,150).
 ctx.save();ctx.globalAlpha=op;ctx.translate(Math.round(b.x),Math.round(b.y));ctx.scale(-b.face,1);
 cell(ctx,imgs[b.kind],frame,s.cols,x,-135,w,h,cw);
 if(b.flashMs>0&&b.phase!=='hit'&&b.hp>0&&imgs[b.kind+'-hurt']){
  ctx.globalAlpha=.58*Math.min(1,b.flashMs/180);cell(ctx,imgs[b.kind+'-hurt'],frame,s.cols,x,-135,w,h,cw);
 }
 ctx.restore();
}
function oriented(ctx,imgs,fx,img,i,w,h){
 ctx.save();ctx.translate(Math.round(fx.x),Math.round(fx.y));ctx.rotate(Math.atan2(fx.aim.y,fx.aim.x)-Math.PI);
 cell(ctx,imgs[img],i,5,-w/2,-h/2,w,h);ctx.restore();
}
export function drawMeleeEffects(ctx,imgs,effects,room){
 for(const fx of effects){
  if(fx.room!==room||fx.elapsed>=fx.duration)continue;
  const t=fx.elapsed/fx.duration;
  if(fx.kind==='viking-swing1'||fx.kind==='viking-swing2'){
   const i=(fx.kind==='viking-swing2'?5:0)+Math.min(4,Math.floor(t*5));
   oriented(ctx,imgs,fx,'vikingfx',i,132,132);
  }else if(fx.kind==='knight-swing'){
   oriented(ctx,imgs,fx,'knightfx',Math.min(9,Math.floor(t*10)),134,134);
  }else if(fx.kind==='spear-thrust'){
   // Hide a canceled telegraph, but allow an already executed thrust to fade.
   if(fx.attackState?.cancelled&&!fx.attackState.hits)continue;
   const windup=fx.windup,after=fx.elapsed-windup;
   const i=after<0?Math.min(2,Math.floor(fx.elapsed/windup*3))
    :after<180?3+Math.min(2,Math.floor(after/60)):6+Math.min(3,Math.floor((after-180)/50));
   oriented(ctx,imgs,fx,'spearfx',i,198,111);
  }else if(fx.kind==='shield-slam'||fx.kind==='shield-block'){
   const i=fx.kind==='shield-slam'?Math.min(5,Math.floor(t*6)):6+Math.min(3,Math.floor(t*4));
   ctx.save();ctx.translate(Math.round(fx.x),Math.round(fx.y));ctx.scale(-(fx.face??-1),1);
   cell(ctx,imgs.shieldfx,i,5,-52,-52,104,104);ctx.restore();
  }
 }
}
