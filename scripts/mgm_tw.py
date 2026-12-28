# -*- coding: utf-8 -*-
"""
補台灣機廳中文店名 → 併回 data/arcades.csv 的「中文名」欄
資料來源: Music Game Map (https://mgm.wind-chime.info) 網站地圖列出的每一間店 game-center/{id}，
          讀頁面裡附的結構化資料（__NUXT_DATA__）
對應方式: 用經緯度比對（兩邊都有座標），最近且在 THRESHOLD 公尺內視為同一間店。
          你的 SEGA 台灣資料需先跑過 coords_tw.py（有座標才能比對）。

需求: pip install requests
執行:
  python scripts/mgm_tw.py --scan       # 抓 MGM 所有店家（約 10 分鐘），存成 data/mgm_cache.csv，再比對併入
  python scripts/mgm_tw.py              # 若已有 data/mgm_cache.csv，直接用快取比對（不重抓）
  python scripts/mgm_tw.py --test 10    # 只抓前 10 間測試比對命中率，不寫回主檔
"""
import paths
import csv, datetime, re, sys, time, math, argparse, os, json
import requests
from tw_brands import brand, MANUAL

SITEMAP = "https://mgm.wind-chime.info/sitemap.xml"
MGM = "https://mgm.wind-chime.info/game-center/"
HEADERS = {"User-Agent": ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                         "(KHTML, like Gecko) Chrome/125.0 Safari/537.36")}
MAX_FAILS = 5              # 連續這麼多間抓不到就停（網站不穩或擋我們），下次接著抓
PARTIAL_HOURS = 48         # 抓到一半的進度保留多久
SLEEP = 3.0                # 網站有頻率限制（太快會回 429），一頁一頁慢慢抓
THRESHOLD_M = 60           # 兩點在此公尺內才視為同一間店（寧嚴勿寬，避免誤配）
BRAND_THRESHOLD_M = 500    # 兩邊品牌對得上時放寬到這個距離（SEGA 台灣座標常偏幾百公尺）
# 品牌表在 tw_brands.py：同品牌才放寬距離；兩邊都認得出品牌卻不同 → 不配對


def haversine_m(a, b):
    R = 6371000.0
    r = math.radians
    dLa, dLo = r(b[0] - a[0]), r(b[1] - a[1])
    s = math.sin(dLa/2)**2 + math.cos(r(a[0]))*math.cos(r(b[0]))*math.sin(dLo/2)**2
    return 2 * R * math.asin(math.sqrt(s))


def fetch(session, url, retries=2):
    """回傳網頁內容；404 回空字串；一直連不上或被限速回 None。"""
    for i in range(retries):
        wait = 20 * (i + 1)
        try:
            r = session.get(url, headers=HEADERS, timeout=30)
            r.encoding = "utf-8"
            if r.status_code == 200:
                return r.text
            if r.status_code == 404:
                return ""
            if r.headers.get("Retry-After", "").isdigit():
                wait = min(int(r.headers["Retry-After"]) + 1, 120)
        except requests.RequestException:
            pass
        if i < retries - 1:
            time.sleep(wait)
    return None


def nuxt_data(html):
    """Nuxt 頁面附的資料是一個大陣列，物件裡的數字是指到陣列其他位置的編號；還原成一般的 dict / list。"""
    m = re.search(r'<script[^>]*id="__NUXT_DATA__"[^>]*>(.*?)</script>', html, re.S)
    if not m:
        return {}
    arr = json.loads(m.group(1))

    def get(i):
        if i < 0:   # 負數代表 undefined 之類的特殊值
            return None
        v = arr[i]
        if isinstance(v, dict):
            return {k: get(x) for k, x in v.items()}
        if isinstance(v, list):
            if v and isinstance(v[0], str):   # ["Date", "2026-…"]、["Reactive", 編號]
                return v[1] if v[0] == "Date" else get(v[1]) if len(v) == 2 and isinstance(v[1], int) else None
            return [get(x) for x in v]
        return v
    return get(0) or {}


