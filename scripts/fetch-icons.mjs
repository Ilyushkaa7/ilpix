import {mkdir,writeFile} from 'node:fs/promises';
const names=['pencil','eraser','paint-bucket','pipette','slash','square','circle','scan','undo-2','redo-2','plus','copy','trash-2','play','pause','x','moon','sun','folder-open','download','film','rotate-ccw','arrow-right','arrow-left','arrow-up','arrow-down','check','zoom-in','zoom-out'];
await mkdir(new URL('../src/icons/',import.meta.url),{recursive:true});
await Promise.all(names.map(async n=>{const r=await fetch(`https://raw.githubusercontent.com/lucide-icons/lucide/0.468.0/icons/${n}.svg`);if(!r.ok)throw new Error(n+': '+r.status);await writeFile(new URL(`../src/icons/${n}.svg`,import.meta.url),await r.text());}));
const license=await fetch('https://raw.githubusercontent.com/lucide-icons/lucide/0.468.0/LICENSE');if(!license.ok)throw new Error('License download failed');await writeFile(new URL('../src/icons/LICENSE',import.meta.url),await license.text());
console.log(`Downloaded ${names.length} Lucide icons and license`);
