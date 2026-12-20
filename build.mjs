// Bundle the game as a portable HTML file using the same entry point as local play.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import simulation from './src/simulation/source.cjs';

const root = new URL('.', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const data = (url, type) => 'data:'+type+';base64,'+readFileSync(url).toString('base64');
const page = read('index.html');
const styles = /<link rel="stylesheet" href="([^"]+)">/g;
const scripts = /<script defer src="([^"]+)"><\/script>/g;
const types = {svg:'image/svg+xml',png:'image/png',ico:'image/x-icon'};
const icon = path => data(new URL(path,root),types[path.split('.').pop()]);

// The standalone file can be renamed or moved. Let its own document URL
// supply the launch URL and scope, and keep every launcher icon in the file.
const manifest = JSON.parse(read('site.webmanifest'));
delete manifest.start_url;
delete manifest.scope;
for(const entry of manifest.icons) entry.src=icon(entry.src);
const inlineManifest = 'data:application/manifest+json;base64,'+Buffer.from(JSON.stringify(manifest)).toString('base64');

// Resolve font paths relative to their stylesheet, just like the browser.
const sheets = [...page.matchAll(styles)];
const css = sheets.map(([,path]) => {
  const sheet = new URL(path, root);
  return read(sheet).replace(/url\(([^)]+\.woff2)\)/g,
    (_,font) => 'url('+data(new URL(font, sheet),'font/woff2')+')');
}).join('\n');
const files = Array.from(page.matchAll(scripts), ([,path]) => ({path, source:read(path)}));
const joinScripts = list => list.map(file => file.source).join('\n');
if (joinScripts(files.filter(file => file.path.startsWith('src/simulation/'))) !== simulation) {
  throw new Error('Simulation scripts in index.html must match src/simulation/source.cjs in order.');
}

const html = page
  .replace(/href="(favicon\.ico|assets\/icons\/[\w.-]+)"/g, (_,path) => 'href="'+icon(path)+'"')
  .replace('href="site.webmanifest"', 'href="'+inlineManifest+'"')
  .replace(sheets[0][0], () => '<style>'+css+'</style>')
  .replace(styles, '')
  .replace(scripts, '')
  // Embed one copy of each original, independent of browser codec support.
  .replace(/<source type="image\/avif" srcset="assets\/avif\/[\w-]+\.avif">/g, '')
  .replace(/src="((?:assets\/art|concepts\/worlds-06-10)\/[\w-]+\.png)"/g, (_,path) => 'src="'+data(new URL(path,root),'image/png')+'"')
  .replace('</body>', () => '<script>\n'+joinScripts(files)+'\n</script>\n<!--\n'+read('assets/fonts/OFL.txt')+'\n-->\n</body>');

mkdirSync(new URL('dist/', root), {recursive:true});
writeFileSync(new URL('dist/Scorched-Land.html', root), html);
