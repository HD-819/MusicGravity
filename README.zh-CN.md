# MusicGravity

面向独立音乐制作人的按需 MIDI / 音频后处理 Skill。

- **零依赖**：仅需 Node.js（`18+`）与可选的 `ffmpeg`/`ffprobe`（仅音频命令需要），无需 `npm install` 或 `pip install`。
- **只做后处理**：不拦截实时 MIDI 录制，不接管声卡驱动，不向运行中的 DAW 注入操作。
- **零空闲开销**：无后台常驻进程、无 Hook、无 MCP Server，仅在需要处理 MIDI 或音频时按需触发。
- **跨 DAW 通用**：适用于 Cubase、FL Studio、Studio One、Ableton Live、Reaper。

---

## 为什么能提速

编曲和录音之后的机械收尾最耗时间：在卷帘窗里把延迟录进去的 MIDI 整体往前拖、清误触鬼音、手动把钢琴和弦拆成三轨、把混杂格式的分轨统一转 48kHz/24-bit、逐项查响度/相位、再分三次导出发行格式。`MusicGravity` 把这些确定性操作压缩成单条命令。

| 常见后处理任务 | DAW 内手动操作 | MusicGravity |
| :--- | :--- | :--- |
| 录完 MIDI 整体偏晚 `20ms`，前移补偿 | 放大卷帘窗、全选、关吸附、肉眼微调 | `transform-midi --shift-ms -20`（< 1 秒） |
| 清理偏拍、错音、误触鬼音、极端力度 | 多次卷帘窗编辑 + Logical Editor 弹窗 | 单条 `transform-midi`（< 1 秒） |
| 钢琴和弦草稿拆成高音 / 内声部 / 低音三轨 | 按住 Ctrl 逐声部点选剪切粘贴 | `split-midi`（< 1 秒） |
| 20 条混杂分轨（MP3/44.1k/96k）统一转 48k/24-bit | 导入转码 + 手动改重名冲突文件 | `prep-audio`（数秒） |
| 查分轨对齐、响度/真峰值/相位 + 打包发行 | 挂多个表头检查 + 分 3 次导出 + 写 ID3 + 剪副歌 | `release-qc` + `export-release`（数秒） |

---

## 主要功能

### MIDI 后处理
- **录音延迟补偿（`--shift-ms` / `--shift-ticks`）**：按 MIDI 文件自身 BPM 与 PPQN 换算 ticks，毫秒级前移或后移，不破坏原始演奏律动。
- **音符清洗与归位（`transform-midi`）**：网格量化、9 种音阶归位、力度区间限制/固定、人性化微偏移、移调、连音修整（Legato）、去重音符、清除极短误触鬼音。
- **复音 MIDI 拆声部（`split-midi`）**：把和弦草稿拆成 `Top`、`Inner`、`Bass` 三条独立轨道，支持附带 GM 乐器号预设（`lofi` / `strings` / `brass` / `synth`）。

### 音频后处理
- **分轨批量预处理（`prep-audio`）**：统一转 `48kHz / 24-bit WAV`，可选响度标准化，重名冲突自动追加 `_2`/`_3` 防覆盖。
- **音频体检（`audio-analyze`）**：检测 Integrated LUFS、True Peak（dBTP）、LRA、采样率、位深、时长与削波风险。
- **基础混音/母带链（`audio-fx`）**：内置 `vocal-clean`、`drum-punch`、`demo-master`、`lofi-warm` 四套基础链，支持淡入淡出与变速（`--tempo-ratio`）。
- **采样自动切片（`slice-audio`）**：按 BPM/拍网格切 Loop，或按静音检测切单发采样，自动加 `5ms` 防爆音微淡入淡出。
- **母带与分轨质检（`release-qc`）**：核验 Spotify（`-14 LUFS`）/ 网易云（`-11 LUFS`）/ Club（`-9 LUFS`）响度、True Peak、立体声相位相关性、有损/静音拦截，以及多轨分轨长度对齐（偏差 `>0.05s` 报警）。
- **一键发行打包（`export-release`）**：Two-Pass Linear 精准响度 `44.1kHz / 16-bit WAV` + `320kbps` ID3v2 标签 MP3（歌名/歌手/专辑/BPM/调性）+ 短视频副歌 Hook 切片。

