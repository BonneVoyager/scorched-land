const assert=require('node:assert/strict');
const vm=require('node:vm');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const {chromium}=require('playwright');
const source=require('../src/simulation/source.cjs');

const sizes={compact:1256,standard:1672,wide:2092,massive:3344};
vm.runInNewContext(source+`
game.cpu=false;
const {mapSize:oldSize,...legacy}=normalizeRules({world:'moon'});
assert.equal(normalizeRules(legacy).mapSize,'standard');
assert.equal(normalizeRules({mapSize:'standard'}).mode,'sandbox');
assert.throws(()=>normalizeRules({mode:'casual',mapSize:'wide'}),/fixed/);
for(const value of [13,1672,'large',null,[]]) assert.throws(()=>normalizeRules({mapSize:value}),/mapSize/);
for(const [mapSize,width] of Object.entries(sizes)) {
  resetGame(123,undefined,'',{mapSize,objective:'hill',weather:'storm',reactions:true});
  assert.equal(game.objective.x,width/2);
  assert(game.environment.forecast.x<width);
  assert(game.environment.towers.every(t=>t.x<width));
  const t=game.tanks[1];
  assert(freeTrack(t,width-54));
  assert(!freeTrack(t,width-53));
  const shell=x=>({x,y:200,vx:100,age:1});
  assert.equal(shotBoundary(shell(width-1)),undefined);
  assert.equal(shotBoundary(shell(width)),'exit');
  for(const walls of ['solid','bounce','wrap']) {
    game.rules=normalizeRules({...game.rules,walls});
    const p=shell(width+9);
    assert.equal(shotBoundary(p),walls==='solid'?'impact':undefined);
    assert.equal(p.x,walls==='solid'?width-1:walls==='bounce'?width-9:9);
    assert.equal(p.vx,walls==='bounce'?-85:100);
    if(walls==='wrap') {
      const left=shell(-17);
      shotBoundary(left);
      assert.equal(left.x,width-17);
    }
  }
  game.land.fill(600,game.land.length-64);
  blink({owner:1,x:width+60},{});
  assert.equal(t.x,width-54);
  const x=width-96, y=ground(x);
  explode(x,y,70,0);
  assert(ground(x)>y);
  game.phase='round';
  nextRound(game.players);
  assert.equal(fieldWidth(),width);
}
`,{assert,structuredClone,sizes});

