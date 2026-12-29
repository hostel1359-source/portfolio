"""Sculpts the man who waves behind the name, and writes public/host.dat.

Everything is a signed distance field, meshed part by part (skin, hair, jacket ...), so every
edge between materials is a real edge. Run: python tools/host.py [preview.png]
Metres, y up, facing +z. His right arm (-x) is modelled mid-wave.
"""
import gzip, json, struct, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from scipy import ndimage

rng = np.random.default_rng(7)
LAT = ndimage.gaussian_filter(rng.standard_normal((48, 48, 48)), 0.75, mode='wrap')
LAT = (LAT / LAT.std() * 0.33).astype(np.float32)

def noise(p, f, o=0.0):
    q = np.stack([(p[i] * (f[i] if np.ndim(f) else f) + o + i * 7.3) for i in range(3)])
    return ndimage.map_coordinates(LAT, q, order=1, mode='grid-wrap')

def V(*a): return np.array(a, float)
def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)
def ln(*v): return np.sqrt(sum(x * x for x in v))
def ell(p, c, r):
    q = [(p[i] - c[i]) for i in range(3)]
    k0 = ln(*[q[i] / r[i] for i in range(3)]); k1 = ln(*[q[i] / r[i] ** 2 for i in range(3)])
    return k0 * (k0 - 1) / np.maximum(k1, 1e-9)
def sph(p, c, r): return ln(p[0] - c[0], p[1] - c[1], p[2] - c[2]) - r
def seg(p, a, b):
    d = np.subtract(b, a).astype(float); L = d @ d
    q = [p[i] - a[i] for i in range(3)]
    t = np.clip(sum(q[i] * d[i] for i in range(3)) / L, 0, 1)
    return t, ln(*[q[i] - d[i] * t for i in range(3)])
def cap(p, a, b, ra, rb=None):
    t, d = seg(p, a, b)
    return d - (ra + ((ra if rb is None else rb) - ra) * t)
def curve(y, ys, vs): return np.interp(y, ys, vs)
def mir(p): return [np.abs(p[0]), p[1], p[2]]
def rotate(p, c, ax, ang):
    """coordinates of p in a frame turned by ang about axis ax through c"""
    s, k = np.sin(ang), np.cos(ang); i, j = [(1, 2), (2, 0), (0, 1)][ax]
    q = [p[n] - c[n] for n in range(3)]; r = list(q)
    r[i] = k * q[i] + s * q[j]; r[j] = -s * q[i] + k * q[j]
    return r

# ---------------------------------------------------------------- pose
SH_R, EL_R, WR_R = V(-.186, 1.468, -.012), V(-.408, 1.300, .070), V(-.452, 1.556, .118)
SH_L, EL_L, WR_L = V(.186, 1.462, -.012), V(.292, 1.190, -.062), V(.196, .950, .062)
HEAD = V(0, 1.694, .014)
HIP = [(-.092, .930, 0), (.092, .935, 0)]
KNEE = [(-.128, .505, .040), (.104, .505, .012)]
ANK = [(-.158, .098, .012), (.108, .098, -.022)]
TOE = [-.36, .16]

# ---------------------------------------------------------------- head (centimetres, own frame)
def H(p): return [(p[i] - HEAD[i]) * 100 for i in range(3)]

def smile(q):
    """the opening between the lips: distance, upper edge, lower edge"""
    x2 = q[0] ** 2
    up, lo = -5.05 + .13 * x2, -6.05 + .325 * x2
    return np.maximum(q[1] - up, lo - q[1]) * np.where(np.abs(q[0]) > 1.2, .72, .95), up, lo
def teeth(p):
    q = H(p); m = mir(q); o2, up, lo = smile(q)
    z = q[2] - (8.42 - .17 * q[0] ** 2)
    gap = .05 * ss(.10, 0, np.abs((m[0] / .74 + 0) % 1 - 0) * .74) + .05 * ss(.10, 0, np.abs(1 - (m[0] / .74) % 1) * .74)
    return np.maximum(np.maximum(np.abs(z + gap) - .32, m[0] - 2.35), np.maximum(q[1] - up - .35, -5.92 + .05 * q[0] ** 2 - q[1])) / 100