### 开放工程封装
- **直接输出 DAW 工程文件（`gen-project`）**：将处理后的 MIDI（及可选音频分轨）直接打包为 `.dawproject`（Cubase 14+ / Studio One 6.5+ / Bitwig 5+）或 `.rpp`（Reaper），免手动导入 MIDI。

---

## 分步使用教程

### 第 1 步：确认基础环境
- **Node.js 18+**（全部命令必需）
- **FFmpeg / FFprobe**（仅音频命令需要，Windows 可用 `winget install Gyan.FFmpeg` 安装）

### 第 2 步：安装 Skill
将 `MusicGravity/` 目录复制到 Antigravity 技能目录即可，无需编译或装包：
- **全局生效**：`~/.gemini/config/skills/MusicGravity/`
- **仅当前项目生效**：`<项目目录>/.agents/skills/MusicGravity/`

### 第 3 步：直接运行（或在对话中自然语言调用）

#### 1. 修复 MIDI 录音延迟（保留原始手感）
```bash
node scripts/musicgravity.mjs transform-midi \
  --in take.mid --out take_fixed.mid \
  --shift-ms -20 --drop-ghost-ticks 20 --min-vel 60 --max-vel 110
```

#### 2. 粗录 MIDI 一键量化 + 归到 C 小调 + 连音去重
```bash
node scripts/musicgravity.mjs transform-midi \
  --in rough.mid --out clean.mid \
  --quantize 16 --root C --scale minor --legato --dedup
```

#### 3. 钢琴和弦拆成弦乐三轨，直接封装 `.dawproject` 打开
```bash
node scripts/musicgravity.mjs split-midi --in piano.mid --out strings.mid --preset strings
node scripts/musicgravity.mjs gen-project --in strings.mid --out strings.dawproject
```

#### 4. 分轨转 48k/24-bit，或把打击乐录音切成单发采样
```bash
# 统一分轨格式（多轨对齐分轨不要加 --trim）
node scripts/musicgravity.mjs prep-audio --in ./raw_stems --out ./pool_48k --sr 48000 --bits 24

# 按静音自动切片 + 5ms 防爆音淡入淡出
node scripts/musicgravity.mjs slice-audio --in ./perc_take.wav --out ./oneshots --mode silence --threshold -45
```

#### 5. 发行前质检 + 一键打包多平台成品
```bash
# 检查多轨分轨长度是否对齐
node scripts/musicgravity.mjs release-qc --in ./exported_stems --mode stems

# 按网易云 -11 LUFS 质检母带
node scripts/musicgravity.mjs release-qc --in ./master.wav --platform netease --mode master

# 一次输出 44.1k/16-bit WAV + 320k 带标签 MP3 + 从 0:45 开始的 30 秒副歌片段
node scripts/musicgravity.mjs export-release \
  --in ./master.wav --out ./release \
  --title "歌名" --artist "作者" --bpm 120 --key "Am" \
  --lufs -11 --hook-start 45 --hook-dur 30
```

---

## 边界说明

- **做什么**：可批处理、可复现的 MIDI / 音频后处理、质检、转码与开放工程封装。
- **不做什么**：不介入实时 MIDI 录制，不读写 `.cpr` / `.flp` / `.song` 闭源工程，不自动加载第三方 VST3 插件。
- **对话调用**：安装完成后，在 Antigravity 里直接用自然语言提需求即可（例如：“把 `take.mid` 整体提前 18ms，删掉误触鬼音并把力度压在 65–110”），不需要手敲命令行参数。
