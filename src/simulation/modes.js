// Match objectives are part of the shared, replayable state. The room and
// browser use the same seat order, including planning turns in Volley.
const isCoop=r=>r.objective==='boss'||r.objective==='survival';
const objectiveNames={classic:'Last tank standing',hill:'King of the Hill',survival:'Survival',volley:'Simultaneous volleys',boss:'Co-op boss'};
const objectiveHints={
  classic:'Eliminate the other tanks or teams to win the round.',
  hill:'End your turn with only your team between the flags to score. Recover up to 320 fuel per turn.',
  survival:'Fight waves on the same scarred battlefield. The crew recovers 12 HP and 80 fuel between waves.',
  volley:'Take turns locking shots. All surviving tanks fire together in the same wind. A timeout without charging passes.',
  boss:'Dodge the Kiln’s marked strikes. At half health it starts marking three targets. EMP blocks the next barrage.'
};
function initObjective() {
  const {objective:kind,seats}=game.rules;
  const o=game.objective={kind};
  if(kind==='volley') Object.assign(o,{cycle:1,locks:[],firing:false,first:game.active});
  if(kind==='hill') {
    Object.assign(o,{x:fieldWidth()/2,radius:156,points:game.score.map(()=>0)});
    // The bell crown is steep and narrow. Extend the zone to both ledges.
    if(game.map.bell) o.radius=(game.map.bell.right-game.map.bell.left)/2+76;
  }
  if(isCoop(game.rules)) {
    for(const tank of game.tanks) tank.team=Number(tank.seat===1);
    o.crew=seats-1;
    o.wave=1;
    o.strike=0;
    o.home=game.tanks[1].x;
    setupEnemy();
    if(kind==='boss') markMortars();
  }
}

// A boss or reinforcement can change its livery only if the crew isn't using it.
function enemyColor(kind,wave,colors) {
  const preferred=paints[kind==='boss'?6:[1,3,6][(wave-1)%3]];
  return colors.some((color,i)=>i!==1 && color===preferred)?colors[1]:preferred;
}

function setupEnemy() {
  const o=game.objective, t=game.tanks[1];
  delete t.lastAim;
  const boss=o.kind==='boss';
  const base=boss?o.crew*(105+13*(o.crew-1)):(32+o.wave*16)*(o.crew+.1*(o.crew-1)**2);
  const chassisId=boss?2:[1,0,2][(o.wave-1)%3];
  t.maxHealth=Math.round(base*game.rules.hull/100);
  Object.assign(t,{
    name:boss?'Kiln':'Raid',boss,chassis:chassisId,health:t.maxHealth,
    gear:-1,reflect:false,deflect:false,chute:false,chuteOpen:false,
    shield:0,disabled:false,used:true,boosted:false,anchored:false,
    fall:0,slide:0,dropFrom:null,recoil:0,weapon:0,dir:-1,angle:33,
    fuel:boss?0:Math.round(chassis[chassisId].fuel*game.rules.fuel/100),
    color:enemyColor(o.kind,o.wave,game.tanks.map(tank=>tank.color))
  });
  // Each reinforcement enters with a fresh magazine and no spent passives.
  if(!boss && o.wave>1) {
    t.ammo=game.players[1].ammo=freshRoster([],game.rules)[1].ammo;
    t.drove=t.unbraced=false;
    let fallback;
    const width=fieldWidth();
    for(let d=0;d<width;d+=CELL) for(const sign of [-1,1]) {
      const x=o.home+sign*d;
      if(x<54 || x>width-54 || bellColumn(Math.floor(x/CELL)) ||
         game.tanks.some(other=>other!==t && other.health && Math.abs(other.x-x)<115)) continue;
      const y=support(x);
      fallback??={x,y};
      if(Math.abs(y-ground(x-30))>36 || Math.abs(y-ground(x+30))>36 || touchesPool('lava',x,y)) continue;
      t.x=x;t.y=y;
      return;
    }
    if(fallback) Object.assign(t,fallback);
  }
}

function markMortars() {
  const o=game.objective;
  const crew=game.tanks.filter(t=>t.team===0 && t.health);
  if(!crew.length) {o.targets=[];return;}
  const target=crew[o.strike%crew.length];
  const boss=game.tanks[1];
  o.targets=(boss.health*2<=boss.maxHealth?[-128,0,128]:[0]).map(dx=>clamp(target.x+dx,35,fieldWidth()-35));
}
// Telegraph one cycle in advance. These shells fall vertically and can be
// intercepted by raised terrain, reflectors and the bronze bell.
function launchMortars(t) {
  const o=game.objective;
  if(!t.boss || t.disabled) return;
  for(const x of o.targets) game.shots.push({x,y:1,vx:0,vy:130,ax:0,age:0,owner:t.seat,
    weapon:0,child:false,mortar:true});
}

