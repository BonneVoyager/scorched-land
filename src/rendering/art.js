// Scenery and sprites share native coordinates. Only the battlefield moves
// with the shot camera. Draw the status strips separately at screen size.
const atlas = document.querySelector('#atlas');
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d',{alpha:false});
const cream = '#fff1be', ink = '#27212c';
const sprites = [
  {
    x:225,y:557,
    body:'M177 529H180V524H185V521H199V511H202V504H206V500H217V495H239L250 503L257 510V518H254V521H269V525H273V531H275V548L266 557H185L177 548Z',
    gun:'M237 501L247 491L274 459L275 456L282 450L294 460L287 469L257 505L258 511L250 516Z',
    bodyPatch:[177,495,98,62], gunPatch:[236,449,60,67]
  },{
    x:1419,y:493,
    body:'M1373 467H1377V461H1389V453L1396 441H1406V436H1430V440H1435V443H1441V447H1445V460H1459V464H1463V470H1465V485L1455 493H1382L1373 484Z',
    gun:'M1355 425L1356 419L1363 411L1372 417L1374 420L1395 435L1398 433L1407 441L1396 457L1387 450L1389 446Z',
    bodyPatch:[1373,436,92,57], gunPatch:[1354,410,55,50]
  }
];
const aimDots = [[304,431],[325,407],[343,386],[361,371],[386,352],[413,333],[442,317],
  [457,312],[472,304],[492,298]];
const markerPath = 'M208 456L211 452H241L244 457L225 478Z';

function layer(width=W) {
  const c=document.createElement('canvas');
  c.width=width; c.height=H;
  const g=c.getContext('2d');
  g.imageSmoothingEnabled=false;
  return g;
}
const scene=layer(), land=layer(), valley=layer(), generated=layer();
function cut(g,path,draw) {
  g.save();
  g.clip(new Path2D(path));
  draw();
  g.restore();
}
function sky(x,y,w,h,from,width=w) {
  scene.drawImage(atlas,from,y,width,h,x,y,w,h);
}

function prepareArt() {
  ctx.imageSmoothingEnabled=false;
  scene.drawImage(atlas,0,0);
  // Continue neighboring strips of the sky underneath the moving sprites.
  for (const [x,y] of aimDots) sky(x-6,y-6,12,12,x+32,7);
  sky(206,451,39,29,193,13);
  sky(266,448,30,26,296);
  sky(257,470,31,22,307);
  sky(247,479,14,12,206);
  sky(249,483,12,8,207);
  sky(236,486,40,9,190);
  sky(175,493,103,64,101,73);
  sky(1352,408,52,48,1297);
  sky(1371,433,75,27,1329,23);
  sky(1371,458,96,35,1318,52);
  // Continue the descending steps of the mesa behind Rust.
  for(let i=0;i<6;i++) {
    const x=1448-i*16, y=451+i*3;
    sky(x,y,1467-x,493-y,1467,18);
  }
  sky(1122,480,83,36,1208,28);
  sky(1122,516,13,41,1105);
  scene.fillStyle='#160f23';
  scene.fillRect(0,828,W,H-828);
  scene.fillStyle='#41317a';
  scene.fillRect(0,0,W,90);

  // Distant ridges that become visible behind newly excavated earth.
  valley.fillStyle='#b05a83';
  valley.fillRect(0,0,W,H);
  const layers=[
    [485,'#ae5a81',9],[514,'#a9547d',14],[560,'#9b486f',27],
    [625,'#843e65',36],[684,'#713451',38],[756,'#5a2d4d',32]
  ];
  for (const [height,color,amp] of layers) {
    for(let x=0;x<W;x+=4) {
      const y=height+amp*(.48*Math.sin(.014*x+height)+.26*Math.sin(x*.032)+.17*Math.sin(.053*x+height));
      valley.fillStyle=color;
      valley.fillRect(x,Math.round(y/4)*4,4,H-y+20);
      valley.fillStyle='#ffb4780c';
      valley.fillRect(x,Math.round(y/4)*4,4,4);
    }
  }
  valley.drawImage(scene.canvas,0,0,W,470,0,0,W,470);
  // Fade the distant mesas into the new valley below the original skyline.
  for(let y=470;y<512;y+=2) {
    valley.globalAlpha=Math.min(1,(512-y)/24);
    valley.drawImage(scene.canvas,0,y,1314,2,0,y,1314,2);
    if(y<492) {
      valley.globalAlpha=(492-y)/22;
      valley.drawImage(scene.canvas,1314,y,168,2,1314,y,168,2);
      valley.drawImage(scene.canvas,1532,y,140,2,1532,y,140,2);
      valley.drawImage(scene.canvas,1466,y,16,2,1482,y,50,2);
    }
  }
  valley.globalAlpha=1;
  prepareAtmosphere(scene,valley,original);
}

