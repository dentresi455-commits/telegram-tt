"""Prepare crisp Windows icons from the approved SendoGram brand artwork."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
source = Image.open(ROOT / "public" / "sendogram-icon.webp").convert("RGB")
w, h = source.size
pixels = source.load()
clean = Image.new("RGBA", source.size)
dst = clean.load()

def chroma(pixel):
    return max(pixel) - min(pixel)

for y in range(h):
    # The outer logo is blue; locate its silhouette independently per row.
    # Never remove white artwork inside that silhouette (the S/paper plane).
    strong = [x for x in range(w) if chroma(pixels[x, y]) >= 42
              and pixels[x, y][2] > pixels[x, y][0] + 24]
    if not strong:
        continue
    left, right = strong[0], strong[-1]
    edge_width = max(2, round(w / 128))
    for x in range(max(0, left - edge_width), min(w, right + edge_width + 1)):
        rgb = pixels[x, y]
        if left + edge_width <= x <= right - edge_width:
            dst[x, y] = (*rgb, 255)
            continue
        ref_x = min(right, left + edge_width + 1) if x < (left + right) / 2 else max(left, right - edge_width - 1)
        reference = max(48, chroma(pixels[ref_x, y]))
        a = min(1.0, chroma(rgb) / reference)
        if a < 0.12:
            continue
        if a >= 0.96:
            dst[x, y] = (*rgb, 255)
        else:
            # Undo the original white matte on antialiased edge pixels.
            unmatte = tuple(max(0, min(255, round((c - 255 * (1-a)) / a))) for c in rgb)
            dst[x, y] = (*unmatte, round(255*a))

bbox = clean.getbbox()
if not bbox:
    raise RuntimeError("SendoGram icon silhouette is empty")
clean = clean.crop(bbox)
clean.thumbnail((480, 480), Image.Resampling.LANCZOS)
# Render at 512px, retaining transparent padding and premultiplied-alpha resampling.
canvas = Image.new("RGBA", (512, 512), (0, 0, 0, 0))
scaled = clean.resize((round(clean.width * 480/max(clean.size)),
                       round(clean.height * 480/max(clean.size))), Image.Resampling.LANCZOS)
canvas.paste(scaled, ((512-scaled.width)//2, (512-scaled.height)//2))
out = ROOT / "desktop" / "assets"
out.mkdir(parents=True, exist_ok=True)
canvas.save(out / "icon.png", optimize=True)
sizes = [(n, n) for n in (16, 24, 32, 48, 64, 128, 256)]
canvas.save(out / "icon.ico", format="ICO", sizes=sizes)
ico = Image.open(out / "icon.ico")
assert set(sizes).issubset(ico.ico.sizes()), ico.ico.sizes()
for size in sizes:
    frame = ico.ico.getimage(size).convert("RGBA")
    assert all(frame.getpixel(p)[3] == 0 for p in [(0,0),(size[0]-1,0),(0,size[1]-1),(size[0]-1,size[1]-1)])
assert canvas.getpixel((256,256))[3] == 255
print("Verified transparent corners and seven Windows ICO resolutions.")
