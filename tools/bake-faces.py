"""Bake face geometry from the sixteen portraits. The web app needs only the JSON."""
import argparse
import json
from pathlib import Path

import mediapipe as mp
import numpy as np
from PIL import Image
from scipy.spatial import ConvexHull, Delaunay

FACE_OUTLINE = [
    10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288,
    397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136,
    172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109
]
DETAIL = [1, 4, 5, 6, 13, 14, 17, 33, 61, 133, 159, 145, 168, 199,
          263, 291, 362, 386, 374]
POINTS = sorted(set(range(0, 468, 4)) | set(FACE_OUTLINE) | set(DETAIL))


def normalize(vector):
    return vector / np.linalg.norm(vector)


def bake_face(landmarks, col, row):
    uv = np.array([(p.x, p.y) for p in landmarks])
    camera = np.array([(p.x, -p.y, -p.z) for p in landmarks])
    axis_x = normalize(camera[263] - camera[33])
    up = (camera[33] + camera[263]) / 2 - camera[152]
    axis_y = normalize(up - axis_x * (axis_x @ up))
    axis_z = np.cross(axis_x, axis_y)
    local = (camera - camera[168]) @ np.array([axis_x, axis_y, axis_z]).T
    y_top, y_bottom = local[10, 1], local[152, 1]
    # Choose a constant head height and preserve each portrait's proportions.
    scale = .264 / (y_top - y_bottom)
    xy = local[POINTS, :2] * scale
    xy[:, 0] -= (local[234, 0] + local[454, 0]) * scale / 2
    xy[:, 1] -= (y_top + y_bottom) * scale / 2
    z = (local[POINTS, 2] - (local[234, 2] + local[454, 2]) / 2) * scale
    near, far = np.quantile(z, [.05, .97])
    depth = np.clip((z - near) / (far - near), 0, 1)
    z = .035 + .105 * np.sqrt(depth)
    triangles = Delaunay(xy).simplices
    boundary = set(ConvexHull(xy).vertices)
    outline = set(FACE_OUTLINE)
    vertices = []
    for i, point in enumerate(POINTS):
        x, y = xy[i]
        u, v = uv[point]
        weight = 0 if i in boundary or point in outline else 1
        vertices.extend([round(x * 10000), round(y * 10000), round(z[i] * 10000),
                         round((col + u) * 2500), round((4 - row - v) * 2500), weight])
    return [vertices, triangles.flatten().tolist()]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('model', type=Path)
    parser.add_argument('portraits', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    with Image.open(args.portraits) as image:
        sheet = image.convert('RGB')
    side = sheet.width // 4
    assert sheet.width == sheet.height == side * 4
    options = mp.tasks.vision.FaceLandmarkerOptions(
        base_options=mp.tasks.BaseOptions(model_asset_path=str(args.model)),
        min_face_detection_confidence=.28,
        min_face_presence_confidence=.28,
    )
    meshes = []
    with mp.tasks.vision.FaceLandmarker.create_from_options(options) as detector:
        for portrait in range(16):
            row, col = divmod(portrait, 4)
            tile = sheet.crop((col*side, row*side, (col+1)*side, (row+1)*side))
            pixels = np.array(tile.resize((384, 384), Image.Resampling.LANCZOS))
            result = detector.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=pixels))
            if not result.face_landmarks:
                raise ValueError(f'No face found for portrait {portrait + 1}')
            meshes.append(bake_face(result.face_landmarks[0], col, row))
    args.output.write_text(json.dumps(meshes, separators=(',', ':')), encoding='utf-8')
    print(f'Baked {len(meshes)} faces with {len(POINTS)} vertices each.')


if __name__ == '__main__':
    main()

