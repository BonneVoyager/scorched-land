// Explanations use the draft rules, never the paused match. The map editor
// shares these tips so a landmark has the same name in both places.
const featureLabels={
  paper:'Folding peak',hive:'Honey cells',forge:'Drop hammer',pinball:'Bumpers',glacier:'Ice faults'
};

function worldTip(r) {
  if(featureLabels[r.world] && !r.worldEffects) return featureLabels[r.world]+' disabled. Turn it on in Battlefield under Terrain & hazards.';
  switch(r.world) {
    case 'jungle': return r.battlefield?'The map editor controls pond placement.':
      r.water?'Break a spillway to flood the shelves below.':'Enable Water in Terrain & hazards to fill the reservoirs.';
    case 'moon': return r.gravity<100?'Aim lower. Lunar gravity keeps shells in flight longer.':'Bank a Bounce shell off the crater wall.';
    case 'ocean': return r.plumes?'Bubbles lift passing shells. Hit a vent to stop the flow.':'Enable Thermal plumes in Terrain & hazards to lift shots.';
    case 'bell': return r.resonance?'Ring the bell once to crack the ledges and twice to drop them.':'Bell resonance is off. The ledges stay intact.';
    case 'paper': return 'Shoot the red crease. The peak folds downwind and changes your line of fire.';
    case 'hive': return 'Crack a honey cell. Sticky ground halves driving speed and stops Rollers.';
    case 'forge': return 'Every second '+(r.objective==='volley'?'volley':'turn')+' the hammer drops. Knock a rival underneath.';
    case 'pinball': return 'Bank a shot off a lit bumper cap. It goes dark for the rest of the volley.';
    case 'glacier': return 'Blast a glowing crack to drop the shelf and send tanks sliding.';
    default: return 'Dig a crater under a rival to cause a fall or block their route.';
  }
}

function setupSeatName(r,i) {
  if(i===0) return profiles.current().name;
  if(i===1 && isCoop(r)) return r.objective==='boss'?'Kiln':'Raid';
  return seatNames[i];
}

