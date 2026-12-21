const botStyles=['sniper','engineer','hunter','gambler','survivor','rookie'];
// Range half-width (px), wind and slope estimation errors, and the chance
// of a late release. Only the plan is approximate. Shell physics stay exact.
const botSkills={
  rookie:   {range:270,wind:.46,slope:.38,late:.32,steps:16000},
  standard: {range:146,wind:.29,slope:.24,late:.18,steps:32000},
  veteran:  {range:107,wind:.16,slope:.12,late:.09,steps:48000},
  nightmare:{range:67, wind:.05,slope:.05,late:.03,steps:96000}
};
function botStyle(seat) {
  const {seats,personality}=game.rules;
  // Preserve the familiar all-round opponent in a two-tank duel.
  return personality==='mixed' && seats>2 ? botStyles[(seat-1)%botStyles.length] : personality;
}

function botTarget(style) {
  const t=current(), enemies=game.tanks.filter(p=>p.health && p.team!==t.team);
  if(style==='gambler' || style==='rookie') return enemies[Math.floor(turnRandom(2129)()*enemies.length)];
  function rank(p) {
    const distance=Math.abs(p.x-t.x);
    if(game.rules.objective==='hill' && Math.abs(p.x-game.objective.x)<=game.objective.radius) return distance-fieldWidth();
    if(style==='sniper') return p.health+p.shield+distance*.015-(t.lastAim?.target===p.seat?20:0);
    if(style==='engineer') return p.y+distance*.08; // undermine a high perch
    return distance;
  }
  return enemies.reduce((best,p)=>rank(p)<rank(best)?p:best);
}

// A tank learns only from its own fire. A full tank length of movement
// loses the range. Small moves and changing wind degrade it progressively.
function ranging(t,target) {
  const a=t.lastAim;
  if(!a || a.target!==target.seat || a.dir!==t.dir || a.bias==null ||
    a.x===null || a.utility || a.weapon===17) return {focus:0,correction:0};
  const motion=Math.abs(target.x-a.targetX)/92+Math.abs(t.x-a.originX)/230+
    (Math.abs(target.y-a.targetY)+Math.abs(t.y-a.originY))/210;
  const changedWind=Math.abs(game.wind-a.wind);
  const confidence=Math.max(0,1-motion)*Math.max(0,1-changedWind/24);
  const focus=Math.min(2,a.focus+1)*confidence;
  // Subtract the actual miss from the previous estimate. Don't infer a
  // huge correction from a blocked shot or a bouncing shell.
  const miss=a.hit?0:clamp(a.x-a.targetX,-240,240);
  const correction=(a.bias-.78*miss)*confidence*.66;
  return {focus,correction};
}

function estimateShot(t,target,style) {
  const skill=botSkills[game.rules.difficulty], distance=Math.abs(target.x-t.x);
  const {focus,correction}=ranging(t,target);
  const error=turnRandom(721), handling=turnRandom(9127);
  const experience=1-.32*focus;
  const factor=style==='sniper'?.36:style==='rookie'?1.32:1;
  const radius=Math.min(skill.range*factor,distance*.36);
  const bias=(error()*2-1)*radius*experience+clamp(correction,-radius*.45,radius*.45);
  const slope=(target.y-t.y)*skill.slope*(handling()*2-1)*experience;
  const windRead=1-skill.wind*handling()*experience;
  const late=handling()<skill.late*experience*(style==='rookie'?1.6:1);
  return {focus,bias,slope,windRead,extraPower:late?1+Math.floor(handling()*3):0};
}

// A closed-form parabola cannot see plumes, drag or bouncing boundaries.
// Cap the work per turn even for custom maps with very long return arcs.
function traceError(p,x,y,obstacles,budget) {
  let closest=Infinity;
  for(let i=0;i<960 && budget.steps>0 && p.y<ground(p.x);i++) {
    budget.steps--;
    const d=(p.x-x)**2+(p.y-y)**2;
    if(d<closest) closest=d;
    if(i%2===0) for(const t of obstacles) {
      if(Math.abs(p.x-t.x)<46 && p.y>t.y-50 && p.y<t.y+2) {
        return Math.sqrt(closest)+(t.team===current().team?180:0);
      }
    }
    if(stepBallistic(p)) break;
  }
  return Math.sqrt(closest);
}

