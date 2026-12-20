// Optional asset refresh after changing a source illustration.
// Run `node tools/scenery.mjs` with libavif's avifenc installed, then
// commit the new variants. Normal builds and offline play need only PNGs.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const html=readFileSync(root+'index.html','utf8');
const sources=html.matchAll(/<source type="image\/avif" srcset="([^"]+)">\s*<img id="[^"]+" src="([^"]+)"/g);
mkdirSync(root+'assets/avif',{recursive:true});
for(const [,out,original] of sources) {
  // Retain full chroma resolution for sharp edges on pixel artwork.
  execFileSync('avifenc',['-q','85','-s','6','-y','444','-j','4',original,out],{cwd:root});
  console.log(out,statSync(root+out).size,'bytes');
}
