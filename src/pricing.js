// Quote resolution is deliberately independent of row order, sorting and display names.
const Quotes = (()=>{
 const finite=Number.isFinite;
 const rank=o=>({'实选':0,'渠道参考':1,'历史':2})[o.kind]??3;
 const packKey=o=>JSON.stringify([o.pack||null,o.w??null]);
 const lockable=o=>!!o?.pack&&o.w>0&&!/未明|待核|不明|未标|未确认|未知|不详|不确定|^[-/—]$/.test(o.pack);
 const spec=o=>JSON.stringify([o.id,o.sk,o.pack||null,o.w??null]);
 const signature=o=>JSON.stringify([spec(o),o.channel,o.productId,o.skuId]);
 const terms=o=>JSON.stringify([o.p,o.coupon||0,o.repeat,o.original,(o.details||'').trim()]);
 const evidence=o=>JSON.stringify([signature(o),o.date,terms(o),o.link]);
 function date(text){
  if(!/^\d{4}-\d\d-\d\d$/.test(text||''))return '';
  const t=new Date(text+'T00:00:00Z');
  if(!finite(t.valueOf())||t.toISOString().slice(0,10)!==text)return '';
  const n=new Date();
  const now=Date.UTC(n.getFullYear(),n.getMonth(),n.getDate());
  return +t<=now?text:''
 }
 const first=o=>o.coupon>0||/首购|首单|新客|新人/.test(o.details||'');
 const promotion=o=>first(o)||/优惠|满减|折扣|限时|活动|特价|券|补贴|会员|促销|秒杀|团购/.test(o.details||'')||
  (finite(o.original)&&o.p>0&&o.original>o.p);
 function uncertain(o){
  const d=o.details||'';
  if(/(?:优惠|首单|首购|折扣|券|活动|到手价|条件|减免).{0,8}(?:不明|未明|不详|待核|不确定|未确认|未知|待确认)|(?:未核|未知|不明).{0,6}(?:优惠|券|条件)|是否含|另领|未减|未计入/.test(d))return true;
  if(o.coupon>0&&finite(o.original)&&finite(o.p)&&o.original-o.p<o.coupon-.005)return true;
  if(!promotion(o)||o.coupon>0)return false;
  return !/已含|已减|券后|优惠后|已计入|实付|到手价|首单价|首购价|无优惠/.test(d)
 }
 function repeat(o){
  if(!o)return null;
  if(finite(o.repeat))return o.repeat;
  return promotion(o)?null:o.p
 }
 function select(rows){
  const list=rows||[];
  if(!list.length)return {offer:null,why:'missing',candidates:[]};
  // A caller may offer several weights. Never resolve those as interchangeable prices.
  if(list.some(o=>spec(o)!==spec(list[0])))return {offer:null,why:'spec',candidates:list};
  const priced=list.filter(o=>finite(o.p));
  const pool=priced.length?priced:list;
  const tier=pool.reduce((min,o)=>Math.min(min,rank(o)),Infinity);
  const top=pool.filter(o=>rank(o)===tier);
  const latest=top.reduce((a,o)=>date(o.date)>a?date(o.date):a,'');
  const candidates=top.filter(o=>date(o.date)===latest).sort((a,b)=>evidence(a).localeCompare(evidence(b),'zh-CN'));
  const why=new Set(candidates.map(terms)).size>1?'conflict':
   !latest?'date':candidates.some(uncertain)?'promotion':'';
  return {offer:why?null:candidates[0],why,candidates}
 }
 function restore(old,index){
  if(!old)return -1;
  const rows=index.get(signature(old))||[];
  if(rows.length===1)return rows[0].row;
  const exact=rows.filter(o=>evidence(o)===evidence(old));
  if(exact.length)return exact[0].row;
  const dated=rows.filter(o=>o.date===old.date);
  // With multiple same-day records, changing row order or prices cannot choose a winner.
  return dated.length===1?dated[0].row:-1
 }
 function total(mode,amounts){
  const keys=mode==='parts'?['model','support','flush']:['grams'];
  const values=keys.map(k=>amounts[k]);
  if(values.every(v=>v==='')||values.some(v=>v!==''&&(!finite(v)||v<0||v>999999)))return null;
  const grams=values.reduce((n,v)=>n+(v===''?0:v),0);
  return grams<=999999?+grams.toFixed(6):null
 }
 return {packKey,lockable,spec,signature,evidence,date,first,promotion,uncertain,repeat,select,restore,total}
})();
