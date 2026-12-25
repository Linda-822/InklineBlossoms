# 墨脉梅痕 · Inkline Blossoms

> 一枝墨梅，系起二十五位书家的隔世应答。  
> 一个以「梅花关系网络」为起点的数字人文动态交互网站。课程设计作品 · 纯前端 · GitHub Pages 可部署。

## 一、项目是什么

「墨脉梅痕」把课程数据集中的 **25 位中国书家、107 条述及关系、1544 次双向述及**，编成七簇梅花：
每片花瓣是一位书家，每根线是一次被述及，花簇对应数据自带的“时代—交游群体”。

- **墨脉**：笔法、人物与述及关系在时间中的流衍。
- **梅痕**：用五瓣梅花作为图谱形式，让每条关系都成为纸上一道可追踪的墨迹。
- 不采用“朋友圈”式叙事，不把述及等同于直接交游，也不把模块度结果修饰成漂亮的社区神话。

全站默认中文；首次进入为中文，右上角切换 English 后，界面、叙述、资料、游戏说明与 25 位书家的英文简介会一起切换。语言选择保存在 `localStorage`，跨页面延续。

全站配色以墨黑、素白与梅红为主：纸面褪去旧稿的暖黄，朱砂改为偏紫的梅红，群色也收敛为墨、灰、梅三层；书迹照片保持原色。

网站采用「循笔而行」的起步路线：每次打开或刷新都回到序厅，重新择笔，再由毛笔带着进入梅谱引子；一回只按「序厅 → 梅谱花厅 → 墨宝展区 → 留墨纪念厅 → 数据说明」的次序展开。页头下方有路线带和可展开的「行旅小笺」。

## 二、怎样打开

项目不需要安装依赖或构建，两种打开方式都支持：

**方式 A：直接双击打开（课堂展示最省事）**

双击 `index.html`，或把 `index.html` 拖进 Chrome。地址栏显示
`file:///.../index.html`（或 `#garden`）时，四支毛笔仍会正常加载，全站交互、两款游戏与
Canvas 壁纸导出都可用。为兼容 `file://`，页面在本地直接打开时会：

- 从内嵌的 `assets/js/data-bundle.js` 读取四份数据（绕开 `fetch` 本地 JSON 的限制）；
- 由 `assets/js/file-images.js` 按需把岁纸、透明单字和拓片缩略图转成同源 data URL，
  避免 Canvas 因 `file://` 图片被判跨源而无法导出 PNG。

注意要整体保留 `assets/` 与 `data/`，不能只单独移动一个 HTML 文件。

**方式 B：本地静态服务器（推荐，和 GitHub Pages 行为一致）**

```bash
cd path/to/Calligraphy
python3 -m http.server 8000
# 浏览器打开 http://localhost:8000/index.html
```

页面包括：

| 文件 | 页面 | 关键体验 |
| --- | --- | --- |
| `index.html` | 序厅 | 每次进入/刷新从头开始；梅园庭院序曲；四支拟人毛笔；选择后成为全站光标与旁白员，并进入梅谱引子 |
| `network.html` | 梅谱花厅 | 择笔后必放的全屏墨梅引子，穿插六件墨宝放映，再入 D3 梅花网络；25 节点/107 连线含 2 个孤立节点；朝代筛选、简单读图小注、缩放 |
| `detail.html` | 书家档案 | 公版画像、双语生平、2 件代表作外链、双向述及列表、上一位/下一位 |
| `gallery.html` | 墨宝展区 | 50 件横向卷轴；悬停看版本说明；9 件公版拓片可站内放大；辨迹识家（一轮十题、提示只由讲解员说）、法书修复（六块拼图、九张可换）、醒目墨戏横幅、墨戏战绩与墨分 |
| `memory.html` | 留墨纪念厅 | 羊年吉语 + 书体/书家 + 9:19 岁纸（默认三张可选，墨分逐张解锁另三张）+ Canvas 合成 + 一键 PNG（仅集字与岁纸）+ 可检索的留墨手记 |
| `about.html` | 数据说明 | 策展结语、数据口径、模块度、集字覆盖、版权声明与逐件图源 |

**序厅的「梅园序曲」**（`assets/js/garden.js`）：

