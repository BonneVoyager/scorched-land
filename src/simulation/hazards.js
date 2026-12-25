// Fluid depth in pixels per terrain column. Positive is water, negative lava.
// All changes run on the simulation clock, never on a frame or input timer.
function initHazards() {
  const {map,land}=game;
  const {water,lava,gas,world,plumes,resonance}=game.rules;
  const random=randomStream(map.seed ^ 0x7d1684b1);
  const h=game.hazards={
    depth:land.map(()=>0), loose:land.map(()=>0), gas:[], springs:[],
    elapsed:0, steps:0, direction:0, reservoirs:[], vents:[], bell:null,
    mines:[], cover:land.map(()=>null), pulse:null
  };
  // There are two banks, independent of how many tanks spawn on each one.
  const banks=game.tanks.slice(0,2);
  if(world==='jungle') {
    for(const tank of banks) makeReservoir(tank,water);
  }
  if(world==='ocean' && plumes) {
    for(const x of ventCenters(map.width)) {
      const bottom=ground(x);
      h.vents.push({x,left:x-52,right:x+52,top:Math.max(108,bottom-324),bottom,active:true,brokenAt:null});
    }
  }
  if(map.bell && resonance) {
    h.bell={hits:0,struckAt:null,turn:-1,wave:0,
      shelves:map.width===W?[{left:120,right:320},{left:1320,right:1520}]:
        banks.map(t=>({left:t.x-100,right:t.x+100}))};
  }

  // Locate pockets against the same candidate basins in every ruleset.
  // Only enabled basins are carved into the playable terrain.
  const layout=land.slice();
  const compact=map.width===mapSizes.compact;
  const crowded=(!!map.starts || map.width!==W || Object.hasOwn(featureWorlds,world)) && game.tanks.length>2;
  const narrow=compact && crowded && world!=='jungle';
  const radius=narrow?5:12, reach=narrow?8:19;
  const count=Math.ceil(game.tanks.length/2);
  const lineup=map.starts?map.starts.map(x=>Math.min(x,map.width-x)):bankPositions(map,count).slice(0,count);
  const pads=map.starts||game.tanks.map((_,seat)=>{
    const pos=lineup[Math.floor(seat/2)];
    return seat%2?map.width-pos:pos;
  });
  let sign=random()<.5?1:-1;
  for(const tank of banks) {
    // Reserve the same random draws even for disabled features. Editing the
    // water rule must not switch sides or move the other tank's lava pool.
    // Jungle water is finite. Keep an optional lava pool farther down
    // the valley, clear of the spillways.
    const distance=(world==='jungle'?430:145)+random()*30;
    const origin=map.starts && !map.world && !crowded?map.starts[tank.seat]:tank.x;
    const center=Math.round((origin+tank.dir*(narrow?120:distance))/CELL);
    // Preserve the illustrated ridge on the classic map. Its underground
    // springs can still be breached by a crater.
    const enabled=sign>0 ? water && world!=='jungle' : lava && !map.anvil;
    // Keep a buried spring if the next firing pad occupies its basin.
    // Compact's shorter gap can still fit a narrow surface pool.
    const clear=map.starts
      ?pads.every(x=>Math.abs(x-center*CELL)>=(16+reach)*CELL) &&
        h.reservoirs.every(r=>Math.abs(r.x-center*CELL)>=80+reach*CELL)
      :!crowded || pads.every(x=>Math.abs(x-center*CELL)>=(22+reach)*CELL);
    if(map.seed && clear && (enabled || gas)) {
      const rim=land[center];
      for(let j=-reach;j<=reach;j++) {
        const i=center+j, d=Math.abs(j);
        const bowl=rim+Math.round(6*(1-(j/radius)**2))*CELL;
        const transition=clamp((d-radius-1)/(reach-radius-1),0,1);
        const y=d<=radius?bowl:Math.round((rim+(land[i]-rim)*transition)/CELL)*CELL;
        layout[i]=y;
        if(!enabled) continue;
        map.ridge[i]=land[i]=y;
        if(d<=radius) h.depth[i]=sign*(y-rim);
      }
    }
    if(enabled) h.springs.push({center,sign,y:land[center]+36,spent:false});
    sign*=-1;

    // Flank and forward gas pockets are each far enough from the tank that
    // one unlucky near miss cannot wipe it out on the opening shot.
    for(const offset of [-120-random()*36,242+random()*42]) {
      // On steep dunes, move the pocket along the slope so the whole
      // cavity stays buried but a shell can still breach it from above.
      const desired=Math.round((tank.x+tank.dir*offset)/CELL);
      let best=Infinity, pocket;
      const cover=48+Math.floor(random()*4)*CELL;
      if(!gas) continue;
      const reach=map.world?30:18;
      for(let col=desired-reach;col<=desired+reach;col++) {
        const x=col*CELL;
        if(x<40 || x>map.width-40 || Math.abs(x-tank.x)<108 || Math.abs(col-center)<20) continue;
        if(bellColumn(col-7) || bellColumn(col+7)) continue;
        const roof=Math.max(...layout.slice(col-7,col+8));
        // Avoid exposing a geode in the floor of a deep crater or terrace.
        const y=Math.min(map.world?784:776,roof+cover);
        const shallow=map.world?Math.max(0,roof+36-y):0;
        const cost=Math.abs(col-desired)+Math.max(0,y-layout[col]-88)*3+shallow*100;
        if(cost<best) {best=cost;pocket={x,y,spent:false};}
      }
      if(pocket) h.gas.push(pocket);
    }
  }
  if(map.anvil && lava) {
    // Collect molten steel in both channels beside the die. A crowded
    // firing pad may occupy part of a channel, displacing its capacity.
    for(let i=0;i<land.length;i++) {
      if(Math.abs(Math.abs(i*CELL-map.width/2)-map.anvil-88)>68) continue;
      if((crowded || map.starts) && lineup.some(p=>Math.abs(p-Math.min(i*CELL,map.width-i*CELL))<88)) continue;
      if(land[i]>map.channelY) h.depth[i]=map.channelY-land[i];
    }
    // Let the new pads form the channel walls before the steel flows.
    if(!map.starts) settlePools(land,h.depth);
  }
  if(world==='jungle' && water && !lava && game.rules.terrain==='random') {
    // Keep the central pool between the two receiving terraces. On
    // crowded banks leave room for the innermost pair of firing pads.
    const margin=crowded || map.starts?Math.max(...lineup)+88:0;
    const a=Math.max(h.reservoirs[0].x+148,margin)/CELL;
    const b=Math.min(h.reservoirs[1].x-148,map.width-margin)/CELL;
    if(b<=a) return;
    const surface=Math.max(land[a],land[b],Math.max(...land.slice(a,b))-24);
    for(let i=a;i<b;i++) h.depth[i]=Math.max(0,land[i]-surface);
  }
}

