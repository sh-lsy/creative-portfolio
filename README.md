# ✨ Creative Portfolio · 创意交互作品集

收录用 AI 协同创作的 **离线单文件 HTML 互动作品**——无需安装任何环境，下载双击就能玩，也能通过 GitHub Pages 直接在线打开。

- 🌐 **在线作品集首页**：<https://sh-lsy.github.io/creative-portfolio/>
- 🤖 **零门槛 3 步玩转豆包指南**：[DOUBAO_GUIDE.md](./DOUBAO_GUIDE.md)

## 📂 已收录作品

| 作品 | 亮点 | 在线体验 | 对比/提示词 |
| :--- | :--- | :--- | :--- |
| **[星轨雪国列车 · 开往 2027](./works/2026-12-star-rail-2027/)** | 3D 星穹列车 + 雕塑鎏金 `2027` + 零点倒数蜕变 + 白金冲击波 12 发齐射 + 3D 金箔雨 + **V3 电影原声 & 强化列车声场 & 点列车鸣笛** + **ATELIER 自定义背景音乐离线导出** + 絮状蒸汽与星芒尾流 | [▶ 体验 V3 声境鎏光](https://sh-lsy.github.io/creative-portfolio/works/2026-12-star-rail-2027/v3/) · [V2 蓝紫梦光](https://sh-lsy.github.io/creative-portfolio/works/2026-12-star-rail-2027/v2/) · [V1 初版](https://sh-lsy.github.io/creative-portfolio/works/2026-12-star-rail-2027/v1/) | [豆包提示词](./works/2026-12-star-rail-2027/DOUBAO_PROMPT.md) |

![星轨雪国列车 V1→V2→V3 三代进化](./works/2026-12-star-rail-2027/previews/v1_v2_v3_evolution.jpg)

## 🗂 仓库结构规范

每个作品独立放在 `works/YYYY-MM-<slug>/` 下，后续新作品按同样规范持续扩充：

```text
creative-portfolio/
├── .nojekyll                          # 禁用 Jekyll，原样托管静态作品
├── index.html                         # GitHub Pages 作品集导航首页
├── README.md                          # 仓库总览
├── DOUBAO_GUIDE.md                    # 零门槛通用「丢进豆包」指南
└── works/
    └── 2026-12-star-rail-2027/
        ├── README.md                  # 作品说明、V1→V2→V3 三代进化、定制与魔改教程
        ├── DOUBAO_PROMPT.md           # 豆包网页版复刻提示词 & 拉取本地魔改指令
        ├── build.mjs                  # 零冗余重编脚本（修改 src/ 后一键重打 v3/index.html）
        ├── package.json
        ├── src/                       # V3 可读模块化源码（纯文本，约 450 KB）
        ├── previews/                  # 预览图与三代版本对比图
        ├── v1/index.html              # V1 初版（蓝紫雾气初版，1.25 MB）
        ├── v2/index.html              # V2 蓝紫梦光（樱粉冰蓝完全体，1.77 MB）
        └── v3/index.html              # V3 声境鎏光（最新终版，含电影原声与自定义 BGM，5.12 MB）
```

## 🚀 零门槛与源码二创三种用法

1. **直接玩 / 一键克隆离线跑**：点上面的「在线体验」链接，或 `git clone https://github.com/sh-lsy/creative-portfolio.git` 后直接双击 `v3/index.html` 用浏览器打开（支持手机与电脑，完全离线可用）。
2. **一分钟改字、换图、换歌**：打开 V3 页面 → 点右上角 **`ATELIER`** → 上传自定义背景音乐、修改收件人/祝词/配色、上传照片 → 点「导出不可编辑礼盒」，把生成的新 HTML 发给朋友或另一半。
3. **豆包带图二创 / 拉取仓库魔改**：打开 [作品集首页](https://sh-lsy.github.io/creative-portfolio/) 可一键复制提示词与参考截图直接 `Ctrl+V` 发给豆包；也可复制「拉取仓库本地魔改指令」交给豆包/Trae/Cursor 修改 `src/` 并执行 `npm install && npm run build` 重编（详见 [DOUBAO_GUIDE.md](./DOUBAO_GUIDE.md)）。
