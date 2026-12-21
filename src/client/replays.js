// Timeline positions are simulation ticks, excluding menus and shopping time.
// Input order at a shared tick matters (e.g. select a shell, then press Fire).
// Store the small command log. Only the open viewer retains seek checkpoints.
function createPlayback(log) {
  const {events,duration}=log;
  if(log.version!==RECORDING_VERSION || !Number.isSafeInteger(duration) || duration<0 || !Array.isArray(events))
    throw Error('Unsupported recording');
  let position=0,cursor=0;
  const points=[];
  game={cpu:log.cpu,revision:log.revision};
  resetGame(log.seed,log.players,log.daily,log.rules);
  function commands() {
    while(cursor<events.length && events[cursor].tick===position) {
      const {seat,action}=events[cursor++];
      if(action.type==='round' && game.phase==='round') nextRound(action.players);
      else if(action.type==='opponent') switchOpponent(action.cpu);
      else if(action.type==='difficulty') switchDifficulty(action.difficulty);
      else if(!applyInput(seat,action)) throw Error('Invalid event at tick '+position);
    }
    if(position===duration && cursor!==events.length) throw Error('Recording is incomplete');
  }
  commands();
  function checkpoint() {
    if(position%interval || points.some(point=>point.tick===position)) return;
    points.push({tick:position,cursor,state:structuredClone(game)});
  }
  // At most 64 snapshots, even for an untimed match.
  const interval=Math.max(10*TICK_RATE,Math.ceil(duration/63));
  checkpoint();
  return {
    duration,
    get position(){return position;},
    move(target,seek=false) {
      if(seek) {
        const point=points.findLast(p=>p.tick<=target);
        if(target<position || point.tick>position) {
          game=structuredClone(point.state);
          Object.freeze(game.rules);
          lastShot=null;
          position=point.tick;
          cursor=point.cursor;
        }
      }
      // Split long seeks over frames so the viewer stays responsive.
      const limit=Math.min(duration,target,position+8*TICK_RATE);
      while(position<limit) {
        if(game.phase==='round' || game.phase==='over') throw Error('Recording diverged at tick '+position);
        tick();
        position++;
        commands();
        if(!seek) fx.update(STEP);
        checkpoint();
      }
    }
  };
}

