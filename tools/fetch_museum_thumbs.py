#!/usr/bin/env python3
"""抓取故宫博物院官方页面的低清预览图并统一缩到最长边 960px。

只保留官方页面上的公开展示用预览，不下载高清原图。
非故宫来源的 12 件作品预览由 /tmp/rawthumbs 的已核对素材补入。
运行环境：需要网络；已生成素材可直接复用，无需重复运行。
"""
from pathlib import Path
import io, re, time, urllib.request, urllib.parse
from PIL import Image
import openpyxl

ROOT = Path(__file__).resolve().parent.parent
DST = ROOT / "assets" / "thumb"
RAW = Path("/tmp/rawthumbs")
DST.mkdir(parents=True, exist_ok=True)

# 已由公开来源核对好的 12 张低清预览（其余 38 件来自故宫官网）
EXTRAS = {
    1: "m01.png", 2: "m02.jpg", 9: "m09.jpg", 10: "m10.jpg",
    11: "m11.jpg", 12: "m12_huitu.jpg", 13: "m13.jpg", 14: "m14_huitu.jpg",
    17: "m17_huitu.jpg", 28: "m28.jpg", 29: "m29.jpg", 30: "m30.jpg",
}
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131 Safari/537.36"


def fetch(url: str, timeout: int = 30) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Referer": "https://www.dpm.org.cn/"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def save_preview(data: bytes, dst: Path) -> None:
    im = Image.open(io.BytesIO(data)).convert("RGB")
    if max(im.size) > 960:
        ratio = 960 / max(im.size)
        im = im.resize((round(im.width * ratio), round(im.height * ratio)), Image.Resampling.LANCZOS)
    im.save(dst, "JPEG", quality=82, optimize=True, progressive=True)


def main() -> None:
    wb = openpyxl.load_workbook(ROOT / "calligrapher" / "calligrapher_masterpieces.xlsx", data_only=True)
    ws = wb.active
    for idx, row in enumerate(ws.iter_rows(min_row=5, values_only=True), start=1):
        dst = DST / f"m{idx:02d}.jpg"
        if idx in EXTRAS:
            save_preview((RAW / EXTRAS[idx]).read_bytes(), dst)
            print(f"[{idx:02d}] local  {EXTRAS[idx]}")
            continue
        cell = ws.cell(row=idx + 4, column=9)
        page_url = cell.hyperlink.target if cell.hyperlink else None
        if not page_url:
            print(f"[{idx:02d}] NO URL {row[3]}")
            continue
        try:
            html = fetch(page_url).decode("utf-8", "ignore")
            # 故宫详情页主图位于 .detail1 .pic 的 data-img；有的路径在 tupianyingxiang 目录
            m = re.search(r'<div class="pic"[^>]*?data-img="([^"]+)"', html, re.S)
            if not m:
                m = re.search(r'<meta name="Image" content="([^"]+)"', html)
            imgs = []
            if m:
                u = m.group(1)
                if u.startswith('/'):
                    u = 'https://www.dpm.org.cn' + u
                elif not u.startswith('http'):
                    u = 'https://img.dpm.org.cn/Uploads/' + u
                imgs = [u]
            # 优先存到本地尺寸最大的候选
            best = None
            for u in list(dict.fromkeys(imgs))[:2]:
                try:
                    data = fetch(urllib.parse.quote(u, safe=':/?&=%#'))
                    im = Image.open(io.BytesIO(data)); im.verify()
                    im = Image.open(io.BytesIO(data))
                    if best is None or im.width * im.height > best[0]:
                        best = (im.width * im.height, u, data)
                except Exception:
                    pass
                time.sleep(0.15)
            if not best:
                print(f"[{idx:02d}] NO IMAGE {row[3]}")
                continue
            save_preview(best[2], dst)
            print(f"[{idx:02d}] dpm  {row[3]}  {best[1].split('/')[-1]}")
            time.sleep(0.25)
        except Exception as e:
            print(f"[{idx:02d}] ERROR {row[3]} {e}")


if __name__ == "__main__":
    main()
