// The viewport and atlas keep their original size. Every physics calculation
// uses the active field, with the same distances and units at every size.
const W = mapSizes.standard, H = 941, CELL = 4, GRAVITY = 500, RAD = Math.PI / 180;
const fieldWidth=()=>game.map?.width??W;
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
// Measure the mount and muzzle once in right-facing tank coordinates.
// The renderer reflects the same local rotation that launch() uses here.
const gunMount={x:12,y:-44,angle:56,dx:49,dy:-56};
function barrel(t, angle = t.angle) {
  const {dx,dy}=gunMount;
  const pinX=t.x+t.dir*gunMount.x, pinY=t.y+gunMount.y;
  const rotation=(gunMount.angle-angle)*RAD;
  const cos=Math.cos(rotation), sin=Math.sin(rotation);
  return {pinX, pinY, rotation,
    x:pinX+t.dir*(dx*cos-dy*sin),
    y:pinY+dx*sin+dy*cos};
}

function launch(t, angle=t.angle, power=t.power) {
  const {x,y} = barrel(t,angle);
  const speed = power*10.1;
  return {x, y, vx:t.dir*speed*Math.cos(angle*RAD), vy:-speed*Math.sin(angle*RAD),
    age:0, ax:windForce(t), weapon:t.weapon, child:false, owner:t.seat??game.active,
    current:t.anchored?0:game.environment?.flow||0};
}

// One observation per trigger pull. The intended target is frozen at launch
// so driving after a miss cannot change what the shot taught the shooter.
function beginAimRecord(t) {
  const plan=t.pendingAim;
  delete t.pendingAim;
  let target=plan && game.tanks[plan.target];
  if(!target) for(const other of game.tanks) {
    if(!other.health || other.team===t.team || (other.x-t.x)*t.dir<=0) continue;
    if(!target || Math.abs(other.x-t.x)<Math.abs(target.x-t.x)) target=other;
  }
  t.lastAim={originX:t.x,originY:t.y,dir:t.dir,wind:game.wind,weapon:t.weapon,
    target:target?.seat??null,targetX:target?.x??null,targetY:target?.y??null,
    x:null,y:null,hit:false,...plan};
}

function recordImpact(p,direct) {
  const t=game.tanks[p.owner], aim=t?.lastAim;
  if(!aim || aim.hit || p.mortar || p.returned) return;
  const hit=!!direct && direct.team!==t.team;
  // Salvo and Cluster can make several craters. Prefer a direct hit,
  // otherwise keep the point closest to the tank we were aiming for.
  if(!hit && aim.x!==null && (aim.targetX===null ||
    Math.abs(aim.x-aim.targetX)<=Math.abs(p.x-aim.targetX))) return;
  aim.x=p.x;
  aim.y=p.y;
  aim.hit=hit;
}

function impact(p, direct) {
  recordImpact(p,direct);
  if(direct) recordDirectHit(p,direct);
  if(p.mortar) return explode(p.x,p.y,62,24,direct,'mortar',p.owner);
  const w = weapons[p.weapon];
  if(p.weapon>=6 && ![8,9,15].includes(p.weapon) && tacticalImpact(p,direct)) return;
  const cause=p.weapon===9?'harpoon':p.weapon===15?'shockwave':'';
  explode(p.x,p.y,w.radius,w.damage,direct,cause,p.owner);
}

// A returning shot can still hit its own gunner. The owner is a seat
// number, so mines and reflected shots keep their team across turns.
function canHit(t,owner=game.active) {
  const gunner=game.tanks[owner];
  return !gunner || t===gunner || game.rules.friendlyFire || t.team!==gunner.team;
}

// A later shell in a volley can hit a falling tank without changing its
// landing. Only a push or an actual change in footing transfers credit.
function creditDrops(floors,owner) {
  for(const t of game.tanks) {
    if(t.health && support(t.x)>floors[t.seat]) t.displacedBy=owner;
  }
}