function reservoirX(tank) {
  const {map,rules}=game, compact=map.width===mapSizes.compact;
  // Four pads and a neutral hill need the whole bank on the shortest field.
  if(compact && rules.deployment!=='fixed' && rules.objective==='hill' && rules.seats>6)
    return map.width/2-tank.dir*88;
  return map.width===W?(tank.dir>0?380:1260):tank.x+tank.dir*(compact?132:156);
}

function makeReservoir(tank,water) {
  const {land,map,hazards}=game, dir=tank.dir;
  const compact=map.width===mapSizes.compact;
  const x=reservoirX(tank);
  const surface=ground(tank.x)+12;
  // Narrow the reservoir on Compact to preserve both its spillway
  // and a full turret's worth of clearance on the next firing pad.
  const radius=compact?10:15, rim=radius+3;
  // Keep the dry masonry even with water disabled. The inner lip stands
  // one cell above the waterline and separates the pool from a lower step.
  for(let j=-rim;j<=rim+16 && j*CELL<=Math.abs(map.width/2-x);j++) {
    const i=x/CELL+dir*j;
    const depth=clamp((radius-Math.abs(j))*12,0,44);
    const y=j>rim?Math.max(land[i],surface+88+4*Math.floor((j-rim-1)/2))
      :depth?surface+depth:surface-4;
    land[i]=map.ridge[i]=Math.min(776,y);
    if(water) hazards.depth[i]=depth;
  }
  if(water) hazards.reservoirs.push({x,left:x-(radius-1)*CELL,right:x+radius*CELL,surface,dir,
    lip:x+dir*(radius*CELL+6),broken:false});
}

function checkSources() {
  const f=game.hazards.feature;
  if(f?.kind==='hive') for(const c of f.cells) {
    if(c.brokenAt===null && ground(c.x)>=c.y-c.r) releaseHoney(f,c);
  }
  for(const vent of game.hazards.vents) {
    if(!vent.active || ground(vent.x)===vent.bottom) continue;
    vent.active=false;
    vent.brokenAt=game.time;
  }
  for(const pool of game.hazards.reservoirs) {
    if(ground(pool.lip)>pool.surface) pool.broken=true;
  }
}