function arcError(p,aimX,aimY,target,obstacles,best) {
  const g=gravity(), det=p.vy*p.vy+2*g*(aimY-p.y);
  if(det<0) return Infinity;
  const time=(Math.sqrt(det)-p.vy)/g;
  const error=Math.abs(p.x+p.vx*time+p.ax*time*time/2-aimX);
  if(error>=best) return error;
  const dir=current().dir;
  for(let s=0;s<time;s+=.04) {
    const x=p.x+p.vx*s+p.ax*s*s/2;
    if(dir*(target.x-x)<70) break;
    const y=p.y+p.vy*s+g*s*s/2;
    if(y>=ground(x)) return error+Math.abs(x-target.x);
    for(const t of obstacles) {
      if(Math.abs(x-t.x)<46 && y>t.y-50 && y<t.y+2) {
        return error+Math.abs(x-target.x)+(t.team===current().team?180:0);
      }
    }
  }
  return error;
}

// Include follow-up turns in the solver's longest power band. Maximum
// drag and gravity can keep a target out of reach even after advancing.
const distantDuel=(t,target)=>fieldWidth()>W && Math.abs(target.x-t.x)>=850;

// Check the actual impact before spending a Blink on a shot that falls
// far short. Reject any site where Blink would have to search for a pad.
function safeBlink(t,target,angle,power) {
  if(!t.ammo[17] || t.boss || game.rules.objective!=='classic') return false;
  if(game.rules.turnSeconds && remainingTicks()<chargeTicks()+.6*TICK_RATE) return false;
  const p=launch(t,angle,power);
  for(let i=0;i<960;i++) {
    if(stepBallistic(p)) return false;
    if(game.tanks.some(u=>u.health && u!==t && Math.abs(u.x-p.x)<46 && p.y>u.y-50 && p.y<u.y+2)) return false;
    if(p.y<ground(p.x)) continue;
    const x=Math.round(p.x), y=support(x);
    if((x-t.x)*t.dir<400 || (target.x-x)*t.dir<280 || bellColumn(Math.floor(x/CELL))) return false;
    if(game.tanks.some(u=>u.health && Math.abs(u.x-x)<150)) return false;
    if(Math.abs(y-ground(x-34))>24 || Math.abs(y-ground(x+34))>24) return false;
    if(hammerThreat(x,y) || touchesPool('water',x,y) || touchesPool('lava',x,y)) return false;
    if(game.hazards.mines.some(m=>Math.abs(m.x-x)<110)) return false;
    if(game.environment?.trees.some(tree=>tree.lit!==null && !tree.spent && Math.abs(tree.x-x)<90)) return false;
    const warning=game.environment?.forecast;
    return !warning || warning.remaining>1 || Math.abs(warning.x-x)>155;
  }
  return false;
}