let painted = -1, paintedMap, leftwardKites=false;
let desertSky=valley,earthLayer;
function drawValley(g,width) {
  if(width===W) g.drawImage(valley.canvas,0,0);
  else drawPanorama(g,width,()=>g.drawImage(valley.canvas,0,0),.6,width===mapSizes.massive?1.3:1);
}
function terrain(view) {
  const {map}=game;
  const leftward=map.world==='paper' && game.wind<0;
  // A rematch can keep its seed while changing the ridge or pool settings.
  if(paintedMap!==map || leftwardKites!==leftward) {
    leftwardKites=leftward;
    const width=fieldWidth();
    for(const g of [generated,land]) if(g.canvas.width!==width) {
      g.canvas.width=width;
      g.imageSmoothingEnabled=false;
    }
    if(map.world) {
      if(earthLayer?.canvas.width!==width) earthLayer=layer(width);
      prepareWorld(generated,map,earthLayer);
    }
    else if(map.seed || map.formation) {
      if(desertSky.canvas.width!==width) {
        desertSky=width===W?valley:layer(width);
        if(desertSky!==valley) drawValley(desertSky,width);
      }
      generated.drawImage(desertSky.canvas,0,0);
      paintMap(generated,map);
    } else desertSky=valley;
    paintedMap=map;
    painted=-1;
  }
  if (painted !== game.revision) {
    repaintGround(map,painted<0);
    painted=game.revision;
  }
  ctx.drawImage(land.canvas,0,0);
  if(view) {
    highSky(ctx,view);
    deepGround(ctx,view);
  }
  drawHazards(ctx);
  if(map.world) drawWorldAtmosphere(ctx);
  else drawAtmosphere(ctx);
  drawTactics(ctx);
  drawEnvironment(ctx);
  drawObjective(ctx);
}

// A slide changes a few columns at 60 Hz. Keep the unaltered rock in
// the canvas, but restore the entire vertical strip behind a moving bank.
// Check visual inputs only on revisions; map changes always repaint in full.
let groundCache;
function repaintGround(map,fresh) {
  const {land:ridge,scars,hazards:{cover,depth}}=game;
  const count=ridge.length;
  if(fresh) groundCache={height:[],cut:[],wet:[],kind:[],bottom:[]};
  const prev=groundCache;
  let first=count,end=0;
  for(let i=0;i<count;i++) {
    // A snapshot can replace every cover object without moving a pixel.
    const cut=scars[i]!==undefined, wet=Math.abs(depth[i])>=2, top=cover[i];
    if(prev.height[i]===ridge[i] && prev.cut[i]===cut && prev.wet[i]===wet &&
       prev.kind[i]===top?.kind && prev.bottom[i]===top?.bottom) continue;
    prev.height[i]=ridge[i];
    prev.cut[i]=cut;
    prev.wet[i]=wet;
    prev.kind[i]=top?.kind;
    prev.bottom[i]=top?.bottom;
    first=Math.min(first,i);
    end=i+1;
  }
  if(!end) return;
  // Plants reach across the neighboring rim. Never clip through a scaled
  // bumper mount: a change under one edge may shift the entire collar.
  first=Math.max(0,first-7);
  end=Math.min(count,end+7);
  for(const {x,rx} of game.hazards.feature?.bumpers||[]) {
    if(x+rx<=first*CELL || x-rx>=end*CELL) continue;
    first=Math.min(first,Math.floor((x-rx)/CELL));
    end=Math.max(end,Math.ceil((x+rx)/CELL));
  }
  land.save();
  land.beginPath();
  land.rect(first*CELL,0,(end-first)*CELL,H);
  land.clip();
  if(map.world) paintWorld(land,generated,map,earthLayer,first,end);
  else paintDesert(map,first,end);
  paintMaterials(land,first,end);
  land.restore();
}

