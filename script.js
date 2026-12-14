// ==========================================
// 1. 資料庫與全局狀態變數
// ==========================================
let artistPools = {};        // 各分類的代表歌手池（由 songs.js 載入）
let currentCategory = 'all'; // 目前選中的分類

let selectedDevice = 'single'; // 'single' | 'mobile'
let selectedMode = 'mixed';    // 'song' | 'lyrics' | 'mixed'
let selectedRule = 'endless';  // 'endless' | 'race' | 'party'
let isDatabaseLoaded = false;

let activeQuizList = [];
let currentIndex = 0;
let isPlaying = false;
let loadVersion = 0; // 防連點錯亂鎖
let lastFetchError = ''; // 記錄抓歌失敗原因，方便手機除錯
let preferredFetchMethod = null; // 記憶最快成功的抓歌線路：'direct' | 'proxy' | 'jsonp'

// 記錄本局已經抽過的歌手與歌曲（防重複專用）
let usedArtists = new Set();
let usedSongKeys = new Set();

const TIME_LIMIT = 15;
let timeLeft = TIME_LIMIT;
let timerInterval = null;

// 挑戰規則狀態
let targetScore = 10;
let partySecondsLeft = 300;
let partyTimerInterval = null;
let isMatchEnded = false;
let currentLbFilter = 'ALL';
const STORAGE_KEY = 'vinylParty_hallOfFame_v1';

// 動態隊伍資料與復古色票
const TEAM_COLORS = ['#E05A47', '#E6B333', '#4A7C59', '#3D6B99', '#D97B48', '#8C5E8A'];
let nextTeamId = 4;
let teams = [
  { id: 1, name: '紅磚隊', score: 0, color: TEAM_COLORS[0] },
  { id: 2, name: '芥末隊', score: 0, color: TEAM_COLORS[1] },
  { id: 3, name: '森林隊', score: 0, color: TEAM_COLORS[2] }
];

// PeerJS 手機連線狀態
let hostPeer = null;
let connectedPhones = [];
let currentRoomCode = '';
let currentBuzzerData = null;

// ==========================================
// 2. 抓出畫面上的所有元素
// ==========================================
const lobbyScreen = document.getElementById('lobbyScreen');
const setupScreen = document.getElementById('setupScreen');
const gameScreen = document.getElementById('gameScreen');

const roomBadge = document.getElementById('roomBadge');
const startGameBtn = document.getElementById('startGameBtn');
const backToLobbyFromSetupBtn = document.getElementById('backToLobbyFromSetupBtn');
const changeCategoryBtn = document.getElementById('changeCategoryBtn');
const backToLobbyBtn = document.getElementById('backToLobbyBtn');
const deviceBtns = document.querySelectorAll('#deviceOptions .option-btn');
const modeBtns = document.querySelectorAll('#modeOptions .option-btn');
const ruleBtns = document.querySelectorAll('#ruleOptions .option-btn');
const raceSetting = document.getElementById('raceSetting');
const partySetting = document.getElementById('partySetting');
const targetScoreInput = document.getElementById('targetScoreInput');
const partyMinutesInput = document.getElementById('partyMinutesInput');
const setupCategoryBtns = document.querySelectorAll('#setupCategoryGrid .category-card-btn');
const artistInput = document.getElementById('artistInput');
const artistSearchBtn = document.getElementById('artistSearchBtn');
const yearInput = document.getElementById('yearInput');
const yearSearchBtn = document.getElementById('yearSearchBtn');
const yearCategorySelect = document.getElementById('yearCategorySelect');
const yearArtistInput = document.getElementById('yearArtistInput');

const matchStatusBadge = document.getElementById('matchStatusBadge');
const finishMatchBtn = document.getElementById('finishMatchBtn');

const teamListEl = document.getElementById('teamList');
const addTeamBtn = document.getElementById('addTeamBtn');

const vinyl = document.getElementById('vinyl');
const tonearm = document.getElementById('tonearm');
const albumCover = document.getElementById('albumCover');
const playBtn = document.getElementById('playBtn');
const revealBtn = document.getElementById('revealBtn');
const nextBtn = document.getElementById('nextBtn');
const questionTag = document.getElementById('questionTag');
const lyricPrev = document.getElementById('lyricPrev');
const answerBox = document.getElementById('answerBox');
const songInfo = document.getElementById('songInfo');
const audioPlayer = document.getElementById('audioPlayer');
const timerText = document.getElementById('timerText');
const timerFill = document.getElementById('timerFill');
const shuffleBtn = document.getElementById('shuffleBtn');
const poolExpandBtn = document.getElementById('poolExpandBtn');

const danmakuLayer = document.getElementById('danmakuLayer');
const buzzerOverlay = document.getElementById('buzzerOverlay');
const buzzerAvatar = document.getElementById('buzzerAvatar');
const buzzerTeam = document.getElementById('buzzerTeam');
const buzzerName = document.getElementById('buzzerName');
const correctBuzzerBtn = document.getElementById('correctBuzzerBtn');
const closeBuzzerBtn = document.getElementById('closeBuzzerBtn');

const victoryOverlay = document.getElementById('victoryOverlay');
const victoryTitle = document.getElementById('victoryTitle');
const victorySubtitle = document.getElementById('victorySubtitle');
const victoryRanks = document.getElementById('victoryRanks');
const playAgainBtn = document.getElementById('playAgainBtn');
const viewBoardAfterWinBtn = document.getElementById('viewBoardAfterWinBtn');

