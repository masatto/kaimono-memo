"""衣装の素材を軽くして取り込み、wardrobe.json に追加・更新する。(要 Pillow)

使い方: python3 tools/import_outfits.py <素材フォルダ>
素材フォルダには manifest.json と、そこに書かれた 1024x1024 の透過PNGを置く。
manifest.json の各衣装: id, name, names.ko, layers(idle/nap/jump/cheer)、
  表情(座りポーズ専用)は "faces":{"please":"faces/please.png"} の形。
  スタンプ衣装は stamps、それ以外は unlock。任意で secret, message, order, enabled。
終わったら: node tools/check.js --fix
"""
import hashlib, json, os, sys
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
from art import webp

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
POSES = ('idle', 'nap', 'jump', 'cheer')
src = os.path.realpath(sys.argv[1])
FACE = (327, 444, 700, 591)  # 座りポーズの目・鼻・口・ほおの範囲(1024x1024 での位置)


def convert(job):
    path, name = job
    full = os.path.realpath(os.path.join(src, path))
    if not full.startswith(src + os.sep):
        raise SystemExit(f'素材フォルダの外は読みません: {path}')
    out = webp(full)
    # 中身が変わるとファイル名も変わるので、古い画像が残らない
    rel = f'bori/{name}.{hashlib.sha256(out).hexdigest()[:8]}.webp'
    with open(os.path.join(ROOT, rel), 'wb') as f:
        f.write(out)
    return rel


man = json.load(open(os.path.join(src, 'manifest.json'), encoding='utf8'))
dst = os.path.join(ROOT, 'wardrobe.json')
cat = json.load(open(dst, encoding='utf8')) if os.path.exists(dst) else {'schema': 2, 'dataVersion': 0, 'base': {}, 'items': []}
os.makedirs(os.path.join(ROOT, 'bori'), exist_ok=True)
jobs = [(man['base'][p], p) for p in POSES if p in man.get('base', {})]
for n, f in man.get('faces', {}).items():
    b = Image.open(os.path.join(src, f)).convert('RGBA').getchannel('A').getbbox()
    if not b or b[0] < FACE[0] - 8 or b[1] < FACE[1] - 8 or b[2] > FACE[2] + 8 or b[3] > FACE[3] + 8:
        raise SystemExit(f'表情 {n}: 顔の範囲 {FACE} からはみ出しています {b}')
for i in man['items']:
    if i.get('unlock', {}).get('of') == 'stamps':  # スタンプ = 買い物完了の回数。アプリでの名前は trips
        i['unlock']['of'] = 'trips'
    a = Image.open(os.path.join(src, i['layers']['idle'])).convert('RGBA').getchannel('A').crop(FACE).point(lambda v: 255 * (v > 60))
    r = a.histogram()[255] / (a.width * a.height)
    if r > .01:
        print(f"注意: {i['id']} は座りポーズの顔に {r:.0%} かかっています(表情が隠れていないか確認)")
jobs += [(f, 'face-' + n) for n, f in man.get('faces', {}).items()]
jobs += [(i['layers'][p], f"{p}-{i['id']}") for i in man['items'] for p in POSES]
with ThreadPoolExecutor(os.cpu_count()) as ex:
    done = dict(zip([n for _, n in jobs], ex.map(convert, jobs)))
for p in POSES:
    if p in done:
        cat['base'][p] = done[p]
for n in man.get('faces', {}):
    cat.setdefault('faces', {})[n] = done['face-' + n]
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
