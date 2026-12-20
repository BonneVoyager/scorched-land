// Weather advances once per resolved volley. Planning, animation time and
// the number of people sharing a salvo never change the forecast.
function initEnvironment() {
  const {weather,reactions}=game.rules;
  game.hazards.feature=worldFeature();
  const placements=game.map.placements || [];
  const manual=placements.some(p=>p.kind==='tree' || p.kind==='tower');
  game.environment=null;
  if((!weather || weather==='off') && !reactions && !manual) return;
  const e=game.environment={
    cycle:0, period:0, resolved:false, flow:0, forecast:null, strike:null, arcs:null,
    trees:[], towers:[], lastFire:-1
  };
  if(manual) {
    for(const {kind,x} of placements) if(kind==='tower') placeTower(x);
    for(const {kind,x} of placements) if(kind==='tree') {
      for(const dx of [-40,0,40]) placeTree(x+dx);
    }
  } else if(reactions && !game.rules.battlefield) {
    // Use mirrored regions, selecting the first dry patch on each bank.
    // Towers are physical, so leave a full barrel of clearance at spawn.
    const width=fieldWidth();
    for(const side of [1,-1]) {
      const along=x=>side===1?x:width-x;
      for(const x of [504,428,612,344,684,92]) if(placeTower(along(x*width/W))) break;
      for(let x=64;x<=width/2-32;x+=68) {
        const px=along(x);
        if(game.tanks.some(t=>Math.abs(t.x-px)<94) || Math.abs(game.map.flag-px)<45) continue;
        placeTree(px);
      }
    }
  }
  if(e.towers.length) game.revision=(game.revision||0)+1;
  nextForecast();
}

function placeTree(x) {
  const e=game.environment;
  if(poolAt(x) || fixedColumn(Math.floor(x/CELL)) ||
    e.trees.some(t=>Math.abs(t.x-x)<28) || e.towers.some(t=>Math.abs(t.x-x)<58)) return;
  e.trees.push({x,lit:null,spent:false});
}

// The steel scaffold tops are real platforms in the collision field.
// Their feet remember the soil underneath so a collapse cannot fill craters.
function placeTower(x) {
  const e=game.environment,h=game.hazards;
  x=CELL*Math.round(x/CELL);
  const a=x/CELL-10,b=x/CELL+10;
  const f=h.feature;
  if(f?.kind==='pinball' && f.bumpers.some(p=>Math.abs(p.x-x)<p.rx+44)) return false;
  if(f?.kind==='forge' && Math.abs(f.x-x)<f.radius+44) return false;
  if(a<0 || b>=game.land.length || e.towers.some(t=>Math.abs(t.x-x)<92) ||
    game.tanks.some(t=>Math.abs(t.x-x)<134) ||
    h.vents.some(v=>Math.abs(v.x-x)<70) || h.reservoirs.some(v=>Math.abs(v.x-x)<110)) return false;
  const feet=game.land.slice(a,b+1);
  const top=Math.max(152,Math.min(...feet)-56);
  if(Math.max(...feet)-top>186 || top>=Math.min(...feet)) return false;
  for(let i=a;i<=b;i++) if(h.depth[i] || bellColumn(i)) return false;
  for(let i=a;i<=b;i++) {
    h.cover[i]={kind:'tower',bottom:game.land[i],frozen:0,under:h.cover[i]};
    game.land[i]=top;
  }
  e.towers.push({x,a,b,feet,top,fuse:null,fallen:null});
  return true;
}

function nextForecast() {
  const e=game.environment,{weather,forecastInterval}=game.rules;
  if(!weather || weather==='off') return;
  const random=turnRandom(75823,game.map.seed,e.period);
  const rotation=['storm','current','eruption'];
  const start=Math.floor(turnRandom(76127,game.map.seed,0)()*rotation.length);
  const kind=weather==='dynamic'?rotation[(start+e.period)%rotation.length]:weather;
  const sign=(turnRandom(79111,game.map.seed,0)()<.5?1:-1)*(e.period%2?-1:1);
  // Crosswinds are strongest above the ridge. A storm adds a smaller gust.
  const speed=kind==='current'?14+Math.floor(random()*8):kind==='storm'?8:0;
  e.flow=8*sign*speed;
  let x=0;
  if(kind!=='current') {
    const alive=game.tanks.filter(t=>t.health);
    const target=forecastInterval===1?current():alive[Math.floor(random()*alive.length)];
    const pools=game.hazards.depth.flatMap((d,i)=>d>=8?[i*CELL]:[]);
    if(kind==='storm' && pools.length && e.period%2===0) {
      x=pools[Math.floor(random()*pools.length)];
    } else {
      const reach=kind==='storm'?46:128;
      x=clamp(Math.round((target.x+(random()*2-1)*reach)/CELL)*CELL,64,fieldWidth()-64);
      if(bellColumn(x/CELL)) x=target.x<fieldWidth()/2?game.map.bell.left-64:game.map.bell.right+64;
    }
  }
  e.forecast={kind,x,remaining:forecastInterval};
  e.period++;
}

