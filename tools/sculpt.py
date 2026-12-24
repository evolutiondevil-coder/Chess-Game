"""Извайва коня и главата на офицера като обемни (SDF) модели и ги записва компактно в src/data/meshes.json."""
import numpy as np, json, base64, sys
from scipy.ndimage import gaussian_filter, map_coordinates, distance_transform_edt
from scipy.interpolate import splprep, splev
from skimage.measure import marching_cubes
from skimage.draw import polygon2mask
import fast_simplification

def spline(pts, n=900, corners=()):
    """Затворен гладък контур; индексите в corners остават остри."""
    P = np.array(pts, float); k = len(P); out = []
    cs = sorted(corners) or [0]
    for a, b in zip(cs, cs[1:] + [cs[0] + k]):
        seg = np.array([P[i % k] for i in range(a, b + 1)])
        if len(seg) == 2: out.append(np.linspace(seg[0], seg[1], 30, endpoint=False)); continue
        deg = min(3, len(seg) - 1)
        tck, _ = splprep(seg.T, s=0, k=deg)
        out.append(np.array(splev(np.linspace(0, 1, 160, endpoint=False), tck)).T)
    return np.concatenate(out)

class Grid:
    def __init__(s, lo, hi, h):
        s.lo, s.h = np.array(lo, float), h
        s.n = np.ceil((np.array(hi) - s.lo) / h).astype(int)
        ax = [s.lo[i] + h * np.arange(s.n[i]) for i in range(3)]
        s.X, s.Y, s.Z = np.meshgrid(*ax, indexing='ij'); s.ax = ax
    def poly(s, pts):
        q = (np.asarray(pts) - s.lo[:2]) / s.h
        m = polygon2mask(tuple(s.n[:2]), q)
        return (distance_transform_edt(~m) - distance_transform_edt(m)) * s.h   # <0 вътре

def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def mesh(g, F, tris, blur=1.0):
    F = gaussian_filter(F, blur)
    v, f, _, _ = marching_cubes(F, 0)
    solid = (F < 0).astype(np.float32); occ = gaussian_filter(solid, .045 / g.h)
    v2, f2 = fast_simplification.simplify(v.astype(np.float32), f.astype(np.int32), max(0, 1 - tris / len(f)), agg=7)
    G = [gaussian_filter(np.gradient(F, axis=i), .8) for i in range(3)]
    nn = np.stack([map_coordinates(q, v2.T, order=1) for q in G], 1); nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-9
    a = v2[f2]; fn = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0])
    if (fn * nn[f2].mean(1)).sum() < 0: f2 = f2[:, ::-1]
    ao = np.clip(1 - (map_coordinates(occ, v2.T, order=1) - .5) * 3.2, .25, 1)
    p = v2 * g.h + g.lo
    print(f'  {len(v2)} върха, {len(f2)} триъгълника (от {len(f)})')
    q = np.round(p * 16000).astype('<i2'); nq = np.round(nn * 127).astype('i1'); aq = np.round(ao * 255).astype('u1')
    e = lambda x: base64.b64encode(x.tobytes()).decode()
    return dict(n=len(v2), p=e(q), nr=e(nq), ao=e(aq), i=e(f2.astype('<u2')))

