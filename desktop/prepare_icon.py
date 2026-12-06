"""Create the Windows icons from the canonical transparent web logo."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
source = Image.open(ROOT / "public" / "sendogram-icon.webp").convert("RGBA")
assert source.getchannel("A").getextrema() == (0, 255)
out = ROOT / "desktop" / "assets"
out.mkdir(parents=True, exist_ok=True)

def render(size):
    logo = source.copy()
    inner = max(1, round(size * 0.92))
    logo.thumbnail((inner, inner), Image.Resampling.LANCZOS)
    if size > max(source.size):
        logo = source.resize((inner, inner), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    canvas.paste(logo, ((size-logo.width)//2, (size-logo.height)//2))
    corners = [(0,0),(size-1,0),(0,size-1),(size-1,size-1)]
    for point in corners:
        canvas.putpixel(point, (0,0,0,0))
    return canvas

canvas = render(512)
canvas.save(out / "icon.png", optimize=True)
sizes = [16, 24, 32, 48, 64, 128, 256]
frames = [render(n) for n in sizes]
# Save explicitly rendered frames so downsampling cannot add nonzero corner alpha.
frames[-1].save(out / "icon.ico", format="ICO", sizes=[(n,n) for n in sizes],
                append_images=frames[:-1])
ico = Image.open(out / "icon.ico")
assert set((n,n) for n in sizes).issubset(ico.ico.sizes())
for n in sizes:
    frame = ico.ico.getimage((n,n)).convert("RGBA")
    assert all(frame.getpixel(p)[3] == 0 for p in [(0,0),(n-1,0),(0,n-1),(n-1,n-1)])
assert canvas.getpixel((256,256))[3] == 255
print("Canonical logo verified at all seven Windows icon sizes.")