- 首屏以水彩梅园为背景，树冠上的花瓣被风带向池面，入水时出现涟漪（Canvas 2D，20 瓣，无 WebGL 依赖）。
- 点「开始观展」后，镜头用 4.8 秒从庭院远景推到案前；桌面端在右侧展开四支笔的选择面，窄屏从底部展开。首页只在序厅保留这一处择笔入口，不再插入旧版下滑的毛笔列表。
- 页头“换笔”和页脚链接指向 `index.html#garden`，会跳过镜头，直接打开已推近的案前择笔面。
- 点一支笔即写入所选毛笔并直接进入梅谱引子，不再要求再点「开始观展」。旧版毛笔简介面板留在代码里，正常流程不会再展开。
- 指针掠过庭院，纸面会有轻微的 3D 透视与前后层位移；梅谱花厅的枝、花、连线、标签也有不同深度的视差（`assets/js/map3d.js`）。四支笔的选项卡片同样有 3D 倾角与高光。
- 尊重 `prefers-reduced-motion`：关闭镜头动画、落瓣与指针倾斜，改用直接切换。
- 庭园底图：`assets/img/momei-court.jpg`（由课程提供的 1206×650 图裁去底部水印边缘得到 1206×620；原图只作 2.5D 镜头与落瓣底图，花瓣为实时绘制）。

## 三、部署到 GitHub Pages

1. 在 GitHub 新建公开仓库，把站点文件推到默认分支（`main`）。
2. 仓库的 **Settings → Pages → Build and deployment** 选择 *Deploy from a branch*，Branch 选 `main`，目录选 `/(root)`，保存。
3. 等 Actions/Pages 完成后访问 `https://<你的用户名>.github.io/<仓库名>/`。

仓库根目录有 `.nojekyll`，不会误处理静态文件。`.gitignore` 已排除原始大文件目录（见下）；`assets/` 里是发布所需优化后的缩略图、透明单字与岁纸。

本地想重建数据时，把课程原始资料仍放在既定目录：

```
Brush pen/  calligrapher/  characters/  paper/  New year words/
```

这些原始文件**不随 Git 发布**；依据「原始大文件本地归档」的要求，它们只保留在本机。

## 四、目录

```
index.html / network.html / detail.html / gallery.html / memory.html / about.html
data/
  citation_nodes.json      25 位书家（中英姓名、朝代、生卒、简介、书风、肖像、2 件代表作）
  citation_edges.json      107 条无向边（aToB、bToA、total、weight）
  citation_nodes.csv       Gephi 节点表（Id / Label / 组 / Degree / …，与 JSON 同值）
  citation_edges.csv       Gephi 边表（Source / Target / Weight / Type=Undirected）
  DATA_AUDIT.md            数据逐项核验记录与来源可达性说明
  calli_char_lib.json      4 书体 / 10 位有字书家 / 127 个透明单字 / 6 句吉语 / 6 张岁纸版式
  brush_config.json        4 支拟人毛笔的全部中英设定
assets/
  css/main.css             全部样式（含纸张、梅枝、响应式、毛笔光标、旁白气泡）
  js/i18n.js               全站中英文字典（503 个键）
  js/common.js             全站公共层：语言、页眉页脚、光标、旁白、提示、滚动显现
  js/index.js              序厅旁白口吻与「开始观展」入口（择笔由 garden.js 统一负责）
  js/garden.js             序厅梅园序曲：镜头、落瓣入池、抽笔简介与视差
  js/network.js            D3 梅花网络
  js/map3d.js              梅谱花厅 3D 视差（指针倾斜）
  js/detail.js             ?id= 书家页
  js/gallery.js            卷轴、拓片放大、两款游戏
  js/memory.js             Canvas 集字与导出
  js/about.js              数据说明回填
  js/boot.js               首屏语言恢复、循笔路线状态与重开/引子判断
  js/data-bundle.js        4 份数据的离线内嵌包（file:// 自动兜底）
  js/file-images.js        仅 file:// 按需加载的图片 data URL（约 6 MB；http 不加载）
  video/plum-intro.mp4     裁去原素材水印区域后的墨梅引子（1280×526，约 11 秒）
  vendor/d3.v7.min.js      D3 v7.9.2（本地打包）
  img/                     毛笔角色、6 张 9:19 岁纸、梅枝、纸纹、引子海报、梅园庭院底图、favicon
  portrait/                25 张课程提供的公版画像（已按 900px 长边优化）
  thumb/                   50 张低清作品预览（m01–m50.jpg）
  calli/                   透明墨字（按书体/书家/汉字）
tools/
  extract_characters.py    透明单字生成：去界格、按原稿格心定字号、视觉重心居中、书家内平衡笔画粗细
  build_data.py            从原始 xlsx/csv 重建 4 份 JSON，并同步 data-bundle / file-images / Gephi CSV
  validate_data.py         与原始 CSV/XLSX、派生指标、资产逐项复核（任何不一致即非零退出）
  translations.py          英文对照与展示元数据
  fetch_museum_thumbs.py   故宫 38 件官网预览的低清抓取记录
```

