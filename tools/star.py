"""Blender 4.5 en mode arrière-plan, 32 images sur fond transparent pour la fête dans le chat.
blender -b -t 4 -P tools/star.py -- /tmp/kumo-star
montage /tmp/kumo-star/*.png -tile 8x4 -geometry +0+0 -background none -quality 90 dist/assets/stellar.webp
"""
import bpy
import math
import sys
import os

out = os.path.abspath(sys.argv[-1])
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 8
scene.cycles.max_bounces = 3
scene.cycles.use_denoising = False
scene.render.resolution_x = scene.render.resolution_y = 160
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.world = bpy.data.worlds.new('Studio')
scene.world.color = (0.25, 0.18, 0.25)
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
bpy.ops.object.camera_add(location=(0, 0, 5))
scene.camera = bpy.context.object
scene.camera.data.type = 'ORTHO'
scene.camera.data.ortho_scale = 2.45
for x,y,z,power,color in [
    (-2,3,3,520,(1,0.84,0.67)), (2,1,-1,460,(1,.4,.32)),(2,-2,2,160,(.6,.6,1))]:
    bpy.ops.object.light_add(type='AREA',location=(x,y,z))
    light = bpy.context.object
    light.rotation_euler = (-light.location).to_track_quat('-Z','Y').to_euler()
    light.data.energy = power
    light.data.color = color
    light.data.size = 2.4
shape = bpy.data.curves.new('Étoile', type='CURVE')
shape.dimensions = '2D'
shape.fill_mode = 'BOTH'
shape.extrude = 0.085
shape.bevel_depth = 0.105
shape.bevel_resolution = 6
path = shape.splines.new('BEZIER')
path.bezier_points.add(9)
for i, pt in enumerate(path.bezier_points):
    a = math.tau*i/10
    r = .53 if i%2 else .93
    pt.co = (math.sin(a)*r, math.cos(a)*r, 0)
    pt.handle_left_type = pt.handle_right_type = 'AUTO'
path.use_cyclic_u = True
star = bpy.data.objects.new('Nova', shape)
scene.collection.objects.link(star)
gold = bpy.data.materials.new('Miel')
gold.use_nodes = True
shader = gold.node_tree.nodes.get('Principled BSDF')
shader.inputs['Base Color'].default_value = (1,.49,.055,1)
shader.inputs['Roughness'].default_value = .25
shader.inputs['Metallic'].default_value = .53
shader.inputs['Coat Weight'].default_value = .4
shape.materials.append(gold)
scene.frame_end = 32
for f in range(1,34):
    t = math.tau*(f-1)/32
    star.rotation_euler = (.24*math.sin(t), t-.22, .18*math.cos(t))
    star.keyframe_insert(data_path='rotation_euler',frame=f)
scene.render.filepath = os.path.join(out, 'nova-')
bpy.ops.render.render(animation=True)
