'use strict';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const MOVE_META = {
  hiss: {
    label: '哈气',
    gesture: '剪刀',
    symbol: '✂',
    speech: '哈——！',
  },
  laowu: {
    label: '老吴',
    gesture: '布',
    symbol: '▤',
    speech: '老吴！',
  },
  oneige: {
    label: '哦内个内个',
    gesture: '石头',
    symbol: '●',
    speech: '哦内个内个～',
  },
};

const ui = {
  app: $('#app'),
  lobby: $('#lobby'),
  gameShell: $('#gameShell'),
  roomHud: $('#roomHud'),
  hudLabel: $('#hudLabel'),
  liveDot: $('#liveDot'),
  roomCodeMini: $('#roomCodeMini'),
  copyCodeButton: $('#copyCodeButton'),
  brandButton: $('#brandButton'),
  rulesButton: $('#rulesButton'),
  soundButton: $('#soundButton'),
  rulesModal: $('#rulesModal'),
  connectionBanner: $('#connectionBanner'),
  connectionText: $('#connectionText'),
  returnFromOffline: $('#returnFromOffline'),
  playerName: $('#playerName'),
  nameCount: $('#nameCount'),
  createRoomButton: $('#createRoomButton'),
  aiButton: $('#aiButton'),
  inviteCodeInput: $('#inviteCodeInput'),
  joinRoomButton: $('#joinRoomButton'),
  lobbyError: $('#lobbyError'),
  networkNote: $('#networkNote'),
  networkNoteText: $('#networkNoteText'),
  arena: $('.arena'),
  roundNumber: $('#roundNumber'),
  roundTarget: $('#roundTarget'),
  yourName: $('#yourName'),
  opponentName: $('#opponentName'),
  yourScore: $('#yourScore'),
  opponentScore: $('#opponentScore'),
  yourPips: $('#yourPips'),
  opponentPips: $('#opponentPips'),
  yourOnline: $('#yourOnline'),
  opponentOnline: $('#opponentOnline'),
  opponentTag: $('#opponentTag'),
  yourCatSide: $('#yourCatSide'),
  opponentCatSide: $('#opponentCatSide'),
  yourSpeech: $('#yourSpeech'),
  opponentSpeech: $('#opponentSpeech'),
  yourReady: $('#yourReady'),
  opponentReady: $('#opponentReady'),
  roundBanner: $('#roundBanner'),
  bannerKicker: $('#bannerKicker'),
  bannerTitle: $('#bannerTitle'),
  bannerDetail: $('#bannerDetail'),
  bannerTimer: $('#bannerTimer'),
  bannerTimerFill: $('#bannerTimerFill'),
  waitingPanel: $('#waitingPanel'),
  waitingHelp: $('#waitingHelp'),
  inviteCodeLarge: $('#inviteCodeLarge'),
  inviteCodeChars: $$('.invite-code-char'),
  copyInviteButton: $('#copyInviteButton'),
  waitingUrl: $('#waitingUrl'),
  cancelRoomButton: $('#cancelRoomButton'),
  resultOverlay: $('#resultOverlay'),
  resultEyebrow: $('#resultEyebrow'),
  resultTitle: $('#resultTitle'),
  resultDetail: $('#resultDetail'),
  finalYourName: $('#finalYourName'),
  finalYourScore: $('#finalYourScore'),
  finalOpponentName: $('#finalOpponentName'),
  finalOpponentScore: $('#finalOpponentScore'),
  rematchButton: $('#rematchButton'),
  leaveResultButton: $('#leaveResultButton'),
  rematchStatus: $('#rematchStatus'),
  confettiLayer: $('#confettiLayer'),
  actionButtons: $$('.action-button'),
  controlHint: $('#controlHint'),
  toast: $('#toast'),
};

const app = {
  session: null,
  state: null,
  eventSource: null,
  pendingAction: null,
  serverOffset: 0,
  phaseSerial: '',
  phaseTotal: 1,
  lastRevealKey: '',
  confettiMatch: '',
  offlineTimer: null,
  toastTimer: null,
  audioContext: null,
  muted: readStorage('catClashMuted') === '1',
  clockTimer: null,
};

function readStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage can be unavailable in private or embedded browser contexts.
  }
}

function removeStorage(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore.
  }
}

