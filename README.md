# MusicGravity v2.0

On-demand audio post-processing, QC, delivery, DAW session builder, and lossless archiving plugin for Antigravity (AGY).

Website: https://musicgravity.funcdle.win

- **Zero npm dependencies**: Runs on standard Node.js (`18+`) and `ffmpeg`/`ffprobe`. No `npm install`, no `pip install`.
- **Post-processing only**: Never hooks into live audio drivers or running DAW processes.
- **Zero idle overhead**: No background daemons, no hooks, no MCP servers. Runs only when you ask for an audio task.
- **DAW-agnostic**: Works alongside Cubase, FL Studio, Studio One, Ableton Live, and Reaper.

---

## What It Solves

Finished mixing or recording, then stuck doing 40 minutes of housekeeping? Converting mixed stems to 48kHz/24-bit, finding fake-stereo tracks wasting disk space, hunting for clicks or clipping timestamps, exporting Hi-Res + dithered 16-bit + tagged MP3 + hook clip, organizing client delivery folders, or compressing old WAV projects to FLAC — MusicGravity turns each of those into one command.

---

## Commands (v2.0)

| Command | What It Does |
| :--- | :--- |
| `prep-audio` | Batch convert mixed audio folders to uniform WAV (`48kHz/24-bit`), sanitize filenames with collision-safe `_2`/`_3`, convert dual-mono tracks to true mono (`--fix-dual-mono`), move silent tracks to `_unused/` (`--move-silent`), and apply linear gain staging (`--gain-peak` / `--gain-rms`) without dynamic compression. |
| `release-qc` | Check masters (`spotify` -14 / `netease` -11 / `club` -9 LUFS) or multitrack stems (`±0.05s` alignment). Reports LUFS, True Peak, stereo phase, dual-mono, DC offset, abrupt start/end 2ms click risk, and exact clipping timestamps (`MM:SS.cc`). |
| `export-release` | Dynamic-safe release bundle (no `loudnorm` unless `--lufs` is passed): exports `48kHz/24-bit` Hi-Res WAV, `44.1kHz/16-bit` WAV with TPDF dither, `320kbps` MP3 with full ID3v2 tags (`ISRC`, `Composer`, `Copyright`, `BPM`, `Key`, Cover Art, `.lrc` lyrics), plus an Auto-Hook clip. |
| `slice-audio` | Slice loops by BPM/beat grid or cut one-shots by silence detection, with `5ms` anti-click fades. |
| `audio-analyze` | Inspect Integrated LUFS, True Peak (dBTP), LRA, sample rate, bit depth, duration, and clipping risk. |
| `compare-ref` | Objective A/B against a reference track: LUFS, True Peak, PLR (dynamics), 6-band frequency energy diffs (`20–60Hz` up to `6–20kHz`), and stereo width (low-end `<120Hz` mono focus + mid/high Side/Mid ratio). |
| `deliver-pack` | Auto-sort Full/Master, Inst/TV/Acapella, Stems, and Other files into numbered delivery folders (`01_Masters`..`04_Other`) and generate a `README_交付清单.md` report with audio specs. |
| `gen-project` | Build a ready-to-mix `.dawproject` (Cubase / Studio One / Bitwig) or `.rpp` (Reaper) from an audio stems folder, with automatic color-coded Bus Grouping (Drums, Bass, Vocals, Instruments, FX/Other) and exact clip lengths. |
| `archive-project` | Deduplicate sample folders via SHA-256 (`--mode dedup`), losslessly compress WAV projects to FLAC level 8 (`--mode pack`), and restore back to original WAV format (`--mode restore`). |

---

## Setup

### 1. Prerequisites
- **Node.js 18+**
- **FFmpeg / FFprobe** in `PATH`
  - Windows: `winget install Gyan.FFmpeg`
  - macOS: `brew install ffmpeg`

### 2. Install as an Antigravity (AGY) Skill / Plugin
Place `MusicGravity/` into your Antigravity skills directory:
- **Global**: `~/.gemini/config/skills/MusicGravity/`
- **Project-only**: `<project>/.agents/skills/MusicGravity/`

No build step or package installation is needed.

---

## Quick Examples

```bash
# 1. Prep raw stems: 48k/24b WAV, fix dual-mono, move silent tracks, peak-stage to -6 dBFS
node scripts/musicgravity.mjs prep-audio \
  --in ./raw_stems --out ./clean_stems \
  --sr 48000 --bits 24 --fix-dual-mono --move-silent --gain-peak -6

# 2. Deep QC on a master (NetEase -11 LUFS) or multitrack stems
node scripts/musicgravity.mjs release-qc --in ./master.wav --platform netease --mode master
node scripts/musicgravity.mjs release-qc --in ./clean_stems --mode stems

# 3. Export dynamic-safe release bundle (Hi-Res 48k/24b + TPDF 44.1k/16b + 320k MP3 + Auto-Hook)
node scripts/musicgravity.mjs export-release \
  --in ./master.wav --out ./release \
  --title "Midnight Drive" --artist "Artist" --bpm 120 --key "Am" \
  --isrc "CN-A01-26-00001" --cover ./cover.jpg --lyrics ./lyrics.lrc --auto-hook

# 4. Compare your master against a reference track
node scripts/musicgravity.mjs compare-ref --in ./master.wav --ref ./reference.wav

# 5. Organize multi-version client delivery folder + README_交付清单.md
node scripts/musicgravity.mjs deliver-pack \
  --in ./exports --out ./client_delivery --title "Midnight Drive" --artist "Artist" --bpm 120 --key "Am"

# 6. Build a color-coded Reaper or DAWproject session directly from stems
node scripts/musicgravity.mjs gen-project --audio ./clean_stems --out ./mix.rpp --bpm 120 --title "Midnight Drive"
node scripts/musicgravity.mjs gen-project --audio ./clean_stems --out ./mix.dawproject --bpm 120 --title "Midnight Drive"

# 7. Deduplicate a sample pack, or archive/restore a WAV project with lossless FLAC
node scripts/musicgravity.mjs archive-project --mode dedup --in ./samples --clean-names
node scripts/musicgravity.mjs archive-project --mode pack --in ./song_project --out ./song_archive --bpm 120 --key "Am"
node scripts/musicgravity.mjs archive-project --mode restore --in ./song_archive --out ./song_restored
```

---

## Scope

- **Handles**: Deterministic, batchable audio prep, QC, reference analysis, release packaging, client delivery bundles, open stem session generation, and lossless archiving.
- **Does not touch**: Live audio drivers, proprietary binary DAW files (`.cpr`, `.flp`, `.song`), or third-party VST3 plugins.
- **Chat usage**: Inside Antigravity (AGY), just describe what you need in plain language (e.g. *"QC `master.wav` for NetEase, compare it to `ref.wav`, then export a release pack with cover art"*).
