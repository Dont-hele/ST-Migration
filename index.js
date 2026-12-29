import { getRequestHeaders } from '../../../../script.js';
const make=(tag,cls='',txt='')=>{
 const el=document.createElement(tag);el.className=cls;el.textContent=txt;return el;
};
const fmt=n=>{let i=0;while(n>=1024&&i<3){i++;n/=1024;}return Number(n.toFixed(2))+' '+['B','KiB','MiB','GiB'][i];};
function mount(){
 const target=document.querySelector('#extensions_settings')||document.querySelector('#extensions_settings2');
 if(!target||document.getElementById('migration-a1'))return;
 const panel=make('details');panel.id='migration-a1';
 const head=make('summary','','迁徙 · Migration');
 head.append(make('small','','ALPHA 1'));
 const body=make('div','mg-body'),hint=make('div','mg-note','归巢将统计当前账号的数据和扩展目录，检查本机版本与源码改动。仅在点击时扫描，不写入或同步。');
 const action=make('button','','开始扫描'),save=make('button','mg-save','导出报告'),bar=make('div','mg-bar');
 save.disabled=true;action.type=save.type='button';bar.append(action,save);
 const status=make('div','mg-note'),report=make('div');status.setAttribute('role','status');
 let result;
 function group(label,open=false){
  const item=make('details','mg-group');item.open=open;
  item.append(make('summary','',label));report.append(item);return item;
 }
 function row(parent,key,value){
  const line=make('div','mg-row');line.append(make('span','',key),make('span','',value));parent.append(line);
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
  const data=group('目录统计 · '+folders.length);
  for(const f of folders)row(data,f.key+' · '+f.category,fmt(f.bytes)+' / '+f.files+' 项');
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
  report.append(make('div','mg-note','报告包含分支名、扩展名及目录名，分享前请检查。仅保存在本页，刷新后清空。'));
 }
 action.onclick=async()=>{
  action.disabled=true;save.disabled=true;result=null;report.replaceChildren();status.textContent='正在读取本机目录…';
  try{
   const res=await fetch('/api/plugins/nest/scan',{method:'POST',headers:getRequestHeaders(),body:'{}',cache:'no-store'});
   if(res.status===404)throw Error('未找到归巢，请检查 plugins/nest 和 enableServerPlugins，重启酒馆后重试。');
   const r=await res.json();
   if(!res.ok)throw Error(r.error||'请检查酒馆登录和管理权限');
   if(r.format!==1)throw Error('请安装配套版本的归巢。');
   draw(r);result=r;save.disabled=false;status.textContent='已扫描 · '+new Date(r.at).toLocaleString();
  }catch(e){report.replaceChildren();status.textContent='扫描失败 · '+e.message;}
  finally{action.disabled=false;action.textContent='重新扫描';}
 };
 save.onclick=()=>{
  if(!result)return;
  const url=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)],{type:'application/json'}));
  const a=make('a');a.href=url;a.download='Migration-'+result.host.platform+'-'+Date.now()+'.json';
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
 };
 body.append(hint,bar,status,report);panel.append(head,body);target.append(panel);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
