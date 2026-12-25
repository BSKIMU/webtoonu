"""Write a modern SKP with reusable definitions. Input is a validated embedded GLB."""
from pathlib import Path
import io, sys

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'local'/'skp-runtime'))
import numpy as np
import openskp
import trimesh

def save(source,target):
    scene=trimesh.load_scene(source,process=False)
    model=openskp.create_vff()
    definitions={}
    materials={}
    def material(mesh):
        mat=getattr(mesh.visual,'material',None)
        if mat is None:
            return None
        if id(mat) not in materials:
            name=f'{mat.name or "Surface"}_{len(materials)}'
            image=getattr(mat,'baseColorTexture',None)
            if image is not None:
                buf=io.BytesIO()
                image.save(buf,format='PNG')
                value=model.add_texture_material_bytes(name,buf.getvalue(),1.,1.)
            else:
                value=model.add_material(name,tuple(map(int,mat.main_color)))
            materials[id(mat)]=value
        return materials[id(mat)]
    # glTF metres, Y up -> SketchUp inches, Z up.
    upright=np.array([[1,0,0],[0,0,-1],[0,1,0]])
    for node in scene.graph.nodes_geometry:
        transform,key=scene.graph[node]
        mesh=scene.geometry[key]
        if not isinstance(mesh,trimesh.Trimesh) or not len(mesh.faces):
            continue
        if key not in definitions:
            component=model.add_component_definition(str(key))
            color=material(mesh)
            uv=getattr(mesh.visual,'uv',None)
            vertices=mesh.vertices/.0254
            points=vertices.tolist()
            if uv is not None:
                uv=uv.tolist()
            colors=mesh.visual.vertex_colors if mesh.visual.kind=='vertex' else None
            textured=getattr(getattr(mesh.visual,'material',None),'baseColorTexture',None) is not None
            count=0
            for a,b,c in mesh.faces[mesh.nondegenerate_faces(height=1e-8)].tolist():
                tri=[points[a],points[b],points[c]]
                if colors is not None:
                    rgba=tuple(map(int,colors[a]))
                    if rgba not in materials:
                        materials[rgba]=model.add_material('Tint_'+str(len(materials)),rgba)
                    color=materials[rgba]
                mapping=None
                if textured and uv is not None:
                    (u,v),(s,t),(x,y)=coords=(uv[a],uv[b],uv[c])
                    # Letter bevels sometimes sample a single texel along the entire edge.
                    if abs((s-u)*(y-v)-(x-u)*(t-v))>1e-12:
                        mapping=list(zip(tri,coords))
                component.add_face(tri,material=color,back_material=color,front_uv=mapping,back_uv=mapping)
                count+=1
            if not count:
                raise ValueError('Empty component')
            component.close()
            definitions[key]=component
        model.add_instance(definitions[key],name=str(node),
            translation=tuple(upright@transform[:3,3]/.0254),
            matrix3x3=(upright@transform[:3,:3]).ravel().tolist())
    if not definitions:
        raise ValueError('No mesh geometry')
    model.save(str(target))

if __name__=='__main__':
    save(*map(Path,sys.argv[1:3]))
