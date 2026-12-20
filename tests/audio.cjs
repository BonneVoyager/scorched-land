const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

// Tap the native audio graph in parallel with the destination. These checks
// run on a real Web Audio clock without a microphone or system volume changes.
async function run() {
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});
  try {
    const page=await browser.newPage({offline:true});
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    page.setDefaultTimeout(5000);
    await page.addInitScript(()=>{
      const connect=GainNode.prototype.connect;
      GainNode.prototype.connect=function(destination,...args) {
        if(destination===this.context.destination) {
          const tap=this.context.createAnalyser();
          connect.call(this,tap);
          const samples=new Float32Array(tap.fftSize);
          window.peak=()=>{
            tap.getFloatTimeDomainData(samples);
            return Math.max(...samples);
          };
        }
        return connect.call(this,destination,...args);
      };
    });
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
    await page.click('#titleOptions');
    await page.waitForFunction(()=>window.peak && peak()>.002);
    const silence=()=>page.waitForFunction(()=>peak()<.00005);
    const audible=()=>page.waitForFunction(()=>peak()>.002);
    for(const setting of ['music','ambience']) {
      const b=page.locator('[data-setting='+setting+']');
      await b.click();
      assert.equal(await b.getAttribute('aria-pressed'),'false');
    }
    await page.click('#preferences .sun');
    await page.click('#quick');
    await page.waitForFunction(()=>game.time>0);
    await silence();
    await page.evaluate(()=>sfx.toggleMusic());
    await audible();
    await page.evaluate(()=>sfx.toggleMusic());
    await silence();
    await page.evaluate(()=>sfx.toggleAmbience());
    await audible();
    await page.evaluate(()=>game.paused=true);
    await silence();
    await page.evaluate(()=>{
      game.paused=false;
      sfx.toggleMusic();
      const modes=['classic','boss','survival','volley','hill'];
      const forecasts=['storm','eruption','current','storm','off'];
      for(const [i,world] of Object.keys(WORLD_NAMES).entries()) {
        resetGame(939,undefined,'',{mode:'sandbox',world,
          objective:modes[i%modes.length],weather:forecasts[i%forecasts.length]});
        sfx.update(game);
      }
      sfx.update(game,true);
    });
    await audible();
    await page.evaluate(()=>{sfx.toggleMusic();sfx.toggleAmbience();});
    await silence();
    for(const cue of ['thunder','burn','collapse','eruption','fold','honey','hammer','bumper','fracture']) {
      await page.evaluate(name=>sfx.play(name),cue);
      await audible();
      await silence();
    }
    await page.evaluate(()=>{sfx.toggleMusic();sfx.toggle();sfx.play('fire');});
    await silence();
    await page.reload();
    assert.deepEqual(await page.evaluate(()=>[sfx.muted,sfx.music,sfx.ambience]),[true,true,false]);
    assert.deepEqual(errors,[]);
    console.log('Native score, world soundscapes, landmark and weather cues, pause, independent mixes and saved preferences passed.');
  } finally {await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
