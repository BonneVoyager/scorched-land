const seatNames=['Mica','Rust','Jade','Nova','Pico','Zinc','Opal','Flux'];
const chassis = [
  {name:'Medium',health:80,fuel:320,speed:126,hint:'Balanced hull'},
  {name:'Scout',health:65,fuel:440,speed:170,hint:'Fast and light'},
  {name:'Siege',health:100,fuel:240,speed:96,hint:'Heavy hull'}
];
const gear = [
  {name:'Shield',hint:'Absorbs 15 damage'},
  {name:'Plating',hint:'20% less damage'},
  {name:'Cleats',hint:'No uphill fuel cost'},
  {name:'Chute',hint:'Softens one fall'},
  {name:'Reflector',hint:'Returns one shell'},
  {name:'Deflector',hint:'Diverts one shell'}
];
const abilities = [
  {name:'Repair',hint:'Restore 25 HP'},
  {name:'Boost',hint:'+120 fuel and climb'},
  {name:'Anchor',hint:'Ignore wind for a shot'}
];
const paints=['#ffce20','#ff5243','#56dcf6','#b193ff','#7cdf6b','#ff89bb','#ff934f','#68edc2'];

// Rules run headlessly. Effects consume events but never advance the simulation.
let game={cpu:true,rules:CASUAL}, lastShot=null, liveMatch=null;
let emit=()=>{};
const TICK_RATE=120, STEP=1/TICK_RATE;
const remainingTicks=()=>game.rules.turnSeconds*TICK_RATE-(game.clock-game.turnStart);
const current=()=>game.tanks[game.active];
function isBot(i) {
  return i>0 && (game.cpu || !!(game.rules.bots & (1<<i)));
}
function teamName(team) {
  if(isCoop(game.rules)) return team===0?'Crew':game.rules.objective==='boss'?'Kiln':'Raid';
  return game.rules.teams==='sides'?['Sun','Tide'][team]:game.players[team].name;
}
const auto=()=>isBot(game.active);
const canAim=()=>game.phase==='aim' && !auto() && !game.paused && !game.charge && !game.replaying;
const ground=x=>game.land[clamp(Math.floor(x/CELL),0,game.land.length-1)];
const windForce=(t=current())=>t.anchored?0:game.wind*8;
const gravity=()=>GRAVITY*game.rules.gravity/100;
function turnRandom(stream,seed=game.map.seed,turn=game.turn) {
  return randomStream((Math.imul(seed+1,0x9e3779b1)^Math.imul(turn+1,0x85ebca6b)^stream) || 1);
}
function windAt(rules,seed,round=1,turn=0,previous) {
  const {wind,windLimit,steadyWind}=rules;
  if(wind==='off') return 0;
  if(wind==='steady') return steadyWind;
  if(turn && (wind==='round'||(wind==='pair' && turn%2))) return previous;
  if(rules.mode==='casual' && !turn && !seed) return 8;
  const rand=turnRandom(30613 ^ (round-1)*34171,seed,turn);
  const min=Math.min(3,windLimit);
  const sign=rand()<.5?-1:1;
  const next=sign*(min+Math.floor(rand()*(windLimit-min+1)));
  return next===previous ? -next : next;
}
function updateWind() {
  const turn=game.rules.objective==='volley'?game.objective.cycle-1:game.turn;
  game.wind=windAt(game.rules,game.map.seed,game.round,turn,game.wind);
}

