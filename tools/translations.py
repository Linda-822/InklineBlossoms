# -*- coding: utf-8 -*-
"""English translation and display metadata used by build_data.py.

中文简介、生平、作品字段以课程原始 xlsx 为准；本文件只存放英文对照、
书风摘要与展示用配色，不补写任何历史人物或作品。
"""

DYNASTY_EN = {
    "三国魏": ("Three Kingdoms · Wei", "Wei"),
    "东晋": ("Eastern Jin", "Eastern Jin"),
    "唐": ("Tang", "Tang"),
    "五代": ("Five Dynasties", "Five Dynasties"),
    "宋": ("Song", "Song"),
    "元": ("Yuan", "Yuan"),
    "明": ("Ming", "Ming"),
    "清": ("Qing", "Qing"),
}

GROUP_META = {
    "魏晋源流": {"key": "weijin", "en": "Wei–Jin Current", "color": "#292b2b"},
    "唐代楷草": {"key": "tang", "en": "Tang: Regular & Cursive", "color": "#8f2943"},
    "五代遗韵": {"key": "wudai", "en": "Five Dynasties Echoes", "color": "#6f5d61"},
    "宋代尚意": {"key": "song", "en": "Song: Meaning over Form", "color": "#b04d62"},
    "元代复古": {"key": "yuan", "en": "Yuan Revival", "color": "#4c4d4f"},
    "明代吴门": {"key": "ming", "en": "Ming: Wumen Circle", "color": "#7a4e59"},
    "清代碑学": {"key": "qing", "en": "Qing Stele School", "color": "#5b5755"},
}

SCRIPT_EN = {
    "楷书": "Regular Script",
    "隶书": "Clerical Script",
    "篆书": "Seal Script",
    "行书": "Running Script",
    "草书": "Cursive Script",
    "行草书": "Running–Cursive Script",
    "行楷书": "Running–Regular Script",
}

SOURCE_EN = {
    "故宫博物院": "The Palace Museum",
    "中华珍宝馆": "Zhonghua Treasure Pavilion",
    "台北故宫": "National Palace Museum, Taipei",
    "辽宁省博物馆": "Liaoning Provincial Museum",
    "待考": "Unverified",
}

# 为网络图悬停提示与详情页书风栏所写的简明摘要（据原始简介提炼）
STYLE_SUMMARY_ZH = {
    1: "兼善各体，尤精隶楷；与张芝、王羲之齐名，并称“钟张”“钟王”。",
    2: "草书浓纤折衷，真书势巧形密，行书遒媚劲健，千变万化而体势自然。",
    3: "诸体兼善，尤以行草擅名；雄深雅健，与父王羲之并称“二王”。",
    4: "笔力险劲刻厉，意态精密俊逸，法度森严，世称“欧体”。",
    5: "书风流美多姿，世称“褚体”，为初唐四家之一。",
    6: "草书疾如急风骤雨，纵逸豪放，世称“狂草”。",
    7: "运笔如骤雨旋风，飞动圆转，多变而饶法度，以狂继颠。",
    8: "楷书端庄雄伟、气势森严，行书遒劲郁勃，世称“颜体”。",
    9: "楷书精绝，师法颜、欧而自成一局，世有“颜筋柳骨”之称。",
    10: "书法遒放，笔势奇逸，宗师欧阳询、颜真卿，常有意外之趣。",
    11: "用笔丰腴跌宕，天真烂漫，为宋代尚意书风的代表。",
    12: "楷势开张、笔力刚劲，草书盘曲迴旋、变化无方。",
    13: "用笔变化多端，有“八面出锋”之誉；结体欹侧多姿，真率自然。",
    14: "书法声誉卓著，被推为本朝第一，与苏、黄、米并称“宋四家”。",
    15: "自创“瘦金体”，书画兼擅，亲自主持翰林图画院。",
    16: "篆隶真草各臻神妙，倡导师法古人，强调“书画同源”。",
    17: "尤善行草，取法唐人，在元代与赵孟頫齐名。",
    18: "楷书师虞世南，行草学钟繇、王羲之；元代著名少数民族书家。",
    19: "书法与祝允明、王宠并称“吴中三家”；兼善山水兰竹，为吴门领袖。",
    20: "各体融会贯通，草书出入晋唐而自出新意，为明代书坛巨擘。",
    21: "书风平淡天真、拙中带秀，董派书风影响晚明与清初书坛。",
    22: "篆隶真行草无所不精，草书雄奇恣肆，追求生拙真率之境。",
    23: "篆隶最精，兼融各家，为清代碑学大家，书印兼擅。",
    24: "师法颜真卿而上溯古篆碑版；真行意趣高古，篆隶浑厚古拙。",
    25: "初宗颜真卿，后专意北碑，篆隶师邓石如而融为己法，为海派先驱。",
}

