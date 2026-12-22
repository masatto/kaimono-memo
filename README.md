# かいものメモ / 장보기 메모

スマートフォン向けの買い物リスト。日本語と韓国語に対応し、オフラインでも使えます。
サーバーは使わず、データは使っている端末の中だけに保存されます。GitHub Pages(無料)で動きます。

## ファイル

| ファイル | 役割 |
|---|---|
| `index.html` | 画面と見た目 |
| `app.js` | 買い物リスト、完了と取消、バックアップ、更新 |
| `bori.js` | ボリと着せ替え |
| `gift.js` / `giftcode.js` | プレゼントの画面と受け取り / 暗号化と復号 |
| `album.js` | 思い出アルバム(受け取ったプレゼントと期間限定の衣装) |
| `lines.js` / `voice.js` | ボリのセリフと話す割合 / セリフの検査と選び方 |
| `store.js` | 保存データの読み書き |
| `catalog.js` | 衣装の定義の検査と解放条件 |
| `data.js` | 売り場の辞書、日本語・韓国語の文言 |
| `wardrobe.json` / `bori/` | 衣装の定義と画像 |
| `opening/` | プレゼント開封の画像(箱、ふた、紙吹雪、手紙のボリ) |
| `gifts/` | 暗号化したプレゼント |
| `sw.js` | オフライン動作とアプリの更新 |

## 衣装を追加する

コードの変更は要りません。

1. フォルダに `manifest.json` と画像(1024×1024の透過PNG、4ポーズ分)を置く
   ```json
   {"items":[{"id":"sample","name":"サンプル","names":{"ko":"샘플"},"stamps":50,
     "layers":{"idle":"idle.png","nap":"nap.png","jump":"jump.png","cheer":"cheer.png"}}]}
   ```
2. `python3 tools/import_outfits.py <フォルダ>`(要 Pillow)
3. `node tools/check.js --fix` で「問題ありません」と出たら公開する

期間中に開いた人へ贈る衣装は、`stamps` の代わりに次のように書きます(日付は日本・韓国時間)。

```json
"secret": true,
"unlock": {"type": "date", "from": "2030-01-01", "to": "2030-01-07"},
"message": {"ja": "あけましておめでとう!", "ko": "새해 복 많이 받아요!"}
```

- 長いメッセージの改行位置は、区切りに `\u200b` を入れて指定できる
- `id` は一度公開したら変えない、使い回さない。やめるときは `"enabled": false` にする
- このリポジトリは公開されているので、`secret` は画面に出ないだけで、ファイルを見れば分かる

## 隠しミッションの衣装

`"secret": true` と、次のどちらかの `unlock` を書く。達成するまで、一覧にも総数にも出ない。

```json
{"type": "count", "of": "pats", "count": 100}
{"type": "owned", "ids": ["flower", "bandana"]}
```

- `of` は `pats`(なでた回数)、`trips`(買い物完了の回数。素材の manifest に `stamps` と書いても同じ)、`items`・`bread`・`fruit`・`veg`(買った商品の行数)、`night`(0:00〜4:59 に開いたら1)
- 商品は「買い物おわり」のときに1行を1と数え、取り消すと同じだけ引く。もらった衣装は取り消しても残る

## セリフと表情を変える

- 話す割合は `lines.js` の `RATES`(0〜1)を直す
- セリフは JSON を用意して `node tools/import_lines.js <ファイル>`。日韓とも20文字まで、改行は1つまで
- 表情は座りポーズ専用の画像で、`manifest.json` の `"faces": {"please": "faces/please.png"}` に書いて衣装と同じ手順で取り込む

## プレゼントを作る

コードを知っている人だけが開けられる衣装とメッセージです。リポジトリには暗号化したファイルだけを置きます。

1. **リポジトリの外**のフォルダに `gift.json` と4ポーズの画像を置く
   ```json
   {"id":"sample","name":"サンプル","names":{"ko":"샘플"},"message":{"ja":"…","ko":"…"},
     "layers":{"idle":"idle.png","nap":"nap.png","jump":"jump.png","cheer":"cheer.png"}}
   ```
2. `node tools/make_gift.js <フォルダ>`(要 Python と Pillow)
3. `node tools/check.js` を通し、`gifts/` のファイルを公開する
4. 控えのフォルダ(`~/kaimono-gifts-private`)にあるコードを、相手に送る

- コードはなくすと復元できない。控えは安全な場所に残す
- 衣装名、メッセージ、コード、元の画像は、コミットの説明文も含めてリポジトリに入れない
- 公開した `gifts/` のファイルは消さない(機種変更のときに画像を取り直せなくなる)

## 公開後に問題が起きたとき

一つ前の版の内容で、新しいコミットを作って公開する。履歴は消さない。`gifts/` は残す(受け取った人が画像を取り直せなくなるため)。

```
git restore --source=<戻したいコミット> --staged --worktree -- . ':!gifts'
git commit -m "前の版に戻す" && git push origin HEAD:main
```

利用者には「更新」のお知らせが出る。リスト、スタンプ、衣装、プレゼントの記録は端末に残り、直した版を公開すればまた使える。

## 公開前の確認

```
node tools/check.js --fix
node tests/unit.js
node tests/tools.js    # 要 Python と Pillow
node tests/e2e.js      # 要 Playwright
```