function catMarkup() {
  return `
    <svg class="cat-art" viewBox="0 0 300 250" role="img" aria-label="一只准备出招的小猫">
      <g class="tail-group">
        <path class="tail-stroke" d="M92 191C65 209 25 193 25 152C25 116 35 91 52 72" />
        <path class="tail-stripe" d="M26 166c9 8 20 10 31 6M26 141c8 6 18 7 27 3M35 116c7 4 14 5 22 2M45 91c5 3 10 4 16 2" />
      </g>

      <g class="back-paw">
        <path class="fur-dark" d="M82 187c-9 4-15 15-13 28 2 12 17 15 31 12l18-4-4-35Z" />
        <path class="line" d="M87 219c2-3 5-5 9-5M98 222c2-3 5-5 9-5" />
      </g>

      <g class="body-group">
        <path class="fur-fill" d="M72 215c-6-33 10-76 57-90 45-13 89 11 96 61l-1 29Z" />
        <path class="belly-fill" d="M109 216c-2-36 15-70 54-79 23-5 44 1 60 16 2 24-5 45-18 63Z" />
        <path class="belly-shadow" d="M100 214c2-37 21-68 57-77-29 15-44 41-46 77Z" />
        <path class="stripe-fill" d="M90 144c10 1 19 4 26 10l-7 13c-6-5-13-8-22-9ZM77 172c12 0 22 3 30 9l-4 13c-8-5-16-8-27-8Z" />
        <ellipse class="belly-fill" cx="163" cy="187" rx="33" ry="26" opacity=".62" />
      </g>

      <g class="front-paw">
        <path class="fur-dark" d="M158 210c-3-13 3-26 14-31 10-4 21 1 27 11l14 24c5 9 0 18-9 20-8 2-14-1-20-9l-9-12-2 12Z" />
        <path class="line" d="M190 221c1-5 4-8 8-10M201 225c2-5 5-7 9-8" />
      </g>

      <g class="paw-group">
        <path class="fur-fill" d="M167 179c23-8 49-28 70-31 12-2 21 6 21 16 0 9-7 16-19 18-20 3-39 20-61 31Z" />
        <circle class="fur-light" cx="246" cy="158" r="20" />
        <path class="line" d="M247 170c1-5 5-8 10-9M257 166c2-4 6-6 11-6" />
      </g>

      <g class="head-group">
        <path class="fur-fill" d="M139 83 134 28c0-5 5-7 9-4l42 29Z" />
        <path class="ear-fill" d="m143 65-4-27 25 20Z" />
        <path class="fur-fill" d="m188 52 42-27c5-3 10 0 9 6l-4 50Z" />
        <path class="ear-fill" d="m204 54 28-18-3 30Z" />
        <ellipse class="fur-fill" cx="189" cy="109" rx="70" ry="61" />
        <path class="fur-light" d="M124 123c17 24 56 35 94 22 17-6 31-16 39-29-2 33-27 58-65 58-37 0-64-22-68-51Z" />
        <path class="stripe-fill" d="m187 47 15 0 2 24-18 1ZM154 61l11 9-13 19-11-8ZM224 57l-8 12-13-10 12-15Z" />

        <g class="eyes-normal">
          <ellipse class="eye-dot" cx="163" cy="105" rx="10" ry="13" />
          <ellipse class="eye-dot" cx="216" cy="105" rx="10" ry="13" />
          <circle class="eye-spark" cx="160" cy="100" r="3.5" />
          <circle class="eye-spark" cx="213" cy="100" r="3.5" />
        </g>

        <g class="eyeline-hiss">
          <path class="eyeline" d="m151 97 19 8-19 8M229 97l-19 8 19 8" />
        </g>

        <g class="eyeline-happy">
          <path class="eyeline" d="M151 109c7-12 19-12 26 0M202 109c7-12 19-12 26 0" />
        </g>

        <path class="stripe-fill" d="M176 127c8-5 19-5 27 0-1 11-6 17-14 17-8 0-12-6-13-17Z" opacity=".08" />
        <ellipse class="belly-fill" cx="175" cy="133" rx="20" ry="16" />
        <ellipse class="belly-fill" cx="205" cy="133" rx="20" ry="16" />
        <path class="fur-dark" d="m182 122 16 0-8 9Z" />

        <g class="mouth-closed">
          <path class="line" d="m190 131 0 7M190 138c-5 7-12 7-17 2M190 138c5 7 12 7 17 2" />
        </g>
        <ellipse class="mouth-open ink-fill" cx="190" cy="142" rx="14" ry="18" />
        <ellipse class="mouth-open belly-fill" cx="190" cy="149" rx="8" ry="7" />
        <path class="eyeline mouth-open" d="m179 126 8 5M203 126l-8 5" />
        <ellipse class="mouth-laugh ink-fill" cx="190" cy="141" rx="18" ry="20" />
        <ellipse class="mouth-laugh belly-fill" cx="190" cy="150" rx="10" ry="8" />

        <g class="whisker-group">
          <path class="whisker" d="M153 130c-12-3-23-2-34 3M154 139c-12 2-23 6-32 13M226 130c12-3 23-2 34 3M225 139c12 2 23 6 32 13" />
        </g>

        <g class="claw-marks">
          <path d="M264 101c17-8 31-7 42 2" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" />
          <path d="M267 119c19-5 34-2 44 8" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" />
          <path d="M264 137c18 0 31 5 40 15" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" />
        </g>
      </g>
    </svg>
  `;
}

function installCatArt() {
  for (const mount of $$('[data-cat-art]')) {
    const variant = mount.dataset.catArt;
    mount.innerHTML = catMarkup();
    const owner = mount.closest('.cat-side, .lobby-cat');
    if (owner) owner.dataset.art = variant;
  }
}

function extractRoomCode(value) {
  const raw = String(value || '').trim();
  const fromLink = raw.match(/[?&]room=([a-z0-9]{4})/i);
  const source = fromLink ? fromLink[1] : raw;
  return source
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4);
}

function identityKey(code) {
  return `catClashIdentity:${code}`;
}

function saveIdentity(session) {
  writeStorage(identityKey(session.code), JSON.stringify(session));
}

function loadIdentity(code) {
  const raw = readStorage(identityKey(code));
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed.code === code && parsed.token && parsed.playerId) return parsed;
  } catch {
    // Broken local identity should just return the player to the lobby.
  }
  return null;
}

