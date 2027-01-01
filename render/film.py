"""Hoodie film for the site: one night, one light switch. The source model is only read, never changed.
blender -b VYR_hoodie_3D_model.blend -P film.py -- OUT JOB
JOB: keys-L | keys-P (quick look) | film-L | film-P [FROM TO] (all frames) | stills-L | stills-P (sharp stops, edge-only and glow passes) | macro (hood, cuff, waistband, size guide, share image)
L = landscape, for computers. P = portrait, for phones."""
import bpy,sys,math,mathutils,os,time,numpy as np
A_=sys.argv[sys.argv.index("--")+1:]; OUT,JOB=A_[:2]; os.makedirs(OUT,exist_ok=True); NV=mathutils.Vector; S=bpy.context.scene; cam=S.camera; rig=bpy.data.objects["rig"]
pr=bpy.context.preferences.addons["cycles"].preferences; pr.compute_device_type="OPTIX"; pr.get_devices(); [setattr(d,"use",d.type=="OPTIX") for d in pr.devices]
S.cycles.device="GPU"; S.cycles.use_denoising=True; S.cycles.denoiser="OPTIX"; S.cycles.use_adaptive_sampling=True; S.cycles.adaptive_threshold=.02; S.render.use_persistent_data=True
S.render.film_transparent=True; S.render.image_settings.file_format="PNG"; S.render.image_settings.color_mode="RGBA"; S.render.image_settings.compression=15
bpy.data.objects["backdrop"].hide_render=True      # its pale walls were bouncing grey light onto the navy

def flatten_hem():      # the sides flare just above the waistband: ease them back to the line of the body
    obs=[bpy.data.objects[n] for n in("body","pocket","stitches")]; C=[]
    for o in obs: v=np.empty(len(o.data.vertices)*3,np.float32); o.data.vertices.foreach_get("co",v); C.append(v.reshape(-1,3))
    b=C[0]; Z=np.arange(.88,1.041,.0025); k=np.hanning(13)[1:-1]; k/=k.sum(); ss=lambda t:np.clip(t,0,1)**2*(3-2*np.clip(t,0,1))
    for s in(-1,1):
        m=(b[:,0]*s>.08)&(b[:,0]*s<.215); W=np.array([(b[m&(np.abs(b[:,2]-z)<.004),0]*s).max() for z in Z]); base=np.interp(Z,[.908,1.0],[np.interp(.908,Z,W),np.interp(1.0,Z,W)])+.003
        f=np.convolve(np.pad(np.minimum(1,base/W),5,mode="edge"),k,"valid"); f=1-(1-f)*ss((Z-.900)/.014)*ss((1.012-Z)/.03)      # no change at either end, so no crease
        for v in C:
            x=v[:,0]*s; t=np.clip((x-.09)/.08,0,1); t=t*t*(3-2*t); i=(x>.09)&(x<.215)&(v[:,2]>.885)&(v[:,2]<1.03); v[i,0]*=1+(np.interp(v[i,2],Z,f)-1)*t[i]
    for o,v in zip(obs,C): o.data.vertices.foreach_set("co",v.ravel()); o.data.update()


# ---------- cloth: bluer navy, a little more nap
NAVY=(.0062,.0115,.036)
for m in bpy.data.materials:
    P=m.use_nodes and m.node_tree.nodes.get("Principled BSDF")
    if not P: continue
    c=m.node_tree.nodes.get("Color")
    if c: c.outputs[0].default_value=(*NAVY,1)
    if m.name in("cord","thread"): P.inputs["Base Color"].default_value=(*[x*1.25 for x in NAVY],1)
    if m.name not in("metal","studio"): P.inputs["Sheen Weight"].default_value=.13; P.inputs["Sheen Roughness"].default_value=.4; P.inputs["Sheen Tint"].default_value=(.5,.68,1,1)
S.view_settings.view_transform="AgX"; S.view_settings.look="AgX - Medium High Contrast"; S.view_settings.exposure=.35

# ---------- light: one hard flash, two blue edges, almost nothing else
for o in [o for o in S.objects if o.type=="LIGHT"]: o.hide_render=True
W=S.world.node_tree.nodes["Background"].inputs; W[0].default_value=(.35,.5,1,1)
def lamp(name,loc,aim,sx,sy,col):
    d=bpy.data.lights.new(name,"AREA"); d.shape="RECTANGLE"; d.size,d.size_y=sx,sy; d.color=col; o=bpy.data.objects.new(name,d); S.collection.objects.link(o); o.parent=rig; o.location=loc; o.rotation_euler=(NV(aim)-NV(loc)).to_track_quat("-Z","Y").to_euler(); return d
