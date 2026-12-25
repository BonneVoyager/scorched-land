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
    const effects=await page.evaluate(()=>{
      const target=document.createElement('canvas');
      target.width=W;target.height=H;
      const g=target.getContext('2d',{willReadFrequently:true}), fill=g.fillRect;
      g.imageSmoothingEnabled=false;
      let calls=0,total=0,visible=0;
      g.fillRect=function(...args) { calls++;fill.apply(this,args); };
      function draw(bounds) {
        g.save();g.resetTransform();g.clearRect(0,0,W,H);g.restore();
        calls=0;
        drawHazards(g,bounds);
        drawWorldAtmosphere(g,bounds);
        drawEnvironment(g,[],bounds);
        drawObjective(g,[],bounds);
        return new Uint32Array(g.getImageData(0,0,W,H).data.buffer);
      }
      for(const world of ['ocean','jungle','forge','glacier']) {
        resetGame(123,undefined,'',{mode:'sandbox',world,mapSize:'massive',weather:'storm',objective:'hill',seats:8});
        for(const shift of [0,.5,1]) {
          game.time=.41+shift;
          g.setTransform(1.7,0,0,1.7,(W-1.7*fieldWidth())*shift,-235.5);
          const expected=draw();
          total+=calls;
          const actual=draw(fieldBounds(g.getTransform()));
          visible+=calls;
          const bad=actual.findIndex((color,j)=>color!==expected[j]);
          if(bad!==-1) throw Error(world+' camera '+shift+' differs at '+bad%W+','+Math.floor(bad/W));
        }
      }
      return {total,visible};
    });
    assert(effects.visible<effects.total/2,'Zoomed effects should skip offscreen particles');
  } finally {await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
