import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import source from '../src/simulation/source.cjs';
import {createRoom,TICK_RATE} from '../src/server/rooms.mjs';

runInNewContext(source+`
game.cpu=false;
function startMode(objective, settings={}) {
  resetGame(192,undefined,'',{mode:'sandbox',objective,wins:1,wind:'off',
    gas:false,water:false,lava:false,slides:false,...settings});
}
function finishShot() {
  for(let i=0;i<2400 && ['flight','settle'].includes(game.phase);i++) tick();
  assert.ok(!['flight','settle'].includes(game.phase));
}
function driveTo(t,x) { t.x=x;t.y=support(x); }
startMode('hill',{holdTurns:2});
const [a,b]=game.tanks;
driveTo(a,W/2-70);
driveTo(b,W/2+70);
a.fuel=5;
assert.equal(hillOwner(),null);
endTurn();
assert.equal(game.objective.points[0],0);
driveTo(b,W-200);
endTurn();
assert.equal(a.fuel,320);
assert.equal(game.objective.points[0],0);
endTurn();
assert.equal(game.objective.points[0],1);
endTurn();
endTurn();
assert.equal(game.phase,'over');
assert.equal(game.result,'Mica wins!');

startMode('hill',{teams:'sides',seats:4,holdTurns:1});
driveTo(game.tanks[2],W/2);
driveTo(game.tanks[3],W-280);
assert.equal(hillOwner(),0);
endTurn();
assert.equal(game.result,'Sun wins!');

// With all paints occupied, enemy skins must never copy a crew member.
for(const objective of ['boss','survival']) {
  startMode(objective,{seats:8});
  const colors=game.tanks.map(t=>t.color);
  assert.equal(new Set(colors).size,8);
  if(objective==='survival') for(let wave=2;wave<=3;wave++) {
    game.objective.wave=wave;
    setupEnemy();
    assert.deepEqual(game.tanks.map(t=>t.color),colors);
  }
}

startMode('survival',{waves:3,seats:3});
const raider=game.tanks[1];
assert.ok(isBot(1) && !isBot(2));
assert.equal(game.tanks[2].team,0);
current().health-=20;
current().fuel=0;
raider.ammo[2]=0;
const openingHP=raider.maxHealth;
const waveLand=game.land;
dealDamage(raider,999);
endTurn();
assert.equal(game.objective.wave,2);
assert.equal(game.active,0);
assert.equal(current().health,current().maxHealth-8);
assert.equal(current().fuel,80);
assert.equal(raider.ammo[2],1);
assert.ok(raider.health>openingHP);
assert.equal(game.land,waveLand);
for(let wave=2;wave<=3;wave++) {
  assert.equal(game.objective.wave,wave);
  dealDamage(raider,999);
  endTurn();
}
assert.equal(game.result,'Crew wins!');
startMode('survival');
for(const t of game.tanks) dealDamage(t,999);
endTurn();
assert.equal(game.result,'Draw!');
assert.equal(game.objective.wave,1);

startMode('boss',{seats:3,friendlyFire:false});
const kiln=game.tanks[1];
assert.equal(game.objective.targets[0],current().x);
assert.equal(canHit(game.tanks[2],0),false);
assert.equal(canHit(kiln,0),true);
assert.equal(kiln.fuel,0);
const warning=game.objective.targets[0];
driveTo(current(),current().x-120);
endTurn();
assert.equal(game.active,2);
endTurn();
assert.equal(game.active,1);
assert.equal(auto(),true);
assert.equal(applyInput(1,{type:'press'}),false);
kiln.power=30;
fire();
assert.equal(game.shots.filter(p=>p.mortar).length,1);
assert.equal(game.shots.find(p=>p.mortar).x,warning);
kiln.health=Math.ceil(kiln.maxHealth*.44);
finishShot();
assert.equal(game.objective.targets.length,3);
assert.equal(game.active,0);
tacticalImpact({weapon:14,owner:0,x:kiln.x,y:kiln.y},kiln);
assert.ok(kiln.disabled);
endTurn();
endTurn();
kiln.power=20;
fire();
assert.equal(game.shots.some(p=>p.mortar),false);
finishShot();
assert.equal(kiln.disabled,false);
dealDamage(kiln,9999);
endTurn();
assert.equal(game.result,'Crew wins!');

function lockSeat(index=0) {
  const seat=game.active;
  assert.ok(applyInput(seat,{type:'weapon',index}));
  assert.ok(applyInput(seat,{type:'press'}));
  for(let j=0;j<90;j++) tick();
  assert.ok(applyInput(seat,{type:'release'}));
}
startMode('volley',{seats:4,wind:'shot',weather:'current',forecastInterval:1});
const flow=game.environment.flow, wind=game.wind;
for(let i=0;i<4;i++) {
  assert.equal(game.active,i);
  assert.equal(game.shots.length,0);
  assert.equal(game.wind,wind);
  assert.equal(game.environment.cycle,0);
  assert.equal(game.tanks[0].ammo[3],1);
  lockSeat(i===0?3:0);
}
assert.equal(game.phase,'flight');
assert.equal(game.shots.length,6);
assert.equal(new Set(game.shots.map(p=>p.owner)).size,4);
assert.ok(game.shots.every(p=>p.age===0 && p.current===flow));
assert.equal(game.tanks[0].ammo[3],0);
finishShot();
assert.equal(game.environment.cycle,1);
assert.notEqual(game.environment.flow,flow);
assert.equal(game.objective.cycle,2);
assert.equal(game.active,1);
const result=JSON.stringify(game);
const physical=()=>JSON.stringify([game.tanks,game.land,game.hazards]);
const expected=physical();
assert.ok(beginReplay());
assert.equal(game.shots.length,6);
finishShot();
assert.equal(game.phase,'replayEnd');
assert.equal(physical(),expected);
restoreMatch();
assert.equal(JSON.stringify(game),result);

startMode('volley',{turnSeconds:1});
for(let i=0;i<2*TICK_RATE;i++) tick();
assert.equal(game.shots.length,0);
finishShot();
assert.equal(game.objective.cycle,2);
lockSeat();
for(let i=0;i<TICK_RATE;i++) tick();
assert.equal(game.shots.length,1);
finishShot();
assert.ok(beginReplay());
assert.equal(game.shots.length,1);
restoreMatch();
`,{structuredClone,assert});

// A lobby can run a shared-wind volley with the existing input protocol.
function volleyRoom() {
  const room=createRoom(1044,{seats:3,objective:'volley',weather:'dynamic',reactions:true});
  for(let seat=0;seat<3;seat++) {
    const packet={turn:seat,round:1,seq:1,action:{type:'press'}};
    assert.equal(room.input((seat+1)%3,packet),false);
    assert.ok(room.input(seat,packet));
    room.advance(TICK_RATE);
    assert.ok(room.input(seat,{...packet,seq:2,action:{type:'release'}}));
  }
  assert.equal(room.snapshot().state.shots.length,3);
  room.advance(TICK_RATE*15);
  assert.equal(room.snapshot().state.objective.cycle,2);
  return room.snapshot();
}
assert.deepEqual(volleyRoom(),volleyRoom());
const boss=createRoom(935,{objective:'boss',starter:'second',seats:3});
assert.equal(boss.input(1,{turn:0,round:1,seq:1,action:{type:'press'}}),false);
assert.equal(boss.snapshot().state.rules.bots,2);
console.log('Hill scoring, survival, boss telegraphs, volley planning, replay, timeouts and room determinism passed.');
