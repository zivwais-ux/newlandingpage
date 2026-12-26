"""voice-take.mp3 -> voice.wav (pauses tightened, slight tempo lift) + timing.json (output time -> scene time, so picture follows the words)."""
import subprocess,re,json,numpy as np,wave
SR=48000; D=34.8; FPS=30; END=34.25
raw=subprocess.run('ffmpeg -v error -i voice-take.mp3 -ac 1 -ar 48000 -f f32le -',shell=True,capture_output=True,check=True).stdout; x=np.frombuffer(raw,np.float32)
log=subprocess.run('ffmpeg -i voice-take.mp3 -af silencedetect=n=-38dB:d=0.12 -f null -',shell=True,capture_output=True,text=True).stderr
st=[float(v) for v in re.findall(r'silence_start: (-?[\d.]+)',log)]; en=[float(v) for v in re.findall(r'silence_end: ([\d.]+)',log)]; en+=[len(x)/SR]*(len(st)-len(en))
# word -> (time in the take, time in the original animation)
A=[(.08,0),(2.16,1.72),(3.44,2.3),(4.9,3.3),(5.84,3.95),(6.28,4.4),(7.12,5.35),(8.08,6.05),(8.84,6.75),(9.36,7.15),(10.56,8.5),(11.64,9.25),(12.56,10.0),(14.76,11.0),(15.76,12.05),(16.92,12.8),(18.0,13.9),(19.32,14.75),(20.4,15.6),(22.24,16.25),(24.39,19.2),(25.64,20.1),(26.24,20.75),(28.16,21.95),(29.64,23.05),(30.64,23.75),(32.16,25.05),(33.52,26.0),(34.04,26.55),(35.2,27.4),(36.4,28.1),(37.5,29.25),(39.04,31.0),(39.76,31.6),(40.4,32.35),(42.08,33.1)]
scene=[4.9,10.56,15.76,32.16,37.5]; BEAT=24.39                       # paragraph starts; BEAT gets a longer breath
def gap(a,b):
    near=lambda s:a-.3<s<b+.3
    return .62 if near(BEAT) else .27 if any(map(near,scene)) else .15
keep=[];cur=0.
for a,b in zip(st,en):
    if a<=.05: cur=max(0,b-.04); continue
    if b>=len(x)/SR-.05: keep.append((cur,a+.06)); cur=None; break
    g=min(gap(a,b),b-a); keep.append((cur,a+g*.55)); cur=b-g*.45
if cur is not None: keep.append((cur,len(x)/SR))
out=[];mp=[];n=0;F=int(.006*SR)
for a,b in keep:
    s=x[int(a*SR):int(b*SR)].copy(); r=np.linspace(0,1,F); s[:F]*=r; s[-F:]*=r[::-1]; mp.append((a,b,n/SR)); out.append(s); n+=len(s)
y=np.concatenate(out); tempo=max(1,(len(y)/SR)/(END-.06)); print('tight',len(y)/SR,'tempo',round(tempo,3))
p=subprocess.run(['ffmpeg','-v','error','-f','f32le','-ar','48000','-ac','1','-i','-','-af',f'rubberband=tempo={tempo}:formant=preserved:pitchq=quality' if 'rubberband' in subprocess.run('ffmpeg -v error -filters',shell=True,capture_output=True,text=True).stdout else f'atempo={tempo}','-f','f32le','-'],input=y.astype('<f4').tobytes(),capture_output=True,check=True).stdout
y=np.concatenate([np.zeros(int(.06*SR),np.float32),np.frombuffer(p,np.float32)])
w=wave.open('voice.wav','wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y/np.abs(y).max()*.9,-1,1)*32767).astype('<i2').tobytes()); w.close()
def o(t):
    for a,b,n0 in mp:
        if t<=b: return .06+(n0+max(0,t-a))/tempo
    return .06+len(np.concatenate(out))/SR/tempo
def pchip(X,Y,q):
    X=np.array(X,float);Y=np.array(Y,float);h=np.diff(X);d=np.diff(Y)/h;m=np.r_[d[0],[0 if p*r<=0 else 2*p*r/(p+r) for p,r in zip(d,d[1:])],d[-1]]
    i=np.clip(np.searchsorted(X,q,'right')-1,0,len(h)-1);s=(q-X[i])/h[i]
    return (2*s**3-3*s**2+1)*Y[i]+(s**3-2*s**2+s)*h[i]*m[i]+(3*s**2-2*s**3)*Y[i+1]+(s**3-s**2)*h[i]*m[i+1]
q=np.arange(int(D*FPS)+1)/FPS
pts=[(0,0)]+[(o(a),b) for a,b in A[1:]]+[(D,34.8)]; fine=pchip(*zip(*pts),q)
C={3.3,8.5,12.05,15.6,19.2,25.05,29.25}; cp=[(0,0)]+[(o(a),b) for a,b in A if b in C]+[(D,34.8)]; cam=pchip(*zip(*cp),q)
json.dump({'fine':[round(v,4) for v in fine],'cam':[round(v,4) for v in cam]},open('timing.json','w'))
for (T,t) in pts: print(f'{T:.2f}->{t}',end='  ')
print('\nspeed min/max',np.diff(fine).min()*FPS,np.diff(fine).max()*FPS,'cam',np.diff(cam).min()*FPS,np.diff(cam).max()*FPS)
