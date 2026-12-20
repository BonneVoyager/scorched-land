// Draw the same cargo symbols in the match and the Sandbox guide.
const cargoColors={repair:'#73f7b3',fuel:'#ffd44b',ammo:'#d0a1ff'};
function drawCrate(g,kind,parachute=false) {
  const edge='#1a1629', trim=cargoColors[kind];
  const rect=(color,x,y,w,h)=>{g.fillStyle=color;g.fillRect(x,y,w,h);};
  if(parachute) {
    for(const dir of [-1,1]) {
      for(let i=0;i<16;i++) rect('#f9efcc',dir*(17+i)-1,-34-i*3,2,4);
    }
    for(let i=-11;i<11;i++) {
      const col=i+11, u=(i+.5)/11, y=-109+Math.round(9*u*u)*3;
      const seam=[0,5,10,11,16,21].includes(col);
      const base=-78+(seam?3:0);
      rect(edge,i*4,y-3,4,base-y+6);
      rect(Math.abs(u)<.23 || Math.abs(u)>.71?trim:'#fff3da',i*4,y,4,base-y);
      rect(seam?'#684659':'#af7257',i*4,base-5,4,5);
    }
  }
  rect(edge,-25,-36,50,36);rect('#9b5032',-22,-33,44,30);
  rect('#dc8642',-22,-33,44,7);rect('#643746',-22,-26,44,3);
  for(const x of [-19,13]) {
    rect('#453147',x,-33,6,30);rect('#c4a292',x,-33,4,27);
    rect('#fff1bc',x,-33,4,5);rect(edge,x,-10,4,4);
  }
  rect(trim,-12,-29,24,24);rect(edge,-10,-27,20,20);
  if(kind==='repair') {rect(trim,-3,-25,6,16);rect(trim,-8,-20,16,6);}
  if(kind==='fuel') {
    rect(trim,-2,-25,8,4);rect(trim,-5,-21,8,4);rect(trim,-7,-18,14,3);
    rect(trim,-2,-15,6,3);rect(trim,-5,-12,5,3);
  }
  if(kind==='ammo') for(const x of [-6,2]) {
    rect(trim,x+1,-24,3,3);rect(trim,x,-21,5,9);rect('#ffeabd',x,-11,5,2);
  }
}

function drawSupplies(g) {
  g.save();
  for(const c of game.supplies) {
    const sliding=game.time-c.shift<.35, chute=c.airborne && !sliding;
    const f=sliding?(game.time-c.shift)/.35:1;
    const x=Math.round(sliding?c.from+(c.x-c.from)*f:c.x), y=Math.round(c.y);
    if(c.airborne) {
      g.fillStyle='#140f248f';
      g.fillRect(c.x-23,support(c.x)-4,46,6);
      g.fillStyle=cargoColors[c.kind];
      for(const dx of [-20,14]) g.fillRect(c.x+dx,support(c.x)-6,6,5);
    }
    g.save();
    g.translate(x,y);
    if(!c.airborne && c.y===support(c.x)) {
      // The collision floor is the highest of three samples. Pivot on
      // that edge so a crate on a bank rests against the hillside.
      const rise=ground(c.x+19)-ground(c.x-19);
      const drop=Math.min(ground(c.x)-c.y,Math.abs(rise)/2,10);
      g.translate(0,drop+1);
      g.rotate(Math.sign(rise)*Math.atan(drop/19));
    } else if(chute && !reduceMotion.matches) g.rotate(.056*Math.sin(game.time*6));
    drawCrate(g,c.kind,chute);
    g.restore();
    if(!c.airborne && Math.abs(current().x-x)<215 && Math.abs(current().x-x)>66) {
      const label=c.kind==='ammo'?weapons[c.weapon].name.toUpperCase():c.kind==='fuel'?'FUEL':'REPAIR';
      text(label,clamp(x,65,fieldWidth()-65),y-58,21,cargoColors[c.kind],true);
    }
  }
  g.restore();
}

function drawNotices(g) {
  if(!game.notices.length) return;
  g.save();
  for(const n of game.notices) {
    const age=game.time-n.at;
    g.globalAlpha=clamp((1.55-age)*3,0,1);
    text(n.label,clamp(n.x,128,fieldWidth()-128),Math.max(145,n.y-(reduceMotion.matches?0:age*34)),26,n.color,true);
  }
  g.restore();
}
