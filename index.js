const moduleNames={characters:'角色卡',chats:'聊天记录',groups:'群聊','group chats':'群聊记录',worlds:'世界书','User Avatars':'用户头像',themes:'主题',backgrounds:'背景',QuickReplies:'快捷回复',assets:'素材',user:'用户资源',movingUI:'界面布局',context:'上下文模板',instruct:'指令模板',sysprompt:'系统提示词',reasoning:'推理模板','@personas':'用户人设','@regex':'正则表达式','@model':'模型参数','@preset':'当前预设','@world':'全局世界书','@extensions':'扩展配置','~root':'酒馆根目录 · 字体与素材','~local':'用户目录 · 其他素材'};
function friendly(rel){
 const [k,...p]=rel.split('/');
 const title=moduleNames[k]||k.replace(/ Settings$/,' 预设').replace(/^@enabled:/,'扩展开关 · ').replace(/^@script:/,'酒馆助手脚本 · ');
 return [title,...p.map(v=>v.replace(/\.(jsonl?|png)$/i,''))].join(' · ');
}
function gitLabel(a){
 if(!a)return '缺少';
 return [a.version,a.branch===undefined?'':a.branch||'分离 HEAD',a.source||'来源未识别',({clean:'无本地修改',dirty:'有本地修改',none:'非 Git 安装',broken:'仓库异常',unknown:'检测失败'})[a.state]||'旧记录 · 请重扫',a.reason].filter(Boolean).join(' · ');
}
import { Popup, POPUP_RESULT, POPUP_TYPE } from '../../../popup.js';
import { getRequestHeaders } from '../../../../script.js';
const make=(tag,cls='',txt='')=>{
 const el=document.createElement(tag);el.className=cls;el.textContent=txt;return el;
};
const fmt=n=>{let i=0;while(n>=1024&&i<3){i++;n/=1024;}return Number(n.toFixed(2))+' '+['B','KiB','MiB','GiB'][i];};
function publicReport({format,nest,at,host,folders,addons,issues}){
 return {format,nest,at,host,folders,addons:addons.map(({code,dirty,entries,...a})=>a),issues};
}
function compare(a,b){
 const valid=s=>typeof s==='string'&&s.length<=512;
 const sized=s=>Number.isSafeInteger(s)&&s>=0;
 if(b?.format!==1||!valid(b.host?.version)||!valid(b.host.platform)||!valid(b.host.node)||
 !Array.isArray(b.addons)||b.addons.length>2000||!b.addons.every(x=>valid(x.id)&&valid(x.scope)&&valid(x.version))||
 !Array.isArray(b.folders)||b.folders.length>2000||!b.folders.every(x=>valid(x.key)&&sized(x.bytes)&&sized(x.files)))throw Error();
 const out=[['运行环境',a.host.platform+' → '+b.host.platform],['酒馆版本',a.host.version+' → '+b.host.version],['Node.js',a.host.node+' → '+b.host.node]];
 const left=a.host.git,right=b.host.git;
 out.push(['兼容性',a.host.version!==b.host.version?'酒馆版本不同，数据兼容性待验证':!left||!right?'提交信息不足':left.commit!==right.commit?'同版本不同提交':'提交相同，仍需核对补丁及扩展']);
 if(left&&right&&valid(right.commit))out.push(['提交',left.commit+' → '+right.commit]);
 const map=r=>new Map(r.addons.map(x=>[(x.scope==='后端'?'S':'F')+x.id,x]));
 const x=map(a),y=map(b),changes=[],local=[],remote=[];
 let matches=0;
 for(const [k,i] of x){
  const j=y.get(k);
  if(j&&valid(i.source)&&valid(j.source)&&i.source!==j.source)out.push(['仓库来源 · '+i.id,(i.source||'未识别')+' → '+(j.source||'未识别')]);
  if(!j)local.push(i.id);
  else if(i.version==='未知'||i.version!==j.version||i.scope!==j.scope)
   changes.push([i.id,i.version+' → '+j.version+(i.scope!==j.scope?' · 安装范围不同':'')]);
  else matches++;
 }
 for(const [k,j] of y)if(!x.has(k))remote.push(j.id);
 out.push(['同名组件',matches+changes.length+' 个 · 需核对 '+changes.length+' 个'],...changes,['仅本机 · '+local.length,local.join('、')||'无'],['仅导入端 · '+remote.length,remote.join('、')||'无']);
 if(left&&Array.isArray(right?.changes)&&right.changes.length<=2000&&right.changes.every(x=>valid(x.file))){
  const lm=left.changes.map(x=>x.file),rm=right.changes.map(x=>x.file);
  out.push(['仅本机改动',lm.filter(x=>!rm.includes(x)).join('、')||'无'],['仅导入端改动',rm.filter(x=>!lm.includes(x)).join('、')||'无']);
 }
 const m=new Map(a.folders.map(f=>[f.key,f])),n=new Map(b.folders.map(f=>[f.key,f]));
 const desc=f=>f?fmt(f.bytes)+' / '+f.files:'未列出';
 for(const k of new Set([...m.keys(),...n.keys()])){
  if(m.get(k)?.bytes!==n.get(k)?.bytes||m.get(k)?.files!==n.get(k)?.files)out.push([k,desc(m.get(k))+' → '+desc(n.get(k))]);
 }
 return out;
}
const version='0.1.0-alpha.7.8';
const compatible=r=>r.protocol===3||(r.protocol==null&&r.nest==='0.1.0-alpha.3');
function notify(message,level='success'){
 if(!message||message==='已取消')return;
 if(/^请|^两次/.test(message))level='warning';
 toastr[level](message,'迁徙',{escapeHtml:true,timeOut:level==='error'?6500:3500});
}
async function ask(text){
 return (await Popup.show.confirm('迁徙',text))===POPUP_RESULT.AFFIRMATIVE;
}
function control(title,fn,cls=''){
 const btn=make('button','menu_button '+cls,title);btn.type='button';btn.onclick=fn;return btn;
}
// One control strip follows the active job in either mount and the relay dialog.
// These buttons stay enabled while normal actions are locked during a transfer.
function transferStrip(run){
 const el=make('section','mg-transfer mg-transfer77');
 const line=make('strong'),bar=make('progress'),detail=make('div','mg-metrics77'),tip=make('div','mg-metrics77'),tools=make('div','mg-actions77'),error=make('div','mg-warn');
 bar.max=100;bar.setAttribute('aria-label','本次传输进度');
 let task,busy=false,confirming=false;
 const pause=control('暂停接收',()=>send(task?.pausedAt?'resume':'pause'),'mg-wide');
 const stop=control('取消接收',()=>{if(!confirming){confirming=true;draw(task);}else return send('cancel');},'mg-wide');
 const back=control('返回',()=>{confirming=false;draw(task);},'mg-wide');
 tools.append(pause,stop,back);el.append(line,bar,detail,tools,tip,error);el.hidden=true;
 async function send(command){
  if(busy||!task?.transfer||task.cancelled)return;
  const id=task.id;confirming=false;busy=true;error.textContent='';draw(task);
  try{
   const result=await run(command,task);
   if(task?.id===id&&result?.id===id)draw(result);
  }catch(e){if(task?.id===id)error.textContent=e.message;}
  finally{busy=false;if(task?.id===id)draw(task);}
 }
 function draw(a){
  if(a?.id!==task?.id){confirming=false;error.textContent='';}
  task=a;
  if(!a){el.hidden=true;return;}
  el.hidden=false;
  const receive=a.direction==='receive',label=a.label||(receive?'接收':'上传');
  const paused=!!a.pausedAt,can=a.transfer&&a.stage===2&&!a.cancelled;
  const status=a.cancelled?'正在取消':a.legacyChecking&&!paused?'核对旧版暂存块':a.stage===4?'正在写入，请勿关闭':a.stage===3?'正在校验，请勿关闭':a.stage!==2?'正在准备':paused?'已暂停':label+'中';
  const pct=a.total?Math.min(100,Math.floor(1000*(a.done||0)/a.total)/10):0;
  const size=n=>a.unit==='items'?(n||0)+' 项':fmt(n||0);
  line.textContent=(a.source||'传输')+(a.mode?' · '+a.mode:'')+' · '+status+(a.stage===2&&a.total?' · '+pct.toFixed(1)+'%':'');
  bar.hidden=a.stage!==2||!a.total;bar.value=pct;
  const elapsed=Math.max(.1,((a.pausedAt||Date.now())-(a.downloadAt||a.uploadAt||a.started)-(+a.pausedMs||0))/1000);
  const bytes=(receive?a.received:a.sent)||0;
  const remaining=a.done&&a.total>a.done?Math.ceil(elapsed*(a.total-a.done)/a.done):0;
  detail.textContent=a.stage===2?[
   a.total?size(a.done)+' / '+size(a.total):a.done?size(a.done):'',
   bytes?(receive?'已下载 ':'已上传 ')+fmt(bytes):'',
   a.reused?'复用 '+fmt(a.reused):'',
   a.legacyReused?'旧版暂存复用 '+fmt(a.legacyReused):'',
   bytes&&!paused?'平均 '+fmt(bytes/elapsed)+'/s':'',
   remaining&&!paused?'约剩 '+Math.floor(remaining/60)+' 分 '+remaining%60+' 秒':''
  ].filter(Boolean).join(' · '):'';
  tools.hidden=!can;stop.hidden=!!a.noCancel;pause.hidden=confirming;back.hidden=!confirming;
  pause.textContent=(paused?'继续':'暂停')+label;
  stop.textContent=(confirming?'确认取消':'取消')+label;
  pause.disabled=stop.disabled=back.disabled=busy||!can;
  tip.textContent=a.cancelled?'正在等待已发出的请求结束…':!can?'':confirming?(a.cancelHint||'停止本次任务？重新执行时将复用匹配的缓存。'):paused?(a.pauseHint||'已发出的请求可能仍会完成。请保持页面打开，离线超过 10 分钟会结束任务。'):'';
 }
 return {el,draw,current:()=>task};
}
function switchRow(label,checked,change,size){
 const el=make('button','mg-switch-row');
 el.type='button';el.setAttribute('role','switch');el.setAttribute('aria-label',label);
 const track=make('span','mg-track');track.setAttribute('aria-hidden','true');
 track.append(make('span','mg-knob'));el.append(track,make('span','mg-path',label));
 if(size!==undefined)el.append(make('span','mg-size',size));
 el.setOn=on=>{checked=!!on;el.setAttribute('aria-checked',String(checked));};
 el.setOn(checked);
 el.onclick=()=>{el.setOn(!checked);change(checked);};
 return el;
}
function drawer(name,extra='',initial=false){
 const root=make('div','inline-drawer'),head=make('div','inline-drawer-toggle inline-drawer-header');
 const title=make('b','',name);
 if(extra)title.append(make('small','mg-version',' '+extra));
 head.append(title,make('div','inline-drawer-icon fa-solid fa-circle-chevron-down down'));
 head.tabIndex=0;head.setAttribute('role','button');head.setAttribute('aria-expanded','false');
 head.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();head.click();}};
 const content=make('div','inline-drawer-content');
 root.append(head,content);
 let open=initial;if(initial){content.style.display='block';head.setAttribute('aria-expanded','true');head.children[1].className='inline-drawer-icon fa-solid fa-circle-chevron-up up';}
 head.onclick=()=>{open=!open;head.setAttribute('aria-expanded',String(open));if(open)root.onExpand?.();};
 return {root,head,content,expand(){if(!open)head.click();},isOpen:()=>open};
}
function filePicker(parent,label,accept){
 const input=make('input');input.type='file';input.accept=accept;input.hidden=true;
 const name=make('span','mg-note','未选择文件');
 const choose=control(label,()=>input.click(),'mg-wide');
 input.addEventListener('change',()=>{name.textContent=input.files?.[0]?.name||'未选择文件';});
 input.resetFile=()=>{input.value='';name.textContent='未选择文件';};
 const wrap=make('div','mg-picker');wrap.append(choose,input,name);parent.append(wrap);
 return input;
}
function connection(body){
 const line=make('div','mg-row'),state=make('span','mg-state','归巢 · 尚未检测');
 const refresh=control('',()=>probe(true),'fa-solid fa-rotate-right');
 refresh.title='重新检测归巢';refresh.setAttribute('aria-label',refresh.title);
 state.setAttribute('role','status');line.append(state,refresh);
 body.append(make('div','mg-note','迁徙 · v'+version+' · 已加载'),line);
 let seq=0;
 function paint(msg,kind){state.textContent=msg;state.dataset.state=kind;}
 function report(r){
  seq++;
  const v=r.version||r.nest;
  if(!v)return paint('归巢 · 版本信息缺失，请更新后重启','warn');
  paint('归巢 · v'+v+(compatible(r)?' · 已连接':' · 版本不兼容，请更新两个组件并重启'),compatible(r)?'ok':'warn');
 }
 async function probe(manual=false){
  const run=++seq,abort=new AbortController(),timer=setTimeout(()=>abort.abort(),6000);
  paint('归巢 · 检测中…','pending');
  try{
   const res=await fetch('/api/plugins/nest/status',{method:'POST',headers:getRequestHeaders(),body:'{}',cache:'no-store',signal:abort.signal});
   if(run!==seq)return;
   if(res.status===404)paint('归巢 · 无状态接口，请扫描确认旧版或检查插件是否启动','error');
   else if(res.status===403)paint('归巢 · 请使用管理员账号','error');
   else if(!res.ok)paint('归巢 · 连接失败（'+res.status+'）','error');
   else {const data=await res.json();if(run===seq)report(data);}
  }catch{if(run===seq)paint('归巢 · 无法连接，请检查酒馆服务','error');}
  finally{clearTimeout(timer);}
  if(manual&&run+1>=seq)notify(state.textContent,({ok:'success',warn:'warning',error:'error'})[state.dataset.state]||'info');
 }
 return {probe,report};
}

function flight(target,body,preferences,probe){
 const key='migration.bird.v3';
 const defaults={outside:true,ring:true,digits:true,autoRing:true,success:true,failure:true,autoHide:true,wand:false,progressOnly:true,show:true,size:46,alpha:88,snap:false,idle:false,notice:true,x:1,y:.68};
 let cfg={...defaults};
 try{Object.assign(cfg,JSON.parse(localStorage.getItem(key)));}catch{}
 const save=()=>{try{localStorage.setItem(key,JSON.stringify(cfg));}catch{}};
 const bird=make('button','mg-bird'),notice=make('div','mg-flight'),settings=make('details','mg-group');
 bird.type='button';bird.title='迁徙 · 点击打开，拖动定位';
 bird.innerHTML='<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#e9fffa" d="M5 14Q16 13 25 23Q30 17 34 19L43 18L36 23Q33 31 24 31L12 38L18 29Q12 26 5 14Z"/><path fill="#9fdacd" d="M23 21Q24 12 33 6L30 18Z"/><circle fill="#f6ce87" cx="13" cy="10" r="2"/></svg>';
 notice.setAttribute('role','status');
 const close=control('×',toggle,'mg-close');
 close.setAttribute('aria-label','收起迁徙');
 const floatingRoot=make('div','mg-float'),bar=make('div','mg-handle','迁徙'),wand=control('',()=>{if(!floating)toggle();},'list-group-item flex-container flexGap5 interactable');
 wand.append(make('i','fa-solid fa-feather'),make('span','','迁徙'));
 const mounted=()=>{const menu=document.querySelector('#extensionsMenu');if(menu&&!menu.contains(wand))menu.append(wand);};
 mounted();window.addEventListener('load',mounted);setTimeout(mounted,3500);
 bar.append(close);floatingRoot.append(bar);
 let gesture;
 function viewport(){
  const v=window.visualViewport;
  floatingRoot.style.setProperty('--vh6',(v?.height||innerHeight)+'px');
  floatingRoot.style.setProperty('--top6',(v?.offsetTop||0)+'px');
  floatingRoot.style.setProperty('--ratio6',String(cfg.height||.84));
 }
 window.visualViewport?.addEventListener('resize',viewport);
 window.visualViewport?.addEventListener('scroll',viewport);
 window.addEventListener('resize',viewport);
 bar.onpointerdown=e=>{
  if(e.target!==bar||innerWidth>700)return;
  gesture=[e.clientY,floatingRoot.offsetHeight];bar.setPointerCapture(e.pointerId);
 };
 bar.onpointermove=e=>{
  if(!gesture)return;
  cfg.height=Math.max(.23,Math.min(.97,(gesture[1]+gesture[0]-e.clientY)/(window.visualViewport?.height||innerHeight)));viewport();
 };
 bar.onpointerup=bar.onpointercancel=()=>{
  if(!gesture)return;
  gesture=null;if(cfg.height<.36){cfg.height=.84;toggle();}save();
 };
 // Some themes render listboxes in a portal under body. Never detach the
 // original select on pointerdown, before its option receives the click.
 const menuSelector='select,option,optgroup,[role=combobox],[role=listbox],[role=option],[role=menu],[role=menuitem],[aria-haspopup],.select2-container,.select2-dropdown,.choices,.ts-dropdown,.ts-wrapper,[class*="dropdown" i],[class*="select-" i],[class*="-select" i],[popover],dialog,.popup,#toast-container,#extensionsMenu';
 const pathOf=e=>e.composedPath?.()||[e.target];
 const belongs=(e,node)=>pathOf(e).includes(node)||node.contains(e.target);
 const menuEvent=e=>pathOf(e).some(el=>el?.matches?.(menuSelector))||!!e.target?.closest?.(menuSelector);
 let outsideDown=false,selectOpen=false;
 function inside(e){return belongs(e,floatingRoot)||belongs(e,bird);}
 document.addEventListener('pointerdown',e=>{
  outsideDown=false;
  if(!floating)return;
  if(inside(e)){selectOpen=menuEvent(e);return;}
  if(selectOpen||menuEvent(e)){selectOpen=false;return;}
  outsideDown=e.button===0&&!gesture&&e.isPrimary!==false;
 },true);
 document.addEventListener('pointercancel',()=>{outsideDown=false;},true);
 document.addEventListener('click',e=>{
  const outside=outsideDown;outsideDown=false;
  if(!floating||!outside||!cfg.outside||inside(e)||menuEvent(e))return;
  if(e.target?.isConnected===false||e.defaultPrevented)return;
  toggle();
 },true);
 document.addEventListener('keydown',e=>{
  if(!floating||e.key!=='Escape'||e.defaultPrevented||e.isComposing||document.querySelector('dialog[open]'))return;
  if(selectOpen||menuEvent(e)){selectOpen=false;return;}
  toggle();
 });
 settings.append(make('summary','','悬浮小候鸟 · 仅此浏览器'));
 preferences.append(settings);document.body.append(bird,notice);
 let drag,skip=false,floating=false,label='';
 // Yield the floating shortcut while the user interacts with this panel.
 const badge=make('span','mg-percent');bird.append(badge);
 let inView=false,flash;
 window.addEventListener('hn:native',place);
 if(typeof IntersectionObserver==='function'){
  const visibility=new IntersectionObserver(entries=>{
   inView=entries[entries.length-1].isIntersecting;place();
  });
  visibility.observe(body);
 }
 function place(){
  const w=Math.max(0,innerWidth-cfg.size-16),h=Math.max(0,innerHeight-cfg.size-16);
  Object.assign(bird.style,{width:cfg.size+'px',height:cfg.size+'px',opacity:cfg.alpha/100,left:(8+cfg.x*w)+'px',top:(8+cfg.y*h)+'px'});
  wand.hidden=!cfg.wand;
  bird.hidden=(cfg.autoHide&&!!window.__hnNest42)||(!cfg.show&&!(label&&cfg.progressOnly&&cfg.ring))||(!label&&cfg.idle);
  notice.hidden=!cfg.notice||!/^加密并校验|^创建明文快照|^恢复中|^迁移并校验|^同步/.test(label);
 }
 function prefs(){
  settings.replaceChildren(make('summary','','悬浮小候鸟 · 仅此浏览器'));
  for(const [k,t,min,max] of [['show','显示小候鸟'],['wand','显示魔棒入口'],['outside','点击面板外收起迁徙'],['progressOnly','关闭图标时仍显示任务光环'],['ring','显示任务光环'],['digits','显示进度百分比'],['autoRing','显示自动保护光环'],['success','保护完成通知'],['failure','保护异常通知'],['autoHide','检测到新版候鸟时隐藏小候鸟'],['idle','空闲时隐藏'],['snap','松手贴边'],['notice','居中提醒暂停编辑'],['size','大小',32,76],['alpha','透明度',25,100]]){
   if(!min){settings.append(switchRow(t,cfg[k],on=>{cfg[k]=on;place();save();}));continue;}
   const row=make('label','mg-pref',t),input=make('input');
   input.type='range';input.min=min;input.max=max;input.value=cfg[k];
   input.oninput=()=>{cfg[k]=Number(input.value);place();save();};row.append(input);settings.append(row);
  }
  settings.append(control('重置位置与外观',()=>{cfg={...defaults};save();prefs();place();notify('已重置悬浮图标');},'mg-wide'));
 }
 function toggle(){
  outsideDown=false;selectOpen=false;floating=!floating;
  if(floating){
   viewport();document.body.append(floatingRoot);floatingRoot.append(body);probe();
  }else{
   target.append(body);floatingRoot.remove();inView=false;
  }
  place();
 }
 bird.onpointerdown=e=>{
  if(e.button!==0||drag)return;
  skip=false;drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:bird.offsetLeft,top:bird.offsetTop};
  bird.setPointerCapture(e.pointerId);
 };
 bird.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!skip&&Math.hypot(dx,dy)<5)return;
  skip=true;
  const ratio=(n,len)=>Math.min(1,Math.max(0,(n-8)/Math.max(1,len-cfg.size-16)));
  cfg.x=ratio(drag.left+dx,innerWidth);cfg.y=ratio(drag.top+dy,innerHeight);place();
 };
 bird.onpointerup=bird.onlostpointercapture=bird.onpointercancel=e=>{
  if(drag?.id!==e.pointerId)return;
  drag=null;if(skip&&cfg.snap)cfg.x=Math.round(cfg.x);place();save();
 };
 bird.onclick=e=>{if(!skip||!e.detail)toggle();skip=false;};
 window.addEventListener('resize',place);prefs();
 function show(title='',fraction,stage,auto=false){
  if(auto&&!cfg.autoRing){if(!flash)show();return;}
  if(!title&&flash)return;
  clearTimeout(flash);flash=null;
  stage=stage||(!title?0:/恢复|迁移/.test(title)?4:/^加密|记录加密/.test(title)?2:/核|校验/.test(title)?3:1);
  if(stage>=5)flash=setTimeout(()=>{flash=null;show();},stage===5?1700:2800);
  label=title;place();bird.classList.toggle('mg-busy',cfg.ring&&!!label);
  const pct=Number.isFinite(fraction)?(Math.floor(Math.min(1,fraction)*1000)/10).toFixed(1):null;
  bird.style.setProperty('--mg-arc',(pct??0)+'%');
  bird.dataset.stage=String(stage);bird.dataset.known=pct===null?'0':'1';bird.dataset.digits=cfg.digits?'1':'0';
  badge.textContent=cfg.ring&&cfg.digits&&pct!==null&&stage<5?pct+'%':'';
  notice.textContent=title+(pct===null?'…':' · '+pct+'%')+'\n操作期间请尽量暂停编辑';
  bird.title=title||'迁徙 · 点击打开，拖动定位';
 }
 show.open=()=>{if(!floating)toggle();};show.cfg=()=>cfg;return show;
}
// Short-lived server session. Only an opt-in browser credential survives a refresh.
async function credential(id,value){
 const db=await new Promise((resolve,reject)=>{
  const q=indexedDB.open('migration-unlock',1);
  q.onupgradeneeded=()=>q.result.createObjectStore('keys');
  q.onerror=()=>reject(q.error);q.onsuccess=()=>resolve(q.result);
 });
 try{
  let entry;
  if(value){
   const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
   const iv=crypto.getRandomValues(new Uint8Array(12));
   const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(JSON.stringify(value)));
   entry={iv,key,data};
  }
  const stored=await new Promise((resolve,reject)=>{
   const tx=db.transaction('keys',value===undefined?'readonly':'readwrite'),store=tx.objectStore('keys');
   const q=entry?store.put(entry,id):value===null?store.delete(id):store.get(id);
   tx.oncomplete=()=>resolve(q.result);tx.onabort=()=>reject(tx.error);
  });
  if(value===undefined&&stored)return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:stored.iv},stored.key,stored.data)));
 }finally{db.close();}
}
function download(blob,name){
 const link=make('a');link.href=URL.createObjectURL(blob);link.download=name;
 document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),60000);
}

