const $=id=>document.getElementById(id);
const main=document.querySelector('main');
const menu=$('menu'), picker=$('picker'), adjust=$('adjust'), range=$('range');
const fireButton=$('fire');
const fuelDisplay=$('fuel'), fuelValue=fuelDisplay.querySelector('b');
// Browsers block external manifests on file URLs. The single-file build
// embeds its manifest and can keep it even when launched from disk.
if(location.protocol==='file:') document.querySelector('link[rel=manifest][href$=".webmanifest"]')?.remove();
let toastTimer, lastPhase, lastTurn, holdSource;
const input=action=>!matchReplays.active && session.input(action);

// Match portrait.css so the canvas and the buttons change layout together.
const portraitLayout=matchMedia('(max-aspect-ratio:3/4) and (max-width:860px) and (min-height:540px)');
portraitLayout.addEventListener('change',()=>{
  // Paused replay frames don't redraw on their own when the screen rotates.
  if(matchReplays.active) render();
});

// Portrait scores have their own canvas. Keep it intact between changes,
// including while seeking a replay or receiving a replacement snapshot.
let portraitScoreKey;
function portraitScoreChanged() {
  const {rules,tanks,active,score,round,wind}=game;
  const key=JSON.stringify([active,score,round,wind,turnSecondsLeft(),rules.wins,rules.teams,rules.objective,
    tanks.map((t,i)=>[t.name,t.color,t.chassis,t.team,t.health,t.maxHealth,t.shield,isBot(i)])]);
  if(portraitScoreKey===key) return false;
  portraitScoreKey=key;
  return true;
}

function portraitBoard(many) {
  const c=$('portraitScores'), g=c.getContext('2d');
  const width=many?640:912, height=many?(game.tanks.length>4?212:130):160;
  if(c.width!==width) c.width=width;
  if(c.height!==height) c.height=height;
  g.fillStyle='#171228';
  g.fillRect(0,0,width,height);
  return g;
}

function portraitControls(t,action) {
  const button=$('weapon'), angle=$('angle'), gauge=$('powerGauge');
  if(button.dataset.icon!==String(t.weapon)) {
    const g=button.querySelector('canvas').getContext('2d');
    g.clearRect(0,0,42,42);
    drawWeaponIcon(g,t.weapon,0,0,42);
    button.querySelector('span').textContent=weapons[t.weapon].name;
    button.dataset.icon=t.weapon;
  }
  const stock=t.ammo[t.weapon], count=stock<0?'∞':'×'+stock;
  if(button.lastElementChild.textContent!==count) button.lastElementChild.textContent=count;
  if(angle.lastElementChild.textContent!==t.angle+'°') {
    angle.lastElementChild.textContent=t.angle+'°';
    angle.querySelector('path:last-child').setAttribute('transform','rotate('+-t.angle+' 4 21)');
  }
  const charge=gauge.querySelector('b');
  if(charge.textContent!==t.power+'%') {
    charge.textContent=t.power+'%';
    gauge.style.setProperty('--charge',t.power+'%');
  }
  const previous=t.lastPower?t.lastPower+'%':'-20%';
  if(gauge.style.getPropertyValue('--previous')!==previous) gauge.style.setProperty('--previous',previous);
  if(fireButton.dataset.action!==action) fireButton.dataset.action=action;
}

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
  const focus=document.activeElement;
  const opener=picker.contains(focus)?$('weapon'):adjust.contains(focus)?$('angle'):null;
  picker.hidden=adjust.hidden=true;
  $('weapon').setAttribute('aria-expanded','false');
  $('angle').setAttribute('aria-expanded','false');
  if(opener && canControl()) opener.focus({preventScroll:true});
  main.classList.remove('picking');
  cancelNavigation();
}