// The bronze is solid even when resonance is off. Only projectile contact
// rings it, never a nearby blast, gas chain or a second shell in the volley.
function bellColumn(i) {
  const bell=game.map.bell;
  return bell && i*CELL>=bell.left && i*CELL<=bell.right;
}
function fixedColumn(i) {
  const f=game.hazards.feature;
  return bellColumn(i) || (f?.kind==='forge' && f.flat && Math.abs(i*CELL-f.x)<=f.radius);
}
function strikeLandmark(p) {
  if(!fixedColumn(Math.floor(p.x/CELL))) return false;
  if(game.map.bell) strikeBell(p);
  return true;
}
function strikeBell(p) {
  if(!bellColumn(Math.floor(p.x/CELL))) return false;
  const bell=game.hazards.bell;
  if(bell && bell.hits<2 && bell.turn!==game.turn) {
    bell.hits++;
    bell.turn=game.turn;
    bell.struckAt=game.time;
    emit('sound','bell');
  }
  return true;
}

// Collapse columns from the bell outward. Removing support in a single
// step per column lets each tank land through the ordinary fall rules.
function stepShelves(bell) {
  const [left,right]=bell.shelves;
  const width=(left.right-left.left)/CELL;
  if(bell.hits<2 || bell.wave===width) return;
  const stop=Math.min(width,Math.floor((game.time-bell.struckAt-.06)*width/.4));
  if(stop<=bell.wave) return;
  for(;bell.wave<stop;bell.wave++) {
    for(const i of [left.right/CELL-1-bell.wave,right.left/CELL+bell.wave]) {
      const next=Math.max(game.land[i],Math.min(784,game.map.ridge[i]+116));
      if(game.hazards.cover[i]) erodeCover(i,game.land[i],next);
      game.land[i]=next;
      game.scars[i]=game.time;
    }
  }
  if(game.hazards.depth.some(Boolean)) game.hazards.steps=36;
  game.revision++;
}

function poolAt(x) {
  const depth=game.hazards.depth[clamp(Math.floor(x/CELL),0,game.land.length-1)];
  return depth>=2?'water':depth<=-2?'lava':null;
}

// A tank can straddle the rim of a submerged crater. Only treads in contact
// with the fluid are affected.
function poolContact(kind,x,y,lo=0,hi=game.land.length-1) {
  for(let dx=-28;dx<=28;dx+=CELL) {
    const i=clamp(Math.floor((x+dx)/CELL),0,game.land.length-1);
    if(i<lo || i>hi) continue;
    const depth=game.hazards.depth[i];
    if(Math.abs(depth)<4 || (kind==='water')!==(depth>0)) continue;
    if(y>=game.land[i]-Math.abs(depth)-2) return i;
  }
  return -1;
}

function touchesPool(kind,x,y) {
  return poolContact(kind,x,y)>=0;
}

function hazardDrag(x,y) {
  return touchesPool('water',x,y) ? 2 : 1;
}

function hazardTurnEnd() {
  resetFeatureCycle();
  for(const t of game.tanks) {
    if(t.health>0 && touchesPool('lava',t.x,t.y)) dealDamage(t,10,'lava');
  }
}

function onCrater(x,y,r,owner=game.active) {
  const h=game.hazards;
  heatSource(x,y,r,owner);
  for(const mine of h.mines.slice()) {
    if(!mine.spent && Math.hypot(mine.x-x,mine.y-y)<r+14) detonateMine(mine);
  }
  checkSources();
  const a=Math.max(0,Math.floor((x-r-24)/CELL));
  const b=Math.min(game.land.length-1,Math.ceil((x+r+24)/CELL));
  const slides=game.rules?.slides!==false;
  if(slides) {
    for(let i=a;i<=b;i++) h.loose[i]=24;
  }
  if(slides || h.springs.length || h.depth.some(Boolean)) h.steps=48;
  for(const source of h.springs) {
    if(source.spent || source.center<a || source.center>b || game.land[source.center]<source.y) continue;
    // A fractured spring releases a finite charge, so a later impact can
    // drain the pool away from its original location.
    source.spent=true;
    for(let i=-6;i<=6;i++) h.depth[source.center+i]+=source.sign*26;
  }
  for(const gas of h.gas) {
    if(gas.spent || Math.abs(gas.x-x)>r+32) continue;
    if(Math.hypot(gas.x-x,gas.y-y)>r+32 && ground(gas.x)<gas.y-16) continue;
    gas.spent=true; // mark before the secondary explosion can trigger another
    explode(gas.x,gas.y,151,35,null,'gas',owner);
  }
}

