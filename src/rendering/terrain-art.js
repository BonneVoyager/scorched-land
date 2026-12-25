// Render native-width illustrations at a uniform scale. Compact maps crop
// the edges. Wider maps reflect the flanks so the skyline stays continuous.
function drawPanorama(g,width,paint,align=.5,scale=1) {
  if(width===W) return paint();
  // Align both reflection seams to whole columns to avoid a hairline gap.
  scale=Math.round(W*scale)/W;
  const left=Math.round((width-W*scale)*align);
  g.save();
  g.translate(left,90*(1-scale));
  g.scale(scale,scale);
  paint();
  if(left>0) {
    g.save();
    g.scale(-1,1);
    paint();
    g.restore();
  }
  if(left+W*scale<width) {
    g.translate(W*2,0);
    g.scale(-1,1);
    paint();
  }
  g.restore();
}

// Trace the collision surface inside the solid rock. The extra column of
// shadow keeps the edge readable even in front of the sun. Following the
// lower neighbor down each step also outlines vertical blast walls.
function paintRim(g,heights,scars,classic,first=0,end=heights.length) {
  for(let i=first;i<end;i++) {
    const x=i*CELL, y=heights[i];
    const left=heights[i-1]??y, right=heights[i+1]??y;
    const wall=Math.max(y,left,right);
    const blasted=scars[i]!==undefined ||
      (left>y && scars[i-1]!==undefined) || (right>y && scars[i+1]!==undefined);
    // Keep the hand-painted ridge on intact parts of Sunset Duel.
    if(classic && !blasted) continue;
    // Break up straight color bands without moving the collision line.
    const grain=(i*17 ^ (i>>2))&3;
    const lip=blasted?5:9+grain;
    const shadow=Math.max(wall+6,y+lip+5,heights[i-2]??y,heights[i+2]??y);
    g.fillStyle=blasted?'#401c2c':'#973424';
    g.fillRect(x,y,CELL,shadow-y);
    g.fillStyle=blasted?'#ffbd76':'#ffa83d';
    g.fillRect(x,y,CELL,Math.max(lip,wall-y+2));
    if(!blasted || grain===0) {
      g.fillStyle=i%3?'#ffcf6a':'#ffe393';
      g.fillRect(x,y,CELL,blasted?3:5+grain);
    }
  }
}