function angleReadout(t=current()) {
  $('angle').setAttribute('aria-label','Angle '+t.angle+' degrees');
  if(!adjust.hidden) {
    range.value=t.angle;
    adjust.querySelector('output').textContent='Angle '+t.angle+'°';
  }
}
function readout() {
  const t=current();
  angleReadout(t);
  $('power').value=t.power;
  $('weapon').setAttribute('aria-label','Weapon '+weapons[t.weapon].name);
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
  $('left').disabled=$('right').disabled=!canControl()||!current().fuel;
  updateFuel();
  clearFuelWarning();
  $('ability').disabled=!canControl()||current().used||!game.rules.abilities;
  document.title='Scorched Land · '+(game.practice?'Firing range':WORLD_NAMES[game.rules.world]);
  const ability=abilities[current().ability];
  $('ability').textContent=!game.rules.abilities?'Off':current().disabled?'Jammed':current().used?(current().anchored?'Anchored':'Used'):ability.name;
  $('ability').dataset.hint=ability.hint+' [E]';
  $('angle').disabled=$('weapon').disabled=!canControl();
  fireButton.disabled=!canControl() && !(game.charge && session.controls(game.active));
  fireButton.setAttribute('aria-label','Hold to charge, release to '+(game.objective.kind==='volley'?'lock shot':'fire'));
  main.classList.toggle('charging',!!game.charge);
  main.classList.toggle('busy',!canControl());
  const t=current();
  $('status').textContent=game.phase==='over'?game.result:
    t.name+(auto()?' (CPU)':'')+' · '+(game.charge?'Charging':game.phase)+(t.fuel?'':' · Out of fuel')+
    ' · '+game.tanks.map(p=>p.name+' ('+controlLabel(p.seat)+') '+p.health+' HP').join(', ')+shotGuide.description();
  readout();
}

function setAngle(value) {
  if(!canControl()) return;
  const n=clamp(Math.round(value),+range.min,+range.max);
  if(current().angle===n || !input({type:'aim',angle:n})) return;
  sfx.play('aim');
  angleReadout();
}

function selectWeapon(n) {
  if(!canControl()) return;
  if(!allowedWeapon(game.rules,n)) return notify('Weapon disabled');
  if(!input({type:'weapon',index:n})) return notify('Out of stock');
  sfx.play('select');
  closeTools();
  readout();
}

// Only the key or pointer that started a hold can release that shot.
function startHold(source) {
  if(!canControl() || holdSource!=null) return;
  const seat=game.active;
  pump(performance.now());
  if(!session.input({type:'press'},seat)) return;
  heldDrives.clear();
  holdSource=source;
  closeTools();
  refresh();
}
function endHold(source) {
  if(holdSource!==source || (session.local && !game.charge)) return;
  pump(performance.now());
  input({type:'release'});
  holdSource=null;
  refresh();
}
function cancelHold() {
  if(!game.charge && holdSource==null) return;
  input({type:'cancel'});
  holdSource=null;
  refresh();
}

// Keep native long-press magnification off pointer-driven surfaces. Other
// buttons need the browser's synthesized click after a tap.
for(const target of [canvas,$('portraitScores'),$('minimap'),fireButton,...main.querySelectorAll('.drive-target')]) {
  target.addEventListener('touchstart',e=>e.preventDefault(),{passive:false});
  target.oncontextmenu=e=>e.preventDefault();
}

fireButton.onpointerdown=e=>{
  if(e.button!==0 || !canControl()) return;
  e.preventDefault();
  fireButton.setPointerCapture(e.pointerId);
  startHold(e.pointerId);
};
fireButton.onpointerup=e=>endHold(e.pointerId);
fireButton.onpointercancel=fireButton.onlostpointercapture=e=>{
  if(holdSource===e.pointerId) cancelHold();
};
window.addEventListener('keyup',e=>{
  if(e.key===' ') endHold('space');
});
function stopControls() {
  cancelNavigation();
  heldDrives.clear();
  if(!game.tanks || game.replaying || matchReplays.active) return;
  if(game.drive || session.drivePending) input({type:'drive',dir:0});
  cancelHold();
}
window.addEventListener('blur',stopControls);
document.addEventListener('visibilitychange',()=>{if(document.hidden) stopControls();});

function resume() {
  leaveTitle();
  session.pause(false);
  menu.close();
  document.activeElement?.blur();
  prev=performance.now();
  accumulator=0;
  lastPhase=game.phase;
  lastTurn=game.turn;
  refresh();
}
function restartMatch() {
  session.start(game.seed,game.rules,{players:game.initial,daily:game.daily});
  resume();
}
function workshop(between) {
  menu.close();
  openGarage(between,players=>{
    if(between) session.next(players);
    else session.start(game.seed,game.rules,{players});
    resume();
  },showMenu);
}

function mute() {
  sfx.toggle();
  if (!menu.open) notify(sfx.muted?'Sound off':'Sound on');
  sfx.play('select');
}
function newMatch(seed,rules,cpu=game.cpu) {
  session.start(seed,rules,{cpu});
  resume();
}
function startEditedMap(seed,rules,cpu) {
  newMatch(seed,rules,cpu);
}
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

