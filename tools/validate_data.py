#!/usr/bin/env python3
"""核对网络数据与课程原始表、生成结果、图像资产是否一致。

运行： python3 tools/validate_data.py
任何不一致都会以非零代码退出。
"""
from __future__ import annotations

import csv
import json
from collections import Counter, defaultdict
from pathlib import Path

import openpyxl

ROOT = Path(__file__).resolve().parent.parent


def rows(path):
    with open(path, encoding="utf-8-sig", newline="") as fh:
        return list(csv.DictReader(fh))


def main():
    errors = []

    def check(ok, msg):
        if not ok:
            errors.append(msg)

    nodes_doc = json.loads((ROOT / "data/citation_nodes.json").read_text(encoding="utf-8"))
    edges_doc = json.loads((ROOT / "data/citation_edges.json").read_text(encoding="utf-8"))
    nodes, edges = nodes_doc["nodes"], edges_doc["edges"]
    meta = nodes_doc["meta"]
    raw_nodes = rows(ROOT / "calligrapher/calligrapher_nodes.csv")
    raw_edges = rows(ROOT / "calligrapher/calligrapher_edges.csv")

    check(len(nodes) == 25 and [n["id"] for n in nodes] == list(range(1, 26)), "节点数或 Id 不是 1..25")
    check(len(edges) == 107, "边数不是 107")
    check(meta["nodeCount"] == len(nodes) and meta["edgeCount"] == len(edges), "meta 节点/边数与内容不一致")
    check(len(raw_nodes) == len(nodes) and len(raw_edges) == len(edges), "原始 CSV 行数与 JSON 不一致")

    # 原始节点表逐项核对
    for r, n in zip(raw_nodes, nodes):
        check(int(r["Id"]) == n["id"] and r["Label"] == n["nameZh"] and r["朝代"] == n["dynastyZh"], f"节点 {n['id']} 来源身份字段不一致")
        check(r["拼音"] == n["pinyin"] and r["group"] == n["groupZh"] and int(r["degree"]) == n["degree"], f"节点 {n['id']} 来源属性不一致")

    # 原始边表逐项核对（按无向 pair 配对，不依赖排序）
    raw_map = {(int(r["Source"]), int(r["Target"])): (int(r["a_to_b"]), int(r["b_to_a"]), int(r["total"]), int(r["Weight"]), r["SourceLabel"], r["TargetLabel"]) for r in raw_edges}
    json_map = {(e["source"], e["target"]): (e["aToB"], e["bToA"], e["total"], e["weight"], e["sourceLabel"], e["targetLabel"]) for e in edges}
    check(raw_map == json_map, "边表与原始 CSV 不是逐项一致")
    check(len(json_map) == len(edges), "存在重复无向边")
    check(all(e["source"] != e["target"] for e in edges), "存在自环")

    deg = defaultdict(int); wdeg = defaultdict(int)
    for e in edges:
        deg[e["source"]] += 1; deg[e["target"]] += 1
        wdeg[e["source"]] += e["weight"]; wdeg[e["target"]] += e["weight"]
        check(e["aToB"] + e["bToA"] == e["total"], f"边 {e['source']}-{e['target']} total 不等")
        check((e["weight"] == 1 and e["total"] <= 9) or (e["weight"] == 2 and 10 <= e["total"] <= 37) or (e["weight"] == 3 and e["total"] >= 50), f"边权重档不符: {e['source']}-{e['target']}")
    check(all(n["degree"] == deg[n["id"]] for n in nodes), "节点 degree 与邻接边数不一致")
    check(all(abs(n["degreeCentrality"] - round(n["degree"] / 24, 4)) < 1e-9 for n in nodes), "degreeCentrality 与 degree/(N-1) 不一致")
    check(sum(deg.values()) == 2 * len(edges), "度数和 != 2|E|")
    check(meta["totalMentions"] == sum(e["total"] for e in edges) == 1544, "totalMentions 不是 1544")
    check(meta["weightedDegreeTotal"] == sum(wdeg.values()) == 282, "weightedDegreeTotal 不是 282")
    check(meta["weightBins"] == {str(w): sum(1 for e in edges if e["weight"] == w) for w in (1, 2, 3)} == {"1": 79, "2": 22, "3": 6}, "weightBins 不一致")
    check(meta["isolatedCount"] == sum(1 for n in nodes if n["degree"] == 0) == 2, "孤立节点数不一致")
    check(meta["degreeMean"] == round(sum(deg.values()) / 25, 2) == 8.56, "degreeMean 不一致")
    check(meta["degreeMax"] == max(deg.values()) == 20 and meta["degreeMaxNodeId"] == max(deg, key=deg.get) == 11, "最大度或最大度节点不一致")
    check(meta["groupCount"] == len(nodes_doc["groups"]) == 7, "groupCount 不一致")
    check(sum(g["count"] for g in nodes_doc["groups"]) == 25, "groups count 总和不是 25")
    check(all(set(g["nodeIds"]) == {n["id"] for n in nodes if n["groupKey"] == g["key"]} for g in nodes_doc["groups"]), "分组 nodeIds 与节点 groupKey 不一致")
    check(meta.get("bidirectionalEdges", edges_doc["meta"]["bidirectionalEdges"]) == sum(1 for e in edges if e["aToB"] > 0 and e["bToA"] > 0) == 11, "bidirectionalEdges 不一致")

    # 用数据自带的 7 个分区重算加权模块度
    m = sum(e["weight"] for e in edges)
    intra = Counter()
    group_of = {n["id"]: n["groupKey"] for n in nodes}
    for e in edges:
        if group_of[e["source"]] == group_of[e["target"]]:
            intra[group_of[e["source"]]] += e["weight"]
    q = sum(intra[g["key"]] / m - (sum(wdeg[n["id"]] for n in nodes if n["groupKey"] == g["key"]) / (2 * m)) ** 2 for g in nodes_doc["groups"])
    check(abs(q - meta["weightedModularity"]) < 0.0001, f"加权模块度不符: {q} vs {meta['weightedModularity']}")

    # 简介与生卒来自原始 intro 工作簿
    ws = openpyxl.load_workbook(ROOT / "calligrapher/calligrapher_intro.xlsx", data_only=True).active
    intro = {int(r[0]): r for r in ws.iter_rows(min_row=3, values_only=True) if r and r[0]}
    import re
    for n in nodes:
        r = intro[n["id"]]
        txt = str(r[4]).replace("\u00a0", " ")
        body = re.sub(r"^\s*\d{3,4}[—\-–]\d{3,4}\s*年?[，,]?\s*", "", txt, count=1)
        check(body == n["bioZh"], f"节点 {n['id']} 简介与 intro.xlsx 不一致")
        m = re.match(r"\s*(\d{3,4})[—\-–](\d{3,4})", txt)
        check((f"{m.group(1)}–{m.group(2)}" if m else "") == n["life"], f"节点 {n['id']} 生卒年与 intro.xlsx 不一致")
    check(all(n["groupColor"] == next(g["color"] for g in nodes_doc["groups"] if g["key"] == n["groupKey"]) for n in nodes), "节点组色与 groups 不一致")
    check(not any(38 <= e["total"] <= 49 for e in edges), "原表权重档空档 38–49 被违反")

    # 50 件作品与 masterpieces.xlsx、节点从属关系、本地文件
    wb = openpyxl.load_workbook(ROOT / "calligrapher/calligrapher_masterpieces.xlsx", data_only=True).active
    raw_works = [list(wb.iter_rows(min_row=i + 4, max_row=i + 4, values_only=True))[0] for i in range(1, 51)]
    works = [w for n in nodes for w in n["works"]]
    check(len(works) == 50 and all(len(n["works"]) == 2 for n in nodes), "作品总数或每位 2 件不一致")
    check(all(w["calligrapherId"] == n["id"] for n in nodes for w in n["works"]), "作品 calligrapherId 与所属节点不一致")
    check(len({w["id"] for w in works}) == 50 and sorted(w["index"] for w in works) == list(range(1, 51)), "作品 id/index 不完整")
    check(all(w["id"] == f"m{w['index']:02d}" for w in works), "作品 id 与 index 不匹配")
    for raw, w in zip(raw_works, works):
        check(str(raw[3]) == w["titleZh"] and str(raw[4]) == w["scriptZh"] and str(raw[5]) == w["noteZh"], f"作品 {w['id']} 与 masterpieces.xlsx 不一致")
    zoom = [w["id"] for w in works if w["access"] == "zoom"]
    check(zoom == ["m01", "m02", "m09", "m12", "m15", "m16", "m17", "m18", "m28"], "可放大拓片集合不一致")
    check(all(w["access"] == ("zoom" if w["isRubbing"] else "external") for w in works), "access 与 isRubbing 不一致")
    check(all(w.get("url") and w.get("titleEn") and w.get("scriptEn") for w in works), "作品缺少 URL / 英文标题 / 英文书体")
    # CSV 导出必须与 JSON 同一轮生成、同值（Gephi 直接用）
    csv_nodes = rows(ROOT / "data/citation_nodes.csv")
    csv_edges = rows(ROOT / "data/citation_edges.csv")
    check(len(csv_nodes) == 25 and len(csv_edges) == 107, "Gephi CSV 行数不正确")
    check([int(r["Id"]) for r in csv_nodes] == [n["id"] for n in nodes], "Gephi 节点 CSV 的 Id 不一致")
    check(all(r["Label"] == n["nameZh"] and int(r["Degree"]) == n["degree"] and r["GroupKey"] == n["groupKey"] for r, n in zip(csv_nodes, nodes)), "Gephi 节点 CSV 的属性与 JSON 不一致")
    check(all(int(r["Source"]) == e["source"] and int(r["Target"]) == e["target"] and int(r["AtoB"]) == e["aToB"] and int(r["BtoA"]) == e["bToA"] and int(r["Total"]) == e["total"] and int(r["Weight"]) == e["weight"] and r["Type"] == "Undirected" for r, e in zip(csv_edges, edges)), "Gephi 边 CSV 与 JSON 不一致")

    missing_assets = [w["thumb"] for w in works if not (ROOT / w["thumb"]).is_file()]
    missing_assets += [n["portrait"] for n in nodes if n["portrait"] and not (ROOT / n["portrait"]).is_file()]
    check(not missing_assets, "缺失本地图片: " + ", ".join(missing_assets[:5]))

    # 单字库：字库与注音/释义覆盖；给辨迹识家的英文无障碍层兜底。
    calli_doc = json.loads((ROOT / "data/calli_char_lib.json").read_text(encoding="utf-8"))
    chars = {ch for st in calli_doc["styles"] for a in st["artists"] for ch in a["characters"]}
    readings = calli_doc.get("characterReadings", {})
    check(len(chars) == 17 and set(readings) == chars, "单字库与 characterReadings 的 17 字覆盖不一致")
    check(all(readings.get(ch, {}).get("pinyin") and readings.get(ch, {}).get("glossEn") and readings.get(ch, {}).get("glossZh") for ch in chars), "characterReadings 缺少拼音或释义")

    if errors:
        print(f"FAIL ({len(errors)} 项):")
        for e in errors[:40]:
            print(" -", e)
        raise SystemExit(1)
    print("OK: 25 位书家 / 107 条边 / 1544 次述及 / 282 加权度 / 7 组；"
          "degree、degreeCentrality、权重档、模块度、50 件作品与原始 CSV/XLSX 逐项一致；"
          "9 件可放大拓片与本地资产齐全。")


if __name__ == "__main__":
    main()