STYLE_SUMMARY_EN = {
    1: "Accomplished in many scripts, especially clerical and regular; ranked with Zhang Zhi and Wang Xizhi as Zhong–Zhang and Zhong–Wang.",
    2: "Cursive blends strength and delicacy; regular is poised and dense; running is supple, vigorous, endlessly varied yet natural.",
    3: "A master of many scripts, especially running and cursive; deep, vigorous and refined, he is paired with his father as the Two Wangs.",
    4: "Sharp, disciplined brushwork with precise, handsome forms and strict method; known as the Ou style.",
    5: "Graceful and varied in manner; known as the Chu style and counted among the Four Masters of the Early Tang.",
    6: "Wild cursive like driving wind and pelting rain—unrestrained, free and known as 'wild cursive'.",
    7: "Brushwork like sudden rain and a whirlwind: flying, rounded, endlessly varied yet governed by method.",
    8: "Regular script upright and majestic with solemn momentum; running script vigorous and expansive—the Yan style.",
    9: "Supreme in regular script; learned from Yan Zhenqing and Ouyang Xun yet formed his own manner—'Yan's sinews, Liu's bones'.",
    10: "Bold and free, with startling, unusual turns of the brush; rooted in Ouyang Xun and Yan Zhenqing.",
    11: "Full, undulating brushwork with artless charm—a leading figure of the Song preference for 'meaning'.",
    12: "Regular script opens outward with forceful strokes; cursive coils and turns with endless variation.",
    13: "Ever-changing brushwork, said to issue 'from all eight directions', with slanted, lively forms and unforced naturalness.",
    14: "His calligraphy was held in the highest esteem and ranked first of his age; one of the Four Song Masters.",
    15: "Creator of the 'Slender Gold' script; accomplished in both calligraphy and painting.",
    16: "Accomplished in seal, clerical, regular and cursive; urged learning from antiquity and held that calligraphy and painting share one source.",
    17: "Especially skilled in running and cursive; learned from Tang masters and was as renowned as Zhao Mengfu in the Yuan.",
    18: "Regular script from Yu Shinan; running and cursive from Zhong Yao and Wang Xizhi; a celebrated non-Han calligrapher of the Yuan.",
    19: "With Zhu Yunming and Wang Chong called the Three Talents of Wu; also a painter of landscapes, orchids and bamboo—leader of the Wu School.",
    20: "Integrated many scripts; his cursive moves freely beyond Jin and Tang models—a towering Ming calligrapher.",
    21: "Plain, natural and refined within apparent awkwardness; the Dong style shaped late Ming and early Qing calligraphy.",
    22: "Proficient in seal, clerical, regular, running and cursive, with a powerful, uninhibited cursive that sought raw authenticity.",
    23: "Finest in seal and clerical script; absorbed many schools to become a master of Qing stele learning, distinguished in calligraphy and seal carving.",
    24: "Studied Yan Zhenqing and traced ancient seal and stele traditions; archaic regular and running script, robust and simple seal and clerical forms.",
    25: "Began with Yan Zhenqing, turned to Northern Wei steles, studied seal and clerical with Deng Shiru and fused them into his own manner—a pioneer of the Shanghai School.",
}

