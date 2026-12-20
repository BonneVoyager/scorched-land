const assert=require('node:assert/strict');
const vm=require('node:vm');
const source=require('../src/simulation/source.cjs');

vm.runInNewContext(source+`
game.cpu=false;
function start(settings={}) {
  resetGame(123,undefined,'',{mode:'sandbox',wind:'off',gear:false,gas:false,
    slides:false,lava:false,water:false,...settings});
}
function finish() {
  for(let i=0;i<2000 && ['settle','flight'].includes(game.phase);i++) tick();
  assert(!['settle','flight'].includes(game.phase));
}
function flat(stamps=[]) {
  const battlefield=encodeBattlefield({world:'desert',seed:123,ridge:Array(W/CELL).fill(580),stamps});
  start({battlefield});
}
start();
assert.equal(game.environment,null);

// A forecast counts completed launch cycles. Aim time, the firing seat,
// and locking another plan in a simultaneous volley cannot advance it.
start({objective:'volley',weather:'current',forecastInterval:2});
const e=game.environment, first=e.flow;
assert(first);
for(let i=0;i<1000;i++) tick();
assert.equal(e.forecast.remaining,2);
for(let i=0;i<4;i++) {
  current().power=34;
  fire();
  if(i%2===0) assert.equal(game.phase,'aim');
  else {
    assert.equal(game.shots.length,2);
    assert(game.shots.every(s=>s.current===first));
    finish();
  }
  assert.equal(e.cycle,Math.floor((i+1)/2));
}
assert.equal(Math.sign(e.flow),-Math.sign(first));

// A deliberately low trajectory travels below the current. Anchor removes
// the high-altitude drift as well as ordinary wind from the next launch.
const shell=launch(current(),20,40),base={...shell,y:512,vx:0,vy:0};
stepBallistic(base);
assert.equal(base.vx,0);
base.y=200;
stepBallistic(base);
assert.equal(Math.sign(base.vx),Math.sign(e.flow));
current().anchored=true;
assert.equal(launch(current()).current,0);

start({weather:'dynamic',forecastInterval:1,hull:200});
const phases=new Set();
for(let i=0;i<3;i++) {
  phases.add(game.environment.forecast.kind);
  endTurn();
  finish();
}
assert.deepEqual([...phases].sort(),['current','eruption','storm']);

// Lightning conducts to every tank in the pool and stops at the dry sill.
// Environmental damage affects both sides, regardless of friendly fire.
start({weather:'storm',forecastInterval:1,seats:4,teams:'sides',friendlyFire:false});
game.land.fill(580);
game.hazards.depth.fill(10,110,280);
game.hazards.depth[230]=0;
game.tanks.forEach((t,i)=>Object.assign(t,{y:580,x:[480,640,820,1030][i]}));
game.environment.forecast.x=650;
endTurn();
assert.deepEqual(Array.from(game.tanks,t=>t.health),[58,58,58,80]);
assert.equal(game.phase,'settle');
finish();
assert.equal(game.environment.cycle,1);

// A timed pass still releases the predicted eruption, then waits for
// debris, landing damage and fluid flow before handing control over.
start({weather:'eruption',turnSeconds:1,forecastInterval:1});
game.environment.forecast.x=800;
game.land.fill(580);
for(const t of game.tanks) t.y=580;
for(let i=0;i<TICK_RATE;i++) tick();
assert.equal(game.phase,'settle');
finish();
assert.equal(game.turn,1);
assert(ground(800)>580);
assert(game.hazards.depth.some(n=>n<0));
assert.equal(game.hazards.steps,0);

// A conductive platform overloads, bridges the gap to a tank outside
// the ordinary Arc radius and drops the tank riding its deck.
flat([{kind:'tower',x:800}]);
const tower=game.environment.towers[0];
assert(ground(800)<580);
Object.assign(game.tanks[0],{x:800,y:tower.top});
Object.assign(game.tanks[1],{x:936,y:580});
impact({x:800,y:tower.top,weapon:13,owner:0});
assert.equal(game.tanks[1].health,62);
assert(tower.fuse!==null);
game.phase='settle';
game.delay=1.22;
finish();
assert(tower.fallen!==null);
assert(ground(800)>=580);
assert(game.tanks[0].y>=580);

// A blast sets a grove alight. Fire spreads through a second grove,
// triggers a nearby mine and reaches the platform on the far side.
flat([{kind:'tree',x:500},{kind:'tree',x:636},{kind:'tower',x:772}]);
const grove=game.environment.trees;
assert.equal(grove.length,6);
impact({x:688,y:580,weapon:16,owner:0});
explode(448,580,22,0);
assert.equal(grove[0].lit,0);
assert.equal(grove[5].lit,null);
game.phase='settle';
game.delay=1.22;
finish();
assert(grove[5].lit!==null);
assert(!game.hazards.mines.length);
assert(game.environment.towers[0].fallen!==null);

for(const weapon of [10,12]) {
  flat([{kind:'tree',x:600}]);
  heatSource(600,580,60);
  assert(game.environment.trees.every(t=>t.lit===0));
  impact({x:600,y:580,weapon,owner:0});
  assert(game.environment.trees.every(t=>t.spent));
}

// No outside time or random stream changes a replayed event.
for(const world of Object.keys(WORLD_NAMES)) for(const weather of ['current','storm','eruption']) {
  start({world,weather,forecastInterval:1,reactions:true});
  current().power=60;
  fire();
  finish();
  const summary=()=>JSON.stringify([game.land,game.hazards,game.tanks.map(t=>[t.x,t.y,t.health]),game.environment.strike]);
  const after=summary();
  assert(beginReplay());
  finish();
  assert.equal(summary(),after,world+' '+weather);
  restoreMatch();
  assert.equal(summary(),after);
}
console.log('Forecast timing, currents, lightning, eruption, fire spread, collapse chains and weather replays passed.');
`,{structuredClone,console,assert});
