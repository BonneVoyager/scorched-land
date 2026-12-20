const assert=require('node:assert/strict');
const vm=require('node:vm');
const source=require('../src/simulation/source.cjs');

vm.runInNewContext(source+`
// Isolate range from elevation, craters, and tank equipment. Use the
// actual CPU charger, movement code and ballistics to resolve each shot.
function duel(mapSize,settings={},arrange=()=>{}) {
  game.cpu=false;
  resetGame(123,undefined,'',{mapSize,world:'desert',terrain:'canyon',wind:'off',
    gear:false,gas:false,water:false,lava:false,starter:'second',personality:'sniper',...settings});
  game.land.fill(580);
  for(const t of game.tanks) t.y=580;
  const bot=current(), target=game.tanks[0], start=bot.x;
  arrange(bot);
  game.cpu=true;
  prepareCPU();
  const plan=structuredClone(game.plan);
  for(let n=0;n<1500 && game.turn===0;n++) tick();
  assert.equal(game.turn,1,'CPU must finish driving and fire');
  return {plan,start,x:bot.x,angle:bot.angle,power:bot.lastPower,weapon:bot.weapon,damage:target.maxHealth-target.health};
}

for(const size of ['wide','massive']) {
  const a=duel(size);
  assert.deepEqual(duel(size),a);
  assert.equal(a.start,a.x);
  assert(a.damage>0);
}
const full=duel('massive',{drag:5,gravity:120});
assert.equal(full.power,100);
assert.equal(full.start,full.x);
assert(full.damage>0);

for(const [size,settings] of [
  ['wide',{drag:100}],
  ['massive',{gravity:140}],
  ['massive',{wind:'steady',steadyWind:24}]
]) {
  const shot=duel(size,settings);
  assert.equal(shot.plan.dir,-1);
  assert(shot.x<shot.start && shot.damage>0);
}
// After crossing the 1,400 px mark a hard headwind can still require
// another advance before the target comes into range.
const followup=duel('wide',{gravity:140,drag:100,wind:'steady',steadyWind:24},bot=>bot.x-=200);
assert(followup.x<followup.start);

// A Blink can recover an otherwise unreachable duel, but only when
// the predicted impact is safe and the clock permits the planned charge.
const extreme={gravity:140,drag:100,fuel:0};
const blinkShot=duel('massive',extreme);
assert.equal(blinkShot.weapon,17);
assert(blinkShot.start-blinkShot.x>400);
assert.deepEqual(duel('massive',extreme),blinkShot);
const unsafe=duel('massive',extreme,()=>{
  const i=Math.floor(blinkShot.x/CELL);
  game.hazards.depth.fill(-16,i-16,i+16);
});
assert.notEqual(unsafe.weapon,17);
assert.equal(unsafe.x,unsafe.start);
assert.notEqual(duel('massive',{...extreme,turnSeconds:1}).weapon,17);
assert.equal(duel('massive',{...extreme,weapons:1}).weapon,0);
console.log('Long-range CPU charging, movement and safe Blink passed');
`,{assert,console,structuredClone});