function showToast(message, duration = 2200) {
  clearTimeout(app.toastTimer);
  ui.toast.textContent = message;
  ui.toast.classList.add('is-visible');
  app.toastTimer = setTimeout(() => ui.toast.classList.remove('is-visible'), duration);
}

async function api(path, payload, options = {}) {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    keepalive: Boolean(options.keepalive),
  });
  let data = {};
  try {
    data = await response.json();
  } catch {
    // The status fallback below is enough.
  }
  if (!response.ok) {
    const error = new Error(data.error || '连接失败，请稍后再试');
    error.status = response.status;
    throw error;
  }
  return data;
}

function setButtonLoading(button, loading) {
  button.classList.toggle('is-loading', loading);
  button.disabled = loading;
  const spinner = $('.button-spinner', button);
  if (spinner) spinner.setAttribute('aria-hidden', String(!loading));
}

function showLobby({ code = '', message = '' } = {}) {
  cleanupConnection();
  app.state = null;
  app.session = null;
  app.pendingAction = null;
  app.lastRevealKey = '';
  app.confettiMatch = '';
  ui.gameShell.hidden = true;
  ui.roomHud.hidden = true;
  ui.lobby.hidden = false;
  ui.resultOverlay.hidden = true;
  ui.waitingPanel.hidden = true;
  ui.connectionBanner.hidden = true;
  ui.inviteCodeInput.value = code ? extractRoomCode(code) : '';
  ui.lobbyError.textContent = message;
  window.history.replaceState({}, '', window.location.pathname);
  if (code) setTimeout(() => ui.inviteCodeInput.focus(), 50);
}

function showGameShell() {
  ui.lobby.hidden = true;
  ui.gameShell.hidden = false;
  ui.roomHud.hidden = false;
}

function cleanupConnection() {
  clearTimeout(app.offlineTimer);
  if (app.eventSource) {
    app.eventSource.close();
    app.eventSource = null;
  }
  clearInterval(app.clockTimer);
  app.clockTimer = null;
}

function connectSession(session) {
  cleanupConnection();
  app.session = session;
  showGameShell();
  ui.roomCodeMini.textContent = session.code;
  window.history.replaceState({}, '', `${window.location.pathname}?room=${session.code}`);
  ui.liveDot.classList.add('is-connecting');
  ui.connectionBanner.hidden = true;
  setConnectingState();

  const source = new EventSource(
    `/api/events?room=${encodeURIComponent(session.code)}&token=${encodeURIComponent(session.token)}`
  );
  app.eventSource = source;

  source.onopen = () => {
    if (app.eventSource !== source) return;
    ui.liveDot.classList.remove('is-connecting');
    ui.connectionBanner.hidden = true;
  };

  source.addEventListener('state', (event) => {
    if (app.eventSource !== source) return;
    clearTimeout(app.offlineTimer);
    ui.liveDot.classList.remove('is-connecting');
    ui.connectionBanner.hidden = true;
    try {
      handleState(JSON.parse(event.data));
    } catch (error) {
      console.error('无法读取房间状态', error);
    }
  });

  source.onerror = () => {
    if (app.eventSource !== source) return;
    ui.liveDot.classList.add('is-connecting');
    clearTimeout(app.offlineTimer);
    app.offlineTimer = setTimeout(() => {
      if (app.eventSource !== source) return;
      ui.connectionText.textContent = '连接断开了，正在重新连接猫窝…';
      ui.connectionBanner.hidden = false;
    }, 900);
  };

  clearInterval(app.clockTimer);
  app.clockTimer = setInterval(updateClock, 80);
}

function setConnectingState() {
  ui.waitingPanel.hidden = true;
  ui.resultOverlay.hidden = true;
  ui.roundBanner.classList.remove('is-hidden', 'is-countdown');
  const isPve = app.session && app.session.mode === 'pve';
  ui.bannerKicker.textContent = '正在进入';
  ui.bannerTitle.textContent = isPve ? '召唤电脑猫猫中…' : '连接猫窝中…';
  ui.bannerDetail.textContent = '马上就好';
  ui.bannerTimer.hidden = true;
  for (const button of ui.actionButtons) {
    button.disabled = true;
    button.classList.remove('is-selected', 'is-dimmed', 'is-pressed');
  }
  ui.controlHint.textContent = '正在同步房间状态…';
}

function handleState(nextState) {
  const previous = app.state;
  app.state = nextState;
  app.serverOffset = Date.now() - nextState.serverNow;

  const serial = `${nextState.phase}:${nextState.round}:${nextState.roundEndsAt || nextState.phaseEndsAt || ''}`;
  if (serial !== app.phaseSerial) {
    app.phaseSerial = serial;
    app.phaseTotal = Math.max(
      1,
      Number(nextState.phaseEndsAt || nextState.roundEndsAt || nextState.serverNow) -
        nextState.serverNow
    );
  }

  renderState(previous, nextState);
  updateClock();
}

function renderPips(container, size) {
  const segmentCount = 10;
  const filledSegments = Math.max(0, Math.min(segmentCount, Math.ceil(size / 10)));
  const fragment = document.createDocumentFragment();
  for (let index = 0; index < segmentCount; index += 1) {
    const pip = document.createElement('i');
    if (index < filledSegments) pip.classList.add('is-filled');
    fragment.appendChild(pip);
  }
  container.replaceChildren(fragment);
  container.classList.toggle('is-low', size <= 70);
  container.classList.toggle('is-critical', size <= 60);
  container.setAttribute('aria-label', `当前体型 ${size}%`);
}