def parse_mgm(html, gid):
    """回傳一間店的 dict（欄位同 mgm_cache.csv）；頁面裡沒有這間店的資料回 None。"""
    q = nuxt_data(html).get("pinia_colada") or {}
    first = lambda *key: (q.get(json.dumps(key, separators=(",", ":"))) or [None])[0]
    shop, arcades, versions = first("game-centers", gid), first("game-centers", gid, "arcades"), first("arcades")
    if not shop or shop.get("latitude") is None or arcades is None or not versions:
        return None
    ver = {v["id"]: v for v in versions}
    machines = []
    for a in arcades:
        v = ver.get(a["arcadeVersionId"])
        if not v or not a["count"]:   # 台數 0：以前有、現在撤掉了
            continue
        note = re.sub(r"<br\s*/?>", " ", a.get("note") or "").strip()
        machines.append({"g": v["arcade"]["name"], "v": v["name"], "n": a["count"], "coin": a.get("payment") or "",
                         "q": a.get("queue") or "", "note": note[:120], "upd": tw_date(a.get("updatedAt"))})
    return {"id": gid, "name": shop["name"].strip(), "lat": shop["latitude"], "lng": shop["longitude"],
            "mai": any(m["g"].lower().startswith("maimai") for m in machines),
            "hours": norm_hours((shop.get("openHours") or {}).get("legacyValue") or ""), "machines": machines}


def tw_date(iso):
    """「2025-07-18T19:57:18.000Z」→ 台灣日期「2025-07-19」"""
    if not iso:
        return ""
    return (datetime.datetime.fromisoformat(iso[:19]) + datetime.timedelta(hours=8)).date().isoformat()


def norm_hours(t):
    """MGM 的「10：00～22：00」→ 與官方資料同格式「10:00〜22:00」；全天 → 24時間。"""
    t = re.sub(r"\s+", "", t).replace("：", ":").replace("~", "〜").replace("～", "〜").replace("-", "〜")
    if re.fullmatch(r"0?0:00〜24:00|24(小時|時間|h|hrs?)", t, re.I):
        return "24時間"
    return t if re.search(r"\d", t) else ""      # 「未知」之類的不算


def load_partial():
    if not os.path.exists(paths.MGM_PARTIAL):
        return {}
    since = time.time() - PARTIAL_HOURS * 3600
    return {k: v for k, v in json.load(open(paths.MGM_PARTIAL, encoding="utf-8")).items() if v["at"] > since}


def scan(session, limit=0):
    """抓網站地圖列出的每一間店。回傳 (店家清單, 沒抓到的 id)；中途停下來時第二個是 None。"""
    ids = sorted({int(x) for x in re.findall(r"/game-center/(\d+)", fetch(session, SITEMAP) or "")})
    done = {} if limit else load_partial()
    if done:
        print(f"  接著上次的進度：已有 {len(done)} 間")
    rows, failed, streak = [], [], 0
    for i, gid in enumerate(ids[:limit] if limit else ids, 1):
        if str(gid) in done:
            rows.append(done[str(gid)]["row"])
            continue
        time.sleep(SLEEP)
        html = fetch(session, MGM + str(gid))
        rec = parse_mgm(html, gid) if html else None
        if rec:
            rows.append(rec); streak = 0
            done[str(gid)] = {"at": time.time(), "row": rec}
            if not limit:
                json.dump(done, open(paths.MGM_PARTIAL, "w", encoding="utf-8"), ensure_ascii=False)
        elif html != "":   # 404 是真的沒有這間店；其他是連不上或頁面格式變了
            failed.append(gid); streak += 1
            if streak >= MAX_FAILS:
                print(f"  連續 {streak} 間抓不到，先停在 {i}/{len(ids)}（已收 {len(rows)} 間）")
                return rows, None
        if i % 20 == 0:
            print(f"  掃描 {i}/{len(ids)} … 已收 {len(rows)} 間", flush=True)
    return rows, failed