def knight():
    g = Grid((-.42, .16, -.27), (.50, 1.20, .27), .0062)
    X, Y, Z = g.X, g.Y, g.Z; az = np.abs(Z); x, y = X[:, :, 0], Y[:, :, 0]
    # Силует: гърди, гърло, челюст, муцуна, чело, тил и грива
    neck = spline([(.235, .16), (.262, .27), (.262, .38), (.225, .475), (.165, .56), (.135, .64), (.14, .74), (.12, .86), (.055, .945), (-.05, .945),
                   (-.155, .885), (-.235, .78), (-.285, .64), (-.305, .48), (-.295, .32), (-.262, .16)], corners=[0, 15])
    head = spline([(.02, .72), (.075, .625), (.15, .585), (.225, .60), (.29, .575), (.35, .548), (.405, .555), (.435, .60), (.425, .66), (.375, .715), (.31, .775),
                   (.245, .845), (.175, .925), (.10, .975), (.02, .955), (-.03, .86)])
    dn, dh = g.poly(neck), g.poly(head)
    def inflate(d, T, R):
        t = np.clip(-d / R, 0, 1); prof = np.sqrt(np.clip(1 - (1 - t) ** 2, 0, 1)) * T
        inside = (az - prof[:, :, None]) * .75
        return np.where(d[:, :, None] < 0, inside, np.maximum(d[:, :, None], inside))
    # Дебелина: основата е широка, към тила се стеснява
    Tn = .098 + .135 * ss(.62, .16, y) - .018 * ss(-.12, -.30, x) * ss(.3, .5, y)
    Th = .118 - .050 * ss(.12, .34, x) + .012 * ss(.36, .42, x)
    F = smin(inflate(dn, Tn, .15), inflate(dh, Th, .095), .035)
    # Буза (кръгла челюст)
    cheek = np.sqrt(((X - .115) / 1.05) ** 2 + ((Y - .715) / 1.15) ** 2 + ((az - .055) / .62) ** 2) - .108
    F = smin(F, cheek * .7, .022)
    # Надочна дъга и око
    ex, ey = .188, .822
    brow = np.sqrt(((X - ex + .012) * .8 + (Y - ey - .022) * .35) ** 2 + (((Y - ey - .022) - (X - ex) * -.55) * 1.7) ** 2 + ((az - .078) * 1.0) ** 2) - .034
    F = smin(F, brow, .018)
    sock = np.sqrt((X - ex) ** 2 + ((Y - ey) * 1.25) ** 2 + (az - .122) ** 2) - .034
    F = smax(F, -sock, .010)
    eye = np.sqrt((X - ex) ** 2 + (Y - ey) ** 2 + (az - .093) ** 2) - .0245
    F = smin(F, eye, .003)
    # Ноздра
    nos = np.sqrt(((X - .398) * .9 + (Y - .637) * .3) ** 2 + ((Y - .637) * 1.6 - (X - .398) * .4) ** 2 + (az - .080) ** 2) - .024
    F = smax(F, -nos, .010)
    rim = np.sqrt((X - .388) ** 2 + ((Y - .645) * 1.15) ** 2 + (az - .045) ** 2) - .036
    F = smin(F, rim, .016); F = smax(F, -nos, .008)
    # Уста: тънка дъга
    my = .592 + .10 * (.43 - X) ** 1.0 * .55
    mouth = np.maximum(np.abs(Y - my) - .0045, np.maximum(.30 - X, X - .47))
    F = smax(F, -np.maximum(mouth, .030 - az), .010)
    # Жлеб между бузата и муцуната
    # Уши
    for sgn in (1, -1):
        zc = Z * sgn - .052; u = np.clip((Y - .93) / .175, 0, 1)
        cx = .082 + .010 * u - .03 * u * u; r = .046 * (1 - u) ** .75 + .003
        ear = np.sqrt(((X - cx) / 1.0) ** 2 + ((zc - .012 * u) / .72) ** 2 + (np.maximum(.93 - Y, 0) + np.maximum(Y - 1.105, 0)) ** 2) - r
        F = smin(F, ear * .8, .016)
        inner = np.sqrt(((X - cx - .032) / .8) ** 2 + ((zc - .012 * u) / .5) ** 2 + (np.maximum(.965 - Y, 0) + np.maximum(Y - 1.07, 0)) ** 2) - r * .52
        F = smax(F, -inner, .008)
    # Грива: вълнисти кичури по тила
    c = np.array(neck); back = c[(c[:, 0] < .06) & (c[:, 1] > .24) & ((c[:, 0] < -.02) | (c[:, 1] > .93))]
    back = back[np.argsort(-np.arctan2(back[:, 1] - .45, back[:, 0] - .12) % (2 * np.pi))][::1]
    from scipy.spatial import cKDTree
    s_ = np.r_[0, np.cumsum(np.hypot(*np.diff(back, axis=0).T))]
    dist, idx = cKDTree(back).query(np.stack([x.ravel(), y.ravel()], 1)); dist = dist.reshape(x.shape); arc = s_[idx].reshape(x.shape)
    band = ss(.135, .10, dist) * (dn < .02)
    ph = arc / .098 + dist * 4.6                          # кичурите са наклонени
    lock = np.abs(np.sin(np.pi * ph)) ** .55
    lift = band * (.020 * lock - .004)
    edge = np.exp(-((dist - .118) / .012) ** 2) * (dn < 0) * .010
    F = F - (lift - edge)[:, :, None] * np.where(az < .3, 1, 0) * .95
    # Слива се с основата
    F = np.maximum(F, .20 - Y)
    return mesh(g, F, 9000, 1.15)

def bishop():
    g = Grid((-.24, .64, -.24), (.24, 1.16, .24), .0048)
    X, Y, Z = g.X, g.Y, g.Z; r = np.sqrt(X ** 2 + Z ** 2)
    prof = spline([(0, .66), (.080, .665), (.120, .705), (.143, .775), (.136, .865), (.104, .965), (.056, 1.055), (.0, 1.10)], corners=[0, 7])
    G2 = Grid((-.05, .60, 0), (.26, 1.18, .01), .002); d = G2.poly(np.r_[prof, [[-.05, 1.10], [-.05, .66]]])
    F = map_coordinates(d, [(r - G2.lo[0]) / G2.h, (Y - G2.lo[1]) / G2.h], order=1, mode='nearest')
    # Цепката на митрата
    a = np.deg2rad(56); u = (X - .055) * np.sin(a) - (Y - .905) * np.cos(a); w = (X - .055) * np.cos(a) + (Y - .905) * np.sin(a)
    cut = np.maximum(np.abs(u) - .019, -w - .075)
    F = smax(F, -cut, .012)
    # Листовиден релеф отстрани
    ang = np.arctan2(Z, X)
    F = F + .0045 * np.exp(-((np.abs(np.abs(ang) - 1.75) - .42 * np.clip((1.0 - Y) / .3, 0, 1)) * r / .012) ** 2) * ss(.69, .74, Y) * ss(1.0, .93, Y)
    return mesh(g, F, 4200, 1.0)

print('кон'); k = knight(); print('офицер'); b = bishop()
json.dump(dict(knight=k, bishop=b), open(sys.argv[1] if len(sys.argv) > 1 else 'src/data/meshes.json', 'w'))
