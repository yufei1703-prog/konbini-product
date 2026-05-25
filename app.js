const course = window.KONBINI_COURSE;

const els = {
  title: document.getElementById('pageTitle'),
  tag: document.getElementById('sceneTag'),
  now: document.getElementById('pageNow'),
  total: document.getElementById('pageTotal'),
  summary: document.getElementById('pageSummary'),
  hotspots: document.getElementById('hotspots'),
  prev: document.getElementById('prevBtn'),
  next: document.getElementById('nextBtn'),
  readPage: document.getElementById('readPageBtn'),
  explain: document.getElementById('explainSheet'),
  explainJp: document.getElementById('explainJp'),
  explainCn: document.getElementById('explainCn'),
  explainUsage: document.getElementById('explainUsage'),
  explainReply: document.getElementById('explainReply'),
  readCurrent: document.getElementById('readCurrent'),
  favoriteCurrent: document.getElementById('favoriteCurrent'),
  menu: document.getElementById('menuSheet'),
  menuList: document.getElementById('menuList'),
  lesson: document.getElementById('lessonSheet'),
  lessonText: document.getElementById('lessonText'),
  audioStatus: document.getElementById('audioStatus')
};

const colors = { pink: '#e85f8b', blue: '#3279b9', green: '#3c9564', orange: '#d87928', purple: '#7d68c9' };
const AUDIO_VERSION = 'audio6';
let state = JSON.parse(localStorage.getItem('konbini_state') || '{}');
let pageIndex = Number.isInteger(state.pageIndex) ? state.pageIndex : 0;
let favorites = Array.isArray(state.favorites) ? state.favorites : [];
let currentItem = null;
let currentAudioSrc = '';
let currentSoundButton = null;
let pressTimer = null;
let audioPlayer = document.getElementById('audioPlayer');
let sequenceToken = 0;
const audioCache = new Map();
let audioReadyCount = 0;

els.total.textContent = course.pages.length;

function save() {
  localStorage.setItem('konbini_state', JSON.stringify({ pageIndex, favorites, ts: Date.now() }));
}

function audioPath(pageIdx, itemIdx) {
  const base = `audio/p${pageIdx + 1}-${itemIdx + 1}`;
  return audioSources(base);
}

function audioSources(base) {
  const embeddedAudio = window.KONBINI_AUDIO && window.KONBINI_AUDIO[base];
  if (embeddedAudio) return [embeddedAudio];
  return [`${base}.mp3?v=${AUDIO_VERSION}`];
}

function allPrimaryAudioSources() {
  const files = [];
  course.pages[pageIndex].items.forEach((_, itemIdx) => files.push(`audio/p${pageIndex + 1}-${itemIdx + 1}.mp3?v=${AUDIO_VERSION}`));
  course.pages.forEach((page, pageIdx) => {
    page.items.forEach((_, itemIdx) => files.push(`audio/p${pageIdx + 1}-${itemIdx + 1}.mp3?v=${AUDIO_VERSION}`));
  });
  course.pages.forEach((_, pageIdx) => files.push(`audio/lesson-${pageIdx + 1}.mp3?v=${AUDIO_VERSION}`));
  return [...new Set(files)];
}

function updateAudioStatus(text, ready = false) {
  if (!els.audioStatus) return;
  els.audioStatus.textContent = text;
  els.audioStatus.classList.toggle('ready', ready);
}

async function cacheAudio(src) {
  if (audioCache.has(src)) return audioCache.get(src);
  const response = await fetch(src, { cache: 'force-cache' });
  if (!response.ok) throw new Error(`Audio failed: ${src}`);
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  audioCache.set(src, url);
  return url;
}

function preloadAudio() {
  const sources = allPrimaryAudioSources();
  updateAudioStatus(`音频准备中 0/${sources.length}`);
  let cursor = 0;

  const runNext = () => {
    const src = sources[cursor];
    cursor += 1;
    if (!src) return;

    cacheAudio(src)
      .then(() => {
        audioReadyCount += 1;
        if (audioReadyCount >= sources.length) updateAudioStatus('音频已就绪，点击即播', true);
        else updateAudioStatus(`音频准备中 ${audioReadyCount}/${sources.length}`);
      })
      .catch(() => updateAudioStatus('音频可播放，网络较慢时请稍等'))
      .finally(runNext);
  };

  for (let i = 0; i < Math.min(4, sources.length); i += 1) runNext();
}