function paintDesert(map,first=0,end=game.land.length) {
  land.drawImage(map.seed || map.formation ? generated.canvas : scene.canvas,0,0);
  for (let i=first;i<end;i++) {
    if (game.scars[i]===undefined) continue;
    const x=i*CELL, y=game.land[i];
    const grass = [[44,95],[318,374],[440,489],[1140,1195],[1484,1528],[1604,1648]];
    const top=map.ridge[i]-(map.seed || map.formation || grass.some(([a,b])=>x>=a && x<=b)?34:12);
    if(y>top) land.drawImage(desertSky.canvas,x,top,CELL,y-top,x,top,CELL,y-top);
    if(y<map.ridge[i]) {
      land.fillStyle=i%3?'#a3462e':'#8c352d';
      land.fillRect(x,y,CELL,map.ridge[i]+3-y);
    }
    const n = Math.floor(4+4*Math.sin(i*i*352));
    land.fillStyle='#2c1429';
    land.fillRect(x,y,CELL,12+n);
    land.fillStyle='#812634';
    land.fillRect(x,y,CELL,6+n);
  }
  paintRim(land,game.land,game.scars,!map.seed && !map.formation,first,end);
}

// Recolor only the tank ink. Preserve the atlas shadows and bright glints.
// For local file URLs where canvas pixels cannot be read, use a hue filter.
const paintCache=new Map();
function tankSheet(t,index) {
  if(t.color===paints[index]) return atlas;
  const key=index+t.color;
  if(paintCache.has(key)) return paintCache.get(key);
  const g=layer();
  const regions=index?[[1562,17,94,69],[1352,408,116,88]]:[[20,19,97,69],[174,448,124,111]];
  const rgb=t.color.match(/[a-f0-9]{2}/gi).map(hex=>parseInt(hex,16));
  for (const [x,y,w,h] of regions) {
    g.drawImage(atlas,x,y,w,h,x,y,w,h);
    try {
      const strip=g.getImageData(x,y,w,h), data=strip.data;
      for(let i=0;i<data.length;i+=4) {
        const [r,green,b]=[data[i],data[i+1],data[i+2]];
        if(r-b<33 || (index ? r-green<40 : green<r*.57)) continue;
        const light=Math.max(0,b-65);
        for(let j=0;j<3;j++) data[i+j]=rgb[j]*(r-light)/255+light;
      }
      g.putImageData(strip,x,y);
    } catch {
      const hue=[48,4,185,257,105,326,24,160][paints.indexOf(t.color)];
      g.filter='hue-rotate('+(hue-(index?4:48))+'deg)';
      g.drawImage(atlas,x,y,w,h,x,y,w,h);
      g.filter='none';
    }
  }
  paintCache.set(key,g.canvas);
  return g.canvas;
}

function tank(t) {
  if(!t.health) return;
  if(t.boss) drawKiln(ctx,t,false);
  const x=Math.round(t.x), y=Math.round(t.y);
  ctx.save();
  ctx.translate(x,y);
  tankGear(t);
  if(t.shield>0) {
    ctx.fillStyle='#77faff11';
    ctx.beginPath();
    ctx.arc(0,0,66,Math.PI,2*Math.PI);
    ctx.fill();
    ctx.fillStyle='#acfafa99';
    for(let i=0;i<60;i++){
      const a=i*Math.PI/59;
      ctx.fillRect(Math.round(65*Math.cos(a))-2,Math.round(-65*Math.sin(a))-3,4,3);
    }
  }
  drawTankModel(ctx,t);
  ctx.restore();
  if(t.boss) drawKiln(ctx,t,true);
  else if(t.chassis) {
    ctx.save();ctx.translate(x,y);ctx.scale(t.dir,1);
    classHardware(ctx,t,hasClass(t,t.chassis));
    ctx.restore();
  }
}

