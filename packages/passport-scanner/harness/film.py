"""
Films the drawn passports: places a page on a table in 3D, moves a pretend phone
over it, adds the faults real scans have, reads each frame with an open text
reader, and writes what the phone's camera part would send.

Usage: python3 harness/film.py <pages folder> <output folder> [scene ...]
Needs numpy, opencv-python-headless and rapidocr-onnxruntime. The reader here
is not the phone's own (Apple Vision or Google ML Kit), so this tests our own
logic, not their accuracy.
"""
import json, os, sys, zlib
import numpy as np, cv2

cv2.setNumThreads(1)
W, H = 1440, 1920          # frame, 3:4, as the camera part asks for
FOCAL = 2383.0             # zoom picked by distance.ts for a common phone at 240 mm
MM = 16                    # drawn pixels to a millimetre
COLS, ROWS = 48, 64
FPS = 6                    # what a mid-range phone manages

def light_grid(gray):
    """Same sums as LumaGrid.kt and LumaGrid.swift. Every second row is enough and halves the work."""
    g = gray.astype(np.int32)
    ch, cw = H // ROWS, W // COLS
    cells = g[: ch * ROWS, : cw * COLS].reshape(ROWS, ch, COLS, cw).transpose(0, 2, 1, 3)[:, :, ::2, :]
    d1 = cells[..., 1:] - cells[..., :-1]
    d4 = cells[..., 4:] - cells[..., :-4]
    return dict(cols=COLS, rows=ROWS,
                mean=np.round(cells.mean((2, 3))).astype(int).ravel().tolist(),
                hot=np.round((cells >= 250).mean((2, 3)), 2).ravel().tolist(),
                near=np.round((d1 * d1).mean((2, 3)), 1).ravel().tolist(),
                wide=np.round((d4 * d4).mean((2, 3)), 1).ravel().tolist())

def table():
    rng = np.random.default_rng(3)
    grain = cv2.GaussianBlur(rng.normal(0, 1, (H, W)).astype(np.float32), (0, 0), sigmaX=1.2, sigmaY=60) * 55
    base = np.array([42, 58, 92], np.float32)
    return np.clip(base + grain[..., None], 0, 255)
TABLE = table()

def project(p):
    """Homography from drawn-page pixels to frame pixels."""
    a, b, c = np.radians([p.get('pitch', 0), p.get('yaw', 0), p.get('roll', 0)])
    rx = np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]])
    ry = np.array([[np.cos(b), 0, np.sin(b)], [0, 1, 0], [-np.sin(b), 0, np.cos(b)]])
    rz = np.array([[np.cos(c), -np.sin(c), 0], [np.sin(c), np.cos(c), 0], [0, 0, 1]])
    r = rx @ ry @ rz
    t = np.array([p.get('dx', 0), p.get('dy', 0), p.get('dist', 240)])
    k = np.array([[FOCAL, 0, W / 2], [0, FOCAL, H / 2], [0, 0, 1]])
    centre = np.array([[1 / MM, 0, -62.5], [0, 1 / MM, -44], [0, 0, 1]])
    return k @ np.column_stack([r[:, 0], r[:, 1], t]) @ centre

def blob(hh, cx, cy, rx, ry, soft):
    """A soft oval given in page millimetres, drawn where it lands in the frame."""
    m = np.zeros((1408, 2000), np.float32)
    cv2.ellipse(m, (int(cx * MM), int(cy * MM)), (int(rx * MM), int(ry * MM)), 0, 0, 360, 1, -1)
    if soft: m = cv2.GaussianBlur(m, (0, 0), soft * MM)
    return cv2.warpPerspective(m, hh, (W, H))

