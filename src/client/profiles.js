// Local P1 preferences stay separate from the simulation, shared presets and
// replay files. A match keeps its owner when a different profile is selected.
const profiles=(()=>{
  const key='scorched-land.profiles.v1';
  const builds=[['chassis','Chassis',chassis],['gear','Gear',gear],['ability','Ability',abilities]];
  const owners=new WeakMap(), recorded=new WeakSet();
  const validName=name=>typeof name==='string' && name.trim()===name &&
    /^[\p{L}\p{N} _.-]{1,8}$/u.test(name);
  function fresh(name='',paint=0) {
    return {name,paint,chassis:0,gear:0,ability:0,preferred:false,
      stats:{matches:0,wins:0,shots:0,hits:0,damage:0,kills:0}};
  }

  let players=[fresh(seatNames[0])], active=players[0], saved=true;
  function load() {
    try {
      const data=JSON.parse(localStorage.getItem(key));
      if(!Array.isArray(data?.players) || !data.players.length || data.players.length>8) return;
      const rows=[];
      for(const row of data.players) {
        if(!validName(row?.name) || !Number.isInteger(row.paint) || !paints[row.paint]) return;
        const p=fresh(row.name,row.paint);
        p.preferred=row.preferred===true;
        for(const [key,,values] of builds) {
          if(!Number.isInteger(row[key]) || !values[row[key]]) return;
          p[key]=row[key];
        }
        for(const prop of Object.keys(p.stats)) {
          const n=row.stats?.[prop];
          if(Number.isSafeInteger(n) && n>=0) p.stats[prop]=n;
        }
        rows.push(p);
      }
      players=rows;
      active=Number.isInteger(data.active) && rows[data.active] || rows[0];
    } catch { saved=false; }
  }
  function persist() {
    try {
      localStorage.setItem(key,JSON.stringify({players,active:players.indexOf(active)}));
      saved=true;
    } catch { saved=false; }
    showActive();
  }
  function showActive() {
    const button=$('titleProfile');
    button.lastElementChild.textContent=active.name;
    button.style.setProperty('--paint',paints[active.paint]);
    button.setAttribute('aria-label','Player profiles · '+active.name);
    button.title='Player profiles · '+active.name;
  }

  function roster(players,rules) {
    // Keep an untouched guest's previous Garage choices when changing maps.
    if(!active.preferred) return players;
    const result=players.slice();
    const {name,paint,chassis,gear,ability}=active;
    result[0]={...players[0],name,paint,chassis,gear,ability:!rules.fuel && ability===1?0:ability};
    return result;
  }
  function bind(match,previous) {
    if(match.practice || match.daily || match.replaying) return;
    owners.set(match,previous?owners.get(previous):active);
  }
  function record(match) {
    const owner=owners.get(match);
    if(!owner || !players.includes(owner) || match.phase!=='over' || match.replaying ||
       match.practice || match.daily || recorded.has(match)) return;
    recorded.add(match);
    const totals=owner.stats, stats=match.stats[0];
    totals.matches++;
    if(match.score[match.tanks[0].team]>=match.rules.wins) totals.wins++;
    for(const k of ['shots','hits','damage','kills']) totals[k]+=stats[k];
    persist();
  }

  function open() {
    const dialog=document.createElement('dialog');
    dialog.id='profiles';
    dialog.className='book';
    dialog.setAttribute('aria-labelledby','profileHeading');
    dialog.innerHTML=`
      <header><h2 id="profileHeading">Player profiles</h2>
        <button data-close aria-label="Close profiles">×</button></header>
      <div class="profile-layout">
        <aside>
          <div class="profile-list" role="group" aria-label="Saved profiles"></div>
          <button data-new>+ New</button>
        </aside>
        <div class="profile-tank">
          <label>Name <input name="name" maxlength="8" autocomplete="off" spellcheck="false" placeholder="1–8 chars"></label>
          <canvas width="180" height="57" aria-label="Preferred tank"></canvas>
          <div class="profile-paint" role="group" aria-label="Paint">${paints.map((color,i)=>
            '<button data-paint="'+i+'" style="--paint:'+color+'" aria-label="'+paintNames[i]+' paint"></button>').join('')}</div>
        </div>
        <div class="profile-build">${builds.map(([key,label])=>`
          <div data-option="${key}">
            <button data-change="-1" aria-label="Previous ${label}">‹</button>
            <div><small>${label}</small><strong></strong><p></p></div>
            <button data-change="1" aria-label="Next ${label}">›</button>
          </div>`).join('')}</div>
      </div>
      <dl aria-label="Lifetime statistics"></dl>
      <footer>
        <button data-remove>Delete</button>
        <span role="status"></span>
        <button data-save class="sun">Save &amp; use</button>
      </footer>`;
    main.append(dialog);
    const find=selector=>dialog.querySelector(selector);
    const name=find('input'),status=find('[role=status]'),remove=find('[data-remove]');
    const add=find('[data-new]'),list=find('.profile-list');
    let selected,draft,confirming;

    function resetPrompt() {
      confirming=false;
      remove.textContent='Delete';
      status.textContent=saved?'Player 1 · Saved on this device':'Storage unavailable · This tab only';
      name.removeAttribute('aria-invalid');
    }
    function preview() {
      drawGarageTank(find('canvas'),draft,CASUAL);
      for(const button of dialog.querySelectorAll('[data-paint]')) {
        button.setAttribute('aria-pressed',+button.dataset.paint===draft.paint);
      }
      for(const [key,,options] of builds) {
        const row=find('[data-option="'+key+'"]'),value=options[draft[key]];
        row.querySelector('strong').textContent=value.name;
        row.querySelector('p').textContent=key==='chassis'?value.health+' HP · '+value.fuel+' fuel':value.hint;
      }
    }
    function select(player) {
      selected=player;
      draft=player?{...player}:fresh('',players.length);
      name.value=draft.name;
      remove.hidden=!player;
      add.disabled=players.length>=8;
      add.setAttribute('aria-pressed',!player);
      list.replaceChildren();
      for(const [index,p] of players.entries()) {
        const b=document.createElement('button');
        b.dataset.profile=index;
        b.textContent=p.name;
        b.style.setProperty('--paint',paints[p.paint]);
        b.setAttribute('aria-pressed',p===player);
        list.append(b);
      }
      if(dialog.open) list.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});
      const dl=find('dl'),s=draft.stats;
      dl.replaceChildren();
      const accuracy=s.shots?Math.round(s.hits/s.shots*100)+'%':'—';
      for(const [label,value] of [['Matches',s.matches],['Wins',s.wins],['Shots',s.shots],
        ['Hit rate',accuracy],['Damage',s.damage],['KOs',s.kills]]) {
        const group=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');
        dt.textContent=label;
        dd.textContent=value;
        group.append(dt,dd);
        dl.append(group);
      }
      resetPrompt();
      preview();
    }
    function commit() {
      draft.name=name.value.trim();
      const duplicate=players.some(p=>p!==selected && p.name.toUpperCase()===draft.name.toUpperCase());
      if(!validName(draft.name) || duplicate) {
        status.textContent=duplicate?'Name already in use':'Use 1–8 letters, numbers, spaces, . - or _';
        name.setAttribute('aria-invalid','true');
        name.focus();
        return;
      }
      draft.preferred=true;
      if(selected) Object.assign(selected,draft);
      else players.push(draft);
      active=selected||draft;
      persist();
      dialog.close();
      if(!saved) notify('Profile saved for this tab only');
    }
    function discard() {
      if(!confirming) {
        confirming=true;
        status.textContent='Delete '+selected.name+' and all their stats?';
        remove.textContent='Confirm delete';
        return;
      }
      players.splice(players.indexOf(selected),1);
      if(!players.length) players.push(fresh(seatNames[0]));
      if(selected===active) active=players[0];
      persist();
      select(active);
    }
    dialog.onclose=()=>dialog.remove();
    name.oninput=resetPrompt;
    dialog.onkeydown=e=>{
      e.stopPropagation();
      if(e.key==='Enter' && e.target===name && !e.isComposing) commit();
    };
    dialog.onclick=e=>{
      const b=e.target.closest('button');
      if(!b) return;
      sfx.play('select');
      const d=b.dataset;
      if('close' in d) return dialog.close();
      if('remove' in d) return discard();
      resetPrompt();
      if('save' in d) return commit();
      if('new' in d) {select(null);name.focus();return;}
      if('profile' in d) {
        select(players[d.profile]);
        list.children[d.profile].focus();
        return;
      }
      if('paint' in d) draft.paint=+d.paint;
      if(d.change) {
        const key=b.parentElement.dataset.option;
        const count=builds.find(([k])=>k===key)[2].length;
        draft[key]=(draft[key]+Number(d.change)+count)%count;
      }
      preview();
    };
    select(active);
    dialog.showModal();
    list.querySelector('[aria-pressed=true]').scrollIntoView({block:'nearest',inline:'nearest'});
  }
  function init() {
    const button=document.createElement('button');
    button.id='titleProfile';
    button.setAttribute('aria-haspopup','dialog');
    button.innerHTML=`<svg aria-hidden="true" viewBox="0 0 16 16" fill="currentColor">
      <path d="M5 0h6v1h1v1h1v6h-2v2H5V8H3V2h1V1h1zM4 11h8v1h2v1h1v3H1v-3h1v-1h2z"/>
      <path fill="#21192c" d="M6 4h7v3H6z"/><path fill="#fff1bd" d="M7 4h3v1H7z"/></svg><span></span>`;
    $('title').append(button);
    button.onclick=open;
    load();
    showActive();
  }
  return {init,roster,bind,record,current:()=>active};
})();
