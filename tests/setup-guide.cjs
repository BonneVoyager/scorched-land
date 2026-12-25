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
    const topic=k=>setup.locator('[data-topic='+k+']');
    const fits=async label=>assert(await setup.locator('.s-fields').evaluate(el=>el.scrollHeight===el.clientHeight),
      label+' fits above the hint at '+page.viewportSize().width);
    const key=()=>hint.getAttribute('data-key');
    const neutral=async()=>{
      assert.equal(await key(),null);
      assert(await hint.isHidden());
      assert.equal(await setup.locator('[data-active], [data-help]').count(),0);
    };
    const picture=()=>hint.locator('canvas').evaluate(canvas=>canvas.toDataURL());
    const gameState=()=>page.evaluate(()=>JSON.stringify(game));
    await page.goto(pathToFileURL(path.resolve(__dirname,'../dist/Scorched-Land.html')).href+'?world=desert&seed=123');
    await page.tap('#maps');
    const paused=await gameState();
    await page.tap('#p-match');
    await page.tap('#matchSetup');
    await neutral();
    // The preview follows the draft. An individual reset must reproduce the
    // opening landscape without changing any part of the paused match.
    await tab('land');
    const preview=()=>setup.locator('aside canvas').evaluate(async canvas=>{
      await new Promise(requestAnimationFrame);
      return canvas.toDataURL();
    });
    const opening=await preview();
    await field('seed').fill('124');
    assert((await preview())!==opening);
    await setup.locator('[data-undo=seed]').tap();
    assert((await preview())===opening);
    // Exploring an option changes its two-round illustration only. Committing
    // the option must also redraw the actual field, even with the same seed.
    await tab('match');
    await field('deployment').selectOption('fixed');
    const fixed=await preview();
    await setup.getByRole('combobox',{name:'Tank positions'}).tap();
    const positions=setup.getByRole('option');
    assert.deepEqual(await positions.allTextContents(),['Fixed','Balanced','Random']);
    const examples=new Set();
    for(const option of await positions.all()) {
      await option.hover();
      assert.equal(await key(),'deployment');
      examples.add(await picture());
    }
    assert.equal(examples.size,3);
    assert.equal(await field('deployment').inputValue(),'fixed');
    assert((await preview())===fixed);
    await positions.last().tap();
    assert.equal(await field('deployment').inputValue(),'random');
    assert((await preview())!==fixed);
    await setup.locator('[data-undo=deployment]').tap();
    assert.equal(await field('deployment').inputValue(),'balanced');
    assert.equal(await gameState(),paused);
    await tab('physics');
    await neutral();
    await field('gravity').hover();
    assert.equal(await key(),'gravity');
    await setup.locator('h3').hover();
    await neutral();
    await field('gravity').hover();
    const original=await picture();
    await field('gravity').fill('60');
    assert.match(await hint.textContent(),/lighter/i);
    assert.notEqual(await picture(),original);
    const changed=setup.locator('nav [data-page=physics][data-modified]');
    assert.equal(await changed.count(),1);
    await setup.locator('[data-undo=gravity]').tap();
    assert.equal(await field('gravity').inputValue(),'100');
    assert.equal(await changed.count(),0);
    await field('chargeMs').focus();
    assert.equal(await key(),'chargeMs');
    assert.match(await field('chargeMs').getAttribute('aria-description'),/Space/);
    await setup.locator('[data-default]').tap();
    await tab('players');
    assert(await field('friendlyFire').isDisabled());
    await topic('friendlyFire').focus();
    assert.equal(await key(),'friendlyFire');
    assert.match(await topic('friendlyFire').getAttribute('aria-description'),/Two teams/);
    await field('teams').focus();
    await topic('friendlyFire').hover();
    assert.equal(await key(),'friendlyFire');
    assert.match(await hint.textContent(),/Two teams/);
    await setup.locator('[data-bot="1"]').focus();
    assert.equal(await key(),'bots');
    // The tiny roster should show each tank in the paint listed in Players.
    await field('seats').fill('8');
    await topic('bots').hover();
    assert(await hint.locator('canvas').evaluate(canvas=>{
      const g=canvas.getContext('2d');
      return [...document.querySelectorAll('#setup [data-bot]')].every((button,i)=>{
        const paint=parseInt(button.style.getPropertyValue('--paint').slice(1),16);
        const pixels=g.getImageData(i%4*40,i<4?0:35,40,22).data;
        return pixels.some((_,k)=>k%4===0 && (pixels[k]<<16|pixels[k+1]<<8|pixels[k+2])===paint);
      });
    }),'roster paint');
    await field('teams').selectOption('sides');
    await field('personality').selectOption('engineer');
    for(const viewport of [{width:490,height:380},{width:600,height:500},{width:320,height:568},
                           {width:375,height:667},{width:390,height:844},{width:768,height:1024}]) {
      await page.setViewportSize(viewport);
      await fits('Eight-tank team roster');
      assert(await setup.locator('.choice span').evaluateAll(labels=>labels.every(el=>el.scrollWidth<=el.clientWidth)),
        'Player choices are readable at '+viewport.width);
    }
    await page.setViewportSize({width:1254,height:706});
    await field('teams').selectOption('ffa');
    await field('personality').selectOption('mixed');
    await tab('match');
    await field('starter').focus();
    const fullRoster=await picture();
    await tab('players');
    await field('seats').fill('2');
    await tab('match');
    await field('starter').focus();
    assert.notEqual(await picture(),fullRoster,'First turn illustrates the current roster');
    await tab('presets');
    const draft=await field('code').inputValue();
    await setup.locator('[data-recipe="1"]').focus();
    assert.equal(await key(),'recipe-1');
    await tab('arsenal');
    await neutral();
    await setup.locator('[data-topic=arm-3]').hover();
    assert.equal(await key(),'arm-3');
    assert.match(await hint.textContent(),/Salvo/);
    await setup.locator('[data-arm="1"]').focus();
    assert.equal(await key(),'arm-1');
    await setup.locator('[data-topic=arm-0]').focus();
    assert.equal(await key(),'arm-0');
    const touch=await page.context().newCDPSession(page);
    async function hold(control) {
      const tile=await control.boundingBox();
      await touch.send('Input.dispatchTouchEvent',{type:'touchStart',
        touchPoints:[{x:tile.x+tile.width/2,y:tile.y+tile.height/2}]});
      await page.waitForTimeout(500);
      await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    }
    await hold(topic('arm-1'));
    assert.equal(await key(),'arm-1');
    assert(await setup.locator('[data-arm="1"]').isChecked());
    await field('ammunition').focus();
    assert.equal(await key(),'ammunition');
    await field('stock').hover();
    assert.equal(await key(),'stock');
    const economy=setup.locator('[data-group=economy]');
    await economy.click();
    await page.evaluate(()=>new Promise(requestAnimationFrame));
    await neutral();
    await field('shop').focus();
    assert.equal(await key(),'shop');
    await economy.tap();
    await neutral();
    assert(await field('credits').isHidden());
    await tab('match');
    await field('objective').selectOption('hill');
    for(const viewport of [{width:568,height:320},{width:844,height:390}]) {
      await page.setViewportSize(viewport);
      await tab('match');
      await topic('deployment').hover();
      await fits('Tank positions, hill points and turn timer');
      await tab('tanks');
      await fits('Tank settings');
    }
    await page.setViewportSize({width:1254,height:706});
    await tab('match');
    await field('objective').selectOption('classic');
    await tab('tanks');
    for(const id of ['gear','classPowers','abilities','fallDamage']) {
      await topic(id).hover();
      const enabled=await picture();
      await topic(id).locator('label').tap();
      assert.notEqual(await picture(),enabled,id+' off should change the illustration');
      await topic(id).locator('label').tap();
      assert.equal(await picture(),enabled);
    }
    // Holding the same label after changing it should leave the hint open.
    await hold(topic('fallDamage').locator('.s-row > span'));
    assert.equal(await key(),'fallDamage');
    assert(await field('fallDamage').isChecked());
    await tab('presets');
    await hold(topic('recipe-1'));
    assert.equal(await key(),'recipe-1');
    assert.equal(await field('code').inputValue(),draft);
    await tab('players');
    await field('opponent').focus();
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
      function neutral(section) {
        if(dialog.querySelector('[data-help], [data-active], .s-hint[data-key]'))
          throw Error('Unexpected hint on entering '+section);
      }
      function check(){
        const targets=dialog.querySelectorAll('.s-fields [data-topic]');
        for(const target of targets) {
          if(!target.getClientRects().length)continue;
          target.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerType:'mouse'}));
          const name=target.dataset.topic;
          const control=target.querySelector('input,select,button') || target;
          if(panel.dataset.key!==name || !panel.querySelector('strong').textContent ||
              panel.querySelector('span').textContent.length<10 || panel.querySelector('canvas').hidden ||
              !control.getAttribute('aria-description')) throw Error('Incomplete hint for '+name);
          seen.add(name);
        }
      }
      function expand(id) {
        const button=dialog.querySelector('[data-group='+id+']');
        if(button.getAttribute('aria-expanded')==='false') button.click();
      }
      for(const b of dialog.querySelectorAll('[data-page]')) {
        b.click();
        if(b.dataset.page==='worlds') continue; // This page previews the chosen world.
        neutral(b.dataset.page);
        check();
        for(const group of dialog.querySelectorAll('[data-group]')) {
          expand(group.dataset.group);
          neutral(group.dataset.group);
          check();
          group.click();
          neutral('closing '+group.dataset.group);
        }
      }
      tab('presets');
      const original=dialog.querySelector('[name=code]').value;
      tab('physics');set('wind','steady');check();
      tab('match');set('starter','second');
      for(const [objective,name] of [['hill','Rust'],['boss','Kiln'],['survival','Raid']]) {
        set('objective',objective);
        const opener=dialog.querySelector('[data-topic=starter] .choice');
        if(opener.textContent!==name) throw Error('Wrong first turn name for '+objective);
        check();
      }
      tab('land');expand('weather');set('weather','storm');check();
      for(const id of ['ocean','bell',...Object.keys(featureWorlds)]) {
        tab('worlds');dialog.querySelector('[data-world='+id+']').click();
        tab('land');expand('terrain');check();
        if(featureWorlds[id]) {
          dialog.querySelector('[name=worldEffects]').focus();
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
    await topic('worldEffects').hover();
    assert(await field('worldEffects').isChecked());
    await setup.locator('label:has([name=worldEffects])').tap();
    await setup.locator('label:has([name=reactions])').tap();
    await page.setViewportSize({width:320,height:568});
    for(const id of ['worldEffects','reactions']) {
      const reset=setup.locator('[data-undo='+id+']');
      assert(await reset.isVisible());
      assert(await reset.evaluate(button=>{
        const label=button.previousElementSibling;
        return label.scrollWidth<=label.clientWidth && label.querySelector('b').getBoundingClientRect().right<=button.getBoundingClientRect().left;
      }),id+' overlaps reset on a phone');
    }
    await setup.locator('[data-undo=reactions]').tap();
    assert(!await field('reactions').isChecked());
    await page.setViewportSize({width:1254,height:706});
    await tab('worlds');
    assert.match(await hint.textContent(),/Ice faults disabled/);
    await setup.locator('[data-default]').tap();
    assert.match(await hint.textContent(),/glowing crack/);

    // Browsing another world should show the same roster as Players, even
    // before committing the choice. Switching tabs must not replace the field.
    await tab('match');
    await field('deployment').selectOption('random');
    await tab('worlds');
    await setup.locator('[data-world=jungle]').tap();
    await tab('players');
    await field('seats').fill('6');
    await field('opponent').selectOption('cpu');
    await setup.locator('[data-bot="2"]').tap();
    const jungle=await preview();
    await tab('worlds');
    assert((await preview())===jungle,'World picker replaced the six-tank Jungle preview');
    const ice=setup.locator('[data-world=glacier]');
    await ice.hover();
    const six=await preview();
    assert(six!==jungle);
    assert.equal(await setup.locator('[data-world=jungle]').getAttribute('aria-pressed'),'true');
    await setup.locator('h3').hover();
    assert((await preview())===jungle,'Leaving the list must restore the selected world');
    await ice.tap();
    assert((await preview())===six,'Selecting a world must match its hover preview');
    await tab('players');
    assert.equal(await field('seats').inputValue(),'6');
    assert((await preview())===six,'World selection and Players must show the same six tanks');
    await field('seats').fill('5');
    const five=await preview();
    assert(five!==six);
    await tab('worlds');
    assert((await preview())===five,'World picker must reflect the updated five-tank roster');
    assert.equal(await gameState(),paused);
    await setup.locator('[data-start]').tap();
    assert.deepEqual(await page.evaluate(()=>[game.rules.world,game.hazards.feature.kind]),['glacier','glacier']);
    assert.equal(await page.evaluate(()=>game.rules.deployment),'random');
    assert.deepEqual(await page.evaluate(()=>[game.tanks.length,game.rules.bots]),[5,26]);
    assert.deepEqual(errors,[]);
    console.log('Sandbox hints cover every setting, all weapon tiles and world features without changing the paused match.');
  } finally { await browser.close(); }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
