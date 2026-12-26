# Windows 版打包、测试和卸载清单

打包是自动的：GitHub 会产生一个 `PDF-Editor.exe`，不用安装，双击就能打开。

## 1. 准备

- [ ] 要发布的改动都已经合并进 `main`。
- [ ] 版本号没有用过。第一次发布可以直接用 `1.0.0`；之后每次都要调高，一共三处：`package.json`、`package-lock.json`（最上面两个 `version`），以及 `.github/workflows/build.yml` 里的 `--product-version` 和 `--file-version`。

如果版本号已经发布过，流程会在最后一步失败，不会盖掉旧版。

## 2. 拿测试版（还没公开）

1. 打开 [Actions → Check and build](../../actions/workflows/build.yml)，点 `main` 最新一次打勾的执行。
2. 在最下面的 Artifacts 下载 `PDF-Editor`，解压后就是 exe。测试版没有来源证明，第 6 步的 `gh attestation verify` 只适用于正式版。

## 3. GitHub 自动做的测试

以下要全部打勾：

- [ ] **Fingerprints and redaction tests**：引擎和字体文件跟官方版本一致，代码里没有外部网址；涂黑的内容真的从文件里消失；字体、密码、选页等测试通过；用这个程序实际做一次文字识别，没有请求外部网址；保存后暂存真的清除。
- [ ] **Build the exe and watch its connections**：exe 能打开窗口，运行时没有连接其他电脑。
- [ ] **CodeQL**：代码安全扫描没有新警告。

## 4. 自己在 Windows 上测试

请用假资料，或文件的副本。

- [ ] 双击能打开。程序没有付费签名，会显示“未知发布者”，按 More info → Run anyway。
- [ ] 对 PDF 按右键 → Open with，能用它打开。
- [ ] 关掉网络后，所有功能照样能用。
- [ ] 涂黑后存出来，用 Edge 打开并搜索被涂黑的字，应该找不到。
- [ ] 保存前会列出还看得到的姓名、卡号等资料。
- [ ] 只存几页时，页数正确。
- [ ] 加入电脑里的字体、改字号、下划线、水印加线，存出来跟画面一样。
- [ ] 签名、填表格、扫描件识别文字都正常。
- [ ] 设密码后，要输入密码才能打开。
- [ ] 关掉窗口约 10 秒后，任务管理器里没有 PDF-Editor。

Windows 不让浏览器窗口直接打开 `C:\Windows\Fonts` 里的字体。先复制到普通文件夹，再从那里加入：

```
robocopy C:\Windows\Fonts "%USERPROFILE%\Downloads\MyFonts" *.ttf *.ttc *.otf
```

## 5. 正式发布

1. 在 [Actions → Check and build](../../actions/workflows/build.yml) 按 **Run workflow**，分支选 `main`。
2. 它会重新测试一遍，通过后**直接公开**到 [Releases](../../releases)，中间不会再问。所以要先做完第 4 步。

## 6. 发布后核对

- [ ] 从 Releases 下载 exe，在 PowerShell 比对指纹，应该和 `.sha256.txt` 一样：

  ```
  Get-FileHash PDF-Editor.exe
  ```

- [ ] 确认 exe 来自这份代码：

  ```
  gh attestation verify PDF-Editor.exe --repo huikong90/pdf-editor
  ```

- [ ] 把 exe 上传到 [virustotal.com](https://www.virustotal.com) 扫描。不要上传你的 PDF。没有签名的新程序，偶尔会有一两家误报。
- [ ] 更新 [CHANGELOG.md](CHANGELOG.md) 里 Windows 版那一栏。

## 卸载

程序没有安装，不改注册表，也不会开机自启，所以“设置 → 应用”里找不到它。

1. 关掉程序窗口，等约 10 秒。
2. 删除 `PDF-Editor.exe`。
3. 按 `Windows 键 + R`，输入 `%LocalAppData%`，删除里面的 `PDF-Editor` 文件夹。设置、记住的签名、暂存和加入的字体都在这里。
4. 如果设过用它打开 PDF，或加过防火墙规则，也要改回来。

存出来的 PDF 和网页版都不受影响。