function cleanSpeechText(text) {
  return text.replace(/店員：|あなた：/g, '').replace(/[（）]/g, '、');
}

function stopAudio() {
  if (audioPlayer) {
    audioPlayer.pause();
    try {
      audioPlayer.currentTime = 0;
    } catch (error) {}
  }
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}

function setSoundState(button, label, isPlaying = false) {
  if (!button) return;
  button.textContent = label;
  button.classList.toggle('is-playing', isPlaying);
}

function playAudioFile(src, fallbackText, lang = 'ja-JP', soundButton = null, bumpSequence = true) {
  if (bumpSequence) sequenceToken += 1;
  const token = sequenceToken;
  const sources = Array.isArray(src) ? src : [src];
  if (currentSoundButton && currentSoundButton !== soundButton) setSoundState(currentSoundButton, '▶');
  currentSoundButton = soundButton;
  setSoundState(soundButton, '…', true);
  stopAudio();

  return new Promise((resolve) => {
    if (!audioPlayer) {
      speak(fallbackText, lang);
      setSoundState(soundButton, '!');
      resolve();
      return;
    }

    const trySource = (index) => {
      if (index >= sources.length) {
        speak(fallbackText, lang);
        setSoundState(soundButton, '!');
        resolve();
        return;
      }

      audioPlayer.src = audioCache.get(sources[index]) || sources[index];
      audioPlayer.load();
      audioPlayer.onplaying = () => setSoundState(soundButton, '■', true);
      audioPlayer.onended = () => {
        if (sequenceToken === token) setSoundState(soundButton, '▶');
        resolve();
      };
      audioPlayer.onerror = () => trySource(index + 1);

      const playback = audioPlayer.play();
      if (playback) playback.catch(() => trySource(index + 1));
    };

    trySource(0);
  });
}

function playItemAudio(pageIdx, itemIdx, text, soundButton) {
  return playAudioFile(audioPath(pageIdx, itemIdx), text, 'ja-JP', soundButton);
}

async function playPageAudio() {
  sequenceToken += 1;
  const token = sequenceToken;
  const page = course.pages[pageIndex];

  for (let idx = 0; idx < page.items.length; idx += 1) {
    if (sequenceToken !== token) return;
    await playAudioFile(audioPath(pageIndex, idx), page.items[idx].jp, 'ja-JP', null, false);
    await new Promise((resolve) => setTimeout(resolve, 220));
  }
}

function speak(text, lang = 'ja-JP') {
  if (audioPlayer) audioPlayer.pause();
  if (!('speechSynthesis' in window)) {
    alert('音频播放失败，请检查浏览器是否允许声音播放。');
    return;
  }
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(cleanSpeechText(text));
  utterance.lang = lang;
  utterance.rate = lang === 'ja-JP' ? 0.86 : 0.95;
  utterance.pitch = 1.02;
  speechSynthesis.speak(utterance);
}

function render() {
  const page = course.pages[pageIndex];
  els.title.textContent = page.title;
  els.tag.textContent = page.tag;
  els.now.textContent = pageIndex + 1;
  els.summary.textContent = page.summary;
  els.lessonText.textContent = page.lesson || course.lesson;
  els.prev.disabled = pageIndex === 0;
  els.next.textContent = pageIndex === course.pages.length - 1 ? '完成' : '下一页';
  els.hotspots.innerHTML = '';

  page.items.forEach((item, idx) => {
    const div = document.createElement('button');
    div.className = 'hotspot';
    div.style.setProperty('--x', `${item.x}%`);
    div.style.setProperty('--y', `${item.y}%`);
    div.style.setProperty('--w', `${item.w}%`);
    div.style.setProperty('--c', colors[item.tone] || colors.pink);
    div.innerHTML = `<div><div class="jp">${item.jp}</div><div class="cn">${item.cn}</div></div><div class="sound">▶</div>`;
    const sound = div.querySelector('.sound');
    div.addEventListener('click', () => playItemAudio(pageIndex, idx, item.jp, sound));
    div.addEventListener('touchstart', () => startPress(item, audioPath(pageIndex, idx)), { passive: true });
    div.addEventListener('touchend', cancelPress);
    div.addEventListener('touchcancel', cancelPress);
    div.addEventListener('mousedown', () => startPress(item, audioPath(pageIndex, idx)));
    div.addEventListener('mouseup', cancelPress);
    div.addEventListener('mouseleave', cancelPress);
    div.addEventListener('contextmenu', (event) => event.preventDefault());
    els.hotspots.appendChild(div);
  });

  save();
}

