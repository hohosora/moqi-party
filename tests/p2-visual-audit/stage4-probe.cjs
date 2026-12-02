'use strict';
async function probe(page){
 return page.evaluate(()=>{
  const visible=e=>e&&e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true,contentVisibilityAuto:true})&&!e.closest('details:not([open])');
  const rect=e=>{if(!visible(e))return null;const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,w:r.width,h:r.height}};
  const main=document.querySelector('main.container'),q=document.querySelector('.voting-question'),vote=document.querySelector('.vote-area,.submitted'),rank=document.querySelector('.rank-list'),rankBox=rect(rank);
  const rows=[...document.querySelectorAll('.rank-list .rank-item')].filter(visible).map(e=>({index:e.querySelector('.rank-index')?.textContent,name:e.querySelector('.rank-name')?.textContent,score:e.querySelector('.rank-points')?.textContent,rect:rect(e),scoreRect:rect(e.querySelector('.rank-points'))}));
  const fullyVisible=rows.filter(({rect:r,scoreRect:s})=>r&&s&&rankBox&&r.left>=Math.max(0,rankBox.left)-1&&r.right<=Math.min(innerWidth,rankBox.right)+1&&r.top>=Math.max(0,rankBox.top)-1&&r.bottom<=Math.min(innerHeight,rankBox.bottom)+1&&s.right<=innerWidth+1).length;
  return {screen:document.documentElement.dataset.gameScreen,main:rect(main),mainDisplay:getComputedStyle(main).display,question:rect(q),timer:rect(document.querySelector('#timer')),sync:rect(document.querySelector('.vote-sync-indicator')),vote:rect(vote),submit:rect(document.querySelector('.sticky-submit')),guide:!!document.querySelector('.tutorial-guide,.tutorial-tools'),rank:rankBox,rankDisplay:rank?getComputedStyle(rank).display:null,rankColumns:rank?getComputedStyle(rank).gridTemplateColumns:null,listScroll:rank?.scrollTop??null,scrollY,rows,fullyVisible,inputs:[...document.querySelectorAll('.bank-answer-grid input')].filter(visible).map(e=>({id:e.id,rect:rect(e)})),bankTabs:[...document.querySelectorAll('.bank-tab')].map(e=>e.textContent)};
 });
}
module.exports={probe};
