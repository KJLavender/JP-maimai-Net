# -*- coding: utf-8 -*-
"""歌曲補丁：data/songs_patch.json（手動維護）→ 補上 arcade-songs 還沒收錄的歌。build_site.py 建站時套用。
每首歌的欄位：
  title     歌名，要和 maimai DX NET 完全一致（B50 用歌名比對）
  artist、category、version   分類與版本要用 songs.json 裡有的名稱
  regions   有哪些版本可以玩：jp、intl、usa、cn
  dx、std   定數，依序 Basic、Advanced、Expert、Master、Re:Master；沒有的難度寫 null 或省略
  romaji、bpm、releaseDate、image   可省略（romaji 是正規化後的拼音，見 songs.py 的 romaji()）
來源已經有同名、同種類（DX／STD）的歌時以來源為準，並提醒可以刪掉補丁。
"""
import json, os
import paths

PATCH = os.path.join(paths.DATA, "songs_patch.json")
REGIONS = ["jp", "intl", "usa", "cn"]   # 位元順序同 songs.py


def level(c):
    """定數 → 等級：7 以上小數 .6 起是「+」"""
    n = int(c)
    return f"{n}+" if n >= 7 and round(c * 10) % 10 >= 6 else str(n)


def apply_patch(d):
    """把補丁加到歌單最後面（段位資料用索引指向歌曲，不能插在中間）"""
    if not os.path.exists(PATCH):
        return d
    with open(PATCH, encoding="utf-8") as f:
        patch = json.load(f)["songs"]
    vers = [v[0] for v in d["vers"]]
    have = {(s[0], sh[0]) for s in d["songs"] for sh in s[10]}
    added = 0
    for p in patch:
        # 寫錯就讓建站失敗：CI 只改補丁時不跑 Playwright，靠這裡擋
        if p["version"] not in vers:
            raise SystemExit(f"songs_patch.json：{p['title']} 的 version「{p['version']}」不在 songs.json 裡")
        if p["category"] not in d["cats"]:
            raise SystemExit(f"songs_patch.json：{p['title']} 的 category「{p['category']}」不在 songs.json 裡")
        if p.get("image") and not os.path.exists(os.path.join(paths.DATA, "covers", p["image"])):
            raise SystemExit(f"songs_patch.json：{p['title']} 的封面 data/covers/{p['image']} 不存在")
        ver = vers.index(p["version"])
        reg = sum(1 << REGIONS.index(r) for r in p["regions"])
        sheets = []
        for t, kind in enumerate(("dx", "std")):
            if not p.get(kind):
                continue
            if (p["title"], t) in have:
                print(f"⚠ 來源已收錄，可以從 songs_patch.json 刪掉：{p['title']}（{kind}）")
                continue
            # 未滿 7 級官方沒有小數定數，和來源一樣標成估計
            sheets += [[t, i, level(c), c, int(c < 7), -1, 0, reg, ver, 0]
                       for i, c in enumerate(p[kind]) if c is not None]
        if sheets:
            d["songs"].append([p["title"], p["artist"], d["cats"].index(p["category"]), ver, p.get("bpm"),
                               p.get("releaseDate", ""), p.get("image", ""), p.get("romaji", ""), 0, "", sheets])
            added += 1
    print(f"歌曲補丁：補上 {added} 首")
    return d
