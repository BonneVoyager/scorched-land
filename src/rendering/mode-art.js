// World-space markers stay attached to the live surface as it erodes.
function mortarWarnings(view) {
  const o=game.objective;
  if(o.kind!=='boss' || game.phase!=='aim' || !game.tanks[1].health || game.tanks[1].disabled) return [];
  const lift=game.tanks.length>2?216+(view?markerLift(view.d):0):174;
  return o.targets.map(x=>{
    const y=ground(x), top=y-lift;
    const limit=warningCeiling(x,shotCamera.atFit?view:null);
    // On the highest pads put the exclamation beside the arrow so neither
    // the scoreboard nor a tank name can obscure the warning.
    const beside=top-32<limit;
    return {x,y,top:Math.max(limit,top),beside};
  });
}

function drawObjective(g,mortars=[],bounds) {
  const o=game.objective;
  if(o.kind==='hill') {
    const owner=hillOwner(), color=owner===null?'#ffe5a0':
      game.rules.teams==='sides'?sideColors[owner]:game.tanks[owner].color;
    g.save();
    const glow=g.createLinearGradient(0,0,0,124);
    glow.addColorStop(0,color+'65');glow.addColorStop(1,color+'00');
    for(let x=o.x-o.radius;x<=o.x+o.radius;x+=CELL) {
      if(bounds && (x+CELL<bounds.left || x>bounds.right)) continue;
      const y=ground(x);
      g.save();g.translate(x,y);g.scale(1,-1);
      g.fillStyle=glow;g.fillRect(0,0,CELL,124);
      g.fillStyle=color;g.fillRect(0,0,CELL,5);
      g.restore();
    }
    for(const x of [o.x-o.radius,o.x+o.radius]) {
      const y=ground(x);
      g.fillStyle='#211628';g.fillRect(x-4,y-88,9,88);
      g.fillStyle=color;g.fillRect(x-2,y-86,4,86);
      g.fillRect(x-6,y-92,12,10);
      for(let j=0;j<9;j++) {
        const offset=Math.round(4*Math.sin(j*.52+game.time*5));
        g.fillRect(x+(x<o.x?1+j*4:-4-j*4),y-79+offset,4,27-j*2);
      }
    }
    g.restore();
  }
  for(const {x,y,top,beside} of mortars) {
    g.fillStyle='#ff3e552b';g.fillRect(x-43,y-85,86,85);
    for(let j=0;j<9;j++) {
      g.fillStyle=j%2?'#ff365a':'#ffe6c3';
      g.fillRect(x-45+j*10,ground(x-45+j*10)-5,10,5);
    }
    const tip=top+(beside || reduceMotion.matches?0:Math.round(5*Math.sin(game.time*6)));
    for(let j=0;j<5;j++) {
      g.fillStyle='#39162d';g.fillRect(x-21+j*4,tip+j*4,42-j*8,6);
      g.fillStyle='#ff5865';g.fillRect(x-17+j*4,tip+j*4,34-j*8,4);
    }
    if(beside) {
      const side=game.environment?.forecast?.x>x?-1:1;
      text('!',x+side*31,tip+11,26,'#ff616c',true);
    } else text('!',x,tip-12,31,'#ff616c',true);
  }
}

