const assert=require('node:assert/strict');
const vm=require('node:vm');
const source=require('../src/simulation/source.cjs');

vm.runInNewContext(source+`
assert.equal(normalizeRules({}).difficulty,'rookie');
assert.equal(normalizeRules({mode:'sandbox'}).difficulty,'standard');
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

for(const personality of ruleFields.personality.choices) {
  const usual=firstShot(123,{personality});
  assert.deepEqual(firstShot(123,{personality,difficulty:'standard'}),usual);
  for(const difficulty of ['rookie','veteran','nightmare']) {
    const options={personality,difficulty};
    assert.deepEqual(firstShot(123,options),firstShot(123,options));
  }
}
const totals={rookie:0,standard:0,veteran:0};
for(let seed=1;seed<=24;seed++) for(const difficulty of Object.keys(totals))
  totals[difficulty]+=firstShot(seed,{difficulty}).damage;
assert(totals.rookie<totals.standard && totals.standard<totals.veteran);

// Skill persists through the Casual rotation while ranging resets on a
// fresh field. A player's first shot doesn't grant Rust a free sighting.
for(const difficulty of ruleFields.difficulty.choices) {
  game.cpu=false;
  resetGame(93,undefined,'',{...CASUAL,difficulty});
  endTurn();
  planTurn();
  const first=structuredClone(game.plan);
  game.tanks[0].lastPower=71;
  planTurn();
  assert.deepEqual(structuredClone(game.plan),first);
  current().lastAim={bias:40};
  dealDamage(game.tanks[0],999);endTurn();
  nextRound(game.players);
  assert.equal(game.rules.difficulty,difficulty);
  assert.equal(game.rules.world,casualRules(93,2).world);
  assert(!current().lastAim);
}

// Use the last real point of contact, not a prediction or a launch alone.
const sighted=plain(12,{difficulty:'rookie'});
prepareCPU();
for(let i=0;i<1800 && !game.turn;i++) tick();
const mark=sighted.lastAim, human=current();
assert.equal(mark.target,human.seat);
assert(Number.isFinite(mark.x) && Number.isFinite(mark.y));
assert.equal(mark.focus,0);
human.y=mark.targetY;
assert.equal(ranging(sighted,human).focus,1);
mark.focus=1;
assert.equal(ranging(sighted,human).focus,2);
game.wind+=12;
assert.equal(ranging(sighted,human).focus,1);
human.x+=92;
assert.equal(ranging(sighted,human).focus,0);
human.x-=92;
game.wind=mark.wind;
mark.hit=false;
mark.x=mark.targetX+80;
mark.bias=0;
assert(ranging(sighted,human).correction<0);
mark.x=mark.targetX-80;
assert(ranging(sighted,human).correction>0);
mark.target=3;
assert.equal(ranging(sighted,human).focus,0);

// Defending a damaged tank and detonating a gas pocket are targeted
// terrain actions. Neither is evidence for aiming the next hull shot.
const survivor=plain(123,{personality:'survivor',weapons:ALL_WEAPONS});
survivor.health=31;
survivor.used=true;
prepareCPU();
assert.equal(survivor.weapon,6);
assert(game.plan.utility);
for(let i=0;i<1800 && !game.turn;i++) tick();
assert(game.hazards.cover.some(layer=>layer?.kind==='soil'));
assert.equal(ranging(survivor,current()).focus,0);
const trickster=plain(234,{personality:'gambler',weapons:ALL_WEAPONS});
game.hazards.gas.push({x:game.tanks[0].x+105,y:590,spent:false});
prepareCPU();
assert.equal(trickster.weapon,5);
assert(game.plan.utility);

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
for(const difficulty of ['standard','veteran','nightmare']) {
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