def head_cm(q):
    m = mir(q)
    d = ell(q, (0, 3.0, -1.0), (7.35, 8.3, 9.5))
    d = smin(d, ell(q, (0, -1.6, 2.9), (6.15, 8.6, 5.9)), 2.0)
    d = smin(d, cap(m, (5.35, -4.6, -.6), (2.3, -9.3, 6.0), 1.45, 1.3), 1.9)           # jaw
    d = smin(d, ell(q, (0, -9.4, 6.9), (2.25, 1.55, 1.7)), 1.7)                          # chin
    d = smin(d, sph(m, (4.25, -1.5, 6.1), 1.75), 1.9)                                   # cheekbones
    d = smin(d, sph(m, (3.05, -4.0, 6.9), 1.35), 1.7)                                   # smiling cheeks
    d = smin(d, cap(m, (4.7, 2.65, 6.6), (1.0, 2.35, 8.35), .75), 1.4)                  # brow
    d = smax(d, -sph(m, (3.2, .75, 10.0), 1.75), 1.3)                                   # sockets
    d = smin(d, sph(m, (3.15, .75, 7.15), 1.2), .35)
    n = cap(q, (0, 2.0, 8.35), (0, -2.0, 10.35), .62, .82)                              # nose
    n = smin(n, sph(q, (0, -2.25, 10.45), .98), .7)
    n = smin(n, ell(m, (1.18, -2.6, 9.25), (.74, .72, .95)), .55)
    n = smax(n, -ell(m, (.58, -3.35, 9.95), (.36, .4, .62)), .25)
    d = smin(d, n, .95)
    # mouth: a closed, easy smile
    d = smin(d, ell(q, (0, -5.6, 7.3), (3.1, 2.0, 1.75)), 1.3)
    o2, up, lo = smile(q)
    r = np.sqrt(np.clip(1 - (m[0] / 2.75) ** 2, 0.02, 1))
    face = 8.95 - .15 * m[0] ** 2
    d = smin(d, ln(q[1] - up - .16, q[2] - face) - .34 * r, .45)
    d = smin(d, ln(q[1] - lo + .24, q[2] - face + .12) - .46 * r, .45)
    d = smax(d, -np.maximum(o2, 7.3 - q[2]), .1)
    d = smax(d, -cap(m, (1.95, -3.2, 9.3), (3.35, -5.7, 8.35), .2), 1.1)                # laugh lines
    d = smax(d, -cap(q, (0, -3.6, 9.75), (0, -4.6, 9.75), .22), .5)
    # ears
    e = rotate(m, (7.35, -.2, -1.1), 0, -.16); e = [e[0] - .22 * np.maximum(-e[2], 0), e[1], e[2]]
    ear = ell(e, (0, 0, -.2), (.62, 3.05, 1.85))
    ear = smax(ear, -ell(e, (.72, .35, .1), (.55, 2.1, 1.15)), .35)
    ear = smin(ear, ell(e, (.12, -.15, 1.1), (.4, .75, .4)), .3)
    d = smin(d, ear, .45)
    # neck
    nk = cap(q, (0, -6.5, -2.4), (0, -20, -4.2), 5.25, 5.6)
    nk = smin(nk, cap(m, (5.3, -4.8, -2.6), (1.7, -19, 1.2), 1.0, 1.15), 1.5)
    nk = smin(nk, sph(q, (0, -12.2, 2.75), .75), 1.3)
    return smin(d, nk, 1.5)

def beard_mask(q):
    m = mir(q)
    n = noise(q, 1.7) * .55
    line = np.interp(m[0], [0, 1.9, 2.9, 4.2, 5.6, 6.6, 8], [-3.7, -3.75, -4.4, -4.6, -3.6, -.8, 2.0])
    a = ss(.35, -.35, q[1] + n - line) * ss(-11.9, -10.7, q[1] + n + .32 * np.maximum(6 - q[2], 0) * .35)
    a *= ss(-.7, .5, q[2] + n * .6 + .25 * np.minimum(q[1] + 4, 0) * -.2)
    a *= ss(.42, .78, smile(q)[0])
    a *= 1 - .75 * ss(1.0, .5, ln((m[0] - 1.35) / .8, (q[1] + 7.35) / .55))
    return a

def skin_head(p):
    q = H(p); b = beard_mask(q)
    f = head_cm(q) - b * (.16 + .16 * np.abs(noise(q, (6.5, 2.6, 6.5), 3)))
    return smax(f, -(q[1] + 18.6), .1) / 100

def hair(p):
    q = H(p); m = mir(q)
    base = ell(q, (0, 3.0, -1.0), (7.35, 8.3, 9.5))
    front = np.interp(m[0], [0, 2.5, 4.6, 5.6, 6.3, 7.2, 9], [7.3, 7.35, 6.9, 5.4, 3.3, 1.4, 1.0])
    top = ss(4.0, 9.0, q[1]) * (1 - .6 * ss(3.6, 7.4, m[0]))
    edge = 1 - .72 * ss(3.2, -.4, q[1] - front) * ss(1, 4, q[2])
    # swept back and up from the forehead, tight at the sides
    flow = [q[0] * 1.9 + np.sin(q[2] * .5) * .4, q[1] * .55, (q[2] + q[0] * .22) * .34]
    st = 1 - np.abs(noise(flow, (1.15, .9, .9), 11)) * 1.5
    st2 = 1 - np.abs(noise(flow, (2.9, 1.2, 1.1), 5)) * 1.4
    thick = .45 + top * (1.45 + .85 * ss(0, 7.5, q[2]) + .25 * np.sin(q[0] * .5 + 1)) + (st * .5 + st2 * .22) * (.12 + top * .95)
    d = base - thick * edge
    front = front + noise(q, .9, 2) * .35
    cut = np.where(q[2] > -1.2, front - q[1], -99)
    side = ss(-1.6, .2, q[2])                                  # sideburn meets the beard
    low = np.interp(q[2], [-11, -6, -3.2, -1.7, -.6, 1.2, 2.6, 3.4], [-6.6, -6.4, -3.0, 2.6, 2.7, -2.6, -1.6, 1.8])
    low = np.where(q[2] > 3.4, front, low)
    cut = (low + noise(q, 1.1, 9) * .3 - q[1]) * .75
    d = smax(d, cut, .9)
    return smax(d, -(base + .55), .1) / 100

