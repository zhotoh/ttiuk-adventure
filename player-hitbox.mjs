// Direct hits use the visible pig's head, snout, upper arms and torso.
// Coordinates in rendered world pixels, relative to the sprite's bottom center.
// Keep ears, lower legs and black hooves outside; ground attacks still use feet.
const FRONT=[
 [-12,12,-124,-117],
 [-26,26,-117,-110],
 [-32,32,-110,-101],
 [-36,36,-101,-88],
 [-31,31,-88,-82],
 [-23,23,-82,-75],
 [-17,17,-75,-70],
 [-24,24,-70,-61],
 [-30,30,-61,-54],
 [-32,-22,-54,-48],[22,32,-54,-48],
 [-20,20,-61,-38]
];
const SIDE=[
 [-10,13,-123,-116],[-23,26,-116,-109],[-29,31,-109,-99],
 [-34,33,-99,-87],[-32,28,-87,-80],[-22,22,-80,-75],
 [-15,15,-75,-70],[-24,22,-70,-61],[-29,27,-61,-54],
 [-29,-20,-54,-49],[20,27,-54,-49],[-20,20,-61,-38]
];
export function playerBodyBoxes(p){
 const flip=p.moving&&p.facing===1?-1:1;
 return (p.moving?SIDE:FRONT).map(([x0,x1,y0,y1])=>({left:p.x+(flip===1?x0:-x1),right:p.x+(flip===1?x1:-x0),top:p.y+y0,bottom:p.y+y1}));
}
function boxContact(x0,y0,x1,y1,box,radius){
 let lo=0,hi=1;
 for(const [v,d,min,max] of [[x0,x1-x0,box.left-radius,box.right+radius],[y0,y1-y0,box.top-radius,box.bottom+radius]]){
  if(Math.abs(d)<1e-10){if(v<min||v>max)return Infinity;continue;}
  const a=(min-v)/d,b=(max-v)/d;lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));if(lo>hi)return Infinity;
 }
 return lo;
}
export function playerBodyContact(p,x0,y0,x1,y1,radius=0){
 let first=Infinity;
 for(const box of playerBodyBoxes(p))first=Math.min(first,boxContact(x0,y0,x1,y1,box,Math.max(0,radius)));
 return first;
}
export function segmentHitsPlayerBody(p,x0,y0,x1,y1,radius=0){
 return Number.isFinite(playerBodyContact(p,x0,y0,x1,y1,radius));
}
