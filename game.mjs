import {createBoar,advanceBoar,drawBoarWarning,drawBoar,receiveBoarStrike} from './boar.mjs?v=29';
import {createSlime,advanceSlime,receiveSlimeStrike,drawSlime,spawnEnemyEffect,advanceEnemyEffects,drawEnemyEffects} from './slime.mjs?v=26';
import {createGoblin,advanceGoblin,receiveGoblinStrike,drawGoblin,drawGoblinSwings,GOBLIN_SWING_MS,GOBLIN_SIZE} from './goblin.mjs?v=29';
import {createDartGoblin,advanceDartGoblin,receiveDartGoblinStrike,drawDartGoblin,drawDartShots,DART_GOBLIN_SIZE} from './dart-goblin.mjs?v=29';
import {createMushroom,advanceMushroom,receiveMushroomStrike,advancePoisonShots,drawMushroom,drawPoisonShots} from './mushroom.mjs?v=29';
import {INTRO_DIALOGUE,openDialogue,currentDialogue,advanceDialogue,drawDialogue} from './dialogue.mjs?v=19';
import {createSparrow,createCow,advanceAnimal,receiveAnimalStrike,drawAnimal,drawAnimalWarning,drawAnimalEffects,animalHittable,bodyScale} from './new-animals.mjs?v=29';
import {createChicken,createMouse,advanceNewEnemy,receiveNewEnemyStrike,drawNewEnemy,drawNewEnemyEffects,drawStoneShots,advanceStoneShots,MOUSE_SIZE,CHICKEN_SIZE} from './new-melee-ranged.mjs?v=29';
import {createStats,advanceStats,damagePlayer,cameraShake,payCharge,dashHitsPlayer,drawHUD,applyPoison,awardChargedKill,strikeDamage,createDamageNumber,advanceDamageNumbers,drawDamageNumbers,resolveStagger} from './combat.mjs?v=30';
import {createDog,advanceDog,receiveDogStrike,drawDog,drawDogAxe,drawDogEffects,DOG_SIZE} from './dog.mjs?v=29';
import {resolveEnemyCollisions,overlapping} from './enemy-collision.mjs?v=30';
import {createViking,createKnight,createSpear,createShield,advanceMelee,meleeBlocks,receiveMeleeStrike,drawMelee,drawMeleeEffects,meleeScale} from './melee-v28.mjs?v=29';
import {createMage,advanceRanged,receiveRangedStrike,drawRanged,advanceRangedHazards,drawRangedHazards,drawRangedEffects,rangedScale} from './ranged-v28.mjs?v=29';
import {createHealer,createSpider,advanceSupport,receiveSupportStrike,drawSupport,advanceSupportHazards,drawSupportHazards,drawSupportEffects,webSlowFactor,supportScale} from './support-v28.mjs?v=29';
import {createCrow,createGhost,advanceAirGhost,airGhostHittable,airGhostSolid,receiveAirGhostStrike,drawAirGhost,drawAirGhostWarning,drawAirGhostEffects,airGhostScale} from './air-ghost.mjs?v=29';
import {createBee,createScarecrow,beeScarecrowScale,advanceBeeScarecrow,receiveBeeScarecrowStrike,drawBeeScarecrow,drawBeeScarecrowGround,drawBeeScarecrowEffects,beeScarecrowSolid} from './bee-scarecrow.mjs?v=29';
import {createFlail,createCrossbow,castleScale,advanceCastle,receiveCastleStrike,drawCastle,advanceCastleHazards,drawCastleHazards,drawCastleEffects} from './castle-enemies.mjs?v=29';
import {createGreatsword,advanceGreatsword,receiveGreatswordStrike,greatswordScale,drawGreatsword,drawGreatswordWarning,drawGreatswordEffects} from './greatsword.mjs?v=30';
import {createToad,advanceToad,receiveToadStrike,toadScale,drawToad,drawToadWarning,drawToadEffects} from './toad.mjs?v=30';
const BEE_TYPES=new Set(['bee','scarecrow']);
const CASTLE_TYPES=new Set(['flail','crossbow']);
const MELEE_TYPES=new Set(['viking','knight','spear','shield']);
const RANGED_TYPES=new Set(['mage']);
const SUPPORT_TYPES=new Set(['healer','spider']);
const AIR_GHOST_TYPES=new Set(['crow','ghost']);
export const WIDTH=960, HEIGHT=600, DRAW_WIDTH=96*.9, DRAW_HEIGHT=160*.9, SPEED=215*1.3;
export const VIEW_RANGE=1.3, VIEW_ZOOM=1/VIEW_RANGE;
export const IDLE_FRAME_MS=420, WALK_FRAME_MS=115, WALK_ORDER=[2,3,2,4];
export const FRAME_NAMES=['idle-1','idle-2','walk-neutral','walk-a','walk-b'];
const KEYS=new Set(['KeyW','KeyA','KeyS','KeyD']);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const R=13;
export const MAP_SCALE=1.5;
const BASE_ROOMS={
 start:{w:810,h:810,asset:'room-square',north:'field',south:null,west:null,east:null,
  openings:{north:[.456,.543],south:[.456,.543],west:[.429,.547],east:[.429,.547]},
  wall:{left:29,right:29,top:41,bottom:40}},
 field:{w:1320,h:800,asset:'room-rect',north:'slime-field',south:'start',west:null,east:null,
  openings:{north:[.463,.537],south:[.463,.537],west:[.439,.562],east:[.439,.562]},
  wall:{left:29,right:29,top:43,bottom:43}},
 'slime-field':{w:1320,h:800,asset:'room-rect',north:'mushroom-field',south:'field',west:null,east:null,
  openings:{north:[.463,.537],south:[.463,.537],west:[.439,.562],east:[.439,.562]},
  wall:{left:29,right:29,top:43,bottom:43}},
 'mushroom-field':{w:1320,h:800,asset:'room-rect',north:'goblin-field',south:'slime-field',west:null,east:null,
  openings:{north:[.463,.537],south:[.463,.537],west:[.439,.562],east:[.439,.562]},
  wall:{left:29,right:29,top:43,bottom:43}},
 'goblin-field':{w:1320,h:800,asset:'room-rect',north:'dart-field',south:'mushroom-field',west:null,east:null,
  openings:{north:[.463,.537],south:[.463,.537],west:[.439,.562],east:[.439,.562]},
  wall:{left:29,right:29,top:43,bottom:43}},
 'test':{w:1320,h:800,asset:'room-rect',north:null,south:null,west:null,east:null,openings:{north:[.463,.537],south:[.463,.537],west:[.439,.562],east:[.439,.562]},wall:{left:29,right:29,top:43,bottom:43}},
 'dart-field':{w:1320,h:800,asset:'room-rect',north:null,south:'goblin-field',west:null,east:null,
  openings:{north:[.463,.537],south:[.463,.537],west:[.439,.562],east:[.439,.562]},
  wall:{left:29,right:29,top:43,bottom:43}}
};
export const ROOMS=Object.fromEntries(Object.entries(BASE_ROOMS).map(([id,r])=>[id,{...r,w:r.w*MAP_SCALE,h:r.h*MAP_SCALE,wall:Object.fromEntries(Object.entries(r.wall).map(([k,v])=>[k,v*MAP_SCALE]))}]));
export const CHEST={x:405*MAP_SCALE,y:405*MAP_SCALE};
const mapSpawn=e=>({...e,x:e.x*MAP_SCALE,y:e.y*MAP_SCALE});
const CHEST_FRAME_MS=86, ATTACK_FRAMES=[[3,4,5],[3,4,5],[6,7,8,9]], ATTACK_DURATION=[330,330,440];
const ITEM_REACH=116, COMBO_WINDOW=1200;
export const FINISHER_RECOVERY_MS=400;
export const THIRD_HOLD_MS=1000, THIRD_CANCEL_MS=3000, CLICK_HOLD_THRESHOLD_MS=120;
export function createPlayer(){
 return {x:405*MAP_SCALE,y:620*MAP_SCALE,facing:-1,moving:false,elapsed:0,horizontalInput:0};
}
export function createGame(testMode=false){
 const player=createPlayer();
 if(testMode){player.x=ROOMS.test.w/2;player.y=ROOMS.test.h/2;}
 return {player,dialogue:null,stats:createStats(),room:testMode?'test':'start',testEnemies:[],stoneShots:[],rangedHazards:[],castleHazards:[],supportHazards:[],death:null,boar:mapSpawn(createBoar()),slime:mapSpawn(createSlime()),mushroom:mapSpawn(createMushroom()),goblin:mapSpawn(createGoblin()),dartGoblin:mapSpawn(createDartGoblin()),projectiles:[],enemyEffects:[],attackModifiers:{damage:1,speed:1},camera:{x:player.x,y:player.y-DRAW_HEIGHT/2},
  chest:{phase:'closed',elapsed:0},armed:testMode,attack:null,heldThird:null,buttonHeld:false,press:null,pointer:null,effects:[],damageNumbers:[],recovery:0,pending:[],combo:0,lastClick:-Infinity,clock:0};
}
const ROOM_ENEMIES={field:'boar','slime-field':'slime','mushroom-field':'mushroom','goblin-field':'goblin','dart-field':'dartGoblin'};
export const SPAWN_TYPES={boar:['멧돼지',createBoar],slime:['슬라임',createSlime],mushroom:['버섯',createMushroom],goblin:['고블린',createGoblin],dartGoblin:['다트 고블린',createDartGoblin],sparrow:['참새',createSparrow],chicken:['낫 닭',createChicken],cow:['곡괭이 소',createCow],mouse:['돌팔매 쥐',createMouse],dog:['도끼 개',createDog],viking:['쌍도끼 개',createViking],knight:['검 기사',createKnight],spear:['창 기사',createSpear],crow:['까마귀',createCrow],ghost:['유령',createGhost],mage:['마법사',createMage],shield:['방패 기사',createShield],healer:['힐러',createHealer],spider:['거미',createSpider],bee:['벌',createBee],scarecrow:['허수아비',createScarecrow],flail:['사슬철퇴 기사',createFlail],crossbow:['석궁병',createCrossbow],greatsword:['대검 기사',createGreatsword],toad:['두꺼비',createToad]};
function activeEnemies(g){
 if(g.room==='test')return g.testEnemies;
 const kind=ROOM_ENEMIES[g.room];return kind?[{kind,b:g[kind]}]:[];
}
export function spawnTestEnemy(g,kind,random=Math.random){
 if(g.room!=='test'||!Object.hasOwn(SPAWN_TYPES,kind)||g.testEnemies.length>=48)return null;
 const r=ROOMS.test,p=g.player;
 // Find an unobstructed spawn. If the ring is crowded, look farther out
 // rather than spawn several monsters on one spot.
 for(let i=0;i<80;i++){
  const a=random()*Math.PI*2,d=240+random()*140+(i>=20?Math.floor(i/20)*120:0);
  const x=clamp(p.x+Math.cos(a)*d,r.wall.left+65,r.w-r.wall.right-65);
  const y=clamp(p.y+Math.sin(a)*d,r.wall.top+65,r.h-r.wall.bottom-65);
  const candidate={kind,b:{x,y}};
  if(Math.hypot(x-p.x,y-p.y)<=160||g.testEnemies.some(e=>e.b.hp>0&&overlapping(e,candidate)))continue;
  const b=SPAWN_TYPES[kind][1](x,y);b.x=x;b.y=y;
  g.testEnemies.push({kind,b});return b;
 }
 return null;
}
export function clearTestEnemies(g){
 if(g.room!=='test')return;
 g.testEnemies=[];g.projectiles=[];g.stoneShots=[];g.rangedHazards=[];g.castleHazards=[];g.supportHazards=[];g.enemyEffects=[];g.damageNumbers=[];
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
 const speed=SPEED*webSlowFactor(g.supportHazards,g.room,p);
 let x=ox+dx*speed*dt,y=oy+dy*speed*dt;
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
export function aimFromTarget(p,target){
 const dx=target?target.x-p.x:0,dy=target?target.y-(p.y-DRAW_HEIGHT/2):0,n=Math.hypot(dx,dy);
 const x=n>=2?dx/n:p.facing,y=n>=2?dy/n:0;
 const facing=Math.abs(x)<.00001?p.facing:x<0?-1:1;
 const heading=Math.atan2(y,x),rotation=heading-(facing===-1?Math.PI:0);
 return {x,y,facing,rotation};
}
export function cameraOrigin(g){
 const shake=cameraShake(g.stats,g.clock);
 return {x:Math.round(WIDTH/2-g.camera.x*VIEW_ZOOM+shake.x),y:Math.round(HEIGHT/2-g.camera.y*VIEW_ZOOM+shake.y)};
}
export function cameraView(g){
 const o=cameraOrigin(g);
 return {left:-o.x/VIEW_ZOOM,right:(WIDTH-o.x)/VIEW_ZOOM,top:-o.y/VIEW_ZOOM,bottom:(HEIGHT-o.y)/VIEW_ZOOM};
}
export function pointerTarget(g,rect,clientX,clientY){
 const o=cameraOrigin(g);
 return {x:((clientX-rect.left)*WIDTH/rect.width-o.x)/VIEW_ZOOM,
  y:((clientY-rect.top)*HEIGHT/rect.height-o.y)/VIEW_ZOOM};
}
function startAttack(g,stage,aim=aimFromTarget(g.player),charge=null){
 if(charge?.aim)aim=charge.aim;
 g.attack={stage,aim,facing:aim.facing,elapsed:0,duration:ATTACK_DURATION[stage-1]/Math.max(.1,g.attackModifiers.speed),effectSpawned:false,charge};
}
// Refresh a buffered strike from the live cursor when it is actually started.
 // A charged third released before starting keeps the direction chosen on release.
function startQueuedAttack(g,next){
 const locked=next.charge?.released&&next.charge.charged;
 const aim=locked?next.charge.aim:g.pointer?aimFromTarget(g.player,g.pointer):next.aim;
 if(next.charge&&!locked)next.charge.aim=aim;
 startAttack(g,next.stage,aim,next.charge);
}
export function clickGame(g,now=g.clock,target=null,holdThird=false){
 if(g.death)return 'dead';
 if(target)g.pointer=target;
 if(g.heldThird)return 'holding';
 if(g.room==='start'&&nearChest(g)){
  if(g.chest.phase==='closed'){g.chest.phase='opening';g.chest.elapsed=0;return 'open';}
  if(g.chest.phase==='opening')return 'wait';
  if(g.chest.phase==='loot'){
   g.chest.phase='empty';g.armed=true;
  }
 }
 if(!g.armed)return 'none';
 if((g.attack||g.recovery>0)&&g.pending.length>=3)return 'busy';
 const stage=now-g.lastClick>=COMBO_WINDOW?1:(g.combo%3)+1;
 g.combo=stage;g.lastClick=now;
 const aim=aimFromTarget(g.player,target);
 const charge=holdThird&&stage===3?{pressedAt:now,released:false,charged:false,aim}:null;
 if(charge)g.heldThird=charge;
 if(g.attack||g.recovery>0)g.pending.push({stage,aim,charge});else startAttack(g,stage,aim,charge);
 return 'attack-'+stage;
}
export function updatePointerAim(g,target){
 g.pointer=target;
 const charge=g.heldThird;
 if(!charge||charge.released||!target)return;
 charge.aim=aimFromTarget(g.player,target);
 if(g.attack?.charge===charge){
  g.attack.aim=charge.aim;g.attack.facing=charge.aim.facing;
 }
}
// Short mouse presses are normal combo attacks. A held press is a distinct
// charge gesture from ANY combo stage; no preceding swings or automatic chaining.
export function beginPointerAttack(g,now=g.clock,target=null){
 if(g.death)return 'dead';
 if(g.buttonHeld)return 'holding';
 g.buttonHeld=true;g.pointer=target;g.press=null;
 if(!g.armed){
  if(g.room==='start'&&nearChest(g)&&g.chest.phase==='loot'){
   g.chest.phase='empty';g.armed=true;
  }else return clickGame(g,now,target,false);
 }
 g.press={pressedAt:now,chargeStarted:false};
 return 'attack-input';
}
function beginStandaloneCharge(g,now){
 if(!g.press||g.press.chargeStarted||g.heldThird)return;
 g.press.chargeStarted=true;
 const aim=aimFromTarget(g.player,g.pointer);
 const charge={pressedAt:g.press.pressedAt,released:false,charged:false,aim};
 g.heldThird=charge;g.combo=0;g.lastClick=-Infinity;
 // A deliberate hold replaces buffered taps, but doesn't cancel a swing already
 // in progress or bypass the genuine finisher recovery.
 g.pending=[];
 if(g.attack||g.recovery>0)g.pending.push({stage:3,aim,charge});
 else startAttack(g,3,aim,charge);
}
export function endPointerAttack(g,now=g.clock,target=null,cancelled=false){
 if(target)updatePointerAim(g,target);
 const press=g.press;
 if(press&&!press.chargeStarted&&!cancelled&&now-press.pressedAt>=CLICK_HOLD_THRESHOLD_MS)beginStandaloneCharge(g,now);
 g.buttonHeld=false;g.press=null;
 if(press&&!press.chargeStarted&&!cancelled){clickGame(g,now,g.pointer,false);return false;}
 return releaseAttack(g,now,cancelled);
}
// Cancel a reserved or already raised third without generating a slash.
function cancelThird(g){
 const charge=g.heldThird;if(!charge)return false;
 if(g.attack?.charge===charge)g.attack=null;
 g.pending=g.pending.filter(next=>next.charge!==charge);
 g.heldThird=null;g.combo=0;g.lastClick=-Infinity;
 return true;
}
export function releaseAttack(g,now=g.clock,cancelled=false){
 const charge=g.heldThird;if(!charge)return false;
 payCharge(g.stats,charge,now);
 if(cancelled||now-charge.pressedAt>=THIRD_CANCEL_MS){cancelThird(g);return false;}
 charge.charged=now-charge.pressedAt>=THIRD_HOLD_MS&&charge.paidSteps===2;
 charge.released=true;g.heldThird=null;
 // The reserved third attack doesn't time out while being held.
 g.lastClick=now;
 return charge.charged;
}
export const PLAYER_DEATH_FRAME_MS=140,PLAYER_DEATH_DURATION_MS=6*PLAYER_DEATH_FRAME_MS;
export function playerDeathFrame(g){return g.death?Math.min(5,Math.floor(g.death.elapsed/PLAYER_DEATH_FRAME_MS)):null;}
export function beginPlayerDeath(g){
 if(g.death)return;
 g.death={elapsed:0,gameOver:false};
 g.attack=null;g.heldThird=null;g.buttonHeld=false;g.press=null;g.pending=[];g.effects=[];g.recovery=0;g.combo=0;g.lastClick=-Infinity;
 g.player.moving=false;g.stats.poison=[];g.stats.hurtMs=0;
}
export function resetTestPlayer(g){
 g.stats=createStats();g.death=null;g.attack=null;g.heldThird=null;g.buttonHeld=false;g.press=null;g.pending=[];g.effects=[];g.recovery=0;g.combo=0;g.lastClick=-Infinity;
 g.player.moving=false;
}
export function advanceGame(g,keys,dt,now=g.clock+dt*1000){
 if(g.death){
  g.death.elapsed=Math.min(PLAYER_DEATH_DURATION_MS+300,g.death.elapsed+dt*1000);
  g.death.gameOver=g.death.elapsed>=PLAYER_DEATH_DURATION_MS;
  return;
 }
 if(g.dialogue)return;
 if(g.stats.health.value<=0){beginPlayerDeath(g);return;}
 g.clock+=dt*1000;
 g.damageNumbers=advanceDamageNumbers(g.damageNumbers,dt);g.enemyEffects=advanceEnemyEffects(g.enemyEffects,dt);
 advanceStats(g.stats,dt);
 if(g.stats.health.value<=0){beginPlayerDeath(g);return;}
 if(g.buttonHeld&&g.press&&!g.press.chargeStarted&&now-g.press.pressedAt>=CLICK_HOLD_THRESHOLD_MS)beginStandaloneCharge(g,now);
 payCharge(g.stats,g.heldThird,now);
 if(g.heldThird&&!g.heldThird.released&&now-g.heldThird.pressedAt>=THIRD_CANCEL_MS)cancelThird(g);
 for(const fx of g.effects)fx.elapsed+=dt*1000;
 g.effects=g.effects.filter(fx=>fx.elapsed<fx.duration);
 const p=g.player,d=movement(p,keys),moving=!!(d.x||d.y);
 if(moving!==p.moving)p.elapsed=0;else p.elapsed+=dt*1000;
 p.moving=moving;if(moving)move(g,d.x,d.y,dt);
 if(g.chest.phase==='opening'){
  g.chest.elapsed+=dt*1000;
  if(g.chest.elapsed>=CHEST_FRAME_MS*10){g.chest.phase='loot';g.chest.elapsed=0;}
 }
 if(g.attack){
  const hold=g.attack.charge&&!g.attack.charge.released;
  // Hold at the actual elevated wind-up pose; no impact or effect until release.
  g.attack.elapsed=hold?Math.min(g.attack.elapsed+dt*1000,g.attack.duration*.24):g.attack.elapsed+dt*1000;
  // Spawn once, at the beginning of the active slash, at a fixed WORLD position.
  // It has no parent transform or reference to the moving sword/player.
  if(!g.attack.effectSpawned&&g.attack.elapsed>=g.attack.duration*.28){
   const a=g.attack,stage=a.stage,aim=a.aim,charged=stage===3&&!!a.charge?.charged;
   const distance=slashDistance(stage,charged);
   g.effects.push({room:g.room,stage,aim,facing:aim.facing,x:g.player.x+aim.x*distance,
     y:g.player.y-DRAW_HEIGHT/2+aim.y*distance,scale:slashScale(stage,charged),charged,damage:strikeDamage({stage,charged},g.attackModifiers.damage),elapsed:0,duration:stage===3?320:225});
   a.effectSpawned=true;
  }
  if(g.attack.elapsed>=g.attack.duration){
   const finishedStage=g.attack.stage,finishing=finishedStage===3;
   g.attack=null;
   if(finishing)g.recovery=FINISHER_RECOVERY_MS;
   else if(g.pending.length){const next=g.pending.shift();startQueuedAttack(g,next);}

  }
 } else if(g.recovery>0){
  g.recovery=Math.max(0,g.recovery-dt*1000);
  if(g.recovery===0&&g.pending.length){const next=g.pending.shift();startQueuedAttack(g,next);}
 }
 const r=ROOMS[g.room],room={...r,id:g.room},view=cameraView(g),allies=activeEnemies(g);
 const newRangedHazards=[],newSupportHazards=[],newCastleHazards=[],summons=[];
 const onDamage=d=>{if(g.death)return;damagePlayer(g.stats,d);if(g.stats.health.value<=0)beginPlayerDeath(g);};
 const onEffect=(kind,x,y,extra={})=>g.enemyEffects.push({...spawnEnemyEffect(g.room,kind,x,y),...extra});
 for(const {kind,b} of allies){
  if(g.death)break;
  if(kind==='boar'){
   const wasCharging=b.phase==='charge',bx=b.x,by=b.y;advanceBoar(b,r,p,dt);
   if(wasCharging&&!b.playerHit&&dashHitsPlayer(bx,by,b.x,b.y,p)){b.playerHit=true;onDamage(3);}
  }else if(kind==='slime')advanceSlime(b,r,p,dt,onDamage,onEffect);
  else if(kind==='mushroom')advanceMushroom(b,g.room,p,dt,shot=>g.projectiles.push(shot));
  else if(kind==='goblin')advanceGoblin(b,r,p,dt,onDamage,(x,y,aim)=>onEffect('goblin-swing',x,y,{aim,duration:GOBLIN_SWING_MS}));
  else if(kind==='dartGoblin')advanceDartGoblin(b,{...r,id:g.room},p,dt,shot=>g.projectiles.push(shot));
  else if(kind==='sparrow'||kind==='cow')advanceAnimal(b,r,p,dt,onDamage,onEffect,Math.random,view);
  else if(kind==='dog')advanceDog(b,r,p,dt,onDamage,onEffect);
  else if(BEE_TYPES.has(kind))advanceBeeScarecrow(b,room,p,dt,onDamage,onEffect,(x,y,owner)=>{
   if(g.room!=='test'||allies.length+summons.length>=48)return false;
   if([...allies,...summons].some(e=>e.b.hp>0&&overlapping(e,{kind:'sparrow',b:{x,y}})))return false;
   const bird=createSparrow(x,y);bird.x=x;bird.y=y;bird.summoner=owner;summons.push({kind:'sparrow',b:bird});return true;
  },[...allies,...summons]);
  else if(kind==='greatsword')advanceGreatsword(b,room,p,dt,onDamage,onEffect);
  else if(kind==='toad')advanceToad(b,room,p,dt,onDamage,onEffect,(x,y)=>{
   if(g.death||!Number.isFinite(x)||!Number.isFinite(y))return;
   p.x=clamp(x,r.wall.left+R,r.w-r.wall.right-R);p.y=clamp(y,r.wall.top+R,r.h-r.wall.bottom-R);
  });
  else if(CASTLE_TYPES.has(kind))advanceCastle(b,room,p,dt,onDamage,onEffect,h=>{if(g.castleHazards.length+newCastleHazards.length<96)newCastleHazards.push(h);});
  else if(MELEE_TYPES.has(kind))advanceMelee(b,room,p,dt,onDamage,onEffect);
  else if(RANGED_TYPES.has(kind))advanceRanged(b,room,p,dt,onDamage,onEffect,h=>{if(g.rangedHazards.length+newRangedHazards.length<96)newRangedHazards.push(h);});
  else if(SUPPORT_TYPES.has(kind))advanceSupport(b,room,p,dt,onDamage,onEffect,h=>{if(g.supportHazards.length+newSupportHazards.length<100)newSupportHazards.push(h);},ticks=>{if(!g.death)applyPoison(g.stats,ticks);},allies);
  else if(AIR_GHOST_TYPES.has(kind))advanceAirGhost(b,room,p,dt,onDamage,onEffect,view);
  else advanceNewEnemy(b,{...r,id:g.room},p,dt,onDamage,onEffect,shot=>g.stoneShots.push(shot));
  for(const fx of g.effects){
   if(g.death||b.hp<=0||fx.room!==g.room||fx.hitTargets?.has(b))continue;
   if((kind==='sparrow'||kind==='cow')&&!animalHittable(b))continue;
   if(AIR_GHOST_TYPES.has(kind)&&!airGhostHittable(b))continue;
   const scale=kind==='dartGoblin'?DART_GOBLIN_SIZE:kind==='mouse'?MOUSE_SIZE:kind==='dog'?DOG_SIZE:kind==='goblin'?GOBLIN_SIZE:kind==='chicken'?CHICKEN_SIZE:BEE_TYPES.has(kind)?beeScarecrowScale(b):CASTLE_TYPES.has(kind)?castleScale(b):kind==='greatsword'?greatswordScale(b):kind==='toad'?toadScale(b):kind==='sparrow'||kind==='cow'?bodyScale(b):MELEE_TYPES.has(kind)?meleeScale(b):RANGED_TYPES.has(kind)?rangedScale(b):SUPPORT_TYPES.has(kind)?supportScale(b):AIR_GHOST_TYPES.has(kind)?airGhostScale(b):1;
   const hit=kind==='boar'?slashHitsBoar(fx,b):kind==='slime'?slashHitsSlime(fx,b):kind==='mushroom'?slashHitsMushroom(fx,b):slashHitsGoblin(fx,b,scale);
   if(!hit)continue;
   (fx.hitTargets??=new Set()).add(b);
   if(MELEE_TYPES.has(kind)&&meleeBlocks(b,fx)){onEffect('shield-block',b.x+b.face*30,b.y-60,{duration:250,face:b.face});continue;}
   const actualDamage=fx.damage??strikeDamage(fx),staggerFx=resolveStagger(b,kind,fx,g.clock);
   let damage=0;
   if(kind==='boar')damage=receiveBoarStrike(b,r,p,staggerFx,actualDamage);
   else if(kind==='slime')damage=receiveSlimeStrike(b,r,staggerFx,actualDamage);
   else if(kind==='mushroom')damage=receiveMushroomStrike(b,staggerFx,actualDamage,r);
   else if(kind==='goblin')damage=receiveGoblinStrike(b,r,staggerFx,actualDamage);
   else if(kind==='dartGoblin')damage=receiveDartGoblinStrike(b,staggerFx,actualDamage,r);
   else if(kind==='sparrow'||kind==='cow')damage=receiveAnimalStrike(b,r,staggerFx,actualDamage);
   else if(kind==='dog')damage=receiveDogStrike(b,r,staggerFx,actualDamage);
   else if(BEE_TYPES.has(kind))damage=receiveBeeScarecrowStrike(b,r,staggerFx,actualDamage);
   else if(kind==='greatsword')damage=receiveGreatswordStrike(b,r,staggerFx,actualDamage);
   else if(kind==='toad')damage=receiveToadStrike(b,r,staggerFx,actualDamage);
   else if(CASTLE_TYPES.has(kind))damage=receiveCastleStrike(b,r,staggerFx,actualDamage);
   else if(MELEE_TYPES.has(kind))damage=receiveMeleeStrike(b,r,staggerFx,actualDamage);
   else if(RANGED_TYPES.has(kind))damage=receiveRangedStrike(b,r,staggerFx,actualDamage);
   else if(SUPPORT_TYPES.has(kind))damage=receiveSupportStrike(b,r,staggerFx,actualDamage);
   else if(AIR_GHOST_TYPES.has(kind))damage=receiveAirGhostStrike(b,r,staggerFx,actualDamage);
   else damage=receiveNewEnemyStrike(b,r,staggerFx,actualDamage);
   if(damage>0){
    const offset=kind==='slime'?58:kind==='mushroom'?76:kind==='boar'?100:104*scale;
    g.damageNumbers.push(createDamageNumber(g.room,b.x,b.y-offset,damage));
    if(b.hp<=0){
     awardChargedKill(g.stats,fx);
     if(['boar','slime','mushroom'].includes(kind))onEffect(kind+'-death',b.x,b.y);
    }
   }
  }
 }
 if(g.death)return;
 resolveEnemyCollisions(allies.filter(e=>(!AIR_GHOST_TYPES.has(e.kind)||airGhostSolid(e.b))&&(!BEE_TYPES.has(e.kind)||beeScarecrowSolid(e.b))),r);
 if(g.room==='test')g.testEnemies.push(...summons);
 // Remove exhausted corpses from the test list, so spawning can continue.
 if(g.room==='test')g.testEnemies=g.testEnemies.filter(({kind,b})=>b.phase!=='dead'||(!['boar','slime','mushroom'].includes(kind)&&b.elapsed<1500));
 g.stoneShots=advanceStoneShots(g.stoneShots,ROOMS,g.room,p,dt,onDamage,onEffect);
 if(g.death)return;
 g.rangedHazards=advanceRangedHazards(g.rangedHazards,room,p,dt,onDamage,onEffect).concat(newRangedHazards.filter(h=>!h.cancelled));
 if(g.death)return;
 g.castleHazards=advanceCastleHazards(g.castleHazards,room,p,dt,onDamage,onEffect).concat(newCastleHazards.filter(h=>!h.cancelled));
 if(g.death)return;
 g.supportHazards=advanceSupportHazards(g.supportHazards,dt).concat(newSupportHazards);
 // A corpse fades even if the player steps out of the room.
 if(g.room!=='goblin-field'&&g.goblin.hp<=0)advanceGoblin(g.goblin,ROOMS['goblin-field'],p,dt);
 if(g.room!=='dart-field'&&g.dartGoblin.hp<=0)advanceDartGoblin(g.dartGoblin,ROOMS['dart-field'],p,dt);
 g.projectiles=advancePoisonShots(g.projectiles,ROOMS,g.room,p,dt,(d,kind)=>{if(!g.death){if(kind==='dart')onDamage(d);else applyPoison(g.stats,d);}},(x,y,kind)=>{if(kind==='poison')g.enemyEffects.push(spawnEnemyEffect(g.room,'poison-splash',x,y));});
 const ease=1-Math.exp(-dt*8);
 g.camera.x+=(p.x-g.camera.x)*ease;g.camera.y+=(p.y-DRAW_HEIGHT/2-g.camera.y)*ease;
}
// [phase, pivotX, pivotY, angleDeg]. Lift from the hand BEFORE the strike.
 // The attack's high shoulder-level pivot stays in place through the actual sweep.
export const SWORD_HEIGHT=70, SWORD_PIVOT_OFFSET=82;
const SWORD_POSES=[
 [[0,23,-29,25],[.23,24,-78,-43],[.28,25,-78,-43],[.68,29,-78,136],[.83,29,-75,148],[1,23,-29,25]],
 [[0,23,-29,25],[.23,28,-68,135],[.28,28,-68,135],[.68,28,-78,-30],[.83,24,-79,-43],[1,23,-29,25]],
 [[0,23,-29,25],[.24,20,-87,-60],[.30,23,-87,-60],[.68,34,-79,143],[.82,31,-76,154],[1,23,-29,25]]
];
export function swingPose(stage,t){
 const keys=SWORD_POSES[stage-1],q=clamp(t,0,1);let i=1;
 while(i<keys.length-1&&q>keys[i][0])i++;
 const a=keys[i-1],b=keys[i],u=(q-a[0])/(b[0]-a[0]),k=u*u*(3-2*u);
 const mix=j=>a[j]+(b[j]-a[j])*k,x=mix(1),y=mix(2),angle=mix(3)*Math.PI/180;
 return {x,y,angle,tip:{x:x+Math.sin(angle)*SWORD_PIVOT_OFFSET,y:y-Math.cos(angle)*SWORD_PIVOT_OFFSET}};
}
// Normal attacks revert to their pre-1.4x scale.
 // Fully charged is exactly 1.5 times the ordinary third strike.
export const slashScale=(stage,charged=false)=>stage===3?(charged?1.28*1.5:1.28):1.10;
const halfFrameWidth=stage=>stage===3?66:42;
export function swordReach(stage){
 let max=0;
 for(let i=0;i<=100;i++){
  const pose=swingPose(stage,i/100);
  for(const r of [SWORD_PIVOT_OFFSET,SWORD_PIVOT_OFFSET-SWORD_HEIGHT]){
   max=Math.max(max,pose.x+Math.sin(pose.angle)*r+15.5*Math.abs(Math.cos(pose.angle)));
  }
 }
 return max;
}
export function slashDistance(stage,charged=false){
 // Bring the visual arc inward; contact with the sword is permitted.
 // The larger charged crescent expands outward while keeping its inner edge near the player.
 const normal=stage===3?140:108;
 return charged&&stage===3?normal+halfFrameWidth(stage)*(slashScale(stage,true)-slashScale(stage,false)):normal;
}
// Compare the boar body center with the oriented slash, not the cursor.
export function slashHitsBoar(fx,boar){
 const x=boar.x-fx.x,y=boar.y-60-fx.y;
 const forward=x*fx.aim.x+y*fx.aim.y,side=-x*fx.aim.y+y*fx.aim.x;
 // The crescent has a smaller longitudinal reach than its full transparent cell.
 const half=halfFrameWidth(fx.stage)*fx.scale;
 return Math.abs(forward)<=half+42&&Math.abs(side)<=70*fx.scale+36;
}
export function slashHitsSlime(fx,slime){
 const x=slime.x-fx.x,y=slime.y-31-fx.y,forward=x*fx.aim.x+y*fx.aim.y,side=-x*fx.aim.y+y*fx.aim.x;
 return Math.abs(forward)<=halfFrameWidth(fx.stage)*fx.scale+27&&Math.abs(side)<=70*fx.scale+25;
}
export function slashHitsMushroom(fx,m){
 const x=m.x-fx.x,y=m.y-39-fx.y,forward=x*fx.aim.x+y*fx.aim.y,side=-x*fx.aim.y+y*fx.aim.x;
 return Math.abs(forward)<=halfFrameWidth(fx.stage)*fx.scale+30&&Math.abs(side)<=70*fx.scale+28;
}
export function slashHitsGoblin(fx,b,bodyScale=1){
 const x=b.x-fx.x,y=b.y-64*bodyScale-fx.y,forward=x*fx.aim.x+y*fx.aim.y,side=-x*fx.aim.y+y*fx.aim.x;
 return Math.abs(forward)<=halfFrameWidth(fx.stage)*fx.scale+27*bodyScale&&Math.abs(side)<=70*fx.scale+32*bodyScale;
}
export function effectFrame(fx){
 const seq=ATTACK_FRAMES[fx.stage-1];
 if(fx.elapsed>=fx.duration)return null;
 return seq[Math.min(seq.length-1,Math.floor(fx.elapsed/fx.duration*seq.length))];
}
export function attackFrame(g){
 const fx=g.effects[g.effects.length-1];return fx?effectFrame(fx):null;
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
 const a=g.attack,t=a?clamp(a.elapsed/a.duration,0,1):0;
 const pose=a?swingPose(a.stage,t):{x:23,y:-29,angle:25*Math.PI/180};
 // A tiny shake of the sword only, while the lifted third strike is held.
 if(a?.charge&&!a.charge.released&&t>=.239){
  pose.x+=Math.sin(g.clock*.08)*.8;
  pose.y+=Math.cos(g.clock*.1)*.6;
  pose.angle+=Math.sin(g.clock*.11)*.022;
 }
 ctx.save();
 if(a){
  ctx.translate(Math.round(p.x),Math.round(p.y-DRAW_HEIGHT/2));
  ctx.rotate(a.aim.rotation);ctx.scale(a.aim.facing,1);
  ctx.translate(pose.x,pose.y+DRAW_HEIGHT/2);
 }else{
  ctx.translate(Math.round(p.x),Math.round(p.y));ctx.scale(p.facing,1);
  ctx.translate(pose.x,pose.y);
 }
 ctx.rotate(pose.angle);
 ctx.drawImage(img,-15.5*1.2,-SWORD_PIVOT_OFFSET*1.2,31*1.2,SWORD_HEIGHT*1.2);ctx.restore();
}
function drawOriginalSlashes(ctx,imgs,g){
 for(const fx of g.effects){
  if(fx.room!==g.room)continue;
  const i=effectFrame(fx);if(i===null)continue;
  const size=fx.scale;
  ctx.save();ctx.translate(Math.round(fx.x),Math.round(fx.y));
  ctx.rotate(fx.aim.rotation);
  // 1st strike uses an upside-down copy of the exact 2nd-strike frames.
  ctx.scale(fx.aim.facing,fx.stage===1?-1:1);
  cell(ctx,imgs.slashes,i,180,180,-90*size,-90*size,180*size,180*size);ctx.restore();
 }
}
function drawPig(ctx,imgs,g){
 const p=g.player;
 if(g.death){
  const i=playerDeathFrame(g);
  ctx.drawImage(imgs['player-death'],(i%3)*160,Math.floor(i/3)*160,160,160,Math.round(p.x)-80,Math.round(p.y)-150,160,160);
  return;
 }
 const f=currentFrame(p);
 if(g.attack&&p.moving)f.flip=g.attack.facing===1;
 ctx.save();ctx.translate(Math.round(p.x),Math.round(p.y));ctx.scale(f.flip?-1:1,1);
 const name=FRAME_NAMES[f.index];
 ctx.drawImage(imgs[name],-DRAW_WIDTH/2,-DRAW_HEIGHT,DRAW_WIDTH,DRAW_HEIGHT);
 if(g.stats.hurtMs>0){
  ctx.globalAlpha=.65*Math.min(1,g.stats.hurtMs/180);
  ctx.drawImage(imgs[name+'-hurt'],-DRAW_WIDTH/2,-DRAW_HEIGHT,DRAW_WIDTH,DRAW_HEIGHT);
 }
 ctx.restore();
 if(g.armed)drawSword(ctx,imgs.sword,p,g);
 if(showQuestion(g))ctx.drawImage(imgs.question,p.x-12,p.y-DRAW_HEIGHT-40,24,36);
}
function render(ctx,imgs,g){
 ctx.imageSmoothingEnabled=false;ctx.fillStyle='#000';ctx.fillRect(0,0,WIDTH,HEIGHT);
 const origin=cameraOrigin(g);ctx.save();ctx.translate(origin.x,origin.y);ctx.scale(VIEW_ZOOM,VIEW_ZOOM);
 drawRoom(ctx,imgs,ROOMS[g.room]);
 const entries=activeEnemies(g);
 for(const {kind,b} of entries){
  if(kind==='boar')drawBoarWarning(ctx,imgs,b);
  if(kind==='sparrow'||kind==='cow')drawAnimalWarning(ctx,imgs,b);
  if(AIR_GHOST_TYPES.has(kind))drawAirGhostWarning(ctx,imgs,b);
  if(BEE_TYPES.has(kind))drawBeeScarecrowGround(ctx,imgs,b);
  if(kind==='greatsword')drawGreatswordWarning(ctx,imgs,b);
 }
 drawSupportHazards(ctx,imgs,g.supportHazards,g.room);
 const drawFns={boar:drawBoar,slime:drawSlime,mushroom:drawMushroom,goblin:drawGoblin,dartGoblin:drawDartGoblin,sparrow:drawAnimal,cow:drawAnimal,chicken:drawNewEnemy,mouse:drawNewEnemy,dog:drawDog,viking:drawMelee,knight:drawMelee,spear:drawMelee,shield:drawMelee,mage:drawRanged,healer:drawSupport,spider:drawSupport,crow:drawAirGhost,ghost:drawAirGhost,bee:drawBeeScarecrow,scarecrow:drawBeeScarecrow,flail:drawCastle,crossbow:drawCastle,greatsword:drawGreatsword,toad:drawToad};
 for(const {kind,b} of entries)if(kind==='dog'&&b.axe?.phase==='ground')drawDogAxe(ctx,imgs,b);
 const objects=[{y:g.player.y,draw:()=>drawPig(ctx,imgs,g)},...entries.map(({kind,b})=>({y:b.y,draw:()=>drawFns[kind](ctx,imgs,b)}))];
 if(g.room==='start')objects.push({y:CHEST.y,draw:()=>drawChest(ctx,imgs,g)});
 objects.sort((a,b)=>a.y-b.y).forEach(o=>o.draw());
 for(const {kind,b} of entries)if(kind==='dog'&&b.axe?.phase==='air')drawDogAxe(ctx,imgs,b);
 for(const {kind,b} of entries)if(kind==='toad')drawToadWarning(ctx,imgs,b);
 drawEnemyEffects(ctx,imgs,g.enemyEffects,g.room);drawGoblinSwings(ctx,imgs,g.enemyEffects,g.room);drawPoisonShots(ctx,imgs,g.projectiles,g.room);drawDartShots(ctx,imgs,g.projectiles,g.room);drawStoneShots(ctx,imgs,g.stoneShots,g.room);drawAnimalEffects(ctx,imgs,g.enemyEffects,g.room);drawNewEnemyEffects(ctx,imgs,g.enemyEffects,g.room);drawDogEffects(ctx,imgs,g.enemyEffects,g.room);drawMeleeEffects(ctx,imgs,g.enemyEffects,g.room);drawRangedHazards(ctx,imgs,g.rangedHazards,g.room);drawRangedEffects(ctx,imgs,g.enemyEffects,g.room);drawSupportEffects(ctx,imgs,g.enemyEffects,g.room);drawAirGhostEffects(ctx,imgs,g.enemyEffects,g.room);drawCastleHazards(ctx,imgs,g.castleHazards,g.room);drawCastleEffects(ctx,imgs,g.enemyEffects,g.room);drawBeeScarecrowEffects(ctx,imgs,g.enemyEffects,g.room);drawGreatswordEffects(ctx,imgs,g.enemyEffects,g.room);drawToadEffects(ctx,imgs,g.enemyEffects,g.room);drawOriginalSlashes(ctx,imgs,g);drawDamageNumbers(ctx,g.damageNumbers,g.room);
 ctx.restore();drawDialogue(ctx,imgs,g,WIDTH,HEIGHT);
 if(g.death?.gameOver){
  ctx.save();ctx.fillStyle='rgba(0,0,0,.58)';ctx.fillRect(0,0,WIDTH,HEIGHT);
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='900 64px monospace';
  ctx.lineWidth=7;ctx.strokeStyle='#260e0d';ctx.strokeText('GAME OVER',WIDTH/2,HEIGHT*.38);
  ctx.fillStyle='#ffe6d9';ctx.fillText('GAME OVER',WIDTH/2,HEIGHT*.38);
  ctx.font='bold 18px monospace';ctx.fillStyle='#fff2e5';ctx.fillText('Enter to restart',WIDTH/2,HEIGHT*.48);ctx.restore();
 }
}
function boot(){
 const canvas=document.querySelector('#game'),status=document.querySelector('#status'),ctx=canvas.getContext('2d');
 const testMode=new URLSearchParams(location.search).get('test')==='1';
 const g=createGame(testMode),keys=new Set(),hud=document.querySelector('#hud'),hudCtx=hud.getContext('2d');
 if(!testMode)openDialogue(g,INTRO_DIALOGUE);
 if(testMode){
  document.body.classList.add('test');const mode=document.querySelector('#mode');mode.href='?v=30';mode.textContent='본편으로';
  const panel=document.querySelector('#spawn-panel');panel.hidden=false;
  const add=(label,act)=>{const button=document.createElement('button');button.type='button';button.textContent=label;button.addEventListener('click',act);panel.append(button);};
  for(const [kind,[name]] of Object.entries(SPAWN_TYPES))add(name,()=>spawnTestEnemy(g,kind));
  add('모두 제거',()=>clearTestEnemies(g));add('능력치 초기화',()=>{keys.clear();resetTestPlayer(g);});
 }

 window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  if(g.death){
   if(!e.repeat&&e.code==='Enter'&&g.death.gameOver){keys.clear();Object.assign(g,createGame(testMode));if(!testMode)openDialogue(g,INTRO_DIALOGUE);}
   e.preventDefault();return;
  }
  if(g.dialogue){
   if(!e.repeat&&['Space','Enter','Escape'].includes(e.code)){keys.clear();advanceDialogue(g);}
   e.preventDefault();return;
  }
  if(pressKey(g.player,keys,e.code))e.preventDefault();
 });
 window.addEventListener('keyup',e=>{if(releaseKey(g.player,keys,e.code))e.preventDefault();});
 let point=null,activePointer=null;
 const worldTarget=()=>point?pointerTarget(g,canvas.getBoundingClientRect(),point.x,point.y):null;
 const end=(e,cancelled=false)=>{
  if(e&&activePointer!==null&&e.pointerId!==activePointer)return;
  if(e&&Number.isFinite(e.clientX)&&Number.isFinite(e.clientY))point={x:e.clientX,y:e.clientY};
  endPointerAttack(g,performance.now(),worldTarget(),cancelled);
  activePointer=null;
 };
 window.addEventListener('blur',()=>{keys.clear();end(null,true);});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){keys.clear();end(null,true);}});
 canvas.addEventListener('pointerdown',e=>{if(e.button===0){
  e.preventDefault();
  if(g.death)return;
  if(g.dialogue){keys.clear();advanceDialogue(g);return;}
  if(activePointer!==null)return;
  activePointer=e.pointerId;point={x:e.clientX,y:e.clientY};
  const result=beginPointerAttack(g,performance.now(),worldTarget());
  if(result.startsWith('attack-')&&canvas.setPointerCapture)canvas.setPointerCapture(e.pointerId);
 }});
 window.addEventListener('pointermove',e=>{
  if(activePointer!==null&&e.pointerId!==activePointer)return;
  point={x:e.clientX,y:e.clientY};
  updatePointerAim(g,worldTarget());
 });
 window.addEventListener('pointerup',e=>{if(e.button===0&&activePointer!==null)end(e);});
 window.addEventListener('pointercancel',e=>{if(activePointer!==null)end(e,true);});
 canvas.addEventListener('lostpointercapture',e=>{if(activePointer!==null&&g.buttonHeld)end(e,true);});
 const V28_ASSETS=['player-death','viking','vikingfx','knight','knightfx','spear','spearfx','crow','crowfx','ghost','mage','mageorb','magebeam','shield','shieldfx','healer','healerfx','spider','webfx'];
 const V29_ASSETS=['bee','beefx','scarecrow','scarecrowfx','flail','flailfx','crossbow','crossbowfx'];
 const V30_ASSETS=['greatsword','greatswordfx','toad','toadfx'];
 const names=[...FRAME_NAMES,'room-square','room-rect','wall-h','wall-v','chests','question','sword','slashes','boar','boar-dash','boar-warning','boar-hit','hud-frame','hud-bars','boar-death','slime','slime-fx','slime-hit','portraits','mushroom','poison-fx','goblin','club-fx','dart-goblin','dart','sparrow','sparrow-warning','sparrowfx','chicken','chickenfx','cow','cowfx','mouse','stone','stonefx','dog','dogfx','axe',...V28_ASSETS,...V29_ASSETS,...V30_ASSETS];
 Promise.all(names.map(name=>new Promise((resolve,reject)=>{
  const im=new Image();im.onload=()=>resolve([name,im]);im.onerror=()=>reject(name);
  im.src='./assets/'+name+(FRAME_NAMES.includes(name)?'.png?v=1':V30_ASSETS.includes(name)?'.webp?v=30':V29_ASSETS.includes(name)?'.webp?v=29':V28_ASSETS.includes(name)?'.webp?v=28':['dog','dogfx','axe'].includes(name)?'.webp?v=27':['goblin','sparrow','sparrow-warning','sparrowfx','chicken','chickenfx','cow','cowfx','mouse','stone','stonefx'].includes(name)?'.webp?v=26':['dart-goblin','dart'].includes(name)?'.webp?v=24':['goblin','club','club-fx'].includes(name)?'.webp?v=23':name==='mushroom'||name==='poison-fx'?'.webp?v=20':name==='portraits'?'.webp?v=19':name==='slime'||name==='slime-fx'?'.webp?v=18':name==='slime-hit'||name==='boar-death'?'.webp?v=17':name.startsWith('hud-')?'.webp?v=13':name==='boar-hit'?'.webp?v=11':name.startsWith('boar')?'.webp?v=10':'.webp?v=2');
 }))).then(entries=>{
  const imgs=Object.fromEntries(entries);let prev=null,lastStatus='';
  // Cache the red-tinted sprites once; no per-frame canvas allocation.
  for(const name of [...FRAME_NAMES,'boar','slime','mushroom','goblin','dart-goblin','sparrow','chicken','cow','mouse','dog','viking','knight','spear','crow','ghost','mage','shield','healer','spider','bee','scarecrow','flail','crossbow','greatsword','toad']){
   const img=imgs[name],c=document.createElement('canvas');c.width=img.width;c.height=img.height;
   const t=c.getContext('2d');t.drawImage(img,0,0);t.globalCompositeOperation='source-atop';
   t.fillStyle='rgba(228,40,32,.48)';t.fillRect(0,0,c.width,c.height);imgs[name+'-hurt']=c;
  }
  function tick(time){
   const dt=prev===null?0:Math.min((time-prev)/1000,.05);prev=time;
   if(point)updatePointerAim(g,worldTarget());
   advanceGame(g,keys,dt,time);render(ctx,imgs,g);hudCtx.clearRect(0,0,hud.width,hud.height);drawHUD(hudCtx,imgs,g.stats);
   const line=currentDialogue(g);
   const msg=g.death?'GAME OVER':line?line.speaker+' · '+line.text+' · 클릭 또는 Enter로 계속':g.chest.phase==='opening'?'보물상자를 여는 중…':g.armed?(g.heldThird?'차징 중 · 마우스를 놓아 발동':'좌클릭 · 검 공격'):g.chest.phase==='loot'&&nearChest(g)?'좌클릭 · 검 장착':showQuestion(g)?'좌클릭 · 상자 열기':'W A S D · 이동';
   const values=g.stats;
   const full=msg+' · 체력 '+values.health.value+'/'+values.health.max+' · 보호막 '+values.shield.value+'/'+values.shield.max+' · 마나 '+values.mana.value+'/'+values.mana.max;
   if(full!==lastStatus){status.textContent=full;lastStatus=full;}
   requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
 }).catch(()=>{status.textContent='게임 이미지를 불러오지 못했습니다. 페이지를 새로고침해 주세요.';});
}
if(typeof document!=='undefined')boot();
