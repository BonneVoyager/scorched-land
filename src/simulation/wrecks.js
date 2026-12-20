// A hull is separate from its former pilot. Survival can reuse that seat
// immediately, and old wrecks still follow the ground as craters open.
function createWreck(t) {
  emit('blast',t.x,t.y-30,130);
  emit('wreck',t);
  if(!game.rules.wrecks) return;
  game.wrecks.push({x:t.x,y:t.y,fall:t.fall,dir:t.dir,color:t.color,burning:true});
}

function tickWrecks(dt) {
  for(let i=game.wrecks.length-1;i>=0;i--) {
    const w=game.wrecks[i];
    settleTank(w,dt);
    if(game.tanks.some(t=>t.health && Math.abs(t.x-w.x)<80 && Math.abs(t.y-w.y)<42)) {
      // Tracks can crush scrap. Never strand a player behind a wreck.
      emit('landing',w.x,w.y);
      game.wrecks.splice(i,1);
      continue;
    }
    const depth=game.hazards.depth[Math.floor(w.x/CELL)];
    if(depth>0 && ground(w.x)-depth<=w.y-26) w.burning=false;
  }
}

function clearWrecksAt(x) {
  game.wrecks=game.wrecks.filter(w=>Math.abs(w.x-x)>=96);
}

// One low shot breaks the shell of the tank. Guides and CPU solvers use
// the same silhouette but never spend the cover while tracing a path.
function wreckContact(p,live) {
  for(let i=0;i<game.wrecks.length;i++) {
    const w=game.wrecks[i], dx=Math.abs(p.x-w.x);
    if(dx>44 || p.y>w.y+2 || p.y<w.y-(dx<27?40:26)) continue;
    if(live) {
      game.wrecks.splice(i,1);
      emit('muzzle',w.x,w.y-24,-Math.PI/2);
    }
    return 'impact';
  }
}
