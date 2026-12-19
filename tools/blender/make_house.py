# Modela en Blender la casa del jardín y las piezas de madera/hierro del mismo estilo
# (bancal, farola, maceta) y las exporta a public/models/casa.glb.
#
# Estilo: volúmenes biselados y suaves, proporciones algo fantásticas, pequeñas
# irregularidades de «hecho a mano» y texturas sutiles pintadas por código (yeso, madera,
# tejas, piedra). Sin interior.
#
# Uso (Blender 4.2+ o el módulo bpy de Python):
#   python tools/blender/make_house.py <salida.glb>
#   (después, tools/compress-glb.mjs la comprime con meshopt)
import math
import os
import random
import sys
import tempfile

import bpy  # antes que bmesh y mathutils (con el módulo bpy de Python)
import bmesh
import numpy as np
from mathutils import Euler, Matrix, Vector
from PIL import Image, ImageDraw, ImageFilter

OUT = sys.argv[-1] if sys.argv[-1].endswith('.glb') else os.path.abspath('casa.glb')
TMP = tempfile.mkdtemp()
rng = np.random.default_rng(7)
random.seed(7)

# ---------------------------------------------------------------- texturas
def noise(size, scale, octaves=4):
    """Ruido suave (suma de capas de valor interpolado), de 0 a 1, repetible en mosaico."""
    out = np.zeros((size, size))
    amp, total = 1.0, 0.0
    for o in range(octaves):
        n = int(scale * 2 ** o)
        grid = rng.random((n, n))
        img = Image.fromarray((grid * 255).astype(np.uint8)).resize((size, size), Image.BICUBIC)
        # mosaico: repetir la rejilla y recortar para que encaje en los bordes
        big = np.tile(grid, (3, 3))
        img = Image.fromarray((big * 255).astype(np.uint8)).resize((size * 3, size * 3), Image.BICUBIC)
        layer = np.asarray(img, dtype=float)[size:2 * size, size:2 * size] / 255
        out += layer * amp
        total += amp
        amp *= 0.5
    return out / total


def hex2rgb(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], dtype=float)


def colorize(n, c1, c2):
    a, b = hex2rgb(c1), hex2rgb(c2)
    return (a[None, None, :] * (1 - n[..., None]) + b[None, None, :] * n[..., None]).clip(0, 255)


def save(name, arr):
    path = os.path.join(TMP, name + '.png')
    Image.fromarray(arr.astype(np.uint8)).save(path)
    return path


def tex_plaster():
    s = 256
    n = noise(s, 4) * 0.6 + noise(s, 16, 2) * 0.4
    return save('yeso', colorize(n, '#e9d9bc', '#f8eedb'))


def tex_wood(light):
    s = 256
    y = np.linspace(0, 1, s)[:, None]
    warp = noise(s, 3, 3)
    grain = (np.sin((np.linspace(0, 1, s)[None, :] * 26 + warp * 6) * math.pi) * 0.5 + 0.5)
    n = grain * 0.22 + noise(s, 24, 2) * 0.2 + warp * 0.58
    n = np.broadcast_to(n, (s, s))
    c = ('#a8703f', '#d29a60') if light else ('#5e3a24', '#8a5a37')
    return save('madera-clara' if light else 'madera-oscura', colorize(n, *c))


def tex_planks():
    """Tablas verticales (puerta y contraventanas)."""
    s = 256
    base = np.asarray(Image.open(tex_wood(True)), dtype=float)
    img = base.copy()
    for x in range(0, s, 64):
        img[:, x:x + 3] *= 0.55
    return save('tablas', img)


