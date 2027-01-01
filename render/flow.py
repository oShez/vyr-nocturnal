"""python flow.py RENDERS IMG  ->  the film's pictures cropped to the hoodie, img/flowL.webp and img/flowP.webp, and film.js.
The flow sheets say how every part of the cloth moves between one picture and the next: one small map per pair, sideways movement in
the left half of the sheet and up-down in the right half. film.js holds each picture's crop and the sheets' layout."""
import sys,glob,os,math,json,cv2,numpy as np
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
R,O=sys.argv[1:3]; CELL=dict(P=(54,108),L=(96,60)); COLS=12
def read(f):                                                                 # lift the navy, so the cloth has something to follow
    a=cv2.imread(f,cv2.IMREAD_UNCHANGED).astype(np.float32); a=cv2.resize(a,None,fx=2/3 if a.shape[0]>a.shape[1] else .75,fy=2/3 if a.shape[0]>a.shape[1] else .75,interpolation=cv2.INTER_AREA)
    return np.clip(((a[...,:3]*a[...,3:]/255).max(2)/255)**.45*255,0,255).astype(np.uint8)
def one(p):
    a,b=read(p[0]),read(p[1]); d=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); d.setFinestScale(1); f=(d.calc(a,b,None)-d.calc(b,a,None))/2
    f/=np.array([f.shape[1],f.shape[0]],np.float32); w,h=CELL[p[2]]; s=a.shape[1]/w; return cv2.resize(cv2.GaussianBlur(f,(0,0),s/2),(w,h),interpolation=cv2.INTER_AREA)
def crop(f):                                                                 # only the hoodie, with a clear margin, on even pixels
    i=Image.open(f); x,y,X,Y=i.getchannel("A").point(lambda v:255*(v>2)).getbbox(); x,y,X,Y=max(0,x-8)&~1,max(0,y-8)&~1,min(i.width,X+9)&~1,min(i.height,Y+9)&~1
    i.crop((x,y,X,Y)).save(f"{O}/{os.path.basename(f)[:-4]}.webp",quality=46,alpha_quality=70,method=5); return [round(v,5) for v in(x/i.width,y/i.height,(X-x)/i.width,(Y-y)/i.height)]
FILM={}
for k in "LP":
    fs=sorted(glob.glob(f"{R}/{k}[0-9][0-9][0-9].png"))
    if len(fs)<2: continue
    with ThreadPoolExecutor(6) as e: F=np.array(list(e.map(one,[(a,b,k) for a,b in zip(fs,fs[1:])])))
    w,h=CELL[k]; rows=math.ceil(len(F)/COLS); span=np.abs(F).max((0,1,2)); S=np.full((rows*h,COLS*w*2),128,np.uint8)
    for i,f in enumerate(F):
        y,x=i//COLS*h,i%COLS*w
        for j in(0,1): S[y:y+h,x+j*COLS*w:x+j*COLS*w+w]=np.round(f[...,j]/span[j]*127+128)
    cv2.imwrite(f"{O}/flow{k}.webp",S,[cv2.IMWRITE_WEBP_QUALITY,101])
    with ThreadPoolExecutor(6) as e: boxes=list(e.map(crop,fs))
    FILM[k]=dict(grid=[COLS,rows,w,h],span=[round(float(v),5) for v in span],crop=boxes); print(k,len(fs),"pictures",round(sum(os.path.getsize(f"{O}/{os.path.basename(f)[:-4]}.webp") for f in fs)/1e6,2),"MB, average crop",round(float(np.mean([b[2]*b[3] for b in boxes])),2))
open(O+"/../film.js","w",newline="\n").write("// made by render/flow.py: each picture's crop (x, y, width, height as shares of the full picture) and the layout of the flow sheets\nconst FILM = "+json.dumps(FILM,separators=(",",":"))+";\n")