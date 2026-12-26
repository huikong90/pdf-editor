# 用到的开源组件 / Third-party components

| 组件 | 版本 | 授权 | 位置 | 有没有改动 |
|---|---|---|---|---|
| [MuPDF.js](https://github.com/ArtifexSoftware/mupdf.js) © Artifex Software | 1.28.6 | AGPL-3.0-or-later | `web/mupdf/` | 没有 |
| [Tesseract.js](https://github.com/naptha/tesseract.js) | 6.0.1 | Apache-2.0 | `web/ocr/tesseract.min.js`, `worker.min.js` | `worker.min.js` 改了一处（见下） |
| [Tesseract.js-core](https://github.com/naptha/tesseract.js-core) | 6.1.2 | Apache-2.0 | `web/ocr/tesseract-core-simd-lstm.wasm.js` | 没有 |
| [Tesseract 语言资料](https://github.com/tesseract-ocr/tessdata_best)（英文、简体中文） | npm 包 1.0.0 | Apache-2.0（npm 包装：MIT） | `web/ocr/eng.txt`, `chi_sim.txt` | 内容没有，改成 base64 文字保存 |
| [Figtree](https://github.com/erikdkennedy/figtree) © The Figtree Project Authors | 5.3.1 | OFL-1.1 | `web/fonts/figtree.woff2` | 没有 |
| 写进 PDF 的字体：Carlito、Caveat、Dancing Script、Gelasio、LXGW WenKai TC（霞鹜文楷）、Ma Shan Zheng、Montserrat、Noto Serif SC、Open Sans、Roboto | npm 包 `@expo-google-fonts/*`，见 `package.json` | OFL-1.1，全文在 `web/fonts/LICENSE-*.txt` | `web/fonts/*.ttf` | 没有 |

**唯一的改动：** Tesseract.js 6.0.1 自带语言资料时，会把“资料内容”误当成“语言代码”。`worker.min.js` 里有一处 `t.data` 改成了 `t.code`。`scripts/verify.mjs` 会从官方文件重做这个改动，再比对指纹。

因为 MuPDF 使用 AGPL，整个项目也用 AGPL-3.0-or-later 授权：任何人都可以使用、修改和分发，但分发时必须提供源代码。
