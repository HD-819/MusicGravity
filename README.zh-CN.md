# MusicGravity

> [English README](./README.md) · 项目主页与 Windows 安装包：**https://musicgravity.funcdle.win**

**MusicGravity** 是一个给独立音乐制作人用的 **Antigravity (AGY) 插件（Skill）**，专门做导出来的 MIDI 和音频后处理。它不是独立 DAW，也不是 VST 插件——装进 Antigravity 后，在对话里直接说需求就能跑，也可以自己在终端调用。

- **不用装包**：只要本机有 Node.js（`18+`），跑音频命令时再装个 `ffmpeg`/`ffprobe` 就行，不需要 `npm install` 或 `pip install`。
- **只碰硬盘里的文件**：不拦实时 MIDI 录音，不碰声卡驱动，也不往开着的 DAW 里塞操作。
- **不占后台**：没有常驻进程、没有 Hook、没有 MCP Server，用到的时候 Antigravity 才调用它。
- **适用 Cubase / FL Studio / Studio One / Ableton Live / Reaper。**

---

## 为什么做这个工具

录完音、编完草稿之后，总有一堆重复活：在卷帘窗里把录晚的 MIDI 整体往前拖 20ms、删掉键盘误触的极短鬼音、把钢琴和弦手动拆成三轨、把一堆格式乱七八糟的分轨统一转成 48kHz/24-bit、检查响度/相位/分轨长度有没有对歪，最后再分三次导出 WAV、带标签的 MP3 和 30 秒副歌片段。

MusicGravity 把这些固定步骤写成命令行工具，在 Antigravity 里用大白话吩咐一声就能批处理完。

| 常见后处理活 | 在 DAW 里手点 | 用 MusicGravity |
| :--- | :--- | :--- |
| 录完 MIDI 整体偏晚 `20ms`，往前挪 | 放大卷帘窗、全选、关吸附、凭眼拖 | `transform-midi --shift-ms -20`（< 1 秒） |
| 清偏拍、错音、误触鬼音、极端力度 | 卷帘窗反复改 + 开 Logical Editor | 一条 `transform-midi`（< 1 秒） |
| 钢琴和弦草稿拆成高音 / 内声部 / 低音三轨 | 按住 Ctrl 一个个点选、剪切、贴三轨 | `split-midi`（< 1 秒） |
| 20 条混杂分轨（MP3/44.1k/96k）转 48k/24-bit | 导入转码 + 手动改重名文件 | `prep-audio`（几秒） |
| 查分轨对齐、响度/真峰值/相位 + 导出发行包 | 挂一堆表头看 + 导 3 次 + 写 ID3 + 剪副歌 | `release-qc` + `export-release`（几秒） |

---

## 能做什么

### MIDI 后处理
- **录音延迟补偿（`--shift-ms` / `--shift-ticks`）**：按 MIDI 文件自带的 BPM（或手动传 `--bpm`）和 PPQN 换算 ticks，按毫秒把音符整体前移或后移，保留原本的演奏手感，音符不会越界到 `0` tick 之前。
- **音符清洗（`transform-midi`）**：网格量化、9 种音阶归位、力度区间限制或固定力度、人性化微偏移、移调、Legato 连音修整、重叠音符去重、清除极短低力度误触鬼音（`--drop-ghost-ticks`）。
- **复音和弦拆声部（`split-midi`）**：把钢琴和弦拆成 `Top`、`Inner`、`Bass` 三条独立轨道，可选附带 GM 乐器号预设（`lofi` / `strings` / `brass` / `synth`）。

### 音频后处理
- **分轨批量转码（`prep-audio`）**：把文件夹里混杂的音频统一转成 `48kHz / 24-bit WAV`，可选响度标准化，重名文件自动加 `_2`/`_3` 防止覆盖。*（注意：按小节对齐的多轨分轨不要加 `--trim`，`--trim` 只留给单发采样用。）*
- **音频参数检测（`audio-analyze`）**：读取 Integrated LUFS、True Peak（dBTP）、LRA、采样率、位深、时长和削波风险。
- **基础混音/母带链（`audio-fx`）**：内置 `vocal-clean`、`drum-punch`、`demo-master`、`lofi-warm` 四套基础链，支持淡入淡出和变速（`--tempo-ratio`）。
- **采样自动切片（`slice-audio`）**：按 BPM/拍数网格切 Loop，或者按静音阈值切单发采样，自动加 `5ms` 微淡入淡出防止爆音。
- **母带与分轨质检（`release-qc`）**：按 Spotify（`-14 LUFS`）/ 网易云（`-11 LUFS`）/ Club（`-9 LUFS`）标准检查响度、True Peak、立体声相位相关性，拦截有损或静音文件，检查多轨分轨长度是否对齐（偏差 `>0.05s` 报警）。
- **多平台发行打包（`export-release`）**：Two-Pass Linear `loudnorm` 输出 `44.1kHz / 16-bit WAV` + 带 ID3v2 标签（歌名/歌手/专辑/BPM/调性）的 `320kbps` MP3 + 带淡入淡出的短视频副歌 Hook 片段。

