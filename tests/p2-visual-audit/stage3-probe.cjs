'use strict';
async function probe(page){
 return page.evaluate(()=>{
  const rect=e=>{if(!e)return null;const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,w:r.width,h:r.height,docTop:r.top+scrollY,docBottom:r.bottom+scrollY}};
  const visible=e=>e&&e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true,contentVisibilityAuto:true})&&!e.closest('details:not([open])');
  const deck=document.querySelector('.retro-circuit-deck'),opt=document.querySelector('.vote-area.one-step .option'),timer=document.querySelector('#timer'),digits=timer?.querySelector('.timer-digits'),track=document.querySelector('.round-header + .progress'),fill=track?.firstElementChild;
  const describe=e=>e?{rect:rect(e),visible:visible(e),display:getComputedStyle(e).display,shadow:getComputedStyle(e).boxShadow,font:getComputedStyle(e).fontSize,scrollWidth:e.scrollWidth,clientWidth:e.clientWidth}:null;
  const rows=[...document.querySelectorAll('.rank-list .rank-item')].filter(visible).map(e=>({name:e.querySelector('.rank-name')?.textContent,index:e.querySelector('.rank-index')?.textContent,score:e.querySelector('.rank-points')?.textContent,scoreRect:rect(e.querySelector('.rank-points')),rowRect:rect(e)}));
  return {viewport:{width:innerWidth,height:innerHeight},scrollY,deck:describe(deck),option:describe(opt),timer:describe(timer),digits:describe(digits),track:track?{...describe(track),label:track.getAttribute('aria-label'),inlineWidth:fill?.style.width,fill:describe(fill),fillOpacity:fill?getComputedStyle(fill).opacity:null,fillFilter:fill?getComputedStyle(fill).filter:null}:null,rankRows:rows,controls:[...document.querySelectorAll('.topbar .brand-home,.vote-area.one-step .option,[data-action="edit-choice"]')].filter(visible).map(e=>({text:e.textContent,rect:rect(e)}))};
 });
}
module.exports={probe};
