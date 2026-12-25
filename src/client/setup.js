// The editor owns a draft. Only Start hands the seed and canonical rules to
// the game. A shared preset carries seat assignments but no tank builds.
const openSetup=(()=>{
  // The same sections drive navigation, change indicators and resets.
  const sections={
    match:{name:'Match',fields:['objective','holdTurns','waves','wins','starter','deployment','turnSeconds']},
    players:{name:'Players',fields:['seats','teams','opponent','personality','friendlyFire','difficulty','bots']},
    land:{name:'Battlefield',fields:['mapSize','seed','supplies'],groups:['terrain','weather']},
    physics:{name:'Physics',fields:['wind','steadyWind','windLimit','gravity','chargeMs'],groups:['advanced']},
    tanks:{name:'Tanks',fields:['hull','fuel','classPowers','gear','abilities','fallDamage']},
    arsenal:{name:'Arsenal',fields:['weapons','ammunition','stock'],groups:['economy']}
  };
  const groups={
    terrain:{name:'Terrain & hazards',fields:['terrain','relief','gas','slides','water','lava','plumes','resonance','worldEffects','reactions','wrecks']},
    weather:{name:'Weather',fields:['weather','forecastInterval']},
    advanced:{name:'Advanced physics',fields:['walls','ceiling','drag','knockback','materials']},
    economy:{name:'Economy',fields:['shop','credits','income']}
  };
  const sectionKeys=section=>[...section.fields,...(section.groups||[]).flatMap(id=>groups[id].fields)];
  const labels={
    mapSize:'Map size',seed:'Match seed',worldEffects:'World feature',bots:'Tank controls',opponent:'Opponents',
    objective:'Objective',holdTurns:'Points to win',waves:'Waves',weather:'Forecast',
    forecastInterval:'Turns per event',reactions:'Field reactions',classPowers:'Class powers',
    seats:'Tanks',teams:'Teams',friendlyFire:'Friendly fire',personality:'CPU style',
    difficulty:'CPU skill',supplies:'Supply drops',wrecks:'Wreck cover',
    walls:'Side walls',ceiling:'Ceiling',drag:'Air drag',knockback:'Knockback',materials:'Rock & sand',
    wind:'Wind changes',steadyWind:'Wind direction',windLimit:'Max wind',gravity:'Gravity',chargeMs:'Full charge',
    wins:'Rounds to win',starter:'First turn',deployment:'Tank positions',turnSeconds:'Turn timer',hull:'Hull health',fuel:'Fuel supply',
    gear:'Passive gear',abilities:'Special abilities',fallDamage:'Fall damage',ammunition:'Ammunition',stock:'Starting stock',
    shop:'Ammo shop',credits:'Starting credits',income:'Per round',terrain:'Ridge shape',relief:'Hill height',
    gas:'Gas pockets',slides:'Landslides',water:'Water',lava:'Lava',plumes:'Thermal plumes',resonance:'Bell resonance'
  };
  const options={
    mapSize:Object.entries(mapSizes).map(([name,width])=>name+' · '+width+' px'),
    objective:ruleFields.objective.choices.map(key=>objectiveNames[key]),
    weather:['Off','Dynamic cycle','Thunderstorms','Shifting current','Volcanic eruptions'],
    teams:['Free for all','Two teams'],
    personality:['All-rounder','Sniper','Demolitionist','Daredevil','Trickster','Survivor','Rookie'],
    difficulty:ruleFields.difficulty.choices.map(key=>cpuLevels[key]),
    supplies:['Off','Standard','Frequent'],
    walls:['Open','Solid','Bounce','Wrap around'],ceiling:['Open','Solid','Bounce'],
    wind:['Off','Steady','Every round','Every two turns','Every shot'],
    starter:['Alternate',...seatNames.slice(0,2)],
    deployment:['Fixed','Balanced','Random'],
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
  const samples={};
  function renderSamples(worlds) {
    const missing=worlds.filter(world=>!samples[world]);
    if(!missing.length) return;
    const live=game, picture=fieldPreview(W);
    try {
      for(const world of missing) {
        game=previewScene(123,normalizeRules({world}),[]);
        picture.paint();
        const {thumb,landmark}=scenery[world], crops={};
        for(const [key,box] of Object.entries({view:[0,16,W,777],thumb,landmark})) {
          const crop=document.createElement('canvas');
          crop.width=key==='landmark'?160:284;
          crop.height=key==='landmark'?72:132;
          drawCrop(crop,picture.canvas,box);
          crops[key]=crop;
        }
        samples[world]=crops;
      }
    } finally { game=live; }
  }
  function drawWorld(canvas,world,crop='view') {
    if(Object.hasOwn(featureWorlds,world)) {
      if(!samples[world]) renderSamples([world]);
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
  ].map(([name,rules])=>[name,{deployment:DEFAULT_DEPLOYMENT,...rules}]);
  const format=(key,n)=>{
    if(key==='steadyWind') return n?(n<0?'← ':'→ ')+Math.abs(n)+' m/s':'Calm';
    if(key==='windLimit') return n+' m/s';
    if(key==='chargeMs') return n/1000+' s';
    if(['gravity','hull','fuel','relief','drag','knockback'].includes(key)) return n+'%';
    return String(n);
  };
  function row(key,draftWorld) {
    const field=ruleFields[key], label='<span>'+(key==='worldEffects'?featureLabels[draftWorld]||labels[key]:labels[key])+'</span>', id='name="'+key+'"';
    if(key==='seed') return '<label class="s-row">Match seed<input name="seed" inputmode="numeric" maxlength="6" pattern="[0-9]{1,6}" required><button data-random>Reroll</button></label>';
    if(key==='opponent') return '<label class="s-row">'+label+'<select name="opponent" aria-label="Opponents"><option value="cpu">CPU</option>'+
      '<option value="local">Local</option><option value="mixed" hidden disabled>Mixed</option></select></label>';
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
        '<button data-bot="'+i+'" '+(i?'':'disabled')+'>'+
        name+'<span></span></button>').join('')+'</div>';
    if(key==='weapons') return '<div class="s-weapons" role="group" aria-label="Enabled weapons">'+weapons.map((w,i)=>
      '<label style="--weapon:'+w.color+'"><canvas width="42" height="42" aria-hidden="true"></canvas>'+
      w.name+'<input type="checkbox" data-arm="'+i+'" '+(i?'':'disabled')+'></label>').join('')+'</div>';
    return row(key,draftWorld);
  }

  function sectionBody(section,world) {
    const render=keys=>keys.map(key=>panel(key,world)).join('');
    let html=render(section.fields);
    for(const id of section.groups||[]) {
      const {name,fields}=groups[id];
      let body=id==='terrain'
        ? render(fields.slice(0,2))+'<div class="s-hazards">'+render(fields.slice(2))+'</div>'
        : render(fields);
      if(id==='economy') body='<div class="s-shop-note" hidden></div>'+body;
      html+='<button data-group="'+id+'" aria-controls="group-'+id+'" aria-expanded="false">'+name+
        '<small></small><i aria-hidden="true"></i></button><div class="s-group" id="group-'+id+'" hidden>'+body+'</div>';
    }
    return html;
  }

  // Older presets omit deployment and keep their original, fixed starts.
  const setupDefaults=world=>normalizeRules({world,deployment:DEFAULT_DEPLOYMENT});
  return function openSetup(onCommit,onCancel,mode=game.rules.mode,page='match',initial) {
    const source=initial?.rules||game.rules;
    let draft={...source,mode:'sandbox'};
    if(source.mode==='casual') {
      draft.difficulty=ruleFields.difficulty.value;
      draft.deployment=DEFAULT_DEPLOYMENT;
    }
    // Infer overrides from saved rules. In this draft even edits that happen to
    // match an intermediate world's defaults must survive the next switch.
    const edited=new Set();
    function inferEdits() {
      edited.clear();
      const defaults=setupDefaults(draft.world);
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
    const casualSeed=newCasualSeed();
    let opening=casualRules(casualSeed,1,profiles.current().difficulty);
    const openingSeed=initial?.seed||game.seed||newSeed();
    let seed=openingSeed;
    if(!initial && !game.seed && draft.world==='desert' && draft.terrain==='random') draft.terrain='classic';
    const dialog=document.createElement('dialog');
    dialog.id='setup';
    dialog.setAttribute('aria-labelledby','setupTitle');
    dialog.innerHTML=`
      <header><h2 id="setupTitle">Match setup</h2>
        <button data-page="presets">Presets</button>
        <div class="s-modes"><button data-mode="casual">Casual</button><button data-mode="sandbox">Sandbox</button></div>
      </header>
      <div class="s-grid">
        <aside>
          <button data-page="worlds" aria-label="Change world">
            <canvas width="568" height="264" aria-hidden="true"></canvas>
            <span><b></b><small>Change world <i aria-hidden="true"></i></small></span>
          </button>
          <nav aria-label="Sandbox categories">${Object.entries(sections).map(([k,{name}])=>
            '<button data-page="'+k+'"><span>'+name+'</span><small></small></button>').join('')}</nav>
        </aside>
        <section class="s-panel">
          <div class="s-title"><h3></h3>
            <div class="s-arm-actions"><button data-mask="1">HE only</button><button data-mask="all">All</button></div>
            <button data-default>Reset section</button></div>
          <div class="s-fields"></div>
          <div class="s-hint" role="note">
            <canvas width="160" height="72" aria-hidden="true"></canvas>
            <div><strong></strong><span></span></div>
          </div>
        </section>
      </div>
      <footer>
        <button data-back>Back</button>
        <div class="s-opponent"></div>
        <button data-roster aria-label="Edit players"><span></span> <span></span><i aria-hidden="true"></i></button>
        <button data-start>Start match</button>
      </footer>`;
    document.querySelector('main').append(dialog);
    const find=selector=>dialog.querySelector(selector);
    const all=selector=>dialog.querySelectorAll(selector);
    const fields=find('.s-fields');
    const expanded={};
    const openingCPU=initial?.cpu??game.cpu;
    let cpu=openingCPU, casualCPU=cpu;
    const opponentMask=()=>(1<<draft.seats)-2;
    const botSeats=()=>cpu?opponentMask():draft.bots|(isCoop(draft)?2:0);
    function seatPaints(rules) {
      const colors=profiles.roster(game.players,rules).map(p=>paints[p.paint]);
      if(isCoop(rules)) colors[1]=enemyColor(rules.objective,1,colors);
      return colors;
    }
    function showSeats() {
      const {seats,teams}=draft, bots=botSeats();
      const coop=isCoop(draft);
      const allCPU=mode==='casual'?casualCPU:bots===opponentMask();
      const opponent=find('[name=opponent]');
      if(opponent) {
        opponent.value=allCPU?'cpu':mode==='sandbox' && bots!==(coop?2:0)?'mixed':'local';
        opponent.disabled=mode==='sandbox' && coop && seats===2;
      }
      const count=seatNames.filter((_,i)=>bots & (1<<i)).length;
      const roster=find('[data-roster]');
      roster.firstElementChild.textContent=(seats-count)+' Human'+(seats-count===1?'':'s');
      roster.querySelector('span + span').textContent=count+' CPU';
      roster.setAttribute('aria-label','Edit players, '+roster.textContent);
      const buttons=all('[data-bot]');
      if(!buttons.length) return;
      const colors=seatPaints(draft);
      for(const b of buttons) {
        const i=+b.dataset.bot;
        const bot=!!(bots & (1<<i));
        b.hidden=i>=seats;
        if(b.hidden) continue;
        const enemy=coop && i===1;
        b.disabled=i===0||enemy;
        b.firstChild.textContent=setupSeatName(draft,i);
        b.style.setProperty('--paint',colors[i]);
        b.setAttribute('aria-pressed',bot);
        b.querySelector('span').textContent=bot?'CPU':'Human';
        const team=coop?(enemy?'Enemy':'Crew')+' · ':teams==='sides'?(i%2?'Tide':'Sun')+' · ':'';
        b.setAttribute('aria-label',team+b.firstChild.textContent+(bot?' · CPU control':' · Human'));
      }
      for(const heading of all('.s-seats strong')) heading.hidden=teams!=='sides'||coop;
    }
    let speed=0;
    const preview=find('aside canvas');
    const sample=createFieldSample(preview);
    // Both committed and hovered worlds use the current Sandbox draft.
    // Keep the fixed illustrations for thumbnails, guide diagrams and Casual.
    function showPreview(r) {
      find('aside b').textContent=WORLD_NAMES[r.world];
      if(mode==='casual') {
        sample.cancel();
        drawWorld(preview,r.world);
      } else sample.update(seed,r);
    }
    const guide=setupGuide(dialog,labels,recipes,{drawWorld,showPreview,seatPaints},
      ()=>mode==='casual'?{rules:opening,seed:casualSeed,bots:casualCPU?2:0,speed,previewRules}:
        {rules:draft,seed,bots:botSeats(),speed,previewRules});
    const choices=createChoices(dialog,guide.previewChoice);
    function showWorld() {
      for(const b of all('[data-world]')) b.setAttribute('aria-pressed',b.dataset.world===draft.world);
      updateSummary();
      guide.show('world-'+draft.world,true);
    }
    function updateSummary() {
      showSeats();
      const casual=mode==='casual', r=casual?opening:draft;
      const total=weapons.filter((_,i)=>allowedWeapon(r,i)).length;
      const summaries={
        match:'First to '+r.wins,players:r.seats+' tanks',land:WORLD_NAMES[r.world],
        physics:r.gravity+'% gravity',tanks:r.hull+'% hull',arsenal:total===1?'HE only':total+' weapons'
      };
      const defaults=setupDefaults(r.world);
      const changed=key=>{
        if(casual) return false;
        if(key==='seed') return seed!==openingSeed;
        if(key==='opponent') return botSeats()!==(openingCPU?opponentMask():isCoop(draft)?2:0);
        if(key==='bots') return false;
        return r[key]!==defaults[key];
      };
      for(const button of all('nav [data-page]')) {
        const id=button.dataset.page;
        button.lastElementChild.textContent=summaries[id];
        button.toggleAttribute('data-modified',sectionKeys(sections[id]).some(changed));
      }
      for(const button of all('[data-undo]')) {
        const id=button.dataset.undo;
        const control=button.parentElement.querySelector('[name]');
        button.disabled=control.disabled || (!changed(id) && !control.matches(':invalid'));
      }
      for(const b of all('[data-group]')) {
        const id=b.dataset.group, open=expanded[page]===id;
        b.setAttribute('aria-expanded',open);
        b.nextElementSibling.hidden=!open;
        const count=groups[id].fields.filter(changed).length;
        const text={
          terrain:r.battlefield?'Custom map':'World default'+(r.water?' · Water on':''),
          weather:'Off',advanced:'Open walls',economy:shopOpen(r)?r.credits+' credits · +'+r.income:'Shop closed'
        };
        b.querySelector('small').textContent=count?count+(count===1?' change':' changes'):text[id];
      }
      const note=find('.s-shop-note');
      if(note) {
        note.hidden=r.weapons!==1 && r.ammunition!=='unlimited';
        note.textContent=r.weapons===1?'Shop closed. Enable a special weapon to buy ammunition.':
          'Shop closed. Choose limited ammunition to buy extra rounds.';
      }
      showPreview(r);
    }
    function renderPage() {
      const casual=mode==='casual', presets=!casual && page==='presets';
      choices.close();
      guide.clear();
      dialog.dataset.section=casual?'casual':page;
      all('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',mode===b.dataset.mode));
      all('[data-page]').forEach(b=>b.setAttribute('aria-pressed',!casual && page===b.dataset.page));
      find('h3').textContent=casual?'Casual duel':presets?'Presets':page==='worlds'?'Choose world':sections[page].name;
      find('[data-default]').hidden=casual||presets;
      find('[data-default]').textContent=page==='worlds'?'World defaults':'Reset section';
      find('.s-arm-actions').hidden=casual || page!=='arsenal';
      find('.s-opponent').hidden=!casual;
      find('.s-opponent').innerHTML=casual?row('opponent'):'';
      find('[data-roster]').hidden=casual;
      if(casual) {
        fields.innerHTML=`
          <p>First to three wins. Ten shuffled worlds. No timer.</p>
          ${row('difficulty')}
          <div class="s-info"><span>First world</span>${WORLD_NAMES[opening.world]}</div>
          <div class="s-info"><span>Opening conditions</span>${opening.wind==='off'?'Calm':opening.wind==='shot'?'Wind every turn':'Wind every two turns'} · ${opening.gravity}% gravity</div>
          <div class="s-info"><span>Arsenal</span>All ${weapons.length} weapons</div>
          <div class="s-info"><span>Economy</span>100 credits · +90 / round</div>
          <button data-mode="sandbox" class="s-custom">Customize in Sandbox ›</button>`;
        guide.show('difficulty');
      } else if(page==='worlds') {
        // Share one set of drawing layers for all uncached thumbnails.
        renderSamples(Object.keys(featureWorlds));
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
        fields.innerHTML=sectionBody(sections[page],draft.world);
        if(page==='land') find('[name=seed]').value=seed;
        if(page==='arsenal') all('.s-weapons canvas').forEach((canvas,i)=>
          drawWeaponIcon(canvas.getContext('2d'),i,0,0,canvas.width));
        for(const el of fields.querySelectorAll('[name]')) {
          if(el.type==='checkbox') el.checked=draft[el.name];
          else if(el.name!=='seed') el.value=draft[el.name];
        }
      }
      if(!casual) guide.mount();
      if(!casual && page==='worlds') showWorld();
      else sync();
      fields.scrollTop=0;
    }
    function sync() {
      if(mode==='casual') {
        const skill=find('[name=difficulty]');
        skill.value=opening.difficulty;
        skill.disabled=!casualCPU;
        updateSummary();
        choices.sync();
        guide.refresh();
        return;
      }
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
        el.disabled=(key==='teams' && isCoop(r)) || (['personality','difficulty'].includes(key) && !botSeats()) || (key==='friendlyFire' && r.teams!=='sides') ||
          ((key==='credits'||key==='income') && !shopOpen(r)) ||
          (key==='shop' && (r.ammunition==='unlimited'||r.weapons===1)) ||
          (key==='ammunition' && r.weapons===1);
        if(key==='shop') el.checked=shopOpen(r);
        if(key==='friendlyFire') el.checked=!el.disabled && r.friendlyFire;
        if(key==='starter') {
          el.options[1].textContent=setupSeatName(r,0);
          el.options[2].textContent=setupSeatName(r,1);
        }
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
      updateSummary();
      choices.sync();
      guide.refresh();
    }
    // Reset just the chosen controls. Leave unrelated world overrides and
    // hand-drawn maps intact when changing other sections.
    function restore(keys) {
      const defaults=setupDefaults(draft.world);
      for(const k of keys) {
        if(k==='seed') {seed=openingSeed;continue;}
        if(k==='opponent') {cpu=openingCPU;draft.bots=0;continue;}
        if(k==='plumes' && draft.world!=='ocean' || k==='resonance' && draft.world!=='bell' || k==='worldEffects' && !featureLabels[draft.world]) continue;
        draft[k]=defaults[k];
        edited.delete(k);
      }
      draft.bots&=opponentMask();
      if(isCoop(draft)) draft.teams='sides';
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
      page='match';
      renderPage();
    }
    let originalField;
    dialog.oninput=event=>{
      const el=event.target;
      if(mode==='casual') {
        if(el.name==='opponent') casualCPU=el.value==='cpu';
        else if(el.name==='difficulty') opening=casualRules(casualSeed,1,el.value);
        return sync();
      }
      if(el.name==='opponent') {
        cpu=el.value==='cpu';
        draft.bots=0;
        return sync();
      }
      if(el.name==='seed') {
        el.setCustomValidity('');
        if(/^\d{1,6}$/.test(el.value) && +el.value>0) { seed=+el.value; draft.battlefield=''; sync(); }
        else {el.setCustomValidity('Choose a seed from 1 to 999999.');sync();}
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
          find('[name=wins]').value=draft.wins;
        }
        edited.add(el.name);
      } else return;
      sync();
    };
    dialog.onkeydown=e=>e.stopPropagation();
    function finish(start) {
      sample.cancel();
      dialog.close();
      dialog.remove();
      if(!start) return onCancel();
      if(mode==='casual') {
        if(casualCPU) profiles.rememberSkill(opening.difficulty);
        return onCommit(casualSeed,opening,casualCPU);
      }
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
      if(d.group) {
        const opening=expanded[page]!==d.group;
        expanded[page]=opening?d.group:null;
        updateSummary();
        guide.clear();
        if(opening) {
          const end=b.nextElementSibling.getBoundingClientRect().bottom;
          const box=fields.getBoundingClientRect();
          fields.scrollTop+=Math.max(0,Math.min(end-box.bottom+3,b.getBoundingClientRect().top-box.top-3));
        }
        return;
      }
      if(d.undo) {
        const key=d.undo;
        const input=find('[name='+key+']');
        if(key==='mapSize' && draft.battlefield) {
          input.value=ruleFields.mapSize.value;
          input.dispatchEvent(new Event('input',{bubbles:true}));
          input.focus();
          return;
        }
        restore([key]);
        input.setCustomValidity('');
        if(input.type==='checkbox') input.checked=draft[key];
        else if(key!=='opponent') input.value=key==='seed'?seed:draft[key];
        sync();
        input.focus({preventScroll:true});
        return;
      }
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
      if(d.mode) {mode=d.mode;page='match';}
      if(d.page) {mode='sandbox';page=d.page;}
      if('roster' in d) page='players';
      if('default' in d) {
        if(page==='worlds'||page==='land') draft.battlefield='';
        restore(page==='worlds'?[...Object.keys(WORLD_DEFAULTS[draft.world]),'terrain','relief','plumes','resonance','worldEffects']:
          sectionKeys(sections[page]));
      }
      if('recipe' in d) {
        const recipe=recipes[d.recipe][1];
        loadRules({mode:'sandbox',...recipe});
        page=recipe.seats?'players':'physics';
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
    find(mode==='casual'?'header [data-mode=casual]':'[data-page][aria-pressed=true]').autofocus=true;
    dialog.showModal();
  };
})();
