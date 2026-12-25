const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function run() {
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});
  try {
    const page=await browser.newPage({offline:true,reducedMotion:'reduce',hasTouch:true,viewport:{width:1254,height:706}});
    const url=pathToFileURL(path.resolve(__dirname,'../index.html')).href;
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    page.setDefaultTimeout(5000);
    const tap=selector=>page.tap(selector);
    const get=code=>page.evaluate(code);
    const profile=()=>tap('#titleProfile');
    const name=value=>page.fill('#profiles input',value);
    const save=()=>tap('#profiles [data-save]');
    const esc=()=>page.keyboard.press('Escape');
    await page.goto(url);
    await page.waitForSelector('#quick');
    assert.equal(await get('current().name'),'Mica');
    await profile();
    await tap('#profiles [data-new]');
    for(const text of ['<i>','mica']) {
      await name(text);await save();
      assert.equal(await page.getAttribute('#profiles input','aria-invalid'),'true');
    }
    await name('Voyager');
    await tap('#profiles [data-paint="5"]');
    for(const k of ['chassis','gear','ability']) await tap('#profiles [data-option='+k+'] [data-change="1"]');
    await save();
    await page.reload();
    await profile();
    assert.equal(await page.inputValue('#profiles input'),'Voyager');
    const status=()=>page.textContent('#profiles [role=status]');
    const clean=await status();
    await tap('#profiles [data-paint="1"]');
    assert.match(await status(),/unsaved/i);
    await tap('#profiles [data-paint="5"]');
    assert.equal(await status(),clean);
    for(const [width,height] of [[320,568],[568,320],[390,844],[844,390],[640,920],[1254,706]]) {
      await page.setViewportSize({width,height});
      assert(await page.locator('#profiles').evaluate(el=>
        el.clientHeight===el.scrollHeight && el.clientWidth===el.scrollWidth),'Profiles overflow at '+width);
    }
    await name('Canceled');
    assert.match(await status(),/unsaved/i);
    await esc();
    await tap('#titleSandbox');
    assert.equal(await page.textContent('[name=starter] [value=first]'),'Voyager');
    await tap('[data-page=players]');
    assert.match(await page.textContent('[data-bot="0"]'),/Voyager/);
    await tap('#setup [data-back]');
    await tap('#quick');
    assert.deepEqual(await get('[current().name,current().chassis,current().color,current().gear,current().ability]'),
      ['Voyager',1,'#ff89bb',1,1]);
    assert.equal(await get('profiles.roster([],{...CASUAL,fuel:0})[0].ability'),0);
    await esc();
    await tap('#garageOpen');
    assert.equal(await page.textContent('#garage [data-player="0"]'),'Voyager');
    await tap('#garage [data-paint="3"]');
    await tap('#garage [data-commit]');

    // Changing the active profile cannot move a paused match's results.
    await esc();
    await tap('#home');
    await profile();
    await tap('#profiles [data-profile="0"]');
    await save();
    await tap('#titleResume');
    assert.deepEqual(await get('[current().name,current().color]'),['Voyager','#b193ff']);
    await get('game.score[0]=game.rules.wins-1;dealDamage(game.tanks[1],999);endTurn();session.complete();profiles.record(game)');
    await tap('#home');
    await page.reload();
    await profile();
    const matches=()=>page.textContent('#profiles dl div:first-child dd');
    assert.equal(await matches(),'0');
    await tap('#profiles [data-profile="1"]');
    assert.equal(await matches(),'1');
    assert.equal(await page.textContent('#profiles dl div:nth-child(2) dd'),'1');
    assert.equal(await page.textContent('#profiles dl div:last-child dd'),'1');
    assert.equal(await page.getAttribute('#profiles [data-paint="5"]','aria-pressed'),'true');
    await save();
    await tap('#titleDaily');
    assert.deepEqual(await get('[current().name,current().chassis,current().color]'),['Mica',0,'#ffce20']);
    await esc();
    await tap('#home');
    await profile();
    await tap('#profiles [data-remove]');
    assert.match(await page.textContent('#profiles [role=status]'),/Voyager/);
    await tap('#profiles [data-remove]');
    assert.equal(await page.inputValue('#profiles input'),'Mica');
    await page.reload();
    assert.equal(await page.textContent('#titleProfile span'),'Mica');
    // Applying a profile must displace the matching default paint, even
    // when all eight paints are taken. Setup and the live HUD must agree.
    await profile();
    await name('Rocky');
    await tap('#profiles [data-paint="1"]');
    await save();
    await tap('#titleSandbox');
    await tap('[data-page=players]');
    await page.fill('#setup [name=seats]','8');
    const swatches=await page.locator('#setup [data-bot]:visible').evaluateAll(
      buttons=>buttons.map(b=>b.style.getPropertyValue('--paint')));
    const preview=await get('previewScene(123,normalizeRules({seats:8})).tanks.map(t=>t.color)');
    await tap('#setup [data-start]');
    const colors=await get('game.tanks.map(t=>t.color)');
    assert.deepEqual(colors,await get('[paints[1],paints[0],...paints.slice(2)]'));
    assert.deepEqual(swatches,colors);
    assert.deepEqual(preview,colors);
    assert.deepEqual(await get('game.initial.map(p=>paints[p.paint])'),colors);
    await esc();
    await tap('#home');
    await tap('#quick');
    assert.deepEqual(await get('game.tanks.map(t=>[t.name,t.color])'),[['Rocky','#ff5243'],['Rust','#ffce20']]);
    // Blocked storage is a session-only profile, never a startup failure.
    await page.addInitScript(()=>{
      for(const method of ['getItem','setItem']) {
        const run=Storage.prototype[method];
        Storage.prototype[method]=function(key,...args) {
          if(key==='scorched-land.profiles.v1') throw Error('Storage disabled');
          return run.call(this,key,...args);
        };
      }
    });
    await page.reload();
    await profile();
    assert.match(await page.textContent('#profiles [role=status]'),/tab only/);
    await name('Visitor');
    await save();
    await tap('#quick');
    assert.equal(await get('current().name'),'Visitor');
    assert.deepEqual(errors,[]);
    console.log('Profiles, saved builds, ownership, guest play and lifetime stats passed.');
  } finally {await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
