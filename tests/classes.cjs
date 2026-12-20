const assert=require('node:assert/strict');
const {runInNewContext}=require('node:vm');
const source=require('../src/simulation/source.cjs');

runInNewContext(source+`
game.cpu=false;
function flat(chassis,extra={}) {
  const rules=normalizeRules({wind:'off',gear:false,gas:false,water:false,lava:false,slides:false,...extra});
  resetGame(0,freshRoster([{chassis}],rules),'',rules);
  game.land.fill(580);
  for(const t of game.tanks) t.y=580;
  return current();
}
function travel(steps) {
  for(let i=0;i<steps;i++) {
    assert(driveTank(1,STEP));
    tick();
  }
}
function nextOwnTurn() {
  endTurn();
  endTurn();
  assert.equal(game.active,0);
}
function shoot() {
  Object.assign(current(),{angle:52,power:49,weapon:0});
  fire();
  for(let i=0;i<2000 && game.active===0;i++) tick();
  assert.equal(game.active,1);
  assert.equal(game.phase,'aim');
}
const medium=flat(0);
medium.health=68;
travel(68);
assert.equal(medium.health,68);
travel(1);
assert.equal(medium.health,76);
travel(70);
assert.equal(medium.health,76);
nextOwnTurn();
travel(69);
assert.equal(medium.health,medium.maxHealth);
nextOwnTurn();
medium.health=40;
tacticalImpact({weapon:14,x:medium.x,y:medium.y,owner:1});
assert(medium.disabled);
travel(69);
assert.equal(medium.health,40);

for(const classPowers of [true,false]) {
  const scout=flat(1,{classPowers});
  const first=scout.x, fuel=scout.fuel;
  game.hazards.depth.fill(14);
  tacticalImpact({weapon:16,x:first+120,y:scout.y,owner:1});
  nextOwnTurn();
  travel(20);
  assert.equal(game.hazards.mines.length,Number(!classPowers));
  assert(Math.abs((fuel-scout.fuel)-(scout.x-first)*(classPowers?1:2))<.001);
  assert.equal(scout.health,scout.maxHealth);
}

const siege=flat(2);
const push=()=>explode(siege.x-25,siege.y-24,100,6,siege,'shockwave',1);
push();
assert.equal(siege.health,94);
assert(!siege.slide);
travel(1);
shoot();
assert(siege.unbraced);
endTurn();
shoot();
assert(!siege.unbraced);
assert(beginReplay());
for(let i=0;i<2000 && game.phase!=='replayEnd';i++) tick();
assert.equal(game.phase,'replayEnd');
assert(!game.tanks[0].unbraced);
restoreMatch();
push();
assert(!siege.slide);
tacticalImpact({weapon:14,x:siege.x,y:siege.y,owner:1});
push();
assert(siege.slide>0);

const normal=flat(0,{classPowers:false});
normal.health=42;
travel(80);
assert.equal(normal.health,42);
const heavy=flat(2,{classPowers:false});
explode(heavy.x+12,heavy.y,100,6,heavy,'shockwave',1);
assert(heavy.slide<0);

// Choose a different payload while the target can resist a Harpoon.
const hunter=flat(0), target=game.tanks[1];
hunter.ammo[3]=0;
target.chassis=2;
const pick=()=>botWeapon(hunter,target,'hunter',0,()=>0);
assert.equal(pick(),8);
target.unbraced=true;
assert.equal(pick(),9);
target.boss=true;
// Save the one-barrage jam until overdrive and finish with an accurate HE.
target.maxHealth=target.health=236;
assert.equal(pick(),9);
target.health=118;
assert.equal(pick(),14);
target.disabled=true;
assert.equal(pick(),9);
target.disabled=false;
target.health=45;
assert.equal(pick(),0);
hunter.boss=true;
assert.notEqual(botWeapon(hunter,target,'gambler',0,()=>.999),17);

// Restock spent shells before duplicates and never spend on unavailable stock.
flat(0,{credits:100});
const shopper=game.players[1];
shopper.ammo[2]=0;
cpuShop(1);
assert.equal(shopper.ammo[2],1);
for(const i of [6,7,10,12,14,17]) assert.equal(shopper.ammo[i],1);
assert(shopper.credits>=0);
flat(0,{credits:100,weapons:1|(1<<17)});
cpuShop(1);
assert.equal(game.players[1].credits,100);
console.log('Chassis movement, disarming, bracing, EMP, replay and CPU restocking passed.');
`,{structuredClone,console,assert},{filename:__filename});