// The atlas contains two different illustrations for the score portraits.
// On the field, mirror one painted model around the centre of its tracks.
function drawTankModel(g,t) {
  const s=sprites[0], sheet=tankSheet(t,0);
  g.save();
  g.scale(t.dir,1);
  g.save();
  g.translate(gunMount.x,gunMount.y);
  g.rotate(barrel(t).rotation);
  if(t.recoil) g.translate(-Math.round(9*t.recoil),Math.round(8*t.recoil));
  g.translate(-s.x-gunMount.x,-s.y-gunMount.y);
  cut(g,s.gun,()=>g.drawImage(sheet,...s.gunPatch,...s.gunPatch));
  g.restore();
  g.scale(t.boss?1.27:[1,.85,1.14][t.chassis],1);
  g.translate(-s.x,-s.y);
  cut(g,s.body,()=>{
    g.drawImage(sheet,...s.bodyPatch,...s.bodyPatch);
    if(t.gear===1) {
      for(let j=-38;j<=35;j+=13){
        g.fillStyle='#82718b';g.fillRect(s.x+j,s.y-34,11,11);
        g.fillStyle='#ecc692';g.fillRect(s.x+j,s.y-34,11,3);
      }
    }
    const offset=Math.floor(t.x/2)%9;
    g.fillStyle=t.gear===2?'#f2c56a':'#a3988d';
    for(let j=-44;j<=35;j+=9) g.fillRect(s.x+j+offset,s.y-5,5,3);
  });
  g.restore();
}

function guide(t) {
  if(game.tanks.length===2) {
    ctx.save();
    const bob=Math.round(Math.sin(Math.max(0,game.time-.6)*4)*2);
    ctx.translate(t.x-225,Math.round(t.y)-557+bob);
    if(t.angle>71) ctx.translate(-t.dir*39,0);
    cut(ctx,markerPath,()=>ctx.drawImage(atlas,207,451,39,29,207,451,39,29));
    ctx.restore();
  }
  // Match the trajectory to the same acceleration used by the shot.
  const p=launch(t,t.angle,t.power||76);
  const outline=worldMaterials[game.map.world]?.haze?'#18172ce6':'#18172c88';
  let ticks=0;
  dots: for(let i=0;i<10;i++) {
    const until=Math.round((i+1)*.045*TICK_RATE);
    while(ticks<until) {
      if(stepBallistic(p)) break dots;
      ticks++;
      if(p.x<0 || p.x>=fieldWidth() || p.y>=ground(p.x)) break dots;
    }
    const x=Math.round(p.x), y=Math.round(p.y), size=i<7?7:5;
    ctx.globalAlpha=1-i*.05;
    if(game.map.world) {
      ctx.fillStyle=outline;
      ctx.fillRect(x-5,y-5,size+4,size+4);
    }
    ctx.fillStyle=cream;
    ctx.fillRect(x-3,y-3,size,size);
  }
  ctx.globalAlpha=1;
}

function text(value,x,y,size,color=cream,stroke=false,maxWidth=W) {
  ctx.font='700 '+size+'px Pixelify,monospace';
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  if(stroke) {
    ctx.strokeStyle=ink;
    ctx.lineWidth=7;
    ctx.strokeText(value,x,y,maxWidth);
  }
  ctx.fillStyle=color;
  ctx.fillText(value,x,y,maxWidth);
}

function shell(p) {
  ctx.save();
  ctx.translate(Math.round(p.x),Math.round(p.y));
  if(p.rolling) {
    ctx.rotate(p.age*20);
    ctx.fillStyle=ink;ctx.fillRect(-10,-10,20,20);
    ctx.fillStyle=weapons[p.weapon].color;ctx.fillRect(-7,-7,14,14);
    ctx.fillStyle=ink;ctx.fillRect(-3,-8,6,16);
    ctx.restore();return;
  }
  ctx.rotate(Math.atan2(p.vy,p.vx));
  if (p.child) ctx.scale(.68,.68);
  ctx.fillStyle=ink; ctx.fillRect(-10,-7,19,14); ctx.fillRect(8,-4,5,8);
  ctx.fillStyle='#ff5526'; ctx.fillRect(-15,-4,8,8);
  ctx.fillStyle=weapons[p.weapon].color;
  ctx.fillRect(-7,-4,14,8);
  ctx.fillStyle=cream; ctx.fillRect(1,-4,6,4);
  ctx.restore();
}

