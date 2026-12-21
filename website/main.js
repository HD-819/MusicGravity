(function () {
  'use strict';

  const I18N = {
    zh: {
      pageTitle: 'MusicGravity — 独立音乐制作人 MIDI / 音频后处理 Skill',
      'hero.desc': '面向独立音乐制作人的按需 MIDI / 音频后处理 Skill，把编曲录音后的机械收尾压缩为单条指令。',
      'hero.download': '下载 Windows 安装包 (40 KB)',
      'hero.downloadShort': '下载安装包',
      'hero.github': 'GitHub 仓库',
      'hero.subline': '零依赖（仅 Node.js 18+ 与可选 FFmpeg） · 零后台常驻 · 适用 Cubase / FL Studio / Studio One / Ableton Live / Reaper',
      'sec.features': '主要功能',
      'sec.featuresSub': '只做确定性后处理，不接管声卡、不干扰实时 DAW 录制',
      'feat.1.title': '录音延迟补偿与音符清洗',
      'feat.1.desc': '按文件 BPM 与 PPQN 毫秒级前移补偿（--shift-ms），不破坏原始演奏手感；一站式完成网格量化、9 种音阶归位、力度区间限制、人性化微偏移、Legato 连音修整、去重与误触鬼音清理。',
      'feat.2.title': '复音和弦智能拆声部',
      'feat.2.desc': '将钢琴和弦草稿拆为 Top / Inner / Bass 三条独立音轨，内置 lofi、strings、brass、synth 等 GM 音色预设。',
      'feat.3.title': '分轨转码、自动切片与基础 DSP',
      'feat.3.desc': '混杂分轨一键统一 48kHz / 24-bit WAV 防重名覆盖；按 BPM 网格或静音自动切片并加 5ms 防爆音淡入淡出；内置 4 套基础混音/母带链。',
      'feat.4.title': '发行质检、多平台打包与开放工程封装',
      'feat.4.desc': '核验 Spotify (-14) / 网易云 (-11) / Club (-9) LUFS、真峰值、相位与分轨对齐；一次导出 44.1k WAV + 320k ID3 MP3 + 30 秒副歌切片；直接封装 .dawproject / .rpp 工程。',
      'sec.why': '为什么能提速',
      'sec.whySub': '把编曲和录音后最耗时的机械收尾，压缩成不到一秒的确定性批处理',
      'why.before': '传统 DAW 手动操作',
      'why.beforeTime': '15–30 分钟 / 曲',
      'why.beforeDesc': '放大卷帘窗关吸附肉眼拖延迟、逐条删鬼音、Ctrl 点选拆三轨、20 条混杂分轨逐个转码改名、挂多个表头测响度相位后再分 3 次导出打包。',
      'why.after': '使用 MusicGravity',
      'why.afterTime': '数秒完成',
      'why.afterDesc': '无需手敲参数，在 Antigravity 对话里直接说清需求（或运行单条 CLI），全部可批处理、可复现，零空闲内存占用。',
      'why.m1.val': '< 1 秒',
      'why.m1.title': 'MIDI 延迟前移 + 全套清洗',
      'why.m1.desc': '替代卷帘窗反复缩放与 Logical Editor 弹窗，一条 transform-midi 完成 -20ms 补偿、去鬼音与力度归位。',
      'why.m2.val': '< 1 秒',
      'why.m2.title': '和弦自动拆轨 + 直接生成工程',
      'why.m2.desc': 'split-midi + gen-project 把钢琴草稿直接变成可打开的 3 轨弦乐 .dawproject / .rpp 工程。',
      'why.m3.val': '数秒',
      'why.m3.title': '20 条分轨转码 + 发行质检打包',
      'why.m3.desc': '统一 48k/24-bit、核验分轨长度对齐（±0.05s）、查 LUFS/相位，并一次输出 WAV + ID3 MP3 + 30 秒 Hook。',
      'sec.tutorial': '使用教程',
      'sec.tutorialSub': '点击左侧步骤，查看 Windows Setup 安装向导实拍截图与快捷用法',
      'tut.s1.tab': '运行安装包 · 环境检测',
      'tut.s1.sub': '核对 Node.js 与 FFmpeg，点「下一步」',
      'tut.s2.tab': '选择目录 · 立即安装',
      'tut.s2.sub': '全局或工作区安装，点「立即安装」',
      'tut.s3.tab': '安装完成 · 确认文件',
      'tut.s3.sub': '核对 4 个文件清单，点「完成」',
      'tut.s4.tab': '对话调用或命令行运行',
      'tut.s4.sub': '自然语言提需求，或直接复制 CLI',
      'tut.zoomTip': '点击截图可放大查看',
      'btn.copy': '复制命令',
      'btn.copied': '已复制',
      langToggle: 'EN'
    },
    en: {
      pageTitle: 'MusicGravity — On-Demand MIDI & Audio Post-Processing Skill',
      'hero.desc': 'On-demand MIDI and audio post-processing skill for independent music producers. Turn repetitive DAW cleanup into a single command.',
      'hero.download': 'Download Windows Setup (40 KB)',
      'hero.downloadShort': 'Download Setup',
      'hero.github': 'GitHub Repo',
      'hero.subline': 'Zero dependencies (Node.js 18+ & optional FFmpeg) · Zero background daemons · Works with Cubase / FL Studio / Studio One / Ableton / Reaper',
      'sec.features': 'Key Features',
      'sec.featuresSub': 'Deterministic post-processing only — never hooks live recording or audio drivers',
      'feat.1.title': 'MIDI Latency Shift & Cleanup',
      'feat.1.desc': 'Shift late recordings earlier in milliseconds (--shift-ms) using embedded BPM & PPQN without losing groove. Grid quantize, 9-scale snap, velocity clamp, humanize, legato, dedup, and ghost-note removal.',
      'feat.2.title': 'Polyphonic Voice Splitting',
      'feat.2.desc': 'Split piano chord sketches into Top, Inner, and Bass tracks with optional GM Program Change presets (lofi, strings, brass, synth).',
      'feat.3.title': 'Batch Stem Prep, Slicing & DSP',
      'feat.3.desc': 'Convert mixed stems to 48kHz / 24-bit WAV with collision-safe naming, auto-slice loops or one-shots with 5ms anti-click fades, and apply 4 built-in DSP chains.',
      'feat.4.title': 'Release QC, Multi-Platform Export & Open Projects',
      'feat.4.desc': 'Verify Spotify (-14), NetEase (-11), or Club (-9) LUFS, True Peak, phase, and stem alignment; export 44.1k WAV + 320k ID3 MP3 + 30s hook; package directly into .dawproject or .rpp.',
      'sec.why': 'Why It Saves Time',
      'sec.whySub': 'Compress tedious post-recording DAW chores into deterministic commands that finish in seconds',
      'why.before': 'Manual in DAW',
      'why.beforeTime': '15–30 min / track',
      'why.beforeDesc': 'Zoom piano roll and nudge notes by eye, delete ghost notes one by one, Ctrl-click chords into 3 tracks, convert 20 mixed stems manually, and run 3 separate release exports.',
      'why.after': 'With MusicGravity',
      'why.afterTime': 'Seconds',
      'why.afterDesc': 'Describe what you want in natural language inside Antigravity (or run one CLI line). Batchable, reproducible, and zero idle memory overhead.',
      'why.m1.val': '< 1 sec',
      'why.m1.title': 'MIDI Latency Shift & Full Cleanup',
      'why.m1.desc': 'One transform-midi command handles -20ms shift, ghost-note removal, scale snap, and velocity leveling.',
      'why.m2.val': '< 1 sec',
      'why.m2.title': 'Chord Split + Open DAW Project',
      'why.m2.desc': 'split-midi + gen-project turns a piano sketch into a ready-to-open 3-track .dawproject or .rpp file.',
      'why.m3.val': 'Seconds',
      'why.m3.title': '20 Stems Prep + QC & Release Pack',
      'why.m3.desc': 'Unify to 48k/24-bit, check stem length alignment (±0.05s), inspect LUFS/phase, and export WAV + ID3 MP3 + 30s hook.',
      'sec.tutorial': 'Step-by-Step Guide',
      'sec.tutorialSub': 'Click each step to view real Windows Setup screenshots and copy-ready commands',
      'tut.s1.tab': 'Run Setup · Environment Check',
      'tut.s1.sub': 'Check Node.js & FFmpeg, click Next',
      'tut.s2.tab': 'Choose Path · Install',
      'tut.s2.sub': 'Global or workspace install, click Install',
      'tut.s3.tab': 'Done · Verify Files',
      'tut.s3.sub': 'Review installed files, click Finish',
      'tut.s4.tab': 'Chat or Run CLI',
      'tut.s4.sub': 'Use natural language or copy CLI commands',
      'tut.zoomTip': 'Click screenshot to enlarge',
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
        title: '双击 MusicGravity-Setup.exe，检查环境后点击「下一步」',
        desc: '安装向导会自动检测本机 Node.js（全部命令必需）与 FFmpeg（仅音频批处理与发行打包需要）。确认状态后，点击窗口右下角黑色「下一步」按钮。若尚未安装 FFmpeg，可先复制下方命令一键安装：'
      },
      en: {
        title: 'Launch MusicGravity-Setup.exe, verify environment, click Next',
        desc: 'The wizard automatically detects Node.js (required) and FFmpeg (optional, for audio tasks). Click the black Next button at the bottom right. Need FFmpeg on Windows? Run:'
      },
      code: 'winget install Gyan.FFmpeg'
    },
    {
      badge: 'STEP 02',
      img: '/images/step2-path.png',
      zh: {
        title: '选择全局或工作区目录，点击「立即安装」',
        desc: '默认勾选「全局安装」（~/.gemini/config/skills/MusicGravity），所有 Antigravity 项目自动生效；若只需单项目使用，选中第二项并点击「浏览...」指定工作区，随后点击右下角黑色「立即安装」。'
      },
      en: {
        title: 'Choose Global or Workspace directory, then click Install',
        desc: 'Global install (~/.gemini/config/skills/MusicGravity) is selected by default so every project gets MusicGravity. Or pick Custom/Workspace and click Browse, then click Install.'
      },
      code: '~/.gemini/config/skills/MusicGravity'
    },
    {
      badge: 'STEP 03',
      img: '/images/step3-done.png',
      zh: {
        title: '确认释放文件清单，点击「完成」',
        desc: '安装程序会在 1 秒内释放 SKILL.md、中英文 README 与核心脚本 scripts/musicgravity.mjs。看到绿色对勾后点击右下角「完成」，新开对话即可直接调用。'
      },
      en: {
        title: 'Verify extracted files and click Finish',
        desc: 'Setup extracts SKILL.md, both READMEs, and scripts/musicgravity.mjs in under a second. Click Finish and open a new Antigravity chat to start using it.'
      },
      code: 'node ~/.gemini/config/skills/MusicGravity/scripts/musicgravity.mjs --help'
    },
    {
      badge: 'STEP 04',
      img: null,
      zh: {
        title: '在对话里自然语言调用，或直接跑 CLI 命令',
        desc: '装好后在对话中直接说“把 take.mid 整体提前 20ms、清掉误触鬼音并把力度压在 60–110”即可；也可以直接复制下方常用命令手动批处理：'
      },
      en: {
        title: 'Invoke via natural language in chat or run CLI directly',
        desc: 'Simply ask in chat (e.g., "Shift take.mid earlier by 20ms, drop ghost notes, and clamp velocity to 60–110"), or run the CLI directly:'
      },
      code: 'node scripts/musicgravity.mjs transform-midi --in take.mid --out take_fixed.mid --shift-ms -20 --drop-ghost-ticks 20 --min-vel 60 --max-vel 110'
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
    const shotWrap = document.getElementById('stageShotWrap');
    const img = document.getElementById('stageImg');

    if (badge) badge.textContent = item.badge;
    if (title) title.textContent = copy.title;
    if (desc) desc.textContent = copy.desc;
    if (code) code.textContent = item.code;
    if (copyBtn) copyBtn.setAttribute('data-copy', item.code);

    if (shotWrap && img) {
      if (item.img) {
        shotWrap.classList.remove('is-hidden');
        img.src = item.img;
        img.alt = copy.title;
      } else {
        shotWrap.classList.add('is-hidden');
      }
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

  /* Silky-smooth 60fps flowing wave canvas */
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

    const copyBtn = document.getElementById('stageCopyBtn');
    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        const text = copyBtn.getAttribute('data-copy') || '';
        navigator.clipboard?.writeText(text).then(() => {
          copyBtn.textContent = I18N[lang]['btn.copied'];
          setTimeout(() => { copyBtn.textContent = I18N[lang]['btn.copy']; }, 1500);
        });
      });
    }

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
