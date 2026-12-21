# MusicGravity v2.0

面向独立音乐制作人的 Antigravity (AGY) 音频后处理、质检、交付与无损归档插件。

官网：https://musicgravity.funcdle.win

- **零 npm 依赖**：仅需 Node.js（`18+`）与 `ffmpeg`/`ffprobe`，无需 `npm install` 或 `pip install`。
- **纯离线后处理**：不接管声卡驱动，不向运行中的 DAW 注入操作。
- **零空闲开销**：无后台常驻进程、无 Hook、无 MCP Server，仅在需要处理音频时按需运行。
- **跨 DAW 通用**：配合 Cubase、FL Studio、Studio One、Ableton Live、Reaper 使用。

---

## 解决什么问题

混音或录完分轨之后，最消耗精力的是机械收尾：把混杂格式的分轨统一转 48kHz/24-bit、清理伪立体声和空轨、查隐藏爆音/削波时间点、导 Hi-Res + 抖动 16-bit + 带封面歌词的 320k MP3 + 副歌 Hook、给甲方整理交付目录、或者把占硬盘的 WAV 工程无损压成 FLAC。`MusicGravity v2.0` 把这些步骤收拢成直接可跑的单条命令。

---

## v2.0 命令一览

| 命令 | 功能说明 |
| :--- | :--- |
| `prep-audio` | 批量把混杂音频统一转成 WAV（默认 `48kHz/24-bit`），清洗文件名并防重名覆盖（`_2`/`_3`）；支持 `--fix-dual-mono` 自动检测伪立体声并转真单声道省空间、`--move-silent` 将全静音空轨移到 `_unused/`、`--gain-peak` / `--gain-rms` 纯线性增益校准（不压缩动态，不使用 loudnorm）。 |
| `release-qc` | 核验母带（Spotify `-14` / 网易云 `-11` / Club `-9 LUFS`）或多轨分轨对齐（`±0.05s`）。除 LUFS、True Peak、立体声相位外，还检查伪立体声、直流偏移（DC Offset）、首尾 2ms 非过零截断爆音风险，并标出精确削波时间点（如 `01:23.45`）。 |
| `export-release` | 默认动态无损（不传 `--lufs` 绝不跑 loudnorm，保留母带限制器动态）：一次输出 `48kHz/24-bit` Hi-Res WAV、`44.1kHz/16-bit` TPDF 抖动 WAV、`320kbps` MP3（完整 ID3v2 标签含 ISRC/作曲/版权/BPM/调性、内嵌封面图与 `.lrc` 歌词），以及自动定位高能副歌段的 Auto-Hook 切片。 |
| `slice-audio` | 按 BPM 拍网格切 Loop，或按静音检测切单发采样，自动加 `5ms` 防爆音微淡入淡出。 |
| `audio-analyze` | 快速体检单文件或目录的 Integrated LUFS、True Peak (dBTP)、LRA、采样率、位深、时长与削波风险。 |
| `compare-ref` | 参考曲客观对比：对比 LUFS、True Peak、动态余量 PLR，输出 6 频段能量差（`20–60Hz` 到 `6–20kHz`，如 `60-150Hz (Bass): +3.2 dB vs ref`），以及低频 `<120Hz` 单声道集中度与中高频 Side/Mid 立体声宽度对比。 |
| `deliver-pack` | 多版本商业交付一键打包：按文件名自动归类到 `01_Masters`、`02_Instrumental_TV_Acapella`、`03_Stems`、`04_Other`，规范命名，扫描每条音频参数并生成 `README_交付清单.md`。 |
| `gen-project` | 音频分轨直接生成 `.dawproject`（Cubase / Studio One / Bitwig）或 `.rpp`（Reaper）混音工程：按关键词自动归入 Drums/Bass/Vocals/Instruments/FX 五大 Bus 分组、自动上色，并写入精确音频长度。 |
| `archive-project` | 采样库 SHA-256 精确去重（`--mode dedup`，重复项移入 `_duplicates/`）；WAV 工程无损压成 FLAC level 8 归档（`--mode pack`，记录 `project-summary.json`）；需要返工时无损还原为原始位深/采样率 WAV（`--mode restore`）。 |

---

## 安装与使用

### 1. 环境准备
- **Node.js 18+**
- **FFmpeg / FFprobe**（已加入系统 `PATH`）
  - Windows：`winget install Gyan.FFmpeg`
  - macOS：`brew install ffmpeg`

### 2. 作为 Antigravity (AGY) 插件安装
将 `MusicGravity/` 目录复制到 Antigravity 技能目录即可，无需编译或装包：
- **全局生效**：`~/.gemini/config/skills/MusicGravity/`
- **仅当前项目生效**：`<项目目录>/.agents/skills/MusicGravity/`

---

## 常用示例

```bash
# 1. 分轨预处理：统一 48k/24b，伪立体声转单声道，空轨移走，峰值线性校准到 -6 dBFS
node scripts/musicgravity.mjs prep-audio \
  --in ./raw_stems --out ./clean_stems \
  --sr 48000 --bits 24 --fix-dual-mono --move-silent --gain-peak -6

# 2. 母带 / 多轨分轨深度质检
node scripts/musicgravity.mjs release-qc --in ./master.wav --platform netease --mode master
node scripts/musicgravity.mjs release-qc --in ./clean_stems --mode stems

# 3. 发行打包（默认保留原始动态，输出 Hi-Res + TPDF 16b + 320k 封面歌词 MP3 + 自动副歌切片）
node scripts/musicgravity.mjs export-release \
  --in ./master.wav --out ./release \
  --title "夜色公路" --artist "制作人" --bpm 120 --key "Am" \
  --isrc "CN-A01-26-00001" --cover ./cover.jpg --lyrics ./lyrics.lrc --auto-hook

# 4. 与参考曲客观对比 6 频段与立体声宽度
node scripts/musicgravity.mjs compare-ref --in ./master.wav --ref ./reference.wav

# 5. 整理商业交付目录并生成 README_交付清单.md
node scripts/musicgravity.mjs deliver-pack \
  --in ./exports --out ./client_delivery --title "夜色公路" --artist "制作人" --bpm 120 --key "Am"

# 6. 分轨一键生成分色分组的 Reaper / DAWproject 混音工程
node scripts/musicgravity.mjs gen-project --audio ./clean_stems --out ./mix.rpp --bpm 120 --title "夜色公路"
node scripts/musicgravity.mjs gen-project --audio ./clean_stems --out ./mix.dawproject --bpm 120 --title "夜色公路"

# 7. 采样库去重 / 工程无损 FLAC 归档与还原
node scripts/musicgravity.mjs archive-project --mode dedup --in ./samples --clean-names
node scripts/musicgravity.mjs archive-project --mode pack --in ./song_project --out ./song_archive --bpm 120 --key "Am"
node scripts/musicgravity.mjs archive-project --mode restore --in ./song_archive --out ./song_restored
```

---

## 边界说明

- **做什么**：可批处理、可复现的音频预处理、质检、参考对比、发行打包、交付整理、开放工程生成与无损归档。
- **不做什么**：不介入实时录音与声卡驱动，不读写 `.cpr` / `.flp` / `.song` 闭源工程，不自动加载第三方 VST3 插件。
- **对话调用**：装好后在 Antigravity (AGY) 里直接说需求即可（比如：“帮我按网易云标准质检 `master.wav`，和 `ref.wav` 对比一下低频，再打包成发行格式”）。
