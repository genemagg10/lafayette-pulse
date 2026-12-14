#!/usr/bin/env python3
"""Build the Mount Diablo skyline SVG from a USGS 3DEP elevation raster.

The profile is the maximum apparent elevation angle along each azimuth,
as seen from downtown Lafayette looking east. It is not a hand-drawn outline.

Source raster (downloaded 2026-12-14):
  USGS 3DEP Elevation ImageServer, bilinear float32 GeoTIFF
  https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage
  bbox=-122.16,37.80,-121.88,37.96  bboxSR=4326  size=900,520  pixelType=F32

Viewpoint: 37.88580 N, 122.11860 W (Mount Diablo Boulevard at Moraga Road).
Viewer elevation is sampled from the same raster.

Bands, by distance from the viewpoint:
  mountain   9–26 km   North Peak and the main summit
  mid        2.2–9 km  foothill ridges
  near       0.4–2.2 km foreground hills

Requires numpy. Not part of the web app build.

  python3 scripts/build-diablo-skyline.py /path/to/diablo.tif public/diablo-skyline.svg
"""

from __future__ import annotations

import math
import struct
import sys
from pathlib import Path

import numpy as np

VIEW_LAT = 37.88580
VIEW_LON = -122.11860
AZ0, AZ1 = 70.0, 118.0
VB_W, VB_H = 1440, 480
ANG_TOP = 3.62
Y_BASE = 456
Y_TOP = 86


def load_grid(path: Path):
    data = path.read_bytes()
    if data[:2] != b"II":
        raise SystemExit("expected a little-endian TIFF from the 3DEP export")

    def u32s(off, n):
        return struct.unpack("<" + "I" * n, data[off : off + 4 * n])

    # Tile offsets and byte counts are at the offsets recorded for this export.
    tile_offsets = u32s(390, 40)
    tile_bytes = u32s(230, 40)
    width, height = 900, 520
    tile = 128
    tiles_x = math.ceil(width / tile)
    grid = np.empty((height, width), dtype=np.float32)
    for ty in range(math.ceil(height / tile)):
        for tx in range(tiles_x):
            idx = ty * tiles_x + tx
            raw = data[tile_offsets[idx] : tile_offsets[idx] + tile_bytes[idx]]
            block = np.frombuffer(raw, dtype="<f4").reshape(tile, tile)
            y0, x0 = ty * tile, tx * tile
            y1, x1 = min(y0 + tile, height), min(x0 + tile, width)
            grid[y0:y1, x0:x1] = block[: y1 - y0, : x1 - x0]
    return grid


SCALE_X = 0.00031111111111111237
SCALE_Y = 0.0003111111111111133
ORIGIN_LON = -122.16
ORIGIN_LAT = 37.96088888888888


def sample(grid, lon, lat):
    height, width = grid.shape
    px = (lon - ORIGIN_LON) / SCALE_X
    py = (ORIGIN_LAT - lat) / SCALE_Y
    if px < 1 or py < 1 or px >= width - 2 or py >= height - 2:
        return None
    x0, y0 = int(px), int(py)
    fx, fy = px - x0, py - y0
    return float(
        grid[y0, x0] * (1 - fx) * (1 - fy)
        + grid[y0, x0 + 1] * fx * (1 - fy)
        + grid[y0 + 1, x0] * (1 - fx) * fy
        + grid[y0 + 1, x0 + 1] * fx * fy
    )


def band(grid, view_z, d0, d1, step):
    m_lat = 110540.0
    m_lon = 111320.0 * math.cos(math.radians(VIEW_LAT))
    rows = []
    az = AZ0
    while az <= AZ1 + 1e-6:
        best = -1e9
        found = False
        azr = math.radians(az)
        north, east = math.cos(azr), math.sin(azr)
        dist = d0
        while dist <= d1:
            lat = VIEW_LAT + (dist * north) / m_lat
            lon = VIEW_LON + (dist * east) / m_lon
            z = sample(grid, lon, lat)
            if z is not None:
                ang = math.degrees(math.atan2(z - view_z, dist))
                if ang > best:
                    best = ang
                    found = True
            dist += step
        rows.append((az, best if found else 0.0))
        az += 0.2
    return rows


