#!/usr/bin/env node
/**
 * MusicGravity v2.0 — Audio Post-Processing, QC, Delivery & Archiving CLI
 * Zero npm dependencies (Node.js 18+ + FFmpeg/FFprobe).
 *
 * Commands:
 *   prep-audio       Batch WAV prep (48k/24b, dual-mono fix, silent move, linear peak/RMS gain)
 *   release-qc       Master & stems QC (LUFS, TP, phase, dual-mono, DC offset, click & clip timestamps)
 *   export-release   Dynamic-safe Hi-Res 48k/24b + TPDF dithered 44.1k/16b + 320k ID3/cover/lyrics MP3 + Auto-Hook
 *   slice-audio      Auto-slice loops/one-shots by BPM grid or silence detection (5ms anti-click fades)
 *   audio-analyze    Measure Integrated LUFS, True Peak (dBTP), LRA, SR, bit depth, duration, clipping risk
 *   compare-ref      Objective reference comparison (LUFS/TP/PLR, 6-band spectrum diff, stereo width)
 *   deliver-pack     Auto-classify multi-version delivery bundle + README_交付清单.md
 *   gen-project      Audio stems -> .dawproject or .rpp with color-coded Bus Grouping
 *   archive-project  Sample library SHA-256 dedup & lossless FLAC project pack / restore
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';

const SAMPLE_EXTS = new Set(['.wav', '.flac', '.mp3', '.aif', '.aiff', '.ogg', '.m4a']);
const FFMPEG_HINT = 'Install FFmpeg via: winget install Gyan.FFmpeg (Windows) or brew install ffmpeg (macOS)';

// ---------- Core Helpers ----------
function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const tok = argv[i];
    if (tok.startsWith('--')) {
      const key = tok.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) args[key] = true;
      else { args[key] = next; i++; }
    } else {
      args._.push(tok);
    }
  }
  return args;
}

function xmlEscape(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function moveFileSync(src, dst) {
  ensureDir(path.dirname(dst));
  try {
    fs.renameSync(src, dst);
  } catch (err) {
    if (err.code === 'EXDEV') {
      fs.copyFileSync(src, dst);
      fs.unlinkSync(src);
    } else {
      throw err;
    }
  }
}

function sanitizeBaseName(name) {
  return String(name)
    .replace(/[^a-zA-Z0-9_\-\u4e00-\u9fa5]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '') || 'audio';
}

function formatTimestamp(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const mins = Math.floor(s / 60);
  const rem = s - mins * 60;
  return `${String(mins).padStart(2, '0')}:${rem.toFixed(2).padStart(5, '0')}`;
}

function formatBytes(bytes) {
  const b = Number(bytes) || 0;
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  if (b < 1024 * 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(2)} MB`;
  return `${(b / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function requireBinary(bin, installHint = FFMPEG_HINT) {
  const check = spawnSync(bin, ['-version'], { stdio: 'pipe' });
  if (check.error) throw new Error(`'${bin}' not found in PATH. ${installHint}`);
}

function parseDbValue(raw) {
  if (raw === undefined || raw === null) return null;
  const s = String(raw).trim().toLowerCase();
  if (s === '-inf' || s === '-infinity' || s === 'nan') return -Infinity;
  const v = parseFloat(s);
  return Number.isNaN(v) ? null : v;
}

function jsonSafeNum(v, decimals = 2) {
  if (v === null || v === undefined || !Number.isFinite(v)) return null;
  return +v.toFixed(decimals);
}

function walkFiles(dir, skipDirs = new Set()) {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.isDirectory()) {
      if (skipDirs.has(ent.name)) continue;
      out.push(...walkFiles(path.join(dir, ent.name), skipDirs));
    } else if (ent.isFile()) {
      out.push(path.join(dir, ent.name));
    }
  }
  return out;
}

function listAudioFiles(targetPath) {
  const resolved = path.resolve(targetPath);
  if (fs.statSync(resolved).isDirectory()) {
    return fs.readdirSync(resolved)
      .filter((f) => SAMPLE_EXTS.has(path.extname(f).toLowerCase()))
      .sort()
      .map((f) => path.join(resolved, f));
  }
  return [resolved];
}

function inferBitDepth(stream) {
  const bps = Number(stream.bits_per_raw_sample || stream.bits_per_sample || 0);
  if (bps > 0) return bps;
  const codec = String(stream.codec_name || '').toLowerCase();
  if (codec.includes('16')) return 16;
  if (codec.includes('24')) return 24;
  if (codec.includes('32')) return 32;
  if (codec.includes('64')) return 64;
  return 0;
}

function pcmCodecForBits(bits) {
  if (bits === 16) return 'pcm_s16le';
  if (bits === 32) return 'pcm_f32le';
  return 'pcm_s24le';
}

// ---------- FFprobe / FFmpeg Measurement Primitives ----------
function probeAudio(filePath) {
  const probeRaw = execFileSync('ffprobe', [
    '-v', 'error',
    '-select_streams', 'a:0',
    '-show_entries', 'stream=codec_name,sample_rate,channels,bits_per_sample,bits_per_raw_sample,duration:format=duration,size,bit_rate',
    '-of', 'json',
    filePath
  ], { encoding: 'utf8' });
  const pj = JSON.parse(probeRaw);
  const st = pj.streams?.[0] || {};
  const dur = parseFloat(st.duration || pj.format?.duration || '0') || 0;
  const sizeBytes = Number(pj.format?.size || fs.statSync(filePath).size || 0);
  return {
    file: path.basename(filePath),
    path: path.resolve(filePath),
    codec: st.codec_name || 'unknown',
    sampleRate: Number(st.sample_rate || 0),
    channels: Number(st.channels || 0),
    bits: inferBitDepth(st),
    durationSec: +dur.toFixed(4),
    sizeBytes
  };
}

function parseAstatsOverall(stderrText) {
  const blocks = String(stderrText || '').split(/\[Parsed_astats[^\]]*\]\s*Overall/);
  if (blocks.length < 2) return { rmsDb: null, peakDb: null, dcOffset: null };
  const last = blocks[blocks.length - 1];
  const rmsMatch = last.match(/RMS level dB:\s*([-\d.infINF]+)/);
  const peakMatch = last.match(/Peak level dB:\s*([-\d.infINF]+)/);
  const dcMatch = last.match(/DC offset:\s*([-\d.eE+]+)/);
  return {
    rmsDb: rmsMatch ? parseDbValue(rmsMatch[1]) : null,
    peakDb: peakMatch ? parseDbValue(peakMatch[1]) : null,
    dcOffset: dcMatch ? parseFloat(dcMatch[1]) : null
  };
}

function measureAstats(filePath, extraFilter = null, inputArgs = []) {
  const af = extraFilter ? `${extraFilter},astats=metadata=0:reset=0` : 'astats=metadata=0:reset=0';
  const res = spawnSync('ffmpeg', [...inputArgs, '-i', filePath, '-af', af, '-f', 'null', '-'], { encoding: 'utf8' });
  return parseAstatsOverall(res.stderr || '');
}

function measureDualMono(filePath, channels) {
  if (channels < 2) return { isDualMono: false, sideRmsDb: null };
  const st = measureAstats(filePath, 'pan=mono|c0=0.5*c0-0.5*c1');
  const sideRmsDb = st.rmsDb;
  const isDualMono = sideRmsDb !== null && sideRmsDb < -60;
  return { isDualMono, sideRmsDb };
}

function measureLoudness(filePath) {
  const ln = spawnSync('ffmpeg', [
    '-i', filePath,
    '-af', 'loudnorm=I=-14:TP=-1.0:LRA=11:print_format=json',
    '-f', 'null', '-'
  ], { encoding: 'utf8' });
  const jsonMatch = (ln.stderr || '').match(/\{[\s\S]*"input_i"[\s\S]*\}/);
  let lufs = null, truePeak = null, lra = null, raw = null;
  if (jsonMatch) {
    try {
      const m = JSON.parse(jsonMatch[0]);
      raw = m;
      const pi = parseFloat(m.input_i);
      const ptp = parseFloat(m.input_tp);
      const plra = parseFloat(m.input_lra);
      lufs = Number.isFinite(pi) ? pi : null;
      truePeak = Number.isFinite(ptp) ? ptp : null;
      lra = Number.isFinite(plra) ? plra : null;
    } catch { /* ignore */ }
  }
  return { integratedLufs: lufs, truePeakDbtp: truePeak, loudnessRangeLu: lra, raw };
}

function analyzeOneAudio(filePath) {
  const info = probeAudio(filePath);
  const loud = measureLoudness(filePath);
  return {
    file: info.file,
    path: info.path,
    codec: info.codec,
    sampleRate: info.sampleRate,
    channels: info.channels,
    bits: info.bits,
    durationSec: +info.durationSec.toFixed(2),
    integratedLufs: loud.integratedLufs,
    truePeakDbtp: loud.truePeakDbtp,
    loudnessRangeLu: loud.loudnessRangeLu,
    clippingRisk: loud.truePeakDbtp !== null && Number.isFinite(loud.truePeakDbtp) ? loud.truePeakDbtp >= -0.1 : false
  };
}

