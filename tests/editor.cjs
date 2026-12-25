const assert=require('node:assert/strict');
const path=require('node:path');
const vm=require('node:vm');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const source=require('../src/simulation/source.cjs');

vm.runInNewContext(source+String.raw`
game.cpu=false;
for(const world of Object.keys(WORLD_NAMES)) {
  // Even a ridge of alternating cliffs must leave the tracks and muzzle clear.
  const ridge=Array.from({length:W/CELL},(_,i)=>i%2?736:332);
  const code=encodeBattlefield({world,seed:123,ridge,stamps:[]});
  assert.equal(encodeBattlefield(decodeBattlefield(code)),code);
  assert(validateBattlefield(code,world));
  assert(!validateBattlefield(code,world==='moon'?'ocean':'moon'));
  for(const invalid of [null,'',{},code.slice(0,-1),code+'.',code.repeat(2),
      code.replace('SL1','SL2'),code.replace('.123.','.0.'),
      code.replace(/\.123\.../,'.123.zz'),code+'000',code+'100100',code+'5aa']) {
    assert(!validateBattlefield(invalid));
  }
  for(let seats=2;seats<=8;seats++) {
    resetGame(123,undefined,'',{mode:'sandbox',world,seats,battlefield:code});
    for(const t of game.tanks) {
      assert.equal(t.y,support(t.x));
      assert.equal(ground(t.x-40),t.y);
      assert.equal(ground(t.x+40),t.y);
      assert(launch(t).y<ground(launch(t).x));
    }
  }
}

// A round can request a new seed. Hand-drawn cliffs, basins
// and tower footings must still repeat without spilling onto spawn pads.
{
  const ridge=Array.from({length:W/CELL},(_,i)=>i%2?736:332);
  const stamps=[{kind:'water',x:592},{kind:'lava',x:440},{kind:'tower',x:836}];
  const battlefield=encodeBattlefield({world:'desert',seed:123,ridge,stamps});
  resetGame(123,undefined,'',{mode:'sandbox',battlefield});
  const first=game.land.slice(), pools=game.hazards.depth.slice();
  settlePools(game.land,game.hazards.depth);
  assert.deepEqual(game.hazards.depth,pools);
  assert.equal(poolAt(592),'water');
  assert.equal(poolAt(440),'lava');
  assert.equal(game.environment.towers.length,1);
  startRound(999);
  assert.deepEqual(game.land,first);
  assert.deepEqual(game.hazards.depth,pools);
  resetGame(123,undefined,'',{mode:'sandbox',battlefield,seats:4});
  assert.equal(poolAt(592),null,'additional tank pad takes precedence');
  assert.equal(poolAt(440),'lava');
}
`, {structuredClone,assert});

