// The editor keeps its own terrain and undo history. Only Play replaces
// the running match. Saved maps and clipboard exports use the room codec.
function openEditor(onPlay,onBack) {
  const localKey='scorched-land.field.v1';
  const top=144, bottom=828;
  const toolList=[
    ['draw','Draw','Drag to trace a ridge. Tank pads stay level.'],
    ['dig','Carve','Drag across the surface to cut a crater or channel.'],
    ['smooth','Smooth','Drag over sharp ledges to soften them.'],
    ['erase','Erase','Remove a hazard or restore the original ridge.'],
    ['water','Water','Place a water basin. Break a bank to flood the ground below.'],
    ['lava','Lava','Place a lava basin. Water will quench it.'],
    ['gas','Gas','Bury a gas pocket just under the surface.'],
    ['tree','Grove','Plant a grove that can fuel a spreading fire.'],
    ['tower','Tower','Build a tower. A hit can bring it down.']
  ];
  const dialog=document.createElement('dialog');
  dialog.id='editor';
  dialog.setAttribute('aria-labelledby','field-title');
  dialog.innerHTML=`
    <header>
      <h2 id="field-title">Map editor</h2>
      <select aria-label="World" data-world>${Object.entries(WORLD_NAMES).map(([v,name])=>
        '<option value="'+v+'">'+name+'</option>').join('')}</select>
      <label class="field-size"><span>Width</span>
        <select data-size name="mapSize" aria-label="Map width">${Object.entries(mapSizes).map(([size,w])=>
          '<option value="'+size+'" title="'+w+' px">'+size+'</option>').join('')}</select>
      </label>
      <button data-new title="Generate a fresh ridge">New ridge</button>
      <button data-undo title="Undo the last stroke">Undo</button>
      <button data-redo title="Restore a stroke">Redo</button>
    </header>
    <div class="field-work">
      <aside aria-label="Brushes">${toolList.map(([key,label],i)=>
        (i===0?'<h3>Terrain</h3>':i===4?'<h3>Hazards</h3>':'')+
        '<button aria-pressed="false" data-tool="'+key+'"><canvas aria-hidden="true" width="42" height="42"></canvas>'+label+'</button>').join('')}</aside>
      <section>
        <div class="field-view">
          <canvas data-ridge tabindex="0" aria-label="Draw terrain or stamp hazards. Use the arrow keys to move and Space to paint." width="${W}" height="${bottom-top}"></canvas>
        </div>
        <div class="field-brush">
          <label>Brush <input aria-label="Brush size" type="range" min="4" max="30" value="12"></label>
          <span role="status" aria-live="polite"></span>
          <label class="field-slide" hidden>Pan <input aria-label="Pan across map" type="range" min="0" step="${CELL}" data-pan></label>
          <button data-zoom hidden>Zoom</button>
        </div>
      </section>
    </div>
    <footer>
      <button data-back>Back</button>
      <button data-save>Save</button>
      <button data-load>Load</button>
      <button data-share>Share / Import</button>
      <button data-play>Play map</button>
    </footer>
    <dialog aria-labelledby="share-title" class="field-share">
      <h2 id="share-title">Share map</h2>
      <p>Copy your map or paste a code below. Maps include the world, width, terrain and hazards. Players and match rules stay local.</p>
      <textarea data-code spellcheck="false" autocorrect="off" autocapitalize="off" maxlength="${fieldCodeLimit}" aria-label="Map code"></textarea>
      <p role="status"></p>
      <footer><button data-close>Back</button><button data-copy>Copy</button><button data-import>Import map</button></footer>
    </dialog>`;
  document.body.append(dialog);
  const choices=createChoices(dialog);
  const el=q=>dialog.querySelector(q);
  const canvas=el('[data-ridge]'), share=el('.field-share'), box=el('[data-code]');
  const status=el('.field-brush span'), slider=el('input'), world=el('[data-world]'), size=el('[data-size]');
  const zoom=el('[data-zoom]'), pan=el('[data-pan]'), g=canvas.getContext('2d');
  const undo=[], redo=[];
  const settings=game.rules;
  const players=profiles.roster(game.players,settings);
  let tool='draw', cursor=null, finger=null, dragStart=null, previous=null, frame, hoverFrame;
  let pads, markers, picture, zoomed=false, resizeBase;
  function fresh(world,seed,mapSize) {
    const {ridge}=makeMap(seed,{world,mapSize});
    return {world,seed,mapSize,stamps:[],ridge:ridge.map(y=>clamp(y,fieldMinY,fieldMaxY))};
  }
  let field=decodeBattlefield(settings.battlefield)||fresh(settings.world,game.seed||newSeed(),settings.mapSize);
  let base=fresh(field.world,field.seed,field.mapSize).ridge;
  const width=()=>mapSizes[field.mapSize];
  const fixedBell=x=>{
    if(field.world!=='bell') return false;
    const {left,right}=bellBounds(width());
    return x>=left && x<=right;
  };
  const encoded=()=>encodeBattlefield(field);
  const stamp=()=>stampKinds.includes(tool);
  const hint=(name=field.world)=>tool==='tower' && name==='pinball' && settings.worldEffects?
    'A tower replaces any bumper beneath it. Erase the tower to restore the bumper.':
    toolList.find(([id])=>id===tool)[2];
  const say=message=>{if(status.textContent!==message) status.textContent=message;};
  const radius=()=>Number(slider.value);
  const validMark=x=>canStampField(field.world,field.stamps,pads,tool,x,width());
  function stampHint(x) {
    if(field.stamps.length>=24) return 'All 24 hazards placed. Erase one to make room.';
    if(canStampField(field.world,[],[],tool,x,width())) return 'Move farther from tanks and other hazards.';
    if(Math.min(x,width()-x)<68) return 'Move farther from the edge of the map.';
    if(field.world==='forge') return 'Keep the space under the hammer clear.';
    if(field.world==='ocean') return 'Place towers clear of the vents.';
    if(field.world==='bell') return 'Place hazards on either side of the bell.';
    return 'Leave room around the central landmark.';
  }

  function rulesForMap() {
    // Preserve the host's sandbox settings. When changing worlds, use that
    // world's physical defaults so the Moon starts with its low gravity.
    const defaults=field.world===settings.world?{}:WORLD_DEFAULTS[field.world];
    return {...settings,...defaults,mode:'sandbox',world:field.world,mapSize:field.mapSize,terrain:'random',battlefield:encoded()};
  }

  // Keep the entire field visible by default. Zoom shows a standard-width
  // window on larger maps, with a separate slider so touch strokes can draw.
  function setView() {
    zoom.hidden=width()<=W;
    zoom.textContent=zoomed?'Fit':'Zoom';
    zoom.setAttribute('aria-pressed',zoomed);
    pan.parentElement.hidden=!zoomed;
    canvas.style.width=100*width()/(zoomed?W:Math.max(width(),W))+'%';
    canvas.style.left=zoomed?(-100*Number(pan.value)/W)+'%':'';
  }
  pan.oninput=setView;
  zoom.onclick=()=>{
    zoomed=!zoomed;
    cursor=null;
    setView();
    overlay();
  };

  // Use the real terrain, hazard and spawn code for preview. Keep the
  // match and its cached underground art untouched even if painting fails.
  function paintField() {
    if(frame) cancelAnimationFrame(frame);
    frame=null;
    const live=game;
    try {
      const r=rulesForMap(), map=makeMap(field.seed,r);
      if(picture?.canvas.width!==map.width) {
        canvas.width=map.width;
        picture=fieldPreview(map.width);
        zoomed=false;
        pan.max=Math.max(0,map.width-W);
        pan.value=Number(pan.max)/2;
        setView();
      }
      game={map,seed:field.seed,rules:{...r,weather:'off'},land:map.ridge.slice(),time:0,turn:0,round:1,
        active:0,phase:'aim',scars:[],score:live.score.slice(),tanks:players.map((p,i)=>({
          seat:i,color:paints[p.paint],health:1,x:spawnX(map,i),dir:i%2?-1:1,
          chassis:p.chassis,angle:i%2?33:56
        }))};
      prepareBattlefield(field);
      pads=game.tanks;
      initObjective();
      // Draw the same starting wind and fold direction as the first turn.
      updateWind();
      initEnvironment();
      picture.paint();
      markers=field.stamps.map(({x,kind})=>{
        const blocked=!canStampField(field.world,[],pads,kind,x,map.width);
        const y=kind==='tree'?Math.min(ground(x-40),ground(x),ground(x+40)):ground(x);
        return {x,y,kind,blocked};
      });
    } finally { game=live; }
    overlay();
  }

  const centerCursor=()=>({x:CELL*Math.round((zoomed?Number(pan.value)+W/2:width()/2)/CELL),y:520});
  function overlay() {
    g.drawImage(picture.canvas,0,-top);
    g.save();
    g.translate(0,-top);
    // A downward tick makes a placed stamp easy to erase, even if buried.
    for(const {x,y,kind,blocked} of markers) {
      const anchor=y-(blocked?147:kind==='tree'?104:kind==='tower'?69:60);
      for(const outline of [true,false]) for(let j=0;j<4;j++) {
        const d=outline?3:0;
        g.fillStyle=outline?'#160f23':blocked?'#ff634c':'#ffdc57';
        g.fillRect(x-14+4*j-d,anchor+4*j-d,28-8*j+2*d,4+2*d);
      }
    }
    // Show where Space will paint as soon as the keyboard reaches the map.
    const point=cursor || (canvas.matches(':focus-visible') && centerCursor());
    if(point) {
      const {x,y}=point, ok=!stamp()||validMark(x);
      const size=stamp()?20:radius()*CELL;
      g.strokeStyle='#160e23';g.lineWidth=7;
      g.beginPath();g.arc(x,y,size,0,Math.PI*2);g.stroke();
      g.lineWidth=4;g.strokeStyle=ok?'#fff5b8':'#ff6551';g.stroke();
      g.fillStyle=g.strokeStyle;
      g.fillRect(x-9,y-2,18,4);g.fillRect(x-2,y-9,4,18);
    }
    g.restore();
  }

  function requestPaint() {
    if(!frame) frame=requestAnimationFrame(paintField);
  }
  // A hover copies the entire map canvas. Only the last cursor position in
  // each frame is visible, and a pending terrain paint already includes it.
  function requestOverlay() {
    if(!frame && !hoverFrame) hoverFrame=requestAnimationFrame(()=>{
      hoverFrame=null;
      if(!frame) overlay();
    });
  }
  function sync() {
    world.value=field.world;
    size.value=field.mapSize;
    size.title=width()+' pixels wide';
    choices.sync();
    slider.disabled=stamp();
    el('[data-undo]').disabled=!undo.length;
    el('[data-redo]').disabled=!redo.length;
    for(const b of dialog.querySelectorAll('[data-tool]')) b.setAttribute('aria-pressed',b.dataset.tool===tool);
  }
  function remember(before) {
    if(before===encoded()) return;
    if(undo.length===60) undo.shift();
    undo.push(before);
    redo.length=0;
    sync();
  }
  function replace(next,message) {
    field=next;
    resizeBase=null;
    base=fresh(field.world,field.seed,field.mapSize).ridge;
    cursor=null;
    sync();
    paintField();
    initialHint(message);
  }
  function initialHint(message) {
    if(!message) message=Object.hasOwn(featureWorlds,field.world)?worldTip(rulesForMap()):hint();
    say(markers.some(m=>m.blocked)?'Red markers are off to make room for tanks. Erase or reduce the player count.':message);
  }
  function restore(from,to) {
    if(!from.length) return;
    to.push(encoded());
    const restored=decodeBattlefield(from.pop());
    replace(restored,hint(restored.world));
  }
  function use(next,message) {
    const before=encoded();
    replace(next,message);
    remember(before);
  }
  function dab(x,y) {
    const i=x/CELL, range=radius();
    if(tool==='erase') {
      const count=field.stamps.length;
      field.stamps=field.stamps.filter(s=>Math.abs(s.x-x)>Math.max(52,range*CELL));
      if(count!==field.stamps.length) return;
    }
    const ridge=field.ridge;
    const sample=tool==='smooth'?ridge.slice():ridge;
    for(let j=Math.max(0,i-range);j<=Math.min(ridge.length-1,i+range);j++) {
      if(fixedBell(j*CELL)) continue;
      const weight=1-((j-i)/(range+1))**2;
      let target=y;
      if(tool==='erase') target=base[j];
      if(tool==='dig') target=ridge[j]+Math.max(12,range*2);
      if(tool==='smooth') {
        const slice=sample.slice(Math.max(0,j-range),j+range+1);
        target=slice.reduce((n,h)=>n+h,0)/slice.length;
      }
      const result=ridge[j]+weight*(target-ridge[j]);
      ridge[j]=clamp(CELL*Math.round(result/CELL),fieldMinY,fieldMaxY);
    }
  }
  function paint(point) {
    const {x,y}=point;
    if(stamp()) {
      if(!validMark(x)) return say(stampHint(x));
      field.stamps.push({kind:tool,x});
      say(hint());
    } else {
      const start=previous||point;
      const count=Math.max(1,Math.ceil(Math.abs(x-start.x)/Math.max(CELL,radius()*2)));
      for(let i=1;i<=count;i++) {
        const at=CELL*Math.round((start.x+(x-start.x)*i/count)/CELL);
        dab(at,start.y+(y-start.y)*i/count);
      }
      previous=point;
      say(fixedBell(x)?'The bronze bell is fixed. Paint the roofs on either side.':hint());
    }
    resizeBase=null;
    requestPaint();
  }
  function locationOf(e,rect=canvas.getBoundingClientRect()) {
    // Rotation can report the old finger coordinates on the resized canvas.
    // Finish the stroke where it was instead of drawing a line between views.
    const start=dragStart?.rect;
    if(start && (start.left!==rect.left || start.top!==rect.top ||
      start.width!==rect.width || start.height!==rect.height)) return null;
    // Pointer capture continues over the toolbars. Keep the brush center
    // inside the visible columns, even when the canvas extends beyond them.
    const left=zoomed?Number(pan.value):0, right=zoomed?left+W:width();
    const x=CELL*Math.round((e.clientX-rect.left)/rect.width*width()/CELL);
    return {x:clamp(x,left,right-CELL),y:clamp(top+Math.round((e.clientY-rect.top)/rect.height*(bottom-top)),top,bottom)};
  }
  canvas.onpointerdown=e=>{
    if(finger!==null || e.button!==0) return;
    finger=e.pointerId;
    canvas.setPointerCapture(finger);
    dragStart={before:encoded(),rect:canvas.getBoundingClientRect()};
    previous=null;
    cursor=locationOf(e,dragStart.rect);
    paint(cursor);
  };
  function dragTo(point) {
    if(point && (point.x!==previous.x || point.y!==previous.y)) paint(point);
  }
  function finishStroke() {
    remember(dragStart.before);
    finger=previous=dragStart=cursor=null;
    if(!frame) overlay();
  }
  canvas.onpointermove=e=>{
    if(finger!==null && finger!==e.pointerId) return;
    cursor=locationOf(e);
    if(!cursor) return finishStroke();
    if(finger!==null && !stamp()) dragTo(cursor);
    else requestOverlay();
  };
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
    if(finger!==e.pointerId) return;
    // A quick stroke can end beyond the last pointermove. Never extend a
    // cancelled stroke or place a second stamp on release.
    if(e.type==='pointerup' && !stamp()) dragTo(locationOf(e));
    finishStroke();
  };
  canvas.onfocus=overlay;
  canvas.onblur=canvas.onpointerleave=()=>{if(finger===null){cursor=null;overlay();}};
  canvas.addEventListener('touchstart',e=>e.preventDefault(),{passive:false});
  canvas.oncontextmenu=e=>e.preventDefault();
  slider.oninput=()=>say('Brush width · '+(2*radius()*CELL)+' px');
  slider.onchange=()=>say(hint());
  world.onchange=()=>use(fresh(world.value,field.seed,field.mapSize),
    Object.hasOwn(featureWorlds,world.value)?undefined:'New world. Undo to restore your previous map.');
  size.onchange=()=>{
    // Avoid losing ridge details when browsing widths before the next edit.
    const original=resizeBase||field;
    const next=resizeBattlefield(original,size.value);
    if(!next) {
      size.value=field.mapSize;
      return say('Too many hazards to fit. Erase some before shrinking.');
    }
    use(next,'Resized to '+mapSizes[next.mapSize]+' px. Undo to restore the previous width.');
    resizeBase=original;
  };
  function close(play) {
    if(frame) cancelAnimationFrame(frame);
    if(hoverFrame) cancelAnimationFrame(hoverFrame);
    dialog.close();
    dialog.remove();
    if(play) onPlay(field.seed,normalizeRules(rulesForMap()),game.cpu);
    else onBack();
  }
  dialog.oncancel=e=>{e.preventDefault();close(false);};
  dialog.onkeydown=e=>{
    e.stopPropagation();
    if(share.open || finger!==null) return;
    if((e.metaKey||e.ctrlKey) && e.key.toLowerCase()==='z') {
      e.preventDefault();
      if(e.shiftKey) restore(redo,undo); else restore(undo,redo);
    } else if(e.target===canvas && (e.key.startsWith('Arrow') || e.key===' ')) {
      e.preventDefault();
      if(!cursor) cursor=centerCursor();
      const step=e.shiftKey?40:CELL;
      if(e.key==='ArrowLeft') cursor.x=Math.max(0,cursor.x-step);
      if(e.key==='ArrowRight') cursor.x=Math.min(width()-CELL,cursor.x+step);
      if(zoomed) {
        pan.value=clamp(Number(pan.value),cursor.x-W+64,cursor.x-64);
        setView();
      }
      if(e.key==='ArrowUp') cursor.y=Math.max(top,cursor.y-step);
      if(e.key==='ArrowDown') cursor.y=Math.min(bottom,cursor.y+step);
      if(e.key===' ') {
        const before=encoded();
        previous=null;
        paint(cursor);
        remember(before);
      }
      overlay();
    }
  };
  share.oncancel=e=>{e.stopPropagation();e.preventDefault();share.close();};
  const feedback=message=>{share.querySelector('[role=status]').textContent=message;};
  function selectCode() {
    box.select();
    box.scrollTop=0; // Keep the map version, world and seed in view.
  }
  dialog.onclick=async e=>{
    const button=e.target.closest('button');
    if(!button || finger!==null) return;
    const d=button.dataset;
    sfx.play('select');
    if(d.tool) {tool=d.tool;cursor=null;sync();say(hint());overlay();}
    if('new' in d) use(fresh(field.world,newSeed(),field.mapSize),'New ridge. Undo to restore your previous map.');
    if('undo' in d) restore(undo,redo);
    if('redo' in d) restore(redo,undo);
    if('save' in d || 'load' in d) {
      try {
        if('save' in d) {
          localStorage.setItem(localKey,encoded());
          say('Map saved on this device.');
        } else {
          const stored=decodeBattlefield(localStorage.getItem(localKey));
          if(stored) use(stored,'Saved map loaded. Undo to restore your last edit.');
          else say('Save a map here first, or import a shared map.');
        }
      } catch {say('Storage unavailable. Use Share / Import to keep this map.');}
    }
    if('share' in d) {
      box.value=encoded();
      feedback('Paste a code to replace this map. You can undo an import.');
      share.showModal();
      selectCode();
    }
    if('copy' in d) {
      box.value=encoded();
      selectCode();
      try {await navigator.clipboard.writeText(box.value);feedback('Map code copied.');}
      catch {feedback('Code selected. Use your device’s Copy command.');}
    }
    if('close' in d) share.close();
    if('import' in d) {
      const incoming=decodeBattlefield(box.value.trim());
      if(!incoming) return feedback('Invalid map. Paste a complete SL1 or SL2 code.');
      use(incoming,'Map imported. Undo to restore your last edit.');
      share.close();
    }
    if('back' in d) close(false);
    if('play' in d) close(true);
  };
  drawBrushIcons(dialog);
  sync();
  dialog.showModal();
  paintField();
  initialHint();
}