# 英文简介为原始中文简介的忠实节译，按原意压缩，不引入新史实。
BIO_EN = {
1: "Zhong Yao (151–230), courtesy name Yuanchang, was from Changshe, Yingchuan. He served through the late Eastern Han and Wei, becoming Grand Tutor and Marquis of Dingling. A master of many scripts, he was especially skilled in clerical and regular script and was ranked with Zhang Zhi and Wang Xizhi. His calligraphy is transmitted through later copies and engravings, including the Xuanshi Biao, Hejie Biao and Jian Jizhi Biao.",
2: "Wang Xizhi (303–361), courtesy name Yishao, was from Linyi, Langya, and lived at Shanyin in Kuaiji. He served as General of the Right and Interior Governor of Kuaiji, and is known as Wang Youjun. He studied with Lady Wei, took Zhang Zhi as his model for cursive and Zhong Yao for regular script, and drew on Qin–Han seal and clerical inscriptions to create a graceful new manner. Later critics praised the balance, vigour and natural variation of his brushwork. Revered as the 'Sage of Calligraphy', he deeply influenced later Chinese and Japanese calligraphy. The Lanting Xu is celebrated as the finest running-script work under heaven; Tang copies and engravings also transmit the Kuaixue Shiqing Tie, Sangluan Tie and Shiqi Tie.",
3: "Wang Xianzhi (344–386), courtesy name Zijing, was the seventh son of Wang Xizhi. He held posts including Governor of Wuxing and Secretariat Director, and is called Wang Daling. Skilled in many scripts, he is especially famed for running and cursive, which are deep, vigorous and refined. He and his father are known as the Two Wangs. Surviving works include the Yatou Wan Tie, Zhongqiu Tie and Yuban Shisan Hang.",
4: "Ouyang Xun (557–641), courtesy name Xinben, was from Linxiang, Tanzhou. He served the Chen, Sui and Tang dynasties and rose to Director of the Crown Prince's Household and academician of the Hongwen Institute, enfeoffed Baron of Bohai. Proficient in all eight scripts, especially regular and running, he absorbed Han clerical and Wei–Jin regular-script methods into a sharp, precise and strictly regulated manner called the 'Ou style'. He is one of the Four Masters of the Early Tang. Works transmitted on stone include the Yugong Gong Bei, Huadusi Yongchanshi Taming and Jiuchenggong Liquan Ming.",
5: "Chu Suiliang (596–659), courtesy name Dengshan, was from Yangzhai. A prominent early Tang statesman and calligrapher, he served as Secretariat Director, Minister of Personnel and Vice Director of the Department of State Affairs. His calligraphy is graceful and varied, known as the 'Chu style', and he is counted among the Four Masters of the Early Tang.",
6: "Zhang Xu (658–742), courtesy name Bogao, was from Suzhou. He began as Registrar of Changshu and later became Long Historian of the Imperial Insignia Guards, known as Zhang Changshi. Uninhibited and fond of wine, he was one of the Eight Immortals of the Cup. He wrote poetry, mastered regular script and is best known for a wild cursive like driving wind and pelting rain. Tradition tells of him writing with his hair dipped in ink when drunk. His cursive, Li Bai's poetry and Pei Min's sword dance were called the Three Perfections; Huang Tingjian called him the crown of cursive. Works include the Du Tong Tie, Heart Sutra and Gu Shi Si Tie.",
7: "Huaisu (725–785), courtesy name Cangzhen, was from Changsha and took the secular surname Qian. A monk from youth, he received the wild-cursive tradition of Zhang Xu. Fond of wine, he wrote when his spirits were high, his brush moving like a sudden storm—flying, round and endlessly varied yet still governed by method. People said that Huaisu continued Zhang Xu's wildness; he became another great Tang master of wild cursive.",
8: "Yan Zhenqing (709–785), courtesy name Qingchen, was from Wannian in Jingzhao, and is also associated with Linyi. He served as Prefect of Pingyuan, Minister of Personnel and Grand Preceptor of the Heir Apparent, and was enfeoffed Duke of Lu Commandery. He first studied Chu Suiliang and later Zhang Xu, then brought seal-script brush ideas into regular script: robust, upright, majestic and solemn. His running script is vigorous and expansive, clearly distinct from the Two Wangs and early Tang masters. Together with Liu Gongquan he is known for 'Yan's sinews, Liu's bones'. Works include the Stele of Yan Qinli, Duobao Ta Bei and the running-script Jizhi Wengao.",
9: "Liu Gongquan (778–865), courtesy name Chengxuan, was from Huayuan in Jingzhao. A jinshi of the Xianzong era, he served as Junior Preceptor of the Heir Apparent and was known as Liu Shaoshi. He mastered regular script above all, learning from Yan Zhenqing and Ouyang Xun while transforming their methods into his own. Emperor Muzong once asked him about brushwork, and he replied, 'The brush is in the heart; when the heart is upright, the brush is upright.' His calligraphy was eagerly sought for steles. The Xuanmi Ta Bei and Shence Jun Bei are his best-known works.",
10: "Yang Ningshi (873–954), courtesy name Jingdu, was from Huayin, Shaanxi. He served the Liang, Tang, Jin, Han and Zhou dynasties at Luoyang and rose to Junior Preceptor of the Heir Apparent, known as Yang Shaoshi. A poet and skilled letter-writer, he was called 'Yang the Madman' for his unconventional behaviour. His calligraphy is bold and free, rooted in Ouyang Xun and Yan Zhenqing, with unusual, surprising turns of the brush. The Xuanhe Shupu praised his wild cursive as powerful as Yan Zhenqing's and called him a hero of his age.",
11: "Su Shi (1037–1101), courtesy name Zizhan, styled Dongpo Jushi, was from Meishan, Sichuan, and the second son of Su Xun. A major Northern Song writer, calligrapher and painter, he became a jinshi in 1057. He held posts including prefect of Mizhou, Xuzhou and Huzhou, was demoted to Huangzhou for opposing Wang Anshi's reforms, later became a Hanlin academician and Minister of Rites, and was exiled to Huizhou and Danzhou. He died at Changzhou and received the posthumous name Wenzhong. With his father and brother he is one of the Three Su; he is also one of the Eight Masters of Tang–Song prose and, with Xin Qiji, a founder of the bold ci style. His calligraphy learned from Wang Sengqian, Li Yong, Xu Hao, Yan Zhenqing and Yang Ningshi, and is full, undulating and naturally charming. He is one of the Four Song Masters with Huang Tingjian, Mi Fu and Cai Xiang. He painted ink bamboo, old trees and strange rocks, advocated 'spiritual likeness' and literati painting, and held that poetry and painting share one source.",
12: "Huang Tingjian (1045–1105), courtesy name Luzhi, styled Shangu Daoren and Fuweng, was from Fenning, Hongzhou. A jinshi of 1067, he served as collator and examiner in the Shenzong Veritable Records, later rose to Qiju Sheren and compiler, and was repeatedly demoted during the Shaosheng factional purge; he died at Yizhou in Guangxi. With Zhang Lei, Chao Buzhi and Qin Guan he was one of the Four Scholars of the Su School. A writer and poet, he is especially known for calligraphy: his regular script is expansive and forceful, and his cursive coils and turns with endless variation. He is one of the four great Northern Song calligraphers and the author of the Shangu Ji.",
13: "Mi Fu (1051–1107), courtesy name Yuanzhang, styled Lumen Jushi, Xiangyang Manshi and Haiyue Waishi, was born in Taiyuan, moved to Xiangyang and settled in Zhenjiang. He served as a local official and, under Emperor Huizong, as Erudite of Calligraphy and Vice Director of the Rites, known as Mi Nangong. A painter and calligrapher, he created 'Mi-family mountains' in ink landscape and wrote the Huashi. Dong Qichang praised his mastery of ink tones. His calligraphy first studied the Two Wangs and Yan Zhenqing, then drew on many masters to form his own style: brushwork issuing 'from all eight directions', slanted and varied forms, and an unforced naturalness. He is a representative of the Song 'meaning' style and one of the Four Song Masters.",
14: "Cai Xiang (1012–1067), courtesy name Junmo, was from Xianyou, Xinghua. A jinshi, he served at Quanzhou, Fuzhou and Hangzhou. He was skilled in poetry and prose, and his calligraphy enjoyed a high reputation in his own day, being ranked first of the dynasty. With Su Shi, Huang Tingjian and Mi Fu he is one of the Four Song Masters. His collection is the Cai Duanming Wenji, and his biography appears in the Songshi.",
15: "Zhao Ji (1082–1135), Emperor Huizong of the Northern Song, was a ruler, painter and calligrapher. During his reign he gathered ancient artifacts and paintings on a grand scale, personally directed the Hanlin Painting Academy, and compiled the Xuanhe Shupu and Xuanhe Huapu. He created the 'Slender Gold' style of calligraphy.",
16: "Zhao Mengfu (1254–1322), courtesy name Zi'ang, styled Songxue and Shuijinggong Daoren, was from Wuxing, Zhejiang. A Song imperial clansman, he entered Yuan service and held posts including Hanlin Reader-in-Waiting and Grand Master for Glorious Happiness; he was posthumously Duke of Wei with the title Wenmin. He was accomplished in poetry, prose and music; his calligraphy and painting were hailed as the 'crown of the Yuan'. He studied Zhong Yao, the Two Wangs, Li Yong and Emperor Gaozong of Song, and excelled in seal, clerical, regular and cursive scripts. He urged learning from the ancients and emphasized that calligraphy and painting share one source, with far-reaching influence on later ages.",
17: "Xianyu Shu (1246–1301), courtesy name Boji, used such styles as Kunxue Min, Hulin Yinli and Zhiji Daoren and registered at Yuyang (present-day Beijing). He lived in Yangzhou and later Hangzhou. He served in several posts and was appointed Registrar of the Court of Imperial Sacrifices, but died before taking up the position, at the age of fifty-six. He was a calligrapher, especially skilled in running and cursive, learned from Tang masters, and was as renowned as Zhao Mengfu in the Yuan.",
18: "Kangli Naonao (1295–1345), courtesy name Zishan, styled Zhengzhai and Shusou, was of the Kangli tribe. He was educated in the national school, widely read, and immersed in Han culture from youth. He served as a civil official throughout his life, holding posts including Assistant Director of the Palace Library, Grand Academician of the Hall of Assembled Worthies, Grand Academician of the Kuizhang Pavilion and Hanlin Chancellor. In calligraphy he studied regular script with Yu Shinan and running and cursive with Zhong Yao and Wang Xizhi. He was one of the most celebrated non-Han calligraphers of his time.",
19: "Wen Zhengming (1470–1559), originally named Bi, courtesy name Zhengming, later changed to Zhengzhong, was from Changzhou (Suzhou). His family had a military background, but from his grandfather's generation became prominent in letters; his father Wen Lin once served as magistrate of Yongjia in Wenzhou. He studied the classics, poetry and painting from childhood, taking Wu Kuan as his teacher in letters, Li Yingzhen in calligraphy and Shen Zhou in painting. A celebrated youth, he was one of the Four Talents of Wu with Zhu Yunming, Tang Yin and Xu Zhenqing. He failed the examinations ten times between the ages of twenty-six and fifty-three; at fifty-four he entered the capital as a gongsheng and awaited appointment at the Hanlin Academy. After three years he repeatedly asked to return home, and at fifty-seven retired to devote himself to poetry, calligraphy and painting. He excelled in landscapes, orchids, bamboo, figures and flowers. With Shen Zhou he founded the Wu School, and with Shen Zhou, Tang Yin and Qiu Ying he is one of the Four Masters of the Ming. In calligraphy, with Zhu Yunming and Wang Chong, he is one of the Three Talents of Wu. After Shen Zhou he led the Wu School and literary circles, with many disciples and lasting influence.",
20: "Zhu Yunming (1460–1526), courtesy name Xizhe, styled Zhishan, self-styled Zhizhi Sheng, was from Changzhou (Suzhou). A juren of 1492, he served as magistrate of Xingning in Huizhou and later as Vice Prefect of Yingtian Prefecture in Nanjing, hence the name Zhu Jingzhao. His biography appears in the Mingshi. A gifted poet and calligrapher, he was one of the Four Talents of Wu with Tang Yin, Wen Zhengming and Xu Zhenqing. With Wen Zhengming and Wang Chong he was one of the Three Talents of Wu and a leading calligrapher of the mid-Ming. He studied Zhong Yao, Wang Xizhi and Yu Shinan in regular script, the Two Wangs and Su Shi in running, and Zhang Xu, Huaisu and zhangcao in cursive, going beyond the ancients to form a highly individual style. Ming critics said that in his late years his work became ever more extraordinary and was the finest in the realm. His surviving works include the Tang–Song Sijia Wen, Liuti Shifu, Mudan Fu and Gefeng Tai in the Palace Museum.",
21: "Dong Qichang (1555–1636), courtesy name Xuanzai, styled Sibai and Xiangguang Jushi, was from Huating (Songjiang, Shanghai). A jinshi of 1588, he rose to Minister of Rites and received the posthumous title Wenmin. A connoisseur and collector, he advanced the Northern and Southern schools of painting and calligraphy, with far-reaching influence from the late Ming onward. His calligraphy, which he said came from ease and simplicity, shaped the Dong style and exerted great influence in late Ming and early Qing circles. He emulated the ancients without being bound by them, seeking a 'familiar then fresh' effect and a refined plainness within apparent awkwardness. He is the representative of the Songjiang school and author of the Huachanshi Suibi, Rongtai Ji and Huazhi.",
22: "Fu Shan (1607–1684), originally courtesy name Qingzhu, later Qingzhu, also Renzhong, used such names as Gongzhita and Zhuyi Daoren, and was from Yangqu (Taiyuan). After the fall of the Ming he withdrew from office and practised medicine. In 1678 he was summoned for the Boxue Hongci examination and forced to go to Beijing, but refused with resolve and was eventually released. He was a painter and physician, and a master of seal, clerical, regular, running and cursive calligraphy. His cursive is especially distinctive: powerful, uninhibited and seeking a raw, awkward authenticity. He was a major calligrapher of the early Qing. His Shuanghongkan Ji survives, and he has a biography in the Qingshigao.",
23: "Deng Shiru (1743–1805), originally named Yan, later known as Wanbo, styled Wanbai Shanren and Jiyou Daoren, was from Huaining (Anqing, Anhui). A master of the Qianlong–Jiaqing stele school, he loved seal carving from youth. He studied the Mei family's rich collection of epigraphy for eight years, later served in Bi Yuan's secretariat for three years, then returned home. He was distinguished in calligraphy and seal carving, especially seal and clerical scripts, absorbing many schools to create a highly individual manner. Li Zhaoluo praised his work as full of genuine force with the rules complete. He had a major influence on mid- and late-Qing calligraphy and wrote the Wanbai Shanren Zhuanke Oucun.",
24: "He Shaoji (1799–1873), courtesy name Zizhen, styled Dongzhou and, in old age, Yuansou, was from Daozhou (Daoxian, Hunan). He carried on his family's scholarship and became known early. A jinshi of 1836, he was appointed compiler at the Hanlin Academy and served as assistant compiler and chief compiler at the Wuyingdian National History Office. He was an examiner in Fujian, Guizhou and Guangdong and education commissioner of Sichuan, later lecturing at academies in Shandong and Hunan. Widely learned, he studied Yan Zhenqing and traced Zhou, Qin and Han seal and clerical traditions and Northern and Southern dynasties steles. His regular and running scripts have a distinct, archaic flavour; his seal and clerical scripts are robust, simple and deeply individual. His works include the Xidaoweizhai Jingshuo, Shuowen Duanzhu Jiaozheng, Dongzhou Caotang Jinshi Ba and Dongzhou Shiji.",
25: "Zhao Zhiqian (1829–1884), courtesy name Yifu, styled Huishu and Bei'an, was from Shaoxing, Zhejiang. A juren of the Xianfeng era, he served as magistrate of Poyang and Fengxin in Jiangxi. He excelled in calligraphy, painting, seal carving and epigraphy, and wrote the Liuchao Biezi and Bu Huanyu Fangbei Lu. His calligraphy first took Yan Zhenqing as its model, then turned to Northern Wei steles; in seal and clerical script he followed Deng Shiru and fused these sources into his own manner. Contemporaries praised the rich variety of his work. A pioneer of the Shanghai School, he had a broad influence on modern and contemporary art.",
}

