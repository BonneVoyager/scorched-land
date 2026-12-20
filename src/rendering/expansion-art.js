// Treat each approved 1672 × 941 landscape as a sprite sheet. Trace just
// the buried art below its bright edge. The live ridge is the ONLY mask
// that decides how much of this texture remains visible after a shot.
const worldConcept=world=>document.getElementById('concept-'+world);
const strata={
  paper:{
    path:'M0 538L140 512H315L510 740L711 566L930 488L1104 731L1250 592L1336 553H1492L1590 541L1672 550',
    patch:[43,533,252,95],base:486
  },
  forge:{
    path:'M0 612L95 572H303L355 660H380L454 749L500 780H1165L1220 701L1286 673L1382 580H1640L1672 611',
    patch:[1023,795,182,141],base:522
  },
  pinball:{
    path:'M0 565L120 524H273L380 589L475 651L602 685H1050L1160 674L1255 612L1350 540L1415 521H1574L1672 556',
    base:468
  },
  glacier:{
    path:'M0 536H338L410 662L493 495H1182L1259 673L1349 534H1672',
    patch:[25,538,280,354],base:460
  }
};

function paintExpansionEarth(g,map) {
  const {world,width}=map, art=worldConcept(world);
  const texture=strata[world];
  if(!texture) return paintComb(g,art,width);
  const {path,patch,base}=texture;
  // Extend an unbroken patch into high peaks. Mirror the edges so
  // a crater, tower or custom ridge can expose any part of the cutaway.
  g.save();
  if(world==='pinball') paintCabinet(g,width);
  else {
    const [,,w,h]=patch;
    for(let y=0;y<H;y+=h) for(let x=0;x<width;x+=w) {
      const flipX=(x/w)%2, flipY=(y/h)%2;
      g.save();
      g.translate(x+w*flipX,y+h*flipY);
      g.scale(flipX?-1:1,flipY?-1:1);
      g.drawImage(art,...patch,0,0,w,h);
      g.restore();
    }
    g.fillStyle=world==='glacier'?'#00419645':'#130e245e';
    g.fillRect(0,0,width,H);
  }
  // Keep the mammoth and crane at the center while the banks expand.
  // Leave their feet above the game's fixed controls.
  const scale=clamp(width/W,.76,1.38);
  const height=820;
  const rise=(height-base)/(H-500);
  g.translate(0,base-500*rise);
  g.scale(1,rise/scale);
  g.translate(0,90*(scale-1));
  drawPanorama(g,width,()=>{
    cut(g,path+'V941H0Z',()=>g.drawImage(art,0,0));
  },.5,scale);
  g.restore();
}

// Tall custom ridges reveal the back of the cabinet. Keep the wiring,
// screws and springs in the illustrated panel instead of tiling them.
function paintCabinet(g,width) {
  g.fillStyle='#180b2c';
  g.fillRect(0,0,width,H);
  for(let x=width/2-72*Math.ceil(width/144);x<width;x+=72) {
    g.fillStyle='#2c1041';
    g.fillRect(x+4,0,64,H);
    g.fillStyle='#421657';
    g.fillRect(x+4,0,5,H);
    g.fillStyle='#210d36';
    g.fillRect(x+14,0,46,H);
    g.fillStyle='#361247';
    g.fillRect(x+54,0,3,H);
  }
}

function paintComb(g,art,width) {
  // Alternate adjacent cells by half a row, preserving the tight hexagonal
  // edges even when the terrain slope edits through the middle of a cell.
  const cells=[[110,713,153,129],[8,634,138,130],[230,636,130,117]];
  g.save();
  g.fillStyle='#be5329';
  g.fillRect(0,0,width,H);
  const random=randomStream(0x10ac82);
  for(let i=0;i<width/96+1;i++) for(let j=0;j<H/106+1;j++) {
    g.save();
    g.translate(96*i+18,106*j+(i%2)*53);
    const patch=cells[Math.floor(random()*cells.length)];
    cut(g,'M-67 0L-34 -55H34L67 0L34 55H-34Z',()=>g.drawImage(art,...patch,-68,-56,136,112));
    g.restore();
  }
  const shade=g.createLinearGradient(0,370,0,825);
  shade.addColorStop(0,'#ffb63533');
  shade.addColorStop(.54,'#6d0a1512');
  shade.addColorStop(1,'#33052a5f');
  g.fillStyle=shade;
  g.fillRect(0,0,width,H);
  g.restore();
}