def shades(q):
    """2D distance to a lens outline, and distance off the curved front"""
    m = mir(q)
    x, y = m[0] - 3.2, q[1] - .85
    hw = 2.42 + y * .16; hh = 1.72
    ax, ay = np.abs(x + .1 * np.minimum(y, 0)) - (hw - .95), np.abs(y - x * .05) - (hh - .95)
    d2 = ln(np.maximum(ax, 0), np.maximum(ay, 0)) + np.minimum(np.maximum(ax, ay), 0) - .95
    return m, d2, q[2] - (10.15 - .034 * m[0] ** 2 - (q[1] - .7) * -.09)
def frame(p):
    q = H(p); m, d2, z = shades(q)
    rim = np.maximum(np.abs(d2 - .14) - .17, np.abs(z) - .22)
    rim = np.minimum(rim, np.maximum(cap([m[0], q[1], z], (0, 1.62, 0), (.9, 1.5, 0), .22), np.abs(z) - .24))
    arm = cap(m, (5.6, 1.7, 9.0), (7.75, 1.35, 3.0), .24, .2)
    arm = smin(arm, cap(m, (7.75, 1.35, 3.0), (7.85, 1.0, -1.6), .2), .1)
    return (smin(rim, arm, .15) - .05) / 100
def lens(p):
    q = H(p); m, d2, z = shades(q)
    return np.maximum(d2 - .06, np.abs(z) - .2) / 100

# ---------------------------------------------------------------- right hand
def basis(a, b, hint):
    y = (b - a) / np.linalg.norm(b - a); x = np.cross(y, hint); x /= np.linalg.norm(x)
    return np.stack([x, y, np.cross(x, y)])
HAND = basis(EL_R, WR_R + V(-.012, .03, -.004), V(.08, 0, 1))
def hand(p):
    q = [sum((p[i] - WR_R[i]) * HAND[k][i] for i in range(3)) * 100 for k in range(3)]
    # q: x toward the thumb, y toward the fingertips, z out of the palm
    d = cap(q, (0, -7, 0), (0, .2, 0), 2.5, 2.35)
    d = smin(d, ell(q, (0, 0, 0), (2.7, 2.4, 1.85)), 1.0)
    palm = [np.abs(q[0] - .1) - 2.75, np.abs(q[1] - 5.1) - 3.0, np.abs(q[2] + .008 * q[0] ** 2) - .45]
    pd = ln(*[np.maximum(v, 0) for v in palm]) + np.minimum(np.maximum(np.maximum(palm[0], palm[1]), palm[2]), 0) - 1.05
    d = smin(d, pd, 1.6)
    d = smin(d, ell(q, (2.35, 3.2, .95), (1.35, 2.5, 1.1)), .9)          # thumb pad
    d = smin(d, ell(q, (-2.5, 3.4, .75), (1.05, 2.7, .95)), .9)
    d = smax(d, -ell(q, (.1, 5.0, 2.5), (1.7, 2.4, 1.25)), .8)
    f = [(3.0, 8.5, .15, 7.5, .86, .20), (1.05, 9.0, 0, 8.3, .88, .05), (-.95, 8.75, 0, 7.7, .84, -.08), (-2.75, 7.9, .1, 6.2, .74, -.25)]
    for x, y, z, L, r, a in f:
        P = V(x, y - 1.1, z); c = .10
        for frac, rr in ((.50, r), (.28, r * .94), (.24, r * .87)):
            Q = P + L * frac * V(np.sin(a), np.cos(a) * np.cos(c), np.sin(c))
            if frac == .5: P = P + V(0, .1, 0)
            s = cap(q, P, Q, rr, rr * .96)
            d = smin(d, s, .32 if frac == .5 else .12)
            P = Q; c += .16
    T0, T1, T2, T3 = V(2.2, 2.0, .7), V(4.35, 4.6, 1.35), V(5.5, 7.1, 1.35), V(5.95, 9.1, 1.05)
    d = smin(d, cap(q, T0, T1, 1.35, 1.12), .9); d = smin(d, cap(q, T1, T2, 1.05, .93), .25); d = smin(d, cap(q, T2, T3, .95, .78), .15)
    for a, b in (((-2.9, 7.0, 1.55), (1.2, 6.6, 1.55)), ((-1.6, 5.3, 1.45), (2.9, 6.3, 1.6)), ((.6, 1.6, 2.2), (2.6, 5.4, 1.75))):
        d = smax(d, -cap(q, a, b, .1), .3)
    return d / 100

