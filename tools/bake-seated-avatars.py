"""Bake the seated character atlas and small depth fields for the WebGL room."""
import argparse
import json
from pathlib import Path

import numpy as np
import onnxruntime as ort
from PIL import Image, ImageOps

GRID = 24
TILE = 240


def depth_field(session, tile):
    backdrop = Image.new('RGBA', tile.size, '#393032')
    backdrop.alpha_composite(tile)
    input_size = 280  # Multiple of the model's 14-pixel patch size.
    image = backdrop.convert('RGB').resize((input_size, input_size), Image.Resampling.BICUBIC)
    pixels = np.asarray(image, dtype=np.float32) / 255
    mean = np.array([.485, .456, .406], dtype=np.float32)
    sd = np.array([.229, .224, .225], dtype=np.float32)
    source = ((pixels - mean) / sd).transpose(2, 0, 1)[None]
    predicted = session.run(None, {session.get_inputs()[0].name: source})[0].squeeze()
    if not np.isfinite(predicted).all():
        raise ValueError('Invalid depth prediction')
    depth = Image.fromarray(predicted).resize((GRID, GRID), Image.Resampling.BILINEAR)
    alpha = np.asarray(tile.getchannel('A').resize((GRID, GRID)))
    visible = alpha > 128
    field = np.asarray(depth).copy()
    lo, hi = np.quantile(field[visible], [.10, .98])
    result = np.clip((field - lo) / max(float(hi - lo), .00001), 0, 1)
    result[~visible] = 0
    return np.round(result * 255).astype(np.uint8).flatten().tolist()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('model', type=Path)
    parser.add_argument('atlas', type=Path)
    parser.add_argument('geometry', type=Path)
    args = parser.parse_args()
    settings = ort.SessionOptions()
    settings.intra_op_num_threads = 2
    session = ort.InferenceSession(str(args.model), sess_options=settings, providers=['CPUExecutionProvider'])
    with Image.open(args.source) as image:
        source = image.convert('RGBA')
    atlas = Image.new('RGBA', (TILE * 4, TILE * 4))
    fields = []
    for index in range(16):
        row, col = divmod(index, 4)
        original = source.crop((round(col * source.width / 4), round(row * source.height / 4),
                                round((col + 1) * source.width / 4), round((row + 1) * source.height / 4)))
        original = ImageOps.expand(original.resize((TILE-8, TILE-8), Image.Resampling.LANCZOS), border=4)
        # Suppress tiny floating fringe pixels while keeping the silhouette antialiased.
        rgba = np.array(original)
        rgba[rgba[:, :, 3] < 24, 3] = 0
        tile = Image.fromarray(rgba)
        atlas.paste(tile, (col * TILE, row * TILE))
        fields.append(depth_field(session, tile))
        print(f'Baked portrait {index + 1}', flush=True)
    atlas.save(args.atlas, quality=83, method=6)
    args.geometry.write_text(json.dumps({'size': GRID, 'depth': fields}, separators=(',', ':')), encoding='utf-8')


if __name__ == '__main__':
    main()