function botWeapon(t,target,style,error,random) {
  const protectedHull=target.reflect || target.deflect;
  const lethal=Math.floor(weapons[0].damage*(target.gear===1?.8:1));
  const finish=!protectedHull && error<18 && target.health+target.shield<=lethal;
  // Experienced pilots take a clear finishing shot before trying a setup.
  if(['veteran','nightmare'].includes(game.rules.difficulty) && finish) return 0;
  if(style==='rookie') {
    const options=[0,1,3,4,8,11,12,15,16].filter(i=>t.ammo[i]);
    return options[Math.floor(random()*options.length)];
  }
  if(style==='gambler') {
    // Bank a shot, roll it downhill or set up a chain reaction.
    const options=[4,8,9,10,11,12,15,16,1,17].filter(i=>t.ammo[i] && !(i===17 && (t.boss || distantDuel(t,target))));
    if(!options.length) return 0;
    return options[Math.floor(random()*options.length)];
  }
  if(protectedHull && t.ammo[3]) return 3;
  if(target.boss) {
    if(target.health<=weapons[0].damage && error<18) return 0;
    if(target.health*2<=target.maxHealth && !target.disabled && t.ammo[14]) return 14;
  }
  if(style==='mixed' && !t.lastAim) return 0;
  // Use the same pool connectivity and friendly fire rules as the shot.
  if((style==='engineer' || style==='mixed') && t.ammo[13]) {
    const pool=connectedWater(poolContact('water',target.x,target.y));
    if(pool && !game.tanks.some(other=>other.health && other.team===t.team &&
       canHit(other,t.seat) && poolContact('water',other.x,other.y,...pool)>=0)) return 13;
  }
  const braced=hasClass(target,2) && !target.unbraced;
  if(t.ammo[15] && !braced && game.rules.objective==='hill' &&
      Math.abs(target.x-game.objective.x)<=game.objective.radius) return 15;
  if(style==='engineer') {
    if(t.ammo[15] && !braced && isIcy(target.x)) return 15;
    // Invest a turn in flooding a basin only if the follow-up shot is stocked.
    if(t.ammo[12] && t.ammo[13] && !touchesPool('water',target.x,target.y) &&
       Math.max(ground(target.x-150),ground(target.x+150))<target.y-18) return 12;
    return [2,5,11,8].find(i=>t.ammo[i])??0;
  }
  if(error>170 && t.ammo[5]) return 5;
  if(style==='sniper') return (target.shield || protectedHull) && t.ammo[14]?14:0;
  if(style==='hunter') return [3,9,8,1].find(i=>t.ammo[i] && !(braced && i===9))??0;
  if(style==='survivor') return [14,15,5].find(i=>t.ammo[i] && (i!==14 || target.shield) &&
    (i!==15 || (!braced && Math.abs(t.x-target.x)<400)))??0;
  // Save limited ammunition when an accurate free hit should finish a tank.
  if(finish) return 0;
  // Aim control weapons at ground the opponent can actually be forced onto.
  const toward=Math.sign(t.x-target.x);
  const trap=x=>poolAt(x)==='lava' || (game.rules.fallDamage && !target.chute && support(x)-target.y>75);
  if(!braced && t.ammo[9] && trap(target.x+toward*140)) return 9;
  if(!braced && t.ammo[15] && (isIcy(target.x) || trap(target.x-toward*170))) return 15;
  const options=[0,1,2,3,4,5,8].filter(i=>t.ammo[i]);
  if(t.ammo[11] && !poolAt(target.x) && Math.max(ground(target.x-90),ground(target.x+90))<target.y)
    options.push(11);
  if(t.ammo[16] && target.fuel && !hasClass(target,1) && !game.hazards.mines.some(m=>Math.abs(m.x-target.x)<120))
    options.push(16);
  return options[Math.floor(random()*options.length)];
}

function cpuAimTicks() {
  const seconds=game.rules.turnSeconds;
  return Math.round((seconds?Math.min(.6,seconds*.15):.6)*TICK_RATE);
}

// Tactical shots don't supply a range correction for the enemy hull.
function fieldShot(t,target,style) {
  if(style==='survivor' && t.health<=t.maxHealth*.55 && t.ammo[6] &&
     Math.abs(t.x-target.x)>390 && t.lastAim?.weapon!==6) {
    const x=t.x+t.dir*168;
    if(ground(x)>t.y-60 && ground(x)<t.y+64 && !fixedColumn(Math.floor(x/CELL)) &&
       !game.tanks.some(other=>other.health && Math.abs(other.x-x)<115))
      return {x,weapon:6};
  }
  if(style==='gambler') {
    const pocket=game.hazards.gas.find(p=>!p.spent && Math.abs(p.x-target.x)<175 &&
      Math.abs(p.x-t.x)>235 && !game.tanks.some(u=>u.health && u.team===t.team && Math.abs(u.x-p.x)<175));
    if(pocket) return {x:pocket.x,weapon:t.ammo[5]?5:0};
    if(t.ammo[13] && connectedWater(poolContact('water',target.x,target.y))) return {x:target.x,weapon:13};
  }
}

