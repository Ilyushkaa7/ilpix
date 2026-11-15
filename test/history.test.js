import test from 'node:test';
import assert from 'node:assert/strict';
import {History} from '../src/history.js';
import {blank,validProject,fill,line,extract,paste,eraseRegion} from '../src/core.js';
const create=()=>({project:{format:'ilpix',version:1,width:64,height:64,name:'Работа',fps:12,frames:[blank(),blank()]},ids:['a','b'],current:'a'});
function draw(state,history,id,index,color){const before=structuredClone(state);state.project.frames[state.ids.indexOf(id)][index]=color;state.current=id;history.record(before,state,id);}
test('local undo and redo affect only the selected frame; global undo follows time',()=>{
 const h=new History(),s=create();draw(s,h,'a',0,'#ff0000');draw(s,h,'b',0,'#00ff00');draw(s,h,'a',1,'#0000ff');
 let next=h.step(s,'b');assert.equal(next.project.frames[1][0],null);assert.equal(next.project.frames[0][1],'#0000ff');assert.equal(next.current,'b');
 next=h.step(next);assert.equal(next.project.frames[0][1],null);assert.equal(next.project.frames[0][0],'#ff0000');
 next=h.step(next,'b',true);assert.equal(next.project.frames[1][0],'#00ff00');assert.equal(next.project.frames[0][1],null);
 next=h.step(next,null,true);assert.equal(next.project.frames[0][1],'#0000ff');
});
test('drawing history stays with a reordered frame and sorting does not restore locally undone pixels',()=>{
 const h=new History(),s=create();draw(s,h,'a',3,'#ff0000');const before=structuredClone(s);s.ids.reverse();s.project.frames.reverse();h.record(before,s);
 let next=h.step(s,'a');assert.equal(next.project.frames[1][3],null);assert.deepEqual(next.ids,['b','a']);
 next=h.step(next);assert.deepEqual(next.ids,['a','b']);assert.equal(next.project.frames[0][3],null);
 next=h.step(next,'a',true);assert.equal(next.project.frames[0][3],'#ff0000');
});
test('global deletion undo restores frame contents and its local history',()=>{
 const h=new History(),s=create();draw(s,h,'b',4,'#e58a61');const before=structuredClone(s);s.ids.pop();s.project.frames.pop();s.current='a';h.record(before,s);
 let next=h.step(s);assert.deepEqual(next.ids,['a','b']);assert.equal(next.project.frames[1][4],'#e58a61');next=h.step(next,'b');assert.equal(next.project.frames[1][4],null);
});
test('reset undo preserves a project; a new edit removes obsolete redo',()=>{
 const h=new History(),s=create();draw(s,h,'a',8,'#6b5cdb');const before=structuredClone(s);s.ids=['new'];s.current='new';s.project.frames=[blank()];s.project.name='Новая';h.record(before,s);
 let next=h.step(s);assert.deepEqual(next.ids,['a','b']);assert.equal(next.project.name,'Работа');assert.equal(next.project.frames[0][8],'#6b5cdb');
 draw(next,h,'a',9,'#ffffff');assert.equal(h.available(null,true),false);
});
test('unchanged gestures do not create an undo step',()=>{const h=new History(),s=create();assert.equal(h.record(s,s,'a'),false);assert.equal(h.available(),false);});
test('ilpix round-trip and invalid file rejection',()=>{
 const p=create().project;assert.ok(validProject(JSON.parse(JSON.stringify(p))));
 for(const mutate of [q=>q.width=32,q=>q.fps=25,q=>q.frames=[],q=>q.frames[0][0]='red',q=>q.frames[0].pop(),q=>q.name=null]){const q=structuredClone(p);mutate(q);assert.equal(validProject(q),false);}
});
test('selection shifts leave the source frame and transparent background intact',()=>{
 const source=blank();source[65]='#6b5cdb';source[66]='#ffffff';const original=source.slice(),r={x:1,y:1,w:2,h:1},part=extract(source,r),base=source.slice();eraseRegion(base,r);const next=paste(base,part,{...r,x:4});assert.deepEqual(source,original);assert.equal(next[65],null);assert.equal(next[68],'#6b5cdb');assert.equal(next[69],'#ffffff');assert.equal(next[0],null);
});
test('fill respects a closed outline',()=>{const p=blank();for(const [a,b]of [[{x:1,y:1},{x:5,y:1}],[{x:5,y:1},{x:5,y:5}],[{x:5,y:5},{x:1,y:5}],[{x:1,y:5},{x:1,y:1}]])line(p,a,b,'#000000');fill(p,3,3,'#ff0000');assert.equal(p[3*64+3],'#ff0000');assert.equal(p[0],null);assert.equal(p[65],'#000000');});
