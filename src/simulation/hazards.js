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
    for(const x of [720,954]) {
      const bottom=ground(x);
      h.vents.push({x,left:x-52,right:x+52,top:Math.max(108,bottom-324),bottom,active:true,brokenAt:null});
    }
  }
  if(map.bell && resonance) {
    h.bell={hits:0,struckAt:null,turn:-1,wave:0,
      shelves:[{left:120,right:320},{left:1320,right:1520}]};
  }

  // Locate pockets against the same candidate basins in every ruleset.
  // Only enabled basins are carved into the playable terrain.
  const layout=land.slice();
  let sign=random()<.5?1:-1;
  for(const tank of banks) {
    // Reserve the same random draws even for disabled features. Editing the
    // water rule must not switch sides or move the other tank's lava pool.
    // Jungle water is finite. Keep an optional lava pool farther down
    // the valley, clear of the spillways.
    const distance=(world==='jungle'?430:145)+random()*30;
    const center=Math.round((tank.x+tank.dir*distance)/CELL);
    // Preserve the illustrated ridge on the classic map. Its underground
    // springs can still be breached by a crater.
    const enabled=sign>0 ? water && world!=='jungle' : lava;
    if(map.seed && (enabled || gas)) {
      const rim=land[center];
      for(let j=-19;j<=19;j++) {
        const i=center+j, d=Math.abs(j);
        const bowl=rim+Math.round(6*(1-(j/12)**2))*CELL;
        const transition=clamp((d-13)/6,0,1);
        const y=d<=12?bowl:Math.round((rim+(land[i]-rim)*transition)/CELL)*CELL;
        layout[i]=y;
        if(!enabled) continue;
        map.ridge[i]=land[i]=y;
        if(d<=12) h.depth[i]=sign*(y-rim);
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
        if(x<40 || x>W-40 || Math.abs(x-tank.x)<108 || Math.abs(col-center)<20) continue;
        if(bellColumn(col-7) || bellColumn(col+7)) continue;
        const roof=Math.max(...layout.slice(col-7,col+8));
        // Avoid exposing a geode in the floor of a deep crater or terrace.
        const y=Math.min(map.world?784:776,roof+cover);
        const shallow=map.world?Math.max(0,roof+36-y):0;
        const cost=Math.abs(col-desired)+Math.max(0,y-layout[col]-88)*3+shallow*100;
        if(cost<best) {best=cost;pocket={x,y,spent:false};}
      }
      h.gas.push(pocket);
    }
  }
  if(world==='jungle' && water && !lava && game.rules.terrain==='random') {
    // Fill only the low ground between the two receiving terraces.
    const a=132,b=278;
    const surface=Math.max(land[a],land[b],Math.max(...land.slice(a,b))-24);
    for(let i=a;i<b;i++) h.depth[i]=Math.max(0,land[i]-surface);
  }
}

function makeReservoir(tank,water) {
  const {land,map,hazards}=game, dir=tank.dir;
  const x=dir>0?380:1260, surface=ground(tank.x)+12;
  // Keep the dry masonry even with water disabled. The inner lip stands
  // one cell above the waterline and separates the pool from a lower step.
  for(let j=-18;j<=34;j++) {
    const i=x/CELL+dir*j;
    const depth=clamp((15-Math.abs(j))*12,0,44);
    const y=j>18?Math.max(land[i],surface+88+4*Math.floor((j-19)/2))
      :depth?surface+depth:surface-4;
    land[i]=map.ridge[i]=Math.min(776,y);
    if(water) hazards.depth[i]=depth;
  }
  if(water) hazards.reservoirs.push({x,left:x-56,right:x+60,surface,dir,
    lip:x+dir*66,broken:false});
}

function checkSources() {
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
  for(const t of game.tanks) {
    if(t.health>0 && touchesPool('lava',t.x,t.y)) dealDamage(t,10,'lava');
  }
}

function onCrater(x,y,r) {
  const h=game.hazards;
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
    explode(gas.x,gas.y,151,35,null,'gas');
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
          !bellColumn(i) && !bellColumn(j)) {
        const transfer=CELL*Math.sign(diff);
        const from=transfer>0?i:j;
        if(h.cover[from]) erodeCover(from,land[from],land[from]+CELL);
        land[i]+=transfer;
        land[j]-=transfer;
        game.scars[i]=game.scars[j]=game.time;
        changed=true;
      }
    }
    if(h.depth.some(Boolean)) {
      flowPairs(land,h.depth,h.direction);
      flowPairs(land,h.depth,1-h.direction);
      flowPairs(land,h.depth,h.direction);
      if(!h.steps) settlePools(land,h.depth);
    }
    if(changed) {
      checkSources();
      game.revision++;
    }
    for(let i=0;i<land.length;i++) if(h.loose[i]) h.loose[i]--;
    h.direction^=1;
  }
}
