const vm=require('node:vm');
const assert=require('node:assert/strict');
const engine=require('../src/simulation/source.cjs');
const run=vm.createContext({structuredClone,assert,console});
vm.runInContext(engine,run);
vm.runInContext(`
game.cpu=false;
function start(world,settings={},seed=123) {
  resetGame(seed,undefined,'',{world,...settings});
  return game.hazards;
}
function until(done) {
  for(let i=0;i<2400 && !done();i++) tick();
  assert(done(),'turn failed to resolve');
}
function shoot(angle,power,weapon=0) {
  Object.assign(current(),{angle,power,weapon});
  fire();
  assert.equal(game.phase,'flight');
  until(()=>game.phase==='aim');
}
function replay() {
  // Live control can switch to HE for the next turn if a special ran out.
  const state=()=>JSON.stringify([game.tanks.map(({weapon,...t})=>t),game.land,game.scars,game.hazards]);
  const live=JSON.stringify(game), result=state();
  assert(beginReplay());
  until(()=>game.phase==='replayEnd');
  assert.equal(state(),result);
  restoreMatch();
  assert.equal(JSON.stringify(game),live);
}

for(const world of ['moon','ocean','jungle','bell']) {
  for(const seed of [0,123,999999]) {
    const hazards=start(world,{},seed);
    assert(game.map.seed && game.map.world===world);
    assert.deepEqual(game.map.ridge,game.land);
    assert.equal(hazards.gas.length,0);
    assert.equal(hazards.springs.length,0);
    assert.equal(hazards.depth.some(Boolean),world==='jungle');
    assert.equal(hazards.vents.length,world==='ocean'?2:0);
    assert.equal(!!hazards.bell,world==='bell');
    const first=JSON.stringify([game.map,hazards,game.wind]);
    start(world,{},seed);
    assert.equal(JSON.stringify([game.map,game.hazards,game.wind]),first);
  }
}
start('moon');
assert.equal(game.wind,0);
assert.equal(gravity(),300);
// Optional pockets must fit below the entire rim, including at the base
// of the steepest terraces, and stay clear of the solid bell.
for(const world of ['jungle','moon','ocean','bell']) {
  for(const terrain of ['random','peaks','mesa','canyon','dunes','classic']) {
    for(const seed of [1,54,123]) {
      const {gas}=start(world,{gas:true,water:true,lava:true,terrain,relief:150},seed);
      assert.equal(gas.length,4);
      for(const {x,y} of gas) {
        for(let i=x/CELL-7;i<=x/CELL+7;i++) {
          assert(!bellColumn(i) && y-game.land[i]>=36);
        }
      }
    }
  }
}
start('moon',{gravity:110,wind:'steady',steadyWind:-6,gas:true,lava:true,water:true});
assert.equal(game.wind,-6);
assert.equal(gravity(),550);
assert.equal(game.hazards.gas.length,4);
assert.equal(game.hazards.springs.length,2);

// Monsoon Steps has no hidden spring to mint new water after a breach.
const dry=start('jungle',{water:false});
assert(!dry.depth.some(Boolean) && !dry.reservoirs.length);
const masonry=game.land;
const wet=start('jungle',{wind:'off'});
assert.deepEqual(game.land,masonry);
assert.equal(wet.reservoirs.length,2);
const volume=(a,b)=>wet.depth.slice(a,b).reduce((sum,d)=>sum+d,0);
const water=volume(),basin=volume(132,278);
assert(basin>0);
for(const [i,pool] of wet.reservoirs.entries()) {
  assert(pool.surface>game.tanks[i].y && ground(pool.lip)<pool.surface);
  assert.equal(hazardDrag(pool.x,ground(pool.x)),2);
  assert.equal(hazardDrag(game.tanks[i].x,game.tanks[i].y),1);
}
shoot(30,20);
assert(wet.reservoirs[0].broken && !wet.reservoirs[1].broken);
assert(volume(132,278)>basin);
assert.equal(volume(),water);
replay();
shoot(30,20);
assert.equal(volume(),water);

// Live physics and the rendering helper take identical steps through both
// Whalefall plumes. Only the shot that rides the lift reaches the far tank.
const calm={wind:'off'};
start('ocean',{...calm,plumes:false});
assert.equal(game.hazards.vents.length,0);
shoot(25,65);
assert.equal(game.tanks[1].health,80);
const sea=start('ocean',calm);
assert.equal(hazardDrag(current().x,current().y),1);
Object.assign(current(),{angle:25,power:65});
const preview=launch(current());
fire();
const entered=new Set();
while(game.phase==='flight') {
  for(const v of sea.vents) {
    if(preview.x>=v.left && preview.x<v.right && preview.y>=v.top && preview.y<v.bottom) entered.add(v);
  }
  stepBallistic(preview);
  tick();
  if(game.shots.length) assert.deepEqual(game.shots[0],preview);
}
until(()=>game.phase==='aim');
assert.equal(entered.size,2);
assert(game.tanks[1].health<80);
replay();
const [vent,other]=start('ocean',calm).vents;
function verticalStep(x,y) {
  const p={x,y,vx:600,vy:0,age:0,ax:0};
  stepBallistic(p);
  return p.vy;
}
assert(verticalStep(vent.left,vent.top)<0);
assert.equal(verticalStep(vent.left-1,vent.top),gravity()*STEP);
assert.equal(verticalStep(vent.x,vent.top-1),gravity()*STEP);
shoot(10,35);
assert(!vent.active && vent.brokenAt>0 && other.active);
assert.equal(verticalStep(vent.x,vent.top),gravity()*STEP);
replay();

// A planned shot that depends on a working thermal current.
game.cpu=true;
start('ocean',{...calm,starter:'second'},5);
const planned=game.plan;
until(()=>game.turn===1);
assert(game.tanks[0].health<80);
game.cpu=false;
start('ocean',{...calm,starter:'second',plumes:false},5);
shoot(planned.angle,planned.power);
assert.equal(game.tanks[0].health,80);

// Splash damage and slides cannot erode or ring the bell.
const protectedBell=start('bell',{slides:true}).bell;
const {left,right}=game.map.bell;
const bronze=()=>game.land.slice(left/CELL,right/CELL+1);
const initial=bronze();
explode(left-32,ground(left-32),150,30);
game.phase='settle';
game.delay=1.22;
until(()=>game.phase==='aim');
assert.equal(protectedBell.hits,0);
assert.deepEqual(bronze(),initial);
const quiet=start('bell',{...calm,resonance:false});
shoot(20,50);
assert.equal(quiet.bell,null);
assert.deepEqual(bronze(),initial);

// Salvo counts once. Rust has a turn to escape the marked shelf before
// ringing the bell again. The collapse uses ordinary landing damage.
for(const fallDamage of [true,false]) {
  const bell=start('bell',{...calm,fallDamage}).bell;
  let rings=0;
  emit=(name,sound)=>{if(name==='sound' && sound==='bell') rings++;};
  const y=current().y;
  shoot(20,50,3);
  assert.equal(rings,1);
  assert.equal(bell.hits,1);
  assert.equal(game.tanks[0].y,y);
  assert(applyInput(1,{type:'drive',dir:1}));
  for(let i=0;i<140;i++) tick();
  assert(applyInput(1,{type:'drive',dir:0}));
  assert(current().x>bell.shelves[1].right);
  shoot(20,50,3);
  assert.equal(rings,2);
  assert.equal(bell.hits,2);
  assert.equal(game.tanks[0].y,y+116);
  assert.equal(game.tanks[0].health,fallDamage?75:80);
  assert.equal(game.tanks[1].health,80);
  assert.deepEqual(bronze(),initial);
  replay();
  shoot(20,50);
  assert.equal(bell.hits,2);
  assert.equal(game.tanks[0].y,y+116);
}
console.log('Seeded worlds, finite spillways, plume physics, CPU, bell collapse and replays passed.');
`,run,{filename:__filename,lineOffset:8});
