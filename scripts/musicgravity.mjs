#!/usr/bin/env node
/**
 * MusicGravity — Pure Post-Processing CLI for Independent Music Producers
 * Portable, zero-dependency (Node.js + optional FFmpeg/FFprobe for audio).
 *
 * MIDI Post-Processing:
 *   transform-midi   Latency compensation (--shift-ms / --shift-ticks), quantize, scale-snap,
 *                    velocity leveling, humanize, transpose, legato, dedup, ghost-note cleanup
 *   split-midi       Split polyphonic MIDI into Top / Inner / Bass tracks with GM Program Changes
 *
 * Audio Post-Processing:
 *   prep-audio       Batch stem prep (48kHz/24-bit WAV, LUFS, collision-safe naming)
 *   audio-analyze    Measure Integrated LUFS, True Peak (dBTP), LRA, SR, bit depth, clipping
 *   audio-fx         Foundational DSP presets (vocal-clean, drum-punch, demo-master, lofi-warm) + fades/tempo
 *   slice-audio      Auto-slice loops/one-shots by BPM grid or silence detection (with 5ms anti-click fades)
 *   release-qc       Streaming/Club master QC (LUFS, True Peak, stereo phase, lossy/silence check) & stem alignment
 *   export-release   Two-Pass Linear 44.1k/16b WAV + 320k ID3 MP3 + Hook snippet
 *
 * Project Packaging:
 *   gen-project      Package post-processed MIDI (+ optional audio stems) into .dawproject or .rpp
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync, spawnSync } from 'node:child_process';

const SAMPLE_EXTS = new Set(['.wav', '.flac', '.mp3', '.aif', '.aiff', '.ogg', '.m4a']);

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const tok = argv[i];
    if (tok.startsWith('--')) {
      const key = tok.slice(2);
      const next = argv[i + 1];
      if (!next || (next.startsWith('--') && !/^--\d/.test(next))) args[key] = true;
      else { args[key] = next; i++; }
    } else {
      args._.push(tok);
    }
  }
  return args;
}

function xmlEscape(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function requireBinary(bin, installHint) {
  const check = spawnSync(bin, ['-version'], { stdio: 'pipe' });
  if (check.error) throw new Error(`'${bin}' not found in PATH. ${installHint}`);
}

// ---------- MIDI Primitives ----------
function encodeVLQ(value) {
  let v = Math.max(0, Math.floor(value));
  const bytes = [v & 0x7f];
  v >>= 7;
  while (v > 0) { bytes.unshift((v & 0x7f) | 0x80); v >>= 7; }
  return bytes;
}

function readVLQ(buf, offset) {
  let val = 0, pos = offset;
  while (pos < buf.length) {
    const b = buf[pos++];
    val = (val << 7) | (b & 0x7f);
    if ((b & 0x80) === 0) break;
  }
  return { value: val, nextOffset: pos };
}

function uint32BE(n) { return [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff]; }
function uint16BE(n) { return [(n >>> 8) & 0xff, n & 0xff]; }

function metaText(typeByte, text) {
  const buf = Buffer.from(String(text), 'utf8');
  return [0xff, typeByte, ...encodeVLQ(buf.length), ...buf];
}

function buildTrackChunk(events) {
  const sorted = [...events].sort((a, b) => a.tick - b.tick);
  const data = [];
  let prevTick = 0;
  for (const ev of sorted) {
    const delta = Math.max(0, Math.round(ev.tick - prevTick));
    prevTick = ev.tick;
    data.push(...encodeVLQ(delta), ...ev.bytes);
  }
  data.push(0x00, 0xff, 0x2f, 0x00);
  return Buffer.from([0x4d, 0x54, 0x72, 0x6b, ...uint32BE(data.length), ...data]);
}

function parseMidiFile(buf) {
  if (buf.length < 14 || buf.toString('ascii', 0, 4) !== 'MThd') throw new Error('Invalid MIDI file: missing MThd header');
  const headerLen = buf.readUInt32BE(4);
  const format = buf.readUInt16BE(8);
  const numTracks = buf.readUInt16BE(10);
  const ppqn = buf.readUInt16BE(12);
  let pos = 8 + headerLen;
  const tracks = [];
  let detectedBpm = 120;
  let foundTempo = false;

  for (let t = 0; t < numTracks && pos + 8 <= buf.length; t++) {
    const tag = buf.toString('ascii', pos, pos + 4);
    const len = buf.readUInt32BE(pos + 4);
    pos += 8;
    const end = Math.min(buf.length, pos + len);
    if (tag !== 'MTrk') { pos = end; continue; }
    const events = [];
    let tick = 0, runningStatus = 0;
    while (pos < end) {
      const vlq = readVLQ(buf, pos);
      tick += vlq.value;
      pos = vlq.nextOffset;
      if (pos >= end) break;
      let status = buf[pos];
      if (status < 0x80) {
        if (!runningStatus) throw new Error('MIDI parse error: missing running status');
        status = runningStatus;
      } else {
        pos++;
        if (status < 0xf0) runningStatus = status;
      }
      if (status === 0xff) {
        const metaType = buf[pos++];
        const mLen = readVLQ(buf, pos);
        pos = mLen.nextOffset;
        const payload = [...buf.subarray(pos, pos + mLen.value)];
        pos += mLen.value;
        if (metaType === 0x51 && payload.length === 3 && !foundTempo) {
          const us = (payload[0] << 16) | (payload[1] << 8) | payload[2];
          if (us > 0) { detectedBpm = 60_000_000 / us; foundTempo = true; }
        }
        if (metaType !== 0x2f) events.push({ tick, bytes: [0xff, metaType, ...encodeVLQ(payload.length), ...payload] });
      } else if (status === 0xf0 || status === 0xf7) {
        const sLen = readVLQ(buf, pos);
        pos = sLen.nextOffset;
        const payload = [...buf.subarray(pos, pos + sLen.value)];
        pos += sLen.value;
        events.push({ tick, bytes: [status, ...encodeVLQ(payload.length), ...payload] });
      } else {
        const type = status & 0xf0;
        const d1 = buf[pos++];
        if (type === 0xc0 || type === 0xd0) events.push({ tick, bytes: [status, d1] });
        else events.push({ tick, bytes: [status, d1, buf[pos++]] });
      }
    }
    tracks.push(events);
    pos = end;
  }
  return { format, ppqn, detectedBpm, tracks };
}

const NOTE_OFFSETS = { C: 0, 'C#': 1, DB: 1, D: 2, 'D#': 3, EB: 3, E: 4, F: 5, 'F#': 6, GB: 6, G: 7, 'G#': 8, AB: 8, A: 9, 'A#': 10, BB: 10, B: 11 };
const SCALES = {
  chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  pentatonic_major: [0, 2, 4, 7, 9],
  pentatonic_minor: [0, 3, 5, 7, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  blues: [0, 3, 5, 6, 7, 10],
  harmonic_minor: [0, 2, 3, 5, 7, 8, 11]
};

function snapPitchToScale(pitch, rootPc, intervals) {
  const pc = (((pitch - rootPc) % 12) + 12) % 12;
  let bestDelta = 99;
  for (const iv of intervals) {
    let d = iv - pc;
    if (d > 6) d -= 12;
    if (d < -6) d += 12;
    if (Math.abs(d) < Math.abs(bestDelta)) bestDelta = d;
  }
  return Math.max(0, Math.min(127, pitch + bestDelta));
}

// ---------- 1. MIDI Post-Processing (Latency Shift + Quantize + Scale Snap + Cleanup) ----------
function cmdTransformMidi(args) {
  if (!args.in || !args.out) {
    throw new Error('Usage: transform-midi --in <in.mid> --out <out.mid> [--shift-ms -18] [--shift-ticks 0] [--bpm 120] [--quantize 16] [--root C --scale major] [--min-vel 1 --max-vel 127] [--fixed-vel 0] [--humanize-ticks 0] [--humanize-vel 0] [--transpose 0] [--legato] [--dedup] [--drop-ghost-ticks 20]');
  }
  const parsed = parseMidiFile(fs.readFileSync(args.in));
  const ppqn = parsed.ppqn;
  const bpm = args.bpm ? parseFloat(args.bpm) : parsed.detectedBpm;
  const shiftMs = args['shift-ms'] !== undefined ? parseFloat(args['shift-ms']) : 0;
  const msToTicks = shiftMs !== 0 ? Math.round((shiftMs / 1000) * (bpm / 60) * ppqn) : 0;
  const shiftTicks = (args['shift-ticks'] !== undefined ? parseInt(args['shift-ticks'], 10) : 0) + msToTicks;

  const quantDiv = args.quantize ? parseInt(args.quantize, 10) : 0;
  const gridTicks = quantDiv > 0 ? Math.round((ppqn * 4) / quantDiv) : 0;
  const doScale = Boolean(args.scale);
  const rootPc = NOTE_OFFSETS[(args.root || 'C').toUpperCase()] ?? 0;
  const scaleIntervals = SCALES[(args.scale || 'major').toLowerCase()];
  if (doScale && !scaleIntervals) throw new Error(`Unknown scale: ${args.scale}`);

  const humTicks = args['humanize-ticks'] ? parseInt(args['humanize-ticks'], 10) : 0;
  const humVel = args['humanize-vel'] ? parseInt(args['humanize-vel'], 10) : 0;
  const minVel = args['min-vel'] ? parseInt(args['min-vel'], 10) : 1;
  const maxVel = args['max-vel'] ? parseInt(args['max-vel'], 10) : 127;
  const fixedVel = args['fixed-vel'] ? parseInt(args['fixed-vel'], 10) : 0;
  const transpose = args.transpose ? parseInt(args.transpose, 10) : 0;
  const doLegato = Boolean(args.legato);
  const dedup = Boolean(args.dedup);
  const dropGhostTicks = args['drop-ghost-ticks'] ? parseInt(args['drop-ghost-ticks'], 10) : 0;

  let totalNotesIn = 0, totalNotesOut = 0;

  const outTrackChunks = parsed.tracks.map((events) => {
    const nonNote = [];
    const active = new Map();
    const notes = [];

    for (const ev of events) {
      const st = ev.bytes[0], type = st & 0xf0, ch = st & 0x0f;
      if (type === 0x90 && ev.bytes[2] > 0) {
        const key = `${ch}:${ev.bytes[1]}`;
        const list = active.get(key) || [];
        list.push({ ch, pitch: ev.bytes[1], vel: ev.bytes[2], start: ev.tick });
        active.set(key, list);
      } else if (type === 0x80 || (type === 0x90 && ev.bytes[2] === 0)) {
        const key = `${ch}:${ev.bytes[1]}`;
        const list = active.get(key);
        if (list && list.length > 0) {
          const open = list.shift();
          notes.push({ ...open, end: Math.max(open.start + 1, ev.tick) });
        }
      } else {
        nonNote.push(ev);
      }
    }

    totalNotesIn += notes.length;
    const transformed = [];
    const seen = new Set();

    for (const n of notes) {
      let dur = n.end - n.start;
      if (dropGhostTicks > 0 && dur < dropGhostTicks && n.vel < 20) continue;

      // 1. Apply latency compensation shift first (preserves natural human feel if not quantizing!)
      let start = Math.max(0, n.start + shiftTicks);
      // 2. Optional grid quantization
      if (gridTicks > 0) start = Math.round(start / gridTicks) * gridTicks;
      // 3. Optional humanize
      if (humTicks > 0) start = Math.max(0, start + Math.round((Math.random() * 2 - 1) * humTicks));

      let pitch = Math.max(0, Math.min(127, n.pitch + transpose));
      if (doScale && n.ch !== 9) pitch = snapPitchToScale(pitch, rootPc, scaleIntervals);

      let vel = fixedVel > 0 ? fixedVel : n.vel;
      if (humVel > 0 && fixedVel === 0) vel += Math.round((Math.random() * 2 - 1) * humVel);
      vel = Math.max(minVel, Math.min(maxVel, vel));

      if (dedup) {
        const sig = `${n.ch}:${pitch}:${start}`;
        if (seen.has(sig)) continue;
        seen.add(sig);
      }
      transformed.push({ ch: n.ch, pitch, vel, start, end: start + Math.max(1, dur) });
    }

    if (doLegato && transformed.length > 1) {
      transformed.sort((a, b) => a.start - b.start);
      for (let i = 0; i < transformed.length - 1; i++) {
        const next = transformed.find((x, idx) => idx > i && x.ch === transformed[i].ch && x.start > transformed[i].start);
        if (next) transformed[i].end = Math.max(transformed[i].start + 1, next.start - 5);
      }
    }

    const outEvents = [...nonNote];
    for (const n of transformed) {
      totalNotesOut++;
      outEvents.push({ tick: n.start, bytes: [0x90 | n.ch, n.pitch, n.vel] });
      outEvents.push({ tick: n.end, bytes: [0x80 | n.ch, n.pitch, 0] });
    }
    return buildTrackChunk(outEvents);
  });

  const header = Buffer.from([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, ...uint16BE(parsed.format), ...uint16BE(outTrackChunks.length), ...uint16BE(ppqn)]);
  const outBuf = Buffer.concat([header, ...outTrackChunks]);
  ensureDir(path.dirname(path.resolve(args.out)));
  fs.writeFileSync(args.out, outBuf);
  console.log(JSON.stringify({ ok: true, out: path.resolve(args.out), bpm: +bpm.toFixed(2), ppqn, shiftMs, shiftTicks, notesIn: totalNotesIn, notesOut: totalNotesOut, bytes: outBuf.length }, null, 2));
}

// ---------- 2. Polyphonic MIDI Voice Splitter ----------
const GM_PROGRAMS = {
  rhodes: [4, 'Electric Piano 1'], vibes: [11, 'Vibraphone'], bass: [33, 'Electric Bass (finger)'],
  synth_bass: [38, 'Synth Bass 1'], violin: [40, 'Violin'], cello: [42, 'Cello'],
  contrabass: [43, 'Contrabass'], strings: [48, 'String Ensemble 1'], horn: [60, 'French Horn'],
  brass: [61, 'Brass Section'], lead: [81, 'Lead 2 (sawtooth)'], pad: [89, 'Pad 2 (warm)']
};

function buildTrackInitEvents(ch, trackName, instName, program, vol = 100, pan = 64) {
  return [
    { tick: 0, bytes: metaText(0x03, trackName) },
    { tick: 0, bytes: metaText(0x04, instName) },
    { tick: 0, bytes: [0xc0 | (ch & 0x0f), program & 0x7f] },
    { tick: 0, bytes: [0xb0 | (ch & 0x0f), 7, vol] },
    { tick: 0, bytes: [0xb0 | (ch & 0x0f), 10, pan] }
  ];
}

function cmdSplitMidi(args) {
  if (!args.in || !args.out) throw new Error('Usage: split-midi --in <poly.mid> --out <split.mid> [--preset lofi|strings|brass|synth] [--window-ticks 30]');
  const parsed = parseMidiFile(fs.readFileSync(args.in));
  const win = parseInt(args['window-ticks'] || '30', 10);
  const metaEvs = [], allNotes = [];
  let skippedDrumNotes = 0;

  for (const trk of parsed.tracks) {
    const active = new Map();
    for (const ev of trk) {
      const st = ev.bytes[0], type = st & 0xf0, ch = st & 0x0f;
      if (st === 0xff && (ev.bytes[1] === 0x51 || ev.bytes[1] === 0x58 || ev.bytes[1] === 0x06)) metaEvs.push(ev);
      else if (type === 0x90 && ev.bytes[2] > 0) {
        if (ch === 9) { skippedDrumNotes++; continue; }
        const k = `${ch}:${ev.bytes[1]}`;
        const list = active.get(k) || [];
        list.push({ ch, pitch: ev.bytes[1], vel: ev.bytes[2], start: ev.tick });
        active.set(k, list);
      } else if ((type === 0x80 || (type === 0x90 && ev.bytes[2] === 0)) && ch !== 9) {
        const k = `${ch}:${ev.bytes[1]}`;
        const list = active.get(k);
        if (list && list.length > 0) {
          const o = list.shift();
          allNotes.push({ ...o, end: Math.max(o.start + 1, ev.tick) });
        }
      }
    }
  }

  allNotes.sort((a, b) => a.start - b.start || a.pitch - b.pitch);
  const clusters = [];
  for (const n of allNotes) {
    const last = clusters[clusters.length - 1];
    if (last && Math.abs(n.start - last.anchor) <= win) last.notes.push(n);
    else clusters.push({ anchor: n.start, notes: [n] });
  }

  const presetMap = {
    lofi:    { top: GM_PROGRAMS.vibes,  inner: GM_PROGRAMS.rhodes,  bass: GM_PROGRAMS.bass },
    strings: { top: GM_PROGRAMS.violin, inner: GM_PROGRAMS.strings, bass: GM_PROGRAMS.cello },
    brass:   { top: GM_PROGRAMS.horn,   inner: GM_PROGRAMS.brass,   bass: GM_PROGRAMS.contrabass },
    synth:   { top: GM_PROGRAMS.lead,   inner: GM_PROGRAMS.pad,     bass: GM_PROGRAMS.synth_bass }
  };
  const vp = presetMap[String(args.preset || 'lofi').toLowerCase()] || presetMap.lofi;
  const topEvs   = buildTrackInitEvents(0, `Top Voice - ${vp.top[1]}`,     vp.top[1],   vp.top[0],   92, 72);
  const innerEvs = buildTrackInitEvents(1, `Inner Voices - ${vp.inner[1]}`, vp.inner[1], vp.inner[0], 88, 56);
  const bassEvs  = buildTrackInitEvents(2, `Bass Voice - ${vp.bass[1]}`,   vp.bass[1],  vp.bass[0],  104, 64);
  let counts = { top: 0, inner: 0, bass: 0 };

  for (const cl of clusters) {
    cl.notes.sort((a, b) => a.pitch - b.pitch);
    if (cl.notes.length === 1) {
      const n = cl.notes[0];
      topEvs.push({ tick: n.start, bytes: [0x90, n.pitch, n.vel] }, { tick: n.end, bytes: [0x80, n.pitch, 0] });
      counts.top++;
    } else {
      const low = cl.notes[0], high = cl.notes[cl.notes.length - 1];
      bassEvs.push({ tick: low.start, bytes: [0x92, low.pitch, low.vel] }, { tick: low.end, bytes: [0x82, low.pitch, 0] });
      topEvs.push({ tick: high.start, bytes: [0x90, high.pitch, high.vel] }, { tick: high.end, bytes: [0x80, high.pitch, 0] });
      counts.bass++; counts.top++;
      for (let i = 1; i < cl.notes.length - 1; i++) {
        const mid = cl.notes[i];
        innerEvs.push({ tick: mid.start, bytes: [0x91, mid.pitch, mid.vel] }, { tick: mid.end, bytes: [0x81, mid.pitch, 0] });
        counts.inner++;
      }
    }
  }

  const tracks = [buildTrackChunk([{ tick: 0, bytes: metaText(0x03, 'Split Voices Meta') }, ...metaEvs]), buildTrackChunk(topEvs), buildTrackChunk(innerEvs), buildTrackChunk(bassEvs)];
  const header = Buffer.from([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 1, ...uint16BE(tracks.length), ...uint16BE(parsed.ppqn)]);
  const outPath = path.resolve(args.out);
  ensureDir(path.dirname(outPath));
  fs.writeFileSync(outPath, Buffer.concat([header, ...tracks]));
  const warnings = allNotes.length === 0 ? ['No melodic (non-drum) notes found to split; Channel 10 drum notes are skipped.'] : [];
  console.log(JSON.stringify({ ok: true, out: outPath, totalNotes: allNotes.length, skippedDrumNotes, clusters: clusters.length, counts, warnings }, null, 2));
}

// ---------- 3. Audio Analysis, DSP, Slicing, Prep, QC & Release Export ----------
function analyzeOneAudio(filePath) {
  const probeRaw = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=codec_name,sample_rate,channels,bits_per_sample,duration:format=duration', '-of', 'json', filePath], { encoding: 'utf8' });
  const pj = JSON.parse(probeRaw);
  const st = pj.streams?.[0] || {};
  const dur = parseFloat(st.duration || pj.format?.duration || '0');
  const ln = spawnSync('ffmpeg', ['-i', filePath, '-af', 'loudnorm=I=-14:TP=-1.0:LRA=11:print_format=json', '-f', 'null', '-'], { encoding: 'utf8' });
  const jsonMatch = (ln.stderr || '').match(/\{[\s\S]*"input_i"[\s\S]*\}/);
  let lufs = null, truePeak = null, lra = null;
  if (jsonMatch) {
    try {
      const m = JSON.parse(jsonMatch[0]);
      lufs = parseFloat(m.input_i);
      truePeak = parseFloat(m.input_tp);
      lra = parseFloat(m.input_lra);
    } catch { /* ignore */ }
  }
  return {
    file: path.basename(filePath), path: path.resolve(filePath), codec: st.codec_name || 'unknown',
    sampleRate: Number(st.sample_rate || 0), channels: Number(st.channels || 0), bits: Number(st.bits_per_sample || 0),
    durationSec: +dur.toFixed(2), integratedLufs: lufs, truePeakDbtp: truePeak, loudnessRangeLu: lra,
    clippingRisk: truePeak !== null && Number.isFinite(truePeak) ? truePeak >= -0.1 : false
  };
}