# ---------------------------------------------------------------- body and clothes
YS = [.86, .95, 1.04, 1.12, 1.22, 1.32, 1.40, 1.46, 1.50, 1.535, 1.565]
def torso(p, grow=0.0):
    a = curve(p[1], YS, [.166, .168, .158, .153, .163, .178, .184, .166, .118, .072, .020])
    b = curve(p[1], YS, [.112, .112, .104, .102, .112, .122, .119, .103, .086, .066, .020])
    c = curve(p[1], YS, [.004, .002, .004, .006, .006, .002, -.006, -.014, -.018, -.016, -.016])
    x, z = p[0] / a, (p[2] - c) / b
    r = (np.abs(x) ** 2.35 + np.abs(z) ** 2.35) ** (1 / 2.35)
    d = (r - 1) * np.minimum(a, b) * .93
    m = mir(p)
    d = smin(d, cap(m, (.040, 1.488, -.028), (.172, 1.446, -.014), .036, .050), .035)      # shoulders
    d = smin(d, ell(m, (.078, 1.350, .058), (.092, .070, .052)), .07)                    # chest
    return d - grow

def ribs(t, n, depth): return (np.abs(np.sin(t * n)) - .5) * depth

def tee(p):
    fold = noise(p, (17, 6.5, 17), 2) * .0065 + noise([p[0] + p[1] * .5, p[1], p[2]], (9, 22, 9), 6) * .0045 * ss(1.18, .98, p[1])
    d = torso(p, .006) + fold * ss(1.44, 1.2, p[1])
    nk = ln(p[0] / .082, (p[2] + .012) / .080)                                              # crew neck
    line = 1.498 - .030 * ss(-.05, .07, p[2])
    d = smax(d, (p[1] - line), .006)
    return smax(d, .885 - p[1], .006)

def sleeve(p, s, e, w, seed):
    t1, d1 = seg(p, s, e); t2, d2 = seg(p, e, w)
    a = d1 - (.066 - .013 * t1); b = d2 - (.054 - .010 * t2)
    d = smin(a, b, .026)
    along = np.where(d1 < d2, t1 * .55, .55 + t2 * .45)
    n1 = noise(p, 11, seed)
    bend = np.exp(-((along - .55) / .17) ** 2)
    pit = np.exp(-(along / .16) ** 2)
    cuff = np.exp(-((along - .9) / .09) ** 2)
    d = d + np.sin(along * 55 + n1 * 11.0) * (.0030 * bend + .0018 * cuff + .0012 * pit) * (.35 + 1.3 * np.abs(noise(p, 8, seed + 2)) * 2) + noise(p, 13, seed + 4) * .0075
    # knitted cuff
    v = (w - e) / np.linalg.norm(w - e)
    h = sum((p[i] - w[i]) * v[i] for i in range(3))
    ang = np.arctan2(p[2] - w[2], p[0] - w[0])
    c = np.maximum(ln(*[p[i] - w[i] - v[i] * h for i in range(3)]) - .0375 + ribs(ang, 22, .0018), np.abs(h + .016) - .022) - .003
    d = np.maximum(d, h + .030)
    return np.minimum(d, c), h

def jacket(p):
    front = p[2] > 0
    fold = noise(p, (15, 5.0, 15), 21) * .0085 + noise([p[0] * .8 + p[1] * .6, p[1] - np.abs(p[0]) * .5, p[2]], (8, 19, 8), 33) * .006
    body = torso(p, .030) + fold * ss(1.50, 1.3, p[1])
    m = mir(p)
    hem = .905
    d = body
    aR, hR = sleeve(p, SH_R, EL_R, WR_R, 1); aL, hL = sleeve(p, SH_L, EL_L, WR_L + V(.006, .034, -.006), 8)
    d = smin(d, aR, .030); d = smin(d, aL, .030)
    # ribbed hem gathers the cloth in
    ang = np.arctan2(p[2], p[0] * .7)
    rib = np.maximum(torso(p, .024) + ribs(ang, 46, .0022), np.abs(p[1] - hem - .026) - .028) - .003
    d = smax(d, hem + .050 - p[1], .010); d = np.minimum(d, rib)
    # hollow, and open down the front
    inner = torso(p, .0135)
    d = smax(d, -np.where(m[0] < .30, inner, 1), .004)
    w = np.interp(p[1], [.88, 1.0, 1.2, 1.38, 1.47, 1.56], [.080, .070, .056, .058, .066, .062]) + noise([p[0] * 0, p[1], p[2] * 0], 14, 3) * .006
    d = np.where(front, smax(d, w - m[0], .005), d)
    # standing rib collar
    r = ln(p[0], (p[2] + .016 + (p[1] - 1.5) * .12) * .98)
    lean = .083 + (p[1] - 1.49) * .10
    ca = np.arctan2(p[2] + .016, p[0])
    col = np.maximum(np.abs(r - lean) - .0065 + ribs(ca, 40, .0014), np.abs(p[1] - 1.527 + .030 * ss(-.02, .09, p[2])) - .032) - .0025
    col = np.where(front, smax(col, w - .004 - m[0], .004), col)
    d = smin(d, col, .010)
    return d

