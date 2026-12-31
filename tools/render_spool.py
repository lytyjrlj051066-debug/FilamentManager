"""Build FilamentManager's two compositing layers. Standalone Blender 5.3 script.

Only run in a NEW background process with --factory-startup. No other input assets
or Python packages required. --proof enables synthetic CSS reference tests.
"""
import bpy, bmesh, os, sys, json, time, argparse, zlib, struct
import numpy as np
from math import cos, sin, pi, tau, radians
from mathutils import Vector
from pathlib import Path
args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
if not bpy.app.background:
    raise RuntimeError("Use only a fresh background Blender process.")
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'audit'/'spool')
parser.add_argument('--proof',action='store_true')
parser.add_argument('--reuse',action='store_true',help='Reuse this run’s saved calibration passes')
params=parser.parse_args(args)
dst=params.out.resolve()
audit=dst/'proofs'
bakes=dst/'bakes'
bakes.mkdir(parents=True,exist_ok=True)
if params.proof: audit.mkdir(parents=True,exist_ok=True)
if bpy.data.filepath:
    raise RuntimeError("Start a blank background process, without any .blend argument.")
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system='METRIC'
scene.unit_settings.scale_length=.1
scene.name="Studio | Filament"
scene.render.engine='CYCLES'
scene.render.threads_mode='FIXED'
scene.render.threads=12
scene.render.film_transparent=True
scene.render.resolution_x=480
scene.render.resolution_y=536
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.render.image_settings.color_mode='RGBA'
scene.render.image_settings.compression=22
scene.render.image_settings.color_depth='8'
scene.render.dither_intensity=0.0
scene.render.use_persistent_data=True
scene.cycles.samples=42
scene.cycles.use_denoising=True
scene.cycles.max_bounces=4
scene.cycles.diffuse_bounces=2
scene.cycles.glossy_bounces=2
scene.cycles.use_adaptive_sampling=True
scene.cycles.adaptive_threshold=.023
scene.view_settings.view_transform='Khronos PBR Neutral'
scene.view_settings.exposure=-.15


def collection(name):
    cl=bpy.data.collections.new('COL_'+name)
    scene.collection.children.link(cl)
    return cl
shell=collection('Graphite')
cable=collection('Filament')
lights=collection('Lights')
cameras=collection('Cameras')
cut=collection('Construction')
def item(cl,name,data):
    ob=bpy.data.objects.new(name,data)
    cl.objects.link(ob)
    return ob
def rgb(code):
    lin=lambda v:v/12.92 if v<.04045 else ((v+.055)/1.055)**2.4
    return tuple(lin(int(code[i:i+2],16)/255) for i in (0,2,4))+(1.,)
def mat(name,color,rough=.38,metal=0,spec=.40):
    m=bpy.data.materials.new('MAT_'+name)
    if not m.use_nodes:m.use_nodes=True
    s=m.node_tree.nodes.get('Principled BSDF')
    m.diffuse_color=s.inputs['Base Color'].default_value=rgb(color)
    s.inputs['Roughness'].default_value=rough
    s.inputs['Metallic'].default_value=metal
    s.inputs['Specular IOR Level'].default_value=spec
    return m
graph=mat('Carbon','24272B',.39,.05,.34)
rim=mat('Rim','1B1D20',.275,.14,.37)
inner=mat('Inner','14161A',.48,.02,.24)
bright=mat('Ring','494A4D',.3,.3)
mark=mat('Index','DAC5A0',.31,.34)
wire=mat('PLA','DE3F32',.305,.025,.34)

def geometry(name,verts,faces,m,cl,smooth=True):
    me=bpy.data.meshes.new(name)
    me.from_pydata(verts,[],faces)
    bm=bmesh.new();bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
    assert not sum(1 for e in bm.edges if not e.is_manifold),name
    bm.to_mesh(me);bm.free();me.update()
    me.materials.append(m)
    if smooth:me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    return item(cl,'SM_'+name,me)
