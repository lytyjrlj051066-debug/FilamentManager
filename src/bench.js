// The catalogue and comparison use the same local render. Only validated
// spreadsheet pigments enter CSS. Unspecified colors stay visibly unassigned.
function pigmentStyle(value){
 const hues=pigments(value);
 return '--reel:'+(hues.length>1?'linear-gradient(110deg,'+hues.join(',')+')':
  hues[0]||'repeating-linear-gradient(122deg,#cbc8c4 0 4px,#eae8e6 4px 8px)')+
  ';--tint:'+(hues[0]||'#ac9789')
}
function reel(value,bottle=false){
 const style=' style="'+pigmentStyle(value)+'" aria-hidden="true"';
 if(bottle)return '<span class="fm-bottle"'+style+'><i></i><b>UV</b></span>';
 return '<span class="fm-spool"'+style+'></span>'
}
const isResin=m=>/树脂/.test(m.name+m.type);
function colorOf(m,o){
 if(o)return o;
 const pending=m.id===s.selected?pendingFor(m):s.pending[m.id]||searchHit(m)?.shade;
 return m.colors.find(c=>c.sk===pending?.sk)||null
}
const miniReel=(m,value)=>'<span class="fm-thumbnail">'+reel(value,isResin(m))+'</span>';
const priceBadge=o=>tag(o)?'<small class="fm-tag">'+esc(tag(o))+'</small>':'';
function comparisonLabel(m,o){
 return [m.brand,m.name,o?.color,o?.pack,o?grams(o.w):'暂无报价'].filter(Boolean).join(' ')
}
function checkBox(m,o,fromPrices=false){
 const selected=isCompared(m,o);
 const attr=fromPrices?'data-addquote="'+o.row+'"':'data-compare="'+m.row+'"';
 return '<label class="fm-chk" data-tip="'+esc(selected?'从对比移除':s.compare.length===3?'已选满，请先移除一项':'加入规格对比')+'">'+
  '<input type="checkbox" '+attr+' aria-label="对比 '+esc(comparisonLabel(m,o))+'" '+(selected?'checked':'')+(!selected&&s.compare.length>=3?' disabled':'')+'>'+
  '<span>'+icon(selected?'tick':'plus')+'</span></label>'
}
function rowItem(m){
 const o=chosen(m),v=colorOf(m,o),active=m.id===s.selected;
 const byline=[m.brand,o?.pack,o?.w?grams(o.w):null].filter(Boolean).join(' · ');
 return '<tr data-row="'+m.row+'" class="'+(active?'picked':'')+'"><td>'+
  '<button class="fm-matname" data-pick="'+m.row+'" aria-pressed="'+active+'" data-tip="'+esc([m.brand,m.name,v?.color,v?.code].filter(Boolean).join(' · '))+'">'+
  miniReel(m,v?.hex)+'<span class="fm-names"><b>'+esc(m.name)+'</b><small>'+esc(byline)+'</small></span></button></td>'+
  '<td><span class="fm-price">'+money(o?.p)+'</span>'+priceBadge(o)+'</td>'+
  '<td class="fm-unit">'+unit(per(o))+'</td><td class="fm-wet"><span class="fm-water'+(m.wet>50?' high':'')+'">'+
  (num(m.wet)?icon('drop')+m.wet:esc(none(m.wet)))+'</span></td><td>'+checkBox(m,o)+'</td></tr>'
}
function listRows(){
 const filtered=ordered(items.filter(matches),s.sort,s.desc),size=s.perPage;
 s.page=Math.min(Math.max(s.page,0),Math.max(0,Math.ceil(filtered.length/size)-1));
 const rows=filtered.slice(s.page*size,(s.page+1)*size);
 if(!rows.some(m=>m.id===s.selected)&&rows.length){s.selected=rows[0].id;s.sku=searchHit(rows[0])?0:s.choices[s.selected]||0}
 const hasFilter=s.query||s.machine||s.plate||s.feeder||s.brand||s.sort;
 const tools=search('搜索系列、色号或用途','query')+select('machine','全部打印机',labels.slice(2))+
  select('feeder','送料设备',labels.slice(0,2))+select('plate','全部打印板',boards)+
  '<button class="fm-clear" data-do="clear" aria-label="重置筛选与排序" data-tip="重置筛选与排序" '+(!hasFilter?'disabled':'')+'>'+icon('reset')+'</button>';
 const info=s.machine||s.feeder||s.plate?'<div class="fm-info fm-filter-note">仅列出'+
  [s.machine?'机型明确支持':'',s.feeder?'可自动送料':'',s.plate?'已知板面用法':''].filter(Boolean).join('、')+'的耗材。请核对具体使用条件。</div>':'';
 const brandlist=['',...brands].map(b=>'<button data-brand="'+esc(b)+'" aria-pressed="'+(s.brand===b)+'">'+esc(b||'全部')+'</button>').join('');
 let html='<div class="fm-tools fm-toolbar">'+tools+'</div>'+info+
  '<div class="fm-grid '+(s.detail&&rows.length?'show-detail':'')+'"><section class="fm-panel fm-list" aria-label="耗材清单">'+
  '<div class="fm-brands">'+brandlist+'</div>';
 if(rows.length){
  html+='<table class="fm-table fm-catalogue" aria-label="耗材系列与当前规格"><colgroup><col><col class="fm-price-col"><col class="fm-unit"><col class="fm-wet"><col class="fm-check-col"></colgroup>'+
   '<thead><tr><th>耗材系列</th><th>'+sorting('p','规格价')+'</th><th class="fm-unit">'+sorting('unit','元/克')+'</th>'+
   '<th class="fm-wet" data-tip="吸湿分越高越易吸湿，满分 100">'+sorting('wet','吸湿')+'</th><th>对比</th></tr></thead><tbody>'+
   rows.map(rowItem).join('')+'</tbody></table><div class="fm-footer"><span class="fm-total">共 '+filtered.length+' 个系列</span>'+
   '<label class="fm-size"><select data-page-size aria-label="每页系列数">'+[6,9,15,30].map(n=>option(n,n+' 条 / 页',size)).join('')+'</select>'+icon('down')+'</label>'+
   pager(s.page,size,filtered.length,'page')+'</div>';
 }else html+='<div class="fm-empty"><strong>没有符合全部条件的系列</strong>试着减少搜索词，或放宽送料和板面限制。<button class="fm-action" data-do="clear">清除筛选</button></div>';
 html+='</section><aside class="fm-panel fm-detail" aria-label="耗材详情">'+
  (rows.length?detail(byKey.get(s.selected)):'<div class="fm-empty">'+icon('layers')+'选中耗材后，在这里查看颜色、价格和设备要求。</div>')+'</aside></div>';
 return html
}