// Render the intact rock once. Craters reveal the same distant hills through
// this layer on each hit, without resampling the geology or moving the fossils.
function paintMap(g,map) {
  const {ridge,width}=map;
  // Modified classic ridges need a texture seed when the original
  // illustration no longer matches the width or the tank positions.
  const random=randomStream((map.seed || (width===W && !map.starts?0:width))*0x41c64e6d);
  const pads=map.starts||[spawnX(map,0),spawnX(map,1)];
  const top=x=>ridge[clamp(Math.floor(x/CELL),0,ridge.length-1)];
  const coarse=noise1D(random,126,width), fine=noise1D(random,36,width);
  const sets=[
    ['#ffd774','#ffc359','#ffe494'],['#e78a36','#f6a342','#ffba4d'],
    ['#af4325','#be522b','#963126'],['#84232d','#982532','#ac332c'],
    ['#681f34','#571b31','#782038'],['#4a1f37','#561e3a','#421c32'],
    ['#341b31','#381d37','#2a192b'],['#261a2c','#241b29','#2d192c']
  ];
  const texture=noise1D(random,16,width);
  const strata=sets.map(()=>noise1D(random,70,width));
  for (let i=0;i<ridge.length;i++) {
    const x=i*CELL, y=ridge[i];
    const average=(top(x-70)+top(x+70)+top(x-36)+top(x+36)+2*y)/6;
    const seam=coarse(x)*22+fine(x)*10;
    const depths=[0,5,14,54,102,152,198,260];
    let last=y;
    for(let j=1;j<=sets.length;j++) {
      const rocky=j>=3;
      const offset=rocky?(average-y)*.65+seam+strata[j-1](x)*19+texture(x)*6:random()*4;
      const end=j===sets.length?H:Math.max(last+4,4*Math.round((y+depths[j]+offset)/4));
      const palette=sets[j-1], shade=strata[j-1](x)+.4*texture(x);
      g.fillStyle=palette[shade<-.35?2:shade>.35?1:0];
      g.fillRect(x,last,CELL,end-last);
      if(rocky) {
        g.fillStyle='#280d2759';
        g.fillRect(x,end-4,CELL,4);
        for(let n=0;n<(end-last)/(j<7?14:21);n++) {
          const dy=Math.floor(random()*(end-last)/4)*4;
          g.fillStyle=random()>.31?'#160e223d':j<7?'#ffb96a22':'#b676751a';
          g.fillRect(x,last+dy,random()>.7?4:3,random()>.8?6:3);
        }
      }
      last=end;
    }
    if(random()<.18) {
      g.fillStyle='#ffc157';
      g.fillRect(x,y+5,4,5+Math.floor(random()*10));
    }
  }

  // Jagged faults, broken shale and blades of dry grass on the skyline.
  for(let x=10;x<width;x+=30+Math.floor(random()*75)) {
    const length=4+Math.floor(random()*18);
    let at=x, y=top(x)+8;
    const dir=random()<.5?1:-1;
    for(let i=0;i<length && y>top(at);i++,y+=4) {
      g.fillStyle='#37132999';
      g.fillRect(at,y,3,5);
      g.fillStyle='#ffc06532';
      g.fillRect(at+3,y,3,4);
      if(random()<.62) at+=dir*3;
    }
    if(pads.some(p=>Math.abs(p-x)<75) || Math.abs(map.flag-x)<75 || random()<.45) continue;
    for(let j=-2;j<=2;j++) {
      const h=2+Math.floor(random()*6);
      const base=top(x+j*4);
      for(let k=0;k<h;k++) {
        g.fillStyle=k===h-1?'#ffcd54':'#e69a36';
        g.fillRect(x+j*4+Math.round(k*j*.27)*4,base-4*k,4,5);
      }
    }
  }

  // Embed intact fossils and small boulders from the illustration.
  const pieces=[
    [196,687,81,75,'M10 58L1 36L9 16L30 1L58 1L79 17L79 38L62 53L46 55L40 74L19 72Z'],
    [1396,663,194,103,'M3 73L22 51L42 41L91 23L153 0L191 15L162 20L146 44L119 52L97 69L64 72L42 90L19 100Z'],
    [388,646,61,49,'M0 29L6 10L18 1L40 2L58 17L58 44L23 47Z'],
    [55,703,51,43,'M0 35L10 15L33 2L46 5L49 22L41 40L14 42Z'],
    [133,699,32,28,'M1 22L3 9L25 3L30 15L20 21L6 25Z']
  ];
  const placed=[];
  for(let n=0;n<Math.round(43*width/W);n++) {
    const [sx,sy,w,h,path]=pieces[n<2?n:2+Math.floor(random()*3)];
    const x=n===0?100+random()*200:n===1?width-512+random()*250:random()*(width-w);
    let surface=0;
    for(let i=0;i<w;i+=4) surface=Math.max(surface,top(x+i));
    const y=n<2?Math.min(surface+131,816-h):surface+74+random()*154;
    if(y<surface+40 || y+h>820 || placed.some(p=>x<p.x+p.w+20 && x+w+20>p.x && y<p.y+p.h+15 && y+h+15>p.y)) continue;
    placed.push({x,y,w,h});
    g.save();
    g.translate(Math.round(x),Math.round(y));
    if(n>=2) {
      const scale=.65+random()*.35;
      if(random()<.5) {g.translate(w,0);g.scale(-1,1);}
      g.scale(scale,scale);
    }
    cut(g,path,()=>g.drawImage(atlas,sx,sy,w,h,0,0,w,h));
    g.restore();
  }
  const shade=g.createLinearGradient(0,702,0,838);
  shade.addColorStop(0,'#241b2900');
  shade.addColorStop(.7,'#241b2944');
  shade.addColorStop(1,'#241b29');
  g.fillStyle=shade;
  g.fillRect(0,702,width,H-702);
  for(let y=792;y<828;y+=4) {
    g.globalAlpha=(y-792)/36;
    g.drawImage(atlas,0,y,W,4,0,y,width,4);
  }
  g.globalAlpha=1;
}
