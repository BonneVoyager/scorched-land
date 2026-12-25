// The classic atlas has a smoke plume baked into the sky. Continue the
// distant hills up to the hot rim so moving smoke can follow either wind.
function prepareAtmosphere(scene, valley, ridge) {
  scene.save();
  for (let x=464; x<1216; x+=CELL) {
    const bottom=ridge[x/CELL]-3;
    const edge=Math.min(1,(x-464)/184,(1216-x)/280);
    for(let y=500;y<bottom;y+=4) {
      scene.globalAlpha=edge*Math.min(1,(y-500)/20);
      const h=Math.min(4,bottom-y);
      scene.drawImage(valley.canvas,x,y,CELL,h,x,y,CELL,h);
    }
  }
  // Sunset haze in the narrow bottom of the canyon.
  const haze=scene.createLinearGradient(0,535,0,752);
  haze.addColorStop(0,'#ffb28b00');
  haze.addColorStop(1,'#ff9b7952');
  scene.fillStyle=haze;
  for(let x=510;x<1080;x+=CELL) {
    scene.globalAlpha=Math.min(1,(x-510)/70,(1080-x)/60);
    scene.fillRect(x,535,CELL,ridge[x/CELL]-538);
  }
  scene.restore();
}

let sockFabric;
function drawWindsock(ctx, x, time, wind, groundAt=ground) {
  const base=groundAt(x), speed=Math.abs(wind), dir=wind<0?-1:1;
  const taut=1-Math.exp(-speed/4);
  const length=Math.round(23+47*taut+speed*.25);
  const sag=43*(1-taut)**1.5-9*taut;
  // Keep the hanging tail clear of the crater rim even in still air.
  const clearance=Math.max(31,Math.ceil(sag)+16);
  let height=59;
  const reach=speed?length+12:41;
  for(let dx=0;dx<reach;dx+=CELL) {
    height=Math.max(height,base-groundAt(x+dir*dx)+clearance);
  }
  ctx.save();
  ctx.translate(x,base-height);
  ctx.scale(dir,1);
  let g=ctx;
  function rect(color,x,y,w,h) {
    g.fillStyle=color;
    g.fillRect(x,y,w,h);
  }
  const iron='#170f20';
  rect(iron,-3,-16,6,height+17);
  rect('#71374b',-2,-14,2,height+12);
  rect(iron,-4,height-6,9,7);
  rect(iron,-3,-17,5,4);
  rect('#ffd57e',-2,-16,2,3);
  for (const sign of [-1,1]) {
    rect(iron,2,sign*7-1,6,3);
    rect(iron,7,sign*9-1,5,3);
  }
  rect(iron,10,-12,4,25);
  rect('#ffb15e',11,-9,2,18);

  // Stitch the fabric at native resolution before scaling the whole flag.
  sockFabric??=layer(96,96);
  g=sockFabric;
  g.setTransform(1,0,0,1,0,32);
  g.clearRect(0,-32,96,96);
  function stripe(col,top,radius,red,glint) {
    rect(red?'#651c2d':'#9b503f',col,top,2,radius*2+2);
    rect(red?'#ae1e24':'#e59659',col,top,2,radius*2-2);
    rect(red?'#df3022':'#ffce87',col,top+1,2,Math.round(radius*1.3));
    rect(red?'#ff6547':'#fff2c6',col,top+2,2,4);
    if(glint) rect(red?'#ffac69':'#fff7dd',col,top+3,2,radius);
  }
  if(speed) {
    // A travelling wave grows along the tapered fabric.
    const beat=time*(4+speed*.67);
    for(let i=0;i<length;i+=2) {
      const u=i/length, wave=beat-6.3*u;
      const flutter=(Math.sin(wave)+.4*Math.sin(1.7*beat-9*u))*(3+taut*3);
      const y=2*Math.round((sag*u*u+flutter*u)/2);
      const radius=Math.round(12-3*u+Math.sin(wave+.8));
      const band=Math.floor(u*5);
      stripe(13+i,y-radius,radius,band%2===0,i===2 || Math.floor((i-2)/length*5)!==band);
    }
  } else {
    // Still air. Keep the mouth open on its hoop, then hang vertically.
    g.save();
    g.rotate(Math.PI/2);
    for(let i=0;i<58;i+=2) {
      const sway=2*Math.round(i/58*Math.sin(time*1.5));
      const right=38-2*Math.round(10*Math.max(0,1-i/20)**2)+sway;
      const left=13+clamp(i-20,0,6)+Math.round(i/20)+sway;
      stripe(i-10,-right,Math.floor((right-left)/2),Math.floor(i/12)%2===0,i%12===0);
    }
    g.restore();
  }
  rect('#fff3bc',13,-10,2,15);
  ctx.drawImage(g.canvas,0,-32);
  ctx.restore();
}

