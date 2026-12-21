# MusicGravity

> [中文文档](./README.zh-CN.md) · Website & Windows Installer: **https://musicgravity.funcdle.win**

**MusicGravity** is an **Antigravity (AGY) plugin / skill** for MIDI and audio post-processing. It is not a standalone DAW and not a VST plugin—it runs on exported MIDI and audio files when you ask Antigravity to clean them up, or directly from the command line.

- **No dependencies to install**: Uses Node.js `18+`, plus `ffmpeg` / `ffprobe` if you run audio commands. No `npm install`, no `pip install`.
- **Files on disk only**: Never hooks your audio interface, live MIDI recording, or a running DAW.
- **Nothing running in the background**: No daemon, no hooks, no MCP server. Antigravity only loads it when you need it.
- **Works with Cubase, FL Studio, Studio One, Ableton Live, and Reaper.**

---

## Why I Built This

A lot of time after recording goes into repetitive cleanup: nudging a late MIDI take back 20ms in the piano roll, deleting tiny mis-trigger ghost notes, splitting a piano chord sketch into three tracks, converting a messy folder of MP3/44.1k/96k stems to 48kHz/24-bit, checking loudness and stem lengths, then exporting WAV + tagged MP3 + a 30s hook clip one by one.

MusicGravity puts those tasks into plain CLI commands so you can either tell Antigravity what to do in chat or run them yourself.

| Common task | Doing it by hand in a DAW | With MusicGravity |
| :--- | :--- | :--- |
| Pull a late MIDI take forward by `-20ms` | Zoom in, select all, turn off snap, nudge by eye | `transform-midi --shift-ms -20` (< 1s) |
| Clean off-grid notes, wrong notes, ghost notes, wild velocity | Multiple piano roll passes + Logical Editor | Single `transform-midi` command (< 1s) |
| Split piano chords into Top / Inner / Bass tracks | Ctrl-click each voice, cut & paste across 3 tracks | `split-midi` (< 1s) |
| Convert 20 mixed stems (MP3/44.1k/96k) to 48kHz 24-bit WAV | Batch import/convert + rename duplicates by hand | `prep-audio` (seconds) |
| Check stem alignment, LUFS/True Peak/phase, export release files | Load meters + export 3 times + edit ID3 tags + cut hook | `release-qc` + `export-release` (seconds) |

---

## What It Does

### MIDI
- **Latency shift (`--shift-ms` / `--shift-ticks`)**: Reads the MIDI file's own BPM (or `--bpm` override) and PPQN to shift all notes earlier or later in milliseconds without flattening your groove. Notes never clamp below tick `0`.
- **Note cleanup (`transform-midi`)**: Grid quantize, 9-scale snap, velocity clamp or fixed velocity, humanize, transpose, legato, deduplicate overlapping notes, and drop short low-velocity ghost notes (`--drop-ghost-ticks`).
- **Voice splitting (`split-midi`)**: Splits a polyphonic chord track into `Top`, `Inner`, and `Bass` tracks, with optional GM Program Change presets (`lofi`, `strings`, `brass`, `synth`).

### Audio
- **Batch stem prep (`prep-audio`)**: Converts a folder of mixed audio into `48kHz / 24-bit WAV`, with optional LUFS normalization and collision-safe naming (`_2`, `_3`). *(Note: never pass `--trim` on bar-aligned multitrack stems—save `--trim` for one-shot samples.)*
- **Audio check (`audio-analyze`)**: Prints Integrated LUFS, True Peak (dBTP), LRA, sample rate, bit depth, duration, and clipping risk.
- **Basic DSP chains (`audio-fx`)**: Four starting-point chains (`vocal-clean`, `drum-punch`, `demo-master`, `lofi-warm`), plus fade-in/out and tempo ratio (`--tempo-ratio`).
- **Auto-slicing (`slice-audio`)**: Slices loops on a BPM/beat grid or cuts one-shots by silence detection, adding `5ms` fades so slices don't click.
- **Master & stem QC (`release-qc`)**: Checks loudness targets for `spotify` (`-14 LUFS`), `netease` (`-11 LUFS`), or `club` (`-9 LUFS`), True Peak, stereo phase correlation, lossy/silent files, and multitrack stem length alignment (warns if off by `>0.05s`).
- **Release export (`export-release`)**: Two-pass linear `loudnorm` `44.1kHz / 16-bit WAV`, `320kbps` MP3 with ID3v2 tags (`Title`, `Artist`, `Album`, `BPM`, `Key`), and a faded short-video hook clip.

