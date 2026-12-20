const $=id=>document.getElementById(id);
const main=document.querySelector('main');
const menu=$('menu'), picker=$('picker'), adjust=$('adjust'), range=$('range');
const fireButton=$('fire');
const fuelDisplay=$('fuel'), fuelValue=fuelDisplay.querySelector('b');
// Browsers block external manifests on file URLs. The single-file build
// embeds its manifest and can keep it even when launched from disk.
if(location.protocol==='file:') document.querySelector('link[rel=manifest][href$=".webmanifest"]')?.remove();
let toastTimer, lastPhase, lastTurn, holdSource;
const input=action=>applyInput(game.active,action);

const newSeed=()=>1+Math.floor(Math.random()*999999);
function newCasualSeed() {
  let seed=newSeed();
  // A deliberate reroll should always take the player somewhere new.
  while(casualRules(seed).world===game.rules.world) seed=seed%999999+1;
  return seed;
}
emit=(type,...args)=>{
  if(type==='sound') sfx.play(...args);
  else fx[type](...args);
};

function notify(message) {
  $('toast').textContent=message;
  $('toast').hidden=false;
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>$('toast').hidden=true,1300);
}

function closeTools() {
  picker.hidden=adjust.hidden=true;
  main.classList.remove('picking');
  cancelNavigation();
}

function readout() {
  const t=current();
  $('angle').setAttribute('aria-label','Angle '+t.angle+' degrees');
  $('power').value=t.power;
  $('weapon').setAttribute('aria-label','Weapon '+weapons[t.weapon].name);
  if(!adjust.hidden) {
    range.value=t.angle;
    adjust.querySelector('output').textContent='Angle '+t.angle+'°';
  }
  $('face').textContent=t.dir===1?'◀ Face left  [F]':'Face right  [F] ▶';
  for(const button of $('rack').children) {
    const i=+button.dataset.weapon;
    button.setAttribute('aria-pressed',i===t.weapon);
    button.hidden=!allowedWeapon(game.rules,i);
    button.disabled=!t.ammo[i];
    button.querySelector('.stock').textContent=t.ammo[i]===-1?'∞':'×'+t.ammo[i];
  }
}

function refresh() {
  $('replayStop').hidden=!game.replaying;
  $('left').disabled=$('right').disabled=!canAim()||!current().fuel;
  updateFuel();
  clearFuelWarning();
  $('ability').disabled=!canAim()||current().used||!game.rules.abilities;
  document.title='Scorched Land · '+WORLD_NAMES[game.rules.world];
  const ability=abilities[current().ability];
  $('ability').textContent=!game.rules.abilities?'Off':current().disabled?'Jammed':current().used?(current().anchored?'Anchored':'Used'):ability.name;
  $('ability').dataset.hint=ability.hint+' [E]';
  $('angle').disabled=$('weapon').disabled=!canAim();
  fireButton.disabled=!canAim() && !game.charge;
  fireButton.setAttribute('aria-label','Hold to charge, release to '+(game.objective.kind==='volley'?'lock shot':'fire'));
  main.classList.toggle('charging',!!game.charge);
  main.classList.toggle('busy',!canAim());
  const t=current();
  $('status').textContent=game.phase==='over'?game.result:
    t.name+(auto()?' (CPU)':'')+' · '+(game.charge?'Charging':game.phase)+(t.fuel?'':' · Out of fuel')+
    ' · '+game.tanks.map(p=>p.name+' ('+controlLabel(p.seat)+') '+p.health+' HP').join(', ');
  readout();
}

function setAngle(value) {
  if(!canAim()) return;
  const n=clamp(Math.round(value),+range.min,+range.max);
  if(current().angle===n || !input({type:'aim',angle:n})) return;
  sfx.play('aim');
  readout();
}