def tex_tiles():
    """Tejas: hileras con bordes redondeados y tonos variados."""
    s = 512
    img = Image.new('RGB', (s, s), (176, 84, 52))
    d = ImageDraw.Draw(img)
    rows, cols = 8, 8
    rh, cw = s // rows, s // cols
    for r in range(rows):
        off = (cw // 2) if r % 2 else 0
        for c in range(-1, cols + 1):
            x0 = c * cw + off
            tone = rng.uniform(-18, 14)
            base = np.array([196, 98, 60]) + tone + rng.uniform(-6, 6, 3)
            col = tuple(int(v) for v in base.clip(0, 255))
            d.rounded_rectangle([x0 + 2, r * rh + 2, x0 + cw - 2, r * rh + rh + 10], radius=14, fill=col)
            # luz arriba y sombra abajo de cada teja
            d.rounded_rectangle([x0 + 6, r * rh + 5, x0 + cw - 6, r * rh + 14], radius=6, fill=tuple(int(min(255, v + 22)) for v in col))
            d.line([x0 + 4, r * rh + rh + 8, x0 + cw - 4, r * rh + rh + 8], fill=tuple(int(v * 0.6) for v in col), width=3)
    img = img.filter(ImageFilter.GaussianBlur(0.8))
    arr = np.asarray(img, dtype=float) * (0.92 + noise(s, 8, 2)[..., None] * 0.16)
    return save('tejas', arr)


def tex_stone():
    s = 256
    img = Image.new('RGB', (s, s), (150, 140, 124))
    d = ImageDraw.Draw(img)
    y = 0
    while y < s:
        h = int(rng.uniform(28, 44))
        x = int(rng.uniform(-30, 0))
        while x < s:
            w = int(rng.uniform(40, 70))
            g = int(rng.uniform(170, 210))
            col = (g, int(g * 0.96), int(g * 0.88))
            d.rounded_rectangle([x + 2, y + 2, x + w - 2, y + h - 2], radius=10, fill=col)
            x += w
        y += h
    img = img.filter(ImageFilter.GaussianBlur(1.0))
    arr = np.asarray(img, dtype=float) * (0.9 + noise(s, 12, 2)[..., None] * 0.2)
    return save('piedra', arr)


def tex_flat(name, c1, c2, sc=6):
    return save(name, colorize(noise(128, sc, 3), c1, c2))


# ---------------------------------------------------------------- materiales
def material(name, image=None, color=(1, 1, 1), rough=0.9, emissive=None, strength=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = 0
    if image:
        t = m.node_tree.nodes.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(image)
        m.node_tree.links.new(t.outputs['Color'], bsdf.inputs['Base Color'])
    else:
        bsdf.inputs['Base Color'].default_value = (*color, 1)
    if emissive:
        bsdf.inputs['Emission Color'].default_value = (*emissive, 1)
        bsdf.inputs['Emission Strength'].default_value = strength
    return m


def lin(h):
    c = hex2rgb(h) / 255
    return tuple(float(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4) for v in c)


# ---------------------------------------------------------------- geometría
def obj_from_bmesh(name, bm, mat):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    if mat:
        ob.data.materials.append(mat)
    return ob


def box(name, size, loc, mat, bevel=0.03, rot=(0, 0, 0), segs=2):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    ob = obj_from_bmesh(name, bm, mat)
    ob.location = loc
    ob.rotation_euler = rot
    if bevel > 0:
        md = ob.modifiers.new('bisel', 'BEVEL')
        md.width = min(bevel, min(size) / 2 - 1e-4)
        md.segments = segs
        md.limit_method = 'NONE'
    return ob


def cylinder(name, r, depth, loc, mat, rot=(0, 0, 0), verts=16, r2=None, bevel=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=verts, radius1=r, radius2=r if r2 is None else r2, depth=depth)
    ob = obj_from_bmesh(name, bm, mat)
    ob.location = loc
    ob.rotation_euler = rot
    if bevel:
        md = ob.modifiers.new('bisel', 'BEVEL')
        md.width = bevel
        md.segments = 2
        md.limit_method = 'ANGLE'
    return ob


def sphere(name, r, loc, mat, scale=(1, 1, 1), segs=12, rings=8):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=r)
    ob = obj_from_bmesh(name, bm, mat)
    ob.location = loc
    ob.scale = scale
    return ob


def wonky(ob, amount=1.2):
    """Pequeño giro aleatorio, para que no todo esté perfectamente recto."""
    a = math.radians(amount)
    ob.rotation_euler = (ob.rotation_euler[0] + random.uniform(-a, a), ob.rotation_euler[1] + random.uniform(-a, a), ob.rotation_euler[2] + random.uniform(-a, a))
    return ob


# Densidad de textura por material (repeticiones por metro); el resto usa uv_scale.
UV_BY_MAT = {'tejas': 0.55, 'piedra': 1.4, 'yeso': 0.9}


def finish(objs, name, uv_scale=1.0):
    """Aplica modificadores, proyecta UV en caja, suaviza por ángulo y une en un objeto."""
    for ob in objs:
        bpy.context.view_layer.objects.active = ob
        for md in list(ob.modifiers):
            bpy.ops.object.select_all(action='DESELECT')
            ob.select_set(True)
            bpy.ops.object.modifier_apply(modifier=md.name)
        # UV de caja en coordenadas del mundo
        me = ob.data
        bm = bmesh.new()
        bm.from_mesh(me)
        uv = bm.loops.layers.uv.verify()
        mw = ob.matrix_world
        rot = mw.to_3x3()
        mats = [m.name if m else '' for m in me.materials]
        for f in bm.faces:
            k = UV_BY_MAT.get(mats[f.material_index] if f.material_index < len(mats) else '', uv_scale)
            n = (rot @ f.normal)
            ax = max(range(3), key=lambda i: abs(n[i]))
            for l in f.loops:
                p = mw @ l.vert.co
                if ax == 0:
                    u, v = p.y, p.z
                elif ax == 1:
                    u, v = p.x, p.z
                else:
                    u, v = p.x, p.y
                l[uv].uv = (u * k, v * k)
        bm.to_mesh(me)
        bm.free()
    bpy.ops.object.select_all(action='DESELECT')
    for ob in objs:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.name = name
    # El origen de cada pieza queda en el origen del mundo (base de la pieza).
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40))
    return ob