function planTurn(canAdvance=false) {
  const random=turnRandom(3121), style=botStyle(game.active);
  const t=current(), target=botTarget(style);
  t.dir=target.x<t.x?-1:1;
  const obstacles=game.tanks.filter(p=>p.health && p!==t && p!==target && canHit(p));
  const tactic=fieldShot(t,target,style);
  const distance=Math.abs((tactic?.x??target.x)-t.x);
  const distant=!tactic && distantDuel(t,target);
  const {difficulty}=game.rules;
  const rookie=difficulty==='rookie', veteran=difficulty==='veteran'||difficulty==='nightmare';
  const estimate=estimateShot(t,target,style);
  const aimX=tactic?tactic.x+clamp(estimate.bias,-25,25):target.x+estimate.bias;
  const aimY=tactic?ground(tactic.x):target.y-25+estimate.slope;
  const plumes=game.hazards.vents.some(v=>v.active);
  const {drag,walls,ceiling}=game.rules;
  const feature=game.hazards.feature;
  const stepped=plumes || game.environment?.flow || drag>0 || walls!=='open' || ceiling!=='open' ||
    feature?.kind==='forge' || feature?.kind==='pinball' || game.wrecks.length>0;
  const budget={steps:botSkills[difficulty].steps};
  let angle=plumes?20+Math.floor(random()*23):40+Math.floor(random()*17);
  if(style==='hunter') angle=24;
  if(style==='gambler') angle=50+Math.floor(random()*28);
  // A veteran considers the remaining charge time *after* driving and
  // aiming. The others may have to release short when the timer runs out.
  const maxPower=veteran && game.rules.turnSeconds ? chargePower(Math.max(0,remainingTicks()-cpuAimTicks())) : 100;
  let power=Math.min(76,maxPower), best=Infinity;
  const minPower=Math.min(maxPower,distance<500?8:distance<850?20:36);
  const elevations=[angle,38,33,49,56,60,64,68,24,15,76];
  if(tactic?.weapon===6) elevations.unshift(62);
  if(distant) elevations.splice(1,0,43,30);
  // A low arc can thread the hammer opening. A tall arc can clear the press.
  if(feature?.kind==='forge') elevations.unshift(15,10,19,66,73);
  if(rookie) elevations.length=5;
  if(veteran) elevations.push(45,28,12,71,81);
  for(const elevation of elevations) {
    const tryPower=n=>{
      // Very short charges can skip individual percentages at 120 Hz.
      if(chargePower(Math.ceil((n-5)*chargeTicks()/95))!==n) return;
      const p=launch(t,elevation,n);
      p.ax*=estimate.windRead;
      const error=stepped?traceError(p,aimX,aimY,obstacles,budget):
        arcError(p,aimX,aimY,target,obstacles,best);
      if(error<best) { best=error; power=n; angle=elevation; }
    };
    // At long range the most useful shots are near full charge. Stepping
    // upwards from 36 in threes would also miss 100 on the coarse pass.
    if(distant && stepped) {
      for(let n=maxPower;n>=minPower && budget.steps;n-=3) tryPower(n);
    } else for(let n=minPower;n<=maxPower && budget.steps;n+=stepped?3:1) tryPower(n);
    if(stepped && angle===elevation) {
      const center=power;
      for(let n=Math.max(minPower,center-2);n<=Math.min(maxPower,center+2) && budget.steps;n++) tryPower(n);
    }
    if(best<(veteran?9:18) || !budget.steps) break;
  }
  // Subtract the pilot's deliberate aim offset before spending fuel.
  // The second plan after driving cannot request another move.
  const shortfall=best-(aimX-target.x)*t.dir;
  if(distant && best>40 && shortfall>64 && canAdvance) {
    const travel=clamp(shortfall/chassis[t.chassis].speed,.5,game.rules.turnSeconds?1:1.6);
    game.plan={travel,dir:t.dir,style,target:target.seat};
    return;
  }
  const blink=distant && shortfall>350 && safeBlink(t,target,angle,power);
  t.weapon=tactic?.weapon??(blink?17:botWeapon(t,target,style,best,random));
  // A late release or a low barrel can clip the ridge in front of the
  // shooter. Do not retry the solver after the handling mistake.
  if(t.weapon!==17) {
    power=Math.min(maxPower,power+estimate.extraPower);
    if(angle<=38 && estimate.extraPower) angle=Math.max(2,angle-estimate.extraPower);
  }
  game.plan={start:game.clock,angle,power,startAngle:t.angle,style,target:target.seat,
    focus:estimate.focus,bias:estimate.bias,utility:!!tactic};
}

