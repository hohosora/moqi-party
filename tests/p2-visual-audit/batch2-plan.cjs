'use strict';
const smoke=process.env.MOQI_AUDIT_SMOKE==='1';const themes=smoke?['minimal']:['party','panel','minimal'],widths=smoke?[320]:[320,390,1440];
const height=w=>w===320?568:w===390?844:900;
const onboarding=['home','how-to-play','join','host-choice','manager-custom','manager-gemini','manager-classic','tutorial-welcome','tutorial-choice','tutorial-guess','tutorial-double','tutorial-submit','tutorial-wait','tutorial-result','tutorial-skip','tutorial-help'];
const hosting=['quick-setup','quick-preparing','quick-writing','quick-lobby','custom-setup','custom-preparing','custom-writing','custom-lobby'];
const context=(theme,w,role,scene)=>[theme,role,20,w+'x'+height(w),scene].join('-');
const expected=themes.flatMap(t=>widths.flatMap(w=>[...onboarding.map(s=>context(t,w,'guest',s)),...hosting.map(s=>context(t,w,'host',s))]));
const supplemental=(scene,width)=>width===320&&['quick-setup','custom-setup','tutorial-welcome','tutorial-choice','tutorial-submit'].includes(scene);
module.exports={themes,widths,height,onboarding,hosting,expected,supplemental};
