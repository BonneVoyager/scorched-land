// One record per seat for the entire match. Replays and previews work on
// cloned game state, so they cannot double-count a shot or a pickup.
function newStatistics() {
  return {shots:0,hits:0,damage:0,kills:0,hazardKills:0,longest:0,absorbed:0,
    crates:0,combos:0,disarmed:0};
}

function recordDirectHit(p,target) {
  const shooter=game.tanks[p.owner];
  if(!shooter || p.mortar || p.returned || shooter.team===target.team) return;
  const row=game.stats[p.owner];
  if(!row.shots) return;
  // A three-shell Salvo is one trigger pull. Count at most one hit, but
  // keep the longest direct contact out of every shell in the volley.
  if(row.lastHit!==row.shots) {
    row.hits++;
    row.lastHit=row.shots;
  }
  row.longest=Math.max(row.longest,Math.round(Math.abs(row.origin-target.x)));
}

function recordDamage(t,loss,absorbed,cause,owner) {
  game.stats[t.seat].absorbed+=absorbed;
  // A fall or a lava pool only belongs to a gunner if they displaced this
  // victim in the current turn. Weather and unassisted accidents are neutral.
  if(cause==='fall' || cause==='lava') owner=t.displacedBy;
  const gunner=game.tanks[owner];
  if(!gunner || gunner.team===t.team || !loss) return;
  const row=game.stats[owner];
  row.damage+=loss;
  if(!t.health) {
    row.kills++;
    if(['gas','lava','fall','collapse','fire'].includes(cause)) row.hazardKills++;
  }
}

function battleNotice(x,y,label,color,owner) {
  if(owner!=null && game.stats[owner]) game.stats[owner].combos++;
  game.notices.push({x,y,label,color,at:game.time});
  if(game.notices.length>5) game.notices.shift();
}