function drawKiln(g,t,front) {
  const hot=t.health*2<=t.maxHealth, blink=Math.floor(game.time*8)%2;
  const steel='#49364a',dark='#180f29',gold=hot?'#ff6053':'#ffb438';
  const block=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
  g.save();
  g.translate(Math.round(t.x),Math.round(t.y));
  g.scale(-t.dir,1);
  if(!front) {
    for(const x of [20,39]) {
      if(!t.disabled) {
        const h=12+blink*6+(hot?20:0);
        block(x-1,-85-h,10,h,hot?'#ff413a':'#ff9726');
        block(x+1,-85-h*.62,6,h*.62,'#fff093');
      }
      block(x-6,-90,20,60,dark);block(x-3,-85,14,54,steel);block(x-5,-82,18,6,gold);
    }
    block(-53,-52,118,39,dark);block(-41,-66,91,31,dark);block(-37,-62,85,23,gold);
    block(-29,-73,52,10,dark);block(-25,-69,44,7,'#9b6150');
    block(-69,-31,138,26,dark);
    for(const x of [-64,52]) block(x,-26,13,16,steel);
  } else {
    block(-38,-51,71,21,dark);block(-32,-46,50,9,t.disabled?'#8f8790':'#ff3022');
    block(-29,-46,20,6,t.disabled?'#c3c0c7':'#fff895');
    for(let i=0;i<5;i++) {
      block(19+i*7,-31,6,18,dark);block(20+i*7,-29,3,14,gold);
    }
    block(-68,-37,16,32,dark);block(-64,-33,8,24,gold);
  }
  g.restore();
}
// The same hardware is visible on the garage model and on the battlefield.
function classHardware(g,t,active) {
  const dark='#1a1223', steel='#75647b', gold='#ffc655';
  const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
  if(t.chassis===1) {
    // Whip antenna and forward mine detector.
    rect(-35,-72,5,45,dark);rect(-33,-68,2,33,'#c7bac7');
    rect(-38,-76,11,11,dark);rect(-36,-74,7,6,active?'#65ffe1':steel);
    rect(34,-24,18,10,dark);rect(37,-21,14,4,steel);
    rect(46,-26,10,19,dark);rect(48,-23,6,14,gold);
    rect(43,-13,19,10,dark);rect(46,-11,13,5,active?'#65ffe1':steel);
  } else if(t.chassis===2) {
    // Fold the outriggers up while moving. Exposed lamps signal Brace.
    const braced=active && !t.unbraced;
    for(const dir of [-1,1]) {
      g.save();g.scale(dir,1);
      rect(38,-41,18,28,dark);rect(41,-37,12,19,steel);
      rect(41,-37,12,4,'#e1c4af');
      rect(44,-29,6,6,braced?'#9bffd5':'#423148');
      const foot=braced?-8:-18;
      rect(50,-28,11,foot+30,dark);rect(53,-25,4,foot+25,gold);
      rect(45,foot,21,9,dark);rect(48,foot+2,15,4,steel);
      g.restore();
    }
  }
}
function classFeedback(t,tag) {
  if(!t.health) return;
  const y=tag?tag.top-18:t.y-165;
  const locked=game.objective.kind==='volley' && !game.objective.firing &&
    game.objective.locks.some(p=>p.seat===t.seat && !p.pass);
  if(t.classEvent && game.time-t.classAt<1) {
    const life=game.time-t.classAt;
    text(t.classEvent,clamp(t.x,96,fieldWidth()-96),y-life*44-(locked?30:0),23,'#9bffd5',true);
  }
  if(locked) text('LOCKED',t.x,y,21,'#ffd341',true);
}
function drawModeHUD(g,stacked) {
  const o=game.objective;
  let label='',color='#ffda47';
  if(o.kind==='hill') {
    const active=current().team,owner=hillOwner();
    const leader=owner??active;
    label='HILL  '+teamName(leader).toUpperCase()+'  '+o.points[leader]+'/'+game.rules.holdTurns;
  }
  if(o.kind==='survival') label='SURVIVAL   ·   WAVE '+o.wave+' / '+game.rules.waves;
  if(o.kind==='volley') label='VOLLEY '+o.cycle+'   ·   '+(o.firing?'FIRE!':o.locks.length+' / '+game.tanks.filter(t=>t.health).length+' LOCKED');
  if(o.kind==='boss') {
    const boss=game.tanks[1];
    color='#ff9f77';
    label=boss.disabled?'KILN   ·   JAMMED':'KILN   ·   '+(boss.health*2>boss.maxHealth?'MORTAR':'OVERDRIVE');
  }
  if(label) {
    if(stacked) return portraitNotice(g,label,color,false);
    const width=Math.max(200,15*label.length+36);
    g.fillStyle='#190f27ef';g.fillRect(W/2-width/2,102,width,38);
    g.fillStyle=color;g.fillRect(W/2-width/2,138,width,3);
    text(label,W/2,121,23,color);
  }
}