function setCatSize(side, size) {
  side.style.setProperty('--cat-size-scale', String(size / 100));
  side.dataset.size = String(size);
}

function setOnline(element, connected, waiting = false) {
  element.classList.toggle('is-offline', !connected && !waiting);
  element.innerHTML = connected
    ? '<i></i>在线'
    : waiting
      ? '<i></i>等待中'
      : '<i></i>暂时离线';
}

function setOpponentOnline(element, opponent) {
  if (!opponent) {
    setOnline(element, false, true);
    return;
  }
  if (opponent.isBot) {
    element.classList.remove('is-offline');
    element.innerHTML = '<i></i>随机出招';
    return;
  }
  setOnline(element, Boolean(opponent.connected));
}

function setCatAction(side, speech, action) {
  if (action) {
    side.dataset.action = action;
    speech.textContent = MOVE_META[action].speech;
    speech.setAttribute('aria-hidden', 'false');
  } else {
    side.dataset.action = '';
    speech.textContent = '';
    speech.setAttribute('aria-hidden', 'true');
  }
}

function renderState(previous, state) {
  const you = state.you;
  const opponent = state.opponent;
  const reveal = state.phase === 'reveal' || state.phase === 'finished';
  const isPve = state.mode === 'pve';

  ui.roomCodeMini.textContent = isPve ? '人机' : state.code;
  ui.copyCodeButton.hidden = isPve;
  ui.copyCodeButton.disabled = isPve;
  ui.hudLabel.textContent = isPve ? '单人挑战' : '猫窝';
  ui.inviteCodeChars.forEach((character, index) => {
    character.textContent = state.code[index] || '·';
  });
  ui.yourName.textContent = you.name;
  ui.opponentName.textContent = opponent ? opponent.name : '等待对手';
  const opponentSize = opponent ? opponent.size : state.startingSize;
  ui.yourScore.textContent = `${you.size}%`;
  ui.opponentScore.textContent = `${opponentSize}%`;
  renderPips(ui.yourPips, you.size);
  renderPips(ui.opponentPips, opponentSize);
  setCatSize(ui.yourCatSide, you.size);
  setCatSize(ui.opponentCatSide, opponentSize);
  ui.roundNumber.textContent = String(state.round);
  ui.roundTarget.textContent = `${state.eliminationSize}% 时出局`;
  setOnline(ui.yourOnline, true);
  setOpponentOnline(ui.opponentOnline, opponent);
  ui.opponentTag.textContent = isPve ? '电脑' : '对手';

  if (app.pendingAction && (you.choice || state.phase !== 'playing')) app.pendingAction = null;

  const actionYou = reveal ? you.choice : null;
  const actionOpponent = reveal && opponent ? opponent.choice : null;
  setCatAction(ui.yourCatSide, ui.yourSpeech, actionYou);
  setCatAction(ui.opponentCatSide, ui.opponentSpeech, actionOpponent);
  ui.yourCatSide.classList.toggle('is-ready', state.phase === 'playing' && Boolean(you.choice));
  ui.opponentCatSide.classList.toggle(
    'is-ready',
    state.phase === 'playing' && Boolean(opponent && opponent.ready)
  );

  ui.waitingPanel.hidden = state.phase !== 'waiting';
  ui.resultOverlay.hidden = state.phase !== 'finished';
  ui.roundBanner.classList.toggle('is-countdown', state.phase === 'starting');
  ui.roundBanner.classList.remove('is-hidden');

  renderWaiting(state);
  renderBanner(state);
  renderControls(state);
  renderResult(state, previous);
  handleRevealEffects(state);
}

function renderWaiting(state) {
  if (state.phase !== 'waiting') return;
  ui.waitingPanel.hidden = false;
  ui.roundBanner.classList.add('is-hidden');
  ui.bannerTimer.hidden = true;

  if (state.inviteMode === 'internet') {
    ui.waitingHelp.textContent = '不用连接同一个网络。对方直接打开公网链接，或在大厅输入邀请码。';
    ui.waitingUrl.textContent = state.inviteUrl;
    ui.waitingUrl.title = state.inviteUrl;
  } else if (state.inviteMode === 'lan') {
    ui.waitingHelp.textContent = '让对方连接同一个 WiFi 或热点，打开游戏后输入邀请码。';
    ui.waitingUrl.textContent = state.inviteUrl;
    ui.waitingUrl.title = state.inviteUrl;
  } else {
    ui.waitingHelp.textContent = '当前还没有可分享的地址，请先连接网络或使用跨网络启动方式。';
    ui.waitingUrl.textContent = '还没检测到局域网地址，请先把电脑连上 WiFi 或热点';
    ui.waitingUrl.title = '';
  }
}

