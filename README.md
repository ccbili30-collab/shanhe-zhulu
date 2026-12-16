# 山河逐鹿

[浏览源码与构建说明](source/)　·　[下载完整源码 ZIP](https://github.com/ccbili30-collab/shanhe-zhulu/archive/refs/heads/main.zip)

[进入成都](https://ccbili30-collab.github.io/shanhe-zhulu/)　·　[下载单文件 HTML](https://github.com/ccbili30-collab/shanhe-zhulu/releases/latest/download/shanhe-zhulu.html)　·　[百人会战](https://ccbili30-collab.github.io/shanhe-zhulu/?drill=field)　·　[骑战慢放](https://ccbili30-collab.github.io/shanhe-zhulu/?study=saddle)

建安十九年，成都初定。你扮演刘备，调度百姓、建设城池，派兵争夺沿途县邑。按 **V** 切到将领视角，骑马穿过自己的队伍，亲临前线。

这是单人试玩版。推荐用支持 WebGL 2 的桌面浏览器。也可以下载上面的 HTML 文件，双击离线游玩，无需安装或启动服务器。仓库的 `index.html` 与发行页的单文件内容相同。

## 第一场

1. 按空格开始或暂停。按 H 定位府衙，招募百姓，也可开启内政托管。
2. 拖框选人，右键指定采集、行进或进攻，按住 Shift 追加命令。滚轮缩放，方向键平移。
3. 按 F1 选刘备，再按 V 亲临。用 WASD 移动，F 上下马，C 让部队跟随。再按 V 回到全局。
4. 按 U 选北征路线。按 Esc 可选择新对局、战役或临阵试招。F8 可观看内置的成都对局回放。

想直接试试交战手感，可以进入[步战](https://ccbili30-collab.github.io/shanhe-zhulu/?drill=foot)、[骑战](https://ccbili30-collab.github.io/shanhe-zhulu/?drill=saddle)或[弓骑合射](https://ccbili30-collab.github.io/shanhe-zhulu/?drill=volley)。按住 R 交战，Z 守势，B 发动临阵动作。

## 地图与存档

成都、涪县、剑阁、汉中、渭水与峡江共六张战场。刘备入蜀是故事起点。山川、城镇布局、行军路线、赤旗军与战事均为游戏设计。

F5 快速存档，F9 读取。存档保存在本机浏览器中。网页与离线文件的存档各自保存，切换前可从 Esc 菜单导出对局，再从另一端导入。公开试玩版使用独立的地图与存档版本。

## 制作与致谢

场景与模型由程序生成，人物和建筑插画使用生成式工具制作。三维渲染使用 [Three.js](https://threejs.org/)，图标来自 [Lucide](https://lucide.dev/)。

人物与战马动作经过重新绑定，采用 Kay Lousberg 的 [KayKit Character Animations](https://kaylousberg.itch.io/kaykit-character-animations)，以及 Quaternius 的 [Universal Animation Library 1](https://quaternius.com/packs/universalanimationlibrary.html)、[第二辑](https://quaternius.com/packs/universalanimationlibrary2.html)和 [Horse](https://poly.pizza/m/qvTrSG9pZF)。动作素材按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 提供。

[第三方许可全文](THIRD_PARTY_NOTICES.txt)也随 HTML 一同保存。
