# -*- coding: utf-8 -*-
"""比對 git HEAD 和現在的 data/songs.json，寫出變動摘要 data/update_summary.md（每日歌曲更新的 PR 內文用）。
songs.json 是壓成一行的陣列，直接看 diff 看不出改了什麼。

用法：python scripts/songs.py && python scripts/songs_summary.py
只有日期（updated）不同時不算變動，會把 songs.json 還原，免得每天開沒有內容的 PR。
"""
import json, os, subprocess
import paths

SONGS = os.path.join(paths.DATA, "songs.json")
TYPES = ["DX", "標準", "宴"]
DIFFS = ["Basic", "Advanced", "Expert", "Master", "Re:Master"]
REGIONS = ["日版", "國際版", "美國版", "中國版"]
LIMIT = 80   # 每一類最多列幾項


def regions(bits):
    return "、".join(r for i, r in enumerate(REGIONS) if bits >> i & 1) or "無"


def constant(value, estimated):
    return f"{value}（估計）" if estimated else str(value)


def charts_of(d):
    """{(歌名, 分類): {譜面名稱: 內容}}；索引都換成名稱，順序變了不會被當成變動"""
    ver = lambda i: d["vers"][i][0] if i >= 0 else ""
    out = {}
    for s in d["songs"]:
        song = out.setdefault((s[0], d["cats"][s[2]]), {})
        for typ, diff, level, const, est, des, notes, reg, v, io in s[10]:
            name = f"{TYPES[typ]} {DIFFS[diff] if isinstance(diff, int) else diff + level}"
            while name in song:   # 同名的宴
                name += "’"
            jp = constant(const, est)
            song[name] = {
                "定數": f"{level}／{jp}", "國際版定數": f"{io[0]}／{constant(io[1], io[2])}" if io else f"{level}／{jp}",
                "物量": notes, "地區": reg,
                "其他": [d["des"][des] if des >= 0 else "", ver(v), ver(io[3]) if io else ver(v)],
            }
    return out


def grouped(items):
    """[(歌名與類型, 難度, 說明)] → 同一首歌、說明相同的難度併成一行"""
    out = {}
    for song, diff, text in items:
        out.setdefault((song, text), []).append(diff)
    order = lambda d: DIFFS.index(d) if d in DIFFS else 9
    return [f"{song} {'／'.join(sorted(diffs, key=order))}：{text}" for (song, text), diffs in out.items()]


def summary(old, new):
    """→ (摘要文字, 有沒有變動)"""
    a, b = charts_of(old), charts_of(new)
    song = lambda k: f"{k[0]}（{k[1]}）"
    added = [f"{song(k)}：{regions(max(c['地區'] for c in b[k].values()) if b[k] else 0)}" for k in b if k not in a]
    removed = [song(k) for k in a if k not in b]
    new_charts, gone_charts, consts, areas, notes, other = [], [], [], [], [], 0
    for k in b.keys() & a.keys():
        for name in b[k].keys() | a[k].keys():
            x, y = a[k].get(name), b[k].get(name)
            label = f"{song(k)} {name}"
            typ, _, diff = name.partition(" ")
            head = f"{song(k)} {typ}"
            if not x:
                new_charts.append(f"{label}：{y['定數']}")
                continue
            if not y:
                gone_charts.append(label)
                continue
            if x["定數"] != y["定數"]:
                consts.append(f"{label}：{x['定數']} → {y['定數']}")
            if x["國際版定數"] != y["國際版定數"] and (y["國際版定數"] != y["定數"] or x["國際版定數"] != x["定數"]):
                consts.append(f"{label}（國際版）：{x['國際版定數']} → {y['國際版定數']}")
            if x["地區"] != y["地區"]:
                areas.append((head, diff, f"{regions(x['地區'])} → {regions(y['地區'])}"))
            if x["物量"] != y["物量"]:
                notes.append((head, diff, "補上" if not x["物量"] else "變動" if y["物量"] else "消失"))
            other += x["其他"] != y["其他"]
    parts = [("🆕 新歌", added), ("❌ 消失的歌", removed), ("➕ 新譜面", new_charts), ("➖ 消失的譜面", gone_charts),
             ("🎯 等級／定數變動", consts), ("🌏 收錄地區變動", grouped(areas)), ("🎵 物量變動", grouped(notes))]
    n_new = sum(len(c) for c in b.values())
    lines = ["## 歌曲資料更新", "",
             f"來源 arcade-songs {old['updated']} → {new['updated']}；{len(new['songs'])} 首、{n_new} 個譜面"
             f"（原本 {len(old['songs'])} 首、{sum(len(c) for c in a.values())} 個）", ""]
    for title, items in parts:
        if items:
            lines += [f"### {title}（{len(items)}）"] + [f"- {i}" for i in sorted(items)[:LIMIT]]
            lines += [f"- …還有 {len(items) - LIMIT} 項"] if len(items) > LIMIT else []
            lines.append("")
    changed = {k: v for k, v in old.items() if k != "updated"} != {k: v for k, v in new.items() if k != "updated"}
    if other or (changed and not any(items for _, items in parts)):
        lines += [f"另外有譜師、版本、BPM、段位課題曲等其他資料變動（譜面 {other} 個）。", ""]
    return "\n".join(lines), changed


def main():
    raw = subprocess.run(["git", "show", "HEAD:data/songs.json"], cwd=paths.DATA, capture_output=True, check=True).stdout
    with open(SONGS, encoding="utf-8") as f:
        new = json.load(f)
    text, changed = summary(json.loads(raw), new)
    if not changed:
        with open(SONGS, "wb") as f:
            f.write(raw)
        text = "## 歌曲資料更新\n\n歌曲資料沒有變動，只補上封面。\n"
    with open(paths.SUMMARY, "w", encoding="utf-8") as f:
        f.write(text)
    print(text)


if __name__ == "__main__":
    main()
