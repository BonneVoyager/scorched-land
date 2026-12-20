const assert=require('node:assert/strict');
const vm=require('node:vm');
const src=require('../src/simulation/source.cjs');
vm.runInNewContext(src+`
game.cpu=false;
function start(extra={},seed=0) {
  resetGame(seed,undefined,'',{wind:'off',gear:false,gas:false,water:false,lava:false,slides:false,...extra});
}
function plain(rules) {
  start(rules);
  game.land.fill(580);
  for(const t of game.tanks) t.y=580;
}
function landAt(weapon,x,owner=0) {
  impact({x,y:ground(x),weapon,owner});
}
function settle() {
  game.phase='settle';
  for(let i=0;i<120;i++) {
    stepHazards(STEP);
    for(const t of game.tanks) settleTank(t,STEP);
  }
  game.phase='aim';
}
function finish() {
  for(let n=0;n<2000 && ['flight','settle'].includes(game.phase);n++) tick();
  assert(!['flight','settle'].includes(game.phase));
}
function play(i,power=49,angle=31) {
  Object.assign(current(),{weapon:i,power,angle});
  fire();
  assert.equal(game.phase,'flight');
  finish();
}
const digest=()=>JSON.stringify([game.land,game.scars,game.hazards,
  game.tanks.map(({weapon,...t})=>t),game.labels,game.players]);
assert.equal(weapons.length,18);
assert.equal(ALL_WEAPONS,(1<<weapons.length)-1);
for(const [i,w] of weapons.entries()) {
  plain();
  play(i);
  if(i>=6 && ![8,9,15].includes(i)) assert.equal(game.hazards.pulse.index,i,w.name);
  const state=digest(), live=JSON.stringify(game);
  assert(beginReplay());
  finish();
  assert.equal(game.phase,'replayEnd');
  assert.equal(digest(),state,'changed replay of '+w.name);
  restoreMatch();
  assert.equal(JSON.stringify(game),live);
}

// A utility shot hitting a solid roof or wall must not place its payload
// on the ground below, teleport the shooter, or zap a distant pool.
for(const i of [6,7,10,11,12,13,16,17]) {
  for(const ceiling of [true,false]) {
    plain({ceiling:'solid',walls:'solid'});
    const h=game.hazards;
    h.depth.fill(24);
    const p={...launch(current()),weapon:i,x:ceiling?800:2,y:ceiling?2:210,vx:-500,vy:-600};
    advance(p,STEP);
    assert(!game.shots.length && !h.mines.length && !h.cover.some(Boolean));
    assert(h.depth.every(d=>d===24) && game.land.every(y=>y===580));
    assert.equal(current().x,225);
    assert(game.tanks.every(t=>t.health===80));
  }
}

// A wall that blocks line of sight can be excavated again. A road only
// builds up the gap and discounts travel across the filled columns.
plain();
landAt(6,800);
assert(ground(800)<480 && ground(680)===580);
explode(800,ground(800),142,0);
assert(ground(800)>580);
landAt(7,800);
assert(ground(800)<=580 && ground(800)>565);
assert(terrainGrip(current(),800)<1);
assert.equal(terrainGrip(current(),500),1);
start({world:'bell'},3);
const keep=game.land.slice(139,280);
for(const i of [6,7,10]) landAt(i,835);
assert.deepEqual(game.land.slice(139,280),keep);

// The same blast cuts differently through intact stone and sand.
start({materials:true},64);
game.land.fill(520);
for(const [kind,expected] of [['sand',644],['rock',576],['earth',620]]) {
  const idx=game.land.findIndex((_,i)=>materialAt(i)===kind);
  assert(idx>=0);
  assert.equal(craterFloor(idx,520,100,0),expected);
}
start({materials:false},64);
assert(game.land.every((_,i)=>materialAt(i)==='earth'));

// Construct an isolated basin to test flooding, conductivity and
// freezing independently of the shape of the seeded ridges.
plain({seats:4,teams:'sides',friendlyFire:false});
game.land.fill(650,150,240);
const [a,b,c,d]=game.tanks;
Object.assign(b,{x:700,y:650});
Object.assign(c,{x:860,y:650});
Object.assign(d,{x:1200,y:580});
landAt(12,760);
settle();
const volume=()=>game.hazards.depth.reduce((n,x)=>n+x,0);
const before=volume();
assert(before>0 && touchesPool('water',700,650));
landAt(13,876);
assert.deepEqual([a.health,b.health,c.health,d.health],[80,46,80,80]);
landAt(10,780);
settle();
assert(isIcy(700) && ground(700)<650);
assert(!touchesPool('water',700,b.y));
explode(780,ground(780),210,0);
settle();
assert.equal(volume(),before);
assert(!isIcy(700));

plain();
game.land.fill(650,150,240);
landAt(11,760);
settle();
assert.equal(poolAt(740),'lava');
landAt(12,760);
settle();
assert(volume()>0 && !game.hazards.depth.some(n=>n<0));
landAt(11,760);
settle();
landAt(10,760);
assert.equal(materialAt(190),'rock');
assert.equal(poolAt(760),null);

// Lava melts the ice, uses up the stored water and exposes a paved road.
plain();
landAt(7,800);
const road=ground(800);
game.hazards.depth[200]=9;
landAt(10,800);
assert(isIcy(800));
assert.equal(game.hazards.depth[200],0);
landAt(11,800);
assert.equal(ground(800),road);
assert.equal(game.hazards.depth[200],9-35);
assert.equal(materialAt(200),'road');

// Engineer can set up a flood, then conduct through wet tracks even if a
// direct hit lands over a dry column. Avoid shocking the firing tank.
plain();
const [engineer,target]=game.tanks;
target.x=800;
game.land.fill(640,175,226);
target.y=640;
const choice=()=>botWeapon(engineer,target,'engineer',0,()=>0);
assert.equal(choice(),12);
game.hazards.depth.fill(14,175,198);
assert.equal(choice(),13);
impact({x:800,y:610,weapon:13,owner:0},target);
assert.equal(target.health,46);
assert.deepEqual(game.hazards.pulse.pool,[175,197]);
game.hazards.depth.fill(14,40,198);
assert.notEqual(choice(),13);
game.hazards.depth[130]=0;
assert.equal(choice(),13);
target.reflect=true;
assert.equal(choice(),3);

// Electronic disruption strips protection and disarms a planted mine.
plain({gear:true});
landAt(16,1370);
assert.equal(game.hazards.mines.length,1);
landAt(14,1410);
assert.equal(game.hazards.mines.length,0);
assert(game.tanks[1].disabled && !game.tanks[1].shield && game.tanks[1].used);
assert.equal(game.tanks[0].shield,15);
landAt(17,1000);
assert.equal(current().x,1000);
landAt(17,1419);
assert(Math.abs(current().x-1419)>=115);

// A mine placed under Jade on Mica's turn cannot steal Rust's turn.
// It trips when Jade starts moving on the following turn.
start({seats:4});
play(16,29,30);
assert.equal(game.active,1);
for(let n=0;n<300;n++) tick();
assert.equal(game.phase,'aim');
assert.equal(game.active,1);
assert.equal(game.tanks[2].health,80);
endTurn();
assert(applyInput(2,{type:'drive',dir:1}));
tick();tick();
assert.equal(game.phase,'settle');
assert(game.tanks[2].health<80 && !game.hazards.mines.length);
finish();
assert.equal(game.active,3);

for(const world of Object.keys(WORLD_NAMES)) {
  for(const seats of [3,4,5,6,7,8]) for(const terrain of ['random','classic','peaks','mesa']) {
    resetGame(123,undefined,'',{world,seats,terrain,relief:150});
    for(const t of game.tanks) {
      assert(!touchesPool('lava',t.x,t.y) && !touchesPool('water',t.x,t.y));
      assert(game.tanks.every(o=>t===o || Math.abs(o.x-t.x)>=115));
      assert.equal(ground(t.x-40),t.y);
      assert.equal(ground(t.x+40),t.y);
      const shell=launch(t);
      assert(shell.y<ground(shell.x));
    }
    for(const vent of game.hazards.vents) assert.equal(ground(vent.x),vent.bottom);
  }
}
console.log('18 weapon replays, materials, construction, traps, conductivity and formation safety passed.');
`,{structuredClone,console,assert},{filename:__filename});
