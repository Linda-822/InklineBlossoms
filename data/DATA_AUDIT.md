# 引用网络数据核验记录（2026-12-23）

核验脚本：`python3 tools/validate_data.py`。结果：通过。

## 与课程原始表逐项核对

- `calligrapher_nodes.csv`：25 位书家的 Id、姓名、朝代、拼音、group、degree 逐项一致。
- `calligrapher_edges.csv`：107 条边的 Source、Target、双方姓名、a_to_b、b_to_a、total、Weight 逐项一致；无自环、无重复无向边。
- `calligrapher_intro.xlsx`：25 条生卒年、简介正文逐项一致（正文只删去了页首重复的年份前缀）。
- `calligrapher_masterpieces.xlsx`：50 件作品的作者、题名、书体、版本说明逐项一致；每位书家恰好 2 件，`m01`–`m50` 编号连续。

## 计算结果复算

- 节点 25，边 107；`degree` 与邻接边数一致，度数总和 214 = 2 × 107。
- `degreeCentrality = degree / (N−1)`（保留 4 位小数）；degree 总和均值 8.56，最大 20（苏轼，id 11）。
- 双向合计 total = aToB + bToA；总述及 1544 次；双向都有记录的边 11 条。
- 权重档：1 档 79 条（1–9 次）、2 档 22 条（10–37 次）、3 档 6 条（50 次以上）；原表中**没有** total 在 38–49 之间的边。权重档与原始表 Weight 一致。
- `weightedDegreeTotal = 282`；用数据自带的 7 个分组重算加权模块度，得到 −0.0693，与 JSON 中的 `weightedModularity` 一致。
- 7 组的 count、nodeIds、组色与节点上的 groupKey / groupColor 一致。
- 9 件 `access=zoom` 的拓片与 `isRubbing` 标记一致；50 张作品缩略图、25 张画像均存在；个人作品从属正确。

## 来源可达性（辅助检查）

- 50 条作品链接均为唯一 URL；以普通 HTTP 客户端检查时 38 条直接返回 2xx。
- 12 条返回 403：`g2.ltfc.net` 和 `digitalarchive.npm.gov.tw` 的站点会先返回访问验证/防爬挑战。这是自动化访问限制，不能据此判定链接失效；页面上的链接仍带 `target=_blank` 与 `rel=noopener`。
- 这一检查只验证链接可访问性，不等于对每件作品图像、题名或馆藏信息做了馆方页面逐条比对。

## 边界说明

- 网络的人物、生卒年、述及次数、作品目录均以课程提供的中文原始表为准；本项目的 `biography` 不补写人物，也没有用生成模型补造史实。
- 生卒年等历史信息在不同工具书之间可能有一两说；本站沿用课程表的数值，未自行改写。可复核的是“生成的数据与课程原始表一致”，而不是对所有历史异说作最终学术裁定。
- 图形 JSON 的 CSV 导出（`data/citation_nodes.csv`、`data/citation_edges.csv`）与该 JSON 同一轮生成，可用 Gephi 直接导入验证。