const leaderboardOverlay = document.getElementById('leaderboardOverlay');
const openLeaderboardLobbyBtn = document.getElementById('openLeaderboardLobbyBtn');
const closeLeaderboardBtn = document.getElementById('closeLeaderboardBtn');
const lbCategoryTabs = document.querySelectorAll('#lbCategoryTabs .lb-tab');
const leaderboardList = document.getElementById('leaderboardList');
const clearRecordsBtn = document.getElementById('clearRecordsBtn');

const qrOverlay = document.getElementById('qrOverlay');
const qrImage = document.getElementById('qrImage');
const qrRoomCode = document.getElementById('qrRoomCode');
const closeQrBtn = document.getElementById('closeQrBtn');

const helpBtn = document.getElementById('helpBtn');
const helpOverlay = document.getElementById('helpOverlay');
const closeHelpBtn = document.getElementById('closeHelpBtn');

// ==========================================
// 3. 三段式畫面切換與大廳設定控制
// ==========================================
function ensureDatabaseLoaded() {
  if (isDatabaseLoaded) return true;
  if (typeof SONG_DATABASE === 'undefined') {
    alert('⚠️ 找不到曲庫檔案！請確認資料夾裡有 songs.js 喔。');
    return false;
  }
  artistPools = SONG_DATABASE.artistPools || {};
  isDatabaseLoaded = true;
  return true;
}

function enterGameScreen() {
  lobbyScreen.classList.add('d-none');
  setupScreen.classList.add('d-none');
  gameScreen.classList.remove('d-none');

  if (selectedDevice === 'mobile') {
    roomBadge.classList.remove('d-none');
    startHostRoom();
  } else {
    roomBadge.classList.add('d-none');
  }

  startMatchRule();
  currentIndex = 0;
  loadQuestion(currentIndex);
}

deviceBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    deviceBtns.forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    selectedDevice = btn.dataset.value;
  });
});

modeBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    modeBtns.forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    selectedMode = btn.dataset.value;
  });
});

ruleBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    ruleBtns.forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    selectedRule = btn.dataset.value;

    raceSetting.classList.toggle('d-none', selectedRule !== 'race');
    partySetting.classList.toggle('d-none', selectedRule !== 'party');
  });
});

startGameBtn.addEventListener('click', () => {
  if (!ensureDatabaseLoaded()) return;
  lobbyScreen.classList.add('d-none');
  setupScreen.classList.remove('d-none');
});

backToLobbyFromSetupBtn.addEventListener('click', () => {
  setupScreen.classList.add('d-none');
  lobbyScreen.classList.remove('d-none');
});

changeCategoryBtn.addEventListener('click', () => {
  stopMusic();
  gameScreen.classList.add('d-none');
  setupScreen.classList.remove('d-none');
});

backToLobbyBtn.addEventListener('click', () => {
  stopMusic();
  clearInterval(partyTimerInterval);
  gameScreen.classList.add('d-none');
  lobbyScreen.classList.remove('d-none');
});

// ==========================================
// 4. 雲端抓取音樂（記憶最快線路加速版）與隨機歌詞（LRCLIB）
// ==========================================
async function tryDirectFetch(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  const res = await fetch(url, { signal: controller.signal });
  clearTimeout(timer);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return await res.json();
}

async function tryProxyFetch(url) {
  const proxyUrl = `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  const res = await fetch(proxyUrl, { signal: controller.signal });
  clearTimeout(timer);
  if (!res.ok) throw new Error('Proxy HTTP ' + res.status);
  return await res.json();
}

function tryJsonpFetch(url) {
  return new Promise((resolve, reject) => {
    const callbackName = 'itunesCB_' + Date.now() + '_' + Math.floor(Math.random() * 10000);
    const script = document.createElement('script');
    const timeout = setTimeout(() => {
      delete window[callbackName];
      script.remove();
      reject(new Error('JSONP 逾時'));
    }, 4500);

    window[callbackName] = (data) => {
      clearTimeout(timeout);
      delete window[callbackName];
      script.remove();
      resolve(data);
    };

    script.onerror = () => {
      clearTimeout(timeout);
      delete window[callbackName];
      script.remove();
      reject(new Error('JSONP 遭攔截'));
    };

    script.src = `${url}&callback=${callbackName}`;
    document.body.appendChild(script);
  });
}

async function fetchiTunesData(url) {
  lastFetchError = '';
  const methods = [
    { name: 'direct', fn: tryDirectFetch },
    { name: 'proxy', fn: tryProxyFetch },
    { name: 'jsonp', fn: tryJsonpFetch }
  ];

  // 若已記憶最快成功線路，直接排第一順位優先嘗試
  if (preferredFetchMethod) {
    methods.sort((a, b) => (a.name === preferredFetchMethod ? -1 : b.name === preferredFetchMethod ? 1 : 0));
  }

  for (const m of methods) {
    try {
      const data = await m.fn(url);
      if (data) {
        preferredFetchMethod = m.name;
        return data;
      }
    } catch (err) {
      lastFetchError += `${m.name}: ${err.message} | `;
    }
  }
  return null;
}

async function fetchFromiTunes(keyword) {
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(keyword)}&media=music&entity=song&country=TW&limit=1`;
  const data = await fetchiTunesData(url);
  return (!data || !data.results || data.results.length === 0) ? null : data.results[0];
}

