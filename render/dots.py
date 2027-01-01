"""python dots.py IMG  ->  img/dots.svg: a halftone edge for the page, clear at the top and solid at the bottom. Repeats sideways.
The screen is turned 21.8 degrees (2 in 5), so the same pattern comes round again every sqrt(29) dots."""
import sys,math
G=10; W=G*math.sqrt(29); H=200; a=math.atan2(2,5); o=[]
for i in range(-60,60):
    for j in range(-60,60):
        x=(i*math.cos(a)-j*math.sin(a))*G; y=(i*math.sin(a)+j*math.cos(a))*G; r=G*.78*min(1,max(0,(y+8)/(H-14)))**.8
        if r>.35 and -r<x<W+r and -r<y<H+r: o.append(f'<circle cx="{x:.2f}" cy="{y:.2f}" r="{r:.2f}"/>')
open(sys.argv[1]+"/dots.svg","w").write(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W:.3f}" height="{H}" viewBox="0 0 {W:.3f} {H}">{"".join(o)}</svg>'); print(len(o),"dots")
