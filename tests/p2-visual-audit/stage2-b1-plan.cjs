'use strict';
const themes=['party','panel','minimal'],widths=[320,390,768,1024,1440],height=w=>w===320?568:w===390?844:w===768?1024:w===1024?768:900;
const stage4=process.env.MOQI_STAGE==='4',stage3=['3','4'].includes(process.env.MOQI_STAGE);
const final=process.env.MOQI_FINAL==='1';
const cases=final?themes.flatMap(theme=>[320,1440].flatMap(width=>[true,false].map(host=>({theme,width,host,privateRoom:true})))):[...themes.flatMap((theme,i)=>widths.map((width,j)=>({theme,width,host:(i+j)%2===0,privateRoom:true}))),...(stage3?[{theme:'panel',width:320,host:true,privateRoom:true},{theme:'minimal',width:320,host:false,privateRoom:true}]:[]),...(stage4?themes.flatMap((theme,i)=>[1024,1440].map(width=>({theme,width,host:!(i+widths.indexOf(width))%2,privateRoom:true}))).map(c=>({...c,host:!((themes.indexOf(c.theme)+widths.indexOf(c.width))%2===0)})):[])];
const scenes=final?['choice','guess-disabled','ready','sending','confirmed','ranking','finished','host-controls','named-results']:stage3?['choice','ready','confirmed','finished']:['choice','ready','finished'];
const keep=s=>scenes.includes(s),expected=cases.flatMap(c=>scenes.filter(s=>c.host||!['host-controls','named-results'].includes(s)).map(s=>[c.theme,c.host?'host':'guest',20,c.width+'x'+height(c.width),s].join('-')));
module.exports={cases,height,keep,expected,supplemental:()=>false};
