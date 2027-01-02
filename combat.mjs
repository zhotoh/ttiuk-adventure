import {segmentHitsPlayerBody} from './player-hitbox.mjs?v=29';
// Integer gameplay resources; max/min and current can be updated independently.
export const STAT_KEYS=['health','shield','mana'];
export const SHIELD_REGEN_DELAY_MS=4000, SHIELD_REGEN_INTERVAL_MS=1000, HUD_DELTA_MS=1100;
export const FULL_CHARGE_KILL_MANA=10, POISON_TICK_MS=1000;
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const stat=(max)=>({min:0,max,value:max,baseRange:max});
export function createStats(){
 return {health:stat(6),shield:stat(5),mana:stat(100),manaTick:0,hurtMs:0,shieldNext:SHIELD_REGEN_DELAY_MS,poison:[],
  deltas:Object.fromEntries(STAT_KEYS.map(key=>[key,{plus:{amount:0,ms:0},minus:{amount:0,ms:0}}]))};
}
export function setStat(stats,key,{min,max,value}={}){
 const s=stats[key];
 if(!STAT_KEYS.includes(key))throw new Error('Unknown stat');
 const previous=s.value;
 s.min=Number.isFinite(min)?min:s.min;
 s.max=Math.max(s.min,Number.isFinite(max)?max:s.max);
 s.value=clamp(Number.isFinite(value)?value:s.value,s.min,s.max);
 const change=s.value-previous;
 if(change){
  const slot=stats.deltas[key][change>0?'plus':'minus'];
  slot.amount=(slot.ms>HUD_DELTA_MS-650?slot.amount:0)+Math.abs(change);slot.ms=HUD_DELTA_MS;
 }
 return s;
}
export function statFraction(s){return s.max>s.min?clamp((s.value-s.min)/(s.max-s.min),0,1):0;}
export function advanceStats(stats,dt){
 const ms=dt*1000;stats.hurtMs=Math.max(0,stats.hurtMs-ms);
 for(const key of STAT_KEYS)for(const sign of ['plus','minus']){
  const slot=stats.deltas[key][sign];slot.ms=Math.max(0,slot.ms-ms);if(!slot.ms)slot.amount=0;
 }
 // The first shield point returns at four seconds; then exactly one per second.
 stats.shieldNext-=ms;
 if(stats.shieldNext<=1e-6){
  if(stats.shield.value<stats.shield.max){
   const count=1+Math.floor(Math.max(0,-stats.shieldNext+1e-6)/SHIELD_REGEN_INTERVAL_MS);
   setStat(stats,'shield',{value:stats.shield.value+count});
   stats.shieldNext+=count*SHIELD_REGEN_INTERVAL_MS;
  }else stats.shieldNext=SHIELD_REGEN_INTERVAL_MS;
 }
 stats.manaTick+=ms;
 const ticks=Math.floor((stats.manaTick+1e-6)/1000);
 if(ticks>0){stats.manaTick=Math.max(0,stats.manaTick-ticks*1000);setStat(stats,'mana',{value:stats.mana.value+ticks});}
 for(const poison of stats.poison){
  poison.next-=ms;
  while(poison.remaining>0&&poison.next<=1e-6){
   damagePlayer(stats,1);poison.remaining--;poison.next+=POISON_TICK_MS;
  }
 }
 stats.poison=stats.poison.filter(poison=>poison.remaining>0);
}
export function applyPoison(stats,ticks=3){
 if(ticks>0)stats.poison.push({remaining:ticks,next:POISON_TICK_MS});
}
export function awardChargedKill(stats,fx){
 if(fx.stage!==3||!fx.charged)return 0;
 const before=stats.mana.value;
 setStat(stats,'mana',{value:before+FULL_CHARGE_KILL_MANA});
 return stats.mana.value-before;
}
export const PLAYER_HURT_MS=260;
export function damagePlayer(stats,amount){
 const shield=Math.min(amount,Math.max(0,stats.shield.value-stats.shield.min));
 setStat(stats,'shield',{value:stats.shield.value-shield});
 setStat(stats,'health',{value:stats.health.value-(amount-shield)});
 stats.hurtMs=PLAYER_HURT_MS;stats.shieldNext=SHIELD_REGEN_DELAY_MS;
}
export function cameraShake(stats,clock){
 const a=Math.min(1,stats.hurtMs/PLAYER_HURT_MS)*4;
 return {x:Math.sin(clock*.105)*a,y:Math.cos(clock*.083)*a*.65};
}
// At most two nonrefundable instalments, at .5 and 1 second. No extra cost after full charge.
export function payCharge(stats,charge,now){
 if(!charge||charge.released||charge.insufficient)return;
 const due=Math.min(2,Math.max(0,Math.floor((now-charge.pressedAt)/500)));
 charge.paidSteps??=0;
 while(charge.paidSteps<due){
  if(stats.mana.value-stats.mana.min<10){charge.insufficient=true;break;}
  setStat(stats,'mana',{value:stats.mana.value-10});charge.paidSteps++;
 }
}
// Swept boar body: three overlapping disks cover its broad horizontal torso.
// Collision follows the visible body rather than the player's feet.
export function dashHitsPlayer(x0,y0,x1,y1,player){
 for(const x of [-27,0,27])if(segmentHitsPlayerBody(player,x0+x,y0-57,x1+x,y1-57,26))return true;
 return false;
}
// The supplied three-row wooden artwork is horizontally sliced only in the fill section.
// Labels and endcaps keep their shape when a maximum is later upgraded.
const LABELS=['VIT','SHD','MNA'];
const ROWS=[{top:0,bottom:123.5,y:52.5,h:53.5},{top:123.5,bottom:207,y:136,h:53.5},{top:207,bottom:318,y:219.5,h:53}];
const FILL_X=272.5,FILL_W=560,RIGHT_X=832.5,FRAME_W=882,SCALE=.34;
export function hudBarWidth(s){return clamp(FILL_W*SCALE*(s.max-s.min)/s.baseRange,30,605);}
const DELTA_W=28,DELTA_GAP=4,DELTA_EXTRA=2*DELTA_W+3*DELTA_GAP;
export function drawHUD(ctx,imgs,stats){
 const x=14,y=14,f=imgs['hud-frame'],bars=imgs['hud-bars'];
 ctx.save();ctx.imageSmoothingEnabled=false;ctx.textAlign='center';ctx.textBaseline='middle';
 for(let i=0;i<3;i++){
  const r=ROWS[i],s=stats[STAT_KEYS[i]],w=hudBarWidth(s),h=(r.bottom-r.top)*SCALE,dy=y+r.top*SCALE;
  const fillX=x+FILL_X*SCALE,fillY=y+r.y*SCALE,fillH=r.h*SCALE;
  ctx.drawImage(f,0,r.top,FILL_X,r.bottom-r.top,x,dy,FILL_X*SCALE,h);
  ctx.drawImage(f,FILL_X,r.top,FILL_W,r.bottom-r.top,fillX,dy,w+DELTA_EXTRA,h);
  ctx.drawImage(f,RIGHT_X,r.top,FRAME_W-RIGHT_X,r.bottom-r.top,fillX+w+DELTA_EXTRA,dy,(FRAME_W-RIGHT_X)*SCALE,h);
  ctx.fillStyle='#080605';ctx.fillRect(fillX,fillY,w,fillH);
  const fraction=statFraction(s);
  if(fraction>0)ctx.drawImage(bars,0,28*i,400*fraction,28,fillX,fillY,w*fraction,fillH);
  const cy=fillY+fillH/2;
  ctx.font='900 13px Georgia, serif';ctx.fillStyle='#482314';ctx.fillText(LABELS[i],x+146.5*SCALE,cy);
  ctx.font='bold 13px monospace';ctx.lineWidth=2.5;ctx.strokeStyle='#23130f';
  const value=s.value+'/'+s.max;ctx.strokeText(value,fillX+w/2,cy);ctx.fillStyle='#fff8e9';ctx.fillText(value,fillX+w/2,cy);
  // Retain two separate readouts even when both regeneration and a spend occur together.
  ctx.fillStyle='#edbf91';ctx.fillRect(fillX+w,fillY-1,DELTA_EXTRA,fillH+2);
  ['plus','minus'].forEach((sign,j)=>{
   const sx=fillX+w+DELTA_GAP+j*(DELTA_W+DELTA_GAP),slot=stats.deltas[STAT_KEYS[i]][sign],active=slot.ms>0;
   ctx.fillStyle='#522d1d';ctx.fillRect(sx,fillY-1,DELTA_W,fillH+2);
   ctx.fillStyle='#bd8d69';ctx.fillRect(sx+2,fillY+1,DELTA_W-4,fillH-2);
   const prefix=sign==='plus'?'+':'−';
   ctx.font='bold 12px monospace';ctx.fillStyle=active?(sign==='plus'?'#145522':'#a32119'):'#71482d';
   ctx.fillText(active?prefix+slot.amount:prefix,sx+DELTA_W/2,cy);
  });
 }
 ctx.restore();
}

