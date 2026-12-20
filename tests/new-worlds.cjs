const assert=require('node:assert/strict');
const vm=require('node:vm');
const source=require('../src/simulation/source.cjs');

vm.runInNewContext(source+`
game.cpu=false;
const start=(world,opts={})=>{
  resetGame(123,undefined,'',{mode:'sandbox',world,wind:'off',...opts});
  return game.hazards.feature;
};
function settle() {
  let kicks=0;
  for(let i=0;i<2200 && ['flight','settle'].includes(game.phase);i++) {
    tick();
    if(game.hazards.feature?.bumpers?.some(b=>b.hitAt!==null)) kicks++;
  }
  assert(!['flight','settle'].includes(game.phase));
  return kicks;
}

for(const world of Object.keys(featureWorlds)) {
  assert.equal(start(world,{worldEffects:false}),null);
  for(const mapSize of Object.keys(mapSizes)) {
    const f=start(world,{mapSize});
    assert.equal(f.kind,world);
    if(world==='forge') {
      assert(game.hazards.depth.some(d=>d<0));
      for(let x=f.x-f.radius;x<=f.x+f.radius;x+=CELL) assert.equal(ground(x),f.y);
    }
    if(world==='pinball') assert.equal(f.bumpers.length,3);
    const before=JSON.stringify(f);
    assert.equal(JSON.stringify(start(world,{mapSize})),before);
    const crowded=start(world,{mapSize,seats:8,relief:50,reactions:true});
    for(const t of game.tanks) {
      assert(!touchesPool('lava',t.x,t.y));
      if(crowded.bumpers) assert(crowded.bumpers.every(b=>Math.abs(b.x-t.x)>b.rx+86));
    }
  }
}
assert.throws(()=>normalizeRules({worldEffects:1}),/worldEffects/);
assert.throws(()=>normalizeRules({mode:'casual',worldEffects:false}),/fixed/);

// Physical opening shots on the same seed as the field guide. A replay
// must reproduce the real damage, charge resets and spent surfaces.
for(const [world,angle,power] of [
  ['paper',15,90],['hive',15,30],['forge',25,80],['pinball',15,30],['glacier',75,35]
]) {
  const f=start(world);
  const summary=()=>JSON.stringify([game.land,game.hazards,game.tanks.map(t=>[t.x,t.y,t.health])]);
  assert(applyInput(0,{type:'aim',angle}));
  assert(applyInput(0,{type:'press'}));
  for(let i=0;i<Math.ceil((power-5)*240/95);i++) tick();
  assert(applyInput(0,{type:'release'}));
  const kicks=settle();
  assert.equal(game.turn,1);
  assert.equal(game.tanks[0].lastPower,power);
  if(world==='paper') {
    assert.equal(f.dir,1);
    assert(ground(f.x)>game.map.ridge[f.x/CELL]);
    assert(ground(f.x+184)<game.map.ridge[(f.x+184)/CELL]);
  }
  if(world==='hive') {
    assert.equal(f.patches.length,1);
    assert(stickyGround(f.cells[2].x));
  }
  if(world==='forge') {
    assert(game.tanks[1].health<80);
    assert.equal(f.remaining,1);
  }
  if(world==='pinball') {
    assert(kicks>0);
    assert(f.bumpers.every(b=>b.hitAt===null));
  }
  if(world==='glacier') {
    assert(f.faults[0].brokenAt!==null);
    assert.equal(f.faults[1].brokenAt,null);
  }
  const after=summary();
  assert(beginReplay());
  assert.equal(settle(),kicks);
  assert.equal(summary(),after,world+' replay');
  restoreMatch();
  assert.equal(summary(),after,world+' live state restored');
}

// A crease only folds once. The wind overrides the gunner's facing.
{
  const f=start('paper',{wind:'steady',steadyWind:-12});
  explode(f.x,ground(f.x),64,0);
  assert.equal(f.dir,-1);
  const y=ground(f.x-184);
  game.wind=12;
  explode(f.x,ground(f.x),64,0);
  assert.equal(ground(f.x-184),y);
  assert.equal(f.dir,-1);
}

// Honey stops a slide and a Roller on contact. Driving is still possible.
{
  const f=start('hive'), t=current(), c=f.cells[0];
  const startX=t.x;
  breakFeature(c.x,c.y,20);
  assert(stickyGround(t.x));
  t.slide=112;
  slideTank(t,STEP);
  assert.equal(t.slide,0);
  assert.equal(t.x,startX);
  assert(driveTank(1,STEP));
  assert(Math.abs(t.x-startX-chassis[t.chassis].speed*STEP/2)<.0001);
  const x=c.x+54;
  const p={owner:0,x,y:ground(x)-4,weapon:8,rolling:true,vx:150,age:1,rollUntil:4};
  roll(p,STEP);
  assert.equal(game.shots.length,0);
}

// A missed turn counts. The hammer waits for all seats in Volley, even
// when everyone passes, and only hits tanks under its footprint.
for(const objective of ['classic','volley']) {
  const f=start('forge',{gear:false,turnSeconds:1,objective});
  const t=game.tanks[0];
  t.x=f.x+40;t.y=f.y;
  assert(!hammerThreat(t.x,t.y));
  const cycle=objective==='classic'?1:2;
  for(let i=0;i<cycle*120;i++) tick();
  settle();
  assert.equal(f.remaining,1);
  assert(hammerThreat(t.x,t.y));
  assert.equal(t.health,80);
  for(let i=0;i<cycle*120;i++) tick();
  assert.equal(game.phase,'settle');
  for(let i=0;i<45;i++) tick();
  assert(f.struck);
  assert.equal(t.health,56);
  assert(t.x>f.x+40);
  settle();
  assert.equal(f.remaining,2);
  assert.equal(game.tanks[1].health,80);
}

// A preview and the CPU must not drain a live bumper. Only the first
// shell passing through a charged bumper gets a kick during the volley.
{
  const f=start('pinball'), b=f.bumpers[0];
  const shell=()=>({x:b.x-b.rx,y:b.y,age:0,ax:0,vx:160,vy:0});
  const test=shell();
  stepBallistic(test);
  assert(test.vx<0);
  assert.equal(b.hitAt,null);
  const first=shell(),second=shell();
  stepBallistic(first,STEP,true);
  stepBallistic(second,STEP,true);
  assert(first.vx<0 && second.vx>0);
  assert.equal(b.hitAt,0);
  assert(f.bumpers.slice(1).every(p=>p.hitAt===null));
}

// The dropped slab moves a planted mine as well as a tank on the shelf.
{
  const f=start('glacier'), fault=f.faults[0], t=current();
  t.x=fault.x+120;t.y=support(t.x);
  const mineX=fault.x+200;
  impact({x:mineX,y:ground(mineX),owner:0,weapon:16});
  const mine=game.hazards.mines[0];
  breakFeature(fault.x,ground(fault.x),24);
  assert(ground(t.x)>t.y);
  assert(t.slide<0);
  assert(mine.x<mineX);
  assert.equal(mine.y,ground(mine.x));
}
console.log('Five material worlds, toggles, opening shots, timing, prediction and replay passed.');
`,{assert,console,structuredClone});
