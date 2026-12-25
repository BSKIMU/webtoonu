"""Run only inside a disposable, factory-startup Blender process."""
import bpy, sys
from pathlib import Path

source, target = map(Path,sys.argv[sys.argv.index('--')+1:])
bpy.ops.wm.read_factory_settings(use_empty=True)
if 'FINISHED' not in bpy.ops.import_scene.gltf(filepath=str(source)) or not bpy.data.meshes:
    raise RuntimeError('GLB import failed')
# Give packed images safe unique names so material paths stay portable.
for i,image in enumerate(bpy.data.images):
    if not image.packed_file:
        continue
    ext = 'jpg' if image.file_format=='JPEG' else 'png'
    path = target.parent/f'image_{i:04d}.{ext}'
    path.write_bytes(image.packed_file.data)
    image.filepath_raw = str(path)
    if target.suffix!='.blend':
        image.unpack(method='REMOVE')
if target.suffix=='.blend':
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(target))
elif target.suffix=='.fbx':
    bpy.ops.export_scene.fbx(filepath=str(target),path_mode='COPY',embed_textures=True,
        add_leaf_bones=False,bake_anim=bool(bpy.data.actions),axis_forward='-Z',axis_up='Y')
elif target.suffix=='.obj':
    bpy.ops.wm.obj_export(filepath=str(target),path_mode='RELATIVE',export_materials=True,
        export_uv=True,export_normals=True,export_colors=True)
else:
    raise ValueError('Unsupported target')
