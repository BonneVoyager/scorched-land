const vm=require('node:vm');
const assert=require('node:assert/strict');
const engine=require('../src/simulation/source.cjs');
const run=vm.createContext({structuredClone,assert,console});
vm.runInContext(engine,run);
vm.runInContext(`
game.cpu=false;
function start(extra={}) {
  const rules=normalizeRules({seats:3,gas:false,lava:false,water:false,wind:'off',
    slides:false,supplies:'off',gear:false,materials:false,...extra});
  resetGame(123,freshRoster([],rules),'',rules);
  game.land.fill(580);
  game.tanks.forEach((t,i)=>{t.x=[250,810,560][i];t.y=580;});
  return game.tanks;
}
function destroy(t) {
  dealDamage(t,t.maxHealth);
  dealDamage(t,1);
}
function shoot(p) {
  game.shots=[p];
  for(let i=0;i<80 && game.shots.length;i++) advance(game.shots.shift(),STEP);
  assert.equal(game.shots.length,0);
}
function finish() {
  for(let i=0;i<1500 && ['flight','settle'].includes(game.phase);i++) tick();
  assert(!['flight','settle'].includes(game.phase));
}

// Targets outlive the blast. Repeated predictions never consume the cover.
let [pilot,rival,ally]=start();
destroy(ally);
assert.equal(game.wrecks.length,1);
assert.equal(game.wrecks[0].burning,true);
const low={...launch(pilot),x:513,y:556,vx:800,vy:0,age:.4};
const before=JSON.stringify(game);
assert.equal(stepBallistic({...low}),'impact');
assert.equal(stepBallistic({...low,y:520}),undefined);
assert.equal(JSON.stringify(game),before);
shoot(low);
assert.equal(game.wrecks.length,0);
assert.equal(rival.health,rival.maxHealth);

// Wrecks catch rolling bombs and can be crushed by a driver.
[pilot,rival,ally]=start();
destroy(ally);
shoot({...launch(pilot),x:510,y:576,vx:240,vy:0,age:1,weapon:8,rolling:true,rollUntil:3});
assert.equal(game.wrecks.length,0);
[pilot,rival,ally]=start();
destroy(ally);
pilot.x=456;
assert(applyInput(0,{type:'drive',dir:1}));
for(let i=0;i<30;i++) tick();
assert.equal(game.wrecks.length,0);
assert.equal(pilot.health,pilot.maxHealth);

// A buried detonation can undermine a wreck. Flooding quenches the fire.
[pilot,rival,ally]=start();
destroy(ally);
explode(560,580,80,0);
tick();
assert(game.wrecks[0].fall>0 && game.wrecks[0].y>580);
for(let i=0;i<120;i++) tick();
const wreck=game.wrecks[0];
assert.equal(wreck.y,support(wreck.x));
game.hazards.depth[Math.floor(wreck.x/CELL)]=48;
tick();
assert.equal(wreck.burning,false);

// A repeated shot creates the same cover, without spending extra ammo.
[pilot,rival,ally]=start();
ally.x=905;rival.x=1400;pilot.x=225;
ally.health=1;
Object.assign(pilot,{weapon:0,power:57,angle:31});
fire();
finish();
assert.equal(game.wrecks.length,1);
const expected=JSON.stringify([game.wrecks,game.land,game.players]);
assert(beginReplay());
finish();
assert.equal(JSON.stringify([game.wrecks,game.land,game.players]),expected);
restoreMatch();

// An arriving reinforcement must not overlap a previous occupant.
start({objective:'survival'});
const enemy=game.tanks[1];
game.objective.home=enemy.x;
destroy(enemy);
assert.equal(game.wrecks.length,1);
endTurn();
assert(enemy.health && game.objective.wave===2);
assert.equal(game.wrecks.length,0);

// No wreck survives a new round. Switching cover off still gives debris.
destroy(enemy);
assert.equal(game.wrecks.length,1);
startRound(124);
assert.equal(game.wrecks.length,0);
[pilot,rival,ally]=start({wrecks:false});
const events=[];
emit=type=>events.push(type);
destroy(ally);
assert.equal(events.filter(type=>type==='wreck').length,1);
assert.equal(game.wrecks.length,0);
console.log('Wreck impacts, drive-through, flooding, gravity, reinforcements, replays and optional cover passed.');
`,run);
