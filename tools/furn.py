# python3 furn.py : free (CC0) household models from Mint -> site/data/furn.bin + site/js/furn_index.js + one shared picture per kind (site/tex/furn_c|n|r.webp)
import bpy,json,numpy as np,cv2,os
G='/home/user/mint/glb/'; T=512; COLS=8
# name: (model, size x y z in metres, triangles). Models face +z.
D=dict(stove=('white-electric-range-stove',(.76,1.12,.70),2600),fridge=('white-top-freezer-refrigerator',(.76,1.68,.76),1600),micro=('countertop-microwave-oven',(.50,.29,.38),1400),toaster=('electric-toaster',(.18,.2,.32),1000),kettle=('electric-kettle',(.17,.25,.22),1200),pot=('stainless-steel-cooking-pot',(.32,.2,.24),1200),rack=('dish-drying-rack',(.46,.22,.32),1800),
 sink=('stainless-steel-kitchen-sink',(.90,.60,.50),2200),toilet=('white-porcelain-toilet',(.40,.76,.70),2600),bin=('step-pedal-kitchen-trash-can',(.3,.6,.34),1200),sofaA=('beige-three-seat-sofa',(2.0,.9,.9),4200),sofaB=('modern-gray-sofa',(2.05,.84,.92),3600),sofaC=('blue-velvet-sofa',(1.95,.86,.88),3200),futon=('futon-sofa-bed',(1.95,.95,.98),4500),recliner=('fabric-recliner-chair',(.88,1.0,.92),3000),
 coffee=('wooden-coffee-table',(1.1,.42,.62),500),tvstand=('tv-stand-cabinet',(1.5,.46,.4),1000),tv=('flat-screen-tv',(1.1,.72,.22),900),shelfA=('wooden-bookshelf',(.8,1.8,.3),500),shelfB=('tall-white-bookcase',(.95,1.75,.32),4000),chair=('wooden-dining-chair',(.45,.92,.5),1300),table=('oak-dining-table',(1.3,.74,.8),500),highchair=('wooden-high-chair',(.5,1.0,.6),2200),
 bedA=('double-bed-with-headboard',(1.5,.95,2.02),3600),bedB=('upholstered-queen-bed',(1.58,1.12,2.08),4000),bedC=('wooden-platform-bed',(1.6,.82,2.05),3000),bedM=('single-metal-bed-frame',(1.0,1.0,2.0),4500),bunk=('wooden-bunk-bed',(1.05,1.6,2.0),3500),bedK=('childrens-wooden-bed',(.95,.72,1.95),2600),chest=('chest-of-drawers',(.8,1.0,.48),1800),lamp=('bedside-table-lamp',(.3,.47,.3),1800),side=('wooden-side-table',(.45,.55,.45),500),crib=('wooden-baby-crib',(1.28,.98,.72),2600),
 desk=('white-computer-desk',(1.2,.76,.6),700),office=('office-desk-chair',(.66,1.12,.66),3600),laptop=('open-laptop-computer',(.33,.22,.30),900),floorlamp=('modern-floor-lamp',(.42,1.58,.42),1300),teddy=('brown-teddy-bear',(.30,.36,.25),2400),elephant=('plush-elephant-toy',(.30,.28,.27),2000),train=('wooden-toy-train',(.16,.18,.26),1800),castle=('toy-castle-playset',(.46,.39,.39),2600),cubes=('wooden-cube-storage-shelf',(1.12,1.1,.38),1200),
 monstera=('potted-monstera-plant',(.72,1.12,.78),5000),snake=('potted-snake-plant',(.30,.78,.26),2600),lily=('potted-peace-lily',(.5,.85,.5),5000),spider=('spider-plant-in-pot',(.42,.36,.42),4200),books=('stack-of-books',(.25,.17,.17),700),shoes=('pair-of-shoes',(.22,.11,.28),2400),bag=('school-backpack',(.32,.46,.26),2400),basket=('wicker-laundry-basket',(.44,.52,.38),1200),washer=('front-load-washing-machine',(.6,.86,.6),1800),towel=('folded-bath-towel',(.36,.13,.36),1200),shoerack=('wooden-shoe-rack',(.8,.38,.32),900),
 stroller=('baby-stroller',(.55,1.05,.92),5500),clock=('round-classroom-wall-clock',(.30,.30,.06),1000),trike=('kids-tricycle',(.48,.58,.68),3200),coffeemk=('drip-coffee-maker',(.2,.32,.24),1400),vacuum=('canister-vacuum-cleaner',(.34,1.0,.95),2600),tap=('chrome-bathroom-faucet',(.13,.18,.17),1200),helmet=('bicycle-helmet',(.2,.18,.28),1600),dozer=('toy-bulldozer',(.18,.17,.28),2200),kidset=('childrens-table-and-chairs',(1.15,.56,.62),1400),bike=('city-commuter-bicycle',(.6,1.05,1.75),7000),lawnchair=('folding-lawn-chair',(.58,.85,.62),2000),panel=('paper-towel-roll',(.13,.28,.13),500))
