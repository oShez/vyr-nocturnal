"""python pack.py RENDERS IMG  ->  compress film.py's PNGs into the site's img folder"""
import sys,glob,os
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
R,O=sys.argv[1:3]
def film(f): Image.open(f).save(f"{O}/{os.path.basename(f)[:-4]}.webp",quality=62,alpha_quality=80,method=5)
def big(f): Image.open(f).save(f"{O}/{os.path.basename(f)[:-4]}.webp",quality=78,alpha_quality=90,method=5)
def glow(f): i=Image.open(f).convert("RGBA"); Image.alpha_composite(Image.new("RGBA",i.size,(0,0,0,255)),i).convert("RGB").save(f"{O}/{os.path.basename(f)[:-4]}.webp",quality=78,method=5)
with ThreadPoolExecutor(6) as e:
    J=[e.submit(film,f) for k in "LP" for f in glob.glob(f"{R}/{k}[0-9][0-9][0-9].png")]+[e.submit(big,f) for f in glob.glob(R+"/big*.png")]+[e.submit(glow,f) for n in("ink","heart") for f in glob.glob(f"{R}/{n}[LP].png")]; [j.result() for j in J]
for k in "LP":
    s=lambda g:sum(os.path.getsize(f) for f in glob.glob(f"{O}/{g}.webp"))/1e6; print(k,"film MB",round(s(k+"[0-9]*"),2),"stops MB",round(s(f"big{k}*"),2),"glow MB",round(s(f"ink{k}")+s(f"heart{k}"),2),"first KB",round(s(f"big{k}000")*1e3))
