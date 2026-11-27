"""Bridge frames between two scroll-film clips whose cameras do not meet.

The AI clips of the arrival film end on a framing that is ~10 % off the next clip's first frame, so a plain
cross-dissolve shows a double exposure. This writes N in-between frames that move the camera from the last
frame of clip X to the first frame of clip Y (a similarity transform found with SIFT + RANSAC, raised to the
power t) and morph the remaining parallax with dense optical flow, then cross-fade. The result is a short
clip (public/film/24fps/<name>/001..N.webp and <name>-m/ at half size) that the site plays between the two clips.

    python tools/film_bridges.py public/film/24fps s:121 a:001 sa 24
    python tools/film_bridges.py public/film/24fps a:192 b:001 ab 36
"""
import os, sys
import cv2
import numpy as np


def similarity(X, Y):
    sift = cv2.SIFT_create(5000)
    kx, dx = sift.detectAndCompute(cv2.cvtColor(X, cv2.COLOR_BGR2GRAY), None)
    ky, dy = sift.detectAndCompute(cv2.cvtColor(Y, cv2.COLOR_BGR2GRAY), None)
    m = cv2.BFMatcher().knnMatch(dx, dy, k=2)
    g = [a for a, b in m if a.distance < 0.75 * b.distance]
    px = np.float32([kx[a.queryIdx].pt for a in g]); py = np.float32([ky[a.trainIdx].pt for a in g])
    M, inl = cv2.estimateAffinePartial2D(px, py, method=cv2.RANSAC, ransacReprojThreshold=4.0)
    print(f'  {len(g)} matches, {int(inl.sum())} inliers, scale {np.hypot(*M[0, :2]):.4f}')
    return M  # 2x3, X coords -> Y coords


def power(M, t):
    """M^t for a similarity x' = A x + b (A = s R): scale and angle to the power t, same fixed point."""
    A, b = M[:, :2], M[:, 2]
    s = np.hypot(A[0, 0], A[1, 0]); th = np.arctan2(A[1, 0], A[0, 0])
    st, tt = s ** t, th * t
    At = st * np.array([[np.cos(tt), -np.sin(tt)], [np.sin(tt), np.cos(tt)]])
    bt = (At - np.eye(2)) @ np.linalg.solve(A - np.eye(2), b)
    return np.hstack([At, bt[:, None]])


def apply(M, x, y):
    return M[0, 0] * x + M[0, 1] * y + M[0, 2], M[1, 0] * x + M[1, 1] * y + M[1, 2]


def inverse(M):
    A = np.linalg.inv(M[:, :2]); return np.hstack([A, (-A @ M[:, 2])[:, None]])


def feather(x, y, w, h, r=48.0):
    """1 inside the image, falling to 0 over r px at the border, 0 outside."""
    d = np.minimum.reduce([x, y, w - 1 - x, h - 1 - y])
    return np.clip(d / r, 0, 1).astype(np.float32)


def bridge(X, Y, n):
    h, w = X.shape[:2]
    M = similarity(X, Y)                                  # X -> Y
    Yx = cv2.warpAffine(Y, inverse(M), (w, h), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)  # Y in X coords
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    F = dis.calc(cv2.cvtColor(X, cv2.COLOR_BGR2GRAY), cv2.cvtColor(Yx, cv2.COLOR_BGR2GRAY), None)  # X(q) ~ Yx(q + F(q))
    gx, gy = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
    out = []
    for k in range(1, n + 1):
        t = k / (n + 1)
        wt = t * t * (3 - 2 * t)                          # the fade eases; the camera moves at a steady rate
        qx, qy = apply(inverse(power(M, t)), gx, gy)      # output pixel -> X coords
        qx = qx.astype(np.float32); qy = qy.astype(np.float32)
        fx = cv2.remap(F[..., 0], qx, qy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        fy = cv2.remap(F[..., 1], qx, qy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        xx, xy = qx - t * fx, qy - t * fy                 # X moved t of the way along the flow
        yx_, yy_ = apply(M, qx + (1 - t) * fx, qy + (1 - t) * fy)  # Y moved the rest of the way back
        yx_ = yx_.astype(np.float32); yy_ = yy_.astype(np.float32)
        a = cv2.remap(X, xx, xy, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
        b = cv2.remap(Y, yx_, yy_, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
        ma = feather(xx, xy, w, h) * (1 - wt); mb = feather(yx_, yy_, w, h) * wt
        s = ma + mb; ma = np.where(s > 1e-4, ma / np.maximum(s, 1e-4), 1 - wt); mb = 1 - ma
        out.append(np.clip(a * ma[..., None] + b * mb[..., None], 0, 255).astype(np.uint8))
    return out


def main(root, x, y, name, n):
    cx, fx = x.split(':'); cy, fy = y.split(':')
    X = cv2.imread(f'{root}/{cx}/{fx}.webp'); Y = cv2.imread(f'{root}/{cy}/{fy}.webp')
    print(f'{name}: {cx}/{fx} -> {cy}/{fy}, {n} frames')
    frames = bridge(X, Y, n)
    for sub, scale in ((name, 1), (name + '-m', 0.5)):
        os.makedirs(f'{root}/{sub}', exist_ok=True)
        for i, f in enumerate(frames):
            if scale != 1: f = cv2.resize(f, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
            cv2.imwrite(f'{root}/{sub}/{i + 1:03d}.webp', f, [cv2.IMWRITE_WEBP_QUALITY, 82])


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4], int(sys.argv[5]))
