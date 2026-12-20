const vm=require('node:vm');
const assert=require('node:assert/strict');
const engine=require('../src/simulation/source.cjs');
const run=vm.createContext({structuredClone,assert,console});
vm.runInContext(engine,run);
vm.runInContext(`
game.cpu=false;
function start(extra={},builds=[]) {
  const rules=normalizeRules({wind:'off',gas:false,lava:false,slides:false,
    water:false,gear:false,materials:false,supplies:'off',...extra});
  resetGame(123,freshRoster(builds,rules),'',rules);
  game.land.fill(580);
  game.tanks.forEach((t,i)=>{t.x=[225,1200,1500][i];t.y=580;});
  return game.tanks;
}
function advanceTurns(n) {
  for(let i=0;i<n;i++) endTurn();
}
function finish() {
  for(let i=0;i<2200 && ['flight','settle'].includes(game.phase);i++) tick();
  assert(!['flight','settle'].includes(game.phase));
}
function landShot(weapon,x,owner=0) {
  impact({weapon,x,y:ground(x),owner});
}
function crate(kind,x,weapon=0) {
  const c={kind,x,y:support(x),weapon,airborne:false,at:game.time};
  game.supplies.push(c);
  return c;
}
function verifyReplay() {
  const live=JSON.stringify(game);
  // Replay stops at impact resolution, before any round income is awarded.
  const results=()=>JSON.stringify([game.stats,game.supplies,game.notices,game.wrecks,game.land,
    game.hazards,game.players.map(p=>p.ammo),
    game.tanks.map(t=>[t.x,t.y,t.health,t.shield,t.fuel])]);
  const expected=results();
  assert(beginReplay());
  finish();
  assert.equal(game.phase,'replayEnd');
  assert.equal(results(),expected);
  restoreMatch();
  assert.equal(JSON.stringify(game),live);
}

// A drop belongs to a resolved turn or volley, never a planning seat.
start();
advanceTurns(6);
assert.equal(game.supplies.length,0);
start({supplies:'standard'});
const firstDrop=JSON.stringify(game.supplies);
assert.equal(game.supplies.length,1);
assert(game.supplies[0].airborne);
for(let i=0;i<180;i++) tick();
const landed=game.supplies[0];
assert(!landed.airborne);
assert.equal(landed.y,support(landed.x));
start({supplies:'standard'});
assert.equal(JSON.stringify(game.supplies),firstDrop);
advanceTurns(2);
assert.equal(game.supplies.length,1);
endTurn();
assert.equal(game.supplies.length,2);
advanceTurns(6);
assert.equal(game.supplies.length,3);
start({supplies:'frequent',objective:'volley'});
for(let i=0;i<2;i++) {
  endTurn();
  assert.equal(game.supplies.length,1);
  endTurn();
  finish();
  assert.equal(game.supplies.length,i+1);
}

// Disabled fuel and unlimited or HE-only arsenals never generate useless drops.
for(const extra of [{ammunition:'unlimited'},{weapons:1}]) {
  start({supplies:'frequent',fuel:0,...extra});
  advanceTurns(4);
  assert.deepEqual(game.supplies.map(c=>c.kind),['repair','repair','repair']);
}
start({supplies:'frequent',weapons:1|(1<<9)});
advanceTurns(4);
assert.deepEqual(game.supplies.map(c=>c.kind).sort(),['ammo','fuel','repair']);
assert.equal(game.supplies.find(c=>c.kind==='ammo').weapon,9);

// Full tanks leave loot for others. A pickup mutates the owner's actual magazine.
let [pilot,rival]=start({stock:9});
crate('repair',pilot.x);
crate('ammo',pilot.x,9);
tick();
assert.equal(game.supplies.length,2);
pilot.health-=10;
pilot.ammo[9]--;
tick();
assert.equal(pilot.health,pilot.maxHealth);
assert.equal(game.players[0].ammo[9],9);
assert.equal(game.supplies.length,0);
const initialFuel=pilot.fuel;
crate('fuel',pilot.x);
crate('fuel',pilot.x);
tick();
assert.equal(pilot.fuel,initialFuel+120);
assert.equal(game.supplies.length,1);
assert.equal(game.stats[0].crates,3);
assert.equal(game.stats[0].combos,0);

// Shift, deny and retrieve a grounded crate. Replay a real Harpoon flight.
[pilot,rival]=start();
const loot=crate('repair',680);
landShot(15,600);
assert.equal(loot.x,905);
assert(loot.airborne);
for(let i=0;i<90;i++) tick();
assert(!loot.airborne);
landShot(0,loot.x);
assert.equal(game.supplies.length,0);
assert.deepEqual(game.notices.map(n=>n.label),['PUSHED','CRATE LOST']);
assert.equal(game.stats[0].combos,1);
[pilot,rival]=start();
pilot.health-=35;
Object.assign(pilot,{weapon:9,power:57,angle:31});
const shot=launch(pilot);
while(shot.y<ground(shot.x)) assert(!stepBallistic(shot));
crate('repair',shot.x);
fire();
finish();
assert.equal(pilot.health,pilot.maxHealth-10);
assert.equal(game.players[0].ammo[9],0);
assert.equal(game.stats[0].crates,1);
assert.equal(game.stats[0].combos,1);
assert.equal(game.supplies.length,0);
verifyReplay();

// Repeated freezing and shattering preserve the whole pool, including its
// shallow edges. A road beneath the water survives, as does dry frost.
start();
const x=760;
landShot(7,x);
landShot(12,x);
const depths=game.hazards.depth.slice();
const road=ground(x);
for(let i=0;i<2;i++) {
  landShot(10,x);
  assert(isIcy(x));
  assert.equal(game.hazards.depth[x/CELL],0);
  landShot(15,x);
  assert.deepEqual(game.hazards.depth,depths);
  assert.equal(ground(x),road);
  assert.equal(materialAt(x/CELL),'road');
  assert(isIcy(x+120));
}
assert.equal(game.stats[0].combos,2);

// A mine under ice ignores approaching tracks. Thawing restores its trigger.
[pilot,rival]=start();
landShot(16,x);
landShot(12,x);
landShot(10,x);
assert.equal(game.stats[0].combos,1);
endTurn();
Object.assign(rival,{x,y:support(x)});
tickTactics();
assert.equal(rival.health,rival.maxHealth);
assert.equal(game.hazards.mines.length,1);
landShot(11,x);
assert(!isIcy(x));
rival.y=support(x);
tickTactics();
assert.equal(game.hazards.mines.length,0);
assert.equal(rival.health,rival.maxHealth-41);
assert.equal(game.stats[0].damage,41);

// Water on top of frozen ground must not bypass the ice through a second
// discharge pass when trees or towers are present elsewhere in the field.
for(const reactions of [false,true]) {
  start({reactions});
  landShot(16,x);
  landShot(10,x);
  landShot(12,x);
  landShot(13,x-60);
  assert(isIcy(x));
  assert(!game.hazards.mines[0].spent);
}

// Arc can reach beyond its dry splash. A dry sill splits two pools.
[pilot,rival]=start();
rival.x=x+60;
landShot(12,x);
landShot(12,x+320);
landShot(16,x+320);
landShot(13,x-60);
assert.equal(rival.health,rival.maxHealth-34);
assert.equal(game.stats[0].combos,1);
assert.equal(game.notices.at(-1).label,'CONDUCTION');
assert(!game.hazards.mines[0].spent);
landShot(16,x+60);
landShot(13,x-60);
assert.equal(game.notices.at(-1).label,'CHAIN FUSE');
assert(game.hazards.mines[1].spent);
assert(!game.hazards.mines[0].spent);
tickTactics();
assert.equal(game.hazards.mines.length,1);
assert.equal(game.stats[0].kills,1);
assert.equal(game.stats[0].damage,rival.maxHealth);

// EMP and a Scout both count disarms without setting off the payload.
[pilot,rival]=start({},[{chassis:1}]);
landShot(16,pilot.x+80,1);
assert(driveTank(1,STEP));
assert.equal(game.stats[0].disarmed,1);
landShot(16,x,1);
landShot(10,x);
landShot(14,x);
assert.equal(game.hazards.mines.length,0);
assert.equal(game.stats[0].disarmed,2);
assert.equal(pilot.health,pilot.maxHealth);

// Multishot accuracy uses one trigger pull. Shield loss is distinct from HP.
[pilot,rival]=start({gear:true});
rival.x=400;
Object.assign(pilot,{weapon:3,power:60,angle:0});
fire();
assert.equal(game.shots.length,3);
for(let i=0;i<60 && game.shots.length;i++) tick();
assert.equal(game.shots.length,0);
assert.equal(game.stats[0].shots,1);
assert.equal(game.stats[0].hits,1);
assert.equal(game.stats[0].longest,rival.x-pilot.x);
assert.equal(game.stats[0].damage,3*21-15);
assert.equal(game.stats[1].absorbed,15);

// Replaying a winning shot preserves exact damage and never awards another KO.
[pilot,rival]=start();
Object.assign(pilot,{weapon:0,power:57,angle:31});
Object.assign(rival,{x:905,health:10});
fire();
finish();
assert.equal(game.phase,'round');
assert.equal(game.stats[0].longest,680);
assert.equal(game.stats[0].damage,10);
assert.equal(game.stats[0].kills,1);
assert.equal(game.stats[0].hazardKills,0);
verifyReplay();
nextRound(game.players);
assert.equal(game.stats[0].kills,1);
assert.equal(game.stats[0].shots,1);

// A simultaneous ice break far away must not steal Quake's landing KO.
[pilot,rival]=start({seats:3});
assert.deepEqual(game.stats[2],newStatistics());
rival.health=40;
landShot(12,x);
landShot(10,x);
landShot(2,rival.x,2);
assert.equal(rival.health,10);
landShot(15,x,0);
for(let i=0;i<120;i++) tick();
assert.equal(rival.health,0);
assert.equal(game.stats[2].damage,40);
assert.equal(game.stats[2].kills,1);
assert.equal(game.stats[2].hazardKills,1);
assert.equal(game.stats[0].damage,0);

// A gas pocket extends well beyond the initial shell radius. Credit the
// shooter who opened the pocket even when a different seat is active.
[pilot,rival]=start({seats:3});
rival.health=10;
const pocket={x:rival.x-20,y:rival.y,spent:false};
game.hazards.gas.push(pocket);
landShot(0,rival.x-125,2);
assert(pocket.spent);
assert.equal(rival.health,0);
assert.equal(game.stats[2].damage,10);
assert.equal(game.stats[2].hazardKills,1);
assert.equal(game.stats[0].kills,0);

// Only the burning tree reaches the tank. The gunner earns a Magma KO,
// while a lightning strike igniting the same tree stays neutral.
for(const weather of [false,true]) {
  [pilot,rival]=start({seats:3,weather:'current'});
  rival.health=8;
  placeTree(rival.x-50);
  if(weather) triggerForecast({kind:'storm',x:rival.x-104});
  else landShot(11,rival.x-132,2);
  assert.equal(rival.health,8);
  endTurn();
  assert.equal(rival.health,0);
  assert.equal(game.labels.at(-1).cause,'fire');
  assert.equal(game.stats[2].damage,weather?0:8);
  assert.equal(game.stats[2].hazardKills,weather?0:1);
  assert.equal(game.stats[0].kills,0);
}

// A near miss primes the scaffold without hitting its occupant. Natural
// subsidence can also bring it down without crediting the active player.
for(const natural of [false,true]) {
  [pilot,rival]=start({seats:3,weather:'current'});
  assert(placeTower(x));
  Object.assign(rival,{x,y:support(x),health:4});
  if(natural) game.land[x/CELL]+=20;
  else landShot(0,x-124,2);
  assert.equal(rival.health,4);
  game.phase='settle';
  game.delay=.6;
  finish();
  assert.equal(rival.health,0);
  assert.equal(game.labels.at(-1).cause,'collapse');
  assert.equal(game.stats[2].damage,natural?0:4);
  assert.equal(game.stats[2].hazardKills,natural?0:1);
  assert.equal(game.stats[0].kills,0);
}

// An unrelated fall and friendly fire grant neither damage nor kill credit.
[pilot,rival]=start({teams:'sides',seats:3});
rival.health=1;
rival.y-=150;
dealDamage(game.tanks[2],100,'',0);
for(let i=0;i<120;i++) tick();
assert.equal(rival.health,0);
assert.deepEqual(game.stats[0],newStatistics());
console.log('Supply cadence and collection, tactical combos, damage, KOs and replay fidelity passed.');
`,run);
