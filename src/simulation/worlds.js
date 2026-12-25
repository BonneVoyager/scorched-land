// The five material worlds share the normal four-pixel height field.
// Landmarks live in each match, so replay copies include spent charges,
// fractures, hammer timing and the exact positions of released honey.
const anvilRadius=width=>width===mapSizes.compact?100:168;
const sideBumper=width=>width===mapSizes.compact?{gap:186,rx:68,ry:37}:{gap:264,rx:87,ry:45};
const faultOffset=width=>Math.round((width/2-spawnX({width},0))*.68/CELL)*CELL;
const featureCenter=(world,width)=>world==='forge'?CELL*Math.round(width/(2*CELL)):width/2;

function makeFeatureMap(seed,world,terrain,relief,mapSize) {
  const width=mapSizes[mapSize], center=featureCenter(world,width);
  const map={seed,width,world,name:WORLD_NAMES[world]};
  if(terrain!=='random') {
    map.ridge=makeMap(seed,{terrain,relief,mapSize}).ridge;
    return map;
  }
  const rng=randomStream(Math.imul(seed,0x68e31da4));
  const rough=noise1D(rng,84,width), broad=noise1D(rng,230,width);
  const a=spawnX(map,0), b=spawnX(map,1);
  const span=center-a, amplitude=relief/100;
  const snap=y=>CELL*Math.round(y/CELL);
  const height=y=>snap(clamp(530+(y-530)*amplitude,332,748));
  const peak=348+rng()*42, trough=690+rng()*44;
  const anvil=anvilRadius(width), die=532+rng()*25;
  if(world==='forge') {
    map.anvil=anvil;
    map.channelY=height(trough)-24;
  }
  const pads={
    paper:[492,516],hive:[492,616],forge:[556,552],pinball:[496,488],glacier:[506,504]
  }[world].map(y=>y+Math.floor(rng()*48)-24);
  const fault=faultOffset(width);
  const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
  map.ridge=Array.from({length:width/CELL},(_,i)=>{
    const x=i*CELL, d=Math.abs(x-center), side=Number(x>center), bank=pads[side];
    const padDistance=Math.abs(x-(side?b:a));
    const noise=rough(x)*6+broad(x)*22;
    let y;
    if(world==='paper') {
      // A sharp center fold separates two diagonal paper valleys.
      const notch=span*.54;
      y=d<notch ? peak+(trough-peak)*d/notch :
        trough+(bank-trough)*clamp((d-notch)/(span-notch-86),0,1);
    } else if(world==='hive') {
      // Wide wax steps descend towards the lower tank's side of the hive.
      const t=clamp((x-a-60)/(span*1.35),0,1);
      const step=Math.floor(t*6);
      y=x<center+span*.45 ? pads[0]+(trough-pads[0])*(step+smooth((t*6-step)*5))/6 :
        trough+(pads[1]-trough)*smooth((x-center-span*.45)/(span*.3));
      y+=noise*.23;
    } else if(world==='forge') {
      if(d<=anvil) return height(die);
      const bankStart=anvil+156;
      const t=clamp((d-bankStart)/(span-bankStart-76),0,1);
      y=d<bankStart ? trough : trough+(bank-trough)*Math.round(t*6)/6;
    } else if(world==='pinball') {
      y=626+(trough-690)*.6+(bank-640)*smooth((d/span-.47)*2.6)+noise*.3;
    } else {
      const gap=Math.max(0,1-Math.abs(d-fault)/60);
      y=(d<fault?462:bank)+177*gap+noise*.42;
    }
    const ramp=smooth((padDistance-86)/58);
    return height(bank+(y-bank)*ramp+(d>span?noise*ramp:0));
  });
  return map;
}

