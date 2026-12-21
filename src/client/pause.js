// The same menu handles a live pause, a round break and the final result.
// Only the live pause may be dismissed without choosing the next action.
const roundDone=()=>game.phase==='over'||game.phase==='round';

function pausePage(view,focus) {
  for(const page of menu.children) page.hidden=page.id!==view;
  menu.setAttribute('aria-labelledby',$(view).querySelector('h1,h2').id);
  if(view==='p-ask') menu.setAttribute('aria-describedby','p-description');
  else menu.removeAttribute('aria-describedby');
  menu.scrollTop=0;
  if(!menu.open) menu.showModal();
  $(focus).focus();
}

function pauseScores() {
  const {score,tanks,rules}=game;
  const scores=$('p-scores'),duel=score.length===2;
  const target='First to '+rules.wins;
  $('score').textContent=score.map((n,i)=>teamName(i)+' '+n).join(' · ')+' · '+target;
  scores.classList.toggle('p-many',!duel);
  scores.replaceChildren();
  score.forEach((value,i)=>{
    const tank=tanks.find(t=>t.team===i);
    const team=document.createElement('div'), label=document.createElement('span');
    team.style.setProperty('--paint',tank.color);
    label.textContent=duel?teamName(i):teamName(i)+' '+value;
    if(duel) {
      // Draw the two portraits facing inward, even if a tank has turned.
      const icon=document.createElement('canvas'),s=sprites[i],sheet=tankSheet(tank,i);
      icon.width=130;icon.height=112;
      const g=icon.getContext('2d');
      g.translate((i?74:55)-s.x,110-s.y);
      for(const part of ['body','gun']) {
        const patch=s[part+'Patch'];
        cut(g,s[part],()=>g.drawImage(sheet,...patch,...patch));
      }
      team.append(icon);
    }
    team.append(label);
    scores.append(team);
    if(duel && !i) {
      const tally=document.createElement('div');
      tally.className='p-tally';
      tally.innerHTML='<strong>'+score[0]+'<i></i>'+score[1]+'</strong><small>'+target+'</small>';
      scores.append(tally);
    }
  });
  const scene=$('p-sky'),width=Math.min(1320,land.canvas.width);
  scene.getContext('2d').drawImage(land.canvas,(land.canvas.width-width)/2,130,width,
    Math.round(width*scene.height/scene.width),0,0,scene.width,scene.height);
}

function pauseOpponent() {
  $('mode').textContent=game.rules.seats>2 || game.rules.bots?'Players · '+game.rules.seats+' ›':
    game.cpu?'Opponent · CPU':'Local · 2P';
  const skill=$('p-skill');
  skill.hidden=!!game.daily || game.phase==='over';
  const select=skill.querySelector('select');
  select.value=game.rules.difficulty;
  select.disabled=!game.cpu && !game.rules.bots;
  pauseChoices.sync();
}

// Read the current cumulative records. This panel never advances a turn.
function showStatistics() {
  const list=$('report-list'), detail=$('report-detail');
  $('watchMatch').textContent='Watch match';
  $('watchMatch').hidden=!session.recording?.duration;
  $('report-match').textContent=game.map.name+' · Round '+game.round+' · '+objectiveNames[game.objective.kind];
  list.replaceChildren();
  function inspect(i) {
    const t=game.tanks[i], stats=game.stats[i];
    for(const button of list.children) button.setAttribute('aria-pressed',+button.dataset.seat===i);
    detail.style.setProperty('--paint',t.color);
    detail.querySelector('h3').textContent=t.name+' · '+(isBot(i)?'CPU':'P'+(i+1))+
      (game.rules.teams==='sides'?' · '+teamName(t.team):'');
    const metrics=[
      ['Longest hit',stats.longest?stats.longest+' px':'—'],['Hazard KOs',stats.hazardKills],
      ['Crates',stats.crates],['Combos',stats.combos],['Mines cleared',stats.disarmed],['Shield blocks',stats.absorbed+' HP']
    ];
    const dl=detail.querySelector('dl');
    dl.replaceChildren();
    for(const [name,value] of metrics) {
      const metric=document.createElement('div');
      const dt=document.createElement('dt'), dd=document.createElement('dd');
      dt.textContent=name;
      dd.textContent=value;
      metric.append(dt,dd);
      dl.append(metric);
    }
  }
  for(const [i,row] of game.stats.entries()) {
    const tank=game.tanks[i], b=document.createElement('button');
    const rate=row.shots?Math.round(row.hits*100/row.shots)+'%':'—';
    b.className='report-columns';
    b.style.setProperty('--paint',tank.color);
    b.dataset.seat=i;
    b.setAttribute('aria-label',tank.name+', '+row.hits+' of '+row.shots+' shots hit, '+row.damage+' damage, '+row.kills+' knockouts');
    for(const value of [tank.name,row.hits+'/'+row.shots,rate,row.damage,row.kills]) {
      const cell=document.createElement('span');
      cell.textContent=value;
      b.append(cell);
    }
    b.onclick=()=>inspect(i);
    list.append(b);
  }
  inspect(game.active);
  pausePage('p-report','report-back');
}

