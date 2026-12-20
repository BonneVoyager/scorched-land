// The editor owns a draft. Only Start hands the seed and canonical rules to
// the game. A shared preset carries seat assignments but no tank builds.
const openSetup=(()=>{
  const pages={
    modes:['Game modes','objective','holdTurns','waves','classPowers'],
    weather:['Weather','weather','forecastInterval','reactions'],
    players:['Players','seats','teams','friendlyFire','personality','bots'],
    match:['Match','wins','starter','turnSeconds'],
    worlds:['Worlds'],
    land:['Terrain','mapSize','terrain','relief','gas','slides','water','lava','plumes','resonance','worldEffects'],
    flight:['Wind & flight','wind','steadyWind','windLimit','gravity','chargeMs'],
    physics:['Physics','walls','ceiling','drag','knockback','materials'],
    tanks:['Tanks','hull','fuel','gear','abilities','fallDamage'],
    arsenal:['Arsenal','weapons','ammunition','stock'],
    economy:['Economy','shop','credits','income'],
    presets:['Presets']
  };
  const labels={
    mapSize:'Map size',seed:'Match seed',worldEffects:'World feature',bots:'Tank controls',opponent:'Opponents',
    objective:'Objective',holdTurns:'Points to win',waves:'Waves',weather:'Forecast',
    forecastInterval:'Turns per event',reactions:'Field reactions',classPowers:'Class powers',
    seats:'Tanks',teams:'Teams',friendlyFire:'Friendly fire',personality:'CPU style',
    walls:'Side walls',ceiling:'Ceiling',drag:'Air drag',knockback:'Knockback',materials:'Rock & sand',
    wind:'Wind changes',steadyWind:'Wind direction',windLimit:'Max wind',gravity:'Gravity',chargeMs:'Full charge',
    wins:'Rounds to win',starter:'First turn',turnSeconds:'Turn timer',hull:'Hull health',fuel:'Fuel supply',
    gear:'Passive gear',abilities:'Special abilities',fallDamage:'Fall damage',ammunition:'Ammunition',stock:'Starting stock',
    shop:'Ammo shop',credits:'Starting credits',income:'Per round',terrain:'Ridge shape',relief:'Hill height',
    gas:'Gas pockets',slides:'Landslides',water:'Water',lava:'Lava',plumes:'Thermal plumes',resonance:'Bell resonance'
  };
  const options={
    mapSize:Object.entries(mapSizes).map(([name,width])=>name+' · '+width+' px'),
    objective:ruleFields.objective.choices.map(key=>objectiveNames[key]),
    weather:['Off','Dynamic cycle','Thunderstorms','Shifting current','Volcanic eruptions'],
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
    bell:{detail:'City · Frozen rooftops',view:[839,520,830,386],thumb:[948,535,620,288]},
    paper:{detail:'Paper · Folding peak',thumb:[272,15,1136,528],landmark:[535,279,654,295]},
    hive:{detail:'Hive · Sticky honey',thumb:[25,61,1328,618],landmark:[83,374,770,347]},
    forge:{detail:'Forge · Drop hammer',thumb:[305,126,1062,494],landmark:[282,128,1108,499]},
    pinball:{detail:'Arcade · Ricochets',thumb:[310,274,1052,489],landmark:[356,298,970,437]},
    glacier:{detail:'Ice · Fault lines',thumb:[402,412,886,412],landmark:[110,407,678,305]}
  };
  function drawCrop(canvas,image,box) {
    const ctx=canvas.getContext('2d');
    ctx.imageSmoothingEnabled=true;
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(image,...box,0,0,canvas.width,canvas.height);
  }
  // Keep the framing stable while browsing rules. Render the layered worlds
  // once and cache only the small crops, never the paused match's canvases.
  let samples;
  function renderSamples() {
    const live=game, picture=fieldPreview(W), result={};
    try {
      for(const world of Object.keys(featureWorlds)) {
        game=previewScene(123,normalizeRules({world}),[]);
        picture.paint();
        const {thumb,landmark}=scenery[world];
        result[world]={};
        for(const [key,box] of Object.entries({view:[0,16,W,777],thumb,landmark})) {
          const crop=document.createElement('canvas');
          crop.width=key==='landmark'?160:284;
          crop.height=key==='landmark'?72:132;
          drawCrop(crop,picture.canvas,box);
          result[world][key]=crop;
        }
      }
      return result;
    } finally { game=live; }
  }
  function drawWorld(canvas,world,crop='view') {
    if(Object.hasOwn(featureWorlds,world)) {
      samples??=renderSamples();
      canvas.getContext('2d').drawImage(samples[world][crop],0,0,canvas.width,canvas.height);
    } else {
      const image=document.getElementById(world==='desert'?'atlas':'worldSheet');
      drawCrop(canvas,image,scenery[world][crop]);
    }
  }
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
  function row(key,draftWorld) {
    const field=ruleFields[key], label='<span>'+(key==='worldEffects'?featureLabels[draftWorld]||labels[key]:labels[key])+'</span>', id='name="'+key+'"';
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
  function panel(key,draftWorld) {
    if(key==='bots') return '<div class="s-seats" role="group" aria-label="Tank controls">'+
      '<strong>Sun</strong><strong>Tide</strong>'+seatNames.map((name,i)=>
        '<button data-bot="'+i+'" style="--paint:'+paints[game.players[i]?.paint??i]+'" '+(i?'':'disabled')+'>'+
        name+'<span></span></button>').join('')+'</div>';
    if(key==='weapons') return '<div class="s-weapons" role="group" aria-label="Enabled weapons">'+weapons.map((w,i)=>
      '<label style="--weapon:'+w.color+'"><canvas width="42" height="42" aria-hidden="true"></canvas>'+
      w.name+'<input type="checkbox" data-arm="'+i+'" '+(i?'':'disabled')+'></label>').join('')+'</div>';
    return row(key,draftWorld);
  }

  return function openSetup(onCommit,onCancel,mode=game.rules.mode,page='flight',initial) {
    let draft={...(initial?.rules||game.rules),mode:'sandbox'};
    // Infer overrides from saved rules. In this draft even edits that happen to
    // match an intermediate world's defaults must survive the next switch.
    const edited=new Set();
    function inferEdits() {
      edited.clear();
      const defaults=normalizeRules({world:draft.world});
      for(const key of Object.keys(ruleFields)) if(draft[key]!==defaults[key]) edited.add(key);
    }
    inferEdits();
    function previewRules(world) {
      if(world===draft.world) return draft;
      const next={...draft,world,battlefield:''};
      for(const [key,value] of Object.entries(WORLD_DEFAULTS[world])) {
        if(!edited.has(key)) next[key]=value;
      }
      if(!edited.has('terrain')) next.terrain='random';
      return next;
    }
    let timerSeconds=draft.turnSeconds||30;
    // Zero is the game's classic-map shortcut. Sandbox exposes classic by name.
    const casualSeed=newCasualSeed(), opening=casualRules(casualSeed);
    let seed=initial?.seed||game.seed||newSeed();
    if(!initial && !game.seed && draft.world==='desert' && draft.terrain==='random') draft.terrain='classic';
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
          <div class="s-hint" role="note">
            <canvas width="160" height="72" aria-hidden="true"></canvas>
            <div><strong></strong><span></span></div>
          </div>
        </section>
      </div>
      <footer>
        <button data-back>Back</button>
        <div class="s-opponent"><label>Opponents <select name="opponent"><option value="cpu">CPU</option>
          <option value="local">Local</option><option value="mixed" hidden disabled>Custom</option></select></label></div>
        <button data-start>Start match</button>
      </footer>`;
    document.querySelector('main').append(dialog);
    const find=selector=>dialog.querySelector(selector);
    const all=selector=>dialog.querySelectorAll(selector);
    const fields=find('.s-fields'), hint=find('.s-hint');
    const opponent=find('[name=opponent]');
    let cpu=initial?.cpu??game.cpu;
    const opponentMask=()=>(1<<draft.seats)-2;
    const botSeats=()=>cpu?opponentMask():draft.bots|(isCoop(draft)?2:0);
    function showSeats() {
      const {seats,teams}=draft, bots=botSeats();
      const coop=isCoop(draft);
      const allCPU=mode==='casual'?cpu:bots===opponentMask();
      opponent.value=allCPU?'cpu':mode==='sandbox' && bots!==(coop?2:0)?'mixed':'local';
      for(const b of all('[data-bot]')) {
        const i=+b.dataset.bot;
        const bot=!!(bots & (1<<i));
        b.hidden=i>=seats;
        const enemy=coop && i===1;
        b.disabled=i===0||enemy;
        b.firstChild.textContent=enemy?(draft.objective==='boss'?'Kiln':'Raid'):seatNames[i];
        b.setAttribute('aria-pressed',bot);
        b.querySelector('span').textContent=bot?'CPU':'Human';
        const team=coop?(enemy?'Enemy':'Crew')+' · ':teams==='sides'?(i%2?'Tide':'Sun')+' · ':'';
        b.setAttribute('aria-label',team+b.firstChild.textContent+(bot?' · CPU control':' · Human'));
      }
      for(const heading of all('.s-seats strong')) heading.hidden=teams!=='sides'||coop;
    }
    let speed=0;
    const guide=setupGuide(dialog,labels,recipes,drawWorld,()=>({rules:draft,seed,bots:botSeats(),speed,previewRules}));
    const preview=find('aside canvas').getContext('2d');
    function animate(now) {
      if(!dialog.open) return;
      if(mode==='sandbox') guide.animate(now);
      if(!reduceMotion.matches && (mode==='casual'?opening.world==='desert':page==='flight' && draft.world==='desert')) {
        preview.imageSmoothingEnabled=false;
        preview.drawImage(valley.canvas,602,278,584,270,0,0,284,132);
        preview.drawImage(scene.canvas,1015,547,225,100,0,91,284,126);
        drawWindsock(preview,101,now/1000,speed,()=>105);
      }
      requestAnimationFrame(animate);
    }
    function showWorld() {
      for(const b of all('[data-world]')) b.setAttribute('aria-pressed',b.dataset.world===draft.world);
      guide.show('world-'+draft.world,true);
    }
    function renderPage() {
      const casual=mode==='casual', presets=!casual && page==='presets';
      guide.clear();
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
          <div class="s-info"><span>Opening conditions</span>${opening.wind==='off'?'Calm':opening.wind==='shot'?'Wind every turn':'Wind every two turns'} · ${opening.gravity}% gravity</div>
          <div class="s-info"><span>Arsenal</span>All ${weapons.length} weapons</div>
          <div class="s-info"><span>Economy</span>100 credits · +90 / round</div>
          <button data-mode="sandbox" class="s-custom">Customize in Sandbox ›</button>`;
        hint.querySelector('span').textContent='All ten worlds are shuffled. No turn timer.';
        speed=windAt(opening,casualSeed);
      } else if(page==='worlds') {
        fields.innerHTML=Object.entries(WORLD_NAMES).map(([id,name])=>
          '<button data-world="'+id+'"><canvas width="284" height="132" aria-hidden="true"></canvas>'+
          '<span>'+name+'<small>'+scenery[id].detail+'</small></span></button>').join('');
        for(const b of all('[data-world]')) drawWorld(b.querySelector('canvas'),b.dataset.world,'thumb');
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
      } else {
        const keys=pages[page].slice(1);
        fields.innerHTML=(page==='land'?
          keys.slice(0,3).map(panel).join('')+'<div class="s-hazards">'+keys.slice(3).map(key=>panel(key,draft.world)).join('')+'</div>':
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
      if(!casual) {
        guide.mount(page);
        if(page==='worlds') showWorld();
      }
      dialog.scrollTop=0;
    }
    function sync() {
      const r=draft;
      speed=windAt(r,r.world==='desert' && r.terrain==='classic'?0:seed);
      const hidden={
        gas:r.battlefield,water:r.battlefield,lava:r.battlefield,
        holdTurns:r.objective!=='hill', waves:r.objective!=='survival',forecastInterval:r.weather==='off',
        steadyWind:r.wind!=='steady',
        windLimit:['off','steady'].includes(r.wind),
        relief:r.terrain==='classic',stock:r.ammunition==='unlimited'||r.weapons===1,
        plumes:r.world!=='ocean',resonance:r.world!=='bell',worldEffects:!featureLabels[r.world]
      };
      for(const el of fields.querySelectorAll('[name]')) {
        const key=el.name;
        if(!ruleFields[key]) continue;
        el.closest('.s-row').hidden=!!hidden[key];
        el.disabled=(key==='teams' && isCoop(r)) || (key==='personality' && !botSeats()) || (key==='friendlyFire' && r.teams!=='sides') ||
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
      guide.refresh();
    }
    const slotKey=n=>'scorched-land.preset.'+n;
    // Rooms and presets use the complete roster. Local duels keep the menu's
    // independent CPU toggle so switching to a second human still works.
    const resolvedRules=()=>normalizeRules({...draft,bots:botSeats()});
    const encode=()=>JSON.stringify({seed,rules:resolvedRules()});
    function loadRules(settings) {
      originalField=null;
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
    let originalField;
    dialog.oninput=event=>{
      const el=event.target;
      if(el===opponent) {
        const code=find('[name=code]');
        const generated=code && code.value===encode();
        cpu=el.value==='cpu';
        draft.bots=0;
        if(mode==='sandbox' && page==='players') sync();
        if(generated) code.value=encode();
        guide.refresh();
        return;
      }
      if(el.name==='seed') {
        el.setCustomValidity('');
        if(/^\d{1,6}$/.test(el.value) && +el.value>0) { seed=+el.value; draft.battlefield=''; sync(); }
        else {el.setCustomValidity('Choose a seed from 1 to 999999.');guide.refresh();}
        return;
      }
      if(el.name==='turnSeconds' && !el.validity.valid) return sync();
      if(el.hasAttribute('data-arm')) {
        const bit=1<<Number(el.dataset.arm);
        draft.weapons=el.checked?draft.weapons|bit:draft.weapons & ~bit;
      } else if(Object.hasOwn(ruleFields,el.name)) {
        if(el.name==='mapSize' && draft.battlefield) {
          // Changing the dropdown repeatedly should never compound rounding.
          originalField??=decodeBattlefield(draft.battlefield);
          const resized=resizeBattlefield(originalField,el.value);
          if(!resized) {
            el.value=draft.mapSize;
            guide.warn('Hazards need more space. Remove some stamps in Map editor before shrinking.');
            return;
          }
          draft.battlefield=encodeBattlefield(resized);
        }
        draft[el.name]=el.type==='checkbox'?el.checked:typeof ruleFields[el.name].value==='number'?+el.value:el.value;
        if(el.name==='seats') draft.bots&=opponentMask();
        if(el.name==='terrain' || el.name==='relief') draft.battlefield='';
        if(el.name==='objective' && isCoop(draft)) {
          draft.teams='sides';
          if(!edited.has('friendlyFire')) draft.friendlyFire=false;
          if(!edited.has('wins')) draft.wins=1;
          if(el.value==='boss' && draft.seats<3) draft.seats=3;
        }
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
      if(b.dataset.help) return guide.show(b.dataset.help);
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
        draft.battlefield='';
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
        draft=previewRules(d.world);
        return showWorld();
      }
      if(d.mode) mode=d.mode;
      if(d.page) {mode='sandbox';page=d.page;}
      if('default' in d) {
        if(['match','worlds','land'].includes(page)) draft.battlefield='';
        const defaults=normalizeRules({world:draft.world});
        const keys=page==='worlds'?[...Object.keys(WORLD_DEFAULTS[draft.world]),'terrain','relief','plumes','resonance','worldEffects']:pages[page].slice(1);
        for(const k of keys) {
          if(k==='plumes' && draft.world!=='ocean' || k==='resonance' && draft.world!=='bell' || k==='worldEffects' && !featureLabels[draft.world]) continue;
          draft[k]=defaults[k];
          edited.delete(k);
        }
        if(page==='match') seed=game.seed||newSeed();
        if(isCoop(draft)) draft.teams='sides';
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
