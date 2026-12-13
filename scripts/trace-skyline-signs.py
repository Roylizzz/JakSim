"""Offline only: uv run --no-project --with opencv-python-headless scripts/trace-skyline-signs.py"""
import json
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[1]


def trace(mask):
    contours, hierarchy = cv2.findContours(mask.astype(np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
    rings = {}
    for i, contour in enumerate(contours):
        if cv2.contourArea(contour) < 35:
            continue
        points = cv2.approxPolyDP(contour, 1.55, True).reshape(-1, 2)
        if len(points) >= 3:
            rings[i] = points.flatten().tolist()
    groups = {i: [p] for i, p in rings.items() if hierarchy[0, i, 3] == -1}
    for i, p in rings.items():
        parent = hierarchy[0, i, 3]
        if parent in groups:
            groups[parent].append(p)
    return list(groups.values())


signs = {}
for name in ['xxi', 'starbucks', 'burger-king', 'subway', 'pizza-hut']:
    image = cv2.imread(str(ROOT / 'public/logos' / (name + '.png')), cv2.IMREAD_UNCHANGED)
    b, g, r, alpha = cv2.split(image)
    solid = alpha > 135
    layers = {
        'xxi': [('gold', solid)],
        'starbucks': [('green', solid), ('white', r > 155)],
        'burger-king': [('white', solid), ('orange', (g > 85) & (b < 130)), ('red', g < 85)],
        'subway': [('gold', r > 135), ('green', r <= 135)],
        'pizza-hut': [('red', solid), ('white', g > 165)],
    }[name]
    signs[name] = [image.shape[1], image.shape[0],
                   [[material, trace(mask & solid)] for material, mask in layers]]

target = ROOT / 'src/world/landmarks/skyline-signs.json'
target.write_text(json.dumps(signs, separators=(',', ':')) + '\n')