function cmdAudioAnalyze(args) {
  if (!args.in) throw new Error('Usage: audio-analyze --in <file_or_dir>');
  requireBinary('ffprobe', 'Install FFmpeg via: winget install Gyan.FFmpeg');
  requireBinary('ffmpeg', 'Install FFmpeg via: winget install Gyan.FFmpeg');
  const target = path.resolve(args.in);
  const files = fs.statSync(target).isDirectory()
    ? fs.readdirSync(target).filter((f) => SAMPLE_EXTS.has(path.extname(f).toLowerCase())).map((f) => path.join(target, f))
    : [target];
  console.log(JSON.stringify({ ok: true, count: files.length, reports: files.map(analyzeOneAudio) }, null, 2));
}

function cmdAudioFx(args) {
  if (!args.in || !args.out) throw new Error('Usage: audio-fx --in <in.wav> --out <out.wav> [--preset vocal-clean|drum-punch|demo-master|lofi-warm] [--lufs -14] [--fade-in 0.02] [--fade-out 0.1] [--tempo-ratio 1.0]');
  requireBinary('ffmpeg', 'Install FFmpeg via: winget install Gyan.FFmpeg');
  const inPath = path.resolve(args.in), outPath = path.resolve(args.out);
  const preset = args.preset ? String(args.preset).toLowerCase() : null;
  const sr = parseInt(args.sr || '48000', 10), bits = parseInt(args.bits || '24', 10);
  const codec = bits === 16 ? 'pcm_s16le' : bits === 32 ? 'pcm_f32le' : 'pcm_s24le';
  const filters = [];

  if (args['tempo-ratio']) {
    const r = parseFloat(args['tempo-ratio']);
    if (r < 0.5 || r > 2.0) throw new Error('--tempo-ratio must be between 0.5 and 2.0');
    filters.push(`atempo=${r}`);
  }
  if (preset === 'vocal-clean') filters.push('highpass=f=85', 'equalizer=f=280:t=q:w=1.2:g=-2.5', 'equalizer=f=3800:t=q:w=1.0:g=2.0', 'acompressor=threshold=-18dB:ratio=3:attack=10:release=120:makeup=2');
  else if (preset === 'drum-punch') filters.push('highpass=f=32', 'equalizer=f=65:t=q:w=1.0:g=2.0', 'equalizer=f=400:t=q:w=1.4:g=-2.0', 'acompressor=threshold=-14dB:ratio=4:attack=15:release=80:makeup=2');
  else if (preset === 'demo-master') filters.push('highpass=f=28', 'acompressor=threshold=-12dB:ratio=2:attack=20:release=180:makeup=1', `loudnorm=I=${args.lufs || -14}:TP=-1.0:LRA=9`);
  else if (preset === 'lofi-warm') filters.push('highpass=f=60', 'lowpass=f=6500', 'equalizer=f=180:t=q:w=1.0:g=2.5', 'acompressor=threshold=-16dB:ratio=3:attack=12:release=140');

  if (args.lufs && preset !== 'demo-master') filters.push(`loudnorm=I=${parseFloat(args.lufs)}:TP=-1.0:LRA=11`);
  if (args['fade-in']) filters.push(`afade=t=in:st=0:d=${parseFloat(args['fade-in'])}`);
  if (args['fade-out']) {
    const d = parseFloat(args['fade-out']);
    const totalDur = parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', inPath], { encoding: 'utf8' }).trim() || '0');
    if (totalDur > d) filters.push(`afade=t=out:st=${(totalDur - d).toFixed(3)}:d=${d}`);
  }

  ensureDir(path.dirname(outPath));
  const ffArgs = ['-y', '-i', inPath];
  if (filters.length > 0) ffArgs.push('-af', filters.join(','));
  ffArgs.push('-ar', String(sr), '-c:a', codec, outPath);
  execFileSync('ffmpeg', ffArgs, { stdio: 'pipe' });
  console.log(JSON.stringify({ ok: true, out: outPath, preset, filters, sr, codec }, null, 2));
}

