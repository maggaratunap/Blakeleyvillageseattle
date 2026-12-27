# Turns two CC0 recordings into seamless mono loops for the page: site/sound/kids.mp3 and chat.mp3.
# Sources: freesound.org/s/242920 (acollier123), freesound.org/s/608996 (Psykophobia). sound.py <folder with 242920.mp3 and 608996.mp3>
import numpy as np,subprocess as sp,sys
from hush import hush
R=44100;X=3*R;PAD=int(.4*R)
for src,out,t0,L,cut,lufs in(('242920','kids',17,54,160,-20),('608996','chat',150,60,110,-22)):
    raw=sp.run(['ffmpeg','-loglevel','error','-ss',str(t0),'-t',str(L+3),'-i',f'{sys.argv[1]}/{src}.mp3','-af',f'highpass=f={cut}:poles=2,acompressor=threshold=-24dB:ratio=2.5:attack=15:release=250,loudnorm=I={lufs}:TP=-3:LRA=7','-ac','1','-ar',str(R),'-f','f32le','-'],capture_output=True).stdout
    s=np.frombuffer(raw,'f4');s=hush(s[:,None],R,5600,10000,50,2)[:,0] if out=='kids' else s;n=L*R;s=s[:n+X];n=len(s)-X;t=np.linspace(0,np.pi/2,X,dtype='f4');a=s[:n].copy();a[:X]=s[:X]*np.sin(t)+s[n:n+X]*np.cos(t);a=np.r_[a,a[:PAD]] # the last bit repeats the start, so the player can jump back anywhere inside it
    sp.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(R),'-ac','1','-i','-','-b:a','80k','-map_metadata','-1',f'site/sound/{out}.mp3'],input=a.astype('f4').tobytes(),check=True);print(out,'loop',n/R,'s')