function settingTip(key,r,bots) {
  const coop=isCoop(r), volley=r.objective==='volley';
  const unit=volley?'volley':'turn', n=r[key];
  const noShop=r.weapons===1 || r.ammunition==='unlimited';
  const needShop=noShop?'Enable a special weapon and limited ammo in Arsenal to unlock the shop.':
    !r.shop?'Turn on Ammo shop to use credits.':'';
  switch(key) {
    case 'objective': return {
      classic:'Eliminate every other tank or team to win the round.',
      hill:'End a turn with only your team between the flags to score. Recover fuel each turn.',
      survival:'Defeat waves on the same damaged map. Your crew recovers some health and fuel between waves.',
      volley:'Each tank locks in one shot. All shots launch together in the same wind.',
      boss:'Fight the Kiln together. Dodge the marked mortar strikes or use EMP to block them.'
    }[n];
    case 'holdTurns': return 'Earn '+n+' hill point'+(n===1?'':'s')+' to win. Enemies inside the flags stop you scoring.';
    case 'waves': return 'Face '+n+' enemies in sequence. Craters and damage carry over between waves.';
    case 'classPowers': return 'Medium repairs while driving, Scout clears mines and stationary Siege resists pushes.';
    case 'wrecks': return n?'Burning hulls stop one low shell. Drive through to crush them or fire over them.':
      'Destroyed tanks leave no cover. Shells pass through the debris.';
    case 'supplies': return n==='off'?'No supply crates. Rely on starting gear and the shop.':
      'A crate drops at the start and every '+(n==='frequent'?2:3)+' '+unit+'s. Drive over it or reel it in with Harpoon.';
    case 'difficulty': return !bots?(r.mode==='casual'?'Take turns on this device. Choose CPU below to play against Rust.':
      'Assign a CPU tank to choose its skill.'):{
      rookie:'The CPU often misjudges the first shot. Move after a near miss to throw off the next one.',
      standard:'Learns from misses. Moving or a change in wind can spoil the next shot.',
      veteran:'Finds angles around cover and corrects misses quickly. Keep moving.',
      nightmare:'Pinpoint aim even in tricky wind. Use cover and break up the terrain.'
    }[n];
    case 'weather': return {
      off:'No weather events. Your wind and field reaction settings still apply.',
      dynamic:'Storms, high currents and eruptions take turns. Watch the forecast before moving.',
      storm:'Lightning hits the marked spot and travels through water. Get out or freeze the pool.',
      current:'High shots catch a second wind that reverses each forecast. Aim low to avoid it.',
      eruption:'Eruptions blast the marked ground and spill lava downhill. Move uphill to escape.'
    }[n];
    case 'forecastInterval': return 'Weather changes every '+n+' '+unit+(n===1?'':'s')+'. A timed pass also counts.';
    case 'reactions': return 'Add towers that collapse and groves that catch fire. Flames spread downwind.';
    case 'seats': return coop?'One slot belongs to the enemy. Add tanks to grow your crew.':
      'Choose 2–8 tanks. Tap their names below to switch between local players and CPU.';
    case 'teams': return coop?'Co-op locks everyone onto the same team against the CPU enemy.':
      n==='sides'?'Sun and Tide alternate turns. Each team rotates through its surviving tanks.':'Every tank fights for itself. The last one standing wins.';
    case 'friendlyFire': return r.teams!=='sides'?'Choose Two teams to decide if allies can hurt each other.':
      n?'Your weapons can hit allies. Check the blast radius before firing.':'Shots pass through allies. You can still hit yourself or cause a fall.';
    case 'personality': return !bots?'Assign a CPU tank below to choose its tactics.':{
      mixed:r.seats>2?'CPU tanks use different styles based on their seat.':setupSeatName(r,1)+' changes weapons and tactics as the duel develops.',
      sniper:'Holds position and ranges in on vulnerable targets. Uses EMP against shields.',
      engineer:'Destroys high ground with Quake and can flood a basin to set up an Arc shot.',
      hunter:'Rushes into close range and takes risky shots. Watch for Harpoon.',
      gambler:'Changes targets and tries unusual weapons and high arcs.',
      survivor:'Seeks shelter, repairs damage and collects supplies to outlast rivals.',
      rookie:'Experiments with shots and weapons. CPU skill still sets aiming accuracy.'
    }[n];
    case 'bots': return coop?'The enemy is always CPU. Tap a crewmate to change who controls that tank.':
      profiles.current().name+' is yours. Tap another tank to switch it between a local player and CPU.';
    case 'opponent':
      if(n==='cpu') return coop?'CPU pilots control the enemy and all your crewmates.':
        'The CPU drives every other tank. Choose a skill level and pilot style below.';
      if(n==='local') return coop?'Share your crew with local players. The enemy stays under CPU control.':
        'Take turns on this device. Each player controls one tank.';
      return coop?'The enemy is always CPU. Add tanks to share your crew with local players.':
        'Choose CPU or Local for all opponents. Tap individual tanks below for a mixed roster.';
    case 'wins': return 'First to win '+n+' round'+(n===1?'':'s')+' takes the match. Draws do not count.';
    case 'starter': return n==='alternate'?'The first move rotates to the next seat each round.':
      setupSeatName(r,Number(n==='second'))+' opens every round. Choose Alternate to rotate the advantage.';
    case 'deployment': return {
      fixed:'Tanks keep the same starting spots each round, even when the terrain changes.',
      balanced:'Starting spots shift each round and mirror each other across the center.',
      random:'Each side draws its own spots each round. One may start closer to the center.'
    }[n];
    case 'turnSeconds': return !n?'Zero gives unlimited time. Set 1–300 seconds to limit each turn.':
      n*1000<r.chargeMs?'Full power takes longer than this turn. Add time or shorten Full charge.':
      'At zero, a held shot '+(volley?'locks in':'fires')+'. An idle player passes. Flight time is free.';
    case 'seed': return 'Reuse this seed and rules to repeat the terrain and tank positions. Reroll for a new field.';
    case 'mapSize': return r.battlefield?'Resizes the drawn ridge and repositions stamps. Tank sizes stay the same.':
      mapSizes[n]+' pixels across. '+({compact:'Short shots make self-damage a risk.',standard:'The map width used in Casual.',wide:'Allow for extra drift on longer shots.',massive:'Save fuel to close the gap in a headwind.'})[n];
    case 'terrain': return r.battlefield?'Changing the ridge replaces your custom drawing with generated terrain.':{
      random:'Use the chosen world’s own terrain. The seed varies the layout.',
      classic:'A fixed ridge that stays the same between rounds.',
      canyon:'A deep gap separates the banks. Use Paver to build a crossing.',
      mesa:'A raised plateau blocks low shots. Climb it or fire over it.',
      peaks:'Two high ridges give cover. Dig through them or shoot a steeper arc.',
      dunes:'Rolling slopes make it easier to reach the other side on tracks.'
    }[n];
    case 'relief': return r.battlefield?'Changing hill height replaces your custom drawing with generated terrain.':
      'Raise this to make steeper hills and deeper valleys. Lower it for flatter firing lanes.';
    case 'gas': return 'Buried amber pockets explode when exposed. Drill near one to set off a second blast.';
    case 'slides': return 'Loose ground slides into fresh craters. A steep bank can give way under a tank.';
    case 'water': return r.world==='jungle'?'Fill the reservoirs. Break a spillway to flood lower ground.':
      'Add natural water sources. Pools double fuel use. Scouts with class powers are exempt.';
    case 'lava': return 'Add natural lava. Tanks touching it take 10 damage each turn before defenses.';
    case 'plumes': return 'Vents push passing shells upward. Hit a vent to shut it down.';
    case 'resonance': return 'Two strikes on the bell drop both rooftops. Only one hit counts per volley.';
    case 'worldEffects': return worldTip({...r,worldEffects:true});
    case 'wind': return {
      off:'No wind drift. Weather can still add a current high above the ground.',
      steady:'Choose one speed and direction for the whole match.',
      round:'The wind changes at the start of each round, then stays fixed.',
      pair:volley?'Two volleys share one wind before it changes.':'Two turns share the same wind. Use the first shot to judge the next.',
      shot:volley?'The wind changes after each volley. All tanks fire in the same wind.':'The wind changes after every turn, even a pass. Check the arrow before aiming.'
    }[n];
    case 'steadyWind': return n?'Without drag, shots drift '+Math.abs(n)*4+' px '+(n<0?'left':'right')+' in one second. High arcs drift farther.':'Zero means calm. Slide left or right to push shells in that direction.';
    case 'windLimit': return 'Random wind can reach '+n+' m/s either way. Larger gusts bend high shots more.';
    case 'gravity': return n<100?'Lighter gravity gives shots more range and softens landings. Try a flatter arc.':
      n>100?'Heavy gravity drops shells sooner and makes falls hurt more.':'Normal gravity. Lower it for longer arcs or raise it for shorter shots.';
    case 'chargeMs': return 'Hold Space or Fire for '+n/1000+' s to reach full power. Release earlier for a slower shot.';
    case 'walls': case 'ceiling': return {
      open:key==='walls'?'Shots that cross a side leave the map. Tanks still stop at the edge.':'High shots can leave the screen and fall back onto the map.',
      solid:'A shell that hits '+(key==='walls'?'either side':'the ceiling')+' bursts there. Aim near the edge to reach cover.',
      bounce:'Shots bounce back with less speed. Bank one around cover.',
      wrap:'A shot leaving one side comes back through the other. Watch your back.'
    }[n];
    case 'drag': return 'Air resistance slows shells in flight. More drag shortens their range, especially on long shots.';
    case 'knockback': return n?'Raise this to push tanks farther with a blast. Aim beside a rival to force a fall.':
      'Ordinary blasts cause no push. Harpoon and Shockwave can still move a tank.';
    case 'materials': return 'Rock resists craters. Sand gives way easily and takes 40% more fuel to cross.';
    case 'hull': return 'Scales starting health for each chassis. A Medium starts with '+Math.round(chassis[0].health*n/100)+' HP.';
    case 'fuel': return n?'Scales driving range. A Medium starts each round with '+Math.round(chassis[0].fuel*n/100)+' fuel.':'Zero disables driving and Boost. A Blink shot can still relocate your tank.';
    case 'gear': return 'Allow automatic defenses from the Garage, such as shields, plating and parachutes.';
    case 'abilities': return 'Use Repair, Boost or Anchor once per round. Choose one in the Garage and press E to activate.';
    case 'fallDamage': return 'Longer drops hit harder. With this enabled, a 100 px fall costs '+Math.max(0,Math.floor((r.gravity-36)/4))+' HP before defenses.';
    case 'ammunition': return r.weapons===1?'Select a special weapon to unlock ammo rules. HE is always unlimited.':
      n==='limited'?'Each special shot uses one round of ammo. Leftovers carry over between rounds.':'Fire any enabled weapon as often as you want. The shop closes.';
    case 'stock': return n?'Give each tank '+n+' of every enabled special weapon at the start of the match. HE stays free.':
      r.shop?'Start with HE only. Buy special shots in the Garage.':'Zero stock with the shop off leaves every tank with only HE.';
    case 'shop': return noShop?needShop:'Buy special ammo in the Garage before the match and between rounds. Leftover credits carry over.';
    case 'credits': return needShop || 'Each tank starts with '+n+' credits to buy ammo before the first shot.';
    case 'income': return needShop || 'Every tank earns '+n+' credits between rounds, whether it won or lost.';
    case 'code': return 'Copy the rules, seed and any custom map. Paste a preset and choose Load text to try it.';
    case 'load': case 'save': return 'Save keeps the setup in this browser slot. Load restores it here for review before you start.';
    case 'he': return 'Disable every special weapon. The free HE shell stays available and the ammo shop closes.';
    case 'all': return 'Enable all 18 weapons. Starting stock and ammo rules still apply.';
    case 'recipe-0': return 'Tall peaks, 30-second turns and powerful winds that change after every shot.';
    case 'recipe-1': return 'Low gravity, calm air and unlimited ammunition over rolling dunes.';
    case 'recipe-2': return 'Heavier hulls, no driving or special weapons and steady wind to the left.';
    case 'recipe-3': return 'Team up with Jade against Rust and Nova. Bank shots off walls without hitting allies.';
  }
  if(key.startsWith('arm-')) return weapons[+key.slice(4)].detail;
  throw Error('Missing setup hint for '+key);
}

