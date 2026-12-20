const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

// Compare the state used to paint each custom map with an independent room
// started from the editor code. Peek only while the editor owns the renderer.
async function run() {
  const {createRoom}=await import('../src/server/rooms.mjs');
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});
  try {
    const page=await browser.newPage({offline:true,viewport:{width:1254,height:706},hasTouch:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(5000);
    await page.clock.install({time:new Date(10000)});
    await page.clock.pauseAt(new Date(15000));
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href+'?world=desert&seed=123');
    await page.clock.runFor(64);
    await page.evaluate(()=>{
      const draw=drawWorldAtmosphere;
      drawWorldAtmosphere=g=>{
        draw(g);
        if(document.querySelector('#editor[open]') && game.rules.battlefield) window.preview=structuredClone({
          rules:game.rules,land:game.land,feature:game.hazards.feature,wind:game.wind
        });
      };
    });
    await page.click('#maps');
    await page.click('#home');
    await page.click('#titleEditor');
    const el=name=>page.locator('#editor [data-'+name+']');
    const before=await page.evaluate(()=>JSON.stringify(game));
    const worlds=['paper','hive','forge','pinball','glacier'];
    const widths=await page.evaluate(()=>Object.keys(mapSizes));
    for(const world of worlds) {
      await el('world').selectOption(world);
      const note=await page.locator('#editor .field-brush span').textContent();
      assert(note && !note.includes('undefined'));
      for(const size of widths) {
        await el('size').selectOption(size);
        const {rules,land,feature,wind}=await page.evaluate(()=>window.preview);
        const label=world+' / '+size;
        assert.equal(rules.world,world);
        assert.equal(rules.mapSize,size);
        assert.equal(feature.kind,world,label);
        const host=createRoom(123,rules).snapshot().state;
        assert.equal(wind,host.wind,label);
        assert.deepEqual(land,host.land,label);
        assert.deepEqual(feature,host.hazards.feature,label);
      }
    }
    await el('world').selectOption('pinball');
    await el('size').selectOption('standard');
    await el('tool=tower').click();
    const box=await el('ridge').boundingBox();
    const place=async fraction=>{
      await page.touchscreen.tap(box.x+box.width*fraction,box.y+box.height*.52);
      await page.clock.runFor(48);
    };
    assert.equal(await page.evaluate(()=>preview.feature.bumpers.length),3);
    await place(.5);
    assert.equal(await page.evaluate(()=>preview.feature.bumpers.length),2);
    await el('undo').click();
    assert.equal(await page.evaluate(()=>preview.feature.bumpers.length),3);
    await el('world').selectOption('forge');
    await place(.5);
    assert.match(await page.locator('#editor .field-brush span').textContent(),/hammer/);
    await place(.3);
    await el('share').click();
    const code=await el('code').inputValue();
    const stamps=await page.evaluate(code=>decodeBattlefield(code).stamps,code);
    assert.equal(stamps.length,1);
    assert.equal(stamps[0].kind,'tower');
    await el('close').click();
    await el('back').click();
    assert.equal(await page.evaluate(()=>JSON.stringify(game)),before);
    await page.click('#titleEditor');
    await el('share').click();
    await el('code').fill(code);
    await el('import').click();
    await el('play').click();
    await page.clock.runFor(64);
    const {rules,feature,towers}=await page.evaluate(()=>({
      rules:game.rules,feature:game.hazards.feature,towers:game.environment.towers
    }));
    assert.equal(rules.battlefield,code);
    assert.equal(feature.kind,'forge');
    assert.equal(towers[0].x,stamps[0].x);
    assert.deepEqual(errors,[]);
    console.log('Editor previews match the room at every width, including landmark positions, wind and custom towers.');
  } finally {await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
