(()=>{
'use strict';
const root=document.getElementById('fm-studio');
const q=sel=>root.querySelector(sel);
const space=q('#fm-space');
const esc=v=>String(v??'').replace(/[&<>"']/g,a=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[a]));
/* PRICING */
const paths={
 plus:'M5 12h14M12 5v14',nozzle:'M4 3h16v5H4zm3 5v5l5 5 5-5V8M5 21h14',
 layers:'M2 7l10-5 10 5-10 5zm0 5 10 5 10-5M2 17l10 5 10-5',
 info:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7h.01M12 11v5',
 printer:'M6 8V3h12v5M6 17H3v-7q0-2 2-2h14q2 0 2 2v7h-3M6 14h12v7H6zM17 11h1',
 feeder:'M3 6q0-2 2-2h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2zM7 7v7m5-7v7m5-7v7M3 16h18',
 plate:'m12 4 10 5-10 5L2 9Zm-10 9 10 5 10-5',
 pack:'M4 5h16v15H4zM9 5v15M13 10h4M13 14h4',
 channel:'M3 6h18M6 12h12M10 18h4',
 search:'M20.5 20.5 16 16 M18 10.5A7.5 7.5 0 1 1 3 10.5a7.5 7.5 0 1 1 15 0',
 arrow:'M9 5l7 7-7 7',back:'m15 5-7 7 7 7',down:'m6 9 6 6 6-6',up:'m6 15 6-6 6 6',
 reset:'M3 10a9 9 0 1 1 3 9M3 4v6h6',link:'M14 4h6v6M20 4 10 14M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
 drop:'M12 3C10 7 5.5 11 5.5 15a6.5 6.5 0 0 0 13 0C18.5 11 14 7 12 3ZM9 15a3 3 0 0 0 3 3',
 temp:'M10 12.5V5a2.5 2.5 0 1 1 5 0v7.5a5 5 0 1 1-5 0M12.5 10v7',
 heat:'M3 20h18M5 16c-4-5 5-6 1-12m6 12c-4-5 5-6 1-12m6 12c-4-5 5-6 1-12',
 sort:'M8 4v16m-4-4 4 4 4-4m4 4V4m-4 4 4-4 4 4',tick:'m4 12 5 5L20 6',
 calc:'M6.5 3.5h11a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1M9 8h6m-6 4h.1m3 0h.1m3 0h.1M9 16h.1m3 0h.1m3 0h.1',
 close:'M6 6l12 12M18 6 6 18',compare:'M8 7H3v13h5V7Zm13-3h-5v16h5V4ZM12 2v20'
};
const icon=n=>'<svg class="fm-ico" viewBox="0 0 24 24" fill="none" aria-hidden="true" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[n]+'"/></svg>';
const key=(b,n)=>String(b||'').trim()+'｜'+String(n||'').trim();
const num=n=>typeof n==='number'&&Number.isFinite(n);
const look=v=>String(v||'').normalize('NFKC').toLowerCase().replace(/[\s·._\-－/]+/g,'');
const clean=t=>String(t||'').trim().replace(/\s+/g,' ');
const money=n=>num(n)?'¥'+(Math.round((n+Number.EPSILON*Math.max(1,n))*100)/100).toFixed(2):'待核价';
const grams=g=>g>0?(g>=1000?+(g/1000).toFixed(3)+' kg':g+' g'):'净重待核';
const per=o=>o&&num(o.p)&&o.w>0?o.p/o.w:null;
const unit=v=>num(v)?v.toFixed(6).replace(/(\.\d{4}\d*?)0{1,2}$/u,'$1'):'—';
const unique=a=>[...new Set(a)];
const storeType=c=>/^(淘宝实选|天猫实选)$/.test(c)?'实选':c==='历史参考'?'历史':'渠道参考';
const none=t=>!t||t==='/'||t==='—'||t==='待核实'?'待核':t;
const temp=t=>{
 const raw=String(none(t));
 if(!/[0-9]/.test(raw)||/[°℃]/.test(raw))return esc(raw);
 return esc(raw.replace(/(\d)(\s*[（(][^()（）]*[）)])?$/,(_,n,note)=>n+' ℃'+(note||'')))
};
const url=s=>{try{const a=new URL(s);return ['https:','http:'].includes(a.protocol)&&!a.username&&!a.password?a.href:''}catch{return ''}};
const at=(href,label,cls='fm-link')=>url(href)?'<a class="'+cls+'" href="'+esc(url(href))+'" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">'+esc(label)+' '+icon('link')+'</a>':'';
const val=(data,attrs)=>Object.fromEntries(attrs.split(' ').map((key,i)=>[key,data[i]??null]));
const by=(arr,get)=>{const m=new Map();for(const a of arr){const k=get(a);if(!m.has(k))m.set(k,[]);m.get(k).push(a)}return m};
const labels=['AMS HT','AMS 2 Pro','P2S','H2D','H2C','H3C'];
const boards=['工程板','光面 PEI','纹理 PEI','增稳低温板'];
const base={view:'catalog',query:'',brand:'',machine:'',feeder:'',plate:'',sort:'',desc:false,page:0,selected:'',sku:0,compare:[],detail:false,mode:'total',changeNote:'',panel:'',perPage:6,pricePage:0,priceKey:'',priceColor:'',priceQuery:'',channel:'',pack:'',priceSort:'',priceDesc:false,priceScope:'',paletteOpen:false};
let s={...base},db,items,allOffers,allVariants,unassigned,byKey,byId,byQuote,brands,health={state:'starting',when:''};
const plateNames=['工程(?:材料)?(?:打印)?板','光面(?:\\s*PEI)?(?:打印)?板|高温(?:打印)?板','纹理(?:\\s*PEI)?(?:打印)?板','增稳(?:低温)?(?:打印)?板'];
function parsePlate(raw){
 const text=String(raw||'').normalize('NFKC');
 return plateNames.map(name=>{
  const match=text.match(new RegExp('(?:'+name+')(?:\\s*/\\s*高温(?:打印)?板)?\\s*(?:[:=]\\s*|\\s+)([^\\s,;、|]+)','i'));
  return match?.[1]||'待核'
 })
}
const badge=v=>/^(禁用|不支持|不推荐|不建议|单卷不支持)/.test(v)?'fm-bad':/待核|不适用|待验证|条件|涂胶|液体胶|固体胶|贴PP|换料|耐磨|试打|慎用|手动|直通|外挂|核盘|核料|核卷|核填/.test(v)?'fm-caution':'';
const okHex=v=>/^#[\da-fA-F]{6}([\da-fA-F]{2})?$/.test(v||'')?v:'';
const pigments=v=>String(v||'').split('/').map(t=>okHex(t.trim())).filter(Boolean);
const shadeKey=(code,color)=>code?'c'+String(code).trim().toLowerCase():'n'+String(color||'').trim();
function shopKey(link){
 const safe=url(link);if(!safe)return '';
 const u=new URL(safe);
 if(!/(^|\.)(taobao|tmall)\.com$/i.test(u.hostname))return '';
 const item=u.searchParams.get('id'),sku=u.searchParams.get('skuId');
 return /^\d+$/.test(item)&&/^\d+$/.test(sku)?item+'|'+sku:''
}
function build(data){
 db=data;
 items=data.items.map(a=>{
  const m=val(a,'row brand name type baseprice note nozzle bed raw desc ht pro p2s h2d h2c h3c wet tip extra wetNote ref product tech shelf scope');
  m.id=key(m.brand,m.name);m.plates=parsePlate(m.raw);m.pnote=String(m.raw||'').split(String.fromCharCode(10)).slice(2).join(' ');m.equip=a.slice(10,16).map(none);
  return m;
 });
 byKey=new Map(items.map(m=>[m.id,m]));byId=new Map(items.map(m=>[m.row,m]));
 brands=unique(items.map(m=>m.brand));
 allOffers=data.offers.map(a=>{
  const o=val(a,'row brand name channel color code pack p w coupon details date was link original productId skuId repeat');
  o.id=key(o.brand,o.name);o.kind=storeType(o.channel);o.sk=shadeKey(o.code,o.color);
  return o
 });
 byQuote=new Map(allOffers.map(a=>[a.row,a]));unassigned=allOffers.filter(o=>!byKey.has(o.id));
 allVariants=data.variants.map(a=>{let v=val(a,'brand name color code weight row link');v.id=key(v.brand,v.name);v.sk=shadeKey(v.code,v.color);return v});
 const sw=new Map(),ocol=by(allOffers,o=>o.id),vcol=by(allVariants,v=>v.id);
 for(const [b,n,c,code,color]of data.shades){
  const hex=pigments(color).join('/');if(!hex)continue;
  const prefix=key(b,n)+'|';sw.set(prefix+shadeKey(code,c),hex);sw.set(prefix+shadeKey(null,c),hex)
 }
 for(const v of [...allVariants,...allOffers])v.hex=sw.get(v.id+'|'+v.sk)||(!v.code?sw.get(v.id+'|'+shadeKey(null,v.color)):'')||'';
 for(const m of items){
  m.offers=ocol.get(m.id)||[];m.colors=vcol.get(m.id)||[];
  // Keep the retailer's price label, even when the manufacturer uses a shorter name.
  // An exact 1:1 product+SKU link can join those two labels within this series.
  const variantLinks=by(m.colors,v=>shopKey(v.link)),offerLinks=by(m.offers,o=>shopKey(o.link));
  for(const o of m.offers){
   const k=shopKey(o.link);
   if(!k||variantLinks.get(k)?.length!==1||offerLinks.get(k)?.length!==1)continue;
   const v=variantLinks.get(k)[0];
   if(o.code&&v.code&&o.code!==v.code)continue;
   if(o.productId&&o.skuId&&o.productId+'|'+o.skuId!==k)continue;
   o.sk=v.sk;o.hex=o.hex||v.hex;o.variant=v
  }
  const src=byQuote.get(m.ref),one=src?.id===m.id?src:null;
  for(const o of m.offers)o.signature=Quotes.signature(o);
  m.group=by(m.offers,Quotes.spec);
  const scope=one?[one]:(m.scope||[]).map(r=>byQuote.get(r)).filter(o=>o&&o.id===m.id);
  const anchor=scope[0];
  m.anchor=anchor&&scope.every(o=>Quotes.spec(o)===Quotes.spec(anchor))?anchor:null;
  m.defaultQuote=Quotes.select(m.anchor?m.group.get(Quotes.spec(m.anchor)):scope);
  m.offer=m.defaultQuote.offer;
  m.search=look([m.brand,m.name,m.type,m.desc,m.tip,...m.colors.map(c=>c.color+' '+(c.code||'')),...m.offers.map(c=>[c.color,c.code].filter(Boolean).join(' '))].join(' '));
  m.colorMap=by(m.offers,o=>o.sk);
 }
}
const tag=o=>!o?'':o.kind==='历史'?'历史价':o.kind==='渠道参考'?'渠道参考':Quotes.first(o)?'首单':/会员券/.test(o.details)?'会员券':/活动至|限时/.test(o.details)?'活动价':/券/.test(o.details)?'用券':'';
const shortDate=o=>String(o?.date||'日期待核').replaceAll('-','.');
function matches(m){
 if(s.brand&&m.brand!==s.brand)return false;
 if(s.query&&!s.query.split(/\s+/).every(p=>m.search.includes(look(p))))return false;
 if(s.feeder&&!/^自动送料$/.test(m.equip[labels.indexOf(s.feeder)]))return false;
 if(s.machine&&!/^支持$/.test(m.equip[labels.indexOf(s.machine)]))return false;
 if(s.plate&&!['免胶','涂胶','固体胶','液体胶','贴PP胶带'].includes(m.plates[boards.indexOf(s.plate)]))return false;
 return true
}
function ordered(list,field,desc){
 if(!field)return list;
 const value=m=>field==='wet'?m.wet:field==='p'?(m.offers?chosen(m)?.p:m.p):per(m.offers?chosen(m):m);
 return list.slice().sort((a,b)=>{const x=value(a),y=value(b);return num(x)&&num(y)?(x-y)*(desc?-1:1):num(x)?-1:num(y)?1:0})
}
// A color query resolves independently for each series. In particular a color
// that only exists on the swatch sheet must not inherit the series default.
function searchHit(m){
 if(!s.query)return null;
 if(m.hitFor===s.query)return m.hit;
 const terms=new Set([look(s.query),...s.query.split(/\s+/).map(look)].filter(Boolean));
 const match=v=>[v.code,v.color].some(t=>t&&terms.has(look(t)));
 const shade=m.colors.find(match);
 const prices=m.offers.filter(o=>match(o)||o.variant&&match(o.variant));
 m.hitFor=s.query;
 const anchor=shade||prices[0];
 const group=anchor?m.colorMap.get(anchor.sk)||[]:[];
 const old=byQuote.get(s.choices[m.id]),pending=s.pending[m.id];
 const lock=old||(pending?.locked?pending:null)||m.anchor;
 const same=lock?group.filter(o=>Quotes.packKey(o)===Quotes.packKey(lock)&&(anchor?.sk===lock.sk||Quotes.lockable(lock))):group;
 const selection=Quotes.select(same);
 if(lock&&group.length)Object.assign(selection,{locked:true,pack:lock.pack,w:lock.w});
 m.hit=shade||prices.length?{shade:anchor,offer:selection.offer,selection}:null;
 return m.hit
}
function pick(m){
 if(!m||s.sku===-1)return null;
 const explicit=byQuote.get(s.sku);
 if(explicit?.id===m.id)return explicit;
 const hit=searchHit(m);
 return hit?hit.offer:m.offer
}
function chosen(m){
 if(s.selected===m.id)return pick(m);
 const hit=searchHit(m);
 if(hit)return hit.offer;
 if(s.choices[m.id]===-1)return null;
 const a=byQuote.get(s.choices[m.id]);return a&&a.id===m.id?a:m.offer
}
function keepSelectedPage(){
 const pos=ordered(items.filter(matches),s.sort,s.desc).findIndex(m=>m.id===s.selected);
 if(pos>=0)s.page=Math.floor(pos/s.perPage)
}
function option(v,l,selected){return '<option value="'+esc(v)+'"'+(String(selected)===String(v)?' selected':'')+'>'+esc(l)+'</option>'}
function select(field,caption,opts){
 const pict={machine:'printer',feeder:'feeder',plate:'plate',pack:'pack',channel:'channel'}[field];
 return '<label class="fm-dropdown">'+icon(pict).replace('fm-ico','fm-ico fm-prefix')+'<select aria-label="'+esc(caption)+'" data-field="'+field+'" class="'+(s[field]?'chosen':'')+'">'+option('',caption,s[field])+opts.map(v=>Array.isArray(v)?option(v[0],v[1],s[field]):option(v,v,s[field])).join('')+'</select>'+icon('down')+'</label>'
}
const search=(ph,field)=>'<label class="fm-search">'+icon('search')+'<input aria-label="'+ph+'" type="search" autocomplete="off" data-name="'+field+'" placeholder="'+ph+'" value="'+esc(s[field])+'"></label>';
function dot(v,name,pressed=false,action=''){
 const hues=pigments(v),sample=hues[0]||'',color=hues.length>1?'linear-gradient(120deg,'+hues.join(',')+')':sample,chan=[1,3,5].map(i=>parseInt(sample.slice(i,i+2),16)||0),tick=chan[0]*.3+chan[1]*.59+chan[2]*.11>155?'#372d25':'#fff';
 if(!action)return color?'<i class="fm-swatch" style="--shade:'+color+'" aria-hidden="true"></i>':'';
 return '<button class="'+(color?'fm-swatch':'fm-chip')+'" aria-label="'+esc(name)+'" data-tip="'+esc(name)+'" aria-pressed="'+pressed+'" '+action+' style="--shade:'+(color||'transparent')+';--tick:'+tick+'">'+(color?'':esc(name))+'</button>'
}
function pager(pg,size,length,context){
 const last=Math.max(1,Math.ceil(length/size));
 return '<div class="fm-pages"><button aria-label="上一页" data-move="-1" data-pager="'+context+'" '+(!pg?'disabled':'')+'>'+icon('back')+'</button><span class="fm-pagination">'+(pg+1)+' / '+last+'</span><button aria-label="下一页" data-move="1" data-pager="'+context+'" '+(pg+1>=last?'disabled':'')+'>'+icon('arrow')+'</button></div>'
}
function sorting(col,label,prices=false){return '<button data-sort="'+col+'" aria-label="按'+label+'排序">'+label+icon(s[prices?'priceSort':'sort']===col?(s[prices?'priceDesc':'desc']?'down':'up'):'sort')+'</button>'}
function specPairs(m){
 return labels.map((n,i)=>'<div class="fm-device"><span>'+n+'</span><b class="'+badge(m.equip[i])+'">'+esc(m.equip[i])+'</b></div>').join('')
}
function usage(m){
 return '<div class="fm-plates">'+boards.map((k,j)=>'<div class="fm-plate '+badge(m.plates[j])+'"><span>'+k+'</span><b>'+esc(m.plates[j])+'</b></div>').join('')+'</div>'+(m.pnote?'<span class="fm-note">'+esc(m.pnote)+'</span>':'')
}
function stats(m){
 return '<div class="fm-spec">'+[[icon('temp')+'喷嘴温度',temp(m.nozzle)],[icon('heat')+'热床温度',temp(m.bed)],[icon('drop')+'吸湿分',num(m.wet)?m.wet+' / 100':esc(none(m.wet))]].map(([n,y])=>'<div><span>'+n+'</span><b class="'+(y.length>14?'fm-long':'')+'">'+y+'</b></div>').join('')+'</div>'
}
/* ESTIMATE */
function choices(m){
 const seen=new Set(),colors=[];
 for(const v of m.colors){if(seen.has(v.sk))continue;seen.add(v.sk);colors.push(v)}
 return colors
}
function pendingFor(m){
 if(s.sku===-1)return s.pending[m.id]||{why:'removed',candidates:[]};
 const hit=searchHit(m);
 return hit?{...hit.selection,sk:hit.shade?.sk}:{...m.defaultQuote,sk:m.anchor?.sk,locked:!!m.anchor,pack:m.anchor?.pack,w:m.anchor?.w}
}
function remember(m,o,missing){
 s.sku=o?.row||-1;
 s.choices[m.id]=s.sku;m.hitFor=null;
 if(o)delete s.pending[m.id];
 else s.pending[m.id]=missing;
}
function switchSpec(m,sk,lock){
 const rows=m.colorMap.get(sk)||[];
 const same=lock?rows.filter(o=>Quotes.packKey(o)===Quotes.packKey(lock)&&(sk===lock.sk||Quotes.lockable(lock))):rows;
 const found=Quotes.select(same);
 remember(m,found.offer,{sk,pack:lock?.pack??null,w:lock?.w??null,locked:!!lock,why:found.why,candidates:found.candidates});
}
const specName=o=>[o.color,o.code,o.pack||'盘型待核',grams(o.w)].filter(Boolean).join(' · ');
function quoteNotice(m,issue,shade){
 const lock=issue.locked?('当前锁定 '+(issue.pack||'盘型待核')+' · '+grams(issue.w)+'。'):'';
 const causes={
  missing:lock?'该颜色没有匹配的盘型和净重，未套用其他规格的价格。':'该颜色暂无报价，不沿用其他颜色的价格。',
  removed:'保存后未能唯一匹配原报价，已暂停计价。',
  spec:'有多种规格，请先确认盘型和净重。',
  conflict:'同日多价或优惠条件不同，请核对后选用一条报价。',
  promotion:'优惠条件不明确，请核对后选择是否按表内规格价估算。',
  date:'报价日期缺失、无效或晚于今天，请核对后选择。'
 };
 const head=issue.why==='missing'&&!lock&&shade?'该颜色待核价':m.offers.length?'请重新选择报价规格':'此系列暂无核实的规格价';
 const rows=issue.candidates||[];
 const choose=rows.length?'<div class="fm-decide">'+rows.slice(0,8).map(o=>'<button data-confirm="'+o.row+'"><b>'+esc(money(o.p)+' · '+specName(o))+'</b><small>'+esc([o.channel,shortDate(o),o.details,'原表 '+o.row+' 行'].filter(Boolean).join(' · '))+'</small><span>选用此价 '+icon('arrow')+'</span></button>').join('')+'</div>':'';
 const older=issue.previous?'<small>上次有效记录　'+esc(issue.previous)+'（仅供核对）</small>':'';
 return '<div class="fm-highlight fm-missing" role="status"><b>'+head+'</b><br>'+esc(lock+(causes[issue.why]||m.note||'请在分色报价中选择一条记录。'))+older+choose+'<button class="fm-link" data-open="'+m.row+'" data-current>查看分色报价并重选'+icon('arrow')+'</button></div>'
}
function quoteStatus(m,o){
 const result=Quotes.select(m.group.get(Quotes.spec(o)));
 const label=!num(o.p)?'缺少规格价':result.why?'手动选价 · 请核对条件':o.kind==='历史'?'历史参考 · 请复核':o.kind==='实选'?'已核实':'';
 const prev=s.lastValid.get(o.signature);
 const hint=!num(o.p)&&prev?'上次有效价 '+prev+'，本次不参与计算。':'';
 const info=[o.details,o.coupon>0&&!/首单已减|已含首单/.test(o.details||'')?'已含首单减 '+money(o.coupon):'',hint].filter(Boolean).join(' · ');
 return '<div class="fm-note">'+(label?'<b>'+esc(label)+'</b>　':'')+esc(info)+'</div>'
}

/* BENCH */
/* PAGES */

function render(){
 root.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===s.view)));
 q('#fm-count').hidden=!s.compare.length;q('#fm-count').textContent=s.compare.length;
 updateTop();
 const warning=health.state==='broken'&&s.view!=='sync'?'<div class="fm-notice" role="status"><span>'+esc(health.message||'读取失败')+' 已保留上一次有效数据（'+esc(health.when)+'）。</span><button class="fm-link" data-view="sync">查看详情</button></div>':'';
 hideTip();
 const fn={catalog:listRows,prices:pricePage,compare:comparePage,sync:syncPage};
 const previous=q('.fm-dialog[open]');
 const shadeEntry=previous?.querySelector('[data-shade-query]');
 const dialogScroll=previous?.querySelector('.fm-dialog-body')?.scrollTop||0;
 if(previous)previous.close();
 const example=live.example?'<div class="fm-notice fm-demo" role="status"><span><b>虚构示例</b>　价格与参数仅供演示。保存所选工作簿即可切换。</span><button class="fm-link" data-io="close-demo">退出示例</button></div>':'';
 space.innerHTML=example+warning+(s.changeNote?'<div class="fm-notice" role="status"><span>'+esc(s.changeNote)+'</span><button class="fm-link" data-do="dismiss">知道了</button></div>':'')+fn[s.view]();
 const popup=q('.fm-dialog');
 if(popup){
  popup.showModal();
  const input=popup.querySelector('[data-shade-query]');
  if(input){
   if(shadeEntry?.value){input.value=shadeEntry.value;filterShades(input)}
   input.focus({preventScroll:true})
  }
  if(previous)popup.querySelector('.fm-dialog-body').scrollTop=dialogScroll
 }else s.panel='';
 syncBars();
 q('#fm-live').textContent=({catalog:'已选 '+(byKey.get(s.selected)?.name||''),compare:'已选 '+s.compare.length+' 个规格',prices:'分色报价',sync:'数据与同步'})[s.view];
}
function refresh(){render()}
function resetFilters(){s.page=0;s.detail=false;s.brand=s.machine=s.feeder=s.plate=s.query=s.sort='';s.desc=false}
function resetOffers(){s.pricePage=0;s.priceQuery=s.channel=s.pack=s.priceColor=s.priceSort='';s.priceDesc=false;s.paletteOpen=false}
function openSeries(m,o=null){
 if(!m)return;
 // Returning from a filtered price list should not throw away a matching
 // catalogue search, device, build plate, ordering or current page.
 if(!matches(m))resetFilters();
 const hit=searchHit(m);
 if(o&&hit?.shade&&hit.shade.sk!==o.sk)s.query='';
 s.view='catalog';s.selected=m.id;s.sku=o?.row||(searchHit(m)?0:s.choices[m.id]||0);
 s.detail=true;s.panel='';keepSelectedPage();
}
function compareIndex(m,o){return s.compare.findIndex(k=>k.id===m.id&&k.row===(o?.row||-1)&&!k.previous)}
function isCompared(m,o){return compareIndex(m,o)>=0}
function toggle(m,selected=null){
 if(!m)return;
 const o=selected||chosen(m),row=o?.row||-1;
 const match=compareIndex(m,o);
 if(match>=0)s.compare.splice(match,1);
 else if(s.compare.length<3){
  s.compare.push({id:m.id,row,label:o?specName(o):'暂无对应规格报价'});
  if(o&&selected)s.confirmed.add(Quotes.evidence(o));
 }else{flash('最多同时对比 3 种规格，请先移除一项');return}
 flash(match>=0?'已移出对比':'已加入对比 · '+s.compare.length+' / 3')
}
const fieldFocus=name=>{const el=q('[data-name="'+name+'"]');if(el){el.focus({preventScroll:true});el.setSelectionRange(el.value.length,el.value.length)}};
function filterInput(el){
 const field=el.dataset.name;if(!field)return;
 const caret=el.selectionStart;s[field]=el.value.slice(0,150);
 if(field==='priceQuery'){s.pricePage=0;s.paletteOpen=false;if(el.value.length)s.priceColor=''}
 else{
  s.page=0;s.detail=false;
  const exact=items.filter(m=>matches(m)&&searchHit(m));
  if(exact.length){
   const target=exact.find(m=>m.id===s.selected)||exact[0];
   s.selected=target.id;s.sku=0;
   keepSelectedPage()
  }
 }
 render();fieldFocus(field);
 const next=q('[data-name="'+field+'"]');if(next&&caret!=null)next.setSelectionRange(caret,caret);
}
root.addEventListener('compositionend',e=>filterInput(e.target));
root.addEventListener('input',e=>{
 const el=e.target;
 if('shadeQuery' in el.dataset){filterShades(el);return}
 if(el.dataset.amount||el.dataset.trial){updateCosts(el);return}
 if(el.dataset.name&&!e.isComposing)filterInput(el)
});
root.addEventListener('change',e=>{
 const el=e.target,d=el.dataset;
 if('pageSize' in d){s.perPage=Number(el.value);keepSelectedPage();refresh();q('[data-page-size]')?.focus({preventScroll:true});return}
 if('series' in d){
  resetOffers();s.priceScope='';s.priceKey=byId.get(Number(el.value))?.id||'';refresh();q('[data-series]')?.focus({preventScroll:true});return
 }
 if(d.addquote){
  const o=byQuote.get(+d.addquote);if(o)toggle(byKey.get(o.id),o);
  refresh();q('[data-addquote="'+d.addquote+'"]')?.focus({preventScroll:true});return
 }
 if(d.field){s[d.field]=el.value;s.page=0;s.pricePage=0;s.detail=false;refresh();q('[data-field="'+d.field+'"]')?.focus({preventScroll:true})}
 if(d.compare){toggle(byId.get(+d.compare));refresh();q('[data-compare="'+d.compare+'"]')?.focus({preventScroll:true})}
});
root.addEventListener('click',e=>{
 if(!db)return;
 const el=e.target.closest('button,tr[data-row]');if(!el||e.target.closest('a,input,label,select')||el.disabled)return;
 const d=el.dataset,t=d.do,m=byKey.get(s.selected),panel=s.panel;
 if(t==='close-panel'){closePanel();return}
 if(['terms','colors','info','cost'].includes(t)){
  panelTrigger=[...root.querySelectorAll('[data-do="'+t+'"]')].indexOf(el);
  s.panel=t;render();return
 }
 if(d.home!==undefined){resetFilters();s.view='catalog';s.detail=false}
 else if(d.io){return}
 else if(d.view){s.view=d.view;if(s.view==='catalog')s.detail=false;if(s.view==='prices'){resetOffers();s.priceKey=s.priceScope=''}}
 else if('brand'in d){s.brand=d.brand;s.page=0;s.detail=false}
 else if(d.sort){
  const f=s.view==='prices'?'priceSort':'sort',g=s.view==='prices'?'priceDesc':'desc';
  if(s[f]!==d.sort){s[f]=d.sort;s[g]=false}else if(!s[g])s[g]=true;else{s[f]='';s[g]=false}
  s.page=0;s.pricePage=0
 }
 else if(d.row||d.pick){
  const next=byId.get(+(d.pick||d.row));if(next.id!==s.selected){s.selected=next.id;s.sku=searchHit(next)?0:s.choices[next.id]||0;s.panel=''}
  s.detail=true
 }
 else if(d.pager){s[d.pager]+=Number(d.move);s.detail=false}
 else if(d.remove){s.compare.splice(+d.index,1)}
 else if(d.open){
  resetOffers();s.view='prices';s.priceKey=byId.get(+d.open).id;s.priceScope='';
  const current=pick(m)||pendingFor(m);
  if('current' in d&&current&&m.colors.some(v=>v.sk===current.sk))s.priceColor=current.sk
 }
 else if(d.jump){openSeries(byId.get(+d.jump),m?.id===s.priceKey&&s.sku>0?pick(m):null)}
 else if(d.showquote){const o=byQuote.get(+d.showquote);openSeries(byKey.get(o.id),o)}
 else if(d.filterColor){const c=byKey.get(s.priceKey)?.colors.find(a=>a.row===+d.filterColor);s.priceColor=c?.sk||'';s.pricePage=0}
 else if(d.variantRow){
  const v=m.colors.find(a=>a.row===+d.variantRow),o=pick(m),pending=!o?pendingFor(m):null;
  if(v&&v.sk!==o?.sk)switchSpec(m,v.sk,o||(pending?.locked?pending:null));
  s.panel=''
 }
 else if(d.quote){
  const option=byQuote.get(+d.quote);
  if(option?.id===m.id&&Quotes.packKey(option)!==Quotes.packKey(pick(m)||{}))switchSpec(m,option.sk,option)
 }
 else if(d.confirm){const o=byQuote.get(+d.confirm);if(o?.id===m.id){s.confirmed.add(Quotes.evidence(o));remember(m,o)}}
 else if(d.mode)s.mode=d.mode;
 else if(t==='dismiss')s.changeNote='';
 else if(t==='clear')resetFilters();
 else if(t==='back')s.detail=false;
 else if(t==='add')toggle(m);
 else if(t==='priceclear')resetOffers();
 else if(t==='toggle-palette')s.paletteOpen=!s.paletteOpen;
 else if(t==='allprices'||t==='standalone'){resetOffers();s.priceKey='';s.priceScope=t==='allprices'?'':'single'}
 else if(t==='emptycompare')s.compare=[];
 else if(t==='example'){s.compare=[];items.slice(0,2).forEach(item=>toggle(item))}
 else return;
 if(d.showquote){const o=byQuote.get(s.sku);s.confirmed.add(Quotes.evidence(o));remember(byKey.get(s.selected),o)}
 if((d.variantRow||d.quote||d.confirm)&&s.sort)keepSelectedPage();
 const keyboard=e.detail===0,active=d.pick||d.row;
 const attr=keyboard?[...el.attributes].find(a=>a.name.startsWith('data-')):null;
 refresh();
 if(panel==='colors'&&d.variantRow){
  (q('.fm-shades [data-variant-row="'+d.variantRow+'"]')||q('[data-do="colors"]'))?.focus({preventScroll:true})
 }else if(d.mode){
  q('[data-mode="'+d.mode+'"]')?.focus({preventScroll:true})
 }else if(t==='back'){
  q('[data-pick="'+m.row+'"]')?.focus({preventScroll:true})
 }else if(keyboard){
  const target=active?(isNarrow()?q('[data-do="back"]'):q('[data-pick="'+active+'"]')):attr?root.querySelector('['+attr.name+'="'+CSS.escape(attr.value)+'"]'):null;
  (target||q('.fm-links [aria-pressed="true"]'))?.focus({preventScroll:true})
 }
 if(d.view||d.home!==undefined||d.open||d.showquote||d.jump||(s.detail&&active&&isNarrow()))if(root.getBoundingClientRect().top<0)root.scrollIntoView({block:'start',behavior:'instant'})
});
function mount(data,state){
 s={...base,compare:[],choices:{},pending:{},amounts:{grams:100,model:'',support:'',flush:''},trials:new Map(),lastValid:new Map(),confirmed:new Set()};
 build(data);health=state;
 s.selected=items[0].id;
 render()
}
function updateSnapshot(data,state){
 // Retain explicit choices only if identity, weight and terms remain unambiguous.
 const oldSelection=s.selected,oldCurrent=s.sku,oldQuotes=byQuote,previousTime=health.when;
 const prior=s.pending,selected=pick(byKey.get(oldSelection));
 const active=document.activeElement;
 const cursor=active?.dataset?.name,amount=active?.dataset?.amount,manual=+active?.dataset?.trial;
 const position=cursor?active.selectionStart:null;
 if(!data?.items?.length||!data.offers?.length||!data.shades?.length||!data.variants?.length)throw Error('数据不完整，请先核对工作簿中的表格。');
 for(const m of items)for(const group of m.group.values()){
  const o=Quotes.select(group).offer;
  if(o&&num(o.p))s.lastValid.set(o.signature,money(o.p)+' · '+health.when)
 }
 if(selected&&num(selected.p))s.lastValid.set(selected.signature,money(selected.p)+' · '+health.when);
 build(data);health=state;
 const index=by(allOffers,o=>o.signature);
 const present=new Set(allOffers.map(Quotes.evidence));
 for(const k of s.trials.keys())if(!present.has(k))s.trials.delete(k);
 for(const k of s.confirmed)if(!present.has(k))s.confirmed.delete(k);
 function resolve(old){
  if(!old)return -1;
  const series=byKey.get(old.id),offers=series?.group.get(Quotes.spec(old));
  if(!s.confirmed.has(Quotes.evidence(old)))return Quotes.select(offers).offer?.row||-1;
  const row=Quotes.restore(old,index),next=byQuote.get(row);
  if(!next)return -1;
  const group=byKey.get(next.id)?.group.get(Quotes.spec(next));
  if(Quotes.select(group).why&&!s.confirmed.has(Quotes.evidence(next)))return -1;
  return row
 }
 function restoreSelection(id,row){
  if(!row)return 0;
  const m=byKey.get(id),last=prior[id];
  const old=oldQuotes.get(row)||last?.old;
  const resolved=resolve(old);
  if(resolved!==-1){delete s.pending[id];return resolved}
  const anchor=old||last,sk=anchor?.sk,locked=!!old||!!last?.locked;
  const group=sk?(m.colorMap.get(sk)||[]).filter(o=>!locked||Quotes.packKey(o)===Quotes.packKey(anchor)):[];
  const result=Quotes.select(group);
  const previous=last?.old&&last.previous?last.previous:old&&num(old.p)?money(old.p)+' · '+previousTime:old?(s.lastValid.get(old.signature)||''):last?.previous;
  s.pending[id]={sk,pack:anchor?.pack,w:anchor?.w,locked,old,previous,
   why:old&&!['conflict','promotion','date'].includes(result.why)?'removed':result.why||'removed',candidates:result.candidates};
  return -1
 }
 const priorCount=s.compare.length;
 s.compare=s.compare.filter(k=>byKey.has(k.id)).map(k=>{
  const old=oldQuotes.get(k.row)||k.previous;
  const row=resolve(old);
  return {...k,row,previous:row===-1?old:null}
 });
 for(const [k,row]of Object.entries(s.choices)){
  if(byKey.has(k))s.choices[k]=restoreSelection(k,row);
  else{delete s.choices[k];delete s.pending[k]}
 }
 if(!byKey.has(s.priceKey)){s.priceKey='';s.priceColor=''}
 if(!byKey.has(s.selected)){s.selected=items[0].id;s.detail=false;s.panel=''}
 if(s.priceColor&&!byKey.get(s.priceKey)?.colors.some(c=>c.sk===s.priceColor))s.priceColor='';
 if(!brands.includes(s.brand))s.brand='';
 s.sku=s.selected===oldSelection?(oldCurrent?s.choices[s.selected]??restoreSelection(s.selected,oldCurrent):0):0;
 const missing=s.selected!==oldSelection||priorCount!==s.compare.length;
 s.changeNote=missing?'工作簿中的系列已移除，请重新选择。':'';
 if(selected&&num(selected.p)&&!num(pick(byKey.get(s.selected))?.p)&&!missing&&!s.sku)
  s.changeNote='原规格 '+specName(selected)+' 上次有效价 '+money(selected.p)+'。当前报价待核，已暂停计价。';
 keepSelectedPage();
 render();
 if(cursor){fieldFocus(cursor);const f=q('[data-name="'+cursor+'"]');if(position!=null&&f)f.setSelectionRange(position,position)}
 if(amount)(q('.fm-dialog [data-amount="'+amount+'"]')||q('[data-amount="'+amount+'"]'))?.focus({preventScroll:true});
 if(manual)q('[data-trial="'+resolve(oldQuotes.get(manual))+'"]')?.focus({preventScroll:true})
}

let panelTrigger=0;
function closePanel(){
 const panel=s.panel;
 if(!panel)return;
 s.panel='';refresh();
 const triggers=root.querySelectorAll('[data-do="'+panel+'"]');
 (triggers[panelTrigger]||triggers[0])?.focus({preventScroll:true})
}
root.addEventListener('cancel',e=>{
 if(e.target.matches('.fm-dialog')){e.preventDefault();closePanel()}
},true);
root.addEventListener('click',e=>{
 if(!e.target.matches('.fm-dialog'))return;
 const b=e.target.getBoundingClientRect();
 if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)closePanel()
});
const isNarrow=()=>root.clientWidth<=755;

/* CONNECTION */
/* INTERACTIONS */
startConnection();
})();