// ---------- 1. prep-audio (Enhanced) ----------
function cmdPrepAudio(args) {
  if (!args.in || !args.out) {
    throw new Error('Usage: prep-audio --in <inputDir> --out <outputDir> [--sr 48000] [--bits 24] [--prefix <str>] [--fix-dual-mono] [--move-silent] [--gain-peak <dB>] [--gain-rms <dB>] [--dry-run]');
  }
  requireBinary('ffprobe');
  requireBinary('ffmpeg');

  const dryRun = Boolean(args['dry-run']);
  const inDir = path.resolve(args.in);
  const outDir = path.resolve(args.out);
  const sr = parseInt(args.sr || '48000', 10);
  const bits = parseInt(args.bits || '24', 10);
  const codec = pcmCodecForBits(bits);
  const prefix = args.prefix ? String(args.prefix) : '';
  const fixDualMono = Boolean(args['fix-dual-mono']);
  const moveSilent = Boolean(args['move-silent']);
  const gainPeak = args['gain-peak'] !== undefined ? parseFloat(args['gain-peak']) : null;
  const gainRms = args['gain-rms'] !== undefined ? parseFloat(args['gain-rms']) : null;

  if (gainPeak !== null && gainRms !== null) {
    throw new Error('Specify either --gain-peak or --gain-rms, not both.');
  }

  const files = listAudioFiles(inDir);
  if (!dryRun) ensureDir(outDir);

  const usedNames = new Map();
  const results = [];
  const movedSilentFiles = [];
  let dualMonoConverted = 0;
  let dualMonoBytesSaved = 0;

  for (const inPath of files) {
    const f = path.basename(inPath);
    const info = probeAudio(inPath);
    const needStats = moveSilent || gainPeak !== null || gainRms !== null;
    const stats = needStats ? measureAstats(inPath) : { rmsDb: null, peakDb: null, dcOffset: null };

    // Silent track check (< -80 dBFS peak)
    if (moveSilent && (stats.peakDb === null || stats.peakDb < -80)) {
      const unusedDir = path.join(outDir, '_unused');
      const dst = path.join(unusedDir, f);
      if (!dryRun) moveFileSync(inPath, dst);
      movedSilentFiles.push({ input: f, peakDb: jsonSafeNum(stats.peakDb), movedTo: dst, dryRun });
      continue;
    }

    // Dual-mono check (L - R difference RMS < -60 dBFS)
    let convertToMono = false;
    let sideRmsDb = null;
    if (fixDualMono && info.channels >= 2) {
      const dm = measureDualMono(inPath, info.channels);
      sideRmsDb = dm.sideRmsDb;
      if (dm.isDualMono) {
        convertToMono = true;
        dualMonoConverted++;
        // One channel of PCM saved compared to 2-channel output
        dualMonoBytesSaved += Math.round(sr * (bits / 8) * info.durationSec);
      }
    }

    // Collision-safe sanitized filename
    let cleanBase = sanitizeBaseName(path.basename(f, path.extname(f)));
    const count = (usedNames.get(cleanBase.toLowerCase()) || 0) + 1;
    usedNames.set(cleanBase.toLowerCase(), count);
    if (count > 1) cleanBase = `${cleanBase}_${count}`;
    const outFile = path.join(outDir, `${prefix}${cleanBase}.wav`);

    // Linear gain staging (NO dynamic compression / NO loudnorm)
    const filters = [];
    let appliedGainDb = 0;
    if (gainPeak !== null && Number.isFinite(gainPeak) && stats.peakDb !== null && Number.isFinite(stats.peakDb) && stats.peakDb > -80) {
      appliedGainDb = +(gainPeak - stats.peakDb).toFixed(2);
      if (Math.abs(appliedGainDb) >= 0.05) filters.push(`volume=${appliedGainDb}dB`);
    } else if (gainRms !== null && Number.isFinite(gainRms) && stats.rmsDb !== null && Number.isFinite(stats.rmsDb) && stats.rmsDb > -80) {
      appliedGainDb = +(gainRms - stats.rmsDb).toFixed(2);
      if (Math.abs(appliedGainDb) >= 0.05) filters.push(`volume=${appliedGainDb}dB`);
    }

    const ffArgs = ['-y', '-i', inPath];
    if (filters.length > 0) ffArgs.push('-af', filters.join(','));
    if (convertToMono) ffArgs.push('-ac', '1');
    ffArgs.push('-ar', String(sr), '-c:a', codec, outFile);

    if (!dryRun) execFileSync('ffmpeg', ffArgs, { stdio: 'pipe' });
    results.push({
      input: f,
      output: outFile,
      channelsOut: convertToMono ? 1 : info.channels,
      dualMonoFixed: convertToMono,
      sideRmsDb: jsonSafeNum(sideRmsDb),
      appliedGainDb,
      filters,
      dryRun
    });
  }

  console.log(JSON.stringify({
    ok: true,
    count: results.length,
    sr,
    bits,
    codec,
    dualMonoConverted,
    dualMonoBytesSaved,
    dualMonoSpaceSaved: formatBytes(dualMonoBytesSaved),
    movedSilentCount: movedSilentFiles.length,
    movedSilentFiles,
    results
  }, null, 2));
}

// ---------- 2. release-qc (Enhanced) ----------
function findClippingTimestamps(filePath, sampleRate) {
  // Use ~100ms frames for fast, accurate clipping timestamp detection
  const winSamples = Math.max(1024, Math.round((sampleRate || 48000) * 0.1));
  const res = spawnSync('ffmpeg', [
    '-i', filePath,
    '-af', `asetnsamples=n=${winSamples},astats=metadata=1:reset=1,ametadata=print:key=lavfi.astats.Overall.Peak_level`,
    '-f', 'null', '-'
  ], { encoding: 'utf8' });

  const lines = (res.stderr || '').split(/\r?\n/);
  const timestamps = [];
  let curPts = 0;
  let lastAdded = -1;

  for (const line of lines) {
    const ptsMatch = line.match(/pts_time:([-\d.]+)/);
    if (ptsMatch) {
      curPts = parseFloat(ptsMatch[1]);
      continue;
    }
    const pkMatch = line.match(/lavfi\.astats\.Overall\.Peak_level=([-\d.infINF]+)/);
    if (pkMatch) {
      const pk = parseDbValue(pkMatch[1]);
      if (pk !== null && pk >= -0.1) {
        if (lastAdded < 0 || curPts - lastAdded >= 0.45) {
          timestamps.push(formatTimestamp(curPts));
          lastAdded = curPts;
          if (timestamps.length >= 25) break;
        }
      }
    }
  }
  return timestamps;
}