function coopShooter() {
  const crew=game.tanks.filter(t=>t.team===0 && t.health);
  if(game.active===1) return crew[0].seat;
  return crew.find(t=>t.seat>game.active)?.seat??1;
}
function hillOwner() {
  const {x,radius}=game.objective;
  const present=new Set(game.tanks.filter(t=>t.health && !t.fall && Math.abs(t.x-x)<=radius).map(t=>t.team));
  return present.size===1?[...present][0]:null;
}
function planHillMove(t,style,target,timeToDrive) {
  const {x,radius}=game.objective, delta=x-t.x;
  if(Math.abs(delta)<radius-25 && !touchesPool('lava',t.x,t.y)) {
    planTurn();
    return true;
  }
  if(!timeToDrive || !t.fuel) return false;
  const travel=clamp((Math.abs(delta)-radius*.5)/chassis[t.chassis].speed,.18,2.8);
  game.plan={travel,dir:Math.sign(delta)||t.dir,style,target:target.seat};
  return true;
}

// Return a winning team, null for a draw, or undefined to keep playing.
function objectiveResult() {
  const o=game.objective;
  const survivors=new Set(game.tanks.filter(t=>t.health).map(t=>t.team));
  if(!survivors.size) return null;
  if(o.kind==='survival' && !survivors.has(1) && o.wave<game.rules.waves) {
    o.wave++;
    for(const t of game.tanks) if(t.health) {
      t.health=Math.min(t.maxHealth,t.health+12);
      const full=tankStats(t,game.rules).fuel;
      if(t.fuel<full) t.fuel=Math.min(t.fuel+80,full);
    }
    setupEnemy();
    clearWrecksAt(game.tanks[1].x);
    o.spawnAt=game.time;
    o.reinforced=true;
    emit('sound','turn');
    return;
  }
  if(survivors.size===1) return [...survivors][0];
  if(o.kind==='hill') {
    const owner=hillOwner();
    if(owner===current().team && current().health) {
      o.points[owner]++;
      emit('sound','select');
      if(o.points[owner]>=game.rules.holdTurns) return owner;
    }
  }
  if(o.kind==='boss' && game.active===1) {
    current().disabled=false;
    o.strike++;
    markMortars();
  }
}

function cycleSeat(after,exclude=[]) {
  for(let n=1;n<=game.tanks.length;n++) {
    const i=(after+n)%game.tanks.length;
    if(game.tanks[i].health && !exclude.includes(i)) return i;
  }
  return -1;
}

function takeTurn(seat,newCycle) {
  game.active=seat;
  game.turn++;
  game.turnStart=game.clock;
  game.drive=0;
  game.charge=null;
  game.phase='aim';
  game.plan=null;
  const t=current();
  if(!t.ammo[t.weapon]) t.weapon=0;
  if(newCycle) {
    updateWind();
    environmentTurn();
    supplyTurn();
  }
  if(game.rules.objective==='hill') {
    const capacity=tankStats(t,game.rules).fuel;
    if(t.fuel<capacity) t.fuel=Math.min(capacity,t.fuel+320);
  }
  if(auto()) prepareCPU();
  emit('sound','turn');
}

function lockVolley(pass) {
  const o=game.objective;
  o.locks.push({seat:game.active,pass});
  const next=cycleSeat(game.active,o.locks.map(p=>p.seat));
  if(next>=0 && new Set(game.tanks.filter(t=>t.health).map(t=>t.team)).size>1) {
    takeTurn(next,false);
    return;
  }
  o.firing=true;
  const shooters=o.locks.filter(p=>!p.pass && game.tanks[p.seat].health);
  if(!shooters.length) {
    game.phase='settle';
    game.delay=.25;
    return;
  }
  // Snapshot all locked guns before any ammunition, recoil or shots change.
  game.phase='aim';
  game.charge=null;
  game.drive=0;
  lastShot=structuredClone(game);
  fireVolley();
}
function fireVolley() {
  game.shots=[];
  for(const p of game.objective.locks) {
    const t=game.tanks[p.seat];
    if(!p.pass && t.health) launchGun(t);
  }
}

function advanceObjective() {
  const o=game.objective;
  let next;
  if(o.kind==='volley') {
    o.locks=[];
    o.firing=false;
    o.cycle++;
    next=o.first=cycleSeat(o.first);
  } else if(isCoop(game.rules)) {
    next=o.reinforced?cycleSeat(-1,[1]):coopShooter();
    o.reinforced=false;
  } else next=nextShooter();
  takeTurn(next,true);
}
