"""衣装の素材を軽くして取り込み、wardrobe.json に追加・更新する。(要 Pillow)

使い方: python3 tools/import_outfits.py <素材フォルダ>
素材フォルダには manifest.json と、そこに書かれた 1024x1024 の透過PNGを置く。
manifest.json の各衣装: id, name, names.ko, layers(idle/nap/jump/cheer)、
  スタンプ衣装は stamps、それ以外は unlock。任意で secret, message, order, enabled。
終わったら: node tools/check.js --fix
"""
import hashlib, io, json, os, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BOX, SIZE = (80, 14, 920, 864), (504, 510)  # 全ポーズ・全衣装で共通の切り抜き(ずらさない)
POSES = ('idle', 'nap', 'jump', 'cheer')
src = os.path.realpath(sys.argv[1])


def convert(job):
    path, name = job
    full = os.path.realpath(os.path.join(src, path))
    if not full.startswith(src + os.sep):
        raise SystemExit(f'素材フォルダの外は読みません: {path}')
    im = Image.open(full).convert('RGBA')
    if im.size != (1024, 1024):
        raise SystemExit(f'{path}: 1024x1024 ではありません {im.size}')
    b = im.getchannel('A').getbbox()
    if b and (b[0] < BOX[0] or b[1] < BOX[1] or b[2] > BOX[2] or b[3] > BOX[3]):
        raise SystemExit(f'{path}: 絵が表示範囲 {BOX} からはみ出しています {b}')
    out = io.BytesIO()
    im.crop(BOX).resize(SIZE, Image.LANCZOS).save(out, 'WEBP', quality=86, method=4)
    # 中身が変わるとファイル名も変わるので、古い画像が残らない
    rel = f'bori/{name}.{hashlib.sha256(out.getvalue()).hexdigest()[:8]}.webp'
    with open(os.path.join(ROOT, rel), 'wb') as f:
        f.write(out.getvalue())
    return rel


man = json.load(open(os.path.join(src, 'manifest.json'), encoding='utf8'))
dst = os.path.join(ROOT, 'wardrobe.json')
cat = json.load(open(dst, encoding='utf8')) if os.path.exists(dst) else {'schema': 2, 'dataVersion': 0, 'base': {}, 'items': []}
os.makedirs(os.path.join(ROOT, 'bori'), exist_ok=True)
jobs = [(man['base'][p], p) for p in POSES if p in man.get('base', {})]
jobs += [(i['layers'][p], f"{p}-{i['id']}") for i in man['items'] for p in POSES]
with ThreadPoolExecutor(os.cpu_count()) as ex:
    done = dict(zip([n for _, n in jobs], ex.map(convert, jobs)))
for p in POSES:
    if p in done:
        cat['base'][p] = done[p]
have = {i['id']: i for i in cat['items']}
for i in man['items']:
    new = {**have.get(i['id'], {}), **i, 'layers': {p: done[f"{p}-{i['id']}"] for p in POSES}}
    new.setdefault('order', (max([x.get('order', 0) for x in cat['items']] or [0]) // 10 + 1) * 10)
    if i['id'] in have:
        cat['items'][cat['items'].index(have[i['id']])] = new
    else:
        cat['items'].append(new)
    have[i['id']] = new
    print('取り込み:', i['id'], i.get('name', ''))
cat['dataVersion'] += 1
with open(dst, 'w', encoding='utf8') as f:
    json.dump(cat, f, ensure_ascii=False, indent=1)
    f.write('\n')
print('dataVersion', cat['dataVersion'], '→ 次は node tools/check.js --fix')
