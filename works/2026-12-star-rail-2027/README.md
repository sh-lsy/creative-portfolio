# 星轨雪国列车 · 开往 2027（V1 初版 → V2 蓝紫梦光 → V3 声境鎏光）

一份可以直接双击打开、也能发给朋友或另一半的 **3D 跨年互动电子礼盒**。本目录完整收录三代风格跃迁：最早初版 **V1**、樱粉冰蓝完全体 **V2「蓝紫梦光」** 与最新高定终版 **V3「声境鎏光」**。

- ▶ **在线体验 V3 声境鎏光（推荐，建议开启声音）**：<https://sh-lsy.github.io/creative-portfolio/works/2026-12-star-rail-2027/v3/>
- ▶ **在线体验 V2 蓝紫梦光（樱粉冰蓝浪漫风）**：<https://sh-lsy.github.io/creative-portfolio/works/2026-12-star-rail-2027/v2/>
- ▶ **在线体验 V1 初版（早期原型对比）**：<https://sh-lsy.github.io/creative-portfolio/works/2026-12-star-rail-2027/v1/>
- 🤖 **丢进豆包做同款**：[DOUBAO_PROMPT.md](./DOUBAO_PROMPT.md)

![V1 → V2 → V3 三代进化对比](./previews/v1_v2_v3_evolution.jpg)

## 三代版本进化对比

| 维度 | V1 初版（1.25 MB） | V2 蓝紫梦光（1.77 MB） | V3 声境鎏光（5.12 MB · 最新） |
| :--- | :--- | :--- | :--- |
| 视觉美学 | 蓝紫雾气 + 基础模型 | 3D 石拱栈桥/木屋小镇 + 樱粉冰蓝浪漫星海 | 墨蓝黑底 + 香槟金主光 + 选择性泛光 + 思源宋体 |
| 跨年仪式 | 无仪式，基础点击烟花 | 「点亮新岁」五幕丝带焰火 + 星愿金箔 | 自动 22 秒零点倒数蜕变（2026→2027）+ 白金冲击波 + 12 发高定焰火 + 3D 金箔雨 |
| 粒子与蒸汽 | 统一圆点粒子 | 光学散景 + DreamMotes 四芒金箔 | **程序化絮状柔云蒸汽** + **四芒星芒尾流** + 烟花受光残烟 |
| 声音与配乐 | 简易合成八音盒 | 新增三声新岁铜钟 | **内嵌电影原声《Winter Starlight Express》** + **强化列车声场**（节律喷汽/清晰轮轨/破云汽笛/前景掠过风鸣/随车律动）+ **点击列车鸣笛吐汽** |
| 礼盒定制 | 改字、调色、换照片 | 同左 | 新增 **`ATELIER` 上传自定义背景音乐**（试听/调音量/8 MB 软提示/自动去重离线导出） |

![V3 絮状蒸汽发车与 ATELIER 自定义背景音乐](./previews/v3_steam_atelier.jpg)

![V3 六幕精选](./previews/v3_six_scenes.jpg)

## 竖屏手机实机效果

<img src="./previews/v3_mobile.jpg" width="320" alt="V3 手机竖屏实机效果" />

## 零门槛与源码二创怎么用？

1. **直接体验 / 一键克隆离线跑**：点上方 V3 在线链接，或 `git clone https://github.com/sh-lsy/creative-portfolio.git` 后直接双击 `v3/index.html` 打开；点右上角 **`ATELIER`** 上传你们喜欢的背景音乐、修改收件人/祝词/星海配色、上传 6–18 张照片，再点「导出不可编辑礼盒」发送给对方。
2. **偏爱樱粉冰蓝浪漫风**：可以直接体验或下载 [V2 蓝紫梦光](./v2/)。
3. **用豆包网页版带图二创**：打开 [作品集首页](https://sh-lsy.github.io/creative-portfolio/)，点击 **① 一键复制提示词** + **② 一键复制星环/焰火参考图** 直接 `Ctrl+V` 发给豆包（提示词原文见 [DOUBAO_PROMPT.md](./DOUBAO_PROMPT.md)）。
4. **用豆包 / Trae / Cursor 拉取本地改源码**：直接编辑本目录 `src/` 下的可读模块，然后运行 `npm install && npm run build`，脚本会自动复用 `v3/index.html` 内嵌的 3D 模型、思源宋体与电影原声重新打出单文件成品！
