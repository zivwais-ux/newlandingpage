"""voice-take.mp3 -> voice.wav (calm pace, natural pauses) + timing.json (output time -> scene time, and when each word is heard)."""
import subprocess,re,json,numpy as np,wave
SR=48000; FPS=30
TEMPO=.96                     # <1 = slower than the raw take, pitch unchanged
CAP,CAPS,BEAT_GAP=.30,.52,.72 # longest pause kept inside a scene / between scenes / before the "facts" scene
TAIL=1.3                      # picture after the last word
# word starts in the take, from an independent transcription of the audio
W='''שני .12 סטודיואים .36 אותו 1.16 דירוג 1.4 ChatGPT 2.2 ממליץ 3.1 רק 3.44 על 3.6 אחד 3.7 לקוחה 4.7 שואלת 5.08 איפה 5.84 יש 6.06 פילאטיס 6.26 מכשירים 6.66 במודיעין 7.12 עם 7.86 שיעור 8.12 ניסיון 8.38 בערב 8.78 וחניה 9.38
תשובה 10.58 אחת 10.86 סטודיו 11.56 ימין 11.92 השני 12.6 מבחינת 13.4 ה-AI 13.84 הוא 14.64 לא 14.78 קיים 14.92 הקטע 15.78 השני 16.58 דווקא 16.92 טוב 17.2 יותר 17.4 יותר 18.02 שיעורי 18.32 ערב 18.68 קבוצות 19.18 קטנות 19.56 אבל 20.48 באתר 20.7 שלו 21.1 כתוב 21.32 רק 21.66 חוויה 22.06 של 22.66 גוף 22.9 ונפש 23.2
מי 24.38 שנבחר 24.5 כתב 25.26 עובדות 25.52 שיעור 26.28 ניסיון 26.52 חמישים 27.1 שקל 27.56 ערב 28.14 בשש 28.56 ובשבע 28.9 חניה 29.66 חינם 30 עד 30.68 ארבעה 30.82 בקבוצה 31.18 ה-AI 32.16 לא 32.68 מנחש 32.8 הוא 33.56 מעתיק 33.68 את 34.06 מה 34.16 שכתבתם 34.28 מי 35.24 שלא 35.38 כתוב 35.6 לא 36.4 קיים 36.54
בדקו 37.38 את 37.64 העסק 37.74 שלכם 38.06 הערב 38.4 כתבו 39.04 AI 39.44 בתגובות 39.76 ואשלח 40.42 לכם 40.78 בדיקה 41 חינם 41.34 מה 42.06 ה-AI 42.24 יודע 42.84 על 43.14 העסק 43.28 שלכם 43.64'''.split()
W=[(W[i],float(W[i+1])) for i in range(0,len(W),2)]
# (time in the take, time in the original animation)
A=[(.12,.1),(2.2,1.72),(3.44,2.3),(4.7,3.3),(5.84,3.95),(6.26,4.4),(6.66,4.85),(7.12,5.35),(8.12,6.05),(8.78,6.75),(9.38,7.15),(10.58,8.5),(11.56,9.25),(12.6,10.0),(14.78,11.0),(15.78,12.05),(16.92,12.8),(18.02,13.9),(19.18,14.75),(20.48,15.6),(22.06,16.25),(24.38,19.2),(25.52,20.1),(26.28,20.75),(28.14,21.95),(29.66,23.05),(30.68,23.75),(32.16,25.05),(33.56,26.0),(34.06,26.55),(35.24,27.4),(36.4,28.1),(37.38,29.25),(39.04,31.0),(39.76,31.6),(40.42,32.35),(42.06,33.1)]
raw=subprocess.run('ffmpeg -v error -i voice-take.mp3 -ac 1 -ar 48000 -f f32le -',shell=True,capture_output=True,check=True).stdout; x=np.frombuffer(raw,np.float32)
log=subprocess.run('ffmpeg -i voice-take.mp3 -af silencedetect=n=-38dB:d=0.12 -f null -',shell=True,capture_output=True,text=True).stderr
st=[float(v) for v in re.findall(r'silence_start: (-?[\d.]+)',log)]; en=[float(v) for v in re.findall(r'silence_end: ([\d.]+)',log)]; en+=[len(x)/SR]*(len(st)-len(en))
near=lambda v,a,b:a-.3<v<b+.3
keep=[];cur=0.  # (source start, source end, silence added after)
for a,b in zip(st,en):
    if a<=.05: cur=max(0,b-.04); continue
    if b>=len(x)/SR-.05: keep.append((cur,a+.1,0)); cur=None; break
    g=b-a; want=BEAT_GAP if near(24.38,a,b) else max(g,.42) if any(near(s,a,b) for s in(4.7,10.58,15.78,32.16,37.38)) else g
    want=min(want,BEAT_GAP if near(24.38,a,b) else CAPS if want!=g or g>CAP and any(near(s,a,b) for s in(4.7,10.58,15.78,32.16,37.38)) else CAP)
    if want<g: keep.append((cur,a+want*.55,0)); cur=b-want*.45
    elif want>g: keep.append((cur,(a+b)/2,want-g)); cur=(a+b)/2
