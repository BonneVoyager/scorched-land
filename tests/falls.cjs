const vm=require('node:vm');
const assert=require('node:assert/strict');

const engine=require('../src/simulation/source.cjs');
const run=vm.createContext({structuredClone,assert,console});
vm.runInContext(engine,run);
vm.runInContext(`
game.cpu=false;
function start(settings={},build={}) {
  const rules=normalizeRules({gear:false,gas:false,water:false,lava:false,slides:false,...settings});
  resetGame(0,freshRoster([build],rules),'',rules);
  return current();
}
function until(done) {
  for(let i=0;i<1200 && !done();i++) tick();
  assert(done(),'no landing or turn change within 10 seconds');
}
function drop(distance,settings,build) {
  const t=start(settings,build);
  game.land.fill(t.y+distance,0,100);
  tick();
  assert(t.fall>0);
  until(()=>!t.fall);
  assert.equal(t.y,support(t.x));
  const hp=t.health, elapsed=game.clock;
  for(let i=0;i<10;i++) tick();
  assert.equal(t.health,hp,'no repeated damage on level ground');
  return {hp,elapsed,shield:t.shield};
}
assert.equal(drop(39).hp,80);
assert.equal(drop(40).hp,79);
const low=drop(100,{gravity:60}), normal=drop(100), high=drop(100,{gravity:140});
assert.equal(normal.hp,64);
assert(low.hp>normal.hp && normal.hp>high.hp);
assert(low.elapsed>normal.elapsed && normal.elapsed>high.elapsed);
assert.equal(drop(100,{fallDamage:false}).hp,80);
assert.deepEqual(drop(100,{gear:true}),{hp:79,elapsed:normal.elapsed,shield:0});
assert.equal(drop(100,{gear:true},{gear:1}).hp,67);

// A tank drives past the end of a shelf, then loses traction until it lands.
const driver=start();
const shelf=driver.y;
game.land.fill(shelf,0,100);
game.land.fill(shelf+100,57,100);
assert(applyInput(0,{type:'drive',dir:1}));
until(()=>driver.fall>0);
const {x,fuel}=driver;
assert(driver.y>shelf && driver.y<shelf+100);
for(let i=0;i<15;i++) tick();
assert.equal(driver.x,x);
assert.equal(driver.fuel,fuel);
assert(applyInput(0,{type:'drive',dir:0}));
until(()=>!driver.fall);
assert.equal(driver.health,64);
assert.equal(game.labels.at(-1).cause,'fall');
assert.equal(game.turn,0);

// The clock must not pass control to the other player in midair.
const timed=start({turnSeconds:1});
for(let i=0;i<TICK_RATE-2;i++) tick();
game.land.fill(timed.y+100,0,100);
tick(); tick();
assert.equal(game.phase,'settle');
assert(!applyInput(0,{type:'press'}));
until(()=>game.active===1);
assert.equal(timed.health,64);
assert.equal(remainingTicks(),TICK_RATE);

// Lethal fall while holding a charge ends the match without a ghost shot.
const falling=start({wins:1});
falling.health=5;
game.land.fill(falling.y+100,0,100);
assert(applyInput(0,{type:'press'}));
until(()=>game.phase==='over');
assert.equal(game.charge,null);
assert.equal(game.shots.length,0);
assert.equal(game.score[1],1);
assert.equal(falling.health,0);

// A real crater, independent blast and landing events, deterministic replay.
resetGame(0);
const victim=game.tanks[1];
current().power=70;
current().weapon=2;
fire();
until(()=>game.turn===1);
assert.equal(victim.health,52); // 30 blast - 15 shield + 13 landing
const live=JSON.stringify(game);
assert(beginReplay());
until(()=>game.phase==='replayEnd');
assert.equal(game.tanks[1].health,52);
restoreMatch();
assert.equal(JSON.stringify(game),live);

// A CPU must fire with only the power accrued by a very short deadline.
game.cpu=true;
start({starter:'second',chargeMs:4000,turnSeconds:1,wind:'steady',steadyWind:20});
for(let i=0;i<TICK_RATE-1;i++) tick();
assert.equal(game.phase,'aim');
tick();
assert.equal(game.phase,'flight');
assert.equal(current().lastPower,chargePower(TICK_RATE-Math.round(.15*TICK_RATE)));
console.log('Landing damage, ledges, lethal drops, replay and short turn clocks passed.');
`,run);
