// The editor owns a draft. Only Start hands the seed and canonical rules to
// the game. A shared preset carries seat assignments but no tank builds.
const openSetup=(()=>{
  const pages={
    players:['Players','seats','teams','friendlyFire','personality','bots'],
    match:['Match','wins','starter','turnSeconds'],
    worlds:['Worlds'],
    land:['Terrain','terrain','relief','gas','slides','water','lava','plumes','resonance'],
    flight:['Wind & flight','wind','steadyWind','windLimit','gravity','chargeMs'],
    physics:['Physics','walls','ceiling','drag','knockback','materials'],
    tanks:['Tanks','hull','fuel','gear','abilities','fallDamage'],
    arsenal:['Arsenal','weapons','ammunition','stock'],
    economy:['Economy','shop','credits','income'],
    presets:['Presets']
  };
  const labels={
    seats:'Tanks',teams:'Teams',friendlyFire:'Friendly fire',personality:'CPU style',
    walls:'Side walls',ceiling:'Ceiling',drag:'Air drag',knockback:'Knockback',materials:'Rock & sand',
    wind:'Wind changes',steadyWind:'Wind direction',windLimit:'Max wind',gravity:'Gravity',chargeMs:'Full charge',
    wins:'Rounds to win',starter:'First turn',turnSeconds:'Turn timer',hull:'Hull health',fuel:'Fuel supply',
    gear:'Passive gear',abilities:'Special abilities',fallDamage:'Fall damage',ammunition:'Ammunition',stock:'Starting stock',
    shop:'Ammo shop',credits:'Starting credits',income:'Per round',terrain:'Ridge shape',relief:'Hill height',
    gas:'Gas pockets',slides:'Landslides',water:'Water',lava:'Lava',plumes:'Thermal plumes',resonance:'Bell resonance'
  };
  const options={
    teams:['Free for all','Two teams'],
    personality:['Mixed','Sniper','Engineer','Hunter','Gambler'],
    walls:['Open','Solid','Bounce','Wrap around'],ceiling:['Open','Solid','Bounce'],
    wind:['Off','Steady','Every round','Every two turns','Every shot'],
    starter:['Alternate','Mica','Rust'],
    ammunition:['Limited','Unlimited'],terrain:['World default','Classic ridge',...mapNames.slice(1)]
  };
  const scenery={
    desert:{detail:'Desert · Shifting ridges',view:[80,100,1512,704],thumb:[565,210,992,461]},
    jungle:{detail:'Jungle · Reservoirs',view:[3,42,830,386],thumb:[4,82,538,250]},
    moon:{detail:'Moon · Impact basin',view:[839,24,830,386],thumb:[972,16,570,265]},
    ocean:{detail:'Seabed · Thermal vents',view:[3,498,830,386],thumb:[124,483,574,267]},
    bell:{detail:'City · Frozen rooftops',view:[839,520,830,386],thumb:[948,535,620,288]}
  };
  function drawWorld(canvas,world,crop='view') {
    const image=document.getElementById(world==='desert'?'atlas':'worldSheet');
    const ctx=canvas.getContext('2d');
    ctx.imageSmoothingEnabled=true;
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(image,...scenery[world][crop],0,0,canvas.width,canvas.height);
  }
  function worldTip(r) {
    switch(r.world) {
      case 'jungle': return r.water?'Break a spillway to flood the shelves below.':'The ruins are dry. Enable water in Terrain to fill the reservoirs.';
      case 'moon': return r.gravity<100?'Aim lower to keep long shots inside the crater.':'Bank a Bounce shell off the crater wall.';
      case 'ocean': return r.plumes?'Bubbles lift passing shells. Hit a vent to stop the flow.':'Vents are off. Enable thermal plumes in Terrain for lift.';
      case 'bell': return r.resonance?'Ring the bell once to crack the ledges and twice to drop them.':'Bell resonance is off. The ledges stay intact.';
      default: return 'Dig a crater to block the other tank’s route.';
    }
  }
  const hints={
    off:'No wind. Shots fly in a clean arc.',
    steady:'The same wind holds for the entire match.',
    round:'A new wind blows at the start of each round.',
    pair:'The wind holds for two turns before it changes.',
    shot:'Wind changes on each turn. A volley shares one wind.'
  };
  const recipes=[
    ['Gale force',{wind:'shot',windLimit:24,terrain:'peaks',relief:125,turnSeconds:30}],
    ['Moonshot',{wind:'off',gravity:60,terrain:'dunes',ammunition:'unlimited'}],
    ['Old iron',{wind:'steady',steadyWind:-6,weapons:1,gear:false,abilities:false,fuel:0,hull:150}],
    ['Crossfire',{seats:4,teams:'sides',friendlyFire:false,bots:14,knockback:100,walls:'bounce',world:'jungle'}]
  ];
  const format=(key,n)=>{
    if(key==='steadyWind') return n?(n<0?'← ':'→ ')+Math.abs(n)+' m/s':'Calm';
    if(key==='windLimit') return n+' m/s';
    if(key==='chargeMs') return n/1000+' s';
    if(['gravity','hull','fuel','relief','drag','knockback'].includes(key)) return n+'%';
    return String(n);
  };
  function row(key) {
    const field=ruleFields[key], label='<span>'+labels[key]+'</span>', id='name="'+key+'"';
    if(key==='turnSeconds') return `<div class="s-row">
      <label for="turnSeconds">${labels[key]}</label>
      <input id="turnSeconds" name="turnSeconds" type="number" inputmode="numeric" required
        min="${field.min}" max="${field.max}" step="1" aria-label="Turn timer in seconds"> sec
      <button data-timer aria-label="Enable turn timer"></button></div>`;
    if(field.choices) return '<label class="s-row">'+label+'<select '+id+'>'+
      field.choices.map((v,i)=>'<option value="'+v+'">'+options[key][i]+'</option>').join('')+'</select></label>';
    if(typeof field.value==='boolean') return '<label class="s-row toggle">'+label+
      '<input type="checkbox" '+id+'><b aria-hidden="true"></b></label>';
    return '<label class="s-row">'+label+'<input '+id+' type="range" min="'+field.min+'" max="'+field.max+
      '" step="'+(field.step||1)+'"><output></output></label>';
  }
  function panel(key) {
    if(key==='bots') return '<div class="s-seats" role="group" aria-label="Tank controls">'+
      '<strong>Sun</strong><strong>Tide</strong>'+seatNames.map((name,i)=>
        '<button data-bot="'+i+'" style="--paint:'+paints[game.players[i]?.paint??i]+'" '+(i?'':'disabled')+'>'+
        name+'<span></span></button>').join('')+'</div>';
    if(key==='weapons') return '<div class="s-weapons" role="group" aria-label="Enabled weapons">'+weapons.map((w,i)=>
      '<label style="--weapon:'+w.color+'"><canvas width="42" height="42" aria-hidden="true"></canvas>'+
      w.name+'<input type="checkbox" data-arm="'+i+'" '+(i?'':'disabled')+'></label>').join('')+'</div>';
    return row(key);
  }

  return function openSetup(onCommit,onCancel,mode=game.rules.mode,page='flight') {
    let draft={...game.rules,mode:'sandbox'};
    // Infer overrides from saved rules. In this draft even edits that happen to
    // match an intermediate world's defaults must survive the next switch.
    const edited=new Set();
    function inferEdits() {
      edited.clear();
      const defaults=normalizeRules({world:draft.world});
      for(const key of Object.keys(ruleFields)) if(draft[key]!==defaults[key]) edited.add(key);
    }
    inferEdits();
    function chooseWorld(world) {
      draft.world=world;
      for(const [key,value] of Object.entries(WORLD_DEFAULTS[world])) {
        if(!edited.has(key)) draft[key]=value;
      }
      if(!edited.has('terrain')) draft.terrain='random';
    }
    let timerSeconds=draft.turnSeconds||30;
    // Zero is the game's classic-map shortcut. Sandbox exposes classic by name.
    const casualSeed=newCasualSeed(), opening=casualRules(casualSeed);
    let seed=game.seed||newSeed();
    if(!game.seed && draft.world==='desert' && draft.terrain==='random') draft.terrain='classic';
    const dialog=document.createElement('dialog');
    dialog.id='setup';
    dialog.setAttribute('aria-labelledby','setupTitle');
    dialog.innerHTML=`
      <header><h2 id="setupTitle">Match setup</h2>
        <div class="s-modes"><button data-mode="casual">Casual</button><button data-mode="sandbox">Sandbox</button></div>
      </header>
      <div class="s-grid">
        <aside>
          <canvas width="284" height="132" aria-hidden="true"></canvas>
          <nav aria-label="Sandbox categories">${Object.entries(pages).map(([k,[name]])=>
            '<button data-page="'+k+'">'+name+'</button>').join('')}</nav>
        </aside>
        <section class="s-panel">
          <div class="s-title"><h3></h3>
            <div class="s-arm-actions"><button data-mask="1">HE only</button><button data-mask="all">All</button></div>
            <button data-default>Reset tab</button></div>
          <div class="s-fields"></div>
          <p class="s-hint"></p>
        </section>
      </div>
      <footer>
        <button data-back>Back</button>
        <label>Opponents <select name="opponent"><option value="cpu">CPU</option>
          <option value="local">Local</option><option value="mixed" hidden disabled>Custom</option></select></label>
        <button data-start>Start match</button>
      </footer>`;
    document.querySelector('main').append(dialog);
    const find=selector=>dialog.querySelector(selector);
    const all=selector=>dialog.querySelectorAll(selector);
    const fields=find('.s-fields'), hint=find('.s-hint');
    const opponent=find('[name=opponent]');
    let cpu=game.cpu;
    const opponentMask=()=>(1<<draft.seats)-2;
    const botSeats=()=>cpu?opponentMask():draft.bots;
    function showSeats() {
      const {seats,teams}=draft, bots=botSeats();
      const allCPU=mode==='casual'?cpu:bots===opponentMask();
      opponent.value=allCPU?'cpu':mode==='sandbox' && bots?'mixed':'local';
      for(const b of all('[data-bot]')) {
        const i=+b.dataset.bot;
        const bot=!!(bots & (1<<i));
        b.hidden=i>=seats;
        b.setAttribute('aria-pressed',bot);
        b.querySelector('span').textContent=bot?'CPU':'Human';
        const team=teams==='sides'?(i%2?'Tide':'Sun')+' · ':'';
        b.setAttribute('aria-label',team+seatNames[i]+(i?' · CPU control':' · Human'));
      }
      for(const heading of all('.s-seats strong')) heading.hidden=teams!=='sides';
    }
    const preview=find('canvas').getContext('2d');
    let speed=0;
    function animate(now) {
      if(!dialog.open) return;
      if(mode==='casual'?opening.world==='desert':page==='flight' && draft.world==='desert') {
        preview.imageSmoothingEnabled=false;
        preview.drawImage(valley.canvas,602,278,584,270,0,0,284,132);
        preview.drawImage(scene.canvas,1015,547,225,100,0,91,284,126);
        drawWindsock(preview,101,now/1000,speed,()=>105);
      }
      requestAnimationFrame(animate);
    }
    function showWorld() {
      drawWorld(preview.canvas,draft.world);
      for(const b of all('[data-world]')) b.setAttribute('aria-pressed',b.dataset.world===draft.world);
      const wind=options.wind[ruleFields.wind.choices.indexOf(draft.wind)];
      const forecast=draft.wind==='steady'?format('steadyWind',draft.steadyWind):wind.toLowerCase();
      hint.innerHTML='<strong>'+draft.gravity+'% gravity · Wind '+forecast+'</strong>'+worldTip(draft);
    }
    function renderPage() {
      const casual=mode==='casual', presets=!casual && page==='presets';
      hint.setAttribute('aria-live',!casual && page==='worlds'?'polite':'off');
      dialog.dataset.section=casual?'casual':page;
      all('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',mode===b.dataset.mode));
      all('[data-page]').forEach(b=>b.setAttribute('aria-pressed',!casual && page===b.dataset.page));
      find('h3').textContent=casual?'Casual duel':pages[page][0];
      find('[data-default]').hidden=casual||presets;
      find('[data-default]').textContent=page==='worlds'?'World defaults':'Reset tab';
      find('.s-arm-actions').hidden=casual || page!=='arsenal';
      if(!casual && page!=='worlds') drawWorld(preview.canvas,draft.world);
      if(casual) {
        drawWorld(preview.canvas,opening.world);
        fields.innerHTML=`
          <p>First to three wins. Play a new world each round and take turns going first.</p>
          <div class="s-info"><span>First world</span>${WORLD_NAMES[opening.world]}</div>
          <div class="s-info"><span>Opening conditions</span>${opening.wind==='off'?'Calm':'Wind every two turns'} · ${opening.gravity}% gravity</div>
          <div class="s-info"><span>Arsenal</span>All ${weapons.length} weapons</div>
          <div class="s-info"><span>Economy</span>100 credits · +90 / round</div>
          <button data-mode="sandbox" class="s-custom">Customize in Sandbox ›</button>`;
        hint.textContent='All five worlds are shuffled. No turn timer.';
        speed=windAt(opening,casualSeed);
      } else if(page==='worlds') {
        fields.innerHTML=Object.entries(WORLD_NAMES).map(([id,name])=>
          '<button data-world="'+id+'"><canvas width="284" height="132" aria-hidden="true"></canvas>'+
          '<span>'+name+'<small>'+scenery[id].detail+'</small></span></button>').join('');
        for(const b of all('[data-world]')) drawWorld(b.querySelector('canvas'),b.dataset.world,'thumb');
        showWorld();
      } else if(presets) {
        fields.innerHTML=`
          <div class="s-recipes">${recipes.map(([name],i)=>'<button data-recipe="'+i+'">'+name+'</button>').join('')}</div>
          <div class="s-slots">${[1,2,3].map(n=>'<div>Slot '+n+'<button data-load="'+n+'">Load</button><button data-save="'+n+'">Save</button></div>').join('')}</div>
          <label class="s-code">Rules & seed <input name="code" spellcheck="false" autocomplete="off" placeholder="Paste a preset"></label>
          <div class="s-share"><button data-copy>Copy preset</button><button data-import>Load text</button></div>
          <small role="status"></small>`;
        for(const b of all('[data-load]')) {
          try { b.disabled=!localStorage.getItem(slotKey(b.dataset.load)); }
          catch { b.disabled=true; }
        }
        find('[name=code]').value=encode();
        hint.textContent='Presets include all rules and the seed. Tank builds stay local.';
      } else {
        const keys=pages[page].slice(1);
        fields.innerHTML=(page==='land'?
          keys.slice(0,2).map(panel).join('')+'<div class="s-hazards">'+keys.slice(2).map(panel).join('')+'</div>':
          keys.map(panel).join(''))+
          (page==='match'?'<label class="s-row">Match seed<input name="seed" inputmode="numeric" maxlength="6" pattern="[0-9]{1,6}" required><button data-random>Reroll</button></label>':'');
        if(page==='match') find('[name=seed]').value=seed;
        if(page==='arsenal') all('.s-weapons canvas').forEach((canvas,i)=>
          drawWeaponIcon(canvas.getContext('2d'),i,0,0,canvas.width));
        for(const el of fields.querySelectorAll('[name]')) {
          if(el.type==='checkbox') el.checked=draft[el.name];
          else if(el.name!=='seed') el.value=draft[el.name];
        }
        sync();
      }
      if(casual || page!=='players') showSeats();
      dialog.scrollTop=0;
    }
    function sync() {
      const r=draft;
      speed=windAt(r,r.world==='desert' && r.terrain==='classic'?0:seed);
      const hidden={
        steadyWind:r.wind!=='steady',
        windLimit:['off','steady'].includes(r.wind),
        relief:r.terrain==='classic',stock:r.ammunition==='unlimited'||r.weapons===1,
        plumes:r.world!=='ocean',resonance:r.world!=='bell'
      };
      for(const el of fields.querySelectorAll('[name]')) {
        const key=el.name;
        if(!ruleFields[key]) continue;
        el.closest('.s-row').hidden=!!hidden[key];
        el.disabled=(key==='personality' && !cpu && !r.bots) || (key==='friendlyFire' && r.teams!=='sides') ||
          ((key==='credits'||key==='income') && !shopOpen(r)) ||
          (key==='shop' && (r.ammunition==='unlimited'||r.weapons===1)) ||
          (key==='ammunition' && r.weapons===1);
        if(key==='shop') el.checked=shopOpen(r);
        if(key==='friendlyFire') el.checked=!el.disabled && r.friendlyFire;
        if(key==='turnSeconds') {
          const toggle=find('[data-timer]');
          toggle.setAttribute('aria-pressed',!!r.turnSeconds);
          toggle.textContent=r.turnSeconds?'On':'Off';
          if(r.turnSeconds) timerSeconds=r.turnSeconds;
        }
        if(el.type==='range') {
          const value=format(key,r[key]);
          el.style.setProperty('--level',100*(r[key]-el.min)/(el.max-el.min)+'%');
          el.nextElementSibling.textContent=value;
          el.setAttribute('aria-valuetext',value);
        }
      }
      for(const el of all('[data-arm]')) el.checked=allowedWeapon(r,+el.dataset.arm);
      if(page==='players') showSeats();
      const notes={
        players:'Tap a tank to switch between human and CPU control.',
        physics:r.materials?'Rock resists blasts. Sand gives way more easily.':'Natural ground is uniform. Built surfaces still work.',
        flight:hints[r.wind],
        match:r.turnSeconds?'At zero, a held shot fires. An idle player passes.':
          `Enter 1–${ruleFields.turnSeconds.max} seconds per turn, or 0 for no limit.`,
        tanks:!r.fuel?'Driving and Boost are disabled.':r.fallDamage?'Long drops hit harder in higher gravity.':'Hull and fuel scale with the chassis you choose in the garage.',
        arsenal:r.weapons===1?'Only the unlimited HE shell is available.':r.ammunition==='unlimited'?'Unlimited ammo closes the shop.':'HE is always free. Special ammo carries over between rounds.',
        economy:r.ammunition==='unlimited'||r.weapons===1?'Enable limited special ammo in Arsenal to use the shop.':
          r.shop?'Each tank earns credits between rounds. Unspent credits carry over.':'No purchases or income. Set starting stock in Arsenal.',
        land:r.terrain==='classic'?'The classic ridge has a fixed shape in every world.':
          r.terrain==='random' && r.world!=='desert'?worldTip(r):'The seed sets the first ridge. Each round brings a new one.'
      };
      hint.textContent=find('[name=turnSeconds]:invalid')?
        `Choose a whole number from 0 to ${ruleFields.turnSeconds.max}.`:notes[page];
    }
    const slotKey=n=>'scorched-land.preset.'+n;
    // Rooms and presets use the complete roster. Local duels keep the menu's
    // independent CPU toggle so switching to a second human still works.
    const resolvedRules=()=>normalizeRules({...draft,bots:botSeats()});
    const encode=()=>JSON.stringify({seed,rules:resolvedRules()});
    function loadRules(settings) {
      draft={...normalizeRules(settings)};
      // Early version 1 presets didn't store the local opponent choice.
      if(Object.hasOwn(settings,'bots')) cpu=draft.bots===opponentMask();
      inferEdits();
    }
    function message(text) {find('[role=status]').textContent=text;}
    function load(text) {
      try {
        const save=JSON.parse(text);
        if(!Number.isInteger(save.seed)||save.seed<1||save.seed>999999||
          !Object.hasOwn(save.rules,'version')||save.rules.mode!=='sandbox'||
          Object.keys(save).some(key=>key!=='seed' && key!=='rules')) throw Error();
        loadRules(save.rules);
        seed=save.seed;
      } catch {
        message('Invalid preset or unsupported version.');
        return;
      }
      page='flight';
      renderPage();
    }
    dialog.oninput=event=>{
      const el=event.target;
      if(el===opponent) {
        const code=find('[name=code]');
        const generated=code && code.value===encode();
        cpu=el.value==='cpu';
        draft.bots=0;
        if(mode==='sandbox' && page==='players') sync();
        if(generated) code.value=encode();
        return;
      }
      if(el.name==='seed') {
        el.setCustomValidity('');
        if(/^\d{1,6}$/.test(el.value) && +el.value>0) { seed=+el.value; sync(); }
        else el.setCustomValidity('Choose a seed from 1 to 999999.');
        return;
      }
      if(el.name==='turnSeconds' && !el.validity.valid) return sync();
      if(el.hasAttribute('data-arm')) {
        const bit=1<<Number(el.dataset.arm);
        draft.weapons=el.checked?draft.weapons|bit:draft.weapons & ~bit;
      } else if(Object.hasOwn(ruleFields,el.name)) {
        draft[el.name]=el.type==='checkbox'?el.checked:typeof ruleFields[el.name].value==='number'?+el.value:el.value;
        if(el.name==='seats') draft.bots&=opponentMask();
        edited.add(el.name);
      } else return;
      sync();
    };
    dialog.onkeydown=e=>e.stopPropagation();
    function finish(start) {
      dialog.close();
      dialog.remove();
      if(!start) return onCancel();
      if(mode==='casual') return onCommit(casualSeed,CASUAL,cpu);
      const rules=draft.seats===2?normalizeRules({...draft,bots:0}):resolvedRules();
      onCommit(seed,rules,botSeats()===opponentMask());
    }
    dialog.oncancel=e=>{e.preventDefault();finish(false);};
    dialog.onclick=async event=>{
      const b=event.target.closest('button');
      if(!b||b.disabled) return;
      const d=b.dataset;
      sfx.play('select');
      if('back' in d) return finish(false);
      if('bot' in d) {
        draft.bots=botSeats()^(1<<Number(d.bot));
        cpu=false;
        return sync();
      }
      if('mask' in d) {
        draft.weapons=d.mask==='all'?ALL_WEAPONS:1;
        return sync();
      }
      if('timer' in d) {
        draft.turnSeconds=draft.turnSeconds?0:timerSeconds;
        find('[name=turnSeconds]').value=draft.turnSeconds;
        return sync();
      }
      if('random' in d) {
        const input=find('[name=seed]');
        input.value=seed=newSeed();
        input.setCustomValidity('');
        return sync();
      }
      if(!('default' in d)) {
        const invalid=find('.s-fields input:invalid');
        if(invalid) return invalid.reportValidity();
      }
      if('start' in d) return finish(true);
      if(d.world) {
        if(d.world!==draft.world) chooseWorld(d.world);
        return showWorld();
      }
      if(d.mode) mode=d.mode;
      if(d.page) {mode='sandbox';page=d.page;}
      if('default' in d) {
        const defaults=normalizeRules({world:draft.world});
        const keys=page==='worlds'?[...Object.keys(WORLD_DEFAULTS[draft.world]),'terrain','relief','plumes','resonance']:pages[page].slice(1);
        for(const k of keys) {
          if(k==='plumes' && draft.world!=='ocean' || k==='resonance' && draft.world!=='bell') continue;
          draft[k]=defaults[k];
          edited.delete(k);
        }
        if(page==='match') seed=game.seed||newSeed();
      }
      if('recipe' in d) {
        const recipe=recipes[d.recipe][1];
        loadRules({mode:'sandbox',...recipe});
        page=recipe.seats?'players':'flight';
      }
      if(d.save || d.load) {
        try {
          if(d.load) return load(localStorage.getItem(slotKey(d.load)));
          localStorage.setItem(slotKey(d.save),encode());
          find('[data-load="'+d.save+'"]').disabled=false;
          message('Saved to slot '+d.save+'.');
        } catch { message('Storage unavailable. Use Copy preset.'); }
        return;
      }
      if('import' in d) return load(find('[name=code]').value);
      if('copy' in d) {
        const box=find('[name=code]');
        box.value=encode();
        box.select();
        let text='Text selected. Copy it to share.';
        try {await navigator.clipboard.writeText(box.value);text='Preset copied.';} catch {}
        if(box.isConnected) message(text);
        return;
      }
      renderPage();
    };
    renderPage();
    dialog.showModal();
    requestAnimationFrame(animate);
  };
})();
