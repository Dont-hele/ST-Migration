// Exercise the actual mount, scan and unlock handlers, with no browser credentials or real profile.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(require('node:path').join(__dirname,'index.js'),'utf8')
 .replace(/^import .*$/gm,'').replace(/function flight\([\s\S]*?function download\(/,'function flight(){return Object.assign(()=>{},{cfg:()=>({}),open(){}})} async function credential(){return null} function download(');
class Element{
 constructor(tag){this.tagName=tag.toUpperCase();this.style={};this.dataset={};this.children=[];this.value='';this.files=[];}
 setAttribute(k,v){this[k]=v}
 addEventListener(){}
 append(...els){for(const el of els){if(el.parent)el.parent.children=el.parent.children.filter(c=>c!==el);el.parent=this;this.children.push(el)}}
 prepend(...els){this.children.unshift(...els)}
 replaceChildren(...els){this.children=[];this.append(...els)}
 get firstChild(){return this.children[0]}
 all(){return [this,...this.children.flatMap(x=>x.all())]}
 click(){return this.onclick?.()}
 querySelectorAll(){return []}
 querySelector(tag){return this.all().find(n=>n.tagName===tag.toUpperCase())}
}
async function run({bound=true,fail='',corrupt=false}={}){
 const root=new Element('main'),notes=[],ops=[];
 const doc={readyState:'complete',createElement:t=>new Element(t),querySelector:()=>root,getElementById:()=>null};
 let fault=fail;
 const fetch=async(url,{body})=>{
  const op=JSON.parse(body).op||url.split('/').pop();ops.push(op);
  const data={scan:{device:{id:'dev',name:'手机',state:bound?'bound':'new'},version:'0.1.0-alpha.7.4',scope:'scope',format:1,protocol:3,alpha6:true,alpha63:true,alpha7:true,alpha74:true,cloud5:true,cloud52:true,time4:true,time42:true,history:[],host:{},folders:[],addons:[],issues:{}},
   vaults:{vaults:['vault']},unlock:{id:'vault',handle:'key',name:'默认',items:[]},timeStatus:{opts:{keys:[],backup:[]}},timeList:{items:[],rounds:[]},timeBeaconStatus:{opts:{presets:[],keys:[],follow:true},keys:['chats'],points:[]},storeInfo:{dir:'local'},timeRelayInfo:{scripts:[]},driveStatus:{connected:false}};
  return {ok:op!==fault,json:async()=>op===fault?{error:'临时故障'}:data[op]||{}};
 };
 const localStorage={getItem:k=>corrupt&&k.includes(':six:')?'{':null,setItem(){}};
 const ctx={console,window:{localStorage,addEventListener(){}},localStorage,document:doc,fetch,getRequestHeaders:()=>({}),toastr:new Proxy({},{get:()=>x=>notes.push(x)}),setTimeout(){},clearTimeout(){},setInterval(){},clearInterval(){},AbortController};
 vm.runInNewContext(source,ctx);
 const find=t=>root.all().find(n=>n.textContent===t);
 const click=async t=>{const b=find(t);assert(b,t+' '+notes.join('|'));await b.click()};
 assert.match(find('打开迁徙面板').className,/mg-launch/);
 const css=fs.readFileSync(require('node:path').join(__dirname,'style.css'),'utf8');
 assert.match(css,/#migration-a1 button[.]menu_button[.]mg-launch[^}]*width:100%!important/);
 for(const columns of [2,4])assert(css.includes('grid-template-columns:repeat('+columns+',minmax(0,1fr))'));
 await click('开始扫描');
 assert(!find('请先在迁徙首页扫描本机。'),notes.join('|'));
 if(!bound){assert(find('前往设备登记'));return}
 assert(find('前往解锁或创建仓库'),notes.join('|'));
 await click('解锁所选仓库');
 assert(find('仓库 · 默认 · 已解锁'),notes.join('|'));
 if(fault==='storeInfo'){
  assert(find('创建本机快照'));
  assert(find('查找其他设备的快照'));
  fault='';await click('重试读取存储位置');
 }else if(fault){
  assert(find('重试加载'),notes.join('|'));
  assert(find('打开资料库 · 手机覆盖电脑'));
  fault='';await click('重试加载');
 }
 assert(find('创建本机快照'),notes.join('|'));
 assert(find('查找其他设备的快照'),notes.join('|'));
 assert(find('打开资料库 · 手机覆盖电脑'));
 assert(!find('仓库已解锁，正在读取迁徙设置…'),notes.join('|'));
 assert.equal(ops.filter(x=>x==='scan').length,1);assert.equal(ops.filter(x=>x==='unlock').length,1);
}
(async()=>{await run();await run({bound:false});await run({fail:'timeBeaconStatus'});await run({fail:'storeInfo'});await run({corrupt:true});console.log('PASS scan and unlock, registration, local preference recovery, retry without rescanning')})().catch(e=>{console.error(e);process.exitCode=1});
