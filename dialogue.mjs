// Data-driven dialogue: every line can choose a speaker and one of ten expressions.
export const INTRO_DIALOGUE=[{speaker:'진욱',text:'어? 뭐야 여긴',portrait:6}];
export function openDialogue(game,lines){
 if(!Array.isArray(lines)||!lines.length)return false;
 game.dialogue={lines:lines.map(line=>({...line})),index:0};
 game.player.moving=false;
 return true;
}
export function currentDialogue(game){return game.dialogue?.lines[game.dialogue.index]??null;}
export function advanceDialogue(game){
 if(!game.dialogue)return false;
 game.dialogue.index++;
 if(game.dialogue.index>=game.dialogue.lines.length)game.dialogue=null;
 return true;
}
export function drawDialogue(ctx,imgs,game,width,height){
 const line=currentDialogue(game);if(!line)return;
 ctx.save();
 // Soft dark fade rather than an opaque rectangular panel; keep gameplay visible.
 const top=height*.57,shade=ctx.createLinearGradient(0,top,0,height);
 shade.addColorStop(0,'rgba(8,8,10,0)');
 shade.addColorStop(.34,'rgba(8,8,10,.56)');
 shade.addColorStop(1,'rgba(8,8,10,.88)');
 ctx.fillStyle=shade;ctx.fillRect(0,top,width,height-top);
 const i=Math.max(0,Math.min(9,(line.portrait??6)-1)),cell=192;
 const w=245,h=245;
 ctx.imageSmoothingEnabled=false;
 ctx.drawImage(imgs.portraits,(i%5)*cell,Math.floor(i/5)*cell,cell,cell,width-w-22,height-h,w,h);
 ctx.textAlign='left';ctx.textBaseline='top';ctx.fillStyle='#f6dda3';
 ctx.font='bold 23px "Malgun Gothic", "Noto Sans CJK KR", sans-serif';
 ctx.fillText(line.speaker,42,height-135);
 ctx.fillStyle='#fff';ctx.font='bold 25px "Malgun Gothic", "Noto Sans CJK KR", sans-serif';
 const maxW=width-w-100;
 let y=height-94;
 for(const para of String(line.text).split('\n')){
  let row='';
  for(const ch of para){
   if(row&&ctx.measureText(row+ch).width>maxW){ctx.fillText(row,42,y);y+=32;row='';}
   row+=ch;
  }
  ctx.fillText(row,42,y);y+=32;
 }
 ctx.font='bold 16px sans-serif';ctx.fillStyle='rgba(255,255,255,.7)';ctx.fillText('▼',width-w-55,height-30);
 ctx.restore();
}