function explode(x,y,r,damage,direct=null,cause='',owner=game.active) {
  const shock=cause==='shockwave', gunner=game.tanks[owner];
  game.shake = Math.max(game.shake, r*.096);
  emit('blast',x,y,shock?r*.25:r);
  emit('sound',shock?'shockwave':'impact');
  const force=game.rules.knockback/100;
  const floors=game.tanks.map(t=>support(t.x));
  for (const t of game.tanks) {
    if (!t.health || (cause!=='gas' && cause!=='collapse' && !canHit(t,owner))) continue;
    const d = Math.hypot(x-t.x, y-(t.y-24));
    const strength=t===direct?1:clamp(1-(d-24)/(1.12*r),0,1);
    const amount=Math.round(damage*strength);
    if(amount) dealDamage(t,amount,cause,owner);
    if(!strength || !t.health) continue;
    // Control weapons still displace tanks with ordinary blast force off.
    const outward=Math.sign(t.x-x) || -t.dir;
    let impulse=outward*strength*(shock ? 560*(force||1) : 360*force);
    if(cause==='harpoon' && t===direct && gunner && t!==gunner) {
      t.pullAt=game.time;
      t.pullFrom=gunner.x;
      impulse=Math.sign(gunner.x-t.x)*480*(force||1);
    }
    if(impulse && !classBrace(t)) {
      t.displacedBy=owner;
      t.slide=clamp((t.slide||0)+impulse,-780,780);
    }
  }
  interactWithSupplies(x,y,r,cause,owner);
  if(shock) {
    shatterPool(x,y,r,owner);
    creditDrops(floors,owner);
    game.wave={x,y,r,at:game.time};
    return;
  }
  breakFeature(x,y,r,owner);
  // Remove earth under the lower arc. Unsupported dirt settles immediately.
  for (let i=0; i<game.land.length; i++) {
    const dx = i*CELL-x;
    if (Math.abs(dx) >= r || fixedColumn(i)) continue;
    const floor=craterFloor(i,y,r,dx);
    if (floor <= game.land[i]) continue;
    game.land[i] = floor;
    game.scars[i] = game.time;
  }
  game.revision++;
  creditDrops(floors,owner);
  onCrater(x,y,r,owner);
}

function ricochet(p,prevX,prevY) {
  // Reflect off the local slope, ignoring single-pixel steps in the ridge.
  const slope = clamp((ground(p.x+16)-ground(p.x-16))/32,-1.4,1.4);
  const len = Math.hypot(slope,1);
  const tangent = (p.vx+p.vy*slope)/len*.73;
  const rebound = Math.max(100,(p.vy-p.vx*slope)/len*.47);
  p.vx = (tangent+rebound*slope)/len;
  p.vy = (tangent*slope-rebound)/len;
  p.x = prevX;
  p.y = prevY-4;
  p.bounces = (p.bounces || 0)+1;
  emit('muzzle',p.x,p.y,Math.atan2(p.vy,p.vx));
  emit('sound','aim');
}

function burrow(p,dt) {
  const width=fieldWidth();
  p.x = clamp(p.x+p.vx*dt,0,width-1);
  p.y = Math.min(793,p.y+p.vy*dt);
  p.drill -= dt;
  if (p.y<ground(p.x) || strikeLandmark(p) || p.drill<=0 || p.y>=793 || p.x===0 || p.x===width-1) {
    impact(p);
    return;
  }
  game.shake = 1.5;
  emit('trail',p.x,p.y);
  game.shots.push(p);
}

// Preview and CPU prediction observe the same terminal events as live shells.
// A wrap or rebound preserves the unused distance beyond the boundary.
function shotBoundary(p) {
  if(p.age>=14) return 'exit';
  const {walls,ceiling}=game.rules;
  const width=fieldWidth();
  if(p.x<0 || p.x>=width) {
    if(walls==='open') return 'exit';
    if(walls==='solid') {
      p.x=clamp(p.x,0,width-1);
      return 'impact';
    }
    if(walls==='wrap') p.x=(p.x+width)%width;
    else {
      p.x=clamp(p.x<0?-p.x:2*width-p.x,0,width-.001);
      p.vx*=-.85;
    }
  }
  if(p.y<0 && ceiling!=='open') {
    if(ceiling==='solid') {
      p.y=0;
      return 'impact';
    }
    p.y=-p.y;
    p.vy*=-.85;
  }
}

