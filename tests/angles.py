import cv2, numpy as np
from pathlib import Path
def angles(path,cols):
    a=cv2.imdecode(np.fromfile(path,dtype=np.uint8),-1)
    n=a.shape[1]//cols
    for i in range(cols*(a.shape[0]//n)):
        y,x=divmod(i,cols)
        c=a[y*n:y*n+n,x*n:x*n+n].astype(float)
        g=cv2.cvtColor((165+(c[:,:,:3]-165)*c[:,:,3:]/255).astype('uint8'),cv2.COLOR_BGR2GRAY)
        lines=cv2.createLineSegmentDetector().detect(g)[0]
        hits=[]
        for x1,y1,x2,y2 in ([] if lines is None else lines.reshape(-1,4)):
            if abs(x2-x1)<20: continue
            angle=np.degrees(np.arctan((y2-y1)/(x2-x1)))
            if abs(angle)<55: hits.append((round(float(abs(x2-x1))),round(float(angle),1)))
        yield sorted(hits,reverse=True)
# Round pots, clocks, fountains and stove barrels have no straight reference rail.
# Compare the longest detected structural lines with the actual 100 x 50 floor.
root = Path(__file__).resolve().parents[1] / 'art'
target = np.degrees(np.arctan2(25,50))
checks = {
    'trophies-left': (1, {0}),
    'asym-left': (4, {0,4,5,7,8,9,10,14,16,17,18,19}),
    'asym-back': (4, {0,1,4,5,6,7,8,9}),
    'details': (4, set(range(32)) - {18,19,22,23} | {33,34,35,36,37,38,39,48,49,52,53,54,55,58,59,60,61,64,65,66,67,68,69,70,71}),
    'furn': (5, {0,1,2,3}),
    'outdoor': (4, {0,1,8,9,12,13}),
}
for sheet,(cols,indices) in checks.items():
    cells = list(angles(str(root / (sheet+('.webp' if sheet in ('details','trophies-left','asym-left','asym-back') else '.png'))),cols))
    for i in sorted(indices):
        edges = cells[i][:3]
        assert edges, (sheet,i,'no reference edges')
        angle = np.median([abs(a) for _,a in edges])
        # details 14 and 30 have only short rails: re-saving the sheet, with their own pixels unchanged, moves the measure by up to 1.2 deg.
        tolerance = 1.5 if sheet == 'details' and i in (4,5,6,7) else 4 if sheet == 'details' and i in (14,30) else 3
        assert abs(angle-target) <= tolerance, (sheet,i,edges,angle)
        print(f'{sheet} {i:02d}  {angle:.1f} deg')

# The back of a piece is the cell after its front (tables have one cell). A redraw of the front alone leaves the old piece
# on the two turned views: the two cells must stand about equally tall (a chimney or a hologram may make up a quarter).
import re
data = (root.parent / 'data.js').read_text(encoding='utf-8')
details = cv2.imdecode(np.fromfile(str(root / 'details.webp'), dtype=np.uint8), -1)
def height(i):
    y, x = divmod(i, 4)
    rows = np.where((details[y*240:y*240+240, x*240:x*240+240, 3] > 60).any(1))[0]
    return int(rows[-1] - rows[0] + 1)
for line in data.splitlines():
    m = re.search(r"id: '(\w+)'.*?\bpair: (\d+)", line)
    if not m or "cat: 'table'" in line:
        continue
    piece, front = m[1], int(m[2])
    a, b = height(front), height(front + 1)
    assert min(a, b) >= .72 * max(a, b), (piece, 'front and back differ in height', a, b)
    print(f'{piece} front {a} back {b}')