// One number per registered hit; ballistic flight remains in world space.
export const STRIKE_DAMAGE=[2,1,4],CHARGED_DAMAGE=8;
export const strikeDamage=(fx,multiplier=1)=>Math.max(1,Math.round((fx.stage===3&&fx.charged?CHARGED_DAMAGE:STRIKE_DAMAGE[fx.stage-1])*multiplier));
export function createDamageNumber(room,x,y,value,random=Math.random){
 const direction=random()<.5?-1:1;
 return {room,x,y,value,vx:direction*(38+random()*90),vy:-145-random()*85,age:0,duration:.9};
}
export function advanceDamageNumbers(numbers,dt){
 for(const n of numbers){n.age+=dt;n.x+=n.vx*dt;n.y+=n.vy*dt+210*dt*dt;n.vy+=420*dt;}
 return numbers.filter(n=>n.age<n.duration);
}
export function drawDamageNumbers(ctx,numbers,room){
 ctx.save();ctx.font='900 24px monospace';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=4;
 for(const n of numbers){
  if(n.room!==room)continue;ctx.globalAlpha=Math.min(1,(n.duration-n.age)/.18);
  ctx.strokeStyle='#38221b';ctx.fillStyle='#fff5d8';ctx.strokeText(String(n.value),Math.round(n.x),Math.round(n.y));ctx.fillText(String(n.value),Math.round(n.x),Math.round(n.y));
 }
 ctx.restore();
}