async function fetchArtistSongs(artistName, limit = 15) {
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(artistName)}&media=music&entity=song&country=TW&limit=${limit}`;
  const data = await fetchiTunesData(url);
  if (!data || !data.results || data.results.length === 0) return [];

  const seenTitles = new Set();
  return data.results.filter(song => {
    if (!song.previewUrl) return false;
    const cleanKey = getNormalizedSongKey(song.artistName, song.trackName);
    if (seenTitles.has(cleanKey)) return false;
    seenTitles.add(cleanKey);
    return true;
  });
}

async function fetchRandomLyrics(trackName, artistName) {
  try {
    const query = `${trackName} ${artistName}`;
    const url = `https://lrclib.net/api/search?q=${encodeURIComponent(query)}`;
    const res = await fetch(url);
    const data = await res.json();

    const match = data.find(item => item.plainLyrics);
    if (!match) return null;

    const lines = match.plainLyrics
      .split('\n')
      .map(line => line.trim())
      .filter(line => {
        if (line.length < 4) return false;
        if (/作詞|作曲|編曲|製作|演唱|：|:|\[/.test(line)) return false;
        return true;
      });

    if (lines.length < 4) return null;

    const randomIdx = Math.floor(Math.random() * (lines.length - 1));
    return {
      prev: `「${lines[randomIdx]}，`,
      target: `${lines[randomIdx + 1]}」`
    };
  } catch (err) {
    return null;
  }
}

// ==========================================
// 5. 防重複歌手池撈歌、歌手搜尋與洗牌
// ==========================================
function shuffleArray(list) {
  const newList = [...list];
  for (let i = newList.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newList[i], newList[j]] = [newList[j], newList[i]];
  }
  return newList;
}

// 嚴格標準化歌名（去掉括號、Live、空白與大小寫，防止同首歌不同版本重複）
function getNormalizedSongKey(artistName, trackName) {
  const cleanArtist = (artistName || '').toLowerCase().replace(/\s+/g, '');
  const cleanTitle = (trackName || '')
    .toLowerCase()
    .replace(/[\(\[\（【].*?[\)\]）】]/g, '')
    .replace(/-.*$/g, '')
    .replace(/\s+/g, '');
  return `${cleanArtist}_${cleanTitle}`;
}

async function fetchSongsFromPool(category, artistCount = 4, songsPerArtist = 4, isExpand = false) {
  let pool = [];
  if (category === 'all') {
    pool = Object.values(artistPools).flat();
  } else {
    pool = artistPools[category] || [];
  }

  if (pool.length === 0) return { songs: [], pickedArtists: [] };

  // 開新局時清空已抽記憶；加歌時保留記憶
  if (!isExpand) {
    usedArtists.clear();
    usedSongKeys.clear();
  }

  // 優先挑選還沒抽過的歌手，全都抽過一輪才重置
  let availableArtists = pool.filter(a => !usedArtists.has(a));
  if (availableArtists.length < artistCount) {
    usedArtists.clear();
    availableArtists = [...pool];
  }

  const pickedArtists = shuffleArray(availableArtists).slice(0, artistCount);
  pickedArtists.forEach(a => usedArtists.add(a));

  const allSongs = [];

  for (const artist of pickedArtists) {
    const fetched = await fetchArtistSongs(artist, 15);
    const shuffled = shuffleArray(fetched);
    let addedCount = 0;

    for (const song of shuffled) {
      if (addedCount >= songsPerArtist) break;
      const key = getNormalizedSongKey(song.artistName, song.trackName);
      if (!usedSongKeys.has(key)) {
        usedSongKeys.add(key);
        allSongs.push(song);
        addedCount++;
      }
    }
    // 縮短間隔至 0.2 秒，兼顧速度與防限流
    await new Promise(r => setTimeout(r, 200));
  }

  const isForeign = ['動漫神曲', 'K-POP', '西洋金曲'].includes(category);
  const label = category === 'all' ? '全部隨機' : category;

  const songs = allSongs.map(song => ({
    category: label,
    keyword: `${song.artistName} ${song.trackName}`,
    type: isForeign ? 'song' : 'random',
    prefetchedSong: song
  }));

  return { songs, pickedArtists };
}

setupCategoryBtns.forEach(btn => {
  btn.addEventListener('click', async () => {
    currentCategory = btn.dataset.category;

    const titleEl = btn.querySelector('.opt-title');
    const originalTitle = titleEl.textContent;
    titleEl.textContent = '⏳ 撈歌中...';
    setupCategoryBtns.forEach(b => b.disabled = true);

    const { songs } = await fetchSongsFromPool(currentCategory, 4, 4, false);

    titleEl.textContent = originalTitle;
    setupCategoryBtns.forEach(b => b.disabled = false);

    if (songs.length === 0) {
      alert(`暫時沒有抓到歌曲！\n除錯訊息：${lastFetchError || '無回傳資料'}`);
      return;
    }

    activeQuizList = shuffleArray(songs);
    enterGameScreen();
  });
});

async function handleArtistSearch() {
  const artistName = artistInput.value.trim();
  if (!artistName) {
    alert('請先輸入想挑戰的歌手名字喔！');
    return;
  }

  const originalText = artistSearchBtn.textContent;
  artistSearchBtn.textContent = '⏳ 搜尋中...';
  artistSearchBtn.disabled = true;

  const songs = await fetchArtistSongs(artistName, 20);

  artistSearchBtn.textContent = originalText;
  artistSearchBtn.disabled = false;

  if (songs.length === 0) {
    alert(`找不到「${artistName}」的試聽歌曲！\n除錯訊息：${lastFetchError || '無符合結果'}`);
    return;
  }

  currentCategory = 'custom';
  const customList = songs.map(song => ({
    category: `專屬：${artistName}`,
    keyword: `${song.artistName} ${song.trackName}`,
    type: 'random',
    prefetchedSong: song
  }));

  activeQuizList = shuffleArray(customList);
  enterGameScreen();
}

