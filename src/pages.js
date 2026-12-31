// A price is always attached to the actual source row, including when the
// tab shows all brands or a standalone offer not associated with a series.
function seriesPicker(){
 return '<label class="fm-dropdown fm-series-select">'+icon('layers').replace('fm-ico','fm-ico fm-prefix')+
  '<select data-series aria-label="报价系列"><option value="">全部系列</option>'+
  items.map(m=>option(m.row,m.brand+' · '+m.name,m.id===s.priceKey?m.row:'')).join('')+
  '</select>'+icon('down')+'</label>'
}
function palette(m,v){
 const cs=choices(m),token=look(s.priceQuery);
 const ct=cs.filter(c=>token&&look([c.color,c.code].join(' ')).includes(token)),all=ct.length?ct:cs;
 const swatches=all.length>18&&!s.paletteOpen?all.slice(0,12):all.slice();
 if(v&&!swatches.includes(v))swatches.unshift(v);
 const btn=c=>'<button data-filter-color="'+c.row+'" aria-pressed="'+(s.priceColor===c.sk)+'">'+
  dot(c.hex)+esc(c.color||'未标色')+(c.code?'<small>'+esc(c.code)+'</small>':'')+'</button>';
 return '<div class="fm-palette"><button data-filter-color="0" aria-pressed="'+!s.priceColor+'">全部颜色</button>'+
  swatches.map(btn).join('')+(all.length>18?'<button class="fm-link" data-do="toggle-palette" aria-expanded="'+s.paletteOpen+'">'+
  (s.paletteOpen?'收起色卡':'展开全部 '+all.length+' 色')+icon(s.paletteOpen?'up':'down')+'</button>':'')+'</div>'
}
function quoteRow(o){
 const m=byKey.get(o.id),label=tag(o),selected=m&&chosen(m)?.row===o.row;
 const flags=label&&!['历史价','渠道参考'].includes(label)?' · '+label:'';
 const details=esc(o.details||'条件未记录');
 const matched=!!m;
 return '<tr'+(selected?' class="fm-active-price"':'')+'>'+
  '<td class="fm-offer-series">'+(matched?'<button class="fm-matname" data-showquote="'+o.row+'">'+esc(o.name)+'</button>':'<b>'+esc(o.name)+'</b>')+
  '<small>'+esc(o.brand)+'</small></td>'+
  '<td class="fm-offer-color"><div class="fm-rowcolor">'+dot(o.hex)+esc(o.color||'未标色')+'</div><small>'+
  esc([o.code||o.variant?.code,o.pack,grams(o.w)].filter(Boolean).join(' · '))+'</small></td>'+
  '<td class="fm-offer-buy"><span class="fm-price">'+money(o.p)+'</span><small class="'+(label?'fm-tag':'')+'">'+esc(o.channel+flags)+'</small></td>'+
  '<td class="fm-offer-unit">'+(per(o)===null?'克价待核':'¥'+unit(per(o)))+'<small>元 / 克</small></td>'+
  '<td class="fm-offer-again"><span class="fm-num">'+money(Quotes.repeat(o))+'</span><small>复购</small></td>'+
  '<td class="fm-offer-note"><span>'+details+'</span><small>'+esc(shortDate(o))+
  (num(o.was)&&num(o.p)&&Math.abs(o.p-o.was)>.001?' · 上次 '+money(o.was):'')+' · 原表 '+o.row+' 行</small></td>'+
  '<td class="fm-offer-use"><div class="fm-line">'+at(o.link,'商品')+
  (matched?'<button class="fm-action" data-showquote="'+o.row+'" aria-pressed="'+!!selected+'">'+(selected?'已选':'选用')+'</button>'+checkBox(m,o,true):'')+'</div></td></tr>'
}
function pricePage(){
 const m=byKey.get(s.priceKey),v=m?.colors.find(a=>a.sk===s.priceColor);
 const scope=s.priceScope==='single'?unassigned:m?m.offers:allOffers;
 const rows=ordered(scope.filter(o=>(!s.priceColor||o.sk===s.priceColor)&&(!s.channel||o.kind===s.channel)&&(!s.pack||o.pack===s.pack)&&
  (!s.priceQuery||s.priceQuery.split(/\s+/).every(p=>look([o.brand,o.name,o.color,o.code,o.variant?.color,o.variant?.code,o.channel,o.pack].join(' ')).includes(look(p))))),s.priceSort,s.priceDesc);
 const sz=8;s.pricePage=Math.max(0,Math.min(Math.ceil(rows.length/sz)-1,s.pricePage));
 const head='<div class="fm-subhead"><div class="fm-heading">'+
  (m?'<button class="fm-x" data-jump="'+m.row+'" aria-label="返回系列详情">'+icon('back')+'</button>':'')+
  '<h2>分色报价</h2><small>'+rows.length+' 条</small></div>'+seriesPicker()+'</div>';
 const current=m?(v||chosen(m)):null;
 const summary=m?'<div class="fm-offer-summary">'+miniReel(m,current?.hex)+'<div><h3>'+esc(m.brand+' · '+m.name)+'</h3>'+
  '<small>'+esc(v?[v.color,v.code].filter(Boolean).join(' · '):'全部颜色')+'</small></div><div class="fm-line">'+
  (v?at(v.link,'选色页'):'')+'<button class="fm-action" data-do="allprices">全部报价</button></div></div>':
  '<div class="fm-tabs"><button aria-pressed="'+!s.priceScope+'" data-do="allprices">全部 '+allOffers.length+'</button>'+
  '<button aria-pressed="'+(s.priceScope==='single')+'" data-do="standalone">独立报价 '+unassigned.length+'</button></div>';
 const tools='<div class="fm-tools fm-quotebar">'+search(m?'搜索色名、色号或渠道':'搜索品牌、系列、色号或渠道','priceQuery')+
  select('pack','全部盘型',unique(scope.map(o=>o.pack).filter(Boolean)))+select('channel','全部来源',['实选','渠道参考','历史'])+
  '<button data-do="priceclear" aria-label="重置报价筛选" class="fm-clear" data-tip="清除报价筛选">'+icon('reset')+'</button></div>';
 const msg=s.priceScope?'套装或未关联系列的商品只保留原报价。':'规格价包含已记录的首单减免。复购不自动沿用优惠价。';
 const body=rows.length?'<table class="fm-table fm-offers" aria-label="规格报价"><thead><tr>'+
  '<th>品牌 / 系列</th><th>颜色 / 盘型</th><th>'+sorting('p','规格价',true)+'</th><th>'+sorting('unit','元/克',true)+'</th>'+
  '<th>复购价</th><th>条件与核价日期</th><th>商品与规格</th></tr></thead><tbody>'+
  rows.slice(sz*s.pricePage,sz*(s.pricePage+1)).map(quoteRow).join('')+'</tbody></table>':
  '<div class="fm-empty"><strong>'+(v?'该颜色没有对应的报价记录':'没有匹配的报价')+'</strong>'+
  (v?'仅保留色名和来源，不沿用其他颜色的价格。':'请尝试其他关键词、盘型或来源。')+'<button class="fm-action" data-do="priceclear">清除筛选</button></div>';
 return '<div class="fm-page fm-quote-page">'+head+'<section class="fm-panel fm-price-panel">'+summary+tools+
  (m&&m.colors.length?palette(m,v):'')+'<div class="fm-info">'+msg+'</div>'+body+
  '<div class="fm-footer"><span>规格报价 · '+rows.filter(o=>per(o)!==null).length+' 条可计算克价</span>'+pager(s.pricePage,sz,rows.length,'pricePage')+'</div></section></div>'
}

