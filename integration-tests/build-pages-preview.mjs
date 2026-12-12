import { cp, mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const output=join(root,'stage-output');
await mkdir(output,{recursive:false});
for(const name of [
 'integration-preview.html','gallery.html','manifest.json','GR8SKUL-HEADER-LOGO.png','gr8skul-icon.PNG',
 'catalog.json','track-order.json','track-metadata.json','sponsors.json',
 'game-actions','publisher-stage','bandcamp-mockup.html'
]){
 await cp(join(root,name),join(output,name),{recursive:true});
}
await writeFile(join(output,'_headers'),`/*
  X-Robots-Tag: noindex, nofollow
/publisher-stage/*
  X-Frame-Options: SAMEORIGIN
  Content-Security-Policy: frame-ancestors 'self'
`);
await writeFile(join(output,'_redirects'),'/ /integration-preview.html 302\n');
await writeFile(join(output,'stage-build.json'),JSON.stringify({revision:process.env.CF_PAGES_COMMIT_SHA||'local'})+'\n');
