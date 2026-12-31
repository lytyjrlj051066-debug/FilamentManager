// Repeatedly switch the workbook and reload a single, isolated tab.
// Verify the actual workbook and a fully decoded surface on every iteration.
'use strict';
const assert=require('node:assert/strict');
module.exports=async({page,cash,publish,sample,installCase})=>{
 const count=Number(process.env.QA_RELOADS);
 assert(Number.isInteger(count)&&count>=1&&count<=1000);
 const failures=[],times=[];
 const record=request=>{
  if(request.resourceType()==='document')failures.push(request.failure()?.errorText||'unknown')
 };
 page.on('requestfailed',record);
 try{
  for(let i=0;i<count;i++){
   const changed=(count-i)%2===0;
   if(changed)installCase('changed');else publish(sample);
   const start=Date.now();
   const response=await page.reload({waitUntil:'domcontentloaded'});
   assert(response?.ok());assert.equal(response.headers()['content-encoding'],'gzip');
   await cash(changed?52:48);
   await page.waitForFunction(()=>document.querySelector('#fm-studio')?.style.getPropertyValue('--fm-surface'));
   assert.equal(await page.locator('.fm-hero-reel .fm-spool').count(),1);
   times.push(Date.now()-start)
  }
  assert.deepEqual(failures,[]);
  times.sort((a,b)=>a-b);
  console.log('PASS '+count+' single-tab reloads with decoded images and alternate prices, median '+times[Math.floor(count/2)]+' ms, max '+times.at(-1)+' ms')
 }finally{
  page.off('requestfailed',record);
  if(failures.length)console.error('Incomplete page loads',failures)
 }
};