function cmdReleaseQc(args) {
  if (!args.in) {
    throw new Error('Usage: release-qc --in <wav_or_stems_dir> [--platform spotify|netease|club] [--mode master|stems]');
  }
  requireBinary('ffprobe');
  requireBinary('ffmpeg');

  const platform = String(args.platform || 'spotify').toLowerCase();
  const mode = String(args.mode || 'master').toLowerCase();
  const targetMap = {
    spotify: { targetLufs: -14, tol: 2.0, maxTp: -1.0 },
    netease: { targetLufs: -11, tol: 2.0, maxTp: -1.0 },
    club:    { targetLufs: -9,  tol: 2.0, maxTp: -0.5 }
  };
  const targets = targetMap[platform] || targetMap.spotify;
  const files = listAudioFiles(args.in);

  const items = files.map((f) => {
    const info = analyzeOneAudio(f);
    const stats = measureAstats(f);

    // Stereo phase correlation + Dual Mono
    let avgPhase = null;
    let dualMono = { isDualMono: false, sideRmsDb: null };
    if (info.channels >= 2) {
      const ph = spawnSync('ffmpeg', [
        '-i', f,
        '-af', 'aphasemeter=video=0,ametadata=print:key=lavfi.aphasemeter.phase',
        '-f', 'null', '-'
      ], { encoding: 'utf8' });
      const vals = [...(ph.stderr || '').matchAll(/lavfi\.aphasemeter\.phase=([-\d.]+)/g)]
        .map((m) => parseFloat(m[1]))
        .filter((v) => !Number.isNaN(v));
      if (vals.length > 0) avgPhase = +(vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(3);
      dualMono = measureDualMono(f, info.channels);
    }

    // Start / End 2ms zero-crossing / abrupt truncation click check
    let startPeakDb = null;
    let endPeakDb = null;
    if (info.durationSec >= 0.01) {
      const stStart = measureAstats(f, null, ['-t', '0.002']);
      const stEnd = measureAstats(f, null, ['-sseof', '-0.002']);
      startPeakDb = stStart.peakDb;
      endPeakDb = stEnd.peakDb;
    }

    // Clipping timestamps (only scan when peak or TP hits >= -0.1 dBFS)
    let clippingTimestamps = [];
    const hasClip = (stats.peakDb !== null && stats.peakDb >= -0.1) ||
                    (info.truePeakDbtp !== null && info.truePeakDbtp >= -0.1);
    if (hasClip) {
      clippingTimestamps = findClippingTimestamps(f, info.sampleRate);
    }

    const issues = [];
    const warnings = [];

    if (info.sampleRate < 44100) issues.push(`Low sample rate (${info.sampleRate} Hz < 44100 Hz)`);
    if (mode === 'master' && /^(mp3|aac|vorbis|opus)$/i.test(info.codec)) {
      issues.push(`Lossy codec (${info.codec}); deliver lossless WAV/FLAC for master`);
    }
    if (info.integratedLufs === null || !Number.isFinite(info.integratedLufs) || info.integratedLufs < -60) {
      issues.push('Silent or near-silent audio (< -60 LUFS)');
    } else if (mode === 'master' && Math.abs(info.integratedLufs - targets.targetLufs) > targets.tol) {
      issues.push(`LUFS ${info.integratedLufs} outside ${platform} target (${targets.targetLufs} ±${targets.tol})`);
    }
    if (info.truePeakDbtp !== null && Number.isFinite(info.truePeakDbtp) && info.truePeakDbtp > targets.maxTp) {
      issues.push(`True Peak ${info.truePeakDbtp} dBTP > ${targets.maxTp} dBTP`);
    }
    if (avgPhase !== null && avgPhase < 0) {
      issues.push(`Negative stereo phase (${avgPhase}) — mono cancellation risk`);
    }
    if (dualMono.isDualMono) {
      warnings.push(`Dual Mono detected (L-R side RMS = ${jsonSafeNum(dualMono.sideRmsDb) ?? '-inf'} dBFS); consider exporting as true Mono`);
    }
    if (stats.dcOffset !== null && Number.isFinite(stats.dcOffset) && Math.abs(stats.dcOffset) > 0.005) {
      issues.push(`DC offset detected (${stats.dcOffset.toFixed(5)} > 0.005)`);
    }
    if (startPeakDb !== null && Number.isFinite(startPeakDb) && startPeakDb > -30) {
      warnings.push(`Abrupt start (first 2ms peak ${startPeakDb.toFixed(1)} dBFS) — non-zero-crossing click risk`);
    }
    if (endPeakDb !== null && Number.isFinite(endPeakDb) && endPeakDb > -30) {
      warnings.push(`Abrupt end (last 2ms peak ${endPeakDb.toFixed(1)} dBFS) — non-zero-crossing click risk`);
    }
    if (clippingTimestamps.length > 0) {
      issues.push(`Clipping (>= -0.1 dBFS) detected at: ${clippingTimestamps.join(', ')}`);
    }

    return {
      ...info,
      avgStereoPhase: avgPhase,
      isDualMono: dualMono.isDualMono,
      sideRmsDb: jsonSafeNum(dualMono.sideRmsDb),
      dcOffset: stats.dcOffset !== null ? +stats.dcOffset.toFixed(6) : null,
      start2msPeakDb: jsonSafeNum(startPeakDb),
      end2msPeakDb: jsonSafeNum(endPeakDb),
      clippingTimestamps,
      pass: issues.length === 0,
      issues,
      warnings
    };
  });

  const globalIssues = [];
  if (mode === 'stems' && items.length > 1) {
    const spread = +(Math.max(...items.map((i) => i.durationSec)) - Math.min(...items.map((i) => i.durationSec))).toFixed(3);
    if (spread > 0.05) globalIssues.push(`Multitrack stem length mismatch (spread = ${spread}s > 0.05s)`);
    const srs = new Set(items.map((i) => i.sampleRate));
    if (srs.size > 1) globalIssues.push(`Mixed sample rates across stems: ${[...srs].join(', ')} Hz`);
  }

  console.log(JSON.stringify({
    ok: true,
    mode,
    platform,
    target: targets,
    allPass: globalIssues.length === 0 && items.every((i) => i.pass),
    globalIssues,
    items
  }, null, 2));
}

// ---------- 3. export-release (Enhanced, Dynamic-Safe, Auto-Hook, No Video) ----------
function detectAutoHookStart(filePath, totalDur, hookDur) {
  if (totalDur <= hookDur + 0.5) return 0;
  // Downsample to 8kHz mono and compute 1-second RMS frames for fast sliding-window energy scan
  const res = spawnSync('ffmpeg', [
    '-i', filePath,
    '-af', 'aresample=8000,pan=mono|c0=0.5*c0+0.5*c1,asetnsamples=n=8000,astats=metadata=1:reset=1,ametadata=print:key=lavfi.astats.Overall.RMS_level',
    '-f', 'null', '-'
  ], { encoding: 'utf8' });

  const energies = [];
  for (const m of (res.stderr || '').matchAll(/lavfi\.astats\.Overall\.RMS_level=([-\d.infINF]+)/g)) {
    const db = parseDbValue(m[1]);
    // Convert dB to linear power so louder moments dominate accurately
    const lin = (db === null || !Number.isFinite(db) || db < -90) ? 0 : Math.pow(10, db / 10);
    energies.push(lin);
  }

  const winSec = Math.max(1, Math.min(energies.length, Math.round(hookDur)));
  if (energies.length <= winSec) return 0;

  let curSum = 0;
  for (let i = 0; i < winSec; i++) curSum += energies[i];
  let bestSum = curSum;
  let bestStart = 0;
  for (let i = winSec; i < energies.length; i++) {
    curSum += energies[i] - energies[i - winSec];
    if (curSum > bestSum) {
      bestSum = curSum;
      bestStart = i - winSec + 1;
    }
  }
  return Math.max(0, Math.min(totalDur - hookDur, bestStart));
}

function cmdExportRelease(args) {
  if (!args.in || !args.out) {
    throw new Error('Usage: export-release --in <master.wav> --out <dir> --title "Song" [--artist "..."] [--album "..."] [--bpm 120] [--key "Am"] [--isrc "..."] [--composer "..."] [--copyright "..."] [--cover <img.jpg|png>] [--lyrics <file.lrc>] [--lufs <target>] [--auto-hook] [--hook-start <sec>] [--hook-dur 30]');
  }
  requireBinary('ffmpeg');
  requireBinary('ffprobe');

  const inPath = path.resolve(args.in);
  const outDir = path.resolve(args.out);
  ensureDir(outDir);

  const info = probeAudio(inPath);
  const totalDur = info.durationSec;
  const title = args.title || path.basename(inPath, path.extname(inPath));
  const artist = args.artist || 'Independent Artist';
  const album = args.album || title;
  const year = args.year || String(new Date().getFullYear());
  const safeBase = sanitizeBaseName(title);

  // Dynamic-safe by default: ONLY apply loudnorm if --lufs is explicitly passed
  let loudFilter = null;
  let loudMode = 'passthrough-dynamic-safe';
  let targetLufs = null;
  if (args.lufs !== undefined && args.lufs !== true) {
    targetLufs = parseFloat(args.lufs);
    if (!Number.isFinite(targetLufs)) throw new Error(`Invalid --lufs value: ${args.lufs}`);
    const pass1 = spawnSync('ffmpeg', [
      '-i', inPath,
      '-af', `loudnorm=I=${targetLufs}:TP=-1.0:LRA=9:print_format=json`,
      '-f', 'null', '-'
    ], { encoding: 'utf8' });
    const mJson = (pass1.stderr || '').match(/\{[\s\S]*"input_i"[\s\S]*\}/);
    loudFilter = `loudnorm=I=${targetLufs}:TP=-1.0:LRA=9`;
    loudMode = 'single-pass';
    if (mJson) {
      try {
        const m = JSON.parse(mJson[0]);
        if (Number.isFinite(parseFloat(m.input_i)) && Number.isFinite(parseFloat(m.input_tp))) {
          loudFilter = `loudnorm=I=${targetLufs}:TP=-1.0:LRA=9:measured_I=${m.input_i}:measured_LRA=${m.input_lra}:measured_TP=${m.input_tp}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`;
          loudMode = 'two-pass-linear';
        }
      } catch { /* fallback */ }
    }
  }

  // 1. Hi-Res 48kHz / 24-bit WAV (NetEase Hi-Res / QQ / Apple Music)
  const hiResOut = path.join(outDir, `${safeBase}_HiRes_48k24b.wav`);
  const hiResArgs = ['-y', '-i', inPath];
  if (loudFilter) hiResArgs.push('-af', loudFilter);
  hiResArgs.push('-ar', '48000', '-c:a', 'pcm_s24le', hiResOut);
  execFileSync('ffmpeg', hiResArgs, { stdio: 'pipe' });

  // 2. CD / Streaming 44.1kHz / 16-bit WAV with TPDF Dither
  const cdWavOut = path.join(outDir, `${safeBase}_CD_44k16b.wav`);
  const cdFilter = loudFilter
    ? `${loudFilter},aresample=44100:dither_method=triangular`
    : 'aresample=44100:dither_method=triangular';
  execFileSync('ffmpeg', ['-y', '-i', inPath, '-af', cdFilter, '-c:a', 'pcm_s16le', cdWavOut], { stdio: 'pipe' });

  // 3. 320kbps MP3 with full ID3v2 tags + optional Cover Art + optional Lyrics
  const mp3Out = path.join(outDir, `${safeBase}_320k.mp3`);
  const metaArgs = [
    '-metadata', `title=${title}`,
    '-metadata', `artist=${artist}`,
    '-metadata', `album=${album}`,
    '-metadata', `date=${year}`
  ];
  if (args.bpm) metaArgs.push('-metadata', `TBPM=${args.bpm}`);
  if (args.key) metaArgs.push('-metadata', `TKEY=${args.key}`);
  if (args.isrc) metaArgs.push('-metadata', `TSRC=${args.isrc}`);
  if (args.composer) metaArgs.push('-metadata', `TCOM=${args.composer}`);
  if (args.copyright) metaArgs.push('-metadata', `TCOP=${args.copyright}`);

  let lyricsEmbedded = false;
  if (args.lyrics) {
    const lrcPath = path.resolve(args.lyrics);
    const lrcText = fs.readFileSync(lrcPath, 'utf8').trim();
    if (lrcText.length > 0) {
      metaArgs.push('-metadata', `lyrics=${lrcText}`);
      lyricsEmbedded = true;
    }
  }

  let coverEmbedded = false;
  const mp3Args = ['-y', '-i', cdWavOut];
  if (args.cover) {
    const coverPath = path.resolve(args.cover);
    mp3Args.push(
      '-i', coverPath,
      '-map', '0:a',
      '-map', '1:v',
      '-c:a', 'libmp3lame', '-b:a', '320k',
      '-c:v', 'mjpeg',
      '-disposition:v:0', 'attached_pic',
      '-metadata:s:v', 'title=Album cover',
      '-metadata:s:v', 'comment=Cover (front)'
    );
    coverEmbedded = true;
  } else {
    mp3Args.push('-c:a', 'libmp3lame', '-b:a', '320k');
  }
  mp3Args.push('-id3v2_version', '3', ...metaArgs, mp3Out);
  execFileSync('ffmpeg', mp3Args, { stdio: 'pipe' });

  // 4. Hook Clip (Auto-Hook by default when --hook-start is omitted, or when --auto-hook is set)
  const warnings = [];
  const reqDur = parseFloat(args['hook-dur'] || '30');
  const hookDur = Math.max(0.5, Math.min(totalDur, reqDur));
  const useAutoHook = Boolean(args['auto-hook']) || args['hook-start'] === undefined;
  let hookStart = 0;
  if (useAutoHook) {
    hookStart = detectAutoHookStart(cdWavOut, totalDur, hookDur);
  } else {
    const reqStart = parseFloat(args['hook-start']);
    hookStart = Math.max(0, Math.min(Math.max(0, totalDur - 0.5), reqStart));
    if (reqStart > totalDur - 0.5) warnings.push(`--hook-start (${reqStart}s) clamped to ${hookStart.toFixed(2)}s`);
  }
  const actualHookDur = Math.max(0.5, Math.min(totalDur - hookStart, hookDur));
  const fade = Math.min(0.5, actualHookDur / 5);
  const hookOut = path.join(outDir, `${safeBase}_Hook_${Math.round(actualHookDur)}s.mp3`);
  execFileSync('ffmpeg', [
    '-y',
    '-ss', hookStart.toFixed(3),
    '-t', actualHookDur.toFixed(3),
    '-i', cdWavOut,
    '-af', `afade=t=in:st=0:d=${fade.toFixed(3)},afade=t=out:st=${Math.max(0, actualHookDur - fade).toFixed(3)}:d=${fade.toFixed(3)}`,
    '-c:a', 'libmp3lame', '-b:a', '320k',
    '-id3v2_version', '3',
    ...metaArgs,
    hookOut
  ], { stdio: 'pipe' });

  console.log(JSON.stringify({
    ok: true,
    outDir,
    loudMode,
    targetLufs,
    dither: 'triangular (TPDF)',
    coverEmbedded,
    lyricsEmbedded,
    hook: {
      autoDetected: useAutoHook,
      startSec: +hookStart.toFixed(2),
      startTimestamp: formatTimestamp(hookStart),
      durationSec: +actualHookDur.toFixed(2)
    },
    warnings,
    deliverables: {
      hiResWav48k24b: hiResOut,
      cdWav44k16b: cdWavOut,
      mp3_320k: mp3Out,
      hookSnippet: hookOut
    }
  }, null, 2));
}

// ---------- 4. slice-audio (Keep) ----------
function cmdSliceAudio(args) {
  if (!args.in || !args.out) {
    throw new Error('Usage: slice-audio --in <audio.wav> --out <outDir> --mode grid|silence [--bpm 120 --beats 4] [--threshold -45 --min-dur 0.1]');
  }
  requireBinary('ffmpeg');
  requireBinary('ffprobe');

  const inPath = path.resolve(args.in);
  const outDir = path.resolve(args.out);
  const mode = String(args.mode || 'grid').toLowerCase();
  ensureDir(outDir);

  const totalDur = probeAudio(inPath).durationSec;
  if (!Number.isFinite(totalDur) || totalDur <= 0) throw new Error('Could not determine audio duration');

  const segments = [];
  if (mode === 'grid') {
    const bpm = parseFloat(args.bpm || '120');
    const beats = parseFloat(args.beats || '4');
    const segDur = (60 / bpm) * beats;
    for (let st = 0; st + 0.05 < totalDur; st += segDur) {
      segments.push({ start: st, end: Math.min(totalDur, st + segDur) });
    }
  } else if (mode === 'silence') {
    const thresh = parseFloat(args.threshold || '-45');
    const minSil = parseFloat(args['min-silence'] || '0.12');
    const minDur = parseFloat(args['min-dur'] || '0.1');
    const sd = spawnSync('ffmpeg', ['-i', inPath, '-af', `silencedetect=noise=${thresh}dB:d=${minSil}`, '-f', 'null', '-'], { encoding: 'utf8' });
    const silEvents = [...(sd.stderr || '').matchAll(/silence_(start|end):\s*(-?[\d.]+)/g)]
      .map((m) => ({ kind: m[1], t: Math.max(0, parseFloat(m[2])) }));
    let cursor = 0, inSilence = false;
    for (const ev of silEvents) {
      if (ev.kind === 'start') {
        if (!inSilence && ev.t - cursor >= minDur) segments.push({ start: cursor, end: ev.t });
        inSilence = true;
      } else {
        cursor = ev.t;
        inSilence = false;
      }
    }
    if (!inSilence && totalDur - cursor >= minDur) segments.push({ start: cursor, end: totalDur });
  } else {
    throw new Error(`Unknown --mode '${mode}'. Use: grid | silence`);
  }

  const baseName = sanitizeBaseName(path.basename(inPath, path.extname(inPath)));
  const slices = [];
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const dur = seg.end - seg.start;
    if (dur < 0.02) continue;
    const fade = Math.min(0.005, dur / 4);
    const outFile = path.join(outDir, `${baseName}_slice_${String(i + 1).padStart(2, '0')}.wav`);
    execFileSync('ffmpeg', [
      '-y',
      '-ss', seg.start.toFixed(4),
      '-t', dur.toFixed(4),
      '-i', inPath,
      '-af', `afade=t=in:st=0:d=${fade.toFixed(4)},afade=t=out:st=${Math.max(0, dur - fade).toFixed(4)}:d=${fade.toFixed(4)}`,
      '-ar', '48000', '-c:a', 'pcm_s24le',
      outFile
    ], { stdio: 'pipe' });
    slices.push({ index: i + 1, startSec: +seg.start.toFixed(3), durationSec: +dur.toFixed(3), file: outFile });
  }

  console.log(JSON.stringify({ ok: true, mode, totalDurSec: +totalDur.toFixed(3), count: slices.length, slices }, null, 2));
}