r=math.radians; C=(0,0,1.2); pol=lambda az,el,d:(-math.sin(r(az))*math.cos(r(el))*d,-math.cos(r(az))*math.cos(r(el))*d,1.2+math.sin(r(el))*d)
KEY=lamp("key",pol(38,34,3.2),C,.28,.28,(1,.97,.94)); EL=lamp("edgeL",pol(142,18,2.3),C,.22,1.9,(.16,.36,1)); ER=lamp("edgeR",pol(-142,18,2.3),C,.22,1.9,(.16,.36,1)); FILL=lamp("fill",pol(-30,10,3.6),C,2.6,2.6,(.55,.7,1))
def light(key=1,edge=1,fill=1): KEY.energy=185*key; EL.energy=ER.energy=190*edge; FILL.energy=9*fill; W[1].default_value=.03*fill

# ---------- film: frames 0-96 turn to the back, -124 push in, -150 pull out on blue, -230 turn to the front
T1,T2,T3,T4=96,124,150,230; N=T4+1; STOP=[0,T1,T2,T3,T4]
ramp=lambda u,k=.25:(u*u/(2*k) if u<k else u-k/2 if u<1-k else 1-k-(1-u)**2/(2*k)+0)/(1-k) if u<1-k else 1-((1-u)**2/(2*k))/(1-k)
ss=lambda u:u*u*(3-2*u)
#        dist  target z  shift x  shift y
CAM=dict(P=[(1.92,1.195,0,.11),(1.95,1.195,0,.0),(1.18,1.235,0,-.32),(2.55,1.195,0,-.335)],
         L=[(2.72,1.205,0,0),(2.72,1.205,0,0),(1.52,1.215,-.30,0),(2.75,1.205,.34,0)])
def frame(i,o):
    c=CAM[o]; mix=lambda a,b,w:[x+(y-x)*w for x,y in zip(a,b)]; lag=0
    if i<=T1: u=i/T1; w=ramp(u); q=mix(c[0],c[1],ss(u)); a=180*w; lag=-70*math.sin(math.pi*w); f=1
    elif i<=T2: u=(i-T1)/(T2-T1); q=mix(c[1],c[2],ss(u)); a=180; f=1
    elif i<=T3: u=(i-T2)/(T3-T2); q=mix(c[2],c[3],ss(u)); a=180; f=1+2.2*ss(u)
    else: u=(i-T3)/(T4-T3); w=ramp(u); q=c[3]; a=180+180*w; lag=-45*math.sin(math.pi*w); f=3.2
    light(1,1-.5*abs(math.sin(r(a))),f); aim(a,.055,q[0],(0,0,q[1]),q[2],q[3],o); rig.rotation_euler=(0,0,r(a+lag))
def aim(a,e,d,t,sx,sy,o,fstop=0,roll=0):
    t=NV(t); cam.location=t+NV((math.sin(r(a))*math.cos(e),-math.cos(r(a))*math.cos(e),math.sin(e)))*d; qn=(t-cam.location).to_track_quat("-Z","Y")
    if roll: qn=qn@mathutils.Quaternion((0,0,1),r(roll))
    cam.rotation_euler=qn.to_euler(); c=cam.data; c.lens=100; c.sensor_fit="VERTICAL" if o=="L" else "HORIZONTAL"; c.sensor_width=c.sensor_height=36; c.shift_x,c.shift_y=sx,sy; c.dof.use_dof=bool(fstop); c.dof.focus_distance=d; c.dof.aperture_fstop=fstop or 8
def go(name,w,h,spp):
    p=f"{OUT}/{name}.png"
    if os.path.exists(p): return
    S.render.resolution_x,S.render.resolution_y,S.render.resolution_percentage=w,h,100; S.cycles.samples=spp; S.render.filepath=p; t=time.time(); bpy.ops.render.render(write_still=True); print("DONE",name,round(time.time()-t,1),flush=True)
