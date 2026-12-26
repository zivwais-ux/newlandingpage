"""voice-take.mp3 -> voice.wav (calm pace, natural pauses) + timing.json (output time -> scene time, and when each word is heard)."""
import subprocess,re,json,numpy as np,wave
SR=48000; FPS=30
DUR=49.0                      # finished length; the tempo is derived from it (pitch unchanged)
CAP=.30                       # longest pause kept inside a scene
GAP={4.74:.50,10.4:.50,15.7:.50,25.3:.60,31.9:.55,37.22:.55,42.84:1.25}   # pause before the word that starts at this second
TAIL=1.0                      # picture after the last word
# word starts in the take, from an independent transcription of the audio
W="""שני .12 סטודיואים .38 אותו 1.2 דירוג 1.42 ChatGPT 2.28 ממליץ 3.06 רק 3.5 על 3.68 אחד 3.78 לקוחה 4.74 שואלת 5.12 איפה 5.86 יש 6.1 פילאטיס 6.34 מכשירים 6.78 במודיעין 7.22 עם 7.92 שיעור 8.16 ניסיון 8.4 בערב 8.82 וחניה 9.44
תשובה 10.4 אחת 10.68 סטודיו 11.44 ימין 11.8 השני 12.52 מבחינת 13.32 ה-AI 13.74 הוא 14.58 לא 14.72 קיים 14.86 הקטע 15.7 השני 16.54 דווקא 16.86 טוב 17.16 יותר 17.36 יותר 17.96 שיעורי 18.24 ערב 18.6 קבוצות 19.08 קטנות 19.46 אבל 20.38 אין 20.54 לו 20.66 אתר 20.78 רק 21.4 אינסטגרם 21.68 שפעיל 22.3 פה 22.74 ושם 22.88 וטלפון 23.36 לקביעת 23.94 שיעורים 24.36
לראשון 25.3 יש 25.82 אתר 26.04 עם 26.34 עובדות 26.44 שיעור 27.24 ניסיון 27.46 חמישים 28.06 שקל 28.52 ערב 29.1 בשש 29.54 ובשבע 29.96 חניה 30.76 חינם 31.12 ה-AI 31.9 לא 32.48 מנחש 32.64 הוא 33.38 מעתיק 33.5 את 33.82 מה 33.94 שכתבתם 34.06 מי 35.08 שלא 35.2 כתוב 35.44 לא 36.24 קיים 36.4
אני 37.22 בונה 37.4 לעסקים 37.64 אתר 38.22 שה-AI 38.68 יודע 39.32 לקרוא 39.66 ומערכת 40.28 AI 40.88 שקובעת 41.3 תורים 41.78 לבד 42.06 כתבו 42.84 AI 43.28 בתגובות 43.6 ואשלח 44.28 לכם 44.62 בדיקה 44.84 חינם 45.22 מה 45.94 ה-AI 46.12 יודע 46.66 על 47 העסק 47.12 שלכם 47.5""".split()
W=[(W[i],float(W[i+1])) for i in range(0,len(W),2)]
END=39.8                      # last second of the scene clock
# (time in the take, time on the scene clock)
A=[(.12,.1),(2.28,1.72),(3.5,2.3),(4.74,3.3),(5.86,3.95),(6.34,4.4),(6.78,4.85),(7.22,5.35),(8.16,6.05),(8.82,6.75),(9.44,7.15),(10.4,8.5),(11.44,9.25),(12.52,10.0),(14.72,11.0),(15.7,12.05),(16.86,12.8),(17.96,13.9),(19.08,14.75),(20.38,15.6),(20.78,16.1),(21.4,16.55),(21.68,16.75),(23.36,18.15),(25.3,19.2),(26.44,20.1),(27.24,20.75),(29.1,21.95),(30.76,23.05),(31.9,25.05),(33.38,26.0),(33.82,26.55),(35.08,27.4),(36.24,28.1),(37.22,29.25),(37.64,29.8),(38.22,30.5),(38.68,30.9),(39.66,31.6),(40.28,32.4),(40.88,32.75),(41.3,33.15),(42.06,33.8),(42.84,36.0),(43.6,36.6),(44.28,37.35),(45.94,38.1)]
raw=subprocess.run('ffmpeg -v error -i voice-take.mp3 -ac 1 -ar 48000 -f f32le -',shell=True,capture_output=True,check=True).stdout; x=np.frombuffer(raw,np.float32)
log=subprocess.run('ffmpeg -i voice-take.mp3 -af silencedetect=n=-38dB:d=0.12 -f null -',shell=True,capture_output=True,text=True).stderr
st=[float(v) for v in re.findall(r'silence_start: (-?[\d.]+)',log)]; en=[float(v) for v in re.findall(r'silence_end: ([\d.]+)',log)]; en+=[len(x)/SR]*(len(st)-len(en))
near=lambda v,a,b:a-.3<v<b+.3
keep=[];cur=0.  # (source start, source end, silence added after)
for a,b in zip(st,en):
    if a<=.05: cur=max(0,b-.04); continue
    if b>=len(x)/SR-.05: keep.append((cur,a+.1,0)); cur=None; break
    g=b-a; want=next((v for k,v in GAP.items() if near(k,a,b)),min(g,CAP))
    if want<g: keep.append((cur,a+want*.55,0)); cur=b-want*.45
    elif want>g: keep.append((cur,(a+b)/2,want-g)); cur=(a+b)/2
if cur is not None: keep.append((cur,len(x)/SR,0))
out=[];mp=[];n=0;F=int(.006*SR)
for a,b,pad in keep:
    s=x[int(a*SR):int(b*SR)].copy(); r=np.linspace(0,1,F); s[:F]*=r; s[-F:]*=r[::-1]; mp.append((a,b,n/SR)); s=np.r_[s,np.zeros(int(pad*SR),np.float32)].astype(np.float32); out.append(s); n+=len(s)
y=np.concatenate(out)
LEAD=.12; TEMPO=n/SR/(DUR-LEAD-TAIL); D=DUR
p=subprocess.run(['ffmpeg','-v','error','-f','f32le','-ar','48000','-ac','1','-i','-','-af',f'rubberband=tempo={TEMPO}:formant=preserved:pitchq=quality','-f','f32le','-'],input=y.tobytes(),capture_output=True,check=True).stdout
v=np.concatenate([np.zeros(int(LEAD*SR),np.float32),np.frombuffer(p,np.float32)])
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
pts=[(0,0)]+[(o(a),b) for a,b in A[1:]]+[(D,END)]; fine=pchip(*zip(*pts),q)
C={3.3,8.5,12.05,15.6,19.2,25.05,29.25,32.4,36.0}; cp=[(0,0)]+[(o(a),b) for a,b in A if b in C]+[(D,END)]; cam=pchip(*zip(*cp),q)
json.dump({'duration':D,'fine':[round(float(v),4) for v in fine],'cam':[round(float(v),4) for v in cam],'words':[[s,round(o(t),3)] for s,t in W]},open('timing.json','w'),ensure_ascii=False)
print('duration',D,'tempo',round(TEMPO,3),'speech',n/SR/TEMPO,'| scene speed',(np.diff(fine).min()*FPS).round(2),(np.diff(fine).max()*FPS).round(2),'cam',(np.diff(cam).min()*FPS).round(2),(np.diff(cam).max()*FPS).round(2))