function selectWeapon(n) {
  if(!canAim()) return;
  if(!allowedWeapon(game.rules,n)) return notify('Weapon disabled');
  if(!input({type:'weapon',index:n})) return notify('Out of stock');
  sfx.play('select');
  closeTools();
  readout();
}

// Only the key or pointer that started a hold can release that shot.
function startHold(source) {
  if(!canAim()) return;
  const seat=game.active;
  pump(performance.now());
  if(!applyInput(seat,{type:'press'})) return;
  holdSource=source;
  closeTools();
  refresh();
}
function endHold(source) {
  if(holdSource!==source||!game.charge) return;
  pump(performance.now());
  input({type:'release'});
  holdSource=null;
  refresh();
}
function cancelHold() {
  if(!game.charge) return;
  input({type:'cancel'});
  holdSource=null;
  refresh();
}

fireButton.onpointerdown=e=>{
  if(e.button!==0 || !canAim()) return;
  e.preventDefault();
  fireButton.setPointerCapture(e.pointerId);
  startHold(e.pointerId);
};
fireButton.onpointerup=e=>endHold(e.pointerId);
fireButton.onpointercancel=fireButton.onlostpointercapture=e=>{
  if(holdSource===e.pointerId) cancelHold();
};
fireButton.oncontextmenu=e=>e.preventDefault();
window.addEventListener('keyup',e=>{
  if(e.key===' ') endHold('space');
});
window.addEventListener('blur',()=>{game.drive=0;cancelHold();});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden) {game.drive=0;cancelHold();}
});

function menuLabels() {
  const size=fieldWidth()===W?'':' · '+game.rules.mapSize+' · '+fieldWidth()+' px';
  $('mapName').textContent=game.map.name+size+(game.map.seed?' · #'+game.map.seed:'')+(game.daily?' · '+game.daily:'');
  $('score').textContent=game.score.map((n,i)=>teamName(i)+' '+n).join('  ·  ')+'  ·  First to '+game.rules.wins;
  $('matchSetup').querySelector('span').textContent=(game.daily?'Daily':game.rules.mode)+'  ›';
  $('classic').hidden=!game.map.seed || game.rules.terrain==='classic';
  $('classic').textContent=game.rules.world==='desert'?'Classic map':'Classic ridge';
  $('sound').textContent='Sound · '+(sfx.muted?'Off':'On');
  $('mode').textContent=game.rules.seats>2 || game.rules.bots ? 'Players · '+game.rules.seats+' ›' :
    game.cpu?'Opponent · CPU':'Local · 2P';
  $('mode').disabled=!!game.daily;
  $('replay').disabled=!lastShot || !['aim','round','over'].includes(game.phase);
}

const roundDone=()=>game.phase==='over'||game.phase==='round';
function showMenu() {
  cancelHold();
  game.drive=0;
  $('toast').hidden=true;
  closeTools();
  game.paused=true;
  menu.querySelector('h1').textContent=roundDone()?game.result:'Scorched Land';
  $('guide').hidden=roundDone();
  $('guide').querySelector('p').textContent=game.objective.kind==='classic'?
    'Hold Space or Fire to charge. Release to shoot. High arcs drift farther in the wind.':objectiveHints[game.objective.kind];
  $('garageOpen').hidden=game.phase==='round';
  $('garageOpen').textContent=game.round===1 && !game.turn && game.phase==='aim'?
    (shopOpen(game.rules)?'Garage & shop':'Garage'):'New match · Garage';
  $('resume').textContent=game.phase==='round'?(shopOpen(game.rules)?'Shop & next round':'Next round'):game.phase==='over'?'Rematch':'Resume';
  menuLabels();
  if(!menu.open) menu.showModal();
  $('resume').focus({preventScroll:true});
}

function resume() {
  leaveTitle();
  game.paused=false;
  menu.close();
  document.activeElement?.blur();
  prev=performance.now();
  accumulator=0;
  lastPhase=game.phase;
  lastTurn=game.turn;
  refresh();
}
function restartMatch() {
  resetGame(game.seed,game.initial,game.daily,game.rules);
  resume();
}
function workshop(between) {
  menu.close();
  openGarage(between,players=>{
    if(between) nextRound(players);
    else resetGame(game.seed,players,'',game.rules);
    resume();
  },showMenu);
}