function packCard(m,o,variant,label){
 if(!variant)return '<div class="fm-unavailable"><b>'+esc(label)+'</b><small>暂无同重报价</small></div>';
 const active=Quotes.packKey(variant)===Quotes.packKey(o);
 const initial=active?o:Quotes.select(m.group.get(Quotes.spec(variant))).offer;
 const kg=grams(variant.w),unitCost=per(initial);
 return '<button data-quote="'+variant.row+'" data-pack-name="'+esc(label)+'" aria-pressed="'+active+'"'+
  (active?' aria-current="true"':'')+'><span class="fm-pack-label">'+esc(label)+'<small>'+esc(kg)+'</small></span>'+
  '<span class="fm-costline"><strong class="'+(active?'fm-cash':'fm-other')+'">'+(initial?money(initial.p):'需核价')+
  '</strong><small>'+(unitCost===null?'克价待核':unit(unitCost)+' 元/g')+'</small></span><i>'+(active?icon('tick'):'')+'</i></button>'
}
function quoteControls(m,o){
 const group=m.colorMap.get(o.sk)||[];
 const specs=Array.from(new Map(group.map(v=>[Quotes.packKey(v),v])).values());
 const packs=specs.filter(v=>v.w===o.w),weights=specs.filter(v=>v.pack===o.pack).sort((a,b)=>(a.w||Infinity)-(b.w||Infinity));
 const standard=['无盘','含盘'];
 const labels=unique([...(packs.some(v=>standard.includes(v.pack))?standard:[]),...packs.map(v=>v.pack)]);
 const h=labels.map(label=>packCard(m,o,packs.find(v=>v.pack===label),label||'盘型待核')).join('');
 const choices=weights.length>1?'<div class="fm-weight" role="group" aria-label="同盘型净重"><small>净重</small>'+
  weights.map(v=>'<button data-quote="'+v.row+'" aria-pressed="'+(v.w===o.w)+'">'+(v.w>0?esc(grams(v.w)):'待核')+'</button>').join('')+'</div>':'';
 return choices+'<div class="fm-pack" role="group" aria-label="按同颜色、同净重选择盘型">'+h+'</div>'
}
function gradeSummary(m){
 const chip=(text,ok)=>'<span class="'+(ok?'':'conditional')+'">'+(ok?icon('tick'):icon('info'))+esc(text)+'</span>';
 const device=labels.slice(0,2).map((name,i)=>chip(name,m.equip[i]==='自动送料')).join('');
 const plates=m.plates.filter(v=>['免胶','涂胶','固体胶','液体胶','贴PP胶带'].includes(v)).length;
 const machines=m.equip.slice(2).filter(v=>v==='支持').length;
 return '<button type="button" class="fm-fit" data-do="info" data-tip="勾号表示自动送料，其他条件请展开查看">'+device+
  '<span>'+(plates?plates+' 种打印板':'板面需核对')+'</span><small>'+(machines?machines+' 款机型':'机型需核对')+'</small></button>'
}
// Pick real, contrasting swatches from this series. The targets only affect
// ordering, never the workbook color, the selected SKU, or its price.
function quickColors(known,current){
 const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
 const distance=(a,b)=>a.reduce((sum,x,i)=>sum+(x-b[i])**2,0);
 const pool=known.map(c=>({c,rgb:rgb(c.hex)}));
 const chosen=['#d63026','#ffba1a','#2784bd','#f1ead8','#884db4','#111111'].map(target=>{
  const tone=rgb(target);
  const best=pool.reduce((a,b)=>distance(a.rgb,tone)<=distance(b.rgb,tone)?a:b);
  pool.splice(pool.indexOf(best),1);return best
 });
 if(current?.hex&&!chosen.some(x=>x.c===current)){
  const tone=rgb(current.hex);
  const nearest=chosen.reduce((a,b)=>distance(a.rgb,tone)<=distance(b.rgb,tone)?a:b);
  nearest.c=current
 }
 return chosen.map(x=>x.c)
}
function swatches(m,v){
 const all=choices(m),known=all.filter(x=>x.hex),others=all.filter(x=>!x.hex);
 const limit=known.length>=6?6:known.length?Math.min(known.length+1,4):2;
 const current=all.find(x=>x.sk===v?.sk);
 const subset=known.length>6?quickColors(known,current):[...known,...others].slice(0,Math.max(limit,known.length));
 if(current&&!subset.includes(current)){
  // A long text color must not be squeezed between a row of circular ones.
  if(!current.hex){subset.length=Math.min(subset.length,3);subset.unshift(current)}
  else{subset.pop();subset.unshift(current)}
 }
 const chip=c=>dot(c.hex,[c.color,c.code].filter(Boolean).join(' '),c.sk===v?.sk,'data-variant-row="'+c.row+'"');
 const more=all.length>subset.length?'<button data-do="colors" class="fm-more" aria-label="全部 '+all.length+' 种颜色" data-tip="查找全部 '+all.length+' 种颜色">+'+(all.length-subset.length)+'</button>':'';
 return '<div class="fm-color-row"><div class="fm-shades">'+(subset.length?subset.map(chip).join('')+more:'<small>未提供色卡</small>')+
  '</div><button class="fm-link" data-open="'+m.row+'" data-current>分色报价'+icon('arrow')+'</button></div>'
}
function quickCost(o){
 const parts=s.mode==='parts';
 const entry=parts?'<button data-do="cost" class="fm-link">分项合计 '+esc(gramsText())+'</button>':
  '<label>用料<span class="fm-weight-input"><input aria-label="用料克数" inputmode="decimal" type="number" min="0" max="999999" step="any" data-amount="grams" value="'+esc(s.amounts.grams??'')+'">g</span></label>';
 return '<div class="fm-quick-cost">'+entry+'<span>材料费 <strong class="fm-quick-result" aria-live="polite" data-quick-cost="'+o.row+'">'+cost(o)+'</strong></span>'+
  '<button type="button" data-do="cost" class="fm-link" data-tip="分项用料与复购试算">'+icon('calc')+'试算</button></div>'+
  '<span class="fm-err" id="fm-fast-msg" '+(amountError()?'':'hidden')+'>用料合计需在 0 至 999999 克之间。</span>'
}
function colorText(v){
 const code=v?.code||v?.variant?.code;
 return dot(v?.hex)+'<span>'+esc(v?.color||'颜色待核')+'</span>'+(code?'<small>'+esc(code)+'</small>':'')+
  (!v?.hex?'<small class="fm-color-unknown">未提供色值</small>':'')
}
function detail(m){
 const o=pick(m),issue=o?null:pendingFor(m),v=colorOf(m,o);
 const checked=isCompared(m,o);
 const fallback=v&&issue?.why==='missing'?v.link:!m.offers.length?m.product:'';
 const link=at(o?.link||fallback,o?.link?'查看商品':v?'查看选色页':'系列页面','fm-link fm-shop');
 const image='<div class="fm-hero-reel" title="线盘与瓶装仅作示意，色差以实物为准">'+reel(v?.hex,isResin(m))+'</div>';
 let html='<button class="fm-smallonly fm-back" data-do="back">'+icon('back')+'返回耗材清单</button>'+
  '<div class="fm-hero" style="'+pigmentStyle(v?.hex)+'"><div class="fm-hero-text fm-chunk"><div class="fm-brow"><b>'+esc(m.brand)+'</b>'+esc(m.type)+'</div>'+
  '<h2>'+esc(m.name)+'</h2><h3 class="fm-tone">'+colorText(v)+'</h3>'+(m.desc?'<p data-tip="'+esc(m.desc)+'">'+esc(m.desc)+'</p>':'')+'</div>'+image+'</div>';
 html+='<div class="fm-shelf">'+swatches(m,v);
 if(o){
  const resolved=Quotes.select(m.group.get(Quotes.spec(o)));
  const label=resolved.why?'手动选价':tag(o)||'';
  html+=quoteControls(m,o)+'<div class="fm-terms"><button data-do="terms" class="fm-link">'+(label?'<span class="fm-tag">'+esc(label)+'</span>':'')+
   '<span>'+esc([o.channel,shortDate(o)].filter(Boolean).join(' · '))+'</span>'+icon('arrow')+'</button>'+link+'</div>';
  if(!num(o.p)&&s.lastValid.has(o.signature))html+=quoteStatus(m,o);
  html+=quickCost(o);
 }else html+=quoteNotice(m,issue,v);
 html+=stats(m)+gradeSummary(m)+
  '<div class="fm-actions"><button type="button" class="fm-action" data-do="info">'+icon('nozzle')+'参数与适配</button>'+
  '<button class="fm-action fm-primary" data-do="add" aria-pressed="'+checked+'" '+(!checked&&s.compare.length===3?'disabled':'')+'>'+icon(checked?'tick':'plus')+(checked?'已加入对比':'加入对比')+'</button>'+
  (!o?link:'')+'</div></div>';
 return html+detailPanel(m,o,v)
}

