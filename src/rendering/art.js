// Scenery and sprites share native coordinates. Only the battlefield moves
// with the shot camera. Draw the status strips separately at screen size.
const atlas = document.querySelector('#atlas');
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d',{alpha:false});
const cream = '#fff1be', ink = '#27212c';
const aimDots = [[304,431],[325,407],[343,386],[361,371],[386,352],[413,333],[442,317],
  [457,312],[472,304],[492,298]];

function layer(width=W,height=H) {
  const c=document.createElement('canvas');
  c.width=width; c.height=height;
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
  const skyTop=scene.createLinearGradient(0,90,0,122);
  skyTop.addColorStop(0,'#41317a');
  skyTop.addColorStop(1,'#41317a00');
  scene.fillStyle=skyTop;
  scene.fillRect(0,0,W,122);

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
// Invert the live camera once, including shake. Leave a small margin for
// pixel snapping. Previews without a camera still paint the entire field.
function fieldBounds(view) {
  if(!view || view.a*fieldWidth()<=W) return;
  return {
    left:-view.e/view.a-2, right:(W-view.e)/view.a+2,
    top:-view.f/view.d-2, bottom:(H-view.f)/view.d+2
  };
}
function terrain(view,bounds,tags) {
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
  drawHazards(ctx,bounds);
  if(map.world) drawWorldAtmosphere(ctx,bounds);
  else drawAtmosphere(ctx);
  drawTactics(ctx);
  const mortars=mortarWarnings(view);
  drawEnvironment(ctx,mortars,bounds,tags);
  drawObjective(ctx,mortars,bounds);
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

// Draw at the camera's native scale, reusing only the arc geometry.
const shieldRim=Array.from({length:60},(_,i)=>{
  const a=i*Math.PI/59;
  return {x:Math.round(65*Math.cos(a))-2,y:Math.round(-65*Math.sin(a))-3};
});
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
    for(const point of shieldRim) ctx.fillRect(point.x,point.y,4,3);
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

function guide(t,view) {
  const scale=Math.min(2.5,markerScale(view.d));
  if(game.tanks.length===2) {
    const bob=reduceMotion.matches?0:Math.round(Math.sin(Math.max(0,game.time-.6)*4)*2);
    const x=Math.round(t.x-t.dir*clamp((t.angle-65)*2,0,39));
    // Scale from the tip so the arrow stays clear of the turret.
    ctx.save();
    ctx.translate(x,Math.round(t.y)-80+bob);
    ctx.scale(scale,scale);
    ctx.fillStyle='#1b1225';
    ctx.fillRect(-16,-24,32,4);
    for(let i=0;i<6;i++) {
      ctx.fillStyle='#1b1225';ctx.fillRect(-18+i*3,-21+i*3,36-i*6,6);
      ctx.fillStyle=i===0?'#fff5b4':i<4?'#ffcd21':'#f99132';
      ctx.fillRect(-15+i*3,-21+i*3,30-i*6,3);
    }
    ctx.restore();
  }
  // Match the trajectory to the same acceleration used by the shot.
  const power=t.power||76, p=launch(t,t.angle,power);
  const outline=worldMaterials[game.map.world]?.haze?'#18172ce6':'#18172c88';
  // Fit several samples between a steep barrel and the scoreboard. Never
  // extend the preview beyond the usual first 450 ms of flight.
  const headroom=p.y-(96-view.f)/view.d;
  const samples=game.tanks.length>2?10:5;
  const interval=p.vy<0?clamp(headroom/(-samples*p.vy),1/TICK_RATE,.045):.045;
  // Keep the dots distinct on short, low-power shots.
  const grow=(scale-1)*Math.min(1,power/60);
  const border=2+Math.round(grow);
  let ticks=0;
  dots: for(let i=0;i<10;i++) {
    const until=Math.round((i+1)*interval*TICK_RATE);
    while(ticks<until) {
      if(stepBallistic(p)) break dots;
      ticks++;
      if(p.x<0 || p.x>=fieldWidth() || p.y>=ground(p.x)) break dots;
    }
    const pad=Math.round(grow*(i<7?2.5:2)), size=(i<7?7:5)+2*pad;
    const x=Math.round(p.x)-3-pad, y=Math.round(p.y)-3-pad;
    ctx.globalAlpha=1-i*.05;
    ctx.fillStyle=outline;
    ctx.fillRect(x-border,y-border,size+2*border,size+2*border);
    ctx.fillStyle=cream;
    ctx.fillRect(x,y,size,size);
  }
  ctx.globalAlpha=1;
}

function text(...args) { drawText(ctx,...args); }
function drawText(g,value,x,y,size,color=cream,stroke=false,maxWidth=W) {
  g.font='700 '+size+'px Pixelify,monospace';
  g.textAlign='center';
  g.textBaseline='middle';
  if(stroke) {
    g.strokeStyle=ink;
    g.lineWidth=7;
    g.strokeText(value,x,y,maxWidth);
  }
  g.fillStyle=color;
  g.fillText(value,x,y,maxWidth);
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

// A stepped frame follows the existing control hit areas. Keep scenery out
// of the strip so a zoom or world change never exposes the desert atlas.
function controlStrip(t,action) {
  const fade=ctx.createLinearGradient(0,772,0,828);
  fade.addColorStop(0,'#1c162700');
  fade.addColorStop(1,'#1c1627');
  ctx.fillStyle=fade;
  ctx.fillRect(0,772,W,H-772);
  function frame(x,y,w,h,color) {
    ctx.fillStyle=color;
    ctx.fillRect(x+8,y,w-16,h);
    ctx.fillRect(x+4,y+4,w-8,h-8);
    ctx.fillRect(x,y+8,w,h-16);
  }
  frame(284,831,1104,85,'#110e1a');
  frame(287,833,1098,79,cream);
  frame(290,836,1092,73,ink);
  ctx.fillStyle=cream;
  for(const x of [562,746,1146]) ctx.fillRect(x,847,3,51);

  drawWeaponIcon(ctx,t.weapon,305,845,56);
  const label=weapons[t.weapon].name.toUpperCase(), stock=t.ammo[t.weapon];
  text(label,434,874,31,cream,false,144);
  text(stock<0?'∞':'×'+stock,530,874,stock<0?30:23,'#ffd341',false,44);

  // Show the barrel elevation next to the exact angle.
  ctx.fillStyle=cream;
  ctx.fillRect(594,883,44,4);
  const a=t.angle*RAD;
  for(let i=0;i<13;i++) {
    const x=596+3*Math.round(i*Math.cos(a)), y=881-3*Math.round(i*Math.sin(a));
    ctx.fillRect(x,y,5,5);
  }
  text(t.angle+'°',687,873,37);

  const cpu=action==='CPU', inactive=game.phase!=='aim';
  frame(1182,844,176,57,'#110e1a');
  frame(1185,847,170,51,cpu || inactive?'#382942':game.charge && t.power===100?'#ff8b38':'#ffce21');
  ctx.fillStyle=cpu || inactive?'#503952':'#ffed82';ctx.fillRect(1193,847,154,4);
  ctx.fillStyle=cpu || inactive?'#211a2d':'#de7c22';ctx.fillRect(1193,894,154,4);
  text(action,1270,873,action.length>4?29:39,cpu?'#ffb566':inactive?'#c5aebb':'#161021');
}

function duelScores(g,wins) {
  worldHUD(g);
  game.tanks.forEach((t,i)=>{
    g.save();
    if(i) g.translate(g.canvas.width-W,0);
    controlBadge(g,i,i?1398:278);
    const x=i?1367:136, stop=Math.round(175*t.health/t.maxHealth);
    g.fillStyle='#130e20';
    g.fillRect(x-2,58,178,24);
    for(let j=0;j<7;j++) {
      const width=clamp(stop-j*25,0,22);
      g.fillStyle='#555354';
      g.fillRect(x+j*25,61,22,18);
      g.fillStyle=t.color;
      g.fillRect(x+j*25,61,width,18);
    }
    const sx=i?1267:342;
    const firstBox=sx+30-(wins-1)*11-8;
    for(let k=0;k<wins;k++) {
      const box=firstBox+22*k;
      g.fillStyle=game.score[i]>k?t.color:'#211b46';
      g.fillRect(box,28,16,16);
      g.strokeStyle=cream;g.lineWidth=2;g.strokeRect(box,28,16,16);
    }
    drawText(g,t.health+' HP'+(t.shield?' +'+t.shield:''),sx+30,70,21,t.shield?'#a0f4ff':cream);
    g.restore();
  });
}

// Pool warnings live on the battlefield, even when the score panel is
// on a separate canvas. Driving into water must update them immediately.
function duelWarnings(stacked) {
  game.tanks.forEach((t,i)=>{
    const warn=touchesPool('lava',t.x,t.y)?'LAVA  -10':touchesPool('water',t.x,t.y)?(hasClass(t,1)?'WATER':'WATER  2X FUEL'):'';
    if(warn && t.health) {
      const y=!stacked?109:game.environment?.forecast || game.objective.kind!=='classic'?180:120;
      text(warn,i?1445:218,y,stacked?38:23,warn[0]==='L'?'#ff9850':'#9ce7ff',true);
    }
  });
}

function turnSecondsLeft() {
  return game.rules.turnSeconds && game.phase==='aim'?Math.ceil(remainingTicks()/TICK_RATE):0;
}

function scores(g,many) {
  const {wins}=game.rules, seconds=turnSecondsLeft();
  const urgent=seconds>0 && seconds<=5;
  if(many) rosterHUD(g);
  else duelScores(g,wins);
  const inline=many || g!==ctx;
  if(seconds && !inline) {
    drawText(g,'TURN  '+seconds+'s',1100,78,23,urgent?'#ff965f':'#ffd341',true);
  }
  const clock=inline && seconds?'  ·  '+seconds+'s':'';
  const round='ROUND '+game.round+'   ·   FIRST TO '+wins+clock;
  if(g===ctx) {
    worldWind(g,836,39);
    text(round,836,79,22,inline && urgent?'#ff965f':cream,true);
  } else {
    const {width,height}=g.canvas;
    const y=height-(many?24:33);
    worldWind(g,Math.round(width*.21),y);
    drawText(g,round,width*.68,y,many?25:32,urgent?'#ff965f':cream,false,width*.59);
  }
}

function hud(stacked=portraitLayout.matches,redrawScores=true) {
  // Keep the status strip and controls steady during recoil.
  const many=game.tanks.length>2 || isCoop(game.rules);
  if(!game.practice) {
    if(redrawScores) scores(stacked?portraitBoard(many):ctx,many);
    if(!many) duelWarnings(stacked);
  }
  if(stacked && matchReplays.active) return;
  const t=current(), cpu=game.phase==='aim' && auto();
  const lock=game.objective.kind==='volley' && canAim();
  const action=cpu?'CPU':game.charge?'RELEASE':lock?'LOCK IN':'FIRE';
  if(stacked) return portraitControls(t,action);
  controlStrip(t,action);
  if(game.charge) {
    // Expand the meter while held. The white notch marks this tank's last shot.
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
  } else {
    text('POWER',832,874,31);
    for(let i=0;i<4;i++){
      const x=903+i*35, filled=Math.round(31*clamp(t.power/25-i,0,1));
      ctx.fillStyle='#0f0b15';ctx.fillRect(x-3,856,37,32);
      ctx.fillStyle='#585659';ctx.fillRect(x,859,31,26);
      ctx.fillStyle='#ffcf0a';ctx.fillRect(x,859,filled,26);
      ctx.fillStyle='#ffec50';ctx.fillRect(x,859,filled,4);
    }
    text(t.power,1089,874,37);
  }
}

// In portrait both notices fit side by side under the wind and round.
function portraitNotice(g,label,color,right) {
  const width=W/2, x=right?width:0;
  g.fillStyle='#151026ec';
  g.fillRect(x,89,width,62);
  g.fillStyle=color;
  g.fillRect(x,147,width,4);
  drawText(g,label,x+width/2,120,43,color,false,width-48);
}

function render() {
  ctx.save();
  shotCamera.apply(ctx);
  if(game.shake>0 && !reduceMotion.matches) {
    const shake=()=>Math.round((Math.random()*2-1)*game.shake);
    // At the map edges, shaking past the last column exposes the previous frame.
    const {tx,z}=shotCamera.view;
    ctx.translate(clamp(shake(),(W-tx)/z-fieldWidth(),-tx/z),shake());
  }
  const view=ctx.getTransform();
  const bounds=fieldBounds(view);
  // Share the actual nameplate boxes across warnings, the roster and
  // floating feedback. A preview has no tags and ignores the live zoom.
  const tags=game.tanks.length>2?game.tanks.map(t=>t.health?tagPosition(t):null):[];
  terrain(view,bounds,tags);
  drawWrecks(ctx);
  drawSupplies(ctx,view);
  for(const t of game.tanks) {
    // Include the longest barrel, deployed guards and an open parachute.
    if(bounds && (t.x+160<bounds.left || t.x-160>bounds.right || t.y+32<bounds.top || t.y-200>bounds.bottom)) continue;
    tank(t);
  }
  if(game.phase==='aim') guide(current(),view);
  tags.forEach((tag,i)=>{if(tag) tankTag(game.tanks[i],tag);});
  game.tanks.forEach((t,i)=>classFeedback(t,tags[i]));
  fx.draw(ctx,game.wind);
  const stacked=portraitLayout.matches;
  drawNotices(ctx,view,stacked,tags);
  for(const p of game.shots) shell(p);
  ctx.restore();
  hud(stacked,!stacked || game.practice || portraitScoreChanged());
  shotGuide.draw(view,stacked);
  drawModeHUD(ctx,stacked);
  drawWeatherHUD(ctx,stacked);
  drawNavigator();
  if(game.shots.length) highShots(view,stacked);
}

function highShots(view,stacked) {
  const edge=game.environment?.forecast || game.objective.kind!=='classic'?154:94;
  const size=stacked?36:21, spacing=4*size, labels=[];
  for(const p of game.shots) {
    const x=clamp(Math.round(view.a*p.x+view.e),36,W-36), y=view.d*p.y+view.f;
    const above=y<edge+8;
    if(above) {
      ctx.fillStyle=cream;
      for(let i=0;i<4;i++) ctx.fillRect(x-i*4,edge+i*4,i*8+4,4);
    }
    // Keep an altitude reference once the horizon leaves the shot.
    if(p.y<0 && (above || p.y<-460)) {
      labels.push({x:clamp(x,spacing/2,W-spacing/2),height:Math.ceil(-p.y/10),
        y:Math.round(Math.max(edge+23+size/2,y-22-size)),above});
    }
  }
  // Keep each arrow, but share the peak altitude until the shells spread out.
  labels.sort((a,b)=>a.x-b.x);
  for(let i=0;i<labels.length;i++) {
    const first=labels[i].x;
    let peak=labels[i];
    while(i+1<labels.length && labels[i+1].x-labels[i].x<spacing) {
      if(labels[++i].height>peak.height) peak=labels[i];
    }
    ctx.globalAlpha=peak.above?1:clamp((peak.height-46)/14,0,1);
    text(peak.height+' M',Math.round((first+labels[i].x)/2),peak.y,size,cream,true,spacing-12);
    ctx.globalAlpha=1;
  }
}