function showMenu() {
  if(game.practice) return firingRange.pause();
  if(!session.local) {
    stopControls();
    closeTools();
    return showPreferences();
  }
  stopControls();
  session.complete();
  $('toast').hidden=true;
  closeTools();
  session.pause(true);

  const {phase,rules,map,daily,round}=game;
  const first=phase==='aim' && round===1 && !game.turn && !lastShot;
  const shopping=shopOpen(rules);
  $('pauseRoot').classList.toggle('p-end',roundDone());
  $('pauseLabel').querySelector('span').textContent=roundDone()?game.result:'Paused';
  $('p-world').querySelector('b').textContent=map.name;
  $('p-world').querySelector('small').textContent='Round '+round+(game.score.length>2?'\nFirst to '+rules.wins:'');
  pauseScores();

  $('resume').querySelector('span').textContent=phase==='round'?(shopping?'Shop & next round':'Next round'):
    phase==='over'?'Rematch':'Resume';
  const garage=$('garageOpen'),replay=$('replay');
  replay.disabled=replay.hidden=!lastShot || !(phase==='aim' || roundDone());
  // After the opening turn, a garage visit starts a new match.
  if(first) replay.before(garage);
  else $('p-new').append(garage);
  garage.hidden=phase==='round';
  garage.querySelector('span').textContent=first && shopping?'Garage & shop':'Garage';

  const size=fieldWidth()===W?'':' · '+rules.mapSize+' · '+fieldWidth()+' px';
  $('p-meta').textContent=map.name+size+(map.seed?' · #'+map.seed:'')+(daily?' · '+daily:'');
  $('matchSetup').querySelector('span').textContent=daily?'Daily':rules.mode;
  $('classic').hidden=!map.seed || rules.terrain==='classic';
  $('classic').textContent=rules.world==='desert'?'Classic map':'Classic ridge';
  $('reset').hidden=phase==='over';
  $('mode').disabled=$('mode').hidden=!!daily || roundDone();
  pauseOpponent();
  pausePage('pauseRoot','resume');
}

let pauseChoices;
function initPauseMenu() {
  const skill=$('p-skill').querySelector('select');
  for(const key of ruleFields.difficulty.choices) skill.add(new Option(cpuLevels[key],key));
  pauseChoices=createChoices(menu);
  skill.oninput=()=>session.setDifficulty(skill.value);
  const options=()=>pausePage('p-more','p-back');
  const back=()=>pausePage('pauseRoot','p-match');
  $('p-match').onclick=options;
  $('p-stats').onclick=showStatistics;
  $('report-back').onclick=()=>pausePage('pauseRoot','p-stats');
  $('p-back').onclick=back;
  $('p-settings').onclick=()=>{
    menu.close();
    $('preferences').addEventListener('close',()=>pausePage('pauseRoot','p-settings'),{once:true});
    showPreferences();
  };
  $('home').onclick=()=>titleMenu(!roundDone());
  $('garageOpen').onclick=()=>workshop(false);
  $('resume').onclick=()=>{
    if(game.phase==='round') {
      if(shopOpen(game.rules)) return workshop(true);
      session.next(game.players);
    } else if(game.phase==='over') return restartMatch();
    resume();
  };
  $('replay').onclick=()=>{if(beginReplay()) resume();};

  function editMatch(mode,page) {
    menu.close();
    openSetup(startEditedMap,showMenu,mode,page);
  }
  $('worlds').onclick=()=>editMatch('sandbox','worlds');
  $('matchSetup').onclick=()=>editMatch(game.rules.mode,'match');
  $('mode').onclick=()=>{
    if(game.rules.seats>2 || game.rules.bots) return editMatch('sandbox','players');
    session.setCPU(!game.cpu);
    pauseOpponent();
    sfx.play('select');
  };

  // Options that would discard a live match need an explicit second tap.
  function confirmChange(id,title,description,action) {
    const trigger=$(id);
    trigger.onclick=()=>{
      if(game.phase==='over') return action();
      $('p-alert').textContent=title;
      $('p-description').textContent=description;
      $('p-ok').textContent=id==='reset'?'Restart match':'Start new match';
      $('p-ok').onclick=action;
      $('p-cancel').onclick=()=>pausePage('p-more',id);
      pausePage('p-ask','p-cancel');
    };
  }
  confirmChange('reset','Restart match?','Your score and progress will reset. You’ll replay the same match from round one.',restartMatch);
  confirmChange('newMap','New terrain?','This ends the current match and starts a fresh one on a different map.',()=>{
    if(game.rules.mode==='casual') return newMatch(newCasualSeed(),profiles.casual());
    newMatch(newSeed(),normalizeRules({...game.rules,battlefield:'',
      terrain:game.rules.terrain==='classic'?'random':game.rules.terrain}));
  });
  confirmChange('classic','Use classic terrain?','This ends the current match and starts a fresh one on the classic ridge.',()=>{
    const desert=game.rules.world==='desert';
    newMatch(desert?0:game.seed,desert && game.rules.mode==='casual'?profiles.casual():
      normalizeRules({...game.rules,mode:'sandbox',terrain:'classic',battlefield:''}));
  });

  function dismiss() {
    if(!$('p-ask').hidden) $('p-cancel').click();
    else if(!$('p-report').hidden) $('report-back').click();
    else if(!$('p-more').hidden) back();
    else if(!roundDone()) resume();
  }
  menu.oncancel=e=>{e.preventDefault();dismiss();};
  menu.onkeydown=e=>{
    if(e.key!=='Escape') return;
    e.stopPropagation();
    e.preventDefault();
    if(!e.repeat) dismiss();
  };
  menu.onclick=e=>{
    if(e.target!==menu) return;
    const b=menu.getBoundingClientRect();
    if(e.clientX<b.left || e.clientX>b.right || e.clientY<b.top || e.clientY>b.bottom) dismiss();
  };
}