artistSearchBtn.addEventListener('click', handleArtistSearch);
artistInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') handleArtistSearch();
});

shuffleBtn.addEventListener('click', () => {
  activeQuizList = shuffleArray(activeQuizList);
  currentIndex = 0;
  loadQuestion(currentIndex);

  const originalText = shuffleBtn.textContent;
  shuffleBtn.textContent = '✨ 已洗牌！';
  setTimeout(() => { shuffleBtn.textContent = originalText; }, 1000);
});

poolExpandBtn.addEventListener('click', async () => {
  if (currentCategory === 'custom') {
    alert('目前是專屬歌手或年份模式，若要使用歌手池加歌，請先點「換曲庫」選擇主題分類喔！');
    return;
  }

  const originalText = poolExpandBtn.textContent;
  poolExpandBtn.textContent = '⏳ 正在補新歌...';
  poolExpandBtn.disabled = true;

  const { songs } = await fetchSongsFromPool(currentCategory, 4, 4, true);
  poolExpandBtn.disabled = false;

  if (songs.length === 0) {
    poolExpandBtn.textContent = originalText;
    alert(`這次沒有補到新歌！\n除錯訊息：${lastFetchError || '抽到的歌都已在清單中'}`);
    return;
  }

  activeQuizList = shuffleArray([...activeQuizList, ...songs]);
  currentIndex = 0;
  loadQuestion(currentIndex);

  poolExpandBtn.textContent = `✨ 已擴充 +${songs.length} 首！`;
  setTimeout(() => { poolExpandBtn.textContent = originalText; }, 2000);
});

// ==========================================
// 6. 動態計分板管理（改名、增減隊伍、同步手機）
// ==========================================
function renderScoreboard() {
  teamListEl.innerHTML = '';

  teams.forEach(team => {
    const card = document.createElement('div');
    card.className = 'team-card';

    const removeBtnHtml = teams.length > 1
      ? `<button class="btn-remove-team" onclick="removeTeam(${team.id})" title="刪除此隊伍">×</button>`
      : '';

    card.innerHTML = `
      ${removeBtnHtml}
      <div class="team-info">
        <span class="team-dot" style="background-color: ${team.color};"></span>
        <input type="text" class="team-name-input" value="${team.name}"
               onchange="updateTeamName(${team.id}, this.value)" title="點擊修改隊伍名稱">
      </div>
      <div class="score-controls">
        <button class="score-btn btn-minus" onclick="updateScore(${team.id}, -1)">−</button>
        <span class="team-score" id="score-${team.id}">${team.score}</span>
        <button class="score-btn btn-plus" onclick="updateScore(${team.id}, 1)">+</button>
      </div>
    `;
    teamListEl.appendChild(card);
  });

  broadcastTeamsToPhones();
}

function updateScore(id, delta) {
  const team = teams.find(t => t.id === id);
  if (!team) return;
  team.score = Math.max(0, team.score + delta);
  const el = document.getElementById(`score-${id}`);
  if (el) el.textContent = team.score;

  broadcastTeamsToPhones();
  checkRaceVictory();
}

function updateTeamName(id, newName) {
  const team = teams.find(t => t.id === id);
  if (!team) return;
  team.name = newName.trim() || `第 ${id} 隊`;
  renderScoreboard();
}

function removeTeam(id) {
  if (teams.length <= 1) return;
  teams = teams.filter(t => t.id !== id);
  renderScoreboard();
}

addTeamBtn.addEventListener('click', () => {
  if (teams.length >= 8) {
    alert('最多支援 8 個隊伍喔！');
    return;
  }
  const color = TEAM_COLORS[(nextTeamId - 1) % TEAM_COLORS.length];
  teams.push({
    id: nextTeamId,
    name: `第 ${nextTeamId} 隊`,
    score: 0,
    color: color
  });
  nextTeamId++;
  renderScoreboard();
});

// ==========================================
// 7. 計時器與題目播放控制（防劇透加強版）
// ==========================================
function updateTimerUI() {
  const percent = (timeLeft / TIME_LIMIT) * 100;
  timerFill.style.width = `${percent}%`;
  timerText.textContent = timeLeft <= 0 ? '⏰ 時間到！' : `${Math.ceil(timeLeft)}s`;

  if (timeLeft <= 5) {
    timerFill.classList.add('warning');
    timerText.classList.add('warning');
  } else {
    timerFill.classList.remove('warning');
    timerText.classList.remove('warning');
  }
}

function startTimer() {
  if (timeLeft <= 0) timeLeft = TIME_LIMIT;
  clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    timeLeft -= 0.1;
    if (timeLeft <= 0) {
      timeLeft = 0;
      clearInterval(timerInterval);
      stopMusic();
    }
    updateTimerUI();
  }, 100);
}

function pauseTimer() { clearInterval(timerInterval); }
function resetTimer() {
  clearInterval(timerInterval);
  timeLeft = TIME_LIMIT;
  updateTimerUI();
}

