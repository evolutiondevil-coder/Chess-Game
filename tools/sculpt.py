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
    """Кон: глава (дърво), отделно грива с кичури и юзда (метал). Гледа по +x."""
    from scipy.spatial import cKDTree
    g = Grid((-.46, .16, -.27), (.54, 1.30, .27), .0062)
    X, Y, Z = g.X, g.Y, g.Z; az = np.abs(Z); x, y = X[:, :, 0], Y[:, :, 0]
    # Силует: гърди, тясно гърло, челюст, дълга муцуна, чело, тил
    neck = spline([(.215, .16), (.243, .26), (.236, .36), (.185, .455), (.118, .54), (.082, .63), (.092, .74), (.09, .88), (.035, .985), (-.055, .995),
                   (-.155, .93), (-.232, .81), (-.268, .66), (-.268, .50), (-.245, .33), (-.225, .16)], corners=[0, 15])
    head = spline([(-.01, .77), (.045, .665), (.125, .612), (.205, .628), (.285, .585), (.36, .535), (.425, .528), (.468, .568), (.468, .632), (.418, .70), (.345, .775),
                   (.275, .862), (.20, .955), (.115, 1.015), (.02, 1.005), (-.04, .90)])
    dn, dh = g.poly(neck), g.poly(head)
    def inflate(d, T, R):
        t = np.clip(-d / R, 0, 1); prof = np.sqrt(np.clip(1 - (1 - t) ** 2, 0, 1)) * T
        inside = (az - prof[:, :, None]) * .75
        return np.where(d[:, :, None] < 0, inside, np.maximum(d[:, :, None], inside))
    Tn = .088 + .115 * ss(.52, .16, y)
    Th = .128 - .058 * ss(.14, .36, x) + .016 * ss(.38, .45, x)
    F = smin(inflate(dn, Tn, .13), inflate(dh, Th, .10), .03)
    # Вратът се разлива в основата
    disc = np.maximum(np.hypot(X, Z) - .188, Y - .212)
    F = smin(F, disc, .075); neckF = F.copy()
    # Кръгла челюст, скула от окото към ноздрата
    cheek = np.sqrt(((X - .105) / 1.0) ** 2 + ((Y - .755) / 1.12) ** 2 + ((az - .062) / .62) ** 2) - .112
    F = smin(F, cheek * .7, .018)
    t = np.clip(((X - .20) * .19 + (Y - .80) * -.155) / (.19 ** 2 + .155 ** 2), 0, 1)
    bone = np.sqrt((X - .20 - .19 * t) ** 2 + (Y - .80 + .155 * t) ** 2 + (az - (.098 - .035 * t)) ** 2) - (.030 - .008 * t)
    F = smin(F, bone, .022)
    # Надочна дъга и очна ямка; самото око е метално
    ex, ey = .205, .868
    brow = np.sqrt(((X - ex + .012) * .8 + (Y - ey - .026) * .35) ** 2 + (((Y - ey - .026) - (X - ex) * -.55) * 1.6) ** 2 + (az - .088) ** 2) - .040
    F = smin(F, brow, .016)
    sock = np.sqrt((X - ex) ** 2 + ((Y - ey) * 1.2) ** 2 + (az - .136) ** 2) - .040
    F = smax(F, -sock, .008)
    # Ноздра и бърни
    rim = np.sqrt((X - .424) ** 2 + ((Y - .622) * 1.1) ** 2 + (az - .050) ** 2) - .043
    F = smin(F, rim, .014)
    nos = np.sqrt(((X - .438) * .9 + (Y - .618) * .3) ** 2 + ((Y - .618) * 1.5 - (X - .438) * .4) ** 2 + (az - .092) ** 2) - .031
    F = smax(F, -nos, .008)
    my = .556 + .075 * (.47 - X)
    F = smax(F, -np.maximum(np.maximum(np.abs(Y - my) - .006, np.maximum(.33 - X, X - .52)), .026 - az), .010)
    # Уши: изправени и леко разтворени
    for sgn in (1, -1):
        u = np.clip((Y - .96) / .23, 0, 1); zc = Z * sgn - .058 - .022 * u; cx = .085 - .012 * u + .02 * u * u; r = .056 * (1 - u) ** .7 * (1 + .25 * np.sin(np.pi * u)) + .003
        cap = np.maximum(.96 - Y, 0) + np.maximum(Y - 1.188, 0)
        F = smin(F, (np.sqrt((X - cx) ** 2 + (zc / .74) ** 2 + cap ** 2) - r) * .8, .014)
        F = smax(F, -(np.sqrt(((X - cx - .040) / .85) ** 2 + (zc / .52) ** 2 + (np.maximum(1.0 - Y, 0) + np.maximum(Y - 1.15, 0)) ** 2) - r * .55), .006)
    # Мускул по гърдите и жлеб зад челюстта
    F = F + .012 * np.exp(-(((X + .012 - .10 * (Y - .75)) / .020) ** 2)) * ss(.56, .66, Y) * ss(.92, .82, Y) * ss(.02, .06, az)

    # Грива: гребен по тила и кичури, които падат от двете страни
    c = np.array(neck); back = c[(c[:, 1] > .235) & ((c[:, 0] < -.02) | (c[:, 1] > .975)) & (c[:, 0] < .05)]
    back = back[np.argsort(-np.arctan2(back[:, 1] - .45, back[:, 0] - .12) % (2 * np.pi))]
    # Кичур над челото, между ушите
    lead = np.array(spline([(.205, .962), (.15, 1.028), (.075, 1.045), (.0, 1.02), (.04, .99), (.12, .985)], corners=[0, 3])); lead = lead[:160]
    if np.hypot(*(back[0] - lead[-1])) > np.hypot(*(back[-1] - lead[-1])): back = back[::-1]
    line = np.r_[lead, back]; s_ = np.r_[0, np.cumsum(np.hypot(*np.diff(line, axis=0).T))]; total = s_[-1]
    dist, idx = cKDTree(line).query(np.stack([x.ravel(), y.ravel()], 1)); dist = dist.reshape(x.shape); arc = s_[idx].reshape(x.shape)
    out = np.where((dn < 0) | (dh < 0), -dist, dist)              # >0 извън врата
    fore = ss(.30, .20, arc); tail = ss(total - .05, total - .27, arc)
    ph = arc / .118 + np.clip(-out, 0, .2) * 3.2; lock = np.abs(np.sin(np.pi * ph)) ** .6; frac = ph - np.floor(ph)
    deep = (.135 - .055 * (1 - frac) ** 1.5) * (1 - .80 * fore) * (.15 + .85 * tail) * (1 - .5 * ss(-.06, .04, x))   # докъде пада кичурът
    rise = (.034 + .022 * lock) * (.08 + .92 * tail) * (1 - .25 * fore)
    half = (.060 - .020 * fore) * (.6 + .4 * tail) * np.sqrt(np.clip(1 - np.clip(out / rise, 0, 1) ** 2, 0, 1))
    crest = np.maximum((az - half[:, :, None]) * .8, np.maximum(out - rise, -out - .03)[:, :, None])
    shell = np.maximum(neckF - ((.010 + .020 * lock) * tail - .012 * (1 - tail))[:, :, None], (-out - deep)[:, :, None]); shell = np.maximum(shell, (out - .02)[:, :, None])
    M = smin(crest, shell, .012); M = np.maximum(M, (.235 - Y)); M = np.maximum(M, -(neckF + .05))

    # Юзда: каишка през носа и каишка от нея до зад ушите
    skin = F - .0085
    a = np.array([.352, .655]); n1 = np.array([.80, -.60]); q = (X - a[0]) * n1[0] + (Y - a[1]) * n1[1]
    nose = np.maximum(np.maximum(np.abs(q) - .0155, skin), np.hypot(X - a[0], Y - a[1]) - .15)
    p0, p1 = np.array([.352, .655]), np.array([.045, .955]); d = p1 - p0; L = np.hypot(*d); d /= L
    al = (X - p0[0]) * d[0] + (Y - p0[1]) * d[1]; ac = -(X - p0[0]) * d[1] + (Y - p0[1]) * d[0] - .068 * np.sin(np.pi * np.clip(al / L, 0, 1))
    side = np.maximum(np.maximum(np.abs(ac) - .0125, skin), np.maximum(-al, al - L)); side = np.maximum(side, .03 - az)
    B = np.maximum(np.minimum(nose, side), -(F + .02))
    F = np.maximum(F, .20 - Y)
    print(' глава'); H = mesh(g, F, 9000, 1.15); print(' грива'); M = mesh(g, M, 5200, 1.0); print(' юзда'); B = mesh(g, B, 1800, .7)
    return H, M, B