def shoot(page, p, seed):
    rng = np.random.default_rng(seed)
    q = dict(p)
    shake = q.get('shake', 1.0)
    for k, s in (('dx', .5), ('dy', .5), ('dist', .8), ('pitch', .35), ('yaw', .35), ('roll', .3)):
        q[k] = q.get(k, 240 if k == 'dist' else 0) + rng.normal(0, s * shake)
    hh = project(q)
    img = TABLE.copy()
    # The other half of the open booklet lies above the page.
    other = cv2.perspectiveTransform(np.float32([[[0, -1408], [2000, -1408], [2000, 0], [0, 0]]]), hh)[0]
    cv2.fillConvexPoly(img, np.int32(other), (216, 230, 239), cv2.LINE_AA)
    if page is not None:
        warped = cv2.warpPerspective(page, hh, (W, H), flags=cv2.INTER_AREA)
        mask = cv2.warpPerspective(np.full(page.shape[:2], 255, np.uint8), hh, (W, H))[..., None] / 255.0
        img = img * (1 - mask) + warped * mask
    img *= q.get('gain', 0.88)
    for g in q.get('glare', []):
        img += blob(hh, *g[:4], g[5] if len(g) > 5 else 3)[..., None] * 255 * g[4]
    for f in q.get('finger', []):
        m = blob(hh, *f, .4)[..., None]
        img = img * (1 - m) + np.array([120, 150, 200]) * m
    if q.get('blur'): img = cv2.GaussianBlur(img, (0, 0), q['blur'])
    if q.get('motion'):
        n = int(q['motion']); kern = np.zeros((n, n)); kern[n // 2] = 1 / n
        img = cv2.filter2D(img, -1, kern)
    img = cv2.GaussianBlur(img, (0, 0), .7)     # every lens and sensor softens a little
    img += rng.normal(0, q.get('noise', 2.5), img.shape)
    img = np.clip(img, 0, 255).astype(np.uint8)
    return cv2.imdecode(cv2.imencode('.jpg', img, [cv2.IMWRITE_JPEG_QUALITY, 92])[1], 1)

def ease(t, a, b, start, end):
    k = min(1, max(0, (t - start) / (end - start))); k = k * k * (3 - 2 * k)
    return a + (b - a) * k

GLARE = [(88, 76, 26, 9, 1.0)]
SCENES = {
    # name: (page, seconds, settings at time t)
    'good': ('india', 3.5, lambda t: {}),
    'moving-in': ('india', 5, lambda t: dict(dist=ease(t, 430, 240, 0, 2.2), dx=ease(t, 45, 0, 0, 2.2), roll=ease(t, 14, 0, 0, 2.2), motion=ease(t, 22, 1, 0, 2.2))),
    'glare-on-code': ('india', 7, lambda t: dict(glare=[(ease(t, 88, 150, 3.6, 5), 76, 26, 9, 1.0)], pitch=ease(t, 0, 8, 3.6, 5))),
    'glare-on-photo': ('india', 5, lambda t: dict(glare=[(26, 32, 22, 14, 1.0)] if t < 3.2 else [])),
    'small-shine': ('india', 3.5, lambda t: dict(glare=[(30, 30, 3, 3, .8, 1)])),
    'tilted': ('india', 6.5, lambda t: dict(pitch=ease(t, 38, 0, 3.5, 5))),
    'tilted-side': ('india', 6.5, lambda t: dict(yaw=ease(t, 32, 0, 3.5, 5))),
    'turned': ('india', 6.5, lambda t: dict(roll=ease(t, 22, 0, 3.5, 5), dist=ease(t, 270, 240, 3.5, 5))),
    'dark': ('india', 6.5, lambda t: dict(gain=ease(t, .13, .85, 3.5, 4.2), noise=ease(t, 9, 2.5, 3.5, 4.2), stops=ease(t, 1.2, 7, 3.5, 4.2))),
    'dim-room': ('india', 4, lambda t: dict(gain=.6, noise=7, stops=2.6)),
    'blurry': ('india', 6.5, lambda t: dict(blur=ease(t, 7, .3, 3.5, 4.5))),
    'blurry-stays': ('india', 1.5, lambda t: dict(blur=7)),
    'shaking': ('india', 6.5, lambda t: dict(shake=ease(t, 14, 1, 3.4, 3.8), motion=ease(t, 28, 1, 3.4, 3.8))),
    'cut-right': ('india', 6.5, lambda t: dict(dx=ease(t, 26, 0, 3.5, 4.8))),
    'cut-bottom': ('india', 6.5, lambda t: dict(dy=ease(t, 66, 0, 3.5, 4.8))),
    'too-close': ('india', 6.5, lambda t: dict(dist=ease(t, 185, 240, 3.5, 4.8))),
    'too-far': ('india', 6.5, lambda t: dict(dist=ease(t, 560, 240, 3.5, 5))),
    'finger': ('india', 6.5, lambda t: dict(finger=[(112, ease(t, 78, 110, 3.5, 4.2), 17, 15)] if t < 4.2 else [])),
    'back-page': ('back', 5, lambda t: {}),
    'aadhaar': ('aadhaar', 5, lambda t: {}),
    'id-card': ('idcard', 5, lambda t: {}),
    'visa': ('visa', 5, lambda t: {}),
    'empty-table': (None, 5, lambda t: {}),
    'worn': ('worn', 13, lambda t: {}),
    'upside-down': ('india', 6, lambda t: dict(roll=180)),
}
for who in ('indiaTwo', 'indiaOneName', 'germany', 'france', 'spain', 'uk', 'uae', 'singapore', 'thailand', 'malaysia', 'vietnam'):
    SCENES['person-' + who] = (who, 3, lambda t: {})

def one_thread():
    """One thread a process, so several films can run side by side without fighting over the processor."""
    import onnxruntime as ort
    real = ort.InferenceSession
    def session(path, sess_options=None, **kw):
        o = sess_options or ort.SessionOptions()
        o.intra_op_num_threads = o.inter_op_num_threads = 1
        return real(path, sess_options=o, **kw)
    ort.InferenceSession = session

def main():
    one_thread()
    from rapidocr_onnxruntime import RapidOCR
    pages, out = sys.argv[1], sys.argv[2]
    names = sys.argv[3:] or list(SCENES)
    ocr = RapidOCR(use_cls=False, det_limit_type='max', det_limit_side_len=1120, det_model_path=None)
    os.makedirs(out, exist_ok=True)
    for name in names:
        page_name, seconds, at = SCENES[name]
        page = cv2.imread(os.path.join(pages, page_name + '.png')).astype(np.float32) if page_name else None
        os.makedirs(os.path.join(out, name), exist_ok=True)
        frames = []
        for i in range(int(seconds * FPS)):
            t = i / FPS
            p = at(t)
            img = shoot(page, p, zlib.crc32(f'{name}{i}'.encode()))
            cv2.imwrite(os.path.join(out, name, f'{i:03d}.jpg'), cv2.resize(img, (720, 960), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_JPEG_QUALITY, 80])
            read_img, back = img, None
            if name == 'upside-down':
                # The camera part turns the frame when asked, and turns the boxes back.
                turned, _ = ocr(cv2.rotate(img, cv2.ROTATE_180))
                back = [dict(text=t_, box=[round(v) for x, y in b for v in (W - x, H - y)]) for b, t_, s in turned or [] if float(s) > .5]
            found, _ = ocr(read_img)
            frame = dict(at=round(t * 1000), width=W, height=H, grid=light_grid(cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)),
                         lines=[dict(text=t_, box=[round(v) for pt in b for v in pt]) for b, t_, s in found or [] if float(s) > .5])
            if back is not None: frame['turned180'] = back
            if 'stops' in p: frame['stops'] = round(p['stops'], 2)
            frames.append(frame)
        with open(os.path.join(out, name + '.json'), 'w') as f: json.dump(dict(page=page_name, frames=frames), f, separators=(',', ':'), ensure_ascii=False)
        print(name, len(frames), flush=True)

if __name__ == '__main__': main()
