/* Observation-only, call AFTER timed tests. No animation/quality/style writes. */
()=>{
 const root=document.querySelector('.lights.b.home'),items=root?[...root.querySelectorAll('i')].slice(0,8):[];
 const g=window._dbg?.globe,f=window._fields;
 const ancestryVisible=(el)=>{
   for(let p=el;p&&p.nodeType===1;p=p.parentElement){
     const s=getComputedStyle(p);if(p.hidden||s.display==='none'||s.visibility==='hidden'||s.visibility==='collapse'||Number(s.opacity)===0)return false;
   }
   return true;
 };
 const shape=(el,pseudo=null)=>{
   if(!el)return null;
   const s=getComputedStyle(el,pseudo);
   return {width:s.width,height:s.height,background:s.backgroundColor,backgroundImage:s.backgroundImage,
      boxShadow:s.boxShadow,opacity:s.opacity,animationName:s.animationName,animationDuration:s.animationDuration,
      display:s.display,visibility:s.visibility,content:s.content,transform:s.transform};
 };
 const glints=items.map((el,i)=>{
   const s=getComputedStyle(el),b=el.querySelector('b'),r=el.getBoundingClientRect();
   return {index:i,visible:ancestryVisible(el)&&!!b&&ancestryVisible(b)&&r.width>0&&r.height>0,
      hidden:el.hidden,outerOpacity:Number(s.opacity),transform:s.transform,
      rect:[r.x,r.y,r.width,r.height],core:shape(b),
      ...(i===1?{vertical:shape(b,'::before'),horizontal:shape(b,'::after')}: {})};
 });
 return {status:'observed-not-visual-approval',t:performance.now(),context:{viewport:[innerWidth,innerHeight,devicePixelRatio],buffer:f?[f.c.width,f.c.height]:null,step:f?.step??null,zoom:g?.k??null,visibility:document.visibilityState,focus:document.hasFocus(),reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches,theme:document.documentElement.dataset.theme??null,bodyClasses:document.body?.className??null},rootVisible:!!root&&ancestryVisible(root),guide:glints[1]??null,glints};
}
