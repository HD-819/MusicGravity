---
name: MusicGravity
description: >-
  On-demand MIDI and audio post-processing CLI for independent music producers
  (Cubase, FL Studio, Studio One, Ableton, Reaper). Use ONLY when the user asks
  to post-process recorded MIDI (latency shift, quantize, scale-snap, velocity
  leveling, legato, dedup, ghost-note cleanup, voice splitting) or post-process
  audio stems/masters (LUFS/phase QC, vocal/drum/master DSP chains, slicing,
  48kHz/24-bit prep, multi-platform release export, or .dawproject/.rpp export).
---

# MusicGravity — MIDI & Audio Post-Processing CLI

Zero-dependency, zero-background-process post-processing toolkit (**Node.js** + **FFmpeg/FFprobe**). No daemons, no hooks, no live DAW/MIDI recording interference. All paths are relative to `<skill_dir>`.

## Commands

| Post-Processing Task | Command |
| :--- | :--- |
| **MIDI 延迟补偿 + 清洗归位** | `node scripts/musicgravity.mjs transform-midi --in <in.mid> --out <out.mid> [--shift-ms -18] [--shift-ticks 0] [--bpm 120] [--quantize 16] [--root C --scale major] [--min-vel 65 --max-vel 110] [--fixed-vel 0] [--humanize-ticks 0] [--humanize-vel 0] [--transpose 0] [--legato] [--dedup] [--drop-ghost-ticks 20]` |
| **复音 MIDI 拆声部** | `node scripts/musicgravity.mjs split-midi --in <poly.mid> --out <voices.mid> [--preset lofi\|strings\|brass\|synth] [--window-ticks 30]` |
| **分轨批量转码与命名清洗** | `node scripts/musicgravity.mjs prep-audio --in <dir> --out <dir> [--sr 48000] [--bits 24] [--lufs -14] [--prefix "P_"]` |
| **音频体检（响度/真峰值/削波）** | `node scripts/musicgravity.mjs audio-analyze --in <file_or_dir>` |
| **基础混音/母带 DSP 链** | `node scripts/musicgravity.mjs audio-fx --in <in.wav> --out <out.wav> --preset vocal-clean\|drum-punch\|demo-master\|lofi-warm [--lufs -14] [--fade-in 0.02] [--fade-out 0.1] [--tempo-ratio 1.0]` |
| **采样/录音自动切片** | `node scripts/musicgravity.mjs slice-audio --in <in.wav> --out <outDir> --mode grid\|silence [--bpm 120 --beats 4] [--threshold -45 --min-dur 0.1]` |
| **母带与多轨分轨质检 (QC)** | `node scripts/musicgravity.mjs release-qc --in <wav_or_dir> --platform spotify\|netease\|club --mode master\|stems` |
| **一键发行多平台打包** | `node scripts/musicgravity.mjs export-release --in <master.wav> --out <dir> --title "Song" [--artist "Artist"] [--bpm 120] [--key "Am"] [--lufs -14] [--hook-start 0 --hook-dur 30]` |
| **封装开放工程文件** | `node scripts/musicgravity.mjs gen-project --in <processed.mid> --out <song.dawproject\|song.rpp> [--audio <stemsDir>]` |

## Safety Notes

1. **`--shift-ms` latency compensation**: Uses the MIDI file's embedded tempo (or `--bpm` override) and PPQN to shift all notes before optional quantization. Negative values (e.g. `--shift-ms -20`) pull late recordings earlier; notes never clamp below tick `0`.
2. **Multitrack stems**: Never pass `--trim` to `prep-audio` on bar-aligned multitrack stems (reserve `--trim` for one-shot samples).
3. **FFmpeg**: Only required for audio commands; MIDI post-processing and `.dawproject`/`.rpp` packaging work with Node.js alone.
