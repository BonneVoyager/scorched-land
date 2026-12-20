// Rebuild the checked-in icons only when the two pixel-art SVGs change.
// Use the project's browser to rasterize, keeping npm run build browser-free.
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const icons=new URL('../assets/icons/',import.meta.url);
const read=name=>readFileSync(new URL(name+'.svg',icons),'utf8');
const favicon=read('favicon'), scene=read('battlefield');
const maskable=scene.replace('id="tank"','id="tank" transform="translate(32 48) scale(.75) translate(-32 -48)"');
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});

try {
  const page=await browser.newPage({offline:true});
  async function render(svg,size,name) {
    const png=await page.evaluate(async ({svg,size,opaque})=>{
      const img=new Image();
      img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
      await img.decode();
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=size;
      canvas.getContext('2d',{alpha:!opaque}).drawImage(img,0,0,size,size);
      return canvas.toDataURL('image/png').split(',')[1];
    },{svg,size,opaque:svg!==favicon});
    const bytes=Buffer.from(png,'base64');
    if(name) writeFileSync(new URL(name+'.png',icons),bytes);
    return bytes;
  }

  // An ICO directory followed by one PNG frame per native browser size.
  const sizes=[16,32,48], header=Buffer.alloc(6+16*sizes.length);
  const frames=[header];
  header.writeUInt16LE(1,2);
  header.writeUInt16LE(sizes.length,4);
  let offset=header.length;
  for(const [i,size] of sizes.entries()) {
    const bytes=await render(favicon,size,size<=32?'favicon-'+size:null);
    const pos=6+16*i;
    header[pos]=header[pos+1]=size;
    header.writeUInt16LE(1,pos+4);
    header.writeUInt16LE(32,pos+6);
    header.writeUInt32LE(bytes.length,pos+8);
    header.writeUInt32LE(offset,pos+12);
    offset+=bytes.length;
    frames.push(bytes);
  }
  writeFileSync(new URL('../favicon.ico',import.meta.url),Buffer.concat(frames));

  for(const size of [152,167,180]) await render(scene,size,'apple-touch-icon'+(size===180?'':'-'+size));
  for(const size of [192,512]) await render(scene,size,'icon-'+size);
  await render(maskable,512,'maskable-512');
} finally { await browser.close(); }
