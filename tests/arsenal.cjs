// Take a real keyboard volley through the offline UI and a fresh room made
// from the shared preset. Check each seat's handoff, including all bots.
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function run() {
  const {createRoom}=await import('../src/server/rooms.mjs');
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});
  try {
    const page=await browser.newPage({offline:true,viewport:{width:1254,height:706}});
    const url=pathToFileURL(path.resolve(__dirname,'../dist/Scorched-Land.html')).href;
    const time=new Date('2026-01-01T00:00:00Z'),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(4000);
    await page.clock.install({time});
    await page.clock.pauseAt(new Date(+time+5000));
    await page.goto(url+'?seed=123');
    await page.clock.runFor(64);
    await page.keyboard.press('Escape');
    for(const button of ['#p-match','#matchSetup','header [data-mode=sandbox]','[data-page=presets]',
        '[data-recipe="3"]','[data-page=presets]']) await page.click(button);
    const {seed,rules}=JSON.parse(await page.inputValue('#setup [name=code]'));
    assert.equal(rules.bots,14);
    await page.click('[data-start]');
    const room=createRoom(seed,rules);
    let seq=0;
    function send(action) {
      assert(room.input(0,{round:1,turn:0,seq:++seq,action}),action.type);
    }
    const compare=async()=>{
      const keys=['seed','rules','clock','turn','active','score','tanks','players','land','hazards','shots','wind','phase',
        'supplies','stats','wrecks','notices'];
      const actual=await page.evaluate(keys=>Object.fromEntries(keys.map(k=>[k,game[k]])),keys);
      const expected=room.snapshot().state;
      for(const key of keys) assert.deepEqual(actual[key],expected[key],'turn '+actual.turn+' '+key);
      return actual;
    };
    await compare();
    await page.keyboard.press('q');
    assert.equal(await page.locator('#rack button:visible').count(),18);
    // Arrow keys belong to the open panel, and Space selects without
    // starting a shot. The room must see just the weapon change.
    const focus=()=>page.evaluate(()=>document.activeElement.id||document.activeElement.dataset.weapon);
    assert.equal(await focus(),'0');
    await page.keyboard.press('Shift+Tab');
    assert.equal(await focus(),'closePicker');
    await page.keyboard.press('Shift+Tab');
    assert.equal(await focus(),'17');
    await page.keyboard.press('Tab');
    assert.equal(await focus(),'closePicker');
    await page.keyboard.press('Tab');
    assert.equal(await focus(),'0');
    await page.keyboard.down('ArrowRight');
    assert.equal(await focus(),'1');
    assert.equal(await page.evaluate(()=>game.drive),0);
    await page.keyboard.up('ArrowRight');
    await page.keyboard.press('Space');
    send({type:'weapon',index:1});
    assert.equal(await focus(),'weapon');
    await compare();
    await page.keyboard.press('q');
    assert.equal(await focus(),'1');
    await page.keyboard.press('ArrowDown');
    assert.equal(await focus(),'4');
    await page.keyboard.press('Escape');
    assert.equal(await focus(),'weapon');
    await page.keyboard.press('Tab');
    assert.equal(await focus(),'angle');
    const angle=await page.evaluate(()=>current().angle);
    await page.keyboard.press('Enter');
    assert.equal(await focus(),'range');
    await page.keyboard.press('Shift+Tab');
    assert.equal(await focus(),'minus');
    await page.keyboard.press('Shift+Tab');
    assert.equal(await focus(),'face');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    assert.equal(await focus(),'range');
    await page.keyboard.press('ArrowRight');
    send({type:'aim',angle:angle+1});
    await page.keyboard.press('ArrowLeft');
    send({type:'aim',angle});
    await page.keyboard.press('Enter');
    assert.equal(await focus(),'angle');
    await compare();
    await page.keyboard.press('q');
    await page.hover('#rack button[data-weapon="13"]');
    assert.match(await page.textContent('#weaponInfo'),/connected water/);
    await page.click('#rack button[data-weapon="13"]');
    send({type:'weapon',index:13});
    assert.equal(await page.evaluate(()=>current().weapon),13);
    for(const dir of [-1,1]) {
      await page.keyboard.press('f');
      send({type:'face',dir});
      assert.equal(await page.evaluate(()=>current().dir),dir);
    }
    await page.keyboard.press('Shift+Digit4'); // Deluge
    send({type:'weapon',index:12});
    await page.keyboard.down('Space');
    send({type:'press'});
    await page.evaluate(()=>{for(let i=0;i<120;i++) tick();});
    room.advance(120);
    await page.keyboard.up('Space');
    send({type:'release'});
    const fired=await compare();
    assert.equal(fired.tanks[0].ammo[12],0);
    assert.equal(fired.shots[0].weapon,12);
    for(const next of [1,2,3,0]) {
      const elapsed=await page.evaluate(()=>{
        const turn=game.turn;
        let steps=0;
        while(game.turn===turn && steps<2600) {
          tick();
          fx.update(STEP);
          if(++steps%18===0) render();
        }
        render();
        return steps;
      });
      room.advance(elapsed);
      const state=await compare();
      assert.equal(state.active,next);
      if(next===1) assert.equal(state.hazards.pulse.index,12);
    }
    // At phone width the rack has two columns. Jump over the depleted
    // Deluge without changing aim or sending anything to the room.
    await page.setViewportSize({width:390,height:844});
    await page.evaluate(()=>refresh());
    await page.keyboard.press('q');
    await page.keyboard.press('End');
    assert.equal(await focus(),'17');
    await page.keyboard.press('Home');
    assert.equal(await focus(),'0');
    for(let i=0;i<6;i++) await page.keyboard.press('ArrowDown');
    assert.equal(await focus(),'14');
    await page.keyboard.press('Escape');
    await compare();
    assert.deepEqual(errors,[]);
    console.log('Offline Crossfire preset, picker, turret, charge and three bot turns agree with the host.');
  } finally {await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