flatten_hem(); job,o=(JOB+"-").split("-")[:2]; SZ=dict(L=(1920,1200),P=(1080,2160)).get(o); BIG=dict(L=(2560,1600),P=(1170,2340)).get(o)
if job=="keys":
    for i in [0,24,48,72,T1,T2,T3,190,T4]: frame(i,o); go(f"k{o}{i:03d}",SZ[0]//2,SZ[1]//2,32)
    frame(0,o); light(0,1,0); go(f"k{o}edge0",SZ[0]//2,SZ[1]//2,32); frame(T2,o); light(0,1,0); go(f"k{o}edgeB",SZ[0]//2,SZ[1]//2,32)
if job=="film":
    a,b=(int(x) for x in(A_[2:4] or(0,N)))
    for i in range(a,min(b,N),2):      # every second frame: ink.js draws the views in between
        frame(i,o); go(f"{o}{i:03d}",*SZ,64)

def glow(which):        # lights out, one print shines
    light(0,0,0); W[1].default_value=0
    for m in bpy.data.materials:
        P=m.use_nodes and m.node_tree.nodes.get("Principled BSDF")
        if not P: continue
        T,L=m.node_tree.nodes,m.node_tree.links; E=P.inputs["Emission Strength"]; im={n.image.name:n for n in T if n.type=="TEX_IMAGE" and n.image}
        for l in list(E.links): L.remove(l)
        E.default_value=0
        if "ink2.png" in im:
            if which=="ink": L.new(im["ink2.png"].outputs[0],E); P.inputs["Emission Color"].default_value=(.036,.135,.62,1)
            else: q=T.new("ShaderNodeMath"); q.operation="SUBTRACT"; q.use_clamp=True; L.new(im["red.png"].outputs[0],q.inputs[0]); L.new(im["ink2.png"].outputs[0],q.inputs[1]); L.new(q.outputs[0],E); P.inputs["Emission Color"].default_value=(.34,.0015,.006,1)
def heart_point():      # where the heart sits on the cloth, found by looking for it
    glow("heart"); frame(T2,"L"); light(0,0,0); go("_find",360,225,8); im=bpy.data.images.load(f"{OUT}/_find.png"); w,h=im.size; a=np.array(im.pixels[:]).reshape(h,w,4)[:,:,0]; y,x=np.where(a>.3); u,v=(x.mean()+.5)/w,(y.mean()+.5)/h
    bpy.context.view_layer.update(); f=cam.data.view_frame(scene=S); xs=[q.x for q in f]; ys=[q.y for q in f]; d=cam.matrix_world@NV((min(xs)+(max(xs)-min(xs))*u,min(ys)+(max(ys)-min(ys))*v,f[0].z))-cam.matrix_world.translation
    hit,loc,nor,*_=S.ray_cast(bpy.context.evaluated_depsgraph_get(),cam.matrix_world.translation,d.normalized()); assert hit; print("HEART",[round(c,3) for c in loc],flush=True); return loc+nor*.06
def spill(at): d=bpy.data.lights.new("spill","POINT"); d.energy=.3; d.color=(1,.02,.03); d.shadow_soft_size=.03; o=bpy.data.objects.new("spill",d); S.collection.objects.link(o); o.location=at; return o
if job=="stills":
    for i in STOP: frame(i,o); go(f"big{o}{i:03d}",*BIG,128)
    for i,n in((0,"edgeA"),(T2,"edgeB")): frame(i,o); light(0,1,0); go(n+o,*BIG,96)
    GB=(1755,3510) if o=="P" else BIG; at=heart_point(); glow("ink"); frame(T2,o); light(0,0,0); go("ink"+o,*GB,64); glow("heart"); light(0,0,0); spill(at); go("heart"+o,*GB,96)
if job=="macro":
    Q=int(A_[2]) if len(A_)>2 else 100; z=lambda w,h:(w*Q//100,h*Q//100)
    def key(k,az): KEY.color=(.66,.81,1); light(k,.6,1); rig.rotation_euler=(0,0,r(az))
    key(1.1,0); aim(4,.62,.72,(0,-.02,1.475),0,0,"P",5.6); go("hood",*z(1440,1728),128)
    key(1.3,-20); aim(47,.06,.36,(.292,-.15,.905),0,0,"P",0,24); go("cuff",*z(1440,1872),128)
    KEY.color=(1,.97,.94); light(.12,.4,30); rig.rotation_euler=(0,0,r(-35)); aim(0,-.05,.74,(0,-.1,.875),0,0,"P"); go("hem",*z(2400,760),128)
    rig.rotation_euler=(0,0,0); light(1,1,3.2); aim(0,.055,2.72,(0,0,1.205),0,0,"L"); go("front",*z(2560,1600),128)
    at=heart_point(); S.render.film_transparent=True
    glow("ink"); light(0,0,0); aim(180,.03,1.5,(0,.0,1.2),0,0,"L"); go("share_ink",1200,630,64); glow("heart"); light(0,0,0); spill(at); go("share_heart",1200,630,64)