// ---------- 5. audio-analyze (Keep) ----------
function cmdAudioAnalyze(args) {
  if (!args.in) throw new Error('Usage: audio-analyze --in <file_or_dir>');
  requireBinary('ffprobe');
  requireBinary('ffmpeg');
  const files = listAudioFiles(args.in);
  console.log(JSON.stringify({ ok: true, count: files.length, reports: files.map(analyzeOneAudio) }, null, 2));
}

// ---------- 6. compare-ref (NEW — Objective Reference Comparison) ----------
const FREQ_BANDS = [
  { name: 'Sub',      range: '20-60Hz',     lo: 20,   hi: 60 },
  { name: 'Bass',     range: '60-150Hz',    lo: 60,   hi: 150 },
  { name: 'Low-Mid',  range: '150-400Hz',   lo: 150,  hi: 400 },
  { name: 'Mid',      range: '400-2000Hz',  lo: 400,  hi: 2000 },
  { name: 'High-Mid', range: '2000-6000Hz', lo: 2000, hi: 6000 },
  { name: 'Air',      range: '6000-20000Hz',lo: 6000, hi: 20000 }
];

function measureTrackProfile(filePath) {
  const info = analyzeOneAudio(filePath);
  const plr = (info.truePeakDbtp !== null && info.integratedLufs !== null)
    ? +(info.truePeakDbtp - info.integratedLufs).toFixed(2)
    : null;

  // 6-band RMS measurements
  const bands = FREQ_BANDS.map((b) => {
    const filter = b.hi >= 20000 ? `highpass=f=${b.lo}` : `highpass=f=${b.lo},lowpass=f=${b.hi}`;
    const st = measureAstats(filePath, filter);
    return { ...b, rmsDb: st.rmsDb };
  });

  // Stereo width metrics: low-end (<120Hz) & mid/high (>120Hz) Side-to-Mid dB ratio
  let lowSideMidDb = null;
  let highSideMidDb = null;
  if (info.channels >= 2) {
    const lowMid = measureAstats(filePath, 'lowpass=f=120,pan=mono|c0=0.5*c0+0.5*c1').rmsDb;
    const lowSide = measureAstats(filePath, 'lowpass=f=120,pan=mono|c0=0.5*c0-0.5*c1').rmsDb;
    if (lowMid !== null && Number.isFinite(lowMid)) {
      lowSideMidDb = (lowSide !== null && Number.isFinite(lowSide)) ? +(lowSide - lowMid).toFixed(2) : -99;
    }
    const hiMid = measureAstats(filePath, 'highpass=f=120,pan=mono|c0=0.5*c0+0.5*c1').rmsDb;
    const hiSide = measureAstats(filePath, 'highpass=f=120,pan=mono|c0=0.5*c0-0.5*c1').rmsDb;
    if (hiMid !== null && Number.isFinite(hiMid)) {
      highSideMidDb = (hiSide !== null && Number.isFinite(hiSide)) ? +(hiSide - hiMid).toFixed(2) : -99;
    }
  }

  return { ...info, plr, bands, stereo: { lowEndSideMidDb: lowSideMidDb, midHighSideMidDb: highSideMidDb } };
}

