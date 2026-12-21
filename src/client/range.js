// Practice borrows the regular gun, terrain and collision simulation. Keep
// its UI, target rotations and running totals out of saved matches and rooms.
const firingRange=(()=>{
  let saved, bar, panel, wind, gravityInput, bullseye, totals, score;

  function init() {
    bullseye=document.createElement('canvas');
    bullseye.width=bullseye.height=15;
    bullseye.setAttribute('aria-hidden','true');
    const g=bullseye.getContext('2d');
    for(let y=-7;y<=7;y++) for(let x=-7;x<=7;x++) {
      const r=Math.hypot(x,y);
      if(r>7.2 && x && y) continue;
      g.fillStyle=r>6.6?'#150d22':r>4.7?'#ff5743':r>2.4?'#fff5cd':'#ff3928';
      g.fillRect(x+7,y+7,1,1);
    }
    $('titleRange').prepend(bullseye);
    $('titleRange').onclick=open;
    window.addEventListener('keydown',e=>{
      if(!game.practice || game.paused || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if(e.key.toLowerCase()==='r') reset();
    });
  }

  function buildUI() {
    bar=document.createElement('section');
    bar.id='rangeBar';
    bar.setAttribute('aria-label','Firing range');
    bar.innerHTML=`
      <div class="range-title"><strong>Firing range</strong><small>∞ Ammo · <span id="rangeHP"></span> HP</small></div>
      <label>Wind <output for="rangeWind"></output>
        <input id="rangeWind" type="range" min="-24" max="24" value="0" aria-label="Wind"></label>
      <label>Gravity <output for="rangeGravity"></output>
        <input id="rangeGravity" type="range" min="60" max="140" step="5" value="100" aria-label="Gravity"></label>
      <div class="range-score" role="status"><strong></strong><small></small></div>
      <button id="rangeReset" aria-keyshortcuts="R" title="Reset range [R]">Reset</button>
      <button id="rangeExit">Exit</button>`;
    main.insertBefore(bar,$('hud'));
    const icon=bullseye.cloneNode();
    icon.getContext('2d').drawImage(bullseye,0,0);
    bar.firstElementChild.prepend(icon);
    wind=$('rangeWind');
    gravityInput=$('rangeGravity');
    score=bar.querySelector('.range-score');
    for(const input of [wind,gravityInput]) {
      input.oninput=conditions;
      input.onpointerup=()=>input.blur();
      input.onkeydown=e=>{
        if(e.key.startsWith('Arrow') || ['Home','End','PageUp','PageDown'].includes(e.key)) e.stopPropagation();
      };
    }
    $('rangeReset').onclick=reset;
    $('rangeExit').onclick=exit;

    panel=document.createElement('dialog');
    panel.id='rangePause';
    panel.className='book';
    panel.setAttribute('aria-labelledby','rangeName');
    panel.innerHTML=`
      <header><h2 id="rangeName">Firing range</h2><button aria-label="Resume practice">×</button></header>
      <p>Three targets. No return fire. The numbers above them show horizontal distance in pixels.</p>
      <p>Pick a weapon with Q or the arsenal button. Hold Space or Fire, then release to shoot.</p>
      <button id="freshTargets" aria-pressed="false">Restore after each shot <b>Off</b></button>
      <button id="rangeResume" class="sun" autofocus>Resume</button>
      <footer><button id="rangeRestart">Reset range</button><button id="rangeHome">Main menu</button></footer>`;
    main.append(panel);
    panel.onkeydown=e=>e.stopPropagation();
    panel.oncancel=e=>{e.preventDefault();unpause();};
    panel.querySelector('header button').onclick=$('rangeResume').onclick=unpause;
    $('rangeRestart').onclick=reset;
    $('rangeHome').onclick=exit;
    const fresh=$('freshTargets');
    fresh.onclick=()=>{
      const on=fresh.getAttribute('aria-pressed')!=='true';
      fresh.setAttribute('aria-pressed',on);
      fresh.querySelector('b').textContent=on?'On':'Off';
    };
  }

  function open() {
    if(!bar) buildUI();
    saved={game,lastShot,liveMatch,resumable:titleCanResume};
    bar.hidden=false;
    $('maps').setAttribute('aria-controls',panel.id);
    wind.value=0;
    gravityInput.value=100;
    reset();
  }

  function conditions() {
    const speed=+wind.value, scale=+gravityInput.value;
    game.rules=normalizeRules({...game.rules,steadyWind:speed,gravity:scale});
    game.wind=speed;
    wind.previousElementSibling.textContent=speed?(speed<0?'← ':'→ ')+Math.abs(speed)+' m/s':'Calm';
    wind.setAttribute('aria-valuetext',speed?Math.abs(speed)+' m/s '+(speed<0?'left':'right'):'Calm');
    gravityInput.previousElementSibling.textContent=scale+'%';
    gravityInput.setAttribute('aria-valuetext',scale+'%');
  }

  // A fixed ridge, three distances and identical tank builds make repeated
  // shots comparable. Keep the gunner's aim and weapon when reloading.
  function reload(keepImpact=false) {
    const previous=game.practice && game.tanks[0];
    const rules=normalizeRules({world:'desert',terrain:'canyon',relief:75,seats:4,starter:'first',
      ammunition:'unlimited',gear:false,shop:false,supplies:'off',gas:false,water:false,lava:false,
      wind:'steady',steadyWind:+wind.value,gravity:+gravityInput.value});
    resetGame(401,undefined,'',rules);
    game.practice=true;
    game.cpu=false;
    // Keep the flag clear of the middle target on this four-seat ridge.
    game.map.flag=820;
    for(const t of game.tanks) if(t.seat) { t.dir=-1; t.angle=33; }
    if(previous) {
      const {weapon,dir,angle,lastPower}=previous;
      Object.assign(current(),{weapon,dir,angle,lastPower,power:lastPower||0});
      if(keepImpact) current().lastAim=previous.lastAim;
    }
    shotCamera.reset();
  }

  function reset() {
    cancelHold();
    closeTools();
    panel.close();
    totals={shots:0,hits:0,damage:0};
    reload();
    conditions();
    resume();
    update();
  }

  function pause() {
    cancelHold();
    game.drive=0;
    closeTools();
    game.paused=true;
    panel.showModal();
  }
  function unpause() {
    panel.close();
    resume();
  }

  function exit() {
    cancelHold();
    panel.close();
    bar.hidden=true;
    $('maps').setAttribute('aria-controls','menu');
    $('toast').hidden=true;
    main.classList.remove('charging','busy');
    emit('clear');
    ({game,lastShot,liveMatch}=saved);
    titleMenu(saved.resumable);
    saved=null;
    $('titleRange').focus();
  }

  function update() {
    // All seats are local. When the shot and every fall have settled, give
    // control straight back to Mica before the next frame accepts any input.
    if(roundDone() || (game.phase==='aim' && game.active!==0)) {
      if(roundDone() || !game.tanks[0].health || $('freshTargets').getAttribute('aria-pressed')==='true') {
        for(const key of Object.keys(totals)) totals[key]+=game.stats[0][key];
        reload(true);
      } else {
        game.active=0;
        current().fuel=tankStats(current(),game.rules).fuel;
        current().used=false;
      }
    }
    const locked=!canAim();
    if(wind.disabled!==locked) wind.disabled=gravityInput.disabled=locked;
    const {shots,hits,damage}=game.stats[0];
    const result=(totals.hits+hits)+' / '+(totals.shots+shots)+' hits';
    const hp=String(game.tanks[0].health);
    if($('rangeHP').textContent!==hp) $('rangeHP').textContent=hp;
    if(score.firstChild.textContent!==result) score.firstChild.textContent=result;
    const loss=(totals.damage+damage)+' damage';
    if(score.lastChild.textContent!==loss) score.lastChild.textContent=loss;
  }

  function target(t) {
    const distance=Math.round(Math.abs(t.x-game.tanks[0].x));
    const x=clamp(Math.round(t.x),70,fieldWidth()-70),y=Math.round(t.y)-135;
    ctx.fillStyle='#1b1529ed';
    ctx.fillRect(x-65,y,130,38);
    ctx.drawImage(bullseye,x-62,y+2,30,30);
    text(distance+' PX',x+14,y+16,21,cream);
    ctx.fillStyle='#654050';
    ctx.fillRect(x-65,y+33,130,5);
    ctx.fillStyle=t.color;
    ctx.fillRect(x-65,y+33,Math.ceil(130*t.health/t.maxHealth),5);
  }
  return {init,pause,update,target};
})();
