// Enemy uses the supplied 18-frame sprite, 6 dash frames and red charge telegraph.
export const BOAR_SPEED=710, BOAR_STUN_MS=2000, BOAR_PREP_MS=1000;
// One field-space tile is 96 world pixels (roughly one character width).
export const BOAR_DASH_MAX=96*6, BOAR_HIT_MS=200, BOAR_KNOCKBACK=12;
export const BOAR_STREAK_MS=2000, BOAR_STREAK_GAP=850, BOAR_FINISHER_ARMOR_MS=3000;
const FORCED_DASH_ARMOR_MS=BOAR_PREP_MS+1000*BOAR_DASH_MAX/BOAR_SPEED+80;
const FOOT_R=25, BODY_RX=55, BODY_RY=28;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function createBoar(){
 return {x:660,y:365,phase:'idle',elapsed:0,face:-1,dx:-1,dy:0,path:null,remaining:0,hitWall:false,armorMs:0,hitChainMs:0,sinceHitMs:Infinity,playerHit:false};
}
export function boarBoundaryPath(boar,room,dx,dy){
 const n=Math.hypot(dx,dy)||1;dx/=n;dy/=n;
 const minX=room.wall.left+BODY_RX,maxX=room.w-room.wall.right-BODY_RX;
 const minY=room.wall.top+BODY_RY,maxY=room.h-room.wall.bottom-BODY_RY;
 const x=clamp(boar.x,minX,maxX),y=clamp(boar.y,minY,maxY);
 const candidates=[];
 if(dx>1e-9)candidates.push({side:'east',t:(maxX-x)/dx});
 if(dx<-1e-9)candidates.push({side:'west',t:(minX-x)/dx});
 if(dy>1e-9)candidates.push({side:'south',t:(maxY-y)/dy});
 if(dy<-1e-9)candidates.push({side:'north',t:(minY-y)/dy});
 if(!candidates.length)return {length:0,x,y,wall:false,side:null};
 candidates.sort((a,b)=>a.t-b.t);
 const first=candidates[0],length=Math.max(0,first.t),endX=x+dx*length,endY=y+dy*length;
 const vertical=first.side==='east'||first.side==='west';
 const other=vertical?endY:endX,extent=vertical?room.h:room.w,[lo,hi]=room.openings[first.side];
 const open=!!room[first.side]&&other>=lo*extent+FOOT_R&&other<=hi*extent-FOOT_R;
 return {length,x:endX,y:endY,wall:!open,side:first.side};
}
export function beginBoarPrep(boar,room,player){
 const tx=player.x-boar.x,ty=player.y-boar.y,n=Math.hypot(tx,ty);
 boar.dx=n>1?tx/n:boar.face;boar.dy=n>1?ty/n:0;
 if(Math.abs(boar.dx)>.01)boar.face=boar.dx>0?1:-1;
 const boundary=boarBoundaryPath(boar,room,boar.dx,boar.dy);
 boar.path=boundary.length<=BOAR_DASH_MAX?boundary:{
  length:BOAR_DASH_MAX,x:boar.x+boar.dx*BOAR_DASH_MAX,y:boar.y+boar.dy*BOAR_DASH_MAX,wall:false,side:null
 };
 boar.remaining=boar.path.length;
 boar.phase='prep';boar.elapsed=0;boar.hitWall=false;boar.playerHit=false;
}
function finishDash(boar){
 boar.x=boar.path.x;boar.y=boar.path.y;
 boar.remaining=0;boar.elapsed=0;
 boar.hitWall=boar.path.wall;
 boar.phase=boar.hitWall?'impact':'recover';
}
// Hit interrupts stun (including the impact transition), preparation and charge.
export function hitBoar(boar,room,dx,dy){
 const n=Math.hypot(dx,dy)||1;dx/=n;dy/=n;
 const minX=room.wall.left+BODY_RX,maxX=room.w-room.wall.right-BODY_RX;
 const minY=room.wall.top+BODY_RY,maxY=room.h-room.wall.bottom-BODY_RY;
 boar.hitFrom={x:boar.x,y:boar.y};
 boar.hitTo={x:clamp(boar.x+dx*BOAR_KNOCKBACK,minX,maxX),y:clamp(boar.y+dy*BOAR_KNOCKBACK,minY,maxY)};
 boar.phase='hit';boar.elapsed=0;boar.hitWall=false;boar.remaining=0;boar.path=null;
}
function forceBoarCharge(boar,room,player,armorMs){
 beginBoarPrep(boar,room,player);boar.armorMs=armorMs;boar.hitChainMs=0;boar.sinceHitMs=Infinity;
}
// While protected, additional hits cannot reset the charge or its timer.
export function receiveBoarStrike(boar,room,player,fx){
 if(boar.armorMs>0)return false;
 if(fx.stage===3){
  forceBoarCharge(boar,room,player,BOAR_FINISHER_ARMOR_MS);
  return true;
 }
 if(boar.sinceHitMs>BOAR_STREAK_GAP)boar.hitChainMs=0;
 boar.sinceHitMs=0;
 hitBoar(boar,room,fx.aim.x,fx.aim.y);return true;
}
export function advanceBoar(boar,room,player,dt){
 const ms=dt*1000;
 boar.armorMs=Math.max(0,boar.armorMs-ms);
 if(boar.sinceHitMs<Infinity){
  boar.sinceHitMs+=ms;
  if(boar.sinceHitMs>BOAR_STREAK_GAP){boar.sinceHitMs=Infinity;boar.hitChainMs=0;}
  else {
   boar.hitChainMs+=ms;
   if(boar.hitChainMs>=BOAR_STREAK_MS&&boar.armorMs<=0){
    forceBoarCharge(boar,room,player,FORCED_DASH_ARMOR_MS);return;
   }
  }
 }
 boar.elapsed+=dt*1000;
 switch(boar.phase){
  case 'hit': {
   const t=clamp(boar.elapsed/BOAR_HIT_MS,0,1),ease=1-(1-t)**2;
   boar.x=boar.hitFrom.x+(boar.hitTo.x-boar.hitFrom.x)*ease;
   boar.y=boar.hitFrom.y+(boar.hitTo.y-boar.hitFrom.y)*ease;
   if(t>=1){boar.phase='recover';boar.elapsed=0;boar.hitFrom=null;boar.hitTo=null;}
   break;
  }
  case 'idle':
   if(boar.elapsed>=650)beginBoarPrep(boar,room,player);
   break;
  case 'prep':
   if(boar.elapsed>=BOAR_PREP_MS){
    boar.phase='charge';boar.elapsed=0;boar.hitChainMs=0;boar.sinceHitMs=Infinity;
    if(boar.remaining<=.0001)finishDash(boar);
   }
   break;
  case 'charge': {
   const dist=Math.min(boar.remaining,BOAR_SPEED*dt);
   boar.x+=boar.dx*dist;boar.y+=boar.dy*dist;boar.remaining-=dist;
   if(boar.remaining<=.0001)finishDash(boar);
   break;
  }
  case 'impact':
   if(boar.elapsed>=110){boar.phase='stun';boar.elapsed=0;}
   break;
  case 'stun':
   if(boar.elapsed>=BOAR_STUN_MS){boar.phase='recover';boar.elapsed=0;}
   break;
  case 'recover':
   if(boar.elapsed>=(boar.hitWall?330:160))beginBoarPrep(boar,room,player);
   break;
 }
}
export function boarFrame(boar){
 switch(boar.phase){
  case 'idle':return 0;
  case 'prep':return boar.elapsed>=840?6:1+Math.floor(boar.elapsed/105)%5;
  case 'charge':return 7+Math.floor(boar.elapsed/80)%3;
  case 'impact':return 10;
  case 'stun':return boar.elapsed<100?11:12+Math.floor((boar.elapsed-100)/125)%4;
  case 'recover':return boar.hitWall&&boar.elapsed<210?16:17;
  default:return 0;
 }
}
export const boarHitFrame=boar=>boar.phase==='hit'?Math.min(3,Math.floor(boar.elapsed/50)):null;
export function boarDashFrame(boar){
 if(boar.phase!=='charge')return null;
 return boar.elapsed<150?Math.floor(boar.elapsed/75):2+Math.floor((boar.elapsed-150)/75)%4;
}
function atlas(ctx,img,index,cols,cell,x,y,w,h){
 ctx.drawImage(img,(index%cols)*cell,Math.floor(index/cols)*cell,cell,cell,x,y,w,h);
}
export function drawBoarWarning(ctx,imgs,boar){
 if(boar.phase!=='prep'&&boar.phase!=='charge')return;
 const len=boar.remaining;
 if(!boar.path||len<4)return;
 const width=72,tile=width*367/90;
 ctx.save();ctx.translate(Math.round(boar.x),Math.round(boar.y-12));
 ctx.rotate(Math.atan2(boar.dy,boar.dx)+Math.PI/2);
 ctx.globalAlpha=boar.phase==='prep'?.67+.17*Math.sin(boar.elapsed*.015):.26;
 ctx.beginPath();ctx.rect(-width/2,-len,width,len);ctx.clip();
 for(let offset=0;offset<len;offset+=tile)ctx.drawImage(imgs['boar-warning'],-width/2,-offset-tile,width,tile);
 ctx.restore();
}
export function drawBoar(ctx,imgs,boar){
 const dash=boarDashFrame(boar);
 if(dash!==null){
  ctx.save();ctx.translate(Math.round(boar.x),Math.round(boar.y-56));
  // The supplied effect faces left; point its wind streak along the fixed charge direction.
  const theta=Math.atan2(boar.dy,boar.dx);
  ctx.rotate(theta-(boar.face===-1?Math.PI:0));ctx.scale(-boar.face,1);
  ctx.globalAlpha=.77;
  atlas(ctx,imgs['boar-dash'],dash,3,192,-112,-105,224,210);ctx.restore();
 }
 ctx.save();ctx.translate(Math.round(boar.x),Math.round(boar.y));ctx.scale(-boar.face,1);
 const hit=boarHitFrame(boar);
 if(hit!==null)atlas(ctx,imgs['boar-hit'],hit,4,160,-87,-153,174,174);
 else atlas(ctx,imgs.boar,boarFrame(boar),6,160,-87,-153,174,174);
 ctx.restore();
}