async function loadQuestion(index) {
  if (!activeQuizList || activeQuizList.length === 0) return;
  const currentVersion = ++loadVersion;
  const q = activeQuizList[index];

  stopMusic();
  resetTimer();

  answerBox.classList.add('d-none', 'hidden');
  songInfo.classList.add('hidden');
  albumCover.classList.add('hidden');
  albumCover.style.display = 'none';

  answerBox.textContent = '';
  songInfo.textContent = '';
  albumCover.removeAttribute('src');

  questionTag.textContent = `[${q.category}] 正在放上黑膠唱片...`;
  lyricPrev.textContent = '⏳ 正在從雲端抓取音檔與隨機歌詞...';
  playBtn.disabled = true;
  revealBtn.disabled = true;

  const song = q.prefetchedSong ? q.prefetchedSong : await fetchFromiTunes(q.keyword);
  if (currentVersion !== loadVersion) return;

  if (!song || !song.previewUrl) {
    lyricPrev.textContent = '❌ 找不到這首歌的試聽檔，請按「下一題」跳過。';
    return;
  }

  let actualMode;
  if (selectedMode === 'song') {
    actualMode = 'song';
  } else if (selectedMode === 'lyrics') {
    actualMode = 'lyrics';
  } else {
    actualMode = q.type === 'random'
      ? (Math.random() > 0.5 ? 'lyrics' : 'song')
      : q.type;
  }

  let lyricPair = null;
  if (actualMode === 'lyrics') {
    lyricPair = await fetchRandomLyrics(song.trackName, song.artistName);
    if (currentVersion !== loadVersion) return;
    if (!lyricPair) actualMode = 'song';
  }

  const modeName = actualMode === 'lyrics' ? '隨機接歌詞' : '猜歌名挑戰';
  questionTag.textContent = `[${q.category}] ${modeName} · 第 ${index + 1} / ${activeQuizList.length} 題`;

  if (actualMode === 'lyrics') {
    lyricPrev.textContent = lyricPair.prev;
    answerBox.textContent = lyricPair.target;
    answerBox.classList.remove('d-none');
  } else {
    lyricPrev.textContent = '🎧 專心聽這段音樂，搶答歌名與歌手！';
    answerBox.classList.add('d-none');
  }

  songInfo.textContent = `🎵 答案：${song.trackName} — ${song.artistName}`;

  if (song.artworkUrl100) {
    albumCover.src = song.artworkUrl100.replace('100x100bb', '300x300bb');
    albumCover.style.display = 'block';
  }

  audioPlayer.src = song.previewUrl;
  playBtn.disabled = false;
  revealBtn.disabled = false;
}

function stopMusic() {
  audioPlayer.pause();
  audioPlayer.currentTime = 0;
  isPlaying = false;
  vinyl.classList.remove('playing');
  tonearm.classList.remove('playing');
  playBtn.textContent = '▶ 播放音樂';
  pauseTimer();
}

playBtn.addEventListener('click', () => {
  if (!isPlaying) {
    audioPlayer.play().catch(() => alert('音檔載入中，請稍候一秒再按播放！'));
    isPlaying = true;
    vinyl.classList.add('playing');
    tonearm.classList.add('playing');
    playBtn.textContent = '⏸ 暫停音樂';
    startTimer();
  } else {
    audioPlayer.pause();
    isPlaying = false;
    vinyl.classList.remove('playing');
    tonearm.classList.remove('playing');
    playBtn.textContent = '▶ 播放音樂';
    pauseTimer();
  }
});

audioPlayer.addEventListener('ended', () => stopMusic());

revealBtn.addEventListener('click', () => {
  answerBox.classList.remove('hidden');
  songInfo.classList.remove('hidden');
  albumCover.classList.remove('hidden');
});

nextBtn.addEventListener('click', () => {
  currentIndex++;
  if (currentIndex >= activeQuizList.length) {
    alert('🎉 這個分類的題目都玩完囉！已重新洗牌，開始新一輪。');
    activeQuizList = shuffleArray(activeQuizList);
    currentIndex = 0;
  }
  loadQuestion(currentIndex);
});

// ==========================================
// 8. PeerJS 手機主機連線、搶答、彈幕與內建音效
// ==========================================
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playSynthSound(type) {
  if (audioCtx.state === 'suspended') audioCtx.resume();
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.connect(gain);
  gain.connect(audioCtx.destination);

  if (type === 'buzz') {
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(523, now);
    osc.frequency.setValueAtTime(784, now + 0.1);
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.45);
    osc.start(now); osc.stop(now + 0.45);
  } else if (type === 'wrong') {
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.linearRampToValueAtTime(110, now + 0.35);
    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
    osc.start(now); osc.stop(now + 0.4);
  } else if (type === 'wow') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(300, now);
    osc.frequency.exponentialRampToValueAtTime(950, now + 0.35);
    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
    osc.start(now); osc.stop(now + 0.4);
  } else {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523, now);
    osc.frequency.setValueAtTime(659, now + 0.08);
    osc.frequency.setValueAtTime(784, now + 0.16);
    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
    osc.start(now); osc.stop(now + 0.4);
  }
}

