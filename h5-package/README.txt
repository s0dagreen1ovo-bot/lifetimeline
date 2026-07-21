近日生活 — H5 部署包

上传时请保留完整目录结构：
index.html
app.css
app.js
assets/life-contact-sheet.png

网站不需要服务器程序或数据库，可直接部署到普通静态网站空间。
用户新增的照片会在浏览器内压缩后存入 IndexedDB，不会上传到网站服务器。
因此，不同设备、不同浏览器之间不会自动同步照片。
