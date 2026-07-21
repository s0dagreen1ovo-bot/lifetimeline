const DB_NAME = "recent-life-h5";
const DB_VERSION = 1;
const STATIC_IMAGE = "./assets/life-contact-sheet.png";
const friends = ["我", "小雨", "阿辽", "小林"];
const staticRecords = [
  { id:"breakfast", date:"2026-07-19", place:"台北·家里", people:["我","小雨"], activities:["早餐","聊天"], excerpt:"雨停了一会儿，我们把早餐吃得很慢。", story:"本来只想随便烤两片面包，后来泡了第二壶咖啡。", images:[["tl","窗边早餐"],["tr","河边散步"],["bl","朋友做饭"]] },
  { id:"walk", date:"2026-07-16", place:"新北·河滨", people:["阿辽"], activities:["散步","吹风"], excerpt:"傍晚的树影很长，今天没有赶路。", story:"沿着河走到第三座桥，手机一直留在口袋里。", images:[["tr","河边散步"]] },
  { id:"dinner", date:"2026-03-28", place:"台北·小林家", people:["我","小林","阿辽"], activities:["做饭","聚会"], excerpt:"菜切得不太整齐，晚餐却意外地好吃。", story:"每个人带了一样冰箱里剩下的食材。", images:[["bl","朋友做饭"],["br","雨天书店"]] },
  { id:"books", date:"2025-11-12", place:"台北·青田街", people:["小雨"], activities:["阅读","避雨"], excerpt:"雨太大，所以多读完了一章。", story:"突然的雨把原本的行程取消了。", images:[["br","雨天书店"]] }
].map(record => ({ ...record, local:false, images:record.images.map(([crop,alt]) => ({ src:STATIC_IMAGE, crop, alt })) }));

let db;
let records = [];
let month = "全部时间";
let person = "所有人";
let selected = null;
let draftFiles = [];
let draftPeople = ["我"];
let objectUrls = [];