// Shared by the lava surface, the classic pit and fresh impact craters.
// Coordinates are the center of the flame's base and its nominal height.
function drawFlame(ctx,x,y,size,time,wind) {
  const phase=x*1.73+Math.floor(time*15)*.59;
  const h=size*(.87+.28*Math.sin(phase)+.16*Math.sin(phase*1.71));
  for(let row=0;row<h;row+=4) {
    const t=row/h;
    const drift=wind*.039*row+Math.sin(phase-5*t)*t*size*.22;
    const cx=Math.round((x+drift)/2)*2;
    const r=2+2*Math.floor(size*.16*(1-t)**1.45);
    ctx.fillStyle=t>.76?'#ff9619':'#f94a0a';
    ctx.fillRect(cx-r,y-row-3,r*2,4);
    if(t<.78) {
      ctx.fillStyle='#ff9c0f';
      ctx.fillRect(cx-r+1,y-row-3,r*2-2,4);
    }
    if(t<.42) {
      ctx.fillStyle=t<.18?'#fff095':'#ffd13d';
      ctx.fillRect(cx-Math.floor(r*.6),y-row-3,Math.max(3,r),4);
    }
  }
}

function drawCinderSmoke(ctx,x,y,time,wind,strength) {
  for(let i=0;i<13;i++) {
    const t=(time*.42+i/13+x*.41)%1;
    const cx=Math.round((x+wind*t*11+15*Math.sin(i*1.4+t*4))/4)*4;
    const cy=Math.round((y-12-t*196)/4)*4;
    if(cx<0 || cx>=fieldWidth() || cy+10>ground(cx)) continue;
    const r=4*Math.round(1.7+2.7*t+.6*Math.sin(i*1.7));
    ctx.globalAlpha=strength*.44*Math.sin(t*Math.PI);
    ctx.fillStyle=i%2?'#432437':'#5f3444';
    ctx.fillRect(cx-r+4,cy-r,2*r-8,r*2);
    ctx.fillRect(cx-r,cy-r+4,4,2*r-8);
    ctx.fillRect(cx+r-4,cy-r+4,4,2*r-8);
    ctx.globalAlpha*=.57;
    ctx.fillRect(cx+(i%2?-1:1)*r-4,cy-r-4,r,r);
  }
}

function drawAtmosphere(ctx) {
  const {map,land,scars,wind,time}=game;
  const width=fieldWidth();
  const onRidge=x=>CELL*Math.round(x*width/W/CELL);
  const pitStart=onRidge(612), pitEnd=onRidge(920);
  const firstFlame=onRidge(664), lastFlame=onRidge(800);
  ctx.save();
  // Brief sunlit dust trails vary in length and speed with the crosswind.
  const speed=Math.abs(wind), dir=wind<0?-1:1;
  for(let i=0;i<Math.round(6*width/W) && speed>0;i++) {
    const t=(time*(.17+.009*speed)+i*.382)%1;
    if(t>.42) continue;
    const x=2*Math.round((width*((.114+i*.655)%1)+dir*(t-.21)*(180+speed*27))/2);
    const y=2*Math.round((143+(i*87)%227+6*Math.sin(9*t+i))/2);
    ctx.globalAlpha=Math.sin(t*Math.PI/.42)*(.13+.015*speed);
    ctx.fillStyle='#fff4c4';
    ctx.fillRect(x,y,-dir*(10+speed*3),2);
    ctx.fillRect(x,y-2,dir*5,4);
  }
  for(let i=0;i<land.length;i++) {
    const x=i*CELL, y=land[i], age=time-scars[i];
    // The hazard renderer paints the lava and its flames. Add the smaller
    // windblown ash and smoke here so they float over the entire surface.
    const depth=game.hazards.depth[i];
    if(depth<=-7) {
      if(i%11===0) drawCinderSmoke(ctx,x,y+depth,time,wind,.44);
      if(i%3===0) {
        const rise=(x*.77+time*.88)%1;
        ctx.globalAlpha=1-rise;
        ctx.fillStyle='#ffcb40';
        ctx.fillRect(x+Math.round(wind*rise)*4,y+depth-Math.round(18*rise)*4,4,4);
      }
      continue;
    }
    const pit=!map.seed && x>=pitStart && x<pitEnd;
    if(!pit && !(age<6)) continue;
    if(poolAt(x) || game.hazards.cover[i] && land[i]<game.hazards.cover[i].bottom) continue;
    const heat=pit?1:1-age/6;
    if((pit && (x===firstFlame || x===lastFlame)) || (!pit && i%23===0)) {
      drawCinderSmoke(ctx,x,y,time,wind,heat);
    }
    ctx.globalAlpha=heat;
    ctx.fillStyle=i%3?'#ff780b':'#ffc033';
    ctx.fillRect(x,y-3,CELL,5);
    if(i%3!==0) continue;
    const size=(pit?20:14)+9*Math.sin(x*5);
    drawFlame(ctx,x,y,size*heat,time,wind);
    const rise=(x*.77+time*(.6+(i%7)*.04))%1;
    ctx.globalAlpha=heat*(1-rise);
    ctx.fillStyle=i%2?'#fff08c':'#ffa322';
    ctx.fillRect(x+Math.round(wind*rise*2)*4,y-Math.round(24*rise)*4,4,5);
  }
  ctx.globalAlpha=1;
  drawWindsock(ctx,map.flag ?? 1129,time,wind);
  ctx.restore();
}