function roundMessage(state) {
  const you = state.you;
  const opponent = state.opponent;
  const rivalName = state.mode === 'pve' ? '电脑猫猫' : '对手';
  const yours = MOVE_META[you.choice];
  if (!yours || !opponent || !MOVE_META[opponent.choice]) {
    return {
      kicker: '本回合',
      title: '亮招！',
      detail: '',
    };
  }
  if (you.choice === opponent.choice) {
    return {
      kicker: '默契平局',
      title: '两只猫想到一块啦！',
      detail: `都是「${yours.label}」${yours.symbol} · 体型保持 ${you.size}% : ${opponent.size}%`,
    };
  }
  if (state.roundWinnerId === you.id) {
    return {
      kicker: '漂亮的一爪',
      title: '你拿下这一回合！',
      detail: `克制成功 · 你的体型 +10%，对手 −10%（${you.size}% : ${opponent.size}%）`,
    };
  }
  return {
    kicker: `${rivalName}拿下回合`,
    title: '这招被看穿啦',
    detail: `你缩小了 10% · 当前体型 ${you.size}% : ${opponent.size}%`,
  };
}

function renderBanner(state) {
  const you = state.you;
  const opponent = state.opponent;
  const isPve = state.mode === 'pve';
  ui.bannerTimer.hidden = true;

  switch (state.phase) {
    case 'waiting':
      return;
    case 'starting':
      ui.bannerKicker.textContent = `${isPve ? '人机挑战 · ' : ''}第 ${state.round} 回合`;
      ui.bannerTitle.textContent = isPve ? '电脑猫猫正在热身' : '准备开战！';
      ui.bannerDetail.textContent = isPve
        ? '电脑随机出招 · 谁先缩到 50% 谁出局'
        : '赢一局 +10% · 输一局 −10% · 50% 出局';
      return;
    case 'playing': {
      const opponentReady = Boolean(opponent && opponent.ready);
      const rivalName = isPve ? '电脑猫猫' : '对手';
      let title = isPve ? '选择你的招式，电脑也在等你' : '选择你的招式';
      let detail = isPve ? '电脑会随机随时出招，三个按键选一个' : '三个按键，选好就不能反悔';
      let kicker = `${isPve ? '人机挑战 · ' : ''}第 ${state.round} 回合 · 50% 出局`;
      if (!opponent || !opponent.connected) {
        title = '等对手重新连上…';
        detail = '先别急，猫窝会给对方留着位置';
      } else if (you.choice) {
        title = isPve ? '已锁定，等电脑猫猫出招' : '已锁定，等对手出招';
        detail = isPve ? '它可能在下一瞬随机亮出招式' : '你的招式藏好了，对方看不到';
        kicker = '你已经出招';
      } else if (opponentReady) {
        title = isPve ? '电脑猫猫已经出招，轮到你！' : '对手已锁定，轮到你！';
        detail = isPve ? '它藏好了招式，选一个正面迎战' : '别慌，选一个能赢的';
        kicker = isPve ? '电脑猫猫已经准备好了' : '对手已经准备好了';
      }
      ui.bannerKicker.textContent = kicker;
      ui.bannerTitle.textContent = title;
      ui.bannerDetail.textContent = detail;
      return;
    }
    case 'reveal': {
      const message = roundMessage(state);
      ui.bannerKicker.textContent = message.kicker;
      ui.bannerTitle.textContent = message.title;
      ui.bannerDetail.textContent = message.detail;
      ui.bannerTimer.hidden = false;
      return;
    }
    case 'finished':
      ui.roundBanner.classList.add('is-hidden');
      return;
    default:
  }
}

function renderControls(state) {
  const you = state.you;
  const opponent = state.opponent;
  const isPve = state.mode === 'pve';
  const canAct =
    state.phase === 'playing' &&
    Boolean(opponent && opponent.connected) &&
    !you.choice &&
    !app.pendingAction;
  const selected = you.choice || app.pendingAction;

  for (const button of ui.actionButtons) {
    const move = button.dataset.action;
    button.disabled = !canAct;
    button.classList.toggle('is-selected', Boolean(selected && move === selected));
    button.classList.toggle('is-dimmed', Boolean(selected && move !== selected));
    button.setAttribute(
      'aria-pressed',
      String(Boolean(selected && move === selected))
    );
  }

  if (state.phase === 'waiting') {
    ui.controlHint.textContent = '另一只猫进门后，对战会自动开始。';
  } else if (state.phase === 'starting') {
    ui.controlHint.textContent = isPve
      ? '电脑猫猫会随机选择一个时机锁定随机招式。'
      : '磨磨爪子，马上开始第一回合。';
  } else if (state.phase === 'playing' && app.pendingAction && !you.choice) {
    ui.controlHint.textContent = '正在把你的招式送上擂台…';
  } else if (state.phase === 'playing' && you.choice) {
    ui.controlHint.textContent = isPve
      ? '招式已锁定。等电脑猫猫随机出招后，双方一起亮牌。'
      : '招式已锁定。等对手也出招，双方会同时亮牌。';
  } else if (state.phase === 'playing' && opponent && !opponent.connected) {
    ui.controlHint.textContent = '对手暂时离线，重连后会继续这一回合。';
  } else if (state.phase === 'playing') {
    ui.controlHint.textContent = isPve
      ? '电脑可能正在出招。选好后立刻锁定，也可以用 1、2、3。'
      : '选择后立刻锁定。电脑端也可以按 1、2、3 出招。';
  } else if (state.phase === 'reveal') {
    ui.controlHint.textContent = '亮招中——看看是谁的猫爪更胜一筹。';
  } else if (state.phase === 'finished') {
    ui.controlHint.textContent = '本场结束。双方都点“再来一局”就重新开打。';
  }
}