function hud() {
  // Keep the status strip and controls steady during recoil.
  const many=game.tanks.length>2 || isCoop(game.rules);
  const atlasHUD=!game.map.world && fieldWidth()===W && game.tanks.every((t,i)=>t.name===seatNames[i]);
  if(many) rosterHUD(ctx);
  else if(!atlasHUD) worldHUD(ctx);
  else ctx.drawImage(atlas,0,0,W,90,0,0,W,90);
  ctx.drawImage(atlas,0,828,W,H-828,0,828,W,H-828);
  if(!many && atlasHUD && game.wind!==8) {
    ctx.drawImage(atlas,951,15,174,43,724,15,222,43);
    if(game.wind===0) {
      text('CALM',836,39,40);
    } else {
      ctx.save();
      if(game.wind<0) {ctx.translate(1528,0);ctx.scale(-1,1);}
      ctx.drawImage(atlas,727,18,74,40,727,18,74,40);
      ctx.restore();
      text(Math.abs(game.wind)+' m/s',885,39,40);
    }
  }
  const {wins,turnSeconds}=game.rules;
  // Clear the atlas star that sits between the last two score boxes.
  if(!many && atlasHUD && wins>=3) ctx.drawImage(atlas,410,24,16,16,392,24,16,16);
  if(!many && turnSeconds>0 && game.phase==='aim') {
    const seconds=Math.ceil(remainingTicks()/TICK_RATE);
    text('TURN  '+seconds+'s',1100,78,23,seconds<=5?'#ff965f':'#ffd341',true);
  }
  if(!many) game.tanks.forEach((t,i)=>{
    controlBadge(ctx,i,i?1398:278);
    const x=i?1367:136, stop=Math.round(175*t.health/t.maxHealth);
    ctx.fillStyle='#130e20';
    ctx.fillRect(x-2,58,178,24);
    for(let j=0;j<7;j++) {
      const width=clamp(stop-j*25,0,22);
      ctx.fillStyle='#555354';
      ctx.fillRect(x+j*25,61,22,18);
      ctx.fillStyle=t.color;
      ctx.fillRect(x+j*25,61,width,18);
    }
    const sx=i?1267:342;
    const firstBox=sx+30-(wins-1)*11-8;
    for(let k=0;k<wins;k++) {
      const box=firstBox+22*k;
      ctx.fillStyle=game.score[i]>k?t.color:'#211b46';
      ctx.fillRect(box,28,16,16);
      ctx.strokeStyle=cream;ctx.lineWidth=2;ctx.strokeRect(box,28,16,16);
    }
    text(t.health+' HP'+(t.shield?' +'+t.shield:''),sx+30,70,21,t.shield?'#a0f4ff':cream);
    if(atlasHUD && t.color!==paints[i]) {
      const left=i?1562:20;
      ctx.drawImage(tankSheet(t,i),left,19,94,67,left,19,94,67);
    }
    const warn=touchesPool('lava',t.x,t.y)?'LAVA  -10':touchesPool('water',t.x,t.y)?(hasClass(t,1)?'WATER':'WATER  2X FUEL'):'';
    if(warn && t.health) text(warn,i?1445:218,109,23,warn[0]==='L'?'#ff9850':'#9ce7ff',true);
  });
  const clock=many && turnSeconds && game.phase==='aim' ? '  ·  '+Math.ceil(remainingTicks()/TICK_RATE)+'s' : '';
  text('ROUND '+game.round+'   ·   FIRST TO '+wins+clock,836,79,22,cream,true);
  const t=current();
  if (t.weapon) {
    ctx.fillStyle=ink;
    ctx.fillRect(305,843,248,58);
    drawWeaponIcon(ctx,t.weapon,305,845,53);
    const label=weapons[t.weapon].name.toUpperCase();
    text(label,434,873,Math.min(31,235/label.length));
    const stock=t.ammo[t.weapon];
    text(stock<0?'∞':'×'+stock,530,873,stock<0?30:23,'#ffd341');
  }
  if(t.angle!==56) {
    ctx.fillStyle=ink;ctx.fillRect(648,847,82,47);
    text(t.angle+'°',687,873,37);
  }
  if(game.charge) {
    // Expand the meter while held. The white notch marks this tank's last shot.
    ctx.fillStyle=ink; ctx.fillRect(764,842,371,60);
    ctx.fillStyle='#504652';ctx.fillRect(781,858,250,27);
    ctx.fillStyle=t.power===100?cream:'#ffcf0a';
    ctx.fillRect(781,858,Math.round(t.power*2.5),27);
    for(let i=1;i<10;i++) {
      ctx.fillStyle=ink;
      ctx.fillRect(780+i*25,858,3,27);
    }
    if(t.lastPower) {
      const x=779+Math.round(t.lastPower*2.5);
      ctx.fillStyle=cream;
      ctx.fillRect(x,849,4,44);
    }
    text(t.power+'%',1089,874,33);
    ctx.fillStyle=t.power===100?'#ff8b38':'#ffce21';
    ctx.fillRect(1191,851,158,42);
    text('RELEASE',1270,872,29,'#161021');
  } else if(t.power!==76) {
    ctx.fillStyle=ink;ctx.fillRect(897,845,240,54);
    for(let i=0;i<4;i++){
      const x=903+i*35, filled=Math.round(31*clamp(t.power/25-i,0,1));
      ctx.fillStyle='#0f0b15';ctx.fillRect(x-3,856,37,32);
      ctx.fillStyle='#585659';ctx.fillRect(x,859,31,26);
      ctx.fillStyle='#ffcf0a';ctx.fillRect(x,859,filled,26);
      ctx.fillStyle='#ffec50';ctx.fillRect(x,859,filled,4);
    }
    text(t.power,1089,874,37);
  }
  if(game.objective.kind==='volley' && canAim()) {
    ctx.fillStyle='#ffce21';ctx.fillRect(1191,851,158,42);
    text('LOCK IN',1270,872,29,'#161021');
  }
  if (game.phase!=='aim' || auto()) {
    ctx.fillStyle='#261d35ad';ctx.fillRect(1184,846,172,51);
    if(auto() && game.phase==='aim') {
      ctx.fillStyle='#211a2d';ctx.fillRect(1190,850,160,43);
      text('CPU',1270,870,35,'#ffb566');
    }
  }
}

