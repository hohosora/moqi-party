'use strict';
const themes=['party','panel','minimal'],widths=[320,390,768,1024,1440],height=w=>w===320?568:w===390?844:w===768?1024:w===1024?768:900;
const cases=themes.flatMap((theme,i)=>widths.map((width,j)=>({theme,width,host:(i+j)%2===0,privateRoom:true})));
const keep=s=>['choice','ready','finished'].includes(s),expected=cases.flatMap(c=>['choice','ready','finished'].map(s=>[c.theme,c.host?'host':'guest',20,c.width+'x'+height(c.width),s].join('-')));
module.exports={cases,height,keep,expected,supplemental:()=>false};
