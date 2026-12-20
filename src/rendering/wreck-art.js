// The clipped tracks, gun and hot cartridges are visual fragments. Only
// the broken hull in game.wrecks has a hit box or participates in play.
function tankFragments(t) {
  const parts=[];
  function throwPart(kind,x,y,vx,vy,spin,life) {
    parts.push({kind,x:t.x+t.dir*x,y:t.y+y,vx:t.dir*vx,vy,
      spin:t.dir*spin,angle:0,color:t.color,age:0,life});
  }
  throwPart('gun',18,-48,192,-480,10,1.52);
  throwPart('track',-24,-8,-224,-412,-9,1.24);
  throwPart('track',25,-10,285,-324,13,1.12);
  throwPart('wheel',-32,-14,-115,-530,-15,1.58);
  // The infinite basic shell always leaves one pop. A loaded magazine
  // cooks off in a staggered series, without spending next round's stock.
  const loaded=t.ammo.slice(1).filter(n=>n!==0).length;
  throwPart('ammo',-8,-34,-214,-296,23,.32);
  if(loaded) throwPart('ammo',7,-28,136,-386,-20,.49);
  if(loaded>=4) throwPart('ammo',2,-41,-58,-432,15,.68);
  return parts;
}

function stepFragment(p,dt) {
  p.age+=dt;
  const acceleration=900*game.rules.gravity/100;
  p.vx+=game.wind*dt*(p.kind==='ammo'?5:1);
  const next=p.x+p.vx*dt;
  if(p.y>ground(next)-7 && ground(p.x)>ground(next)) p.vx*=-.42;
  else p.x=next;
  p.y+=(p.vy+.5*acceleration*dt)*dt;
  p.vy+=acceleration*dt;
  p.angle+=p.spin*dt;
  const floor=ground(p.x)-7;
  if(p.y>floor && p.vy>0) {
    p.y=floor;
    p.vy*=-.36;
    p.vx*=.68;
    p.spin*=.72;
  }
}

function drawFragment(g,p) {
  const rect=(color,...box)=>{g.fillStyle=color;g.fillRect(...box);};
  const dark='#1a1627', metal='#787482', glint='#f2d4ab';
  g.save();
  g.translate(Math.round(p.x),Math.round(p.y));
  g.rotate(p.angle);
  if(p.kind==='ammo') {
    rect(dark,-8,-5,17,10);
    rect('#ff851f',-5,-3,11,6);
    rect('#fff49c',-4,-3,9,3);
    rect('#ffc53b',-7,-3,2,6);
  } else {
    g.globalAlpha=clamp(4*(p.life-p.age),0,1);
    if(p.kind==='gun') {
      rect(dark,-25,-7,51,14);
      rect(dark,15,-9,13,18);
      rect(p.color,-22,-4,45,8);
      rect(glint,-22,-4,37,2);
      rect(metal,18,-6,7,12);
      rect(glint,18,-6,7,3);
      rect(dark,-18,-4,4,8);
    } else if(p.kind==='track') {
      for(let j=-2;j<=2;j++) {
        const x=j*8,y=j*j*2;
        rect(dark,x-6,y-7,12,14);
        rect(metal,x-3,y-4,6,8);
        rect(glint,x-3,y-4,6,2);
        rect(dark,x-1,y,3,3);
      }
    } else {
      rect(dark,-10,-6,20,12);rect(dark,-6,-10,12,20);
      rect(metal,-6,-6,12,12);
      rect(glint,-6,-6,9,3);rect(dark,-3,-3,6,6);
    }
  }
  g.restore();
}

function drawWrecks(g) {
  const {time,wind}=game;
  for(const w of game.wrecks) {
    const x=Math.round(w.x),y=Math.round(w.y);
    const dark='#161222', steel='#574957';
    const rect=(color,...box)=>{g.fillStyle=color;g.fillRect(...box);};
    g.save();
    if(w.burning) {
      drawCinderSmoke(g,x,y-48,time,wind,.84);
      g.globalAlpha=1;
    }
    g.translate(x,y);
    g.scale(w.dir,1);
    // Keep the original running gear under the bent, blackened skirt.
    rect(dark,-44,-23,88,18);
    rect(dark,-38,-10,75,11);
    g.drawImage(atlas,183,534,86,19,-39,-18,78,17);
    rect('#33182770',-39,-18,78,17);
    rect(dark,7,-16,15,14);
    rect(steel,10,-7,16,4);
    rect('#c67e53',10,-7,5,2);
    for(let i=0;i<4;i++) rect(steel,-34+i*10,-3,6,3);
    // Torn flanges frame the open turret ring. A few chips of paint
    // identify the original tank without suggesting it's still alive.
    rect(dark,-33,-29,68,11);
    rect(dark,-28,-35,19,12);
    rect(dark,-26,-40,10,8);
    rect(dark,11,-37,16,12);
    rect('#84413c',-24,-36,6,9);
    rect('#ffb15e',-22,-36,4,3);
    rect('#9e503d',16,-33,6,9);
    rect(steel,-40,-24,26,6);
    rect(steel,17,-24,25,6);
    rect('#b79082',-38,-25,19,3);
    rect('#d2a375',27,-25,11,3);
    rect('#442937',-19,-29,38,12);
    rect(w.color,-35,-21,10,3);
    rect(w.color,22,-21,5,3);
    rect('#ce8959',-39,-16,4,4);
    rect('#ecce9d',34,-16,4,4);
    if(w.burning) {
      rect('#df451a',-16,-25,36,5);
      rect('#ffb242',-12,-26,21,4);
      rect('#f76729',-11,-16,10,3);
      rect('#ff942a',10,-13,4,6);
      const gust=wind*w.dir;
      drawFlame(g,-14,-25,22,time+x,gust);
      drawFlame(g,11,-26,26,time+x,gust);
      drawFlame(g,-3,-25,38,time+x,gust);
      for(let i=0;i<6;i++) {
        const life=(i/6+time*.86)%1;
        const drift=gust*life*2.7+Math.sin(x+4*life+i*7)*13;
        rect(life>.6?'#ff7b32':'#ffe679',Math.round(drift),-44-Math.round(84*life),3,4);
      }
    }
    const depth=game.hazards.depth[Math.floor(x/CELL)];
    const wet=Math.min(25,y-ground(x)+depth);
    if(depth>0 && wet>0) rect('#268cbd91',-39,-wet,78,wet);
    g.restore();
  }
}
