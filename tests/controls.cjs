const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function run() {
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});
  try {
    const page=await browser.newPage({offline:true,isMobile:true,hasTouch:true,viewport:{width:844,height:390}});
    const {clock,keyboard,mouse}=page, errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await clock.install({time:new Date(10000)});
    await clock.pauseAt(new Date(15000));
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href+'?world=moon&size=massive&seed=123');
    await clock.runFor(64);

    // Sample one minimap column across a replaced ridge, live fluid changes
    // without a terrain revision, and a restart on the exact same seed.
    const map=await page.evaluate(()=>{
      const m=$('minimap'), g=m.getContext('2d'), x=110, i=Math.floor(x*game.land.length/m.width);
      function column() {
        drawNavigator();
        return g.getImageData(x,0,1,m.height).data.join();
      }
      const start=column();
      game.land=game.land.slice();
      game.land[i]=game.land[i]>600?500:700;
      const dry=column();
      game.hazards.depth[i]=200;
      const water=column();
      game.hazards.depth[i]=-200;
      const lava=column();
      restartMatch();
      shotCamera.reset();
      return {distinct:new Set([start,dry,water,lava]).size,restored:column()===start};
    });
    assert.deepEqual(map,{distinct:4,restored:true});

    // Let go of the newest drive input first. The remaining one still owns
    // the tracks, even when both were driving in the same direction.
    const drive=()=>page.evaluate(()=>game.drive);
    await keyboard.down('d');
    await keyboard.press('ArrowRight');
    assert.equal(await drive(),1);
    await keyboard.down('a');
    assert.equal(await drive(),-1);
    await keyboard.up('a');
    assert.equal(await drive(),1);
    await page.click('#right');
    assert.equal(await drive(),1);
    await keyboard.up('d');
    assert.equal(await drive(),0);
    await keyboard.down('a');
    await keyboard.down('d');
    await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
    await keyboard.up('d');
    assert.equal(await drive(),0);
    await keyboard.up('a');

    // Aim above the hull and then behind it, accounting for the mirrored pivot.
    const {above,behind}=await page.evaluate(()=>{
      const {z,tx,ty}=shotCamera.view, rect=canvas.getBoundingClientRect();
      const point=(x,y)=>[rect.left+(tx+x*z)*rect.width/W,rect.top+(ty+y*z)*rect.height/H];
      const t=current(), b=barrel({...t,dir:-1});
      return {above:point(t.x,b.pinY-150),behind:point(b.pinX-160,b.pinY-160)};
    });
    const aim=()=>page.evaluate(()=>[current().dir,current().angle]);
    await mouse.click(...above);
    assert.deepEqual(await aim(),[1,88]);
    await page.touchscreen.tap(...behind);
    assert.deepEqual(await aim(),[-1,45]);

    const protocol=await page.context().newCDPSession(page);
    const gesture=(type,...points)=>protocol.send('Input.dispatchTouchEvent',{
      type,touchPoints:points.map(([x,y],id)=>({x,y,id}))
    });
    const actions=()=>page.evaluate(()=>session.recording.events.length);
    const before=await actions();
    await gesture('touchStart',[350,180]);
    await gesture('touchMove',[352,178]);
    await gesture('touchStart',[352,178],[450,200]);
    await gesture('touchMove',[290,110],[500,210]);
    await gesture('touchEnd');
    assert(await page.evaluate(()=>!shotCamera.atFit));
    assert.equal(await actions(),before,'A little drift before pinching must not aim');
    await keyboard.press('0');
    await gesture('touchStart',[540,92]);
    await page.setViewportSize({width:390,height:844});
    await clock.runFor(64);
    await gesture('touchEnd');
    assert.equal(await actions(),before,'Rotating during a touch must cancel the old tap');
    assert.deepEqual(errors,[]);
    console.log('Overlapping drive inputs, overhead aiming, pinch and rotation passed.');
  } finally {await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