if cur is not None: keep.append((cur,len(x)/SR,0))
out=[];mp=[];n=0;F=int(.006*SR)
for a,b,pad in keep:
    s=x[int(a*SR):int(b*SR)].copy(); r=np.linspace(0,1,F); s[:F]*=r; s[-F:]*=r[::-1]; mp.append((a,b,n/SR)); s=np.r_[s,np.zeros(int(pad*SR),np.float32)].astype(np.float32); out.append(s); n+=len(s)
y=np.concatenate(out)
p=subprocess.run(['ffmpeg','-v','error','-f','f32le','-ar','48000','-ac','1','-i','-','-af',f'rubberband=tempo={TEMPO}:formant=preserved:pitchq=quality','-f','f32le','-'],input=y.tobytes(),capture_output=True,check=True).stdout
LEAD=.12; v=np.concatenate([np.zeros(int(LEAD*SR),np.float32),np.frombuffer(p,np.float32)])
D=round((LEAD+n/SR/TEMPO+TAIL)*FPS)/FPS
w=wave.open('voice.wav','wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(v/np.abs(v).max()*.9,-1,1)*32767).astype('<i2').tobytes()); w.close()
def o(t):
    for a,b,n0 in mp:
        if t<=b: return LEAD+(n0+max(0,t-a))/TEMPO
    return LEAD+n/SR/TEMPO
def pchip(X,Y,q):
    X=np.array(X,float);Y=np.array(Y,float);h=np.diff(X);d=np.diff(Y)/h;m=np.r_[d[0],[0 if p*r<=0 else 2*p*r/(p+r) for p,r in zip(d,d[1:])],d[-1]]
    i=np.clip(np.searchsorted(X,q,'right')-1,0,len(h)-1);s=(q-X[i])/h[i]
    return (2*s**3-3*s**2+1)*Y[i]+(s**3-2*s**2+s)*h[i]*m[i]+(3*s**2-2*s**3)*Y[i+1]+(s**3-s**2)*h[i]*m[i+1]
q=np.arange(round(D*FPS)+1)/FPS
pts=[(0,0)]+[(o(a),b) for a,b in A[1:]]+[(D,34.8)]; fine=pchip(*zip(*pts),q)
C={3.3,8.5,12.05,15.6,19.2,25.05,29.25}; cp=[(0,0)]+[(o(a),b) for a,b in A if b in C]+[(D,34.8)]; cam=pchip(*zip(*cp),q)
json.dump({'duration':D,'fine':[round(float(v),4) for v in fine],'cam':[round(float(v),4) for v in cam],'words':[[s,round(o(t),3)] for s,t in W]},open('timing.json','w'),ensure_ascii=False)
print('duration',D,'speech',n/SR/TEMPO,'| scene speed',(np.diff(fine).min()*FPS).round(2),(np.diff(fine).max()*FPS).round(2),'cam',(np.diff(cam).min()*FPS).round(2),(np.diff(cam).max()*FPS).round(2))