function cpuShop(seat=1) {
  if(!shopOpen(game.rules)) return;
  const p=game.players[seat], style=botStyle(seat), random=turnRandom(1441+seat);
  // Replace exhausted payloads before buying duplicates. A conservative
  // pilot should not keep stocking a teleport it will never launch.
  const preferred={
    sniper:[14,5,3], engineer:[2,13,12,15,5,11,8,3], hunter:[3,9,8,1,5],
    mixed:[2,3,4,5,1,8,9,15,16,11,13], gambler:[4,8,5,13,9,10,11,12,15,16,1,17],
    survivor:[6,14,15,5], rookie:[1,3,4,8,11,12,15,16]
  }[style];
  if(game.rules.objective==='boss' && !preferred.includes(14)) preferred.unshift(14);
  if(game.rules.objective==='hill' && !preferred.includes(15)) preferred.unshift(15);
  for(;;) {
    const choices=preferred.filter(i=>allowedWeapon(game.rules,i) && p.ammo[i]<3 && p.credits>=weapons[i].price);
    if(!choices.length) break;
    const i=style==='gambler'?choices[Math.floor(random()*choices.length)]:
      choices.reduce((best,n)=>p.ammo[n]<p.ammo[best]?n:best);
    if(!changeStock(p,i,1)) break;
  }
}

function minedRoad(t,x) {
  return !hasClass(t,1) && game.hazards.mines.some(m=>!isIcy(m.x) && canHit(t,m.owner) &&
    Math.hypot(m.x-x,m.y-support(x))<84);
}

// Check the short route to pickup range in terrain cells. Don't roll
// through a hazard or spend a whole turn chasing an unreachable crate.
function supplyTravel(t,crate) {
  const dir=Math.sign(crate.x-t.x), distance=Math.abs(crate.x-t.x);
  const speed=chassis[t.chassis].speed, limit=game.rules.turnSeconds?1:1.5;
  if(distance>speed*limit+SUPPLY_REACH) return Infinity;
  const landing=support(crate.x);
  if(distance<=SUPPLY_REACH && Math.abs(t.y-landing)<SUPPLY_HEIGHT) return 0;
  let travel=STEP, fuel=t.fuel, y=t.y;
  for(let d=CELL;d<distance+CELL;d+=CELL) {
    const x=t.x+d*dir, floor=support(x), rise=y-floor;
    if(!freeTrack(t,x) || (rise>26 && !t.boosted && t.gear!==2) ||
       (game.rules.fallDamage && landingDamage(-rise)>0) ||
       minedRoad(t,x) || touchesPool('lava',x,floor) || hammerThreat(x,floor)) return Infinity;
    const drag=hasClass(t,1)?1:hazardDrag(x,floor);
    fuel-=(CELL+(t.gear===2?0:Math.max(0,rise)*.64))*terrainGrip(t,x)*drag;
    travel+=CELL*(stickyGround(x)?2:1)/speed;
    if(fuel<0 || travel>limit) return Infinity;
    // Leave a cell of tolerance for the last fractional movement tick.
    if(distance-d<=SUPPLY_REACH-CELL && Math.abs(floor-landing)<SUPPLY_HEIGHT-CELL) return travel;
    y=floor;
  }
  return Infinity;
}

