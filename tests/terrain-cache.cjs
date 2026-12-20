const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

// Repainting a small crater should issue far fewer drawing commands but
// produce exactly the same pixels as rebuilding the entire terrain.
async function run() {
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});
  try {
    const page=await browser.newPage({offline:true,reducedMotion:'reduce'});
    await page.goto(pathToFileURL(path.resolve(__dirname,'../dist/Scorched-Land.html')).href);
    await page.waitForSelector('#quick');
    const result=await page.evaluate(()=>{
      const draw=land.fillRect;
      let calls=0,total=0,partial=0;
      land.fillRect=function(...args) { calls++;draw.apply(this,args); };
      const pixels=()=>new Uint32Array(land.getImageData(0,0,fieldWidth(),H).data.buffer);
      for(const world of Object.keys(WORLD_NAMES)) {
        resetGame(123,undefined,'',{mode:'sandbox',world,mapSize:'massive',materials:true});
        terrain();
        const width=fieldWidth();
        const center=world==='pinball'?game.hazards.feature.bumpers[0].x:Math.floor(width*.3);
        explode(center,ground(center)+4,54,0);
        const i=Math.floor(center/CELL);
        game.hazards.cover[i]={kind:'road',bottom:game.land[i]+28};
        game.revision++;
        calls=0;
        terrain();
        partial+=calls;
        const actual=pixels();
        calls=0;
        repaintGround(game.map,true);
        total+=calls;
        const expected=pixels();
        const bad=actual.findIndex((color,j)=>color!==expected[j]);
        if(bad!==-1) throw Error(world+' differs at '+bad%width+','+Math.floor(bad/width));
        calls=0;
        game.hazards.cover=structuredClone(game.hazards.cover);
        game.revision++;
        terrain();
        if(calls) throw Error(world+' painted an unchanged ridge');
      }
      return {total,partial};
    });
    assert(result.partial<result.total/4,'Local updates should skip most columns');
    console.log('Terrain cache matches full repaints in all ten worlds ('+result.partial+' of '+result.total+' fills).');
  } finally {await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