// The bar compares unrounded first-purchase costs for the same slice. A
// missing net weight never behaves like a zero price.
function syncBars(){
 const bars=[...space.querySelectorAll('[data-cost-bar]')];
 if(!bars.length)return;
 const amount=total();
 const values=bars.map(el=>per(byQuote.get(+el.dataset.costBar)));
 const known=values.filter(num),max=Math.max(0,...known);
 bars.forEach((bar,i)=>{
  bar.hidden=!amount||!max||known.length<2||!num(values[i]);
  bar.firstElementChild.style.width=bar.hidden?'0':(100*values[i]/max)+'%'
 })
}
function comparePage(){
 const ms=s.compare.map(k=>byKey.get(k.id));
 const offers=s.compare.map(k=>byQuote.get(k.row));
 const header='<div class="fm-subhead"><div class="fm-heading"><h2>规格对比</h2><small>已选 '+ms.length+' / 3</small></div>'+
  '<div class="fm-line">'+(ms.length?'<button class="fm-link" data-do="emptycompare">清空</button>':'')+
  '<button class="fm-action" data-view="catalog">'+icon('back')+'返回选材</button></div></div>';
 if(!ms.length)return '<div class="fm-page">'+header+'<section class="fm-panel fm-empty">'+icon('compare')+'<strong>先选择想对比的耗材</strong>'+
  '在清单点加号，或选好颜色、盘型和净重再加入对比。同一系列可选多种规格。'+
  (items.length>1?'<button class="fm-action fm-primary" data-do="example">对比前两个系列</button>':'<button class="fm-action fm-primary" data-view="catalog">挑选耗材</button>')+'</section></div>';
 const differences=unique(offers.filter(Boolean).map(o=>[o.pack,o.w,o.kind,tag(o)].join('|'))).length>1;
 const warning=differences?'<div class="fm-info">'+icon('info')+'盘型、净重或优惠条件有差异，请核对后再比较费用。</div>':'';
 const cap=ms.map((m,i)=>{
  const o=offers[i];
  return '<div class="fm-c-head" style="'+pigmentStyle(o?.hex)+'">'+
   '<button class="fm-x" aria-label="移除 '+esc(m.name)+' 第 '+(i+1)+' 项" data-index="'+i+'" data-remove="'+m.row+'">'+icon('close')+'</button>'+
   miniReel(m,o?.hex)+'<div><small>'+esc(m.brand)+'</small><h3>'+esc(m.name)+'</h3>'+
   (o?'<button class="fm-link" data-showquote="'+o.row+'">查看规格'+icon('arrow')+'</button>':'<button class="fm-link" data-open="'+m.row+'">重选规格</button>')+'</div></div>'
 }).join('');
 const line=(name,fn,cls='')=>'<div class="fm-rubric">'+name+'</div>'+ms.map((m,i)=>'<div class="fm-c-data '+cls+'">'+fn(m,offers[i],i)+'</div>').join('');
 const groups=labels.map((n,j)=>line(n,m=>'<span class="'+badge(m.equip[j])+'">'+esc(m.equip[j])+'</span>')).join('');
 const plates=boards.map((name,j)=>line(name,m=>'<span class="'+badge(m.plates[j])+'">'+esc(m.plates[j])+'</span>')).join('');
 return '<div class="fm-page fm-compare-page">'+header+'<section class="fm-panel fm-c-tools">'+calcBox(null)+warning+'</section>'+
  '<div class="fm-panel fm-compare" style="--cnt:'+ms.length+'"><div class="fm-rubric fm-c-title">已锁定规格</div>'+cap+
  line('颜色与盘型',(m,o,i)=>o?'<div class="fm-rowcolor">'+dot(o.hex)+esc(specName(o))+'</div>':'<b>待核价</b><small>'+esc(s.compare[i].label)+'</small>')+
  line('首购材料费',(m,o)=>o?'<strong class="fm-costnum" data-cost="'+o.row+'">'+cost(o)+'</strong>'+
   '<span class="fm-bars" aria-hidden="true" data-cost-bar="'+o.row+'"><i></i></span>':'暂停计价','fm-cost-row')+
  line('复购材料费',(m,o)=>o?'<strong class="fm-costnum" data-repeat="'+o.row+'">'+cost(o,true)+'</strong>':'暂停计价')+
  line('首购 / 复购',(m,o)=>o?'<b class="fm-num">'+money(o.p)+' / <wbr><span data-repeat-price="'+o.row+'">'+money(repeatPrice(o))+'</span></b><small>'+
   (per(o)!==null?unit(per(o))+' 元/g':'暂无可计算的克价')+'</small>':'待核价')+
  line('来源与条件',(m,o)=>o?'<span>'+esc([o.channel,tag(o)].filter(Boolean).join(' · '))+'</span><small>'+esc(shortDate(o))+'</small>'+
   '<small>'+esc(o.details)+'</small>'+at(o.link,'商品'):'—')+
  line('试算明细',(m,o)=>o?priceBox(o,true):'暂停计价','fm-per-offer')+
  line('喷嘴 / 热床',m=>temp(m.nozzle)+'<small>'+temp(m.bed)+'</small>')+
  line('吸湿评分',m=>'<b>'+esc(m.wet??'待核')+' / 100</b><small>'+esc(m.wetNote)+'</small>')+
  groups+plates+line('使用条件',m=>esc(m.desc)+'<small>'+esc(m.tip)+'</small><small>'+esc(m.pnote)+'</small>'+at(m.tech,'技术资料'))+
  '</div><div class="fm-compare-foot"><span>同系列可对比不同盘型、颜色和重量。</span><button class="fm-link" data-view="catalog">继续选材'+icon('arrow')+'</button></div></div>'
}
