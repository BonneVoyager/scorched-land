// The title uses its own battlefield. Returning here never advances the
// live simulation, consumes its random stream or invalidates shot replay.
let titleScene, titleOpen=false, titleCanResume=false, titleEpoch=0;
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
// Render a preview from the same seed and spawn rules as the actual round.
// Suppress the round-start effects and keep both the match and its replay.
function previewScene(seed,rules=CASUAL,players=game.players) {
  const saved={game,lastShot,liveMatch,emit};
  try {
    emit=()=>{};
    resetGame(seed,freshRoster(players,rules),'',rules);
    return game;
  } finally { ({game,lastShot,liveMatch,emit}=saved); }
}
const titleGlyphs={
  S:['01111','10000','10000','01110','00001','00001','11110'],
  C:['01111','10000','10000','10000','10000','10000','01111'],
  O:['01110','10001','10001','10001','10001','10001','01110'],
  R:['11110','10001','10001','11110','10100','10010','10001'],
  H:['10001','10001','10001','11111','10001','10001','10001'],
  E:['11111','10000','10000','11110','10000','10000','11111'],
  D:['11110','10001','10001','10001','10001','10001','11110'],
  L:['10000','10000','10000','10000','10000','10000','11111'],
  A:['01110','10001','10001','11111','10001','10001','10001'],
  N:['10001','11001','11001','10101','10011','10011','10001']
};
function createMasthead() {
  const logo=layer();
  const word=(str,y,size,colors)=>{
    const start=Math.round((W-(6*str.length-1)*size)/2);
    const blocks=[];
    for(const [k,ch] of [...str].entries()) titleGlyphs[ch].forEach((row,j)=>{
      for(let i=0;i<5;i++) if(row[i]==='1') blocks.push([start+(k*6+i)*size,y+j*size,j]);
    });
    function stamp(dx,dy,edge,color) {
      logo.fillStyle=color;
      for(const [x,y] of blocks) logo.fillRect(x+dx-edge,y+dy-edge,size+2*edge,size+2*edge);
    }
    stamp(0,19,10,'#140f21');stamp(0,0,10,'#140f21');
    stamp(0,13,5,'#772334');stamp(0,7,5,'#c34827');stamp(0,0,4,'#e76a29');
    for(const [x,y,j] of blocks) {
      logo.fillStyle=colors[j];
      logo.fillRect(x-3,y-3,size+6,size+6);
      if(!blocks.some(([a,b])=>a===x && b===y-size)) {
        logo.fillStyle='#fff7c0';
        logo.fillRect(x-3,y-3,size+6,5);
      }
    }
  };
  word('SCORCHED',62,18,['#fff7c2','#ffef9a','#ffe581','#ffda5a','#ffca32','#ffb627','#ff9d1c']);
  word('LAND',237,19,['#ffe77b','#ffd557','#ffbe3a','#ffa72e','#ff922a','#ff7b2b','#ff6223']);
  for(const s of [-1,1]) {
    logo.save();logo.translate(W/2,305);logo.scale(s,1);
    for(let i=0;i<3;i++) {
      const w=143-i*33;
      logo.fillStyle='#29142a';logo.fillRect(261,i*21-25,w+9,20);
      logo.fillStyle=['#fff2ad','#ffc72f','#ff8830'][i];logo.fillRect(265,i*21-21,w,9);
    }
    logo.restore();
  }
  return logo.canvas;
}
let masthead;
function drawTitle(now) {
  const live=game;
  game=titleScene;
  try {
    const time=reduceMotion.matches?1.1:Math.max(0,now-titleEpoch)/1000;
    game.time=time;
    const age=time%5, index=Math.floor(time/5)%2;
    ctx.save();
    ctx.fillStyle='#120e21';ctx.fillRect(0,0,W,H);
    ctx.translate(-W*.067+6*Math.sin(time*.19),-110);
    ctx.scale(1.134,1.134);
    ctx.beginPath();ctx.rect(0,91,W,735);ctx.clip();
    terrain();
    for(const [i,t] of game.tanks.entries()) {
      t.recoil=i===index?clamp((.9-age)*4,0,1)*(age>=.65):0;
      tank(t);
    }
    const p0=barrel(game.tanks[index]);
    const impactX=index?393:1232, impactY=ground(impactX);
    const progress=(age-.65)/2.3;
    if(progress>0 && progress<1.17) {
      for(let n=17;n>=0;n--) {
        const f=progress-n*.009;
        if(f<0 || f>1) continue;
        const x=p0.x+(impactX-p0.x)*f,y=p0.y+(impactY-p0.y)*f-665*f*(1-f);
        ctx.globalAlpha=1-n/18;
        ctx.fillStyle=n%2?'#ff8b38':'#ffed95';
        ctx.fillRect(Math.round(x),Math.round(y),7,7);
        if(n===0) shell({x,y,vx:impactX-p0.x,vy:impactY-p0.y-665*(1-2*f),weapon:0});
      }
      ctx.globalAlpha=1;
    }
    const boom=age-2.95;
    if(boom>=0 && boom<1.65) {
      for(let i=0;i<72;i++) {
        const speed=40+i*3;
        const x=impactX+Math.cos(i*13.7)*speed*boom;
        const y=impactY-(120+speed)*Math.abs(Math.sin(i*17))*boom+213*boom*boom;
        if(y>ground(x)) continue;
        ctx.fillStyle=['#ff852a','#ffffba','#ef5532','#ffbd27'][i%4];
        ctx.fillRect(Math.round(x),Math.round(y),5+i%8,5+i%8);
      }
      ctx.globalAlpha=clamp(1-boom*2,0,1);
      pixelRing(ctx,impactX,impactY,210*Math.sqrt(boom),'#fff1c5');
      ctx.globalAlpha=1;
    }
    ctx.restore();
    const shade=ctx.createLinearGradient(0,0,0,H);
    shade.addColorStop(0,'#1a0c2e30');shade.addColorStop(.52,'#170b2200');
    shade.addColorStop(.75,'#160d2475');shade.addColorStop(.87,'#130d20');
    ctx.fillStyle=shade;ctx.fillRect(0,0,W,H);
    for(let i=0;i<74;i++) {
      const f=(i*.373+time*(.06+i%9*.008))%1;
      const x=Math.floor((i*179+120*f+11*Math.sin(2*time+i))%W);
      ctx.globalAlpha=(1-f)*.94;
      ctx.fillStyle=i%3?'#ffb825':'#ff6735';
      ctx.fillRect(x,Math.round(H-f*508),4+i%4,6+i%4);
    }
    ctx.globalAlpha=1;
    masthead??=createMasthead();
    ctx.drawImage(masthead,0,Math.round(Math.sin(time*1.6)*3));
  } finally { game=live; }
}