# ---------------------------------------------------------------- escena
bpy.ops.wm.read_factory_settings(use_empty=True)

M = {
    'yeso': material('yeso', tex_plaster()),
    'vigas': material('vigas', tex_wood(False)),
    'madera': material('madera', tex_wood(True)),
    'tablas': material('tablas', tex_planks()),
    'tejas': material('tejas', tex_tiles(), rough=0.8),
    'piedra': material('piedra', tex_stone()),
    'cristal': material('cristal', color=lin('#9fd0dc'), rough=0.25, emissive=lin('#ffd98a'), strength=0.35),
    'luz': material('luz', color=lin('#fff0c4'), rough=0.5, emissive=lin('#ffcf73'), strength=1.0),
    'hierro': material('hierro', color=lin('#3d4240'), rough=0.6),
    'laton': material('laton', color=lin('#d9b062'), rough=0.45),
    'terracota': material('terracota', tex_flat('terracota', '#b4603c', '#d08055')),
    'tierra': material('tierra', color=lin('#5b3b27')),
    'hoja': material('hoja', tex_flat('hoja', '#4f8f3a', '#8cc45a', 8)),
    'flor-rosa': material('flor-rosa', color=lin('#f497b2'), rough=0.7),
    'flor-amarilla': material('flor-amarilla', color=lin('#f6cf4f'), rough=0.7),
    'flor-blanca': material('flor-blanca', color=lin('#fff6e6'), rough=0.7),
    'flor-coral': material('flor-coral', color=lin('#ef6f5e'), rough=0.7),
}

W, D, H = 3.2, 3.0, 1.9  # medidas de HOUSE en core/game/catalog/garden.ts
FRONT = -D / 2  # la fachada con la puerta mira a -Y en Blender (= +z en el juego)