# 50 件作品的英文题名与版本说明（与课程表格逐行对应）
TITLE_EN = [
    "Xuan Shi Biao (Memorial of Declaration)", "Jian Jizhi Biao (Recommending Ji Zhi)",
    "Letter After Rain", "Preface to the Orchid Pavilion Poems", "Letter from East Mountain",
    "Mid-Autumn Letter", "Letter on Zhang Han", "Bu Shang Reading",
    "Preface and Record for the Wild Goose Pagoda", "Copy of Wang Xianzhi's Flying Bird Letter",
    "Epitaph for Yan Ren", "Stomachache Letter", "Autobiographical Record", "On Calligraphy",
    "Stele for Yan Qinli", "Stele of the Many-Treasures Pagoda", "Stele of the Shence Army",
    "Stele of the Xuanmi Pagoda", "Daily Regimen of the Immortals", "Letter on Summer Heat",
    "Returning to the Courtyard", "Letter from the Zhiping Era", "Letter to Weiqing the Daoist",
    "Letter to the Senior Masters", "Poems on the Tiaoxi River", "Letter on Fine Papermaking",
    "Poems in My Own Hand", "Letter on Chengxin Hall Paper", "Poem on Fragrant Blossoms",
    "Poem on a Summer Day", "Ode to the Luo River Goddess", "Thousand Character Classic",
    "Du Fu's Poem on Passing the Zhaoling Mausoleum", "Laozi's Dao De Jing",
    "Letter of Respectful Record", "On the Banished Dragon", "On the New Swallows",
    "Ode to the Red Cliffs", "Ode on Fuling", "Lyric to the Tune 'Man Jiang Hong'",
    "Poems by Du Fu", "On Calligraphy", "Tang Poems", "Poems by Meng Haoran",
    "Long Couplet: The Sea and the Sun", "Four Admonitions", "Inscription on a Painting of Plum Blossoms",
    "Couplet in Eight-Character Lines", "Ode on the Completion of the Mind", "Preface to the Shuowen Jiezi",
]

