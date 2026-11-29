"""Generate PWA icons with pure stdlib (no dependencies)."""
import struct
import zlib
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent


def chunk(tag: bytes, data: bytes) -> bytes:
    return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)


def icon(size: int) -> bytes:
    rows = bytearray()
    cx = cy = (size - 1) / 2
    r = size * 0.42
    for y in range(size):
        rows.append(0)  # filter: none
        for x in range(size):
            dist = ((x - cx) ** 2 + (y - cy) ** 2) ** 0.5
            if dist <= r:
                # purple circle
                rows.extend((108, 92, 231))
            else:
                rows.extend((247, 246, 251))
    # Draw a simple 5-point gold star via scanline test
    import math
    star_points = []
    for i in range(10):
        angle = -math.pi / 2 + i * math.pi / 5
        radius = r * (0.72 if i % 2 == 0 else 0.31)
        star_points.append((cx + radius * math.cos(angle), cy + radius * math.sin(angle)))

    def inside(px, py, pts):
        result = False
        j = len(pts) - 1
        for i in range(len(pts)):
            xi, yi = pts[i]; xj, yj = pts[j]
            if (yi > py) != (yj > py) and px < (xj - xi) * (py - yi) / (yj - yi) + xi:
                result = not result
            j = i
        return result

    # rebuild with star
    rows = bytearray()
    for y in range(size):
        rows.append(0)
        for x in range(size):
            dist = ((x - cx) ** 2 + (y - cy) ** 2) ** 0.5
            if inside(x, y, star_points):
                rows.extend((255, 209, 102))
            elif dist <= r:
                rows.extend((108, 92, 231))
            else:
                rows.extend((247, 246, 251))
    ihdr = struct.pack('>IIBBBBB', size, size, 8, 2, 0, 0, 0)
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', ihdr) + chunk(b'IDAT', zlib.compress(bytes(rows), 9)) + chunk(b'IEND', b'')


for n in (192, 512):
    (OUT / f'icon-{n}.png').write_bytes(icon(n))
print('wrote icon-192.png, icon-512.png')
