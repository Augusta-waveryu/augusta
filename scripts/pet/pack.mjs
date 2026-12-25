// Deliver the reader in one HTML response. Only public, release-specific
// material belongs here. Profile, room, API and MP3 data stay outside.
import { build } from 'vite';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

export async function packReader({dir}) {
  const file = new URL('pet/index.html',dir);
  const read = path => readFile(new URL(path,file),'utf8');
  const [html,bar,css,...data] = await Promise.all([
    'index.html','../kids-bar.css','style.css','words.json','lessons.json','audio/index.json'
  ].map(read));
  const content = JSON.stringify(data.map(s=>JSON.parse(s))).replaceAll('<','\\u003c');
  const version = createHash('sha256').update(content).digest('hex').slice(0,24);
  const [bundle] = await build({
    configFile:false, publicDir:false, logLevel:'error',
    define:{'import.meta.url':'document.baseURI'},
    build:{write:false,target:'safari12',lib:{entry:'public/pet/app.js',name:'Morning',formats:['iife']}}
  });
  const js = bundle.output[0].code;
  // Fail the build rather than accidentally shipping an invalid inline script.
  if (bundle.output.length!==1 || /<\/script/i.test(js) || /<\/style/i.test(css+bar))
    throw Error('Unexpected PET bundle');
  const icon = Buffer.from(await read('icon.svg')).toString('base64');
  const result = html.replace('<img src="icon.png"', '<img src="data:image/svg+xml;base64,'+icon+'"')
    .replace(/<link rel="stylesheet" href="\/kids-bar.css">\s*<link rel="stylesheet" href="style.css[^"]*">/,
    ()=>'<style>'+bar+'\n'+css+'</style>')
    .replace(/<script type="module" src="app.js[^"]*"><\/script>/,()=>
      '<script data-course="'+version+'">'+js+'</script>\n<script type="application/json" id="petCourse">'+content+'</script>');
  if (!result.includes('id="petCourse"') || !result.includes(css)) throw Error('PET template changed');
  await writeFile(file,result);
}