function activate() {
  if(!canControl()) return;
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
// The most recent direction wins until its key or pointer is released.
// An alias or a second finger can still be holding the same direction.
const heldDrives=new Map();
const driveDirection=()=>Array.from(heldDrives.values()).at(-1)||0;
function startDrive(source,dir) {
  closeTools();
  if(!current().fuel) return warnFuel();
  if(!game.drive && !session.drivePending) heldDrives.clear();
  if(dir!==driveDirection() && !input({type:'drive',dir})) return false;
  heldDrives.set(source,dir);
  return true;
}
function endDrive(source) {
  if(!heldDrives.has(source)) return;
  const previous=driveDirection();
  heldDrives.delete(source);
  const dir=driveDirection();
  if(dir!==previous && (session.drivePending || game.drive)) input({type:'drive',dir});
}
const directions={a:-1,arrowleft:-1,d:1,arrowright:1};
for(const [id,dir] of [['left',-1],['right',1]]) {
  const button=$(id);
  // The target still receives a tap when the empty tank's button is disabled.
  button.parentElement.onpointerdown=e=>{
    if(!canControl() || e.button!==0) return;
    e.preventDefault();
    if(startDrive(e.pointerId,dir)) button.setPointerCapture(e.pointerId);
  };
  button.onpointercancel=button.onpointerup=button.onlostpointercapture=e=>endDrive(e.pointerId);
}
window.addEventListener('keyup',e=>endDrive(e.code||e.key.toLowerCase()));

$('weapon').onclick=()=>{
  const opening=picker.hidden;
  closeTools();
  if(!opening) return;
  picker.hidden=false;
  $('weapon').setAttribute('aria-expanded','true');
  main.classList.add('picking');
  $('loadout').textContent=current().name+' · '+current().health+' HP';
  showWeaponInfo(current().weapon);
  const rack=$('rack'), selected=rack.querySelector('[aria-pressed=true]');
  rack.scrollTop=0;
  if(selected) {
    rack.scrollTop=Math.max(0,selected.getBoundingClientRect().bottom-rack.getBoundingClientRect().bottom);
    selected.focus({preventScroll:true});
  }
  sfx.play('select');
};
$('closePicker').onclick=closeTools;

// On phones the tools can cover the entire HUD. Keep Tab inside the open
// controls so Space cannot trigger a hidden ability or another action.
function tabInTool(panel,backward) {
  const items=Array.from(panel.querySelectorAll('button:enabled,input:enabled'))
    .filter(el=>el.getClientRects().length);
  const i=items.indexOf(document.activeElement);
  const next=backward?items[i-1] || items.at(-1):items[i+1] || items[0];
  next?.focus();
}

// Keep disabled items in their grid cells while skipping them for focus.
// Hidden weapons take no space and the rack changes column count on phones.
function browseWeapons(key) {
  const rack=$('rack');
  const items=Array.from(rack.children).filter(b=>!b.hidden);
  const columns=getComputedStyle(rack).gridTemplateColumns.split(' ').length;
  const step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-columns,ArrowDown:columns,Home:1,End:-1}[key];
  let i=items.indexOf(document.activeElement);
  if(key==='Home' || i<0 && step>0) i=-1;
  if(key==='End' || i<0 && step<0) i=items.length;
  for(i+=step;i>=0 && i<items.length;i+=step) {
    if(!items[i].disabled) {
      items[i].focus();
      break;
    }
  }
}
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

$('angle').onclick=e=>{
  const opening=adjust.hidden;
  closeTools();
  if(!opening) return;
  adjust.hidden=false;
  $('angle').setAttribute('aria-expanded','true');
  main.classList.add('picking');
  readout();
  if(!e.detail) range.focus({preventScroll:true});
  sfx.play('select');
};
range.oninput=()=>setAngle(+range.value);
$('adjustDone').onclick=closeTools;
$('plus').onclick=()=>setAngle(current().angle+1);
$('minus').onclick=()=>setAngle(current().angle-1);
$('face').onclick=()=>{
  if(canControl() && input({type:'face',dir:-current().dir})) {
    sfx.play('aim');
    readout();
  }
};

function aimAt(e) {
  const box=canvas.getBoundingClientRect();
  const {x,y}=shotCamera.unproject((e.clientX-box.left)*W/box.width,(e.clientY-box.top)*H/box.height);
  const t=current();
  const dir=(x-t.x)*t.dir<-18?-t.dir:t.dir;
  if(dir!==t.dir && !input({type:'face',dir})) return;
  // In a hosted game the next snapshot hasn't confirmed the turn yet.
  const b=barrel(t.dir===dir?t:{...t,dir});
  const dx=(x-b.pinX)*dir;
  // The barrel pivot sits ahead of the tank center. A tap directly over
  // the hull should still reach the steepest angle without flipping sides.
  if(dx>=0 || y<b.pinY) setAngle(Math.atan2(b.pinY-y,Math.max(0,dx))/RAD);
}

