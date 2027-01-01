export const WIDTH=960, HEIGHT=600, DRAW_WIDTH=96*.9, DRAW_HEIGHT=160*.9, SPEED=215;
export const IDLE_FRAME_MS=420, WALK_FRAME_MS=115, WALK_ORDER=[2,3,2,4];
export const FRAME_NAMES=['idle-1','idle-2','walk-neutral','walk-a','walk-b'];
const KEYS=new Set(['KeyW','KeyA','KeyS','KeyD']);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const R=13;
export const ROOMS={
 start:{w:810,h:810,asset:'room-square',north:'field',south:null,west:null,east:null,
  openings:{north:[.456,.543],south:[.456,.543],west:[.429,.547],east:[.429,.547]},
  wall:{left:29,right:29,top:41,bottom:40}},
 field:{w:1320,h:800,asset:'room-rect',north:null,south:'start',west:null,east:null,
  openings:{north:[.463,.537],south:[.463,.537],west:[.439,.562],east:[.439,.562]},
  wall:{left:29,right:29,top:43,bottom:43}}
};
export const CHEST={x:405,y:405};
const CHEST_FRAME_MS=86, ATTACK_FRAMES=[[0,1,2],[3,4,5],[6,7,8,9]], ATTACK_DURATION=[330,330,440];
const ITEM_REACH=116, COMBO_WINDOW=1000;
export function createPlayer(){
 return {x:405,y:620,facing:-1,moving:false,elapsed:0,horizontalInput:0};
}
export function createGame(){
 const player=createPlayer();
 return {player,room:'start',camera:{x:player.x,y:player.y-DRAW_HEIGHT/2},
  chest:{phase:'closed',elapsed:0},armed:false,attack:null,pending:[],combo:0,lastClick:-Infinity,clock:0};
}
export function pressKey(p,keys,code){
 if(!KEYS.has(code))return false;
 if(!keys.has(code)){if(code==='KeyA')p.horizontalInput=-1;if(code==='KeyD')p.horizontalInput=1;}
 keys.add(code);return true;
}
export function releaseKey(p,keys,code){
 if(!KEYS.has(code))return false;
 keys.delete(code);
 if(code==='KeyA'&&keys.has('KeyD'))p.horizontalInput=1;
 if(code==='KeyD'&&keys.has('KeyA'))p.horizontalInput=-1;
 return true;
}
export function movement(p,keys){
 const l=keys.has('KeyA'),r=keys.has('KeyD');
 let dx=l===r?0:l?-1:1;
 if(l&&r)dx=p.horizontalInput;
 const dy=Number(keys.has('KeyS'))-Number(keys.has('KeyW'));
 if(dx)p.facing=Math.sign(dx);
 const n=Math.hypot(dx,dy);return n?{x:dx/n,y:dy/n}:{x:0,y:0};
}
export function nearChest(g){
 return g.room==='start' && Math.hypot(g.player.x-CHEST.x,g.player.y-CHEST.y)<=ITEM_REACH;
}
export function showQuestion(g){return g.chest.phase==='closed'&&nearChest(g);}
export function chestFrame(g){return g.chest.phase==='closed'?0:g.chest.phase==='opening'?Math.min(9,Math.floor(g.chest.elapsed/CHEST_FRAME_MS)):9;}
function enter(g,id,side){
 const p=g.player,room=ROOMS[id];g.room=id;
 if(side==='north'){p.x=room.w/2;p.y=room.h-room.wall.bottom-R-8;}
 else if(side==='south'){p.x=room.w/2;p.y=room.wall.top+R+8;}
 else if(side==='west'){p.x=room.w-room.wall.right-R-8;p.y=room.h/2;}
 else {p.x=room.wall.left+R+8;p.y=room.h/2;}
 g.camera.x=p.x;g.camera.y=p.y-DRAW_HEIGHT/2;
}
function gap(room,side,pos){
 const vertical=side==='west'||side==='east',extent=vertical?room.h:room.w;
 const [lo,hi]=room.openings[side];return !!room[side]&&pos>=lo*extent+R&&pos<=hi*extent-R;
}
// Feet are the collision anchor. Boundary openings and drawn fences use the same room data.
function move(g,dx,dy,dt){
 const p=g.player,r=ROOMS[g.room],ox=p.x,oy=p.y;
 let x=ox+dx*SPEED*dt,y=oy+dy*SPEED*dt;
 const left=r.wall.left+R,right=r.w-r.wall.right-R,top=r.wall.top+R,bottom=r.h-r.wall.bottom-R;
 if(x<left&&!gap(r,'west',oy))x=left;
 if(x>right&&!gap(r,'east',oy))x=right;
 if(y<top&&!gap(r,'north',x))y=top;
 if(y>bottom&&!gap(r,'south',x))y=bottom;
 if(g.room==='start'){
  // Chest blocks feet, but can be approached from every direction.
  const leftC=CHEST.x-51,rightC=CHEST.x+51,topC=CHEST.y-33,bottomC=CHEST.y+15;
  const hit=(a,b)=>a>leftC&&a<rightC&&b>topC&&b<bottomC;
  if(hit(x,oy))x=ox;if(hit(x,y))y=oy;
 }
 p.x=x;p.y=y;
 if(y<0&&gap(r,'north',x)){enter(g,r.north,'north');return;}
 if(y>r.h&&gap(r,'south',x)){enter(g,r.south,'south');return;}
 if(x<0&&gap(r,'west',y)){enter(g,r.west,'west');return;}
 if(x>r.w&&gap(r,'east',y)){enter(g,r.east,'east');}
}
export function currentFrame(p,attack=null){
 if(attack)return {index:2,flip:attack.facing===1};
 if(!p.moving)return {index:Math.floor(p.elapsed/IDLE_FRAME_MS)%2,flip:false};
 return {index:WALK_ORDER[Math.floor(p.elapsed/WALK_FRAME_MS)%4],flip:p.facing===1};
}
function startAttack(g,stage){
 g.attack={stage,facing:g.player.facing,elapsed:0,duration:ATTACK_DURATION[stage-1]};
}
export function clickGame(g,now=g.clock){
 if(g.room==='start'&&nearChest(g)){
  if(g.chest.phase==='closed'){g.chest.phase='opening';g.chest.elapsed=0;return 'open';}
  if(g.chest.phase==='opening')return 'wait';
  if(g.chest.phase==='loot'){
   g.chest.phase='empty';g.armed=true;
  }
 }
 if(!g.armed)return 'none';
 if(g.attack&&g.pending.length>=2)return 'busy';
 const stage=now-g.lastClick>=COMBO_WINDOW?1:(g.combo%3)+1;
 g.combo=stage;g.lastClick=now;
 if(g.attack)g.pending.push(stage);else startAttack(g,stage);
 return 'attack-'+stage;
}
export function advanceGame(g,keys,dt){
 g.clock+=dt*1000;
 const p=g.player,d=movement(p,keys),moving=!!(d.x||d.y);
 if(moving!==p.moving)p.elapsed=0;else p.elapsed+=dt*1000;
 p.moving=moving;if(moving)move(g,d.x,d.y,dt);
 if(g.chest.phase==='opening'){
  g.chest.elapsed+=dt*1000;
  if(g.chest.elapsed>=CHEST_FRAME_MS*10){g.chest.phase='loot';g.chest.elapsed=0;}
 }
 if(g.attack){
  g.attack.elapsed+=dt*1000;
  if(g.attack.elapsed>=g.attack.duration){
   g.attack=null;if(g.pending.length)startAttack(g,g.pending.shift());
  }
 }
 const ease=1-Math.exp(-dt*8);
 g.camera.x+=(p.x-g.camera.x)*ease;g.camera.y+=(p.y-DRAW_HEIGHT/2-g.camera.y)*ease;
}
export function attackFrame(g){
 if(!g.attack)return null;
 const a=g.attack,sequence=ATTACK_FRAMES[a.stage-1];
 return sequence[Math.min(sequence.length-1,Math.floor(a.elapsed/a.duration*sequence.length))];
}
function cell(ctx,img,i,cw,ch,x,y,w,h){
 ctx.drawImage(img,(i%5)*cw,Math.floor(i/5)*ch,cw,ch,x,y,w,h);
}
function drawRoom(ctx,imgs,r){
 ctx.drawImage(imgs[r.asset],0,0,r.w,r.h);
 for(const side of ['north','south','west','east']){
  if(r[side])continue;const [lo,hi]=r.openings[side],vertical=side==='west'||side==='east';
  if(vertical){const x=side==='west'?0:r.w-r.wall.right;ctx.drawImage(imgs['wall-v'],x,lo*r.h-2,side==='west'?r.wall.left:r.wall.right,(hi-lo)*r.h+4);}
  else {const y=side==='north'?0:r.h-r.wall.bottom;ctx.drawImage(imgs['wall-h'],lo*r.w-2,y,(hi-lo)*r.w+4,side==='north'?r.wall.top:r.wall.bottom);}
 }
}
function drawChest(ctx,imgs,g){
 const x=CHEST.x,y=CHEST.y;
 cell(ctx,imgs.chests,chestFrame(g),160,200,x-80,y-200,160,200);
 if(g.chest.phase==='loot'){
  const bob=Math.sin(g.clock/260)*6;
  ctx.save();ctx.translate(x,y-137+bob);ctx.rotate(Math.PI/2);
  ctx.drawImage(imgs.sword,-16,-39,32,78);ctx.restore();
 }
}
function drawSword(ctx,img,p,g){
 const a=g.attack,face=a?a.facing:p.facing,phase=a?clamp(a.elapsed/a.duration,0,1):0;
 let angle=face*.40;
 if(a){
  // One blade pivots about the actual hand, rather than about its center.
  const span=a.stage===3?2.65:2.1;
  const swing=a.stage===2?span*(1-phase)-.65:-.85+span*phase;
  angle=face*swing;
 }
 // Same hand position on the right or left, corresponding to the flipped character.
 const handX=p.x+face*(p.moving||a?29:31),handY=p.y-45;
 const w=31,h=70;
 ctx.save();ctx.translate(Math.round(handX),Math.round(handY));ctx.rotate(angle);
 ctx.drawImage(img,-w/2,-h*.81,w,h);ctx.restore();
}
function drawPig(ctx,imgs,g){
 const p=g.player,f=currentFrame(p,g.attack);
 ctx.save();ctx.translate(Math.round(p.x),Math.round(p.y));ctx.scale(f.flip?-1:1,1);
 ctx.drawImage(imgs[FRAME_NAMES[f.index]],-DRAW_WIDTH/2,-DRAW_HEIGHT,DRAW_WIDTH,DRAW_HEIGHT);ctx.restore();
 if(g.armed)drawSword(ctx,imgs.sword,p,g);
 if(showQuestion(g))ctx.drawImage(imgs.question,p.x-12,p.y-DRAW_HEIGHT-40,24,36);
 if(g.attack){
  const a=g.attack,i=attackFrame(g);
  ctx.save();ctx.translate(p.x+a.facing*78,p.y-79);ctx.scale(a.facing===1?1:-1,1);
  cell(ctx,imgs.slashes,i,180,180,-90,-90,180,180);ctx.restore();
 }
}
function render(ctx,imgs,g){
 ctx.imageSmoothingEnabled=false;ctx.fillStyle='#000';ctx.fillRect(0,0,WIDTH,HEIGHT);
 ctx.save();ctx.translate(Math.round(WIDTH/2-g.camera.x),Math.round(HEIGHT/2-g.camera.y));
 drawRoom(ctx,imgs,ROOMS[g.room]);
 // Top-down objects behind or in front based on their feet position.
 if(g.room==='start'&&g.player.y<CHEST.y){drawPig(ctx,imgs,g);drawChest(ctx,imgs,g);}
 else {if(g.room==='start')drawChest(ctx,imgs,g);drawPig(ctx,imgs,g);}
 ctx.restore();
}
function boot(){
 const canvas=document.querySelector('#game'),status=document.querySelector('#status'),ctx=canvas.getContext('2d');
 const g=createGame(),keys=new Set();
 window.addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;if(pressKey(g.player,keys,e.code))e.preventDefault();});
 window.addEventListener('keyup',e=>{if(releaseKey(g.player,keys,e.code))e.preventDefault();});
 window.addEventListener('blur',()=>keys.clear());
 document.addEventListener('visibilitychange',()=>{if(document.hidden)keys.clear();});
 canvas.addEventListener('pointerdown',e=>{if(e.button===0){e.preventDefault();clickGame(g,performance.now());}});
 const names=[...FRAME_NAMES,'room-square','room-rect','wall-h','wall-v','chests','question','sword','slashes'];
 Promise.all(names.map(name=>new Promise((resolve,reject)=>{
  const im=new Image();im.onload=()=>resolve([name,im]);im.onerror=()=>reject(name);
  im.src='./assets/'+name+(FRAME_NAMES.includes(name)?'.png?v=1':'.webp?v=2');
 }))).then(entries=>{
  const imgs=Object.fromEntries(entries);let prev=null,lastStatus='';
  function tick(time){
   const dt=prev===null?0:Math.min((time-prev)/1000,.05);prev=time;
   advanceGame(g,keys,dt);render(ctx,imgs,g);
   const msg=g.chest.phase==='opening'?'보물상자를 여는 중…':g.armed?'좌클릭 · 검 공격':g.chest.phase==='loot'&&nearChest(g)?'좌클릭 · 검 장착':showQuestion(g)?'좌클릭 · 상자 열기':'W A S D · 이동';
   if(msg!==lastStatus){status.textContent=msg;lastStatus=msg;}
   requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
 }).catch(()=>{status.textContent='게임 이미지를 불러오지 못했습니다. 페이지를 새로고침해 주세요.';});
}
if(typeof document!=='undefined')boot();