def legs(p):
    out = None
    for i in (0, 1):
        h, k, a = V(*HIP[i]), V(*KNEE[i]), V(*ANK[i])
        t1, d1 = seg(p, h, k); t2, d2 = seg(p, k, a)
        c = smin(d1 - (.094 - .030 * t1), d2 - (.062 - .006 * t2 + .012 * np.sin(np.pi * np.clip(t2 * 1.5, 0, 1)) * 1), .03)
        s = p[1]
        kn = np.exp(-((s - k[1]) / .085) ** 2); an = np.exp(-((s - .135) / .055) ** 2); th = np.exp(-((s - .80) / .09) ** 2)
        n = noise(p, 10, 40 + i * 9)
        c = c + np.sin(s * 105 + n * 12 + p[0] * 24) * (.0020 * kn + .0050 * an) + noise([p[0] * 1.2 + s * .55, s, p[2]], (12, 24, 12), 50 + i) * (.0060 * th + .0060)
        out = c if out is None else smin(out, c, .022)
    return out
def trousers(p):
    d = legs(p)
    a = curve(p[1], [.80, .90, .98, 1.04], [.166, .172, .160, .152]); b = curve(p[1], [.80, .90, .98, 1.04], [.098, .112, .106, .102])
    pel = ((np.abs(p[0] / a) ** 2.3 + np.abs((p[2] - .001) / b) ** 2.3) ** (1 / 2.3) - 1) * b * .93
    pel = smax(pel, .845 - p[1], .05)
    d = smin(d, pel, .045)
    d = smin(d, ell(p, WR_L + V(-.040, -.050, -.006), (.040, .070, .030)), .045)       # hand in the pocket
    t, k = seg(p, WR_L + V(-.055, .008, .035), WR_L + V(.022, -.035, -.012))
    d = smax(d, -(k - .006), .006)
    d = smax(d, p[1] - 1.02, .006)
    return smax(d, .070 - p[1] + .012 * np.sin(p[2] * 60), .008)

def foot(p, i):
    q = rotate(p, (ANK[i][0], 0, ANK[i][2]), 1, TOE[i])
    return [q[0] * (1 if i else -1), q[1], q[2]]
def sole2(q, g=0.0):
    z = q[2]
    hw = np.interp(z, [-.075, -.05, 0, .06, .12, .165, .200, .218], [.022, .033, .035, .040, .047, .043, .028, .008]) + g
    cx = np.interp(z, [-.07, .05, .12, .2], [0, .001, -.002, -.010])
    return np.maximum(np.abs(q[0] - cx) - hw, np.maximum(-.076 - g - z, z - .213 - g)) * .85
def shoe(p):
    out = None
    for i in (0, 1):
        q = foot(p, i)
        top = np.interp(q[2], [-.08, -.05, .0, .045, .09, .14, .19, .215], [.092, .104, .100, .094, .073, .060, .050, .036])
        d = smax(sole2(q, -.001), q[1] - top, .030)
        d = smax(d, .022 - q[1], .003)
        op = ell(q, (0, .115, -.012), (.031, .045, .046))
        d = smax(d, -op, .010)
        for k in range(5):                                        # laces
            z = .052 + k * .016
            y = np.interp(z, [.045, .09, .14], [.094, .073, .060])
            d = smin(d, cap([np.abs(q[0]), q[1], q[2]], (0, y + .003, z), (.020, y - .003, z + .003), .0032), .002)
        out = d if out is None else np.minimum(out, d)
    return out
def sole(p):
    out = None
    for i in (0, 1):
        q = foot(p, i)
        d = smax(sole2(q, .0035), np.abs(q[1] - .0155) - .0135, .004)
        d = smax(d, -(ln(np.maximum(-sole2(q, .0035) - .002, 0), q[1] - .021) - .0018), .001)
        out = d if out is None else np.minimum(out, d)
    return out

