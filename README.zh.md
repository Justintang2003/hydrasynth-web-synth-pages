# Hydrasynth WebSynth

**语言：** [English](./README.md) | 中文

**在浏览器中即开即用的 Hydrasynth 软合成器、可视化音色编辑器与 Web MIDI 控制台（基于 AudioWorklet）。**

- **在线体验**：https://justintang2003.github.io/hydrasynth-web-synth-pages/
- **演示模式**：https://justintang2003.github.io/hydrasynth-web-synth-pages/?demo
- **图文用户手册**：[English](./manual/README.en.md) | [中文](./manual/README.md)

![Hydrasynth WebSynth Overview 主界面](./manual/images/01-overview-main.png)

## 核心亮点

- **免硬件浏览器软合成**：打开即弹即听，内置 AudioWorklet 合成引擎，顶栏支持 **`8 voices` / `16 voices`** 复音上限切换、音频输出选择、Panic 与 `KB Play` 电脑键盘演奏。
- **Canvas 2D `Show Patching`（`P` 键）**：按 `Matrix`、`Macro`、`Built-in` 分色渲染贝塞尔虚拟跳线，支持悬停聚焦与按类循环筛选（`/` 键）。
- **全面升级的 `Mod Matrix` 与 `10` 条常驻 `Hardwired` 路线**：固定节距交叉网格、Sticky 表头/行头、降噪配色层级、空态引导块，默认常驻显示模块硬连线调制（含 `0` 值虚线态与 `Vel→Env` 标注）及同格撞车 `HW` 冷银徽标。
- **Overview 面板增强（`ARP` & `VOICES`）**：`Latch` 直开（支持 **Arp 关闭时保持音符/和弦**）、可编辑 **`BPM`**、**64 条 `Phrase` 乐句选择器与实时钢琴卷帘预览**，以及 `VOICES` 标题栏直调 **`PB`** / **`Vib`**。
- **`.syx` 导入导出与本地 `My Patches` 音色库**：支持单条与批量 `.syx` 导入/导出，以及带 `MY` 徽章、搜索、分类、重命名和二次确认删除的浏览器本地库。
- **AI Tutor 音色助手与纯静态 BYOK 模式**：清爽化单行页头与步骤卡片、全局「执行动画」开关，支持多厂商直连 **BYOK**（OpenRouter / OpenAI / DeepSeek / Gemini / Ollama / 自定义）及 **`获取` 可用模型列表与搜索下拉**。
- **智能参数联动与引擎保真**：**12 个 `*bpmsync` 开关 / 42 对共享字段**按当前 BPM 自动就近换算，`LFO Rate` 调制平滑相位积分，优化 `LP Ladder 12` 滤波与高音区 `FM-Linear` 抗混叠。

## 浏览器支持

- **Chrome / Edge / Firefox**：完整支持软合成发声、可视化编辑与 Web MIDI（部分浏览器按系统权限授权）。
- **Safari**：支持软合成发声与可视化编辑（Safari 原生不支持 Web MIDI）。

## 静态构建与隐私说明

- 本仓库仅托管脱敏后的纯静态构建产物（不包含任何受限第三方商业音色库）；本地开发专用的桥接服务（如 Tutor 开发代理与可选本地硬件音频桥）在静态托管环境下不会启用。
- **隐私说明（BYOK 与本地数据）**：纯静态模式下，AI Tutor 的 BYOK 请求由**你的浏览器直接发往所选 AI 服务商**，不经过任何中转服务器。API Key 默认仅保存在当前会话内存中，仅在你主动勾选时才写入本地存储；`My Patches` 仅保存在浏览器 `localStorage` 中。详情请参阅 [privacy.html](./privacy.html)。

## 致谢与声明

基于 [privatepublic-de/hydrasynth-editor](https://github.com/privatepublic-de/hydrasynth-editor) 与 Sean Luke 的 [Edisyn](https://github.com/eclab/edisyn) 构建。本项目基于 MIT 协议开源，完整许可与第三方署名请参阅 [LICENSE](./LICENSE) 与 [NOTICE](./NOTICE)（许可全文位于 `./LICENSES/`）。本项目为实验性社区项目，与 Ashun Sound Machines（ASM）无官方隶属关系。