function startHostRoom() {
  if (hostPeer) return;
  currentRoomCode = String(Math.floor(1000 + Math.random() * 9000));
  roomBadge.innerHTML = `手機連線房號：<strong>${currentRoomCode}</strong>（0 人已連線）`;

  hostPeer = new Peer('vinylparty-' + currentRoomCode);

  hostPeer.on('connection', (conn) => {
    connectedPhones.push(conn);
    updateRoomBadgeCount();

    conn.on('open', () => {
      conn.send({ type: 'syncTeams', teams });
    });

    conn.on('data', (data) => {
      if (data.type === 'join') {
        spawnDanmaku(`${data.avatar} ${data.name} 加入了派對！`, '#4A7C59');
      } else if (data.type === 'danmaku') {
        spawnDanmaku(`${data.avatar} ${data.name}：${data.text}`, data.teamColor);
      } else if (data.type === 'sfx') {
        playSynthSound(data.soundId);
        spawnDanmaku(`${data.emoji} ${data.avatar} ${data.name} 發送了音效！`, '#E6B333');
      } else if (data.type === 'buzz') {
        triggerBuzzer(data);
      } else if (data.type === 'addTeam') {
        if (teams.length < 8 && data.name) {
          const color = TEAM_COLORS[(nextTeamId - 1) % TEAM_COLORS.length];
          teams.push({ id: nextTeamId, name: data.name, score: 0, color });
          nextTeamId++;
          renderScoreboard();
        }
      } else if (data.type === 'renameTeam') {
        updateTeamName(data.teamId, data.newName);
      }
    });

    conn.on('close', () => {
      connectedPhones = connectedPhones.filter(c => c !== conn);
      updateRoomBadgeCount();
    });
  });
}

function updateRoomBadgeCount() {
  roomBadge.innerHTML = `手機連線房號：<strong>${currentRoomCode}</strong>（${connectedPhones.length} 人已連線）`;
}

function broadcastToPhones(payload) {
  connectedPhones.forEach(conn => {
    if (conn.open) conn.send(payload);
  });
}

function broadcastTeamsToPhones() {
  broadcastToPhones({ type: 'syncTeams', teams });
}

function spawnDanmaku(message, borderColor = '#222222') {
  const item = document.createElement('div');
  item.className = 'danmaku-item';
  item.style.top = (12 + Math.random() * 68) + 'vh';
  item.style.borderColor = borderColor;
  item.textContent = message;
  danmakuLayer.appendChild(item);
  setTimeout(() => item.remove(), 7200);
}

function triggerBuzzer(data) {
  if (!buzzerOverlay.classList.contains('d-none')) return;
  currentBuzzerData = data;

  stopMusic();
  playSynthSound('buzz');
  buzzerAvatar.textContent = data.avatar;
  buzzerTeam.textContent = data.teamName;
  buzzerTeam.style.backgroundColor = data.teamColor;
  buzzerName.textContent = `${data.name} 搶答成功！`;
  buzzerOverlay.classList.remove('d-none');

  broadcastToPhones({
    type: 'buzzWinner',
    avatar: data.avatar,
    name: data.name,
    teamName: data.teamName,
    teamColor: data.teamColor
  });
}

correctBuzzerBtn.addEventListener('click', () => {
  if (currentBuzzerData) {
    const targetTeam = teams.find(t => t.id === currentBuzzerData.teamId)
      || teams.find(t => t.name === currentBuzzerData.teamName);

    if (targetTeam) {
      updateScore(targetTeam.id, 1);
      playSynthSound('cheer');
      spawnDanmaku(`🎉 ${targetTeam.name} 答對 +1 分！`, targetTeam.color);
    }
  }

  answerBox.classList.remove('hidden');
  songInfo.classList.remove('hidden');
  albumCover.classList.remove('hidden');
  buzzerOverlay.classList.add('d-none');
  broadcastToPhones({ type: 'buzzCleared' });
});

closeBuzzerBtn.addEventListener('click', () => {
  playSynthSound('wrong');
  buzzerOverlay.classList.add('d-none');
  broadcastToPhones({ type: 'buzzCleared' });
});

// ==========================================
// 9. 挑戰模式（無盡／競賽／派對）與榮譽榜系統
// ==========================================
function startMatchRule() {
  clearInterval(partyTimerInterval);
  isMatchEnded = false;
  matchStatusBadge.classList.remove('urgent');

  if (selectedRule === 'endless') {
    matchStatusBadge.textContent = '♾️ 無盡模式';
  } else if (selectedRule === 'race') {
    targetScore = Math.max(1, parseInt(targetScoreInput.value, 10) || 10);
    matchStatusBadge.textContent = `🏁 目標：${targetScore} 分`;
  } else if (selectedRule === 'party') {
    const mins = Math.max(1, parseInt(partyMinutesInput.value, 10) || 5);
    partySecondsLeft = mins * 60;
    updatePartyTimerDisplay();
    partyTimerInterval = setInterval(() => {
      if (gameScreen.classList.contains('d-none') || isMatchEnded) return;
      partySecondsLeft--;
      updatePartyTimerDisplay();
      if (partySecondsLeft <= 0) {
        clearInterval(partyTimerInterval);
        endMatchAndShowVictory();
      }
    }, 1000);
  }
}

function updatePartyTimerDisplay() {
  const m = String(Math.floor(partySecondsLeft / 60)).padStart(2, '0');
  const s = String(partySecondsLeft % 60).padStart(2, '0');
  matchStatusBadge.textContent = `⏱️ 剩餘 ${m}:${s}`;
  if (partySecondsLeft <= 30) {
    matchStatusBadge.classList.add('urgent');
  }
}

function checkRaceVictory() {
  if (selectedRule !== 'race' || isMatchEnded) return;
  const winner = teams.find(t => t.score >= targetScore);
  if (winner) {
    endMatchAndShowVictory();
  }
}