### 开放工程封装
- **直接打包 DAW 工程（`gen-project`）**：把处理好的 MIDI（以及可选的 `--audio` 分轨目录）直接打成 `.dawproject`（Cubase 14+ / Studio One 6.5+ / Bitwig 5+）或 `.rpp`（Reaper），双击就能在 DAW 里打开。

---

## 安装方式

### 方式一：Windows 一键安装包（推荐）
直接去项目主页下载 40 KB 的 `MusicGravity-Setup.exe`，页面里也有 3 步图文安装说明：

**https://musicgravity.funcdle.win**

### 方式二：手动安装（Windows / macOS / Linux）
1. 确认本机装了 **Node.js 18+**；需要处理音频的话再装 **FFmpeg / FFprobe**（Windows 可直接跑 `winget install Gyan.FFmpeg`）。
2. 把 `MusicGravity/` 目录复制到 Antigravity 的技能目录就行，不用编译：
   - **全局生效（所有项目）**：`~/.gemini/config/skills/MusicGravity/`
   - **仅当前工作区**：`<项目目录>/.agents/skills/MusicGravity/`

---

## 怎么用

### 在 Antigravity 对话里直接说
装好后新开一个对话，直接用自然语言提需求就行，不用记参数：

> “把 `take.mid` 整体提前 20ms，删掉 20 ticks 以下的误触鬼音，力度限制在 60 到 110 之间。”

### 命令行直接跑

#### 1. 修 MIDI 录音延迟（保留手感）
```bash
node scripts/musicgravity.mjs transform-midi \
  --in take.mid --out take_fixed.mid \
  --shift-ms -20 --drop-ghost-ticks 20 --min-vel 60 --max-vel 110
```

#### 2. 粗录 MIDI 量化 + 归到 C 小调 + 修连音去重
```bash
node scripts/musicgravity.mjs transform-midi \
  --in rough.mid --out clean.mid \
  --quantize 16 --root C --scale minor --legato --dedup
```

#### 3. 钢琴和弦拆成弦乐三轨，直接打成 `.dawproject`
```bash
node scripts/musicgravity.mjs split-midi --in piano.mid --out strings.mid --preset strings
node scripts/musicgravity.mjs gen-project --in strings.mid --out strings.dawproject
```

#### 4. 分轨转 48k/24-bit，或把打击乐录音切成单发采样
```bash
# 统一分轨格式（对齐的多轨分轨不要加 --trim）
node scripts/musicgravity.mjs prep-audio --in ./raw_stems --out ./pool_48k --sr 48000 --bits 24

# 按静音自动切片 + 5ms 防爆音微淡入淡出
node scripts/musicgravity.mjs slice-audio --in ./perc_take.wav --out ./oneshots --mode silence --threshold -45
```

#### 5. 发行前质检 + 一次导出多平台文件
```bash
# 检查多轨分轨长度有没有对齐
node scripts/musicgravity.mjs release-qc --in ./exported_stems --mode stems

# 按网易云 -11 LUFS 检查母带
node scripts/musicgravity.mjs release-qc --in ./master.wav --platform netease --mode master

# 一次输出 44.1k/16-bit WAV + 320k 带标签 MP3 + 从 0:45 开始的 30 秒副歌片段
node scripts/musicgravity.mjs export-release \
  --in ./master.wav --out ./release \
  --title "歌名" --artist "作者" --bpm 120 --key "Am" \
  --lufs -11 --hook-start 45 --hook-dur 30
```

---

## 能力边界

- **做什么**：离线 MIDI / 音频文件清洗、批量转码、质检、发行打包，以及 `.dawproject` / `.rpp` 开放工程封装。
- **不做什么**：不介入实时 MIDI 录制，不读写 `.cpr` / `.flp` / `.song` 闭源工程，不自动加载第三方 VST3 插件。