## 五、数据口径（页面里也有白话解释）

- **节点**：25 位书家，生平/朝代/简介/生卒/代表作以课程 `calligrapher_intro.xlsx`、`calligrapher_masterpieces.xlsx`、`calligrapher_nodes.csv` 为准。英文简介为忠实节译，不补写史实。
- **边**：同一对书家合并为一条无向边；`a_to_b` 与 `b_to_a` 保留方向，`total` 为双边合计；`weight` 分 1–3 档。按本轮数据，1 档为 1–9 次，2 档为 10–37 次，3 档为 50 次以上。
- **节点大小**：映射网络度中心性 `degree / (N−1) = degree / 24`；苏轼最高（度 20、0.833），康里巎巎、邓石如为度 0 的孤立节点（花瓣标记“0°”并带虚线边）。
- **模块度**：以数据自带的七个“时代—交游群体”作为分区，按 `weight` 计算加权模块度 `Q = Σc [Lc/m − (Kc/2m)²]`，结果为 **−0.069**。负值说明跨群述及强于群内述及，是对“时代相近=紧密社区”的反例。梅谱页面只留一句白话小注（“跨群述及比同群多”），完整口径仍保留在数据说明页。
- **悬停**：孤立节点的提示文案严格为「本次数据集暂未收录该书法家与其他书家互述记录」。

## 六、毛笔、光标的切换规则

- 四支毛笔：狼毫（行/草）、紫毫（楷）、羊毫（隶）、兼毫（篆）；只代表书体笔性，不绑定任何书家。
- 序厅选择写入当前标签页的 `sessionStorage`（`inkline.brush`），后续页面读取后：
  1. 把对应插画作为**自定义圆形光标**（`#inkCursor`，关闭系统指针，仅悬停设备启用）；
  2. 注入对应角色与口吻的**旁白气泡**；
  3. 页眉“换笔”链接回序厅重新选择。
- 光标圆心与指针热点重合，中心朱点即点击位置；可点击元素上圆标略微放大。
- 旁白开关写入 `inkline.narration`，可关闭；关闭后进入任何页面都不自动弹出。气泡可收起为带「展开旁白」标签的胶囊按钮；气泡本身有讲解员标头、脉冲点、毛笔色描边，换句时头像会短暂点头。
- 旁白默认在左下（不再缩在右下角），可**拖动头像**放到任意位置；位置记在 `inkline.narratorPos`，双击头像回到默认位。
- **循笔而行的状态**也只放在 `sessionStorage`（`inkline.journey.v1`）：序厅载入时把阶段归零并清掉已选毛笔；非序厅页面只要刷新，或在没有路线标记时直接进入，就回序厅重新开始；`back_forward` 可回看已走过的页。在序厅选好毛笔或路线里点「梅谱花厅」会调用 `InkJourney.beginNetwork()`，同时记下这次要重放的引子；引子不再有“本会话已看过”的跳过标记。之后每一程只能按下一站解锁，点页头里更远的站会收到提示；走过后可任意回看。书家档案是梅谱的支页，到达第二程后开放；它不占新阶段。
- 页头下方有一条「循笔而行」路线带（`journey-rail`，五程）与可展开的「行旅小笺」。它们在 `common.js` 中注入，不能点击的站只是视觉上变浅；点击仍会提示下一程在哪儿。小笺里是各页的情境短文，不是数据说明。
- `prefers-reduced-motion` 下停用非必要动画。
- 留墨纪念厅不铺 `paper-grain.png` 的密集纸纹墨点（`body[data-page="memory"]` 只保留两枚淡径向色晕），避免选字和壁纸预览区背景显得脏；其他页面仍保留原有纸纹。

