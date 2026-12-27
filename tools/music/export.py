# wav loops -> game files: half a second of the loop's end before it and of its start after it, so no codec delay can be heard at the seam
import sys,soundfile as sf,numpy as np,subprocess,os
src,dst=sys.argv[1:3]; os.makedirs(dst,exist_ok=True)
only=sys.argv[3:]      # names of tunes; none: all
for a,b in dict(diner='swing',heal='heal',fresh='fresh',lofi='lofi',latin='latin',explore='explore',fight='fight',boss='boss',farm='farm',duel='duel',prep='prep').items():
    if only and a not in only: continue
    x,r=sf.read(f'{src}/chk_{a}.wav'); k=r//2; y=np.concatenate([x[-k:],x,x[:k]]); sf.write(f'/tmp/_{b}.wav',y,r)
    subprocess.run(['ffmpeg','-v','error','-y','-i',f'/tmp/_{b}.wav','-map_metadata','-1','-c:a','libmp3lame','-b:a','112k','-cutoff','16000',f'{dst}/{b}.mp3'],check=True); print(b,round(len(x)/r,2),os.path.getsize(f'{dst}/{b}.mp3')//1024,'KB')