async function run() {
  const {createRoom}=await import('../src/server/rooms.mjs');
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});
  try {
    const screen={width:1254,height:706};
    const page=await browser.newPage({offline:true,viewport:screen,hasTouch:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(4000);
    const time=new Date('2026-01-01T00:00:00Z');
    await page.clock.install({time});
    await page.clock.pauseAt(new Date(+time+5000));
    const url=pathToFileURL(path.resolve(__dirname,'../index.html')).href;
    await page.goto(url+'?world=jungle&seed=123');
    await page.clock.runFor(64);
    // Exercise Copy without modifying the developer's clipboard.
    await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{
      value:{writeText:code=>window.copiedField=code}
    }));
    const open=async()=>{
      await page.click('#maps');
      await page.click('#home');
      await page.click('#titleEditor');
    };
    const el=name=>page.locator('#editor [data-'+name+']');
    const click=name=>el(name).click();
    const read=async()=>{
      await click('share');
      const code=await el('code').inputValue();
      await click('close');
      return code;
    };
    await open();
    const paused=await page.evaluate(()=>JSON.stringify(game));
    const original=await read();
    assert(original.startsWith('SL1.jungle.123.'));
    for(const viewport of [{width:568,height:320},{width:320,height:568},screen]) {
      await page.setViewportSize(viewport);
      assert(await page.locator('#editor').evaluate(d=>d.scrollWidth<=d.clientWidth && d.scrollHeight<=d.clientHeight));
    }
    const b=await el('ridge').boundingBox();
    const at=(x,y)=>[b.x+x*b.width/1672,b.y+(y-144)*b.height/684];
    // Browsers can deliver the final coordinates only on pointerup.
    const pointer=await page.context().newCDPSession(page);
    const stroke=async gesture=>{
      const send=(type,[x,y])=>pointer.send('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1});
      const start=at(690,300), end=gesture==='tap'||gesture==='resize'?start:at(960,300);
      await send('mousePressed',start);
      if(gesture==='drag') await send('mouseMoved',end);
      if(gesture==='resize') await page.setViewportSize({width:390,height:844});
      await send('mouseReleased',end);
      if(gesture==='resize') await page.setViewportSize(screen);
      const result=await read();
      await click('undo');
      return result;
    };
    assert.equal(await stroke('fast'),await stroke('drag'),'Fast strokes reach the release point');
    assert.equal(await stroke('resize'),await stroke('tap'),'Resizing during a stroke must not draw across the map');
    await page.mouse.move(...at(1176,374));
    await page.mouse.down();
    await page.mouse.move(...at(1204,440),{steps:8});
    await page.mouse.up();
    await page.clock.runFor(32);
    const drawn=await read();
    assert.notEqual(drawn,original);
    await click('undo');
    assert.equal(await read(),original);
    await click('redo');
    assert.equal(await read(),drawn);
    await click('tool=dig');
    const plain=await el('ridge').screenshot();
    await el('tool=tower').press('Tab');
    assert(!plain.equals(await el('ridge').screenshot()),'Preview the keyboard brush before painting');
    await page.keyboard.press('Tab');
    assert(plain.equals(await el('ridge').screenshot()),'Remove the brush when focus leaves the map');
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Shift+ArrowLeft');
    await page.keyboard.press('Space');
    assert.notEqual(await read(),drawn);
    await page.keyboard.press('Control+z');
    assert.equal(await read(),drawn);

    async function place(tool,x) {
      await click('tool='+tool);
      await page.touchscreen.tap(...at(x,520));
      await page.clock.runFor(32);
    }
    await page.evaluate(()=>document.addEventListener('touchstart',e=>{
      window.nativeHoldBlocked=e.defaultPrevented;
    },{once:true}));
    await place('gas',225);
    assert.equal(await page.evaluate(()=>window.nativeHoldBlocked),true,'Prevent native long press while painting');
    assert.equal(await read(),drawn,'cannot stamp under a tank');
    for(const [kind,x] of [['water',424],['gas',552],['tree',700],['tower',858],['lava',1050]]) await place(kind,x);
    const code=await read();
    await click('save');
    await place('erase',552);
    assert.notEqual(await read(),code);
    await click('load');
    assert.equal(await read(),code);

    await el('world').selectOption('moon');
    await click('share');
    await el('code').fill('bad code');
    await click('import');
    assert.match(await page.locator('.field-share [role=status]').textContent(),/Invalid/);
    await el('code').fill(code);
    await click('import');
    assert.equal(await read(),code);
    await click('share');
    assert(await el('code').evaluate(c=>!c.scrollTop && !c.selectionStart && c.selectionEnd===c.value.length),
      'Keep the map header visible with the complete code selected');
    await click('copy');
    assert.equal(await page.evaluate(()=>window.copiedField),code);
    await page.keyboard.press('Escape');
    assert(await el('code').isHidden());
    assert(await el('ridge').isVisible());
    await click('back');
    assert.equal(await page.evaluate(()=>JSON.stringify(game)),paused,'preview did not change the live match');

    await page.click('#titleEditor');
    await click('load');
    await click('play');
    const {seed,rules,land,hazards,environment}=await page.evaluate(()=>game);
    assert.equal(rules.battlefield,code);
    assert.equal(rules.mode,'sandbox');
    assert(hazards.depth.some(n=>n<0) && hazards.depth.some(n=>n>0));
    assert.equal(hazards.gas.length,1);
    assert.equal(environment.towers.length,1);
    assert.equal(environment.trees.length,3);
    const host=createRoom(seed,rules).snapshot().state;
    assert.deepEqual(host.land,land);
    assert.deepEqual(host.hazards,hazards);
    assert.deepEqual(host.environment,environment);
    assert.throws(()=>createRoom(seed,{...rules,world:'moon'}),/battlefield/);
    await page.clock.runFor(64);
    await open();
    assert.equal(await read(),code);
    await page.keyboard.press('Escape');
    assert(await page.locator('#titleResume').isVisible());
    await page.click('#titleResume');
    assert.equal(await page.evaluate(()=>!game.paused && game.rules.battlefield),code);

    await page.goto(url);
    await page.clock.runFor(64);
    await page.click('#titleEditor');
    await click('back');
    assert(await page.locator('#titleEditor').isVisible());
    await page.click('#titleEditor');
    await click('load');
    await click('play');
    await page.clock.runFor(64);
    assert(await page.locator('#title').isHidden());
    assert(await page.locator('#maps').isVisible());
    assert.equal(await page.evaluate(()=>!game.paused && game.rules.battlefield),code);
    assert.deepEqual(errors,[]);
  } finally {await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