## 七、集字厅的硬约束

1. **只读取 `data/calli_char_lib.json`**，且下拉选项由脚本实时计算：  
   仅当某位书家在 `characters` 中具备所选吉语的**全部单字**时才渲染为 `<option>`；无单字素材的书家不会出现在选项，也不会以 disabled 成员的形式混进去。
2. 素材库是子集：25 位书家中只有 **10 位**有单字、共 127 个 PNG、17 个不同汉字、4 种书体；所以不同吉语会出现不同的可选书风/书家组合（如“羊帆致远”只剩楷书颜真卿、行书董其昌）。
3. 六句吉语来自 `New year words/nyw_meaning.xlsx`。原词中读作 **yáng** 的“阳 / 洋 / 扬”按规则谐音改为“羊”：三阳开泰→**三羊开泰**、喜气洋洋→**喜气羊羊**、瑞阳纳福→**瑞羊纳福**、扬帆致远→**羊帆致远**、洋洋顺遂→**羊羊顺遂**、幸福洋溢→**幸福羊溢**。
4. Canvas 固定 1080 × 2280（9:19）。导出图片**只有**岁纸（居中 cover）+ 同一书家的 4 个竖排透明单字；不再绘制题签、落款、年份、印章、水印等任何额外文字。四个字按同一 `cell` 大小、共用同一条竖直中轴排在方形单字画布中心（单字素材统一为 600×600，且经过字形保护提取）。
5. 免责声明改在**网页**中展示（中英两行 + 导出说明），不写入图片：`本作品为风格集字模拟，非古代书家原迹复刻 / This is stylistic calligraphy collage, NOT original historical artifact`。导出按钮旁的说明也会提示“导出图片只保留书法关键字与岁纸”。
6. 英文版的吉语卡片仍以简体中文词面为主，下方另给英文释义；解释按**原词**（如“三阳开泰”）来讲，不把谐音“羊”误释成三只羊。原词也会在释义上方标出。
7. 不调用后端、生成模型或第三方 AI 接口；单字透明化只是图像裁切/去底（`tools/extract_characters.py`）。
8. **墨分换岁纸**：六张岁纸默认解锁前三张；墨戏区赚取墨分（辨迹答对 +2、一轮答完 +5、复原一帖 +10），可在留墨厅按 12 / 24 / 36 墨分逐张兑换第 4–6 张（顺序解锁，会二次确认）。钱包存于 `localStorage` 的 `inkline.rewards.v1`，余额与已解锁数都显示在游戏横幅、战绩弹窗和留墨厅。

## 八、留墨手记与墨戏战绩

- **墨分**：`inkline.rewards.v1` 保存 `{points, earned, unlockedCount}`。默认 `unlockedCount=3`，解锁费用为 `[0,0,0,12,24,36]`，按页纸顺序消耗当前墨分；`earned` 只作累计获得记录。
- **留墨手记**：每次通过「导出 PNG」成功导出一张岁纸，就往 `localStorage` 的 `inkline.wallpaperHistory.v1` 里加一条记录：时间、吉语/书家/书风/岁纸名称的快照、四项选择 id、300×633 的 JPEG 缩略图。最多保留 30 条；空间不足时自动舍弃最早的记录。支持按吉语（含原词、拼音）、中英文书家/书风/岁纸名和日期做即时检索；点一张旧墨可以恢复当时的选择并重绘；可清空（有二次确认）。历史记录不写入导出的 PNG，也不上传。
- **墨戏战绩**：存于 `inkline.gameRecord.v1`。辨迹识家累计已答题数、答对数、完成轮数、最佳单轮和最近 12 轮；法书修复累计复原幅数、最少步数、最近 12 次复原（含作品名与步数）。`gallery.html` 右侧“墨戏笺”里的“查看战绩”随时可开一个 `<dialog>`，辨迹一轮结束时也能直接打开同一份战绩；可清空。数据只存本机浏览器。
- 墨分、手记和战绩都写在 `localStorage`，所以刷新回到序厅重走后仍可查看（路线状态被重置，不会抹掉它们）。模态 `<dialog>` 打开时临时关掉自定义毛笔光标、交还系统指针，保证“战绩 / 手记 / 拓片预览”都能看见并点击。
- 序厅到末页每页的 `<details class="journey-note">` 用一页短注补上情境：选笔像同行、图谱里的来处、看字的三层、替一年落款、图谱的留白，以及书家档案里“哪一笔是写给人看的”。