function endMatchAndShowVictory() {
  if (isMatchEnded) return;
  isMatchEnded = true;
  clearInterval(partyTimerInterval);
  stopMusic();
  playSynthSound('cheer');

  const sorted = [...teams].sort((a, b) => b.score - a.score);
  const topScore = sorted[0].score;
  const winners = sorted.filter(t => t.score === topScore);

  const ruleNameMap = {
    endless: '無盡模式',
    race: `競賽模式(${targetScore}分)`,
    party: '派對限時模式'
  };
  const catLabel = currentCategory === 'all'
    ? '全部隨機'
    : (currentCategory === 'custom' ? '專屬歌手' : currentCategory);

  if (topScore === 0) {
    victoryTitle.textContent = '本局結束！再接再厲';
  } else if (winners.length === 1) {
    victoryTitle.textContent = `恭喜 ${winners[0].name} 獲勝！`;
  } else {
    victoryTitle.textContent = `${winners.map(w => w.name).join(' & ')} 平手！`;
  }
  victorySubtitle.textContent = `${ruleNameMap[selectedRule]} · ${catLabel}`;

  const medals = ['🥇', '🥈', '🥉'];
  victoryRanks.innerHTML = sorted.map((t, i) => `
    <div class="victory-rank-row">
      <span>${medals[i] || `#${i + 1}`} ${t.name}</span>
      <span style="color:var(--accent);">${t.score} 分</span>
    </div>
  `).join('');

  saveRecordsToLeaderboard(sorted.filter(t => t.score > 0), ruleNameMap[selectedRule], catLabel);
  victoryOverlay.classList.remove('d-none');

  broadcastToPhones({
    type: 'matchEnded',
    title: victoryTitle.textContent,
    subtitle: victorySubtitle.textContent
  });
}

function saveRecordsToLeaderboard(scoredTeams, ruleName, categoryLabel) {
  if (scoredTeams.length === 0) return;
  const records = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  const today = new Date().toLocaleDateString('zh-TW', { month: 'numeric', day: 'numeric' });

  scoredTeams.forEach(t => {
    records.push({
      teamName: t.name,
      score: t.score,
      rule: ruleName,
      category: categoryLabel,
      date: today,
      timestamp: Date.now()
    });
  });

  records.sort((a, b) => b.score - a.score || b.timestamp - a.timestamp);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records.slice(0, 100)));
}

function renderLeaderboard(filterCat = 'ALL') {
  currentLbFilter = filterCat;
  const records = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  const filtered = filterCat === 'ALL'
    ? records
    : records.filter(r => r.category === filterCat);

  if (filtered.length === 0) {
    leaderboardList.innerHTML = '<div class="lb-empty">目前還沒有上榜紀錄，快來挑戰成為第一名！</div>';
    return;
  }

  const medals = ['🥇', '🥈', '🥉'];
  leaderboardList.innerHTML = filtered.slice(0, 20).map((r, i) => `
    <div class="lb-row">
      <div class="lb-row-left">
        <div class="lb-rank">${medals[i] || i + 1}</div>
        <div>
          <div class="lb-team-name">${r.teamName}</div>
          <div class="lb-meta">${r.category} · ${r.rule} · ${r.date}</div>
        </div>
      </div>
      <div class="lb-score">${r.score} 分</div>
    </div>
  `).join('');
}

finishMatchBtn.addEventListener('click', () => {
  if (confirm('確定要現在結算本局分數並寫入榮譽榜嗎？')) {
    endMatchAndShowVictory();
  }
});

playAgainBtn.addEventListener('click', () => {
  teams.forEach(t => t.score = 0);
  renderScoreboard();
  victoryOverlay.classList.add('d-none');
  broadcastToPhones({ type: 'buzzCleared' });
  startMatchRule();
  currentIndex = 0;
  activeQuizList = shuffleArray(activeQuizList);
  loadQuestion(currentIndex);
});

openLeaderboardLobbyBtn.addEventListener('click', () => {
  renderLeaderboard(currentLbFilter);
  leaderboardOverlay.classList.remove('d-none');
});

viewBoardAfterWinBtn.addEventListener('click', () => {
  victoryOverlay.classList.add('d-none');
  renderLeaderboard('ALL');
  leaderboardOverlay.classList.remove('d-none');
});

closeLeaderboardBtn.addEventListener('click', () => {
  leaderboardOverlay.classList.add('d-none');
});

lbCategoryTabs.forEach(tab => {
  tab.addEventListener('click', () => {
    lbCategoryTabs.forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    renderLeaderboard(tab.dataset.cat);
  });
});

clearRecordsBtn.addEventListener('click', () => {
  if (confirm('確定要清除所有歷史榮譽榜紀錄嗎？（此動作無法復原）')) {
    localStorage.removeItem(STORAGE_KEY);
    renderLeaderboard(currentLbFilter);
  }
});

// ==========================================
// 10. 自動產生手機掃碼 QR Code
// ==========================================
roomBadge.addEventListener('click', () => {
  if (!currentRoomCode) return;

  const mobileUrl = new URL('mobile.html', window.location.href).href + '?room=' + currentRoomCode;
  qrImage.src = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(mobileUrl)}`;
  qrRoomCode.textContent = currentRoomCode;
  qrOverlay.classList.remove('d-none');
});

closeQrBtn.addEventListener('click', () => {
  qrOverlay.classList.add('d-none');
});