function mount(){
 const target=document.querySelector('#extensions_settings')||document.querySelector('#extensions_settings2');
 if(!target||document.getElementById('migration-a1'))return;
 const outer=drawer('迁徙','v'+version),panel=outer.root;panel.id='migration-a1';
 const body=make('div','mg-shell'),connectionUI=connection(body);
 outer.root.onExpand=()=>connectionUI.probe();
 const sections=['迁徙首页','备份管理','加密仓库','迁徙管理','系统设置','洄游 · 时光机','云端备份','迁移快照预设','跨设备迁徙','齐羽 · 环境与白名单'].map((name,i)=>drawer(name,'',[0,4,5,7,8].includes(i)));
 for(const section of sections)body.append(section.root);
 const [home,backups,vaultsUI,transfer,settings]=sections.map(d=>d.content);
 const prefs=make('div'),device=make('div'),diagnostics=make('details','mg-group'),report=make('div');
 diagnostics.append(make('summary','','诊断报告'),report);
 settings.append(device,prefs,diagnostics);
 const nav=make('nav','mg-nav'),view=make('div','mg-view');
 const pages=[[0,2,1],[5],[9],[7,8,3],[4,6]],labels=['首页','洄游','齐羽','迁徙','设置'];
 const pref='nest.nav6';
 const browserPref=(store,k,v)=>{try{if(v===undefined)return window[store]?.getItem(k);window[store]?.setItem(k,v);}catch{}};
 let page=-1;
 function navigate(n){
  if(page>=0)browserPref('sessionStorage',pref+page,String(view.scrollTop));
  page=n;browserPref('localStorage',pref,String(n));
  sections.forEach((s,i)=>s.root.hidden=!pages[n].includes(i));
  Array.from(nav.children).forEach((el,i)=>el.setAttribute('aria-current',String(n===i)));
  const main=sections[pages[n][0]];
  if(!main.isOpen())main.expand();
  view.scrollTop=Number(browserPref('sessionStorage',pref+n))||0;
 }
 view.append(...body.children);body.append(nav,view);
 labels.forEach((name,i)=>nav.append(control(name,()=>navigate(i))));
 navigate(Math.max(0,Math.min(4,Math.floor(Number(browserPref('localStorage',pref)))||0)));
 const show=flight(outer.content,body,prefs,connectionUI.probe);show();
 const action=control('开始扫描',null,'mg-wide'),save=control('导出报告',null,'mg-wide');
 save.disabled=true;
 const status=make('div','mg-note','扫描只读，不会上传文件。'),overview=make('div');
 const quick=control('查看备份记录',()=>jump(1,historyGroup),'mg-wide');
 home.append(action,status,overview,quick);
 let result,token,historyGroup,cleanup=()=>{};
 function jump(i,el){
  navigate(pages.findIndex(a=>a.includes(i)));sections[i].expand();
  if(el?.tagName==='DETAILS')el.open=true;
  setTimeout(()=>el?.scrollIntoView({block:'nearest'}),350);
 }
 function pageNotice(indices,message,label,go){
  for(const i of indices){
   const parent=sections[i].content;
   parent.replaceChildren(make('div','mg-note',message));
   if(go)parent.append(control(label,go,'mg-wide'));
  }
 }
 function clear(scanning=false){
  cleanup();cleanup=()=>{};historyGroup=null;quick.hidden=true;
  for(const parent of [backups,vaultsUI,transfer,device,overview,report,sections[5].content,sections[6].content,sections[7].content,sections[8].content,sections[9].content])parent.replaceChildren();
  pageNotice([1,2,3,5,6,7,8,9],scanning?'正在读取本机目录…':'请先在迁徙首页扫描本机。','前往首页',()=>jump(0,action));
 }
 function group(label,open=false,parent=report){
  const item=make('details','mg-group');item.open=open;
  item.append(make('summary','',label));parent.append(item);return item;
 }
 function row(parent,key,value){
  const line=make('div','mg-row');line.append(make('span','',key),make('span','',value));parent.append(line);
 }
 async function controls(r){
  const comparePanel=group('跨设备比较',false,transfer);
  comparePanel.append(make('div','mg-note','支持 Alpha 1–4。报告仅在浏览器内比较。左侧是本机，箭头后是导入端。'));
  const picker=filePicker(comparePanel,'选择报告文件','.json,application/json');
  const diff=make('div');comparePanel.append(diff);
  picker.onchange=async()=>{
   diff.replaceChildren();
   try{
    const file=picker.files[0];if(!file||file.size>4*1024*1024)throw Error();
    const peer=JSON.parse(await file.text());
    const summary=compare(r,peer);
    for(const [title,value] of summary)row(diff,title,value);
    notify('已比较两端报告');
   }catch{notify('请使用不超过 4 MiB 的迁徙 JSON 报告。','error');}
   picker.resetFile();
  };
  if(!r.device||!compatible(r)){
   pageNotice([5,6,7,8,9],'已扫描，归巢版本不配套，请更新配套组件并重启酒馆。');
   for(const parent of [backups,vaultsUI,device])parent.append(make('div','mg-warn','请更新配套组件并重启酒馆。'));
   overview.append(make('div','mg-warn','归巢版本不配套。请对齐两端组件并重启酒馆。'));return;}
  const dev=r.device,bound=dev.state==='bound';
  const d=group('设备 · '+(bound?dev.name:'尚未登记'),!bound,device);
  const vaultSummary=make('div','mg-note','仓库 · 未解锁'),latest=make('div','mg-note');
  overview.append(make('div','mg-note','本机 · '+(dev.name||'尚未登记')),vaultSummary,latest);
  if(!bound)overview.append(control('登记本机设备',()=>jump(4,d),'mg-wide'));
  quick.hidden=!bound;
  const name=make('input','text_pole mg-name');name.type='text';name.placeholder='为这套酒馆取个名字';name.value=dev.name||'';name.maxLength=48;
  const changed=dev.state==='changed';
  d.append(make('div',changed?'mg-warn':'mg-note',changed?'标记与本机登记不一致，可能复制或移动过。快照已暂停。确认后将为此副本生成新身份。':bound?'本机 ID · '+dev.id:'首次登记会在当前用户目录写入随机 ID 标记，名称和偏好只存于本机主目录。'),name);
  let actions=[],foreground=false;
  const rack=make('div','mg-transfer-rack');
  let revision=0;
  async function controlJob(command,a){
   revision++;
   if(a.localControl)return a.localControl(command);
   if(!session&&!a.deviceOnly)throw Error('请先解锁仓库');
   const result=await api('progress',{watch42:true,taskId:a.id,box:session?.id,handle:session?.handle,shelfControl:command});
   revision++;
   return result.cloud?.transferTask?.id===a.id?result.cloud.transferTask:result.time?.active;
  }
  const strip=transferStrip(controlJob),cloudStrip=transferStrip(controlJob);
  rack.append(strip.el,cloudStrip.el);
  view.prepend(rack);
  function renderTransfer(a){
   if(stopped)return;
   const parent=relayModal||view;
   if(rack.parentNode!==parent)parent.prepend(rack);
   strip.draw(a);
  }
  function heartbeat(){
   const a=strip.current();
   const c=cloudStrip.current();
   if(!a?.pausedAt&&!c?.pausedAt)return {};
   return {box:session?.id,handle:session?.handle,keepPause:a?.pausedAt&&!a.localControl?a.id:undefined,
    keepCloud:c?.pausedAt?c.id:undefined,keepUpload:a?.upload,keepExport:a?.exporting};
  }
  async function api(op,body){
   const task=body.op==='cloudRelay'?({publish:'发布接力',release:'交接设备',pull:'接收接力',resolve:'接收接力',align:'齐羽扩展传输'})[body.cmd]:body.op==='cloudShelf'?({copy:'复制文件',move:'移动文件',detach:'保存副本',preview:'预览文件',scan:'扫描可同步文件',publish:'加密发布，请保持页面打开',plan:'比较资料库',apply:'接收中，请暂停编辑'})[body.cmd]:{startUpload:'核对导入分块',exportInfo:'核对下载分块',timeExport:'导出历史',cloudRecover:'找回云端历史',cloudApply:'同步中，请暂停编辑',cloudPlan:'比较快照',timeBeaconCreate:'创建快照',timeRollback:'同步回退',storeMove:'迁移并校验',archiveChats:'校验归档',archiveHistory:'提取聊天记录',timeMove:'迁移并校验',timeRestore:'恢复中，请暂停编辑',timeCapture:'记录加密历史',save:'加密并校验',decrypt:'解密并校验',check:'校验备份',import:'校验并导入',export:'准备下载',disk:'导出加密包'}[body.op]||{snapshot:'创建明文快照',verify:'复核快照',fingerprint:'计算指纹'}[op];
   let active=true,poll,success=false,skipped=false;
   const tracked=r.time42&&(r.alpha78&&task||['cloudShelf','cloudRecover','cloudRelay','timeCapture','timeRestore','timeMove','cloudPlan','cloudApply','timeRollback','timeBeaconCreate'].includes(body.op));
   const managed=r.alpha78&&task||r.alpha77&&task&&(['cloudRecover','cloudApply','cloudRelay'].includes(body.op)||body.op==='cloudShelf'&&['publish','apply','preview','copy','move','detach'].includes(body.cmd));
   let pendingPoll=false;
   if(task){
    revision++;foreground=true;show(task);
    if(op==='vault'||r.alpha78)poll=setInterval(async()=>{
     if(pendingPoll)return;
     pendingPoll=true;
     try{
      const rev=revision,state=await api('progress',{watch42:!!tracked,...heartbeat()});
      if(rev!==revision||!active||stopped)return;
      if(r.alpha78)cloudStrip.draw(state.cloud?.transferTask);
      if(tracked){
       const a=state.time?.active;
       if(active&&a){
        if(managed)renderTransfer(a);
        if(body.op==='cloudShelf'&&body.cmd==='publish')paintPublish(a);
        if(body.op==='cloudShelf'&&body.cmd==='apply')paintReceive(a);
        show(a.pausedAt?'传输已暂停':task,a.stage===2&&a.total?a.done/a.total:null,a.stage);
       }
       return;
      }
      if(active&&state.total)show(task,state.done/state.total);
      else if(active&&state.done)show('校验中 · '+fmt(state.done));
     }catch{}finally{pendingPoll=false;}
    },tracked?300:650);
   }
   try{
   const retryRead=op==='vault'&&['vaults','timeStatus','timeList','driveStatus','timeBeaconStatus','storeInfo','timeRelayInfo'].includes(body.op);
   const originalSession=retryRead?session:null;
   let response;
   for(let attempt=0;;attempt++){
    response=await fetch('/api/plugins/nest/'+op,{method:'POST',headers:getRequestHeaders(),body:JSON.stringify({...body,token,id:dev.id})});
    if(!retryRead||response.status!==409||attempt>=12)break;
    const conflict=await response.json();
    if(conflict.error!=='已有任务进行中，请稍后再试')throw Error(conflict.error||'读取冲突');
    await new Promise(resolve=>setTimeout(resolve,420));
    if(stopped||session!==originalSession)throw Error('仓库连接已变化');
   }
   if(response.ok&&['export','timeExport'].includes(body.op)){const blob=await response.blob();success=true;return blob;}
   const out=await response.json();if(!response.ok)throw Error(out.error||'请求失败');success=true;skipped=!!out.task42?.skipped;return out;
   }finally{active=false;clearInterval(poll);if(task){
    revision++;foreground=false;
    if(managed)renderTransfer(null);
    const good=success&&!skipped;show(good?'任务完成':skipped?'部分跳过':'任务失败',1,good?5:6);
   }}
  }
  async function localTransfer(label,direction,total,fn,unit='bytes'){
   const a={source:label,id:Symbol(),direction,stage:2,transfer:true,unit,total,done:0,reused:0,received:0,sent:0,pausedMs:0,started:Date.now()};
   if(unit==='items'){
    a.label='处理';a.pauseHint='已交给酒馆的操作会完成，后续扩展会等待继续。';
    a.cancelHint='停止后续操作？已安装或已更新的扩展会保留。';
   }else a.pauseHint='已发出的请求会先完成，请保持页面打开。';
   a.checkpoint=async()=>{
    while(a.pausedAt&&!a.cancelled&&!stopped)await new Promise(resolve=>setTimeout(resolve,120));
    if(a.cancelled||stopped)throw Error(unit==='items'?'已停止，请重新检查扩展状态':'已取消传输，请重新选择同一文件继续');
   };
   a.paint=()=>{
    if(stopped)return;
    renderTransfer(a);
    show(a.cancelled?'正在取消':a.pausedAt?'传输已暂停':label,total?a.done/total:null,2);
   };
   a.localControl=async command=>{
    if(command==='cancel')a.cancelled=true;
    else if(command==='pause')a.pausedAt||=Date.now();
    else if(a.pausedAt){a.pausedMs+=Date.now()-a.pausedAt;a.pausedAt=0;}
    a.paint();return a;
   };
   revision++;foreground=true;a.paint();
   try{const out=await fn(a);await a.checkpoint();return out;}
   finally{revision++;a.transfer=false;foreground=false;renderTransfer(null);show();}
  }
  // Only verified ciphertext chunks are cached. The first piece (the
  // wrapped archive header) must always come from a newly authorized request.
  const exportMemory=new Map();
  async function export77(archive){
   const {tag,sums,total}=await call('exportInfo',{archive});
   return localTransfer('下载加密包','receive',total,async task=>{
    task.exporting=true;
    const parts=[],digest=async buf=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),b=>b.toString(16).padStart(2,'0')).join('');
    let db,next=0,failed;
    try{
     db=await new Promise((resolve,reject)=>{
      const req=indexedDB.open('nest-export77',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('parts').createIndex('age','at');
      req.onsuccess=()=>resolve(req.result);
      req.onerror=req.onblocked=()=>reject();
     });
     const old=db.transaction('parts','readwrite').objectStore('parts').index('age').openKeyCursor(IDBKeyRange.upperBound(Date.now()-7*86400000));
     old.onsuccess=()=>{const c=old.result;if(c){old.transaction.objectStore('parts').delete(c.primaryKey);c.continue();}};
    }catch{}
    async function cache(mode,fn){
     if(!db)return;
     return new Promise(resolve=>{
      try{
       const tx=db.transaction('parts',mode),req=fn(tx.objectStore('parts'));
       tx.oncomplete=()=>resolve(req.result||true);
       tx.onabort=()=>resolve();
      }catch{resolve();}
     });
    }
    async function worker(){
     while(!failed&&next<sums.length){
      const index=next++,key=tag+':'+index;
      try{
       await task.checkpoint();
       const hit=index&&(exportMemory.get(key)||(await cache('readonly',s=>s.get(key)))?.bytes);
       let bytes;
       if(hit instanceof ArrayBuffer&&await digest(hit)===sums[index]){
        bytes=hit;task.reused+=bytes.byteLength;
       }else{
        let result;
        for(let n=0;;n++){
         await task.checkpoint();
         if(failed)return;
         try{result=await call('exportPiece',{archive,index,tag});break;}
         catch(e){
          if(n>=2||!(e instanceof TypeError||e.message.includes('已有任务')))throw e;
          await new Promise(resolve=>setTimeout(resolve,300*2**n));
         }
        }
        bytes=Uint8Array.from(atob(result.data),c=>c.charCodeAt(0)).buffer;
        if(await digest(bytes)!==sums[index])throw Error('加密包分块校验失败，请重新下载');
        task.received+=bytes.byteLength;
        if(index&&!await cache('readwrite',s=>s.put({at:Date.now(),bytes},key))){
         if(exportMemory.size>=64)exportMemory.delete(exportMemory.keys().next().value);
         exportMemory.set(key,bytes);
        }
       }
       parts[index]=new Blob([bytes]);task.done+=bytes.byteLength;task.paint();
      }catch(e){failed??=e;}
     }
    }
    try{
     await Promise.all(Array.from({length:Math.min(8,sums.length)},worker));
     if(failed)throw failed;
     await task.checkpoint();
     const blob=new Blob(parts,{type:'application/octet-stream'});
     if(blob.size!==total)throw Error('加密包长度不匹配');
     task.transfer=false;task.paint();
     for(const key of exportMemory.keys())if(key.startsWith(tag+':'))exportMemory.delete(key);
     await cache('readwrite',s=>s.delete(IDBKeyRange.bound(tag+':',tag+':\uffff')));
     return blob;
    }finally{db?.close();}
   });
  }
  function button(parent,title,fn){
   const btn=control(title,null,'mg-wide');actions.push(btn);
   btn.onclick=async()=>{
    if(action.disabled)return;
    actions=actions.filter(item=>item.isConnected!==false);
    for(const item of actions)item.disabled=true;
    action.disabled=true;
    const protection=/立即记录|恢复|另存为|添加为候选/.test(title);
    try{const msg=await fn();const partial=msg?.includes?.('部分完成');
     if(!protection||(partial?show.cfg().failure:show.cfg().success)||/^请|^两次/.test(msg))notify(msg,partial?'warning':'success');}
    catch(e){if(!protection||show.cfg().failure)notify(e.message,'error');}
    finally{show();for(const item of actions)item.disabled=false;action.disabled=false;}
   };
   parent.append(btn);return btn;
  }
  button(d,bound?'保存名称':changed?'作为新设备登记':'登记本机',async()=>{
   if(!name.value.trim())return '请先填写设备名称';
   if(changed&&!await ask('确定为当前副本创建新身份？旧快照仍保留在原位置。'))return '已取消';
   r.device=await api('bind',{state:dev.state,name:name.value,replace:changed});
   report.replaceChildren();await draw(r);return '已登记';
  });
  historyGroup=group('备份记录',false,backups);
  const scope=group('备份范围与文件指纹',false,backups);
  const create=group('创建备份',false,backups);
  const bin=group('回收站',false,backups);
  const crypt=group('加密备份',true,historyGroup);
  const snapshots=group('明文快照',false,historyGroup);
  const lockedHint=()=>control('前往解锁或创建仓库',()=>jump(2,vaultsUI),'mg-wide');
  const actionsBox=make('div'),amount=make('div','mg-summary');
  create.append(amount,actionsBox);
  const pick=new Map();
  const keys=new Set(dev.saved?dev.keys:['characters','chats','group chats','groups','worlds','themes','User Avatars','OpenAI Settings','QuickReplies','context','instruct','sysprompt','reasoning']);
  const opts=r.folders.filter(f=>f.selectable);
  const selection=()=>{
   const rows=opts.filter(f=>keys.has(f.key));
   return {keys:rows.map(f=>f.key),count:rows.reduce((n,f)=>n+f.files,0),bytes:rows.reduce((n,f)=>n+f.bytes,0)};
  };
  const estimate=make('div','mg-summary'),fp=make('div','mg-note');
  const update=()=>{const s=selection();estimate.textContent=s.keys.length+' 个目录 · '+s.count+' 项 · '+fmt(s.bytes);amount.textContent=estimate.textContent;fp.textContent='';
   for(const [key,el] of pick)el.setOn(keys.has(key));};
  scope.append(estimate);
  const choices=make('div','mg-choices');
  const tools=make('div','mg-tools');
  for(const mode of ['全选','取消全选','反选']){
   tools.append(control(mode,()=>{
    for(const f of opts){
     if(mode==='全选'||(mode==='反选'&&!keys.has(f.key)))keys.add(f.key);
     else keys.delete(f.key);
    }
    update();
   }));
  }
  scope.append(tools);
  for(const f of opts){
   const line=switchRow(f.key,keys.has(f.key),on=>{
    if(on)keys.add(f.key);else keys.delete(f.key);update();
   },fmt(f.bytes));
   pick.set(f.key,line);choices.append(line);
  }
  scope.append(choices,make('div','mg-note','未开放的目录不参与快照，含根目录设置及凭据、数据库、缓存、备份、扩展和未知目录。指纹按文件内容计算，不会去重删除。'));
  update();
  if(bound)button(scope,'记住当前范围',async()=>{const s=selection();await api('scope',s);dev.keys=s.keys;dev.saved=true;return '已保存在本机';});
  button(scope,'计算文件指纹',async()=>{
   const s=selection();if(!s.count)return '请先在备份范围选择目录';
   const h=await api('fingerprint',s);
   fp.textContent=h.files+' 项 · 同内容副本 '+h.repeated+' 项 · '+fmt(h.extra)+' · 范围指纹 '+h.fingerprint;
   return '已计算，供相同目录范围比较';
  });
  scope.append(fp);

  if(!bound){
   pageNotice([5,6,7,8,9],changed?'已扫描，设备身份已变化，请核对登记。':'已扫描，请先登记本机设备。','前往设备登记',()=>jump(4,d));
   for(const parent of [vaultsUI,crypt,snapshots,create,bin])parent.append(control('请先登记本机',()=>jump(4,d),'mg-wide'));
   return;
  }
  snapshots.append(make('div','mg-note','按当前勾选范围创建明文副本。只在酒馆空闲时执行，快照不会自动清理。实际路径见设置中的归巢存储位置。'));
  const list=make('div'),empty=make('div','mg-note','暂无明文快照');snapshots.append(empty);
  function addSnap(s){
   empty.hidden=true;const entry=make('div','mg-snap');
   entry.append(make('div','mg-note',new Date(s.at).toLocaleString()+' · '+s.id));
   button(entry,'重新校验',async()=>{const h=await api('verify',{snapshot:s.id});return '校验通过 · '+h.count+' 项 · '+fmt(h.bytes);});
   list.prepend(entry);
  }
  button(create,'创建明文快照',async()=>{
   const s=selection();if(!s.count)return '请先在备份范围选择目录';
   if(!await ask('创建本地明文快照？共 '+s.count+' 项，约 '+fmt(s.bytes)+'。仅包含勾选目录，可能含隐私内容。'))return '已取消';
   const out=await api('snapshot',s);r.history.unshift(out);addSnap(out);recent(visible);
   return '已写入并校验 '+out.count+' 项 · '+fmt(out.bytes);
  });
  snapshots.append(list);for(const s of [...r.history].reverse())addSnap(s);
  const v=vaultsUI;
  const exportsUI=group('导出加密包',false,transfer);
  exportsUI.append(make('div','mg-note','展开一条加密备份，可下载 .nest 或直接导出到本机磁盘。'),control('选择加密备份',()=>{crypt.open=true;jump(1,historyGroup);},'mg-wide'));
  const note=t=>make('div','mg-note',t);
  const field=(parent,label,type='password')=>{
   const el=make('input','text_pole mg-name');el.type=type;el.placeholder=label;el.autocomplete='off';
   el.setAttribute('aria-label',label);parent.append(el);return el;
  };
  const gate=make('div'),room=make('div'),entries=make('div'),info=note('');
  const trashList=make('div'),encryptedActions=make('div');
  crypt.append(entries);bin.append(trashList);actionsBox.append(encryptedActions);
  let visible=[];
  function recent(items=[]){
   const newest=[...items.filter(x=>!x.trashed),...r.history].sort((a,b)=>b.at.localeCompare(a.at))[0];
   latest.textContent=newest?'最近可见备份 · '+new Date(newest.at).toLocaleString():'暂无可见备份';
  }
  function inactive(){
   pageNotice([7,8,9],'本机已扫描，加密仓库尚未解锁。','前往解锁或创建仓库',()=>jump(2,vaultsUI));
   visible=[];for(const el of [entries,trashList,actionsBox])el.replaceChildren(lockedHint());
   vaultSummary.textContent='仓库 · 已锁定';recent();
  }
  inactive();
  const choose=make('select','text_pole mg-name');
  const local='nest:'+r.scope+':'+dev.id;
  let session,timer;
  v.append(info,gate,room);room.hidden=true;gate.append(note('已有仓库按编号选择。密码和恢复码任选其一，恢复码优先。'),choose);
  const secret=parent=>{
   const pw=field(parent,'密码 · 至少 12 位'),rc=field(parent,'恢复码（可选）');
   parent.append(note('或读取恢复密钥文件'));
   const file=filePicker(parent,'选择恢复密钥文件','.txt');
   return async()=>{
    const f=file.files?.[0];if(f?.size>512)throw Error('密钥文件过大');
    const auth={password:pw.value,recovery:f?(await f.text()).trim():rc.value.trim()};
    pw.value=rc.value='';file.resetFile();return auth;
   };
  };
  const auth=secret(gate);
  let remember=false;
  const lab=switchRow('记住本机 · 下次扫描时静默解锁',false,on=>{remember=on;});
  gate.append(lab,note('仅在可信浏览器使用。同源扩展可能使用本机凭据。空闲自动锁定时间（1–60 分钟）'));
  const mins=field(gate,'分钟','number');mins.value='15';mins.min='1';mins.max='60';
  function locked(){cleanRelay();clearShelf();
   clearTimeout(timer);session=null;storage6.replaceChildren();historyGeneration++;cloudRows.replaceChildren();cloudHome.querySelectorAll('input[type=password]').forEach(i=>i.value='');intro();gate.hidden=false;room.hidden=true;inactive();info.textContent='已锁定';
   room.querySelectorAll('input').forEach(i=>i.value='');
  }
  const recentProtection=note('正在读取保护状态…'),diagnostics=make('details','mg-group');
  const logs=make('div');diagnostics.append(make('summary','','保护诊断 · 最近 24 条'),logs);
  let stopped=false,watchTimer,reading=false,queued=false,autoActive=false,lastId,lastToast=0;
  const hooks=[],started=Date.now(),stages=['','扫描','加密','校验','恢复'];
  function summary(t){
   return t.source+' · '+(t.failed?'失败':t.skipped?'部分完成':'完成')+
    (['恢复','迁移'].includes(t.source)?'':' · 新增 '+t.added+' 项 · 跳过 '+t.skipped+' 项 · '+fmt(t.done))+' · '+t.ms+' ms';
  }
  function renderProgress(t){
   const a=t.active,l=t.last;
   recentProtection.textContent=(a?stages[a.stage]+' · '+a.files+'/'+a.count+' 项 · '+fmt(a.done)+' / '+fmt(a.total)+'\n':'')+
    (l?new Date(l.at).toLocaleTimeString()+' · '+summary(l):'暂无保护结果');
   logs.replaceChildren(...t.log.map(e=>note(new Date(e.at).toLocaleTimeString()+' · '+e.event)));
   if(a&&!foreground){
    show(a.pausedAt?'传输已暂停':stages[a.stage],a.stage===2&&a.total?a.done/a.total:null,a.stage,true);autoActive=true;
   }else if(!a&&autoActive){autoActive=false;if(!foreground)show();}
   if(!l||l.id===lastId)return;
   const initial=lastId===undefined;lastId=l.id;
   if((initial&&l.at<started)||['恢复','迁移','手动保护'].includes(l.source)||!l.added&&!l.failed&&!l.skipped)return;
   const bad=l.stage===6;
   if(!foreground&&!a)show(bad?'保护异常':'保护完成',1,l.stage,true);
   if(bad?show.cfg().failure:show.cfg().success&&Date.now()-lastToast>=30000){
    notify(summary(l),bad?'error':'success');lastToast=Date.now();
   }
  }
  async function monitor(hint=false){
   if(stopped||!r.time42)return;
   if(reading){queued=queued||hint;return;}
   reading=true;clearTimeout(watchTimer);let delay=2000;
   try{
    const rev=revision,{time,cloud}=await api('progress',{watch42:true,hint,...heartbeat()});
    if(rev!==revision){delay=250;return;}
    if(stopped||!time)return;
    if(r.alpha78){
     cloudStrip.draw(cloud?.transferTask);
     if(cloud?.transferTask?.pausedAt||strip.current()?.pausedAt&&!strip.current().deviceOnly)renew();
    }
    if(!foreground&&r.alpha77&&!strip.current()?.localControl)renderTransfer(time.active?.transfer?time.active:null);
    renderProgress(time);presentCloud(cloud);
    delay=time.active||hint||cloud?.active||strip.current()?.pausedAt?350:time.running||cloud?.enabled?2200:10000;
   }catch{
    if(!stopped){recentProtection.textContent='保护状态暂不可用，请重新扫描';if(autoActive&&!foreground)show();autoActive=false;}
    delay=12000;
   }finally{
    reading=false;
    if(!stopped)watchTimer=setTimeout(()=>{const hint=queued;queued=false;void monitor(hint);},queued?180:delay);
   }
  }
  if(r.time42){
   const ctx=window.SillyTavern?.getContext?.(),bus=ctx?.eventSource,events=ctx?.eventTypes||ctx?.event_types;
   let throttle;
   const pulse=()=>{markRelay();if(!stopped&&!throttle)throttle=setTimeout(()=>{throttle=null;void monitor(true);},120);};
   for(const key of ['MESSAGE_SENT','MESSAGE_RECEIVED','MESSAGE_EDITED','MESSAGE_UPDATED','MESSAGE_DELETED','MESSAGE_SWIPED','CHAT_CHANGED','GENERATION_ENDED','CHAT_DELETED','GROUP_CHAT_DELETED','CHAT_SAVED','CHARACTER_EDITED','CHARACTER_DELETED','WORLDINFO_UPDATED','PRESET_CHANGED','SETTINGS_UPDATED','GROUP_UPDATED']){
    const e=events?.[key];
    if(e&&bus?.on){bus.on(e,pulse);hooks.push(()=>bus.removeListener?bus.removeListener(e,pulse):bus.off?.(e,pulse));}
   }
   hooks.push(()=>clearTimeout(throttle));void monitor();
  }
  cleanup=()=>{rack.remove?.();cleanRelay();if(window.__nest5===exitBridge)delete window.__nest5;stopped=true;clearTimeout(watchTimer);for(const off of hooks)off();clearTimeout(timer);session=null;};
  function renew(){
   clearTimeout(timer);if(session&&!calls)timer=setTimeout(locked,session.minutes*60000);
  }
  let calls=0;
  const call=async(op,extra={})=>{
   calls++;clearTimeout(timer);
   try{return await api('vault',{op,box:session?.id,handle:session?.handle,...extra});}
   catch(e){if(e.message.includes('已锁定'))locked();throw e;}
   finally{calls--;renew();}
  };
    // Only counters go to the native exit sheet. Never expose passwords or tokens.
  const cloudHome=sections[6].content,cloudLine=note('云端 · 未连接'),cloudDetail=note(''),cloudRows=make('div');
  let drive={},cloudBusy=false,historyGeneration=0,armed=false;
  const pause5=n=>new Promise(resolve=>setTimeout(resolve,n));
  let holdBtn,resumeBtn,retryBtn,cancelBtn;
  function transferLabel(c){
   const progress=c.total?Math.min(99.9,Math.floor(1000*c.done/c.total)/10)+'% · '+c.done+'/'+c.total:'正在核对云端文件';
   const eta=c.eta?c.eta>=60?Math.ceil(c.eta/60)+' 分钟':c.eta+' 秒':'估算中';
   const prefix=c.transferTask?.pausedAt?'本次上传已暂停':c.paused?'正在暂停':c.phase==='index'?'索引校验':'上传校验';
   return prefix+' · '+progress+(c.reused?' · 已复用 '+c.reused+' 块':'')+
    (c.phase==='transfer'&&c.rate?' · '+fmt(c.rate)+'/秒 · 剩余约 '+eta:'');
  }
  function presentCloud(c){
   if(!c)return;
   if(session&&c.devices?.length){
    try{
     const k=local+':peers:'+session.id;
     const known=JSON.parse(localStorage.getItem(k)||'[]');
     const fresh=c.devices.filter(id=>!known.includes(id));
     if(fresh.length){notify('发现同仓库的其他设备备份 · '+fresh.map(i=>i.slice(-8)).join('、'),'info');localStorage.setItem(k,JSON.stringify([...known,...fresh]));}
    }catch{}
   }
   const prev=drive;drive={...drive,...c,active:!!c.active,error:c.error||'',enabled:!!c.enabled};
   if(holdBtn){
    if(r.alpha78)holdBtn.textContent='暂停云备份队列';
    holdBtn.hidden=!c.enabled||!!c.paused||c.phase==='index'&&c.active;
    if(cancelBtn)cancelBtn.hidden=!c.enabled||c.cancelled||(!c.active&&!c.paused)||c.active&&c.phase==='index';
    resumeBtn.hidden=!c.enabled||!c.paused||!!c.active;
    retryBtn.hidden=!c.enabled||!c.error||c.paused||c.active;
   }
   const error=c.error?c.error+(c.retryIn?' · '+c.retryIn+' 秒后重试':c.mode==='manual'?' · 请手动重试':''):'';
   const msg=c.active?transferLabel(c):c.paused?(c.cancelled?'已取消 · 待上传 ':'已暂停 · 待上传 ')+c.pending+' 项':error||(!c.enabled?(drive.connected?'已连接 · 备份未启动':'未连接'):
    '待上传 '+c.pending+' 项 · '+fmt(c.bytes)+(c.at?' · 最近校验 '+new Date(c.at).toLocaleString():' · 尚未上传')+(c.approval?' · '+c.approval+' 项待确认删除':''));
   cloudLine.textContent='Google Drive · '+msg;cloudDetail.textContent=msg;
   cloudLine.className=cloudDetail.className=c.error||c.pending?'mg-warn':'mg-note';
   if(!foreground&&c.active){
    show(c.transferTask?.pausedAt?'云端已暂停':'上传云端',c.total?c.done/c.total:null,2,true);cloudBusy=true;
   }else if(!foreground&&(cloudBusy||c.at&&prev.at&&prev.at!==c.at||c.error&&c.error!==prev.error)){
    cloudBusy=false;
    if(c.enabled&&!c.paused){
     show(c.error?'等待补传':'云端已校验',1,c.error?6:5,true);
     if(c.error?show.cfg().failure:show.cfg().success)notify(c.error||'云端备份校验通过',c.error?'error':'success');
    }else show();
   }
  }
  const exitBridge={
   result:'idle',
   status(){return !session?'locked':!armed&&!drive.enabled?'off':drive.enabled?'cloud:'+(drive.pending||0):'local';},
   start(mode){
    if(!session||!['local','full'].includes(mode)||this.result==='busy'||action.disabled)return false;
    this.result='busy';
    const handle=session.handle;
    const checkSession=()=>{if(stopped||session?.handle!==handle)throw Error('仓库连接已变化');};
    const protect=async()=>{
     const ctx=window.SillyTavern?.getContext?.();
     if(document.querySelector('.edit_textarea')||document.querySelector('#send_textarea')?.value?.trim()||(typeof ctx?.isGenerating==='function'?ctx.isGenerating():ctx?.isGenerating)===true)throw Error('请先结束生成、保存编辑并处理草稿');
     const changes=()=>JSON.stringify((window.SillyTavern?.getContext?.()||ctx)?.chat?.map(m=>[m.mes,m.swipe_id]));
     const before=changes();
     if(ctx?.chat?.length&&typeof ctx.saveChat==='function')await ctx.saveChat();
     await pause5(450);checkSession();
     const state=await call('timeStatus');
     if(!state.opts.keys.length)throw Error('请设置洄游范围');
     if(mode==='local'&&state.cloudConfigured)await call('cloudPause');
     let local;
     for(let i=0;i<8;i++){
      try{local=await call('timeCapture',{exit:true});break;}
      catch(e){if(!e.message.includes('已有任务')||i===7)throw e;await pause5(500);checkSession();}
     }
     if(!local.task42||local.task42.skipped||local.task42.failed||!local.task42.count)throw Error('本地保护未完整完成');
     checkSession();
     if(mode==='full'&&state.cloudConfigured){
      const current=await call('driveStatus');
      if(current.paused)throw Error('云端上传已暂停，请先继续或仅保存到本地');
      if(!current.enabled)throw Error('请重新连接云端并解锁');
      if(!current.active)await call('cloudPush');
      for(let n=0;n<960;n++){
       await pause5(600);checkSession();
       const {cloud:c}=await api('progress',{watch42:true});presentCloud(c);
       if(!c?.enabled||c.paused||c.error)throw Error('尚未确认云端备份');
       if(c.transferTask?.pausedAt){n--;continue;}
       if(!c.active&&!c.pending&&c.at)break;
       if(n===959||!c.active&&c.pending)throw Error('仍有待上传的变化');
      }
     }
     checkSession();
     if(mode==='local'&&relayActive)stopRelay=true;
     if(mode==='full'&&relayActive&&!stopRelay){
      if(!relayState?.ready)throw Error('接力未完成，请先核验');
      await finishRelay('publish');
     }
     if(changes()!==before||document.querySelector('.edit_textarea')||document.querySelector('#send_textarea')?.value?.trim())throw Error('聊天仍有改动，请再次保存');
    };
    protect().then(()=>{this.result='ok';},e=>{this.result='failed';notify(e.message,'error');});
    return true;
   }
  };
  if(!r.alpha6)for(const i of [7,8])sections[i].content.replaceChildren(note('请更新归巢至 Alpha 6 并重启酒馆。'));
  const shelfShortcut=()=>control('打开资料库 · 手机覆盖电脑',()=>jump(6,cloudHome.querySelector('details')||cloudHome),'mg-wide');
  const storage6=make('div');device.append(storage6);
  async function six(start=false){
   const a=sections[7].content,m=sections[8].content,key=local+':six:'+session.id;
   const current=session;
   const state=await call('timeBeaconStatus'),o=state.opts;
   if(stopped||session!==current)return;
   let cfg={};
   try{
    const saved=JSON.parse(browserPref('localStorage',key)||'{}');
    if(!saved||typeof saved!=='object'||Array.isArray(saved)||saved.remote&&!Array.isArray(saved.keys))throw Error();
    cfg=saved;
   }catch{notify('本机迁徙偏好无法读取，本次使用默认设置。','warning');}
   const persist=()=>browserPref('localStorage',key,JSON.stringify(cfg));
   const describe=p=>(p.name||'自动快照')+' · '+new Date(p.at).toLocaleString()+' · '+p.count+' 项 · '+fmt(p.bytes);
   const pick=(parent,keys,selected)=>{
    const set=new Set(selected);
    const names={'@model':'模型与生成参数','@world':'全局世界书选择','@preset':'当前预设','@personas':'用户人设','@regex':'正则','@extensions':'整组扩展配置 · 仅手动迁徙'};
    for(const k of keys)parent.append(switchRow(names[k]||friendly(k),set.has(k),on=>on?set.add(k):set.delete(k)));
    return ()=>[...set];
   };
   async function renderStorage(){
    let loc;
    try{loc=await call('storeInfo');}
    catch(e){
     if(stopped||session!==current)return;
     storage6.replaceChildren(note('存储位置读取失败 · '+e.message));
     button(storage6,'重试读取存储位置',renderStorage);
     return;
    }
    if(stopped||session!==current)return;
    storage6.replaceChildren();
    const folder=group('归巢存储位置',false,storage6);
    folder.append(note(loc.dir),note('本机整库含凭据和明文快照，请选私人磁盘。单独指定的洄游目录保持原位。'));
    if(loc.old){
     folder.append(note('保留副本 · '+loc.old));
     button(folder,'清理旧目录',async()=>{
      if(!await ask('确认新位置可用，永久删除未变化的旧目录？'))return;
      await call('storeClean',{confirm:true});locked();return '已清理，请重新扫描';
     });
    }else{
     const target=field(folder,'本机绝对路径，例如 D:\\Migratory-Nest','text');
     button(folder,'复制并校验整库',async()=>{
      if(!target.value.trim()||!await ask('暂停保护并复制到新位置？旧目录会保留。完成后请重新扫描。'))return;
      await call('storeMove',{target:target.value.trim(),confirm:true});locked();return '已切换位置，请重新扫描';
     });
    }
   }
   a.replaceChildren(note('快照记录此刻的文件清单。上传校验完成后，另一台设备才能读取。'));
   if(r.alpha74)a.prepend(shelfShortcut());
   const rules=group('范围与触发时机',false,a);
   rules.append(switchRow('自动备份后创建',o.auto,v=>o.auto=v),switchRow('候鸟退出保护时创建',o.exit,v=>o.exit=v),
    switchRow('跟随洄游 · '+state.keys.map(friendly).join('、'),o.follow,v=>o.follow=v));
   const presets=select5(rules,[['','独立范围 · 自定义'],...o.presets.map((x,i)=>[String(i),x.name])]);
   const choices=make('div','mg-choices');rules.append(choices);
   const all=[...new Set([...r.folders.filter(f=>f.selectable).map(f=>f.key),'chats','group chats','@model','@preset','@world','@personas','@regex','@extensions',...o.keys,...o.presets.flatMap(x=>x.keys)])];
   let selected;
   presets.onchange=()=>{choices.replaceChildren();selected=pick(choices,all,o.presets[presets.value]?.keys||(o.follow?state.keys:o.keys));};
   presets.onchange();
   const preset=field(rules,'另存范围名称（可选）','text');
   button(rules,'更新所选预设',async()=>{
    const item=o.presets[presets.value];if(!item)throw Error('请先选择预设');
    if(activePreset===item.name)throw Error('该预设正在接力，请另存副本并更新云端');
    item.keys=selected();item.name=preset.value.trim()||item.name;
    await call('timeBeaconSave',{options:o});await six();return '预设已更新，历史快照不变';
   });
   button(rules,'删除所选预设',async()=>{
    const item=o.presets[presets.value];if(!item||!await ask('仅删除预设 '+item.name+'？不会删除历史快照。'))return;
    if(activePreset===item.name)throw Error('请先更换接力预设');
    o.presets.splice(Number(presets.value),1);await call('timeBeaconSave',{options:o});await six();return '预设已删除';
   });
   button(rules,'保存设置或另存预设',async()=>{
    o.keys=selected();const name=preset.value.trim();
    if(name===activePreset&&name)throw Error('接力预设正在使用，请换个名字');if(name)o.presets=[...o.presets.filter(p=>p.name!==name),{name,keys:o.keys}];
    await call('timeBeaconSave',{options:o});await six();return '已保存，独立范围需关闭跟随';
   });
   a.append(note('当前范围 · '+(o.follow?state.keys:o.keys).map(friendly).join('、')));
   const name=field(a,'快照名称 · 填写后永久保留','text');
   button(a,'创建本机快照',async()=>{
    const p=await call('timeBeaconCreate',{name:name.value});await six();return '本机已校验 · '+describe(p);
   });
   button(a,'上传快照和洄游历史',async()=>{presentCloud(await call('cloudPush'));void monitor();return '已提交，请等待云端校验';});
   for(const p of state.points){const item=group(describe(p),false,a);item.append(note(p.keys.map(friendly).join('、')));}
   m.replaceChildren(note('从另一台设备拉取到本机。请先结束生成和编辑，迁徙完成后刷新酒馆。'));
   if(state.undo){
    m.append(note((state.undo.pending?'上次任务中断 · ':'最近回退点 · ')+new Date(state.undo.at).toLocaleString()+' · '+state.undo.count+' 项'));
    button(m,'回退上次迁徙',async()=>{
     if(!await ask('撤销上一次迁徙？遇到新编辑会暂停。'))return;
     await call('timeRollback');relayHead='';relayPlan=null;await six();return '已回退。请刷新酒馆并重新核对接力版本再发布';
    });
   }
   const startup=select5(m,[['ask','启动检查并询问'],['manual','仅手动检查'],['auto','已授权设备 · 无冲突自动增量']]);
   startup.value=cfg.start||'ask';startup.onchange=()=>{cfg.start=startup.value;persist();};
   m.append(note('启动检查需要打开酒馆自动扫描并解锁仓库。自动增量只使用手动迁徙成功的来源和范围。'));
   await renderStorage();
   if(stopped||session!==current)return;
   if(!r.alpha63){m.append(note('请更新归巢至 Alpha 6.3 并重启后再比较快照。'));return;}
   m.append(note('齐羽 · 同名扩展的仓库来源不同时'));
   const policy=select5(m,[['keep','保留各端来源 · 版本与内容一致即可'],['match','统一为基准设备的来源'],['ask','逐项询问']]);
   policy.value=cfg.policy||'keep';
   policy.onchange=()=>{cfg.policy=policy.value;persist();results.replaceChildren();};
   const results=make('div');
   async function discover(initial){
    results.replaceChildren();
    const {folders}=await call('driveList');
    let count=0;
    for(const f of folders.filter(x=>x.name.startsWith('Nest5-'+session.id+'-')&&!x.name.endsWith(dev.id))){
     const {device:peer,points}=await call('cloudBeacons',{remote:f.id});
     if(!points.length)continue;
     count++;
     const box=group(peer.name+' · '+peer.id.slice(-8),true,results);
     const point=select5(box,points.map(p=>[p.id,describe(p)]));
     const detail=make('div');box.append(detail);
     function renderPoint(){
      const p=points.find(x=>x.id===point.value);
      detail.replaceChildren();
      const known=cfg.remote===f.id;
      const selected=pick(detail,p.keys,known?p.keys.filter(k=>cfg.keys.includes(k)):p.keys);
      const mode=select5(detail,[['keep','覆盖同名 · 保留本机独有'],['mirror','镜像 · 独有文件移入回退点'],['increment','增量 · 比较双方变化']]);
      const ignore=field(detail,'设备专属扩展 · 如 全局/abc，英文逗号分隔','text');ignore.value=cfg.ignore||'';
      const output=make('div');
      const choices=Object.create(null);
      async function preview(automatic=false){
       output.replaceChildren();
       const args={policy:policy.value,choices:{...choices},remote:f.id,point:p.id,keys:selected(),mode:mode.value,ignore:ignore.value.split(',').map(s=>s.trim()).filter(Boolean)};
       const plan=await call('cloudPlan',args),al=plan.alignment;
       const counts={};for(const x of plan.changes)counts[x.type]=(counts[x.type]||0)+1;
       output.append(note('本机 '+al.local+' ← '+al.remote+' · 扩展差异 '+al.diff.length+' 项'),
        make('b','',Object.entries(counts).map(([k,v])=>k+' '+v).join(' · ')||'文件一致'));
       if(al.legacy){
        output.append(note('快照使用不同版本的指纹。请两端更新至 Alpha 6.3，来源端重新扫描并创建、上传新快照。'));
        return false;
       }
       if(al.diagnostics?.length){
        const files=group('扩展文件差异 · '+al.diagnostics.length+' 个扩展',false,output);
        files.append(note('仅换行不同不会阻止迁徙。文件按本机与基准设备对比，每个扩展最多展示 100 项。'));
        const labels={format:'仅换行不同',content:'内容不同',local:'本机独有',remote:'基准独有'};
        for(const item of al.diagnostics){
         const summary=Object.entries(item.counts).filter(([,v])=>v).map(([k,v])=>labels[k]+' '+v).join(' · ');
         const section=group(item.id+' · '+(summary||'部分明细'),false,files);
         if(item.partial)section.append(note('明细已截断，仅展示可确认的差异。整包指纹仍覆盖完整扫描范围。'));
         for(const row of item.files)section.append(note(labels[row.kind]+' · '+row.file));
        }
       }
       if(al.sources?.length){
        const src=group('仓库来源差异 · '+al.sources.length,true,output);
        for(const v of al.sources){
         src.append(note(v.id+' · 本机 '+(v.left||'未识别')+' ← 基准 '+(v.right||'未识别')));
         if(policy.value==='ask'){
          const sel=select5(src,[['ask','请选择'],['keep','保留各端来源'],['match','采用基准来源']]);
          sel.value=v.action;
          sel.onchange=()=>{choices[v.id]=sel.value;};
         }
        }
        if(policy.value==='ask'){
         button(src,'按选择重新比较',async()=>{await preview();});
         if(al.sources.some(v=>v.action==='ask'))return false;
         src.onchange=()=>{output.replaceChildren(src);};
        }
       }
       if(al.blocked){
        const align=group('齐羽 · 请先统一环境',true,output);
        align.append(note('沿当前分支更新并重新扫描，不自动换分支或降级。'),
         note('本机源码变化 '+al.patches.length+' 处，保留原文件。可暂不同步，继续编辑。'));
        if(al.branchConflict)align.append(note('酒馆分支不同，请手动统一后重扫 · '+al.hostBranches.join(' ↔ ')));
        for(const x of al.patches)align.append(note(x.file+' · '+(x.kind||'未知修改')));
        const list=group('查看扩展差异',false,align);
        for(const d of al.diff)list.append(note(d.id+' · 本机 '+gitLabel(d.local)+' ← 基准 '+gitLabel(d.remote)+(d.direct?' · 需单独授权传输':'')));
        const target=select5(align,[['latest','沿当前分支更新']]);
        const strategy=select5(align,[['git','Git 对应版本优先'],['config','只处理配置 · 程序自行对齐'],['direct','逐项直接传输']]);
        const patch=select5(align,[['keep','保留源码修改，有修改时暂停'],['reapply','备份并尝试重放已识别补丁'],['stop','检查到补丁就停止']]);
        align.append(note('更新酒馆前自动备份已跟踪的修改，未知修改暂停。停服后在酒馆根目录运行 node plugins/ST-Nest/align.mjs 计划文件。先预览，再按说明应用。仅使用自己生成的计划和可信代码。'));
        button(align,'导出齐羽计划',async()=>{
         if(patch.value==='stop'&&al.patches.length)return '请先处理本机源码修改';
         const diff=[];
         for(const d of al.diff){
          const x=d.remote;
          let consent=false;
          if(strategy.value!=='config'&&x&&(strategy.value==='direct'||d.direct)){
           consent=await ask('允许单独传输 '+d.id.replace(/[<>&]/g,'')+' 的扩展文件？需要停服后手动导出并传送，拒绝则跳过。');
          }
          diff.push({...d,consent});
         }
         const plan={format:'nest6',...al,diff,target:target.value,patch:patch.value,strategy:strategy.value};
         download(new Blob([JSON.stringify(plan,null,2)],{type:'application/json'}),'nest-align.json');
         return '计划已导出，未更改程序。完成齐羽后请重启并重新扫描。';
        });
        button(align,'暂不同步，继续编辑',async()=>{output.replaceChildren();return '已保留当前环境';});
       }
       const files=group('查看逐项预览',false,output);
       for(const c of plan.changes)files.append(note(c.type+' · '+friendly(c.rel)));
       if(al.blocked)return false;
       const resolution=counts['冲突']?select5(output,[['','冲突需确认'],['local','冲突保留本机'],['source','冲突采用来源']]):null;
       async function apply(auto){
        if(!auto&&counts['移入回退点']&&!await ask('将从本机移走 '+counts['移入回退点']+' 个文件。已核对逐项预览，确认继续？'))return;
        if(!auto&&plan.changes.some(c=>c.rel==='@extensions')&&!await ask('旧快照包含整组扩展配置，同名设置会被覆盖。确认继续？'))return;
        if(!auto&&!await ask('按本次预览写入本机？会替换上次回退点。请暂停编辑，完成后刷新酒馆。'))return;
        const {changed}=await call('cloudApply',{...args,token6:plan.token,automatic:auto,resolve:resolution?.value});
        Object.assign(cfg,{remote:f.id,point:p.id,keys:args.keys,ignore:args.ignore.join(',')});persist();
        await six();return '迁徙完成 · '+changed+' 项，请刷新酒馆';
       }
       if(automatic&&!plan.manualOnly&&!plan.changes.some(c=>c.type==='移入回退点')&&plan.baseline&&!resolution&&!plan.changes.some(c=>c.rel.startsWith('@'))&&!document.querySelector('.edit_textarea')&&!document.querySelector('#mes_stop')?.getClientRects().length&&!document.querySelector('#send_textarea')?.value){
        notify(await apply(true));return true;
       }
       button(output,'确认本次迁徙',()=>apply(false));return false;
      }
      button(detail,'比较并预览',async()=>{await preview();});detail.append(output);
      detail.onchange=event=>{if(!output.contains(event.target))output.replaceChildren();};
      detail.onclick=e=>{if(e.target.closest('[role=switch]'))output.replaceChildren();};
      return async()=>{
       if(!initial||browserPref('sessionStorage',key+f.id)===p.id||known&&cfg.point===p.id)return;
       browserPref('sessionStorage',key+f.id,p.id);
       if(known&&startup.value==='auto'&&cfg.keys.every(k=>p.keys.includes(k))){
        mode.value='increment';if(await preview(true))return;
       }
       if(await ask('另一台设备有新快照，打开迁徙查看？')){show.open();navigate(3);}
      };
     }
     point.onchange=renderPoint;await renderPoint()();
    }
    if(!count)results.append(note('暂无其他设备的快照。请在来源端创建并上传，等待校验完成。'));
   }
   button(m,'查找其他设备的快照',async()=>{await discover(false);});m.append(results);
   if(r.alpha7)await drawRelay(start,o);
   if(start&&!relayActive&&startup.value!=='manual'&&(await call('driveStatus')).connected)await discover(true);
  }
  function select5(parent,choices){
   const el=make('select','text_pole mg-name');
   for(const [value,t] of choices){const opt=make('option','',t);opt.value=value;el.append(opt);}
   el.value=choices[0]?.[0]||'';parent.append(el);return el;
  }
  let relayState=null,relayTimer,relayDirty=0,relayPending=false,relayBusy=false,relayPanel,relayMessage,relayPlan,relayModal;
  let stopRelay=false,relayHead='',relayDraft,activePreset='',relayActive=false;
  const relayKey=()=>local+':relay7:'+session?.id;
  const leaving=()=>{
   if(!session||!relayState||stopRelay||relayBusy)return;
   const withdraw=relayState.waiting?.includes(dev.id)&&relayState.owner!==dev.id;
   if(!withdraw&&(!relayState.ready||editing()||relayState.review))return;
   void fetch('/api/plugins/nest/vault',{method:'POST',keepalive:true,headers:getRequestHeaders(),
    body:JSON.stringify({op:'cloudRelay',cmd:withdraw?'withdraw':'leaving',token,id:dev.id,box:session.id,handle:session.handle,head:relayState.head})}).catch(()=>{});
  };
  window.addEventListener('pagehide',leaving);
  hooks.push(()=>window.removeEventListener?.('pagehide',leaving));
  function cleanRelay(){
   clearInterval(relayTimer);relayModal?.remove();relayModal=null;
   relayState=relayPlan=null;relayHead=activePreset='';relayActive=false;stopRelay=false;relayDirty=0;relayPending=false;
   sections[9].content.replaceChildren(note('解锁加密仓库后管理齐羽。'));
  }
  function markRelay(){if(relayState?.ready&&relayState.settings.live){relayDirty++;setTimeout(()=>void checkRelay(),900);}}
  function editing(){
   return document.querySelector('.edit_textarea')||document.querySelector('#mes_stop')?.getClientRects().length||document.querySelector('#send_textarea')?.value;
  }
  function relayLock(text,buttons=[]){
   if(!text){relayModal?.remove();relayModal=null;renderTransfer(strip.current());return;}
   if(!relayModal){
    relayModal=make('dialog','mg-relay-lock');
    relayModal.addEventListener('cancel',e=>e.preventDefault());
    document.body.append(relayModal);relayModal.showModal();
   }
   relayModal.replaceChildren(make('h3','','迁徙 · 接力'),note(text));
   renderTransfer(strip.current());
   for(const [label,fn] of buttons){
    const btn=control(label,async()=>{btn.disabled=true;try{await fn();}catch(e){notify(e.message,'error');}finally{btn.disabled=false;}},'mg-wide');
    relayModal.append(btn);
   }
  }
  async function relayCall(cmd,extra={}){
   const current=session;
   const state=cmd==='status'?await api('vault',{op:'cloudRelay',cmd,box:current.id,handle:current.handle}):await call('cloudRelay',{cmd,head:relayState?.head,...extra});
   if(stopped||session!==current)throw Error('仓库连接已变化');
   if(cmd!=='status'&&(!state?.joined||!state.member||!state.available))throw Error('本机未加入接力组，操作没有完成，请重新读取');
   relayState=state;
   if(state.settings)activePreset=state.joined?state.settings.preset.name:'';
   relayActive=state.joined;
   if(relayMessage)relayMessage.textContent=!state.available?'尚未创建接力组':!state.joined?'尚未加入 · '+activePreset:
    state.waiting.length?'多台设备在线，接力已暂停':state.ready?'本机使用中 · '+activePreset:state.owner?'其他设备占用中':'待接力 · '+activePreset;
   return state;
  }
  const addonKey=id=>id.replace(/^(用户|全局)\//,'前端/').normalize('NFC').toLowerCase();
  async function finishRelay(cmd,manual=false,share=[]){
   if(!relayState?.ready||editing())throw Error('请先完成接力检查、消息编辑及生成');
   if(relayState.ref&&relayState.applied!==relayState.ref.point)throw Error('请先接收并核对云端版本');
   const confirm=manual&&relayState.review?await ask('上次设备异常离线，已核对双方数据并确认发布本机版本？'):false;
   if(relayState.review&&!confirm)throw Error('人工接管后需手动核对并发布');
   const dirty=relayDirty;
   const options={confirm,share,confirmCode:share.length>0};
   let result=await relayCall(cmd,options);
   if(result.deletion){
    if(!manual||!await ask('云端将移除 '+result.deletion.deleted.length+' 项，请确认。\n'+result.deletion.deleted.slice(0,12).join('\n')))throw Error('删除待人工确认，已停止发布');
    result=await relayCall(cmd,{...options,confirmDelete:result.deletion.signature});
   }
   if(result.deletion)throw Error('删除范围已变化，请重新确认');
   if(!result.joined||!result.member||!result.ref?.point||result.applied!==result.ref.point||
     (cmd==='release'?result.owner!==null:!result.ready)||(!result.unchanged&&result.ref.device!==dev.id))
    throw Error('没有收到有效的接力确认，请重新读取并核对');
   relayPending=false;
   if(dirty===relayDirty)relayDirty=0;
   if(cmd==='release'){stopRelay=true;relayLock('本机已结束接力，可以关闭此页面。',[['管理共享配置（保持接力暂停）',()=>{relayLock('');show.open();jump(6,relayPanel);}],['重新进入',()=>{stopRelay=false;return checkRelay(true);}]]);}
   return '接力快照已上传并校验';
  }
  function nativeBatch(parent,rows,plan){
   const options=rows.filter(x=>!x.duplicate&&x.remote?.scope!=='后端'&&x.git&&
    (!x.local?x.remote.source.split('/').pop().toLowerCase()===x.remote.id.toLowerCase()&&!r.addons.some(a=>a.scope!=='后端'&&(a.source===x.remote.source||a.id.toLowerCase()===x.remote.id.toLowerCase())):
    x.local.state==='clean'&&x.local.branch===x.remote.branch&&x.local.source===x.remote.source));
   if(!options.length)return;
   const panel=group('优先使用酒馆原生安装与更新',true,parent),enabled=new Set(options);
   const label=x=>(x.local||x.remote).title||x.remote.title||x.remote.id;
   for(const x of options)panel.append(switchRow((x.local?'检查更新 · ':'缺失 · ')+label(x),true,on=>on?enabled.add(x):enabled.delete(x)));
   const progress=note('原生更新跟随当前分支，重新检查后仍有差异可使用下方精确对齐。');
   panel.append(progress);
   async function run(mode){
    const list=options.filter(x=>enabled.has(x)&&(mode==='all'||mode===(x.local?'update':'install')));
    if(!list.length)throw Error('没有勾选对应扩展');
    if(editing()||relayBusy||plan!==relayPlan)throw Error('请保存编辑并重新检查接力');
    if(!await ask('确认信任以下扩展来源并调用酒馆原生接口？全局安装会影响其他用户。\n'+list.map(x=>label(x)+' · '+(x.local||x.remote).scope+' · '+x.remote.source+' · '+x.remote.branch).join('\n')))return;
    const errors=[];let done=0;
    relayBusy=true;
    try{
     const names=new Set();
     for(const x of list){
      const name=x.remote.id.normalize('NFC').toLowerCase();
      if(names.has(name))throw Error('存在同名扩展，请分开处理');
      names.add(name);
     }
     await localTransfer('酒馆扩展','receive',list.length,async task=>{
     let next=0,stale=false;
     async function worker(){
      while(next<list.length){
      await task.checkpoint();
      if(next>=list.length)return;
      if(editing()||relayPlan!==plan){stale=true;return;}
      const x=list[next++];
      progress.textContent='正在处理 · '+label(x);
      try{
       if(x.local){
        const status=await nativeExtension('version',x.local,undefined,true);
        if(status.isUpToDate)continue;
        if(status.isUpToDate!==false||status.currentBranchName!==x.local.branch||!x.local.revision.startsWith(status.currentCommitHash||'invalid'))throw Error('本机已变化');
        await task.checkpoint();
        await nativeExtension('update',x.local,undefined,true);
       }else await nativeExtension('install',x.remote,x.remote.branch,true);
       done++;
      }catch{errors.push(label(x));}finally{task.done++;task.paint();}
      }
     }
     const settled=await Promise.allSettled(Array.from({length:Math.min(list.length,8)},worker));
     const fail=settled.find(v=>v.status==='rejected');
     if(fail)throw fail.reason;
     if(stale)throw Error('接力状态变化，请重新检查');
     },'items');
    }finally{relayBusy=false;}
    progress.textContent='原生处理完成 '+done+' 项'+(errors.length?'，未完成 · '+errors.join('、'):'，其余已是分支最新版');
    if(done){
     browserPref('localStorage',relayKey()+':resume','1');
     if(!errors.length||await ask(progress.textContent+'。现在刷新并重新检查？'))window.location.reload();
    }
   }
   for(const [mode,title] of [['install','一键安装缺失扩展'],['update','一键更新旧版扩展'],['all','全部处理']])button(panel,title,()=>run(mode));
  }
  function showReview(plan){
   relayPlan=plan;
   const area=sections[9].content;
   let box=area.querySelector?.('.mg-review');
   if(!box){box=make('div','mg-review');area.prepend(box);}
   box.replaceChildren(make('h4','','接力需要确认'));
   if(relayState?.recheck)box.append(note('本机已回退。请核对下列变化后再继续接力。'));
   if(plan.skipped?.length)box.append(note('旧快照缺少脚本，保留本机内容 · '+plan.skipped.join('、')));
   const al=plan.alignment;
   if(al.blocked){
    box.append(note('请先统一酒馆和已选扩展 · '+al.local+' ↔ '+al.remote));
    if(al.branchConflict)box.append(note('酒馆分支不同，请先手动统一分支 · '+al.hostBranches.join(' ↔ ')));
    if(al.local!==al.remote)box.append(note('酒馆版本不同，请先按当前分支更新酒馆。Windows 可使用下方原生更新。'));
    if(!r.alpha72)box.append(note('请先更新归巢到 Alpha 7.2 并重启酒馆。'));
    nativeBatch(box,al.diff,plan);
    const proposed=[];
    for(const x of al.diff){
     const a=x.remote,l=x.local;
     box.append(note((a?.title||l?.title||x.id)+' · 本机 '+(l?.scope||'')+' '+gitLabel(l)+' → '+gitLabel(a)));
     if(!r.alpha72||!a)continue;
     if(!l&&a.source&&a.scope!=='后端'&&r.addons.some(i=>i.scope!=='后端'&&i.source===a.source&&i.id!==a.id)){
      box.append(note('同仓库的扩展已安装在其他目录，请先核对名称。'));continue;
     }
     const list=[];
     if(x.duplicate){
      box.append(note('发现两个副本 · 用户 '+gitLabel(x.duplicate)+' · 全局 '+gitLabel(l)));
      if(x.duplicate.code===l.code&&a.code===l.code)list.push(['dedupe','保留全局，备份并移出用户副本']);
      else box.append(note('副本内容不同，暂停自动处理。请先核对并保留需要的一份。'));
     }else if(a.scope==='后端'&&a.id.toLowerCase()==='st-nest')box.append(note('请独立更新归巢并重启。'));
     else if(l&&!['clean','none'].includes(l.state))box.append(note('本机有修改或仓库异常，已保留原件，请先核对。'));
     else{
      if(x.git)list.push(['git','Git · '+a.branch+' · '+a.revision.slice(0,10)]);
      if(x.bundle)list.push(['direct','加密代码包 · 不含 Git 历史']);
      if(!list.length)box.append(note(a.scope==='后端'?'后端插件缺少可用仓库，请手动核对。':'请由来源设备在发布时附带这项扩展的加密代码包。'));
     }
     if(list.length){
      list.push(['skip','暂不处理']);
      if(x.duplicate||a.scope==='后端'||l&&l.source!==a.source||l?.branch&&l.branch!==a.branch)list.unshift(list.pop());
      proposed.push({x,method:select5(box,list)});
     }
    }
    if(proposed.length)button(box,'批量对齐并重新检查',async()=>{
     if(editing()||relayBusy||relayPlan!==plan)throw Error('请先结束生成、保存编辑并重新检查接力');
     const rows=[],lines=[];
     for(const {x,method} of proposed){
      const a=x.remote,l=x.local,m=method.value;
      if(m==='skip')continue;
      const row={id:x.id,method:m};
      if(m!=='dedupe'&&l){
       if(l.branch&&l.branch!==a.branch){
        if(!await ask(a.id+' · 从 '+l.branch+' 更改为 '+(a.branch||'无分支的代码包')+'？'))return;
        row.changeBranch=true;
       }
       if(l.source!==a.source){
        if(!await ask(a.id+' · 将本机来源 '+(l.source||'本地')+' 改为 '+(a.source||'本地代码包')+'？'))return;
        row.changeSource=true;
       }
      }
      rows.push(row);lines.push((l||a).scope+'/'+a.id+' · '+(m==='dedupe'?'移出用户副本':m==='git'?a.source+' @ '+a.revision.slice(0,10):'加密代码包'));
     }
     if(!rows.length)throw Error('请先选择需要对齐的扩展');
     if(!await ask('请核对以下 '+rows.length+' 项。扩展能执行代码，全局和后端修改会影响所有用户。旧目录将备份，确认信任来源并继续？\n'+lines.join('\n')))return;
     if(editing()||relayBusy||relayPlan!==plan)throw Error('状态已变，请重新检查');
     relayBusy=true;
     try{
      relayLock('正在下载并校验 '+rows.length+' 项，完成前请保持页面打开。');
      const result=await relayCall('align',{rows,confirm:true,planToken:plan.token});
      if(!result.aligned)throw Error('未完成安装，请重新检查');
      const info=result.aligned;
      browserPref('localStorage',relayKey()+':resume','1');
      browserPref('localStorage',relayKey()+':backups',JSON.stringify(info.backups));
      relayHead='';relayPlan=null;
      if(info.restart){
       box.replaceChildren(note('扩展已就位。请重启酒馆服务并解锁仓库，随后将重新核验。'));
       stopRelay=true;return '含后端插件，请重启酒馆';
      }
      stopRelay=true;window.location.reload();
     }finally{relayBusy=false;relayLock('');}
    });
   }else{
    const files=group('文件变化 · '+plan.changes.length,false,box);
    for(const item of plan.changes)files.append(note(item.type+' · '+friendly(item.rel)));
    const conflict=plan.changes.some(c=>c.type==='冲突');
    const resolution=conflict?select5(box,[['','选择冲突处理方式'],['local','冲突保留本机'],['source','冲突使用云端']]):null;
    button(box,'确认接收并保留回退点',async()=>{
     if(editing()||conflict&&!resolution.value)throw Error('请结束编辑，选择冲突处理方式');
     if(!await ask('确认已核对所有变化？会覆盖选定内容，角色卡或预设可能包含脚本。'))return;
     await pullRelay('resolve',{planToken:plan.token,resolve:resolution?.value,confirm:true});
    });
   }
   button(box,'重新检查',()=>pullRelay('preview'));
   show.open();jump(9);notify('请在齐羽核对接力内容','warning');
  }
  async function pullRelay(cmd='pull',args={}){
   if(editing())throw Error('请先保存编辑、结束生成并处理草稿');
   relayLock('正在检查环境和数据，请稍候…');
   try{
    const state=await relayCall(cmd,args);
    if(state.plan){showReview(state.plan);return;}
    if(!state.received||state.received!==state.applied||state.received!==state.ref?.point)throw Error('未核实接收结果，请重新检查接力');
    relayPlan=null;
    sections[9].content.querySelector?.('.mg-review')?.remove();
    if(state.changed){notify('已接收 '+state.changed+' 项，正在刷新酒馆');window.location.reload();}
    else notify('接力已核验');
   }finally{relayLock('');}
  }
  async function checkRelay(force=false){
   if(stopped||stopRelay||relayBusy||!session||!relayActive||action.disabled&&!force)return;
   relayBusy=true;
   try{
    let x=await relayCall('status');
    relayDraft=false;
    if(!x.joined){relayLock('');return;}
    if(!x.owner&&(force||x.settings.start))x=await relayCall('enter');
    if(x.owner&&x.owner!==dev.id&&!x.waiting.includes(dev.id)&&(force||x.settings.start))x=await relayCall('enter');
    if(x.waiting.length){
     const actions=[['重新检查',()=>checkRelay(true)]];
     if(x.owner===dev.id&&x.stale?.length){
      for(const id of x.stale)actions.push(['移除失联等待 · '+id.slice(-8),async()=>{
       if(!await ask('该设备持续失联至少三分钟。确认它已停止使用酒馆？只移出等待队列，保留组成员及其数据。'))return;
       const next=await relayCall('dismiss',{expired:[id],confirm:true});
       if(next.waiting.includes(id))throw Error('等待状态已变，请重新核验');
       relayLock('');await checkRelay(true);
      }]);
     }
     if(x.owner!==dev.id){
      actions.push(['退出本机接力',async()=>{await relayCall('withdraw');stopRelay=true;relayLock('接力已退出，请关闭本页。',[['重新进入',()=>{stopRelay=false;return checkRelay(true);}]])}]);
      if(x.wait>=180000)actions.push(['人工接管',async()=>{
       if(!window.confirm('旧设备可能还有未上传的数据。确定接管并在交接前人工核对吗？'))return;
       await relayCall('take',{confirm:true});relayLock('');await checkRelay(true);
      }]);
     }
     relayLock('多台设备在线，已禁止编辑和交接。请在后上线的设备退出接力。'+(x.owner===dev.id?'':'原设备持续失联三分钟后可人工申请接管。'),actions);
     return;
    }
    relayLock('');
    if(!x.ready)return;
    if(x.ref&&x.applied!==x.ref.point){
     if(relayHead!==x.head||force){await pullRelay();relayHead=x.head;}
     return;
    }
    if(force)relayPending=false;
    if(relayDirty&&!editing()&&!x.review&&!relayPending){
     try{await finishRelay('publish');}catch(e){relayPending=/删除|确认|冲突/.test(e.message);throw e;}
    }
   }catch(e){
    if(relayMessage)relayMessage.textContent='接力已暂停 · '+e.message;
    if(force||relayPending||relayHead||!relayDraft)notify('接力暂停 · '+e.message,'warning');
    relayDraft=true;
   }finally{relayBusy=false;}
  }
  async function nativeExtension(op,item,branch,batch=false){
   if(!['用户','全局'].includes(item.scope)||item.state!=='clean'||!item.source||!/^(github\.com|gitlab\.com|codeberg\.org|gitee\.com)(\/[\w.-]+){2,}$/i.test(item.source)||item.source.split('/').some(x=>/^\.+$/.test(x))||!/^[\w.-]+$/.test(item.id))throw Error('请先核对本地修改和仓库来源');
   const url='https://'+item.source+'.git';
   const body={global:item.scope==='全局',extensionName:item.id,branch,url};
   if(!batch&&op!=='branches'&&!await ask('确认使用酒馆原生接口处理 '+item.id+'？\n'+url+'\n'+(branch||item.branch)))return;
   const response=await fetch('/api/extensions/'+op,{method:'POST',headers:getRequestHeaders(),body:JSON.stringify(body)});
   if(!response.ok)throw Error('酒馆未能完成操作，请检查权限、仓库或分支');
   if(op==='branches'||op==='version')return response.json();
   if(batch)return;
   browserPref('localStorage',relayKey()+':resume','1');window.location.reload();
  }
  async function drawRelay(start,opts){
   const area=sections[9].content;
   const current=session,key=relayKey()+':qiyu';
   const info=await call('timeRelayInfo');
   if(session!==current||stopped)return;
   const savedKey=key+':saved';
   let pending=null,saved=null,volatile=false,cloud,relayChoices,refresh;
   const validList=v=>v&&[v.addons,v.scripts].every(a=>Array.isArray(a)&&a.every(id=>typeof id==='string'));
   try{
    const stored=JSON.parse(localStorage.getItem(key));
    if(validList(stored))pending=stored;
    const last=JSON.parse(localStorage.getItem(savedKey));
    if(validList(last))saved=last;
    if(pending?.saved){saved=pending;localStorage.setItem(savedKey,JSON.stringify(saved));}
   }catch{volatile=true;}
   const summary=note('');
   function persist(value){
    pending=value;
    try{
     if(value?.saved){
      localStorage.setItem(savedKey,JSON.stringify(value));saved=value;
     }
     if(value)localStorage.setItem(key,JSON.stringify(value));
     else localStorage.removeItem(key);
     volatile=false;
    }catch{volatile=true;}
    refresh();
   }
   relayPanel.replaceChildren();relayMessage=note('请先授权并启用本仓库云备份。');relayPanel.append(relayMessage);
   const peerList=make('div');relayPanel.append(peerList);
   const load=async()=>{
    const x=await relayCall('status');
    const peers=(await call('driveList')).folders.filter(f=>f.name.startsWith('Nest5-'+session.id+'-'));
    const members=new Set(x.settings?.members||[dev.id]);
    const ids=new Set([dev.id,...members,...peers.map(f=>f.name.slice(-36))]);
    peerList.replaceChildren();
    for(const id of ids){
     let label=id===dev.id?dev.name+'（本机）':id.slice(-8);
     const remote=peers.find(f=>f.name.endsWith(id));
     if(remote&&id!==dev.id)try{label=(await call('cloudBeacons',{remote:remote.id})).device.name+' · '+label;}catch{}
     peerList.append(switchRow(label,members.has(id),on=>on?members.add(id):members.delete(id)));
    }
    const list=[...opts.presets];
    if(x.settings)list.unshift(x.settings.preset);
    if(!list.length)list.push({name:'日常聊天',keys:['chats','group chats']});
    list.push({name:'日常创作',keys:['chats','group chats','@model','@preset','@personas','@regex','QuickReplies']});
    const sel=select5(peerList,list.map((p,i)=>[String(i),(x.settings&&i===0?'云端 · ':'')+p.name]));
    const preview=note(list[0].keys.join('、'));peerList.append(preview);
    sel.onchange=()=>preview.textContent=list[sel.value].keys.join('、');
    let startup=x.settings?.start??true,live=x.settings?.live??true;
    peerList.append(switchRow('启动接力',startup,v=>startup=v),switchRow('实时接力',live,v=>live=v),control('前往齐羽选择扩展和脚本',()=>jump(9),'mg-wide'));
    cloud=x.settings||{};peerList.append(summary);render(cloud);
    if(!x.available||x.joined)button(peerList,x.available?'更新共享接力配置':'创建共享接力组',async()=>{
     const draft=pending,choices=relayChoices();
     if(!await ask((draft?'将使用本机齐羽白名单替换共享选择。':'')+'共 '+choices.addons.length+' 个扩展、'+choices.scripts.length+' 个全局脚本。确认统一所选设备的预设和白名单？'))return;
     if(session!==current||pending!==draft)throw Error('选择已变化，请重新确认');
     if(x.head!==relayState.head)throw Error('配置已变化，请重新读取');
     await relayCall(x.available?'configure':'create',{settings:{members:[...members],preset:list[sel.value],start:startup,live,...choices}});
     if(draft&&pending===draft)persist(null);
     try{await load();}catch{ return '共享配置已提交，请重新读取核对'; }
     return '共享配置已保存';
    });
    if(x.member&&!x.joined)button(peerList,'确认本机加入接力',async()=>{
     if(!await ask('采用云端预设及齐羽白名单，并加入接力？'))return;
     await relayCall('join',{confirm:true});await load();await checkRelay(true);return '已加入';
    });
    if(x.joined){
     button(peerList,'开始或重新检查接力',()=>{stopRelay=false;return checkRelay(true);});
     if(r.alpha72){
      const selected=new Set((x.settings?.addons||[]).map(addonKey));
      const candidates=r.addons.filter(a=>a.scope!=='后端'&&a.code&&selected.has(addonKey(a.scope+'/'+a.id)));
      if(candidates.length){
       const codes=group('加密直传扩展代码 · 可选',candidates.some(a=>a.state!=='clean'||!a.source),peerList);
       codes.append(note('Git 可用时优先从原仓库取指定提交。无仓库或需要离线代码的扩展请在此勾选，核对文件后单独发布。'));
       const chosen=new Set();
       for(const a of candidates)codes.append(switchRow(a.scope+'/'+a.id,false,on=>on?chosen.add(a):chosen.delete(a)));
       button(codes,'附带勾选的代码包发布快照',async()=>{
        if(!chosen.size)throw Error('请勾选要上传代码的扩展');
        if(!await ask('加密上传以下扩展文件，接力设备可读取。请确认代码和配置不含私密内容。隐藏项、依赖及 data、logs、backups 不传输。\n'+[...chosen].map(a=>a.id).join('\n')))return;
        return finishRelay('publish',true,[...chosen].map(a=>({key:addonKey(a.scope+'/'+a.id),code:a.code})));
       });
      }
     }
     button(peerList,'立即发布接力快照',()=>finishRelay('publish',true));
     button(peerList,'保存并结束接力',()=>finishRelay('release',true));
    }
   };
   function render(cfg){
    cfg=pending||cfg;
    const status=note('');
    status.setAttribute('aria-live','polite');
    area.replaceChildren(status,note('本机保存仅限当前浏览器。到设备接力创建或更新共享配置后，其他设备才会采用这份白名单。'));
    if(info.scriptIssue)area.append(note('脚本结构异常，已暂停脚本选择，请检查重复 ID。'));
    area.append(note('酒馆 '+r.host.version+' · '+(r.host.git?.branch||'未识别分支')+'。需要更新时保留当前分支，完成后重新扫描。'));
    if(r.host.platform==='win32')button(area,'安排原生 BAT 更新',async()=>{
     if(editing()||relayState?.owner||!await ask('请先备份并结束接力。确认后请在十分钟内自行关闭酒馆终端，守候程序会启动原生 UpdateAndStart.bat。'))return;
     await call('prepareUpdate',{confirm:true});browserPref('localStorage',relayKey()+':resume','1');
     return '已安排，请在十分钟内关闭原酒馆终端';
    });
    const addons=new Set(cfg?.addons||[]),scripts=new Set(cfg?.scripts||[]);
    relayChoices=()=>({addons:[...addons],scripts:[...scripts]});
    refresh=()=>{
     const state=volatile?'本机存储不可用，请勿刷新':pending?(pending.saved?'本机已保存 · 待提交':'未保存修改 · 草稿已暂存'):cloud?'已读取共享配置':'尚未读取共享配置';
     status.textContent=summary.textContent='齐羽 · '+state+' · 扩展 '+addons.size+' · 全局脚本 '+scripts.size;
    };
    refresh();
    function toggle(set,id,on){
     if(on)set.add(id);else set.delete(id);
     persist({...relayChoices(),saved:false});
    }
    function save(){
     persist({...relayChoices(),saved:true});
     restore.hidden=!saved;
     notify(volatile?'保存失败，请勿刷新页面':'白名单已保存到本机，尚未提交到云端',volatile?'error':'success');
    }
    area.append(control('保存本机白名单',save,'mg-wide'),control('前往设备接力',()=>jump(6,relayPanel),'mg-wide'));
    const restore=button(area,'恢复上次保存的本机白名单',async()=>{
     if(!saved||!await ask('用上次明确保存的本机白名单替换当前勾选？不会修改云端。'))return;
     persist(saved);render(cloud);
     return volatile?'已恢复到页面，本机存储不可用':'本机白名单已恢复，尚未提交';
    });
    restore.hidden=!saved;
    if(cloud)button(area,'放弃本机更改并使用已读取的配置',async()=>{
     if(!await ask('放弃当前选择并恢复已读取的配置？仍保留上次明确保存的本机白名单。'))return;
     persist(null);render(cloud);
     return volatile?'已切换，本机存储清理失败':'已恢复上次读取的选择';
    });
    const ext=group('扩展白名单',true,area),js=group('酒馆助手 · 全局脚本',false,area);
    const known=new Set();
    for(const id of new Set([...addons,...r.addons.map(a=>a.scope+'/'+a.id)])){
     const identity=addonKey(id);
     if(known.has(identity)){addons.delete(id);continue;}
     known.add(identity);
     const matches=r.addons.filter(a=>addonKey(a.scope+'/'+a.id)===identity);
     const item=matches[0];
     if(matches.length>1)ext.append(note('检测到同名副本，请核对 · '+matches.map(a=>a.scope+'/'+a.id).join('、')));
     else if(item&&item.scope+'/'+item.id!==id)ext.append(note('复用本机 '+item.scope+'/'+item.id+'，无需重复安装'));
     ext.append(switchRow((item?.title?item.title+' · '+item.scope:id)+' · '+(item?.branch||item?.version||'未安装'),addons.has(id),v=>toggle(addons,id,v)));
     if(item?.state==='clean'&&item.scope!=='后端'&&item.source){
      const ops=group('更新与分支 · '+(item.title||item.id),false,ext);
      button(ops,'更新当前分支',()=>nativeExtension('update',item));
      button(ops,'读取分支',async()=>{
       const rows=await nativeExtension('branches',item);
       const choices=select5(ops,rows.map(x=>[x.name,x.name]));
       button(ops,'切换至所选分支',()=>nativeExtension('switch',item,choices.value));
      });
     }
    }
    for(const id of new Set([...scripts,...info.scripts.map(x=>x.id)])){
     const s=info.scripts.find(x=>x.id===id);
     js.append(switchRow(s?[s.folder,s.name].filter(Boolean).join(' / '):id,scripts.has(id),v=>toggle(scripts,id,v)));
    }
    refresh();
    try{
     const backups=JSON.parse(browserPref('localStorage',relayKey()+':backups')||'[]');
     if(backups.length){
      const log=group('上次对齐的本机备份目录',false,area);
      for(const item of backups)log.append(note(item.id+' · '+item.path));
     }
    }catch{}
    area.append(control('保存本机白名单',save,'mg-wide'),control('返回云端备份',()=>jump(6,relayPanel),'mg-wide'));
   }
   render(relayState?.settings);
   button(relayPanel,'读取接力设备与共享配置',load);
   const resuming=start&&browserPref('localStorage',relayKey()+':resume');
   if(resuming){notify('已重新扫描，正在复检齐羽和接力内容');show.open();jump(9);}
   if(info.joined||start&&browserPref('localStorage',relayKey()+':resume')){
    browserPref('localStorage',relayKey()+':resume','');
    try{await load();if(start)await checkRelay(!!resuming);else if(relayPlan)showReview(relayPlan);}catch(e){relayMessage.textContent='等待联网核验 · '+e.message;relayActive=info.joined;}
   }
   clearInterval(relayTimer);relayTimer=setInterval(()=>void checkRelay(),15000);
  }
  let clearShelf=()=>{},checkShelf=async()=>{};
  let paintPublish=()=>{},paintReceive=()=>{};
  function setupShelf(){
   const home=group('资料库 · 手机覆盖电脑与增量同步',true,cloudHome);
   home.append(note('两端连接同一 Google 项目并解锁同一个归巢仓库。手机发布，电脑接收。新电脑可在下方「找回我的数据」发现资料库并找回仓库。'));
   const create=group('新建资料库',false,home),name=field(create,'资料库名称','text');
   const lock=select5(create,[['same','沿用仓库解锁'],['own','独立密码']]);
   const password=field(create,'独立密码 · 至少 12 位'),again=field(create,'再次输入独立密码');
   lock.onchange=()=>{password.hidden=again.hidden=lock.value==='same';};lock.onchange();
   const list=make('div'),detail=make('div');
   let current,choices=[],generation=0;
   clearShelf=()=>{generation++;list.replaceChildren();detail.replaceChildren();choices=[];current=null;};
   const api74=async(cmd,options={})=>{
    if(!session)throw Error('请先解锁加密仓库');
    const g=generation;
    const out=await call('cloudShelf',{library:current?.id,revision:current?.revision,cmd,...options});
    if(g!==generation||!session||stopped)throw Error('页面已变化，请重新打开资料库');
    return out;
   };
   checkShelf=async()=>{
    if(!session||editing()||stopped||relayActive)return;
    const {id,joined}=await call('timeShelfActive');
    if(!id||joined)return;
    const x=await api74('open',{library:id});
    if(x.request&&x.own)notify(x.request.device+' 请求重新发布「'+x.name+'」','warning');
    if(!x.local?.some(v=>v.accept==='auto')||!x.rules.length||editing())return;
    const args={library:id,revision:x.revision,rules:x.local,mirror:false};
    const p=await api74('plan',args);
    if(!p.changes.some(c=>c.type!=='保留'))return;
    if(!p.baseline||p.manualOnly||editing()){
     notify('「'+x.name+'」有变化，请到资料库核对','warning');return;
    }
    const out=await api74('apply',{...args,planToken:p.token,automatic:true});
    if(out.changed)window.location.reload();
   };
   const date=t=>t?new Date(t).toLocaleString():'尚未发布';
   async function refreshList(){
    choices=(await api74('list')).list;list.replaceChildren();
    if(!choices.length)list.append(note('当前仓库还没有资料库。请先在手机新建，或确认已解锁同一个仓库。'));
    for(const [i,x] of choices.entries()){
     const title=x.locked?'待解锁资料库 '+(i+1)+' · '+date(x.at):x.name+' · '+(x.device||'尚未发布')+' · '+x.count+' 项';
     const g=group(title,!!x.request,list);
     if(x.request)g.append(note(x.request.device+' 请求重新上传 · '+date(x.request.at)));
     const secret=x.locked?field(g,'独立密码'):null;
     button(g,'打开资料库',async()=>{
      const password=secret?.value;if(secret)secret.value='';
      render(await api74('open',{library:x.id,password}));await refreshList();
     });
    }
   }
   button(create,'创建并打开',async()=>{
    if(lock.value==='own'&&password.value!==again.value)throw Error('两次输入的密码不同');
    const options={name:name.value,private:lock.value==='own',password:password.value};
    password.value=again.value='';render(await api74('create',options));create.open=false;await refreshList();
   });
   button(home,'查看或刷新资料库',refreshList);
   home.append(list,detail);
   button(home,'回退上一次迁移或初始化',async()=>{
    if(editing()||!await ask('确认回退最近一次迁移？将关闭资料库自动接收，请先结束编辑。'))return;
    await call('timeRollback');window.location.reload();
   });
   function render(x){
    current=x;detail.replaceChildren(make('h4','',x.name),note('本机 · '+dev.name+'　最近发布 · '+(x.device||'无')+'　'+date(x.at)));
    if(x.request)detail.append(note(x.request.device+' 请求来源设备重新发布，请在来源设备扫描并发布。'));
    const action74=(p,title,cmd,args)=>button(p,title,async()=>{
     const data=typeof args==='function'?args():args;
     if(data===false)return;
     const result=await api74(cmd,data);
     render(result);await refreshList();return '已完成';
    });
    const tools=group('资料库管理',false,detail);
    const rename=field(tools,'新名称','text');
    action74(tools,'重命名资料库','rename',()=>({name:rename.value}));
    const folder=field(tools,'例如 角色卡/原创/北荒','text');
    action74(tools,'创建多级文件夹','folder',()=>({folder:folder.value}));
    button(tools,'锁定并关闭',async()=>{await api74('lock');clearShelf();await refreshList();});
    action74(detail,'请求来源设备重新上传','request',{});
    const workspace=make('div','mg-scope-picker');
    button(detail,'扫描本机 · 选择发布和接收范围',async()=>{
     const scan=await api74('scan');workspace.replaceChildren();configure(scan);
    });
    detail.append(workspace);
    const browse=group('只读预览与文件整理 · '+x.files.filter(f=>!f.trash).length+' 项',false,detail);
    const search=field(browse,'搜索名称或分类','search');
    const folders=select5(browse,[['','全部文件'],['*','收藏'],['!','回收站'],...x.folders.map(v=>['/'+v,v])]);
    const rows=make('div');browse.append(rows);
    function display(limit=50){
     rows.replaceChildren();
     const filtered=x.files.filter(f=>(folders.value==='!'?f.trash:!f.trash&&(!folders.value||(folders.value==='*'?f.star:('/'+f.folder+'/').startsWith(folders.value+'/'))))&&
       (friendly(f.rel)+' '+(f.folder||'')).toLowerCase().includes(search.value.toLowerCase()));
     for(const f of filtered.slice(0,limit)){
      const rel=f.rel,g=group((f.star?'★ ':'')+friendly(rel)+(f.shared?' · 共享引用':'')+' · '+fmt(f.size),false,rows);
      g.append(note(f.folder||'未分类'));
      const tech=group('技术详情',false,g);tech.append(note(rel));
      if(!f.trash){
       const preview=make('div');
       button(g,'只读预览',async()=>{
        const v=await api74('preview',{rel});preview.replaceChildren();
        if(v.image){const img=make('img');img.src=v.image;img.alt=friendly(rel);img.style.maxWidth='100%';preview.append(img);}
        const t=make('pre','',v.text);t.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;max-height:55vh;overflow:auto';
        preview.append(t);if(v.partial)preview.append(note('仅展示前段内容，完整编辑请回酒馆。'));
       });g.append(preview);
       action74(g,f.star?'取消收藏':'收藏','organize',{rel,star:!f.star});
       const folder=select5(g,[['','未分类'],...x.folders.map(v=>[v,v])]);folder.value=f.folder||'';
       action74(g,'移动到所选分类','organize',()=>({rel,folder:folder.value}));
       const targets=choices.filter(y=>y.id!==x.id&&!y.locked);
       if(f.shared)action74(g,'解除引用并保留副本','detach',{rel});
       if(targets.length){
        const target=select5(g,targets.map(y=>[y.id,y.name]));
        for(const [cmd,title] of [['copy','复制'],['move','移动'],['share','共享引用']]){
         if(f.shared&&cmd!=='copy')continue;
         button(g,title+'到其他资料库',async()=>{
          if(!await ask('确认将「'+friendly(rel)+'」'+title+'到「'+target.selectedOptions[0].textContent+'」？'+(cmd==='share'?'读取最新内容时需同时解锁来源库。':cmd==='move'?'原件将转入回收站，已有引用可能中断。':'')))return;
          render(await api74(cmd,{target:target.value,rel}));await refreshList();return '已完成';
         });
        }
       }else g.append(note('跨库操作前，请先打开目标库解锁，再回到当前库。'));
      }
      button(g,f.trash?'从回收站还原':'移入回收站',async()=>{
       if(!f.trash&&!await ask('移入回收站会暂停相关共享引用，并可能影响后续同步。继续？'))return;
       render(await api74('organize',{rel,trash:!f.trash}));
      });
     }
     if(filtered.length>limit)button(rows,'继续显示',()=>display(limit+50));
     if(!filtered.length)rows.append(note('没有符合条件的文件'));
    }
    search.oninput=folders.onchange=()=>display();display();
    function configure(scan){
     const ui=new Map(),defaults=['characters','chats','groups','group chats','worlds','User Avatars','OpenAI Settings','KoboldAI Settings','NovelAI Settings','TextGen Settings','QuickReplies','context','instruct','sysprompt','reasoning','@personas','@preset','@world'];
     workspace.append(note('接收只处理与来源发布范围的交集，默认选择常用聊天数据。已勾选且来源为空的目录会清空电脑对应范围。分类只用于整理，不改变酒馆原路径。'));
     const quick=make('div','mg-quick');
     quick.setAttribute('role','group');quick.setAttribute('aria-label','批量选择范围和接收策略');
     workspace.append(quick);
     for(const key of scan.keys){
      const local=scan.files.filter(f=>f.rel.split('/')[0]===key),remote=x.files.filter(f=>!f.trash&&f.rel.split('/')[0]===key);
      if(local.some(f=>f.error)){workspace.append(note(friendly(key)+' · 扫描失败，已排除，请检查格式或链接'));continue;}
      const saved=(x.local||x.rules).find(v=>v.key===key);
      const g=group(friendly(key),false,workspace),policy=make('span','mg-policy'),counts=make('span','mg-counts');
      for(const text of ['本机 '+local.length+' 项',fmt(local.reduce((n,f)=>n+f.size,0)),'云端 '+remote.length+' 项'])counts.append(make('span','',text));
      g.firstChild.className='mg-module';
      g.firstChild.textContent='';
      g.firstChild.append(make('span','mg-module-title',friendly(key)),policy,counts);
      const mode=select5(g,[['off','不参与'],['all','全部，包含新增'],['only','仅同步勾选项'],['except','排除勾选项，包含新增']]);
      mode.value=saved?.mode||(!x.local&&!x.rules.length&&local.length&&defaults.includes(key)?'all':'off');
      const accept=select5(g,[['ask','接收前确认'],['auto','自动接收无冲突变化'],['off','不接收，仅发布']]);
      accept.value=saved?.accept||'ask';
      mode.setAttribute('aria-label',friendly(key)+' · 同步范围');
      accept.setAttribute('aria-label',friendly(key)+' · 接收策略');
      const paths=new Set(saved?.paths||[]);
      const value={mode,accept,paths,autoDelete:!!saved?.autoDelete};ui.set(key,value);
      g.append(switchRow('增量同步时自动接收删除',value.autoDelete,v=>value.autoDelete=v));
      const caption=()=>{
       policy.textContent=mode.selectedOptions[0].textContent;
       if(mode.value!=='off')policy.textContent+=' · '+accept.selectedOptions[0].textContent;
      };
      mode.onchange=accept.onchange=caption;caption();
      const options=new Set(paths);
      for(const {rel} of [...local,...remote]){
       for(let i=rel.indexOf('/',key.length+1);i>0;i=rel.indexOf('/',i+1))options.add(rel.slice(0,i+1));
       options.add(rel);
      }
      const choose=group('选择文件或子目录 · 仅勾选或排除模式生效',false,g);
      choose.ontoggle=()=>{
       if(!choose.open||choose.childElementCount>1)return;
       for(const rel of [...options].sort())choose.append(switchRow(friendly(rel)+(rel.endsWith('/')?'整个目录':''),paths.has(rel),v=>v?paths.add(rel):paths.delete(rel)));
      };
     }
     for(const [title,fn] of [['全选',v=>v.mode.value='all'],['清空',v=>v.mode.value='off'],['全部自动',v=>v.accept.value='auto'],['全部确认',v=>v.accept.value='ask']])quick.append(control(title,()=>ui.forEach(v=>{fn(v);v.mode.onchange();})));
     const rules=()=>[...ui].filter(([,v])=>v.mode.value!=='off').map(([key,v])=>({key,mode:v.mode.value,accept:v.accept.value,paths:[...v.paths],autoDelete:v.autoDelete}));
     let active=x.active;
     workspace.append(switchRow('解锁时自动接收 · 仅一个库，已加入旧接力组时暂停',active,v=>active=v));
     action74(workspace,'保存本机同步方案','prefs',()=>({rules:rules(),active}));
     const source=group('来源设备 · 发布本机快照',false,workspace);
     const speed=r.alpha75?select5(source,[['fast',r.alpha76?'快速上传 · 8 路（默认）':'快速上传 · 4 路'],['balanced',r.alpha76?'均衡上传 · 4 路':'均衡上传 · 3 路'],['eco','节省带宽 · 单路']]):null;
     if(!speed)source.append(note('更新两端归巢到 7.5 后可使用合包和暂停。'));
     const card=make('div','mg-transfer'),line=make('div'),stats=make('div','mg-note'),error=make('div','mg-warn');
     let currentTask,busy=false;
     const pause=control('暂停上传',async()=>{
      if(!currentTask||busy)return;
      busy=pause.disabled=true;error.textContent='';
      try{
       const result=await api('progress',{watch42:true,box:session.id,handle:session.handle,taskId:currentTask.id,shelfControl:currentTask.pausedAt?'resume':'pause'});
       if(!card.hidden&&result.time?.active)paintPublish(result.time.active);
      }catch(e){error.textContent=e.message;}finally{busy=pause.disabled=false;}
     },'mg-wide');
     card.hidden=true;card.append(line,stats,pause,error);
     const paint=a=>{
      currentTask=a.stage===2&&a.uploadAt?a:null;
      pause.hidden=!currentTask;
      if(!currentTask){line.textContent=a.stage===3?'正在复核文件并提交资料库…':'正在准备发布…';stats.textContent='';return;}
      const seconds=Math.max(.1,((a.pausedAt||Date.now())-a.uploadAt-a.pausedMs)/1000);
      const eta=Math.ceil(Math.max(0,a.total-a.done)*seconds/(a.done-a.reused));
      const remaining=a.done<=a.reused?'估算中':Math.floor(eta/60)+' 分 '+eta%60+' 秒';
      pause.textContent=a.pausedAt?'继续上传':'暂停上传';
      line.textContent=(a.pausedAt?'已暂停':'发布中')+' · '+(a.total?(Math.floor(1000*a.done/a.total)/10).toFixed(1):'0.0')+'% · '+fmt(a.done)+' / '+fmt(a.total);
      stats.textContent='已上传 '+fmt(a.sent)+' · 复用 '+fmt(a.reused)+(a.pausedAt?' · 在途请求会完成，请在 10 分钟内继续':' · 平均 '+fmt(a.sent/seconds)+'/s · 剩余 '+remaining);
     };
     let replace=false;
     source.append(switchRow('允许覆盖云端尚未接收的版本',false,v=>replace=v));
     button(source,'发布或重新上传所选数据',async()=>{
      if(editing())throw Error('请先结束生成并保存编辑');
      const localPaths=new Set(scan.files.map(f=>f.rel));
      const selected=rules(),matches=(v,rel)=>v.paths.some(p=>p===rel||p.endsWith('/')&&rel.startsWith(p));
      const gone=x.files.filter(f=>!f.trash&&selected.some(v=>v.key===f.rel.split('/')[0]&&(v.mode==='all'||matches(v,f.rel)===(v.mode==='only')))&&!localPaths.has(f.rel));
      if(!await ask('从「'+dev.name+'」发布到「'+x.name+'」？\n'+selected.map(v=>friendly(v.key)).join('、')+(replace?'\n允许覆盖未接收的云端版本。':'')+(gone.length?'\n云端将移入回收站 '+gone.length+' 项\n'+gone.map(f=>friendly(f.rel)).join('\n'):'')))return;
      if(speed&&!r.alpha77){paintPublish=paint;paint({});card.hidden=false;error.textContent='';card.scrollIntoView?.({block:'nearest'});}
      try{
       render(await api74('publish',{speed:speed?.value,rules:selected,confirm:true,remove:!!gone.length,removed:gone.map(f=>f.rel),replace}));
      }finally{paintPublish=()=>{};card.hidden=true;currentTask=null;}
      await refreshList();return '发布成功，请在接收端打开同一资料库';
     });
     source.append(card);
     const planBox=make('div');
     async function plan(mirror){
      if(editing())throw Error('请先结束生成、编辑并清空草稿');
      const args={rules:rules(),mirror},p=await api74('plan',args);
      planBox.replaceChildren(make('h4','',(p.source||x.name)+' → '+p.target+' · '+date(p.at)));
      const summary={},resolutions={};
      for(const c of p.changes)summary[c.type]=(summary[c.type]||0)+1;
      planBox.append(note(Object.entries(summary).map(([k,n])=>k+' '+n+' 项').join(' · ')||'所选数据已一致'));
      if(r.alpha77)planBox.append(note('接收时可在面板顶部暂停或取消。中断后重新预览同一份快照并确认，自动复用已校验的包。'));
      const changes=group('查看变化明细 · '+p.changes.length+' 项',!!summary['冲突']||p.changes.length<=10,planBox);
      for(const c of p.changes){
       changes.append(note(c.type+' · '+friendly(c.rel)));
       if(c.type==='冲突'){
        const choice=select5(changes,[['','请选择'],['source','使用云端'],['local','保留本机']]);choice.onchange=()=>resolutions[c.rel]=choice.value;
       }
      }
      const received=make('div','mg-transfer');received.hidden=true;
      planBox.append(received);
      button(planBox,mirror?'确认初始化本机':'确认增量接收',async()=>{
       if(editing()||JSON.stringify(args.rules)!==JSON.stringify(rules()))throw Error('编辑状态或范围已变，请重新预览');
       if(!await ask('确认从「'+(p.source||x.name)+'」写入本机「'+p.target+'」？\n'+(mirror?'所选范围完全覆盖，电脑独有项目将移入回退点。':'按预览处理。')+'本次写入会替换上一次迁移回退点，请确认信任来源并关闭其他酒馆页面。'))return;
       let out;
       paintReceive=a=>{
        if(a.stage!==2||!a.downloadAt){received.textContent=a.stage===4?'正在写入本机，请勿关闭页面':'正在核对文件与回退点…';return;}
        const seconds=Math.max(.1,(Date.now()-a.downloadAt)/1000);
        const pct=a.total?(Math.floor(1000*a.done/a.total)/10).toFixed(1):'0.0';
        received.textContent='接收中 · 最多 8 路 · '+pct+'% · 已处理 '+fmt(a.done)+' / '+fmt(a.total)+' · 已下载 '+fmt(a.received)+' · 平均 '+fmt(a.received/seconds)+'/s';
       };
       if(r.alpha76&&!r.alpha77){received.hidden=false;paintReceive({});received.scrollIntoView?.({block:'nearest'});}
       try{out=await api74('apply',{...args,planToken:p.token,resolutions,confirm:true});}
       catch(e){
        if(!r.alpha77)throw e;
        received.hidden=false;
        received.textContent='接收未完成。重新预览并确认原快照即可复用匹配的加密包。若提示回退，请先处理回退。';
        throw e;
       }finally{if(out)received.hidden=true;paintReceive=()=>{};}
       if(out.changed)window.location.reload();return '已核验 '+out.changed+' 项';
      });
     }
     button(workspace,'接收端 · 预览完全覆盖本机',()=>plan(true));
     button(workspace,'接收端 · 比较增量变化',()=>plan(false));
     workspace.append(planBox);
    }
   }
  }
  function configureCloud(){
   cloudHome.replaceChildren(cloudDetail);
   if(r.alpha74)setupShelf();
   relayPanel=group('设备接力 · 共用同步预设',false,cloudHome);
   relayPanel.append(note('请先解锁仓库。'));
   overview.append(cloudLine,control('云端备份与找回',()=>jump(6,cloudHome),'mg-wide'));
   const authBox=group('连接 Google Drive',true,cloudHome);
   authBox.append(note('仅请求 drive.file。凭据保存在归巢本机目录。请在自己的设备上授权，勿分享凭据或授权链接。'));
   const client=filePicker(authBox,'导入个人 OAuth 客户端 JSON','.json');
   authBox.append(note('个人 Web 客户端回调地址为 http://127.0.0.1:43871/nest5 。使用同一项目连接其他设备。'));
   const link=make('a','menu_button mg-wide','在系统浏览器授权（3 分钟有效）');
   link.hidden=true;link.rel='noreferrer noopener';link.target='_blank';
   const authorize=async own=>{
    const file=client.files?.[0];let data;
    if(own){if(!file||file.size>32768)return '请选择个人 OAuth JSON';data=JSON.parse(await file.text());client.resetFile();}
    const {url}=await api('vault',{op:'driveBegin',client:data});
    if(!url.startsWith('https://accounts.google.com/'))throw Error('授权地址异常');
    link.href=url;link.hidden=false;return '请点击授权链接，完成后返回刷新';
   };
   const standard=control('统一授权 · 检测配置中',async()=>{try{notify(await authorize(false));}catch(e){notify(e.message,'error');}},'mg-wide');standard.disabled=true;authBox.append(standard);
   button(authBox,'使用个人客户端连接',()=>authorize(true));authBox.append(link);
   const refresh=async()=>{
    const c=await api('vault',{op:'driveStatus'});presentCloud(c);
    standard.disabled=!c.standard||r.host.platform==='android';standard.textContent=standard.disabled?'统一授权 · 暂不可用，请使用个人配置':'统一授权 · 电脑端';
    if(c.connected)link.hidden=true;
    if(c.enabled){speed.value=c.speed||'fast';mode.value=c.mode;interval.value=String(c.minutes);policy.value=c.policy;days.value=c.days;}
   };
   button(authBox,'刷新云端状态',refresh);
   button(authBox,'断开本机授权',async()=>{
    if(!await ask('移除本机授权记录并暂停上传？云端文件会保留。如需撤销授权，请同时前往 Google 账号管理。'))return;
    await api('vault',{op:'driveDisconnect'});link.hidden=true;cloudRows.replaceChildren();await refresh();return '本机已断开';
   });
   const prefs5=group('上传与删除策略',false,cloudHome);
   prefs5.append(note('仅上传本仓库洄游历史。首次开启包含已有历史。智能模式静置 30 秒上传，连续编辑最长等 5 分钟，锁定和珍藏优先。'));
   const mode=select5(prefs5,[['smart','智能上传'],['instant','实时上传'],['interval','定时上传'],['manual','仅手动']]);
   const speed=select5(prefs5,[['fast','极速 · 8 路（默认）'],['balanced','均衡 · 4 路'],['eco','节流 · 1 路，包间稍候']]);
   speed.setAttribute('aria-label','上传速度');speed.hidden=!r.cloud52;
   if(r.cloud52){
    prefs5.append(note('首次启用时一起保存。已启用可单独切换速度，正在传输的包会先完成。'));
    button(prefs5,'应用上传速度',async()=>{
     presentCloud(await call('cloudControl',{command:'speed',speed:speed.value}));
     return '已保存上传速度';
    });
   }else prefs5.append(note('更新归巢至 Alpha 5.2 并重启酒馆后可使用合包、调速和暂停。'));
   const interval=select5(prefs5,[15,1,5,30,60].map(n=>[String(n),'定时 · '+n+' 分钟']));
   const policy=select5(prefs5,[['trash','本机删除后移入云端回收站'],['keep','保留云端历史'],['confirm','确认后同步删除']]);
   prefs5.append(note('回收站保留天数（1–3650）。保护中的版本会保留。过期清理在上传时执行。'));
   const days=field(prefs5,'回收站天数','number');days.value='30';
   button(prefs5,'启用并保存云端备份',async()=>{
    if(!session)return '请先解锁加密仓库';
    if(!await ask('将本仓库洄游历史、设备和扩展清单加密上传至已授权的 Google Drive？请先确认密码足够强且恢复码已妥善保存。'))return;
    presentCloud(await call('cloudSettings',{enabled:true,speed:speed.value,mode:mode.value,minutes:+interval.value,policy:policy.value,days:+days.value}));
    return '已启用，首次可点击立即上传';
   });
   button(prefs5,'停用本仓库云备份',async()=>{
    if(!await ask('停止上传并解除待传项的本地清理保护？'))return;
    presentCloud(await call('cloudSettings',{enabled:false}));return '已停用';
   });
   if(r.cloud52){
    const command=async command=>{
     const next=await call('cloudControl',{command});presentCloud(next);void monitor();
     return command==='cancel'?'已取消，队列保留，可继续上传':command==='pause'?(next.active?'等待当前请求完成后暂停':'上传已暂停'):'正在继续上传';
    };
    holdBtn=button(cloudHome,'暂停上传',()=>command('pause'));
    resumeBtn=button(cloudHome,'继续上传',()=>command('resume'));
    if(r.alpha77){
     cancelBtn=button(cloudHome,'取消本次云备份',async()=>await ask('取消当前备份并保留待传队列？')?command('cancel'):'保持原状');
     cancelBtn.hidden=true;
    }
    retryBtn=button(cloudHome,'立即重试上传',async()=>{
     presentCloud(await call('cloudPush'));void monitor();return '已重新提交上传';
    });
    holdBtn.hidden=resumeBtn.hidden=retryBtn.hidden=true;
   }
   button(cloudHome,'立即上传洄游历史',async()=>{
    presentCloud(await call('cloudPush'));void monitor();return '已提交任务，请查看云端状态';
   });
   button(cloudHome,'查看待传队列',async()=>{
    const {items}=await call('cloudQueue');cloudRows.replaceChildren(note('待传 · 最多展示 100 项'),...items.map(i=>note(friendly(i.rel)+' · '+fmt(i.size))));
   });
   button(prefs5,'确认同步删除',async()=>{
    await refresh();if(!drive.approval)return '暂无待确认删除';
    const {items}=await call('cloudDeletes');
    if(!items.length||!await ask('从本设备云端索引移除这些版本？操作无法在迁徙中撤销。\n'+items.join('\n')))return;
    presentCloud(await call('cloudPush',{confirm:true,items}));return '已提交删除确认';
   });
   const browse=group('归巢 · 找回我的数据',true,cloudHome);
   browse.append(note('先发现同一 Google 项目下的设备备份。新设备可用原密码或恢复码找回仓库，再解锁查看历史。'));
   const remote=select5(browse,[]);
   button(browse,'发现云端仓库与设备',async()=>{
    const {folders}=await api('vault',{op:'driveList',shelves:true});remote.replaceChildren();cloudRows.replaceChildren();
    for(const f of folders){const opt=make('option','',f.shelf?'资料库 · '+(f.at?new Date(f.at).toLocaleString():'新建'):f.name.slice(6,14)+' · 设备 '+f.name.slice(-12));opt.dataset.shelf=f.shelf?'yes':'no';opt.value=f.id;remote.append(opt);}
    return '找到 '+folders.length+' 份设备备份';
   });
   const join=group('在新设备找回仓库',false,browse),read=secret(join);
   button(join,'验证并找回仓库',async()=>{
    if(!remote.value)return '请先选择云端仓库';
    const {id}=await api('vault',{op:'driveJoin',remote:remote.value,shelf:remote.selectedOptions[0]?.dataset.shelf==='yes',...await read()});
    option(id);choose.value=id;return '仓库已找回，请在加密仓库解锁后再查看云端历史';
   });
   const search=field(browse,'搜索云端角色或文件','search');
   const align=group('齐羽 · 环境检查',false,browse);
   const style=select5(align,[['smart','智能一致 · 排除专属扩展'],['strict','严格一致'],['custom','仅检查指定扩展']]);
   const exceptions=field(align,'专属或指定扩展目录名，用英文逗号分隔','text');
   const alignment=note('仅比较，不自动更改酒馆或覆盖数据。');align.append(alignment);
   async function browsePage(trash,offset){
    const generation=++historyGeneration,chosen=remote.value;
    if(!chosen||!session)return '请先选择设备并解锁对应仓库';
    const res=await call('cloudHistory',{remote:chosen,trash,offset,q:search.value});
    if(!session||generation!==historyGeneration)return;
    const names=new Set(exceptions.value.split(',').map(x=>x.trim()));
    const keep=x=>style.value==='strict'||(style.value==='smart'?!names.has(x.id):names.has(x.id));
    const map=list=>new Map(list.filter(keep).map(x=>[x.scope+'/'+x.id,[x.version,x.source,x.revision].join(' ')]));
    const a=map(r.addons),b=map(res.env?.addons||[]),diff=[...new Set([...a.keys(),...b.keys()])].filter(k=>a.get(k)!==b.get(k));
    alignment.textContent='酒馆 '+r.host.version+' ↔ '+(res.env?.host?.version||'未知')+' · 扩展差异 '+diff.length+' 项 '+diff.join('、');
    cloudRows.replaceChildren(note(res.device.name+' · '+new Date(res.at).toLocaleString()+' · '+res.total+' 项'));
    for(const i of res.items){
     const g=group((i.pin?'★ ':'')+friendly(i.rel)+' · '+new Date(i.at).toLocaleString(),false,cloudRows);
     button(g,'校验并找回至本地洄游',async()=>{
      if(!await ask('找回到独立的本地历史版本？不会覆盖酒馆当前文件。'))return;
      await call('cloudRecover',{remote:chosen,entry:i.id});await timeline();return '找回完成，已锁定在本地洄游';
     });
    }
    if(offset)button(cloudRows,'上一页',()=>browsePage(trash,offset-25));
    if(offset+25<res.total)button(cloudRows,'下一页',()=>browsePage(trash,offset+25));
   }
   button(browse,'查看云端历史',()=>browsePage(false,0));
   button(browse,'查看云端回收站',()=>browsePage(true,0));
   browse.append(cloudRows);
   const tune=group('本机解锁偏好',false,room);
   const idle=field(tune,'空闲锁定分钟数（1–60）','number');idle.min='1';idle.max='60';
   let keep=false;
   const silent=switchRow('记住本机并静默解锁',false,x=>{keep=x;});tune.append(silent);
   button(tune,'保存解锁偏好',async()=>{
    if(!Number.isInteger(+idle.value)||+idle.value<1||+idle.value>60)return '请输入 1–60 分钟';
    const data=await call('preferences5',{minutes:+idle.value,remember:keep});
    session.minutes=data.minutes;renew();
    await credential(local,data.ticket?{box:session.id,ticket:data.ticket,minutes:data.minutes}:null);
    info.textContent=info.textContent.replace(/空闲 .* 分钟后锁定/,'空闲 '+data.minutes+' 分钟后锁定');
    return '本机解锁偏好已保存';
   });
   window.__nest5=exitBridge;
   awaitReady5=refresh;
   return async(minutes,on)=>{idle.value=minutes;keep=on;silent.setOn(on);cloudRows.replaceChildren();alignment.textContent='选择设备后查看云端历史，检查环境差异。';await refresh().catch(()=>{});};
  }
  let awaitReady5;const loaded5=r.cloud5?configureCloud():()=>{};

  const timeHome=sections[5].content;
  const intro=()=>timeHome.replaceChildren(note(r.time4?'请先解锁加密仓库。若开启了锁定后继续保护，归巢会保留后台任务。':'请更新归巢到 Alpha 4 并重启酒馆。'));
  intro();
  overview.append(control('洄游 · 时光机',()=>jump(5,timeHome),'mg-wide'));
  async function loadTimeline(){
   const current=session;
   if(!current||stopped)return;
   let stage='读取保护状态';
   timeHome.replaceChildren(note('正在读取洄游历史…'));
   try{await timeline(label=>{stage=label;});}
   catch(e){
    if(!session||stopped||session!==current)return;
    timeHome.replaceChildren(make('div','mg-warn','仓库已解锁。洄游加载失败（'+stage+'） · '+String(e.message||'未知错误').slice(0,160)));
    button(timeHome,'重试加载洄游',loadTimeline);
   }
  }
  async function timeline(stage=()=>{}){
   if(!r.time4||!session)return;
   const state=await call('timeStatus');
   if(!session)return;
   stage('显示保护设置');const o=state.opts;armed=!!(o.history||o.auto||state.cloudConfigured);
   timeHome.replaceChildren();
   const parts=make('div'),detail=make('div'),list=make('div');
   timeHome.append(note('本机加密历史 · '+state.count+' 项 · '+fmt(state.bytes||0)),
    note((o.history?'洄游已开启':'洄游未开启')+' · '+(o.auto?'自动备份已开启':'自动备份未开启')+
     (state.checked?' · 最近检查 '+new Date(state.checked).toLocaleString():' · 未检查')));
   if(r.time42){timeHome.append(recentProtection,diagnostics);void monitor();}
   if(state.skipped)timeHome.append(make('div','mg-warn',state.skipped+' 项文件异常或已变化，未完整备份'));
   if(state.over)timeHome.append(make('div','mg-warn','超过容量目标，已保留受保护记录。'));
   if((o.history||o.auto)&&!state.running)timeHome.append(make('div','mg-warn','保护任务未运行，请重新保存设置。'));
   if(state.issue)timeHome.append(make('div','mg-warn',state.issue));
   const config=group('保护范围与自动备份',!o.history&&!o.auto,timeHome);
   config.append(switchRow('洄游 · 监听保存后的文件变化',o.history,on=>o.history=on),
    switchRow('定时备份 · 创建本地增量恢复点',o.auto,on=>o.auto=on),
    note('默认只选单聊、群聊及其中的候选。连续快速保存可能合并，无法找回首次记录前已丢失的内容。'));
   const names={chats:'单聊与候选','group chats':'群聊与候选',groups:'群组定义',characters:'角色卡',worlds:'世界书',themes:'主题美化',
    '@personas':'用户人设','@regex':'全局正则','@extensions':'扩展配置（可能含敏感信息）',QuickReplies:'快速回复','User Avatars':'用户头像',
    'OpenAI Settings':'聊天补全预设','TextGen Settings':'文本补全预设','NovelAI Settings':'NovelAI 预设','KoboldAI Settings':'KoboldAI 预设',
    instruct:'指令模板',context:'上下文模板',sysprompt:'系统提示',reasoning:'推理模板',movingUI:'界面布局',backgrounds:'背景',user:'用户资源',assets:'素材',
    '.st-bainiaodata/storage-v1/records':'构画记录（实验）'};
   for(const [k,title] of [['keys','洄游范围'],['backup','定时备份范围']]){
    const box=group(title,false,config),scope=new Set(o[k]);
    for(const [key,label] of Object.entries(names))box.append(switchRow(label,scope.has(key),value=>{
     if(value)scope.add(key);else scope.delete(key);o[k]=[...scope];
    }));
   }
   const minutes=make('select','text_pole mg-name');
   for(const n of [1,5,15,30,60]){const opt=make('option','',n+' 分钟');opt.value=String(n);minutes.append(opt);}
   minutes.value=String(o.minutes);config.append(note('定时备份与洄游兜底检查周期'),minutes);
   config.append(switchRow('页面锁定后继续后台保护',o.background,on=>o.background=on),
    note('开启后，归巢在内存中保留保护密钥，直到主动锁定、切换仓库或关闭酒馆。关闭此选项时空闲锁定也会停止记录。重启后需解锁。'));
   const retention=group('本地清理与云端偏好',false,config);
   const numbers={};
   for(const [k,title] of [['days','本地保留天数（0 永久）'],['cap','本地内容容量 MiB（0 不限）'],['cloudDays','云端保留天数（0 永久）']]){
    retention.append(note(title));const el=field(retention,title,'number');el.value=String(o[k]);el.min='0';el.max='1000000';numbers[k]=el;
   }
   retention.append(note('时间、容量任一超限时清理旧版。最近有效版本、最新备份、珍藏和已锁定记录受保护。仅在另行启用云端备份后上传，回收站按单独期限清理。'));
   button(config,'保存保护设置',async()=>{
    o.minutes=Number(minutes.value);
    for(const [k,el] of Object.entries(numbers)){if(String(el.value).trim()==='')throw Error('请填写保留参数');o[k]=Number(el.value);}
    if(!await ask('应用新的保护范围和清理规则？超过限制的旧历史将自动清理。'+(o.background?'后台密钥会在页面锁定后继续保留。':'')))return;
    await call('timeSettings',{opts:o});await timeline();return '已保存，开启的任务将在后台检查';
   });
   const location=group('历史存储位置',false,timeHome);
   location.append(note(state.dir),note('输入归巢所在系统主目录下已有的文件夹，或管理员指定的 NEST_HISTORY_HOME。迁移只复制洄游和定时备份，旧副本保留。'));
   const dest=field(location,'留空选择默认目录','text');dest.value=state.custom;
   button(location,'复制校验并切换位置',async()=>{
    if(!await ask('确认迁移加密历史？请暂时停止编辑，保留原仓库密钥文件。'))return;
    await call('timeMove',{target:dest.value.trim()});await timeline();return '已校验并切换，旧目录未删除';
   });
   button(timeHome,'立即记录并校验',async()=>{
    if(!await ask('按已保存的洄游范围记录当前版本，并执行已开启的定时备份？'))return;
    const result=await call('timeCapture');await timeline();return result.task42?'记录完成 · '+summary(result.task42):'记录完成，请检查有无跳过项';
   });
   button(timeHome,'刷新洄游',async()=>{await timeline();});
   timeHome.append(parts,detail,list);
   const query=field(parts,'搜索角色、文件或聊天名称','search');
   let star=false,round='';
   const filter=make('select','text_pole mg-name');
   if(r.time42){
    for(const [value,title] of [['','全部版本'],['favorite','仅看珍藏'],['locked','仅看锁定']]){
     const option=make('option','',title);option.value=value;filter.append(option);
    }
    parts.append(filter);
   }else parts.append(switchRow('仅看珍藏与锁定',false,on=>{star=on;}));
   const rounds=make('select','text_pole mg-name');parts.append(rounds);
   button(parts,'查看历史',async()=>{round=rounds.value||'';await page(0);});
   async function page(offset){
    stage('读取历史列表');const result=await call('timeList',{query:query.value,offset,star,round,filter:filter.value});
    stage('显示历史列表');detail.replaceChildren();list.replaceChildren(note('共 '+result.total+' 项'));
    const all=make('option','','所有历史 · 按时间倒序');all.value='';rounds.replaceChildren(all);
    for(const r of result.rounds){
     const opt=make('option','',new Date(r.at).toLocaleString()+' · '+r.count+' 项');opt.value=r.id;rounds.append(opt);
    }
    rounds.value=round;
    if(offset)button(list,'上一页',()=>page(Math.max(0,offset-25)));
    for(const entry of result.items){
     const stamp=new Date(entry.at).toLocaleString();
     const box=group((entry.favorite?'★ 珍藏 · ':entry.pin?'锁定 · ':'')+(entry.deleted?'已删除 · ':'')+
      friendly(entry.rel)+' · '+stamp,false,list);
     group('技术详情',false,box).append(note(entry.rel));
     box.append(note(stamp+' · '+entry.reason+' · '+fmt(entry.size)));
     const id={entry:entry.id};
     button(box,'比较与恢复',()=>view(entry,{}));
     button(box,'导出明文副本',async()=>{
      if(!await ask('将明文下载到本机？请妥善保管。'))return;
      download(await call('timeExport',id),entry.rel.split('/').pop()+(entry.favorite?'.favorite.json':''));
     });
     button(box,entry.favorite?'移除珍藏':entry.pin?'取消锁定':'锁定此版本',async()=>{
      if(entry.favorite&&!await ask('永久移除这条独立珍藏？'))return;
      await call(entry.favorite?'timeUnstar':'timePin',{...id,confirm:entry.id,pin:!entry.pin});await page(offset);
     });
    }
    if(offset+25<result.total)button(list,'下一页',()=>page(offset+25));
   }
   async function view(entry,options){
    const p=await call('timePreview',{entry:entry.id,...options});
    detail.replaceChildren(note(friendly(entry.rel)+' · '+new Date(entry.at).toLocaleString()),
     note(p.same?'当前内容相同':p.expected==='missing'?'原文件不存在':'历史 '+fmt(p.size)+' → 当前 '+fmt(p.nowSize)));
    if(p.chat){
     options.swipe=p.swipe;
     if(p.invalid)detail.append(make('div','mg-warn','当前聊天格式异常，仅可整档恢复。'));
     detail.append(note('历史 '+p.count+' 楼 · 当前 '+p.current+' 楼 · 变动 '+p.changed+' 楼 '+p.diff.join('、')));
     if(p.count){
      const line=field(detail,'楼层','number');line.min=1;line.max=p.count;line.value=p.line+1;
      button(detail,'查看此楼',()=>view(entry,{line:Number(line.value)-1}));
      const search=field(detail,'在这一版搜索正文','search');
      button(detail,'定位最后一条匹配消息',()=>view(entry,{query:search.value}));
      if(p.swipes){
       const select=make('select','text_pole mg-name');
       for(let i=0;i<p.swipes;i++){const opt=make('option','','候选 '+(i+1));opt.value=i;select.append(opt);}
       select.value=String(options.swipe??0);detail.append(select);
       button(detail,'查看候选',()=>view(entry,{line:p.line,swipe:Number(select.value)}));
      }
      detail.append(note('第 '+(p.line+1)+' 楼 · '+p.author+(options.swipe!=null?' · 候选 '+(options.swipe+1):'')));
     }
    }
    for(const [title,value] of [['历史内容',p.old],['当前内容',p.live]])if(value!==undefined)detail.append(note(title),make('pre','mg-time-text',value));
    if(p.truncated)detail.append(note('预览已截断，恢复与导出使用完整内容。'));
    const origin={entry:entry.id,line:p.line,swipe:options.swipe};
    if(p.chat&&p.count&&!entry.favorite)button(detail,'独立珍藏这条消息',async()=>{await call('timeFavorite',origin);return '已加密珍藏';});
    const apply=(title,mode)=>button(detail,title,async()=>{
     if(!await ask(title+'？请先离开正在编辑的聊天并停止生成。覆盖前保存锁定恢复点，完成后请刷新酒馆。'))return;
     const out=await call('timeRestore',{...origin,mode,expected:p.expected,confirm:entry.id});
     detail.replaceChildren();if(out.recheck)return '恢复完成，请刷新酒馆并手动补录';return '已恢复 · '+out.file+'，请刷新酒馆';
    });
    if(!entry.favorite&&!p.rel.startsWith('@')){
     if(p.chat)detail.append(note('按楼层和发言人匹配。若中途增删过消息，请先核对上下文，优先另存分支。'));
     if(p.canEdit){apply('恢复本楼正文','message');apply('添加为候选回复','swipe');}
     if(p.rel.startsWith('chats/'))apply('另存为单聊分支','branch');
     if(!p.same)apply('恢复整个文件','file');
    }
    button(detail,'关闭预览',async()=>{detail.replaceChildren();});
    detail.scrollIntoView?.({block:'nearest'});
   }
   await page(0);
  }
  function option(id){const opt=make('option','',id);opt.value=id;choose.append(opt);}
  async function enter(op,data){
   const minutes=Math.min(60,Math.max(1,Number(data.minutes||mins.value)||15));
   const out=await call(op,{minutes,remember,...data});
   session={id:out.id,handle:out.handle,minutes};renew();
   if(op==='new'){option(out.id);title.value='';}
   choose.value=out.id;gate.hidden=true;room.hidden=false;
   info.textContent=out.name+' · '+out.id+' · 空闲 '+minutes+' 分钟后锁定';
   vaultSummary.textContent='仓库 · '+out.name+' · 已解锁';
   actionsBox.replaceChildren(encryptedActions);
   if(out.recovery){
    clearTimeout(timer);
    const card=make('div','mg-recovery'),recovery=out.recovery;
    card.append(make('h3','','保存恢复码'),make('p','','恢复码仅展示一次，请与加密包分开保管。持有者可独立解密。'),make('code','',recovery),
     control('下载恢复密钥 .txt',()=>download(new Blob([recovery]),'Nest-'+out.id+'.txt')));
    await new Popup(card,POPUP_TYPE.TEXT,null,{okButton:'已保存，关闭'}).show();
    card.replaceChildren();renew();
   }
   const current=session;
   async function loadMigration(start){
    if(stopped||session!==current)return;
    const indices=r.alpha7?[7,8,9]:[7,8];
    pageNotice(indices,'仓库已解锁，正在读取迁徙设置…');
    const pending=indices.map(i=>sections[i].content.firstChild);
    if(r.alpha74)sections[7].content.append(shelfShortcut());
    try{await six(start);}
    catch(e){
     if(stopped||session!==current)return;
     for(const [j,i] of indices.entries()){
      const area=sections[i].content;
      if(area.firstChild!==pending[j])continue;
      pageNotice([i],'仓库已解锁，迁徙设置读取失败 · '+e.message);
      button(area,'重试加载',()=>loadMigration(false));
      if(r.alpha74)area.append(shelfShortcut());
     }
     notify(e.message,'warning');
    }
   }
   render(out.items);
   if(r.alpha6)await loadMigration(true);
   if(stopped||session!==current)return;
   await loaded5(minutes,!!(data.ticket||out.ticket));
   await loadTimeline();
   if(stopped||session!==current)return;
   if(r.alpha74&&drive.connected)try{await checkShelf();}catch(e){notify('资料库等待核对 · '+e.message,'warning');}
   if(out.ticket)try{await credential(local,{box:out.id,ticket:out.ticket,minutes});}
   catch{notify('浏览器无法保存凭据，下次请手动解锁。','warning');}
   return data.ticket?'':op==='new'?'已创建加密仓库':'已解锁仓库';
  }
  button(gate,'解锁所选仓库',async()=>enter('unlock',{box:choose.value,...await auth()}));
  gate.append(note('新建请在上方填写密码，再填写仓库名和确认密码。'));
  const title=field(gate,'新仓库名称','text'),again=field(gate,'确认密码');
  button(gate,'创建加密仓库',async()=>{
   const {password}=await auth(),match=password===again.value;again.value='';
   if(!match)return '两次密码不一致，请重新填写';
   return enter('new',{name:title.value,password});
  });
  room.append(control('前往创建备份',()=>jump(1,create),'mg-wide'));
  room.append(control('查看加密备份',()=>{crypt.open=true;jump(1,historyGroup);},'mg-wide'));
  button(room,'锁定并取消本仓库静默解锁',async()=>{
   if(!await ask('锁定并撤销本仓库的静默解锁凭据？'))return '已取消';
   await call('forget');locked();await credential(local,null).catch(()=>{});return '仓库已锁定';
  });
  button(encryptedActions,'按勾选范围创建加密备份',async()=>{
   const s=selection();if(!s.count)return '请先在备份范围选择目录';
   if(!await ask('加密备份 '+s.count+' 项 · '+fmt(s.bytes)+'？请暂停编辑。'))return '已取消';
   const out=await call('save',s);render(out.items);return '已加密并复核 '+out.count+' 项 · '+fmt(out.bytes);
  });
  const change=make('details','mg-group');change.append(make('summary','','更改密码 · 旧导出包仍用旧密码'));
  const old=secret(change),next=field(change,'新密码'),repeat=field(change,'再次输入新密码');
  button(change,'确认修改并锁定',async()=>{
   if(next.value!==repeat.value)return '两次密码不一致';
   if(!await ask('确认更改密码并撤销静默解锁？旧导出包仍需原密码。'))return '已取消';
   await call('password',{next:next.value,...await old()});locked();await credential(local,null).catch(()=>{});info.textContent='密码已修改，请重新解锁';return info.textContent;
  });
  room.append(change);
  const restored=s=>{r.history.unshift(s);addSnap(s);recent(visible);return '已校验并另存为本地明文快照 · '+s.id+'，原数据未改动';};
  function render(items){
   visible=items;recent(items);
   const count=items.filter(x=>!x.trashed).length;
   entries.replaceChildren(note(count?count+' 份 · 永久保留的备份须先取消保留才能移入回收站。':'暂无加密备份'));
   trashList.replaceChildren(note(count===items.length?'回收站为空':'回收站不自动清空。'));
   for(const item of items){
    const row=make('details','mg-snap'),archive=item.id;
    row.append(make('summary','',(item.trashed?'回收站 · ':item.pinned?'永久 · ':'')+new Date(item.at).toLocaleString()+' · '+fmt(item.bytes)),note(archive));
    (item.trashed?trashList:entries).append(row);
    const update=async(op,opts)=>{render((await call(op,{archive,...opts})).items);return op==='trash'?'已移入回收站':op==='untrash'?'已还原备份':opts.pin?'已永久保留':'已取消永久保留';};
    if(item.trashed){button(row,'从回收站还原',async()=>await ask('确认将此备份还原到加密备份列表？')?update('untrash'):'已取消');continue;}
    if(r.time4){
     const pick=make('div');
     button(row,'提取旧聊天到洄游',async()=>{
      const {chats}=await call('archiveChats',{archive});
      if(!chats.length)return '这份加密备份没有聊天记录';
      const select=make('select','text_pole mg-name');
      for(const {rel,size} of chats){const option=make('option','',rel+' · '+fmt(size));option.value=rel;select.append(option);}
      pick.replaceChildren(select);
      button(pick,'提取并锁定所选聊天',async()=>{
       await call('archiveHistory',{archive,rel:select.value});await timeline();jump(5,timeHome);return '已加入洄游，未覆盖酒馆';
      });
     });
     row.append(pick);
    }
    button(row,'校验加密备份',async()=>{const result=await call('check',{archive});return '校验通过 · '+result.count+' 项';});
    button(row,item.pinned?'取消永久保留':'永久保留',()=>update('pin',{pin:!item.pinned}));
    button(row,'下载 .nest 加密包',async()=>{
     if(item.bytes>96*1024**2&&!await ask('大文件下载会占用浏览器内存，建议使用下方的直接导出。继续下载？'))return '已取消';
     download(r.alpha77&&globalThis.crypto?.subtle?await export77(archive):await call('export',{archive}),archive+'.nest');return '已请求下载，如浏览器不支持请直接导出';
    });
    button(row,'直接导出到服务器磁盘',async()=>{
     const {name}=await call('disk',{archive});
     const path=(r.alpha6?(await call('storeInfo')).dir:'.migratory-nest/'+r.scope)+'/encrypted/'+session.id+'/exports/'+name;
     await new Popup(make('div','mg-export-path','已导出到 '+path),POPUP_TYPE.TEXT).show();
     return '';
    });
    button(row,'解密到独立快照',async()=>await ask('将在本机保留一份明文副本，继续？')?restored(await call('decrypt',{archive})):'已取消');
    if(!item.pinned)button(row,'移入回收站',async()=>await ask('移入回收站？可随时还原。')?update('trash',{confirm:archive}):'已取消');
   }
  }
  const imp=group('从另一台设备导入 .nest',false,transfer);
  imp.append(note('加密包会传给本机归巢。校验成功后生成独立明文快照，不覆盖酒馆。仅导入可信来源。'));
  const bundle=filePicker(imp,'选择 .nest 加密包','.nest');
  const access=secret(imp);
  button(imp,'校验并导入',async()=>{
   const f=bundle.files[0];if(!f)return '请先选择加密包';
   if(!await ask('确认在本机生成独立明文快照？'))return '已取消';
   const parallel=!!r.alpha76;
   const credentials=await access(),step=524288;
   const resume=r.alpha77&&!!globalThis.crypto?.subtle;
   const hashPart=async blob=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),v=>v.toString(16).padStart(2,'0')).join('');
   // A fingerprint selects a candidate. Every part is independently hashed
   // and matched before skipping it, including the middle of the chosen file.
   const fileKey=resume?await hashPart(new Blob([String(f.size),f.slice(0,65536),f.slice(-65536)])):undefined;
   const {id:upload,chunks=[]}=await api('vault',{op:'startUpload',size:f.size,parallel,fileKey});
   const saved=new Map(chunks.map(x=>[x.offset,x.sha]));
   try{
    await localTransfer('导入加密包','send',f.size,async task=>{
     task.upload=upload;
     let next=0,failed;
     async function send(){
      try{
       while(!failed){
        await task.checkpoint();
        if(next>=f.size||failed)return;
        const offset=next;next+=step;
        const chunk=f.slice(offset,offset+step);
        const sha=resume?await hashPart(chunk):undefined;
        if(sha&&saved.get(offset)===sha)task.reused+=chunk.size;
        else{
         const data=await new Promise((resolve,reject)=>{
          const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);
          reader.onerror=()=>reject(Error('读取失败'));reader.readAsDataURL(chunk);
         });
         await task.checkpoint();
         await api('vault',{op:'upload',upload,offset,data,parallel,sha});
         task.sent+=chunk.size;
        }
        task.done+=chunk.size;task.paint();
       }
      }catch(e){failed??=e;}
     }
     await Promise.all(Array.from({length:parallel?8:1},send));
     if(failed)throw failed;
    });
   }catch(e){
    if(r.alpha77)await api('vault',{op:'cancelUpload',upload}).catch(()=>{});
    throw e;
   }
   return restored(await api('vault',{op:'import',upload,...credentials}));
  });
  await (async()=>{
   try{
    const {vaults}=await api('vault',{op:'vaults'});vaults.forEach(option);await awaitReady5?.().catch(()=>{});
    const saved=await credential(local).catch(()=>null);
    if(saved&&vaults.includes(saved.box)&&!session)await enter('unlock',saved);
   }catch(e){info.textContent=e.message;notify(e.message,'error');}
  })();

 }
 async function draw(r){
  clear(true);
  for(const parent of [backups,vaultsUI,transfer,device])parent.replaceChildren();
  report.append(save);
  const {host,folders,addons,issues}=r;
  const total=folders.reduce((n,d)=>n+d.bytes,0),files=folders.reduce((n,d)=>n+d.files,0);
  const metrics=make('div','mg-metrics');
  metrics.append(make('strong','',fmt(total)),make('span','',files.toLocaleString()+' 个文件'));
  report.append(metrics,make('div','mg-note','当前用户目录的逻辑大小，含隐藏目录、缓存和备份，不含外部全局扩展与插件。'));
  const git=host.git;
  let warnings=[];
  if(!git)warnings.push('Git 检查不可用，无法判断源码改动。');
  if(git?.changes.length)warnings.push('检测到 '+git.changes.length+' 处源码文件变动，更新前请备份。');
  if(issues.links+issues.special+issues.unreadable)warnings.push('跳过链接 '+issues.links+'、特殊项 '+issues.special+'、读取失败 '+issues.unreadable+'。统计可能不完整。');
  if(folders.some(d=>d.category==='数据库'))warnings.push('柏宝库数据库仅统计大小，不能据此直接复制运行中的数据库。');
  if(folders.some(d=>d.category==='构画待核'))warnings.push('发现 .st-bainiaodata，保留为待确认的构画数据。');
  for(const msg of warnings)report.append(make('div','mg-warn',msg));
  const sys=group('运行环境',true);
  row(sys,'酒馆',host.version);row(sys,'平台 / Node.js',host.platform+' / '+host.node);
  if(git)row(sys,git.branch,git.commit);
  row(sys,'归巢',r.version||r.nest);
  await controls(r);
  const data=group('目录统计 · '+folders.length);
  for(const f of folders)row(data,friendly(f.key)+' · '+f.category+(f.blocked?' · 含敏感文件或数据库，已排除':''),fmt(f.bytes)+' / '+f.files+' 项');
  for(const scope of ['用户','全局','后端']){
   const list=addons.filter(a=>a.scope===scope);
   const g=group(scope+(scope==='后端'?'插件':'扩展')+'目录 · '+list.length);
   for(const a of list)row(g,a.id,gitLabel(a));
  }
  if(git){
   const g=group('源码变动 · '+git.changes.length);
   g.append(make('div','mg-note','对比 HEAD 已跟踪的主要源码与启动文件，不含未跟踪文件。'));
   for(const x of git.changes)row(g,x.file,(x.kind||'待核对')+' · +'+x.plus+' / −'+x.minus);
  }
  report.append(make('div','mg-note','报告含分支、目录和扩展名称。设备名、设备 ID、快照路径和文件指纹不导出。'));
 }
 action.onclick=async()=>{
  clear(true);show('扫描本机目录');action.disabled=true;save.disabled=true;result=null;report.replaceChildren();status.textContent='正在读取本机目录…';
  try{
   const res=await fetch('/api/plugins/nest/scan',{method:'POST',headers:getRequestHeaders(),body:'{}',cache:'no-store'});
   if(res.status===404)throw Error('未找到归巢，请检查 plugins/ST-Nest 和 enableServerPlugins，重启酒馆后重试。');
   const r=await res.json();
   if(!res.ok)throw Error(r.error||'请检查酒馆登录和管理权限');
   if(r.format!==1)throw Error('请安装配套版本的归巢。');
   token=r.token;delete r.token;connectionUI.report(r);if(r.version)r.nest=r.version;await draw(r);result=r;save.disabled=false;notify('本机扫描完成');status.textContent='已扫描 · '+new Date(r.at).toLocaleString();
  }catch(e){
   clear(true);status.textContent='扫描或页面初始化失败 · '+e.message;
   pageNotice([1,2,3,5,6,7,8,9],status.textContent,'返回首页重试',()=>jump(0,action));
   notify(status.textContent,'error');
  }
  finally{show();action.disabled=false;action.textContent='重新扫描';}
 };
 save.onclick=()=>{
  if(!result)return;notify('已请求下载扫描报告','info');
  const url=URL.createObjectURL(new Blob([JSON.stringify(publicReport(result),null,2)],{type:'application/json'}));
  const a=make('a');a.href=url;a.download='Migration-'+result.host.platform+'-'+Date.now()+'.json';
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
 };
 outer.content.append(control('打开迁徙面板',show.open,'mg-wide mg-launch'),body);target.append(panel);clear();
 let start=false;try{start=localStorage.getItem('nest.autoScan4')==='1';}catch{}
 prefs.append(switchRow('打开酒馆自动扫描 · 可配合静默解锁',start,on=>{
  try{localStorage.setItem('nest.autoScan4',on?'1':'0');}catch{notify('无法保存浏览器偏好','warning');}
 }));
 if(start)setTimeout(()=>{if(!result&&!action.disabled)action.click();},3500);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