function render() {
  ctx.save();
  shotCamera.apply(ctx);
  if(game.shake>0 && !reduceMotion.matches) {
    const shake=()=>Math.round((Math.random()*2-1)*game.shake);
    ctx.translate(shake(),shake());
  }
  const view=ctx.getTransform();
  terrain(view);
  drawWrecks(ctx);
  drawSupplies(ctx);
  game.tanks.forEach(tank);
  if(game.tanks.length>2) for(const t of game.tanks) if(t.health) tankTag(t);
  game.tanks.forEach(classFeedback);
  if(game.phase==='aim') guide(current());
  fx.draw(ctx,game.wind);
  drawNotices(ctx);
  game.labels.forEach((l,i)=>{
    ctx.globalAlpha=clamp((1.32-l.age)*3,0,1);
    const fall=l.cause==='fall', label=(fall?'FALL  ':'')+(l.loss?'−'+l.loss:'BLOCK');
    text(label,fall?clamp(l.x,100,fieldWidth()-100):l.x,l.y-66*l.age-32*i,fall?32:38,
      !l.loss?'#97eeff':fall?'#ffab69':'#ffe363',true);
  });
  for(const p of game.shots) shell(p);
  ctx.restore();
  shotGuide.draw(view);
  hud();
  drawModeHUD(ctx);
  drawWeatherHUD(ctx);
  drawNavigator();
  for(const p of game.shots) {
    const x=clamp(Math.round(view.a*p.x+view.e),36,W-36), y=view.d*p.y+view.f;
    const edge=game.environment?.forecast || game.objective.kind!=='classic'?150:94;
    if(y>=edge+8) continue;
    ctx.fillStyle=cream;
    for(let i=0;i<4;i++) ctx.fillRect(x-i*4,edge+i*4,i*8+4,4);
    if(p.y<0) text(Math.ceil(-p.y/10)+' M',x,edge+34,21,cream,true);
  }
}