function startPress(item, src) {
  currentItem = item;
  currentAudioSrc = src;
  clearTimeout(pressTimer);
  pressTimer = setTimeout(() => showExplain(item, src), 520);
}

function cancelPress() {
  clearTimeout(pressTimer);
}

function showExplain(item, src) {
  currentItem = item;
  currentAudioSrc = src;
  els.explainJp.textContent = item.jp;
  els.explainCn.textContent = item.cn;
  els.explainUsage.textContent = item.usage;
  els.explainReply.textContent = item.reply;
  els.favoriteCurrent.textContent = favorites.includes(item.jp) ? '已收藏' : '收藏';
  els.explain.classList.remove('hidden');
}

function go(delta) {
  const next = Math.max(0, Math.min(course.pages.length - 1, pageIndex + delta));
  if (delta > 0 && pageIndex === course.pages.length - 1) {
    document.getElementById('progressBtn').click();
    return;
  }
  sequenceToken += 1;
  stopAudio();
  pageIndex = next;
  render();
}

function renderMenu() {
  els.menuList.innerHTML = '';
  course.pages.forEach((page, index) => {
    const b = document.createElement('button');
    b.className = 'menu-item';
    b.innerHTML = `<span>${index + 1}. ${page.title}</span><small>可学习</small>`;
    b.onclick = () => {
      pageIndex = index;
      els.menu.classList.add('hidden');
      render();
    };
    els.menuList.appendChild(b);
  });
}

els.prev.onclick = () => go(-1);
els.next.onclick = () => go(1);
els.readPage.onclick = playPageAudio;
els.readCurrent.onclick = () => currentItem && playAudioFile(currentAudioSrc, currentItem.jp);
els.favoriteCurrent.onclick = () => {
  if (!currentItem) return;
  favorites = favorites.includes(currentItem.jp)
    ? favorites.filter((item) => item !== currentItem.jp)
    : [...favorites, currentItem.jp];
  els.favoriteCurrent.textContent = favorites.includes(currentItem.jp) ? '已收藏' : '收藏';
  save();
};
document.getElementById('closeExplain').onclick = () => els.explain.classList.add('hidden');
document.getElementById('menuBtn').onclick = () => {
  renderMenu();
  els.menu.classList.remove('hidden');
};
document.getElementById('closeMenu').onclick = () => els.menu.classList.add('hidden');
document.getElementById('lessonBtn').onclick = () => {
  els.lessonText.textContent = course.pages[pageIndex].lesson || course.lesson;
  els.lesson.classList.remove('hidden');
};
document.getElementById('closeLesson').onclick = () => els.lesson.classList.add('hidden');
document.getElementById('readLesson').onclick = () => {
  const base = `audio/lesson-${pageIndex + 1}`;
  playAudioFile(audioSources(base), els.lessonText.textContent, 'zh-CN');
};
document.getElementById('readScenario').onclick = playPageAudio;
document.getElementById('helpBtn').onclick = () => alert('点句子听发音，长按句子看解释。退出后再次打开，会自动回到上次学习页。');
document.getElementById('progressBtn').onclick = () => alert(`当前进度：第 ${pageIndex + 1} / ${course.pages.length} 页｜收藏 ${favorites.length} 句｜公开免费`);
window.addEventListener('beforeunload', save);

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register(`sw.js?v=${AUDIO_VERSION}`).catch(() => {});
}

render();
preloadAudio();
