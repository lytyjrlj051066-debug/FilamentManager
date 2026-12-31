// UI regression tests. The portable launcher is isolated by integration.cjs.
'use strict';
const assert=require('node:assert/strict');
module.exports=async({page,$,cash,click,text,wait,shot,wide})=>{
 const resize=async (width,height=820)=>{
  await page.setViewportSize({width,height});
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))));
  assert.equal(await wide(),0,'Horizontal overflow at '+width);
 };
 const esc=()=>page.keyboard.press('Escape');
 const focus=sel=>page.evaluate(s=>document.activeElement?.matches(s),sel);
 const reload=async()=>{await page.reload({waitUntil:'domcontentloaded'});await cash(48)};
 await resize(1440,900);await reload();
 for(const width of [1920,1440,1366,1171,1170,1024,971,970,920,861,860,800,756]){
  await resize(width,width<=1366?768:950);
  const left=await $('.fm-list').boundingBox(),right=await $('.fm-detail').boundingBox();
  assert(left&&right&&left.x+left.width<=right.x,'Expected columns at '+width);
  const cost=await $('[data-quick-cost]').boundingBox();
  assert(cost&&cost.y+cost.height<=await page.evaluate(()=>innerHeight),'Cost below fold at '+width);
  assert.equal(await $('.fm-list tbody tr').count(),6);
 }
 await resize(1440,900);
 await page.waitForFunction(()=>document.querySelector('#fm-studio').style.getPropertyValue('--fm-surface'));
 const loaded=await $('.fm-hero-reel .fm-spool').evaluate(async el=>{
  const image=async url=>{
   const src=url.slice(5,-2);
   if(!src.startsWith('data:image/png;base64,'))return false;
   const img=new Image();img.src=src;await img.decode();
   return img.width===480&&img.height===536
  };
  return (await image(getComputedStyle(el,'::before').maskImage))&&(await image(getComputedStyle(el,'::after').backgroundImage))
 });
 assert(loaded,'Expected embedded spool mask and surface');
 for(const size of [9,15,30,6]){
  await $('[data-page-size]').selectOption(String(size));
  assert.equal(await $('.fm-list tbody tr').count(),Math.min(size,12));
  assert.equal(await wide(),0)
 }
 await click('[data-move="1"]');await wait('.fm-pagination','2 / 2');
 await click('[data-move="-1"]');await wait('.fm-pagination','1 / 2');
 await click('[data-pick="6"]');await cash(48);
 await page.keyboard.press('/');assert(await focus('[data-name=query]'));
 await $('[data-name=query]').fill('SC01');
 await $('[data-field=machine]').selectOption('P2S');
 await click('[data-current]');await click('[data-jump]');
 assert.equal(await $('[data-name=query]').inputValue(),'SC01');
 assert.equal(await $('[data-field=machine]').inputValue(),'P2S');
 await click('[data-do=clear]');await cash(48);
 console.log('PASS dual columns, 13 desktop widths, embedded assets, pagination, shortcut and retained filters');
 const action='.fm-actions [data-do=info]';
 await page.emulateMedia({reducedMotion:'no-preference'});
 await $(action).hover();
 await page.waitForFunction(s=>getComputedStyle(document.querySelector(s)).transform!=='none',action);
 await page.emulateMedia({reducedMotion:'reduce'});
 await $(action).hover();assert.equal(await $(action).evaluate(el=>getComputedStyle(el).transform),'none');
 await page.emulateMedia({reducedMotion:'no-preference'});
 await click(action);assert(await $('dialog[open]').isVisible());await esc();
 await $('dialog').waitFor({state:'detached'});assert(await focus(action));
 await click('[data-do=terms]');await $('.fm-price-facts').waitFor();await esc();
 await click('[data-do=cost]');await resize(390);assert(await $('dialog[open]').isVisible());
 await $('#fm-grams').fill('250');await esc();
 assert(await $('[data-do=back]').isVisible());await wait('[data-quick-cost]','¥12.00');
 await click('[data-do=back]');assert(await $('.fm-list').isVisible());
 await resize(1440);await click('[data-current]');
 for(const row of [6,7])await click('[data-addquote="'+row+'"]');
 await wait('#fm-count','2');
 assert((await $('#fm-count').boundingBox()).width>=17);
 await click('.fm-links [data-view=compare]');
 await wait('[data-cost="6"]','¥12.00');await wait('[data-cost="7"]','¥14.50');
 const ratios=await $('[data-cost-bar] i').evaluateAll(els=>els.map(el=>parseFloat(el.style.width)));
 assert.equal(ratios.length,2);assert(Math.abs(ratios[0]-100*48/58)<.01&&ratios[1]===100);
 await $('[data-trial="7"]').fill('64');await wait('[data-repeat-price="7"]','¥64.00');
 await wait('[data-repeat="7"]','¥16.00');
 await $('#fm-grams').fill('');assert.equal(await $('[data-cost-bar]:visible').count(),0);
 await $('#fm-grams').fill('200');await wait('[data-cost="7"]','¥11.60');
 await wait('[data-cost="6"]','¥9.60');await wait('[data-repeat="7"]','¥12.80');
 console.log('PASS hover, reduced motion, dialog focus, price-list compare, bars and live costs');
 for(const w of [755,600,530,529,414,390,385,360,320])await resize(w);
 await click('[data-index="1"]');await wait('#fm-count','1');
 await click('[data-do=emptycompare]');assert(await $('#fm-count').isHidden());
 await click('.fm-links [data-view=prices]');
 for(const w of [320,390,755,756,920,1060,1440])await resize(w);
 await click('[data-view=sync]');
 for(const w of [755,390,320])await resize(w);
 await click('.fm-links [data-view=catalog]');
 for(const w of [320,360,390,529,755]){
  await resize(w);assert(await $('.fm-list').isVisible());
  await click('[data-pick="6"]');assert(await $('.fm-detail').isVisible());
  assert.equal(await wide(),0);
  for(const button of ['[data-do=terms]',action,'[data-do=cost]']){
   await click(button);assert(await $('dialog[open]').isVisible());
   assert.equal(await wide(),0);
   assert(await $('.fm-dialog-body').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Panel overflow at '+w+' '+button);
   await esc()
  }
  await click('[data-do=back]');
 }
 await resize(1440,1000);await reload();
 console.log('PASS responsive list, detail, price, comparison, sync and dialog layouts down to 320px');
};
