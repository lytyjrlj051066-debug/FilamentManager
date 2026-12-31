// Estimates live in this window only. They are never written back to the workbook.
const total=()=>Quotes.total(s.mode,s.amounts);
const trial=o=>s.trials.get(Quotes.evidence(o));
function repeatPrice(o){
 const override=trial(o);
 return override===undefined||override===''?Quotes.repeat(o):num(override)&&override>=0&&override<=999999?override:null
}
function cost(o,repeat=false,amount=total()){
 const price=o&&(repeat?repeatPrice(o):o.p);
 if(!num(price))return '待核价';
 if(!o.w)return '净重待核';
 return num(amount)&&amount>=0?money(price*amount/o.w):'—'
}
const gramsText=()=>total()===null?'—':total()+' g';
const partNames={model:'模型',support:'支撑',flush:'冲刷'};
function priceNote(o){
 const initial=Quotes.repeat(o),manual=trial(o);
 const note=num(manual)&&manual>=0&&manual<=999999?'复购按手填 '+money(manual)+' 试算。':num(initial)?(num(o.repeat)?'复购采用表内复购价。':'复购按常规规格价计算。'):'复购价待核，可填整卷或整包的常规成交价。';
 const flag=Quotes.first(o)?'首单优惠已含在规格价中。':Quotes.promotion(o)?'按所选条件估算首购。':'';
 return flag+note+' 试算仅本窗口有效。'
}
function priceBox(o,comparison=false){
 const initial=Quotes.repeat(o),manual=trial(o);
 const cash=mode=>'<div><span>'+mode+'</span><strong '+(mode==='首购材料费'?'data-cost':'data-repeat')+'="'+o.row+'">'+cost(o,mode==='复购材料费')+'</strong></div>';
 const input='<label class="fm-trial">复购试算（元 / 份）<input type="number" min="0" max="999999" step="any" data-trial="'+o.row+'" placeholder="'+(num(initial)?initial:'待核')+'" aria-label="复购试算 '+esc(o.color||o.name)+'" value="'+esc(manual??'')+'"></label>';
 const parts=s.mode==='parts'?'<div class="fm-parts-fee">'+Object.entries(partNames).map(([k,v])=>'<span>'+v+' <b data-component="'+k+'" data-for="'+o.row+'">'+breakdown(o,k)+'</b></span>').join('')+'</div>':'';
 return (comparison?'':'<div class="fm-estimate">'+cash('首购材料费')+cash('复购材料费')+'</div>')+parts+input+
  '<small class="fm-cost-note"><span data-trial-note="'+o.row+'">'+esc(priceNote(o))+'</span><span data-trial-error="'+o.row+'" hidden> 限 0 至 999999 元。</span></small>'
}
function breakdown(o,key){
 const g=s.amounts[key];if(g===''||total()===null)return '—';
 return cost(o,false,g)+' / '+cost(o,true,g)
}
function calcBox(o){
 const parts=s.mode==='parts';
 const button=(k,t)=>'<button data-mode="'+k+'" aria-pressed="'+(s.mode===k)+'">'+t+'</button>';
 const input=(k,t)=>'<label>'+t+'（g）<input aria-label="'+t+'克数" aria-describedby="fm-grams-msg" id="fm-'+k+'" data-amount="'+k+'" type="number" min="0" step="any" max="999999" value="'+esc(s.amounts[k]??'')+'"></label>';
 return '<div class="fm-calc"><div class="fm-between"><div class="fm-tabs" aria-label="用料输入方式">'+button('total','切片总用料')+button('parts','分项用料')+'</div><b>合计 <span data-total>'+gramsText()+'</span></b></div>'+
  '<div class="fm-amounts">'+(parts?Object.entries(partNames).map(([k,t])=>input(k,t)).join(''):input('grams','切片总用料'))+'</div>'+
  '<small>'+(parts?'只合计本页三项，空白按 0 克处理。分项材料费按首购 / 复购显示。':'已含支撑和冲刷，分项用料不再叠加。')+'</small>'+
  '<span class="fm-err" id="fm-grams-msg" '+(amountError()?'':'hidden')+'>请填写非负克数，合计不超过 999999 克。</span>'+(o?priceBox(o):'')+'</div>'
}
function amountError(){
 const keys=s.mode==='parts'?Object.keys(partNames):['grams'];
 return total()===null&&keys.some(k=>s.amounts[k]!=='')
}
function updateCosts(el){
 const v=el.validity.badInput?null:el.value===''?'':el.valueAsNumber;
 const invalid=!el.validity.valid;
 el.setAttribute('aria-invalid',String(invalid));
 if(el.dataset.amount)s.amounts[el.dataset.amount]=v;
 else{
  const o=byQuote.get(+el.dataset.trial);
  if(!o)return;
  s.trials.set(Quotes.evidence(o),v);
  q('[data-trial-note="'+o.row+'"]').textContent=priceNote(o);
  q('[data-trial-error="'+o.row+'"]').hidden=!invalid
 }
 space.querySelectorAll('#fm-grams-msg,#fm-fast-msg').forEach(msg=>msg.hidden=!amountError());
 space.querySelectorAll('[data-quick-cost]').forEach(k=>k.textContent=cost(byQuote.get(+k.dataset.quickCost)));
 syncBars();
 space.querySelectorAll('[data-repeat-price]').forEach(k=>k.textContent=money(repeatPrice(byQuote.get(+k.dataset.repeatPrice))));
 space.querySelectorAll('[data-total]').forEach(k=>k.textContent=gramsText());
 space.querySelectorAll('[data-cost]').forEach(k=>k.textContent=cost(byQuote.get(+k.dataset.cost)));
 space.querySelectorAll('[data-repeat]').forEach(k=>k.textContent=cost(byQuote.get(+k.dataset.repeat),true));
 space.querySelectorAll('[data-component]').forEach(k=>k.textContent=breakdown(byQuote.get(+k.dataset.for),k.dataset.component))
}