// The space for the illustration stays fixed. Only inspecting a control
// shows its hint, so switching sections doesn't appear to pick an option.
function setupGuide(dialog,labels,recipes,{drawWorld,showPreview,seatPaints},state) {
  const panel=dialog.querySelector('.s-hint'), title=panel.querySelector('strong');
  const copy=panel.querySelector('span'), canvas=panel.querySelector('canvas'), g=canvas.getContext('2d');
  const fields=dialog.querySelector('.s-fields');
  const names={...labels,code:'Rules & seed',save:'Save preset',load:'Load preset',
    he:'HE only',all:'All weapons'};
  let key='', current, start, previous, active, choice, frame;
  function stopAnimation() {
    if(frame!=null) cancelAnimationFrame(frame);
    frame=null;
  }
  function clear() {
    stopAnimation();
    key='';
    choice=null;
    delete panel.dataset.key;
    active?.removeAttribute('data-active');
    active=null;
    canvas.hidden=true;
    title.textContent=copy.textContent='';
  }
  function bind(node,topic) {
    if(node) node.dataset.topic=topic;
  }
  function mount() {
    const {rules:r}=state();
    for(const row of fields.querySelectorAll('.s-row')) {
      const field=row.querySelector('[name]');
      const topic=field.name;
      const name=topic==='worldEffects' && featureLabels[r.world] || labels[topic];
      const box=document.createElement('div');
      box.className='s-option';
      bind(box,topic);
      row.replaceWith(box);
      box.append(row);
      const reset=document.createElement('button');
      reset.dataset.undo=topic;
      reset.title='Reset '+name;
      reset.setAttribute('aria-label',reset.title);
      reset.innerHTML='<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M1 1h2v3h2V2h7v2h2v2h1v5h-2v2h-2v2H5v-2H3v-2h3v1h4v-1h2V6h-2V5H6v1H5v1h3v2H1Z"/></svg>';
      box.append(reset);
    }
    for(const tile of fields.querySelectorAll('.s-weapons label')) {
      bind(tile,'arm-'+tile.querySelector('[data-arm]').dataset.arm);
    }
    bind(fields.querySelector('.s-seats'),'bots');
    for(const b of fields.querySelectorAll('[data-recipe]')) bind(b,'recipe-'+b.dataset.recipe);
    for(const b of fields.querySelectorAll('[data-save],[data-load]')) bind(b,b.dataset.save?'save':'load');
    for(const b of dialog.querySelectorAll('[data-mask]')) bind(b,b.dataset.mask==='1'?'he':'all');
    for(const b of fields.querySelectorAll('[data-import],[data-copy],[name=code]')) bind(b,'code');
    for(const b of fields.querySelectorAll('[data-world]')) bind(b,'world-'+b.dataset.world);
  }
  function describeControls() {
    const {rules:r,bots,previewRules}=state();
    for(const item of dialog.querySelectorAll('[data-topic]')) {
      const id=item.dataset.topic;
      const summary=item.dataset.world?worldTip(previewRules(item.dataset.world)):settingTip(id,r,bots);
      for(const field of item.querySelectorAll('input,select,button')) field.setAttribute('aria-description',summary);
      if(item.matches('input,select,button')) item.setAttribute('aria-description',summary);
      // Disabled inputs aren't in the tab order. Make their explanation
      // reachable from the keyboard through the surrounding row instead.
      if(item.matches('.s-option,.s-weapons label')) {
        if(item.querySelector('input:disabled,select:disabled')) {
          item.tabIndex=0;
          item.setAttribute('aria-description',summary);
        } else {
          item.removeAttribute('tabindex');
          item.removeAttribute('aria-description');
        }
      }
    }
  }
  function show(topic,changed=false) {
    if(!topic || (dialog.dataset.section==='casual' && topic!=='difficulty')) return;
    if(topic!==key) {
      key=topic;
      start=performance.now();
    }
    refresh(changed);
  }
  // Keep the draft and the selected value intact while browsing the list.
  // Closing the list removes the override and restores the committed hint.
  function previewChoice(select,option) {
    // The dropdown also clears its preview when the whole dialog closes.
    if(!dialog.open || !fields.contains(select)) return;
    choice=option;
    show(select.name);
    return copy.textContent;
  }
  function refresh(changed=true) {
    if(changed) describeControls();
    if(!key) return;
    const config=state();
    const {rules:draft,seed,previewRules}=config;
    let {bots,speed}=config;
    const r=choice?{...draft,[key]:choice.value}:draft;
    if(choice && key==='opponent') {
      if(r.opponent==='cpu') bots=(1<<r.seats)-2;
      if(r.opponent==='local') bots=isCoop(r)?2:0;
    }
    if(choice && key==='wind') speed=windAt(r,r.world==='desert' && r.terrain==='classic'?0:seed);
    const world=key.startsWith('world-'), arm=key.startsWith('arm-'), recipe=key.startsWith('recipe-');
    const invalid=fields.querySelector('[name=turnSeconds]:invalid,[name=seed]:invalid');
    const i=+key.split('-')[1];
    let heading=names[key], detail;
    if(world) {
      const sample=previewRules(key.slice(6));
      showPreview(sample);
      const wind=sample.wind==='off'?'Calm':sample.wind==='steady'?sample.steadyWind+' m/s wind':
        sample.wind==='pair'?'Wind every two turns':sample.wind==='round'?'Wind per round':'Wind per shot';
      heading=sample.gravity+'% gravity · '+wind;
      detail=worldTip(sample);
    } else {
      if(arm) heading=weapons[i].name+' · '+weapons[i].family;
      if(recipe) heading=recipes[i][0];
      if(key==='worldEffects') heading=featureLabels[r.world];
      if(choice) heading+=' · '+choice.label;
      if(r.mode==='casual') heading=bots?cpuLevels[r.difficulty]:'Local duel';
      detail=settingTip(key,r,bots);
    }
    if(invalid) detail=invalid.name==='turnSeconds'?'Set a whole number from 0 to 300 seconds.':'Choose a seed from 1 to 999999.';
    panel.dataset.key=key;
    title.textContent=heading;
    copy.textContent=detail;
    active?.removeAttribute('data-active');
    active=dialog.querySelector('[data-topic="'+key+'"]');
    if(active) active.setAttribute('data-active','');
    canvas.hidden=world || (r.mode==='casual' && !bots);
    stopAnimation();
    if(canvas.hidden) return;
    const terrain=['mapSize','terrain','relief','seed'].includes(key);
    // A different terrain preset replaces a drawing. Changing width keeps
    // its contours and scales the span of the diagram instead.
    const custom=r.battlefield && r.terrain===draft.terrain;
    const example=recipe?normalizeRules(recipes[i][1]):r;
    const diagram=recipe?['windLimit','gravity','hull','teams'][i]:key;
    const roster=['teams','seats','bots','opponent','starter','deployment'].includes(diagram)?seatPaints(example):null;
    current={key:diagram,r:example,seed,roster,
      bots:recipe?example.bots:bots,speed,drawWorld,
      ridge:terrain?(custom?decodeBattlefield(r.battlefield):makeMap(seed,r)).ridge:null};
    previous=-Infinity;
    animate(performance.now());
  }
  function animate(now) {
    if(!dialog.isConnected) return;
    if(now-previous>=55) {
      previous=now;
      g.save();
      // The fall diagram only shows its outcome once the tank lands.
      const still=key==='fallDamage'?2:1.32;
      const moving=drawSetting(g,current,reduceMotion.matches?still:(now-start)/1000);
      g.restore();
      if(!moving || reduceMotion.matches) return;
    }
    frame=requestAnimationFrame(animate);
  }
  // Idle, static and reduced-motion hints don't need a frame loop. Redraw
  // in place if the system motion preference changes while reading one.
  const motionChanged=()=>refresh(false);
  reduceMotion.addEventListener('change',motionChanged);
  dialog.addEventListener('close',()=>{
    stopAnimation();
    reduceMotion.removeEventListener('change',motionChanged);
  },{once:true});
  function inspect(e) {
    // Expanding a group can scroll a field under a stationary mouse. Wait
    // for actual movement and ignore drags across the neighboring rows.
    if(choice || (e.type==='pointermove' && (e.buttons || e.pointerType==='touch'))) return;
    const topic=e.target.closest('[data-topic]')?.dataset.topic;
    if(topic && topic!==key) show(topic);
  }
  for(const name of ['pointermove','pointerdown','focusin','input']) dialog.addEventListener(name,inspect);
  function leave(e) {
    if(choice || !active || key.startsWith('world-') || !active.contains(e.target) || active.contains(e.relatedTarget)) return;
    if(e.type==='pointerout' && (e.buttons || e.pointerType==='touch' || active.contains(document.activeElement))) return;
    clear();
  }
  dialog.addEventListener('pointerout',leave);
  dialog.addEventListener('focusout',leave);
  // Long-press a label or tile to inspect it without activating it. Keep
  // normal gestures on sliders, text inputs and dropdowns.
  let reading;
  fields.addEventListener('pointerdown',e=>{
    reading=e.pointerType==='touch' && !e.target.closest('input,select,button[data-undo],[role=combobox]') &&
      e.target.closest('.s-row,.s-weapons label,[data-recipe],[data-bot]') ? e : null;
  });
  fields.addEventListener('pointercancel',()=>{reading=null;});
  fields.addEventListener('click',e=>{
    if(reading && e.pointerType==='touch' && e.timeStamp-reading.timeStamp>=400) {
      // Releasing on a label can blur its previously focused checkbox.
      // Keep the hint visible when we suppress that label's click.
      inspect(e);
      e.preventDefault();
      e.stopPropagation();
    }
    reading=null;
  });
  function restoreSelection() {
    if(key.startsWith('world-')) show('world-'+state().rules.world);
  }
  fields.addEventListener('pointerleave',restoreSelection);
  fields.addEventListener('focusout',e=>{if(!fields.contains(e.relatedTarget)) restoreSelection();});
  return {mount,clear,show,refresh,previewChoice,warn(message){copy.textContent=message;}};
}