const matchReplays=(()=>{
  // Keep the old archive intact. Its commands depend on earlier bot and fluid physics.
  const storageKey='scorched-land.replays.'+RECORDING_VERSION;
  const speeds=[.5,1,2,4];
  let saved=[],volatile=false,live,player,book,bar,slider,playing,speed,previous,fraction,target;
  const format=ticks=>{
    const seconds=Math.floor(ticks/TICK_RATE);
    return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
  };

  function save(log,state) {
    saved.unshift({...log,score:state.score.slice(),result:state.result,date:Date.now()});
    saved.length=Math.min(5,saved.length);
    try {
      localStorage.setItem(storageKey,JSON.stringify(saved));
      volatile=false;
    } catch { volatile=true; }
  }
  function browse() {
    const list=$('replayList');
    list.replaceChildren();
    function entry(log,label,detail) {
      const button=document.createElement('button');
      const name=document.createElement('strong'),meta=document.createElement('small'),length=document.createElement('span');
      name.textContent=label;
      meta.textContent=detail;
      length.textContent=format(log.duration);
      button.append(name,meta,length);
      button.onclick=()=>watch(log);
      list.append(button);
    }
    const current=session.recording;
    if(titleCanResume && current?.duration) entry(current,'Current match',game.map.name+' · Round '+game.round);
    for(const log of saved) {
      const date=new Date(log.date).toLocaleDateString(undefined,{month:'short',day:'numeric'});
      entry(log,log.result+'  '+log.score.join('–'),date+' · '+objectiveNames[log.rules.objective]+' · #'+log.seed);
    }
    book.querySelector('p').textContent=volatile?'Storage unavailable. New replays last until you close this page.':
      saved.length?'Your last five finished matches are saved on this device.':
        'Finish a match to save it here. You can also watch a live match from Pause → Stats.';
    if(!book.open) book.showModal();
  }
  function update() {
    const time=target??player.position;
    const text=(id,value)=>{
      const el=$(id);
      if(el.textContent!==value) el.textContent=value;
    };
    slider.value=time;
    slider.style.setProperty('--played',(100*time/player.duration)+'%');
    slider.setAttribute('aria-valuetext',format(time)+' of '+format(player.duration));
    text('replayRound',target!=null?'Seeking…':game.phase==='over'?game.result:'Round '+game.round+' · '+current().name);
    text('replayTime',format(time)+' / '+format(player.duration));
    text('replayPlay',playing?'Pause':time===player.duration?'Restart':'Play');
    text('replaySpeed',speeds[speed]+'×');
  }
  function watch(log) {
    live={game,lastShot,liveMatch,titleOpen,title:document.title};
    book.close();
    menu.close();
    closeTools();
    titleOpen=false;
    $('title').hidden=$('hud').hidden=true;
    main.classList.remove('at-title');
    main.classList.add('watching');
    bar.hidden=false;
    document.title='Scorched Land · Replay';
    playing=true;
    speed=1;
    target=null;
    previous=performance.now();
    fraction=0;
    slider.max=log.duration;
    try {
      player=createPlayback(log);
      shotCamera.reset();
      update();
      render();
      $('replayPlay').focus({preventScroll:true});
    } catch(error) {exit(error);}
  }
  function exit(error=false) {
    if(error) console.warn('Replay stopped',error);
    const fromTitle=live.titleOpen;
    ({game,lastShot,liveMatch}=live);
    document.title=live.title;
    live=player=null;
    bar.hidden=true;
    main.classList.remove('watching');
    emit('clear');
    shotCamera.reset();
    if(fromTitle) {
      titleMenu(titleCanResume);
      browse();
      if(error) book.querySelector('p').textContent='This recording could not be played.';
    } else {
      $('hud').hidden=false;
      render();
      showMenu();
      showStatistics();
      if(error) $('watchMatch').textContent='Replay unavailable';
    }
  }
  function seek(tick) {
    target=clamp(tick,0,player.duration);
    fraction=0;
    emit('clear');
    update();
  }
  function toggle() {
    if(!playing && (target??player.position)===player.duration) seek(0);
    playing=!playing;
    previous=performance.now();
    update();
  }
  function frame(now) {
    const delta=clamp((now-previous)/1000,0,.25);
    previous=now;
    if(!playing && target==null) return;
    const output=emit;
    try {
      if(target!=null) {
        emit=()=>{};
        player.move(target,true);
        if(player.position===target) {
          target=null;
          shotCamera.reset();
        }
      } else {
        fraction+=delta*speeds[speed]*TICK_RATE;
        const ticks=Math.floor(fraction);
        fraction-=ticks;
        if(!ticks) return;
        player.move(player.position+ticks);
      }
      if(player.position===player.duration) playing=false;
      update();
      render();
    } catch(error) {
      emit=output;
      exit(error);
    } finally {emit=output;}
  }
  function key(e) {
    if(e.key==='Escape') exit();
    else if(e.key===' ') {if(!e.repeat) toggle();}
    else if(e.key==='ArrowLeft' || e.key==='ArrowRight') seek((target??player.position)+(e.key==='ArrowLeft'?-5:5)*TICK_RATE);
    else return;
    e.preventDefault();
  }
  function init() {
    book=$('replayBook');
    bar=$('replayBar');
    slider=$('replaySeek');
    try {
      const entries=JSON.parse(localStorage.getItem(storageKey));
      if(Array.isArray(entries)) saved=entries.filter(item=>item?.version===RECORDING_VERSION && item.rules &&
        Array.isArray(item.score) && Array.isArray(item.events) && Number.isSafeInteger(item.duration)).slice(0,5);
    } catch {}
    $('titleReplays').onclick=browse;
    book.querySelector('button').onclick=()=>book.close();
    book.onkeydown=e=>e.stopPropagation();
    $('watchMatch').onclick=()=>watch(session.recording);
    $('replayExit').onclick=()=>exit();
    $('replayPlay').onclick=toggle;
    $('replayBack').onclick=()=>seek((target??player.position)-5*TICK_RATE);
    $('replayForward').onclick=()=>seek((target??player.position)+5*TICK_RATE);
    $('replaySpeed').onclick=()=>{speed=(speed+1)%speeds.length;update();};
    slider.oninput=()=>seek(+slider.value);
  }
  return {init,save,key,frame,get active(){return !!live;}};
})();