D={k:v for k,v in D.items() if os.path.exists(G+v[0]+'.glb')};N=len(D);R=-(-N//COLS);A={k:np.full((R*T,COLS*T,3),q,'f4') for k,q in(('c',.5),('n',.5),('r',.5))};out={};buf=[];off=0;out_area={}
def px(im):
    w,h=im.size;a=np.empty(w*h*4,'f4');im.pixels.foreach_get(a);a=a.reshape(h,w,4)[::-1];return cv2.resize(a,(T,T),interpolation=cv2.INTER_AREA)
for i,(name,(src,size,tris)) in enumerate(D.items()):
    bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=G+src+'.glb');O=[o for o in bpy.context.scene.objects if o.type=='MESH'];total=sum(len(o.data.polygons) for o in O);r,c=divmod(i,COLS);V=[];mats={m.name for o in O for m in o.data.materials}
    for o in O:
        w=o.modifiers.new('w','WELD');w.merge_threshold=2e-4
        if total>tris: d=o.modifiers.new('d','DECIMATE');d.ratio=tris/total
        m=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh();m.calc_loop_triangles();n=len(m.loops);M=np.array(o.matrix_world);co=np.empty(len(m.vertices)*3,'f4');m.vertices.foreach_get('co',co);co=co.reshape(-1,3)@M[:3,:3].T+M[:3,3];vi=np.empty(n,'i4');m.loops.foreach_get('vertex_index',vi)
        nn=np.array([x.vector for x in m.corner_normals],'f4')@np.linalg.inv(M[:3,:3]);uv=np.empty(n*2,'f4');m.uv_layers.active.data.foreach_get('uv',uv);uv=uv.reshape(-1,2);t=np.array([t.loops for t in m.loop_triangles]).ravel();V.append(np.c_[co[vi][t],nn[t],uv[t]])
    V=np.concatenate(V);p=V[:,[0,2,1]]*[1,1,-1];q=V[:,[3,5,4]]*[1,1,-1];lo,hi=p.min(0),p.max(0);s=np.array(size)/(hi-lo);p=(p-[(lo[0]+hi[0])/2,lo[1],(lo[2]+hi[2])/2])*s;q=q/s;q/=np.maximum(np.linalg.norm(q,axis=1,keepdims=True),1e-6)
    uv=V[:,6:8];span=(uv.min(0),uv.max(0));uv=uv.reshape(-1,3,2);uv=(uv-np.floor(uv.mean(1,keepdims=True))).reshape(-1,2).clip(.003,.997);uv=np.c_[(c+uv[:,0])/COLS,1-(r+1-uv[:,1])/R]
    W,ix=np.unique(np.c_[p.round(4),(q*127).round(),uv.round(5)],axis=0,return_inverse=True);ix=ix.ravel();assert len(W)<65536
    parts=[W[:,:3].astype('<f4').tobytes(),W[:,3:6].clip(-127,127).astype('i1').tobytes(),W[:,6:8].astype('<f4').tobytes(),ix.astype('<u2').tobytes()];o0=off
    for b in parts: b+=b'\0'*(-len(b)%4);buf.append(b);off+=len(b)
    out[name]=[o0,len(W),len(ix),*size]
    mt=next(m for o in O for m in o.data.materials);N_=mt.node_tree.nodes;P=next(n for n in N_ if n.type=='BSDF_PRINCIPLED')
    def up(k):
        Q=[l.from_node for l in P.inputs[k].links];j=0
        while Q and j<30:
            n=Q.pop(0);j+=1
            if n.type=='TEX_IMAGE': return n.image
            Q+=[l.from_node for z in n.inputs for l in z.links]
    sl=np.s_[r*T:(r+1)*T,c*T:(c+1)*T];a=up('Base Color')
    if a: A['c'][sl]=px(a)[...,:3]
    else: A['c'][sl]=np.array(P.inputs['Base Color'].default_value[:3])**(1/2.2)
    a=up('Normal');A['n'][sl]=px(a)[...,:3] if a else (.5,.5,1)
    a=up('Roughness');q_=px(a) if a else None;A['r'][sl]=np.dstack([np.ones((T,T)),q_[...,1],q_[...,2]]) if a else (1,P.inputs['Roughness'].default_value,P.inputs['Metallic'].default_value)
    print(name,len(ix)//3,'tris',len(W),'verts uv',np.round(span,2).tolist(),'mats',len(mats),flush=True)
open('site/data/furn.bin','wb').write(b''.join(buf));open('site/js/furn_index.js','w').write('// Written by furn.py: where each household model lies in data/furn.bin (start, points, indices, size in metres).\nexport const FURN='+json.dumps(out,separators=(',',':'))+';\n')
for k,z,q in(('c',1,84),('n',2,82),('r',4,82)):
    a=A[k];a=cv2.resize(a,None,fx=1/z,fy=1/z,interpolation=cv2.INTER_AREA);cv2.imwrite(f'site/tex/furn_{k}.webp',(a[...,::-1]*255+.5).clip(0,255).astype('u1'),[cv2.IMWRITE_WEBP_QUALITY,q])
print(N,'models',off,'bytes')