def ring(name,profile,m,cl=shell,n=192,end=None,start=0,smooth=True):
    v=[];f=[]
    count=n+1 if end is not None else n
    for x,r in profile:
        for j in range(count):
            a=start+(end-start if end is not None else tau)*j/n
            v.append((x,r*cos(a),r*sin(a)))
    for i,_ in enumerate(profile):
        a=i*count;b=((i+1)%len(profile))*count
        for j in range(n):
            k=(j+1)%count
            f.append((a+j,a+k,b+k,b+j))
    if end is not None:
        for l in (0,n): f.append(tuple(i*count+l for i in range(len(profile))))
    return geometry(name,v,f,m,cl,smooth)
def rect(x,y,r,s):
    return [(x,s),(y,s),(y,r),(x,r)]
def soften(ob,width,steps=3):
    b=ob.modifiers.new("Moulded bevel",'BEVEL')
    b.width=width;b.segments=steps;b.limit_method='ANGLE';b.angle_limit=.37;b.harden_normals=True
    wn=ob.modifiers.new('Face weighted normals','WEIGHTED_NORMAL')
    wn.keep_sharp=True
    return ob

# Real apertures through both flanges, in staggered circular tracks.
v=[];f=[]
for k,(radius,n,r) in enumerate(((.536,17,.047),(.678,22,.052),(.824,27,.0515))):
    for j in range(n):
        a=tau*(j+.48*(k%2))/n+.035
        off=len(v)
        for x in (-.5,.5):
            for h in range(24):v.append((x,radius*cos(a)+r*cos(tau*h/24),radius*sin(a)+r*sin(tau*h/24)))
        for h in range(24):
            nh=(h+1)%24
            f.append((off+h,off+nh,off+24+nh,off+24+h))
        f.extend([tuple(off+i+t for i in range(24)) for t in (0,24)])
borer=geometry('VentDrill',v,f,graph,cut,False)
borer.hide_render=True;borer.hide_set(True);borer.display_type='WIRE'
for side,sgn in [('Face',1),('Back',-1)]:
    def band(title,a,b,r,s,m,w=0):
        ob=ring(side+'_'+title,rect(sgn*a,sgn*b,r,s),m,smooth=False)
        return soften(ob,w) if w else ob
    flange=band('Plate',.36,.39,.254,.993,graph)
    punch=flange.modifiers.new('Vent openings','BOOLEAN')
    punch.object=borer;punch.operation='DIFFERENCE';punch.solver='MANIFOLD'
    soften(flange,.0075,3)
    band('Lip',.352,.432,.949,1.,rim,.012)
    band('Step',.386,.399,.905,.934,inner,.005)
    band('Edge',.392,.399,.897,.904,bright,.0022)
    band('Hub',.379,.422,.249,.424,rim,.010)
    band('InnerRing',.417,.435,.245,.284,graph,.0075)
    band('OuterRing',.417,.428,.393,.419,graph,.005)
    band('IndexRing',.421,.423,.31,.317,bright,.0006)
    band('Ridge',.387,.399,.44,.45,bright,.003)
    for j in range(3):
        begin=2.08+j*.113
        tick=ring(side+'_Index_'+str(j),rect(sgn*.422,sgn*.425,.337,.379),mark,n=6,start=begin,end=begin+.055,smooth=False)
        soften(tick,.001)
soften(ring('Drum',rect(-.419,.419,.244,.31),inner,smooth=False),.005)
# Wound strands with flattened lay and side-on coiling visible between the vents.
profile=[]
pitch=.72/39
for i in range(39):
    for h in range(8):
        t=h/8
        profile.append((-.36+(i+t)*pitch,.869+.007*(max(0,1-(2*t-1)**2)**.5)))
# Rounded strands also run down the visible sides behind the ventilation holes.
endgrain=[]
for i in range(30):
    for h in range(5):
        t=h/5
        endgrain.append((.354+.0045*(max(0,1-(2*t-1)**2)**.5),.329+(i+t)*.018))
profile.extend([(.36,.869),*reversed(endgrain),(.354,.315),(-.354,.315)])
profile.extend([(-x,r) for x,r in endgrain])
roll=ring('LayeredPLA',profile,wire,cable,n=196)
# Studio camera with generous long lens.
def orient(ob):
    ob.rotation_euler=(-Vector(ob.location)).to_track_quat('-Z','Y').to_euler()