NOTE_EN = [
    "Later engraved rubbing", "Engraved model from fascicle 1 of the Sanxitang Model Letters",
    "Song-dynasty copy; the museum identifies it as an early tracing copy",
    "Traditionally attributed to a Tang copy by Chu Suiliang; possibly a Northern Song copy",
    "Unsigned fragmentary letter; the museum describes it as running-cursive script",
    "Transmitted copy, formerly attributed to Wang Xianzhi", "Also known as the Jiying Tie",
    "Double-outline tracing copy",
    "Original stele written by Chu Suiliang; early Qing rubbing, date of rubbing uncertain",
    "A copy after Wang Xianzhi's Flying Bird Letter",
    "Epitaph in regular script; the cover inscription is in seal script",
    "Northern Song rubbing from fascicle 10 of the Jiang Model Letters",
    "Handscroll in cursive script", "Ink on paper",
    "Rubbing from the Republic of China period; the original stele was erected in 779",
    "Song rubbing; the original stele was erected in 752",
    "Ink rubbing on paper, mounted as an album",
    "Late Song rubbing; the original stele was erected in 841",
    "Handscroll containing a regimen verse for health",
    "A letter asking after a monk during the summer heat",
    "Running-script letter", "Running-script handscroll",
    "Letter addressed to the Daoist Weiqing", "Handscroll in cursive script",
    "Handscroll of poems in running script", "Included in the album Mi Fu's Poetic Letters",
    "Handscroll of poems in running script",
    "Engraved model from fascicle 3 of the Imperially Engraved Momiao Xuan Model Letters",
    "Slender Gold script; a five-character regulated poem",
    "Slender Gold script; a single leaf, ink on paper",
    "Running-script handscroll", "Cursive-script handscroll",
    "Transcription of Du Fu's poem 'Passing the Zhaoling Mausoleum'",
    "Regular-script handscroll", "Running-cursive letter", "Cursive-script handscroll",
    "Handscroll of poems in running script", "Single leaf in regular script",
    "Hanging scroll in regular script", "Hanging scroll in running-cursive script",
    "Hanging scroll in regular script", "Running-script handscroll",
    "Hanging scroll in seal script", "Handscroll of poems in cursive script",
    "Couplet in regular script",
    "Set of four hanging scrolls; catalogued by the museum under his original name Deng Yan",
    "Hanging scroll in running script", "Couplet in regular script",
    "Hanging scroll in regular script", "Album leaf in seal script",
]