$('mode').onclick=()=>{
  if(game.rules.seats>2 || game.rules.bots) return editMatch('sandbox','players');
  game.cpu=!game.cpu;
  if(auto() && game.phase==='aim') prepareCPU();
  menuLabels();
  sfx.play('select');
};
function mute() {
  sfx.toggle();
  menuLabels();
  if (!menu.open) notify(sfx.muted?'Sound off':'Sound on');
  sfx.play('select');
}
$('sound').onclick=mute;
$('reset').onclick=restartMatch;
function newMatch(seed,rules) {
  resetGame(seed,freshRoster(game.players,rules),'',rules);
  resume();
}
$('newMap').onclick=()=>game.rules.mode==='casual'?newMatch(newCasualSeed(),CASUAL):
  newMatch(newSeed(),normalizeRules({...game.rules,battlefield:'',
    terrain:game.rules.terrain==='classic'?'random':game.rules.terrain}));
$('classic').onclick=()=>{
  const desert=game.rules.world==='desert';
  newMatch(desert?0:game.seed,desert && game.rules.mode==='casual'?CASUAL:
    normalizeRules({...game.rules,mode:'sandbox',terrain:'classic',battlefield:''}));
};
function startEditedMap(seed,rules,cpu) {
  game.cpu=cpu;
  newMatch(seed,rules);
}
$('editMap').onclick=()=>{
  menu.close();
  openEditor(startEditedMap,showMenu);
};
function editMatch(mode,page) {
  menu.close();
  openSetup((seed,rules,cpu)=>{
    game.cpu=cpu;
    newMatch(seed,rules);
  },showMenu,mode,page);
}
$('worlds').onclick=()=>editMatch('sandbox','worlds');
$('matchSetup').onclick=()=>editMatch(game.rules.mode,'flight');
$('daily').onclick=()=>{
  const date=new Date().toISOString().slice(0,10);
  const seed=Math.floor(Date.parse(date)/86400000);
  game.cpu=true;
  resetGame(seed,freshRoster(),date);
  resume();
};
$('garageOpen').onclick=()=>workshop(false);
$('resume').onclick=()=>{
  if(game.phase==='round' && !shopOpen(game.rules)) {nextRound(game.players);resume();}
  else if(game.phase==='round') workshop(true);
  else if(game.phase==='over') restartMatch();
  else resume();
};
$('replay').onclick=()=>{
  if(beginReplay()) resume();
};
function finishReplay() {
  restoreMatch();
  refresh();
  render();
  showMenu();
}
$('replayStop').onclick=finishReplay;
$('maps').onclick=()=>{
  if(game.replaying) finishReplay();
  else showMenu();
};
menu.oncancel=e=>{
  e.preventDefault();
  if(!roundDone()) resume();
};
menu.onclick=e=>{
  if(e.target!==menu || roundDone()) return;
  const b=menu.getBoundingClientRect();
  if(e.clientX<b.left || e.clientX>b.right || e.clientY<b.top || e.clientY>b.bottom) resume();
};

function activate() {
  if(!canAim()) return;
  closeTools();
  if(!game.rules.abilities) return notify('Abilities disabled');
  if(!input({type:'ability'})) notify(current().used?'Already used':'Hull at full health');
  else notify(abilities[current().ability].hint);
  refresh();
}
$('ability').onclick=activate;