### Open DAW Projects
- **Project packaging (`gen-project`)**: Packs processed MIDI (and optional `--audio` stems) straight into `.dawproject` (Cubase 14+, Studio One 6.5+, Bitwig 5+) or `.rpp` (Reaper) so you can open them directly.

---

## Install

### Option 1: Windows Installer (Easiest)
Download the 40 KB `MusicGravity-Setup.exe` and follow the 3-step visual guide on the project website:

**https://musicgravity.funcdle.win**

### Option 2: Manual Install (Windows / macOS / Linux)
1. Make sure **Node.js 18+** is installed. If you need audio commands, install **FFmpeg / FFprobe** too (on Windows: `winget install Gyan.FFmpeg`).
2. Copy the `MusicGravity/` folder into your Antigravity skills folder (no build step):
   - **Global (all projects)**: `~/.gemini/config/skills/MusicGravity/`
   - **Single workspace**: `<project>/.agents/skills/MusicGravity/`

---

## Usage

### In Antigravity Chat
Once installed, just tell Antigravity what you want in plain English—no need to memorize flags:

> "Shift `take.mid` earlier by 20ms, drop ghost notes under 20 ticks, and keep velocity between 60 and 110."

### Direct CLI Examples

#### 1. Fix MIDI recording latency (keep your groove)
```bash
node scripts/musicgravity.mjs transform-midi \
  --in take.mid --out take_fixed.mid \
  --shift-ms -20 --drop-ghost-ticks 20 --min-vel 60 --max-vel 110
```

#### 2. Quantize a rough MIDI take, snap to C minor, fix legato & overlaps
```bash
node scripts/musicgravity.mjs transform-midi \
  --in rough.mid --out clean.mid \
  --quantize 16 --root C --scale minor --legato --dedup
```

#### 3. Split piano chords into 3 string tracks and pack into `.dawproject`
```bash
node scripts/musicgravity.mjs split-midi --in piano.mid --out strings.mid --preset strings
node scripts/musicgravity.mjs gen-project --in strings.mid --out strings.dawproject
```

#### 4. Prep mixed stems or slice percussion one-shots
```bash
# Convert mixed stems to 48kHz / 24-bit WAV (do not use --trim on aligned multitrack stems)
node scripts/musicgravity.mjs prep-audio --in ./raw_stems --out ./pool_48k --sr 48000 --bits 24

# Cut one-shots by silence detection with 5ms anti-click fades
node scripts/musicgravity.mjs slice-audio --in ./perc_take.wav --out ./oneshots --mode silence --threshold -45
```

#### 5. Run QC and export release files
```bash
# Check if exported multitrack stems have matching lengths
node scripts/musicgravity.mjs release-qc --in ./exported_stems --mode stems

# Check master against NetEase (-11 LUFS) or Spotify (-14 LUFS)
node scripts/musicgravity.mjs release-qc --in ./master.wav --platform netease --mode master

# Export 44.1k/16-bit WAV + 320k tagged MP3 + 30s hook starting at 0:45
node scripts/musicgravity.mjs export-release \
  --in ./master.wav --out ./release \
  --title "Track Name" --artist "Artist" --bpm 120 --key "Am" \
  --lufs -11 --hook-start 45 --hook-dur 30
```

---

## Limits

- **What it handles**: Offline MIDI/audio file cleanup, batch conversion, QC checks, release packaging, and `.dawproject` / `.rpp` export.
- **What it does not do**: No live MIDI recording interception, no reading/writing closed project formats (`.cpr`, `.flp`, `.song`), and no loading third-party VST3 plugins.