// A few local passes per frame animate the stream as the crater opens.
// Moving between disjoint pairs keeps each pass symmetric.
function flowPairs(land,depth,start) {
  const {min,abs,sign,floor}=Math;
  for(let i=start;i<land.length-1;i+=2) {
    const j=i+1;
    if(!depth[i] && !depth[j]) continue;
    const drop=land[j]-abs(depth[j])-(land[i]-abs(depth[i]));
    const from=drop>0?i:j, to=from===i?j:i;
    const amount=min(abs(depth[from]),floor(abs(drop)/2),12);
    const flow=sign(depth[from])*amount;
    depth[from]-=flow;
    depth[to]+=flow;
  }
}

// Local exchanges alone strand staircases of one-pixel differences and
// cannot drain long slopes in the animation time. At rest, look across
// each connected surface for an outlet. A ridge stops the search and a
// submerged sill only lets the volume above it escape. Heights grow down.
function settlePools(land,depth) {
  const {min,abs,floor}=Math;
  let changed;
  do {
    changed=false;
    columns: for(let i=0;i<depth.length;i++) {
      if(!depth[i]) continue;
      const sign=Math.sign(depth[i]), y=land[i]-abs(depth[i]);
      for(const dir of [-1,1]) {
        let available=abs(depth[i]);
        for(let j=i+dir;j>=0 && j<land.length && land[j]>y;j+=dir) {
          available=min(available,land[j]-y);
          const drop=land[j]-abs(depth[j])-y;
          // Each integer transfer either lowers the pool's potential
          // energy or quenches equal volumes of water and lava.
          const limit=sign*depth[j]<0?abs(depth[j]):floor(drop/2);
          if(limit<=0) continue;
          const flow=sign*min(available,limit);
          depth[i]-=flow;
          depth[j]+=flow;
          changed=true;
          continue columns;
        }
      }
    }
  } while(changed);
}

// The soil clock counts down at 60 Hz. From 34 through 11 we have up to
// 24 steps (400 ms) to spread the remaining flow across connected basins.
const RUNOFF_START=34, RUNOFF_END=11;
function flowPools(land,h,landChanged) {
  const {depth,steps}=h;
  // Start with a fast travelling front while slopes are still falling.
  // Blasts and collapsing shelves restart the timer at 48 and 36 respectively.
  if(steps>RUNOFF_START || landChanged) {
    if(h.runoff) delete h.runoff;
    if(depth.some(Boolean)) {
      for(let i=0;i<5;i++) flowPairs(land,depth,(h.direction+i)%2);
    }
    return;
  }
  if(steps<RUNOFF_END) return;
  // Only changed columns need to travel with snapshots during a spill.
  if(!h.runoff) {
    if(!depth.some(Boolean)) return;
    const target=depth.slice();
    settlePools(land,target);
    h.runoff=[];
    for(let i=0;i<target.length;i++) if(target[i]!==depth[i]) h.runoff.push([i,target[i]]);
  }
  // Carry fractional transfers to the next column. Each connected basin
  // has zero net change, so the carry clears without losing a pixel of water.
  const remaining=steps-RUNOFF_END+1;
  let carry=0;
  for(const [i,target] of h.runoff) {
    carry+=target-depth[i];
    const flow=Math.round(carry/remaining);
    depth[i]+=flow;
    carry-=flow*remaining;
  }
  if(steps===RUNOFF_END) delete h.runoff;
}

function stepHazards(dt) {
  const h=game.hazards;
  if(game.phase!=='flight' && game.phase!=='settle') return;
  if(h.bell) stepShelves(h.bell);
  if(!h.steps) return;
  const {land}=game;
  h.elapsed+=dt;
  // Alternate disjoint pairs, conserving soil volume and limiting how fast
  // a landslide propagates. Loose slopes settle to a two-cell height step.
  while(h.steps && h.elapsed>=1/60) {
    h.steps--;
    h.elapsed-=1/60;
    let changed=false;
    for(let i=h.direction;i<land.length-1;i+=2) {
      const j=i+1, diff=land[j]-land[i];
      if((h.loose[i] || h.loose[j]) && Math.abs(diff)>2*CELL &&
          !fixedColumn(i) && !fixedColumn(j)) {
        const transfer=CELL*Math.sign(diff);
        const from=transfer>0?i:j;
        if(h.cover[from]) erodeCover(from,land[from],land[from]+CELL);
        land[i]+=transfer;
        land[j]-=transfer;
        game.scars[i]=game.scars[j]=game.time;
        changed=true;
      }
    }
    flowPools(land,h,changed);
    if(changed) {
      checkSources();
      game.revision++;
    }
    for(let i=0;i<land.length;i++) if(h.loose[i]) h.loose[i]--;
    h.direction^=1;
  }
}
