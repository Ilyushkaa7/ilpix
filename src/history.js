const clone=value=>structuredClone(value);
// Stable frame IDs keep drawing history attached to a frame after reordering.
// Pixel patches let a local undo coexist with later edits on other frames.
export class History {
 constructor(limit=100){this.entries=[];this.redos=[];this.limit=limit;}
 record(before,after,scope=null){
  const patch={frames:[],meta:[],order:null,current:[before.current,after.current]},a=new Map(before.ids.map((id,i)=>[id,before.project.frames[i]])),b=new Map(after.ids.map((id,i)=>[id,after.project.frames[i]]));
  for(const id of new Set([...a.keys(),...b.keys()])){
   const first=a.get(id),last=b.get(id);
   if(!first||!last)patch.frames.push({id,first:clone(first),last:clone(last)});
   else{const pixels=[];for(let i=0;i<first.length;i++)if(first[i]!==last[i])pixels.push([i,first[i],last[i]]);if(pixels.length)patch.frames.push({id,pixels});}
  }
  for(const key of ['name','fps'])if(before.project[key]!==after.project[key])patch.meta.push([key,before.project[key],after.project[key]]);
  if(JSON.stringify(before.ids)!==JSON.stringify(after.ids))patch.order=[before.ids.slice(),after.ids.slice()];
  if(!patch.frames.length&&!patch.meta.length&&!patch.order)return false;
  this.entries=this.entries.filter(e=>e.applied);this.redos=[];this.entries.push({patch,scope,applied:true});if(this.entries.length>this.limit)this.entries.shift();return true;
 }
 available(scope=null,redo=false){return (redo?this.redos:this.entries).some(e=>(redo?!e.applied:e.applied)&&(scope===null||e.scope===scope));}
 step(state,scope=null,redo=false){
  const source=redo?this.redos:this.entries,entry=source.findLast(e=>(redo?!e.applied:e.applied)&&(scope===null||e.scope===scope));if(!entry)return null;
  const result=clone(state),p=entry.patch,direction=redo?1:0,frames=new Map(result.ids.map((id,i)=>[id,result.project.frames[i]]));
  for(const f of p.frames){if(f.pixels){const data=frames.get(f.id);if(data)for(const [i,first,last]of f.pixels)data[i]=redo?last:first;}else{const data=redo?f.last:f.first;if(data)frames.set(f.id,clone(data));else frames.delete(f.id);}}
  for(const [key,first,last]of p.meta)result.project[key]=redo?last:first;
  const order=p.order?p.order[direction]:result.ids;result.ids=order.filter(id=>frames.has(id));for(const id of frames.keys())if(!result.ids.includes(id))result.ids.push(id);
  result.project.frames=result.ids.map(id=>frames.get(id));
  const active=scope??p.current[direction];result.current=result.ids.includes(active)?active:result.ids[Math.max(0,state.ids.indexOf(state.current)-1)]||result.ids[0];
  entry.applied=redo;if(redo)this.redos.splice(this.redos.indexOf(entry),1);else this.redos.push(entry);return result;
 }
}