function prepareCPU() {
  const t=current(), rand=turnRandom(351), style=botStyle(game.active);
  if(!t.used && (t.health<t.maxHealth-(style==='survivor'?8:15) || t.ability!==0)) useAbility();
  const lava=touchesPool('lava',t.x,t.y), target=botTarget(style);
  const timeToDrive=!game.rules.turnSeconds || remainingTicks()>chargeTicks()+1.6*TICK_RATE;
  if(timeToDrive && t.fuel>10 && hammerThreat(t.x,t.y)) {
    const press=game.hazards.feature;
    const dir=Math.sign(t.x-press.x) || -t.dir;
    const travel=Math.min(game.rules.turnSeconds?1:2,(press.radius+60-Math.abs(t.x-press.x))/chassis[t.chassis].speed);
    game.plan={travel,dir,style,target:target.seat};
    return;
  }
  if(game.rules.objective==='hill' && game.objective && planHillMove(t,style,target,timeToDrive)) return;
  const warning=game.environment?.forecast;
  if(timeToDrive && t.fuel>10 && warning?.remaining===1 && warning.kind!=='current' && Math.abs(t.x-warning.x)<80) {
    const dir=Math.sign(t.x-warning.x) || t.dir;
    game.plan={travel:.9,dir,style,target:target.seat};
    return;
  }
  if(timeToDrive && t.fuel && !lava && game.rules.objective!=='hill' && game.supplies.length) {
    let best=Infinity, dir, priority=false;
    for(const crate of game.supplies) {
      if(!supplyUseful(crate,t)) continue;
      if(warning?.remaining===1 && warning.kind!=='current' && Math.abs(crate.x-warning.x)<80+SUPPLY_REACH) continue;
      const travel=supplyTravel(t,crate);
      const repair=style==='survivor' && crate.kind==='repair';
      if(Number.isFinite(travel) && (repair===priority?travel<best:repair)) {
        priority=repair; best=travel; dir=Math.sign(crate.x-t.x);
      }
    }
    if(best===0) return planTurn();
    if(best<Infinity) {
      game.plan={travel:best,dir,style,target:target.seat};
      return;
    }
  }
  const approach=style==='hunter' && Math.abs(target.x-t.x)>300;
  if(distantDuel(t,target) && !lava && !approach) return planTurn(timeToDrive && t.fuel>10);
  const retreat=style==='survivor' && (t.health<t.maxHealth || Math.abs(target.x-t.x)<430);
  // Hold a useful firing position after a miss. This also gives a human
  // player time to adjust a shot before Rust changes position.
  const adjusting=style==='mixed' && !t.lastAim?.hit && ranging(t,target).focus>.4;
  const reposition=!adjusting && style!=='sniper' && style!=='survivor' && (game.turn>1 || game.wind>9);
  if(timeToDrive && t.fuel>10 && (lava || approach || retreat || reposition)) {
    const toward=target.x<t.x?-1:1;
    const travel=lava ? 1 : approach || retreat ? .65 : .32+rand()*.45;
    const dir=retreat && !lava?-toward:approach || rand()<.8?toward:-toward;
    game.plan={travel,dir,style,target:target.seat};
  } else planTurn();
}
function stepCPU(dt,expired) {
  const a=game.plan, t=current();
  if(t.fall || t.slide) return;
  if(a.travel) {
    // Avoid parking in lava if a clear firing position is available.
    const ahead=t.x+a.dir*20;
    if(minedRoad(t,ahead) || (!touchesPool('lava',t.x,t.y) && touchesPool('lava',ahead,support(ahead)))) {
      planTurn();
      return;
    }
    a.travel-=dt;
    if(a.travel<=0 || !driveTank(a.dir,dt)) planTurn();
    return;
  }
  const elapsed=game.clock-a.start, aimTicks=cpuAimTicks();
  t.angle=Math.round(a.startAngle+(a.angle-a.startAngle)*Math.min(1,elapsed/aimTicks));
  if(elapsed<aimTicks) return;
  t.power=chargePower(elapsed-aimTicks);
  if(t.power>=a.power || expired) {
    // Volley plans are locked on different ticks but launch together.
    t.pendingAim={target:a.target,bias:a.bias,focus:a.focus,utility:a.utility};
    fire();
  }
}
