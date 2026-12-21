(function () {
  'use strict';

  const I18N = {
    zh: {
      pageTitle: 'MusicGravity — 给独立音乐人的 Antigravity (AGY) MIDI / 音频后处理插件',
      badge: 'Antigravity (AGY) 插件 · Skill',
      'hero.desc': '装在 Antigravity 里的 MIDI / 音频后处理插件（不是 DAW 也不是 VST）。录完 MIDI 或导完分轨后，直接在对话里让它帮你清杂音、转格式、做发行质检。',
      'hero.download': '下载 Windows 安装包 (40 KB)',
      'hero.downloadShort': '下载安装包',
      'hero.github': 'GitHub 仓库',
      'hero.subline': '适用 Cubase / FL Studio / Studio One / Ableton Live / Reaper',
      'sec.features': '能做什么',
      'sec.featuresSub': '只处理导出来的 MIDI 和音频文件，不碰声卡驱动，不干扰 DAW 录音',
      'diag.raw': '原始录音 MIDI',
      'diag.clean': '处理后对齐',
      'feat.1.title': 'MIDI 延迟补偿与音符清洗',
      'feat.1.desc': '按文件自带的 BPM 和 PPQN 做毫秒级整体前移（--shift-ms），保留原本手感；同时支持网格量化、9 种音阶归位、力度范围限制、人性化微偏移、Legato 连音修整、重叠去重和删误触鬼音。',
      'feat.2.title': '钢琴和弦拆声部',
      'feat.2.desc': '把单轨复音和弦拆成 Top / Inner / Bass 三条独立音轨，可选直接带上 lofi、strings、brass、synth 的 GM 乐器号预设。',
      'feat.3.title': '分轨转码、自动切片与基础 DSP',
      'feat.3.desc': '混杂分轨批量转 48kHz / 24-bit WAV，重名自动加后缀不覆盖；按 BPM 网格或静音切采样，自带 5ms 防爆音微淡入淡出；内置 4 套基础混音/母带链。',
      'feat.4.title': '发行质检、多平台打包与工程封装',
      'feat.4.desc': '按 Spotify (-14) / 网易云 (-11) / Club (-9) 标准检查响度、真峰值、相位和分轨对齐；一次导出 44.1k WAV + 320k 带标签 MP3 + 30 秒副歌片段；直接打成 .dawproject 或 .rpp 工程。',
      'sec.scenarios': '常见用法',
      'sec.scenariosSub': '平时编曲、混音、发行前最常遇到的四类重复活',
      'sc.1.tag': '场景 01 · 录完 MIDI',
      'sc.1.title': '键盘录进去整体偏晚，还带误触鬼音',
      'sc.1.li1': '按毫秒整体往前挪（比如 -20ms）补硬件/驱动延迟，不破坏原本律动',
      'sc.1.li2': '删掉极短的低力度误触鬼音（<20 ticks）和重叠音符，可选修整 Legato',
      'sc.1.li3': '需要时顺手跑一遍 16 分量化、9 种调式音阶归位和力度上下限收束',
      'sc.2.tag': '场景 02 · 和弦编配',
      'sc.2.title': '把钢琴和弦草稿拆成三轨直接进 DAW',
      'sc.2.li1': '把单轨复音和弦拆成 Top（高音/旋律）、Inner（内声部）、Bass（低音）三条轨',
      'sc.2.li2': '可选附带 lofi / strings / brass / synth 的 GM 音色号',
      'sc.2.li3': '直接封装成 .dawproject（Cubase 14+ / Studio One 6.5+ / Bitwig 5+）或 .rpp（Reaper）',
      'sc.3.tag': '场景 03 · 分轨与采样',
      'sc.3.title': '整理混杂分轨、切打击乐采样、出 Demo',
      'sc.3.li1': '把 MP3 / 44.1k / 96k 混杂分轨统一转 48kHz / 24-bit WAV，重名自动编号不覆盖',
      'sc.3.li2': '按 BPM/拍网格切 Loop，或按静音切单发采样，自动加 5ms 防爆音淡入淡出',
      'sc.3.li3': '自带 vocal-clean、drum-punch、demo-master、lofi-warm 四套基础 DSP 链',
      'sc.4.tag': '场景 04 · 发行前检查',
      'sc.4.title': '上传流媒体和短视频平台前最后过一遍',
      'sc.4.li1': '检查多轨分轨长度有没有对歪（偏差 >0.05s 报警），顺手拦掉有损或静音文件',
      'sc.4.li2': '按 Spotify (-14) / 网易云 (-11) / Club (-9) LUFS 检查响度、真峰值和立体声相位',
      'sc.4.li3': '一次导出 44.1k/16-bit WAV、320k 带完整 ID3 标签 MP3 和 30 秒副歌 Hook 片段',
      'sc.scopeBadge': '边界说明',
      'sc.scopeDesc': '只碰硬盘里导出来的 MIDI 和音频文件。不拦实时 MIDI 录音，不读写 .cpr / .flp / .song 闭源工程，也不会自动加载第三方 VST3 插件。',
      'sec.tutorial': 'Windows 安装步骤',
      'sec.tutorialSub': '下载 40 KB 安装包后按下面 3 步走就行，点击右侧截图可以放大',
      'tut.s1.tab': '运行安装包 · 检查环境',
      'tut.s1.sub': '看一眼 Node.js 和 FFmpeg，点「下一步」',
      'tut.s2.tab': '选安装位置 · 立即安装',
      'tut.s2.sub': '选全局或单项目目录，点「立即安装」',
      'tut.s3.tab': '安装完成 · 核对文件',
      'tut.s3.sub': '看到 4 个文件释放完成，点「完成」',
      'tut.zoomTip': '点击截图放大',
      'manual.title': '手动安装与日常用法',
      'manual.sub': 'macOS / Linux 用户，或者不想用安装包的 Windows 用户，直接复制目录就行',
      'manual.copyPath': '把仓库里的 MusicGravity 文件夹复制到 ~/.gemini/config/skills/MusicGravity/（全局）或 <项目目录>/.agents/skills/MusicGravity/（仅当前项目），不需要 npm install。',
      'manual.chatTitle': '在 Antigravity 对话里直接说',
      'manual.chatExample': '把 take.mid 整体提前 20ms，删掉 20 ticks 以下的误触鬼音，力度限制在 60 到 110 之间。',
      'manual.cliTitle': '或者直接在终端跑 CLI',
      'btn.copy': '复制',
      'btn.copied': '已复制',
      langToggle: 'EN'
    },
    en: {
      pageTitle: 'MusicGravity — Antigravity (AGY) MIDI & Audio Post-Processing Plugin',
      badge: 'Antigravity (AGY) Plugin · Skill',
      'hero.desc': 'An Antigravity (AGY) plugin for offline MIDI and audio post-processing — not a standalone DAW or VST. Export your MIDI or stems, then ask Antigravity to clean them up, convert formats, or run release QC.',
      'hero.download': 'Download Windows Setup (40 KB)',
      'hero.downloadShort': 'Download Setup',
      'hero.github': 'GitHub Repo',
      'hero.subline': 'Works with Cubase / FL Studio / Studio One / Ableton Live / Reaper',
      'sec.features': 'What It Does',
      'sec.featuresSub': 'Works only on exported MIDI and audio files — never touches your audio driver or live recording',
      'diag.raw': 'Recorded MIDI',
      'diag.clean': 'Aligned Output',
      'feat.1.title': 'MIDI Latency Shift & Cleanup',
      'feat.1.desc': "Shift late recordings earlier in milliseconds (--shift-ms) using the file's own BPM and PPQN without flattening your groove. Also handles grid quantize, 9-scale snap, velocity clamp, humanize, legato, overlap dedup, and ghost-note cleanup.",
      'feat.2.title': 'Polyphonic Voice Splitting',
      'feat.2.desc': 'Split a single piano chord track into Top, Inner, and Bass tracks, with optional GM Program Change presets (lofi, strings, brass, synth).',
      'feat.3.title': 'Batch Stem Prep, Slicing & Basic DSP',
      'feat.3.desc': 'Convert mixed folders to 48kHz / 24-bit WAV with collision-safe names, slice loops by BPM grid or one-shots by silence with 5ms anti-click fades, and run 4 starter DSP chains.',
      'feat.4.title': 'Release QC, Export & Open DAW Projects',
      'feat.4.desc': 'Check Spotify (-14), NetEase (-11), or Club (-9) LUFS, True Peak, stereo phase, and stem alignment; export 44.1k WAV + 320k ID3 MP3 + 30s hook clip at once; pack directly into .dawproject or .rpp.',
      'sec.scenarios': 'Common Use Cases',
      'sec.scenariosSub': 'Four repetitive post-recording jobs this plugin takes off your hands',
      'sc.1.tag': 'CASE 01 · AFTER RECORDING',
      'sc.1.title': 'MIDI take came in late with stray ghost notes',
      'sc.1.li1': 'Pull the whole take earlier in milliseconds (e.g. -20ms) to fix hardware/driver lag while keeping human timing',
      'sc.1.li2': 'Drop tiny low-velocity mis-triggers (<20 ticks) and duplicate overlaps, with optional legato repair',
      'sc.1.li3': 'Optionally run 1/16 quantize, 9-scale snapping, and velocity clamping in the same pass',
      'sc.2.tag': 'CASE 02 · ARRANGEMENT',
      'sc.2.title': 'Split a piano chord sketch straight into DAW tracks',
      'sc.2.li1': 'Separate polyphonic chords into Top, Inner, and Bass tracks',
      'sc.2.li2': 'Attach optional GM Program Change presets (lofi, strings, brass, synth)',
      'sc.2.li3': 'Pack straight into .dawproject (Cubase 14+ / Studio One 6.5+ / Bitwig 5+) or .rpp (Reaper)',
      'sc.3.tag': 'CASE 03 · STEMS & SAMPLES',
      'sc.3.title': 'Prep mixed stems, chop percussion & bounce quick demos',
      'sc.3.li1': 'Batch-convert mixed MP3 / 44.1k / 96k stems to 48kHz / 24-bit WAV without overwriting duplicate names',
      'sc.3.li2': 'Slice loops on a BPM/beat grid or cut one-shots by silence detection with 5ms anti-click fades',
      'sc.3.li3': 'Apply 4 starter DSP chains: vocal-clean, drum-punch, demo-master, and lofi-warm',
      'sc.4.tag': 'CASE 04 · BEFORE RELEASE',
      'sc.4.title': 'Final check and export for streaming & short video',
      'sc.4.li1': 'Check multitrack stem lengths (warns if off by >0.05s) and flag lossy or silent files',
      'sc.4.li2': 'Check LUFS against Spotify (-14), NetEase (-11), or Club (-9), plus True Peak and stereo phase',
      'sc.4.li3': 'Export 44.1k/16-bit WAV, 320k MP3 with ID3v2 tags, and a faded 30s hook clip in one run',
      'sc.scopeBadge': 'LIMITS',
      'sc.scopeDesc': 'Only touches exported MIDI and audio files on disk. Never hooks live MIDI recording, never reads/writes closed .cpr / .flp / .song files, and never loads third-party VST3 plugins.',
      'sec.tutorial': 'Windows Setup Guide',
      'sec.tutorialSub': '3 quick steps with the 40 KB Windows installer — click any screenshot to zoom in',
      'tut.s1.tab': 'Run Setup · Check Environment',
      'tut.s1.sub': 'Check Node.js & FFmpeg, click Next',
      'tut.s2.tab': 'Pick Folder · Install',
      'tut.s2.sub': 'Global or workspace install, click Install',
      'tut.s3.tab': 'Done · Check Files',
      'tut.s3.sub': 'Confirm the 4 installed files, click Finish',
      'tut.zoomTip': 'Click screenshot to zoom',
      'manual.title': 'Manual Install & Usage',
      'manual.sub': 'On macOS / Linux, or if you prefer not to use the installer, just copy the folder',
      'manual.copyPath': 'Copy the MusicGravity folder into ~/.gemini/config/skills/MusicGravity/ (global) or <project>/.agents/skills/MusicGravity/ (workspace only). No npm install needed.',
      'manual.chatTitle': 'Just ask in Antigravity chat',
      'manual.chatExample': 'Shift take.mid earlier by 20ms, drop ghost notes under 20 ticks, and keep velocity between 60 and 110.',
      'manual.cliTitle': 'Or run the CLI directly',
      'btn.copy': 'Copy',
      'btn.copied': 'Copied',
      langToggle: '中文'
    }
  };

  const TUTORIAL_STEPS = [
    {
      badge: 'STEP 01',
      img: '/images/step1-env.png',
      zh: {
        title: '双击 MusicGravity-Setup.exe，确认环境后点「下一步」',
        desc: '安装向导会自动检查本机有没有 Node.js 18+（必须）和 FFmpeg（跑音频命令才需要）。确认没问题后点右下角黑色「下一步」。如果还没装 FFmpeg，可以先复制下面这句在终端装好：'
      },
      en: {
        title: 'Run MusicGravity-Setup.exe, check tools, click Next',
        desc: 'The installer checks for Node.js 18+ (required) and FFmpeg (only needed for audio commands). Click Next at the bottom right. Missing FFmpeg on Windows? Install it with:'
      },
      code: 'winget install Gyan.FFmpeg'
    },
    {
      badge: 'STEP 02',
      img: '/images/step2-path.png',
      zh: {
        title: '选全局安装或单个工作区，点「立即安装」',
        desc: '默认勾选「全局安装」（~/.gemini/config/skills/MusicGravity），装完后所有 Antigravity 对话都能用；如果只想给某一个工程用，切到第二项选目录，再点右下角「立即安装」。'
      },
      en: {
        title: 'Pick Global or Workspace install, then click Install',
        desc: 'Global install (~/.gemini/config/skills/MusicGravity) is checked by default so every Antigravity project sees the plugin. Or switch to a single workspace folder, then click Install.'
      },
      code: '~/.gemini/config/skills/MusicGravity'
    },
    {
      badge: 'STEP 03',
      img: '/images/step3-done.png',
      zh: {
        title: '确认 4 个文件都已释放，点「完成」',
        desc: '1 秒内会把 SKILL.md、中英文 README 和 scripts/musicgravity.mjs 复制到位。看到绿色对勾点「完成」，在 Antigravity 里新开一个对话就能直接用了。'
      },
      en: {
        title: 'Confirm the 4 files are in place, then click Finish',
        desc: 'Setup copies SKILL.md, both READMEs, and scripts/musicgravity.mjs in under a second. Click Finish and start a new Antigravity chat to use it.'
      },
      code: 'node ~/.gemini/config/skills/MusicGravity/scripts/musicgravity.mjs --help'
    }
  ];

  function getCookie(name) {
    const m = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
    return m ? decodeURIComponent(m[1]) : null;
  }

  function detectLang() {
    try {
      const q = new URLSearchParams(window.location.search).get('lang');
      if (q === 'zh' || q === 'en') return q;
    } catch (e) {}
    const c = getCookie('site_lang');
    if (c === 'zh' || c === 'en') return c;
    try {
      const s = localStorage.getItem('site_lang');
      if (s === 'zh' || s === 'en') return s;
    } catch (e) {}
    return (navigator.language || 'zh').toLowerCase().startsWith('zh') ? 'zh' : 'en';
  }

  function saveLang(l) {
    try { localStorage.setItem('site_lang', l); } catch (e) {}
    document.cookie = 'site_lang=' + l + '; path=/; max-age=31536000; SameSite=Lax';
    if (location.hostname === 'funcdle.win' || location.hostname.endsWith('.funcdle.win')) {
      document.cookie = 'site_lang=' + l + '; path=/; max-age=31536000; SameSite=Lax; domain=.funcdle.win';
    }
  }

  let lang = detectLang();
  let activeStep = 0;
  saveLang(lang);

  function renderStep(index) {
    activeStep = index;
    const item = TUTORIAL_STEPS[index] || TUTORIAL_STEPS[0];
    const copy = item[lang] || item.zh;
    document.querySelectorAll('.tut-tab').forEach((tab, i) => {
      const isAct = i === index;
      tab.classList.toggle('is-active', isAct);
      tab.setAttribute('aria-selected', isAct ? 'true' : 'false');
    });
    const badge = document.getElementById('stageBadge');
    const title = document.getElementById('stageTitle');
    const desc = document.getElementById('stageDesc');
    const code = document.getElementById('stageCode');
    const copyBtn = document.getElementById('stageCopyBtn');
    const img = document.getElementById('stageImg');

    if (badge) badge.textContent = item.badge;
    if (title) title.textContent = copy.title;
    if (desc) desc.textContent = copy.desc;
    if (code) code.textContent = item.code;
    if (copyBtn) copyBtn.setAttribute('data-copy', item.code);
    if (img && item.img) {
      img.src = item.img;
      img.alt = copy.title;
    }
  }

  function applyLang() {
    const dict = I18N[lang] || I18N.zh;
    document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
    document.title = dict.pageTitle;
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const k = el.getAttribute('data-i18n');
      if (dict[k]) el.textContent = dict[k];
    });
    const langBtn = document.getElementById('langBtn');
    if (langBtn) langBtn.textContent = dict.langToggle;
    renderStep(activeStep);
  }

  function initBackground() {
    const canvas = document.getElementById('bgCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let W = 0, H = 0, dpr = 1;
    let targetMx = 0.5, targetMy = 0.5, targetInfluence = 0;
    let smoothMx = 0.5, smoothMy = 0.5, smoothInfluence = 0;

    const waves = [
      { yRatio: 0.22, amp: 20, freq: 0.0026, speed: 0.00042, phase: 0.0, alpha: 0.065, width: 1.4 },
      { yRatio: 0.42, amp: 26, freq: 0.0021, speed: 0.00034, phase: 1.8, alpha: 0.055, width: 1.2 },
      { yRatio: 0.64, amp: 22, freq: 0.0028, speed: 0.00048, phase: 3.4, alpha: 0.050, width: 1.2 },
      { yRatio: 0.82, amp: 18, freq: 0.0024, speed: 0.00038, phase: 5.1, alpha: 0.042, width: 1.1 }
    ];

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function drawFrame(now) {
      ctx.clearRect(0, 0, W, H);
      smoothMx += (targetMx - smoothMx) * 0.065;
      smoothMy += (targetMy - smoothMy) * 0.065;
      smoothInfluence += (targetInfluence - smoothInfluence) * 0.05;

      const mxPx = smoothMx * W;
      const myPx = smoothMy * H;
      const sigmaX = Math.max(180, W * 0.2);
      const invTwoSigmaX2 = 1 / (2 * sigmaX * sigmaX);
      const step = 18;

      for (let wIdx = 0; wIdx < waves.length; wIdx++) {
        const w = waves[wIdx];
        const baseY = H * w.yRatio;
        const dyCenter = myPx - baseY;
        const verticalPull = dyCenter * Math.exp(-(dyCenter * dyCenter) / (2 * 220 * 220)) * 0.24 * smoothInfluence;
        const t = now * w.speed + w.phase;

        ctx.beginPath();
        for (let x = 0; x <= W + step; x += step) {
          const dx = x - mxPx;
          const gaussX = Math.exp(-(dx * dx) * invTwoSigmaX2);
          const y = baseY
            + Math.sin(x * w.freq + t) * w.amp
            + Math.cos(x * w.freq * 0.55 - t * 0.7) * (w.amp * 0.42)
            + verticalPull * gaussX;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = `rgba(17, 19, 24, ${w.alpha})`;
        ctx.lineWidth = w.width;
        ctx.stroke();
      }

      if (!reduceMotion) requestAnimationFrame(drawFrame);
    }

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', (e) => {
      targetMx = e.clientX / Math.max(1, W);
      targetMy = e.clientY / Math.max(1, H);
      targetInfluence = 1;
    }, { passive: true });
    document.addEventListener('pointerleave', () => { targetInfluence = 0; });

    requestAnimationFrame(drawFrame);
  }

  function bindCopyButton(btn) {
    if (!btn) return;
    btn.addEventListener('click', () => {
      const text = btn.getAttribute('data-copy') || '';
      navigator.clipboard?.writeText(text).then(() => {
        btn.textContent = I18N[lang]['btn.copied'];
        setTimeout(() => { btn.textContent = I18N[lang]['btn.copy']; }, 1500);
      });
    });
  }

  function initUI() {
    applyLang();

    document.querySelectorAll('.tut-tab').forEach((tab) => {
      tab.addEventListener('click', () => renderStep(Number(tab.dataset.step) || 0));
    });

    const langBtn = document.getElementById('langBtn');
    if (langBtn) {
      langBtn.addEventListener('click', () => {
        lang = lang === 'zh' ? 'en' : 'zh';
        saveLang(lang);
        applyLang();
      });
    }

    bindCopyButton(document.getElementById('stageCopyBtn'));
    bindCopyButton(document.getElementById('manualCopyBtn'));

    const stageImg = document.getElementById('stageImg');
    const lightbox = document.getElementById('lightbox');
    const lightboxImg = document.getElementById('lightboxImg');
    if (stageImg && lightbox && lightboxImg) {
      stageImg.addEventListener('click', () => {
        lightboxImg.src = stageImg.src;
        lightboxImg.alt = stageImg.alt;
        lightbox.classList.add('open');
      });
      lightbox.addEventListener('click', () => lightbox.classList.remove('open'));
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') lightbox.classList.remove('open');
      });
    }
  }

  function boot() {
    initUI();
    initBackground();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
