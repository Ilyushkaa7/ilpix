// GIF89a. Literal LZW blocks reset before the dictionary needs 10-bit codes.
// Exact palette for <=255 colours; a 6×7×6 colour cube otherwise.
export function encodeGif(frames,fps,width=64,height=64){
 if(!frames.length||frames.some(f=>f.length!==width*height)||!Number.isFinite(fps)||fps<=0)throw new Error('Invalid animation');
 const colors=[...new Set(frames.flat().filter(Boolean))],exact=colors.length<=255,map=new Map(),palette=[[0,0,0]];
 if(exact)colors.forEach((c,i)=>{map.set(c,i+1);palette.push([1,3,5].map(n=>parseInt(c.slice(n,n+2),16)));});
 else for(let r=0;r<6;r++)for(let g=0;g<7;g++)for(let b=0;b<6;b++)palette.push([Math.round(r*255/5),Math.round(g*255/6),Math.round(b*255/5)]);
 const bytes=[],put=(...v)=>{bytes.push(...v);},word=v=>put(v&255,(v>>8)&255),str=s=>{for(const c of s)put(c.charCodeAt(0));};
 str('GIF89a');word(width);word(height);put(0xf7,0,0);for(let i=0;i<256;i++)put(...(palette[i]||[0,0,0]));put(0x21,0xff,11);str('NETSCAPE2.0');put(3,1,0,0,0);
 const index=c=>{if(!c)return 0;if(exact)return map.get(c);const r=parseInt(c.slice(1,3),16),g=parseInt(c.slice(3,5),16),b=parseInt(c.slice(5,7),16);return 1+Math.round(r*5/255)*42+Math.round(g*6/255)*6+Math.round(b*5/255);};
 let totalDelay=0;
 frames.forEach((frame,n)=>{
  const target=Math.round((n+1)*100/fps),delay=Math.max(1,target-totalDelay);totalDelay+=delay;
  put(0x21,0xf9,4,9);word(delay);put(0,0,0x2c);word(0);word(0);word(width);word(height);put(0,8);
  const data=[];let bits=0,count=0;const code=v=>{bits|=v<<count;count+=9;while(count>=8){data.push(bits&255);bits>>>=8;count-=8;}};
  for(let start=0;start<frame.length;start+=200){code(256);for(let i=start;i<Math.min(start+200,frame.length);i++)code(index(frame[i]));}code(257);if(count)data.push(bits&255);
  for(let i=0;i<data.length;i+=255){const block=data.slice(i,i+255);put(block.length,...block);}put(0);
 });put(0x3b);return new Uint8Array(bytes);
}