def load_cache():
    if not os.path.exists(paths.MGM_CACHE):
        return []
    with open(paths.MGM_CACHE, encoding="utf-8-sig") as f:
        r = csv.DictReader(f)
        return [{"id": x.get("id", ""), "name": x["name"], "lat": float(x["lat"]), "lng": float(x["lng"]),
                 "mai": x.get("mai", "True") == "True", "hours": norm_hours(x.get("hours", "")),
                 "machines": json.loads(x.get("machines") or "[]")} for x in r]


def save_cache(rows):
    with open(paths.MGM_CACHE, "w", newline="", encoding="utf-8-sig") as f:
        w = csv.writer(f); w.writerow(["id", "name", "lat", "lng", "mai", "hours", "machines"])
        for r in rows:
            w.writerow([r["id"], r["name"], r["lat"], r["lng"], r["mai"], r["hours"],
                        json.dumps(r["machines"], ensure_ascii=False, separators=(",", ":"))])


def refresh_cache(session):
    """重新掃描 MGM 並更新快取；掃到的店數不到舊快取一半時視為失敗（例如 GitHub Actions 的 IP
    被 MGM 擋掉，或網站又改版），保留舊快取，避免把中文名／機台資訊整批清空。回傳實際採用的資料。"""
    old = load_cache()
    rows, failed = scan(session)
    if failed is None:
        print("！MGM 沒抓完 → 這次先用舊快取，晚點再跑一次會接著抓")
        return old
    if old and len(rows) < len(old) * 0.5:
        print(f"！MGM 只掃到 {len(rows)} 間（快取有 {len(old)} 間），可能連線被擋或網站改版 → 保留舊快取")
        return old
    if failed:   # 少數幾間沒抓到：沿用舊的
        keep = [r for r in old if int(r["id"] or 0) in failed]
        print(f"  {len(failed)} 間沒抓到，其中 {len(keep)} 間沿用舊快取：{failed}")
        rows = sorted(rows + keep, key=lambda r: int(r["id"]))
    save_cache(rows)
    if os.path.exists(paths.MGM_PARTIAL):
        os.remove(paths.MGM_PARTIAL)
    print(f"MGM 掃描完成 {len(rows)} 間 → data/mgm_cache.csv")
    return rows


