// Draw the same cargo symbols in the match and the Sandbox guide.
const cargoColors={repair:'#73f7b3',fuel:'#ffd44b',ammo:'#d0a1ff'};
const crateArt=new Map();
function drawCrate(g,kind,parachute=false) {
  // Rotate a finished sprite. Rotating individual bands opens seams in
  // the canopy, especially when a cinematic zoom is applied as well.
  const key=kind+(parachute?'-chute':'');
  if(!crateArt.has(key)) {
    const pic=parachute?layer(88,112):layer(50,36);
    pic.translate(pic.canvas.width/2,pic.canvas.height);
    paintCrate(pic,kind,parachute);
    crateArt.set(key,pic.canvas);
  }
  const sprite=crateArt.get(key);
  g.drawImage(sprite,-sprite.width/2,-sprite.height);
}
function paintCrate(g,kind,parachute) {
  const edge='#1a1629', trim=cargoColors[kind];
  const rect=(color,x,y,w,h)=>{g.fillStyle=color;g.fillRect(x,y,w,h);};
  if(parachute) {
    for(const dir of [-1,1]) {
      for(let i=0;i<17;i++) rect('#f9efcc',dir*(17+i)-1,-34-i*3,2,4);
    }
    for(let i=-11;i<11;i++) {
      const col=i+11, u=(i+.5)/11, y=-109+Math.round(9*u*u)*3;
      const seam=[0,5,10,11,16,21].includes(col);
      const base=-78+(seam?3:0);
      rect(edge,i*4,y-3,4,base-y+6);
      rect(Math.abs(u)<.23 || Math.abs(u)>.71?trim:'#fff3da',i*4,y,4,base-y);
      if(seam) rect('#64374642',i*4,y,4,base-y);
      else rect('#ffffff88',i*4,y,4,4);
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

function drawSupplies(g,view) {
  if(!game.supplies.length) return;
  g.save();
  // Keep the parachute behind the score even on a zoomed-in field.
  g.resetTransform();
  g.beginPath();g.rect(0,90,W,H-90);g.clip();
  g.setTransform(view);
  for(const c of game.supplies) {
    const sliding=game.time-c.shift<.35, chute=c.airborne && !sliding;
    const f=sliding?(game.time-c.shift)/.35:1;
    const x=Math.round(sliding?c.from+(c.x-c.from)*f:c.x), y=Math.round(c.y);
    if(c.airborne) {
      // Trace the slope between the two landing marks. A single flat
      // shadow can hang in the air when a crate falls onto a peak.
      for(let i=-6;i<6;i++) {
        const px=c.x+i*CELL, floor=ground(px);
        g.fillStyle='#140f2499';
        g.fillRect(px,floor-3,CELL,6);
        if(i<-4 || i>=4) {
          g.fillStyle=cargoColors[c.kind];
          g.fillRect(px,floor-5,CELL,5);
        }
      }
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

// Place feedback in screen pixels. Camera zoom shouldn't shrink a hit to
// a speck or push a second tank's damage behind the scoreboard.
function drawNotices(g,view,stacked,tags) {
  if(!game.notices.length && !game.labels.length) return;
  g.save();
  g.resetTransform();
  const top=game.objective.kind!=='classic' || game.environment?.forecast?155:122;
  const taken=[];
  for(const t of game.tanks) if(t.health) {
    taken.push({x:t.x*view.a+view.e,y:(t.y-31)*view.d+view.f,
      w:50*hullScale(t)*view.a,h:31*view.d});
    if(game.tanks.length<=2) continue;
    const tag=tags?.[t.seat]??tagPosition(t);
    taken.push({x:tag.x*view.a+view.e,y:(tag.top+tag.h/2)*view.d+view.f,
      w:tag.w*view.a,h:tag.h/2*view.d});
  }
  function place(label,color,x,y,size,age,life) {
    x=Math.round(x*view.a+view.e);
    y=Math.round(y*view.d+view.f);
    if(x<0 || x>W || y>H) return;
    g.font='700 '+size+'px Pixelify,monospace';
    const w=Math.ceil(g.measureText(label).width/2)+6, h=Math.ceil(size/2)+3;
    x=clamp(x,w,W-w);
    y=clamp(y,top+h,822-h);
    const nearby=taken.filter(b=>Math.abs(x-b.x)<w+b.w);
    const free=cy=>cy>=top+h && cy<=822-h && nearby.every(b=>Math.abs(cy-b.y)>=h+b.h);
    if(!free(y)) {
      // Only stack feedback that would actually touch, closest gap first.
      const gaps=nearby.flatMap(b=>[Math.floor(b.y-b.h-h),Math.ceil(b.y+b.h+h)]).filter(free);
      if(gaps.length) y=gaps.sort((a,b)=>Math.abs(a-y)-Math.abs(b-y))[0];
    }
    taken.push({x,y,w,h});
    g.globalAlpha=clamp((life-age)*3,0,1);
    drawText(g,label,x,y,size,color,true);
  }
  for(const l of game.labels) {
    const fall=l.cause==='fall', label=(fall?'FALL  ':'')+(l.loss?'−'+l.loss:'BLOCK');
    const color=!l.loss?'#97eeff':fall?'#ffab69':'#ffe363';
    const lift=(game.tanks.length>2?102:47)+(reduceMotion.matches?0:66*l.age);
    const size=fall?(stacked?46:32):(stacked?54:38);
    place(label,color,l.x,l.y-lift,size,l.age,1.32);
  }
  for(const n of game.notices) {
    const age=game.time-n.at;
    place(n.label,n.color,n.x,n.y-(reduceMotion.matches?0:age*34),stacked?44:26,age,1.55);
  }
  g.restore();
}
