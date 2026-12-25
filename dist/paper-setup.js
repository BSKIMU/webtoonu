import {comicGuides,MAX_CUTS,MAX_PAGES} from './comic-format.js?v=20261025-release1';
import {validateFrameGeometry} from './frame-geometry.js?v=20261025-release1';

// Build the complete layout before committing any changes to the open document.
export function makePaper(config,makePage,source=null,selected=null){
 const {width,pageHeight,dpi,format,comic,count,covers}=config;
 const total=count+(covers?4:0);
 if(source?.pages)throw Error('이미 용지를 설정한 원고입니다.');
 if(!Number.isInteger(count)||count<1||total>MAX_PAGES||total+(source?.cuts.length||0)>MAX_CUTS)throw Error('페이지 수 또는 컷 수를 줄여 주세요.');
 const paper={width,pageHeight,bleed:0,dpi,format,comic,pages:[],cuts:[]};
 const body=Array.from({length:count},()=>makePage(paper));
 if(covers){
  const cover=['front','front-inside','back-inside','back'].map(role=>Object.assign(makePage(paper),{role}));
  paper.pages=[...cover.slice(0,2),...body,...cover.slice(2)];
 }
 paper.activePage=source?body[0].id:paper.pages[0].id;
 if(!source)return paper;
 let index=0,nextY=null;
 for(const c of source.cuts){
  const oldWidth=(source.width+(source.bleed||0))*c.width/100;
  for(;;){
   const page=body[index];
   if(!page)throw Error('기존 컷을 모두 담으려면 페이지 수나 용지 높이를 늘려 주세요.');
   const area=comicGuides(paper,page).find(g=>g.kind==='inner')||{x:0,y:0,w:width,h:pageHeight};
   const k=Math.min(1,area.w/oldWidth,area.h/c.height),w=oldWidth*k,h=c.height*k;
   if(h<160||w<80)throw Error('기존 컷이 너무 작아집니다. 더 큰 용지를 선택해 주세요.');
   const y=nextY??(area.y+(format==='comic'?0:Math.min(80,area.h-h)));
   if(y+h>area.y+area.h+1e-6){index++;nextY=null;continue;}
   const cut={...c,pageId:page.id,x:area.x+Math.max(0,(area.w-w)/2),y,width:w/width*100,height:h,gap:0,frame:{fill:true,...c.frame}};
   if(k<1){
    for(const key of ['guideLayout','sceneProjection']){
     const r=c[key];
     if(r)cut[key]={...r,x:r.x*k,y:r.y*k,w:r.w*k,h:r.h*k};
    }
    const t=c.frame?.transform;
    if(t)cut.frame.transform={...t,w:t.w*k,h:t.h*k};
    validateFrameGeometry(cut);
   }
   paper.cuts.push(cut);
   if(c.id===selected)paper.activePage=page.id;
   nextY=y+h+c.gap;
   break;
  }
 }
 return paper;
}