function worldFeature() {
  const {world,worldEffects,battlefield}=game.rules;
  if(!worldEffects || !Object.hasOwn(featureWorlds,world)) return null;
  const width=fieldWidth(), x=featureCenter(world,width);
  const feature={kind:world};
  if(world==='paper') {
    Object.assign(feature,{x,radius:118,foldedAt:null,dir:0});
  } else if(world==='hive') {
    feature.cells=[];
    feature.patches=[];
    const bank=spawnX(game.map,0);
    for(const offset of [76,208,340]) {
      const cx=bank+offset, i=Math.floor(cx/CELL), r=45;
      // Anchor below the whole roof, including the riser between steps.
      const y=Math.max(...game.land.slice(i-11,i+12))+r+6;
      feature.cells.push({x:cx,y,r,brokenAt:null});
    }
  } else if(world==='pinball') {
    feature.bumpers=[];
    const side=sideBumper(width);
    for(const dir of [0,-1,1]) {
      const bx=x+dir*side.gap, {rx,ry}=dir || width===mapSizes.compact?side:{rx:102,ry:50};
      // Omit outer posts when extra seats or a custom tower occupy them.
      if(game.tanks.some(t=>Math.abs(t.x-bx)<rx+88) ||
          game.map.placements?.some(p=>p.kind==='tower' && Math.abs(p.x-bx)<rx+44)) continue;
      const y=ground(bx)-(dir?104:182);
      feature.bumpers.push({x:bx,y,rx,ry,hitAt:null});
    }
  } else if(world==='glacier') {
    const gap=faultOffset(width);
    feature.faults=[-1,1].map(dir=>{
      const edge=x+dir*gap;
      const inner=edge-dir*Math.min(gap-32,268);
      return {x:edge,left:Math.min(edge,inner),right:Math.max(edge,inner),dir,brokenAt:null};
    });
  } else {
    const radius=anvilRadius(width);
    const y=Math.min(...game.land.slice(Math.floor((x-radius)/CELL),Math.floor((x+radius)/CELL)+1));
    Object.assign(feature,{x,radius,y,remaining:2,at:null,struck:false,flat:!!game.map.anvil && !battlefield});
  }
  return feature;
}

// A local displacement also uncovers buried ice, sets up a new fluid
// gradient and invalidates the client's cached terrain.
function displaceGround(left,right,offset) {
  const {land,hazards:h}=game;
  for(let i=Math.ceil(left/CELL);i<=Math.floor(right/CELL);i++) {
    const top=land[i], delta=CELL*Math.round(offset(i*CELL)/CELL);
    const y=clamp(top+delta,144,793);
    if(y===top) continue;
    if(y>top && h.cover[i]) erodeCover(i,top,y);
    land[i]=y;
    game.scars[i]=game.time;
    h.loose[i]=0;
  }
  h.steps=48;
  game.revision++;
}

function breakFeature(x,y,r,owner) {
  const f=game.hazards.feature;
  if(!f) return;
  if(f.kind==='paper' && f.foldedAt===null) {
    if(Math.abs(x-f.x)>f.radius+r*.35 || Math.abs(y-ground(x))>r+44) return;
    f.foldedAt=game.time;
    // In calm air the impact pushes the crease away from the shooter.
    f.dir=Math.sign(game.wind) || game.tanks[owner]?.dir || current().dir;
    displaceGround(f.x-320,f.x+320,u=>{
      const dx=(u-f.x)*f.dir;
      const crease=Math.max(0,1-Math.abs(dx)/138);
      const pleat=Math.max(0,1-Math.abs(dx-184)/136);
      return (crease-pleat)*148;
    });
    emit('sound','fold');
  } else if(f.kind==='hive') {
    for(const c of f.cells) {
      if(c.brokenAt===null && Math.hypot(x-c.x,y-c.y)<=r+c.r) releaseHoney(f,c);
    }
  } else if(f.kind==='glacier') {
    for(const fault of f.faults) {
      if(fault.brokenAt!==null || Math.abs(x-fault.x)>r+28 || Math.abs(y-ground(fault.x))>r+150) continue;
      fault.brokenAt=game.time;
      const {left,right,dir}=fault;
      const onShelf=obj=>obj.x>=left && obj.x<=right;
      displaceGround(left,right,u=>132-92*Math.abs(u-fault.x)/(right-left));
      for(const tank of game.tanks) {
        if(tank.health && onShelf(tank) && !classBrace(tank)) tank.slide=dir*355;
      }
      for(const mine of game.hazards.mines) if(onShelf(mine)) {
        mine.x=clamp(mine.x+dir*68,left,right);
        mine.y=ground(mine.x);
      }
      emit('sound','fracture');
    }
  }
}

