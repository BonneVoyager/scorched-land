const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const {chromium}=require('playwright');

async function run() {
  const root=path.resolve(__dirname,'..');
  const app=JSON.parse(readFileSync(path.join(root,'site.webmanifest'),'utf8'));
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});
  try {
    const page=await browser.newPage({offline:true});
    for(const portable of [false,true]) {
      const file=portable?'dist/Scorched-Land.html':'index.html';
      await page.goto(pathToFileURL(path.join(root,file)).href);
      const manifest=portable?await page.evaluate(async()=>{
        const url=document.querySelector('link[rel=manifest]').href;
        if(!url.startsWith('data:')) throw Error('External manifest in portable game');
        return (await fetch(url)).json();
      }):app;
      assert.equal(manifest.name,'Scorched Land');
      assert.equal(manifest.theme_color,await page.getAttribute('meta[name=theme-color]','content'));
      assert.deepEqual(manifest.icons.map(i=>[i.sizes,i.purpose||'any']),[
        ['192x192','any'],['512x512','any'],['512x512','maskable']
      ]);
      const sizes=await page.evaluate(async ({icons,portable})=>{
        const entries=[...document.querySelectorAll('link[rel$=icon]')].map(link=>({
          src:link.href,rel:link.rel,sizes:link.sizes.value
        }));
        for(const {src,sizes} of [...entries,...icons]) {
          if(portable && !src.startsWith('data:')) throw Error('External icon in portable game');
          const image=new Image();
          image.src=src;
          await image.decode();
          if(sizes && sizes!=='any' && !sizes.split(' ').includes(image.width+'x'+image.height))
            throw Error('Incorrect icon size '+sizes);
        }
        return entries.map(e=>[e.rel,e.sizes]);
      },{icons:manifest.icons,portable});
      assert.deepEqual(sizes.filter(([kind])=>kind==='apple-touch-icon').map(([,s])=>s),
        ['152x152','167x167','180x180']);
      assert(sizes.some(([kind,s])=>kind==='icon' && s==='any'));
      assert(sizes.some(([kind])=>kind==='mask-icon'));
    }
    console.log('Browser, Apple and launcher icons decode in both offline builds.');
  } finally {await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