function cmdPrepAudio(args) {
  if (!args.in || !args.out) throw new Error('Usage: prep-audio --in <inputDir> --out <outputDir> [--sr 48000] [--bits 24] [--lufs -14] [--trim] [--prefix <str>] [--dry-run]');
  const dryRun = Boolean(args['dry-run']);
  if (!dryRun) requireBinary('ffmpeg', 'Install FFmpeg via: winget install Gyan.FFmpeg');
  const inDir = path.resolve(args.in), outDir = path.resolve(args.out);
  const sr = parseInt(args.sr || '48000', 10), bits = parseInt(args.bits || '24', 10);
  const codec = bits === 16 ? 'pcm_s16le' : bits === 32 ? 'pcm_f32le' : 'pcm_s24le';
  const lufs = args.lufs !== undefined ? parseFloat(args.lufs) : null;
  const doTrim = Boolean(args.trim), prefix = args.prefix || '';
  const files = fs.readdirSync(inDir).filter((f) => SAMPLE_EXTS.has(path.extname(f).toLowerCase()));
  if (!dryRun) ensureDir(outDir);

  const usedNames = new Map(), results = [];
  for (const f of files) {
    let cleanBase = path.basename(f, path.extname(f)).replace(/[^a-zA-Z0-9_\-\u4e00-\u9fa5]+/g, '_').replace(/^_+|_+$/g, '') || 'audio';
    const count = (usedNames.get(cleanBase.toLowerCase()) || 0) + 1;
    usedNames.set(cleanBase.toLowerCase(), count);
    if (count > 1) cleanBase = `${cleanBase}_${count}`;
    const outFile = path.join(outDir, `${prefix}${cleanBase}.wav`);
    const filters = [];
    if (doTrim) filters.push('silenceremove=start_periods=1:start_threshold=-55dB:detection=peak');
    if (lufs !== null && !Number.isNaN(lufs)) filters.push(`loudnorm=I=${lufs}:TP=-1.0:LRA=11`);
    const ffArgs = ['-y', '-i', path.join(inDir, f)];
    if (filters.length > 0) ffArgs.push('-af', filters.join(','));
    ffArgs.push('-ar', String(sr), '-c:a', codec, outFile);
    if (!dryRun) execFileSync('ffmpeg', ffArgs, { stdio: 'pipe' });
    results.push({ input: f, output: outFile, filters, dryRun });
  }
  const warnings = doTrim ? ['--trim shifts bar alignment on multitrack stems; reserve for one-shots.'] : [];
  console.log(JSON.stringify({ ok: true, count: results.length, sr, codec, warnings, results }, null, 2));
}

