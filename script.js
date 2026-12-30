const $ = (s) => document.querySelector(s);
const memoryGrid = $('#memoryGrid');
const photoInput = $('#photoUpload');
const photoCount = $('#photoCount');
const audio = $('#backgroundAudio');
const audioInput = $('#audioUpload');
const heroInput = $('#heroUpload');
const DB_NAME = 'moms-little-universe-db';
const DB_VERSION = 1;
const STORE = 'saved-site';
const DEFAULT_CAPTIONS = ['یه روز قشنگ با تو','خنده‌های از ته دل','آغوش امن من','یکی از هزاران خاطره','قشنگ‌ترین همراه','لحظه‌ای برای همیشه','دنیای دونفره‌مون','دوستت دارم مامان'];
const TILTS = ['-1.5deg','1deg','-0.7deg','1.7deg'];
let state = { memories: [], heroPhotos: [], audioBlob: null };
let editing = false;
let dragId = null;
let heroTargetIndex = null;
let saveTimer = null;

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function dbGet() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).get('siteState');
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}
async function dbSet(value) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(value, 'siteState');
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
function showToast(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove('show'), 3000);
}
function goTo(id) { document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }); }
$('#startBtn').addEventListener('click', () => goTo('choose'));
document.querySelectorAll('[data-go]').forEach(btn => btn.addEventListener('click', () => goTo(btn.dataset.go)));

function updatePhotoCount() {
  const fmt = new Intl.NumberFormat('fa-IR');
  photoCount.textContent = `${fmt.format(state.memories.length)} عکس ذخیره‌شده · ${fmt.format(Math.max(24, state.memories.length))} قاب`;
}
function makePlaceholder(index) {
  const card = document.createElement('article');
  card.className = 'memory-card empty-card';
  card.style.setProperty('--tilt', TILTS[index % TILTS.length]);
  card.innerHTML = `<button type="button" class="empty-photo-btn"><div class="memory-photo"><span>＋ افزودن عکس</span></div><div class="memory-caption">${DEFAULT_CAPTIONS[index % DEFAULT_CAPTIONS.length]}</div></button>`;
  card.querySelector('button').addEventListener('click', () => photoInput.click());
  return card;
}
function makeMemoryCard(memory, index) {
  const card = document.createElement('article');
  card.className = 'memory-card filled-card';
  card.draggable = editing;
  card.dataset.memoryId = memory.id;
  card.style.setProperty('--tilt', TILTS[index % TILTS.length]);
  const imageUrl = URL.createObjectURL(memory.blob);
  card.innerHTML = `<div class="memory-photo"><img alt="یکی از خاطرات قشنگ ما"></div>
    <div class="memory-caption" contenteditable="${editing}" spellcheck="false" title="برای ویرایش متن، در حالت مدیریت روی آن کلیک کن"></div>
    <div class="memory-card-tools" ${editing ? '' : 'hidden'}>
      <button type="button" class="move-up" title="انتقال به بالا">↑</button>
      <button type="button" class="move-down" title="انتقال به پایین">↓</button>
      <button type="button" class="delete-memory" title="حذف عکس">×</button>
    </div>`;
  card.querySelector('img').src = imageUrl;
  const caption = card.querySelector('.memory-caption');
  caption.textContent = memory.caption || 'یه خاطره قشنگ ♡';
  caption.addEventListener('input', () => {
    const item = state.memories.find(x => x.id === memory.id);
    if (item) item.caption = caption.textContent.trim();
    scheduleSave();
  });
  caption.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); caption.blur(); } });
  card.querySelector('.move-up').addEventListener('click', () => moveMemory(memory.id, -1));
  card.querySelector('.move-down').addEventListener('click', () => moveMemory(memory.id, 1));
  card.querySelector('.delete-memory').addEventListener('click', () => {
    if (!confirm('این عکس از آلبوم حذف بشه؟')) return;
    state.memories = state.memories.filter(x => x.id !== memory.id);
    renderGallery(); persist();
  });
  card.addEventListener('dragstart', e => { if (!editing) { e.preventDefault(); return; } dragId = memory.id; card.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; });
  card.addEventListener('dragend', () => { dragId = null; card.classList.remove('dragging'); document.querySelectorAll('.memory-card').forEach(x => x.classList.remove('drag-over')); });
  card.addEventListener('dragover', e => { if (editing && dragId && dragId !== memory.id) { e.preventDefault(); card.classList.add('drag-over'); } });
  card.addEventListener('dragleave', () => card.classList.remove('drag-over'));
  card.addEventListener('drop', e => {
    if (!editing || !dragId || dragId === memory.id) return;
    e.preventDefault();
    const from = state.memories.findIndex(x => x.id === dragId);
    const to = state.memories.findIndex(x => x.id === memory.id);
    const [moved] = state.memories.splice(from, 1);
    state.memories.splice(to, 0, moved);
    renderGallery(); persist();
  });
  return card;
}
function renderGallery() {
  memoryGrid.replaceChildren();
  state.memories.forEach((memory, i) => memoryGrid.appendChild(makeMemoryCard(memory, i)));
  const placeholders = Math.max(0, 24 - state.memories.length);
  for (let i = 0; i < placeholders; i++) memoryGrid.appendChild(makePlaceholder(state.memories.length + i));
  memoryGrid.classList.toggle('editing', editing);
  updatePhotoCount();
}
function moveMemory(id, direction) {
  const index = state.memories.findIndex(x => x.id === id);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= state.memories.length) return;
  [state.memories[index], state.memories[target]] = [state.memories[target], state.memories[index]];
  renderGallery(); persist();
}
function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(persist, 350);
}
async function persist() {
  try { await dbSet(state); }
  catch (error) { console.error(error); showToast('ذخیره‌سازی انجام نشد؛ فضای مرورگر ممکنه کافی نباشه.'); }
}

