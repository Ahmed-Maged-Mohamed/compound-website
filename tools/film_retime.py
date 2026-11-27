"""Room film (m1, m2): frames from the two first/last-frame clips, paced by visual change.

The AI clips hold still at both ends and change fast in the middle. Sampling them at even steps of visual
change (mixed with a little plain time, so the holds keep a few frames) spreads the change over the whole scroll.
Where a sample falls between two source frames, the two are blended.

    python tools/film_retime.py <morph_A.mp4> m1 121
    python tools/film_retime.py <morph_B.mp4> m2 121

With n = 2k - 1 every second frame is a frame of the n = k set, so the pacing (and the caption stages in
main.js) stays the same when the frame count is doubled.
"""
import os, shutil, sys
import cv2
import numpy as np

SITE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'film', '24fps')


def frames(path):
    c = cv2.VideoCapture(path); out = []
    while True:
        ok, f = c.read()
        if not ok: break
        out.append(f)
    return out


def retime(fr, n, hold=0.18):
    small = [cv2.resize(f, (480, 270), interpolation=cv2.INTER_AREA).astype(np.float32) for f in fr]
    d = np.array([np.abs(small[i + 1] - small[i]).mean() for i in range(len(fr) - 1)])
    w = (1 - hold) * d / d.sum() + hold / len(d)
    c = np.concatenate([[0], np.cumsum(w)]); c /= c[-1]
    out = []; real = 0
    for t in np.linspace(0, 1, n):
        x = np.interp(t, c, np.arange(len(fr))); i = int(np.floor(x)); a = x - i
        whole = a < 1e-3 or i + 1 >= len(fr); real += whole
        out.append(fr[i] if whole else cv2.addWeighted(fr[i], 1 - a, fr[i + 1], a, 0))
    return out, real


def main(src, clip, n):
    fr, real = retime(frames(src), n)
    for sub, (w, q) in {clip: (1920, 84), clip + '-m': (960, 72)}.items():
        dst = os.path.join(SITE, sub); shutil.rmtree(dst, ignore_errors=True); os.makedirs(dst)
        for i, f in enumerate(fr):
            g = f if w == 1920 else cv2.resize(f, (w, w * 9 // 16), interpolation=cv2.INTER_AREA)
            cv2.imwrite(os.path.join(dst, f'{i + 1:03d}.webp'), g, [cv2.IMWRITE_WEBP_QUALITY, q])
    print(f'{clip}: {len(fr)} frames ({real} whole source frames, the rest blends of two neighbours)')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], int(sys.argv[3]))
