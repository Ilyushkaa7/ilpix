export const SIZE = 64;
export const RATES = [6, 12, 24, 30, 60, 120];
export const blank = () => Array(SIZE * SIZE).fill(null);
export const inside = (x,y) => x>=0 && y>=0 && x<SIZE && y<SIZE;
export function dot(pixels,x,y,color,size=1) { const offset=Math.floor((size-1)/2); for(let j=0;j<size;j++)for(let i=0;i<size;i++){const a=x+i-offset,b=y+j-offset;if(inside(a,b))pixels[b*SIZE+a]=color;} }
export function line(pixels,a,b,color,size=1){let x=a.x,y=a.y;const dx=Math.abs(b.x-x),sx=x<b.x?1:-1,dy=-Math.abs(b.y-y),sy=y<b.y?1:-1;let err=dx+dy;for(;;){dot(pixels,x,y,color,size);if(x===b.x&&y===b.y)break;const e=2*err;if(e>=dy){err+=dy;x+=sx;}if(e<=dx){err+=dx;y+=sy;}}}
export function fill(pixels,x,y,color){if(!inside(x,y))return;const old=pixels[y*SIZE+x];if(old===color)return;const queue=[y*SIZE+x];pixels[queue[0]]=color;while(queue.length){const n=queue.pop(),a=n%SIZE,b=Math.floor(n/SIZE);for(const [i,j]of [[a-1,b],[a+1,b],[a,b-1],[a,b+1]])if(inside(i,j)&&pixels[j*SIZE+i]===old){pixels[j*SIZE+i]=color;queue.push(j*SIZE+i);}}}
export function rect(a,b){return{x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),w:Math.abs(a.x-b.x)+1,h:Math.abs(a.y-b.y)+1};}
export function shape(pixels,a,b,color,type,size=1){const r=rect(a,b);if(type==='rect'){const c={x:b.x,y:a.y},d={x:a.x,y:b.y};line(pixels,a,c,color,size);line(pixels,c,b,color,size);line(pixels,b,d,color,size);line(pixels,d,a,color,size);}else if(type==='ellipse'){const rx=(r.w-1)/2,ry=(r.h-1)/2,cx=r.x+rx,cy=r.y+ry;if(!rx||!ry){line(pixels,a,b,color,size);return;}const steps=Math.ceil(Math.PI*2*Math.max(rx,ry)*2);let prev=null;for(let n=0;n<=steps;n++){const t=n/steps*Math.PI*2,p={x:Math.round(cx+rx*Math.cos(t)),y:Math.round(cy+ry*Math.sin(t))};if(prev)line(pixels,prev,p,color,size);prev=p;}}else line(pixels,a,b,color,size);}
export function extract(pixels,r){return Array.from({length:r.w*r.h},(_,i)=>pixels[(r.y+Math.floor(i/r.w))*SIZE+r.x+i%r.w]);}
export function eraseRegion(pixels,r){for(let y=r.y;y<r.y+r.h;y++)for(let x=r.x;x<r.x+r.w;x++)if(inside(x,y))pixels[y*SIZE+x]=null;}
export function paste(base,part,r){const result=base.slice();part.forEach((c,i)=>{const x=r.x+i%r.w,y=r.y+Math.floor(i/r.w);if(c&&inside(x,y))result[y*SIZE+x]=c;});return result;}
export function validProject(p){return p?.format==='ilpix'&&p.version===1&&p.width===SIZE&&p.height===SIZE&&typeof p.name==='string'&&RATES.includes(p.fps)&&Array.isArray(p.frames)&&p.frames.length>0&&p.frames.length<=500&&p.frames.every(f=>Array.isArray(f)&&f.length===SIZE*SIZE&&f.every(c=>c===null||(typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c))));}
