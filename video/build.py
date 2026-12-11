import json,subprocess,sys,os
W='work'; d=json.load(open(f'{W}/frames.json'))
fr=d['frames']; t0=d['t0']; tend=d['tEnd']+t0
lst=[]
for k,f in enumerate(fr):
    s=max(f['ts'],t0)
    e=fr[k+1]['ts'] if k+1<len(fr) else tend
    dur=max(e-s,0.001)
    lst.append(f"file 'frames/f{f['i']:06d}.jpg'\nduration {dur:.4f}")
lst.append(f"file 'frames/f{fr[-1]['i']:06d}.jpg'")
open(f'{W}/list.txt','w').write('\n'.join(lst))
out=sys.argv[1] if len(sys.argv)>1 else 'plumbline_demo.mp4'
subprocess.check_call(['ffmpeg','-y','-loglevel','error','-f','concat','-safe','0','-i',f'{W}/list.txt','-vf','fps=30,scale=1920:1080:flags=lanczos,format=yuv420p','-t',f'{d["tEnd"]:.3f}','-c:v','libx264','-preset','slow','-crf','20','-r','30','-movflags','+faststart','-an',out])
print(os.path.getsize(out)/1e6,'MB')
