import {pixelIcon} from './pixel-icons.js';
import {blendModes} from './blend-modes.js?v=20261025-release1';
export const lockIcon=locked=>pixelIcon(locked?'lock':'unlock');
export function layerCaption(button,model,label){
 const caption=document.createElement('span'),meta=document.createElement('span'),name=document.createElement('span');caption.className='layer-caption';meta.className='layer-meta';name.className='layer-title';name.textContent=label;caption.append(meta,name);button.replaceChildren(caption);
 const update=()=>meta.textContent=`${model.opacity??100}% ${blendModes[model.blendMode]||'표준'}`;update();return update;
}