// All moving features read the simulation clock. They never write to the
// collision ridge, consume the game's RNG or advance a hazard in a preview.
function drawExpansionAtmosphere(g,tools) {
  const {world}=game.map, feature=game.hazards.feature;
  const art=worldConcept(world);
  drawWorldMotes(world,tools);
  if(!feature) return;
  if(world==='paper') drawFold(g,feature,tools);
  if(world==='hive') drawHoney(g,feature,tools,art);
  if(world==='forge') drawHammer(g,feature,tools,art);
  if(world==='pinball') drawBumpers(g,feature,tools,art);
  if(world==='glacier') drawFaults(g,feature,tools);
}

function drawWorldMotes(world,{particles,block,glint,surface,wrap,skyLine}) {
  const {wind,time,map:{width}}=game;
  const snow=world==='glacier', spark=world==='forge', paper=world==='paper';
  const count=particles.length*(snow?.84:paper?.14:.43);
  for(let i=0;i<count;i++) {
    const {u,v,s,phase}=particles[i];
    const x=wrap(u*width+time*wind*(.8+1.6*s)+Math.sin(time+phase)*18);
    const progress=(v+time*(.05+s*.06))%1;
    const floor=surface(x), y=skyLine+(740-skyLine)*(spark?1-progress:progress);
    if(y>=floor-6) continue;
    const blink=.45+.34*Math.sin(phase+time*2.7);
    if(world==='pinball') {
      if(blink>.73) glint(Math.floor(u*width),skyLine+v*205,'#ffe8cd',(blink-.73)*6);
    } else if(spark) {
      block(s>.42?'#ffc665':'#ff6237',x,y,3,4+s*5,blink*progress);
    } else if(snow) {
      block('#edffff',x,y,s>.7?4:2,3,blink);
    } else if(paper) {
      const angle=Math.sin(phase+time*3), c=s>.45?'#fff5ce':'#f85e48';
      for(let j=-1;j<2;j++) block(c,x+j*4,y+angle*j*3,4,3+(j?1:4),blink);
    } else {
      block('#fffec4',x,y,3+3*s,3+3*s,blink*.64);
      if(s>.87) glint(x,y,'#ffe671',blink*.34);
    }
  }
}

function drawFold(g,f,{block,particles}) {
  const {time,wind}=game, {x,radius,foldedAt,dir}=f, y=ground(x);
  if(foldedAt!==null) {
    const age=time-foldedAt;
    if(age>1.3) return;
    for(let i=0;i<34;i++) {
      const {u,v,phase}=particles[i], t=age/(.56+v*.74);
      const px=x+(u-.5)*260+dir*t*215, py=y-108-t*(1-t)*570;
      if(t<1 && py<ground(px)) block(i%3?'#fff5ce':'#f75134',px,py,12,4+4*Math.sin(phase+t*10),1-t);
    }
    return;
  }
  // The colored peak and the perforation follow the actual terrain,
  // including when it has been built up or carved in the editor.
  for(let dx=-radius;dx<=radius;dx+=CELL) {
    const px=x+dx, floor=ground(px);
    const depth=65*(1-Math.abs(dx)/84);
    if(depth>0) {
      block(dx<0?'#f24230':'#9e2039',px,floor+11,4,depth);
      block(dx<0?'#ff8b67':'#ed3729',px,floor+11,4,depth*.29);
    }
    const below=floor+Math.max(28,108-Math.abs(dx)*.8);
    if(Math.floor((dx+radius)/26)%2===0) {
      block('#241332',px,below-2,CELL,12);
      block('#ff5a47',px,below,CELL,8);
    }
  }
  const side=Math.sign(wind)||current().dir;
  const px=x+side*(80+Math.round(8*Math.sin(time*4)));
  for(const outline of [true,false]) for(let n=0;n<3;n++) for(let j=-3;j<=3;j++) {
    const bx=px+side*(20*n-3*Math.abs(j)), by=y+16+j*4;
    if(outline) block('#392038',bx-3,by-3,13,10);
    else block('#fff4ab',bx,by,7,4,.99-.12*n);
  }
}