## 九、图片与版权

- **地图、时间与人物**：`calligrapher_nodes.csv`、`calligrapher_edges.csv`、三份课程 xlsx；`calli_char_lib.json` 的吉语释义来自 `nyw_meaning.xlsx`。
- **书家画像**：25 张 `calligrapher/portraits`，课程提供的公版画像，未用 AI 生成、未补画。
- **作品预览**：50 件作品都来自 `calligrapher_masterpieces.xlsx`（每件 2 件、共 50 件，都有官方 `source_url`）。其中 38 件预览取自故宫博物院官网公开详情页的低清图；其余 12 件补图来源详见 `about.html` 的「逐件查看补充预览图来源」与 `data/citation_nodes.json` 的 `imageCreditZh/imageCreditEn`。`target="_blank" rel="noopener"` 用于所有外部链接。
- **法书修复的取图**：游戏只用有字的正文图，不用封面。`m15`《颜勤礼碑》与 `m18`《玄秘塔碑》的旧缩略图是书衣/题端，2026-12-23 已换成同一故宫博物院藏品页的正文内页图；重建 `file-images.js` 后，`file://` 与 HTTP 两种模式都能正常拼。
- **拓片放大**：9 件版本说明中含“拓/刻帖”的公版拓片支持站内放大：m01《宣示表》、m02《荐季直表》、m09《雁塔圣教序记》、m12《肚痛帖》、m15《颜勤礼碑》、m16《多宝塔感应碑》、m17《神策军碑》、m18《玄秘塔碑》、m28《澄心堂纸帖》。其余 41 件只做缩略图 + 官方外链。
- **字体与脚本**：D3 v7.9.2 本地打包；界面中文字体使用系统楷/宋体栈，英文使用系统衬线体栈，没有外链字体或统计脚本。
- **引子动画**：`assets/video/plum-intro.mp4` 由课程提供的 `animation.mp4` 裁切（去掉带平台 AI 生成标识的上下边带）并转码，仅作从远枝到近花的意境引子，不作为历史原作或复原图；原始视频被 `.gitignore` 排除。全屏引子期间轮映六件数据集墨宝：王羲之《兰亭序》、怀素《自叙帖》、颜真卿《多宝塔感应碑》、赵孟頫《洛神赋》、文徵明《赤壁赋》、何绍基《题画梅》（与墨宝展区共用同一批缩略图）。页脚已不再宣称全站“不含生成式 AI 内容”。
- 原始绘图/大图不存入发布仓库；`assets/` 中的图片只是 960px 级缩略图、900px 级画像与透明单字。

## 十、维护提示