function stepBallistic(p,dt=STEP,live=false) {
  // Linear air resistance. Full drag has a three-second damping time.
  const drag=game.rules.drag/300;
  // The moving high-altitude band eases into still air below it. Sampling
  // the flow at launch keeps bursts and concurrent volleys in the same gust.
  const ax=p.ax-drag*p.vx+(p.current||0)*clamp((418-p.y)/150,0,1);
  let ay=gravity();
  for(const vent of game.hazards.vents) {
    if(!vent.active || p.x<vent.left || p.x>=vent.right || p.y<vent.top || p.y>=vent.bottom) continue;
    // A crossing shell receives a short upward kick. Near-vertical shots
    // still fall back through the plume instead of hovering at its top.
    ay-=Math.min(780,ay*.5+Math.abs(p.vx)*1.25);
    break;
  }
  ay-=drag*p.vy;
  p.age += dt;
  p.x += (p.vx + ax*dt/2)*dt;
  p.y += (p.vy + ay*dt/2)*dt;
  p.vx += ax*dt;
  p.vy += ay*dt;
  return shotBoundary(p) || (game.hazards.feature ? featureContact(p,live) : undefined) ||
    (game.wrecks.length ? wreckContact(p,live) : undefined);
}

function hitTank(p) {
  const hit=game.tanks.find(t=>t.health && canHit(t,p.owner) &&
    (t.seat!==(p.ignore??p.owner) || p.age>(p.clearAt??.18)) &&
    Math.abs(t.x-p.x)<46 && p.y>t.y-50 && p.y<t.y+2);
  if(!hit) return false;
  if(hit.seat===p.owner || (!hit.reflect && !hit.deflect)) {
    impact(p,hit);
    return true;
  }
  // Reverse a reflected trajectory at the point of contact. The guard
  // gets a short clearance interval, without restarting the shell lifetime.
  hit.guardAt=game.time;
  hit.guardKind=hit.reflect?'reflect':'deflect';
  if(hit.reflect) {
    hit.reflect=false;
    p.owner=hit.seat;
    p.returned=true;
    p.vx=-p.vx;
    p.vy=p.rolling?-190:-p.vy;
  } else {
    hit.deflect=false;
    p.vy=-Math.max(260,Math.abs(p.vy)*.8);
  }
  p.rolling=false;
  p.ignore=hit.seat;
  p.clearAt=p.age+.18;
  emit('muzzle',p.x,p.y,Math.atan2(p.vy,p.vx));
  emit('sound','aim');
  game.shots.push(p);
  return true;
}

function rollerSlope(x) {
  return (ground(x+12)-ground(x-12))/24;
}
function roll(p,dt) {
  const slope=rollerSlope(p.x);
  const acceleration=gravity()*slope/Math.hypot(1,slope);
  p.vx=clamp(p.vx+acceleration*dt,-360,360);
  p.vx-=Math.sign(p.vx)*Math.min(Math.abs(p.vx),80*dt);
  p.x+=p.vx*dt;
  p.age+=dt;
  const event=shotBoundary(p);
  if(event==='exit') return;
  const y=ground(p.x)-4;
  // Strike a cliff at the incoming height instead of jumping to its top.
  if(event || strikeLandmark(p) || y<p.y-4) return impact(p);
  p.y=y;
  if(wreckContact(p,true)) return impact(p);
  if(hitTank(p)) return;
  if(p.age>=p.rollUntil || Math.abs(p.vx)<8 || stickyGround(p.x)) return impact(p);
  if(Math.floor(p.age*30)!==Math.floor((p.age-dt)*30)) emit('trail',p.x,p.y);
  game.shots.push(p);
}