window.addEventListener('pointerdown',()=>{
  if(!main.inert) sfx.unlock();
},{capture:true});
initNavigation();

window.addEventListener('keydown',e=>{
  if(main.inert || e.ctrlKey || e.metaKey || !game.tanks) return;
  // Safari uses Option+Tab to reach every control.
  if(e.altKey && e.key!=='Tab') return;
  sfx.unlock();
  const key=e.key.toLowerCase();
  if(matchReplays.active) return matchReplays.key(e);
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
  if(key==='tab' && (!picker.hidden || !adjust.hidden)) {
    e.preventDefault();
    tabInTool(picker.hidden?adjust:picker,e.shiftKey);
    return;
  }
  if(key==='escape') {
    e.preventDefault();
    if(e.repeat) return;
    if((game.charge || holdSource!=null) && session.controls(game.active)) cancelHold();
    else if(!picker.hidden || !adjust.hidden) closeTools();
    else showMenu();
    return;
  }
  if(key==='m' && !e.repeat) { mute(); return; }
  if(key==='enter' && e.repeat) {
    // Holding Enter after choosing an item must not reopen its panel.
    e.preventDefault();
    return;
  }
  if(!picker.hidden) {
    if(key.startsWith('arrow') || key==='home' || key==='end') {
      e.preventDefault();
      browseWeapons(e.key);
      return;
    }
    // Let Space activate the focused button without also charging a shot.
    if(key===' ') return;
  }
  if(!adjust.hidden) {
    if(key==='enter' && e.target===range) {
      e.preventDefault();
      closeTools();
      return;
    }
    if(key===' ' && adjust.contains(e.target) && e.target!==range) return;
    if(key.startsWith('arrow')) {
      if(e.target===range && !e.shiftKey) return;
      e.preventDefault();
      const direction=key==='arrowup' || key==='arrowright'?1:-1;
      setAngle(current().angle+direction*(e.shiftKey?5:1));
      return;
    }
  }
  if(key===' ') {
    e.preventDefault();
    if(!e.repeat) startHold('space');
    return;
  }
  if(!canControl()) return;
  if(navigateKey(key)) {e.preventDefault();return;}
  const step=e.shiftKey?5:1;
  const number=e.code.match(/^(?:Digit|Numpad)([1-9])$/);
  if(Object.hasOwn(directions,key)) {
    if(!e.repeat) startDrive(e.code||key,directions[key]);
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
  while(accumulator>=STEP-1e-10) { session.step(); fx.update(STEP); accumulator-=STEP; }
}
function frame(now) {
  sfx.update(game,titleOpen);
  if(matchReplays.active) {
    matchReplays.frame(now);
    requestAnimationFrame(frame);
    return;
  }
  if(titleOpen && !reduceMotion.matches) {
    // Freeze the dimmed battlefield behind a dialog. Resume at the same
    // point in the shot instead of jumping to a new explosion on return.
    if(document.querySelector('dialog[open]')) titleEpoch=now-titleScene.time*1000;
    else drawTitle(now);
  }
  if(!game.paused) {
    pump(now);
    if(game.practice) firingRange.update();
    if(game.phase==='replayEnd') {finishReplay(); requestAnimationFrame(frame);return;}
    updateFuel();
    if(!current().fuel && !$('left').disabled) {
      refresh();
      if(canControl() && game.turn===lastTurn) warnFuel();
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
  profiles.init();
  matchReplays.init();
  initTitle();
  initPauseMenu();
  const params=new URLSearchParams(location.search);
  const seed=params.get('seed'), world=params.get('world'), size=params.get('size');
  const settings={};
  if(Object.hasOwn(WORLD_NAMES,world)) settings.world=world;
  if(Object.hasOwn(mapSizes,size)) Object.assign(settings,{mode:'sandbox',mapSize:size});
  session.start(/^\d{1,6}$/.test(seed) ? Number(seed) : newSeed(),
    Object.keys(settings).length?settings:profiles.casual());
  lastPhase=game.phase;
  lastTurn=game.turn;
  refresh();
  if(!params.has('seed') && !params.has('world') && !settings.mapSize) titleMenu();
  else render();
  requestAnimationFrame(frame);
}