function renderResult(state, previous) {
  if (state.phase !== 'finished') {
    ui.resultOverlay.hidden = true;
    return;
  }
  ui.resultOverlay.hidden = false;
  ui.rematchButton.classList.remove('is-loading');
  ui.rematchButton.disabled = false;
  const won = state.matchWinnerId === state.you.id;
  const isPve = state.mode === 'pve';
  ui.resultOverlay.classList.toggle('is-loss', !won);
  ui.resultEyebrow.textContent = isPve
    ? won
      ? '人机挑战胜利'
      : '人机挑战结束'
    : won
      ? '本场最佳猫猫'
      : '就差一点点';
  ui.resultTitle.textContent = won ? '你赢啦！' : '惜败一爪';
  ui.resultDetail.textContent = won
    ? isPve
      ? '你把随机猫猫缩到了 50%，自己成为全场最大的猫！'
      : '你把对手缩到了 50%，这一窝由最大只的猫坐庄！'
    : isPve
      ? '你的猫猫缩到了 50%。再来一局，把体型赢回来。'
      : '你的猫猫缩到了 50%。再来一局，把场子找回来。';
  ui.finalYourName.textContent = state.you.name;
  ui.finalOpponentName.textContent = state.opponent ? state.opponent.name : '对手';
  ui.finalYourScore.textContent = `${state.you.size}%`;
  ui.finalOpponentScore.textContent = `${state.opponent ? state.opponent.size : 0}%`;

  if (state.you.rematchReady) {
    ui.rematchButton.disabled = true;
    ui.rematchButton.classList.add('is-waiting');
    $('span', ui.rematchButton).textContent = '等对手回应';
    ui.rematchStatus.textContent = state.opponent && state.opponent.rematchReady
      ? '双方都准备好了，马上重新开打…'
      : isPve
        ? '电脑猫猫正在重新热身…'
        : '已向对手发出再战邀请，等对方点“再来一局”。';
  } else if (state.opponent && state.opponent.rematchReady) {
    $('span', ui.rematchButton).textContent = '接受再战';
    ui.rematchStatus.textContent = isPve
      ? '电脑猫猫已经等你再战一局啦！'
      : '对手已经等你再战一局啦！';
  } else {
    $('span', ui.rematchButton).textContent = '再来一局';
    ui.rematchStatus.textContent = isPve
      ? '重新开局，电脑猫猫仍会随机随时出招'
      : '双方都点“再来一局”后重新开打';
  }

  if (previous && previous.phase !== 'finished' && won) spawnConfetti(state);
}

function revealKey(state) {
  return [
    state.round,
    state.matchWinnerId || 'round',
    state.you.choice || '',
    state.opponent ? state.opponent.choice || '' : '',
  ].join('|');
}

function handleRevealEffects(state) {
  if (state.phase !== 'reveal' && state.phase !== 'finished') {
    app.lastRevealKey = '';
    return;
  }
  const key = revealKey(state);
  if (key === app.lastRevealKey) return;
  app.lastRevealKey = key;

  if (state.phase === 'reveal') {
    window.setTimeout(() => {
      if (!app.state || app.lastRevealKey !== key) return;
      if (state.roundWinnerId === null) playSound('draw');
      else playSound(state.roundWinnerId === state.you.id ? 'win' : 'lose');
    }, 260);
  }
}

function spawnConfetti(state) {
  const key = `${state.round}:${state.matchWinnerId}`;
  if (app.confettiMatch === key) return;
  app.confettiMatch = key;
  const colors = ['#ff6f5f', '#f6bd3f', '#52bfae', '#7ab9db', '#fffdf8'];
  const fragment = document.createDocumentFragment();
  for (let index = 0; index < 48; index += 1) {
    const piece = document.createElement('i');
    piece.className = 'confetti';
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = colors[index % colors.length];
    piece.style.setProperty('--duration', `${1.8 + Math.random() * 1.8}s`);
    piece.style.setProperty('--delay', `${Math.random() * 0.55}s`);
    piece.style.setProperty('--drift', `${-90 + Math.random() * 180}px`);
    piece.style.setProperty('--turn', `${360 + Math.random() * 720}deg`);
    piece.style.transform = `rotate(${Math.random() * 90}deg)`;
    fragment.appendChild(piece);
  }
  ui.confettiLayer.replaceChildren(fragment);
  window.setTimeout(() => ui.confettiLayer.replaceChildren(), 4200);
}

function updateClock() {
  const state = app.state;
  if (!state || !state.phaseEndsAt) return;
  const remaining = Math.max(0, state.phaseEndsAt - (Date.now() - app.serverOffset));

  if (state.phase === 'starting') {
    ui.bannerTitle.textContent = remaining > 0 ? String(Math.ceil(remaining / 1000)) : '开打！';
  }

  if (state.phase === 'reveal') {
    const ratio = Math.max(0, Math.min(1, remaining / app.phaseTotal));
    ui.bannerTimerFill.style.transform = `scaleX(${ratio})`;
  }
}

