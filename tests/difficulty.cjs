const assert=require('node:assert/strict');
const vm=require('node:vm');
const source=require('../src/simulation/source.cjs');

vm.runInNewContext(source+`
assert.equal(normalizeRules({}).difficulty,'standard');
assert.throws(()=>normalizeRules({difficulty:'unfair'}),/difficulty/);

// Keep the field and equipment identical. Each pilot has to charge and
// land its own shell through live physics rather than a targeting probe.
function plain(seed,options={}) {
  game.cpu=false;
  resetGame(seed,undefined,'',{mode:'sandbox',starter:'second',gear:false,wind:'off',
    gas:false,water:false,lava:false,slides:false,materials:false,weapons:1,fuel:0,supplies:'off',...options});
  game.land.fill(580);
  for(const tank of game.tanks) tank.y=580;
  game.cpu=true;
  return current();
}
function firstShot(seed,options) {
  const bot=plain(seed,options);
  const before=JSON.stringify(game.players);
  prepareCPU();
  const plan=game.plan;
  assert.equal(plan.style,options.personality||'mixed');
  for(let i=0;i<600 && game.phase==='aim';i++) tick();
  assert.equal(game.phase,'flight');
  assert.equal(bot.lastPower,chargePower(game.clock-cpuAimTicks()));
  assert.equal(JSON.stringify(game.players),before); // Free HE. No extra purchases.
  for(let i=0;i<1500 && game.turn===0;i++) tick();
  assert.equal(game.turn,1);
  const opponent=game.tanks[0];
  return {angle:plan.angle,planned:plan.power,power:bot.lastPower,damage:opponent.maxHealth-opponent.health};
}

for(const personality of ['mixed','sniper','engineer','hunter','gambler']) {
  const usual=firstShot(123,{personality});
  assert.deepEqual(firstShot(123,{personality,difficulty:'standard'}),usual);
  for(const difficulty of ['rookie','veteran']) {
    const options={personality,difficulty};
    assert.deepEqual(firstShot(123,options),firstShot(123,options));
  }
}
const totals={rookie:0,standard:0,veteran:0};
for(let seed=1;seed<=24;seed++) for(const difficulty of Object.keys(totals))
  totals[difficulty]+=firstShot(seed,{difficulty}).damage;
assert(totals.rookie<totals.standard && totals.standard<totals.veteran);

// A veteran budgets the remaining time before picking an angle, but the
// actual shot obeys exactly the same aim delay and charging rate.
const clock={turnSeconds:1,chargeMs:4000};
const normal=firstShot(15,clock);
const quick=firstShot(15,{...clock,difficulty:'veteran'});
assert(normal.planned>normal.power);
assert.equal(quick.planned,quick.power);
assert.equal(quick.power,normal.power);

// An engineer likes terrain shots, but a veteran saves one for a harder
// target. A reflector still calls for a Salvo on either setting.
for(const difficulty of ['standard','veteran']) {
  const bot=plain(12,{weapons:ALL_WEAPONS,personality:'engineer',difficulty});
  const target=game.tanks[0];
  target.health=20;
  const pick=()=>botWeapon(bot,target,botStyle(bot.seat),0,()=>0);
  assert.equal(pick(),difficulty==='standard'?2:0);
  target.reflect=true;
  assert.equal(pick(),3);
}

// Supply runs must use the tracks, pay for fuel and wait for the landing.
function drop(change=()=>{},rules={}) {
  const bot=plain(21,{fuel:100,personality:'sniper',supplies:'standard',...rules});
  const crate={x:bot.x-154,y:280,kind:'fuel',weapon:0,at:0,airborne:true};
  game.supplies=[crate];
  change(bot,crate);
  prepareCPU();
  return bot;
}
const bot=drop(), start=bot.x, fuel=bot.fuel;
assert.equal(game.plan.dir,-1);
for(let n=0;n<TICK_RATE;n++) tick();
assert(bot.x<start && bot.fuel<fuel && game.supplies.length===1);
for(let n=0;n<TICK_RATE && !game.stats[1].crates;n++) tick();
assert.equal(game.stats[1].crates,1);
assert(bot.fuel>fuel && bot.fuel<fuel+120);
assert.equal(game.supplies.length,0);

for(const change of [
  (t,c)=>c.kind='repair', // untouched hull
  t=>t.fuel=24,           // too far on the remaining fuel
  t=>game.hazards.mines.push({x:t.x-100,y:t.y,owner:0}),
  t=>game.land.fill(700,0,Math.floor((t.x-48)/CELL)),
  t=>game.hazards.depth.fill(-12,0,Math.floor((t.x-72)/CELL))
]) {
  drop(change);
  assert(!game.plan.travel);
}
drop((t,c)=>c.x=t.x+128,{objective:'hill'});
assert.equal(game.plan.dir,-1,'the hill has priority over a crate behind the bot');
console.log('Seeded CPU difficulty, charge deadlines, finishing shots and safe supply runs passed.');
`,{assert,console,structuredClone});