def soften(rows):
    """Ease noise on slopes. Leave local minima alone so the saddle stays."""
    out = []
    for i, (az, ang) in enumerate(rows):
        if i == 0 or i == len(rows) - 1:
            out.append((az, ang))
            continue
        if ang <= rows[i - 1][1] and ang <= rows[i + 1][1]:
            out.append((az, ang))
            continue
        avg = (rows[i - 1][1] + ang + rows[i + 1][1]) / 3
        out.append((az, ang * 0.65 + avg * 0.35))
    return out


def to_path(rows):
    def xy(az, ang):
        x = (az - AZ0) / (AZ1 - AZ0) * VB_W
        y = Y_BASE - (max(ang, 0.0) / ANG_TOP) * (Y_BASE - Y_TOP)
        return x, y

    pts = [xy(az, ang) for az, ang in rows]
    kept = [pts[0]]
    for point in pts[1:-1]:
        px, py = kept[-1]
        if abs(point[0] - px) < 1.2 and abs(point[1] - py) < 0.35:
            continue
        kept.append(point)
    kept.append(pts[-1])
    parts = [f"M{kept[0][0]:.1f},{kept[0][1]:.1f}"]
    parts.extend(f"L{x:.1f},{y:.1f}" for x, y in kept[1:])
    parts.append(f"L{VB_W},{VB_H}")
    parts.append(f"L0,{VB_H}Z")
    return " ".join(parts)


def main():
    if len(sys.argv) != 3:
        raise SystemExit("usage: build-diablo-skyline.py raster.tif out.svg")
    grid = load_grid(Path(sys.argv[1]))
    view_z = sample(grid, VIEW_LON, VIEW_LAT)
    if view_z is None:
        raise SystemExit("viewpoint is outside the raster")
    mountain = soften(band(grid, view_z, 9000, 26000, 80))
    mid = soften(band(grid, view_z, 2200, 9000, 60))
    near = soften(band(grid, view_z, 400, 2200, 40))
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {VB_W} {VB_H}" width="{VB_W}" height="{VB_H}" role="img" aria-labelledby="diabloTitle diabloDesc">
  <title id="diabloTitle">Mount Diablo from Lafayette</title>
  <desc id="diabloDesc">Skyline looking east from downtown Lafayette (37.88580 N, 122.11860 W). North Peak is the left summit and the main summit is the higher peak on the right, with the saddle between them. Drawn from a USGS 3DEP elevation sample, not a sketch. Foreground hills and mid ridges are nearer distance bands on the same rays.</desc>
  <defs>
    <linearGradient id="diabloSky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#f7f4ee"/>
      <stop offset="58%" stop-color="#f3e7d2"/>
      <stop offset="100%" stop-color="#efd8b4"/>
    </linearGradient>
    <radialGradient id="diabloSun" cx="64%" cy="42%" r="32%">
      <stop offset="0%" stop-color="#f6e2bc" stop-opacity="0.7"/>
      <stop offset="70%" stop-color="#f6e2bc" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="#f6e2bc" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="diabloFar" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#e0d0aa"/>
      <stop offset="22%" stop-color="#c4b89a"/>
      <stop offset="100%" stop-color="#9aa394"/>
    </linearGradient>
    <linearGradient id="diabloMid" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#8d947f"/>
      <stop offset="100%" stop-color="#6e7668"/>
    </linearGradient>
    <linearGradient id="diabloNear" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#5c6556"/>
      <stop offset="100%" stop-color="#454d40"/>
    </linearGradient>
    <linearGradient id="diabloGround" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#454d40" stop-opacity="0"/>
      <stop offset="55%" stop-color="#f7f6f2" stop-opacity="0.72"/>
      <stop offset="100%" stop-color="#f7f6f2"/>
    </linearGradient>
  </defs>
  <rect width="{VB_W}" height="{VB_H}" fill="url(#diabloSky)"/>
  <rect width="{VB_W}" height="{VB_H}" fill="url(#diabloSun)"/>
  <path fill="url(#diabloFar)" d="{to_path(mountain)}"/>
  <path fill="url(#diabloMid)" d="{to_path(mid)}"/>
  <path fill="url(#diabloNear)" d="{to_path(near)}"/>
  <rect y="418" width="{VB_W}" height="62" fill="url(#diabloGround)"/>
</svg>
"""
    Path(sys.argv[2]).write_text(svg)
    print(f"viewer {view_z:.1f} m, wrote {sys.argv[2]}")


if __name__ == "__main__":
    main()
