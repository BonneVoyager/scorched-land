const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function run() {
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});
  try {
    const page=await browser.newPage({offline:true});
    await page.clock.install({time:new Date(10000)});
    await page.clock.pauseAt(new Date(15000));
    await page.goto(pathToFileURL(path.resolve(__dirname,'../dist/Scorched-Land.html')).href+'?seed=123&world=glacier');
    await page.clock.runFor(64);

    // Keep the battlefield, marker and trajectory out of the comparison.
    // Normalize the actual drawn tank to face right, including track details.
    const sample=()=>page.evaluate(()=>{
      const t=current(), x=Math.round(t.x), y=Math.round(t.y);
      ctx.fillStyle='#061d34';
      ctx.fillRect(x-100,y-140,200,144);
      tank(t);
      const data=ctx.getImageData(x-100,y-140,200,144).data;
      const pixels=new Uint32Array(data.buffer);
      if(t.dir<0) for(let i=0;i<pixels.length;i+=200) pixels.subarray(i,i+200).reverse();
      const p=launch(t,t.angle,70), b=barrel(t);
      return {dir:t.dir,pixels:Array.from(pixels),
        gun:[(b.pinX-t.x)*t.dir,b.pinY-t.y,(p.x-t.x)*t.dir,p.y-t.y,p.vx*t.dir,p.vy]};
    });
    for(const [chassis,angle,paint] of [[0,73,5],[1,2,1],[2,88,0]]) {
      await page.evaluate(({chassis,angle,paint})=>{
        Object.assign(current(),{chassis,angle,color:paints[paint],gear:-1,shield:0});
      },{chassis,angle,paint});
      const before=await sample();
      await page.keyboard.press('f');
      const after=await sample();
      assert.equal(after.dir,-before.dir);
      const ink=before.pixels.filter(p=>p!==before.pixels[0]).length;
      assert(ink>3000,'Tank is visible');
      // Allow minor edge differences from Canvas rasterizing a reflected path.
      const changed=before.pixels.filter((p,i)=>p!==after.pixels[i]).length;
      assert(changed<ink*.02,'Turning changed '+changed+' tank pixels on chassis '+chassis);
      before.gun.forEach((value,i)=>assert(Math.abs(after.gun[i]-value)<1e-9,'Turning changed launch geometry'));
    }
    // A file:// atlas cannot be sampled in some browsers. Every paint still
    // needs to match its scoreboard colour when playing from index.html.
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href+'?seed=123');
    await page.clock.runFor(64);
    const colors=await page.evaluate(()=>{
      const g=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
      g.translate(100,130);
      return paints.map(color=>{
        g.clearRect(-100,-130,200,130);
        drawTankModel(g,{...current(),color});
        const pixels=g.getImageData(0,0,200,130).data;
        const rgb=parseInt(color.slice(1),16);
        let count=0;
        for(let i=0;i<pixels.length;i+=4) {
          if((pixels[i]<<16 | pixels[i+1]<<8 | pixels[i+2])===rgb) count++;
        }
        return {color,count};
      });
    });
    for(const {color,count} of colors) assert(count>300,'Missing paint '+color);
    console.log('Offline paint, mirrored tracks, gun pivot and shell launch passed on all three chassis.');
  } finally {await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
