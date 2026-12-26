# PDF 编辑器

在自己电脑上处理 PDF：改字、签名、真正删除敏感内容、只保存需要的几页、合并、整理页面、填表格、扫描件文字识别、水印、压缩、加密码。界面有中文、English 和 Bahasa Melayu。**文件不会上传，程序不联网。**

*An offline PDF editor for Windows: edit text, sign, redact, merge, fill forms, OCR. Nothing is uploaded.*

## 下载

到 [Releases](../../releases) 下载 `PDF-Editor.exe`，不需要安装。需要 Windows 10 或 11，用电脑自带的 Microsoft Edge 显示窗口。

程序没有付费的数字签名，Windows 会显示“未知发布者”。打开前请先做下面的检查。

## 怎样确认它是安全的

**1. 确认 exe 来自这份代码**（只适用于 Releases 的正式版；Actions 里的测试版没有这个证明）

```
gh attestation verify PDF-Editor.exe --repo huikong90/pdf-editor
```

或在 PowerShell 比对指纹，应该和 Release 里的 `.sha256.txt` 一样。指纹只能证明下载没有出错，不能证明是谁发布的，所以上面那一项比较可靠：

```
Get-FileHash PDF-Editor.exe
```

**2. 扫描病毒**：把 exe 上传到 [virustotal.com](https://www.virustotal.com)。不要上传你的 PDF。

**3. 确认不联网**：关掉网络试用；或打开 Windows 的“资源监视器 → 网络”，看窗口连到哪里。只用防火墙挡住 `PDF-Editor.exe` 是不够的，因为窗口由 Edge（`msedge.exe`）显示；挡住 `msedge.exe` 则会连平常的 Edge 也不能上网。

**4. 审查代码**：先看这几个文件，它们决定程序能做什么。

| 文件 | 内容 |
|---|---|
| `main.go` | 整个 Windows 外壳，只有这一个主要文件 |
| `web/app.js` | 界面和操作 |
| `web/engine.js` | 处理 PDF，包括真正删除内容 |
| `web/draft.js` | 自动暂存，默认关闭 |
| `scripts/verify.mjs` | 核对大型引擎和官方版本一致 |

可以把源代码交给 AI，然后问：

> 请审查这个 Windows 程序的源代码。逐项检查：有没有连接外部网络、上传文件、读取用户没有选择的文件、开机自启、修改注册表、下载或执行其他程序。每一项请指出文件名和行号，看不懂或无法确认的地方也要列出来。

## 程序怎样运行

- exe 在本机的 `127.0.0.1` 提供内附的网页，再用 Edge 打开一个独立窗口。其他电脑连不进来。
- 那个窗口使用独立的资料夹 `%LocalAppData%\PDF-Editor`，不会碰你平常的浏览记录。删除这个资料夹就能清掉所有设置和暂存。
- 那个窗口的所有对外连接都被导向一个不存在的本机地址，网页本身也被禁止连接其他地方。
- 关掉窗口几秒后，程序会自己结束。

## GitHub 自动做的检查

每次更新代码都会执行，结果在 [Actions](../../actions) 公开：引擎文件和官方指纹一致、我们的代码没有外部网址、涂黑的内容真的从文件里消失、文字识别没有请求外部网址、exe 运行时没有连接其他电脑，以及 CodeQL 漏洞扫描。

**这些检查不能保证什么：** 自动扫描可能看漏问题，Windows 上的联网检查只观察启动后的几十秒，而且只看 TCP 连接。文字识别的联网检查是在 Linux 上用同一个程序做的。所以处理敏感文件时，仍然建议先关掉网络。

## 自己编译

需要 Go 1.24 或更新版本：

```
go build -trimpath -ldflags "-s -w -H windowsgui" -o PDF-Editor.exe .
```

## 限制

保存前会列出还看得到的姓名、住址、证件号码、账号和卡名，但自动检查会漏，也会认错；涂黑后请自己再检查一遍文件。签名是图片签名，不是有数字证书的电子签名。改过的字使用相近字体。

更新记录和各版本的进度见 [CHANGELOG.md](CHANGELOG.md)，打包、测试和卸载步骤见 [RELEASE.md](RELEASE.md)。

## 授权

[AGPL-3.0-or-later](LICENSE)。用到的开源组件见 [THIRD-PARTY.md](THIRD-PARTY.md)。程序由 Claude（AI）协助编写。
