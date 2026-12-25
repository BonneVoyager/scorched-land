const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function run() {
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});
  try {
    const page=await browser.newPage({offline:true,reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    page.setDefaultTimeout(6000);
    const site='https://example.test/scorched-land/';
    const loading=page.locator('#loading');
    const retry=loading.locator('button');
    const inert=()=>page.locator('main').evaluate(el=>el.inert);
    const ready=async()=>{
      await loading.waitFor({state:'hidden'});
      await page.locator('#quick').waitFor();
      assert.equal(await inert(),false);
    };

    // Serve the game under a project path, holding one image until we
    // can inspect real progress without relying on a fixed network delay.
    let release,failOnce=false;
    const images=[];
    const gate=new Promise(resolve=>{release=resolve;});
    await page.route(site+'**',async route=>{
      const file=new URL(route.request().url()).pathname.slice('/scorched-land/'.length);
      if(route.request().resourceType()==='image') images.push(file);
      if(/\/sky-glacier\.(avif|png)$/.test(file)) {
        await gate;
        if(failOnce) {
          failOnce=false;
          return route.abort();
        }
      }
      return route.fulfill({path:path.resolve(__dirname,'..',file||'index.html')});
    });
    await page.goto(site,{waitUntil:'domcontentloaded'});
    await loading.waitFor();
    await page.waitForFunction(()=>{
      const bar=document.querySelector('#loading [role=progressbar]');
      const now=Number(bar?.getAttribute('aria-valuenow'));
      return now>0 && now<Number(bar.getAttribute('aria-valuemax')||100);
    });
    assert.equal(await inert(),true);
    assert(await retry.isHidden());
    await page.keyboard.press('Enter');
    release();
    await ready();
    assert(images.includes('assets/avif/sky-glacier.avif'));
    assert(!images.includes('assets/art/sky-glacier.png'),'Do not also fetch the PNG fallback');
    await page.click('#quick');
    assert(await page.locator('#title').isHidden());

    failOnce=true;
    await page.reload({waitUntil:'domcontentloaded'});
    await retry.waitFor();
    assert.equal(await inert(),true);
    await retry.click();
    await ready();

    // The portable loader must appear before the first large embedded
    // image, including on machines too fast to catch it with a screenshot.
    await page.addInitScript(()=>{
      window.loadCheck={early:false,progress:[]};
      const observer=new MutationObserver(records=>{
        if(document.querySelector('#loading .load-logo canvas') && !document.getElementById('atlas'))
          loadCheck.early=true;
        for(const record of records) if(record.attributeName==='aria-valuenow' &&
            record.target.classList.contains('load-track')) loadCheck.progress.push(Number(record.oldValue));
        if(!document.getElementById('loading') && loadCheck.progress.length) observer.disconnect();
      });
      observer.observe(document,{subtree:true,childList:true,attributeFilter:['aria-valuenow'],attributeOldValue:true});
    });
    await page.goto(pathToFileURL(path.resolve(__dirname,'../dist/Scorched-Land.html')).href);
    await ready();
    const {early,progress}=await page.evaluate(()=>loadCheck);
    assert(early,'Show the loading artwork before parsing embedded PNG data');
    const steps=(await page.locator('#art img').count())+2;
    assert.deepEqual(progress,Array.from({length:steps},(_,i)=>Math.round(i*100/steps)));
    assert.deepEqual(errors,[]);
    console.log('Loading progress, input gating, title launch and failed asset retry passed.');
  } finally {await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
