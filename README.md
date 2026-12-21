# MusicGravity

On-demand MIDI and audio post-processing skill for independent music producers.

- **Zero dependencies**: Runs on standard Node.js (`18+`) and optional `ffmpeg`/`ffprobe` (audio tasks only). No `npm install`, no `pip install`.
- **Post-processing only**: Never hooks into live MIDI recording, audio drivers, or running DAW processes.
- **Zero idle overhead**: No background daemons, no hooks, no MCP servers. Loaded on demand only when MIDI/audio post-processing is requested.
- **DAW-agnostic**: Works with Cubase, FL Studio, Studio One, Ableton Live, and Reaper.

---

## Why It Saves Time

Most repetitive DAW work happens *after* recording: dragging late MIDI notes back in the piano roll, deleting short mis-trigger ghost notes, splitting piano chords into separate tracks, converting mixed-format stems to 48kHz/24-bit, checking loudness/phase, and exporting multiple release formats.

| Task | Manual in DAW | MusicGravity |
| :--- | :--- | :--- |
| Pull late MIDI recording forward by `-20ms` | Zoom piano roll, select all, disable snap, nudge by eye | `transform-midi --shift-ms -20` (< 1s) |
| Clean off-grid notes, wrong notes, ghost notes, wild velocity | Multiple piano roll edits + Logical Editor dialogs | Single `transform-midi` command (< 1s) |
| Split piano chords into Top / Inner / Bass tracks | Ctrl-click notes per voice, cut & paste across 3 tracks | `split-midi` (< 1s) |
| Unify 20 mixed stems (MP3/44.1k/96k) to 48kHz 24-bit WAV | Batch import/convert + manual rename for collisions | `prep-audio` (seconds) |
| Check stem alignment, LUFS, True Peak, stereo phase & export release bundle | Multiple meters + 3 separate exports + ID3 tagger + hook cut | `release-qc` + `export-release` (seconds) |

---

## Features

### MIDI Post-Processing
- **Latency compensation (`--shift-ms` / `--shift-ticks`)**: Shift recorded MIDI earlier or later in milliseconds using the file's tempo and PPQN without destroying human timing.
- **Note cleanup & homing (`transform-midi`)**: Grid quantize, scale snap (9 scales), velocity clamp/fix, humanize, transpose, legato, deduplicate, and ghost-note removal (`<20 ticks` & low velocity).
- **Polyphonic voice splitting (`split-midi`)**: Split chord sketches into `Top`, `Inner`, and `Bass` tracks with optional GM Program Change presets (`lofi`, `strings`, `brass`, `synth`).

### Audio Post-Processing
- **Batch stem prep (`prep-audio`)**: Convert mixed audio folders to uniform `48kHz / 24-bit WAV` with optional LUFS normalization and collision-safe renaming (`_2`, `_3`).
- **Audio analysis (`audio-analyze`)**: Read Integrated LUFS, True Peak (dBTP), LRA, sample rate, bit depth, duration, and clipping risk.
- **Foundational DSP presets (`audio-fx`)**: Quick `vocal-clean`, `drum-punch`, `demo-master`, and `lofi-warm` chains, plus fade-in/out and tempo ratio.
- **Auto-slicing (`slice-audio`)**: Slice loops by BPM/beat grid or cut one-shots by silence detection with automatic `5ms` anti-click fades.
- **Release & stem QC (`release-qc`)**: Verify target LUFS (`spotify` -14 / `netease` -11 / `club` -9), True Peak limits, stereo phase correlation, lossy/silent file detection, and multitrack stem length alignment (`±0.05s`).
- **Multi-platform release export (`export-release`)**: Two-pass linear `loudnorm` `44.1kHz / 16-bit WAV`, `320kbps` MP3 with ID3v2 tags (`Title`, `Artist`, `Album`, `BPM`, `Key`), and a faded short-video hook snippet.

### Open Project Packaging
- **Direct DAW project export (`gen-project`)**: Package processed MIDI (and optional audio stems) into `.dawproject` (Cubase 14+, Studio One 6.5/7+, Bitwig 5+) or `.rpp` (Reaper).

---

## Step-by-Step Guide

### 1. Prerequisites
- **Node.js 18+** (required for all commands)
- **FFmpeg / FFprobe** in `PATH` (only required for audio commands; Windows install: `winget install Gyan.FFmpeg`)

### 2. Install the Skill
Copy the `MusicGravity/` folder into your Antigravity skills directory:
- **Global (all projects)**: `~/.gemini/config/skills/MusicGravity/`
- **Workspace-only**: `<project>/.agents/skills/MusicGravity/`

No build step or package installation is needed.

### 3. Common Workflows

#### Fix MIDI recording latency (preserve human groove)
```bash
node scripts/musicgravity.mjs transform-midi \
  --in take.mid --out take_fixed.mid \
  --shift-ms -20 --drop-ghost-ticks 20 --min-vel 60 --max-vel 110
```

#### Quantize & snap a rough MIDI take to C minor
```bash
node scripts/musicgravity.mjs transform-midi \
  --in rough.mid --out clean.mid \
  --quantize 16 --root C --scale minor --legato --dedup
```

#### Split a piano chord recording into 3 string tracks & open as `.dawproject`
```bash
node scripts/musicgravity.mjs split-midi --in piano.mid --out strings.mid --preset strings
node scripts/musicgravity.mjs gen-project --in strings.mid --out strings.dawproject
```

#### Prep mixed stems or slice recorded percussion one-shots
```bash
# Unify stems to 48kHz / 24-bit WAV (never use --trim on bar-aligned multitrack stems)
node scripts/musicgravity.mjs prep-audio --in ./raw_stems --out ./pool_48k --sr 48000 --bits 24

# Slice recorded one-shots by silence detection with 5ms anti-click fades
node scripts/musicgravity.mjs slice-audio --in ./perc_take.wav --out ./oneshots --mode silence --threshold -45
```

#### Run QC & package a master for release
```bash
# Check multitrack stem alignment
node scripts/musicgravity.mjs release-qc --in ./exported_stems --mode stems

# Check master against Spotify (-14 LUFS) or NetEase (-11 LUFS)
node scripts/musicgravity.mjs release-qc --in ./master.wav --platform netease --mode master

# Export 44.1k/16b WAV + 320k ID3 MP3 + 30s hook snippet starting at 0:45
node scripts/musicgravity.mjs export-release \
  --in ./master.wav --out ./release \
  --title "Track Name" --artist "Artist" --bpm 120 --key "Am" \
  --lufs -11 --hook-start 45 --hook-dur 30
```

---

## Scope & Boundaries

- **What it handles**: Deterministic, batchable MIDI/audio post-processing, QC, format conversion, and open project packaging.
- **What it does not touch**: Live MIDI input/recording, proprietary binary project formats (`.cpr`, `.flp`, `.song`), or third-party VST3 plugin instantiation.
- **Natural language usage**: Once installed as a skill, you can describe the task directly in chat (e.g., *"Shift `take.mid` earlier by 18ms, remove ghost notes, and clamp velocity to 65–110"*) without typing CLI flags manually.