async function chooseMove(move) {
  const state = app.state;
  const session = app.session;
  if (
    !state ||
    !session ||
    state.phase !== 'playing' ||
    !state.opponent ||
    !state.opponent.connected ||
    state.you.choice ||
    app.pendingAction
  ) {
    return;
  }
  app.pendingAction = move;
  playClick(280 + ['hiss', 'laowu', 'oneige'].indexOf(move) * 45);
  if ('vibrate' in navigator) navigator.vibrate(18);
  renderControls(state);
  try {
    await api('/api/action', {
      code: session.code,
      token: session.token,
      type: 'move',
      move,
    });
  } catch (error) {
    if (app.pendingAction === move) app.pendingAction = null;
    if (app.state) renderControls(app.state);
    showToast(error.message || '出招失败，请再试一次');
  }
}

async function createRoom(mode = 'pvp') {
  ui.lobbyError.textContent = '';
  const name = ui.playerName.value.trim();
  writeStorage('catClashName', name);
  const isPve = mode === 'pve';
  const button = isPve ? ui.aiButton : ui.createRoomButton;
  setButtonLoading(button, true);
  try {
    const credentials = await api('/api/create', { name, mode });
    const session = {
      ...credentials,
      name: name || (isPve ? '猫猫玩家' : '橘猫一号'),
      mode,
    };
    saveIdentity(session);
    connectSession(session);
  } catch (error) {
    ui.lobbyError.textContent = error.message || (isPve ? '召唤电脑猫猫失败' : '创建猫窝失败');
  } finally {
    setButtonLoading(button, false);
  }
}

async function joinRoom() {
  ui.lobbyError.textContent = '';
  const code = extractRoomCode(ui.inviteCodeInput.value);
  ui.inviteCodeInput.value = code;
  if (code.length !== 4) {
    ui.lobbyError.textContent = '请输入完整的 4 位邀请码';
    ui.inviteCodeInput.focus();
    return;
  }
  const name = ui.playerName.value.trim();
  writeStorage('catClashName', name);
  setButtonLoading(ui.joinRoomButton, true);
  try {
    const credentials = await api('/api/join', { code, name });
    const session = {
      ...credentials,
      name: name || '奶牛二号',
    };
    saveIdentity(session);
    connectSession(session);
  } catch (error) {
    ui.lobbyError.textContent = error.message || '加入猫窝失败';
  } finally {
    setButtonLoading(ui.joinRoomButton, false);
  }
}

async function leaveCurrentRoom({ ask = false } = {}) {
  if (!app.session) return;
  if (ask && !window.confirm('要离开当前猫窝吗？对手会回到等待状态。')) return;
  const session = app.session;
  removeStorage(identityKey(session.code));
  try {
    await api(
      '/api/action',
      {
        code: session.code,
        token: session.token,
        type: 'leave',
      },
      { keepalive: true }
    );
  } catch {
    // Returning to the lobby locally is still useful if the server is offline.
  }
  showLobby({
    message: '已离开猫窝。可以新建一个，或输入别的邀请码。',
  });
}

async function rematch() {
  const state = app.state;
  const session = app.session;
  if (!state || !session || state.phase !== 'finished' || state.you.rematchReady) return;
  playClick(360);
  ui.rematchButton.classList.add('is-loading');
  ui.rematchButton.disabled = true;
  $('span', ui.rematchButton).textContent =
    state.mode === 'pve' ? '电脑正在热身' : '发送邀请中';
  try {
    await api('/api/action', {
      code: session.code,
      token: session.token,
      type: 'rematch',
    });
  } catch (error) {
    ui.rematchButton.classList.remove('is-loading');
    ui.rematchButton.disabled = false;
    $('span', ui.rematchButton).textContent = '再来一局';
    showToast(error.message || '暂时不能重新开始');
  }
}

async function copyText(text, successMessage) {
  let copied = false;
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      copied = true;
    }
  } catch {
    copied = false;
  }

  if (!copied) {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    try {
      copied = document.execCommand('copy');
    } catch {
      copied = false;
    }
    textarea.remove();
  }

  showToast(copied ? successMessage : '复制失败，请手动记下邀请码');
}

function inviteText() {
  const state = app.state;
  const session = app.session;
  if (!state || !session) return '';
  return `来玩猫猫拳！\n邀请码：${state.code}\n打开：${state.inviteUrl}\n（连接同一个 WiFi 或热点）`;
}

function openRules() {
  ui.rulesModal.hidden = false;
  document.body.style.overflow = 'hidden';
  const close = $('.modal-close', ui.rulesModal);
  close?.focus();
}

function closeRules() {
  ui.rulesModal.hidden = true;
  document.body.style.overflow = '';
  ui.rulesButton.focus();
}

function updateSoundButton() {
  ui.soundButton.classList.toggle('is-muted', app.muted);
  ui.soundButton.setAttribute('aria-label', app.muted ? '打开声音' : '关闭声音');
  ui.soundButton.title = app.muted ? '打开声音' : '关闭声音';
}

function audio() {
  if (app.audioContext) return app.audioContext;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  try {
    app.audioContext = new AudioContextClass();
  } catch {
    app.audioContext = null;
  }
  return app.audioContext;
}