# 非故宫来源的 12 张低清预览，用于 about.html 的来源清单与逐作标注
EXTRA_THUMB_CREDIT = {
    1: ("公开图库预览 · 小熊360书法图库", "Public gallery preview · Xiaoxiong360"),
    2: ("公开图库预览 · 书法字典", "Public gallery preview · Shufa Zidian"),
    9: ("公开文章配图 · 搜狐", "Public article image · Sohu"),
    10: ("公开图库预览 · 书法网", "Public gallery preview · Shufawang"),
    11: ("公开文章配图 · 中国书法家协会", "Public article image · China Calligraphers Association"),
    12: ("公版图库预览 · 汇图网", "Public-domain gallery preview · Huitu"),
    13: ("公开图库预览 · 以画雅集", "Public gallery preview · Yihua"),
    14: ("公版图库预览 · 汇图网", "Public-domain gallery preview · Huitu"),
    17: ("公版图库预览 · 汇图网", "Public-domain gallery preview · Huitu"),
    28: ("公开文章配图 · 中国书法家协会", "Public article image · China Calligraphers Association"),
    29: ("公版图像 · Wikimedia Commons（NongfangShitie.jpg）", "Public-domain image · Wikimedia Commons (NongfangShitie.jpg)"),
    30: ("公版图库预览 · 汇图网", "Public-domain gallery preview · Huitu"),
}

# 20 件可站内放大的拓片/刻帖（由表格“版本与说明”中明确出现拓/刻帖判断）
RUBBING_IDS = [1, 2, 9, 12, 15, 16, 17, 18, 28]
