"""python pack.py RENDERS IMG  ->  compress film.py's PNGs into the site's img folder"""
import sys,glob,os
import numpy as np
from concurrent.futures import ThreadPoolExecutor
from PIL import Image,ImageChops
R,O=sys.argv[1:3]; NIGHT=(7,11,23,255)
name=lambda f:f"{O}/{os.path.basename(f)[:-4]}.webp"
def over(f,bg): i=Image.open(f).convert("RGBA"); return Image.alpha_composite(Image.new("RGBA",i.size,bg),i).convert("RGB")
def film(f): Image.open(f).save(name(f),quality=46,alpha_quality=70,method=5)
def big(f): Image.open(f).save(name(f),quality=74,alpha_quality=90,method=5)
def glow(f):                                                                # only the lit part. Paste the printed boxes into BOX in site.js
    i=over(f,(0,0,0,255)); x,y,X,Y=i.convert("L").point(lambda v:255*(v>2)).getbbox(); x,y,X,Y=max(0,x-24),max(0,y-24),min(i.width,X+24),min(i.height,Y+24)
    i.crop((x,y,X,Y)).save(name(f),quality=72,method=5); print(f"  {os.path.basename(f)[:-4]}: [{x/i.width:.5f}, {y/i.height:.5f}, {(X-x)/i.width:.5f}, {(Y-y)/i.height:.5f}],")
with ThreadPoolExecutor(8) as e:
    J=[e.submit(film,f) for k in "LP" for f in glob.glob(f"{R}/{k}[0-9][0-9][0-9].png")]+[e.submit(big,f) for g in("big","edge") for f in glob.glob(f"{R}/stills-*/{g}*.png")]+[e.submit(glow,f) for g in("ink","heart") for f in glob.glob(f"{R}/stills-*/{g}[LP].png")]; [j.result() for j in J]
M=R+"/macro/"
for n in("hood","cuff"): over(M+n+".png",NIGHT).save(f"{O}/{n}.webp",quality=76,method=6)
over(M+"hem.png",NIGHT).crop((0,50,2400,670)).save(f"{O}/hem.webp",quality=76,method=6)
f=Image.open(M+"front.png"); b=f.getchannel("A").point(lambda v:255*(v>40)).getbbox(); s=872/(b[2]-b[0]); w,h=950/s,900/s; x,y=b[0]-39/s,b[1]-26/s      # same framing as the measuring lines in index.html
f.crop((round(x),round(y),round(x+w),round(y+h))).resize((1140,1080),Image.LANCZOS).save(O+"/front.webp",quality=80,alpha_quality=92,method=6); print("front box in 950x900:",[round((v-o)*s) for v,o in zip(b,(x,y,x,y))])
s=ImageChops.add(*[over(f"{M}share_{n}.png",(0,0,0,255)) for n in("ink","heart")]); l=Image.open(O+"/logo.webp").convert("RGBA").getchannel("A"); l=l.resize((230,round(230*l.height/l.width)),Image.LANCZOS); s.paste((77,128,224),(56,630-48-l.height),l); s.save(O+"/share.jpg",quality=88)
# the brush edge of the blue: the ragged left side of the logo's V, laid flat and tilted
a=np.array(Image.open(O+"/logo.webp").convert("RGBA"))[:,:,3]; ys=np.arange(150,585); xs=np.array([np.argmax(a[y]>128) for y in ys],float); q=xs-np.poly1d(np.polyfit(ys,xs,2))(ys)
top=240-np.linspace(0,200,1600)+3.7*np.interp(np.linspace(0,len(q)-1,1600),np.arange(len(q)),q); m=Image.fromarray((np.clip(np.arange(300)[:,None]-top+.5,0,1)*255).astype("uint8")); Image.merge("RGBA",[Image.new("L",m.size,255)]*3+[m]).save(O+"/edge.webp",quality=80,method=6)
for k in "LP":
    s=lambda g:sum(os.path.getsize(f) for f in glob.glob(f"{O}/{g}.webp"))/1e6; print(k,"film MB",round(s(k+"[0-9]*"),2),"stills MB",round(s(f"big{k}*")+s(f"edge?{k}"),2),"glow MB",round(s(f"ink{k}")+s(f"heart{k}"),2))
