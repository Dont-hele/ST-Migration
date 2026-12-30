const assert=require('node:assert/strict');
class El{
 children=[];prepend(...x){this.children.unshift(...x)}append(...x){this.children.push(...x)} replaceChildren(...x){this.children=x} setAttribute(k,v){this[k]=v} all(){return [this,...this.children.flatMap(e=>e.all())]} click(){return this.onclick()}
}
const main=new El(),document={createElement:()=>new El(),body:{appendChild:e=>e},querySelector:()=>main},window=globalThis,store=new Map(),localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};

// Exercise the shipped handlers directly against a small in-memory DOM.
const src=require('node:fs').readFileSync(require('node:path').join(__dirname,'index.js'),'utf8');
function part(a,b){
 const start=src.indexOf(a),end=src.indexOf(b,start);
 assert(start>=0&&end>start,a);return src.slice(start,end);
}
const handlers=[
 part('function gitLabel','import { Popup'),part('const make=', 'const fmt='),
 part('function control(', 'return el;\n}')+'return el;}',
 part('function group(','function row('),part('function button(parent','button(d,bound'),
 part('function select5','let relayState'),part('  const addonKey=', '  async function pullRelay'),
 part('  async function checkRelay','  async function nativeExtension'),
 part('async function drawRelay','function configureCloud')
].join('\n');
async function runTests(){
 let dev={id:'A'},session={id:'box'},stopped=false,relayTimer,relayMessage,relayState=null,actions=[],action={},show=()=>{},notify=()=>{},ask=async()=>true,jump=()=>{},r={host:{},addons:[{scope:'ext',id:'a'}]},note=t=>make('div','',t),relayKey=()=>session.id,browserPref=()=>false,sections={9:{content:document.body.appendChild(make('section'))}},relayPanel=document.querySelector('main'),call=async()=>({folders:[],scripts:[{id:'b',name:'script'}]}),relayCall=async(cmd,o)=>{if(o){if(window.fail)throw Error('offline');window.sent=o.settings}return relayState={head:1,settings:window.sent||{addons:[],scripts:[],members:['A'],preset:{name:'p',keys:[]}}}};
 show.cfg=()=>({success:true,failure:true});window.run=()=>drawRelay(false,{presets:[]});await run();

const click=async n=>{const el=[...sections[9].content.all(),...main.all()].find(e=>e.textContent===n);assert(el,n);await (el.onclick?el:sections[9].content.all().find(e=>e.children.includes(el))).click()};
const check=n=>assert.equal(sections[9].content.all().filter(e=>e['aria-checked']==='true').length,n);
const read='读取接力设备与共享配置',create='创建共享接力组';
await click('ext/a · 未安装');await click('script');await click(read);check(2);
await run();check(2);await click('保存本机白名单');await click('script');await run();check(1);await click('恢复上次保存的本机白名单');check(2);await click(read);check(2);
window.fail=true;await click(create);check(2);assert(store.size);
window.fail=false;await click(create);check(2);assert(sent.addons[0]=='ext/a'&&sent.scripts[0]=='b'&&store.has('box:qiyu:saved')&&!store.has('box:qiyu'));
await click('script');await click(read);check(1);await click('放弃本机更改并使用已读取的配置');check(2);
await click('script');await click('ext/a · 未安装');await click(read);check(0);
session={id:'box2'};await run();await click(read);check(2);session={id:'box'};await run();check(0);

await click('恢复上次保存的本机白名单');check(2);
let relayPlan=null,editing=()=>false,relayLock=()=>{},relayBusy=false,stopRelay=false,relayHead='',reloads=0;
show.open=()=>{};window.location={reload:()=>reloads++};r.alpha72=true;
let saved;
relayCall=async(cmd,o)=>{saved={cmd,...o};return {aligned:{count:o.rows.length,backups:[]}}};
const a={scope:'用户',id:'a',state:'clean',revision:'0'.repeat(40),source:'github.com/demo/demo',branch:'main'};
const x={id:'用户/a',remote:a,git:true};
const plan={token:'token',alignment:{blocked:true,diff:[x,{...x,id:'用户/b',remote:{...a,id:'b'},git:false,bundle:true},{...x,id:'用户/c',remote:{...a,id:'c'},local:{...a,id:'c',branch:'release'}}]}};
showReview(plan);await click('批量对齐并重新检查');
assert.equal(reloads,1);assert.equal(saved.cmd,'align');assert.equal(saved.planToken,'token');
assert.deepEqual(saved.rows,[{id:'用户/a',method:'git'},{id:'用户/b',method:'direct'}]);
console.log('PASS whitelist drafts, refresh, failed submit, scope isolation, mixed Git/direct form and single refresh, branch conflict skipped');

stopRelay=false;
let relayActive=true,relayPending=false,relayDirty=1,relayDraft=false,calls=0;
relayState={joined:true,member:true,ready:true,waiting:[],owner:'A',settings:{live:true},ref:{point:'p',device:'A'},applied:'p'};
relayCall=async(cmd,o)=>{if(cmd==='publish'&&++calls<=2)return {deletion:{deleted:['example'],signature:'id'}};return relayState};
await checkRelay();assert(relayPending);assert.equal(calls,1);
await finishRelay('publish',true);assert(!relayPending);assert.equal(calls,3);
relayDirty++;await checkRelay();assert.equal(calls,4);assert.equal(relayDirty,0);
for(const state of [{joined:false},{...relayState,applied:'old'},{...relayState,deletion:{deleted:[]}}]){
 relayCall=async()=>state;relayDirty=1;
 await assert.rejects(finishRelay('publish',true));assert.equal(relayDirty,1);
}
clearInterval(relayTimer);
console.log('PASS resume after confirmed deletion, reject missing and stale acknowledgements');
}
const body=runTests.toString();
new Function('assert','document','window','localStorage','store','main', 'return (async()=>{'+handlers+body.slice(body.indexOf('{')+1,-1)+'})()')(assert,document,window,localStorage,store,main).catch(e=>{console.error(e);process.exit(1)});