function freshRoster(previous=[],rules=CASUAL) {
  const players=seatNames.slice(0,rules.seats).map((name,i)=>{
    const p=previous[i];
    const ammo=weapons.map((_,j)=>!allowedWeapon(rules,j)?0:
      j===0 || rules.ammunition==='unlimited' ? -1 : rules.stock);
    return {name,ammo,credits:shopOpen(rules)?rules.credits:0,chassis:p?.chassis??0,gear:p?.gear??0,
      ability:!rules.fuel && p?.ability===1?0:p?.ability??0,paint:p?.paint??i};
  });
  // First request wins. Reserve every other requested colour before
  // reassigning duplicates, so a clash only changes the affected seats.
  const taken=new Set();
  for(const p of players) {
    if(taken.has(p.paint)) p.paint=paints.findIndex((_,i)=>!players.some(other=>other.paint===i));
    taken.add(p.paint);
  }
  return players;
}
function changeStock(player,index,delta,owned=0) {
  const weapon=weapons[index];
  if(!Number.isInteger(index)||!weapon||!index||![1,-1].includes(delta)||
     !shopOpen(game.rules)||!allowedWeapon(game.rules,index)) return false;
  const count=player.ammo[index]+delta;
  const balance=player.credits-delta*weapon.price;
  if(count<owned || count>9 || balance<0) return false;
  player.credits=balance;
  player.ammo[index]=count;
  return true;
}
function resetGame(seed, players, daily='', settings=CASUAL) {
  if(!Number.isInteger(seed)||seed<0||seed>999999) throw new RangeError('Invalid match seed');
  const rules=daily?CASUAL:normalizeRules(settings);
  if(daily || players?.length!==rules.seats) players=freshRoster(daily?[]:players||[],rules);
  liveMatch=null;
  game={cpu:daily?true:game.cpu,seed,rules,players:structuredClone(players),initial:structuredClone(players),
    score:Array(rules.teams==='sides'?2:rules.seats).fill(0),stats:players.map(newStatistics),round:1,daily,revision:game.revision||0};
  startRound(seed);
}
function nextRound(players) {
  if(game.phase!=='round') return;
  game.players=structuredClone(players);
  if(shopOpen(game.rules)) {
    for(let i=1;i<game.players.length;i++) if(isBot(i)) cpuShop(i);
  }
  game.round++;
  const rng=randomStream(Math.imul(game.round,0x9e3779b1)^game.seed);
  startRound(1+Math.floor(rng()*999999));
}
function startRound(seed) {
  lastShot=null;
  if(game.rules.mode==='casual') game.rules=casualRules(game.seed,game.round,game.rules.difficulty);
  const map=makeMap(seed,game.rules);
  const opener=game.rules.starter;
  Object.assign(game,{
    map,land:map.ridge.slice(),turn:0,phase:'aim',lastSeat:[null,null],
    active:opener==='alternate'?(game.round-1)%game.players.length:Number(opener==='second'),
    clock:0,turnStart:0,
    charge:null,drive:0,paused:false,replaying:false,time:0,shake:0,result:'',plan:null,wave:null,
    shots:[],labels:[],scars:[],supplies:[],wrecks:[],notices:[],revision:game.revision+1,
    tanks:game.players.map((p,i)=>{
      const spec=tankStats(p,game.rules);
      const equipment=game.rules.gear?p.gear:-1;
      return {seat:i,team:game.rules.teams==='sides'?i%2:i,
        x:spawnX(map,i),dir:i%2?-1:1,angle:i%2?33:56,power:map.seed?0:76,
        name:p.name,color:paints[p.paint],chassis:p.chassis,gear:equipment,ability:p.ability,
        chute:equipment===3,reflect:equipment===4,deflect:equipment===5,
        shield:equipment===0?15:0,used:false,ammo:p.ammo,weapon:0,maxHealth:spec.health,
        health:spec.health,fuel:spec.fuel,fall:0,recoil:0};
    })
  });
  initHazards();
  if(game.rules.battlefield) applyBattlefield();
  if(game.tanks.length>2) placeRoster();
  if(game.rules.battlefield) placeBattlefieldHazards();
  for(const t of game.tanks) t.y=support(t.x);
  initObjective();
  updateWind();
  initEnvironment();
  supplyTurn();
  emit('clear');
  if(auto()) prepareCPU();
}

