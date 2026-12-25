import {Matrix4,Quaternion,Vector3} from 'three';

// Keep glTF identities through cloning and the interactive door/curtain wrappers.
export function tagLayout({scene,parser}){
 const refs=parser.associations;
 scene.traverse(o=>{
  if(!o.isMesh)return;
  const ref=refs.get(o),node=ref?.nodes??refs.get(o.parent)?.nodes;
  if(node!=null)o.userData={...o.userData,layoutPart:node+'_'+(ref?.primitives??(ref?.nodes==null?o.parent.children.indexOf(o):0))};
 });
}

export function changes(editor){
 const result=new Map(),advanced=editor.advanced;
 const axes=new Matrix4().makeRotationX(Math.PI/2);
 for(const index of Object.keys(advanced.settings().objects)){
  const o=advanced.meshes[index],base=advanced.bases.get(o);
  let root=o;
  while(root&&!root.userData.scrollImportRoot)root=root.parent;
  if(!root||!base||!o.userData.layoutPart)throw Error('배치 정보를 찾을 수 없습니다. 배경을 다시 열어 주세요.');
  o.updateWorldMatrix(true,false);
  // Exclude the editor's scene normalization. Apply the local edit in Z-up world axes.
  const parent=axes.clone().multiply(root.matrixWorld.clone().invert()).multiply(o.parent.matrixWorld);
  const before=new Matrix4().compose(base.position,new Quaternion().setFromEuler(base.rotation),base.scale);
  const delta=parent.clone().multiply(o.matrix).multiply(before.invert()).multiply(parent.invert());
  result.set(o.userData.layoutPart,delta);
 }
 return result;
}