function cmdSliceAudio(args) {
  if (!args.in || !args.out) throw new Error('Usage: slice-audio --in <audio.wav> --out <outDir> --mode grid|silence [--bpm 120 --beats 4] [--threshold -45 --min-dur 0.1]');
  requireBinary('ffmpeg', 'Install FFmpeg via: winget install Gyan.FFmpeg');
  requireBinary('ffprobe', 'Install FFmpeg via: winget install Gyan.FFmpeg');
  const inPath = path.resolve(args.in), outDir = path.resolve(args.out), mode = String(args.mode || 'grid').toLowerCase();
  ensureDir(outDir);
  const totalDur = parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', inPath], { encoding: 'utf8' }).trim() || '0');
  if (!Number.isFinite(totalDur) || totalDur <= 0) throw new Error('Could not determine audio duration');

  const segments = [];
  if (mode === 'grid') {
    const bpm = parseFloat(args.bpm || '120'), beats = parseFloat(args.beats || '4');
    const segDur = (60 / bpm) * beats;
    for (let st = 0; st + 0.05 < totalDur; st += segDur) segments.push({ start: st, end: Math.min(totalDur, st + segDur) });
  } else if (mode === 'silence') {
    const thresh = parseFloat(args.threshold || '-45'), minSil = parseFloat(args['min-silence'] || '0.12'), minDur = parseFloat(args['min-dur'] || '0.1');
    const sd = spawnSync('ffmpeg', ['-i', inPath, '-af', `silencedetect=noise=${thresh}dB:d=${minSil}`, '-f', 'null', '-'], { encoding: 'utf8' });
    const silEvents = [...(sd.stderr || '').matchAll(/silence_(start|end):\s*(-?[\d.]+)/g)].map((m) => ({ kind: m[1], t: Math.max(0, parseFloat(m[2])) }));
    let cursor = 0, inSilence = false;
    for (const ev of silEvents) {
      if (ev.kind === 'start') { if (!inSilence && ev.t - cursor >= minDur) segments.push({ start: cursor, end: ev.t }); inSilence = true; }
      else { cursor = ev.t; inSilence = false; }
    }
    if (!inSilence && totalDur - cursor >= minDur) segments.push({ start: cursor, end: totalDur });
  } else throw new Error(`Unknown --mode '${mode}'. Use: grid | silence`);

  const baseName = path.basename(inPath, path.extname(inPath)).replace(/[^a-zA-Z0-9_\-\u4e00-\u9fa5]+/g, '_');
  const slices = [];
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i], dur = seg.end - seg.start;
    if (dur < 0.02) continue;
    const fade = Math.min(0.005, dur / 4);
    const outFile = path.join(outDir, `${baseName}_slice_${String(i + 1).padStart(2, '0')}.wav`);
    execFileSync('ffmpeg', ['-y', '-ss', seg.start.toFixed(4), '-t', dur.toFixed(4), '-i', inPath, '-af', `afade=t=in:st=0:d=${fade.toFixed(4)},afade=t=out:st=${Math.max(0, dur - fade).toFixed(4)}:d=${fade.toFixed(4)}`, '-ar', '48000', '-c:a', 'pcm_s24le', outFile], { stdio: 'pipe' });
    slices.push({ index: i + 1, startSec: +seg.start.toFixed(3), durationSec: +dur.toFixed(3), file: outFile });
  }
  console.log(JSON.stringify({ ok: true, mode, totalDurSec: +totalDur.toFixed(3), count: slices.length, slices }, null, 2));
}

