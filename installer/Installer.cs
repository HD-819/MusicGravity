using System;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Windows.Forms;

namespace MusicGravitySetup
{
    internal static class Program
    {
        [STAThread]
        private static void Main(string[] args)
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            string captureDir = null;
            for (int i = 0; i < args.Length - 1; i++)
            {
                if (args[i] == "--capture-dir") captureDir = args[i + 1];
            }

            if (!string.IsNullOrEmpty(captureDir))
            {
                Directory.CreateDirectory(captureDir);
                using (var form = new SetupForm(true))
                {
                    form.StartPosition = FormStartPosition.Manual;
                    form.Location = new Point(-2000, -2000);
                    form.Show();
                    form.CaptureAllSteps(captureDir);
                    form.Close();
                }
                return;
            }

            Application.Run(new SetupForm(false));
        }
    }

    internal sealed class SetupForm : Form
    {
        private readonly Color BgWhite = Color.FromArgb(255, 255, 255);
        private readonly Color BoxGray = Color.FromArgb(246, 247, 249);
        private readonly Color BorderGray = Color.FromArgb(224, 228, 235);
        private readonly Color InkDark = Color.FromArgb(17, 19, 24);
        private readonly Color InkMuted = Color.FromArgb(88, 95, 110);
        private readonly Color OkGreen = Color.FromArgb(22, 132, 74);
        private readonly Color WarnAmber = Color.FromArgb(180, 108, 12);

        private int _step = 0;
        private Panel _headerPanel;
        private Panel _stepIndicatorPanel;
        private Panel _pageWelcome;
        private Panel _pageOptions;
        private Panel _pageDone;

        private Button _btnBack;
        private Button _btnNext;
        private Button _btnCancel;

        private Label _lblNodeStatus;
        private Label _lblFfmpegStatus;

        private RadioButton _rbGlobal;
        private RadioButton _rbCustom;
        private TextBox _txtPath;
        private Button _btnBrowse;
        private ProgressBar _progress;
        private Label _lblInstallStatus;

        private Label _lblDonePath;
        private TextBox _txtInstalledFiles;

        private string _nodeVer = "";
        private string _ffmpegVer = "";

        public SetupForm(bool previewMode)
        {
            Text = "MusicGravity Setup";
            ClientSize = new Size(640, 440);
            FormBorderStyle = FormBorderStyle.FixedDialog;
            MaximizeBox = false;
            StartPosition = FormStartPosition.CenterScreen;
            BackColor = BgWhite;
            Font = new Font("Microsoft YaHei UI", 9.5f, FontStyle.Regular);

            DetectEnvironment();
            BuildChrome();
            BuildPageWelcome();
            BuildPageOptions();
            BuildPageDone();
            ShowStep(0);
        }

        private void DetectEnvironment()
        {
            _nodeVer = RunCmdVersion("node", "-v");
            _ffmpegVer = RunCmdVersion("ffmpeg", "-version");
        }

        private static string RunCmdVersion(string file, string args)
        {
            try
            {
                var psi = new ProcessStartInfo(file, args)
                {
                    UseShellExecute = false,
                    RedirectStandardOutput = true,
                    RedirectStandardError = true,
                    CreateNoWindow = true
                };
                using (var p = Process.Start(psi))
                {
                    if (p == null) return "";
                    string line = p.StandardOutput.ReadLine() ?? "";
                    p.WaitForExit(1500);
                    return line.Trim();
                }
            }
            catch
            {
                return "";
            }
        }

        private void BuildChrome()
        {
            // Header with subtle diagonal stripes
            _headerPanel = new Panel
            {
                Dock = DockStyle.Top,
                Height = 76,
                BackColor = BoxGray
            };
            _headerPanel.Paint += (s, e) =>
            {
                using (var brush = new HatchBrush(HatchStyle.BackwardDiagonal, Color.FromArgb(14, 17, 19, 24), Color.Transparent))
                {
                    e.Graphics.FillRectangle(brush, new Rectangle(0, 0, _headerPanel.Width, 12));
                }
                using (var pen = new Pen(BorderGray))
                {
                    e.Graphics.DrawLine(pen, 0, _headerPanel.Height - 1, _headerPanel.Width, _headerPanel.Height - 1);
                }
                // Mini logo icon
                var rect = new Rectangle(24, 22, 36, 36);
                e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
                using (var b = new SolidBrush(InkDark))
                {
                    e.Graphics.FillRectangle(b, rect);
                }
                using (var f = new Font("Consolas", 13f, FontStyle.Bold))
                using (var wb = new SolidBrush(Color.White))
                {
                    e.Graphics.DrawString("MG", f, wb, 27, 29);
                }
            };

            var lblTitle = new Label
            {
                Text = "MusicGravity Setup",
                Font = new Font("Microsoft YaHei UI", 13.5f, FontStyle.Bold),
                ForeColor = InkDark,
                Location = new Point(72, 20),
                AutoSize = true,
                BackColor = Color.Transparent
            };
            var lblSub = new Label
            {
                Text = "独立音乐制作人 MIDI / 音频后处理 Skill 安装向导",
                Font = new Font("Microsoft YaHei UI", 8.8f),
                ForeColor = InkMuted,
                Location = new Point(73, 46),
                AutoSize = true,
                BackColor = Color.Transparent
            };
            _headerPanel.Controls.Add(lblTitle);
            _headerPanel.Controls.Add(lblSub);
            Controls.Add(_headerPanel);

            // Step indicator bar
            _stepIndicatorPanel = new Panel
            {
                Location = new Point(24, 90),
                Size = new Size(592, 28),
                BackColor = BgWhite
            };
            _stepIndicatorPanel.Paint += PaintStepBar;
            Controls.Add(_stepIndicatorPanel);

            // Bottom action bar
            var footer = new Panel
            {
                Dock = DockStyle.Bottom,
                Height = 60,
                BackColor = BoxGray
            };
            footer.Paint += (s, e) =>
            {
                using (var pen = new Pen(BorderGray))
                {
                    e.Graphics.DrawLine(pen, 0, 0, footer.Width, 0);
                }
            };

            _btnBack = MakeButton("上一步", 344, 14, 84, 32, false);
            _btnBack.Click += (s, e) => ShowStep(_step - 1);

            _btnNext = MakeButton("下一步", 436, 14, 94, 32, true);
            _btnNext.Click += OnNextClick;

            _btnCancel = MakeButton("取消", 538, 14, 78, 32, false);
            _btnCancel.Click += (s, e) => Close();

            footer.Controls.Add(_btnBack);
            footer.Controls.Add(_btnNext);
            footer.Controls.Add(_btnCancel);
            Controls.Add(footer);
        }

        private Button MakeButton(string text, int x, int y, int w, int h, bool primary)
        {
            var btn = new Button
            {
                Text = text,
                Location = new Point(x, y),
                Size = new Size(w, h),
                FlatStyle = FlatStyle.Flat,
                Cursor = Cursors.Hand,
                Font = new Font("Microsoft YaHei UI", 9f, primary ? FontStyle.Bold : FontStyle.Regular),
                BackColor = primary ? InkDark : BgWhite,
                ForeColor = primary ? Color.White : InkDark
            };
            btn.FlatAppearance.BorderColor = primary ? InkDark : BorderGray;
            btn.FlatAppearance.BorderSize = 1;
            return btn;
        }

        private void PaintStepBar(object sender, PaintEventArgs e)
        {
            string[] labels = { "01 环境检测", "02 安装位置", "03 安装完成" };
            int x = 0;
            for (int i = 0; i < labels.Length; i++)
            {
                bool active = i == _step;
                bool done = i < _step;
                var rect = new Rectangle(x, 2, 186, 24);
                using (var bg = new SolidBrush(active ? InkDark : (done ? Color.FromArgb(234, 246, 239) : BoxGray)))
                using (var border = new Pen(active ? InkDark : BorderGray))
                {
                    e.Graphics.FillRectangle(bg, rect);
                    e.Graphics.DrawRectangle(border, rect);
                }
                using (var f = new Font("Microsoft YaHei UI", 8.5f, active ? FontStyle.Bold : FontStyle.Regular))
                using (var tb = new SolidBrush(active ? Color.White : (done ? OkGreen : InkMuted)))
                {
                    var sf = new StringFormat { Alignment = StringAlignment.Center, LineAlignment = StringAlignment.Center };
                    e.Graphics.DrawString(labels[i], f, tb, rect, sf);
                }
                x += 203;
            }
        }

        private Panel MakePagePanel()
        {
            return new Panel
            {
                Location = new Point(24, 128),
                Size = new Size(592, 236),
                BackColor = BgWhite,
                Visible = false
            };
        }

        private void BuildPageWelcome()
        {
            _pageWelcome = MakePagePanel();

            var intro = new Label
            {
                Text = "本向导将把 MusicGravity Skill（SKILL.md、说明文档与 musicgravity.mjs CLI）安装到您的 Antigravity 技能目录。零依赖、无后台常驻进程、不干扰实时 DAW 录制。",
                Location = new Point(0, 4),
                Size = new Size(592, 48),
                ForeColor = InkMuted
            };
            _pageWelcome.Controls.Add(intro);

            var envBox = new Panel
            {
                Location = new Point(0, 62),
                Size = new Size(592, 118),
                BackColor = BoxGray
            };
            envBox.Paint += (s, e) =>
            {
                using (var pen = new Pen(BorderGray))
                {
                    e.Graphics.DrawRectangle(pen, 0, 0, envBox.Width - 1, envBox.Height - 1);
                }
            };

            var envTitle = new Label
            {
                Text = "运行环境检测",
                Font = new Font("Microsoft YaHei UI", 9.5f, FontStyle.Bold),
                ForeColor = InkDark,
                Location = new Point(16, 14),
                AutoSize = true
            };

            bool hasNode = !string.IsNullOrEmpty(_nodeVer);
            _lblNodeStatus = new Label
            {
                Text = hasNode
                    ? "● Node.js 已就绪：" + _nodeVer + "（全部 MIDI / 音频命令必需）"
                    : "▲ 未检测到 Node.js 18+（安装后请先安装 Node.js）",
                ForeColor = hasNode ? OkGreen : WarnAmber,
                Location = new Point(16, 46),
                Size = new Size(560, 24)
            };

            bool hasFfmpeg = !string.IsNullOrEmpty(_ffmpegVer);
            string ffShort = "";
            if (hasFfmpeg)
            {
                var parts = _ffmpegVer.Split(' ');
                string ver = parts.Length > 2 ? parts[2] : "";
                int dash = ver.IndexOf('-');
                if (dash > 0) ver = ver.Substring(0, dash);
                ffShort = string.IsNullOrEmpty(ver) ? "detected" : ("v" + ver);
            }
            _lblFfmpegStatus = new Label
            {
                Text = hasFfmpeg
                    ? "● FFmpeg 已就绪：" + ffShort + "（音频批处理 / 质检 / 发行打包）"
                    : "○ 未检测到 FFmpeg（可选：仅音频命令需要，可用 winget install Gyan.FFmpeg 安装）",
                ForeColor = hasFfmpeg ? OkGreen : InkMuted,
                Location = new Point(16, 76),
                Size = new Size(560, 24)
            };

            envBox.Controls.Add(envTitle);
            envBox.Controls.Add(_lblNodeStatus);
            envBox.Controls.Add(_lblFfmpegStatus);
            _pageWelcome.Controls.Add(envBox);

            var tip = new Label
            {
                Text = "提示：点击右下角「下一步」选择安装路径（默认全局安装到 ~/.gemini/config/skills/MusicGravity）。",
                Location = new Point(0, 196),
                Size = new Size(592, 24),
                ForeColor = InkMuted,
                Font = new Font("Microsoft YaHei UI", 8.5f)
            };
            _pageWelcome.Controls.Add(tip);

            Controls.Add(_pageWelcome);
        }

        private void BuildPageOptions()
        {
            _pageOptions = MakePagePanel();

            var defaultGlobal = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),
                ".gemini", "config", "skills", "MusicGravity"
            );

            var title = new Label
            {
                Text = "选择安装范围与目标目录",
                Font = new Font("Microsoft YaHei UI", 10f, FontStyle.Bold),
                ForeColor = InkDark,
                Location = new Point(0, 4),
                AutoSize = true
            };
            _pageOptions.Controls.Add(title);

            var box = new Panel
            {
                Location = new Point(0, 34),
                Size = new Size(592, 134),
                BackColor = BoxGray
            };
            box.Paint += (s, e) =>
            {
                using (var pen = new Pen(BorderGray))
                {
                    e.Graphics.DrawRectangle(pen, 0, 0, box.Width - 1, box.Height - 1);
                }
            };

            _rbGlobal = new RadioButton
            {
                Text = "全局安装（推荐，所有 Antigravity 项目自动生效）",
                Location = new Point(16, 16),
                Size = new Size(550, 24),
                Checked = true,
                ForeColor = InkDark
            };
            _rbCustom = new RadioButton
            {
                Text = "自定义目录 / 仅当前工作区（<项目>\\.agents\\skills\\MusicGravity）",
                Location = new Point(16, 46),
                Size = new Size(550, 24),
                ForeColor = InkDark
            };

            _txtPath = new TextBox
            {
                Text = defaultGlobal,
                Location = new Point(16, 84),
                Size = new Size(468, 28),
                ReadOnly = true,
                BackColor = BgWhite,
                BorderStyle = BorderStyle.FixedSingle,
                Font = new Font("Consolas", 9f)
            };
            _btnBrowse = MakeButton("浏览...", 492, 82, 84, 28, false);
            _btnBrowse.Enabled = false;

            _rbGlobal.CheckedChanged += (s, e) =>
            {
                if (_rbGlobal.Checked)
                {
                    _txtPath.Text = defaultGlobal;
                    _txtPath.ReadOnly = true;
                    _btnBrowse.Enabled = false;
                }
            };
            _rbCustom.CheckedChanged += (s, e) =>
            {
                if (_rbCustom.Checked)
                {
                    _txtPath.ReadOnly = false;
                    _btnBrowse.Enabled = true;
                }
            };
            _btnBrowse.Click += (s, e) =>
            {
                using (var dlg = new FolderBrowserDialog())
                {
                    dlg.Description = "选择 MusicGravity Skill 安装目录";
                    if (dlg.ShowDialog(this) == DialogResult.OK)
                    {
                        string chosen = dlg.SelectedPath;
                        if (!chosen.EndsWith("MusicGravity", StringComparison.OrdinalIgnoreCase))
                        {
                            chosen = Path.Combine(chosen, "MusicGravity");
                        }
                        _txtPath.Text = chosen;
                    }
                }
            };

            box.Controls.Add(_rbGlobal);
            box.Controls.Add(_rbCustom);
            box.Controls.Add(_txtPath);
            box.Controls.Add(_btnBrowse);
            _pageOptions.Controls.Add(box);

            _progress = new ProgressBar
            {
                Location = new Point(0, 184),
                Size = new Size(592, 16),
                Style = ProgressBarStyle.Continuous,
                Value = 0
            };
            _lblInstallStatus = new Label
            {
                Text = "点击「立即安装」开始释放 Skill 文件。",
                Location = new Point(0, 206),
                Size = new Size(592, 22),
                ForeColor = InkMuted,
                Font = new Font("Microsoft YaHei UI", 8.5f)
            };

            _pageOptions.Controls.Add(_progress);
            _pageOptions.Controls.Add(_lblInstallStatus);
            Controls.Add(_pageOptions);
        }

        private void BuildPageDone()
        {
            _pageDone = MakePagePanel();

            var doneTitle = new Label
            {
                Text = "✓ MusicGravity Skill 安装完成",
                Font = new Font("Microsoft YaHei UI", 11.5f, FontStyle.Bold),
                ForeColor = OkGreen,
                Location = new Point(0, 4),
                AutoSize = true
            };
            _lblDonePath = new Label
            {
                Text = "安装目录：",
                Location = new Point(0, 34),
                Size = new Size(592, 22),
                ForeColor = InkDark,
                Font = new Font("Consolas", 8.8f)
            };

            _txtInstalledFiles = new TextBox
            {
                Location = new Point(0, 62),
                Size = new Size(592, 118),
                Multiline = true,
                ReadOnly = true,
                ScrollBars = ScrollBars.Vertical,
                BackColor = BoxGray,
                BorderStyle = BorderStyle.FixedSingle,
                Font = new Font("Consolas", 8.8f),
                Text = "SKILL.md\r\nREADME.md\r\nREADME.zh-CN.md\r\nscripts\\musicgravity.mjs"
            };

            var nextHint = new Label
            {
                Text = "重启或新开 Antigravity 对话后即可直接使用自然语言调用（例如：“把 take.mid 整体提前 20ms 并清理鬼音”）。",
                Location = new Point(0, 192),
                Size = new Size(592, 38),
                ForeColor = InkMuted,
                Font = new Font("Microsoft YaHei UI", 8.8f)
            };

            _pageDone.Controls.Add(doneTitle);
            _pageDone.Controls.Add(_lblDonePath);
            _pageDone.Controls.Add(_txtInstalledFiles);
            _pageDone.Controls.Add(nextHint);
            Controls.Add(_pageDone);
        }

        private void ShowStep(int step)
        {
            _step = Math.Max(0, Math.Min(2, step));
            _pageWelcome.Visible = _step == 0;
            _pageOptions.Visible = _step == 1;
            _pageDone.Visible = _step == 2;

            _btnBack.Visible = _step == 1;
            _btnCancel.Visible = _step != 2;
            _btnNext.Text = _step == 0 ? "下一步" : (_step == 1 ? "立即安装" : "完成");

            _stepIndicatorPanel.Invalidate();
        }

        private void OnNextClick(object sender, EventArgs e)
        {
            if (_step == 0)
            {
                ShowStep(1);
            }
            else if (_step == 1)
            {
                PerformInstall();
            }
            else
            {
                Close();
            }
        }

        private void PerformInstall()
        {
            string targetDir = (_txtPath.Text ?? "").Trim();
            if (string.IsNullOrEmpty(targetDir))
            {
                MessageBox.Show(this, "请输入有效的安装目录。", "MusicGravity Setup", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                return;
            }

            try
            {
                _btnNext.Enabled = false;
                _btnBack.Enabled = false;
                _progress.Value = 20;
                _lblInstallStatus.Text = "正在写入 Skill 文件...";
                Application.DoEvents();

                Directory.CreateDirectory(targetDir);

                using (var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("payload.zip"))
                {
                    if (stream == null) throw new InvalidOperationException("Embedded payload.zip not found.");
                    using (var archive = new ZipArchive(stream, ZipArchiveMode.Read))
                    {
                        int total = Math.Max(1, archive.Entries.Count);
                        int count = 0;
                        var sb = new System.Text.StringBuilder();
                        foreach (var entry in archive.Entries)
                        {
                            string destPath = Path.Combine(targetDir, entry.FullName.Replace('/', Path.DirectorySeparatorChar));
                            if (string.IsNullOrEmpty(entry.Name))
                            {
                                Directory.CreateDirectory(destPath);
                            }
                            else
                            {
                                Directory.CreateDirectory(Path.GetDirectoryName(destPath));
                                entry.ExtractToFile(destPath, true);
                                sb.AppendLine("  ✓ " + entry.FullName);
                            }
                            count++;
                            _progress.Value = 20 + (int)(80.0 * count / total);
                        }
                        _txtInstalledFiles.Text = sb.ToString().TrimEnd();
                    }
                }

                _lblDonePath.Text = "安装目录：" + targetDir;
                _progress.Value = 100;
                _lblInstallStatus.Text = "安装完成。";
                _btnNext.Enabled = true;
                ShowStep(2);
            }
            catch (Exception ex)
            {
                _btnNext.Enabled = true;
                _btnBack.Enabled = true;
                _lblInstallStatus.Text = "安装失败：" + ex.Message;
                MessageBox.Show(this, "安装失败：\n" + ex.Message, "MusicGravity Setup", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }

        public void CaptureAllSteps(string dir)
        {
            string samplePath = @"C:\Users\<YourName>\.gemini\config\skills\MusicGravity";

            ShowStep(0);
            Refresh();
            SaveBitmap(Path.Combine(dir, "step1-env.png"));

            ShowStep(1);
            _txtPath.Text = samplePath;
            _progress.Value = 0;
            _lblInstallStatus.Text = "点击「立即安装」开始释放 Skill 文件。";
            Refresh();
            SaveBitmap(Path.Combine(dir, "step2-path.png"));

            ShowStep(2);
            _lblDonePath.Text = "安装目录：" + samplePath;
            _txtInstalledFiles.Text = "  ✓ SKILL.md\r\n  ✓ README.md\r\n  ✓ README.zh-CN.md\r\n  ✓ scripts/musicgravity.mjs";
            Refresh();
            SaveBitmap(Path.Combine(dir, "step3-done.png"));
        }

        private void SaveBitmap(string filePath)
        {
            using (var bmp = new Bitmap(Width, Height))
            {
                DrawToBitmap(bmp, new Rectangle(0, 0, Width, Height));
                bmp.Save(filePath, System.Drawing.Imaging.ImageFormat.Png);
            }
        }
    }
}
