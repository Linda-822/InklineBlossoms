#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""从课程原始表格生成站点所需的四份 JSON。

运行： python3 tools/build_data.py
输入： Brush pen/BP_character.xlsx, calligrapher/*.xlsx|*.csv,
      New year words/nyw_meaning.xlsx, characters/ 目录
输出： data/brush_config.json, data/citation_nodes.json,
      data/citation_edges.json, data/calli_char_lib.json
"""
from pathlib import Path
import base64, csv, io, json, re, unicodedata
from collections import Counter
import openpyxl

from translations import (DYNASTY_EN, GROUP_META, SCRIPT_EN, SOURCE_EN,
                          STYLE_SUMMARY_ZH, STYLE_SUMMARY_EN, BIO_EN,
                          TITLE_EN, NOTE_EN, EXTRA_THUMB_CREDIT, RUBBING_IDS)

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
DATA.mkdir(exist_ok=True)

NODE_NAME_EN = {
    1: "Zhong Yao", 2: "Wang Xizhi", 3: "Wang Xianzhi", 4: "Ouyang Xun",
    5: "Chu Suiliang", 6: "Zhang Xu", 7: "Huaisu", 8: "Yan Zhenqing",
    9: "Liu Gongquan", 10: "Yang Ningshi", 11: "Su Shi", 12: "Huang Tingjian",
    13: "Mi Fu", 14: "Cai Xiang", 15: "Zhao Ji", 16: "Zhao Mengfu",
    17: "Xianyu Shu", 18: "Kangli Naonao", 19: "Wen Zhengming", 20: "Zhu Yunming",
    21: "Dong Qichang", 22: "Fu Shan", 23: "Deng Shiru", 24: "He Shaoji",
    25: "Zhao Zhiqian",
}

BRUSH_EN = {
    "langhao": {
        "nameEn": "Wolfhair", "titleEn": "The Decisive Captain",
        "scriptsEn": "Running · Cursive",
        "scriptListEn": ["Running script", "Cursive script"],
        "personalityEn": "Decisive, competitive and quick to act; brief of speech and never one to drag his feet.",
        "flawEn": "A little impatient, and easily put out by a single stray stroke.",
        "catchphraseEn": "No dawdling — let the ink fall!",
        "cheerZh": "干脆利落，漂亮！", "cheerEn": "Clean and decisive—beautifully done!",
        "dailyEn": "At home in running and cursive scripts, he shouts the rallying cry and keeps the whole team moving.",
        "color": "#8E2943", "tint": "#F2E5E9",
    },
    "zihao": {
        "nameEn": "Purplehair", "titleEn": "The Cool Prodigy",
        "scriptsEn": "Regular",
        "scriptListEn": ["Regular script"],
        "personalityEn": "Quiet, sharp and perfectionist; he looks distant, yet is deeply attentive within.",
        "flawEn": "Proud and stubborn: when praised he pretends not to care, then secretly glows for ages.",
        "catchphraseEn": "Hmm… not quite there yet.",
        "cheerZh": "嗯……这一步，很稳。", "cheerEn": "Hmm… a steady hand indeed.",
        "dailyEn": "Fond of small regular script and delicate strokes; he quietly fixes crooked lines for the others.",
        "color": "#3E3F3F", "tint": "#EBE9E5",
    },
    "yanghao": {
        "nameEn": "Sheephair", "titleEn": "The Gentle Healer",
        "scriptsEn": "Clerical",
        "scriptListEn": ["Clerical script"],
        "personalityEn": "Gentle, unhurried and deeply empathetic; the first to look after the other little spirits.",
        "flawEn": "Slow to warm up and prone to second-guessing; when conflict arises, he wants to hide first.",
        "catchphraseEn": "Take your time. That's lovely too.",
        "cheerZh": "慢慢来，也做得很美呀。", "cheerEn": "Slow and sure—a lovely finish.",
        "dailyEn": "Loves plump, rounded characters; he makes warm ink, sorts the paper and comforts the downcast.",
        "color": "#7A5961", "tint": "#F1E7E9",
    },
    "jianhao": {
        "nameEn": "Mixedhair", "titleEn": "The Harmonious Diplomat",
        "scriptsEn": "Seal",
        "scriptListEn": ["Seal script"],
        "personalityEn": "Cheerful, flexible and adaptable; the social connector of the whole team.",
        "flawEn": "Can't choose: he wants to try everything, and sometimes spins in circles trying to do it all.",
        "catchphraseEn": "Firm and yielding, both in one — get it?",
        "cheerZh": "刚柔相济，恰到好处！", "cheerEn": "Firm and yielding—just right!",
        "dailyEn": "Takes on every script; he smooths Wolfhair's haste and Sheephair's slow tempo.",
        "color": "#5B4A4C", "tint": "#ECE5E2",
    },
}
BRUSH_SCRIPT_ZH = {
    "langhao": ("行书 · 草书", ["行书", "草书"]),
    "zihao": ("楷书", ["楷书"]),
    "yanghao": ("隶书", ["隶书"]),
    "jianhao": ("篆书", ["篆书"]),
}
BRUSH_ORDER = [
    ("狼毫", "langhao"), ("紫毫", "zihao"), ("羊毫", "yanghao"), ("兼毫", "jianhao"),
]

KEYWORD_IDS = ["sanyang-kaitai", "xiqi-yangyang", "ruiyang-nafu",
               "yangfan-zhiyuan", "yangyang-shunsui", "xingfu-yangyi"]
KEYWORD_PINYIN = ["sān yáng kāi tài", "xǐ qì yáng yáng", "ruì yáng nà fú",
                  "yáng fān zhì yuǎn", "yáng yáng shùn suì", "xìng fú yáng yì"]
KEYWORD_GLOSS_EN = ["Three Yang Lines Bring Spring", "Joy Fills the Air", "Auspicious Sun Brings Blessings",
                    "Set Sail for Distant Shores", "All Goes Well, Abundantly", "Happiness Overflowing"]
YANG_CHARS = ("阳", "洋", "扬")

# 6 张 9:19 壁纸的文字位置（画布 1080 × 2280）。可在此调整版式。
BACKGROUNDS = [
    {"id": "bg1", "file": "assets/img/paper-1.jpg", "nameZh": "岁纸 · 双羊迎春", "nameEn": "Ground I · Sheep at the Gate", "textTop": 590, "cell": 255, "centerX": 540, "ink": "#2A1C16"},
    {"id": "bg2", "file": "assets/img/paper-2.jpg", "nameZh": "岁纸 · 月下吉羊", "nameEn": "Ground II · Sheep under the Moon", "textTop": 280, "cell": 255, "centerX": 540, "ink": "#FFF0D2"},
    {"id": "bg3", "file": "assets/img/paper-3.jpg", "nameZh": "岁纸 · 如意拱春", "nameEn": "Ground III · An Arch of Blessings", "textTop": 480, "cell": 255, "centerX": 540, "ink": "#321E16"},
    {"id": "bg4", "file": "assets/img/paper-4.jpg", "nameZh": "岁纸 · 灯火纳福", "nameEn": "Ground IV · Lanterns and Blessings", "textTop": 250, "cell": 255, "centerX": 540, "ink": "#FFF0D2"},
    {"id": "bg5", "file": "assets/img/paper-5.jpg", "nameZh": "岁纸 · 瑞羊送福", "nameEn": "Ground V · The Auspicious Sheep Brings Fortune", "textTop": 250, "cell": 255, "centerX": 540, "ink": "#FFF0D2"},
    {"id": "bg6", "file": "assets/img/paper-6.jpg", "nameZh": "岁纸 · 花灯照岁", "nameEn": "Ground VI · Lanterns Light the Year", "textTop": 340, "cell": 255, "centerX": 540, "ink": "#302019"},
]


def read_table(path):
    wb = openpyxl.load_workbook(path, data_only=True)
    return list(wb.active.iter_rows(values_only=True))


def build_brush():
    rows = read_table(ROOT / "Brush pen" / "BP_character.xlsx")
    header = [str(c).strip() if c else "" for c in rows[0]]
    by_name = {str(r[0]).strip(): r for r in rows[1:] if r and r[0]}
    brushes = []
    for zh_name, bid in BRUSH_ORDER:
        r = by_name[zh_name]
        en = BRUSH_EN[bid]
        script_zh, script_list_zh = BRUSH_SCRIPT_ZH[bid]
        brushes.append({
            "id": bid, "nameZh": zh_name, "nameEn": en["nameEn"],
            "titleZh": str(r[1]), "titleEn": en["titleEn"],
            "scriptsZh": script_zh, "scriptsEn": en["scriptsEn"],
            "scriptListZh": script_list_zh, "scriptListEn": en["scriptListEn"],
            "personalityZh": str(r[2]), "personalityEn": en["personalityEn"],
            "flawZh": str(r[3]), "flawEn": en["flawEn"],
            "catchphraseZh": str(r[4]), "catchphraseEn": en["catchphraseEn"],
            "cheerZh": en["cheerZh"], "cheerEn": en["cheerEn"],
            "dailyZh": str(r[5]), "dailyEn": en["dailyEn"],
            "image": f"assets/img/brush-{bid}.jpg",
            "color": en["color"], "tint": en["tint"],
        })
    obj = {
        "meta": {
            "titleZh": "拟人毛笔讲解员", "titleEn": "Personified Brush Guides",
            "noteZh": "毛笔只代表书体笔性，不关联特定书法家。",
            "noteEn": "Each brush embodies a script's temperament; it is not tied to any particular calligrapher.",
            "defaultBrush": "langhao",
        },
        "brushes": brushes,
    }
    (DATA / "brush_config.json").write_text(json.dumps(obj, ensure_ascii=False, indent=2), encoding="utf-8")
    return obj


def build_nodes_edges():
    raw_nodes = list(csv.DictReader(open(ROOT / "calligrapher" / "calligrapher_nodes.csv", encoding="utf-8-sig")))
    raw_edges = list(csv.DictReader(open(ROOT / "calligrapher" / "calligrapher_edges.csv", encoding="utf-8-sig")))
    intro_rows = read_table(ROOT / "calligrapher" / "calligrapher_intro.xlsx")
    intro = {}
    for r in intro_rows[2:]:
        if r and r[1]:
            intro[int(r[0])] = r
    # 代表作按 xlsx 行序；超链接位于第 9 列（I 列）
    wb = openpyxl.load_workbook(ROOT / "calligrapher" / "calligrapher_masterpieces.xlsx", data_only=True)
    ws = wb.active
    works = []
    for idx in range(1, 51):
        row = list(ws.iter_rows(min_row=idx + 4, max_row=idx + 4, values_only=True))[0]
        cell = ws.cell(row=idx + 4, column=9)
        source = str(row[6] or "")
        inst = str(row[7] or "")
        note = str(row[5] or "")
        is_rubbing = idx in RUBBING_IDS
        if idx in EXTRA_THUMB_CREDIT:
            credit_zh, credit_en = EXTRA_THUMB_CREDIT[idx]
        else:
            credit_zh = "故宫博物院官网公开展示图（低清）"
            credit_en = "Public preview image from The Palace Museum website (low resolution)"
        works.append({
            "id": f"m{idx:02d}", "index": idx, "calligrapherId": int(row[0]),
            "titleZh": str(row[3] or ""), "titleEn": TITLE_EN[idx - 1],
            "scriptZh": str(row[4] or ""), "scriptEn": SCRIPT_EN.get(str(row[4] or ""), str(row[4] or "")),
            "noteZh": note, "noteEn": NOTE_EN[idx - 1],
            "linkSourceZh": source, "linkSourceEn": SOURCE_EN.get(source, source),
            "institutionZh": inst, "institutionEn": SOURCE_EN.get(inst, inst),
            "url": cell.hyperlink.target if cell.hyperlink else "",
            "thumb": f"assets/thumb/m{idx:02d}.jpg",
            "isRubbing": is_rubbing, "access": "zoom" if is_rubbing else "external",
            "imageCreditZh": credit_zh, "imageCreditEn": credit_en,
        })
    by_artist = {}
    for w in works:
        by_artist.setdefault(w["calligrapherId"], []).append(w)

    nodes = []
    for rn in raw_nodes:
        i = int(rn["Id"])
        ir = intro[i]
        intro_text = str(ir[4]).replace("\u00a0", " ")
        m = re.match(r"\s*(\d{3,4})[—\-–](\d{3,4})", intro_text)
        life = f"{m.group(1)}–{m.group(2)}" if m else ""
        # 生卒年已在页首单独呈现，简介正文去掉重复的年份前缀
        intro_body = re.sub(r"^\s*\d{3,4}[—\-–]\d{3,4}\s*年?[，,]?\s*", "", intro_text, count=1)
        dyn_zh = str(rn["朝代"])
        dyn_en, dyn_short = DYNASTY_EN[dyn_zh]
        group_zh = str(rn["group"])
        gm = GROUP_META[group_zh]
        pinyin = str(rn["拼音"])
        portraits = sorted((ROOT / "assets" / "portrait").glob(pinyin + ".*"))
        portrait = "assets/portrait/" + portraits[0].name if portraits else ""
        degree = int(rn["degree"])
        nodes.append({
            "id": i, "nameZh": str(rn["Label"]), "nameEn": NODE_NAME_EN[i],
            "pinyin": pinyin, "dynastyZh": dyn_zh, "dynastyEn": dyn_en, "dynastyShortEn": dyn_short,
            "life": life, "groupKey": gm["key"], "groupZh": group_zh, "groupEn": gm["en"],
            "groupColor": gm["color"], "degree": degree, "degreeCentrality": round(degree / 24, 4),
            "styleZh": STYLE_SUMMARY_ZH[i], "styleEn": STYLE_SUMMARY_EN[i],
            "bioZh": intro_body, "bioEn": BIO_EN[i],
            "portrait": portrait,
            "portraitCreditZh": "课程资料所提供公版书家画像（非 AI 生成）",
            "portraitCreditEn": "Public-domain calligrapher portrait supplied with the course materials (not AI-generated)",
            "works": by_artist.get(i, []),
        })
    nodes.sort(key=lambda n: n["id"])

    edges = []
    for e in raw_edges:
        edges.append({
            "source": int(e["Source"]), "target": int(e["Target"]),
            "sourceLabel": e["SourceLabel"], "targetLabel": e["TargetLabel"],
            "aToB": int(e["a_to_b"]), "bToA": int(e["b_to_a"]),
            "total": int(e["total"]), "weight": int(e["Weight"]),
        })
    edges.sort(key=lambda e: (-e["total"], e["source"], e["target"]))

    # 以“数据自带的七个时代—交游群体”为分区，计算加权模块度 Q。
    # Q = Σ_c [ L_c / m − (K_c / 2m)² ]
    m_total = sum(e["weight"] for e in edges)
    k_weight = Counter()
    for e in edges:
        k_weight[e["source"]] += e["weight"]
        k_weight[e["target"]] += e["weight"]
    node_by_id = {n["id"]: n for n in nodes}
    intra = Counter()
    for e in edges:
        s, t = node_by_id[e["source"]], node_by_id[e["target"]]
        if s["groupKey"] == t["groupKey"]:
            intra[s["groupKey"]] += e["weight"]
    modularity = 0.0
    for gk in [g["key"] for g in GROUP_META.values()]:
        ksum = sum(k_weight[n["id"]] for n in nodes if n["groupKey"] == gk)
        modularity += intra[gk] / m_total - (ksum / (2 * m_total)) ** 2

    groups = []
    for group_zh, gm in GROUP_META.items():
        members = [n for n in nodes if n["groupZh"] == group_zh]
        groups.append({"key": gm["key"], "nameZh": group_zh, "nameEn": gm["en"],
                       "color": gm["color"], "count": len(members),
                       "nodeIds": [n["id"] for n in members]})

    node_doc = {
        "meta": {
            "projectZh": "墨脉梅痕", "projectEn": "Inkline Blossoms",
            "nodeCount": len(nodes), "edgeCount": len(edges),
            "isolatedCount": sum(1 for n in nodes if n["degree"] == 0),
            "totalMentions": sum(e["total"] for e in edges),
            "weightedDegreeTotal": sum(k_weight.values()),
            "weightedModularity": round(modularity, 4),
            "weightBins": {str(w): sum(1 for e in edges if e["weight"] == w) for w in (1, 2, 3)},
            "degreeMean": round(sum(n["degree"] for n in nodes) / len(nodes), 2),
            "degreeMax": max(n["degree"] for n in nodes),
            "degreeMaxNodeId": max(nodes, key=lambda n: n["degree"])["id"],
            "groupCount": len(groups),
            "noteZh": "节点大小按度中心性（degree / (N−1)）缩放；连线粗细映射述及权重。",
            "noteEn": "Petal size encodes degree centrality (degree / (N−1)); edge thickness maps citation weight.",
        },
        "groups": groups,
        "nodes": nodes,
    }
    edge_doc = {
        "meta": {
            "descriptionZh": "同一对书家的双向述及合并为一条无向边；aToB / bToA 为两个方向的述及次数，total 为合计，weight 为 1–3 档权重。",
            "descriptionEn": "Each pair is one undirected edge. aToB and bToA count mentions in each direction; total is their sum and weight is banded from 1 to 3.",
            "weightRuleZh": "按数据集：1 档 1–9 次，2 档 10–37 次，3 档 50 次以上。原表没有 total 落在 38–49 的边。",
            "weightRuleEn": "As in the dataset: weight 1 covers 1–9 mentions; weight 2 covers 10–37; weight 3 covers 50 and above. No source edge falls between 38 and 49.",
            "bidirectionalEdges": sum(1 for e in edges if e["aToB"] > 0 and e["bToA"] > 0),
        },
        "edges": edges,
    }
    (DATA / "citation_nodes.json").write_text(json.dumps(node_doc, ensure_ascii=False, indent=2), encoding="utf-8")
    (DATA / "citation_edges.json").write_text(json.dumps(edge_doc, ensure_ascii=False, indent=2), encoding="utf-8")
    return node_doc, edge_doc


def build_calli(nodes_doc):
    nodes = nodes_doc["nodes"]
    by_pinyin = {n["pinyin"]: n for n in nodes}
    styles_meta = [("kaishu", "楷书", "Regular Script"), ("lishu", "隶书", "Clerical Script"),
                   ("xingshu", "行书", "Running Script"), ("zhuanshu", "篆书", "Seal Script")]
    styles = []
    total_chars = 0
    for sid, szh, sen in styles_meta:
        artists = []
        folder = ROOT / "characters" / sid
        for adir in folder.iterdir():
            if not adir.is_dir() or adir.name.startswith("."):
                continue
            node = by_pinyin.get(adir.name)
            if not node:
                continue
            chars = {}
            for png in sorted(adir.glob("*.png")):
                rel = f"assets/calli/{sid}/{adir.name}/{png.name}"
                chars[png.stem] = rel
                if not (ROOT / rel).exists():
                    print("WARN missing transparent asset", rel)
            if not chars:
                continue
            total_chars += len(chars)
            artists.append({
                "id": adir.name, "nodeId": node["id"], "nameZh": node["nameZh"], "nameEn": node["nameEn"],
                "dynastyZh": node["dynastyZh"], "dynastyEn": node["dynastyEn"],
                "portrait": node["portrait"], "characters": chars,
            })
        artists.sort(key=lambda a: a["nodeId"])
        styles.append({"id": sid, "nameZh": szh, "nameEn": sen, "artists": artists})
    # 以各书体中具有单字素材的书家数量统计，不渲染任何没有素材的书家
    artist_count = sum(len(st["artists"]) for st in styles)

    # 读取羊年关键词；按规则把所有读 yáng 的字（阳 / 洋 / 扬）改为“羊”
    kw_rows = read_table(ROOT / "New year words" / "nyw_meaning.xlsx")
    keywords = []
    for i, r in enumerate(kw_rows[1:]):
        if not r or not r[0]:
            continue
        original = str(r[0])
        display = original
        replaced = []
        for ch in YANG_CHARS:
            if ch in display:
                replaced.append(f"{ch} → 羊")
                display = display.replace(ch, "羊")
        keywords.append({
            "id": KEYWORD_IDS[i], "text": display, "original": original,
            "pinyin": KEYWORD_PINYIN[i], "glossEn": KEYWORD_GLOSS_EN[i], "meaningZh": str(r[1]), "meaningEn": str(r[2]),
            "replacedZh": "、".join(replaced),
            "replacedEn": "All yáng syllables are written with the character 羊.",
            "chars": list(display),
        })
    # 给「辨迹识家」看的单字阅读注音/释义：降低不识字者的门槛，但不泄露作者；
    # 英文界面只用于解释“这是什么字”，判断仍靠笔意。
    character_readings = {
        "三": {"pinyin": "sān", "glossZh": "三", "glossEn": "three"},
        "喜": {"pinyin": "xǐ", "glossZh": "喜悦", "glossEn": "joy"},
        "帆": {"pinyin": "fān", "glossZh": "船帆", "glossEn": "sail"},
        "年": {"pinyin": "nián", "glossZh": "年岁", "glossEn": "year"},
        "幸": {"pinyin": "xìng", "glossZh": "幸运", "glossEn": "good fortune"},
        "开": {"pinyin": "kāi", "glossZh": "开启", "glossEn": "open; begin"},
        "气": {"pinyin": "qì", "glossZh": "气韵", "glossEn": "breath; spirit"},
        "泰": {"pinyin": "tài", "glossZh": "安泰", "glossEn": "peace; grandeur"},
        "溢": {"pinyin": "yì", "glossZh": "充盈", "glossEn": "overflow"},
        "瑞": {"pinyin": "ruì", "glossZh": "祥瑞", "glossEn": "auspicious"},
        "福": {"pinyin": "fú", "glossZh": "福气", "glossEn": "blessing"},
        "纳": {"pinyin": "nà", "glossZh": "接纳", "glossEn": "to receive"},
        "羊": {"pinyin": "yáng", "glossZh": "羊", "glossEn": "sheep / goat"},
        "致": {"pinyin": "zhì", "glossZh": "到达；实现", "glossEn": "to reach; attain"},
        "远": {"pinyin": "yuǎn", "glossZh": "远大", "glossEn": "far"},
        "遂": {"pinyin": "suì", "glossZh": "如愿", "glossEn": "to fulfil; smoothly"},
        "顺": {"pinyin": "shùn", "glossZh": "顺利", "glossEn": "smooth; favourable"},
    }
    meta = {
        "projectZh": "墨脉梅痕", "projectEn": "Inkline Blossoms",
        "styleCount": len(styles), "artistCount": artist_count, "characterFileCount": total_chars,
        "distinctCharacterCount": len(set(ch for st in styles for a in st["artists"] for ch in a["characters"])),
        "noteZh": "集字素材库是课程资料中的子集，不等同全部 25 位书家。没有单字素材的书家不会出现在选项中。",
        "noteEn": "The collage library is a subset of the course dataset, not all 25 calligraphers. Calligraphers without character assets are never listed as options.",
        "year": 2027, "yearZh": "丁未羊年", "yearEn": "Year of the Goat",
        "watermarkZh": "本作品为风格集字模拟，非古代书家原迹复刻",
        "watermarkEn": "This is stylistic calligraphy collage, NOT original historical artifact",
        "watermark": "本作品为风格集字模拟，非古代书家原迹复刻 / This is stylistic calligraphy collage, NOT original historical artifact",
        "canvas": {"width": 1080, "height": 2280, "ratio": "9:19"},
    }
    doc = {"meta": meta, "styles": styles, "keywords": keywords, "backgrounds": BACKGROUNDS, "characterReadings": character_readings}
    (DATA / "calli_char_lib.json").write_text(json.dumps(doc, ensure_ascii=False, indent=2), encoding="utf-8")
    return doc


def build_file_image_bundle(calli_doc, nodes_doc):
    """给 file:// 直接打开时的 Canvas 准备同源图片数据。

    浏览器把 file:// 下的本地图片视作跨源，画到 Canvas 后 toDataURL / toBlob
    会抛 SecurityError。这里把留墨厅所需岁纸、透明单字，以及法书修复用到的
    全部可放大拓片（access=zoom，含颜勤礼碑、神策军碑、澄心堂纸帖）转成
    WebP data URL，仅当页面以 file:// 打开时按需加载。
    通过 http(s)/GitHub Pages 访问时不会加载 assets/js/file-images.js。
    """
    from PIL import Image
    bundle = {}

    def add(path: str, *, alpha: bool = False, quality: int = 84):
        src = ROOT / path
        if not src.exists():
            return
        im = Image.open(src)
        im = im.convert("RGBA" if alpha else "RGB")
        buf = io.BytesIO()
        if alpha:
            im.save(buf, "WEBP", quality=86, method=4, alpha_quality=92)
        else:
            im.save(buf, "WEBP", quality=quality, method=4)
        bundle[path] = "data:image/webp;base64," + base64.b64encode(buf.getvalue()).decode("ascii")

    for bg in BACKGROUNDS:
        add(bg["file"], quality=82)
    for style in calli_doc["styles"]:
        for artist in style["artists"]:
            for ch, path in artist["characters"].items():
                add(path, alpha=True)
    # 法书修复下拉里的全部备选：与“access=zoom”的拓片集合保持一致，
    # 不能只嵌历史最初的六张，否则 file:// 下其余三张会卡在加载。
    for node in nodes_doc["nodes"]:
        for work in node.get("works", []):
            if work.get("access") == "zoom":
                add(work["thumb"], quality=82)

    text = "window.INK_FILE_IMAGES = Object.assign(window.INK_FILE_IMAGES || {}, " + json.dumps(bundle, ensure_ascii=False, separators=(",", ":")) + ");\n"
    out = ROOT / "assets" / "js" / "file-images.js"
    out.write_text(text, encoding="utf-8")
    print(f"file-images: {len(bundle)} images, {out.stat().st_size / 1024 / 1024:.1f} MB (lazy, file:// only)")
    return bundle


def build_csv_exports(nodes_doc, edges_doc):
    """把生成后的网络结果同时落成可直接导入 Gephi 的 UTF-8 CSV。

    citation_nodes.csv 用 Id/Label 作节点键；citation_edges.csv 保留
    Source/Target（与节点 Id 对应）、两个方向的原始次数与 Weight。
    无向边 Type=Undirected，权重与 JSON 完全一致。
    """
    node_cols = ["Id", "Label", "NameEn", "Pinyin", "DynastyZh", "DynastyEn", "DynastyShortEn", "Life",
                 "GroupKey", "GroupZh", "GroupEn", "GroupColor", "Degree", "DegreeCentrality",
                 "StyleZh", "StyleEn", "Portrait", "PortraitCreditZh", "PortraitCreditEn",
                 "BioZh", "BioEn", "WorksCount", "WorksJson"]
    edge_cols = ["Source", "Target", "SourceLabel", "TargetLabel", "AtoB", "BtoA", "Total", "Weight", "Type"]
    with open(DATA / "citation_nodes.csv", "w", encoding="utf-8", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=node_cols)
        w.writeheader()
        for n in nodes_doc["nodes"]:
            w.writerow({
                "Id": n["id"], "Label": n["nameZh"], "NameEn": n["nameEn"], "Pinyin": n["pinyin"],
                "DynastyZh": n["dynastyZh"], "DynastyEn": n["dynastyEn"], "DynastyShortEn": n["dynastyShortEn"],
                "Life": n["life"], "GroupKey": n["groupKey"], "GroupZh": n["groupZh"], "GroupEn": n["groupEn"],
                "GroupColor": n["groupColor"], "Degree": n["degree"], "DegreeCentrality": n["degreeCentrality"],
                "StyleZh": n["styleZh"], "StyleEn": n["styleEn"], "Portrait": n["portrait"],
                "PortraitCreditZh": n["portraitCreditZh"], "PortraitCreditEn": n["portraitCreditEn"],
                "BioZh": n["bioZh"], "BioEn": n["bioEn"], "WorksCount": len(n.get("works", [])),
                "WorksJson": json.dumps(n.get("works", []), ensure_ascii=False, separators=(",", ":")),
            })
    with open(DATA / "citation_edges.csv", "w", encoding="utf-8", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=edge_cols)
        w.writeheader()
        for e in edges_doc["edges"]:
            w.writerow({
                "Source": e["source"], "Target": e["target"], "SourceLabel": e["sourceLabel"],
                "TargetLabel": e["targetLabel"], "AtoB": e["aToB"], "BtoA": e["bToA"],
                "Total": e["total"], "Weight": e["weight"], "Type": "Undirected",
            })
    print("csv: data/citation_nodes.csv, data/citation_edges.csv (Gephi-ready: Id/Label, Source/Target, Weight)")


def main():
    brush_doc = build_brush()
    nodes_doc, edges_doc = build_nodes_edges()
    calli_doc = build_calli(nodes_doc)
    print("brush:", len(brush_doc["brushes"]))
    print("nodes:", nodes_doc["meta"]["nodeCount"], "edges:", nodes_doc["meta"]["edgeCount"],
          "isolated:", nodes_doc["meta"]["isolatedCount"],
          "modularity:", nodes_doc["meta"]["weightedModularity"])
    # 另写一份内嵌数据包：这样直接双击 index.html（file://）时，
    # 浏览器即使不允许 fetch 本地 JSON，页面仍能正常读取全部数据。
    bundle = {
        "data/brush_config.json": brush_doc,
        "data/citation_nodes.json": nodes_doc,
        "data/citation_edges.json": edges_doc,
        "data/calli_char_lib.json": calli_doc,
    }
    bundle_text = "window.INK_DATA = " + json.dumps(bundle, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c") + ";\n"
    (ROOT / "assets" / "js" / "data-bundle.js").write_text(bundle_text, encoding="utf-8")
    print("styles:", calli_doc["meta"]["styleCount"], "artists:", calli_doc["meta"]["artistCount"],
          "chars:", calli_doc["meta"]["characterFileCount"])
    for kw in calli_doc["keywords"]:
        print("keyword:", kw["original"], "->", kw["text"])
    print("bundle: assets/js/data-bundle.js")
    build_file_image_bundle(calli_doc, nodes_doc)
    build_csv_exports(nodes_doc, edges_doc)
    print("OK")


if __name__ == "__main__":
    main()
