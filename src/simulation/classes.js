// Chassis passives are separate from equipped gear and once-per-round abilities.
const classTraits = [
  {name:'Field repair',hint:'Drive 72 px for +8 HP once per turn.'},
  {name:'Sweeper',hint:'Drive to disarm mines. No extra fuel cost in water.'},
  {name:'Brace',hint:'Block pushes and pulls. Fire without driving to reset.'}
];
const className=t=>classTraits[t.chassis].name;
const classHint=t=>classTraits[t.chassis].hint;
const hasClass=(t,index)=>game.rules.classPowers && t.chassis===index && !t.disabled && !t.boss;
function classEvent(t,label) {
  t.classAt=game.time;
  t.classEvent=label;
  emit('sound','select');
}

function classDrag(t) {
  return hasClass(t,1)?1:hazardDrag(t.x,t.y);
}

function classDrive(t,distance) {
  if(hasClass(t,0)) {
    if(t.repairTurn!==game.turn) {
      t.repairTurn=game.turn;
      t.repairDistance=0;
    }
    const before=t.repairDistance;
    t.repairDistance+=distance;
    if(before<72 && t.repairDistance>=72 && t.health<t.maxHealth) {
      const gain=Math.min(8,t.maxHealth-t.health);
      t.health+=gain;
      classEvent(t,'+'+gain+' HP');
    }
  } else if(hasClass(t,1)) {
    const h=game.hazards;
    if(!h.mines.length) return;
    const before=h.mines.length;
    h.mines=h.mines.filter(m=>m.spent || !canHit(t,m.owner) || Math.hypot(m.x-t.x,m.y-t.y)>104);
    if(before>h.mines.length) {
      game.stats[t.seat].disarmed+=before-h.mines.length;
      classEvent(t,'DISARMED');
    }
  } else if(hasClass(t,2)) {
    t.drove=true;
    t.unbraced=true;
  }
}

function classFire(t) {
  if(!hasClass(t,2)) return;
  if(!t.drove && t.unbraced) {
    t.unbraced=false;
    classEvent(t,'BRACED');
  }
  t.drove=false;
}
function classBrace(t) {
  if(!hasClass(t,2) || t.unbraced) return false;
  classEvent(t,'BRACED');
  return true;
}