let fuelTimer;
function updateFuel() {
  const value=String(Math.ceil(current().fuel));
  if(fuelValue.textContent!==value) fuelValue.textContent=value;
}
function clearFuelWarning() {
  clearTimeout(fuelTimer);
  fuelDisplay.classList.remove('empty');
}
function warnFuel() {
  if(fuelDisplay.classList.contains('empty')) return;
  fuelDisplay.classList.add('empty');
  fuelTimer=setTimeout(clearFuelWarning,1000);
}
function startDrive(dir) {
  closeTools();
  if(!current().fuel) return warnFuel();
  return input({type:'drive',dir});
}
const directions={a:-1,arrowleft:-1,d:1,arrowright:1};
for(const [id,dir] of [['left',-1],['right',1]]) {
  const button=$(id);
  // The target still receives a tap when the empty tank's button is disabled.
  button.parentElement.onpointerdown=e=>{
    if(!canAim() || e.button!==0) return;
    e.preventDefault();
    if(startDrive(dir)) button.setPointerCapture(e.pointerId);
  };
  button.oncontextmenu=e=>e.preventDefault();
  button.onpointercancel=button.onpointerup=button.onlostpointercapture=()=>{
    if(game.drive===dir) input({type:'drive',dir:0});
  };
}
window.addEventListener('keyup',e=>{
  if(directions[e.key.toLowerCase()]===game.drive) input({type:'drive',dir:0});
});

$('weapon').onclick=()=>{
  const opening=picker.hidden;
  closeTools();
  if(!opening) return;
  picker.hidden=false;
  main.classList.add('picking');
  $('loadout').textContent=current().name+' · '+current().health+' HP';
  showWeaponInfo(current().weapon);
  $('rack').scrollTop=0;
  sfx.play('select');
};
$('closePicker').onclick=closeTools;
function showWeaponInfo(index) {
  const w=weapons[index];
  $('weaponInfo').innerHTML='<b>'+w.family+(w.damage?' · '+w.damage+' DMG':'')+'</b> '+w.detail;
}
weapons.forEach((weapon,i)=>{
  const button=document.createElement('button');
  button.dataset.weapon=i;
  const key=(i>=9?'⇧':'')+(i%9+1);
  button.innerHTML='<canvas width="42" height="42" aria-hidden="true"></canvas>'+
    '<span><b>'+weapon.name+'</b><small>'+weapon.hint+'</small></span>'+
    '<span class="stock"></span><kbd>'+key+'</kbd>';
  drawWeaponIcon(button.querySelector('canvas').getContext('2d'),i,0,0,42);
  button.onpointerenter=button.onfocus=()=>showWeaponInfo(i);
  button.onclick=()=>selectWeapon(i);
  $('rack').append(button);
});

$('angle').onclick=()=>{
  const opening=adjust.hidden;
  closeTools();
  if(!opening) return;
  adjust.hidden=false;
  main.classList.add('picking');
  readout();
  sfx.play('select');
};
range.oninput=()=>setAngle(+range.value);
$('plus').onclick=()=>setAngle(current().angle+1);
$('minus').onclick=()=>setAngle(current().angle-1);
$('face').onclick=()=>{
  if(canAim() && input({type:'face',dir:-current().dir})) {
    sfx.play('aim');
    readout();
  }
};

function aimAt(e) {
  const box=canvas.getBoundingClientRect();
  const {x,y}=shotCamera.unproject((e.clientX-box.left)*W/box.width,(e.clientY-box.top)*H/box.height);
  const t=current();
  if((x-t.x)*t.dir<-18) input({type:'face',dir:-t.dir});
  const b=barrel(t);
  const dx=(x-b.pinX)*t.dir;
  if(dx>=0) setAngle(Math.atan2(b.pinY-y,dx)/RAD);
}

window.addEventListener('pointerdown',()=>{
  sfx.unlock();
},{capture:true});
initNavigation();

