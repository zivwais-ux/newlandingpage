"""Synthesises the soundtrack (no samples). If voice.wav exists beside this file, it is mixed in and the music ducks under it."""
import numpy as np, wave, os, subprocess, json
here=os.path.dirname(os.path.abspath(__file__)); tj=os.path.join(here,'timing.json'); tmg=json.load(open(tj)); SR=48000; D=tmg['duration']; N=int(SR*D); rng=np.random.default_rng(7)
mus=np.zeros((N,2)); fx=np.zeros((N,2))
tm=tmg['fine']; tx=np.linspace(0,D,len(tm))
scn=lambda T:float(np.interp(T,tx,tm))            # output time -> scene time
def add(b,s,t,g=1,pan=0):
    if b is fx: t=float(np.interp(t,tm,tx))        # effects are written in scene time
    i=int(t*SR); s=s[:max(0,N-i)]; b[i:i+len(s),0]+=s*g*np.cos((pan+1)*np.pi/4)*1.41; b[i:i+len(s),1]+=s*g*np.sin((pan+1)*np.pi/4)*1.41
T=lambda d:np.arange(int(d*SR))/SR
def filt(x,lo,hi):
    X=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/SR); X*=1/(1+(f/hi)**4)*(1-1/(1+(f/max(lo,1))**4)); return np.fft.irfft(X,len(x))
def whoosh(d,lo=250,hi=2600):
    t=T(d); return filt(rng.standard_normal(len(t)),lo,hi)*np.sin(np.pi*t/d)**3
def bell(f,d=1.4): t=T(d); return sum(a*np.sin(2*np.pi*f*m*t)*np.exp(-t*k) for m,a,k in((1,1,4),(2.01,.35,7),(3.02,.15,11)))*np.minimum(1,t*300)
def boom(d=1.6,f=46): t=T(d); return np.sin(2*np.pi*(f*t+26*(1-np.exp(-t*16))/16*2))*np.exp(-t*3)*np.minimum(1,t*400)
def click(): t=T(.035); return filt(rng.standard_normal(len(t)),1200,6500)*np.exp(-t*170)
# music: 100 bpm, warm pad, muted pulse, soft kick
beat=.6; chords=[(45,52,57,60),(41,48,57,60),(48,55,60,64),(43,50,59,62)]; hz=lambda m:440*2**((m-69)/12)
for b in range(int(D/2.4)+1):
    c=chords[b%4]; t0=b*2.4; t=T(3.2); env=np.minimum(1,t/.7)*np.minimum(1,(3.2-t)/.8)
    for j,m in enumerate(c):
        for det,p in((-.12,-.6),(.12,.6)):
            f=hz(m+det); add(mus,sum(np.sin(2*np.pi*f*k*t+j)/k**2 for k in(1,2,3))*env,t0,.034,p)
    if t0>D-3: continue
    for s in range(8):
        tt=t0+s*beat/2
        if 25<=scn(tt)<29: continue          # the key sentence gets air
        m=c[[0,2,3,2,1,2,3,2][s]]+12; q=T(.28); add(mus,(np.sin(2*np.pi*hz(m)*q)+.3*np.sin(4*np.pi*hz(m)*q))*np.exp(-q*15)*np.minimum(1,q*250),tt,.05,.35*(-1)**s)
    for s in range(4):
        tt=t0+s*beat
        if scn(tt)<3 or 25<=scn(tt)<29.1: continue
        q=T(.3); add(mus,np.sin(2*np.pi*(48*q+4*(1-np.exp(-q*30))))*np.exp(-q*13),tt,.17)
