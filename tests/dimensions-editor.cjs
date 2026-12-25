const assert=require('node:assert/strict');
const path=require('node:path');
const vm=require('node:vm');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const source=require('../src/simulation/source.cjs');

vm.runInNewContext(source+String.raw`
game.cpu=false;
for(const world of Object.keys(WORLD_NAMES)) {
  for(const [mapSize,width] of Object.entries(mapSizes)) {
    const ridge=Array.from({length:width/CELL},(_,i)=>i%2?736:332);
    const field={world,mapSize,seed:123,ridge,stamps:[]};
    const code=encodeBattlefield(field);
    assert(code.startsWith(mapSize==='standard'?'SL1.':'SL2.'));
    assert.deepEqual(decodeBattlefield(code),field);
    assert(validateBattlefield(code,world,mapSize));
    const mismatch=mapSize==='standard'?'wide':'standard';
    assert(!validateBattlefield(code,world,mismatch));
    assert(!validateBattlefield(code.replace('.123.','.123.00')));
    assert(!validateBattlefield(code+'4zz'));
    for(let seats=2;seats<=8;seats++) {
      resetGame(123,undefined,'',{mode:'sandbox',mapSize,world,seats,battlefield:code});
      assert.equal(game.map.width,width);
      assert.equal(game.land.length,width/CELL);
      assert(game.land.every(Number.isFinite));
      for(const tank of game.tanks) {
        assert.equal(ground(tank.x-40),tank.y);
        assert.equal(ground(tank.x+40),tank.y);
        const muzzle=launch(tank);
        assert(muzzle.y<ground(muzzle.x));
      }
    }
    for(const to of Object.keys(mapSizes)) {
      const resized=resizeBattlefield(field,to);
      assert.equal(resized.ridge[0],ridge[0]);
      assert(validateBattlefield(encodeBattlefield(resized),world,to));
    }
  }
}

// The largest possible code and the rightmost valid stamp fit in a share.
{
  const width=mapSizes.massive, ridge=Array(width/CELL).fill(448);
  const stamps=Array.from({length:24},(_,i)=>({kind:'gas',x:width-36-80*i}));
  const field={mapSize:'massive',world:'desert',seed:999999,ridge,stamps};
  const code=encodeBattlefield(field);
  assert.deepEqual(decodeBattlefield(code),field);
  assert(!validateBattlefield(code.replace('massive','wide')));
  assert(!validateBattlefield(code.replace('massive','constructor')));
  assert(!validateBattlefield(code+'200'));
  assert.equal(resizeBattlefield(field,'constructor'),null);
  assert.equal(resizeBattlefield(field,'compact'),null,'never discard an excess hazard');
  const fewer={...field,stamps:stamps.slice(0,5)};
  const compact=resizeBattlefield(fewer,'compact');
  assert.deepEqual(compact.stamps.map(s=>s.kind),fewer.stamps.map(s=>s.kind));
  assert.deepEqual(decodeBattlefield(encodeBattlefield(compact)),compact);
  assert.equal(encodeBattlefield(field),code,'resize leaves the source untouched');
}

// Simply doubling this stamp's position would put it under the new pad.
{
  const ridge=Array(W/CELL).fill(448);
  const field={mapSize:'standard',world:'desert',seed:123,ridge,stamps:[{kind:'tower',x:388}]};
  const resized=resizeBattlefield(field,'massive');
  const battlefield=encodeBattlefield(resized);
  resetGame(123,undefined,'',{mode:'sandbox',mapSize:'massive',battlefield});
  assert.equal(game.environment.towers[0].x,resized.stamps[0].x);
}
`,{assert,structuredClone});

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
    const open=async()=>{
      await page.click('#maps');
      await page.click('#home');
      await page.click('#titleEditor');
    };
    const item=name=>page.locator('#editor [data-'+name+']');
    const click=name=>item(name).click();
    const read=async()=>{
      await click('share');
      const code=await item('code').inputValue();
      await click('close');
      return code;
    };
    const resize=async(size,width)=>{
      await item('size').selectOption(size);
      const dimensions=await item('ridge').evaluate(c=>[c.width,c.height]);
      assert.deepEqual(dimensions,[width,684]);
      assert.equal(await item('zoom').isVisible(),width>1672);
    };
    await open();
    const original=await read();
    await resize('compact',1256);
    await resize('wide',2092);
    await resize('standard',1672);
    assert.equal(await read(),original,'browsing widths retains fine details');
    await resize('wide',2092);
    await item('ridge').focus();
    await page.keyboard.press('Space');
    const drawn=await read();
    assert.match(drawn,/^SL2\.jungle\.123\.wide\./);
    await resize('massive',3344);
    const wider=await read();
    await click('undo');
    assert.equal(await read(),drawn);
    await click('redo');
    assert.equal(await read(),wider);
    const place=async(kind,x)=>{
      await click('tool='+kind);
      const rect=await item('ridge').boundingBox();
      await page.touchscreen.tap(rect.x+x*rect.width/3344,rect.y+rect.height/2);
      await page.clock.runFor(32);
    };
    await place('gas',2112);
    await click('zoom');
    const view=page.locator('#editor .field-view'), status=page.locator('#editor .field-brush [role=status]');
    for(const viewport of [{width:320,height:568},{width:440,height:310},{width:568,height:320},{width:390,height:844},
                           {width:844,height:390},{width:540,height:468},screen]) {
      await page.setViewportSize(viewport);
      const bounds=await view.boundingBox();
      await click('save');
      assert(await status.isVisible(),'Feedback stays visible alongside Pan');
      assert.match(await status.textContent(),/saved/);
      await click('tool=water');
      assert.deepEqual(await view.boundingBox(),bounds,'Brush hints keep the preview in place');
      assert(await page.locator('#editor').evaluate(d=>d.scrollWidth<=d.clientWidth && d.scrollHeight<=d.clientHeight));
      const sizeLabel=page.locator('#editor .field-size .choice span');
      assert(await sizeLabel.isVisible(),'Map width must remain visible in landscape');
      assert.equal(await sizeLabel.textContent(),'massive');
    }
    // Dragging into the toolbar must paint only as far as the visible edge.
    await click('tool=draw');
    const crop=await view.boundingBox();
    for(const side of [-1,1]) {
      const edge=side<0?crop.x:crop.x+crop.width, y=crop.y+crop.height*.34;
      const stroke=async distance=>{
        await page.mouse.move(edge-side*42,y);
        await page.mouse.down();
        await page.mouse.move(edge+side*distance,y);
        await page.mouse.up();
        const code=await read();
        await click('undo');
        return code;
      };
      assert.equal(await stroke(56),await stroke(-.2),'Pointer capture must respect the zoom window');
    }
    await item('pan').press('End');
    const frame=await page.locator('#editor .field-view').boundingBox();
    const rect=await item('ridge').boundingBox();
    assert(Math.abs(rect.width-2*frame.width)<1);
    assert(Math.abs(frame.x+frame.width-rect.x-rect.width)<1);
    await place('tower',3096);
    await click('zoom');
    const code=await read();
    assert.match(code,/^SL2\.jungle\.123\.massive\./);
    const stamps=await page.evaluate(code=>decodeBattlefield(code).stamps,code);
    assert.equal(stamps.length,2);
    assert(Math.abs(stamps[0].x-2112)<=4 && Math.abs(stamps[1].x-3096)<=4);
    await item('world').selectOption('bell');
    await click('new');
    assert.match(await read(),/^SL2\.bell\.\d+\.massive\./);
    await resize('compact',1256);
    await click('share');
    await item('code').fill(code);
    await click('import');
    assert.equal(await item('size').inputValue(),'massive');
    assert.equal(await read(),code);
    await click('play');
    const {seed,rules,map,land,hazards,environment}=await page.evaluate(()=>game);
    assert.equal(map.width,3344);
    assert.equal(rules.mapSize,'massive');
    assert.equal(rules.battlefield,code);
    assert.equal(hazards.gas[0].x,stamps[0].x);
    assert.equal(environment.towers[0].x,stamps[1].x);
    const host=createRoom(seed,rules).snapshot().state;
    assert.deepEqual(host.land,land);
    assert.deepEqual(host.hazards,hazards);
    assert.deepEqual(host.environment,environment);
    assert.throws(()=>createRoom(seed,{...rules,mapSize:'wide'}),/battlefield/);
    await page.clock.runFor(64);
    await open();
    assert.equal(await read(),code);
    assert.deepEqual(errors,[]);
  } finally {await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
