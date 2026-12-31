/* Navigation, motion and keyboard helpers share one single event layer. */
const nav=q('.fm-links'),track=q('.fm-track'),tooltip=q('#fm-tooltip');
let hovering=null,keyboardTab=null;
function moveTrack(){
 const el=hovering||keyboardTab||nav.querySelector('[aria-pressed=true]');
 if(!el){track.classList.remove('live');return}
 const wrapper=nav.getBoundingClientRect(),button=el.getBoundingClientRect(),label=el.firstElementChild.getBoundingClientRect();
 const width=Math.min(button.width-10,Math.max(42,label.width));
 track.style.setProperty('--line-width',width+'px');
 track.style.setProperty('--line-offset',(button.x-wrapper.x+(button.width-width)/2)+'px');
 track.classList.add('live');
 requestAnimationFrame(()=>track.classList.add('ready'))
}
nav.addEventListener('pointerover',e=>{
 if(e.pointerType==='touch')return;
 const el=e.target.closest('button');if(el&&el!==hovering){hovering=el;moveTrack()}
});
nav.addEventListener('pointerleave',()=>{hovering=null;moveTrack()});
nav.addEventListener('pointercancel',()=>{hovering=null;moveTrack()});
nav.addEventListener('focusin',e=>{if(e.target.matches(':focus-visible')){keyboardTab=e.target.closest('button');moveTrack()}});
nav.addEventListener('focusout',()=>{keyboardTab=null;moveTrack()});
new ResizeObserver(()=>moveTrack()).observe(nav);
if(document.fonts?.ready)document.fonts.ready.then(moveTrack);
function hideTip(){tooltip.hidden=true}
function showTip(target){
 const tip=target?.closest?.('[data-tip]');if(!tip||q('dialog[open]'))return;
 tooltip.textContent=tip.dataset.tip;tooltip.hidden=false;
 const b=tip.getBoundingClientRect(),r=tooltip.getBoundingClientRect();
 const x=Math.max(6,Math.min(innerWidth-r.width-6,b.x+(b.width-r.width)/2));
 tooltip.style.left=x+'px';
 tooltip.style.top=Math.max(6,Math.min(innerHeight-r.height-6,b.top>r.height+12?b.top-r.height-9:b.bottom+8))+'px'
}
root.addEventListener('pointerover',e=>{if(e.pointerType==='mouse')showTip(e.target)});
root.addEventListener('pointerout',e=>{if(e.target.closest('[data-tip]'))hideTip()});
root.addEventListener('focusin',e=>{if(e.target.matches(':focus-visible'))showTip(e.target)});
root.addEventListener('focusout',hideTip);
window.addEventListener('scroll',hideTip,{passive:true,capture:true});
window.addEventListener('resize',()=>{
 hideTip();
 if(isNarrow()&&q('.fm-dialog[open]')){
  s.detail=true;q('.fm-grid')?.classList.add('show-detail')
 }
},{passive:true});
document.addEventListener('keydown',e=>{
 if(e.isComposing||e.metaKey||e.altKey||e.ctrlKey)return;
 if(q('dialog[open]'))return;
 if(e.key==='Escape'){
  hideTip();q('#fm-flash').hidden=true;
  if(e.target.closest('input,select'))return;
  if(s.view==='catalog'&&s.detail&&isNarrow()){s.detail=false;refresh();q('[data-pick="'+byKey.get(s.selected)?.row+'"]')?.focus()}
 }else if(e.key==='/'&&!e.target.closest('input,textarea,select,[contenteditable]')){
  const bar=q('.fm-search input');if(bar?.offsetWidth){e.preventDefault();bar.focus();bar.select()}
 }
});