photoInput.addEventListener('change', async event => {
  const files = Array.from(event.target.files || []).filter(file => file.type.startsWith('image/'));
  if (!files.length) return;
  for (const file of files) state.memories.push({ id: crypto.randomUUID(), blob: file, caption: file.name.replace(/\.[^.]+$/, '').slice(0, 40) || 'یه خاطره قشنگ ♡' });
  renderGallery(); await persist();
  showToast(`${new Intl.NumberFormat('fa-IR').format(files.length)} عکس اضافه و ذخیره شد ♡`);
  photoInput.value = '';
});

$('#editModeBtn').addEventListener('click', () => {
  editing = !editing;
  $('#editModeBtn').textContent = editing ? '✓ پایان ویرایش' : '✎ مدیریت آلبوم';
  renderGallery();
  showToast(editing ? 'حالا متن‌ها رو ویرایش کن و عکس‌ها رو بکش و جابه‌جا کن ♡' : 'تغییرات ذخیره شدن ♡');
});

function renderHero() {
  const slots = document.querySelectorAll('.hero-photo');
  slots.forEach((slot, index) => {
    const old = slot.querySelector('.photo-placeholder');
    const blob = state.heroPhotos[index];
    if (blob) {
      const img = document.createElement('img');
      img.src = URL.createObjectURL(blob);
      img.alt = 'عکس خاطره‌انگیز بالای صفحه';
      img.className = 'hero-image';
      old.replaceWith(img);
    } else if (!old) {
      const placeholder = document.createElement('div');
      placeholder.className = `photo-placeholder ${index === 0 ? 'peach' : 'lilac'}`;
      placeholder.innerHTML = `<span>${index === 0 ? 'عکس قشنگمون' : 'یه خاطره شیرین'}</span>`;
      slot.insertBefore(placeholder, slot.querySelector('small'));
    }
  });
  const extras = $('#heroExtraPhotos');
  extras.replaceChildren();
  state.heroPhotos.slice(2).forEach((blob, i) => {
    const wrap = document.createElement('div');
    wrap.className = 'hero-extra-polaroid';
    const img = document.createElement('img');
    img.src = URL.createObjectURL(blob); img.alt = 'عکس اضافه‌شده به بالای صفحه';
    wrap.append(img);
    extras.append(wrap);
  });
}
heroInput.addEventListener('change', async event => {
  const files = Array.from(event.target.files || []).filter(file => file.type.startsWith('image/'));
  if (!files.length) return;
  if (heroTargetIndex !== null) {
    state.heroPhotos[heroTargetIndex] = files[0];
    files.slice(1).forEach(file => state.heroPhotos.push(file));
  } else {
    files.forEach((file, i) => {
      if (i < 2) state.heroPhotos[i] = file;
      else state.heroPhotos.push(file);
    });
  }
  heroTargetIndex = null;
  renderHero(); await persist();
  showToast('عکس‌های بالای صفحه ذخیره شدن ♡');
  heroInput.value = '';
});
document.querySelectorAll('.hero-photo').forEach(slot => slot.addEventListener('click', () => {
  if (!editing) return;
  heroTargetIndex = Number(slot.dataset.heroIndex);
  heroInput.click();
}));