const $ = selector => document.querySelector(selector);
const esc = text => String(text).replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
const monthLabel = date => `${date.slice(0,4)}年${Number(date.slice(5,7))}月`;
const displayDate = date => date.slice(5).replace("-", " / ");

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains("records")) database.createObjectStore("records", { keyPath:"id" });
      if (!database.objectStoreNames.contains("settings")) database.createObjectStore("settings", { keyPath:"key" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function storeRequest(store, mode, action) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(store, mode);
    const request = action(transaction.objectStore(store));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

const getAllRecords = () => storeRequest("records", "readonly", store => store.getAll());
const saveRecord = record => storeRequest("records", "readwrite", store => store.put(record));
const removeRecord = id => storeRequest("records", "readwrite", store => store.delete(id));
const getSetting = key => storeRequest("settings", "readonly", store => store.get(key));
const saveSetting = value => storeRequest("settings", "readwrite", store => store.put(value));

async function hydrate() {
  objectUrls.forEach(URL.revokeObjectURL);
  objectUrls = [];
  const local = await getAllRecords();
  const hidden = (await getSetting("hidden"))?.value || [];
  const hiddenSet = new Set(hidden);
  const builtIn = staticRecords.filter(record => !hiddenSet.has(`${record.id}:*`)).map(record => ({...record, images:record.images.filter(image => !hiddenSet.has(`${record.id}:${image.alt}`))})).filter(record => record.images.length);
  const hydrated = local.map(record => ({...record, images:record.images.map(image => {
    const src = URL.createObjectURL(image.blob);
    objectUrls.push(src);
    return {...image, src};
  })}));
  records = [...hydrated, ...builtIn].sort((a,b) => b.date.localeCompare(a.date));
}

function visibleRecords() {
  return records.filter(record => (month === "全部时间" || monthLabel(record.date) === month) && (person === "所有人" || record.people.includes(person)));
}

function photo(image) {
  return `<span class="photo-crop crop-${image.crop || "full"}"><img src="${image.src}" alt="${esc(image.alt)}"></span>`;
}

function gallery(record) {
  const images = record.images.slice(0,5);
  return `<div class="record-gallery gallery-${Math.min(images.length,5)}">${images.map((image,index) => `<button type="button" data-open="${record.id}" data-index="${index}" aria-label="查看第${index+1}张照片">${photo(image)}${index===4&&record.images.length>5?`<span class="more-count">+${record.images.length-5}</span>`:""}</button>`).join("")}</div>`;
}

function render() {
  const visible = visibleRecords();
  const months = [...new Set(records.map(record => monthLabel(record.date)))];
  const people = [...new Set(records.flatMap(record => record.people))];
  $("#app").innerHTML = `
    <header class="masthead shell"><a class="brand" href="#top">近日生活<span>·</span></a><div class="header-actions"><button class="add-record" id="add-record"><span>+</span> 添加照片</button><button class="theme-toggle" id="theme" aria-label="切换深浅模式">☾</button></div></header>
    <nav class="mini-timeline" aria-label="快速时间轴"><span class="mini-title">时间</span><div>${visible.map(record => `<a href="#entry-${record.id}"><i></i><span>${record.date.slice(0,7).replace("-",".")}</span></a>`).join("")}</div></nav>
    <section class="hero shell" id="top"><div class="hero-copy"><p class="eyebrow">RECENT DAYS, WITHOUT BORDERS</p><h1>把每一段<br>日子收好。</h1><p class="intro">不只是近两个月。<br>过去与未来，都可以放进这里。</p><a class="down-link" href="#timeline">往下翻阅 ↓</a></div><figure class="hero-photo">${photo(records[0].images[0])}<figcaption>A LIFE, IN FRAGMENTS</figcaption></figure></section>
    <section class="records shell" id="timeline"><div class="records-head"><div><p class="eyebrow">THE TIMELINE</p><h2>日子，新的在前。</h2></div><div class="filters"><label><span>时间</span><select id="month"><option>全部时间</option>${months.map(value=>`<option ${value===month?"selected":""}>${value}</option>`).join("")}</select></label><label><span>人物</span><select id="person"><option>所有人</option>${people.map(value=>`<option ${value===person?"selected":""}>${esc(value)}</option>`).join("")}</select></label></div></div>
    <div class="timeline-list">${visible.map((record,index)=>`<article class="entry ${index%2?"entry-right":"entry-left"}" id="entry-${record.id}"><div class="date"><time>${displayDate(record.date)}</time><span>${record.date.slice(0,4)}</span></div><span class="dot"></span><div class="gallery-wrap">${gallery(record)}</div><div class="entry-copy"><p class="place">${esc(record.place)}</p><p class="excerpt">${esc(record.excerpt)}</p><div class="tags">${[...record.people,...record.activities].map(tag=>`<span>#${esc(tag)}</span>`).join("")}</div></div></article>`).join("")}</div></section>
    <footer class="shell"><span>近日生活 · 不限于近日</span><a href="#top" class="back-top">回到顶部 ↑</a></footer><div id="modal"></div><div id="composer"></div>`;
  $("#month").onchange = event => { month=event.target.value; render(); };
  $("#person").onchange = event => { person=event.target.value; render(); };
  $("#add-record").onclick = openComposer;
  $("#theme").onclick = toggleTheme;
  document.querySelectorAll("[data-open]").forEach(button => button.onclick = () => openPhoto(button.dataset.open, Number(button.dataset.index), button));
}

function openPhoto(id,index,opener) {
  const record = records.find(item => item.id === id);
  selected = { record,index,opener };
  drawPhotoModal();
}

function drawPhotoModal() {
  const {record,index} = selected;
  const image = record.images[index];
  $("#modal").innerHTML = `<div class="dialog-backdrop"><section class="dialog-card image-dialog" role="dialog" aria-modal="true"><button class="dialog-close" id="close-photo" aria-label="关闭">×</button><button class="delete-photo" id="delete-photo">⌫ 删除照片</button><div class="dialog-image"><img src="${image.src}" alt="${esc(image.alt)}">${record.images.length>1?`<button class="image-nav prev" id="prev">←</button><button class="image-nav next" id="next">→</button><span class="image-index">${index+1} / ${record.images.length}</span>`:""}</div><div class="dialog-copy"><p class="eyebrow">${record.date.replaceAll("-",".")} · ${esc(record.place)}</p><h2>${esc(record.excerpt)}</h2><p class="story">${esc(record.story)}</p></div></section></div>`;
  document.body.style.overflow = "hidden";
  $("#close-photo").onclick = closePhoto;
  $("#delete-photo").onclick = deletePhoto;
  if ($("#prev")) $("#prev").onclick = () => stepPhoto(-1);
  if ($("#next")) $("#next").onclick = () => stepPhoto(1);
  $("#close-photo").focus();
}

function stepPhoto(delta) {
  selected.index = (selected.index + delta + selected.record.images.length) % selected.record.images.length;
  drawPhotoModal();
}

function closePhoto() {
  $("#modal").innerHTML = "";
  document.body.style.overflow = "";
  selected?.opener?.focus();
  selected = null;
}

async function deletePhoto() {
  const {record,index} = selected;
  const last = record.images.length === 1;
  if (!confirm(last ? "这是最后一张照片，删除后整条记录也会移除。确定吗？" : "确定删除当前照片吗？")) return;
  if (record.local) {
    const stored = await storeRequest("records","readonly",store=>store.get(record.id));
    stored.images.splice(index,1);
    if (stored.images.length) await saveRecord(stored); else await removeRecord(record.id);
  } else {
    const current = (await getSetting("hidden"))?.value || [];
    current.push(last ? `${record.id}:*` : `${record.id}:${record.images[index].alt}`);
    await saveSetting({key:"hidden",value:[...new Set(current)]});
  }
  closePhoto();
  await hydrate();
  render();
}

function openComposer() {
  draftFiles = [];
  draftPeople = ["我"];
  drawComposer();
}

function drawComposer() {
  $("#composer").innerHTML = `<div class="dialog-backdrop composer-backdrop"><section class="composer" role="dialog" aria-modal="true"><div class="composer-head"><p class="eyebrow">A NEW MEMORY</p><h2>添加一段生活</h2><p>照片经压缩后保存在当前设备的 IndexedDB 中。</p><button class="dialog-close" id="close-composer">×</button></div><form id="record-form"><div class="upload-zone">${draftFiles.length?`<div class="draft-grid">${draftFiles.map((item,index)=>`<div><img src="${item.preview}" alt=""><button type="button" data-remove="${index}">×</button></div>`).join("")}</div>`:`<div class="upload-empty"><span>+</span><strong>先选几张照片</strong><small>最多 9 张，会自动压缩</small></div>`}<div class="upload-actions"><button type="button" id="pick-files">从本地选择</button><button type="button" id="take-photo">拍摄照片</button></div><input id="files" hidden type="file" accept="image/*" multiple><input id="camera" hidden type="file" accept="image/*" capture="environment"></div><div class="composer-fields"><div class="field-row"><label><span>日期</span><input name="date" type="date" value="${new Date().toISOString().slice(0,10)}" required></label><label><span>地点</span><input name="place" placeholder="台北·家里"></label></div><fieldset><legend>照片里有谁</legend><div class="friend-pills">${friends.map(value=>`<button type="button" aria-pressed="${draftPeople.includes(value)}" data-friend="${value}">#${value}</button>`).join("")}</div></fieldset><label><span>当时在做什么</span><input name="activity" placeholder="散步、晚餐、看展"></label><label><span>描述与小故事</span><textarea name="description" rows="4"></textarea></label><p class="form-error" id="form-error" role="alert"></p><div class="publish-row"><span>${draftFiles.length} / 9 张</span><button class="publish-button">发布到时间轴</button></div></div></form></section></div>`;
  document.body.style.overflow = "hidden";
  $("#close-composer").onclick = closeComposer;
  $("#pick-files").onclick = () => $("#files").click();
  $("#take-photo").onclick = () => $("#camera").click();
  $("#files").onchange = event => addFiles(event.target.files);
  $("#camera").onchange = event => addFiles(event.target.files);
  $("#record-form").onsubmit = publishRecord;
  document.querySelectorAll("[data-remove]").forEach(button => button.onclick = () => { URL.revokeObjectURL(draftFiles[Number(button.dataset.remove)].preview); draftFiles.splice(Number(button.dataset.remove),1); drawComposer(); });
  document.querySelectorAll("[data-friend]").forEach(button => button.onclick = () => { const value=button.dataset.friend; draftPeople=draftPeople.includes(value)?draftPeople.filter(item=>item!==value):[...draftPeople,value]; drawComposer(); });
}

function closeComposer() {
  draftFiles.forEach(item => URL.revokeObjectURL(item.preview));
  draftFiles = [];
  $("#composer").innerHTML = "";
  document.body.style.overflow = "";
}

async function compressImage(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1,1600/Math.max(bitmap.width,bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width*scale);
  canvas.height = Math.round(bitmap.height*scale);
  canvas.getContext("2d").drawImage(bitmap,0,0,canvas.width,canvas.height);
  bitmap.close();
  return new Promise(resolve => canvas.toBlob(resolve,"image/jpeg",.82));
}

async function addFiles(fileList) {
  const files = [...fileList].filter(file=>file.type.startsWith("image/")).slice(0,9-draftFiles.length);
  for (const file of files) {
    const blob = await compressImage(file);
    draftFiles.push({blob,alt:file.name||"日常照片",preview:URL.createObjectURL(blob),crop:"full"});
  }
  drawComposer();
}

async function publishRecord(event) {
  event.preventDefault();
  if (!draftFiles.length) { $("#form-error").textContent="请先选择或拍摄照片。"; return; }
  const form = new FormData(event.currentTarget);
  const description = String(form.get("description")).trim() || "这一天，留下了一些很想记住的画面。";
  const record = {id:`local-${Date.now()}`,local:true,date:String(form.get("date")),place:String(form.get("place")).trim()||"未记录地点",people:draftPeople,activities:[String(form.get("activity")).trim()||"日常"],excerpt:description,story:description,images:draftFiles.map(({blob,alt,crop})=>({blob,alt,crop}))};
  try {
    await saveRecord(record);
    closeComposer();
    await hydrate();
    render();
    requestAnimationFrame(()=>document.getElementById(`entry-${record.id}`)?.scrollIntoView({behavior:"smooth",block:"center"}));
  } catch (error) {
    $("#form-error").textContent = `保存失败：${error?.message||"请检查浏览器存储权限"}`;
  }
}

function toggleTheme() {
  const dark = document.documentElement.dataset.theme !== "dark";
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  localStorage.setItem("recent-life-theme", dark ? "dark" : "light");
}

document.addEventListener("keydown", event => {
  if (event.key === "Escape") { if (selected) closePhoto(); else if ($("#composer")?.innerHTML) closeComposer(); }
  if (selected && event.key === "ArrowRight") stepPhoto(1);
  if (selected && event.key === "ArrowLeft") stepPhoto(-1);
});

async function init() {
  document.documentElement.dataset.theme = localStorage.getItem("recent-life-theme") || "light";
  try { db = await openDB(); await hydrate(); render(); }
  catch (error) { $("#app").innerHTML = `<p class="loading">无法启用本地照片存储：${esc(error?.message||"请使用现代浏览器并允许网站存储")}</p>`; }
}

init();