def bishop():
    """Офицер: островърха митра с широк диагонален прорез към играча; в прореза лежи метална ивица."""
    g = Grid((-.27, .62, -.27), (.27, 1.28, .27), .0050)
    X, Y, Z = g.X, g.Y, g.Z; r = np.sqrt(X ** 2 + Z ** 2)
    prof = spline([(0, .655), (.110, .662), (.172, .705), (.208, .785), (.200, .880), (.156, .990), (.092, 1.100), (.036, 1.180), (0, 1.205)], corners=[0, 8])
    G2 = Grid((-.05, .60, 0), (.30, 1.28, .01), .002); d = G2.poly(np.r_[prof, [[-.05, 1.205], [-.05, .655]]])
    egg = map_coordinates(d, [(r - G2.lo[0]) / G2.h, (Y - G2.lo[1]) / G2.h], order=1, mode='nearest')
    # n: посоката към играча (около 58° отгоре), прорезът минава напречно през средата на видимата страна
    el = np.deg2rad(52); n = np.array([0, np.sin(el), np.cos(el)]); up = np.array([0, np.cos(el), -np.sin(el)]); ri = np.array([1., 0, 0]); tl = np.deg2rad(48)
    dd = ri * np.cos(tl) + up * np.sin(tl); m = np.cross(n, dd); c0 = np.array([0, .895, 0])
    P = [X - c0[0], Y - c0[1], Z - c0[2]]; u = sum(P[i] * m[i] for i in range(3)); w = sum(P[i] * n[i] for i in range(3))
    slot = np.maximum(np.abs(u) - .043, -w + .015)
    F = smax(egg, -slot, .014)
    gold = np.maximum(np.maximum(np.abs(u) - .051, -w - .02), egg + .017)
    print(' митра'); A = mesh(g, F, 4600, 1.0); print(' ивица'); S = mesh(g, gold, 900, .8)
    return A, S

print('кон'); k, km, kb = knight(); print('офицер'); b, bs = bishop()
json.dump(dict(knight=k, mane=km, bridle=kb, bishop=b, slash=bs), open(sys.argv[1] if len(sys.argv) > 1 else 'src/data/meshes.json', 'w'))
