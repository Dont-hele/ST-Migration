import { Popup, POPUP_RESULT, POPUP_TYPE } from '../../../popup.js';
import { getRequestHeaders } from '../../../../script.js';
const make=(tag,cls='',txt='')=>{
 const el=document.createElement(tag);el.className=cls;el.textContent=txt;return el;
};
const fmt=n=>{let i=0;while(n>=1024&&i<3){i++;n/=1024;}return Number(n.toFixed(2))+' '+['B','KiB','MiB','GiB'][i];};
function publicReport({format,nest,at,host,folders,addons,issues}){
 return {format,nest,at,host,folders,addons,issues};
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
const version='0.1.0-alpha.3.2';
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
 const defaults={show:true,size:46,alpha:88,snap:false,idle:false,notice:true,x:1,y:.68};
 let cfg={...defaults};
 try{Object.assign(cfg,JSON.parse(localStorage.getItem(key)));}catch{}
 const save=()=>{try{localStorage.setItem(key,JSON.stringify(cfg));}catch{}};
 const bird=make('button','mg-bird'),notice=make('div','mg-flight'),settings=make('details','mg-group');
 bird.type='button';bird.title='迁徙 · 点击打开，拖动定位';
 bird.innerHTML='<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#e9fffa" d="M5 14Q16 13 25 23Q30 17 34 19L43 18L36 23Q33 31 24 31L12 38L18 29Q12 26 5 14Z"/><path fill="#9fdacd" d="M23 21Q24 12 33 6L30 18Z"/><circle fill="#f6ce87" cx="13" cy="10" r="2"/></svg>';
 notice.setAttribute('role','status');
 const close=control('收起迁徙',toggle,'mg-close');
 const floatingRoot=make('div','mg-float');floatingRoot.append(close);
 settings.append(make('summary','','悬浮小候鸟 · 仅此浏览器'));
 preferences.append(settings);document.body.append(bird,notice);
 let drag,skip=false,floating=false,label='';
 // Yield the floating shortcut while the user interacts with this panel.
 let inView=false;
 if(typeof IntersectionObserver==='function'){
  const visibility=new IntersectionObserver(entries=>{
   inView=entries[entries.length-1].isIntersecting;place();
  });
  visibility.observe(body);
 }
 function place(){
  const w=Math.max(0,innerWidth-cfg.size-16),h=Math.max(0,innerHeight-cfg.size-16);
  Object.assign(bird.style,{width:cfg.size+'px',height:cfg.size+'px',opacity:cfg.alpha/100,left:(8+cfg.x*w)+'px',top:(8+cfg.y*h)+'px'});
  bird.hidden=!cfg.show||floating||inView||(!label&&cfg.idle);
  notice.hidden=!cfg.notice||!/^加密并校验|^创建明文快照|^同步/.test(label);
 }
 function prefs(){
  settings.replaceChildren(make('summary','','悬浮小候鸟 · 仅此浏览器'));
  for(const [k,t,min,max] of [['show','显示小候鸟'],['idle','空闲时隐藏'],['snap','松手贴边'],['notice','居中提醒暂停编辑'],['size','大小',32,76],['alpha','透明度',25,100]]){
   if(!min){settings.append(switchRow(t,cfg[k],on=>{cfg[k]=on;place();save();}));continue;}
   const row=make('label','mg-pref',t),input=make('input');
   input.type='range';input.min=min;input.max=max;input.value=cfg[k];
   input.oninput=()=>{cfg[k]=Number(input.value);place();save();};row.append(input);settings.append(row);
  }
  settings.append(control('重置位置与外观',()=>{cfg={...defaults};save();prefs();place();notify('已重置悬浮图标');}));
 }
 function toggle(){
  floating=!floating;
  if(floating){
   document.body.append(floatingRoot);floatingRoot.append(body);probe();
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
 return function show(title='',fraction){
  label=title;place();bird.classList.toggle('mg-busy',!!label);
  const pct=Number.isFinite(fraction)?Math.floor(Math.min(1,fraction)*100):null;
  bird.style.setProperty('--mg-arc',(pct??0)+'%');
  notice.textContent=title+(pct===null?'…':' · '+pct+'%')+'\n操作期间请尽量暂停编辑';
  bird.title=title||'迁徙 · 点击打开，拖动定位';
 };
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
 const sections=['迁徙首页','备份管理','加密仓库','迁徙管理','系统设置'].map((name,i)=>drawer(name,'',i===0));
 for(const section of sections)body.append(section.root);
 const [home,backups,vaultsUI,transfer,settings]=sections.map(d=>d.content);
 const prefs=make('div'),device=make('div'),diagnostics=make('details','mg-group'),report=make('div');
 diagnostics.append(make('summary','','诊断报告'),report);
 settings.append(device,prefs,diagnostics);
 const show=flight(outer.content,body,prefs,connectionUI.probe);show();
 const action=control('开始扫描',null,'mg-wide'),save=control('导出报告',null,'mg-wide');
 save.disabled=true;
 const status=make('div','mg-note','扫描只读，不会上传文件。'),overview=make('div');
 const quick=control('查看备份记录',()=>jump(1,historyGroup),'mg-wide');
 home.append(action,status,overview,quick);
 let result,token,historyGroup,cleanup=()=>{};
 function jump(i,el){
  sections[i].expand();
  if(el?.tagName==='DETAILS')el.open=true;
  setTimeout(()=>el?.scrollIntoView({block:'nearest'}),350);
 }
 function clear(){
  cleanup();cleanup=()=>{};historyGroup=null;quick.hidden=true;
  for(const parent of [backups,vaultsUI,transfer,device,overview,report])parent.replaceChildren();
  for(const parent of [backups,vaultsUI,transfer,device])parent.append(make('div','mg-note','请先在迁徙首页扫描本机。'));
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
  comparePanel.append(make('div','mg-note','支持 Alpha 1–3。报告仅在浏览器内比较。左侧是本机，箭头后是导入端。'));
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
  let actions=[];
  async function api(op,body){
   const task={save:'加密并校验',decrypt:'解密并校验',check:'校验备份',import:'校验并导入',export:'准备下载',disk:'导出加密包'}[body.op]||{snapshot:'创建明文快照',verify:'复核快照',fingerprint:'计算指纹'}[op];
   let active=true,poll;
   if(task){
    show(task);
    if(op==='vault')poll=setInterval(async()=>{
     try{
      const state=await api('progress',{});
      if(active&&state.total)show(task,state.done/state.total);
      else if(active&&state.done)show('校验中 · '+fmt(state.done));
     }catch{}
    },650);
   }
   try{
   const response=await fetch('/api/plugins/nest/'+op,{method:'POST',headers:getRequestHeaders(),body:JSON.stringify({...body,token,id:dev.id})});
   if(response.ok&&body.op==='export')return await response.blob();
   const out=await response.json();if(!response.ok)throw Error(out.error||'请求失败');return out;
   }finally{active=false;clearInterval(poll);if(task)show();}
  }
  function button(parent,title,fn){
   const btn=control(title,null,'mg-wide');actions.push(btn);
   btn.onclick=async()=>{
    if(action.disabled)return;
    actions=actions.filter(item=>item.isConnected!==false);
    for(const item of actions)item.disabled=true;
    action.disabled=true;
    try{notify(await fn());}
    catch(e){notify(e.message,'error');}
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
   for(const parent of [vaultsUI,crypt,snapshots,create,bin])parent.append(control('请先登记本机',()=>jump(4,d),'mg-wide'));
   return;
  }
  snapshots.append(make('div','mg-note','按当前勾选范围创建明文副本。只在酒馆空闲时执行，快照不会自动清理。位置为系统用户主目录下的 .migratory-nest/'+r.scope+'/'));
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
  function locked(){
   clearTimeout(timer);session=null;gate.hidden=false;room.hidden=true;inactive();info.textContent='已锁定';
   room.querySelectorAll('input').forEach(i=>i.value='');
  }
  cleanup=()=>{clearTimeout(timer);session=null;};
  function renew(){
   clearTimeout(timer);if(session)timer=setTimeout(locked,session.minutes*60000);
  }
  const call=async(op,extra={})=>{
   clearTimeout(timer);
   try{return await api('vault',{op,box:session?.id,handle:session?.handle,...extra});}
   catch(e){if(e.message.includes('已锁定'))locked();throw e;}
   finally{renew();}
  };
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
   render(out.items);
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
    button(row,'校验加密备份',async()=>{const result=await call('check',{archive});return '校验通过 · '+result.count+' 项';});
    button(row,item.pinned?'取消永久保留':'永久保留',()=>update('pin',{pin:!item.pinned}));
    button(row,'下载 .nest 加密包',async()=>{
     if(item.bytes>96*1024**2&&!await ask('大文件下载会占用浏览器内存，建议使用下方的直接导出。继续下载？'))return '已取消';
     download(await call('export',{archive}),archive+'.nest');return '已请求下载，如浏览器不支持请直接导出';
    });
    button(row,'直接导出到服务器磁盘',async()=>{
     const {name}=await call('disk',{archive});
     const path='.migratory-nest/'+r.scope+'/encrypted/'+session.id+'/exports/'+name;
     await new Popup(make('div','mg-export-path','已导出到系统用户主目录下的 '+path),POPUP_TYPE.TEXT).show();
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
   const credentials=await access(),{id:upload}=await api('vault',{op:'startUpload',size:f.size});
   let offset=0;
   while(offset<f.size){
    show('正在读取加密包',offset/f.size);
    const data=await new Promise((resolve,reject)=>{
     const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);
     reader.onerror=()=>reject(Error('读取失败'));reader.readAsDataURL(f.slice(offset,offset+524288));
    });
    offset=(await api('vault',{op:'upload',upload,offset,data})).offset;
   }
   return restored(await api('vault',{op:'import',upload,...credentials}));
  });
  await (async()=>{
   try{
    const {vaults}=await api('vault',{op:'vaults'});vaults.forEach(option);
    const saved=await credential(local).catch(()=>null);
    if(saved&&vaults.includes(saved.box)&&!session)await enter('unlock',saved);
   }catch(e){info.textContent=e.message;notify(e.message,'error');}
  })();

 }
 async function draw(r){
  clear();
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
  for(const f of folders)row(data,f.key+' · '+f.category+(f.blocked?' · 含敏感文件或数据库，已排除':''),fmt(f.bytes)+' / '+f.files+' 项');
  for(const scope of ['用户','全局','后端']){
   const list=addons.filter(a=>a.scope===scope);
   const g=group(scope+(scope==='后端'?'插件':'扩展')+'目录 · '+list.length);
   for(const a of list)row(g,a.id,a.version);
  }
  if(git){
   const g=group('源码变动 · '+git.changes.length);
   g.append(make('div','mg-note','对比 HEAD 已跟踪的主要源码与启动文件，不含未跟踪文件。'));
   for(const x of git.changes)row(g,x.file,'+'+x.plus+' / −'+x.minus);
  }
  report.append(make('div','mg-note','报告含分支、目录和扩展名称。设备名、设备 ID、快照路径和文件指纹不导出。'));
 }
 action.onclick=async()=>{
  clear();show('扫描本机目录');action.disabled=true;save.disabled=true;result=null;report.replaceChildren();status.textContent='正在读取本机目录…';
  try{
   const res=await fetch('/api/plugins/nest/scan',{method:'POST',headers:getRequestHeaders(),body:'{}',cache:'no-store'});
   if(res.status===404)throw Error('未找到归巢，请检查 plugins/ST-Nest 和 enableServerPlugins，重启酒馆后重试。');
   const r=await res.json();
   if(!res.ok)throw Error(r.error||'请检查酒馆登录和管理权限');
   if(r.format!==1)throw Error('请安装配套版本的归巢。');
   token=r.token;delete r.token;connectionUI.report(r);if(r.version)r.nest=r.version;await draw(r);result=r;save.disabled=false;notify('本机扫描完成');status.textContent='已扫描 · '+new Date(r.at).toLocaleString();
  }catch(e){report.replaceChildren();status.textContent='扫描失败 · '+e.message;notify(status.textContent,'error');}
  finally{show();action.disabled=false;action.textContent='重新扫描';}
 };
 save.onclick=()=>{
  if(!result)return;notify('已请求下载扫描报告','info');
  const url=URL.createObjectURL(new Blob([JSON.stringify(publicReport(result),null,2)],{type:'application/json'}));
  const a=make('a');a.href=url;a.download='Migration-'+result.host.platform+'-'+Date.now()+'.json';
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
 };
 outer.content.append(body);target.append(panel);clear();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
