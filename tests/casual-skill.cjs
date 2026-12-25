const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function run() {
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});
  try {
    const page=await browser.newPage({offline:true,viewport:{width:1254,height:706},hasTouch:true,reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.setDefaultTimeout(4500);
    await page.clock.install({time:new Date(10000)});
    await page.clock.pauseAt(new Date(15000));
    const get=code=>page.evaluate(code);
    const tap=selector=>page.tap(selector);
    const esc=()=>page.keyboard.press('Escape');
    const profileLevel='#profiles [data-option=difficulty]';
    const setupLevel='#setup [aria-label="CPU skill"]';
    const matchLevel='#p-skill [role=combobox]';
    const profile=()=>get('profiles.current()');
    const start=async()=>{
      await tap('#quick');
      await page.clock.runFor(64);
      await esc();
      await tap('#p-match');
    };
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
    await page.waitForSelector('#quick');
    // Load a pre-skill profile without resetting the player's tank or record.
    await page.evaluate(()=>{
      const {difficulty,casualStats,...player}=profiles.current();
      player.name='Rocky';
      player.preferred=true;
      player.stats.matches=3;
      localStorage.setItem('scorched-land.profiles.v1',JSON.stringify({active:0,players:[player]}));
    });
    await page.reload();
    await tap('#titleProfile');
    assert.equal(await page.inputValue('#profiles input'),'Rocky');
    assert.equal(await page.textContent(profileLevel+' strong'),'Rookie');
    await tap(profileLevel+' [data-change="1"]');
    await tap('#profiles [data-save]');
    await page.reload();
    await start();
    assert.equal(await get('game.rules.difficulty'),'standard');
    assert.equal(await page.textContent(matchLevel),'Regular');
    // Previewing or dismissing the list must leave the match intact.
    await tap(matchLevel);
    await page.keyboard.press('End');
    await esc();
    assert.equal(await get('game.rules.difficulty'),'standard');
    await tap(matchLevel);
    await tap('#menu [data-value=nightmare]');
    assert.equal((await profile()).difficulty,'nightmare');
    assert.equal(await get('game.rules.difficulty'),'nightmare');
    await tap('#p-back');
    await tap('#resume');
    await page.evaluate(()=>{
      // Play a real shot and compare the replay after a mid-match skill switch.
      input({type:'press'});
      for(let i=0;i<120;i++) session.step();
      input({type:'release'});
      while(game.turn===0 && game.clock<2400) session.step();
      session.setDifficulty('rookie');
      for(let i=0;i<480;i++) session.step();
      const saved={game,lastShot,liveMatch,emit};
      try {
        emit=()=>{};
        const movie=createPlayback(JSON.parse(JSON.stringify(session.recording)));
        while(movie.position<movie.duration) movie.move(movie.duration,true);
        if(game.turn<1 || JSON.stringify(game)!==JSON.stringify(saved.game)) throw Error('Skill replay diverged');
      } finally {({game,lastShot,liveMatch,emit}=saved);}
      game.score[0]=game.rules.wins-1;
      dealDamage(game.tanks[1],999);
      endTurn();
      // Hammerfall can still be resolving a strike before awarding the win.
      for(let i=0;i<600 && game.phase==='settle';i++) session.step();
      session.complete();
      showMenu();
    });
    const pilot=await profile();
    assert.equal(pilot.stats.matches,4);
    assert(Object.values(pilot.casualStats).every(level=>!level.matches));
    await tap('#home');

    // The setup draft must not carry a Casual skill into Sandbox or vice versa.
    await tap('#titleSandbox');
    await tap('[data-page=players]');
    assert.equal(await page.inputValue('#setup [name=difficulty]'),'standard');
    await page.selectOption('#setup [name=personality]','survivor');
    await page.selectOption('#setup [name=difficulty]','nightmare');
    await tap('header [data-mode=casual]');
    assert.equal(await page.textContent(setupLevel),'Rookie');
    await tap(setupLevel);
    await page.keyboard.press('End');
    assert.match(await page.textContent('.s-hint'),/Nightmare/);
    await esc();
    await tap(setupLevel);
    await tap('#setup [data-value=veteran]');
    assert.equal((await profile()).difficulty,'rookie');
    await page.selectOption('#setup [name=opponent]','local');
    assert(await page.isDisabled(setupLevel));
    await page.selectOption('#setup [name=opponent]','cpu');
    await tap('[data-page=players]');
    assert.equal(await page.inputValue('#setup [name=difficulty]'),'nightmare');
    assert.equal(await page.inputValue('#setup [name=personality]'),'survivor');
    await tap('header [data-mode=casual]');
    await tap('#setup [data-start]');
    assert.equal((await profile()).difficulty,'veteran');
    await get('dealDamage(game.tanks[1],999);endTurn();session.next(game.players)');
    assert.deepEqual(await get('[game.round,game.rules.difficulty]'),[2,'veteran']);
    await get('game.score[0]=game.rules.wins-1;dealDamage(game.tanks[1],999);endTurn();session.complete();showMenu()');
    await tap('#home');
    await page.reload();
    await tap('#titleProfile');
    assert.equal(await page.textContent(profileLevel+' p'),'1 win in 1 match');
    await tap('#profiles [data-new]');
    assert.equal(await page.textContent(profileLevel+' strong'),'Rookie');
    assert.equal(await page.textContent(profileLevel+' p'),'No matches yet');
    await esc();
    await tap('#titleDaily');
    await esc();
    await tap('#p-match');
    assert(await page.isHidden(matchLevel));
    assert.equal((await profile()).difficulty,'veteran');
    assert.deepEqual(errors,[]);
    console.log('Casual CPU skill, profiles, match totals, setup isolation and replay passed.');
  } finally { await browser.close(); }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