// The simulation owns timing. A client can send a button edge, never
// a power or a duration. Pointer/key ownership stays with the local UI.
const chargeTicks=()=>game.rules.chargeMs*TICK_RATE/1000;
const chargePower=elapsed=>5+Math.floor(95*Math.min(elapsed,chargeTicks())/chargeTicks());
function updateCharge() {
  const t=current(), power=chargePower(game.clock-game.charge.start);
  if(Math.floor(power/10)>Math.floor(t.power/10)) emit('sound','charge',power);
  t.power=power;
}
function applyInput(seat,action) {
  if(!action || game.phase!=='aim'||seat!==game.active||game.paused||game.replaying||auto()) return false;
  const t=current();
  if(game.charge) {
    if(action.type==='cancel') {
      t.power=game.charge.previous;
      game.charge=null;
      return true;
    }
    if(action.type!=='release') return false;
    game.charge=null;
    fire();
    return game.phase==='flight' || game.rules.objective==='volley';
  }
  switch(action.type) {
    case 'press':
      game.charge={start:game.clock,previous:t.power};
      t.power=5;
      game.drive=0;
      return true;
    case 'drive':
      if(![-1,0,1].includes(action.dir)||action.dir && !t.fuel) return false;
      game.drive=action.dir;
      return true;
    case 'face':
      if(action.dir!==1 && action.dir!==-1) return false;
      t.dir=action.dir;
      return true;
    case 'aim':
      if(!Number.isInteger(action.angle)||action.angle<2||action.angle>88) return false;
      t.angle=action.angle;
      return true;
    case 'weapon':
      if(!Number.isInteger(action.index)||!allowedWeapon(game.rules,action.index)||!t.ammo[action.index]) return false;
      t.weapon=action.index;
      return true;
    case 'ability': return useAbility();
    default: return false;
  }
}

function useAbility() {
  const t=current();
  if (!game.rules.abilities||game.phase!=='aim'||game.paused||game.charge||t.used) return false;
  switch(t.ability) {
    case 0:
      if(t.health===t.maxHealth) return false;
      t.health=Math.min(t.maxHealth,t.health+25);
      break;
    case 1: if(!game.rules.fuel) return false; t.fuel+=120; t.boosted=true; break;
    case 2: t.anchored=true; break;
  }
  t.used=true;
  emit('sound','select');
  return true;
}
function dealDamage(t,amount,cause='',owner=game.active) {
  if(!t.health || amount<=0) return;
  const absorbed=Math.min(t.shield,amount);
  t.shield-=absorbed;
  const loss=Math.min(t.health,Math.round((amount-absorbed)*(t.gear===1 ? .8 : 1)));
  t.health-=loss;
  recordDamage(t,loss,absorbed,cause,owner);
  emit('sound','hit');
  // Only the floating readout combines rapid hits. Keep the first impact's
  // position and age so a burst updates the number without restarting it.
  const burst=game.labels.find(l=>l.seat===t.seat && l.owner===owner && l.cause===cause &&
    l.age<.35 && (l.loss===0)===(loss===0));
  if(burst) {
    burst.loss+=loss;
    burst.absorbed+=absorbed;
  } else game.labels.push({seat:t.seat,x:t.x,y:t.y-90,age:0,loss,absorbed,cause,owner});
  if(!t.health) createWreck(t);
}

// Capture the state just before triggering a volley. Replay runs the exact
// same simulation on a copy, then discards it, including ammo and score changes.
function fire() {
  if(game.phase!=='aim'||game.paused||game.charge) return;
  if(game.objective.kind==='volley' && game.replaying) return fireVolley();
  const t=current();
  if(!allowedWeapon(game.rules,t.weapon)||!t.ammo[t.weapon]||!t.power) return;
  if(game.objective.kind==='volley') return lockVolley(false);
  if(!game.replaying) lastShot=structuredClone(game);
  game.shots=[];
  launchGun(t);
}
function launchGun(t) {
  const row=game.stats[t.seat];
  row.shots++;
  row.origin=t.x;
  classFire(t);
  if(t.ammo[t.weapon]>0) t.ammo[t.weapon]--;
  game.drive=0;
  t.lastPower=t.power;
  beginAimRecord(t);
  t.recoil=1;
  game.phase='flight';
  game.shake=3;
  const p=launch(t);
  game.shots.push(p);
  if(t.weapon===3) {
    for(const delta of [-6,6]) {
      const side=launch(t,clamp(t.angle+delta,0,90));
      game.shots.push({...side,x:p.x,y:p.y});
    }
  }
  t.anchored=false;
  if(t.boss) launchMortars(t);
  emit('muzzle',p.x,p.y,Math.atan2(p.vy,p.vx));
  emit('sound','fire');
}
function beginReplay() {
  if(!lastShot||liveMatch) return false;
  liveMatch=game;
  game=structuredClone(lastShot);
  Object.freeze(game.rules);
  game.replaying=true;
  game.paused=false;
  emit('clear');
  fire();
  return true;
}
function restoreMatch() {
  if(!liveMatch) return;
  game=liveMatch;
  liveMatch=null;
  emit('clear');
}

