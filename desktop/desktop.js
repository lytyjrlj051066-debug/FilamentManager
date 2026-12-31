/* Read-only desktop session. The example is only opened on request. */
const sourceName='3D打印耗材整理表.xlsx';
const live={location:sourceName,mode:'desktop',choosing:false,choiceMessage:'',example:false,last:'',requested:'',loading:false,pending:false,channel:null,timer:0,retry:0,observing:false,disconnected:false,ime:false,failures:0};
const humanTime=()=>new Date().toLocaleString('sv-SE',{hour12:false});
let flashTimer;
function flash(message){
 const el=q('#fm-flash');clearTimeout(flashTimer);el.textContent=message;el.hidden=false;
 flashTimer=setTimeout(()=>el.hidden=true,2200)
}
const errorsByType={
 missing:'未找到工作簿。请恢复原文件或选择其他工作簿，恢复后会自动读取。',
 selecting:'已有工作簿选择窗口，请完成选择或取消。',
 changed:'工作簿在检查期间已改变，请重新选择。',
 unsupported:'请选择本机磁盘上的 .xlsx 正式文件。',
 settings:'无法保存工作簿位置。请检查程序所在文件夹的写入权限。',
 invalid:'工作簿缺少有效的耗材、分色或报价数据。',
 empty:'工作簿暂时为空，正在等待保存完成。',
 large:'工作簿已超过 48 MB，请检查是否有多余的工作表或格式填充。',
 busy:'工作簿正在保存或被其他程序独占，稍后将自动重试。',
 denied:'无法读取文件，请检查当前用户是否有读取权限。',
 offline:'本机连接已中断。正在重试，若持续中断，请重新运行 FilamentManager.exe。'
};
function readSource(response){
 const encoded=response.headers.get('X-Workbook-Name');
 if(!encoded)return;
 const mode=response.headers.get('X-Workbook-Mode');
 const location=new TextDecoder().decode(Uint8Array.from(atob(encoded),c=>c.charCodeAt(0)));
 if(live.location!==location||live.mode!==mode)live.sourceChanged=true;
 live.location=location;live.mode=mode||'desktop'
}
function locationBox(){
 const disabled=live.choosing?'disabled':'';
 const fallback=live.mode==='fallback'?'工作簿路径配置异常，已临时使用桌面默认表。可重新选择或恢复默认设置。':'';
 const warning=[fallback,live.choiceMessage].filter(Boolean).join(' ');
 return '<div class="fm-location"><b>'+(live.mode==='custom'?'自选工作簿':'桌面默认表')+'</b><p>'+esc(live.location)+'</p>'+
  '<div class="fm-controls"><button class="fm-action" data-io="choose" '+disabled+'>'+icon('pack')+' 选择工作簿</button>'+
  '<button class="fm-link" data-io="default" '+(live.mode==='desktop'?'disabled':disabled)+'>恢复桌面默认表</button></div>'+
  (warning?'<p role="status" class="fm-highlight">'+esc(warning)+'</p>':'')+
  '<p>只读本机 .xlsx 文件。自选路径保存在程序旁的 workbook.local.txt 中。</p></div>'
}
function validWorkbook(data){return data?.items?.length&&data.offers?.length&&data.shades?.length&&data.variants?.length}
async function selectWorkbook(action){
 if(live.loading||live.choosing)return;
 live.choosing=true;live.choiceMessage='';
 clearTimeout(live.timer);clearTimeout(live.retry);live.retry=0;
 root.querySelectorAll('[data-io]').forEach(el=>el.disabled=true);
 const post=async (name,revision)=>{
  const headers={'X-Workbook-Action':name};
  if(revision)headers['X-Workbook-Revision']=revision;
  const res=await fetch(name,{method:'POST',headers,mode:'same-origin',referrerPolicy:'origin',credentials:'omit',cache:'no-store'});
  if(!res.ok)throw Error(errorsByType[(await res.text()).trim()]||errorsByType.offline);
  return res
 };
 let switched=false;
 try{
  let revision='';
  if(action==='choose'){
   const file=await post('choose');
   if(file.status===204)return;
   revision=file.headers.get('X-Workbook-Revision');
   const data=await globalThis.FilamentWorkbook.read(await file.arrayBuffer());
   if(!revision||!validWorkbook(data))throw Error(errorsByType.invalid)
  }
  const result=await post(action==='choose'?'accept':'default',revision);
  readSource(result);live.last='';live.requested='';switched=true
 }catch(err){
  live.choiceMessage=(/[\u3400-\u9fff]/.test(err.message)?err.message.slice(0,180):errorsByType.offline)+' 已保留原工作簿。';
  flash(live.choiceMessage)
 }finally{
  live.choosing=false;
  const recheck=switched||live.pending||health.state==='broken';
  live.pending=false;
  if(db)render();else starting(health.message||'',live.requested==='missing');
  if(recheck)readLatest(switched)
 }
}
function updateTop(){
 const src=q('#fm-src'),quick=q('#fm-quick');
 const busy=live.loading||live.choosing,broken=health.state==='broken';
 src.disabled=!db;
 q('#fm-status').textContent=busy?'正在读取':live.example?'虚构示例':broken?(db?'读取异常':'等待读取'):!db?'正在读取':'自动同步';
 src.dataset.health=health.state;
 src.title=live.example?'示例数据，仅供演示':broken?health.message:health.when?'只读 · 最近读取 '+health.when:'正在查找工作簿';
 q('#fm-qname').textContent=busy?'正在读取':broken?'重新读取':'立即同步';
 quick.disabled=busy;quick.classList.toggle('busy',busy);
 quick.setAttribute('aria-busy',String(busy));quick.title='从所选工作簿重新读取';
 root.querySelectorAll('.fm-links button,.fm-logo').forEach(b=>b.disabled=!db);
 moveTrack()
}
function syncPage(){
 const facts=list=>'<dl class="fm-facts">'+list.map(([k,t])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(t)+'</dd></div>').join('')+'</dl>';
 const state=live.example?'正在浏览虚构示例':health.state==='broken'?'读取异常，保留上次有效数据':live.loading?'正在读取工作簿':'已连接工作簿';
 const note=live.example?'可以选择本机 .xlsx 文件，或将同名表格保存到桌面。':health.message||'Excel 保存后会自动刷新。读取期间可以继续浏览，筛选条件与对比项会保留。';
 const catalogVariants=allVariants.filter(c=>byKey.has(c.id));
 const summary=facts([
  ['数据来源',live.example?'示例 / '+sourceName:health.location||live.location],['最近读取',health.when||'等待读取'],['最新核价日',db.asof||'待核'],
  ['品牌与系列',brands.length+' 个品牌 · '+items.length+' 个系列'],
  ['系列分色',catalogVariants.length+' 条 · '+catalogVariants.filter(c=>c.hex).length+' 条有色值'],
  ['规格报价',allOffers.length+' 条 · 其中 '+unassigned.length+' 条独立报价'],
  ['可算克价',allOffers.filter(o=>per(o)!==null).length+' 条']
 ]);
 return '<div class="fm-page"><section class="fm-panel"><div class="fm-subhead"><h2>数据与同步</h2><span class="fm-pill">本机运行 · Excel 只读</span></div><div class="fm-sync"><div><h3>工作簿信息</h3>'+summary+
 '<p>核价日来自报价记录，保存 Excel 不会自动获取电商价格。首单优惠按已计入规格价处理。复购价可单独填写，无可靠价格或净重时不折算。</p></div>'+
 '<div class="fm-side"><h3>自动读取</h3><div class="fm-highlight" role="status"><b>'+esc(state)+'</b><br>'+esc(note)+'</div>'+
 '<div class="fm-controls"><button class="fm-action fm-primary" data-io="quick" '+(live.loading?'disabled':'')+'>立即同步</button><button class="fm-action" data-view="catalog">返回选材</button></div>'+
 locationBox()+
 '<p>程序只在本机读取已保存的内容，不修改或上传工作簿。商品和技术资料链接会打开外部网站。关闭最后一个窗口约 1 分钟后，读取程序自动退出。</p>'+
 '<p>筛选只保留明确符合条件的耗材。线盘和色样仅作辨识参考，以实物为准。</p></div></div></section><footer class="fm-credits">3D打印耗材管家　桌面版 v@@VERSION@@</footer></div>'
}
function starting(message='',allowDemo=false){
 const issue=message.length>0;
 health={state:issue?'broken':'saving',message,when:''};updateTop();
 space.innerHTML='<div class="fm-page"><section class="fm-panel fm-start"><div class="fm-boot-icon">'+icon(issue?'reset':'feeder')+'</div><h2>'+(issue?'等待读取工作簿':'正在读取工作簿')+'</h2><div class="fm-sourcefile">'+esc(live.location)+'</div><p role="status">'+esc(message||'正在核对耗材、色卡和报价。')+'</p>'+(issue?'<div class="fm-boot-actions">'+(allowDemo?'<button class="fm-action fm-primary" data-io="example">浏览虚构示例</button>':'')+'<button class="fm-action" data-io="quick">重新读取</button></div>'+locationBox():'')+'</section></div>'
}
function issue(reason) {
 const message=errorsByType[reason]||(/[\u3400-\u9fff]/.test(reason)?String(reason).slice(0,190):'工作簿暂时无法读取，请检查文件是否完整。');
 if(!live.sourceChanged&&health.message===message&&health.state==='broken'){updateTop();return}
 live.sourceChanged=false;
 if(!db){starting(message,reason==='missing');return}
 health={...health,state:'broken',message};render()
}
const request=async url=>{
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),13000);
 try{
  const response=await fetch(url,{headers:{'X-Workbook-Action':'read'},cache:'no-store',credentials:'omit',mode:'same-origin',referrerPolicy:'no-referrer',signal:controller.signal});
  if(url==='book'||url==='state')readSource(response);
  if(!response.ok){
   const reason=(await response.text()).trim();
   throw Error(Object.hasOwn(errorsByType,reason)?reason:'offline')
  }
  if(url==='state')return (await response.text()).trim();
  return {id:response.headers.get('X-Workbook-Revision'),bytes:await response.arrayBuffer()}
 }catch(e){
  if(Object.hasOwn(errorsByType,e.message))throw e;
  throw Error('offline')
 }finally{clearTimeout(timer)}
};
function scheduleRead(wait=330) {
 clearTimeout(live.timer);
 live.timer=setTimeout(()=>readLatest(false),wait)
}
function onRevision(stamp){
 if(stamp===live.requested&&live.loading)return;
 live.requested=stamp;
 if(live.last===stamp&&health.state==='linked'&&!live.loading)return;
 clearTimeout(live.retry);live.retry=0;live.failures=0;
 if(live.loading)live.pending=true;else scheduleRead(db?330:40)
}
async function tryExample(){
 if(db||live.loading)return;
 clearTimeout(live.retry);clearTimeout(live.timer);live.retry=0;
 live.loading=true;starting();
 try{
  const sample=await request('example');
  const data=await globalThis.FilamentWorkbook.read(sample.bytes);
  if(await request('state')!=='missing'){live.pending=true;return}
  live.last=live.requested='missing';live.sourceChanged=false;live.example=true;
  mount(data,{state:'linked',when:humanTime(),message:''})
 }catch{
  live.example=false;
  starting('未能读取示例。请完整解压下载包，并保留 examples 文件夹。',true)
 }finally{
  live.loading=false;updateTop();
  if(live.pending){live.pending=false;scheduleRead()}
 }
}
function closeExample(){
 if(!live.example||live.loading)return;
 live.example=false;live.last='';db=null;
 s={...base,compare:[],choices:{}};
 q('#fm-count').hidden=true;
 starting();readLatest(false)
}
async function readLatest(manual) {
 if(live.choosing){live.pending=true;return}
 if(live.ime){scheduleRead(300);return}
 if(live.loading){live.pending=true;return}
 clearTimeout(live.timer);clearTimeout(live.retry);live.retry=0;
 live.loading=true;updateTop();
 let recheck=false;
 try{
  const file=await request('book');
  if(!file.id)throw Error('offline');
  live.requested=file.id;
  const data=await globalThis.FilamentWorkbook.read(file.bytes);
  if(!validWorkbook(data))throw Error('核心数据缺失，请检查耗材总览、规格报价和品牌色卡。');
  const stable=await request('state');
  if(file.id!==stable||live.ime){recheck=true;return}
  live.pending=false;live.failures=0;
  const when=humanTime();
  const state={state:'linked',when,message:'',location:live.location};
  const wasLoaded=!!db,changed=live.last!==stable,recovered=health.state==='broken';
  const fromExample=live.example;
  live.example=false;
  live.sourceChanged=false;
  if(!db||fromExample||health.location!==live.location)mount(data,state);
  else updateSnapshot(data,state);
  live.last=stable;
  if(fromExample)flash('已切换到所选工作簿');
  else if(wasLoaded&&(manual||changed||recovered))flash(recovered?'已恢复读取工作簿':'已同步工作簿');
 }catch(error){
  const reason=error.message;
  if(reason==='missing'){
   live.requested='missing';
   if(live.example){
    health={...health,state:'linked',message:''};
    if(manual)flash('未找到工作簿，当前仍为虚构示例');
    render()
   }else issue(reason);
   return
  }
  live.failures=(live.failures||0)+1;
  if(!db||manual||live.failures>=2||reason==='large'||reason==='denied')issue(reason);
  live.retry=setTimeout(()=>readLatest(false),live.failures===1?780:Math.min(live.failures*1300,11000));
 }finally{
  live.loading=false;
  if(s.view==='sync'&&db)render();else updateTop();
  if(live.pending||recheck){live.pending=false;scheduleRead()}
 }
}
async function probe(){
 if(live.observing||live.choosing||document.hidden)return;
 live.observing=true;
 try{
  const stamp=await request('state');
  if(live.sourceChanged||live.requested!==stamp||(stamp!=='missing'&&!live.retry&&!live.loading&&(stamp!==live.last||health.state==='broken')))onRevision(stamp)
 }catch{
  if(!live.retry&&!live.loading)issue('offline')
 }finally{live.observing=false}
}
function subscribe(){
 if(live.channel)live.channel.close();
 const channel=live.channel=new EventSource('watch');
 channel.onmessage=e=>{
  const wasDown=live.disconnected;live.disconnected=false;
  if(wasDown&&live.last===e.data&&health.state==='broken')scheduleRead(50);
  else onRevision(e.data)
 };
 channel.onerror=()=>{live.disconnected=true;probe()};
}
// Keep the decorative surface off the critical path. The small inline mask
// continues to show the selected pigment while the local resource loads.
async function loadSpool(){
 for(let attempt=0;attempt<3;attempt++){
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),5000);
  try{
   const res=await fetch('spool-surface.png',{mode:'same-origin',credentials:'omit',cache:'no-store',signal:ctrl.signal});
   if(!res.ok||res.headers.get('content-type')!=='image/png')continue;
   const blob=await res.blob();
   if(blob.size!==Number(res.headers.get('content-length'))||blob.size>750000)continue;
   const url=await new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob)
   });
   const img=new Image();img.src=url;await img.decode();
   if(img.naturalWidth!==480||img.naturalHeight!==536)continue;
   root.style.setProperty('--fm-surface','url("'+url+'")');return
  }catch{/* Content and pricing stay usable if a local image fails. */}
  finally{clearTimeout(timer)}
  await new Promise(done=>setTimeout(done,100*(attempt+1)))
 }
}
function startConnection(){
 starting();loadSpool();subscribe();
 // The HTTP fallback also catches a missed filesystem event or a resumed browser.
 readLatest(false);
 setInterval(probe,4400);
 window.addEventListener('focus',probe);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)probe()});
 window.addEventListener('pagehide',()=>{live.channel?.close();live.channel=null});
 window.addEventListener('pageshow',e=>{if(e.persisted){subscribe();probe()}});
 root.addEventListener('compositionstart',()=>{live.ime=true});
 root.addEventListener('compositionend',()=>{live.ime=false});
 root.addEventListener('click',e=>{
   const button=e.target.closest('[data-io]');
   if(!button||button.disabled||live.loading||live.choosing)return;
   if(button.dataset.io==='choose'||button.dataset.io==='default')selectWorkbook(button.dataset.io);
   if(button.dataset.io==='example')tryExample();
   if(button.dataset.io==='close-demo')closeExample();
   if(button.dataset.io==='quick')readLatest(true)
 });
 // Dropping a file cannot substitute a different data source or navigate the page.
 for(const name of ['dragover','drop'])window.addEventListener(name,e=>{
   if(Array.from(e.dataTransfer?.types||[]).includes('Files')){
     e.preventDefault();if(name==='drop')flash('请在「数据与同步」中选择工作簿。')
   }
 });
}