cam=item(cameras,'CAM_Reel',bpy.data.cameras.new('CAM_Reel'))
cam.location=(4.65,-7.15,2.68);orient(cam)
cam.data.type='ORTHO';cam.data.ortho_scale=2.29
scene.camera=cam
def area(name,loc,energy,w,h,c):
    data=bpy.data.lights.new('LGT_'+name,'AREA')
    ob=item(lights,'LGT_'+name,data)
    ob.location=loc;orient(ob);data.energy=energy;data.shape='RECTANGLE';data.size=w;data.size_y=h;data.color=c
area('Softbox',(-2,-3.8,5.1),392,4.8,3.8,(1,.962,.93))
area('FaceFill',(4.4,-1.8,2.5),240,4.2,2.0,(.90,.94,1))
area('TopRim',(0,3.1,3.5),660,3.5,1.5,(.83,.90,1))
area('LeftStrip',(-4,-1.3,.25),144,3.8,1.1,(1,.88,.80))
area('RightStrip',(4.5,1.6,-.2),68,1.0,3.2,(1,.94,.90))
area('GraphiteBounce',(2.5,3.65,-.36),31,3.5,2.35,(.94,.96,1))
world=scene.world or bpy.data.worlds.new('Studio')
scene.world=world
if not world.use_nodes:world.use_nodes=True
bg=world.node_tree.nodes.get('Background')
bg.inputs[0].default_value=(.78,.81,.86,1)
bg.inputs[1].default_value=.26
bpy.context.view_layer.update()
graph_eval=bpy.context.evaluated_depsgraph_get()
tris=sum(len(o.evaluated_get(graph_eval).data.loop_triangles) for o in scene.objects if o.type=='MESH' and not o.hide_render)

palette = ['000000','FFFFFF','DE3F32','3288C2','F8B71D','6E726B','353945','F3E9D7','8B62B4','A1BAB0']
if params.proof: palette += ['E992A5','F5792C','13DCAA']
width,height=scene.render.resolution_x,scene.render.resolution_y
def capture(key):
    f=bakes/(key+'.png')
    if not (params.reuse and f.is_file()):
        wire.diffuse_color=wire.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=rgb(key)
        scene.render.filepath=str(f)
        bpy.ops.render.render(write_still=True)
    img=bpy.data.images.load(str(f),check_existing=False)
    img.alpha_mode='CHANNEL_PACKED'
    img.colorspace_settings.name='Non-Color'
    assert tuple(img.size)==(width,height) and img.channels==4
    frame=np.empty(width*height*4,dtype=np.float32)
    img.pixels.foreach_get(frame)
    bpy.data.images.remove(img)
    return frame.reshape((height,width,4))[::-1].copy()
frames={key:capture(key) for key in palette}

# All values are in display-referred sRGB, matching ordinary CSS source-over.
# Each pixel is fit as b.rgb + k * paint.rgb. Clamp constraints on b and k keep
# both layers valid for any color, including pure white and pure black.
def paint(key):
    return np.asarray([int(key[i:i+2],16) for i in (0,2,4)],np.float32)/255.
def fit():
    colors=palette[:10]
    x=np.stack([paint(k) for k in colors])[:,None,None,:]
    y=np.stack([frames[k][:,:,:3] for k in colors])
    w=np.array([.7,.92,1.1,1.10,1.15,.65,.65,.8,1.,.5],np.float32)[:,None,None,None]
    w/=w.sum()
    mean_x=(x*w).sum(axis=0)
    mean_y=(y*w).sum(axis=0)
    xx=(w*x*x).sum(axis=0)
    xy=(w*x*y).sum(axis=0)
    cross=xy-mean_x*mean_y
    var=xx-mean_x*mean_x
    k=np.clip(cross.sum(2)/var.sum(2),0.,1.)[:,:,None]
    for _ in range(5):
        free=mean_y-k*mean_x
        lo=free<0
        hi=free>(1.-k)
        # For a constrained intercept, fit along the corresponding box edge.
        num=np.where(lo,xy,np.where(hi,xy-mean_x-mean_y+1,cross))
        den=np.where(lo,xx,np.where(hi,xx-2*mean_x+1,var))
        k=np.clip(num.sum(2)/den.sum(2),0.,1.)[:,:,None]
    k[k<.018]=0
    b=np.clip(mean_y-k*mean_x,0,1.-k)
    a=np.median(np.stack([frames[m][:,:,3:] for m in colors]),axis=0)
    cover=a*(1.-k)
    front_rgb=np.divide(a*b,cover,out=np.zeros_like(b),where=(cover>.000001))
    front=np.concatenate([front_rgb,cover],axis=2)
    matte=np.divide(a*k,1.-cover,out=np.zeros_like(k),where=(cover<.999999))
    # Extend the fill slightly beneath solid rim faces to avoid a hairline
    # alpha gap when both layers are separately reduced for thumbnails.
    def fold(values,op,passes):
        r=values.copy()
        for _ in range(passes):
            for axis in (0,1):
                r=op(op(np.roll(r,1,axis),np.roll(r,-1,axis)),r)
        return r
    inside=fold(a,np.minimum,6)>.9999
    pad=fold(matte,np.maximum,9)>.998
    matte[inside & pad]=1.
    return front,matte,k