- 改文案：编辑 `assets/js/i18n.js` 的 `zh` 与 `en`（键必须成对）。HTML 中静态文字用 `data-i18n`、`data-i18n-aria-label` 接入；各页脚本动态文案用 `Ink.t(key, {占位符})`。
- 改书家/关系：修改原始表格或 `data/citation_nodes.json` 后运行 `python3 tools/build_data.py`；节点布局在 `assets/js/network.js` 的 `BLOSSOMS`、`GROUP_LABEL_POS`、`BRANCHES`。每个 `GroupKey` 只放一个花心：七组就是七簇；唐代六人共用一个六瓣花心（`radius: 74` 是上限），不要再拆成两簇。花瓣路径末端在 y=50，按度中心性缩放；布局把每片非单瓣花的半径收到 `50 × ps + 4`，所以所有瓣根都落在 r=11 的花心圆内，不会再与花心分离。
- 改壁纸版式：`tools/build_data.py` 的 `BACKGROUNDS`（textTop / cell / centerX / ink）；六个岁纸统一 `cell = 255`（1080px 宽画布）。`assets/js/memory.js` 的 `drawWallpaper` 只画岁纸与四个单字；免责声明在 `memory.html`。
- 重新生成透明单字：`python3 tools/extract_characters.py`（需要 `opencv-python`、`numpy`、`Pillow`）。脚本先以 7px 为默认核去界格（更细的墨迹可用 5px；只有 9px 不伤墨时才用 9px）；字号按每条原稿的同一格心归一化到 520px，再按 alpha 视觉重心水平居中，最后在同一书家的 7–16 字范围内用中位笔画宽平衡粗细。楷书、隶书的大字另加“墨色反差 ≥ 70”条件：不再用 6% 面积一刀切，从而保住隶书「年 / 遂 / 顺 / 气」的断笔、楷书「幸」的点，同时去掉低反差的界格碎屑（如褚遂良「三」周围的纸噪点）。行书、篆书保持原来的干净筛选，不把飞白和纸纹当笔画。篆书邓石如的「三」天然过宽，输出时缩到 68%、与「羊 / 开 / 泰」视觉等宽。运行后记得再跑一次 `tools/build_data.py`。
- 改「循笔而行」：`assets/js/boot.js` 管阶段、清空毛笔、进入/刷新重开与引子待播；`common.js` 里的 `buildJourneyRail` / `buildJourneyNote` / `onJourneyLinkClick` 管路线带、小笺和逐站解锁。序厅起程用 `InkJourney.beginNetwork()`；梅谱节点进档案前要 `allowNavigation("detail")`。每页顺序是 index → network → gallery → memory → about，`detail` 属第二程的支页。
- 改留墨手记 / 战绩 / 墨分：`memory.js` 的 `HISTORY_KEY`、`historyRecords`、`renderHistory`；`gallery.js` 的 `RECORD_KEY`、`recordIdentifyAnswer`、`recordIdentifyRound`、`recordRestoreSolve`、`recordsBodyHtml`；钱包与解锁费用在 `common.js` 的 `readRewards` / `REWARD_COSTS` / `unlockNextReward` 与 `window.Ink.rewards`。都只用 `localStorage`，没有后端。
- 重新由表格生成 JSON：`python3 tools/build_data.py`（需要 `openpyxl`、`Pillow`）。它会同时重写四份 JSON、`assets/js/data-bundle.js`、`assets/js/file-images.js`（包含全部 9 张 zoom 拓片）与两份 Gephi CSV。
- 核验：`python3 tools/validate_data.py`。它逐项比对 `calligrapher_nodes.csv`、`calligrapher_edges.csv`、`calligrapher_intro.xlsx`、`calligrapher_masterpieces.xlsx`，复算 degree、度中心性、权重档、1544 次述及、282 加权度、模块度 −0.0693，并检查 50 件作品的从属、9 件 zoom 拓片与本地资产；结果与说明见 `data/DATA_AUDIT.md`。
- Gephi：导入 `data/citation_nodes.csv`（节点表，Id / Label）、再导入 `data/citation_edges.csv`（边表，Source / Target / Weight，Type=Undirected）即可得到与页面相同的 25 节点、107 边网络。
- 英文校对：`data/ENGLISH_AUDIT.md` 记录 503 个 i18n key、25 篇小传、50 件作品题名与 17 个单字释义的核对；辨迹识家另用 `characterReadings` 给出拼音与英文释义，英文界面写明 `No Chinese needed`。
- 验证：用 Chrome 分别以 `http://localhost` 和直接 `file://` 打开：从序厅择笔（引子出现）→ 跳过/看完 → 下一站逐页走到数据说明；刷新任一页回序厅；top nav 跳站会被拦；两款游戏各完成一次后打开战绩，确认答对 +2、一轮 +5、复原 +10 与墨分换岁纸；留墨导出、搜索、重展、清空；语言切换；390/768/1024/1440 无横向溢出；`file://` 下逐一确认九张拓片（含颜勤礼碑）都能加载。所有页面在 `window.Ink` 暴露状态与公共方法，`window.InkJourney` 暴露路线状态方便课堂演示时查看。

## 十一、已知边界

- 画像与部分低清预览来自课程资料/公开馆方页面，个别原图带有原始平台水印；这些标记属于源文件，项目不存储或伪造高清原图。
- 50 件作品的 `source_url` 均为非空；页面仍实现了“`source_url` 为空 → 不显示跳转按钮、只站内打开缩略图”的分支（`detail.js` + `#localPreviewDialog`）。
- 页面优先适配 1280px 以上桌面；414px 以下能正常阅读但横向卷轴/梅谱网络会降到阅读型布局，若要用于大屏展出建议 1440px。
- 本作品为课程设计作业，仅作非商业的学习、展示与讨论；第三方图像与资料的版权归原馆藏机构/原权利人。代码与文案的英文翻译为项目自撰。