// A team with fewer survivors still gets every other turn. Within a side,
// resume after its previous shooter, skipping tanks knocked out since then.
function nextShooter() {
  const sides=game.rules.teams==='sides', team=current().team;
  if(sides) game.lastSeat[team]=game.active;
  let seat=sides?game.lastSeat[1-team]??game.active:game.active;
  do {
    seat=(seat+1)%game.tanks.length;
  } while(!game.tanks[seat].health || (sides && game.tanks[seat].team===team));
  return seat;
}

function endTurn() {
  if(game.objective.kind==='volley' && !game.objective.firing) return lockVolley(true);
  if(resolveEnvironment()) return;
  hazardTurnEnd();
  for(const tank of game.tanks) delete tank.displacedBy;
  if(game.replaying) {
    game.phase='replayEnd';
    return;
  }
  const winner=objectiveResult();
  if(winner!==undefined) {
    if(winner!==null) game.score[winner]++;
    game.phase=game.score.includes(game.rules.wins)?'over':'round';
    game.result=winner===null?'Draw!':teamName(winner)+(game.phase==='over'?' wins!':' takes round '+game.round);
    if(game.phase==='round' && shopOpen(game.rules)) for(const p of game.players) p.credits+=game.rules.income;
    emit('sound','win');
    return;
  }
  advanceObjective();
}

function tick() {
  const dt=STEP;
  if(game.paused || !['aim','flight','settle'].includes(game.phase)) return;
  game.clock++;
  game.time+=dt;
  game.shake=Math.max(0,game.shake-27*dt);
  game.labels=game.labels.filter(l=>(l.age+=dt)<1.32);
  if(game.phase!=='aim') stepHazards(dt);
  for(const t of game.tanks) {
    t.recoil=Math.max(0,t.recoil-dt*4);
    settleTank(t,dt);
  }
  tickWrecks(dt);
  tickTactics();
  tickSupplies(dt);
  tickEnvironment(dt);
  if(game.phase==='aim') {
    if(!current().health) {
      // A fatal landing can end a round before anyone fires.
      game.charge=null;
      game.drive=0;
      game.phase='settle';
      game.delay=.75;
      return;
    }
    if(game.charge) updateCharge();
    const expired=game.rules.turnSeconds>0 && remainingTicks()<=0;
    const turn=game.turn;
    if(auto()) stepCPU(dt,expired);
    if(game.turn!==turn) return;
    if(expired && game.phase==='aim') {
      if(game.charge) applyInput(game.active,{type:'release'});
      else if(game.tanks.some(t=>t.fall || t.slide)) {
        game.drive=0;
        game.phase='settle';
        game.delay=0;
      }
      else endTurn();
    } else if(!auto() && game.drive && !game.charge) {
      driveTank(game.drive,dt);
      if(!current().fuel) game.drive=0;
    }
  } else if(game.phase==='flight') {
    const moving=game.shots;
    game.shots=[];
    for(const p of moving) advance(p,dt);
    if(!game.shots.length) {
      game.phase='settle';
      game.delay=1.22;
    }
  } else if((game.delay-=dt)<=0 && !game.tanks.some(t=>t.fall || t.slide)) endTurn();
}