function environmentTurn() {
  const e=game.environment;
  if(!e) return;
  e.cycle++;
  e.resolved=false;
  if(e.forecast && --e.forecast.remaining<=0) nextForecast();
}

// A fire consumes its patch in two volleys, giving the other side time
// to cool it. Fire damage is assessed by turn, never by wall-clock time.
function igniteTree(tree,owner=-1) {
  if(tree.spent || tree.lit!==null || poolAt(tree.x)==='water' || isIcy(tree.x)) return;
  const e=game.environment;
  tree.lit=game.time;
  tree.owner=owner;
  tree.cycle=e.cycle;
  tree.spread=false;
  if(game.phase==='settle') game.delay=Math.max(game.delay,.24);
  if(game.time-e.lastFire>.32) {
    e.lastFire=game.time;
    emit('sound','burn');
  }
}

function primeTower(tower,owner=-1) {
  if(tower.fallen!==null || tower.fuse!==null) return;
  tower.fuse=game.time;
  tower.owner=owner;
  if(game.phase==='settle') game.delay=Math.max(game.delay,.22);
}

function dropTower(tower) {
  const {a,b,x,feet,top,owner=-1}=tower;
  const floors=game.tanks.map(t=>support(t.x));
  tower.fallen=game.time;
  for(let i=a;i<=b;i++) {
    const next=Math.max(feet[i-a],game.land[i]);
    if(next===game.land[i]) continue;
    erodeCover(i,game.land[i],next);
    game.land[i]=next;
    game.scars[i]=game.time;
  }
  // Blast at the foundation. The deck falls before tanks take landing
  // damage, and a gas pocket or neighbouring scaffold can chain from here.
  emit('sound','collapse');
  creditDrops(floors,owner);
  explode(x,top+58,82,12,null,'collapse',owner);
  if(game.phase==='settle') game.delay=Math.max(game.delay,.94);
}

function heatSource(x,y,r,owner=-1) {
  const e=game.environment;
  if(!e) return;
  for(const tree of e.trees) {
    if(Math.hypot(tree.x-x,ground(tree.x)-20-y)<r+35) igniteTree(tree,owner);
  }
  for(const tower of e.towers) {
    if(Math.hypot(tower.x-x,tower.top+32-y)<r+40) primeTower(tower,owner);
  }
}

function environmentalPayload(p,pulse) {
  const e=game.environment;
  if(!e) return;
  if(p.weapon===10 || p.weapon===12) {
    for(const tree of e.trees) if(tree.lit!==null && Math.abs(tree.x-p.x)<=pulse.r) tree.spent=true;
  }
  if(p.weapon===11) heatSource(p.x,p.y,pulse.r,p.owner);
  if(p.weapon===13 && (e.towers.length || e.trees.length)) {
    discharge(p.x,p.y,pulse.pool,p.owner,pulse.r);
  }
}

// A wet circuit can reach beyond direct impact, but an intact dry sill
// stops it. A metal platform can bridge a small gap or trip a nearby mine.
function discharge(x,y,pool,owner=-1,arcRadius=0) {
  const e=game.environment, h=game.hazards;
  const pools=pool?[pool]:[], links=[], struck=new Set();
  const wet=px=>pools.some(([lo,hi])=>px>=lo*CELL && px<(hi+1)*CELL);
  const nodes=[{x,y,r:arcRadius||74}];
  for(const node of nodes) {
    for(const t of e.towers) {
      if(t.fallen!==null || struck.has(t)) continue;
      const live=wet(t.a*CELL-CELL)||wet(t.b*CELL+CELL);
      if(!live && Math.hypot(t.x-node.x,t.top-node.y)>node.r+50) continue;
      struck.add(t);
      primeTower(t,owner);
      nodes.push({x:t.x,y:t.top,r:154});
      links.push([node.x,node.y,t.x,t.top]);
      for(const i of [t.a-1,t.b+1]) {
        if(i<0 || i>=h.depth.length || wet(i*CELL)) continue;
        const across=connectedWater(i);
        if(across) pools.push(across);
      }
    }
  }
  for(const t of game.tanks) {
    if(!t.health || !canHit(t,owner)) continue;
    const d=node=>Math.hypot(t.x-node.x,t.y-24-node.y);
    // Arc already paid for its original hits in conduct().
    if(arcRadius && (d(nodes[0])<arcRadius || pool && poolContact('water',t.x,t.y,...pool)>=0)) continue;
    const node=nodes.find(n=>d(n)<n.r);
    const water=pools.find(c=>poolContact('water',t.x,t.y,...c)>=0);
    if(!node && !water) continue;
    links.push([node?.x??t.x,node?.y??t.y,t.x,t.y-24]);
    dealDamage(t,arcRadius?18:22,arcRadius?'arc':'lightning',owner);
  }
  for(const tree of e.trees) {
    if(nodes.some(n=>Math.hypot(tree.x-n.x,ground(tree.x)-24-n.y)<n.r)) igniteTree(tree,owner);
  }
  for(const mine of h.mines.slice()) {
    if(!mine.spent && !isIcy(mine.x) && (wet(mine.x) || nodes.some(n=>Math.hypot(mine.x-n.x,mine.y-n.y)<n.r))) detonateMine(mine);
  }
  e.arcs={at:game.time,links,pools};
}