function cmdCompareRef(args) {
  if (!args.in || !args.ref) {
    throw new Error('Usage: compare-ref --in <my_master.wav> --ref <ref_song.wav>');
  }
  requireBinary('ffprobe');
  requireBinary('ffmpeg');

  const inProf = measureTrackProfile(path.resolve(args.in));
  const refProf = measureTrackProfile(path.resolve(args.ref));

  const fmtDiff = (v) => (v === null ? 'N/A' : `${v >= 0 ? '+' : ''}${v.toFixed(1)} dB`);
  const lufsDiff = (inProf.integratedLufs !== null && refProf.integratedLufs !== null)
    ? +(inProf.integratedLufs - refProf.integratedLufs).toFixed(2) : null;
  const tpDiff = (inProf.truePeakDbtp !== null && refProf.truePeakDbtp !== null)
    ? +(inProf.truePeakDbtp - refProf.truePeakDbtp).toFixed(2) : null;
  const plrDiff = (inProf.plr !== null && refProf.plr !== null)
    ? +(inProf.plr - refProf.plr).toFixed(2) : null;

  const bandDiffs = FREQ_BANDS.map((b, idx) => {
    const inDb = inProf.bands[idx].rmsDb;
    const refDb = refProf.bands[idx].rmsDb;
    const diffDb = (inDb !== null && refDb !== null && Number.isFinite(inDb) && Number.isFinite(refDb))
      ? +(inDb - refDb).toFixed(2)
      : null;
    return {
      band: b.name,
      range: b.range,
      inDb: jsonSafeNum(inDb),
      refDb: jsonSafeNum(refDb),
      diffDb,
      summary: `${b.range} (${b.name}): ${fmtDiff(diffDb)} vs ref`
    };
  });

  const lowStereoDiff = (inProf.stereo.lowEndSideMidDb !== null && refProf.stereo.lowEndSideMidDb !== null)
    ? +(inProf.stereo.lowEndSideMidDb - refProf.stereo.lowEndSideMidDb).toFixed(2) : null;
  const highStereoDiff = (inProf.stereo.midHighSideMidDb !== null && refProf.stereo.midHighSideMidDb !== null)
    ? +(inProf.stereo.midHighSideMidDb - refProf.stereo.midHighSideMidDb).toFixed(2) : null;

  const summaryLines = [
    `LUFS: ${inProf.integratedLufs ?? 'N/A'} vs ref ${refProf.integratedLufs ?? 'N/A'} (${fmtDiff(lufsDiff)})`,
    `True Peak: ${inProf.truePeakDbtp ?? 'N/A'} dBTP vs ref ${refProf.truePeakDbtp ?? 'N/A'} dBTP (${fmtDiff(tpDiff)})`,
    `PLR (Dynamics): ${inProf.plr ?? 'N/A'} dB vs ref ${refProf.plr ?? 'N/A'} dB (${fmtDiff(plrDiff)})`,
    ...bandDiffs.map((b) => b.summary),
    `Stereo Low-End (<120Hz S/M): ${inProf.stereo.lowEndSideMidDb ?? 'N/A'} dB vs ref ${refProf.stereo.lowEndSideMidDb ?? 'N/A'} dB (${fmtDiff(lowStereoDiff)})`,
    `Stereo Mid/High (>120Hz S/M): ${inProf.stereo.midHighSideMidDb ?? 'N/A'} dB vs ref ${refProf.stereo.midHighSideMidDb ?? 'N/A'} dB (${fmtDiff(highStereoDiff)})`
  ];

  console.log(JSON.stringify({
    ok: true,
    input: { file: inProf.file, lufs: inProf.integratedLufs, truePeakDbtp: inProf.truePeakDbtp, plr: inProf.plr, stereo: inProf.stereo },
    reference: { file: refProf.file, lufs: refProf.integratedLufs, truePeakDbtp: refProf.truePeakDbtp, plr: refProf.plr, stereo: refProf.stereo },
    loudnessDiff: { lufsDiff, truePeakDiff: tpDiff, plrDiff },
    bandDiffs,
    stereoDiff: { lowEndSideMidDiffDb: lowStereoDiff, midHighSideMidDiffDb: highStereoDiff },
    summaryLines
  }, null, 2));
}

// ---------- 7. deliver-pack (NEW — Multi-Version Commercial Delivery Bundle) ----------
function classifyDeliveryFile(fileName) {
  const base = path.basename(fileName, path.extname(fileName)).toLowerCase();
  // 1. Instrumental / TV / Show / Backing track / Acapella
  if (/(?:^|[\s_\-.])(inst|instrumental|tv|tvmix|tvtrack|show|showmix|backing_?track|karaoke|minus|acapella|acappella|vox_?only|vocal_?only|no_?vox)(?:$|[\s_\-.0-9])/.test(base)) {
    return '02_Instrumental_TV_Acapella';
  }
  // 2. Explicit Stems
  if (/(?:^|[\s_\-.])(stems?)(?:$|[\s_\-.0-9])/.test(base)) {
    return '03_Stems';
  }
  // 3. Full / Master / Radio / Main
  if (/(?:^|[\s_\-.])(full|master|radio|main|final|clean|explicit|mixdown)(?:$|[\s_\-.0-9])/.test(base)) {
    return '01_Masters';
  }
  // 4. Instrument/Bus stem keywords
  if (/(?:^|[\s_\-.])(drums?|kick|snare|perc|bass|808|sub|gtr|guitar|piano|keys|synth|pad|strings?|brass|vox|vocal|lead|bgv|backing|chorus|fx|sfx)(?:$|[\s_\-.0-9])/.test(base)) {
    return '03_Stems';
  }
  return '04_Other';
}

