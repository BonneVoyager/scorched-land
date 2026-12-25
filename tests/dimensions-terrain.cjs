const assert=require('node:assert/strict');
const vm=require('node:vm');
const source=require('../src/simulation/source.cjs');

vm.runInNewContext(source+`
game.cpu=false;

function checkLayout(seed,rules) {
  const {world,mapSize,seats}=rules;
  const width=mapSizes[mapSize], label=JSON.stringify({seed,...rules});
  resetGame(seed,undefined,'',rules);
  const {map,land,tanks,hazards:h}=game;
  assert.equal(map.width,width,label);
  for(const columns of [map.ridge,land,h.depth,h.cover,h.loose]) assert.equal(columns.length,width/CELL,label);
  for(const columns of [map.ridge,land,h.depth]) assert(columns.every(Number.isFinite),label);
  if(map.flag!==undefined) assert(map.flag>0 && map.flag<width,label);
  const varied=game.rules.deployment!=='fixed';
  if(seats===2 && !varied) {
    assert.equal(tanks[0].x,spawnX(map,0),label);
    assert.equal(tanks[1].x,spawnX(map,1),label);
    assert(tanks[1].x-tanks[0].x<=1800,label);
    if(world==='desert' && !map.seed) assert.equal(!!map.formation,width!==W,label);
  }
  for(const t of tanks) {
    if(varied) {
      assert.equal(t.x,map.starts[t.seat],label);
      assert.equal(t.x<width/2,t.seat%2===0,label);
      if(rules.deployment==='balanced' && t.seat%2) assert.equal(t.x+tanks[t.seat-1].x,width,label);
      if(rules.objective==='hill') assert(Math.abs(t.x-game.objective.x)>game.objective.radius,label);
    }
    assert(t.x>=54 && t.x<=width-54,label);
    assert(tanks.every(u=>u===t || Math.abs(u.x-t.x)>=115),label);
    assert.equal(ground(t.x-40),t.y,label);
    assert.equal(ground(t.x+40),t.y,label);
    for(const pool of ['water','lava']) assert(!touchesPool(pool,t.x,t.y),label);
    const shots=[launch(t)];
    if(varied || width!==W) for(const dir of [-1,1]) shots.push(launch({...t,angle:2,dir}));
    for(const p of shots) assert(p.y<ground(p.x),label);
  }
  if(world==='bell') {
    const b=map.bell;
    for(let i=b.left/CELL;i<=b.right/CELL;i++) assert.equal(land[i],bellSurface(b,i*CELL),label);
  }
  if(world==='ocean') {
    assert.deepEqual(h.vents.map(v=>v.x),ventCenters(width),label);
    for(const v of h.vents) assert.equal(v.bottom,ground(v.x),label);
  }
  if(varied && world==='pinball' && seats<=4) {
    const {bumpers}=h.feature;
    assert.equal(bumpers.length,3,label);
    if(seats===2) for(const t of tanks) {
      assert(bumpers.every(b=>Math.abs(t.x-b.x)>=b.rx+88+chassis[0].speed),label);
    }
  }
  if(world==='jungle') {
    assert.equal(h.reservoirs.length,2,label);
    for(const pool of h.reservoirs) {
      assert.equal(poolAt(pool.x),'water',label);
      assert(ground(pool.lip)<=pool.surface,label);
    }
  }
  for(const g of h.gas) {
    const i=g.x/CELL;
    assert(!bellColumn(i) && g.y>Math.max(...land.slice(i-7,i+8))+32,label);
  }
  const depth=h.depth.slice();
  settlePools(land,depth);
  assert.deepEqual(depth,h.depth,label);
}

for(const mapSize of Object.keys(mapSizes)) {
  for(const world of Object.keys(WORLD_NAMES)) {
    for(const terrain of ruleFields.terrain.choices) {
      for(let seats=2;seats<=8;seats++) checkLayout(123,{mapSize,world,terrain,seats,relief:150});
    }
    for(const deployment of ['balanced','random']) {
      for(let seats=2;seats<=8;seats++)
        checkLayout(4879,{mapSize,world,seats,deployment,objective:'hill',relief:50});
      checkLayout(1085,{mapSize,world,seats:8,deployment,water:true,lava:true,gas:true});
    }
  }
  // Both banks must still lose their support once the bell rings twice.
  for(const deployment of ruleFields.deployment.choices) {
    resetGame(65,undefined,'',{mapSize,world:'bell',deployment});
    const shot={x:fieldWidth()/2};
    assert(strikeBell(shot));
    game.turn++;
    assert(strikeBell(shot));
    game.time++;
    stepShelves(game.hazards.bell);
    for(const t of game.tanks) assert(ground(t.x)>t.y);
  }
}
// With shallow terraces the inner pads can displace an entire pool.
for(const [mapSize,seed] of [['compact',15],['wide',84],['massive',16]]) {
  checkLayout(seed,{mapSize,world:'jungle',seats:8,relief:50});
  checkLayout(seed,{mapSize,world:'bell',seats:8,relief:50,water:true,lava:true,gas:true});
}
console.log('Map widths, firing pads, landmarks and fluid stability passed');
`,{assert,console,structuredClone});
