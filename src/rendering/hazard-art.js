// Ambient animation is read-only. The waterline and pocket locations are
// taken directly from the simulation, including after craters and slides.
function drawHazards(ctx) {
  const {depth,gas}=game.hazards;
  const frame=Math.floor(game.time*10);
  ctx.save();
  for(const pocket of gas) {
    if(pocket.spent) continue;
    const {x,y}=pocket;
    const pulse=.5+.5*Math.sin(game.time*3+x);
    // Hollow amber geode with a bright lower seam and rising gas bubbles.
    for(let j=-7;j<=7;j++) {
      const px=x+j*4;
      const h=4*Math.round(4.5*Math.sqrt(1-(j/7.6)**2));
      const top=y-h+(j%3===0?4:0);
      const bottom=y+h+(j%4===0?4:0);
      ctx.fillStyle='#421429';
      ctx.fillRect(px,top-4,4,bottom-top+9);
      ctx.fillStyle='#b84c28';
      ctx.fillRect(px,top,4,bottom-top+4);
      ctx.fillStyle='#522130';
      ctx.fillRect(px,top+4,4,bottom-top-8);
      ctx.fillStyle=j%3===0?'#ffe177':'#ff9632';
      ctx.fillRect(px,bottom-5,4,5);
      ctx.fillStyle='rgba(255,154,25,'+(.2+pulse*.45)+')';
      ctx.fillRect(px,top,4,3);
    }
    for(let k=0;k<3;k++) {
      const dy=Math.floor((frame*.4+k*2+x)%6)*4;
      const px=x+12*k-12,py=y+4-dy;
      ctx.fillStyle='#ffae3d';
      ctx.fillRect(px,py,k===1?9:5,k===1?9:5);
      ctx.fillStyle='#fff099';
      ctx.fillRect(px,py,4,4);
    }
  }

  for(let i=0;i<depth.length;i++) {
    const d=Math.abs(depth[i]);
    if(d<2) continue;
    const hot=depth[i]<0, x=i*CELL, y=game.land[i]-d;
    const ripple=Math.sin(x*.057-frame*.35)+Math.cos(x*.18+frame*.28);
    ctx.fillStyle=hot?'#c73b1c':'#2e6686';
    ctx.fillRect(x,y,CELL,d);
    ctx.fillStyle=hot?'#f75b15':'#318dac';
    ctx.fillRect(x,y,CELL,Math.min(d,Math.round(d*.57+ripple)));
    ctx.fillStyle=hot?'#ff9b0a':'#5fc4cb';
    ctx.fillRect(x,y,CELL,Math.min(d,8));
    ctx.fillStyle=hot?'#ffed68':'#a2eddd';
    ctx.fillRect(x,y,CELL,Math.min(d,ripple>1?5:3));
    if(ripple>1.3 && d>=12) ctx.fillRect(x,y+8,CELL,3);
    if(hot && d>=7 && i%5===0) {
      drawFlame(ctx,x,y,15+i%13,game.time,game.wind);
    }
  }
  ctx.restore();
}