# effects, on picture
add(fx,boom(),0,.42); add(fx,bell(880),.05,.05)
for i in range(5): add(fx,bell(1046*1.122**i,.5),.08+i*.07,.022,-.4+i*.2)
add(fx,boom(),2.3,.4); add(fx,bell(659),2.32,.07,.4)
add(fx,whoosh(1.0),2.7,.2)
for w,t0 in((4,3.95),(2,4.25),(7,4.4),(7,4.85),(8,5.35),(2,5.95),(5,6.05),(6,6.35),(4,6.75),(5,7.15)):
    for k in range(w): add(fx,click(),t0+k*.055,.17+.05*rng.random(),.15*rng.standard_normal())
for i in range(3): add(fx,bell(520,.25),7.85+i*.25,.03)
add(fx,bell(784),9.3,.09); add(fx,bell(1175),9.42,.08)
add(fx,whoosh(1.4,900,7000),10.0,.11,-.3); add(fx,whoosh(1.3),11.5,.2)
add(fx,boom(1.2,55),12.7,.25)
for a in(13.95,14.8): add(fx,bell(988,.8),a,.055); add(fx,whoosh(.4),a-.2,.08)
add(fx,whoosh(.7),15.4,.14)
t=T(.22); add(fx,np.sin(2*np.pi*120*t)*np.exp(-t*18),16.0,.28); add(fx,whoosh(.6),16.45,.12); add(fx,bell(620,.5),18.2,.05)
add(fx,whoosh(1.2),18.9,.2)
for i,a in enumerate((20.75,21.95,23.05)): add(fx,bell(784*[1,1.122,1.26,1.498][i],1.1),a,.085)
add(fx,whoosh(1.1),24.7,.18); add(fx,boom(2),25.05,.45); add(fx,boom(1.2,52),26.05,.25); add(fx,boom(2.2,42),28.1,.5); add(fx,whoosh(1.3,1200,8000),27.95,.13,-.5)
r=whoosh(1.5,500,6000); add(fx,r,29.1,.11,-.3); add(fx,bell(880),30.4,.05)
add(fx,whoosh(.8),30.4,.13)
for i in range(3): add(fx,bell(784*[1,1.122,1.26][i],.8),30.95+i*.3,.05)
add(fx,whoosh(.8),32.25,.15)
for i,z in enumerate((32.55,33.1,33.65)): add(fx,bell([620,784,620][i],.4),z,.055)
add(fx,boom(1.4,52),34.1,.28); add(fx,bell(1047),34.1,.09); add(fx,bell(1568),34.22,.07); add(fx,whoosh(.8),35.45,.13)
for z in(36.25,36.42): add(fx,click(),z,.3)
add(fx,click(),37.28,.4); add(fx,bell(1047),37.38,.09); add(fx,bell(1568),37.5,.08)
# simple room
ir=rng.standard_normal((int(1.3*SR),2))*np.exp(-np.arange(int(1.3*SR))/SR*5)[:,None]; ir/=np.sqrt((ir**2).sum(0)); L=N+len(ir)
wet=lambda b:np.fft.irfft(np.fft.rfft(b,L,axis=0)*np.fft.rfft(ir,L,axis=0),L,axis=0)[:N]
mus+=.25*wet(mus); fx+=.22*wet(fx)
mus*=.8
v=os.path.join(here,'voice.wav')
if os.path.exists(v):
    raw=subprocess.run(['ffmpeg','-v','error','-i',v,'-af','highpass=f=80,loudnorm=I=-16:TP=-2','-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout
    a=np.frombuffer(raw,np.float32)[:N]; a=np.pad(a,(0,N-len(a))); k=int(.15*SR); e=np.sqrt(np.convolve(a**2,np.ones(k)/k,'same')); duck=1-.65*np.clip(e/.05,0,1)
    mix=mus*duck[:,None]+fx*.6*(duck*.5+.5)[:,None]+a[:,None]
else: mix=mus+fx
t=np.arange(N)/SR; mix*=np.clip((D-t)/.35,0,1)[:,None]
mix=np.tanh(mix/np.abs(mix).max()*1.25)*.86
w=wave.open(os.path.join(here,'mix.wav'),'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix*32767).astype('<i2').tobytes()); w.close()