def window(parts, x, z, face='front', flowers=True, scale=1.0, cx=0.0):
    """Ventana con marco, cristal, cruceta, alféizar, contraventanas y jardinera."""
    s = scale
    items = []
    out = -0.06
    # Marco de cuatro listones alrededor de un cristal hundido (da profundidad).
    for zz in (-0.29, 0.29):
        items.append(box('marco', (0.76 * s, 0.11, 0.09 * s), (0, out, zz * s), M['madera'], 0.025))
    for xx in (-0.335, 0.335):
        items.append(box('marco', (0.09 * s, 0.11, 0.66 * s), (xx * s, out, 0), M['madera'], 0.025))
    items.append(box('cristal', (0.6 * s, 0.02, 0.52 * s), (0, -0.005, 0), M['cristal'], 0.0))
    items.append(box('cruz-v', (0.045 * s, 0.05, 0.52 * s), (0, -0.03, 0), M['madera'], 0.01))
    items.append(box('cruz-h', (0.6 * s, 0.05, 0.045 * s), (0, -0.03, 0), M['madera'], 0.01))
    items.append(box('alfeizar', (0.86 * s, 0.18, 0.07), (0, out - 0.02, -0.36 * s), M['madera'], 0.02))
    for sx in (-1, 1):
        sh = box('contraventana', (0.3 * s, 0.05, 0.66 * s), (sx * 0.54 * s, out - 0.03, 0), M['tablas'], 0.02)
        sh.rotation_euler = (0, 0, sx * math.radians(-12))
        items.append(sh)
        items.append(box('travesano', (0.26 * s, 0.03, 0.05), (sx * 0.54 * s, out - 0.07, 0.18 * s), M['vigas'], 0.01))
        items.append(box('travesano', (0.26 * s, 0.03, 0.05), (sx * 0.54 * s, out - 0.07, -0.18 * s), M['vigas'], 0.01))
    if flowers:
        items.append(box('jardinera', (0.78 * s, 0.22, 0.17), (0, out - 0.14, -0.47 * s), M['madera'], 0.03))
        cols = ['flor-rosa', 'flor-coral', 'flor-amarilla', 'flor-blanca', 'flor-rosa', 'flor-coral', 'flor-amarilla']
        for i in range(7):
            xx = (-0.3 + i * 0.1) * s
            items.append(sphere('mata', 0.075, (xx, out - 0.15 + random.uniform(-0.03, 0.03), -0.37 * s), M['hoja'], (1, 1, 0.8), 10, 6))
            items.append(sphere('flor', 0.04, (xx + 0.02, out - 0.2 + random.uniform(-0.02, 0.02), -0.32 * s + random.uniform(0, 0.04)), M[cols[i]], (1, 1, 0.7), 8, 5))
    # Colocar en la fachada
    for ob in items:
        p = Vector(ob.location)
        if face == 'front':
            ob.location = (x + p.x, FRONT + p.y, z + p.z)
        else:  # lado +X (el que ve la cámara)
            ob.location = (W / 2 - p.y, cx + p.x, z + p.z)
            ob.rotation_euler = (ob.rotation_euler[0], ob.rotation_euler[1], ob.rotation_euler[2] + math.pi / 2)
    parts.extend(items)


