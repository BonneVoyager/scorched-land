const vm=require('node:vm');
const assert=require('node:assert/strict');
const engine=require('../src/simulation/source.cjs');
const run=vm.createContext({structuredClone,assert,console});
vm.runInContext(engine,run);
vm.runInContext(`
game.cpu=false;
function start(seed,rules={}) {
  resetGame(seed,undefined,'',{world:'desert',...rules});
  return game;
}

assert.deepEqual(start(0).map,start(456,{terrain:'classic',relief:150}).map);
for(const [i,terrain] of ['canyon','mesa','peaks','dunes'].entries()) {
  const seed=100+i;
  assert.deepEqual(start(seed).map,start(seed,{terrain}).map);
  const low=start(0,{terrain,relief:50}).map;
  const high=start(0,{terrain,relief:150}).map;
  assert(high.seed>0);
  assert.equal(high.name,mapNames[i+1]);
  const range=map=>Math.max(...map.ridge)-Math.min(...map.ridge);
  assert(range(high)>range(low));
  assert.deepEqual(high,start(0,{terrain,relief:150}).map);
  for(const t of game.tanks) {
    for(let dx=-50;dx<=50;dx+=CELL) assert.equal(ground(t.x+dx),t.y);
  }
}

for(const seed of [0,5,6,101,582,999999]) {
  const all=start(seed);
  const dry=makeMap(seed).ridge;
  for(let mask=0;mask<8;mask++) {
    const water=!!(mask&1), lava=!!(mask&2), gas=!!(mask&4);
    const enabled=sign=>sign>0 ? water : lava;
    const {hazards,land,map}=start(seed,{water,lava,gas});
    assert.deepEqual(hazards.gas,gas?all.hazards.gas:[]);
    assert.deepEqual(hazards.springs,all.hazards.springs.filter(s=>enabled(s.sign)));
    assert.deepEqual(hazards.depth,all.hazards.depth.map(d=>enabled(d)?d:0));
    assert.deepEqual(map.ridge,land);
    for(const spring of all.hazards.springs) {
      const expected=enabled(spring.sign)?all.land:dry;
      for(let j=spring.center-19;j<=spring.center+19;j++) assert.equal(land[j],expected[j]);
    }
  }
}

for(const slides of [false,true]) {
  const {hazards}=start(581,{gas:false,water:false,lava:false,slides});
  explode(805,ground(805),125,35);
  const crater=game.land.slice();
  assert.equal(hazards.steps,slides?48:0);
  game.phase='settle';
  for(let i=0;i<100;i++) stepHazards(STEP);
  assert.equal(game.land.some((y,i)=>y!==crater[i]),slides);
  assert(!hazards.depth.some(Boolean));
}

// A buried spring still flows when landslides are disabled.
for(const water of [true,false]) {
  const {hazards}=start(0,{gas:false,slides:false,water,lava:!water});
  const [spring]=hazards.springs;
  explode(spring.center*CELL,spring.y,60,10);
  assert(spring.spent);
  const crater=game.land.slice(), depth=hazards.depth.slice();
  game.phase='settle';
  for(let i=0;i<100;i++) stepHazards(STEP);
  assert.deepEqual(game.land,crater);
  assert.notDeepEqual(hazards.depth,depth);
  assert(hazards.depth.every(d=>water?d>=0:d<=0));
}
console.log('Seeded landscapes, independent hazards and landslides passed.');
`,run);
