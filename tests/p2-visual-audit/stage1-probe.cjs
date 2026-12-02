'use strict';
async function probe(page,scene){
 return page.evaluate(scene=>{
  const rect=e=>{const b=e.getBoundingClientRect();return {left:b.left,right:b.right,top:b.top,bottom:b.bottom,width:b.width,height:b.height}};
  const guide=document.querySelector('.tutorial-guide'),target=document.querySelector('.tutorial-focus'),main=document.querySelector('main.container'),sticky=document.querySelector('.sticky-submit'),panel=document.querySelector('.host-vote-tools');
  const sample=e=>{if(!e)return null;const r=rect(e),x=Math.max(0,r.left),y=Math.max(0,r.top),right=Math.min(innerWidth,r.right),bottom=Math.min(innerHeight,r.bottom);if(right<=x||bottom<=y)return {visible:false,hit:false};const hit=document.elementFromPoint((x+right)/2,(y+bottom)/2);return {visible:true,hit:!!hit&&e.contains(hit),hitClass:hit?.className||null}};
  const backdrop=main?getComputedStyle(main,'::after'):null;
  const elements=[...document.querySelectorAll('.voting-question,.question-text,.vote-area,.option-grid,.option,.option > span:last-child,.self-selection,.self-selection strong,.host-vote-tools,.host-vote-tools summary,.host-vote-tools .btn,.sticky-submit,.sticky-submit .btn,.theme-grid,.theme-choice,.lobby-code,.share-link')].filter(e=>e.getBoundingClientRect().width>0&&getComputedStyle(e).visibility!=='hidden');
  const overflow=elements.filter(e=>{const r=rect(e);return r.right>innerWidth+1||r.left< -1||e.scrollWidth>e.clientWidth+1}).map(e=>({selector:e.className||e.tagName,rect:rect(e),scrollWidth:e.scrollWidth,clientWidth:e.clientWidth}));
  const text=document.querySelector('.option > span:last-child');
  return {scene,guide:guide?{rect:rect(guide),z:getComputedStyle(guide).zIndex,hit:sample(guide),controls:[...guide.querySelectorAll('button')].map(b=>({action:b.dataset.action,...rect(b),hit:sample(b)}))}:null,target:target?{rect:rect(target),z:getComputedStyle(target).zIndex,hit:sample(target)}:null,backdrop:backdrop?{position:backdrop.position,color:backdrop.backgroundColor,z:backdrop.zIndex,pointerEvents:backdrop.pointerEvents}:null,sticky:sticky?{position:getComputedStyle(sticky).position,z:getComputedStyle(sticky).zIndex,rect:rect(sticky)}:null,panel:panel?{rect:rect(panel),shadow:getComputedStyle(panel).boxShadow}:null,overflow,optionText:text?.textContent||null};
 },scene);
}
module.exports={probe};