window.addEventListener('keydown',e=>{
  if(e.altKey || e.ctrlKey || e.metaKey || !game.tanks) return;
  sfx.unlock();
  const key=e.key.toLowerCase();
  if(titleOpen) {
    if(document.querySelector('dialog[open]') || e.repeat) return;
    if(key==='escape' && titleCanResume) resume();
    else if(key==='m') sfx.toggle();
    else if((key===' '||key==='enter') && document.activeElement?.tagName!=='BUTTON') {
      e.preventDefault();
      $(titleCanResume?'titleResume':'quick').click();
    }
    return;
  }
  if(game.replaying) {
    if(key==='escape' || key===' ') {e.preventDefault();finishReplay();}
    return;
  }
  if(menu.open) {
    if(key==='m' && !e.repeat) mute();
    return;
  }
  if(key==='escape') {
    e.preventDefault();
    if(e.repeat) return;
    if(game.charge) cancelHold();
    else if(!picker.hidden || !adjust.hidden) closeTools();
    else showMenu();
    return;
  }
  if(key==='m' && !e.repeat) { mute(); return; }
  if(key===' ') {
    e.preventDefault();
    if(!e.repeat) startHold('space');
    return;
  }
  if(!canAim()) return;
  if(navigateKey(key)) {e.preventDefault();return;}
  const step=e.shiftKey?5:1;
  const number=e.code.match(/^(?:Digit|Numpad)([1-9])$/);
  if(Object.hasOwn(directions,key)) {
    if(!e.repeat) startDrive(directions[key]);
  }
  else if(key==='e') {if(!e.repeat) activate();}
  else if(key==='q') {if(!e.repeat) $('weapon').click();}
  else if(key==='f') {if(!e.repeat) $('face').click();}
  else if(key==='arrowup' || key==='w') setAngle(current().angle+step);
  else if(key==='arrowdown' || key==='s') setAngle(current().angle-step);
  else if(number) selectWeapon(+number[1]-1+(e.shiftKey?9:0));
  else return;
  e.preventDefault();
});

let prev, accumulator=0;
function pump(now) {
  if(prev===undefined) prev=now;
  if(now<=prev) return;
  // Limit catch-up after backgrounding. Input edges and frames share the clock.
  accumulator+=Math.min(.25,(now-prev)/1000);
  prev=now;
  while(accumulator>=STEP-1e-10) { tick(); fx.update(STEP); accumulator-=STEP; }
}
function frame(now) {
  sfx.update(game,titleOpen);
  if(titleOpen && !reduceMotion.matches) drawTitle(now);
  if(!game.paused) {
    pump(now);
    if(game.phase==='replayEnd') {finishReplay(); requestAnimationFrame(frame);return;}
    updateFuel();
    if(!current().fuel && !$('left').disabled) {
      refresh();
      if(canAim() && game.turn===lastTurn) warnFuel();
    }
    if(game.charge) {
      $('power').value=current().power;
    }
    render();
    if(lastPhase!==game.phase || lastTurn!==game.turn) {
      closeTools();
      // The next local gunner can start charging between a lock and this frame.
      if(!game.charge) holdSource=null;
      lastTurn=game.turn;
      lastPhase=game.phase;
      refresh();
      if(roundDone()) showMenu();
    }
  }
  requestAnimationFrame(frame);
}

function start() {
  prepareArt();
  initTitle();
  const params=new URLSearchParams(location.search);
  const seed=params.get('seed'), world=params.get('world'), size=params.get('size');
  const settings={};
  if(Object.hasOwn(WORLD_NAMES,world)) settings.world=world;
  if(Object.hasOwn(mapSizes,size)) Object.assign(settings,{mode:'sandbox',mapSize:size});
  resetGame(/^\d{1,6}$/.test(seed) ? Number(seed) : newSeed(),undefined,'',
    Object.keys(settings).length?settings:CASUAL);
  lastPhase=game.phase;
  lastTurn=game.turn;
  menuLabels();
  refresh();
  if(!params.has('seed') && !params.has('world') && !settings.mapSize) titleMenu();
  requestAnimationFrame(frame);
}
if(Array.from(document.images).every(image=>image.complete)) start();
else window.addEventListener('load',start,{once:true});