function drawHoney(g,f,{block,glint},art) {
  const {time}=game;
  for(const {left,right,at} of f.patches) {
    for(let x=left;x<right;x+=CELL) {
      const y=ground(x), depth=6+Math.round(4*Math.sin(x*.087+time*.9));
      block('#c35b03',x,y-8,4,10+depth);
      block('#ffa900',x,y-7,4,7+depth);
      block('#fff095',x,y-8,4,3);
      if(Math.floor(x/4)%8===0) block('#fff9ec',x,y-7,8,3,.65+.34*Math.sin(7*time+x));
    }
    const age=time-at;
    if(age<.75) for(let j=0;j<20;j++) {
      const x=left+((right-left)*j)/20;
      const y=ground(x)-age*(.75-age)*(140+315*Math.abs(Math.sin(j)));
      block('#ffb413',x,y,5,9,1-age);
    }
  }
  for(const {x,y,r,brokenAt} of f.cells) {
    if(brokenAt!==null) continue;
    g.save();
    g.globalAlpha=1;
    g.translate(Math.round(x),Math.round(y));
    g.scale(r/46,r/46);
    cut(g,'M-49 0L-26 -45H29L50 -5L26 45H-26Z',()=>g.drawImage(art,208,516,160,119,-52,-45,104,90));
    g.restore();
    glint(x+13,y-22,'#fff380',.56+.42*Math.cos(time*4+x));
    const drop=(time*.52+Math.abs(Math.sin(x)))%1;
    block('#ffc133',x+18,y+28,4,10+12*drop);
    block('#fff27b',x+16,y+36+drop*drop*28,8,10,1-drop);
  }
}

function drawHammer(g,f,{block,particles},art) {
  const {time}=game, {x,y,radius,remaining}=f;
  const bottom=Math.round(hammerY(f)), span=radius*2, lit=remaining===1;
  g.save();
  g.globalAlpha=1;
  if(f.flat) {
    // Stamp the whole forged support inside the permanent flat face.
    const base=clamp(812-y,100,300);
    // The concept has an overhanging horn. A dark metal brace backs its
    // profile so the whole solid rectangle matches the collision field.
    block('#171422',x-radius,y+6,span,Math.ceil(base*.52));
    for(let i=0;i<8;i++) block('#403443',x-radius+5,y+12+9*i,span-10,3);
    g.drawImage(art,688,685,270,99,x-radius+4,y+85,span-8,Math.ceil(base*.34));
    g.save();
    g.translate(x-radius,y+6);
    g.scale(span/383,base/375);
    g.translate(-599,-554);
    cut(g,'M599 555H982V572L946 608L924 619L918 657L952 664L951 680H979V834H690V680H718V664L755 657L748 618L716 605L646 589L600 570Z',
      ()=>g.drawImage(art,0,0));
    g.restore();
    g.drawImage(art,751,532,177,20,x-radius*.52,y-18,radius*1.04,18);
    block('#fff3b1',x-radius*.47,y-10,radius*.92,4,.57+.31*Math.cos(time*9));
  }
  if(lit) {
    const pulse=.6+.24*Math.cos(time*9);
    for(let u=x-radius;u<=x+radius;u+=CELL) {
      const floor=ground(u);
      block('#ff332d',u,bottom,CELL,floor-bottom,.085*pulse);
      block('#ff621a',u,floor-7,CELL,6,pulse);
    }
  }
  // Only the hammer is solid. Recessed cables suspend it from the
  // rafters when the camera pulls back above the ceiling.
  for(const side of [-1,1]) for(const d of [-8,8]) {
    const cable=x+side*radius*.68+d;
    block('#152437',cable-6,-720,12,722,.58);
    block('#829ab2',cable-5,-720,3,722,.64);
  }
  block('#170f24',x-radius-5,-14,span+10,18);
  block('#8fa7c9',x-radius,-11,span,4);
  // The face and its piston housing share the simulation's moving hitbox.
  g.globalAlpha=1;
  const head=Math.min(bottom,Math.round(span*.62));
  g.drawImage(art,674,81,332,67,x-radius,0,span,bottom-head+7);
  g.drawImage(art,650,151,372,229,x-radius,bottom-head,span,head);
  block('#261625',x-39,bottom-head*.57,78,27);
  for(const side of [-1,1]) {
    const color=lit?side===1?'#70293c':'#ff3436':'#ffc046';
    const a=lit?.7+.3*Math.cos(time*8):1;
    block(color,x-13+16*side,bottom-head*.57+5,26,17,a);
    if(side===-1 || !lit) block('#ffffac',x-10+16*side,bottom-head*.57+7,20,4,a);
  }
  for(let i=0;i<27;i++) {
    const {u,v,s}=particles[i], t=(time*(1.8-s)+v)%1;
    const px=x+(u-.5)*radius*(1+t*.9), py=y-16-(1-t)*t*(142+280*s);
    if(py>bottom) block(i%3?'#ffb142':'#fff79d',px,py,3,5,1-t);
  }
  g.restore();
}