# ---------------------------------------------------------------- meshing (naive surface nets)
def mesh(f, lo, hi, h):
    ax = [np.arange(lo[i], hi[i] + h, h) for i in range(3)]
    P = np.meshgrid(*ax, indexing='ij')
    F = np.asarray(f(P), np.float64)
    s = F < 0; n = np.array(F.shape)
    acc = np.zeros(tuple(n - 1) + (3,)); cnt = np.zeros(tuple(n - 1))
    for a in range(3):
        b, c = (a + 1) % 3, (a + 2) % 3
        A = [slice(None)] * 3; B = [slice(None)] * 3
        A[a] = slice(0, -1); B[a] = slice(1, None)
        fa, fb = F[tuple(A)], F[tuple(B)]; x = (fa < 0) != (fb < 0)
        t = np.where(x, fa / np.where(x, fa - fb, 1), 0)
        for db in (0, 1):
            for dc in (0, 1):
                S = [slice(None)] * 3
                S[b] = slice(db, n[b] - 1 + db); S[c] = slice(dc, n[c] - 1 + dc)
                X = x[tuple(S)]; T = t[tuple(S)]
                cnt += X; acc[..., a] += X * T; acc[..., b] += X * db; acc[..., c] += X * dc
    use = cnt > 0; idx = np.full(use.shape, -1); idx[use] = np.arange(use.sum())
    cell = np.argwhere(use)
    v = (cell + acc[use] / cnt[use][:, None]) * h + np.array(lo)
    tri = []
    for a in range(3):
        b, c = (a + 1) % 3, (a + 2) % 3
        A = [slice(1, -1)] * 3; B = [slice(1, -1)] * 3
        A[a] = slice(0, -1); B[a] = slice(1, None)
        sa, sb = s[tuple(A)], s[tuple(B)]
        for flip in (0, 1):
            e = np.argwhere((sa != sb) & (sa == (flip == 0)))
            if not len(e): continue
            off = np.ones(3, int); off[a] = 0; e = e + off
            def I(db, dc):
                g = e.copy(); g[:, b] -= db; g[:, c] -= dc
                return idx[g[:, 0], g[:, 1], g[:, 2]]
            q = [I(1, 1), I(0, 1), I(0, 0), I(1, 0)]
            if flip: q = q[::-1]
            tri += [np.stack([q[0], q[1], q[2]], 1), np.stack([q[0], q[2], q[3]], 1)]
    tri = np.concatenate(tri)
    # pull onto the true surface, take its gradient as the normal
    e = h * .35
    def grad(v):
        w = v.T
        return np.stack([f([w[0] + e * (i == 0), w[1] + e * (i == 1), w[2] + e * (i == 2)]) - f([w[0] - e * (i == 0), w[1] - e * (i == 1), w[2] - e * (i == 2)]) for i in range(3)], 1) / (2 * e)
    for _ in range(2):
        g = grad(v); d = f(list(v.T)); L = np.maximum((g * g).sum(1), .2)
        v = v - np.clip(d / L, -h * .5, h * .5)[:, None] * g
    g = grad(v); g /= np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-6)
    return v, g, tri

PARTS = {
    'skin': (skin_head, (-.10, 1.47, -.115), (.10, 1.79, .135), .0034),
    'teeth': (teeth, (-.027, 1.625, .075), (.027, 1.66, .108), .0022),
    'hand': (hand, (-.60, 1.48, .02), (-.34, 1.80, .24), .0036),
    'hair': (hair, (-.105, 1.60, -.13), (.105, 1.865, .15), .0036),
    'frame': (frame, (-.09, 1.665, -.02), (.09, 1.735, .13), .0017),
    'lens': (lens, (-.075, 1.665, .06), (.075, 1.735, .13), .0026),
    'tee': (tee, (-.21, .86, -.16), (.21, 1.54, .17), .0090),
    'jacket': (jacket, (-.52, .87, -.19), (.38, 1.62, .19), .0092),
    'trousers': (trousers, (-.27, .045, -.17), (.27, 1.04, .19), .0095),
    'shoe': (shoe, (-.29, .012, -.13), (.22, .125, .25), .0056),
    'sole': (sole, (-.29, -.005, -.13), (.22, .04, .25), .0056),
}
SOLID = [skin_head, teeth, hand, hair, frame, tee, jacket, trousers, shoe, sole]
FINE = {'skin': 1, 'hand': 1, 'frame': 1, 'lens': 1}

def scene(p, skip=()):
    d = np.full(p[0].shape, 9.0)
    for f in SOLID:
        if f in skip: continue
        d = np.minimum(d, f(p))
    return d

def occlusion(v, n, name):
    o = np.zeros(len(v)); w = 0
    for i, h in enumerate((.006, .014, .030, .060, .11)):
        k = .62 ** i
        o += np.clip((h - scene(list((v + n * h).T))) / h, 0, 1.4) * k; w += k
    floor = np.clip(1 - (v[:, 1] + .02) / .12, 0, 1) * np.clip(-n[:, 1] + .3, 0, 1)
    return np.clip(1 - o / w * .95, .13, 1) * (1 - .5 * floor)

def tint(name, v):
    """linear albedo per vertex"""
    p = list(v.T); c = np.ones((len(v), 3))
    if name in ('skin', 'hand'):
        c *= V(.44, .250, .158)
        mott = noise(p, 90, 1) * .5 + noise(p, 260, 4) * .5
        c *= (1 + mott * .07)[:, None]
    if name == 'skin':
        q = H(p); m = mir(q)
        flush = np.exp(-(ln(m[0] - 4.2, q[1] + 1.8, q[2] - 7) / 2.4) ** 2) * .5 + np.exp(-(ln(q[0], q[1] + 2.2, q[2] - 10.6) / 1.3) ** 2) * .5 + np.exp(-(ln(m[0] - 7.6, q[1], q[2] + 1) / 2.2) ** 2) * .55
        c *= 1 + flush[:, None] * V(.16, -.10, -.14)
        lip = ss(.62, .34, smile(q)[0]) * ss(6, 7, q[2]) * .8
        c = c * (1 - lip[:, None]) + lip[:, None] * V(.31, .150, .108)
        b = beard_mask(q) * (1.0 + .3 * noise(q, 5, 3)); b = np.clip(b, 0, .93)
        brow = ss(.62, .28, np.abs(q[1] - np.interp(m[0], [1.2, 3.8, 5.6], [2.85, 3.45, 2.6]))) * ss(1.0, 1.7, m[0]) * ss(5.9, 5.0, m[0]) * ss(4, 6, q[2])
        stub = ss(9.4, 6.9, q[1]) * 0
        b = np.maximum(b, brow * .9)[:, None]
        c = c * (1 - b) + b * V(.026, .018, .013)
        scalp = (ss(2.0, 4.0, -q[2] + 1) * ss(-6.5, -5, q[1]) * .6)[:, None]
        c = c * (1 - scalp) + scalp * V(.04, .028, .02)
    if name == 'hand':
        q = np.stack([sum((p[i] - WR_R[i]) * HAND[k][i] for i in range(3)) * 100 for k in range(3)])
        palm = ss(-.2, .9, q[2])[:, None]
        c = c * (1 + palm * V(.24, .20, .20))
        tips = ss(13, 16.5, q[1])[:, None]
        c *= 1 + tips * V(.10, -.05, -.05)
    if name == 'hair':
        q = H(p); c *= V(.020, .0145, .011) * (1 + noise([q[0] * 2, q[1] * .6, q[2] * .4], 1.3, 2) * .9)[:, None]
    return np.clip(c, .004, 1)

