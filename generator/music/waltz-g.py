# Original music-box waltz, synthesised from scratch (no samples), for the demo page.
import numpy as np, wave, sys
SR=44100; BPM=92; beat=60/BPM; bar=3*beat
def hz(n): return 440*2**((n-69)/12)
def tone(n,dur,vel=1.0,bright=1.0):
    t=np.arange(int(SR*dur))/SR; f=hz(n)
    env=np.exp(-t*3.2)*(1-np.exp(-t*400))
    s=(np.sin(2*np.pi*f*t)+0.35*bright*np.sin(2*np.pi*2*f*t)*np.exp(-t*5)+0.12*bright*np.sin(2*np.pi*3.01*f*t)*np.exp(-t*8)+0.05*np.sin(2*np.pi*4.2*f*t)*np.exp(-t*14))
    return s*env*vel
# second original tune, G major: G Em C D
# (was) progression in F major: F C Dm Bb | F C Bb C  (I V vi IV ...), 8 bars, repeated with variations
C=60
chords=[[55,59,62],[52,55,59],[48,55,64],[50,54,57],[55,59,62],[52,55,59],[50,54,57],[55,59,62]]
mel_a=[(71,1),(72,.5),(71,.5),(67,1), (69,2),(64,1), (72,1),(71,1),(69,1), (74,3),
       (76,1),(74,.5),(72,.5),(71,1), (72,2),(69,1), (71,1),(69,1),(66,1), (67,3)]
mel_b=[(74,1.5),(76,.5),(74,1), (71,2),(67,1), (72,1.5),(74,.5),(72,1), (69,3),
       (71,1),(72,1),(74,1), (79,2),(76,1), (74,1),(72,1),(66,1), (67,3)]
total_bars=40
out=np.zeros(int(SR*(total_bars*bar+4)))
def add(sig,at):
    i=int(at*SR); out[i:i+len(sig)]+=sig[:max(0,len(out)-i)]
sections=['intro','a','b','a','b2','a','outro']
t=0.0
def play_chords(t0,nbars,arp=True,vel=.32):
    for k in range(nbars):
        ch=chords[k%8]; b0=t0+k*bar
        add(tone(ch[0]-12,bar*1.2,vel*1.1,0.6),b0)
        if arp:
            add(tone(ch[1],beat*1.5,vel*.7),b0+beat); add(tone(ch[2],beat*1.5,vel*.7),b0+2*beat)
def play_mel(t0,mel,vel=.55,octv=0):
    tt=t0
    for n,d in mel:
        add(tone(n+octv,max(d*beat,0.6)+0.8,vel),tt); tt+=d*beat
# intro: 4 bars chords only
play_chords(t,4); t+=4*bar
for sec in ['a','b','a','b2']:
    play_chords(t,8)
    mel = mel_a if sec=='a' else mel_b
    play_mel(t,mel,octv=12 if sec=='b2' else 0, vel=.5 if sec=='b2' else .55)
    if sec=='b2': play_mel(t,mel,vel=.25)
    t+=8*bar
# outro: 4 bars, gentle ending on F
play_chords(t,3,vel=.25); add(tone(55-12,4,.35,.6),t+3*bar); add(tone(67,4,.35),t+3*bar); add(tone(71,4,.4),t+3*bar); add(tone(79,4,.4),t+3*bar+.15)
t+=4*bar
out=out[:int(SR*(t+2.5))]
# soft room reverb (simple multi-tap)
rev=np.zeros_like(out)
for d,g in [(0.031,.35),(0.047,.28),(0.071,.22),(0.113,.16),(0.173,.11),(0.251,.07)]:
    k=int(d*SR); rev[k:]+=out[:-k]*g
mix=out+rev*.6
mix=mix/np.max(np.abs(mix))*0.85
st=np.stack([mix, np.roll(mix,int(0.012*SR))*0.97],axis=1)
w=wave.open(sys.argv[1],'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((st*32767).astype(np.int16).tobytes()); w.close()
print('seconds',len(mix)/SR, 'bars start of sections', 4*bar, 12*bar, 20*bar, 28*bar, 36*bar)