def house():
    P = []
    # Zócalo de piedra, algo irregular
    P.append(box('zocalo', (W + 0.16, D + 0.16, 0.34), (0, 0, 0.17), M['piedra'], 0.07, segs=3))
    # Paredes de yeso, un poco más anchas abajo
    wall = box('paredes', (W, D, H - 0.3), (0, 0, 0.3 + (H - 0.3) / 2), M['yeso'], 0.07, segs=3)
    md = wall.modifiers.new('afinar', 'SIMPLE_DEFORM')
    md.deform_method = 'TAPER'
    md.factor = -0.04
    md.deform_axis = 'Z'
    P.append(wall)
    # Entramado
    beam = lambda n, s, l, r=(0, 0, 0): P.append(wonky(box(n, s, l, M['vigas'], 0.025, r), 0.8))
    for sx in (-1, 1):
        for sy in (-1, 1):
            beam('esquina', (0.17, 0.17, H - 0.3), (sx * (W / 2 - 0.01), sy * (D / 2 - 0.01), 0.3 + (H - 0.3) / 2))
    beam('solera', (W + 0.04, 0.09, 0.12), (0, FRONT - 0.03, 0.38))
    beam('carrera', (W + 0.06, 0.1, 0.15), (0, FRONT - 0.03, H - 0.06))
    beam('solera-l', (0.09, D + 0.04, 0.12), (W / 2 + 0.03, 0, 0.38))
    beam('carrera-l', (0.1, D + 0.06, 0.15), (W / 2 + 0.03, 0, H - 0.06))
    for sx in (-1, 1):
        beam('poste', (0.11, 0.08, H - 0.5), (sx * 0.56, FRONT - 0.03, 0.38 + (H - 0.5) / 2))
        beam('travesano', (0.96, 0.08, 0.1), (sx * 1.07, FRONT - 0.03, 0.8))
        beam('tornapunta', (0.08, 0.07, 0.6), (sx * 1.07, FRONT - 0.03, 0.59), (0, sx * math.radians(52), 0))
    for sy in (-1, 1):
        beam('poste-l', (0.08, 0.11, H - 0.5), (W / 2 + 0.03, sy * 0.52, 0.38 + (H - 0.5) / 2))
        beam('travesano-l', (0.08, 0.9, 0.1), (W / 2 + 0.03, sy * 1.0, 0.8))

    # Hastiales (triángulos) con su entramado
    rise = 1.2
    bm = bmesh.new()
    pts = [(-D / 2, H - 0.02), (D / 2, H - 0.02), (0, H + rise)]
    for x in (-W / 2 + 0.02, W / 2 - 0.02):
        for (y, z) in pts:
            bm.verts.new((x, y, z))
    bm.verts.ensure_lookup_table()
    v = bm.verts
    bm.faces.new((v[0], v[1], v[2]))
    bm.faces.new((v[5], v[4], v[3]))
    bm.faces.new((v[0], v[3], v[4], v[1]))
    bm.faces.new((v[1], v[4], v[5], v[2]))
    bm.faces.new((v[2], v[5], v[3], v[0]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    P.append(obj_from_bmesh('hastial', bm, M['yeso']))
    beam('pendolon', (0.09, 0.11, rise * 0.8), (W / 2 + 0.01, 0, H + rise * 0.4))
    beam('tirante', (0.09, D * 0.62, 0.1), (W / 2 + 0.01, 0, H + 0.42))

    # Tejado: dos faldones algo combados con hileras de tejas en relieve
    over = 0.32
    hd = D / 2 + over
    a = math.atan(rise / (D / 2))
    L = hd / math.cos(a)
    ridge = H + rise + 0.07
    for side in (-1, 1):  # -1 = faldón delantero (mira a -Y)
        slab_parts = []
        rows = 9
        for i in range(rows):
            t0 = i / rows
            depth = L / rows + 0.05
            y = -L / 2 + (i + 0.5) * (L / rows)
            tile = box('teja', (W + 0.62, depth, 0.07), (0, y, 0.035 + (rows - i) * 0.012), M['tejas'], 0.03)
            slab_parts.append(tile)
        base = box('faldon', (W + 0.6, L, 0.06), (0, 0, -0.01), M['vigas'], 0.02)
        slab_parts.append(base)
        for sx in (-1, 1):
            slab_parts.append(box('tabla-borde', (0.08, L + 0.06, 0.17), (sx * (W + 0.62) / 2, 0, 0.03), M['vigas'], 0.025))
        bpy.context.view_layer.update()  # para que matrix_world refleje la posición puesta
        cz = ridge - (hd / 2) * math.tan(a)
        mrot = Matrix.Translation((0, side * hd / 2, cz)) @ Matrix.Rotation(-side * a, 4, 'X')
        for ob in slab_parts:
            ob.matrix_world = mrot @ ob.matrix_world
        P.extend(slab_parts)
    # Cumbrera de tejas redondas
    for i in range(9):
        x = -W / 2 - 0.25 + i * ((W + 0.5) / 8)
        P.append(cylinder('cumbrera', 0.11, (W + 0.6) / 8 + 0.03, (x, 0, ridge + 0.07), M['tejas'], (0, math.pi / 2, 0), 12))

    # Chimenea de piedra, ligeramente inclinada
    ch = box('chimenea', (0.52, 0.52, 1.45), (-0.95, 0.45, H + rise - 0.05), M['piedra'], 0.06, segs=3)
    ch.rotation_euler = (math.radians(1.5), math.radians(-2), 0)
    P.append(ch)
    P.append(box('remate', (0.66, 0.66, 0.13), (-0.97, 0.46, H + rise + 0.72), M['piedra'], 0.04))
    P.append(box('boca', (0.36, 0.36, 0.06), (-0.97, 0.46, H + rise + 0.79), M['hierro'], 0.02))

    # Puerta con arco, tablas, herrajes y pomo; tejadillo encima
    door_w, door_h = 0.66, 0.98
    P.append(box('marco-puerta', (door_w + 0.16, 0.1, door_h + 0.06), (0, FRONT - 0.04, 0.34 + door_h / 2), M['vigas'], 0.03))
    P.append(cylinder('arco-marco', (door_w + 0.16) / 2, 0.1, (0, FRONT - 0.04, 0.34 + door_h + 0.03), M['vigas'], (math.pi / 2, 0, 0), 20))
    P.append(box('puerta', (door_w, 0.08, door_h), (0, FRONT - 0.08, 0.34 + door_h / 2 - 0.01), M['tablas'], 0.02))
    P.append(cylinder('arco-puerta', door_w / 2, 0.08, (0, FRONT - 0.08, 0.34 + door_h - 0.01), M['tablas'], (math.pi / 2, 0, 0), 20))
    for zz in (0.58, 1.12):
        P.append(box('bisagra', (0.5, 0.03, 0.05), (-0.12, FRONT - 0.13, zz), M['hierro'], 0.01))
    P.append(sphere('pomo', 0.045, (0.22, FRONT - 0.15, 0.86), M['laton']))
    P.append(box('escalon', (1.1, 0.5, 0.16), (0, FRONT - 0.3, 0.08), M['piedra'], 0.05, segs=3))
    # Farolillo
    P.append(box('brazo', (0.04, 0.2, 0.04), (0.62, FRONT - 0.1, 1.5), M['hierro'], 0.01))
    P.append(box('farolillo', (0.15, 0.15, 0.2), (0.62, FRONT - 0.2, 1.36), M['luz'], 0.02))
    P.append(cylinder('sombrerete', 0.14, 0.1, (0.62, FRONT - 0.2, 1.51), M['hierro'], (0, 0, math.pi / 4), 4, r2=0.01))
    P.append(box('base-farolillo', (0.17, 0.17, 0.03), (0.62, FRONT - 0.2, 1.25), M['hierro'], 0.0))

    # Ventanas
    window(P, -1.08, 1.18)
    window(P, 1.08, 1.18)
    window(P, 0, 1.18, face='side', cx=0)
    # Ventana redonda en el hastial
    side_x = W / 2 + 0.03
    P.append(cylinder('ojo-marco', 0.2, 0.08, (side_x, 0, H + 0.62), M['madera'], (0, math.pi / 2, 0), 20))
    P.append(cylinder('ojo-cristal', 0.15, 0.1, (side_x + 0.005, 0, H + 0.62), M['cristal'], (0, math.pi / 2, 0), 20))
    P.append(box('ojo-cruz', (0.11, 0.03, 0.3), (side_x + 0.03, 0, H + 0.62), M['madera'], 0.0))
    P.append(box('ojo-cruz2', (0.11, 0.3, 0.03), (side_x + 0.03, 0, H + 0.62), M['madera'], 0.0))

    # Macetas a los lados de la puerta
    for sx, cflor in ((-1, 'flor-rosa'), (1, 'flor-amarilla')):
        P.extend(pot_parts((sx * 0.72, FRONT - 0.32, 0), cflor, 0.9))
    # Matas pegadas a la fachada
    for x, s in ((-1.62, 0.9), (1.66, 0.75)):
        P.append(sphere('mata', 0.3 * s, (x, FRONT - 0.22, 0.26 * s), M['hoja'], (1.1, 1, 0.85), 14, 9))
        P.append(sphere('mata', 0.2 * s, (x + 0.2 * s, FRONT - 0.34, 0.2 * s), M['hoja'], (1, 1, 0.85), 12, 8))
    return finish(P, 'casa', uv_scale=1.6)


def pot_parts(at, flower, s=1.0):
    x, y, z = at
    P = []
    P.append(cylinder('maceta', 0.19 * s, 0.3 * s, (x, y, z + 0.15 * s), M['terracota'], verts=16, r2=0.15 * s, bevel=0.02))
    P.append(cylinder('borde', 0.22 * s, 0.07 * s, (x, y, z + 0.31 * s), M['terracota'], verts=16, bevel=0.015))
    P.append(cylinder('tierra', 0.18 * s, 0.02, (x, y, z + 0.34 * s), M['tierra'], verts=12))
    P.append(sphere('planta', 0.21 * s, (x, y, z + 0.47 * s), M['hoja'], (1, 1, 0.9), 14, 9))
    P.append(sphere('planta', 0.13 * s, (x + 0.12 * s, y - 0.06 * s, z + 0.55 * s), M['hoja'], (1, 1, 0.9), 12, 8))
    for (dx, dy, dz) in ((0.06, -0.12, 0.62), (-0.12, -0.08, 0.55), (0.1, 0.08, 0.6), (-0.04, 0.12, 0.64), (0.14, -0.16, 0.5)):
        P.append(sphere('flor', 0.045 * s, (x + dx * s, y + dy * s, z + dz * s), M[flower], (1, 1, 0.7), 8, 5))
    return P


def bed():
    """Borde de madera de un bancal de 1,4 × 2 m (la tierra la dibuja el juego)."""
    P = []
    for sx in (-1, 1):
        for k in range(2):
            P.append(wonky(box('tabla', (0.1, 1.86, 0.1), (sx * 0.65, 0, 0.06 + k * 0.105), M['madera'], 0.025), 0.6))
    for sy in (-1, 1):
        for k in range(2):
            P.append(wonky(box('tabla', (1.2, 0.1, 0.1), (0, sy * 0.95, 0.06 + k * 0.105), M['madera'], 0.025), 0.6))
    for sx in (-1, 1):
        for sy in (-1, 1):
            P.append(box('poste', (0.15, 0.15, 0.3), (sx * 0.65, sy * 0.95, 0.15), M['vigas'], 0.035))
    return finish(P, 'bancal', uv_scale=2.0)


def lamp():
    P = []
    P.append(cylinder('base', 0.13, 0.12, (0, 0, 0.06), M['piedra'], verts=12, r2=0.11, bevel=0.02))
    P.append(cylinder('poste', 0.04, 1.4, (0, 0, 0.8), M['hierro'], verts=10, r2=0.032))
    P.append(cylinder('anillo', 0.06, 0.05, (0, 0, 1.45), M['hierro'], verts=10))
    P.append(box('farol', (0.2, 0.2, 0.26), (0, 0, 1.62), M['luz'], 0.03))
    for sx in (-1, 1):
        for sy in (-1, 1):
            P.append(box('varilla', (0.03, 0.03, 0.28), (sx * 0.1, sy * 0.1, 1.62), M['hierro'], 0.0))
    P.append(box('base-farol', (0.25, 0.25, 0.04), (0, 0, 1.48), M['hierro'], 0.01))
    P.append(cylinder('tejadito', 0.21, 0.17, (0, 0, 1.84), M['hierro'], (0, 0, math.pi / 4), 4, r2=0.02))
    P.append(sphere('remate', 0.03, (0, 0, 1.95), M['hierro']))
    return finish(P, 'farola', uv_scale=2.0)


def pot():
    return finish(pot_parts((0, 0, 0), 'flor-coral', 1.0), 'maceta', uv_scale=2.0)


def tex_grass():
    s = 512
    n = noise(s, 3, 4) * 0.55 + noise(s, 10, 3) * 0.3 + noise(s, 40, 2) * 0.15
    img = Image.fromarray(colorize(n, '#86b955', '#a9d06c').astype(np.uint8))
    d = ImageDraw.Draw(img)
    # pequeñas briznas claras y oscuras (repetidas en los bordes para que encaje en mosaico)
    for _ in range(900):
        x, y = rng.uniform(0, s, 2)
        l = rng.uniform(4, 9)
        a = rng.uniform(-0.5, 0.5)
        col = (178, 214, 120) if rng.random() < 0.5 else (110, 160, 70)
        for ox in (-s, 0, s):
            for oy in (-s, 0, s):
                d.line([x + ox, y + oy, x + ox + math.sin(a) * l, y + oy - math.cos(a) * l], fill=col, width=2)
    img = img.filter(ImageFilter.GaussianBlur(0.6))
    return save('cesped', np.asarray(img, dtype=float))


def tex_path():
    s = 512
    n = noise(s, 4, 4) * 0.7 + noise(s, 20, 2) * 0.3
    img = Image.fromarray(colorize(n, '#c9a06a', '#e2c18e').astype(np.uint8))
    d = ImageDraw.Draw(img)
    for _ in range(260):
        x, y = rng.uniform(0, s, 2)
        r = rng.uniform(2, 6)
        g = int(rng.uniform(150, 215))
        col = (g, int(g * 0.93), int(g * 0.82))
        for ox in (-s, 0, s):
            for oy in (-s, 0, s):
                d.ellipse([x + ox - r, y + oy - r * 0.8, x + ox + r, y + oy + r * 0.8], fill=col)
                d.arc([x + ox - r, y + oy - r * 0.8, x + ox + r, y + oy + r * 0.8], 20, 160, fill=(120, 96, 70), width=1)
    img = img.filter(ImageFilter.GaussianBlur(0.7))
    return save('camino', np.asarray(img, dtype=float))


def sample(name, image):
    """Muestra plana con un material de suelo: el juego toma el material para su césped y camino."""
    m = material(name, image)
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=0.5)
    ob = obj_from_bmesh('muestra-' + name, bm, m)
    me = ob.data
    uvl = me.uv_layers.new()
    for poly in me.polygons:
        for li in poly.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            uvl.data[li].uv = (co.x + 0.5, co.y + 0.5)
    return ob


objs = [house(), bed(), lamp(), pot(), sample('cesped', tex_grass()), sample('camino', tex_path())]
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(
    filepath=OUT,
    export_format='GLB',
    export_apply=True,
    export_yup=True,
    export_image_format='WEBP',
    export_image_quality=85,
    export_texcoords=True,
    export_normals=True,
    export_materials='EXPORT',
    export_vertex_color='NONE',
    export_extras=False,
    export_cameras=False,
    export_lights=False,
)
print('exportado', OUT)
