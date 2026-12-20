const vm=require('node:vm');
const assert=require('node:assert/strict');
const engine=require('../src/simulation/source.cjs');
const run=vm.createContext({structuredClone,assert,console});
vm.runInContext(engine,run);
vm.runInContext(`
game.cpu=false;
function start(settings={},builds=[]) {
  const rules=normalizeRules({wind:'off',gas:false,water:false,lava:false,slides:false,
    materials:false,...settings});
  resetGame(0,freshRoster(builds,rules),'',rules);
  game.land.fill(580);
  for(const t of game.tanks) { t.y=580; t.shield=0; }
  if(game.tanks.length===2) game.tanks[1].x=905;
  return game.tanks;
}
function until(done) {
  for(let i=0;i<2400 && !done();i++) tick();
  assert(done(),'shot or landing failed to resolve');
}
function shoot(weapon,power=54,angle=31) {
  Object.assign(current(),{weapon,power,angle});
  fire();
  assert.equal(game.phase,'flight');
}
function finish() {
  until(()=>!['flight','settle'].includes(game.phase));
  assert(!game.tanks.some(t=>t.slide || t.fall));
}
function replay() {
  const state=()=>JSON.stringify([game.land,game.tanks,game.wave,game.hazards]);
  const expected=state();
  assert(beginReplay());
  finish();
  assert.equal(game.phase,'replayEnd');
  assert.equal(state(),expected);
  restoreMatch();
}

for(const walls of ['open','bounce','solid','wrap']) {
  start({walls});
  for(const dir of [-1,1]) {
    const p={...launch(current()),x:dir>0?W-1:1,y:150,vx:dir*600,vy:0};
    const event=stepBallistic(p);
    if(walls==='open') assert.equal(event,'exit');
    else if(walls==='solid') assert.equal(event,'impact');
    else {
      assert(!event);
      assert.equal(Math.sign(p.vx),walls==='bounce'?-dir:dir);
      assert.equal(p.x>W/2,walls==='bounce'?dir>0:dir<0);
    }
  }
}
for(const ceiling of ['open','bounce','solid']) {
  start({ceiling});
  const p={...launch(current()),y:1,vy:-600};
  const event=stepBallistic(p);
  if(ceiling==='solid') assert(event==='impact' && p.y===0);
  if(ceiling==='open') assert(!event && p.y<0);
  if(ceiling==='bounce') assert(!event && p.y>0 && p.vy>0);
}
// A live shell and a prediction agree through the side wrap and ceiling bounce.
start({walls:'wrap',ceiling:'bounce',drag:75});
current().x=1560;
shoot(0,100,60);
const preview={...game.shots[0]};
const vx=preview.vx;
let wrapped=false,bounced=false;
while(game.phase==='flight' && game.clock<2000) {
  const {x,vy}=preview;
  stepBallistic(preview);
  wrapped ||= preview.x<x;
  bounced ||= vy<0 && preview.vy>0 && preview.y<12;
  tick();
  if(game.shots.length) assert.deepEqual(game.shots[0],preview);
}
assert(wrapped && bounced && preview.vx<vx);
finish();
// A projectile trapped in a looping arena still has a finite lifetime.
const trapped={...launch(current()),vx:600,vy:0,y:100};
let expired=false;
for(let i=0;i<20*TICK_RATE;i++) {
  trapped.y=100;
  trapped.vy=0;
  if(stepBallistic(trapped)==='exit') { expired=true; break; }
}
assert(expired);

// A harmless ledge leaves the chute packed. One dangerous landing consumes it.
const [pilot]=start({},[{gear:3}]);
game.land.fill(600,0,100);
tick(); until(()=>!pilot.fall);
assert(pilot.chute);
game.land.fill(700,0,100);
tick();
assert(pilot.chuteOpen && !pilot.chute);
for(let i=0;i<60;i++) tick();
assert(pilot.fall && pilot.y<700);
until(()=>!pilot.fall);
assert(!pilot.chuteOpen && pilot.health===80);
game.land.fill(780,0,100);
tick(); until(()=>!pilot.fall);
assert(pilot.health<80);

for(const [gear,kind] of [[4,'reflect'],[5,'deflect']]) {
  const [shooter,target]=start({},[{}, {gear}]);
  shoot(0,57);
  until(()=>target.guardKind===kind);
  const p=game.shots[0];
  assert(!target[kind] && p.vy<0);
  if(gear===4) assert(p.returned && p.vx<0 && p.owner===target.seat);
  finish();
  assert.equal(target.health,80);
  assert.equal(shooter.health,gear===4?35:80);
  replay();
}

// A roller lands uphill and maintains contact until it reaches the hull.
const [,downhill]=start();
for(let i=170;i<game.land.length;i++) game.land[i]+=Math.min(150,i-170);
downhill.y=support(downhill.x);
shoot(8,43);
until(()=>game.shots[0]?.rolling);
const first=game.shots[0].y;
for(let i=0;i<30;i++) tick();
assert(game.shots[0].rolling && game.shots[0].y>first);
finish();
assert.equal(downhill.health,43);
replay();

const [,hooked]=start();
shoot(9);
finish();
assert(hooked.x<805 && hooked.pullAt>0 && hooked.pullFrom===225);
replay();
function push(ice) {
  const [,t]=start();
  if(ice) buildSurface(t.x+100,500,10);
  for(const tank of game.tanks) tank.y=support(tank.x);
  const land=game.land.slice(), x=t.x;
  shoot(15,48);
  finish();
  assert.deepEqual(game.land,land);
  assert(game.wave && t.health>=74 && t.x>x);
  replay();
  return t.x-x;
}
assert(push(true)>push(false)*1.5);

let previous=904;
for(const knockback of [0,50,100,200]) {
  const [,t]=start({knockback});
  shoot(0);
  finish();
  if(!knockback) assert.equal(t.x,905);
  assert(t.x>previous);
  previous=t.x;
}

// A third seat blocks driving. Allied hulls ignore splash and impulse, but
// enemy mines keep the owner's team, even when fired on another seat's turn.
const tanks=start({seats:8,teams:'sides',friendlyFire:false,knockback:100});
const ally=tanks[2];
ally.x=current().x+115;
assert(!driveTank(1,STEP));
const incoming={...launch(current()),x:ally.x,y:ally.y-24,age:.5};
assert(!hitTank(incoming));
explode(ally.x-25,ally.y-24,60,10);
assert(ally.health===80 && !ally.slide);
explode(ally.x-25,ally.y-24,60,10,null,'',7);
assert(ally.health<80 && ally.slide>0);
assert.equal(game.labels.at(-1).owner,7);
console.log('Boundaries, drag, gear, control weapons, knockback, teams and replays passed.');
`,run);
