// Poll the real frontend handlers with held requests and exercise the actual
// buttons while ordinary actions are disabled. No real profile or Drive data.
const assert=require('node:assert/strict');
const src=require('node:fs').readFileSync(require('node:path').join(__dirname,'index.js'),'utf8');
function piece(from,to){
 const i=src.indexOf(from),j=src.indexOf(to,i);assert(i>=0&&j>i);
 return src.slice(i,j);
}
class Element{
 constructor(){this.children=[];}
 setAttribute(k,v){this[k]=v;}
 append(...items){for(const x of items){x.parentNode=this;this.children.push(x);}}
 prepend(x){if(x.parentNode)x.parentNode.children=x.parentNode.children.filter(y=>y!==x);x.parentNode=this;this.children.unshift(x);}
 visible(){return this.hidden?[]:[this,...this.children.flatMap(x=>x.visible())];}
}
const document={createElement:()=>new Element()},view=new Element();
let relayModal=null,poll,finish,task;
let stopped=false,session={id:'box',handle:'session'},token='scan',dev={id:'pc'};
const r={alpha77:true,time42:true},show=()=>{},paintPublish=()=>{},paintReceive=()=>{},getRequestHeaders=()=>({});
const setInterval=fn=>{poll=fn;return 1;},clearInterval=id=>{if(id)poll=null;};
const reply=data=>({ok:true,json:async()=>data});
async function fetch(url,options){
 const body=JSON.parse(options.body);
 if(url.endsWith('/vault'))return new Promise(resolve=>{finish=()=>resolve(reply({}));});
 assert(url.endsWith('/progress'));assert.equal(body.watch42,true);
 if(body.shelfControl||body.keepPause){
  assert.equal(body.box,session.id);assert.equal(body.handle,session.handle);assert.equal(body.taskId||body.keepPause,task.id);
  if(body.shelfControl==='pause')task.pausedAt=Date.now();
  if(body.shelfControl==='resume')task.pausedAt=0;
  if(body.shelfControl==='cancel')task.cancelled=true;
 }
 return reply({time:{active:{...task}}});
}
const work=eval(piece('const make=','function publicReport')+piece('function control(','function switchRow(')+piece('  let actions=[],foreground=false;', '  async function localTransfer(')+'({api,strip})');
(async()=>{
 for(const [op,cmd,dir] of [
  ['cloudShelf','apply'],['cloudShelf','publish','send'],['cloudShelf','move','send'],['cloudShelf','preview'],
  ['cloudApply'],['cloudRecover'],['cloudRelay','pull'],['cloudRelay','publish','send'],['cloudRelay','align']
 ]){
  relayModal=op==='cloudRelay'?new Element():null;
  const target=relayModal||view,visible=()=>target.visible().find(x=>x.textContent===title);
  let title;
  const click=async label=>{title=label;const el=visible();assert(el,label);assert(!el.disabled);await el.onclick();};
  task={id:'request',direction:dir||'receive',transfer:true,stage:2,total:2000,done:331,reused:100,started:Date.now()-1000};
  const sending=dir==='send',kind=sending?'上传':'接收',request=work.api('vault',{op,cmd});
  await poll();
  assert(target.visible().some(x=>x.textContent?.includes('16.5%')));
  await click('暂停'+kind);assert(task.pausedAt);await poll();
  await click('继续'+kind);assert(!task.pausedAt);
  await click('取消'+kind);assert(!task.cancelled);await click('返回');
  await click('取消'+kind);await click('确认取消'+kind);assert(task.cancelled);
  task={...task,transfer:false,stage:4,cancelled:false};
  await poll();assert(!target.visible().some(el=>el.onclick));
  finish();await request;assert(work.strip.el.hidden);
 }
 console.log('PASS real polling, pause, keepalive, resume, confirmed cancel, commit guard and relay modal across 9 frontend flows');
})().catch(e=>{console.error(e);process.exitCode=1;});
