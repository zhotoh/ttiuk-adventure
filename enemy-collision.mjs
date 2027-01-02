// Footprint collisions are independent of artwork, weapon swings and flying sprites.
// Vertical radii are smaller for the top-down perspective.
import {boarBoundaryPath,BOAR_DASH_MAX} from './boar.mjs?v=29';
const radii={boar:[55,28],slime:[27,21],mushroom:[28,20],goblin:[27,18.9],dartGoblin:[24,17],sparrow:[20,15],chicken:[27,18.9],cow:[49.4,33.8],mouse:[20,15],dog:[27,18.9],viking:[32,21],knight:[30,21],spear:[28,21],shield:[33,23],crow:[20,15],ghost:[21,17],mage:[27,20],healer:[26,20],spider:[20.3,13.3],bee:[21,15],scarecrow:[29,20],flail:[32,22],crossbow:[27,19],greatsword:[36,25],toad:[30,21]};
export const solidEnemy=({kind,b})=>b.hp>0&&!(kind==='boar'&&b.phase==='charge')&&(kind!=='sparrow'||['ground','hit'].includes(b.phase));
export const enemyFootprint=kind=>radii[kind]??[30,21];
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function weight(e){
 if(e.kind==='scarecrow'||e.kind==='shield'&&e.b.phase==='guard')return 0;
 if(e.kind==='boar'&&e.b.phase==='prep')return .05;
 if(e.kind==='mushroom'||e.b.phase==='warning'||e.b.phase==='attack')return .22;
 return 1;
}
export function overlapping(a,b,tolerance=0){
 const [ax,ay]=enemyFootprint(a.kind),[bx,by]=enemyFootprint(b.kind);
 return Math.hypot((a.b.x-b.b.x)/(ax+bx),(a.b.y-b.b.y)/(ay+by))<1-tolerance;
}
function shift(e,room,dx,dy){
 if(e.kind==='scarecrow'||e.kind==='shield'&&e.b.phase==='guard')return {x:0,y:0};
 const b=e.b,[rx,ry]=enemyFootprint(e.kind),ox=b.x,oy=b.y;
 // Keep collision-induced displacements on the walkable floor.
 b.x=clamp(b.x+dx,room.wall.left+rx,room.w-room.wall.right-rx);
 b.y=clamp(b.y+dy,room.wall.top+ry,room.h-room.wall.bottom-ry);
 return {x:b.x-ox,y:b.y-oy};
}
export function resolveEnemyCollisions(entries,room){
 const solid=entries.filter(solidEnemy);
 if(solid.length<2)return;
 const starting=solid.map(({b})=>({x:b.x,y:b.y}));
 // Several small iterations handle crowded corners without hard stops or deadlocks.
 for(let pass=0;pass<12;pass++){
  let moved=false;
  for(let i=0;i<solid.length;i++)for(let j=i+1;j<solid.length;j++){
   const a=solid[i],b=solid[j],ar=enemyFootprint(a.kind),br=enemyFootprint(b.kind);
   const rx=ar[0]+br[0],ry=ar[1]+br[1];
   let nx=(b.b.x-a.b.x)/rx,ny=(b.b.y-a.b.y)/ry,d=Math.hypot(nx,ny);
   if(d>=.998)continue;
   if(d<1e-8){const angle=(i*2.399963+j*1.618034)% (2*Math.PI);nx=Math.cos(angle);ny=Math.sin(angle);d=0;}
   else{nx/=d;ny/=d;}
   const dx=nx*rx*(1-d+.004),dy=ny*ry*(1-d+.004);
   const wa=weight(a),wb=weight(b);if(wa+wb===0)continue;const share=wa/(wa+wb);
   const sa=shift(a,room,-dx*share,-dy*share),sb=shift(b,room,dx*(1-share),dy*(1-share));
   // If a wall prevents one monster from moving, let the other take the remainder.
   const mx=dx-sb.x+sa.x,my=dy-sb.y+sa.y;
   if(Math.abs(mx)+Math.abs(my)>.05){const s=shift(b,room,mx,my);shift(a,room,s.x-mx,s.y-my);}
   moved=true;
  }
  if(!moved)break;
 }
 // Preserve motion interpolations and boar's planned charge after separation.
 for(let i=0;i<solid.length;i++){
  const {kind,b}=solid[i],dx=b.x-starting[i].x,dy=b.y-starting[i].y;
  if(Math.abs(dx)+Math.abs(dy)<1e-8)continue;
  if((kind==='slime'||kind==='toad')&&b.phase==='hop'){for(const q of [b.from,b.to])if(q){q.x+=dx;q.y+=dy;}}
  if((kind==='slime'||kind==='boar')&&b.phase==='hit'){for(const q of [b.hitFrom,b.hitTo])if(q){q.x+=dx;q.y+=dy;}}
  if(kind==='boar'&&b.phase==='prep'){
   const boundary=boarBoundaryPath(b,room,b.dx,b.dy),remaining=BOAR_DASH_MAX;
   b.path=boundary.length<=remaining?boundary:{length:remaining,x:b.x+b.dx*remaining,y:b.y+b.dy*remaining,wall:false,side:null};
   b.remaining=b.path.length;
  }
 }
}
