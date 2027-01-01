"""Hoodie film for the site. The source model is only read, never changed.
blender -b VYR_hoodie_3D_model.blend -P film.py -- OUT JOB
JOB: hem (before/after check) | keys-L | keys-P (quick look at each stop) | film-L | film-P (all frames) | stills-L | stills-P (sharp stops and glow passes)
L = landscape, for computers. P = portrait, for phones."""
import bpy,sys,math,mathutils,os,time,numpy as np
OUT,JOB=sys.argv[sys.argv.index("--")+1:][:2]; os.makedirs(OUT,exist_ok=True); NV=mathutils.Vector; S=bpy.context.scene; cam=S.camera; rig=bpy.data.objects["rig"]
pr=bpy.context.preferences.addons["cycles"].preferences; pr.compute_device_type="OPTIX"; pr.get_devices(); [setattr(d,"use",d.type=="OPTIX") for d in pr.devices]
S.cycles.device="GPU"; S.cycles.use_denoising=True; S.cycles.denoiser="OPTIX"; S.cycles.use_adaptive_sampling=True; S.cycles.adaptive_threshold=.02; S.render.use_persistent_data=True
S.render.film_transparent=True; S.render.image_settings.file_format="PNG"; S.render.image_settings.color_mode="RGBA"; S.render.image_settings.compression=15; bpy.data.objects["backdrop"].visible_camera=False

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

# camera stops: angle of the lights, direction from target to camera (angle, height), distance, target, frame shift x/y, f-stop (0 = all sharp)
#            deg  elev  dist  target              shift L        shift P      f
K=[dict(a=0,  e=.055,d=2.72,t=(0,0,1.205),      L=(0,0),       P=(0,-.06),  f=0),
   dict(a=17, e=.27, d=.98, t=(0,-.05,1.45),    L=(-.16,.02),  P=(0,-.10),  f=7),
   dict(a=47, e=.10, d=.64, t=(.285,-.147,.925),L=(.15,0),     P=(0,-.14),  f=8),
   dict(a=180,e=.055,d=2.02,t=(0,0,1.215),      L=(-.22,0),    P=(0,-.16),  f=0),
   dict(a=360,e=.055,d=2.75,t=(0,0,1.205),      L=(.34,0),     P=(0,-.52),  f=0)]
DP=[2.72,1.08,.70,2.30,3.3]; SEG=[24,30,44,40]; N=sum(SEG)+1; STOP=[0,24,54,98,138]
def at(a,b,u,o):
    w=u*u*(3-2*u); mix=lambda x,y:x+(y-x)*w; A,B=K[a],K[b]; r=math.radians(mix(A["a"],B["a"])); da,db=(A["d"],B["d"]) if o=="L" else (DP[a],DP[b]); bump=math.sin(math.pi*u)
    d=math.exp(mix(math.log(da),math.log(db)))*(1+(.16 if a==1 else .22 if a==2 else 0)*bump)
    t=NV([mix(x,y) for x,y in zip(A["t"],B["t"])]); e=mix(A["e"],B["e"]); cam.location=t+NV((math.sin(r)*math.cos(e),-math.cos(r)*math.cos(e),math.sin(e)))*d
    cam.rotation_euler=(t-cam.location).to_track_quat("-Z","Y").to_euler(); c=cam.data; c.lens=100; c.sensor_fit="VERTICAL" if o=="L" else "HORIZONTAL"; c.sensor_width=c.sensor_height=36
    c.shift_x,c.shift_y=[mix(x,y) for x,y in zip(A[o],B[o])]; iv=mix(1/A["f"] if A["f"] else 0,1/B["f"] if B["f"] else 0); c.dof.use_dof=iv>.01; c.dof.focus_distance=d; c.dof.aperture_fstop=1/max(iv,.01); rig.rotation_euler=(0,0,r)
def frame(i,o):
    for a in range(4):
        if i<=STOP[a+1]: return at(a,a+1,(i-STOP[a])/SEG[a],o)
def go(name,w,h,spp):
    p=f"{OUT}/{name}.png"
    if os.path.exists(p): return
    S.render.resolution_x,S.render.resolution_y,S.render.resolution_percentage=w,h,100; S.cycles.samples=spp; S.render.filepath=p; t=time.time(); bpy.ops.render.render(write_still=True); print("DONE",name,round(time.time()-t,1),flush=True)
def glow(which):        # lights out, only one print shines
    for o in S.objects: o.hide_render=o.hide_render or o.type=="LIGHT"
    S.world.node_tree.nodes["Background"].inputs[1].default_value=0
    for m in bpy.data.materials:
        P=m.use_nodes and m.node_tree.nodes.get("Principled BSDF")
        if not P: continue
        T,L=m.node_tree.nodes,m.node_tree.links; E=P.inputs["Emission Strength"]; im={n.image.name:n for n in T if n.type=="TEX_IMAGE" and n.image}
        for l in list(E.links): L.remove(l)
        E.default_value=0
        if "ink2.png" in im:
            if which=="ink": L.new(im["ink2.png"].outputs[0],E); P.inputs["Emission Color"].default_value=(.085,.235,1,1)
            else: q=T.new("ShaderNodeMath"); q.operation="SUBTRACT"; q.use_clamp=True; L.new(im["red.png"].outputs[0],q.inputs[0]); L.new(im["ink2.png"].outputs[0],q.inputs[1]); L.new(q.outputs[0],E); P.inputs["Emission Color"].default_value=(.85,.006,.014,1)
if JOB=="hem":
    def see(tag):
        for g in(0,40,180): at(0,0,0,"L"); r=math.radians(g); t=NV((0,0,.97)); cam.data.shift_x=0; cam.location=t+NV((math.sin(r),-math.cos(r),.06))*1.5; cam.rotation_euler=(t-cam.location).to_track_quat("-Z","Y").to_euler(); rig.rotation_euler=(0,0,r); go(f"hem_{tag}_{g}",640,480,32)
    see("before"); flatten_hem(); see("after"); sys.exit()
flatten_hem(); job,o=JOB.split("-"); SZ=dict(L=(1440,900),P=(720,1440))[o]; BIG=dict(L=(2560,1600),P=(1170,2340))[o]
if job=="keys": [(frame(i,o),go(f"k{o}{i:03d}",SZ[0]//2,SZ[1]//2,24)) for i in STOP+[12,39,65,76,118]]
if job=="film": [(frame(i,o),go(f"{o}{i:03d}",*SZ,64)) for i in range(N)]
if job=="stills":
    for i in STOP: frame(i,o); go(f"big{o}{i:03d}",*BIG,128)
    frame(98,o); glow("ink"); go(f"ink{o}",*BIG,64); glow("heart"); go(f"heart{o}",*BIG,64)
