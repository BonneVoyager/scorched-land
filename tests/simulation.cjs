// Run the same engine as the offline game without a DOM, audio, or graphics.
const vm=require('node:vm');
const assert=require('node:assert/strict');
const rules=require('../src/simulation/source.cjs');
const run=vm.createContext({structuredClone,assert,console});
vm.runInContext(rules,run);
vm.runInContext(`
function until(done) {
  for(let i=0;i<2400 && !done();i++) tick();
  assert(done(),'turn did not resolve');
}
const state=()=>JSON.stringify([game.land,game.hazards,game.players,game.score,game.tanks,game.wind]);
const shoot=()=>{
  fire();
  until(()=>!['flight','settle'].includes(game.phase));
};
game.cpu=false;
resetGame(0);
const p=launch(current(),56,70);
assert.equal(p.ax,64);
game.wind=-8;
const q=launch(current(),56,70);
for(let i=0;i<240;i++) { advance(p,STEP);advance(q,STEP);game.shots=[]; }
assert(Math.abs(p.x-q.x-256)<.001);
assert(Math.abs(p.y-q.y)<.001);
resetGame(0);
current().power=70;
shoot();
assert.equal(current().health,50);
assert.equal(current().shield,0);
assert(useAbility());
assert.equal(current().health,75);
assert(!useAbility());
const before=state();
assert(beginReplay());
until(()=>game.phase==='replayEnd');
assert.equal(game.tanks[1].health,50);
restoreMatch();
assert.equal(state(),before);

const players=freshRoster();
Object.assign(players[0],{ability:2,chassis:1,gear:2});
resetGame(581,players,'',{world:'desert'});
assert(useAbility());
const x0=current().x;
for(let i=0;i<40;i++) assert(driveTank(1,STEP));
assert(current().x>x0 && current().fuel<440);
current().weapon=3;
current().power=72;
fire();
assert(game.shots.length===3&&game.shots.every(x=>x.ax===0));
assert.equal(current().ammo[3],0);
until(()=>game.phase==='aim');
assert.equal(current().ammo[3],1);
const hazard=game.hazards;
const gas=hazard.gas[0];
explode(gas.x,gas.y,48,20);
assert(gas.spent);
resetGame(581,undefined,'',{world:'desert'});
for(const spring of game.hazards.springs) {
  const x=spring.center*CELL,y=ground(x);
  assert.equal(hazardDrag(x,y),spring.sign>0?2:1);
  if(spring.sign<0){
    current().x=x;current().y=y;current().shield=0;
    hazardTurnEnd();
    assert.equal(current().health,70);
  }
}
explode(805,ground(805),125,35);
const slope=game.land.join();
game.phase='settle';
for(let i=0;i<100;i++) stepHazards(STEP);
assert.notEqual(slope,game.land.join());

// Real shots through successive maps, with AI driving, purchasing and shooting.
function series(seed) {
  game.cpu=true;
  resetGame(seed);
  const rounds=[];
  while(game.phase!=='over') {
    assert(game.round<9);
    assert.equal(game.active,(game.round-1)%2);
    for(let i=0;i<80 && game.phase==='aim';i++){
      if(auto()) until(()=>game.phase!=='aim');
      else { current().power=99;current().angle=35;fire(); }
      until(()=>!['flight','settle'].includes(game.phase));
    }
    assert(['round','over'].includes(game.phase));
    rounds.push(state());
    const live=state();
    assert(beginReplay());
    until(()=>game.phase==='replayEnd');
    restoreMatch();
    assert.equal(state(),live);
    if(game.phase==='round') {
      assert.equal(game.players[0].credits,100+90*game.round);
      nextRound(game.players);
    }
  }
  assert(game.score.includes(3));
  return rounds;
}
for(const seed of [0,7,13579,123456,999999]) assert.deepEqual(series(seed),series(seed));
console.log('Wind, gear, ammo, drive, hazards, replays and deterministic first-to-three matches passed.');
`,run);