# bones: 0 hips, 1 chest, 2 head, 3 upper arm, 4 forearm, 5 hand
def weights(name, v):
    n = len(v); W = np.zeros((n, 6)); p = list(v.T)
    chest = ss(.95, 1.22, v[:, 1])
    if name in ('trousers', 'shoe', 'sole'): W[:, 0] = 1; return W
    if name in ('hair', 'frame', 'lens', 'teeth'): W[:, 2] = 1; return W
    if name == 'skin':
        h = ss(1.545, 1.615, v[:, 1] + np.clip(v[:, 2] - .03, 0, 1) * .35); W[:, 2] = h; W[:, 1] = 1 - h; return W
    if name == 'hand':
        ax = (WR_R - EL_R) / np.linalg.norm(WR_R - EL_R); h = ss(-.022, .012, (v - WR_R) @ ax); W[:, 5] = h; W[:, 4] = 1 - h; return W
    if name == 'jacket':
        t1, d1 = seg(p, SH_R, EL_R); t2, d2 = seg(p, EL_R, WR_R)
        up = (EL_R - SH_R) / np.linalg.norm(EL_R - SH_R); fo = (WR_R - EL_R) / np.linalg.norm(WR_R - EL_R)
        arm = ss(-.005, .115, (v - SH_R) @ up) * (v[:, 0] < -.12) * ss(1.16, 1.20, v[:, 1] + np.maximum(-.2 - v[:, 0], 0) * 3)
        bis = fo - up; bis /= np.linalg.norm(bis)
        lower = ss(-.045, .045, (v - EL_R) @ (up + fo) / np.linalg.norm(up + fo)) * arm
        W[:, 4] = lower; W[:, 3] = arm - lower; W[:, 1] = (1 - arm) * chest; W[:, 0] = (1 - arm) * (1 - chest); return W
    W[:, 1] = chest; W[:, 0] = 1 - chest
    return W

def cloth_uv(name, v):
    """metres, wrapped round the limb so the weave follows it"""
    x, y, z = v.T
    if name == 'jacket':
        t1, d1 = seg([x, y, z], SH_R, EL_R); t2, d2 = seg([x, y, z], EL_R, WR_R)
        on = x < -.235
        a = np.arctan2(z, x) * .17
        b = np.arctan2(z - .08, y - 1.36) * .06
        fore = on & (d2 < d1)
        u = np.where(on, b, a); w = np.where(on, x, y)
        u = np.where(fore, np.arctan2(z - .09, x + .43) * .06, u); w = np.where(fore, y, w)
        return np.stack([u, w], 1)
    if name == 'trousers':
        s = np.where(x < 0, -1, 1); return np.stack([np.arctan2(z, x - s * .11) * .075, y], 1)
    return np.stack([np.arctan2(z, x) * .15, y], 1)

def build(name):
    f, lo, hi, h = PARTS[name]
    v, n, t = mesh(f, lo, hi, h)
    ao = occlusion(v, n, name)
    keep = (ao[t] > .135).any(1); t = t[keep]                      # never seen: buried under something else
    use = np.unique(t); re = np.zeros(len(v), int); re[use] = np.arange(len(use))
    v, n, ao, t = v[use], n[use], ao[use], re[t]
    return name, dict(v=v, n=n, t=t, ao=ao, c=tint(name, v), w=weights(name, v), uv=cloth_uv(name, v))

