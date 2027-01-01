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
export const FINISHER_RECOVERY_MS=200;
export function createPlayer(){
 return {x:405,y:620,facing:-1,moving:false,elapsed:0,horizontalInput:0};
}
export function createGame(){
 const player=createPlayer();
 return {player,room:'start',camera:{x:player.x,y:player.y-DRAW_HEIGHT/2},
  chest:{phase:'closed',elapsed:0},armed:false,attack:null,recovery:0,pending:[],combo:0,lastClick:-Infinity,clock:0};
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
 if((g.attack||g.recovery>0)&&g.pending.length>=2)return 'busy';
 const stage=now-g.lastClick>=COMBO_WINDOW?1:(g.combo%3)+1;
 g.combo=stage;g.lastClick=now;
 if(g.attack||g.recovery>0)g.pending.push(stage);else startAttack(g,stage);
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
   const finishing=g.attack.stage===3;
   g.attack=null;
   if(finishing)g.recovery=FINISHER_RECOVERY_MS;
   else if(g.pending.length)startAttack(g,g.pending.shift());
  }
 } else if(g.recovery>0){
  g.recovery=Math.max(0,g.recovery-dt*1000);
  if(g.recovery===0&&g.pending.length)startAttack(g,g.pending.shift());
 }
 const ease=1-Math.exp(-dt*8);
 g.camera.x+=(p.x-g.camera.x)*ease;g.camera.y+=(p.y-DRAW_HEIGHT/2-g.camera.y)*ease;
}
// Hand positions, sword angle and body lean are authored in forward-facing coordinates.
// Timing is wind-up -> wide swing -> follow-through -> settle, with different directions per hit.
const SWING_POSES=[
 [[0,31,-47,25,0],[.18,5,-110,-42,-3],[.30,14,-116,-12,-2],[.47,47,-87,65,5],[.66,39,-38,145,5],[.82,24,-32,172,2],[1,31,-47,25,0]],
 [[0,31,-47,25,0],[.18,24,-32,159,-2],[.29,38,-41,132,0],[.47,49,-73,78,4],[.67,19,-112,-10,4],[.82,5,-106,-38,1],[1,31,-47,25,0]],
 [[0,31,-47,25,0],[.23,-4,-116,-70,-5],[.34,8,-119,-25,-2],[.49,51,-102,53,7],[.65,56,-50,123,9],[.79,29,-33,168,5],[1,31,-47,25,0]]
];
const easeInOut=t=>t*t*(3-2*t);
export function swingPose(stage,t){
 const keys=SWING_POSES[stage-1],q=clamp(t,0,1);
 let i=1;while(i<keys.length-1&&q>keys[i][0])i++;
 const a=keys[i-1],b=keys[i],k=easeInOut((q-a[0])/(b[0]-a[0]));
 const mix=j=>a[j]+(b[j]-a[j])*k;
 const x=mix(1),y=mix(2),angle=mix(3)*Math.PI/180,lean=mix(4);
 const tip={x:x+Math.sin(angle)*57,y:y-Math.cos(angle)*57};
 return {x,y,angle,lean,tip};
}
export function attackFrame(g){
 if(!g.attack)return null;
 const a=g.attack,sequence=ATTACK_FRAMES[a.stage-1],t=a.elapsed/a.duration;
 if(t<.26||t>.94)return null;
 return sequence[Math.min(sequence.length-1,Math.floor((t-.26)/.68*sequence.length))];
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
 const face=p.facing,handX=p.x+face*(p.moving?29:31),handY=p.y-45;
 ctx.save();ctx.translate(Math.round(handX),Math.round(handY));ctx.rotate(face*.40);
 ctx.drawImage(img,-15.5,-70*.81,31,70);ctx.restore();
}
function strokeLimb(ctx,shoulder,elbow,hand){
 // Pixel-style silhouette with a two-joint arm and separate hoof around the grip.
 ctx.lineCap='square';ctx.lineJoin='bevel';
 const path=()=>{ctx.beginPath();ctx.moveTo(shoulder.x,shoulder.y);ctx.lineTo(elbow.x,elbow.y);ctx.lineTo(hand.x,hand.y);};
 ctx.lineWidth=13;ctx.strokeStyle='#26170f';path();ctx.stroke();
 ctx.lineWidth=8.5;ctx.strokeStyle='#f8aac9';path();ctx.stroke();
 ctx.save();ctx.translate(hand.x,hand.y);
 ctx.rotate(Math.atan2(hand.y-elbow.y,hand.x-elbow.x)-Math.PI/2);
 ctx.fillStyle='#26170f';ctx.fillRect(-7,-7,14,14);
 ctx.fillStyle='#a17a78';ctx.fillRect(-4.5,-4.5,9,9);ctx.restore();
}
function bladePoint(p,r){return{x:p.x+Math.sin(p.angle)*r,y:p.y-Math.cos(p.angle)*r};}
function traceBlade(ctx,stage,t){
 // The streak is generated from the *same* sword-tip trajectory as the visible blade.
 // It cannot appear before the strike or drift independently of the blade.
 if(t<.28||t>.91)return;
 const end=Math.min(t,.79),start=Math.max(.28,end-.24);
 if(end<=start)return;
 const alpha=clamp((.91-t)/.12,0,1);
 const samples=[];
 for(let i=0;i<=12;i++)samples.push(swingPose(stage,start+(end-start)*i/12));
 const size=stage===3?25:16;
 for(const layer of [{outer:65,inner:65-size,color:'#e99b0c',alpha:.52},{outer:61,inner:61-size*.55,color:'#ffe335',alpha:.8},{outer:57,inner:57-size*.28,color:'#fff8bc',alpha:.95}]){
  ctx.beginPath();const a=bladePoint(samples[0],layer.outer);ctx.moveTo(a.x,a.y);
  for(const p of samples.slice(1)){const v=bladePoint(p,layer.outer);ctx.lineTo(v.x,v.y);}
  for(const p of [...samples].reverse()){const v=bladePoint(p,layer.inner);ctx.lineTo(v.x,v.y);}
  ctx.closePath();ctx.globalAlpha=alpha*layer.alpha;ctx.fillStyle=layer.color;ctx.fill();
 }
 ctx.globalAlpha=1;
}
function animatedAttack(ctx,imgs,g){
 const a=g.attack,p=g.player,t=clamp(a.elapsed/a.duration,0,1),pose=swingPose(a.stage,t),face=a.facing;
 ctx.save();ctx.translate(Math.round(p.x),Math.round(p.y));ctx.scale(face,1);
 // Base art faces left; the forward coordinate system faces right.
 ctx.save();ctx.translate(pose.lean,0);ctx.scale(-1,1);
 ctx.drawImage(imgs['attack-body'],-DRAW_WIDTH/2,-DRAW_HEIGHT,DRAW_WIDTH,DRAW_HEIGHT);ctx.restore();
 traceBlade(ctx,a.stage,t);
 const index=attackFrame(g);
 if(index!==null){
  // Original pixel effect frames are anchored near the moving blade, as highlights of the actual trail.
  const anchor=swingPose(a.stage,Math.min(.72,Math.max(.35,t-.075)));
  const near=bladePoint(anchor,42),scale=a.stage===3?1.12:.82;
  ctx.save();ctx.translate(near.x,near.y);ctx.rotate((anchor.angle-Math.PI/2)*.62);
  ctx.globalAlpha=t>.8?clamp((.94-t)/.14,0,1)*.65:.65;
  cell(ctx,imgs.slashes,index,180,180,-90*scale,-90*scale,180*scale,180*scale);ctx.restore();
 }
 const shoulder={x:15+pose.lean,y:-70};
 const hand={x:pose.x,y:pose.y};
 const dx=hand.x-shoulder.x,dy=hand.y-shoulder.y,n=Math.max(1,Math.hypot(dx,dy));
 const bend=7*(1-Math.min(n/52,.85));
 const elbow={x:(shoulder.x+hand.x)/2-dy/n*bend,y:(shoulder.y+hand.y)/2+dx/n*bend};
 strokeLimb(ctx,shoulder,elbow,hand);
 ctx.save();ctx.translate(hand.x,hand.y);ctx.rotate(pose.angle);
 ctx.drawImage(imgs.sword,-15.5,-70*.81,31,70);ctx.restore();ctx.restore();
}
function drawPig(ctx,imgs,g){
 const p=g.player;
 if(g.attack){animatedAttack(ctx,imgs,g);return;}
 const f=currentFrame(p);
 ctx.save();ctx.translate(Math.round(p.x),Math.round(p.y));ctx.scale(f.flip?-1:1,1);
 ctx.drawImage(imgs[FRAME_NAMES[f.index]],-DRAW_WIDTH/2,-DRAW_HEIGHT,DRAW_WIDTH,DRAW_HEIGHT);ctx.restore();
 if(g.armed)drawSword(ctx,imgs.sword,p,g);
 if(showQuestion(g))ctx.drawImage(imgs.question,p.x-12,p.y-DRAW_HEIGHT-40,24,36);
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
 const names=[...FRAME_NAMES,'attack-body','room-square','room-rect','wall-h','wall-v','chests','question','sword','slashes'];
 Promise.all(names.map(name=>new Promise((resolve,reject)=>{
  const im=new Image();im.onload=()=>resolve([name,im]);im.onerror=()=>reject(name);
  im.src='./assets/'+name+(name==='attack-body'?'.png?v=3':FRAME_NAMES.includes(name)?'.png?v=1':'.webp?v=2');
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