function cmdReleaseQc(args) {
  if (!args.in) throw new Error('Usage: release-qc --in <wav_or_stems_dir> [--platform spotify|netease|club] [--mode master|stems]');
  requireBinary('ffprobe', 'Install FFmpeg via: winget install Gyan.FFmpeg');
  requireBinary('ffmpeg', 'Install FFmpeg via: winget install Gyan.FFmpeg');
  const platform = String(args.platform || 'spotify').toLowerCase(), mode = String(args.mode || 'master').toLowerCase();
  const targets = { spotify: { targetLufs: -14, tol: 2.0, maxTp: -1.0 }, netease: { targetLufs: -11, tol: 2.0, maxTp: -1.0 }, club: { targetLufs: -9, tol: 2.0, maxTp: -0.5 } }[platform] || { targetLufs: -14, tol: 2.0, maxTp: -1.0 };
  const target = path.resolve(args.in);
  const files = fs.statSync(target).isDirectory()
    ? fs.readdirSync(target).filter((f) => SAMPLE_EXTS.has(path.extname(f).toLowerCase())).map((f) => path.join(target, f))
    : [target];

  const items = files.map((f) => {
    const info = analyzeOneAudio(f);
    let avgPhase = null;
    if (info.channels >= 2) {
      const ph = spawnSync('ffmpeg', ['-i', f, '-af', 'aphasemeter=video=0,ametadata=print:key=lavfi.aphasemeter.phase', '-f', 'null', '-'], { encoding: 'utf8' });
      const vals = [...(ph.stderr || '').matchAll(/lavfi\.aphasemeter\.phase=([-\d.]+)/g)].map((m) => parseFloat(m[1])).filter((v) => !Number.isNaN(v));
      if (vals.length > 0) avgPhase = +(vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(3);
    }
    const issues = [];
    if (info.sampleRate < 44100) issues.push(`Low sample rate (${info.sampleRate} Hz < 44100 Hz)`);
    if (mode === 'master' && /^(mp3|aac|vorbis|opus)$/i.test(info.codec)) issues.push(`Lossy codec (${info.codec}); deliver WAV/FLAC for master`);
    if (info.integratedLufs === null || !Number.isFinite(info.integratedLufs) || info.integratedLufs < -60) issues.push('Silent or near-silent audio (< -60 LUFS)');
    else if (mode === 'master' && Math.abs(info.integratedLufs - targets.targetLufs) > targets.tol) issues.push(`LUFS ${info.integratedLufs} outside ${platform} target (${targets.targetLufs} ±${targets.tol})`);
    if (info.truePeakDbtp !== null && Number.isFinite(info.truePeakDbtp) && info.truePeakDbtp > targets.maxTp) issues.push(`True Peak ${info.truePeakDbtp} dBTP > ${targets.maxTp} dBTP`);
    if (avgPhase !== null && avgPhase < 0) issues.push(`Negative stereo phase (${avgPhase}) — mono cancellation risk`);
    return { ...info, avgStereoPhase: avgPhase, pass: issues.length === 0, issues };
  });

  const globalIssues = [];
  if (mode === 'stems' && items.length > 1) {
    const spread = +(Math.max(...items.map((i) => i.durationSec)) - Math.min(...items.map((i) => i.durationSec))).toFixed(3);
    if (spread > 0.05) globalIssues.push(`Multitrack stem length mismatch (spread = ${spread}s > 0.05s)`);
    const srs = new Set(items.map((i) => i.sampleRate));
    if (srs.size > 1) globalIssues.push(`Mixed sample rates across stems: ${[...srs].join(', ')} Hz`);
  }
  console.log(JSON.stringify({ ok: true, mode, platform, target: targets, allPass: globalIssues.length === 0 && items.every((i) => i.pass), globalIssues, items }, null, 2));
}

function cmdExportRelease(args) {
  if (!args.in || !args.out) throw new Error('Usage: export-release --in <master.wav> --out <dir> --title "Song" [--artist "Artist"] [--bpm 120] [--key "Am"] [--lufs -14] [--hook-start 0 --hook-dur 30]');
  requireBinary('ffmpeg', 'Install FFmpeg via: winget install Gyan.FFmpeg');
  requireBinary('ffprobe', 'Install FFmpeg via: winget install Gyan.FFmpeg');
  const inPath = path.resolve(args.in), outDir = path.resolve(args.out);
  ensureDir(outDir);
  const title = args.title || path.basename(inPath, path.extname(inPath)), artist = args.artist || 'Independent Artist', album = args.album || title, year = args.year || String(new Date().getFullYear());
  const lufs = parseFloat(args.lufs || '-14'), safeBase = title.replace(/[<>:"/\\|?*]+/g, '_').replace(/\s+/g, '_');
  const totalDur = parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', inPath], { encoding: 'utf8' }).trim() || '0');

  const wavOut = path.join(outDir, `${safeBase}_Streaming_44k16b.wav`);
  const pass1 = spawnSync('ffmpeg', ['-i', inPath, '-af', `loudnorm=I=${lufs}:TP=-1.0:LRA=9:print_format=json`, '-f', 'null', '-'], { encoding: 'utf8' });
  const mJson = (pass1.stderr || '').match(/\{[\s\S]*"input_i"[\s\S]*\}/);
  let loudFilter = `loudnorm=I=${lufs}:TP=-1.0:LRA=9`, loudMode = 'single-pass';
  if (mJson) {
    try {
      const m = JSON.parse(mJson[0]);
      if (Number.isFinite(parseFloat(m.input_i)) && Number.isFinite(parseFloat(m.input_tp))) {
        loudFilter = `loudnorm=I=${lufs}:TP=-1.0:LRA=9:measured_I=${m.input_i}:measured_LRA=${m.input_lra}:measured_TP=${m.input_tp}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`;
        loudMode = 'two-pass-linear';
      }
    } catch { /* fallback */ }
  }
  execFileSync('ffmpeg', ['-y', '-i', inPath, '-af', loudFilter, '-ar', '44100', '-c:a', 'pcm_s16le', wavOut], { stdio: 'pipe' });

  const mp3Out = path.join(outDir, `${safeBase}_Preview_320k.mp3`);
  const metaArgs = ['-metadata', `title=${title}`, '-metadata', `artist=${artist}`, '-metadata', `album=${album}`, '-metadata', `date=${year}`];
  if (args.bpm) metaArgs.push('-metadata', `TBPM=${args.bpm}`);
  if (args.key) metaArgs.push('-metadata', `TKEY=${args.key}`);
  execFileSync('ffmpeg', ['-y', '-i', wavOut, '-c:a', 'libmp3lame', '-b:a', '320k', '-id3v2_version', '3', ...metaArgs, mp3Out], { stdio: 'pipe' });

  const warnings = [], reqStart = parseFloat(args['hook-start'] || '0');
  const hookStart = Math.max(0, Math.min(Math.max(0, totalDur - 0.5), reqStart));
  if (reqStart > totalDur - 0.5) warnings.push(`--hook-start (${reqStart}s) clamped to ${hookStart.toFixed(2)}s`);
  const hookDur = Math.max(0.5, Math.min(totalDur - hookStart, parseFloat(args['hook-dur'] || '30')));
  const fade = Math.min(0.5, hookDur / 5);
  const hookOut = path.join(outDir, `${safeBase}_Hook_${Math.round(hookDur)}s.mp3`);
  execFileSync('ffmpeg', ['-y', '-ss', hookStart.toFixed(3), '-t', hookDur.toFixed(3), '-i', wavOut, '-af', `afade=t=in:st=0:d=${fade.toFixed(3)},afade=t=out:st=${Math.max(0, hookDur - fade).toFixed(3)}:d=${fade.toFixed(3)}`, '-c:a', 'libmp3lame', '-b:a', '320k', ...metaArgs, hookOut], { stdio: 'pipe' });
  console.log(JSON.stringify({ ok: true, outDir, lufs, loudMode, warnings, deliverables: { streamingWav: wavOut, previewMp3: mp3Out, hookSnippet: hookOut } }, null, 2));
}

// ---------- 4. Open DAW Project Packager (.dawproject & .rpp) ----------
const CRC32_TABLE = (() => {
  const tbl = new Uint32Array(256);
  for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1); tbl[i] = c >>> 0; }
  return tbl;
})();
function crc32(buf) { let c = 0xffffffff; for (let i = 0; i < buf.length; i++) c = CRC32_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

function buildZipBuffer(entries) {
  const localParts = [], centralParts = [];
  let offset = 0;
  for (const ent of entries) {
    const nameBuf = Buffer.from(ent.name.replace(/\\/g, '/'), 'utf8');
    const raw = Buffer.isBuffer(ent.data) ? ent.data : Buffer.from(String(ent.data), 'utf8');
    const comp = zlib.deflateRawSync(raw), crc = crc32(raw);
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6); lh.writeUInt16LE(8, 8);
    lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(nameBuf.length, 26);
    localParts.push(lh, nameBuf, comp);
    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt16LE(20, 4); cd.writeUInt16LE(20, 6); cd.writeUInt16LE(0x0800, 8); cd.writeUInt16LE(8, 10);
    cd.writeUInt32LE(crc, 16); cd.writeUInt32LE(comp.length, 20); cd.writeUInt32LE(raw.length, 24); cd.writeUInt16LE(nameBuf.length, 28); cd.writeUInt32LE(offset, 42);
    centralParts.push(cd, nameBuf);
    offset += lh.length + nameBuf.length + comp.length;
  }
  const centralBuf = Buffer.concat(centralParts), eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); eocd.writeUInt16LE(entries.length, 8); eocd.writeUInt16LE(entries.length, 10); eocd.writeUInt32LE(centralBuf.length, 12); eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...localParts, centralBuf, eocd]);
}

