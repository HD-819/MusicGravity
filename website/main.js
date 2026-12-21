(function () {
  'use strict';

  const I18N = {
    zh: {
      pageTitle: 'MusicGravity — 给独立音乐人的 Antigravity (AGY) 音频后处理插件',
      badge: 'Antigravity (AGY) 插件 · Skill',
      'hero.desc': '装在 Antigravity 里的离线音频后处理插件（不是 DAW 也不是 VST）。专门干导出分轨之后、进混音之前、以及发歌交活前最烦的那些批处理脏活。',
      'hero.download': '下载 Windows 安装包 (45 KB)',
      'hero.downloadShort': '下载安装包',
      'hero.github': 'GitHub 仓库',
      'hero.subline': '适用 Cubase / FL Studio / Studio One / Ableton Live / Reaper',
      'sec.features': '能做什么',
      'sec.featuresSub': '只处理硬盘里导出来的音频文件，不碰声卡驱动，不干扰 DAW 实时干活',
      'feat.1.title': '分轨深度清洗 + 隐形瑕疵质检',
      'feat.1.desc': '一键把混杂分轨统一转 48kHz / 24-bit WAV，自动识别伪立体声转 Mono、空轨移进 _unused/、按峰值或 RMS 做线性 Gain Staging；质检会报出削波时间戳、DC 直流偏移、首尾截断爆音和分轨长度差。',
      'feat.2.title': '参考曲客观 6 频段对比',
      'feat.2.desc': '把你的母带和参考曲放一起跑 compare-ref，直接给出 LUFS、PLR 动态余量、6 个核心频段能量差值，以及低频单声道集中度与立体声宽度对比。',
      'feat.3.title': '多平台发行打包 & 商单交付清单',
      'feat.3.desc': '默认不破坏已做好的母带动态，一次输出 48k/24b Hi-Res、TPDF Dither 44.1k/16b、带封面/ISRC/歌词的 320k MP3 与自动找高潮的 Auto-Hook；商单交活自动分类并生成 README_交付清单.md。',
      'feat.4.title': '分轨配色秒建工程、采样切片与无损归档',
      'feat.4.desc': '扫描分轨关键词自动分色建编组（Drums/Bass/Vocals/Instruments）并直接生成 .dawproject 或 .rpp；支持 BPM/静音切 One-shot、采样库哈希去重，以及完工工程 WAV↔FLAC 无损压缩归档。',
      'sec.scenarios': '常见用法',
      'sec.scenariosSub': '接混音单、独自在家做母带、发歌交活和清硬盘时最常跑的四类活',
      'sc.1.tag': '场景 01 · 进 DAW 混音前',
      'sc.1.title': '收到一堆乱七八糟的分轨，准备开混',
      'sc.1.li1': '把 44.1k/96k/MP3 统一转 48kHz / 24-bit WAV，伪立体声（Kick/Bass/人声）自动转单声道',
      'sc.1.li2': '空轨移进 _unused/，所有分轨按峰值（-6 dBFS）或 RMS（-18 dBFS）线性校准电平',
      'sc.1.li3': '按文件名自动分色建 Bus，直接输出 .dawproject 或 .rpp 双击开混',
      'sc.2.tag': '场景 02 · 听觉疲劳对照',
      'sc.2.title': '在家混音房间不准，拿参考曲客观体检',
      'sc.2.li1': '和参考曲对比 6 个频段（Sub 到 Air）能量差值，直接看到低频多了几 dB、高频暗了几 dB',
      'sc.2.li2': '对比响度（LUFS）、动态余量（PLR）、120Hz 以下单声道集中度与立体声宽度',
      'sc.2.li3': '顺手扫出削波具体时间戳、DC 直流偏移和首尾非过零截断爆音',
      'sc.3.tag': '场景 03 · 发歌与商单交付',
      'sc.3.title': '上传流媒体或给甲方交全套版本',
      'sc.3.li1': '保留原母带动态，一次出 48k/24b Hi-Res、TPDF 抖动 44.1k/16b WAV 与 320k MP3',
      'sc.3.li2': '内嵌封面图、ISRC、词曲版权和 .lrc 歌词，自动定位整首歌最抓耳的高潮段导出 Hook',
      'sc.3.li3': '把 Full Mix / 伴奏 / TV Track / 人声干声 / 分轨归类打包并生成 README_交付清单.md',
      'sc.4.tag': '场景 04 · 采样与硬盘瘦身',
      'sc.4.title': '切录音采样、给采样库去重和归档老工程',
      'sc.4.li1': '按 BPM 网格或静音把长录音切成 One-shot，自动加 5ms 防爆音微淡入淡出',
      'sc.4.li2': '按音频内容哈希扫描重复采样并移走，顺手清洗文件名空格与乱码',
      'sc.4.li3': '完工工程 WAV 批量无损转 FLAC 归档（省 40%–60% 空间），要重混时一条命令还原 WAV',
      'sc.scopeBadge': '边界说明',
      'sc.scopeDesc': '只碰硬盘里导出来的音频文件。不接管声卡、不替代 DAW 里的实时混音与 MIDI 编曲，也不读写 .cpr / .flp / .song 闭源工程。',
      'sec.tutorial': 'Windows 安装步骤',
      'sec.tutorialSub': '下载 45 KB 安装包后按下面 3 步走就行，点击右侧截图可以放大',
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
      'manual.chatExample': '把 ./stems 里伪立体声转成单声道、静音空轨移走，统一 48k/24-bit 并按 -6 dBFS 校准峰值，顺便生成一个配色分轨 .dawproject。',
      'manual.cliTitle': '或者直接在终端跑 CLI',
      'btn.copy': '复制',
      'btn.copied': '已复制',
      langToggle: 'EN'
    },
    en: {
      pageTitle: 'MusicGravity — Antigravity (AGY) Audio Post-Processing Plugin',
      badge: 'Antigravity (AGY) Plugin · Skill',
      'hero.desc': 'An offline audio post-processing plugin for Antigravity (AGY) — not a DAW or VST. Built for the batch chores between exporting stems, mixing, releasing, and archiving.',
      'hero.download': 'Download Windows Setup (45 KB)',
      'hero.downloadShort': 'Download Setup',
      'hero.github': 'GitHub Repo',
      'hero.subline': 'Works with Cubase / FL Studio / Studio One / Ableton Live / Reaper',
      'sec.features': 'What It Does',
      'sec.featuresSub': 'Works only on exported audio files on disk — never touches audio drivers or live DAW work',
      'feat.1.title': 'Deep Stem Prep & Hidden-Flaw QC',
      'feat.1.desc': 'Batch convert mixed stems to 48kHz / 24-bit WAV, convert dual-mono tracks to true Mono, move silent tracks to _unused/, and apply linear peak/RMS gain staging. QC catches clip timestamps, DC offset, click cuts, and stem misalignment.',
      'feat.2.title': 'Objective 6-Band Reference Comparison',
      'feat.2.desc': 'Run compare-ref against a reference track to see LUFS, PLR dynamics, 6-band frequency diffs (Sub to Air), low-end mono focus, and stereo width ratios.',
      'feat.3.title': 'Multi-Format Release & Delivery Bundles',
      'feat.3.desc': 'Preserves your master limiter dynamics by default. Exports 48k/24b Hi-Res, TPDF-dithered 44.1k/16b WAV, 320k MP3 with cover/ISRC/lyrics, and Auto-Hook. Also builds client delivery folders with README_交付清单.md.',
      'feat.4.title': 'Color-Coded Stem Projects, Slicing & FLAC Archive',
      'feat.4.desc': 'Auto-group and color audio stems into Drums/Bass/Vocals/Instruments buses in .dawproject or .rpp. Includes BPM/silence slicing, SHA-256 sample deduplication, and lossless WAV↔FLAC project archiving.',
      'sec.scenarios': 'Common Use Cases',
      'sec.scenariosSub': 'Four repetitive jobs before mixing, mastering, releasing, and clearing disk space',
      'sc.1.tag': 'CASE 01 · BEFORE MIXING',
      'sc.1.title': 'Clean up a messy stem folder and open it straight in DAW',
      'sc.1.li1': 'Unify 44.1k / 96k / MP3 stems to 48kHz / 24-bit WAV and convert dual-mono Kick/Bass/Vocals to true Mono',
      'sc.1.li2': 'Move empty silent tracks to _unused/ and linear gain-stage stems to -6 dBFS peak or -18 dBFS RMS',
      'sc.1.li3': 'Auto-group and color tracks into a ready-to-open .dawproject or .rpp session',
      'sc.2.tag': 'CASE 02 · MIXING AT HOME',
      'sc.2.title': 'Check your master objectively against a reference track',
      'sc.2.li1': 'See exact 6-band frequency energy diffs (Sub through Air) to spot muddy lows or dull highs',
      'sc.2.li2': 'Compare Integrated LUFS, PLR dynamic range, sub-120Hz mono focus, and mid/high Side/Mid width',
      'sc.2.li3': 'Pinpoint exact clipping timestamps (MM:SS.cc), DC offset, and non-zero start/end clicks',
      'sc.3.tag': 'CASE 03 · RELEASE & CLIENT DELIVERY',
      'sc.3.title': 'Ship streaming formats and clean multi-version bundles',
      'sc.3.li1': 'Export 48k/24b Hi-Res, TPDF-dithered 44.1k/16b WAV, and 320k MP3 without squashing limiter dynamics',
      'sc.3.li2': 'Embed cover art, ISRC, composer/copyright, and .lrc lyrics, plus Auto-Hook detection',
      'sc.3.li3': 'Pack Full Mix, Instrumental, TV Track, Acapella, and Stems with an auto-generated README delivery sheet',
      'sc.4.tag': 'CASE 04 · SAMPLES & DISK SPACE',
      'sc.4.title': 'Slice recordings, deduplicate sample packs & archive finished songs',
      'sc.4.li1': 'Slice loops on a BPM grid or cut one-shots by silence detection with 5ms anti-click fades',
      'sc.4.li2': 'Hash-deduplicate sample libraries into _duplicates/ and clean messy filenames',
      'sc.4.li3': 'Losslessly compress finished project WAVs to FLAC (40–60% smaller) and restore back to WAV anytime',
      'sc.scopeBadge': 'LIMITS',
      'sc.scopeDesc': 'Works strictly on exported audio files on disk. Does not replace real-time DAW mixing/MIDI editing or read closed .cpr / .flp / .song projects.',
      'sec.tutorial': 'Windows Setup Guide',
      'sec.tutorialSub': '3 quick steps with the 45 KB Windows installer — click any screenshot to zoom in',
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
      'manual.chatExample': 'Convert dual-mono stems in ./stems to Mono, move silent tracks aside, gain-stage to -6 dBFS peak, and build a color-coded .dawproject.',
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
        desc: '安装向导会自动检查本机有没有 Node.js 18+ 和 FFmpeg。确认没问题后点右下角黑色「下一步」。如果还没装 FFmpeg，可以先复制下面这句在终端装好：'
      },
      en: {
        title: 'Run MusicGravity-Setup.exe, check tools, click Next',
        desc: 'The installer checks for Node.js 18+ and FFmpeg. Click Next at the bottom right. Missing FFmpeg on Windows? Install it with:'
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