function releaseHoney(f,c) {
  c.brokenAt=game.time;
  // Coat the broken cell and follow the downhill edge to the first
  // uphill lip. The amber stays stuck to the surface as it erodes.
  let left=c.x-80, right=c.x+80;
  for(let d=0;d<144 && ground(right+CELL)>=ground(right);d+=CELL) right+=CELL;
  for(let d=0;d<144 && ground(left-CELL)>=ground(left);d+=CELL) left-=CELL;
  f.patches.push({left:Math.max(0,left),right:Math.min(fieldWidth(),right),at:game.time});
  emit('sound','honey');
}

function stickyGround(x) {
  const f=game.hazards.feature;
  return f?.kind==='hive' && f.patches.some(p=>x>=p.left && x<=p.right);
}

// The hammer falls during resolution, never on a player's aiming clock.
function hammerY(f) {
  const t=f.at===null?0:game.time-f.at;
  const drop=t<.32?(t/.32)**2:clamp((.88-t)/.44,0,1);
  return f.y-175*(1-drop);
}

function hammerThreat(x,y) {
  const f=game.hazards.feature;
  return f?.kind==='forge' && f.remaining===1 && Math.abs(x-f.x)<=f.radius+32 && y<=f.y+52;
}

function resolveHammer() {
  const f=game.hazards.feature;
  if(f?.kind!=='forge' || f.remaining!==1) return false;
  if(f.at===null) {
    f.at=game.time;
    game.phase='settle';
    game.charge=null;
    game.drive=0;
    game.delay=Math.max(game.delay||0,.95);
    return true;
  }
  if(game.time-f.at<.32 || f.struck) return false;
  f.struck=true;
  game.shake=12;
  emit('sound','hammer');
  emit('blast',f.x,f.y,78);
  for(const t of game.tanks) {
    if(!t.health || !hammerThreat(t.x,t.y)) continue;
    dealDamage(t,24,'hammer',-1);
    if(t.health && !classBrace(t)) t.slide=(Math.sign(t.x-f.x)||t.dir)*628;
  }
  return false;
}

function resetFeatureCycle() {
  const f=game.hazards.feature;
  if(f?.kind==='forge') {
    f.remaining=f.remaining===1?2:1;
    f.at=null;
    f.struck=false;
  }
  if(f?.kind==='pinball') for(const bumper of f.bumpers) bumper.hitAt=null;
}

// Only real shots spend power. Trajectory guides and CPU trials carry a
// per-projectile bitmask so the same bumper cannot fire twice in prediction.
function featureContact(p,live) {
  const f=game.hazards.feature;
  if(f.kind==='forge') {
    if(Math.abs(p.x-f.x)<=f.radius && p.y>=0 && p.y<=hammerY(f)) return 'impact';
  } else if(f.kind==='pinball') {
    for(let i=0;i<f.bumpers.length;i++) {
      const b=f.bumpers[i], bit=1<<i;
      if(b.hitAt!==null || (p.bumped&bit)) continue;
      const dx=(p.x-b.x)/b.rx, dy=(p.y-b.y)/b.ry;
      if(dx*dx+dy*dy>1) continue;
      // Normalize the ellipse normal directly. A round trip through
      // atan2 and trig can give the browser and host different velocities.
      const nx=dx/b.rx, ny=dy/b.ry, length=Math.sqrt(nx*nx+ny*ny);
      p.vx=length?680*nx/length:680;
      p.vy=length?680*ny/length:0;
      p.bumped=(p.bumped||0)|bit;
      if(live) {
        b.hitAt=game.time;
        emit('sound','bumper');
        emit('muzzle',p.x,p.y,Math.atan2(ny,nx));
      }
      break;
    }
  }
}