def quantize(x):
    return np.clip(np.rint(x*255),0,255).astype(np.uint8)
def write_png(file,arr):
    # Losslessly pack the computed channels without a second color transform.
    px=quantize(arr)
    h,w,ch=px.shape
    assert ch in (2,3,4)
    def chunk(kind,value):
        return (struct.pack('>I',len(value))+kind+value+
                struct.pack('>I',zlib.crc32(kind+value)&0xffffffff))
    header=struct.pack('>IIBBBBB',w,h,8,{2:4,3:2,4:6}[ch],0,0,0)
    now=px.astype(np.int16)
    above=np.zeros_like(now);above[1:]=now[:-1]
    left=np.zeros_like(now);left[:,1:]=now[:,:-1]
    diagonal=np.zeros_like(now);diagonal[1:,1:]=now[:-1,:-1]
    pa=np.abs(above-diagonal)
    pb=np.abs(left-diagonal)
    pc=np.abs(left+above-2*diagonal)
    paeth=np.where((pa<=pb)&(pa<=pc),left,np.where(pb<=pc,above,diagonal))
    choices=np.stack((now,now-left,now-above,now-((left+above)//2),now-paeth)).astype(np.uint8)
    filters=np.abs(choices.view(np.int8).astype(np.int16)).sum(axis=(2,3)).argmin(axis=0)
    raw=b''.join(bytes([int(e)])+choices[e,i].tobytes() for i,e in enumerate(filters))
    file.write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',header)+chunk(b'IDAT',zlib.compress(raw,9))+chunk(b'IEND',b''))

surface,matte,response=fit()
write_png(dst/'spool-mask.png',np.concatenate([np.ones_like(matte),matte],axis=2))
write_png(dst/'spool-surface.png',surface)
ink=quantize(surface)/255.
mask=quantize(matte)/255.
def compose(color):
    fore=ink[:,:,3:]
    back=mask*(1.-fore)
    alpha=fore+back
    mix=np.divide(ink[:,:,:3]*fore+color*back,alpha,out=np.zeros_like(ink[:,:,:3]),where=(alpha>0))
    return np.concatenate((mix,alpha),axis=2)
report={'ok':True,'sizes':{k:(dst/k).stat().st_size for k in ('spool-mask.png','spool-surface.png')},
        'geometry_triangles':tris,'template_size':[width,height]}
if params.proof:
    tests={}
    zone=response[:,:,0]>.24
    for color in palette:
        composed=compose(paint(color))
        actual=frames[color]
        diff=np.abs(composed[:,:,:3]-actual[:,:,:3])[zone]*255.
        tests[color]={'average_error_levels':round(float(diff.mean()),2),'p95_error_levels':round(float(np.quantile(diff,.95)),2)}
        write_png(audit/('proof-'+color+'.png'),composed)
    x=np.linspace(0.,1.,width)[None,:,None]
    y=np.linspace(0.,1.,height)[:,None,None]
    f=np.clip(.67*x+.74*y-.14,0,1)
    mix1=np.clip(f*2,0,1)
    mix2=np.clip(f*2-1,0,1)
    grad=paint("DE3F32")*(1.-mix1)+paint("FFB90F")*(mix1-mix2)+paint("1974D2")*mix2
    write_png(audit/'proof-gradient.png',compose(grad))
    report['tests']=tests
    (audit/'render-report.json').write_text(json.dumps(report,indent=2),encoding='utf8')
print('@@JSON@@'+json.dumps(report))