// Small pixel glyphs at a fixed grid resolution, like the in-game Arsenal.
function drawBrushIcons(dialog) {
  const tiles={
    draw:['#f8ae43','   +   /  +#*  /  #**  / #**** / #***** /#******/*******'],
    dig:['#d58c60','*  +  */* #+# */*  #  */*####* / *  *  / ****** /  ****'],
    smooth:['#9debcb','   ++   /  +  +  /++    ++/        /  ****  / **  ** /**    **'],
    erase:['#f493a3','    ## /   #**#/  #****/ #**** /#++** /#+++  / ## ++//'],
    gas:['#fe9725','  **** / *+###*/ *#  #*/** ++ **/*#   +#*/* #### */ ******'],
    tree:['#9bda42','   +   /  +#*  / ###** /  ***  / #**** /******* /   #   /   #'],
    tower:['#cdbeea','  ####  / +****+ /  *++* /  *  * /  *##* /  *  * / *    * /+******+']
  };
  for(const canvas of dialog.querySelectorAll('aside canvas')) {
    const key=canvas.parentElement.dataset.tool, icon=canvas.getContext('2d');
    if(key==='water'||key==='lava') {
      drawWeaponIcon(icon,key==='water'?12:11,0,0,42);
      continue;
    }
    const [color,tile]=tiles[key];
    const rows=tile.split('/');
    for(const border of [true,false]) rows.forEach((row,j)=>{
      for(let i=0;i<row.length;i++) if(row[i]!==' ') {
        const d=border?3:0;
        icon.fillStyle=border?'#191528':row[i]==='+'?'#fffbd1':row[i]==='#'?'#ffcd70':color;
        icon.fillRect(6+4*i-d,6+4*j-d,4+2*d,4+2*d);
      }
    });
  }
}