// Tiny pixel diagrams illustrate one change at a time. They never tick the
// engine or consume a gameplay random stream. Return true only if the
// illustration changes with time, so static hints need a single draw.
function drawSetting(g,{key,r,seed,speed,bots,ridge,roster,drawWorld},time) {
  const gold='#ffce26', pale='#fff1be', hot='#ff795b', blue='#69d9ff', green='#71e0aa', dark='#16132a';
  const loop=time%2.6/2.6, phase=Math.min(1,loop*1.3);
  const rect=(c,x,y,w,h)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));};
  function caption(str,x,y,c=pale,size=15) {
    g.font='700 '+size+'px Pixelify,monospace';
    g.textBaseline='middle';g.textAlign='center';
    g.fillStyle=dark;g.fillText(str,x,y+2,150);
    g.fillStyle=c;g.fillText(str,x,y,150);
  }
  function tank(x,y,seat=0,s=1) {
    const side=seat%2;
    tankPortrait(g,{color:roster?.[seat]??paints[side],chassis:0},side,Math.round(x),Math.round(y),.29*s);
  }
  function platform(x,y,width,c='#f7ac69') {
    rect('#492b48',x,y,width,72-y);rect('#77384b',x,y,width,8);rect(c,x,y,width,3);
  }
  function bar(x,y,w,n,c) {
    rect('#352841',x,y,w,11);rect('#776082',x,y,w,2);
    rect(c,x,y,Math.round(w*n),11);
    for(let i=1;i<5;i++) rect(dark,x+w*i/5-1,y,2,11);
  }
  function flag(x,y,c) {
    rect(pale,x,y-24,2,24);rect(c,x+2,y-24,12,8);rect(c,x+14,y-22,3,5);
  }
  function star(x,y,c) {
    rect(c,x-4,y-1,9,3);rect(c,x-1,y-4,3,9);rect(pale,x-1,y-1,3,3);
  }
  g.imageSmoothingEnabled=false;
  rect('#1a1835',0,0,160,72);
  for(let i=0;i<11;i++)rect('#433256',i*17%160,i*37%61,2,2);
  if(key==='deployment') {
    // Two example rounds, with a dashed line marking the center of each field.
    const rounds={
      fixed:[[49,139],[49,139]],balanced:[[49,139],[70,118]],random:[[47,116],[63,141]]
    }[r.deployment];
    rounds.forEach(([left,right],i)=>{
      const y=27+36*i;
      caption('R'+(i+1),14,y-10,blue,13);
      rect('#77384b',30,y,128,6);
      rect('#f7ac69',30,y,128,2);
      for(let j=0;j<4;j++) rect('#9180a6',93,y-23+j*6,2,3);
      tank(left,y,0,.7);
      tank(right,y,1,.7);
    });
    return;
  }
  if(key==='supplies') {
    platform(0,60,160);
    tank(26,60);
    if(r.supplies!=='off') {
      g.save();
      g.translate(86,Math.min(60,12+phase*66));
      g.scale(.51,.51);
      drawCrate(g,['repair','fuel','ammo'][Math.floor(time/2.6)%3],phase<.72);
      g.restore();
      caption('EVERY',132,19,pale,11);
      caption(r.supplies==='frequent'?'2':'3',132,37,gold,20);
      caption(r.objective==='volley'?'VOLLEYS':'TURNS',132,52,pale,11);
    } else caption('OFF',88,30);
    return r.supplies!=='off';
  }
  if(key==='difficulty') {
    const spread={rookie:21,standard:13,veteran:7,nightmare:3}[r.difficulty];
    platform(0,58,160);
    tank(22,58);tank(133,58,1);
    for(let i=0;i<3;i++) {
      const target=133+(i-1)*spread;
      for(let j=0;j<=16*phase;j++) {
        const u=j/16;
        rect(i===1?gold:'#887094',37+(target-37)*u,35-95*u*(1-u)+13*u,3,3);
      }
    }
    return true;
  }
  if(key==='wrecks') {
    platform(0,55,160);
    tank(21,55);tank(138,55,1);
    if(r.wrecks) {
      rect('#211528',69,43,26,12);rect('#846061',71,46,22,5);
      for(let i=0;i<5;i++) rect(i%2?gold:hot,72+4*i,34+5*Math.sin(9*time+i),4,10);
    }
    rect(pale,38+(r.wrecks?28:82)*phase,45,5,3);
    return true;
  }
  if(['worldEffects','plumes','resonance'].includes(key)) {
    drawWorld(g.canvas,r.world,key==='worldEffects'?'landmark':'view');
    if(!r[key]) {
      rect('#16132ac9',0,0,160,72);
      caption('OFF',80,36);
    }
    return;
  }
  if(key.startsWith('arm-') || ['all','he','ammunition','stock'].includes(key)) {
    const firstSpecial=weapons.findIndex((_,j)=>j>0 && allowedWeapon(r,j));
    const i=key.startsWith('arm-')?+key.slice(4):key==='he'?0:Math.max(0,firstSpecial), w=weapons[i];
    if(key==='all') {
      for(let j=0;j<18;j++) drawWeaponIcon(g,j,3+j%6*26,Math.floor(j/6)*24,23);
      return;
    }
    drawWeaponIcon(g,i,6,9,54);
    const limited=i && r.ammunition==='limited';
    const supply=key==='stock'?'EACH':key==='ammunition'?'AMMO':w.damage?w.damage+' DMG':w.family.toUpperCase();
    caption(supply,108,23,w.color);
    caption(!allowedWeapon(r,i)?'OFF':limited?'× '+r.stock:'∞',108,48,pale,23);
    return;
  }
  if(ridge) {
    const width=mapSizes[r.mapSize], span=key==='mapSize'?150*width/mapSizes.massive:154;
    const inset=Math.floor((160-span)/2);
    for(let i=0;i<span;i+=2) {
      const y=clamp(Math.round(ridge[Math.floor(i*ridge.length/span)]/13),19,59);
      platform(i+inset,y,2,gold);
    }
    caption(key==='mapSize'?width+' PX':key==='seed'?'# '+seed:key==='relief'?r.relief+'%':WORLD_NAMES[r.world].toUpperCase(),80,12,blue,14);
    return;
  }
  if(['gravity','drag','wind','windLimit','steadyWind','walls','ceiling'].includes(key)) {
    // Fixed launch angle and speed. Use the same acceleration and linear
    // damping as shells, so moving a slider visibly changes the arc.
    const wall=key==='walls',roof=key==='ceiling',wind=key.startsWith('wind') || key==='steadyWind';
    const force=wind?(key==='windLimit'?r.windLimit:speed):0;
    const gravity=key==='gravity'?r.gravity:100;
    const drag=key==='drag'?r.drag/300:0;
    platform(0,59,160);tank(16,59,0,.81);
    if(wall || roof) for(let j=0;j<(wall?60:160);j+=7) {
      const c=r[key]==='open'?'#745975':blue;
      if(wall) rect(c,149,j,3,5);
      else rect(c,j,9,5,3);
    }
    if(wind) {
      const d=Math.sign(force);
      if(!d) caption('CALM',78,9,blue,13);
      else {
        const w=11+Math.abs(force)*1.25, tip=80+d*w;
        rect(blue,80-d*w,7,d*w*2,4);
        for(let i=0;i<5;i++) rect(blue,tip-i*d*2,8-i*1.6,3,2+i*3.2);
      }
    }
    function arc(base) {
      let x=28,y=35,vx=wall?850:roof?370:wind?340:key==='gravity'?360:530,vy=roof?-640:wall?-330:-430;
      const dt=1/60, scale=(wind || key==='gravity') ? .103 : .112;
      for(let i=0;i<200 && y<59;i++) {
        const a=base?0:force*8-drag*vx, b=base?500:5*gravity-drag*vy;
        x+=(vx+a*dt/2)*dt*scale;y+=(vy+b*dt/2)*dt*scale;
        vx+=a*dt;vy+=b*dt;
        if(!base && wall && x>=149) {
          if(r.walls==='solid'){star(149,y,hot);break;}
          if(r.walls==='wrap') x-=149;
          if(r.walls==='bounce'){x=298-x;vx*=-.85;}
        }
        if(!base && roof && y<10) {
          if(r.ceiling==='solid'){star(x,10,hot);break;}
          if(r.ceiling==='bounce'){y=20-y;vy*=-.85;}
        }
        if(i%5===0) rect(base?'#877297':pale,x,y,base?2:3,base?2:3);
        if(!base && i===Math.round(phase*(roof?148:115))) star(x,y,gold);
      }
    }
    if(!wall && !roof) arc(true);
    arc(false);
    return true;
  }
  if(['shop','credits','income','save','load','code'].includes(key)) {
    if(['shop','credits','income'].includes(key)) {
      const value=key==='income'?r.income:r.credits;
      for(let j=0;j<3;j++) for(let i=0;i<1+Math.min(6,Math.floor(value/55))+[0,2,1][j];i++) {
        const x=10+16*j,y=56-5*i;
        rect('#d87521',x,y,15,5);rect(gold,x+1,y,13,3);rect(pale,x+3,y,4,2);
      }
      caption(shopOpen(r)?(key==='income'?'+':'')+value:'OFF',109,29,gold,23);
      caption('CREDITS',109,49,pale,14);
    } else {
      for(let i=0;i<3;i++) {
        const x=10+i*49,c=key==='code'?blue:i===0?gold:'#756282';
        rect(c,x,14,39,43);rect(dark,x+7,14,24,16);
        rect(c,x+20,17,6,10);rect(pale,x+5,37,29,20);
        for(let j=0;j<3;j++)rect('#917585',x+9,41+j*5,21,2);
      }
    }
    return;
  }
  if(['turnSeconds','chargeMs','fuel','hull','gear','abilities','classPowers'].includes(key)) {
    const charge=key==='chargeMs', timer=key==='turnSeconds';
    const remaining=r.turnSeconds-time%(r.turnSeconds+1);
    const n=charge?Math.min(1,time%(r.chargeMs/1000+.6)*1000/r.chargeMs):
      timer?r.turnSeconds?Math.max(0,remaining/r.turnSeconds):1:key==='hull'||key==='fuel'?r[key]/200:1;
    const msg=charge?Math.round(n*100)+'%':timer?r.turnSeconds?Math.ceil(remaining)+' S':'∞':
      key==='hull'?Math.round(.8*r.hull)+' HP':key==='fuel'?Math.round(3.2*r.fuel)+' FUEL':
      key==='gear'?'SHIELD':key==='abilities'?'REPAIR':'CLASS';
    platform(0,55,160);
    tank(29,55,0,1.3);
    if(r[key]===false) {
      caption('OFF',103,23,pale,16);
      bar(61,37,83,0,green);
      return;
    }
    if(key==='gear') {
      g.strokeStyle=blue;g.lineWidth=2;g.beginPath();g.arc(30,53,25,Math.PI,0);g.stroke();
    }
    if(key==='abilities'||key==='classPowers') star(32,13+Math.sin(time*4)*3,green);
    caption(msg,103,23,pale,16);bar(61,37,83,n,charge?gold:timer?blue:green);
    return charge || (timer && r.turnSeconds>0) || key==='abilities' || key==='classPowers';
  }
  if(roster || ['friendlyFire','personality','wins','waves'].includes(key)) {
    const count=roster?.length??2;
    const rotating=key==='starter' && r.starter==='alternate';
    const starter=rotating?Math.floor(time/2)%count:Number(r.starter==='second');
    const labelColor=i=>r.teams==='sides'?sideColors[isCoop(r)?Number(i===1):i%2]:roster?.[i]??paints[i];
    if(count>4) {
      for(let i=0;i<count;i++) {
        const x=21+39*(i%4), y=i<4?22:57;
        tank(x,y,i,.62);
        if(key==='starter' && i===starter) {
          g.strokeStyle=gold;g.lineWidth=2;g.strokeRect(x-16,y-20,32,21);
        }
        caption(bots & (1<<i)?'CPU':'P'+(i+1),x,y+8,labelColor(i),12);
      }
      return rotating;
    }
    platform(0,53,160);
    for(let i=0;i<count;i++) {
      const x=18+124*i/(count-1), color=labelColor(i);
      tank(x,53,i,.9);
      rect(color,x-8,56,16,4);
      if(roster && key!=='starter') caption(bots & (1<<i)?'CPU':'P'+(i+1),x,15,color,12);
      if(key==='starter' && i===starter)flag(x-12,31,gold);
    }
    if(key==='friendlyFire') {tank(84,53,0,.85);star(28+phase*(r.friendlyFire?54:108),36,hot);}
    if(key==='personality') {caption('CPU',132,13,hot);star(73,35,blue);}
    if(key==='wins'||key==='waves') {
      const steps=r[key];
      for(let i=0;i<steps;i++) rect(i<=phase*steps?gold:'#66485a',80+(i-steps/2)*13,12,10,10);
      return steps>1;
    }
    return key==='friendlyFire' || rotating;
  }
  if(key==='objective' || key==='holdTurns') {
    platform(0,55,160);
    if(r.objective==='hill') {
      platform(40,44,80,green);flag(42,44,gold);flag(108,44,gold);tank(78,44);
      caption(r.holdTurns+' PTS',80,8,gold,13);
    } else {
      tank(20,55);tank(134,55,1,r.objective==='boss'?1.5:1);
      if(r.objective==='survival') tank(101,55,1,.8);
      star(35+phase*84,32-Math.sin(phase*Math.PI)*18,gold);
      if(r.objective==='volley')star(124-phase*84,32-Math.sin(phase*Math.PI)*25,hot);
    }
    return r.objective!=='hill';
  }
  if(key==='knockback'||key==='fallDamage') {
    const falling=key==='fallDamage';
    platform(0,35,66);platform(66,63,94);
    tank(falling?52+Math.min(1,phase*3)*34:48+r.knockback*.41*phase,
      falling?35+28*Math.pow(clamp((phase-.4)*2,0,1),2):phase*r.knockback>80?63:35,1,.86);
    if(!falling)star(24,30,hot);
    if(falling && phase>.9) caption(r.fallDamage?'−HP':'SAFE',125,39,r.fallDamage?hot:green);
    return falling || r.knockback>0;
  }
  // Material and hazard cross-sections
  const weather=key==='weather'||key==='forecastInterval';
  const kind=weather?r.weather==='dynamic'?['storm','current','eruption'][Math.floor(time/2)%3]:r.weather:
    r[key]===false?'off':key;
  const water=kind==='water'||kind==='storm', lava=kind==='lava'||kind==='eruption';
  for(let x=0;x<160;x+=2) {
    const y=31+Math.round(clamp(1-Math.abs(x-80)/48,0,1)*(kind==='slides'?29-phase*16:30));
    platform(x,y,2,kind==='materials' && x>80?'#abaabb':'#ffce87');
    if((water||lava)&&y>=47) {
      rect(water?'#237795':'#e74726',x,47,2,y-46);rect(water?blue:gold,x,47,2,2);
    }
  }
  tank(16,31,0,.73);
  if(kind==='materials'){caption('SAND',30,53,gold,13);caption('ROCK',130,53,blue,13);}
  if(kind==='gas')for(let i=0;i<4;i++) star(26+i*7,48+(i%2)*8,gold);
  if(kind==='slides')for(let i=0;i<6;i++) rect('#be7444',38+phase*32+i*3,27+phase*19+i,5,5);
  if(kind==='storm')for(let i=0;i<12;i++) rect(i%2?pale:blue,77+Math.sin(i*.65)*6,i*4,5,5);
  if(kind==='reactions') {
    for(let x=92;x<144;x+=20) {rect('#bc8855',x,22,4,17);rect(green,x-6,9,16,14);}
    drawFlame(g,110,29,18,time,4);
  }
  if(lava) for(let i=0;i<7;i++)rect(gold,70+i*4,45-(kind==='eruption'?40:11)*((time*.68+i/7)%1),3,4);
  if(kind==='current')for(let i=0;i<5;i++)rect(blue,(i*31+time*56)%132+10,7+i%3*7,14,2);
  if(kind==='off')caption(weather?'CLEAR':'OFF',83,20,blue,16);
  return lava || kind==='reactions' || kind==='slides' || kind==='current' || (weather && r.weather==='dynamic');
}
