"""Cuts Closet Key's packed clips (videos/closet-key/clips/) from the green-screen take.

  python tools/closet_key_clips.py "Closet Key.MP4" "Closet Key.wav" [name ...]

The take was filmed with the camera on its side (head to the left), one file for all nine takes;
the sound comes from the Zoom's WAV, OFF seconds ahead of the camera's. Each clip is keyed here
(green out, the wall at the top cut off), and written as Kyle on top and his cut-out underneath,
540 x 1920. A loop clip ends with a short blend back into its own start (see song.js).
Times are seconds into the camera's file. Needs ffmpeg, numpy, scipy and soundfile.
"""
import sys, os, subprocess, numpy as np, soundfile as sf
from scipy import ndimage
FPS=30000/1001; W,H=540,960; OFF=4.888
OUT=os.path.join(os.path.dirname(__file__),'..','videos','closet-key','clips')
SRC=AUD=SR=None

# name: ('plain', start, end) or ('loop', first, length)
CLIPS = {
  'intro': ('plain', 14.4, 65.6),
  'wait': ('loop', 157.92, 17.28),
  'loop': ('loop', 337.71, 28.73),      # the second of three tries, 3 verses
  'found1': ('plain', 447.0, 449.6), 'found2': ('plain', 459.6, 462.8),
  'found3': ('plain', 472.4, 474.5), 'found4': ('plain', 477.7, 481.0),
  'found5': ('plain', 493.1, 497.4), 'found6': ('plain', 499.6, 504.6),
  'found7': ('plain', 507.0, 512.6), 'found8': ('plain', 516.4, 519.0),
  'bye': ('plain', 579.1, 585.2),
  'hide-intro': ('plain', 628.1, 645.2),
  'warmup': ('plain', 681.8, 714.5),
  'banjo': ('loop', 782.96, 19.19),
  'nudge1': ('plain', 901.9, 906.0), 'nudge2': ('plain', 908.5, 915.3), 'nudge3': ('plain', 918.4, 927.4),
}

def read_frames(a,b):
  p=subprocess.run(['ffmpeg','-v','error','-ss',f'{a:.4f}','-i',SRC,'-t',f'{b-a:.4f}','-vf',f'transpose=1,scale={W}:{H}:flags=bicubic,format=rgb24','-f','rawvideo','-'],capture_output=True,check=True)
  return np.frombuffer(p.stdout,np.uint8).reshape(-1,H,W,3)

def key(f):
  f=f.astype(np.float32)
  r,g,b=f[...,0],f[...,1],f[...,2]
  gr=g-np.maximum(r,b)
  a=np.clip((38-gr)/(38-12),0,1)
  a[:58]=0
  solid=a>0.5
  lab,n=ndimage.label(solid)
  if n:
    sizes=ndimage.sum(solid,lab,range(1,n+1))
    keep=np.isin(lab,1+np.nonzero(sizes>600)[0])
    keep=ndimage.binary_closing(keep,iterations=2)
    keep=ndimage.binary_dilation(keep,iterations=2)
    a=np.where(keep,np.maximum(a,ndimage.binary_erosion(keep,iterations=4)*1.0),0)
  else: a[:]=0
  g2=np.minimum(g,np.maximum(r,b))
  rgb=np.stack([r,g2,b],-1)
  e=((a>0)&(a<0.98))[...,None]
  lum=(0.3*r+0.59*g2+0.11*b)[...,None]
  rgb=np.where(e,rgb*0.4+lum*0.6,rgb)
  m=np.repeat((a*255)[...,None],3,-1)
  return np.concatenate([rgb,m],0).clip(0,255).astype(np.uint8)

def audio_seg(a,b):
  return AUD[int(round((a+OFF)*SR)):int(round((a+OFF)*SR))+int(round((b-a)*SR))].copy()

def encode(name,frames,aud):
  import tempfile
  wav=os.path.join(tempfile.gettempdir(),f'ck-{name}.wav'); sf.write(wav,aud,SR)
  out=os.path.join(OUT,f'{name}.mp4')
  p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{2*H}','-r','30000/1001','-i','-','-i',wav,
    '-af','highpass=f=70,volume=10dB,alimiter=limit=0.89:level=false','-ac','1',
    '-c:v','libx264','-preset','slow','-crf','21','-pix_fmt','yuv420p','-g','48','-c:a','aac','-b:a','128k','-shortest','-movflags','+faststart',out],stdin=subprocess.PIPE)
  for fr in frames: p.stdin.write(key(fr).tobytes())
  p.stdin.close(); p.wait()
  return out

def plain(name,a,b):
  fr=read_frames(a,b); n=len(fr)
  return encode(name,fr,audio_seg(a,a+n/FPS))

def loop(name,t1,L,D=0.4,tail=0.2):
  fr=read_frames(t1-D-0.1,t1+L+0.1)
  base=t1-D-0.1
  idx=lambda t:int(round((t-base)*FPS))
  N=int(round((L+tail)*FPS)); out=[]
  for i in range(N):
    tau=i/FPS
    if tau<L-D: out.append(fr[idx(t1+tau)])
    elif tau<L:
      w=(tau-(L-D))/D; w=w*w*(3-2*w)
      out.append((fr[idx(t1+tau)]*(1-w)+fr[idx(t1+tau-L)]*w).astype(np.uint8))
    else: out.append(fr[idx(t1+tau-L)])
  # audio
  n=int(round((L+tail)*SR)); s1=int(round((t1+OFF)*SR)); Ls=int(round(L*SR)); Ds=int(round(D*SR))
  a=AUD[s1:s1+n].copy()
  k=np.arange(Ds); w=np.sin(k/Ds*np.pi/2)**2
  st=Ls-Ds
  a[st:Ls]=AUD[s1+st:s1+Ls]*np.sqrt(1-w)+AUD[s1+st-Ls:s1]*np.sqrt(w)
  a[Ls:]=AUD[s1:s1+n-Ls]
  return encode(name,out,a)

if __name__=='__main__':
  SRC=sys.argv[1]
  AUD,SR=sf.read(sys.argv[2],dtype='float32',always_2d=True); AUD=AUD[:,0]
  for name in sys.argv[3:] or CLIPS:
    kind,a,b=CLIPS[name]
    print((loop if kind=='loop' else plain)(name,a,b))
