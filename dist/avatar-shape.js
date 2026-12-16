const defaults={maleA:190,bodykun:180,bodychan:165,mixamo:175,bodykunFit:180,bodychanFit:165};

// Capture unposed landmarks once. Some rigs use centimetres, and their
// upper arm length is along local Y even when the shoulder runs along X.
export function measureFigure(b,model){
 if(!Object.hasOwn(defaults,model))return;
 const point=bone=>bone.getWorldPosition(bone.position.clone());
 const halfWidth=Math.abs(b.Spine2.worldToLocal(point(b.LeftArm)).x);
 const unit=b.Hips.parent.getWorldScale(b.Hips.position.clone()).y;
 const crown=(1.75-point(b.Head).y)/unit;
 const leg=(point(b.LeftUpLeg).y-point(b.LeftFoot).y)/unit;
 const spine=(point(b.Spine2).y-point(b.Hips).y)/unit;
 return {halfWidth,crown,leg,spine,legShare:leg*unit/1.75};
}

// Old projects used a fixed-height torso compensation. New edits change stature.
export function referenceHeight(p){
 const share=p.proportions?.legShare;
 return share>0&&share<1?p.height/(1+share*Math.max(-5,Math.min(5,p.proportions.legs||0))*.01):p.height;
}

// Display rig only. Both skinned meshes and fitted garments read these bones.
// Each call follows a fresh pose copy. Never bake proportions into saved clips.
export function fitProportions(rig,person){
 const shape=person.proportions;
 if(!shape||!rig.measurements)return;
 const b=rig.bones;
 const ratio=(key,limit)=>Math.max(-limit,Math.min(limit,Number(shape[key])||0))*.01;
 const head=ratio('head',12),legs=ratio('legs',5),width=ratio('shoulders',14);
 const {halfWidth,crown,leg,spine}=rig.measurements;
 // Preserve the lower foot in the current pose instead of lifting a seated
 // or bent leg by the full standing correction.
 if(legs){
  const root=b.Hips.parent;
  const y=bone=>root.worldToLocal(bone.getWorldPosition(bone.position.clone())).y;
  const l=y(b.LeftFoot),r=y(b.RightFoot);
  b.Hips.position.y+=Math.min(l,r)-Math.min(l+(l-y(b.LeftUpLeg))*legs,r+(r-y(b.RightUpLeg))*legs);
 }
 const torso=1-((shape.legShare?0:leg*legs)+crown*head)/spine;
 for(const key of ['Spine','Spine1','Spine2'])b[key].position.multiplyScalar(torso);
 b.Head.scale.multiplyScalar(1+head);
 for(const side of ['Left','Right']){
  b[side+'Shoulder'].position.x+=(side==='Left'?1:-1)*width*halfWidth;
  if(person.model.startsWith('body')){
   // Extend the solid thigh and shin pieces with their sockets. Moving
   // only the pivots would open gaps at the knee and ankle.
   b[side+'UpLeg'].scale.multiplyScalar(1+legs);
   b[side+'Foot'].scale.multiplyScalar(1/(1+legs));
  }else{
   b[side+'Leg'].position.multiplyScalar(1+legs);
   b[side+'Foot'].position.multiplyScalar(1+legs);
  }
 }
}

export function setupProportions(editor){
 const el=id=>document.getElementById(id);
 const panel=document.createElement('details');
 panel.id='bodyShape';
 panel.open=true;
 const height=el('personScale'),label=height.parentElement;
 panel.innerHTML='<summary>신장 · 체형 조절</summary>';
 const poses=document.createElement('div');
 poses.className='two';
 for(const [key,text] of [['fitting','A자 서기'],['stand','기본 서기']]){
  const button=document.createElement('button');
  button.textContent=text;button.dataset.stance=key;
  button.onclick=()=>{
   const pose=el('pose');
   pose.value=key;
   pose.dispatchEvent(new Event('input',{bubbles:true}));
   sync();editor.flush();
  };
  poses.append(button);
 }
 panel.append(label,poses);
 el('personSelect').parentElement.after(panel);
 const fields=[['height','신장',80,230],['shoulders','어깨 너비',-14,14],['head','머리 크기',-12,12],['legs','다리 길이',-5,5]];
 const current=()=>editor.state?.people[editor.index];
 const controls=fields.map(([key,title,min,max])=>{
  const row=document.createElement('label');
  row.innerHTML=(key==='height'?'':title+'<output></output>')+'<input type="range" min="'+min+'" max="'+max+'" id="body-'+key+'">';
  const input=row.querySelector('input'),out=row.querySelector('output');
  if(key==='height'){
   input.setAttribute('aria-label','신장 조절');
   label.after(row);
  }else panel.append(row);
  input.oninput=()=>{
   const p=current();
   if(!p)return;
   if(editor.movement.engaged)editor.movement.stop();
   if(key==='height')p.height=+input.value;
   else if(key==='legs'){
    const share=editor.figures.children[editor.index]?.userData.motionRig?.measurements?.legShare;
    if(!share)return sync();
    const base=referenceHeight(p),legs=+input.value;
    const next=base*(1+share*legs*.01);
    if(next<80||next>230)return sync();
    p.proportions={...p.proportions,legs,legShare:share};
    p.height=Math.round(next*100)/100;
   }
   else (p.proportions??={})[key]=+input.value;
   sync();
   if(!frame)frame=requestAnimationFrame(()=>{frame=0;if(current()===p&&editor.isOpen)editor.updatePerson({pose:true,preview:true});});
  };
  input.onchange=finish;
  return {key,row,input,out};
 });
 let frame=0;
 function finish(){
  cancelAnimationFrame(frame);frame=0;
  editor.updatePerson({pose:true});
  editor.flush();
 }
 const reset=document.createElement('button');
 reset.textContent='기본 체형으로 복원';
 reset.onclick=()=>{
  const p=current();if(!p)return;
  delete p.proportions;p.height=defaults[p.model];
  sync();finish();
 };
 const note=document.createElement('small');
 note.textContent='체형은 동작과 함께 저장됩니다.';
 panel.append(note,reset);
 function sync(){
  const p=current(),supported=Object.hasOwn(defaults,p?.model);
  panel.hidden=shortcut.hidden=!p;
  reset.hidden=note.hidden=!supported;
  if(!p)return;
  for(const button of poses.children){
   const selected=!editor.movement.active&&p.pose===button.dataset.stance&&!p.motionPose&&!p.joints&&!p.targets;
   button.setAttribute('aria-pressed',String(selected));
  }
  if(document.activeElement!==height)height.value=p.height;
  for(const {key,row,input,out} of controls){
   row.hidden=key!=='height'&&!supported;
   input.value=key==='height'?p.height:p.proportions?.[key]??0;
   if(out)out.value=(100+Number(input.value))+'%';
  }
 }
 el('pose').addEventListener('input',sync);
 height.addEventListener('input',sync);
 height.addEventListener('change',()=>{if(current())height.value=current().height;});
 const shortcut=document.createElement('button');
 shortcut.textContent='신장 · 체형 조절';
 shortcut.id='wardrobeShape';
 shortcut.onclick=()=>{
  document.querySelector('.scene-tabs [aria-label="인물"]').click();
  panel.open=true;
  panel.scrollIntoView({block:'nearest'});
  height.focus({preventScroll:true});
 };
 document.querySelector('.closet-heading').append(shortcut);
 return {sync};
}