$('#musicToggle').addEventListener('click', async () => {
  if (!state.audioBlob) { audioInput.click(); return; }
  if (audio.paused) {
    try { await audio.play(); $('#musicToggle').innerHTML = 'Ⅱ <span>Pause</span>'; }
    catch { showToast('برای پخش موسیقی دوباره دکمه رو بزن ♡'); }
  } else { audio.pause(); $('#musicToggle').innerHTML = '♫ <span>Music</span>'; }
});
audioInput.addEventListener('change', async event => {
  const file = event.target.files?.[0];
  if (!file) return;
  state.audioBlob = file;
  setAudioSource(file);
  await persist();
  audio.play().then(() => $('#musicToggle').innerHTML = 'Ⅱ <span>Pause</span>').catch(() => showToast('موسیقی ذخیره شد؛ برای پخش دوباره دکمه رو بزن ♡'));
  showToast('موسیقی انتخاب‌شده ذخیره شد ♡');
  audioInput.value = '';
});
function setAudioSource(blob) {
  if (audio.dataset.objectUrl) URL.revokeObjectURL(audio.dataset.objectUrl);
  const url = URL.createObjectURL(blob);
  audio.dataset.objectUrl = url;
  audio.src = url;
  $('#musicToggle').innerHTML = '♫ <span>Music</span>';
}

$('#wishBtn').addEventListener('click', revealWish);
$('#giftBox').addEventListener('click', revealWish);
$('#giftBox').addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); revealWish(); } });
function revealWish() { $('#wishMessage').hidden = false; $('#wishBtn').hidden = true; $('#giftBox').textContent = '💝'; }

function blobToDataURL(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
async function exportSiteData() {
  const exportState = {
    version: 1,
    memories: await Promise.all(state.memories.map(async item => ({ caption: item.caption, data: await blobToDataURL(item.blob) }))),
    heroPhotos: await Promise.all(state.heroPhotos.map(blobToDataURL)),
    audio: state.audioBlob ? await blobToDataURL(state.audioBlob) : null
  };
  const blob = new Blob([JSON.stringify(exportState)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = 'site-data.json'; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  showToast('فایل site-data.json آماده شد؛ اون رو کنار index.html بذار ♡');
}
$('#exportBtn').addEventListener('click', async () => {
  const btn = $('#exportBtn');
  btn.disabled = true; btn.textContent = 'در حال آماده‌سازی…';
  try { await persist(); await exportSiteData(); }
  catch (error) { console.error(error); showToast('خروجی گرفتن ناموفق بود؛ ممکنه حجم عکس‌ها زیاد باشه.'); }
  finally { btn.disabled = false; btn.textContent = '↓ ذخیره نسخه سایت'; }
});

function dataURLToBlob(dataUrl) {
  const [meta, data] = dataUrl.split(',');
  const mime = meta.match(/:(.*?);/)?.[1] || 'application/octet-stream';
  const binary = atob(data); const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}
async function loadPublishedData() {
  try {
    const response = await fetch('./site-data.json', { cache: 'no-store' });
    if (!response.ok) return null;
    const data = await response.json();
    return {
      memories: (data.memories || []).map(x => ({ id: crypto.randomUUID(), caption: x.caption || '', blob: dataURLToBlob(x.data) })),
      heroPhotos: (data.heroPhotos || []).map(dataURLToBlob),
      audioBlob: data.audio ? dataURLToBlob(data.audio) : null
    };
  } catch { return null; }
}
async function init() {
  try {
    const saved = await dbGet();
    if (saved) state = saved;
    else {
      const published = await loadPublishedData();
      if (published) { state = published; await persist(); }
    }
  } catch (error) { console.error(error); showToast('ذخیره‌سازی این مرورگر در دسترس نیست.'); }
  renderGallery(); renderHero();
  if (state.audioBlob) setAudioSource(state.audioBlob);
}
init();