function detailPanel(m,o,v){
 const panel=s.panel;
 if(!panel||(panel==='cost'||panel==='terms')&&!o)return '';
 let title='',body='',confirm='完成';
 const intro='<div class="fm-intro">'+miniReel(m,v?.hex)+'<div><b>'+esc(m.brand+' · '+m.name)+'</b><small>'+esc(o?specName(o):v?.color||m.type)+'</small></div></div>';
 if(panel==='cost'){
  title='用料与成本';body=intro+calcBox(o);confirm='使用这组用量'
 }else if(panel==='terms'){
  title='报价与条件';body=intro+
   '<div class="fm-price-facts">'+factRows([['来源',o.channel],['核价日期',shortDate(o)],['规格价格',money(o.p)],['每克价格',per(o)===null?'待核':unit(per(o))+' 元/g'],
   ['复购价格',money(Quotes.repeat(o))],['上次记录',num(o.was)?money(o.was):'无记录'],['原表位置','规格报价第 '+o.row+' 行']])+'</div>'+
   quoteStatus(m,o)+'<p>'+esc(priceNote(o))+'</p><div class="fm-resources">'+at(o.link,'查看商品')+at(m.tech,'技术资料')+'</div>'
 }else if(panel==='info'){
  title='打印参数与适配';body=intro+'<p>'+esc(m.desc||'暂无特点说明')+'</p>'+stats(m)+
   '<h3>送料与机型</h3><div class="fm-devices">'+specPairs(m)+'</div><h3>打印板</h3>'+usage(m)+
   '<div class="fm-read"><div><b>喷嘴要求</b>'+esc(m.tip||'待核')+'</div><div><b>吸湿评分</b>'+esc(m.wetNote||'分数越高越易吸湿，满分 100')+'</div>'+
   (m.extra?'<div><b>其他条件</b>'+esc(m.extra)+'</div>':'')+
   '<small>耗材总览第 '+m.row+' 行'+(o?' · 规格报价第 '+o.row+' 行':'')+'</small></div>'+
   '<div class="fm-resources">'+at(m.tech,'技术资料')+at(m.product,'系列页面')+'</div>'
 }else if(panel==='colors'){
  const sw=choices(m);
  title='全部颜色';confirm='返回详情';
  body='<div class="fm-picker-intro"><b>'+esc(m.name)+'</b><small data-shade-count>'+sw.length+' 色</small></div>'+
   '<label class="fm-search">'+icon('search')+'<input type="search" maxlength="150" data-shade-query aria-label="查找色号或色名" placeholder="查找色号或色名" autocomplete="off"></label>'+
   '<div class="fm-all-shades">'+sw.map(c=>'<button data-variant-row="'+c.row+'" aria-pressed="'+(c.sk===v?.sk)+'">'+
    (dot(c.hex)||'<i class="fm-chip-unknown" aria-hidden="true"></i>')+'<span>'+esc(c.color||'未命名')+
    '<small>'+esc([c.code,c.hex?'':'未提供色值'].filter(Boolean).join(' · '))+'</small></span>'+(c.sk===v?.sk?icon('tick'):'')+'</button>').join('')+'</div>'+
    '<p data-no-shade hidden>没有匹配的颜色，请换个色号或名称。</p><p>换色时保留所选盘型与净重。色样仅供辨识，以实物为准。</p>'
 }else return '';
 return '<dialog class="fm-dialog fm-'+panel+'-dialog" aria-labelledby="fm-panel-title"><div class="fm-dialog-head"><h2 id="fm-panel-title">'+title+'</h2>'+
  '<button class="fm-x" data-do="close-panel" aria-label="关闭对话框">'+icon('close')+'</button></div><div class="fm-dialog-body">'+body+
  '</div><div class="fm-dialog-foot"><button class="fm-action fm-primary" data-do="close-panel">'+confirm+'</button></div></dialog>'
}
function factRows(rows){
 return rows.map(([name,value])=>'<div><span>'+esc(name)+'</span><b>'+esc(value||'待核')+'</b></div>').join('')
}
function filterShades(el){
 const words=el.value.split(/\s+/).map(look).filter(Boolean);
 let count=0;
 for(const btn of space.querySelectorAll('.fm-all-shades button')){
  const k=look(btn.textContent);btn.hidden=!words.every(t=>k.includes(t));if(!btn.hidden)count++
 }
 q('[data-no-shade]').hidden=count!==0;
 q('[data-shade-count]').textContent=count+' 色'
}
