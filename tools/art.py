"""素材PNG(1024x1024、透過)を、アプリで使う大きさのWebPにする。(要 Pillow)

使い方: python3 tools/art.py <入力.png> <出力.webp>
"""
import io, sys
from PIL import Image

BOX, SIZE = (80, 14, 920, 864), (504, 510)  # 全ポーズ・全衣装で共通の切り抜き(ずらさない)


def webp(path):
    im = Image.open(path).convert('RGBA')
    if im.size != (1024, 1024):
        raise SystemExit(f'{path}: 1024x1024 ではありません {im.size}')
    b = im.getchannel('A').getbbox()
    if not b or b[0] < BOX[0] or b[1] < BOX[1] or b[2] > BOX[2] or b[3] > BOX[3]:
        raise SystemExit(f'{path}: 絵がないか、表示範囲 {BOX} からはみ出しています {b}')
    out = io.BytesIO()
    im.crop(BOX).resize(SIZE, Image.LANCZOS).save(out, 'WEBP', quality=86, method=4)
    return out.getvalue()


if __name__ == '__main__':
    with open(sys.argv[2], 'wb') as f:
        f.write(webp(sys.argv[1]))
