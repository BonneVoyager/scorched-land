const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function run() {
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});
  try {
    const page=await browser.newPage({offline:true,viewport:{width:1254,height:706},hasTouch:true,reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    page.setDefaultTimeout(4000);
    const setup=page.locator('#setup');
    const trigger=name=>setup.locator('[data-topic='+name+'] [role=combobox]');
    const field=name=>setup.locator('[name='+name+']');
    const list=page.locator('dialog[open] [role=listbox]:visible');
    const option=value=>list.locator('[role=option][data-value='+value+']');
    const supplies=trigger('supplies');
    const hint=setup.locator('.s-hint');
    const press=key=>page.keyboard.press(key);
    await page.goto(pathToFileURL(path.resolve(__dirname,'../dist/Scorched-Land.html')).href);
    await page.click('#titleSandbox');
    await setup.locator('[data-page=land]').click();

    // Hover updates the guide while the current choice stays checked.
    await supplies.click();
    assert.equal(await supplies.getAttribute('aria-expanded'),'true');
    await option('frequent').hover();
    assert.match(await hint.textContent(),/every 2 turns/i);
    await option('off').hover();
    assert.match(await hint.textContent(),/no supply crates/i);
    assert.equal(await option('standard').getAttribute('aria-selected'),'true');
    assert.equal(await field('supplies').inputValue(),'standard');
    await press('Escape');
    assert(await setup.isVisible() && await list.isHidden());
    assert.equal(await supplies.getAttribute('aria-expanded'),'false');
    assert.equal(await field('supplies').inputValue(),'standard');

    await supplies.focus();
    await press('Enter');
    await press('ArrowDown');
    assert.match(await hint.textContent(),/every 2 turns/i);
    assert.equal(await field('supplies').inputValue(),'standard');
    await press('Enter');
    assert.equal(await field('supplies').inputValue(),'frequent');
    assert(await list.isHidden());
    await supplies.click();
    await option('off').hover();
    await setup.locator('h2').click();
    assert(await list.isHidden());
    assert.equal(await field('supplies').inputValue(),'frequent');

    // Mixed describes individual assignments and cannot be picked directly.
    await setup.locator('[data-page=players]').click();
    await field('seats').fill('4');
    await setup.locator('[data-bot="2"]').click();
    assert.equal(await field('opponent').inputValue(),'mixed');
    await trigger('opponent').click();
    assert.equal(await option('mixed').count(),0);
    await option('local').click();
    assert(await trigger('difficulty').isDisabled());

    await page.setViewportSize({width:390,height:844});
    await setup.locator('[data-page=land]').tap();
    await supplies.tap();
    const box=await list.boundingBox(), help=await hint.boundingBox();
    assert(box.x>=0 && box.x+box.width<=390 && box.y>=0 && box.y+box.height<=help.y,
      'The touch menu must fit above the illustrated guide');
    const touch=await page.context().newCDPSession(page);
    const off=await option('off').boundingBox();
    await touch.send('Input.dispatchTouchEvent',{type:'touchStart',
      touchPoints:[{x:off.x+off.width/2,y:off.y+off.height/2}]});
    await page.waitForTimeout(500);
    await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    assert.match(await hint.textContent(),/no supply crates/i);
    assert(await list.isVisible());
    assert.equal(await field('supplies').inputValue(),'frequent');
    await option('off').tap();
    assert.equal(await field('supplies').inputValue(),'off');
    await setup.locator('[data-back]').tap();
    await page.tap('#titleModes');
    await page.tap('#modeBook [role=combobox]');
    await option('local').tap();
    assert.equal(await page.inputValue('#partners'),'local');
    await press('Escape');
    await page.tap('#titleEditor');
    const world=page.locator('#editor header>.choice');
    const original=await page.inputValue('#editor [data-world]');
    const other=original==='moon'?'jungle':'moon';
    await world.tap();
    await option(other).tap();
    assert.equal(await page.inputValue('#editor [data-world]'),other);
    await page.tap('#editor [data-undo]');
    assert.equal(await page.inputValue('#editor [data-world]'),original);
    assert.equal(await world.textContent(),await page.locator('#editor [data-world] option:checked').textContent());
    assert.deepEqual(errors,[]);
    console.log('Dropdown previews, cancel, keyboard, team assignments, touch and editor undo passed.');
  } finally {await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
