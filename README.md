# ✨ Creative Portfolio · 创意交互作品集

收录用 AI 协同创作的 **离线单文件 HTML 互动作品**——无需安装任何环境，下载双击就能玩，也能通过 GitHub Pages 直接在线打开。

- 🌐 **在线作品集首页**：<https://sh-lsy.github.io/creative-portfolio/>
- 🤖 **小白 3 步玩转豆包指南**：[DOUBAO_GUIDE.md](./DOUBAO_GUIDE.md)

## 📂 已收录作品

| 作品 | 亮点 | 在线体验 | 对比/提示词 |
| :--- | :--- | :--- | :--- |
| **[星轨雪国列车 · 开往 2027](./works/2026-12-star-rail-2027/)** | 3D 星穹列车 + 雕塑鎏金 `2027` + 零点倒数蜕变 + 白金冲击波 12 发齐射 + 3D 金箔雨 + **V6 分幕式电影声场** + 内嵌思源宋体 + 拍立得画廊 + ATELIER 定制导出 | [▶ 体验 V6 声境鎏光](https://sh-lsy.github.io/creative-portfolio/works/2026-12-star-rail-2027/v6/) · [V5](https://sh-lsy.github.io/creative-portfolio/works/2026-12-star-rail-2027/v5/) · [V1 初版](https://sh-lsy.github.io/creative-portfolio/works/2026-12-star-rail-2027/v1/) | [豆包提示词](./works/2026-12-star-rail-2027/DOUBAO_PROMPT.md) |

![星轨雪国列车 V5 六幕精选](./works/2026-12-star-rail-2027/previews/v5_six_scenes.jpg)

## 🗂 仓库结构规范

每个作品独立放在 `works/YYYY-MM-<slug>/` 下，后续新作品按同样规范持续扩充：

```text
creative-portfolio/
├── .nojekyll                          # 禁用 Jekyll，原样托管静态作品
├── index.html                         # GitHub Pages 作品集导航首页
├── README.md                          # 仓库总览
├── DOUBAO_GUIDE.md                    # 小白通用「丢进豆包」指南
└── works/
    └── 2026-12-star-rail-2027/
        ├── README.md                  # 作品说明、V1→V5 进化、定制教程
        ├── DOUBAO_PROMPT.md           # 可直接复制发给豆包的复刻/改版提示词
        ├── previews/                  # 预览图与版本对比图
        ├── v1/index.html              # 初版 V1（离线单文件，1.25 MB）
        ├── v5/index.html              # V5 零点鎏光（离线单文件，3.81 MB）
        └── v6/index.html              # 最新 V6 声境鎏光（离线单文件，3.82 MB）
```

## 🚀 小白三种用法

1. **直接玩**：点上面的「在线体验」链接，或在仓库下载 `index.html` 用浏览器双击打开（支持手机与电脑，完全离线可用）。
2. **一分钟改字改照片**：打开 V6 页面 → 点右上角 **`ATELIER`** → 修改收件人、祝词、配色、上传照片 → 点「导出不可编辑礼盒」，把生成的新 HTML 发给朋友或另一半。
3. **丢进豆包做自己的同款**：打开对应作品里的 `DOUBAO_PROMPT.md`，**复制提示词 + 附带 `previews/` 里的截图发给豆包**，就能生成专属于你的版本（见 [DOUBAO_GUIDE.md](./DOUBAO_GUIDE.md)）。
