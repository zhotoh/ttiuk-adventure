// Integer gameplay resources; max/min and current can be updated independently.
export const STAT_KEYS=['health','shield','mana'];
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const stat=(max)=>({min:0,max,value:max,baseRange:max});
export function createStats(){
 return {health:stat(6),shield:stat(5),mana:stat(100),manaTick:0,hurtMs:0};
}
export function setStat(stats,key,{min,max,value}={}){
 const s=stats[key];
 if(!STAT_KEYS.includes(key))throw new Error('Unknown stat');
 s.min=Number.isFinite(min)?min:s.min;
 s.max=Math.max(s.min,Number.isFinite(max)?max:s.max);
 s.value=clamp(Number.isFinite(value)?value:s.value,s.min,s.max);
 return s;
}
export function statFraction(s){return s.max>s.min?clamp((s.value-s.min)/(s.max-s.min),0,1):0;}
export function advanceStats(stats,dt){
 const ms=dt*1000;stats.hurtMs=Math.max(0,stats.hurtMs-ms);
 stats.manaTick+=ms;
 const ticks=Math.floor((stats.manaTick+1e-6)/1000);
 if(ticks>0){stats.manaTick=Math.max(0,stats.manaTick-ticks*1000);setStat(stats,'mana',{value:stats.mana.value+ticks});}
}
export const PLAYER_HURT_MS=260;
export function damagePlayer(stats,amount){
 const shield=Math.min(amount,Math.max(0,stats.shield.value-stats.shield.min));
 setStat(stats,'shield',{value:stats.shield.value-shield});
 setStat(stats,'health',{value:stats.health.value-(amount-shield)});
 stats.hurtMs=PLAYER_HURT_MS;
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
// Segment-vs-ellipse in foot-anchor space: detects fast dashes without tunneling.
export function dashHitsPlayer(x0,y0,x1,y1,player){
 const ax=(x0-player.x)/68,ay=(y0-player.y)/41,bx=(x1-player.x)/68,by=(y1-player.y)/41;
 const dx=bx-ax,dy=by-ay,den=dx*dx+dy*dy;
 const t=den?clamp(-(ax*dx+ay*dy)/den,0,1):0;
 return (ax+dx*t)**2+(ay+dy*t)**2<=1;
}
// The supplied three-row wooden artwork is horizontally sliced only in the fill section.
// Labels and endcaps keep their shape when a maximum is later upgraded.
const LABELS=['VIT','SHD','MNA'];
const ROWS=[{top:0,bottom:123.5,y:52.5,h:53.5},{top:123.5,bottom:207,y:136,h:53.5},{top:207,bottom:318,y:219.5,h:53}];
const FILL_X=272.5,FILL_W=560,RIGHT_X=832.5,FRAME_W=882,SCALE=.34;
export function hudBarWidth(s){return clamp(FILL_W*SCALE*(s.max-s.min)/s.baseRange,30,605);}
export function drawHUD(ctx,imgs,stats){
 const x=14,y=14,f=imgs['hud-frame'],bars=imgs['hud-bars'];
 ctx.save();ctx.imageSmoothingEnabled=false;ctx.textAlign='center';ctx.textBaseline='middle';
 for(let i=0;i<3;i++){
  const r=ROWS[i],s=stats[STAT_KEYS[i]],w=hudBarWidth(s),h=(r.bottom-r.top)*SCALE,dy=y+r.top*SCALE;
  const fillX=x+FILL_X*SCALE,fillY=y+r.y*SCALE,fillH=r.h*SCALE;
  ctx.drawImage(f,0,r.top,FILL_X,r.bottom-r.top,x,dy,FILL_X*SCALE,h);
  ctx.drawImage(f,FILL_X,r.top,FILL_W,r.bottom-r.top,fillX,dy,w,h);
  ctx.drawImage(f,RIGHT_X,r.top,FRAME_W-RIGHT_X,r.bottom-r.top,fillX+w,dy,(FRAME_W-RIGHT_X)*SCALE,h);
  ctx.fillStyle='#080605';ctx.fillRect(fillX,fillY,w,fillH);
  const fraction=statFraction(s);
  if(fraction>0)ctx.drawImage(bars,0,28*i,400*fraction,28,fillX,fillY,w*fraction,fillH);
  const cy=fillY+fillH/2;
  ctx.font='900 13px Georgia, serif';ctx.fillStyle='#482314';ctx.fillText(LABELS[i],x+146.5*SCALE,cy);
  ctx.font='bold 13px monospace';ctx.lineWidth=2.5;ctx.strokeStyle='#23130f';
  const value=s.value+'/'+s.max;ctx.strokeText(value,fillX+w/2,cy);ctx.fillStyle='#fff8e9';ctx.fillText(value,fillX+w/2,cy);
 }
 ctx.restore();
}
