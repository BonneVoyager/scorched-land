// Ambient animation is read-only. The waterline and pocket locations are
// taken directly from the simulation, including after craters and slides.
function drawHazards(ctx,bounds) {
  const {depth,gas}=game.hazards;
  const frame=Math.floor(game.time*10);
  ctx.save();
  for(const pocket of gas) {
    if(pocket.spent) continue;
    const {x,y}=pocket;
    if(bounds && (x+32<bounds.left || x-28>bounds.right || y+32<bounds.top || y-24>bounds.bottom)) continue;
    const pulse=.5+.5*Math.sin(game.time*3+x);
    const rim='rgba(255,154,25,'+(.2+pulse*.45)+')';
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
      ctx.fillStyle=rim;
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

  // A windblown flame can reach past the column that emitted it.
  const pad=20+Math.abs(game.wind)*1.5;
  const first=bounds?Math.max(0,Math.floor((bounds.left-pad)/CELL)):0;
  const end=bounds?Math.min(depth.length,Math.ceil((bounds.right+pad)/CELL)):depth.length;
  for(let i=first;i<end;i++) {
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
  drawRunoff(ctx);
  ctx.restore();
}

// The signed volume still crossing each bank gives the direction of a
// spill, even where individual columns are too shallow to draw a pool.
function drawRunoff(ctx) {
  const {depth,runoff,steps}=game.hazards;
  if(!runoff?.length || steps>RUNOFF_START) return;
  const frame=Math.floor(game.time*60);
  let pending=0;
  for(let n=0;n<runoff.length-1;n++) {
    const [i,goal]=runoff[n], [j,next]=runoff[n+1];
    pending+=depth[i]-goal;
    if(!pending || Math.max(goal,depth[i])<=0 || Math.max(next,depth[j])<=0) continue;
    const dir=Math.sign(pending),from=dir>0?i:j,to=dir>0?j:i;
    const rate=Math.abs(pending)/(steps-RUNOFF_END+1);
    const thickness=Math.min(5,1+Math.floor(Math.sqrt(rate)));
    for(let k=from;k!==to;k+=dir) {
      const x=(k+dir)*CELL;
      const y=game.land[k+dir]-depth[k+dir], prev=game.land[k]-depth[k];
      if(depth[k]<0 || depth[k+dir]<0 || y<prev || (depth[k+dir]>6 && y-prev<6)) continue;
      const shine=(k*dir-frame)&7;
      ctx.fillStyle=shine<2?'#a2f6ec':'#52bccf';
      ctx.fillRect(x,prev-thickness,CELL,y-prev+thickness);
      if(y-prev>10) {
        ctx.fillStyle='#cefdf2';
        ctx.fillRect(x,prev+Math.floor((y-prev-5)*((frame+k)&7)**2/64),CELL,5);
      }
    }
  }
}
