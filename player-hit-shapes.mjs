// World-space intersections against the pig's rendered body, excluding ears,
// hooves and lower legs. Ground hazards remain independent foot-space tests.
import {playerBodyBoxes} from './player-hitbox.mjs?v=29';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const eps=1e-7;

// Oriented rectangular strike/beam with a flat start/end (not a round cap).
// SAT against axis-aligned body boxes: projections along the four unique axes.
export function orientedRectHitsPlayer(p,x,y,dx,dy,length,halfWidth){
 if(length<=0||halfWidth<0)return false;
 const n=Math.hypot(dx,dy);if(n<=eps)return false;
 dx/=n;dy/=n;
 const ux=dx,uy=dy,vx=-dy,vy=dx,h=length/2,cx=x+ux*h,cy=y+uy*h;
 for(const b of playerBodyBoxes(p)){
  const bx=(b.left+b.right)/2-cx,by=(b.top+b.bottom)/2-cy,
   rx=(b.right-b.left)/2,ry=(b.bottom-b.top)/2;
  if(Math.abs(bx)>rx+h*Math.abs(ux)+halfWidth*Math.abs(vx)+eps)continue;
  if(Math.abs(by)>ry+h*Math.abs(uy)+halfWidth*Math.abs(vy)+eps)continue;
  if(Math.abs(bx*ux+by*uy)>h+rx*Math.abs(ux)+ry*Math.abs(uy)+eps)continue;
  if(Math.abs(bx*vx+by*vy)>halfWidth+rx*Math.abs(vx)+ry*Math.abs(vy)+eps)continue;
  return true;
 }
 return false;
}
// Segment clipping against a box. Used at the cone's two radial boundaries.
function segmentBox(x0,y0,x1,y1,b){
 let lo=0,hi=1;
 for(const [v,d,min,max] of [[x0,x1-x0,b.left,b.right],[y0,y1-y0,b.top,b.bottom]]){
  if(Math.abs(d)<=eps){if(v<min||v>max)return false;continue;}
  const a=(min-v)/d,c=(max-v)/d;lo=Math.max(lo,Math.min(a,c));hi=Math.min(hi,Math.max(a,c));
  if(lo>hi+eps)return false;
 }
 return true;
}
// A convex forward swing sector. Test corners, nearest point, and both
// boundary rays to detect even partial overlap of the body with the sector.
export function sectorHitsPlayer(p,x,y,dx,dy,range,minCos=.24){
 if(range<=0)return false;
 const n=Math.hypot(dx,dy);if(n<=eps)return false;
 dx/=n;dy/=n;const c=clamp(minCos,0,1),s=Math.sqrt(1-c*c),r2=range*range;
 const inside=(px,py)=>{const a=px-x,b=py-y,d2=a*a+b*b;return d2<=r2+eps&&(d2<=eps||a*dx+b*dy+eps>=c*Math.sqrt(d2));};
 for(const b of playerBodyBoxes(p)){
  const px=clamp(x,b.left,b.right),py=clamp(y,b.top,b.bottom);
  if((px-x)**2+(py-y)**2>r2+eps)continue;
  if(inside(px,py)||inside(b.left,b.top)||inside(b.left,b.bottom)||inside(b.right,b.top)||inside(b.right,b.bottom))return true;
  for(const side of [-1,1]){
   const ex=x+range*(dx*c-dy*s*side),ey=y+range*(dy*c+dx*s*side);
   if(segmentBox(x,y,ex,ey,b))return true;
  }
 }
 return false;
}