function cmdGenProject(args) {
  if (!args.in || !args.out) throw new Error('Usage: gen-project --in <processed.mid> --out <song.dawproject|song.rpp> [--format dawproject|rpp] [--title "Song"] [--audio <stemsDir>]');
  const parsed = parseMidiFile(fs.readFileSync(path.resolve(args.in)));
  const outPath = path.resolve(args.out), ext = path.extname(outPath).toLowerCase();
  const format = String(args.format || (ext === '.rpp' ? 'rpp' : 'dawproject')).toLowerCase();
  const ppqn = parsed.ppqn || 480, bpm = +parsed.detectedBpm.toFixed(2);
  let tsNum = 4, tsDen = 4;
  const markers = [], noteTracks = [];

  for (let ti = 0; ti < parsed.tracks.length; ti++) {
    let trackName = `Track ${ti + 1}`, channel = 0;
    const active = new Map(), notes = [];
    for (const ev of parsed.tracks[ti]) {
      const b = ev.bytes;
      if (b[0] === 0xff) {
        let len = 0, idx = 2;
        while (idx < b.length) { const x = b[idx++]; len = (len << 7) | (x & 0x7f); if ((x & 0x80) === 0) break; }
        const payload = Buffer.from(b.slice(idx, idx + len));
        if (b[1] === 0x03 && payload.length > 0) trackName = payload.toString('utf8');
        else if (b[1] === 0x06 && payload.length > 0) markers.push({ beat: +(ev.tick / ppqn).toFixed(4), name: payload.toString('utf8') });
        else if (b[1] === 0x58 && payload.length >= 2) { tsNum = payload[0]; tsDen = 1 << payload[1]; }
      } else {
        const type = b[0] & 0xf0, ch = b[0] & 0x0f;
        if (type === 0x90 && b[2] > 0) {
          channel = ch; const k = `${ch}:${b[1]}`; const list = active.get(k) || [];
          list.push({ ch, key: b[1], vel: b[2], startTick: ev.tick }); active.set(k, list);
        } else if (type === 0x80 || (type === 0x90 && b[2] === 0)) {
          const k = `${ch}:${b[1]}`; const list = active.get(k);
          if (list && list.length > 0) {
            const o = list.shift();
            notes.push({ ch: o.ch, key: o.key, vel: o.vel, startBeat: +(o.startTick / ppqn).toFixed(5), durBeat: +(Math.max(1, ev.tick - o.startTick) / ppqn).toFixed(5), startTick: o.startTick, durTick: Math.max(1, ev.tick - o.startTick) });
          }
        }
      }
    }
    if (notes.length > 0) {
      notes.sort((a, b) => a.startTick - b.startTick || a.key - b.key);
      noteTracks.push({ name: trackName, channel, notes, durationBeats: Math.ceil(Math.max(...notes.map((n) => n.startBeat + n.durBeat)) / 4) * 4 });
    }
  }

  ensureDir(path.dirname(outPath));
  const title = args.title || path.basename(outPath, ext), artist = args.artist || 'Independent Producer';

  if (format === 'dawproject') {
    const palette = ['#4A90E2', '#50C878', '#E28A4A', '#D9534F', '#9B59B6'];
    const structTracks = [`    <Track contentType="audio" loaded="true" id="id_master" name="Master"><Channel audioChannels="2" role="master" id="id_ch_master"><Volume unit="linear" value="1.0" id="id_vol_master"/><Pan unit="normalized" value="0.5" id="id_pan_master"/></Channel></Track>`];
    const lanes = [], zipEntries = [];
    noteTracks.forEach((trk, idx) => {
      const tid = `id_trk_n${idx + 1}`;
      structTracks.push(`    <Track contentType="notes" loaded="true" id="${tid}" name="${xmlEscape(trk.name)}" color="${palette[idx % palette.length]}"><Channel audioChannels="2" destination="id_ch_master" role="regular" id="id_ch_n${idx + 1}"><Volume unit="linear" value="0.85" id="id_vol_n${idx + 1}"/><Pan unit="normalized" value="0.5" id="id_pan_n${idx + 1}"/></Channel></Track>`);
      const notesXml = trk.notes.map((n) => `            <Note time="${n.startBeat}" duration="${n.durBeat}" channel="${n.ch}" key="${n.key}" vel="${(n.vel / 127).toFixed(4)}" rel="0.0"/>`).join('\n');
      lanes.push(`      <Lanes track="${tid}"><Clips><Clip name="${xmlEscape(trk.name)}" time="0.0" duration="${trk.durationBeats}.0"><Notes>\n${notesXml}\n            </Notes></Clip></Clips></Lanes>`);
    });
    const markersXml = markers.length > 0 ? `    <Markers>\n${markers.map((m) => `      <Marker time="${m.beat}" name="${xmlEscape(m.name)}"/>`).join('\n')}\n    </Markers>\n` : '';
    const projectXml = `<?xml version="1.0" encoding="UTF-8"?>\n<Project version="1.0">\n  <Application name="MusicGravity" version="1.0"/>\n  <Transport><Tempo max="666.0" min="20.0" unit="bpm" value="${bpm}" id="id_tempo" name="Tempo"/><TimeSignature denominator="${tsDen}" numerator="${tsNum}" id="id_ts"/></Transport>\n  <Structure>\n${structTracks.join('\n')}\n  </Structure>\n  <Arrangement id="id_arr">\n${markersXml}    <Lanes timeUnit="beats">\n${lanes.join('\n')}\n    </Lanes>\n  </Arrangement>\n</Project>\n`;
    const metaXml = `<?xml version="1.0" encoding="UTF-8"?>\n<MetaData><Title>${xmlEscape(title)}</Title><Artist>${xmlEscape(artist)}</Artist><Comment>Generated by MusicGravity</Comment></MetaData>\n`;
    zipEntries.unshift({ name: 'metadata.xml', data: metaXml }, { name: 'project.xml', data: projectXml });
    const zipBuf = buildZipBuffer(zipEntries);
    fs.writeFileSync(outPath, zipBuf);
    console.log(JSON.stringify({ ok: true, format: 'dawproject', out: outPath, bytes: zipBuf.length, bpm, noteTracks: noteTracks.length, markers: markers.length }, null, 2));
  } else if (format === 'rpp') {
    const secPerBeat = 60 / bpm;
    const markerLines = markers.map((m, i) => `  MARKER ${i + 1} ${(m.beat * secPerBeat).toFixed(6)} "${m.name.replace(/"/g, '')}" 0 0 1 R`).join('\n');
    const trackBlocks = noteTracks.map((trk) => {
      const evs = [];
      for (const n of trk.notes) {
        evs.push({ tick: n.startTick, st: (0x90 | n.ch).toString(16), d1: n.key.toString(16).padStart(2, '0'), d2: n.vel.toString(16).padStart(2, '0') });
        evs.push({ tick: n.startTick + n.durTick, st: (0x80 | n.ch).toString(16), d1: n.key.toString(16).padStart(2, '0'), d2: '00' });
      }
      evs.sort((a, b) => a.tick - b.tick);
      let prev = 0;
      const lines = evs.map((e) => { const dt = Math.max(0, e.tick - prev); prev = e.tick; return `        E ${dt} ${e.st} ${e.d1} ${e.d2}`; });
      lines.push('        E 0 b0 7b 00');
      return `  <TRACK\n    NAME "${trk.name.replace(/"/g, '')}"\n    VOLPAN 1 0 -1 -1 1\n    <ITEM\n      POSITION 0\n      LENGTH ${(trk.durationBeats * secPerBeat).toFixed(6)}\n      NAME "${trk.name.replace(/"/g, '')}"\n      <SOURCE MIDI\n        HASDATA 1 ${ppqn} QN\n${lines.join('\n')}\n      >\n    >\n  >`;
    });
    const rpp = `<REAPER_PROJECT 0.1 "7.0" 1700000000\n  TEMPO ${bpm} ${tsNum} ${tsDen}\n${markerLines}\n${trackBlocks.join('\n')}\n>\n`;
    fs.writeFileSync(outPath, rpp, 'utf8');
    console.log(JSON.stringify({ ok: true, format: 'rpp', out: outPath, bytes: Buffer.byteLength(rpp, 'utf8'), bpm, noteTracks: noteTracks.length }, null, 2));
  } else throw new Error(`Unknown --format '${format}'. Use: dawproject | rpp`);
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const cmd = args._[0];
  const commands = {
    'transform-midi': cmdTransformMidi,
    'split-midi': cmdSplitMidi,
    'prep-audio': cmdPrepAudio,
    'audio-analyze': cmdAudioAnalyze,
    'audio-fx': cmdAudioFx,
    'slice-audio': cmdSliceAudio,
    'release-qc': cmdReleaseQc,
    'export-release': cmdExportRelease,
    'gen-project': cmdGenProject
  };
  if (!cmd || !commands[cmd]) {
    console.error(`Unknown command. Available: ${Object.keys(commands).join(', ')}`);
    process.exit(1);
  }
  try { commands[cmd](args); }
  catch (err) { console.error(JSON.stringify({ ok: false, error: err.message })); process.exit(1); }
}

main();
