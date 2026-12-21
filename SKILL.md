---
name: MusicGravity
description: >-
  On-demand audio post-processing, QC, delivery, DAW stem project & archiving CLI
  for independent music producers (Cubase, FL Studio, Studio One, Ableton, Reaper).
  Use ONLY when the user asks to batch-prep audio stems (48kHz/24-bit WAV, dual-mono
  fix, silent cleanup, linear gain staging), run master/stem release QC (LUFS, True
  Peak, phase, DC offset, click/clip timestamps), export multi-format release bundles
  (Hi-Res 48k/24b, TPDF-dithered 44.1k/16b, 320k MP3 + cover/lyrics + Auto-Hook),
  slice audio, analyze loudness, compare against a reference track, build a commercial
  delivery pack, generate color-coded .dawproject/.rpp stem sessions, or deduplicate
  and losslessly archive projects to FLAC.
---

# MusicGravity v2.0 — Audio Post-Processing, QC & Delivery CLI

Zero-dependency, zero-background-process post-processing toolkit (**Node.js 18+** + **FFmpeg/FFprobe**). No daemons, no hooks, no live DAW interference. All paths are relative to `<skill_dir>`.

## Commands

| Task | Command |
| :--- | :--- |
| **分轨批量预处理（48k/24b、伪立体声转单声道、静音清理、线性增益）** | `node scripts/musicgravity.mjs prep-audio --in <dir> --out <dir> [--sr 48000] [--bits 24] [--prefix "P_"] [--fix-dual-mono] [--move-silent] [--gain-peak -6 \| --gain-rms -18] [--dry-run]` |
| **母带与多轨分轨深度质检 (QC)** | `node scripts/musicgravity.mjs release-qc --in <file_or_dir> [--platform spotify\|netease\|club] [--mode master\|stems]` |
| **发行母带多格式打包（动态无损 + TPDF Dither + 封面歌词 + Auto-Hook）** | `node scripts/musicgravity.mjs export-release --in <master.wav> --out <dir> --title "Song" [--artist "..."] [--album "..."] [--bpm 120] [--key "Am"] [--isrc "..."] [--composer "..."] [--copyright "..."] [--cover <img.jpg\|png>] [--lyrics <file.lrc>] [--lufs -14] [--auto-hook \| --hook-start 45] [--hook-dur 30]` |
| **采样/录音自动切片（网格或静音检测 + 5ms 防爆音淡化）** | `node scripts/musicgravity.mjs slice-audio --in <in.wav> --out <outDir> --mode grid\|silence [--bpm 120 --beats 4] [--threshold -45 --min-dur 0.1]` |
| **音频体检（响度 / 真峰值 / LRA / 削波风险）** | `node scripts/musicgravity.mjs audio-analyze --in <file_or_dir>` |
| **参考曲客观对比（响度 / PLR / 6频段能量差 / 立体声宽度）** | `node scripts/musicgravity.mjs compare-ref --in <my_master.wav> --ref <ref_song.wav>` |
| **多版本商业交付打包 + 清单生成** | `node scripts/musicgravity.mjs deliver-pack --in <dir> --out <dir> [--title "..."] [--artist "..."] [--bpm 120] [--key "Am"]` |
| **音频分轨自动分色分组生成 DAW 工程 (`.dawproject` / `.rpp`)** | `node scripts/musicgravity.mjs gen-project --audio <stemsDir> --out <song.dawproject\|song.rpp> [--bpm 120] [--title "Song"]` |
| **采样库 SHA-256 去重 & 工程无损 FLAC 归档 / 还原** | `node scripts/musicgravity.mjs archive-project --mode dedup --in <dir> [--clean-names] [--dry-run]`<br>`node scripts/musicgravity.mjs archive-project --mode pack --in <dir> --out <archiveDir> [--bpm 120] [--key "Am"] [--note "..."]`<br>`node scripts/musicgravity.mjs archive-project --mode restore --in <archiveDir> --out <restoreDir>` |

## Notes

1. **Dynamic-safe by default**: `prep-audio` uses strictly linear gain (`volume`), never `loudnorm`. `export-release` preserves your master limiter dynamics unless `--lufs` is explicitly passed.
2. **Release QC checks**: Covers LUFS, True Peak, stereo phase correlation, dual-mono detection, DC offset, start/end 2ms non-zero-crossing click checks, clipping timestamps (`MM:SS.cc`), and multitrack stem length alignment (`±0.05s`).
3. **Lossless archiving**: `archive-project --mode pack` encodes 16/24-bit WAV to FLAC level 8 and preserves 32-bit float WAVs untouched; `--mode restore` restores original WAV format from `project-summary.json`.