function tone(context, frequency, start, duration, type = 'sine', volume = 0.06) {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

function playToneSequence(notes) {
  if (app.muted) return;
  const context = audio();
  if (!context) return;
  if (context.state === 'suspended') context.resume().catch(() => {});
  const now = context.currentTime;
  notes.forEach(([frequency, offset, duration, type, volume]) => {
    tone(context, frequency, now + offset, duration, type, volume);
  });
}

function playClick(frequency = 320) {
  playToneSequence([[frequency, 0, 0.07, 'triangle', 0.035]]);
}

function playSound(type) {
  if (type === 'win') {
    playToneSequence([
      [392, 0, 0.12, 'triangle', 0.055],
      [523.25, 0.1, 0.14, 'triangle', 0.06],
      [659.25, 0.22, 0.2, 'triangle', 0.065],
    ]);
  } else if (type === 'lose') {
    playToneSequence([
      [330, 0, 0.13, 'sine', 0.05],
      [277.18, 0.12, 0.15, 'sine', 0.045],
      [220, 0.28, 0.22, 'sine', 0.04],
    ]);
  } else {
    playToneSequence([
      [293.66, 0, 0.12, 'triangle', 0.045],
      [293.66, 0.14, 0.16, 'triangle', 0.045],
    ]);
  }
}

function bindEvents() {
  ui.createRoomButton.addEventListener('click', () => createRoom('pvp'));
  ui.aiButton.addEventListener('click', () => createRoom('pve'));
  ui.joinRoomButton.addEventListener('click', joinRoom);
  ui.inviteCodeInput.addEventListener('input', () => {
    ui.inviteCodeInput.value = extractRoomCode(ui.inviteCodeInput.value);
    ui.lobbyError.textContent = '';
  });
  ui.inviteCodeInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') joinRoom();
  });
  ui.playerName.addEventListener('input', () => {
    ui.nameCount.textContent = `${ui.playerName.value.length}/8`;
  });

  for (const button of ui.actionButtons) {
    button.addEventListener('click', () => chooseMove(button.dataset.action));
    button.addEventListener('animationend', () => button.classList.remove('is-pressed'));
  }

  ui.rulesButton.addEventListener('click', openRules);
  for (const closer of $$('[data-close-modal="rulesModal"]')) {
    closer.addEventListener('click', closeRules);
  }
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !ui.rulesModal.hidden) {
      closeRules();
      return;
    }
    const target = event.target;
    const typing =
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target?.isContentEditable;
    if (typing || ui.gameShell.hidden || !ui.rulesModal.hidden) return;
    const keyMap = {
      '1': 'hiss',
      '2': 'laowu',
      '3': 'oneige',
      a: 'hiss',
      s: 'laowu',
      d: 'oneige',
      A: 'hiss',
      S: 'laowu',
      D: 'oneige',
    };
    const move = keyMap[event.key];
    if (!move) return;
    event.preventDefault();
    const button = ui.actionButtons.find((candidate) => candidate.dataset.action === move);
    button?.classList.add('is-pressed');
    chooseMove(move);
    setTimeout(() => button?.classList.remove('is-pressed'), 140);
  });

  ui.soundButton.addEventListener('click', () => {
    app.muted = !app.muted;
    writeStorage('catClashMuted', app.muted ? '1' : '0');
    updateSoundButton();
    if (!app.muted) playClick(420);
  });

  const copyInvite = () => copyText(inviteText(), '邀请链接和邀请码已复制');
  ui.copyInviteButton.addEventListener('click', copyInvite);
  ui.inviteCodeLarge.addEventListener('click', copyInvite);
  ui.copyCodeButton.addEventListener('click', copyInvite);
  ui.cancelRoomButton.addEventListener('click', () => leaveCurrentRoom());
  ui.leaveResultButton.addEventListener('click', () => leaveCurrentRoom());
  ui.rematchButton.addEventListener('click', rematch);
  ui.returnFromOffline.addEventListener('click', () => {
    if (app.session) removeStorage(identityKey(app.session.code));
    showLobby({ message: '已退出离线房间，可以重新创建或加入。' });
  });
  ui.brandButton.addEventListener('click', () => {
    if (!ui.gameShell.hidden) leaveCurrentRoom({ ask: true });
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && app.state) updateClock();
  });
}

async function loadNetworkInfo() {
  try {
    const response = await fetch('/api/info', { cache: 'no-store' });
    if (!response.ok) return;
    const info = await response.json();
    const isPublic = info.publicAccess || info.inviteMode === 'internet';
    ui.networkNote.classList.toggle('is-public', isPublic);
    ui.networkNoteText.textContent = isPublic
      ? '跨网络入口已开启：不同 WiFi、手机流量也能实时对战'
      : '当前为局域网模式 · 跨网络对战请双击 share.bat 启动';
  } catch {
    // Keep the local-network default when the short info request fails.
  }
}

function boot() {
  installCatArt();
  bindEvents();
  updateSoundButton();
  loadNetworkInfo();

  const savedName = readStorage('catClashName') || '';
  ui.playerName.value = savedName.slice(0, 8);
  ui.nameCount.textContent = `${ui.playerName.value.length}/8`;

  const params = new URLSearchParams(window.location.search);
  const requestedCode = extractRoomCode(params.get('room') || '');
  if (requestedCode.length === 4) {
    const saved = loadIdentity(requestedCode);
    if (saved) {
      connectSession(saved);
      return;
    }
    ui.inviteCodeInput.value = requestedCode;
    ui.lobbyError.textContent = '输入一个猫名，加入这只猫猫的猫窝。';
    setTimeout(() => ui.playerName.focus(), 80);
  }
}

boot();