def write(parts, path):
    head = {'joints': {'chest': [0, 1.05, 0], 'head': [0, 1.575, -.02], 'upper': SH_R.tolist(), 'fore': EL_R.tolist(), 'hand': WR_R.tolist()}, 'parts': []}
    blob = b''
    def add(a):
        nonlocal blob
        while len(blob) % 4: blob += b'\0'
        o = len(blob); blob += a.tobytes(); return o
    for name, m in parts.items():
        assert len(m['v']) < 65536, name
        order = np.argsort(-m['w'], axis=1)[:, :4]; ww = np.take_along_axis(m['w'], order, 1)
        wi = np.round(ww * 255).astype(int); wi[:, 0] += 255 - wi.sum(1)
        col = np.sqrt(np.clip(m['c'], 0, 1))
        head['parts'].append(dict(name=name, count=len(m['v']), tris=len(m['t']),
            pos=add(np.round(m['v'] * 16000).astype('<i2')), nor=add(np.round(m['n'] * 127).astype('i1')),
            col=add(np.round(np.c_[col, m['ao']] * 255).astype('u1')),
            uv=add(np.round(m['uv'] * 8000).astype('<i2')),
            si=add(order.astype('u1')), sw=add(wi.astype('u1')), idx=add(m['t'].astype('<u2'))))
    h = json.dumps(head, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4)
    raw = gzip.compress(struct.pack('<I', len(h)) + h + blob, 9)
    open(path, 'wb').write(raw)
    print(path, round(len(raw) / 1e6, 2), 'MB', {k: len(m['v']) for k, m in parts.items()})

# ---------------------------------------------------------------- quick look
def look(parts, path):
    from PIL import Image
    LOOK = dict(tee=(.62, .60, .56), jacket=(.030, .038, .052), trousers=(.135, .118, .098), shoe=(.70, .69, .66), sole=(.8, .79, .76), frame=(.012, .011, .01), lens=(.008, .008, .009), teeth=(.72, .69, .62))
    SPEC = dict(lens=.9, frame=.5, skin=.12, hand=.12, hair=.10, shoe=.12)
    def shot(yaw, box, W, HH):
        x0, y0, x1, y1 = box; s = W / (x1 - x0)
        img = np.tile(V(.36, .42, .50), (HH * W, 1)); zb = np.full(HH * W, -9.0)
        cy, sy = np.cos(yaw), np.sin(yaw); R = np.array([[cy, 0, -sy], [0, 1, 0], [sy, 0, cy]])
        L = V(-.62, .55, .56); L /= np.linalg.norm(L)
        for name, m in parts.items():
            v, n = m['v'] @ R.T, m['n'] @ R.T
            c = (m['c'] if name in ('skin', 'hand', 'hair') else np.tile(V(*LOOK[name]), (len(v), 1)))
            t = m['t']; e = np.linalg.norm(v[t[:, 0]] - v[t[:, 2]], axis=1).max() * s
            k = int(min(max(3, np.ceil(e * 1.6)), 14)); ij = [(i, j) for i in range(k + 1) for j in range(k + 1 - i)]
            for i, j in ij:
                a, b = i / k, j / k; g = 1 - a - b
                P = v[t[:, 0]] * a + v[t[:, 1]] * b + v[t[:, 2]] * g
                X = ((P[:, 0] - x0) * s).astype(int); Y = ((y1 - P[:, 1]) * s).astype(int)
                ok = (X >= 0) & (X < W) & (Y >= 0) & (Y < HH)
                N = n[t[:, 0]] * a + n[t[:, 1]] * b + n[t[:, 2]] * g; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-6)
                ok &= N[:, 2] > -.15
                A = m['ao'][t[:, 0]] * a + m['ao'][t[:, 1]] * b + m['ao'][t[:, 2]] * g
                C = c[t[:, 0]] * a + c[t[:, 1]] * b + c[t[:, 2]] * g
                o = np.flatnonzero(ok); pix = Y[o] * W + X[o]; z = P[o, 2]
                r = np.argsort(z); o, pix, z = o[r], pix[r], z[r]
                win = z > zb[pix]; o, pix, z = o[win], pix[win], z[win]
                hv = L + V(0, 0, 1); hv /= np.linalg.norm(hv)
                dif = np.clip(N[o] @ L, 0, 1) * np.clip(A[o] * 1.5, 0, 1); amb = (.55 + .45 * N[o, 1]) * A[o]
                sp = np.clip(N[o] @ hv, 0, 1) ** (60 if name in ('lens', 'frame') else 14) * SPEC.get(name, .02)
                img[pix] = C[o] * (dif[:, None] * V(3.0, 2.6, 2.1) + amb[:, None] * V(.62, .74, .95)) + sp[:, None]
                zb[pix] = z
        return (np.clip(img / (img + .55) * 1.35, 0, 1) ** (1 / 2.2) * 255).astype('u1').reshape(HH, W, 3)
    a = shot(-.12, (-.62, -.03, .48, 1.92), 520, 922)
    b = shot(-.3, (-.42, .86, .42, 1.81), 814, 922)
    c = shot(.75, (-.17, 1.45, .17, 1.835), 407, 461); d = shot(0, (-.62, 1.46, -.28, 1.845), 407, 461)
    Image.fromarray(np.hstack([a, b, np.vstack([c, d])])).save(path)

if __name__ == '__main__':
    with ThreadPoolExecutor(6) as ex: parts = dict(ex.map(build, PARTS))
    write(parts, 'public/host.dat')
    if len(sys.argv) > 1: look(parts, sys.argv[1])