function cmdDeliverPack(args) {
  if (!args.in || !args.out) {
    throw new Error('Usage: deliver-pack --in <dir> --out <dir> [--title "..."] [--artist "..."] [--bpm 120] [--key "Am"]');
  }
  requireBinary('ffprobe');
  requireBinary('ffmpeg');

  const inDir = path.resolve(args.in);
  const outDir = path.resolve(args.out);
  const title = args.title || path.basename(inDir);
  const artist = args.artist || 'Independent Artist';
  const bpm = args.bpm || 'N/A';
  const key = args.key || 'N/A';

  const files = listAudioFiles(inDir);
  const categories = ['01_Masters', '02_Instrumental_TV_Acapella', '03_Stems', '04_Other'];
  ensureDir(outDir);

  const usedPerCat = new Map();
  const manifest = [];

  for (const srcPath of files) {
    const ext = path.extname(srcPath).toLowerCase();
    const origName = path.basename(srcPath);
    const cat = classifyDeliveryFile(origName);
    const catDir = path.join(outDir, cat);
    ensureDir(catDir);

    let cleanBase = sanitizeBaseName(path.basename(origName, ext));
    const keyName = `${cat}:${cleanBase.toLowerCase()}${ext}`;
    const count = (usedPerCat.get(keyName) || 0) + 1;
    usedPerCat.set(keyName, count);
    if (count > 1) cleanBase = `${cleanBase}_${count}`;

    const dstName = `${cleanBase}${ext}`;
    const dstPath = path.join(catDir, dstName);
    fs.copyFileSync(srcPath, dstPath);

    const analysis = analyzeOneAudio(dstPath);
    manifest.push({
      originalFile: origName,
      file: dstName,
      category: cat,
      relativePath: `${cat}/${dstName}`,
      durationSec: analysis.durationSec,
      sampleRate: analysis.sampleRate,
      bits: analysis.bits,
      channels: analysis.channels,
      integratedLufs: analysis.integratedLufs,
      truePeakDbtp: analysis.truePeakDbtp
    });
  }

  manifest.sort((a, b) => a.category.localeCompare(b.category) || a.file.localeCompare(b.file));

  const today = new Date().toISOString().slice(0, 10);
  const rows = manifest.map((m) => {
    const srBit = `${(m.sampleRate / 1000).toFixed(1)}kHz / ${m.bits ? `${m.bits}-bit` : m.channels + 'ch'}`;
    const lufs = m.integratedLufs !== null ? `${m.integratedLufs.toFixed(1)} LUFS` : 'N/A';
    const tp = m.truePeakDbtp !== null ? `${m.truePeakDbtp.toFixed(2)} dBTP` : 'N/A';
    return `| \`${m.file}\` | \`${m.category}\` | ${formatTimestamp(m.durationSec)} | ${srBit} | ${lufs} | ${tp} |`;
  });

  const readmeMd = [
    `# 音频交付清单 — ${title}`,
    '',
    `- **曲目 (Title)**: ${title}`,
    `- **艺人 (Artist)**: ${artist}`,
    `- **速度 (BPM)**: ${bpm}`,
    `- **调性 (Key)**: ${key}`,
    `- **交付日期**: ${today}`,
    `- **文件总数**: ${manifest.length}`,
    '',
    '## 目录说明',
    '',
    '- `01_Masters/`: 完整母带 / 电台版 / 终版混音',
    '- `02_Instrumental_TV_Acapella/`: 伴奏 (Inst) / 现场版 (TV/Show) / 清唱 (Acapella)',
    '- `03_Stems/`: 分类分轨 (Stems)',
    '- `04_Other/`: 其它参考或补充音频',
    '',
    '## 文件明细',
    '',
    '| 文件名 | 分类目录 | 时长 | 采样率 / 位深 | Integrated LUFS | True Peak |',
    '| :--- | :--- | :--- | :--- | :--- | :--- |',
    ...rows,
    ''
  ].join('\n');

  const readmePath = path.join(outDir, 'README_交付清单.md');
  fs.writeFileSync(readmePath, readmeMd, 'utf8');

  const countsByCategory = {};
  for (const c of categories) countsByCategory[c] = manifest.filter((m) => m.category === c).length;

  console.log(JSON.stringify({
    ok: true,
    outDir,
    readmePath,
    totalFiles: manifest.length,
    countsByCategory,
    manifest
  }, null, 2));
}

// ---------- 8. gen-project (FIXED & UPGRADED — True Audio Stems -> .dawproject / .rpp) ----------
const CRC32_TABLE = (() => {
  const tbl = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    tbl[i] = c >>> 0;
  }
  return tbl;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC32_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function buildZipBuffer(entries) {
  const localParts = [], centralParts = [];
  let offset = 0;
  for (const ent of entries) {
    const nameBuf = Buffer.from(ent.name.replace(/\\/g, '/'), 'utf8');
    const raw = Buffer.isBuffer(ent.data) ? ent.data : Buffer.from(String(ent.data), 'utf8');
    const comp = zlib.deflateRawSync(raw);
    const crc = crc32(raw);

    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4);
    lh.writeUInt16LE(0x0800, 6);
    lh.writeUInt16LE(8, 8);
    lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(comp.length, 18);
    lh.writeUInt32LE(raw.length, 22);
    lh.writeUInt16LE(nameBuf.length, 26);
    localParts.push(lh, nameBuf, comp);

    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(20, 4);
    cd.writeUInt16LE(20, 6);
    cd.writeUInt16LE(0x0800, 8);
    cd.writeUInt16LE(8, 10);
    cd.writeUInt32LE(crc, 16);
    cd.writeUInt32LE(comp.length, 20);
    cd.writeUInt32LE(raw.length, 24);
    cd.writeUInt16LE(nameBuf.length, 28);
    cd.writeUInt32LE(offset, 42);
    centralParts.push(cd, nameBuf);

    offset += lh.length + nameBuf.length + comp.length;
  }
  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...localParts, centralBuf, eocd]);
}

const BUS_DEFS = [
  {
    id: 'drums',
    name: 'Drums',
    color: '#3b82f6',
    exact: new Set(['kick', 'snare', 'hat', 'hats', 'hh', 'hihat', 'clap', 'claps', 'perc', 'drum', 'drums', 'tom', 'toms', 'cymbal', 'cymbals', 'oh', 'room', 'rim', 'crash', 'ride', 'shaker', 'tamb']),
    substr: ['kick', 'snare', 'hihat', 'clap', 'perc', 'drum', 'cymbal', 'crash', 'ride']
  },
  {
    id: 'bass',
    name: 'Bass',
    color: '#8b5cf6',
    exact: new Set(['bass', '808', 'sub', 'reese', 'moog']),
    substr: ['bass', '808']
  },
  {
    id: 'vocals',
    name: 'Vocals',
    color: '#ef4444',
    exact: new Set(['vox', 'vocal', 'vocals', 'lead', 'harmony', 'harmonies', 'adlib', 'adlibs', 'bgv', 'bgvs', 'backing', 'chorus', 'rap', 'choir', 'hook']),
    substr: ['vocal', 'harmony', 'adlib', 'chorus', 'backing']
  },
  {
    id: 'instruments',
    name: 'Instruments',
    color: '#10b981',
    exact: new Set(['gtr', 'guitar', 'guitars', 'piano', 'keys', 'key', 'synth', 'synths', 'pad', 'pads', 'string', 'strings', 'brass', 'arp', 'pluck', 'organ', 'rhodes', 'ep', 'bell', 'bells', 'flute', 'sax', 'violin', 'cello']),
    substr: ['guitar', 'piano', 'synth', 'string', 'brass', 'pluck', 'organ', 'rhodes']
  },
  {
    id: 'other',
    name: 'FX & Other',
    color: '#64748b',
    exact: new Set([]),
    substr: []
  }
];

function classifyStemBus(fileName) {
  const base = path.basename(fileName, path.extname(fileName)).toLowerCase();
  const tokens = base.split(/[^a-z0-9]+/).filter(Boolean);
  for (const bus of BUS_DEFS) {
    if (bus.id === 'other') continue;
    if (tokens.some((t) => bus.exact.has(t))) return bus;
    if (bus.substr.some((s) => base.includes(s))) return bus;
  }
  return BUS_DEFS[BUS_DEFS.length - 1];
}

function hexToReaperColor(hex) {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  // Reaper native PEAKCOL: 0x01000000 | (B << 16) | (G << 8) | R
  return (0x01000000 | (b << 16) | (g << 8) | r) >>> 0;
}

function reaperSourceType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.mp3') return 'MP3';
  if (ext === '.flac') return 'FLAC';
  if (ext === '.ogg') return 'VORBIS';
  return 'WAVE';
}

