#!/usr/bin/env python3
"""将课程提供的单字 PNG 转成透明、干净、字形完整的 600×600 单字。

与旧版最大的区别：
  1. 先沿用自适应开运算去界格，但默认用更温和的 7px 核（不足时退回 5px），
     只有 9px 不伤墨时才用 9px，避免再次洗掉细笔。
  2. 不按每个字的墨迹包围盒强行放大，而是按原稿的同一格心大小归一化；
     同一批原稿的「字号」就不会忽大忽小。
  3. 在 600×600 方形中按墨迹的视觉重心（alpha 加权）摆正，而不是只看 bbox；
     这样「三羊开泰」的“泰”不会因为右侧长笔而显得偏斜。
  4. 同一书家的字，按该组笔画中位宽度统一轻重；不改变书家的整体风貌。
"""
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "characters"
DST = ROOT / "assets" / "calli"
SIDE = 600          # 输出透明方形画布
EM = 520            # 原稿格心（源图整幅）归一化到 520px，全部同一字号
WEIGHT_MIN = 3
WEIGHT_MAX = 15
SHIFT_CAP = 30        # 视觉重心修正最多 30px，避免为极度偏旁的写法把字推到边缘


def choose_mask(src: Path):
    """返回去界面格、去杂物后的源分辨率蒙版，以及选用的核大小。"""
    bgr = cv2.imread(str(src), cv2.IMREAD_COLOR)
    if bgr is None:
        raise RuntimeError(f"无法读取 {src}")
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    h, w = gray.shape
    ring = np.concatenate([
        gray[:max(2, h // 30)].ravel(), gray[-max(2, h // 30):].ravel(),
        gray[:, :max(2, w // 30)].ravel(), gray[:, -max(2, w // 30):].ravel(),
    ])
    bg = float(np.median(ring))
    dark = bg < 118
    mask = ((gray > np.clip(bg + 24, 45, 200)) if dark else (gray < np.clip(bg - 36, 45, 210))).astype(np.uint8) * 255

    small = min(h, w) < 400
    # 只对楷书、隶书放宽“细小断笔”的回收；行书/篆书继续用原来的干净规则，
    # 避免把飞白和纸纹当成丢失笔画，造成行书噪点过多。
    relax_missing = src.parent.parent.name in ("kaishu", "lishu")
    imgarea = h * w

    def opened(kk):
        m = cv2.morphologyEx(mask, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (kk, kk)))
        return cv2.morphologyEx(m, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)))

    def filtered(mm):
        nn, ll, st, cc = cv2.connectedComponentsWithStats(mm, 8)
        ar = [int(st[i, 4]) for i in range(1, nn)]
        if not ar:
            return np.zeros_like(mm), 0
        mx = max(ar)
        # 每个连通域的平均墨阶：用来在第一轮去杂时区分“真笔痕”与纸面/界格残屑。
        mean_gray = np.bincount(ll.ravel(), weights=gray.ravel().astype(np.float64), minlength=nn) / np.maximum(1, st[:, 4].astype(np.float64))
        out = np.zeros_like(mm)
        for i in range(1, nn):
            x, y, ww, hh, area = st[i]
            cx, cy = cc[i]
            long_side = max(ww, hh)
            if area < max(24, int(imgarea * 0.00035)):
                continue
            if long_side > min(h, w) * 0.25 and area / long_side < 6:
                continue
            if small:
                border = x <= 2 or y <= 2 or x + ww >= w - 2 or y + hh >= h - 2
                if border and area < mx * 0.075:
                    continue
                if area < mx * 0.008:
                    if (not relax_missing) or area < mx * 0.002 or abs(float(mean_gray[i]) - bg) < 70:
                        continue
            else:
                if cx < w * 0.11 or cx > w * 0.89 or cy < h * 0.11 or cy > h * 0.89:
                    continue
                # 大字里以前用 amax*6% 一刀切，会吃掉“幸”的点、隶书“年/遂/顺”的
                # 断笔部分。现在：小连通域只有明显接近墨色（与底色反差≥70）才留；
                # 对比度低的界格屑、纸面斑点不留。面积下限放到 0.5%。
                if area < mx * 0.06:
                    if (not relax_missing) or area < mx * 0.005 or abs(float(mean_gray[i]) - bg) < 70:
                        continue
            out[ll == i] = 255
        return out, int(out.sum())

    # 优先保证墨迹完整：9px 若与 7px 相比掉墨超过 0.5%，就用 7px；
    # 7px 若与 5px 相比掉墨超过 2%，就用 5px。
    kept9, a9 = filtered(opened(9))
    kept7, a7 = filtered(opened(7))
    kept5, a5 = filtered(opened(5))
    if a7 and a9 < a7 * 0.995:
        if a5 and a7 < a5 * 0.98:
            kept, k = kept5, 5
        else:
            kept, k = kept7, 7
    else:
        kept, k = kept9, 9

    if kept.sum() == 0:
        # 极端兜底：保留最大连通域
        m_fallback = opened(k)
        nn, ll, st, cc = cv2.connectedComponentsWithStats(m_fallback, 8)
        if nn > 1:
            i = 1 + int(np.argmax(st[1:, 4]))
            kept[ll == i] = 255
    return kept, k, (h, w)


def to_frame(kept, src_hw):
    """把源框（即原稿格心）整幅缩到 EM；返回 600 方形、未做重心移动的 alpha。"""
    h, w = src_hw
    scale = EM / max(h, w)
    nw, nh = max(1, int(round(w * scale))), max(1, int(round(h * scale)))
    im = Image.fromarray(kept).resize((nw, nh), Image.Resampling.LANCZOS)
    sq = Image.new("L", (SIDE, SIDE), 0)
    sq.paste(im, ((SIDE - nw) // 2, (SIDE - nh) // 2))
    return sq


def optical_center(sq):
    """按 alpha 视觉重心水平居中；保留竖直的格心位置。"""
    arr = np.asarray(sq).astype(np.float32)
    ys, xs = np.where(arr > 28)
    if len(xs) == 0:
        return sq
    weight = arr[ys, xs]
    cx = float((weight * xs).sum() / weight.sum())
    shift = int(round(SIDE / 2 - cx))
    shift = max(-SHIFT_CAP, min(SHIFT_CAP, shift))
    x0, x1 = int(xs.min()), int(xs.max())
    shift = max(shift, -x0)
    shift = min(shift, SIDE - 1 - x1)
    if shift:
        sq = Image.fromarray(np.roll(np.asarray(sq), shift, axis=1))
    return sq


def stroke_width(sq):
    """中位笔画宽度（按 alpha>128 的距离变换估算，单位 px）。"""
    m = (np.asarray(sq) > 128).astype(np.uint8)
    if not m.any():
        return 0.0
    d = cv2.distanceTransform(m, cv2.DIST_L2, 5)
    vals = d[m > 0] * 2
    return float(np.median(vals))


def balance_weight(sq, target):
    """把笔画中位宽度调整到同一书家的目标；只做轻量腐蚀/膨胀，不改变字形。"""
    m = (np.asarray(sq) > 128).astype(np.uint8) * 255
    current = stroke_width(sq)
    if current <= 0:
        return sq
    if abs(current - target) < 0.8:
        return sq
    want_thinner = current > target
    best = (abs(current - target), 0, sq)
    last_good = sq
    for k in range(3, WEIGHT_MAX + 1, 2):
        kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))
        mm = cv2.erode(m, kernel) if want_thinner else cv2.dilate(m, kernel)
        cand = Image.fromarray(mm)
        # 腐蚀若导致主形明显碎裂/大量丢墨，就停止继续加力
        if want_thinner:
            nn0 = cv2.connectedComponentsWithStats(m, 8)[0]
            nn1 = cv2.connectedComponentsWithStats(mm, 8)[0]
            if nn1 > nn0 or mm.sum() < m.sum() * 0.55:
                break
        val = stroke_width(cand)
        diff = abs(val - target)
        if diff < best[0]:
            best = (diff, k, cand)
        if diff < 0.8:
            break
    chosen = best[2] if best[1] else sq
    if chosen is sq:
        return sq
    # 轻微软化边缘，保留原素材的墨迹质感而不是锯齿
    return Image.fromarray(np.asarray(chosen)).filter(ImageFilter.GaussianBlur(0.55))


def shrink_centered(sq, factor):
    """保持视觉重心不动，把某个字按比例缩一点；用于纠正特别宽、显得过大的简单字。"""
    n = max(1, int(round(SIDE * factor)))
    small = sq.resize((n, n), Image.Resampling.LANCZOS)
    out = Image.new("L", (SIDE, SIDE), 0)
    out.paste(small, ((SIDE - n) // 2, (SIDE - n) // 2))
    return out


def save_glyph(sq, dst: Path):
    alpha = np.asarray(sq)
    rgba = np.zeros((SIDE, SIDE, 4), np.uint8)
    rgba[:, :, :3] = (24, 29, 27)
    rgba[:, :, 3] = alpha
    dst.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(rgba, "RGBA").save(dst, optimize=True)


def main() -> None:
    files = sorted(SRC.rglob("*.png"))
    groups = {}
    for src in files:
        rel = src.relative_to(SRC)
        kept, k, hw = choose_mask(src)
        sq = optical_center(to_frame(kept, hw))
        groups.setdefault(rel.parts[0] + "/" + rel.parts[1], []).append((src, rel, sq, k))
    print(f"已处理 {len(files)} 个源字，分为 {len(groups)} 位书家组")

    for gi, (gkey, items) in enumerate(groups.items(), 1):
        widths = [stroke_width(sq) for _, _, sq, _ in items]
        target = max(12.0, float(np.median(widths)))
        print(f"  [{gi}/{len(groups)}] {gkey}: 笔画中位 {np.round(widths, 1).tolist()} → 目标 {target:.1f}")
        for src, rel, sq, k in items:
            balanced = balance_weight(sq, target)
            # 篆书「三」的原帖墨迹天然横向铺得比「羊/开/泰」宽 50%；
            # 保持它作为“三”的结构，但收紧到与同列其余字协调的视觉字号。
            if (rel.parts[0], rel.parts[1], rel.stem) == ("zhuanshu", "dengshiru", "三"):
                balanced = shrink_centered(balanced, 0.68)
            save_glyph(balanced, DST / rel)

    print(f"已生成 {len(files)} 个 600×600 透明单字，输出目录：{DST}")
    print("提示：请再运行 python3 tools/build_data.py 以同步 data-bundle.js 与 file-images.js。")


if __name__ == "__main__":
    main()
