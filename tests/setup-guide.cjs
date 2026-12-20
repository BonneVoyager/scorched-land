const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function run(){
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});
  try {
    const page=await browser.newPage({offline:true,viewport:{width:1254,height:706},hasTouch:true,reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(4000);
    const setup=page.locator('#setup');
    const hint=setup.locator('.s-hint');
    const field=k=>setup.locator('[name='+k+']');
    const tab=k=>setup.locator('[data-page='+k+']').tap();
    const help=k=>setup.locator('[data-help='+k+']').tap();
    const key=()=>hint.getAttribute('data-key');
    const picture=()=>hint.locator('canvas').evaluate(canvas=>canvas.toDataURL());
    const gameState=()=>page.evaluate(()=>JSON.stringify(game));
    await page.goto(pathToFileURL(path.resolve(__dirname,'../dist/Scorched-Land.html')).href+'?world=desert&seed=123');
    await page.tap('#maps');
    const paused=await gameState();
    await page.tap('#matchSetup');
    await field('gravity').hover();
    assert.equal(await key(),'gravity');
    const original=await picture();
    await field('gravity').fill('60');
    assert.match(await hint.textContent(),/lighter/i);
    assert.notEqual(await picture(),original);
    await field('chargeMs').focus();
    assert.equal(await key(),'chargeMs');
    assert.match(await field('chargeMs').getAttribute('aria-description'),/Space/);
    await setup.locator('[data-default]').tap();
    await tab('players');
    assert(await field('friendlyFire').isDisabled());
    await help('friendlyFire');
    assert.match(await hint.textContent(),/Two teams/);
    await setup.locator('[data-bot="1"]').focus();
    assert.equal(await key(),'bots');
    await tab('presets');
    const draft=await field('code').inputValue();
    await setup.locator('[data-recipe="1"]').focus();
    assert.equal(await key(),'recipe-1');
    await tab('arsenal');
    assert.equal(await setup.locator('.s-panel [data-help]').count(),0);
    await setup.locator('[data-topic=arm-3]').hover();
    assert.equal(await key(),'arm-3');
    assert.match(await hint.textContent(),/Salvo/);
    await setup.locator('[data-arm="1"]').focus();
    assert.equal(await key(),'arm-1');
    await setup.locator('[data-topic=arm-0]').focus();
    assert.equal(await key(),'arm-0');
    const touch=await page.context().newCDPSession(page);
    const tile=await setup.locator('[data-topic=arm-1]').boundingBox();
    await touch.send('Input.dispatchTouchEvent',{type:'touchStart',
      touchPoints:[{x:tile.x+tile.width/2,y:tile.y+tile.height/2}]});
    await page.waitForTimeout(500);
    await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    assert.equal(await key(),'arm-1');
    assert(await setup.locator('[data-arm="1"]').isChecked());
    await field('ammunition').focus();
    assert.equal(await key(),'ammunition');
    await field('stock').hover();
    assert.equal(await key(),'stock');
    await help('opponent');
    assert.equal(await key(),'opponent');
    await tab('worlds');
    await setup.locator('[data-world=paper]').hover();
    assert.match(await hint.textContent(),/crease/);
    await setup.locator('[data-world=forge]').focus();
    assert.match(await hint.textContent(),/hammer/);
    assert.equal(await setup.locator('[data-world][aria-pressed=true]').getAttribute('data-world'),'desert');

    // Inspect each visible help target without changing its associated field.
    // Discover the fields from the schema so an uncovered rule fails the test.
    const missing=await setup.evaluate(dialog=>{
      const seen=new Set(),panel=dialog.querySelector('.s-hint');
      const tab=k=>dialog.querySelector('[data-page='+k+']').click();
      const set=(name,value)=>{
        const field=dialog.querySelector('[name='+name+']');
        field.value=value;
        field.dispatchEvent(new Event('input',{bubbles:true}));
      };
      function check(){
        const targets=dialog.querySelectorAll('[data-help], [data-section=arsenal] .s-fields [data-topic]');
        for(const target of targets) {
          if(!target.getClientRects().length)continue;
          if(target.dataset.help) target.click();
          else target.dispatchEvent(new PointerEvent('pointerover',{bubbles:true,pointerType:'mouse'}));
          const name=target.dataset.help || target.dataset.topic;
          const control=target.querySelector('input,select') || target;
          if(panel.dataset.key!==name || !panel.querySelector('strong').textContent ||
              panel.querySelector('span').textContent.length<10 || panel.querySelector('canvas').hidden ||
              !control.getAttribute('aria-description')) throw Error('Incomplete hint for '+name);
          seen.add(name);
        }
      }
      for(const b of dialog.querySelectorAll('[data-page]')) {b.click();check();}
      tab('presets');
      const original=dialog.querySelector('[name=code]').value;
      tab('flight');set('wind','steady');check();
      tab('modes');set('objective','hill');check();set('objective','survival');check();
      tab('weather');set('weather','storm');check();
      for(const id of ['ocean','bell',...Object.keys(featureWorlds)]) {
        tab('worlds');dialog.querySelector('[data-world='+id+']').click();
        tab('land');check();
        if(featureWorlds[id]) {
          dialog.querySelector('[data-help=worldEffects]').click();
          if(panel.querySelector('strong').textContent!==featureLabels[id])
            throw Error('Missing world feature for '+id);
        }
      }
      const expected=Object.keys(ruleFields).filter(k=>!['world','bots','battlefield','weapons'].includes(k));
      expected.push('seed','opponent',...weapons.map((_,i)=>'arm-'+i));
      return {original,keys:expected.filter(k=>!seen.has(k))};
    });
    assert.equal(missing.original,draft);
    assert.deepEqual(missing.keys,[]);
    await help('worldEffects');
    assert(await field('worldEffects').isChecked());
    await setup.locator('label:has([name=worldEffects])').tap();
    await tab('worlds');
    assert.match(await hint.textContent(),/Ice faults disabled/);
    await setup.locator('[data-default]').tap();
    assert.match(await hint.textContent(),/glowing crack/);
    assert.equal(await gameState(),paused);
    await setup.locator('[data-start]').tap();
    assert.deepEqual(await page.evaluate(()=>[game.rules.world,game.hazards.feature.kind]),['glacier','glacier']);
    assert.deepEqual(errors,[]);
    console.log('Sandbox hints cover every setting, all weapon tiles and world features without changing the paused match.');
  } finally { await browser.close(); }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