function triggerForecast(f) {
  const e=game.environment, h=game.hazards, {kind,x}=f;
  const i=Math.floor(x/CELL), y=ground(x);
  if(kind==='storm') {
    e.strike={kind,x,y:y-Math.abs(h.depth[i]),at:game.time};
    emit('sound','thunder');
    discharge(x,y,connectedWater(i));
  } else if(kind==='eruption') {
    e.strike={kind,x,y,at:game.time};
    emit('sound','eruption');
    explode(x,y,88,20,null,'eruption',-1);
    onSurface(x,96,(col,u)=>{h.depth[col]-=Math.round(38*(1-u*u));});
    h.steps=48;
  }
}

function resolveEnvironment() {
  // A mine can end one planner's turn before the others have locked in.
  if(game.objective.kind==='volley' && !game.objective.firing) return false;
  if(resolveHammer()) return true;
  const e=game.environment;
  if(!e || e.resolved) return false;
  e.resolved=true;
  const strikes=e.forecast && e.forecast.kind!=='current' && e.forecast.remaining===1;
  if(strikes) triggerForecast(e.forecast);
  const fire=e.trees.filter(tree=>tree.lit!==null && !tree.spent);
  for(const t of game.tanks) {
    const source=fire.find(tree=>Math.hypot(t.x-tree.x,t.y-ground(tree.x))<68);
    if(source) dealDamage(t,8,'fire',source.owner??-1);
  }
  for(const tree of fire) if(tree.cycle<e.cycle) tree.spent=true;
  if(!strikes && !fire.length) return false;
  // Also resolve a weather event after a timed pass, before checking winners.
  game.phase='settle';
  game.charge=null;
  game.drive=0;
  game.delay=Math.max(game.delay||0,strikes?1.32:.65);
  return true;
}

function tickEnvironment() {
  const e=game.environment;
  if(game.phase==='aim') return;
  if(game.phase==='settle') resolveEnvironment();
  if(!e) return;
  for(const tower of e.towers) {
    if(tower.fallen!==null) continue;
    if(tower.fuse===null) {
      if(ground(tower.x)>tower.top+12 || poolAt(tower.x)==='lava') primeTower(tower);
    } else if(game.time-tower.fuse>=.18) dropTower(tower);
  }
  for(const tree of e.trees) {
    if(tree.spent) continue;
    const liquid=poolAt(tree.x);
    if(liquid==='lava') igniteTree(tree);
    if(tree.lit===null) continue;
    if(liquid==='water' || isIcy(tree.x)) {tree.spent=true;continue;}
    if(tree.spread || game.time-tree.lit<.2) continue;
    tree.spread=true;
    for(const other of e.trees) {
      const dx=other.x-tree.x;
      const reach=96+clamp(Math.sign(dx)*game.wind*2,-24,36);
      if(Math.hypot(dx,ground(tree.x)-ground(other.x))<=reach) igniteTree(other,tree.owner);
    }
    for(const tower of e.towers) {
      if(Math.hypot(tower.x-tree.x,tower.top+52-ground(tree.x))<96) primeTower(tower,tree.owner);
    }
    for(const mine of game.hazards.mines.slice()) {
      if(mine.spent || Math.hypot(mine.x-tree.x,mine.y-ground(tree.x))>=58) continue;
      detonateMine(mine);
      if(game.phase==='settle') game.delay=Math.max(game.delay,.94);
    }
  }
}
