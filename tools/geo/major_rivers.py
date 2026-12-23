#!/usr/bin/env python3
# W-166: rebuild the light major-river fallback from the level-1 cells.
# No new geographical source: exactly the same rows (min_zoom <= 2.5), so a
# slow cell download doesn't make the large rivers disappear in a pinch.
from pathlib import Path
import json
base = Path(__file__).resolve().parents[2] / 'data' / 'geo'
p = base / 'index.json'
idx = json.loads(p.read_text(encoding='utf-8'))
idx['majorRivers'] = [r for key in sorted(idx['lod']['1']['cells'])
                      for r in json.loads((base / f'c1_{key}.json').read_text(encoding='utf-8')).get('riv', [])
                      if r[0][0] <= 2.5]
p.write_text(json.dumps(idx, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
print(f'{len(idx["majorRivers"])} major river segments from LOD1')
