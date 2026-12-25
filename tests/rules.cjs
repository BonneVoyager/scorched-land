const vm=require('node:vm');
const assert=require('node:assert/strict');
const engine=require('../src/simulation/source.cjs');
const run=vm.createContext({structuredClone,assert,console});
vm.runInContext(engine,run);
vm.runInContext(`
game.cpu=false;
function start(settings,previous=[],seed=0) {
  const rules=normalizeRules(settings);
  resetGame(seed,freshRoster(previous,rules),'',rules);
}
function winRound() {
  dealDamage(game.tanks[1],500);
  endTurn();
}

assert.deepEqual(normalizeRules(),CASUAL);
assert.equal(CASUAL.turnSeconds,0);
for(let turnSeconds=0;turnSeconds<=300;turnSeconds++) {
  const saved={version:1,mode:'sandbox',turnSeconds};
  assert.equal(normalizeRules(saved).turnSeconds,turnSeconds);
}
const custom=normalizeRules({wind:'steady',steadyWind:-24,hull:150});
assert.equal(custom.mode,'sandbox');
assert.equal(custom.wins,CASUAL.wins);
assert(Object.isFrozen(custom) && Object.isFrozen(CASUAL));
assert.deepEqual(normalizeRules(JSON.parse(JSON.stringify(custom))),custom);
for(const bad of [null,[],{version:0},{mode:'other'},{mode:'casual',wind:'off'},
    {world:'mars'},{world:['jungle']},{mode:'casual',world:'bell'},{resonance:1},{plumes:'on'},
    {damage:1},{abilities:0},{gear:'false'},{gravity:101},{fuel:-10},{hull:210},
    {wins:1.5},{stock:10},{weapons:62},{weapons:262145},{windLimit:0},{steadyWind:25},
    {turnSeconds:-1},{turnSeconds:301},{turnSeconds:1.5},{turnSeconds:'30'},
    {turnSeconds:null},{mode:'casual',turnSeconds:30},{chargeMs:1100},{ammunition:'free'}]) {
  assert.throws(()=>normalizeRules(bad),JSON.stringify(bad));
}

// Each schedule holds or rerolls on the same turns for a given seed.
function winds(wind,windLimit) {
  start({wind,windLimit,steadyWind:-24},[],123);
  const values=[];
  for(let turn=0;turn<16;turn++) {
    const w=game.wind;
    if(wind==='off' || wind==='steady') assert.equal(w,wind==='off'?0:-24);
    else {
      assert(Number.isInteger(w) && Math.abs(w)>0 && Math.abs(w)<=windLimit);
      if(turn) assert.equal(w!==values[turn-1],wind==='shot'||(wind==='pair' && turn%2===0));
    }
    values.push(w);
    endTurn();
  }
  winRound();
  nextRound(game.players);
  if(wind==='round') assert.notEqual(game.wind,values[0]);
  if(wind==='steady' || wind==='off') assert.equal(game.wind,values[0]);
  return [...values,game.wind];
}
for(const cadence of ['off','steady','round','pair','shot']) {
  for(const limit of [1,2,11,24]) assert.deepEqual(winds(cadence,limit),winds(cadence,limit));
}
for(const [starter,order] of [['first',[0,0]],['second',[1,1]],['alternate',[0,1]]]) {
  start({starter,wins:2});
  assert.equal(game.active,order[0]);
  winRound();
  assert.equal(game.phase,'round');
  nextRound(game.players);
  assert.equal(game.active,order[1]);
  winRound();
  assert.equal(game.phase,'over');
}

const builds=[{chassis:1,gear:1,ability:2},{chassis:2,gear:0,ability:1}];
start({hull:150,fuel:50,gear:false,abilities:false},builds);
assert.deepEqual(Array.from(game.tanks,t=>[t.health,t.maxHealth,t.fuel,t.shield]),[[98,98,220,0],[150,150,120,0]]);
dealDamage(current(),20);
assert.equal(current().health,78); // Plating disabled.
assert(!applyInput(0,{type:'ability'}));
assert(!current().used);
start({fuel:0,starter:'second'},builds);
assert.equal(current().fuel,0);
assert(!applyInput(1,{type:'drive',dir:-1}));
assert.equal(current().ability,0); // Repair replaces Boost when movement is disabled.
dealDamage(current(),20);
assert.equal(current().health,95);
assert(applyInput(1,{type:'ability'}));
assert.equal(current().health,100);

// A closed shop leaves each player with the configured arsenal.
for(const [settings,remaining] of [[{shop:false},1],[{ammunition:'unlimited'},-1],[{weapons:1},0]]) {
  start({weapons:9,stock:2,...settings});
  const p=game.players[0];
  assert.equal(p.credits,0);
  assert(!changeStock({...p,credits:500},3,1));
  assert(!applyInput(0,{type:'weapon',index:1}));
  const salvo=remaining!==0;
  assert.equal(applyInput(0,{type:'weapon',index:3}),salvo);
  fire();
  assert.equal(game.shots.length,salvo?3:1);
  assert.equal(p.ammo[0],-1);
  assert.equal(p.ammo[3],remaining);
}
game.cpu=true;
start({weapons:9,gear:false,stock:0,credits:70,income:60});
const player=game.players[0];
assert(!applyInput(0,{type:'weapon',index:3}));
assert(!changeStock(player,4,1));
assert(changeStock(player,3,1));
assert(!changeStock(player,3,1));
assert.equal(player.credits,5);
assert(changeStock(player,3,-1));
assert.equal(player.credits,70);
assert(!changeStock(player,3,-1));
assert(changeStock(player,3,1));
winRound();
nextRound(game.players);
assert.equal(game.players[0].credits,65);
assert.equal(game.players[1].credits,0);
assert.deepEqual([...game.players[1].ammo],[-1,0,0,2,...Array(14).fill(0)]);
assert.equal(current().shield,0);

// CPU waits through the same charge curve, including fast and slow settings.
for(const chargeMs of [750,2000,4000]) {
  start({chargeMs,starter:'second',wind:'off',fuel:0});
  const target=game.plan.power;
  for(let i=0;i<650 && game.phase==='aim';i++) tick();
  assert.equal(game.phase,'flight');
  assert.equal(current().power,target);
  assert.equal(game.clock,Math.round(.6*TICK_RATE)+Math.ceil((target-5)*chargeMs*TICK_RATE/95000));
}

// Daily duels discard both sandbox rules and saved equipment.
game.cpu=false;
resetGame(123,freshRoster(builds,custom),'2026-01-01',custom);
assert.equal(game.cpu,true);
assert.deepEqual(game.rules,{...casualRules(123),deployment:'fixed'});
assert.deepEqual(game.players,structuredClone(freshRoster()));

// Casual uses a reproducible shuffle, including each world's own gravity,
// hazards and wind. Restart from any round recreates the same opener.
game.cpu=false;
const openers=new Set();
for(let seed=0;seed<100;seed++) {
  resetGame(seed);
  const first=game.rules;
  openers.add(first.world);
  const seen=new Set();
  for(let round=1;round<=5;round++) {
    const r=game.rules;
    assert.equal(r.mode,'casual');
    assert.equal(game.map.world||'desert',r.world);
    assert.deepEqual(normalizeRules(JSON.parse(JSON.stringify(r))),r);
    for(const [key,value] of Object.entries(WORLD_DEFAULTS[r.world])) assert.equal(r[key],value);
    assert.equal(game.wind===0,r.world==='moon');
    assert.equal(!!game.hazards.vents.length,r.world==='ocean');
    assert.equal(!!game.hazards.bell,r.world==='bell');
    assert(!seen.has(r.world));
    seen.add(r.world);
    if(round<5) {
      dealDamage(game.tanks[round%2],500);
      endTurn();
      nextRound(game.players);
    }
  }
  resetGame(seed,game.initial,'',game.rules);
  assert.deepEqual(game.rules,first);
}
assert.equal(openers.size,10);
assert.equal(Object.keys(WORLD_NAMES).length,10);
for(let seed=0;seed<100;seed++) {
  const rotation=Array.from({length:10},(_,i)=>casualRules(seed,i+1).world);
  assert.equal(new Set(rotation).size,10);
}
assert.equal(casualRules(0).world,'desert');
for(const world of Object.keys(WORLD_NAMES)) {
  start({world},[],123);
  winRound();
  nextRound(game.players);
  assert.equal(game.rules.mode,'sandbox');
  assert.equal(game.rules.world,world);
}

// Check the actual trajectory and replay a custom volley across a wind change.
game.cpu=false;
start({gravity:140,wind:'shot',windLimit:4,weapons:9,stock:2,chargeMs:1000,gear:false});
assert(applyInput(0,{type:'weapon',index:3}));
assert(applyInput(0,{type:'press'}));
for(let i=0;i<60;i++) tick();
assert(applyInput(0,{type:'release'}));
const initialWind=game.wind, volley=JSON.stringify(game.shots);
const shell=game.shots[0], vy=shell.vy;
assert.equal(shell.ax,initialWind*8);
tick();
assert(Math.abs(shell.vy-vy-700*STEP)<1e-9);
function resolveShot() {
  for(let i=0;i<1600 && ['flight','settle'].includes(game.phase);i++) tick();
  return JSON.stringify([game.rules,game.tanks,game.land,game.hazards,game.players]);
}
const result=resolveShot();
assert.equal(game.phase,'aim');
assert.notEqual(game.wind,initialWind);
assert.equal(game.players[0].ammo[3],1);
const live=JSON.stringify(game);
assert(beginReplay());
assert(Object.isFrozen(game.rules));
assert.equal(JSON.stringify(game.shots),volley);
assert.equal(resolveShot(),result);
assert.equal(game.phase,'replayEnd');
restoreMatch();
assert.equal(JSON.stringify(game),live);
console.log('Sandbox validation, wind, round rules, loadouts, trading, daily duels and replays passed.');
`,run,{filename:__filename,lineOffset:8});
