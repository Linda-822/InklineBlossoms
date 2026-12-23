# 《墨脉梅痕》英文校对记录

日期：2026-12-23

外部参考（仅用于核对转写）：[鲜于枢 — 上海市政府英文介绍](https://touch.shio.gov.cn/jsp/jrsh_detail_en.jsp?id=7104)（Boji）；[何绍基 — 台北數位典藏目錄](https://catalog.digitalarchives.tw/Search/Search.jsp?QS=he&ShowPage=5#1)（sobriquet Yuansou）。

## 范围

- 全站 i18n：**503 / 503** 个键，中英键完全对应，占位符完全一致；无缺项 / 多项。
- 页面的英文 `<title>`、meta description，以及运行时 aria-label / alt / placeholder。
- 25 位书家的英文小传、朝代与书风摘要，50 件作品的英文题名、书体、版本注。
- 17 个集字单字的拼音与英文释义（`calli_char_lib.json` → `characterReadings`）。
- 浏览器实测英文版六页：除有意的中文外，无残留中文 UI 文案。保留的中文是：品牌印章「墨」、语言切换「中 / 引」等版式字、单字图下的原字、六句吉语的词面及“阳 / 洋 / 扬”的词源说明。

## 本轮改正的英文

| 位置 | 原译 | 改后 | 原因 |
| --- | --- | --- | --- |
| `gallery.recordsIdentifyTitle` | Reading the Hand | **Identify the Hand** | 与游戏标题一致 |
| `detail.lifeLabel` | Lives | **Life dates** | 这是生卒信息，不是 “生命” |
| `detail.relationEyebrow` | Citations & company | **Citations & connections** | 中文为“交游与互述” |
| 6 处 `mutual citation(s)` / “mention each other” | 互惠引用 | **citation links / citations between the two** | 107 条边里 96 条只有单向述及，不能说 mutual |
| `gallery.recordsRoundRow` | `第 {score} / {limit} 题` / `{score}/{limit}` | **答对 {score} / {limit} 题** / **Score: {score} / {limit}** | 这里存的是答对数，不是题号（中文 UI 一并修正） |
| `gallery.recordsIdentifyEmpty` | Read a character… | **Identify a hand…** | 与“看笔意，不是识字题”的游戏定位一致 |
| `gallery.gamesLead` | a six-piece calligraphy work | **a six-piece calligraphy puzzle** | 更准确：这是拼图游戏 |
| `gallery.historyClarify` | The Memory Hall … is a contemporary character collage | **The blessings in the Memory Hall … are contemporary character collages** | 是吉语字幅，不是整座厅 |
| `gallery.rewardTitle` | Answer, piece, and earn credits… | **Answer, restore, and earn ink credits…** | 语法与术语一致 |
| `about.curationP2` | the density of degree | **the distribution of degrees** | “度的疏密”，不是度密度这一指标 |
| `about.thanksTitle` | To everyone who… | **Thank you to everyone who…** | 中文是“谢谢……” |
| 赵孟頫小传 | Proficient in poetry, music and painting | **He was accomplished in poetry, prose and music; his calligraphy and painting were …** | 原文“诗、文、音律”，非“诗、音律、画” |
| 鲜于枢小传 | courtesy name Buji | **Boji** | 字伯几；参考馆藏英文著录 |
| 何绍基小传 | in old age, Wansou | **Yuansou** | 晚号蝯叟；参考台北故宫英文著录 |
| m02 / m12 / m28 版本注 | Sanxi Tang / Jiang Tie / Yuke Momiao Xuan | **Sanxitang / Jiang Model Letters / Imperially Engraved Momiao Xuan** | 让英文读者能读懂帖名 |
| m15 版本注 | Republican-era rubbing | **Rubbing from the Republic of China period** | 明确指民国拓本 |

## 辨迹识家英文无障碍

- 单字图下：`福 · fú · blessing`；中文界面则为 `福 · fú`。
- 英文说明：`No Chinese needed: compare the brushwork.`
- 反馈 / alt 文本同步包含单字、拼音、英文释义。
- 选项仍是英文书家名 + 朝代；`Ask the guide` 只给朝代 + 书体，不直接报答案。
- 拼音与释义来自 17 个单字共用的 `characterReadings`；`validate_data.py` 已加入覆盖检查。
- 另修了 `gallery.guideBubbleText`（brush narrative → brush guide’s bubble）、`gallery.filterMuseum`（Museum leaves → Museum works）与 `about.thanksP1` 的英文句子。

## 验证

- `node --check assets/js/i18n.js`、`assets/js/gallery.js`：通过。
- `python3 tools/validate_data.py`：25 位 / 107 边 / 1,544 次述及 / 7 组 / 50 件作品 / 9 件可放大拓片全部一致；17 个单字的拼音与释义齐全。
- Playwright：`final_smoke_v4.js`、`test_features_v1.js`、`overflow_v3.js` 通过（包含英文 / 中文辨迹识家、390 与 640 宽度）。
- 英文版六页的运行时中文扫描：仅见有意保留的字，不存在英文 UI 漏译。