// ==========================================
// 11. 主持人鍵盤快捷鍵控制
// ==========================================
document.addEventListener('keydown', (e) => {
  const tag = document.activeElement.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;

  if (e.key === 'Escape') {
    if (!helpOverlay.classList.contains('d-none')) {
      helpOverlay.classList.add('d-none');
      return;
    }
    if (!qrOverlay.classList.contains('d-none')) {
      qrOverlay.classList.add('d-none');
      return;
    }
    if (!leaderboardOverlay.classList.contains('d-none')) {
      leaderboardOverlay.classList.add('d-none');
      return;
    }
    if (!buzzerOverlay.classList.contains('d-none')) {
      closeBuzzerBtn.click();
      return;
    }
  }

  if (gameScreen.classList.contains('d-none')) return;

  if (
    !helpOverlay.classList.contains('d-none') ||
    !qrOverlay.classList.contains('d-none') ||
    !leaderboardOverlay.classList.contains('d-none') ||
    !victoryOverlay.classList.contains('d-none')
  ) {
    return;
  }

  if (!buzzerOverlay.classList.contains('d-none')) {
    if (e.key === 'Enter') {
      e.preventDefault();
      correctBuzzerBtn.click();
    }
    return;
  }

  if (e.code === 'Space') {
    e.preventDefault();
    if (!playBtn.disabled) playBtn.click();
  } else if (e.key === 'Enter') {
    e.preventDefault();
    if (!revealBtn.disabled) revealBtn.click();
  } else if (e.key === 'ArrowRight') {
    e.preventDefault();
    nextBtn.click();
  }
});

// ==========================================
// 12. 懸浮操作指引視窗控制
// ==========================================
helpBtn.addEventListener('click', () => {
  helpOverlay.classList.remove('d-none');
});

closeHelpBtn.addEventListener('click', () => {
  helpOverlay.classList.add('d-none');
});

helpOverlay.addEventListener('click', (e) => {
  if (e.target === helpOverlay) helpOverlay.classList.add('d-none');
});

// ==========================================
// 13. 指定年份題庫挑戰（支援類別與選填歌手）
// ==========================================
async function handleYearSearch() {
  if (!yearInput || !yearSearchBtn) return;
  const year = yearInput.value.trim();
  if (!/^\d{4}$/.test(year) || year < 1970 || year > 2026) {
    alert('請輸入正確的 4 碼西元年份（例如：2016）喔！');
    return;
  }

  const selectedCat = yearCategorySelect ? yearCategorySelect.value : 'all';
  const specificArtist = yearArtistInput ? yearArtistInput.value.trim() : '';

  const originalText = yearSearchBtn.textContent;
  yearSearchBtn.textContent = '⏳ 精準撈歌中...';
  yearSearchBtn.disabled = true;

  let queries = [];
  if (specificArtist) {
    queries = [specificArtist, `${specificArtist} ${year}`];
  } else {
    const categoryQueryMap = {
      all: [`${year}`, `華語 ${year}`, `Pop ${year}`],
      mandopop: [`華語 ${year}`, `國語 ${year}`, `中文 ${year}`],
      kpop: [`K-Pop ${year}`, `Korean ${year}`],
      anime: [`Anime ${year}`, `J-Pop ${year}`],
      western: [`Pop ${year}`, `Billboard ${year}`]
    };
    queries = categoryQueryMap[selectedCat] || categoryQueryMap.all;
  }

  const matchedSongs = [];
  usedSongKeys.clear();

  for (const q of queries) {
    const limit = specificArtist ? 100 : 50;
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=music&entity=song&country=TW&limit=${limit}`;
    const data = await fetchiTunesData(url);

    if (data && data.results) {
      data.results.forEach(song => {
        if (!song.previewUrl || !song.releaseDate) return;

        const releaseYear = new Date(song.releaseDate).getFullYear();
        if (String(releaseYear) !== year) return;

        if (specificArtist) {
          const artistLower = (song.artistName || '').toLowerCase();
          if (!artistLower.includes(specificArtist.toLowerCase())) return;
        }

        const key = getNormalizedSongKey(song.artistName, song.trackName);
        if (!usedSongKeys.has(key)) {
          usedSongKeys.add(key);
          matchedSongs.push(song);
        }
      });
    }
    await new Promise(r => setTimeout(r, 200));
  }

  yearSearchBtn.textContent = originalText;
  yearSearchBtn.disabled = false;

  if (matchedSongs.length === 0) {
    const hint = specificArtist
      ? `找不到「${specificArtist}」在 ${year} 年發行的試聽歌曲，可能該年沒有發片，可以換個年份試試！`
      : `找不到 ${year} 年的試聽歌曲！\n除錯訊息：${lastFetchError || '無符合條件的試聽檔'}`;
    alert(hint);
    return;
  }

  const catNameMap = {
    all: '綜合',
    mandopop: '華語',
    kpop: 'K-POP',
    anime: '動漫日系',
    western: '西洋'
  };
  const displayTag = specificArtist
    ? `${year} 年 · ${specificArtist}`
    : `${year} 年 · ${catNameMap[selectedCat] || '綜合'}`;

  const isForeign = !specificArtist && ['kpop', 'anime', 'western'].includes(selectedCat);

  currentCategory = 'custom';
  activeQuizList = shuffleArray(matchedSongs).map(song => ({
    category: displayTag,
    keyword: `${song.artistName} ${song.trackName}`,
    type: isForeign ? 'song' : 'random',
    prefetchedSong: song
  }));

  enterGameScreen();
}

if (yearSearchBtn && yearInput) {
  yearSearchBtn.addEventListener('click', handleYearSearch);
  yearInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') handleYearSearch();
  });
  if (yearArtistInput) {
    yearArtistInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') handleYearSearch();
    });
  }
}

// 初始化預設隊伍計分板
renderScoreboard();