function advance(p,dt) {
  if (p.drill) return burrow(p,dt);
  if (p.rolling) return roll(p,dt);
  const prevX = p.x, prevY = p.y;
  const event=stepBallistic(p,dt,true);
  if(event==='exit') return;
  if(event==='impact') return impact(p);
  if (p.weapon===1 && !p.child && p.vy >= 0) {
    emit('sound','split');
    for (let n=-2; n<=2; n++) {
      game.shots.push({...p, child:true, vx:p.vx + n*57, vy:Math.abs(n)*11});
    }
    return;
  }
  if(hitTank(p)) return;
  if (p.y>=ground(p.x)) {
    const fixed=strikeLandmark(p);
    if (p.weapon===4 && (p.bounces || 0)<2) {
      ricochet(p,prevX,prevY);
    } else if (p.weapon===5 && !fixed) {
      // Cut into the hill, then detonate on the far face or when the fuse expires.
      p.drill = .42;
      p.vx = 260*p.vx/Math.hypot(p.vx,p.vy);
      p.vy = 110;
      emit('muzzle',p.x,p.y,Math.atan2(-p.vy,-p.vx));
      emit('sound','split');
    } else if(p.weapon===8 && !fixed && !stickyGround(p.x)) {
      const direction=Math.sign(rollerSlope(p.x)) || Math.sign(p.vx) || 1;
      p.rolling=true;
      p.rollUntil=p.age+2.6;
      p.vx=direction*clamp(Math.abs(p.vx)*.42,120,280);
      p.vy=0;
      p.y=ground(p.x)-4;
    } else return impact(p);
  }
  if (Math.floor(p.age*60) !== Math.floor((p.age-dt)*60)) emit('trail',p.x,p.y);
  game.shots.push(p);
}


function support(x) {
  return Math.min(ground(x-19),ground(x),ground(x+19));
}

function freeTrack(t,x) {
  if(x<54 || x>fieldWidth()-54) return false;
  return !game.tanks.some(other=>other!==t && other.health &&
    Math.abs(other.x-x)<115 && Math.abs(other.x-x)<Math.abs(other.x-t.x));
}

function slideTank(t,dt) {
  const x=t.x+t.slide*dt;
  if(!t.health || !freeTrack(t,x) || t.y-support(x)>26 || (stickyGround(x) && t.y>=support(x)-8)) {
    t.slide=0;
    return;
  }
  t.x=x;
  const friction=t.fall ? 160 : isIcy(x)?240:720;
  t.slide-=Math.sign(t.slide)*Math.min(Math.abs(t.slide),friction*dt);
}

function landingDamage(drop) {
  return Math.max(0,Math.floor((drop*game.rules.gravity/100-36)/4));
}

function settleTank(t,dt) {
  if(t.slide) slideTank(t,dt);
  const floor=support(t.x);
  if(t.y<floor) {
    if(!t.fall) t.dropFrom=t.y;
    if(t.health && t.chute && game.rules.fallDamage && landingDamage(floor-t.dropFrom)>0) {
      t.chute=false;
      t.chuteOpen=true;
      emit('sound','split');
    }
    const acceleration=900*game.rules.gravity/100;
    if(t.chuteOpen) {
      t.fall=Math.min(96,t.fall+acceleration*dt);
      t.y+=t.fall*dt;
    } else {
      t.y+=(t.fall+.5*acceleration*dt)*dt;
      t.fall+=acceleration*dt;
    }
    if(t.y<floor) return;
  }
  t.y=floor;
  if(!t.fall) return;
  // Impact energy scales with gravity and the actual drop, even if a
  // landslide or a second shell changes the floor during the fall.
  const drop=Math.max(0,floor-t.dropFrom);
  t.fall=0;
  t.dropFrom=null;
  if(t.chuteOpen) {
    t.chuteOpen=false;
    return;
  }
  const damage=landingDamage(drop);
  if(t.health && damage>0 && game.rules.fallDamage) {
    game.shake=Math.max(game.shake,Math.min(8,2+damage*.25));
    emit('landing',t.x,t.y);
    dealDamage(t,damage,'fall');
  }
}
function driveTank(dir,dt) {
  const t=current();
  if(t.slide || t.y<support(t.x)) return false;
  const distance=chassis[t.chassis].speed*dt*(stickyGround(t.x) ? .5 : 1), x=t.x+dir*distance;
  if(!freeTrack(t,x) || t.fuel<=0) return false;
  const rise=Math.max(0,support(t.x)-support(x));
  // Steep banks cost extra. A boost can climb a sheer crater wall.
  if(rise>26 && !t.boosted && t.gear!==2) return false;
  const cost=(distance+(t.gear===2?0:rise*.64))*classDrag(t)*terrainGrip(t,x);
  if(cost>t.fuel) {t.fuel=0;return false;}
  t.fuel-=cost;
  t.x=x;
  classDrive(t,distance);
  // Treads follow little bumps. Driving off a ledge must leave the tank
  // airborne so that the normal landing rules apply.
  const floor=support(x);
  if(floor-t.y<=2*CELL) t.y=floor;
  return true;
}
