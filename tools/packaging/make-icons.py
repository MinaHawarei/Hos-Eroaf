"""Rebuild platform icons from the repository's logo (Python + Pillow)."""
from io import BytesIO
from pathlib import Path
import struct

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
BUILD = ROOT / 'build'
LINUX = BUILD / 'icons'
LINUX.mkdir(parents=True, exist_ok=True)
logo = Image.open(ROOT / 'public' / 'icon.png').convert('RGBA')
# Use the original seal, with a small transparent inset so it is not cropped.
square = max(logo.size)
padding = round(square * .045)
source = Image.new('RGBA', (square + 2*padding,)*2)
source.paste(logo, ((source.width-logo.width)//2, (source.height-logo.height)//2))


def frame(n):
    return source.resize((n,n), Image.Resampling.LANCZOS)


def png(n):
    out = BytesIO()
    frame(n).save(out, format='PNG', optimize=True)
    return out.getvalue()


sizes = (16, 24, 32, 48, 64, 96, 128, 256, 512)
for n in sizes:
    (LINUX / f'{n}x{n}.png').write_bytes(png(n))
windows_sizes = (16, 20, 24, 32, 40, 48, 64, 72, 96, 128, 256)
source.save(BUILD / 'icon.ico', sizes=[(n,n) for n in windows_sizes])
# Use real source pixels up to 512, rather than upscaling to a 1024 px tile.
slots = [('icp4',16),('icp5',32),('icp6',64),('ic07',128),('ic08',256),
         ('ic09',512),('ic11',32),('ic12',64),('ic13',256),('ic14',512)]
chunks=[]
for tag,n in slots:
    data=png(n)
    chunks.append(struct.pack('>4sI',tag.encode('ascii'),len(data)+8)+data)
body=b''.join(chunks)
(BUILD / 'icon.icns').write_bytes(struct.pack('>4sI',b'icns',len(body)+8)+body)