function cmdGenProject(args) {
  const stemsArg = args.audio || args.in;
  if (!stemsArg || !args.out) {
    throw new Error('Usage: gen-project --audio <stemsDir> --out <song.dawproject|song.rpp> [--bpm 120] [--title "Song"] [--artist "..."]');
  }
  requireBinary('ffprobe');

  const stemsDir = path.resolve(stemsArg);
  const outPath = path.resolve(args.out);
  const ext = path.extname(outPath).toLowerCase();
  const format = String(args.format || (ext === '.rpp' ? 'rpp' : 'dawproject')).toLowerCase();
  const bpm = parseFloat(args.bpm || '120');
  const title = args.title || path.basename(outPath, ext);
  const artist = args.artist || 'Independent Producer';

  const audioFiles = listAudioFiles(stemsDir);
  if (audioFiles.length === 0) throw new Error(`No audio files found in ${stemsDir}`);

  // Probe all stems and group into color-coded buses
  const busGroups = new Map();
  for (const def of BUS_DEFS) busGroups.set(def.id, { bus: def, tracks: [] });

  for (const fp of audioFiles) {
    const info = probeAudio(fp);
    const bus = classifyStemBus(info.file);
    busGroups.get(bus.id).tracks.push({
      name: path.basename(info.file, path.extname(info.file)),
      filePath: info.path,
      durationSec: info.durationSec,
      sampleRate: info.sampleRate || 48000,
      channels: info.channels || 2
    });
  }

  const activeBuses = [...busGroups.values()].filter((g) => g.tracks.length > 0);
  ensureDir(path.dirname(outPath));

  if (format === 'rpp') {
    const trackBlocks = [];
    for (const grp of activeBuses) {
      const col = hexToReaperColor(grp.bus.color);
      // Folder bus track (ISBUS 1 1 opens folder)
      trackBlocks.push([
        '  <TRACK',
        `    NAME "${grp.bus.name.replace(/"/g, '')} Bus"`,
        `    PEAKCOL ${col}`,
        '    VOLPAN 1 0 -1 -1 1',
        '    ISBUS 1 1',
        '  >'
      ].join('\n'));

      grp.tracks.forEach((trk, idx) => {
        const isLast = idx === grp.tracks.length - 1;
        const isbusLine = isLast ? '    ISBUS 2 -1' : '    ISBUS 0 0';
        const srcType = reaperSourceType(trk.filePath);
        const safeName = trk.name.replace(/"/g, '');
        const safePath = trk.filePath.replace(/"/g, '');
        trackBlocks.push([
          '  <TRACK',
          `    NAME "${safeName}"`,
          `    PEAKCOL ${col}`,
          '    VOLPAN 1 0 -1 -1 1',
          isbusLine,
          '    <ITEM',
          '      POSITION 0',
          `      LENGTH ${trk.durationSec.toFixed(6)}`,
          `      NAME "${safeName}"`,
          `      <SOURCE ${srcType}`,
          `        FILE "${safePath}"`,
          '      >',
          '    >',
          '  >'
        ].join('\n'));
      });
    }

    const rpp = [
      '<REAPER_PROJECT 0.1 "7.0" 1700000000',
      `  TEMPO ${bpm} 4 4`,
      ...trackBlocks,
      '>',
      ''
    ].join('\n');
    fs.writeFileSync(outPath, rpp, 'utf8');
    console.log(JSON.stringify({
      ok: true,
      format: 'rpp',
      out: outPath,
      bytes: Buffer.byteLength(rpp, 'utf8'),
      bpm,
      totalTracks: audioFiles.length,
      buses: activeBuses.map((g) => ({ name: g.bus.name, color: g.bus.color, count: g.tracks.length }))
    }, null, 2));
  } else if (format === 'dawproject') {
    const outDir = path.dirname(outPath);
    const structTracks = [
      '    <Track contentType="audio" loaded="true" id="id_master" name="Master">',
      '      <Channel audioChannels="2" role="master" id="id_ch_master">',
      '        <Volume unit="linear" value="1.0" id="id_vol_master"/>',
      '        <Pan unit="normalized" value="0.5" id="id_pan_master"/>',
      '      </Channel>',
      '    </Track>'
    ];
    const lanes = [];
    let trackSeq = 1;

    for (const grp of activeBuses) {
      const busId = `id_bus_${grp.bus.id}`;
      const busChId = `id_ch_bus_${grp.bus.id}`;
      structTracks.push(`    <Track contentType="tracks" loaded="true" id="${busId}" name="${xmlEscape(grp.bus.name)} Bus" color="${grp.bus.color}">`);
      structTracks.push(`      <Channel audioChannels="2" destination="id_ch_master" role="regular" id="${busChId}">`);
      structTracks.push(`        <Volume unit="linear" value="1.0" id="id_vol_bus_${grp.bus.id}"/>`);
      structTracks.push(`        <Pan unit="normalized" value="0.5" id="id_pan_bus_${grp.bus.id}"/>`);
      structTracks.push('      </Channel>');

      for (const trk of grp.tracks) {
        const tid = `id_trk_${trackSeq++}`;
        const relPath = path.relative(outDir, trk.filePath).replace(/\\/g, '/');
        structTracks.push(`      <Track contentType="audio" loaded="true" id="${tid}" name="${xmlEscape(trk.name)}" color="${grp.bus.color}">`);
        structTracks.push(`        <Channel audioChannels="${trk.channels}" destination="${busChId}" role="regular" id="ch_${tid}">`);
        structTracks.push(`          <Volume unit="linear" value="0.85" id="vol_${tid}"/>`);
        structTracks.push(`          <Pan unit="normalized" value="0.5" id="pan_${tid}"/>`);
        structTracks.push('        </Channel>');
        structTracks.push('      </Track>');

        lanes.push([
          `      <Lanes track="${tid}">`,
          '        <Clips>',
          `          <Clip name="${xmlEscape(trk.name)}" time="0.0" duration="${trk.durationSec.toFixed(6)}">`,
          `            <Audio sampleRate="${trk.sampleRate}" channels="${trk.channels}" duration="${trk.durationSec.toFixed(6)}">`,
          `              <File path="${xmlEscape(relPath)}" external="true"/>`,
          '            </Audio>',
          '          </Clip>',
          '        </Clips>',
          '      </Lanes>'
        ].join('\n'));
      }
      structTracks.push('    </Track>');
    }

    const projectXml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<Project version="1.0">',
      '  <Application name="MusicGravity" version="2.0"/>',
      '  <Transport>',
      `    <Tempo max="666.0" min="20.0" unit="bpm" value="${bpm}" id="id_tempo" name="Tempo"/>`,
      '    <TimeSignature denominator="4" numerator="4" id="id_ts"/>',
      '  </Transport>',
      '  <Structure>',
      ...structTracks,
      '  </Structure>',
      '  <Arrangement id="id_arr">',
      '    <Lanes timeUnit="seconds">',
      ...lanes,
      '    </Lanes>',
      '  </Arrangement>',
      '</Project>',
      ''
    ].join('\n');

    const metaXml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<MetaData>',
      `  <Title>${xmlEscape(title)}</Title>`,
      `  <Artist>${xmlEscape(artist)}</Artist>`,
      '  <Comment>Generated by MusicGravity v2.0</Comment>',
      '</MetaData>',
      ''
    ].join('\n');

    const zipBuf = buildZipBuffer([
      { name: 'metadata.xml', data: metaXml },
      { name: 'project.xml', data: projectXml }
    ]);
    fs.writeFileSync(outPath, zipBuf);
    console.log(JSON.stringify({
      ok: true,
      format: 'dawproject',
      out: outPath,
      bytes: zipBuf.length,
      bpm,
      totalTracks: audioFiles.length,
      buses: activeBuses.map((g) => ({ name: g.bus.name, color: g.bus.color, count: g.tracks.length }))
    }, null, 2));
  } else {
    throw new Error(`Unknown --format '${format}'. Use: dawproject | rpp`);
  }
}

// ---------- 9. archive-project (NEW — Dedup & Lossless FLAC Pack/Restore) ----------
function sha256File(filePath) {
  const hash = crypto.createHash('sha256');
  const data = fs.readFileSync(filePath);
  hash.update(data);
  return hash.digest('hex');
}