def merge_names(mgm_rows, test=False):
    if not os.path.exists(paths.ARCADES):
        print("找不到 data/arcades.csv"); return
    with open(paths.ARCADES, encoding="utf-8-sig") as f:
        rows = list(csv.reader(f))
    head = [h.lstrip("\ufeff").strip() for h in rows[0]]
    for c in ("中文名", "營業時間來源", "機台", "mgm_id"):
        if c not in head:
            head.append(c)
    iName, iP = head.index("名稱"), head.index("都道府縣")
    iZh = head.index("中文名")
    iH = head.index("營業時間")
    iHs = head.index("營業時間來源")
    iM, iMid = head.index("機台"), head.index("mgm_id")
    iLat = head.index("緯度") if "緯度" in head else -1
    iLng = head.index("經度") if "經度" in head else -1
    if iLat < 0:
        print("主檔沒有緯度/經度欄，請先跑 coords_tw.py"); return

    # 優先用有 maimai 的 MGM 點比對；同品牌的店就算 MGM 沒登記 maimai 也接受（MGM 的機台資訊常落後）
    pts = mgm_rows

    # 收集所有台灣店（有座標者）
    tw_idx = []
    for ri, row in enumerate(rows[1:], start=1):
        row = row + [""] * (len(head) - len(row))
        rows[ri] = row
        if row[iP].strip() == "台灣" and row[iLat].strip():
            try:
                tw_idx.append((ri, float(row[iLat]), float(row[iLng])))
            except ValueError:
                pass

    # 算出所有 (距離, sega列, mgm點) 夠近的候選，按距離排序，做一對一貪婪配對
    # 品牌相同者優先、其次距離近者；英文名認得出品牌時只配同品牌
    cand = []
    for ri, la, lo in tw_idx:
        bs = brand(rows[ri][iName])
        rows[ri][iZh] = rows[ri][iM] = rows[ri][iMid] = ""   # 重算，不留上一輪的結果
        if {"zh", "mgm"} & MANUAL.get(rows[ri][iName], {}).keys():   # 人工指定過的不自動配
            continue
        for mj, r in enumerate(pts):
            d = haversine_m((la, lo), (r["lat"], r["lng"]))
            bm = brand(r["name"], zh=True)
            same = bs is not None and bs == bm
            if bs is not None and not same:   # 認得出品牌就一定要同品牌
                continue
            if not r["mai"] and not same:
                continue
            if d <= THRESHOLD_M or (same and d <= BRAND_THRESHOLD_M):
                cand.append((0 if same else 1, 0 if r["mai"] else 1, d, ri, mj))
    cand.sort(key=lambda x: x[:3])
    cand = [(d, ri, mj) for _, _, d, ri, mj in cand]
    used_sega, used_mgm, assign = set(), set(), {}
    by_id = {str(r["id"]): j for j, r in enumerate(pts)}
    for ri, _, _ in tw_idx:   # 人工指定的先配
        mj = by_id.get(MANUAL.get(rows[ri][iName], {}).get("mgm"))
        if mj is not None:
            used_sega.add(ri); used_mgm.add(mj); assign[ri] = (pts[mj], 0)
    for d, ri, mj in cand:
        if ri in used_sega or mj in used_mgm:
            continue
        used_sega.add(ri); used_mgm.add(mj); assign[ri] = (pts[mj], d)

    hit = hours_hit = 0; samples = []
    for ri, (m, d) in assign.items():
        zh = m["name"]
        rows[ri][iZh] = zh; hit += 1
        rows[ri][iM] = json.dumps(m.get("machines", []), ensure_ascii=False, separators=(",", ":"))
        rows[ri][iMid] = str(m.get("id", ""))
        # 營業時間優先序 Google > MGM > SEGA：SEGA 國際版常填「24hrs」「00:00〜22:30」之類的預設值
        if m.get("hours") and rows[ri][iHs] != "Google":   # Google 的時間優先
            rows[ri][iH], rows[ri][iHs] = m["hours"], "MGM"; hours_hit += 1
        if len(samples) < 15:
            samples.append((rows[ri][iName], zh, round(d)))
    for ri, _, _ in tw_idx:
        zh = MANUAL.get(rows[ri][iName], {}).get("zh")
        if zh and ri not in assign:
            rows[ri][iZh] = zh; hit += 1
    out = rows[1:]

    tw_total = len(tw_idx)
    print(f"\n有座標的台灣店 {tw_total} 間，成功對到中文名 {hit} 間（門檻 {THRESHOLD_M}m、同品牌 {BRAND_THRESHOLD_M}m，一對一配對）；營業時間採用 MGM {hours_hit} 間")
    print("樣本（英文名 → 中文名 · 距離m）：")
    for a, b, dd in samples:
        print(f"  {a}  →  {b}  ({dd}m)")

    if test:
        print("\n(--test 模式，未寫回主檔)"); return
    with open(paths.ARCADES, "w", newline="", encoding="utf-8-sig") as f:
        w = csv.writer(f); w.writerow(head); w.writerows(out)
    print(f"\n已寫回 data/arcades.csv（新增「中文名」欄，{hit} 間有值）")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--scan", action="store_true", help="重抓 MGM 所有店家並更新快取")
    ap.add_argument("--test", type=int, default=0, help="只抓前 N 間測比對，不寫回")
    args = ap.parse_args()
    s = requests.Session()

    if args.test:
        rows, _ = scan(s, args.test)
        print(f"抓到 {len(rows)} 間 MGM 店")
        merge_names(rows, test=True); return

    if args.scan:
        rows = refresh_cache(s)
    else:
        rows = load_cache()
        if not rows:
            print("沒有 data/mgm_cache.csv，請先用 --scan 抓一次"); return
        print(f"使用快取 data/mgm_cache.csv（{len(rows)} 間）")
    merge_names(rows)


if __name__ == "__main__":
    main()
