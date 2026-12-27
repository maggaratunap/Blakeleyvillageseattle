# Reads the OpenX Assets car models (.blend) and writes plain triangles: place, normal and material of each corner. Runs with Blender's Python module.
#   python3 -I carsource.py out-folder a.blend b.blend ...
import bpy, json, os, sys
import numpy as np
out = sys.argv[1]; os.makedirs(out, exist_ok=True)
for f in sys.argv[2:]:
    bpy.ops.wm.open_mainfile(filepath=os.path.abspath(f), load_ui=False, use_scripts=False)
    name, P, N, M, O, mats, objs = os.path.splitext(os.path.basename(f))[0], [], [], [], [], [], []
    for o in bpy.data.objects:
        if o.type != 'MESH' or not o.data.polygons: continue
        m = o.data; m.calc_loop_triangles(); t = len(m.loop_triangles); W = np.array(o.matrix_world, float); R = np.linalg.inv(W[:3, :3]).T
        co = np.empty(len(m.vertices) * 3, np.float32); m.vertices.foreach_get('co', co); co = co.reshape(-1, 3) @ W[:3, :3].T + W[:3, 3]
        lv = np.empty(len(m.loops), np.int32); m.loops.foreach_get('vertex_index', lv)
        cn = np.empty(len(m.loops) * 3, np.float32); m.corner_normals.foreach_get('vector', cn); cn = cn.reshape(-1, 3) @ R.T; cn /= np.linalg.norm(cn, axis=1, keepdims=True) + 1e-12
        tl = np.empty(t * 3, np.int32); m.loop_triangles.foreach_get('loops', tl); tm = np.empty(t, np.int32); m.loop_triangles.foreach_get('material_index', tm); tl = tl.reshape(-1, 3)
        if np.linalg.det(W[:3, :3]) < 0: tl = tl[:, ::-1]
        ids = [];
        for s in m.materials:
            k = s.name.split('.')[0] if s else 'Body'; ids.append(mats.index(k) if k in mats else (mats.append(k), len(mats) - 1)[1])
        if o.name.startswith('License_Plate'): # from the long European plate to an American one, and no letters on it
            c = co.mean(0); co = (co - c) * [1, .305 / np.ptp(co[:, 1]), .152 / np.ptp(co[:, 2])] + c
        P.append(co[lv[tl]]); N.append(cn[tl]); M.append(np.array(ids or [0])[tm]); O.append(np.full(t, len(objs))); objs.append(o.name)
    P, N, M, O = map(np.concatenate, (P, N, M, O)); keep = ~np.isin(M, [i for i, k in enumerate(mats) if k in ('License_Plate_Black', 'License_Plate_Blue')]); P, N, M, O = P[keep], N[keep], M[keep], O[keep]
    P, N = P[..., [1, 2, 0]], N[..., [1, 2, 0]] # nose along +z, up is +y
    np.savez(f'{out}/{name}.npz', P=P.astype(np.float32), N=N.astype(np.float32), M=M.astype(np.int32), O=O.astype(np.int32), mats=json.dumps(mats), objs=json.dumps(objs)); print(name, len(P), P.min((0, 1)).round(2), P.max((0, 1)).round(2))