const playbooks={
  hill:{world:'desert',terrain:'mesa',fuel:160,knockback:95,weather:'current',holdTurns:2},
  survival:{world:'jungle',waves:3,reactions:true,weather:'storm',forecastInterval:4},
  volley:{world:'ocean',weapons:ALL_WEAPONS,knockback:80,weather:'current',forecastInterval:2},
  boss:{world:'desert',terrain:'dunes',seats:3,friendlyFire:false,knockback:80,reactions:true,weather:'eruption',forecastInterval:5}
};
let chosenMode='hill', bookSeed;
function bookSelection() {
  const preset=playbooks[chosenMode], cpu=$('partners').value==='cpu';
  const seats=chosenMode==='survival' && !cpu?3:(preset.seats||2);
  return {seed:bookSeed,cpu,rules:normalizeRules({mode:'sandbox',objective:chosenMode,starter:'first',
    wins:1,friendlyFire:false,...preset,seats,bots:cpu?(1<<seats)-2:0})};
}

function showPlaybook(key) {
  const dialog=$('modeBook');
  chosenMode=key;
  for(const b of dialog.querySelectorAll('[data-objective]')) b.setAttribute('aria-pressed',b.dataset.objective===key);
  const c=dialog.querySelector('section canvas'),g=c.getContext('2d');
  const {seed,rules}=bookSelection(),live=game;
  game=previewScene(seed,rules);
  try {
    terrain();
    game.tanks.forEach(tank);
    g.imageSmoothingQuality='high';
    g.drawImage(canvas,0,185,W,602,0,0,c.width,c.height);
  } finally {
    game=live;
    drawTitle(performance.now());
  }
  dialog.querySelector('h3').textContent=objectiveNames[key];
  dialog.querySelector('p').textContent=objectiveHints[key];
}
function showBook() {
  showPlaybook(chosenMode);
  $('modeBook').showModal();
}
function titleMenu(resumable=false) {
  document.title='Scorched Land';
  titleCanResume=resumable;
  titleOpen=true;
  game.paused=true;
  closeTools();
  menu.close();
  $('title').hidden=false;
  $('titleResume').hidden=!resumable;
  $('title').classList.toggle('has-save',resumable);
  $('hud').hidden=true;
  main.classList.add('at-title');
  titleEpoch=performance.now();
  drawTitle(titleEpoch);
}
function leaveTitle() {
  if(!titleOpen) return;
  titleOpen=false;
  $('title').hidden=true;
  $('hud').hidden=false;
  main.classList.remove('at-title');
  shotCamera.reset();
  render();
}
function preferencePage(controls) {
  $('p-toggles').inert=controls;
  $('guide').inert=!controls;
  $('p-audio').setAttribute('aria-pressed',!controls);
  $('p-keys').setAttribute('aria-pressed',controls);
}
function showPreferences() {
  const kind=titleOpen?'classic':game.objective.kind;
  $('guide').querySelector('p').textContent=kind==='classic'?
    'Hold Space or Fire to charge. Release to shoot. High arcs drift farther in the wind.':objectiveHints[kind];
  preferencePage(false);
  syncPreferences();
  $('preferences').showModal();
}
function syncPreferences() {
  const prefs={camera:shotCamera.enabled,sound:!sfx.muted,music:sfx.music,ambience:sfx.ambience};
  for(const b of $('preferences').querySelectorAll('[data-setting]')) {
    const on=!!prefs[b.dataset.setting];
    b.setAttribute('aria-pressed',on);
    b.querySelector('b').textContent=on?'On':'Off';
  }
}
function initTitle() {
  titleScene=previewScene(0);
  firingRange.init();
  const book=$('modeBook');
  createChoices(book);
  for(const [key,icon] of Object.entries({hill:6,survival:4,volley:3,boss:11})) {
    const b=document.createElement('button');
    b.dataset.objective=key;
    b.innerHTML='<canvas aria-hidden="true" width="56" height="56"></canvas>'+objectiveNames[key];
    drawWeaponIcon(b.querySelector('canvas').getContext('2d'),icon,0,0,56);
    b.onclick=()=>{showPlaybook(key);sfx.play('select');};
    $('modeList').append(b);
  }
  for(const [id,icon] of Object.entries({titleModes:3,titleSandbox:6,titleEditor:7,titleDaily:17})) {
    const c=document.createElement('canvas');
    c.width=c.height=42;
    c.setAttribute('aria-hidden','true');
    drawWeaponIcon(c.getContext('2d'),icon,0,0,42);
    $(id).prepend(c);
  }
  for(const d of [book,$('preferences')]) {
    d.onkeydown=e=>e.stopPropagation();
    for(const b of d.querySelectorAll('[data-close]')) b.onclick=()=>d.close();
  }
  $('modeStart').onclick=()=>{
    const {seed,rules,cpu}=bookSelection();
    book.close();
    startEditedMap(seed,rules,cpu);
  };
  $('modeCustomize').onclick=()=>{
    book.close();
    openSetup(startEditedMap,showBook,'sandbox','match',bookSelection());
  };
  $('titleResume').onclick=resume;
  $('quick').onclick=()=>{
    game.cpu=true;
    resetGame(newSeed());
    resume();
  };
  $('titleModes').onclick=()=>{bookSeed=newSeed();showBook();};
  $('partners').onchange=()=>showPlaybook(chosenMode);
  $('titleSandbox').onclick=()=>openSetup(startEditedMap,()=>{},'sandbox','match');
  $('titleEditor').onclick=()=>openEditor(startEditedMap,()=>{});
  $('titleDaily').onclick=()=>{
    const date=new Date().toISOString().slice(0,10);
    resetGame(Math.floor(Date.parse(date)/86400000),undefined,date);
    resume();
  };
  $('titleOptions').onclick=showPreferences;
  $('p-audio').onclick=()=>preferencePage(false);
  $('p-keys').onclick=()=>preferencePage(true);
  for(const b of $('preferences').querySelectorAll('[data-setting]')) b.onclick=()=>{
    if(b.dataset.setting==='camera') shotCamera.toggle();
    if(b.dataset.setting==='music') sfx.toggleMusic();
    if(b.dataset.setting==='ambience') sfx.toggleAmbience();
    if(b.dataset.setting==='sound') sfx.toggle();
    syncPreferences();
    sfx.play('select');
  };
}