// A six-unit impact displacement, without changing the enemy's action timer.
// Shift any active interpolation anchors too so hopping/hurt sprites cannot snap back.
export const NORMAL_KNOCKBACK=6;
export function nudgeEnemy(enemy,room,aim,rx,ry,amount=NORMAL_KNOCKBACK){
 if(!room||!aim)return {x:0,y:0};
 const n=Math.hypot(aim.x,aim.y)||1;
 const minX=room.wall.left+rx,maxX=room.w-room.wall.right-rx,minY=room.wall.top+ry,maxY=room.h-room.wall.bottom-ry;
 const x=clamp(enemy.x+aim.x/n*amount,minX,maxX),y=clamp(enemy.y+aim.y/n*amount,minY,maxY);
 const delta={x:x-enemy.x,y:y-enemy.y};enemy.x=x;enemy.y=y;
 for(const key of ['from','to','hitFrom','hitTo']){
  if(enemy[key]){enemy[key].x=clamp(enemy[key].x+delta.x,minX,maxX);enemy[key].y=clamp(enemy[key].y+delta.y,minY,maxY);}
 }
 return delta;
}

// Poise builds on successive hits. A stagger ends after 400ms; two seconds of immunity
// follows it. Boar preserves its separate three-second armor and charge immunity.
export const STAGGER_MS=400, STAGGER_IMMUNITY_MS=2000;
export const STAGGER_RESISTANCE={boar:6,slime:3,mushroom:4,goblin:4,dartGoblin:3,sparrow:3,chicken:4,cow:6,mouse:3,dog:4,viking:5,knight:5,spear:4,crow:3,ghost:3,mage:3,shield:6,healer:3,spider:4,bee:3,scarecrow:4,flail:6,crossbow:3,greatsword:6,toad:4};
export function resolveStagger(enemy,kind,fx,now){
 const resistance=STAGGER_RESISTANCE[kind]??4;
 const blocked=enemy.phase==='hit'||now<(enemy.staggerUntil??0)||(kind==='boar'&&(enemy.phase==='charge'||enemy.armorMs>0));
 if(now-(enemy.lastPoiseHit??-Infinity)>3000)enemy.poise=0;
 enemy.lastPoiseHit=now;
 if(blocked)return {...fx,stage:1};
 enemy.poise=(enemy.poise??0)+(fx.charged?(resistance<=4?resistance:4):fx.stage===3?3:1);
 if(enemy.poise<resistance)return {...fx,stage:1};
 enemy.poise=0;enemy.staggerUntil=now+STAGGER_MS+STAGGER_IMMUNITY_MS;
 return {...fx,stage:3};
}