async function run(){
  const {createRoom}=await import('../src/server/rooms.mjs');
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});
  try {
    const page=await browser.newPage({offline:true,viewport:{width:1254,height:706},hasTouch:true});
    page.setDefaultTimeout(4000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.clock.install({time:new Date(10000)});
    await page.clock.pauseAt(new Date(15000));
    const url=pathToFileURL(path.resolve(__dirname,'../dist/Scorched-Land.html')).href;
    const frame=()=>page.clock.runFor(48);
    const get=code=>page.evaluate(code);
    const tap=id=>page.locator(id).tap();
    const key=k=>page.keyboard.press(k);
    const setup=async()=>{
      await tap('#maps');
      await tap('#p-match');
      await tap('#matchSetup');
    };
    for(const [size,width] of Object.entries(sizes)) {
      await page.goto(url+'?world=moon&seed=123&size='+size);
      await frame();
      assert.deepEqual(await get('[game.rules.mode,game.rules.mapSize,game.map.width,land.canvas.width,shotCamera.view.z]'),
        ['sandbox',size,width,width,1672/width]);
      assert.equal(await page.isVisible('#viewTools'),size!=='standard');
    }

    // A one-finger hold belongs to the game, including before the first shot.
    const touch=await page.context().newCDPSession(page);
    const gesture=(type,positions)=>touch.send('Input.dispatchTouchEvent',{
      type,touchPoints:positions.map((x,id)=>({id,x,y:260}))
    });
    await page.evaluate(()=>{
      document.addEventListener('touchstart',e=>window.holdPrevented=e.defaultPrevented,{once:true});
    });
    const initialZoom=await get('shotCamera.zoom');
    await gesture('touchStart',[470]);
    await page.clock.runFor(800);
    assert.equal(await get('window.holdPrevented'),true,'native long-press gesture suppressed');
    assert.equal(await get('shotCamera.zoom'),initialZoom);
    await gesture('touchEnd',[]);
    await frame();
    assert.equal(await get('shotCamera.zoom'),initialZoom);

    // Exercise the real Sandbox path, starting with a version 1 preset.
    await setup();
    await tap('[data-page=presets]');
    const code=page.locator('#setup [name=code]');
    const legacy=JSON.parse(await code.inputValue());
    delete legacy.rules.mapSize;
    await code.fill(JSON.stringify(legacy));
    await tap('[data-import]');
    await tap('[data-page=physics]');
    await page.selectOption('#setup [name=wind]','off');
    await tap('[data-roster]');
    await page.selectOption('#setup [name=opponent]','local');
    await tap('[data-page=land]');
    const select=page.locator('#setup [name=mapSize]');
    assert.equal(await select.inputValue(),'standard');
    await select.selectOption('massive');
    await tap('[data-page=presets]');
    const {seed,rules}=JSON.parse(await code.inputValue());
    assert.equal(rules.mapSize,'massive');
    const host=createRoom(seed,rules);
    await tap('[data-start]');
    await frame();
    const check=async()=>{
      const actual=await get('({clock:game.clock,phase:game.phase,turn:game.turn,land:game.land,hazards:game.hazards,tanks:game.tanks,supplies:game.supplies})');
      host.advance(actual.clock-host.snapshot().tick);
      const expected=host.snapshot().state;
      for(const field of Object.keys(actual)) assert.deepEqual(actual[field],expected[field],field);
    };

    // On Massive the drop can be far outside the gunner's normal view.
    // Its marker stays on the landing spot while the crate is descending.
    assert(await page.locator('#minimap').evaluate(canvas=>{
      const c=game.supplies[0];
      if(!c?.airborne) return false;
      const x=Math.round(c.x*canvas.width/fieldWidth());
      const y=Math.max(11,Math.round((support(c.x)-150)*canvas.height/690));
      const rgb=canvas.getContext('2d').getImageData(x-2,y-7,1,1).data;
      return rgb[0]*65536+rgb[1]*256+rgb[2]===parseInt(cargoColors[c.kind].slice(1),16);
    }));

    // No camera gesture can consume fuel, change aim or send a room command.
    await tap('#zoomIn');
    await frame();
    assert(await get('shotCamera.zoom>.5'));
    const mini=await page.locator('#minimap').boundingBox();
    await page.mouse.move(mini.x+15,mini.y+10);
    await page.mouse.down();
    await page.mouse.move(mini.x+mini.width-5,mini.y+10,{steps:5});
    await page.mouse.up();
    assert(await get('shotCamera.unproject(836,460).x>1672'));
    const before=await get('shotCamera.view.tx');
    await page.mouse.move(400,300);
    await page.mouse.down({button:'right'});
    await page.mouse.move(500,300,{steps:5});
    await page.mouse.up({button:'right'});
    assert(await get('shotCamera.view.tx')>before);
    await key('0');
    await frame();
    assert.equal(await get('shotCamera.zoom'),.5);
    await gesture('touchStart',[470,650]);
    await gesture('touchMove',[380,740]);
    await gesture('touchEnd',[]);
    await frame();
    assert(Math.abs(await get('shotCamera.zoom')-1)<.01);
    await tap('#fitView');
    await frame();
    await page.mouse.wheel(0,-120);
    await page.waitForFunction(()=>shotCamera.zoom>.5,null,{polling:25});
    await key('c');
    await key('=');
    await frame();
    await check();

    // Click at a known angle, using the forward transform independently of
    // the game's pointer handler. A tap and a mouse must hit the same mark.
    const aim=async(angle,touch)=>{
      const [x,y]=await page.evaluate(angle=>{
        const {tx,ty,z}=shotCamera.view, {pinX,pinY}=barrel(current());
        const rect=canvas.getBoundingClientRect();
        return [rect.left+(tx+(pinX+260)*z)*rect.width/W,
          rect.top+(ty+(pinY-260*Math.tan(angle*RAD))*z)*rect.height/H];
      },angle);
      if(touch) await page.touchscreen.tap(x,y);
      else await page.mouse.click(x,y);
      assert.equal(await get('current().angle'),angle);
    };
    await aim(33,true);
    await aim(45,false);
    await page.keyboard.down('Space');
    const start=await get('game.charge.start');
    await page.clock.runFor(1500);
    assert(!await page.isVisible('#viewTools'));
    await page.keyboard.up('Space');
    const end=await get('game.clock');
    let seq=0;
    const send=action=>assert(host.input(0,{round:1,turn:0,seq:++seq,action}));
    host.advance(start-host.snapshot().tick);
    send({type:'aim',angle:45});
    send({type:'press'});
    host.advance(end-start);
    send({type:'release'});
    const travel=await page.evaluate(()=>{
      let right=0;
      for(let i=0;i<1900 && !game.turn;i++) {
        tick();
        if(i%6===0) {
          render();
          const {tx,z}=shotCamera.view;
          for(const s of game.shots) {
            right=Math.max(right,s.x);
            if(tx+z*s.x<0 || tx+z*s.x>W) throw Error('Shot left camera');
          }
        }
      }
      render();
      return right;
    });
    assert(travel>1672);
    assert.equal(await get('game.turn'),1);
    await check();
    assert(await get('shotCamera.view.tx+current().x*shotCamera.zoom>0 && shotCamera.view.tx+current().x*shotCamera.zoom<W'));
    const replay=await page.evaluate(()=>{
      const live=JSON.stringify(game);
      if(!beginReplay()) return false;
      for(let i=0;i<1900 && game.phase!=='replayEnd';i++) tick();
      const ok=game.phase==='replayEnd' && fieldWidth()===3344 && JSON.stringify(game.land)===JSON.stringify(liveMatch.land);
      restoreMatch();
      render();
      return ok && JSON.stringify(game)===live;
    });
    assert(replay);
    // The setup menu can also resize an imported field. Switching back
    // before starting must restore the exact original ridge and stamps.
    await setup();
    await tap('[data-page=presets]');
    const edited=await page.evaluate(()=>encodeBattlefield({
      world:game.rules.world, mapSize:game.rules.mapSize,seed:game.seed,
      ridge:game.map.ridge.map(y=>clamp(y,fieldMinY,fieldMaxY)),stamps:[{kind:'gas',x:2880}]
    }));
    await code.fill(JSON.stringify({seed,rules:{...rules,battlefield:edited}}));
    await tap('[data-import]');
    await tap('[data-page=land]');
    await select.selectOption('wide');
    await select.selectOption('compact');
    await select.selectOption('massive');
    await tap('[data-page=presets]');
    assert.equal(JSON.parse(await code.inputValue()).rules.battlefield,edited);
    await tap('[data-page=land]');
    await select.selectOption('compact');
    await tap('[data-start]');
    await frame();
    assert.deepEqual(await get('[game.map.width,game.hazards.gas.length,game.rules.battlefield.split(".")[3]]'),
      [1256,1,'compact']);
    // On Deep Freeze the high pads used to put Nova's name under the storm forecast.
    const tagTop=await page.evaluate(()=>{
      session.start(123,{mode:'sandbox',mapSize:'compact',seats:8,world:'glacier',weather:'storm'},{cpu:true});
      render();
      const {z,ty}=shotCamera.view;
      return Math.min(...game.tanks.map(t=>ty+z*(t.y-activeTagLift)));
    });
    assert(tagTop>140,'Leave room for every active nameplate below the forecast');
    // A hard impact at overview scale must repaint both outermost columns.
    const edges=await page.evaluate(()=>{
      const random=Math.random, uncovered=[];
      try {
        for(const mapSize of Object.keys(mapSizes)) {
          session.start(123,{mode:'sandbox',mapSize,world:'jungle'},{cpu:true});
          game.shake=12;
          for(const direction of [0,1]) {
            Math.random=()=>direction;
            ctx.fillStyle='#ff00f1';
            ctx.fillRect(0,0,W,H);
            render();
            const x=direction?0:W-1;
            const [r,g,b]=ctx.getImageData(x,350,1,1).data;
            if(r===255 && !g && b===241) uncovered.push([mapSize,x]);
          }
        }
      } finally {Math.random=random;}
      return uncovered;
    });
    assert.deepEqual(edges,[]);
    assert.deepEqual(errors,[]);
    console.log('Map boundaries, camera controls, offline play, sharing, room sync and replay passed.');
  } finally {await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
