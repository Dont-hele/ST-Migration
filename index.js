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
function mount(){
 const target=document.querySelector('#extensions_settings')||document.querySelector('#extensions_settings2');
 if(!target||document.getElementById('migration-a1'))return;
 const panel=make('details');panel.id='migration-a1';
 const head=make('summary','','迁徙 · Migration');
 head.append(make('small','','ALPHA 2'));
 const body=make('div','mg-body'),hint=make('div','mg-note','扫描只读。登记、保存范围和快照均需手动操作，仅保存在本机。');
 const action=make('button','','开始扫描'),save=make('button','mg-save','导出报告'),bar=make('div','mg-bar');
 save.disabled=true;action.type=save.type='button';bar.append(action,save);
 const status=make('div','mg-note'),report=make('div');status.setAttribute('role','status');
 let result,token; 
 function group(label,open=false){
  const item=make('details','mg-group');item.open=open;
  item.append(make('summary','',label));report.append(item);return item;
 }
 function row(parent,key,value){
  const line=make('div','mg-row');line.append(make('span','',key),make('span','',value));parent.append(line);
 }
 function controls(r){
  const comparePanel=group('跨设备比较 · 导入报告',true);
  const picker=make('input','mg-file');picker.type='file';picker.accept='.json,application/json';
  const diff=make('div');
  comparePanel.append(make('div','mg-note','支持 Alpha 1 / 2。仅在浏览器内比较，不上传文件。左侧为本机，箭头后为导入端。'),picker,diff);
  picker.onchange=async()=>{
   diff.replaceChildren();
   try{
    const file=picker.files[0];if(!file||file.size>4*1024*1024)throw Error();
    const peer=JSON.parse(await file.text());
    const summary=compare(r,peer);
    for(const [title,value] of summary)row(diff,title,value);
   }catch{diff.replaceChildren(make('div','mg-warn','请使用不超过 4 MiB 的迁徙 JSON 报告。'));}
   picker.value='';
  };
  if(!r.device||r.nest!=='0.1.0-alpha.2'){report.append(make('div','mg-warn','归巢版本不配套。请对齐两端组件并重启酒馆。'));return;}
  const dev=r.device,bound=dev.state==='bound';
  const d=group('设备 · '+(bound?dev.name:'尚未登记'),!bound);
  const name=make('input','mg-name');name.type='text';name.placeholder='为这套酒馆取个名字';name.value=dev.name||'';name.maxLength=48;
  const changed=dev.state==='changed';
  d.append(make('div',changed?'mg-warn':'mg-note',changed?'标记与本机登记不一致，可能复制或移动过。快照已暂停。确认后将为此副本生成新身份。':bound?'本机 ID · '+dev.id:'首次登记会在当前用户目录写入随机 ID 标记，名称和偏好只存于本机主目录。'),name);
  const actions=[];
  async function api(op,body){
   const response=await fetch('/api/plugins/nest/'+op,{method:'POST',headers:getRequestHeaders(),body:JSON.stringify({...body,token,id:dev.id})});
   const out=await response.json();if(!response.ok)throw Error(out.error||'请求失败');return out;
  }
  function button(parent,title,fn){
   const btn=make('button','mg-save',title);btn.type='button';actions.push(btn);
   const message=make('div','mg-note');message.setAttribute('role','status');
   btn.onclick=async()=>{
    for(const item of actions)item.disabled=true;
    action.disabled=true;
    message.textContent='正在处理…';
    try{message.textContent=await fn();}
    catch(e){message.textContent=e.message;}
    finally{for(const item of actions)item.disabled=false;action.disabled=false;}
   };
   parent.append(btn,message);
  }
  button(d,bound?'保存名称':changed?'作为新设备登记':'登记本机',async()=>{
   if(!name.value.trim())return '请先填写设备名称';
   if(changed&&!confirm('确定为当前副本创建新身份？旧快照仍保留在原位置。'))return '已取消';
   r.device=await api('bind',{state:dev.state,name:name.value,replace:changed});
   report.replaceChildren();draw(r);return '已登记';
  });
  const scope=group('快照范围 · 文件指纹',true);
  const keys=new Set(dev.saved?dev.keys:['characters','chats','group chats','groups','worlds','themes','User Avatars','OpenAI Settings','QuickReplies','context','instruct','sysprompt','reasoning']);
  const opts=r.folders.filter(f=>f.selectable);
  const selection=()=>{
   const rows=opts.filter(f=>keys.has(f.key));
   return {keys:rows.map(f=>f.key),count:rows.reduce((n,f)=>n+f.files,0),bytes:rows.reduce((n,f)=>n+f.bytes,0)};
  };
  const estimate=make('div','mg-summary'),fp=make('div','mg-note');
  const update=()=>{const s=selection();estimate.textContent=s.keys.length+' 个目录 · '+s.count+' 项 · '+fmt(s.bytes);fp.textContent='';};
  scope.append(estimate);
  const choices=make('div','mg-choices');
  for(const f of opts){
   const line=make('label','mg-check'),box=make('input');box.type='checkbox';box.checked=keys.has(f.key);
   box.onchange=()=>{if(box.checked)keys.add(f.key);else keys.delete(f.key);update();};
   line.append(box,make('span','',f.key),make('span','',fmt(f.bytes)));choices.append(line);
  }
  scope.append(choices,make('div','mg-note','未开放的目录不参与快照，含根目录设置及凭据、数据库、缓存、备份、扩展和未知目录。指纹按文件内容计算，不会去重删除。'));
  update();
  if(bound)button(scope,'记住当前范围',async()=>{const s=selection();await api('scope',s);dev.keys=s.keys;dev.saved=true;return '已保存在本机';});
  button(scope,'计算文件指纹',async()=>{
   const s=selection();if(!s.count)return '请先勾选目录';
   const h=await api('fingerprint',s);
   fp.textContent=h.files+' 项 · 同内容副本 '+h.repeated+' 项 · '+fmt(h.extra)+' · 范围指纹 '+h.fingerprint;
   return '已计算，供相同目录范围比较';
  });
  scope.append(fp);
  const snapshots=group('本地快照 · 校验',true);
  if(!bound){snapshots.append(make('div','mg-note','登记本机后可以创建快照。'));return;}
  snapshots.append(make('div','mg-note','按当前勾选范围创建明文副本。只在酒馆空闲时执行，快照不会自动清理。位置为系统用户主目录下的 .migratory-nest/'+r.scope+'/'));
  const list=make('div');
  function addSnap(s){
   const entry=make('div','mg-snap');
   entry.append(make('div','mg-note',new Date(s.at).toLocaleString()+' · '+s.id));
   button(entry,'重新校验',async()=>{const h=await api('verify',{snapshot:s.id});return '校验通过 · '+h.count+' 项 · '+fmt(h.bytes);});
   list.prepend(entry);
  }
  button(snapshots,'创建并校验快照',async()=>{
   const s=selection();if(!s.count)return '请先勾选目录';
   if(!confirm('创建本地明文快照？共 '+s.count+' 项，约 '+fmt(s.bytes)+'。仅包含勾选目录，可能含隐私内容。'))return '已取消';
   const out=await api('snapshot',s);r.history.unshift(out);addSnap(out);
   return '已写入并校验 '+out.count+' 项 · '+fmt(out.bytes);
  });
  snapshots.append(list);for(const s of [...r.history].reverse())addSnap(s);
 }
 function draw(r){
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
  row(sys,'归巢',r.nest);
  controls(r);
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
  action.disabled=true;save.disabled=true;result=null;report.replaceChildren();status.textContent='正在读取本机目录…';
  try{
   const res=await fetch('/api/plugins/nest/scan',{method:'POST',headers:getRequestHeaders(),body:'{}',cache:'no-store'});
   if(res.status===404)throw Error('未找到归巢，请检查 plugins/ST-Nest 和 enableServerPlugins，重启酒馆后重试。');
   const r=await res.json();
   if(!res.ok)throw Error(r.error||'请检查酒馆登录和管理权限');
   if(r.format!==1)throw Error('请安装配套版本的归巢。');
   token=r.token;delete r.token;draw(r);result=r;save.disabled=false;status.textContent='已扫描 · '+new Date(r.at).toLocaleString();
  }catch(e){report.replaceChildren();status.textContent='扫描失败 · '+e.message;}
  finally{action.disabled=false;action.textContent='重新扫描';}
 };
 save.onclick=()=>{
  if(!result)return;
  const url=URL.createObjectURL(new Blob([JSON.stringify(publicReport(result),null,2)],{type:'application/json'}));
  const a=make('a');a.href=url;a.download='Migration-'+result.host.platform+'-'+Date.now()+'.json';
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
 };
 body.append(hint,bar,status,report);panel.append(head,body);target.append(panel);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
