// Interface languages. Chinese is the source text: every line is  中文 | English | Bahasa Melayu
// {0} {1} are values; [s] after a value is dropped when that value is 1.
const TABLE = `
想做什么？选好文件就可以开始。 | What would you like to do? Pick a file to start. | Apa yang anda mahu buat? Pilih fail untuk mula.
PDF 编辑器 | PDF editor | Editor PDF
改 PDF 的字 | Edit PDF text | Edit teks PDF
直接点字来改 | Click the words and type | Klik teks dan taip
签名 | Sign | Tandatangan
手写或用照片 | Draw it or use a photo | Tulis atau guna gambar
涂黑资料 | Redact details | Hitamkan maklumat
真正删除，不只盖住 | Really removed, not just covered | Benar-benar dipadam, bukan ditutup
合并和整理 | Merge and organise | Gabung dan susun
排序、旋转、拆分 | Reorder, rotate, split | Susun, putar, asingkan
加水印 | Add a watermark | Tambah tera air
文字、图片和页码 | Text, image, page numbers | Teks, imej, nombor halaman
填表格 | Fill in a form | Isi borang
直接在页面上填 | Type right on the page | Taip terus pada halaman
选择 PDF 或照片 | Choose a PDF or photo | Pilih PDF atau gambar
也可以把文件拖到这里 | You can also drop files here | Boleh juga seret fail ke sini
文件只在这台设备上处理，不会上传。 | Files stay on this device. Nothing is uploaded. | Fail kekal dalam peranti ini. Tiada yang dimuat naik.
用示例文件试试 | Try a sample file | Cuba fail contoh
语言 | Language | Bahasa
载入进度 | Loading progress | Kemajuan memuat
回到首页 | Back to start | Kembali ke laman utama
工具 | Tools | Alat
撤销 | Undo | Buat asal
重做 | Redo | Buat semula
保存 | Save | Simpan
页面缩略图 | Page thumbnails | Lakaran halaman
整理页面 | Organise pages | Susun halaman
文件 | File | Fail
选项 | Options | Pilihan
翻到某一页 | Go to a page | Pergi ke halaman
缩小 | Zoom out | Zum keluar
放大 | Zoom in | Zum masuk
适合宽度 | Fit width | Muat lebar
关闭 | Close | Tutup
放开就会打开这个文件 | Drop to open this file | Lepaskan untuk membuka fail ini
在页面上拖出一个框，或点一下某个字。保存后，框内的内容会真正删除，不只是盖住。 | Drag a box on the page, or click a word. When you save, everything inside is really removed, not just covered. | Seret kotak pada halaman, atau klik satu perkataan. Apabila disimpan, isi kotak benar-benar dipadam, bukan sekadar ditutup.
查找文字 | Find text | Cari teks
例如姓名或账号 | Name or number | Nama atau nombor
框选 | Mark | Tanda
自动查找 | Find automatically | Cari secara automatik
遮盖颜色 | Cover colour | Warna penutup
黑色 | Black | Hitam
白色 | White | Putih
蓝色 | Blue | Biru
红色 | Red | Merah
绿色 | Green | Hijau
灰色 | Grey | Kelabu
黄色 | Yellow | Kuning
粉红 | Pink | Merah jambu
橙色 | Orange | Jingga
原来的颜色 | Original colour | Warna asal
已框选 | Marked areas: | Kawasan ditanda:
处 | |
全部取消 | Clear all | Kosongkan
已保存的签名 | Saved signature | Tandatangan tersimpan
放上已保存的签名 | Place the saved signature | Letak tandatangan tersimpan
删除 | Delete | Padam
在这里签名 | Sign here | Tandatangan di sini
签名板 | Signature pad | Pad tandatangan
墨水颜色 | Ink colour | Warna dakwat
重写 | Clear | Kosongkan
在这台设备记住签名 | Remember my signature on this device | Ingat tandatangan dalam peranti ini
放到页面上 | Place on the page | Letak pada halaman
或 | or | atau
用签名照片 | Use a photo of my signature | Guna gambar tandatangan
请拍白纸上的签名，白色背景会自动去掉。 | Photograph your signature on white paper. The background is removed for you. | Ambil gambar tandatangan di atas kertas putih. Latar belakang dibuang secara automatik.
水印文字 | Watermark text | Teks tera air
例如：仅供申请贷款使用 | For loan application only | Untuk pinjaman sahaja
仅供申请贷款使用 | For loan application only | Untuk pinjaman sahaja
副本 COPY | COPY | SALINAN
机密 | CONFIDENTIAL | SULIT
草稿 | DRAFT | DRAF
改用图片 | Use an image | Guna imej
不要水印 | Remove watermark | Buang tera air
位置 | Position | Kedudukan
铺满 | Tiled | Berulang
正中 | Centre | Tengah
页脚 | Footer | Kaki
大小 | Size | Saiz
深浅 | Strength | Ketebalan
角度 | Angle | Sudut
水印颜色 | Watermark colour | Warna tera air
放在哪些页 | Which pages | Halaman mana
每一页 | Every page | Semua halaman
只有这一页 | This page only | Halaman ini sahaja
页码 | Page numbers | Nombor halaman
不加 | None | Tiada
左下 | Left | Kiri
中间 | Middle | Tengah
右下 | Right | Kanan
写法 | Format | Format
从几开始 | Start at | Mula dari
完成 | Done | Selesai
加入文件 | Add files | Tambah fail
这个 PDF 有密码 | This PDF has a password | PDF ini ada kata laluan
输入打开密码 | Password to open it | Kata laluan untuk membuka
取消 | Cancel | Batal
打开 | Open | Buka
保存文件 | Save file | Simpan fail
文件名 | File name | Nama fail
文件格式 | File format | Format fail
图片 | Image | Imej
纯文字 | Plain text | Teks biasa
压缩、密码和其他选项 | Compression, password and more | Mampatan, kata laluan dan lain-lain
压缩图片 | Compress images | Mampatkan imej
不压缩 | Off | Tidak
清晰 | Clear | Jelas
最小 | Smallest | Terkecil
打开密码（可以不填） | Password to open it (optional) | Kata laluan untuk membuka (pilihan)
去掉原来的密码 | Remove the current password | Buang kata laluan asal
每一页都转成图片 | Turn every page into an image | Tukar setiap halaman kepada imej
水印更难去掉，但文字不能再选取，文件通常会变大。 | The watermark is harder to remove, but text can no longer be selected and the file is usually larger. | Tera air lebih sukar dibuang, tetapi teks tidak boleh dipilih lagi dan fail biasanya lebih besar.
正在处理 | Working on it | Sedang diproses
把这些也涂黑 | Redact these too | Hitamkan ini juga
继续编辑 | Keep editing | Terus mengedit
再保存一次 | Save again | Simpan sekali lagi
离开这个文件？ | Leave this file? | Tinggalkan fail ini?
现在的修改还没有保存，离开后会丢失。 | Your changes are not saved and will be lost. | Perubahan anda belum disimpan dan akan hilang.
离开 | Leave | Tinggalkan
选取 | Select | Pilih
改字 | Edit text | Edit teks
加文字 | Add text | Tambah teks
涂黑 | Redact | Hitamkan
荧光笔 | Highlight | Penyerlah
画笔 | Draw | Lukis
图形 | Shapes | Bentuk
水印 | Watermark | Tera air
页面 | Pages | Halaman
方框 | Box | Kotak
圆角方框 | Rounded box | Kotak bucu bulat
圆形 | Circle | Bulatan
三角形 | Triangle | Segi tiga
菱形 | Diamond | Berlian
六边形 | Hexagon | Heksagon
五角星 | Star | Bintang
对话框 | Speech bubble | Buih dialog
双向箭头 | Double arrow | Anak panah dua hala
大箭头 | Block arrow | Anak panah besar
填满颜色 | Fill | Isi warna
填满只是盖住，下面的字还在文件里。要删除资料，请用“涂黑”。 | A filled shape only covers. The words below stay in the file; use Redact to remove them. | Bentuk berisi hanya menutup. Teks di bawahnya masih ada; guna Hitamkan untuk memadamnya.
斜体 | Italic | Condong
线条 | Lines | Garisan
没有 | None | Tiada
上下两条线 | Above and below | Atas dan bawah
外框 | Frame | Bingkai
箭头 | Arrow | Anak panah
直线 | Line | Garis
打勾 | Tick | Tanda betul
打叉 | Cross | Tanda pangkah
日期 | Date | Tarikh
水印和页码 | Watermark and page numbers | Tera air dan nombor halaman
点一下要改的字 | Click the text to change | Klik teks yang hendak diubah
点一下要加文字的地方 | Click where the text should go | Klik tempat untuk teks
点一下要放日期的地方 | Click where the date should go | Klik tempat untuk tarikh
点一下要打勾的地方 | Click where the tick should go | Klik tempat untuk tanda betul
点一下要打叉的地方 | Click where the cross should go | Klik tempat untuk tanda pangkah
拖出一个框，或点一个字 | Drag a box or click a word | Seret kotak atau klik perkataan
查找和清单 | Find and list | Cari dan senarai
字体 | Font | Fon
常用字体 | Common | Biasa
中文字体 | Chinese | Cina
手写英文 | Handwriting | Tulisan tangan
Arial（中文是黑体） | Arial | Arial
Times New Roman（中文是宋体） | Times New Roman | Times New Roman
Courier New（等宽） | Courier New | Courier New
Carlito（像 Calibri） | Carlito (like Calibri) | Carlito (seperti Calibri)
Gelasio（像 Georgia） | Gelasio (like Georgia) | Gelasio (seperti Georgia)
楷体 | Kai (楷体) | Kai (楷体)
毛笔字 | Brush (毛笔字) | Berus (毛笔字)
从电脑加入字体… | Add a font from this computer… | Tambah fon dari komputer…
从电脑加入的字体 | Added from this computer | Ditambah dari komputer
正在载入字体 {0}% | Loading the font {0}% | Memuatkan fon {0}%
这个字体没有载入成功，先用黑体代替。 | This font did not load, so a plain one is used for now. | Fon ini gagal dimuat, jadi fon biasa digunakan buat sementara.
这个文件正在用这个字体，不能删除。 | This file is using the font, so it can't be removed. | Fail ini sedang menggunakan fon tersebut, jadi ia tidak boleh dipadam.
“{0}”不是可以用的字体文件，请选 TTF、OTF 或 TTC。 | “{0}” is not a usable font file. Choose a TTF, OTF or TTC. | “{0}” bukan fail fon yang boleh digunakan. Pilih TTF, OTF atau TTC.
加入了字体“{0}”，以后也可以选。 | Added “{0}”. It stays in the list. | “{0}” ditambah dan kekal dalam senarai.
加入了字体“{0}”。这里不能保存字体，下次要重新加入。 | Added “{0}”. It can't be kept here, so add it again next time. | “{0}” ditambah. Ia tidak dapat disimpan di sini, jadi tambah semula lain kali.
可以直接在页面上拖动水印。 | Drag the watermark on the page to move it. | Seret tera air pada halaman untuk mengalihkannya.
放回原位 | Put it back | Kembalikan
粗体 | Bold | Tebal
字号 | Text size | Saiz teks
粗细 | Thickness | Ketebalan garisan
放到每一页 | Put on every page | Letak di semua halaman
修改文字 | Edit the text | Edit teks ini
复制一份 | Duplicate | Salin
文字内容 | Text | Teks
取消框选 | Unmark | Buang tanda
框选区域 | Marked area | Kawasan ditanda
身份证号码 | IC number | No. kad pengenalan
电话 | Phone | Telefon
电邮 | Email | E-mel
账号和卡号 | Account and card | Akaun dan kad
金额 | Amount | Jumlah wang
旋转 | Rotate | Putar
前移 | Move earlier | Lebih awal
后移 | Move later | Lebih akhir
复制 | Duplicate | Salin
只保存选中的页 | Save only selected pages | Simpan halaman dipilih sahaja
保存哪些页 | Which pages to save | Halaman mana untuk disimpan
全部 | All | Semua
选几页 | Some pages | Beberapa halaman
要保存的页码 | Page numbers to save | Nombor halaman untuk disimpan
例如 1-3, 5 | For example 1-3, 5 | Contohnya 1-3, 5
请写要保存的页码，例如 1-3, 5。这个文件有 {0} 页。 | Type the pages to save, for example 1-3, 5. This file has {0} page[s]. | Taip halaman untuk disimpan, contohnya 1-3, 5. Fail ini ada {0} halaman.
正在检查还有没有个人资料 | Checking for personal details | Menyemak maklumat peribadi
要保存的页里还看得到这些资料： | These details can still be seen on the pages you are saving: | Maklumat ini masih kelihatan pada halaman yang akan disimpan:
把勾选的涂黑 | Redact the ticked ones | Hitamkan yang ditanda
不涂黑，直接保存 | Save without redacting | Simpan tanpa menghitamkan
{0} 等 {1} 个 | {0} and more, {1} in total | {0} dan lain-lain, {1} semuanya
有 {0} 页是图片或扫描件，程序看不到上面的字，不能检查有没有个人资料。 | {0} page[s] could not be checked, because the content is an image or a scan. | {0} halaman tidak dapat disemak kerana isinya imej atau imbasan.
先识别文字 | Read the text first | Baca teksnya dahulu
没有自动找到个人资料。自动检查可能会漏，发给别人前请自己再看一遍。 | No personal details were found. The check can miss some, so look through the file before you share it. | Tiada maklumat peribadi dijumpai. Semakan ini mungkin terlepas pandang, jadi lihat semula sebelum berkongsi.
自动检查可能会漏，发给别人前请自己再看一遍。 | The check can miss some, so look through the file before you share it. | Semakan ini mungkin terlepas pandang, jadi lihat semula sebelum berkongsi.
文件名里也有“{0}”，别人收到文件就会看到。 | The file name also shows “{0}”. Anyone who gets the file will see it. | Nama fail juga menunjukkan “{0}”. Sesiapa yang menerima fail akan melihatnya.
换一个文件名 | Use another file name | Guna nama fail lain
涂黑了 {0} 处。请看一遍，再按“保存”。 | Marked {0} place[s]. Look them over, then press Save. | {0} tempat ditanda. Semak dahulu, kemudian tekan Simpan.
姓名 | Name | Nama
住址 | Address | Alamat
信用卡名称 | Card name | Nama kad
空白页 | Blank page | Halaman kosong
全选 | Select all | Pilih semua
取消全选 | Select none | Nyahpilih semua
查找 | Find | Cari
源代码 | Source code | Kod sumber
设置 | Settings | Tetapan
继续上次的修改 | Continue where you left off | Sambung kerja yang lalu
自动暂存还没保存的修改 | Keep unsaved changes automatically | Simpan sementara perubahan secara automatik
文件会留在这台设备的浏览器里，刷新或意外关闭后可以继续。里面包括涂黑前的原件，以及放在页面上的签名。保存后就清除；没有保存的最多留 7 天，过期的会在下次打开时清除。和别人共用电脑时请关掉。有密码的文件不会暂存。 | The file stays in this device's browser, so you can continue after a refresh or a crash. This includes the original, before anything is redacted, and signatures placed on a page. It is cleared once you save. Unsaved work is kept for 7 days at most and cleared the next time you open this. Turn this off on a shared computer. Files with a password are not kept. | Fail kekal dalam pelayar peranti ini supaya anda boleh menyambung selepas muat semula atau tertutup. Ini termasuk fail asal sebelum dihitamkan dan tandatangan pada halaman. Ia dipadam selepas disimpan. Kerja yang belum disimpan dikekalkan paling lama 7 hari dan dipadam apabila dibuka semula. Matikan jika berkongsi komputer. Fail berkata laluan tidak disimpan sementara.
关于和开源授权 | About and open source licences | Perihal dan lesen sumber terbuka
这个编辑器本身也用 AGPL-3.0 授权。 | This editor is itself licensed under AGPL-3.0. | Editor ini sendiri dilesenkan di bawah AGPL-3.0.
这台设备放不下暂存的文件，请记得保存。 | There is no room to keep this file. Please remember to save. | Tiada ruang untuk simpanan sementara. Sila ingat untuk menyimpan.
已恢复上次的修改。 | Your changes are back. | Perubahan anda telah dipulihkan.
这份暂存打不开了。 | This saved work can't be opened. | Simpanan sementara ini tidak dapat dibuka.
这里不能暂存。请用浏览器直接打开这个页面。 | Changes can't be kept here. Open this page directly in a browser. | Tidak boleh disimpan sementara di sini. Buka halaman ini terus dalam pelayar.
上一个 | Previous | Sebelumnya
下一个 | Next | Seterusnya
下划线 | Underline | Garis bawah
删除线 | Strikethrough | Garis lorek
拆成单页 | Split pages | Asing halaman
放上 {0} 张图片 | add {0} image[s] | letak {0} imej
{0} 个 PDF，装在一个 zip 文件里，文件大小 {1}。 | {0} PDFs in one zip file, {1}. | {0} PDF dalam satu fail zip, {1}.
第 {0} 页 | Page {0} | Halaman {0}
选了 {0} 页，共 {1} 页 | {0} of {1} pages selected | {0} daripada {1} halaman dipilih
共 {0} 页。点一下选页，拖动可以排序。 | {0} page[s]. Click to select, drag to reorder. | {0} halaman. Klik untuk pilih, seret untuk susun.
共 {0} 页。点一下选页，再移动、旋转或删除。 | {0} page[s]. Tap to select, then move, rotate or delete. | {0} halaman. Ketik untuk pilih, kemudian alih, putar atau padam.
正在准备 {0}% | Getting ready {0}% | Sedang bersedia {0}%
正在准备，好了会自动打开。 | Getting ready. Your file will open by itself. | Sedang bersedia. Fail akan dibuka sendiri.
没有载入成功，请检查网络后重新打开。 | It did not load. Check your connection and open the page again. | Gagal dimuat. Semak sambungan dan buka semula halaman ini.
打不开“{0}”，请确认它是完整的 PDF。 | “{0}” could not be opened. Check that it is a complete PDF. | “{0}” tidak dapat dibuka. Pastikan ia PDF yang lengkap.
“{0}”不是 PDF 或图片。 | “{0}” is not a PDF or an image. | “{0}” bukan PDF atau imej.
密码不对，请再试一次。 | That password is not right. Try again. | Kata laluan salah. Cuba lagi.
示例账单.pdf | Sample statement.pdf | Penyata contoh.pdf
租金收据另外附上 | Rent receipt attached | Resit sewa dilampirkan
扫描件的字不能直接改。可以用“涂黑”选白色，再加文字。 | Text in a scan can't be edited. Use Redact in white, then add text. | Teks imbasan tidak boleh diedit. Guna Hitamkan dengan warna putih, kemudian tambah teks.
这里没有可以改的字，请点在字上面。 | There is no text here. Click right on the words. | Tiada teks di sini. Klik tepat pada perkataan.
直排的字不能直接改，请先旋转页面。 | Vertical text can't be edited. Rotate the page first. | Teks menegak tidak boleh diedit. Putar halaman dahulu.
这里没有可选的字，请拖出一个框。 | There is no text here. Drag a box instead. | Tiada teks di sini. Seret kotak.
拖动可以移动，拉右下角可以缩放。 | Drag to move it. Pull the corner to resize. | Seret untuk alih. Tarik bucu untuk ubah saiz.
这是示例文件，资料都是虚构的，可以随便试。 | This is a sample with made-up details. Try anything. | Ini fail contoh dengan maklumat rekaan. Cubalah apa sahaja.
打开我的文件 | Open my file | Buka fail saya
这一页是扫描件。识别文字后，就能搜索和自动涂黑。 | This page is a scan. Read its text to search and redact automatically. | Halaman ini imbasan. Baca teksnya untuk mencari dan menghitamkan secara automatik.
识别这一页 | Read this page | Baca halaman ini
识别全部扫描页 | Read all scanned pages | Baca semua halaman imbasan
这个文件可以直接填写，点浅蓝色的栏位就行。 | You can fill in this file. Click the light blue fields. | Fail ini boleh diisi. Klik ruang biru muda.
正在查找 | Searching | Sedang mencari
 有 {0} 页是扫描件，要先识别文字才找得到。 |  {0} scanned page[s] must be read first. |  {0} halaman imbasan perlu dibaca dahulu.
这个文件是扫描件，请先按上面的“识别”，或直接拖框。 | This file is a scan. Read its text first, using the bar above, or drag a box. | Fail ini imbasan. Baca teksnya dahulu di bar atas, atau seret kotak.
框选了 {0} 处，请逐页看一遍。 | Marked {0} place[s]. Please check every page. | {0} tempat ditanda. Sila semak setiap halaman.
找到的 {0} 处都已经框选了。 | All {0} match[es] are already marked. | Kesemua {0} padanan sudah ditanda.
没有找到“{0}”。 | “{0}” was not found. | “{0}” tidak dijumpai.
没有找到{0}。 | Nothing found for: {0}. | Tiada hasil untuk: {0}.
第一次使用要下载识别引擎，大约 14 MB | The first time needs a 14 MB download | Kali pertama perlu muat turun kira-kira 14 MB
正在载入识别引擎 | Loading the reader | Memuatkan pembaca
已删除这台设备记住的签名。 | The remembered signature was deleted from this device. | Tandatangan yang diingati telah dipadam daripada peranti ini.
正在启动识别 | Starting the reader | Memulakan pembaca
正在识别第 {0} 页 | Reading page {0} | Membaca halaman {0}
识别了 {0} 个字。现在可以搜索和自动查找，请核对结果。 | Read {0} character[s]. You can search now. Please check the results. | {0} aksara dibaca. Anda boleh mencari sekarang. Sila semak hasilnya.
没有识别到文字。 | No text was found. | Tiada teks dijumpai.
文字识别没有成功，请检查网络后再试。 | The text could not be read. Check your connection and try again. | Teks gagal dibaca. Semak sambungan dan cuba lagi.
至少要留下一页。 | At least one page must stay. | Sekurang-kurangnya satu halaman mesti kekal.
删除了 {0} 页，按“撤销”可以恢复。 | Deleted {0} page[s]. Undo brings them back. | {0} halaman dipadam. Tekan Buat asal untuk mengembalikannya.
加入了 {0} 页。 | Added {0} page[s]. | {0} halaman ditambah.
照片里找不到签名，请用深色笔写在白纸上再拍。 | No signature was found. Use a dark pen on white paper and try again. | Tandatangan tidak dijumpai. Guna pen gelap di atas kertas putih dan cuba lagi.
这张图片打不开，请用 JPG 或 PNG。 | This image can't be opened. Use a JPG or PNG. | Imej ini tidak dapat dibuka. Guna JPG atau PNG.
其他 {0} 页也放上签名了。 | Added to {0} other page[s]. | Diletakkan di {0} halaman lain.
这个文件只有一页。 | This file has only one page. | Fail ini hanya ada satu halaman.
涂黑 {0} 处 | redact {0} place[s] | hitamkan {0} tempat
改 {0} 处文字 | change text in {0} place[s] | ubah teks di {0} tempat
加上 {0} 个文字或标记 | add {0} note[s] or mark[s] | tambah {0} teks atau tanda
放上 {0} 个签名 | add {0} signature[s] | letak {0} tandatangan
填好表单 | fill in the form | isi borang
加水印# | add a watermark | tambah tera air
加页码 | add page numbers | tambah nombor halaman
会保存 {0} 页，并{1}。原来的文件不会改变。 | {0} page[s]. This will {1}. Your original file stays as it is. | {0} halaman. Ini akan {1}. Fail asal anda tidak berubah.
会保存 {0} 页。原来的文件不会改变。 | {0} page[s]. Your original file stays as it is. | {0} halaman. Fail asal anda tidak berubah.
-已处理 | -edited | -diedit
-选页 | -pages | -halaman
密码至少 4 个字符，只能用英文、数字和符号，不能有逗号或空格。 | Use at least 4 letters, digits or symbols, with no commas or spaces. | Guna sekurang-kurangnya 4 huruf, angka atau simbol, tanpa koma atau ruang.
正在开始 | Starting | Bermula
正在整理页面 | Arranging the pages | Menyusun halaman
正在处理第 {0} 页的内容 | Working on page {0} | Memproses halaman {0}
正在加上文字、签名和水印 | Adding text, signatures and watermark | Menambah teks, tandatangan dan tera air
正在把第 {0} 页转成图片 | Turning page {0} into an image | Menukar halaman {0} kepada imej
正在压缩图片 | Compressing images | Memampatkan imej
正在保存 | Saving | Menyimpan
正在检查结果 | Checking the result | Menyemak hasil
正在产生第 {0} 张图片 | Making image {0} | Menghasilkan imej {0}
没有处理成功 | It did not work | Tidak berjaya
这个文件处理时出错，所以没有产生新文件。请在“其他选项”勾选“每一页都转成图片”，再试一次。 | Something went wrong, so no new file was made. Under the extra options, tick “Turn every page into an image” and try again. | Ralat berlaku, jadi tiada fail baharu dihasilkan. Dalam pilihan tambahan, tandakan “Tukar setiap halaman kepada imej” dan cuba lagi.
第 {0} 页# | page {0} | halaman {0}
先看一下这里 | Look at this first | Semak ini dahulu
处理好了 | Ready | Sudah siap
保存好了 | Saved | Sudah disimpan
不用，直接保存 | No, save anyway | Tidak, simpan sahaja
已抹掉 {0} 处内容。这些框里是图片，不能自动查找其他地方的同样资料，请自己翻一遍。 | Erased {0} area[s]. They were images, so the same details elsewhere can't be found for you. Please look through the file. | {0} kawasan dipadam. Ia adalah imej, jadi maklumat sama di tempat lain tidak dapat dicari. Sila semak sendiri.
已删除 {0} 处内容。重新打开检查过，框内没有文字了。 | Removed {0} area[s]. The new file was reopened and checked: no text is left inside. | {0} kawasan dipadam. Fail baharu telah dibuka semula dan disemak: tiada teks tinggal di dalamnya.
{0}整页转成了图片，因为有些内容不能单独删除。 | Now an image, because some content could not be removed on its own: {0}. | Ditukar kepada imej kerana sebahagian isi tidak dapat dipadam berasingan: {0}.
书签、附件和表单功能也一起移除了，避免留下同样的资料。 | Bookmarks, attachments and form fields were removed too, so the same details are not left there. | Penanda buku, lampiran dan ruang borang turut dibuang supaya maklumat sama tidak tertinggal.
每一页都已转成图片。 | Every page is now an image. | Setiap halaman kini imej.
扫描页加上了识别出来的文字，现在可以搜索和复制。 | Scanned pages now have text you can search and copy. | Halaman imbasan kini ada teks yang boleh dicari dan disalin.
图片压缩后省下 {0}。 | Compressing images saved {0}. | Mampatan imej menjimatkan {0}.
没有可以再压缩的图片。 | There were no images left to compress. | Tiada imej untuk dimampatkan lagi.
已加上打开密码。忘记密码就打不开，请记好。 | A password was added. Without it the file can't be opened, so keep it safe. | Kata laluan ditambah. Fail tidak boleh dibuka tanpanya, jadi simpan baik-baik.
已去掉原来的密码。 | The old password was removed. | Kata laluan asal dibuang.
这个文件没有文字。如果是扫描件，请先识别文字。 | This file has no text. If it is a scan, read its text first. | Fail ini tiada teks. Jika imbasan, baca teksnya dahulu.
作者、标题等隐藏资料已清除。 | Hidden details such as author and title were cleared. | Maklumat tersembunyi seperti pengarang dan tajuk telah dibuang.
{0} 张图片，装在一个 zip 文件里，文件大小 {1}。 | {0} images in one zip file, {1}. | {0} imej dalam satu fail zip, {1}.
文件大小 {0}。 | File size {0}. | Saiz fail {0}.
你删除的文字在其他地方还有： | The text you removed also appears here: | Teks yang anda padam juga ada di sini:
{0}（{1}） | {0} ({1}) | {0} ({1})
又涂黑了 {0} 处，请再按“保存”。 | Marked {0} more. Press Save again. | {0} lagi ditanda. Tekan Simpan sekali lagi.
这些字是你后来加上去的，请选中后删除。 | You added this text yourself. Select it and delete it. | Teks ini anda tambah sendiri. Pilih dan padamkannya.
这里不能保存文件。请在浏览器打开这个页面再试。 | Files can't be saved here. Open this page in a browser and try again. | Fail tidak boleh disimpan di sini. Buka halaman ini dalam pelayar dan cuba lagi.
已保存。 | Your file is saved. | Fail anda disimpan.
你取消了保存，文件还在这里，可以再保存一次。 | You cancelled. The file is still here, so you can save again. | Anda membatalkannya. Fail masih ada di sini, boleh simpan lagi.
这个 app 不能保存文件。请用浏览器打开这个页面。 | This app can't save files. Open this page in a browser. | Aplikasi ini tidak boleh menyimpan fail. Buka halaman ini dalam pelayar.
没有保存成功，请稍后再按一次。 | It was not saved. Try again in a moment. | Tidak berjaya disimpan. Cuba lagi sebentar.
已保存到“下载”文件夹。 | Saved to your Downloads folder. | Disimpan dalam folder Muat Turun.
`;
export const LANGS = [['zh', '中文'], ['en', 'English'], ['ms', 'Melayu']];
const DICT = new Map(TABLE.split('\n').filter(l => l.includes('|')).map(l => { const [a, b, c] = l.split(/ ?\| ?/); return [a.replace(/#$/, '\u0001'), { en: b, ms: c }]; }));
let lang = 'zh'; export const language = () => lang; export const setLanguage = l => { lang = LANGS.some(x => x[0] === l) ? l : 'zh'; document.documentElement.lang = lang === 'zh' ? 'zh-Hans' : lang; };
// alt = true picks the line marked with # (same Chinese, used mid-sentence)
const look = (key, alt) => lang === 'zh' ? key : (alt && DICT.get(key + '\u0001') || DICT.get(key))?.[lang] ?? key;
const fill = (s, a) => s.replace(/\{(\d)\}([^{]*)/g, (_, i, rest) => String(a[i]) + rest.replace(/\[(\w+)\]/g, (_, e) => String(a[i]) === '1' ? '' : e));
export const T = (key, ...a) => fill(look(key), a), Tin = (key, ...a) => fill(look(key, true), a);

const texts = new WeakMap(), attrs = new WeakMap(), ATTR = ['title', 'aria-label', 'placeholder', 'data-over'], SKIP = '#pages,#name,#cutList,#cardTitle,#banner,#pickText,#pickAll,#findMsg,#pwName,#toast,#numFmt,#draftList,#langSel,#langs,#licences,script,style';
const swap = raw => { const m = /^(\s*)([^]*?)( \([^)]*\))?(\s*)$/.exec(raw), key = DICT.has(m[2]) ? m[2] : null; return key == null ? null : m[1] + look(key) + (m[3] ?? '') + m[4]; };
export function localise(root) {                          // fixed labels: the Chinese original is kept, so switching works both ways
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: n => n.nodeType === 1 && n.matches(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
  for (let n = root; n; n = w.nextNode()) {
    if (n.nodeType === 3) { const raw = texts.get(n) ?? n.nodeValue; if (!raw.trim()) continue; const s = swap(raw); if (s != null) { texts.set(n, raw); if (n.nodeValue !== s) n.nodeValue = s; } }
    else for (const a of ATTR) { if (!n.hasAttribute(a)) continue; const o = attrs.get(n) ?? {}, raw = o[a] ?? n.getAttribute(a), s = swap(raw); if (s != null) { o[a] = raw; attrs.set(n, o); n.setAttribute(a, s); } }
  }
}