// Mounts sit behind the live ridge. Extend the post into the cabinet so a
// blast can expose more of it without moving the cap or its collision ellipse.
function paintBumperMounts(g,bumpers) {
  const art=worldConcept('pinball');
  for(const {x,y,rx} of bumpers) {
    const half=Math.round(rx*.70), stem=Math.round(half*36/77);
    // Seat the collar at the lowest point beneath the shaft so even a
    // vertical drop through the middle of the post leaves it supported.
    let seat=ground(x);
    for(let i=Math.floor((x-stem)/CELL);i*CELL<x+stem;i++) seat=Math.max(seat,game.land[i]);
    if(seat<=y) continue;
    const collar=Math.round(half*44/77);
    g.drawImage(art,881,530,72,65,x-stem,y,stem*2,seat-y);
    // A stepped bevel supports the overhanging edges of the plate.
    for(let w=half,dy=0;w>stem;w-=6,dy+=4) {
      g.fillStyle=dy===0?'#100822':'#291445';
      g.fillRect(x-w,seat+dy-1,2*w,5);
      g.fillStyle='#100822';
      g.fillRect(x-w,seat+dy-1,4,5);
      g.fillRect(x+w-4,seat+dy-1,4,5);
    }
    // Trace the complete collar and both bolt heads, excluding the violet
    // sky and the cyan strip baked into the original illustration.
    g.save();
    g.translate(x-half,seat-collar);
    g.scale(half/77,collar/44);
    g.translate(-840,-598);
    cut(g,'M840 642V622H843V619H846V616H850V613H857V609H869V602H874V598H958V602H964V609H977V612H983V615H987V619H991V622H994V642Z',
      ()=>g.drawImage(art,840,598,154,44,840,598,154,44));
    g.restore();
  }
}

function drawBumpers(g,f,{glint},art) {
  for(const {x,y,rx,ry,hitAt} of f.bumpers) {
    const age=hitAt===null?Infinity:game.time-hitAt;
    g.save();
    g.globalAlpha=1;
    // A steep bank or a Berm can cover a portion of the cap too.
    let bank;
    for(let i=Math.floor((x-rx)/CELL);i*CELL<x+rx;i++) {
      const top=game.land[i];
      if(top>y+ry) continue;
      bank??=new Path2D();
      bank.rect(i*CELL,top,CELL,H-top);
    }
    if(bank) {
      bank.rect(x-rx-2,y-ry-2,rx*2+4,ry*2+4);
      g.clip(bank,'evenodd');
    }
    g.save();
    if(hitAt!==null) g.filter='brightness(.45) saturate(.35)';
    g.translate(x,y);
    g.scale(rx/107,ry/63);
    cut(g,'M-107 -8L-102 -21L-82 -39L-55 -53L-30 -59L-7 -61L27 -60L56 -54L79 -42L100 -21L107 -6V17L94 35L74 47L43 58L7 63L-34 60L-64 53L-95 34L-107 17Z',
      ()=>g.drawImage(art,804,402,216,126,-108,-63,216,126));
    g.restore();
    if(hitAt===null) glint(x-rx*.67,y-ry*.59,'#fff5d2',.6+.4*Math.sin(game.time*4+x));
    g.restore();
    if(age<.32) {
      g.save();
      g.globalAlpha=1-age/.32;
      g.translate(x,y);
      g.scale(1,ry/rx);
      pixelRing(g,0,0,rx+125*age,'#fff1c4');
      g.restore();
    }
  }
}

function drawFaults(g,f,{block,glint,particles}) {
  for(const {x,dir,brokenAt} of f.faults) {
    const y=ground(x), age=brokenAt===null?0:game.time-brokenAt;
    if(brokenAt!==null) {
      if(age>.85) continue;
      for(let j=0;j<39;j++) {
        const {u,v,s}=particles[j];
        const py=y-80+445*age*age-age*(182+v*124);
        block(s>.56?'#f2ffff':'#64e4ff',x-dir*u*(220-age*170),py,6,8,1-age);
      }
      continue;
    }
    const pulse=.7+.3*Math.sin(game.time*4+dir);
    for(const side of [-1,0,1]) {
      for(let j=0;j<48;j++) {
        const px=x+side*j*2+Math.round(6*Math.sin(j*.43));
        const py=y+10+4*j-2*side*side*j;
        if(py<ground(px)+12 || py>=797) continue;
        block('#0d488e',px-5,py,13,7);
        block('#44fbff',px-3,py,9,7,pulse);
        block('#ffffff',px-1,py,4,6,pulse);
      }
    }
    glint(x,y+14,'#99fcff',pulse);
  }
}
