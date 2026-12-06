"""Normalize the shared SendoGram artwork without changing the logo design."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "public" / "sendogram-icon.webp"

def normalize(path):
    original = Image.open(path).convert("RGBA")
    if original.getchannel("A").getextrema()[0] == 0:
        return original
    rgb = original.convert("RGB")
    w, h = rgb.size
    src = rgb.load()
    out = Image.new("RGBA", rgb.size)
    dst = out.load()

    def chroma(p):
        return max(p) - min(p)

    for y in range(h):
        blue = [x for x in range(w)
                if chroma(src[x, y]) >= 38 and src[x, y][2] > src[x, y][0] + 24]
        if not blue:
            continue
        left, right = blue[0], blue[-1]
        edge = max(2, round(w / 128))
        for x in range(max(0, left-edge), min(w, right+edge+1)):
            color = src[x, y]
            if left+edge <= x <= right-edge:
                dst[x, y] = (*color, 255)
                continue
            ref = min(right, left+edge+1) if x < (left+right)/2 else max(left, right-edge-1)
            a = min(1.0, chroma(color) / max(48, chroma(src[ref, y])))
            if a < 0.12:
                continue
            if a >= 0.96:
                dst[x, y] = (*color, 255)
            else:
                clean = tuple(max(0, min(255, round((c - 255*(1-a))/a))) for c in color)
                dst[x, y] = (*clean, round(a*255))
    return out

if __name__ == "__main__":
    image = normalize(SOURCE)
    w, h = image.size
    assert image.getpixel((w//2, h//2))[3] == 255
    for p in [(0,0), (w-1,0), (0,h-1), (w-1,h-1)]:
        image.putpixel(p, (0,0,0,0))
    image.save(SOURCE, "WEBP", lossless=True, method=6)
    checked = Image.open(SOURCE).convert("RGBA")
    assert all(checked.getpixel(p)[3] == 0 for p in [(0,0),(w-1,0),(0,h-1),(w-1,h-1)])
    assert checked.getchannel("A").getextrema() == (0,255)
    print("Shared SendoGram source: transparent WebP, original logo preserved.")
