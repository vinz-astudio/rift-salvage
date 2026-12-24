"""Follow the drawn line of an opening pixel by pixel between hand-set corners, so that chips, cracks and bends stay sharp."""
import heapq
import cv2, numpy as np

def cost_of(img):
    g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float32)
    around = cv2.GaussianBlur(cv2.dilate(g, np.ones((9, 9))), (0, 0), 3)          # how much darker than its surroundings
    dark = cv2.GaussianBlur(np.clip((around - g) / 70, 0, 1), (0, 0), 1.6)      # highest in the middle of the line
    return 1 + 16 * (1 - dark) ** 2

def walk(cost, a, b, pad=14):
    x0, x1 = min(a[0], b[0]) - pad, max(a[0], b[0]) + pad + 1; y0, y1 = min(a[1], b[1]) - pad, max(a[1], b[1]) + pad + 1
    c = cost[y0:y1, x0:x1]; h, w = c.shape; yy, xx = np.mgrid[y0:y1, x0:x1]; L = np.hypot(b[0] - a[0], b[1] - a[1]) + 1e-6
    # Where the line is broken the path must not run off to the next line: far from the chord it gets dear.
    off = np.abs((xx - a[0]) * (b[1] - a[1]) - (yy - a[1]) * (b[0] - a[0])) / L; c = c + np.maximum(0, off - 4 - L * .08) ** 2 * 1.5; s, e = (a[1] - y0, a[0] - x0), (b[1] - y0, b[0] - x0)
    best = np.full((h, w), np.inf); best[s] = 0; back = {}; q = [(0., s)]
    while q:
        d, p = heapq.heappop(q)
        if p == e: break
        if d > best[p]: continue
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                y, x = p[0] + dy, p[1] + dx
                if (dy or dx) and 0 <= y < h and 0 <= x < w:
                    n = d + c[y, x] * (1.414 if dy and dx else 1)
                    if n < best[y, x]: best[y, x] = n; back[y, x] = p; heapq.heappush(q, (n, (y, x)))
    path = [e]
    while path[-1] != s: path.append(back[path[-1]])
    return [(x + x0, y + y0) for y, x in path[::-1]]

def snap(cost, p, r=3):
    x, y = p; w = cost[y - r:y + r + 1, x - r:x + r + 1]; yy, xx = np.mgrid[-r:r + 1, -r:r + 1]
    i = (w + .35 * np.hypot(xx, yy)).argmin(); return (x + int(xx.flat[i]), y + int(yy.flat[i]))

def trace(img, corners, inside=1.5):
    """corners: clockwise from the left end. Returns the edge just inside the drawn line, and the share of it that lies on a line."""
    big = 2; im = cv2.resize(img, None, fx=big, fy=big, interpolation=cv2.INTER_CUBIC); cost = cost_of(im)
    pts = [snap(cost, (round(x * big), round(y * big)), 5) for x, y in corners]; path = []
    for a, b in zip(pts, pts[1:] + pts[:1]): path += walk(cost, a, b)[:-1]
    on = np.mean([cost[y, x] < 9 for x, y in path])
    m = np.zeros(im.shape[:2], 'u1'); cv2.fillPoly(m, [np.array(path)], 1)
    dist = cv2.distanceTransform(m, cv2.DIST_L2, 5); m = (dist > inside * big).astype('u1')
    c = max(cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea)
    c = cv2.approxPolyDP(c, .7, True)[:, 0] / big                                # .35 px: corners survive, stair steps go
    return c, on
