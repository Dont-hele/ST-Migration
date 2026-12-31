// Node DOM fixture for the actual library and native extension handlers.
const assert=require('node:assert/strict');
const src=require('node:fs').readFileSync(require('node:path').join(__dirname,'index.js'),'utf8');
function piece(a,b){
 const i=src.indexOf(a),j=src.indexOf(b,i);
 assert(i>=0&&j>i);return src.slice(i,j);
}
class El{
 constructor(tag){this.value='';this.tag=tag;this.children=[];this.style={};}
 append(...children){this.children.push(...children)}
 setAttribute(k,v){this[k]=v}
 replaceChildren(...children){this.children=children}
 all(){return [this,...this.children.flatMap(x=>x.all())]}
 get firstChild(){return this.children[0]}
 get selectedOptions(){return this.children.filter(v=>v.value===this.value)}
}
const main=new El('main'), document={createElement:t=>new El(t),querySelector:()=>main};
const test=async()=>{
 const cloudHome=document.querySelector('main'), session={},action={},stopped=false,show=()=>{},notify=(m,l)=>{if(l==='error')errors.push(m)},ask=async()=>true,editing=()=>false,dev={name:'电脑'},relayActive=false;
 let revision=0,foreground=false;const renderTransfer=()=>{};
 let actions=[],r={addons:[],alpha75:true},relayBusy=false,relayPlan=1;
 const errors=[],calls=[],requested=[];
 let progress;
 const task={id:'job',stage:2,total:2000,done:253,sent:100,reused:53,uploadAt:Date.now()-3000,pausedMs:0};
 const api=async(op,b)=>{
  assert.equal(op,'progress');assert.equal(b.taskId,task.id);
  task.pausedAt=b.shelfControl==='pause'?Date.now():0;
  return {time:{active:task}};
 };
 const call=async(_,b)=>{
  if(b.cmd==='publish'){
   assert.equal(b.speed,'fast');
   progress(task);
   const card=main.all().find(el=>el.className==='mg-transfer'&&!el.hidden);
   assert.match(card.firstChild.textContent,/12[.]6%/);
   assert.match(card.children[1].textContent,/已上传 100 B.*剩余/);
   await click('暂停上传');assert(task.pausedAt);
   await click('继续上传');assert.equal(task.pausedAt,0);
  }
  calls.push(b);
  const files=[{rel:'characters/苍.png',size:300}];
  const x={id:'lib',name:'日常',device:'手机',revision:'rev',files,folders:[],rules:[{key:'characters',mode:'all',accept:'ask',paths:[]}]};
  return {publish:x,list:{list:[{...x,count:1}]},open:x,preview:{text:'<script>unsafe</script>'},scan:{keys:['characters','worlds'],files},plan:{changes:[{type:'新增',rel:'characters/苍.png'}],token:'preview',source:'手机',target:'电脑'},apply:{changed:0}}[b.cmd];
 };
 const getRequestHeaders=()=>({}),fetch=async(url,o)=>{requested.push([url,JSON.parse(o.body)]);return {ok:true,json:async()=>({isUpToDate:false,currentCommitHash:'abcd',currentBranchName:'main'})}};
 const browserPref=()=>{},relayKey=()=>'',window={location:{reload(){}}};

 eval(piece('const moduleNames','function gitLabel')+piece('const make=', 'function publicReport')+piece('function control(', 'function drawer')+piece('function group(','function row(')+piece('async function localTransfer','button(d,bound')+piece('const note=t=>','const gate=make')+piece('function select5','let relayState')+piece('  let clearShelf','  function configureCloud')+piece('  function nativeBatch','  function showReview')+piece('  async function nativeExtension','  async function drawRelay')+`
 setupShelf();progress=a=>paintPublish(a);
 const item={id:'test',title:'扩展甲',scope:'用户',source:'github.com/a/test',state:'clean',branch:'main',revision:'abcdef'};
 const other={...item,id:'beta',source:'github.com/a/beta'};
 nativeBatch(cloudHome,[{remote:item,git:true},{remote:other,local:other,git:true}],1);
 `);
 const click=async title=>{
  const el=main.all().find(x=>x.textContent===title);
  assert(el,title);await el.onclick();assert.deepEqual(errors,[]);
 };
 await click('查看或刷新资料库');await click('打开资料库');await click('只读预览');
 assert.equal(main.all().find(x=>x.tag==='pre').textContent,'<script>unsafe</script>');
 await click('扫描本机 · 选择发布和接收范围');
 const quick=main.all().find(el=>el.className==='mg-quick');
 assert.deepEqual(quick.children.map(v=>v.textContent),['全选','清空','全部自动','全部确认']);
 await click('清空');assert.equal(main.all().find(el=>el.className==='mg-policy').textContent,'不参与');
 await click('全选');assert.equal(main.all().find(el=>el.className==='mg-counts').children.length,3);
 await click('发布或重新上传所选数据');
 await click('扫描本机 · 选择发布和接收范围');
 await click('接收端 · 预览完全覆盖本机');await click('确认初始化本机');
 assert.equal(calls.at(-1).planToken,'preview');
 await click('全部处理');
 assert.deepEqual(requested.map(v=>v[0].split('/').pop()),['install','version','update']);
 console.log('PASS mock DOM: library, plain text preview, mirror confirmation, native install/version/update');
};
test().catch(e=>{console.error(e);process.exitCode=1;});