function cmdArchiveProject(args) {
  const mode = String(args.mode || '').toLowerCase();
  if (!mode || !args.in) {
    throw new Error('Usage:\n  archive-project --mode dedup --in <dir> [--clean-names] [--dry-run]\n  archive-project --mode pack --in <dir> --out <archiveDir> [--bpm 120] [--key "Am"] [--note "..."]\n  archive-project --mode restore --in <archiveDir> --out <restoreDir>');
  }

  const inDir = path.resolve(args.in);

  if (mode === 'dedup') {
    const dryRun = Boolean(args['dry-run']);
    const cleanNames = Boolean(args['clean-names']);
    const allFiles = walkFiles(inDir, new Set(['_duplicates']))
      .filter((f) => SAMPLE_EXTS.has(path.extname(f).toLowerCase()))
      .sort();

    const seenHashes = new Map();
    const duplicates = [];
    const renamed = [];
    let wastedBytes = 0;

    for (const fp of allFiles) {
      const h = sha256File(fp);
      const size = fs.statSync(fp).size;
      if (seenHashes.has(h)) {
        wastedBytes += size;
        const rel = path.relative(inDir, fp);
        const dupDst = path.join(inDir, '_duplicates', rel);
        if (!dryRun) moveFileSync(fp, dupDst);
        duplicates.push({
          duplicate: fp,
          original: seenHashes.get(h),
          movedTo: dupDst,
          bytes: size,
          dryRun
        });
      } else {
        let keptPath = fp;
        if (cleanNames) {
          const dir = path.dirname(fp);
          const ext = path.extname(fp);
          const origBase = path.basename(fp, ext);
          const cleanBase = sanitizeBaseName(origBase);
          if (cleanBase !== origBase) {
            let candidate = path.join(dir, `${cleanBase}${ext}`);
            let n = 2;
            while (candidate !== fp && fs.existsSync(candidate)) {
              candidate = path.join(dir, `${cleanBase}_${n++}${ext}`);
            }
            if (!dryRun) moveFileSync(fp, candidate);
            renamed.push({ from: fp, to: candidate, dryRun });
            keptPath = candidate;
          }
        }
        seenHashes.set(h, keptPath);
      }
    }

    console.log(JSON.stringify({
      ok: true,
      mode: 'dedup',
      dryRun,
      scannedFiles: allFiles.length,
      uniqueFiles: seenHashes.size,
      duplicateCount: duplicates.length,
      wastedBytes,
      wastedSpace: formatBytes(wastedBytes),
      renamedCount: renamed.length,
      duplicates,
      renamed
    }, null, 2));
  } else if (mode === 'pack') {
    if (!args.out) throw new Error('archive-project --mode pack requires --out <archiveDir>');
    requireBinary('ffmpeg');
    requireBinary('ffprobe');

    const outDir = path.resolve(args.out);
    ensureDir(outDir);
    const allFiles = walkFiles(inDir, new Set(['_duplicates'])).sort();

    let origWavBytes = 0;
    let flacBytes = 0;
    let convertedCount = 0;
    let copiedCount = 0;
    const fileManifest = [];

    for (const fp of allFiles) {
      const rel = path.relative(inDir, fp);
      const ext = path.extname(fp).toLowerCase();

      if (ext === '.wav') {
        const info = probeAudio(fp);
        // 32-bit/64-bit float WAVs cannot be stored losslessly in FLAC; copy as-is
        if (/^pcm_f(32|64)/i.test(info.codec)) {
          const dst = path.join(outDir, rel);
          ensureDir(path.dirname(dst));
          fs.copyFileSync(fp, dst);
          copiedCount++;
          fileManifest.push({
            type: 'wav-float-passthrough',
            archiveRel: rel.replace(/\\/g, '/'),
            originalRel: rel.replace(/\\/g, '/'),
            codec: info.codec,
            sampleRate: info.sampleRate,
            bits: info.bits,
            channels: info.channels,
            originalBytes: info.sizeBytes,
            archivedBytes: info.sizeBytes
          });
          continue;
        }

        const flacRel = rel.replace(/\.wav$/i, '.flac');
        const dstFlac = path.join(outDir, flacRel);
        ensureDir(path.dirname(dstFlac));
        execFileSync('ffmpeg', ['-y', '-i', fp, '-c:a', 'flac', '-compression_level', '8', dstFlac], { stdio: 'pipe' });

        if (!fs.existsSync(dstFlac) || fs.statSync(dstFlac).size === 0) {
          throw new Error(`FLAC verification failed for ${fp}`);
        }
        const outSize = fs.statSync(dstFlac).size;
        origWavBytes += info.sizeBytes;
        flacBytes += outSize;
        convertedCount++;

        fileManifest.push({
          type: 'flac',
          archiveRel: flacRel.replace(/\\/g, '/'),
          originalRel: rel.replace(/\\/g, '/'),
          codec: info.codec,
          sampleRate: info.sampleRate,
          bits: info.bits || 24,
          channels: info.channels,
          originalBytes: info.sizeBytes,
          archivedBytes: outSize
        });
      } else {
        const dst = path.join(outDir, rel);
        ensureDir(path.dirname(dst));
        fs.copyFileSync(fp, dst);
        copiedCount++;
        fileManifest.push({
          type: 'passthrough',
          archiveRel: rel.replace(/\\/g, '/'),
          originalRel: rel.replace(/\\/g, '/'),
          archivedBytes: fs.statSync(dst).size
        });
      }
    }

    const savedBytes = Math.max(0, origWavBytes - flacBytes);
    const savedPct = origWavBytes > 0 ? +((savedBytes / origWavBytes) * 100).toFixed(1) : 0;

    const summary = {
      schema: 'musicgravity-archive-v2',
      createdAt: new Date().toISOString(),
      sourceDir: inDir,
      bpm: args.bpm ? parseFloat(args.bpm) : null,
      key: args.key || null,
      note: args.note || null,
      stats: {
        wavConvertedToFlac: convertedCount,
        otherFilesCopied: copiedCount,
        originalWavBytes: origWavBytes,
        archivedFlacBytes: flacBytes,
        savedBytes,
        savedSpace: formatBytes(savedBytes),
        savedPercent: savedPct
      },
      files: fileManifest
    };

    const summaryPath = path.join(outDir, 'project-summary.json');
    fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2), 'utf8');
    console.log(JSON.stringify({ ok: true, mode: 'pack', outDir, summaryPath, ...summary.stats }, null, 2));
  } else if (mode === 'restore') {
    if (!args.out) throw new Error('archive-project --mode restore requires --out <restoreDir>');
    requireBinary('ffmpeg');
    requireBinary('ffprobe');

    const outDir = path.resolve(args.out);
    ensureDir(outDir);
    const summaryPath = path.join(inDir, 'project-summary.json');
    const summary = fs.existsSync(summaryPath) ? JSON.parse(fs.readFileSync(summaryPath, 'utf8')) : null;
    const manifestByRel = new Map();
    if (summary?.files) {
      for (const entry of summary.files) manifestByRel.set(entry.archiveRel, entry);
    }

    const allFiles = walkFiles(inDir).sort();
    let restoredCount = 0;
    let copiedCount = 0;
    let totalRestoredBytes = 0;

    for (const fp of allFiles) {
      const relPosix = path.relative(inDir, fp).replace(/\\/g, '/');
      if (relPosix === 'project-summary.json') continue;

      const entry = manifestByRel.get(relPosix);
      if (path.extname(fp).toLowerCase() === '.flac') {
        const targetRel = entry?.originalRel || relPosix.replace(/\.flac$/i, '.wav');
        const dstWav = path.join(outDir, targetRel);
        ensureDir(path.dirname(dstWav));

        const bits = entry?.bits || probeAudio(fp).bits || 24;
        const sr = entry?.sampleRate || probeAudio(fp).sampleRate || 48000;
        const codec = entry?.codec && /^pcm_/i.test(entry.codec) ? entry.codec : pcmCodecForBits(bits);

        execFileSync('ffmpeg', ['-y', '-i', fp, '-ar', String(sr), '-c:a', codec, dstWav], { stdio: 'pipe' });
        if (!fs.existsSync(dstWav) || fs.statSync(dstWav).size === 0) {
          throw new Error(`WAV restore verification failed for ${fp}`);
        }
        totalRestoredBytes += fs.statSync(dstWav).size;
        restoredCount++;
      } else {
        const dst = path.join(outDir, relPosix);
        ensureDir(path.dirname(dst));
        fs.copyFileSync(fp, dst);
        copiedCount++;
      }
    }

    console.log(JSON.stringify({
      ok: true,
      mode: 'restore',
      outDir,
      restoredWavCount: restoredCount,
      copiedOtherCount: copiedCount,
      totalRestoredBytes,
      totalRestoredSpace: formatBytes(totalRestoredBytes)
    }, null, 2));
  } else {
    throw new Error(`Unknown --mode '${mode}'. Use: dedup | pack | restore`);
  }
}

// ---------- CLI Dispatch ----------
function main() {
  const args = parseArgs(process.argv.slice(2));
  const cmd = args._[0];
  const commands = {
    'prep-audio': cmdPrepAudio,
    'release-qc': cmdReleaseQc,
    'export-release': cmdExportRelease,
    'slice-audio': cmdSliceAudio,
    'audio-analyze': cmdAudioAnalyze,
    'compare-ref': cmdCompareRef,
    'deliver-pack': cmdDeliverPack,
    'gen-project': cmdGenProject,
    'archive-project': cmdArchiveProject
  };
  if (!cmd || !commands[cmd]) {
    console.error(`MusicGravity v2.0 — Unknown command.\nAvailable: ${Object.keys(commands).join(', ')}`);
    process.exit(1);
  }
  commands[cmd](args);
}

try {
  main();
} catch (err) {
  console.error(JSON.stringify({ ok: false, error: err.message }, null, 2));
  process.exit(1);
}
