(function startTeacherTools(global) {
  const App = global.EmotionRadioApp;
  const { el, emotions, state, storage } = App;
  const MAX_STORIES = 12;
  const RETENTION_DAYS = 7;
  const TEACHER_SESSION_KEY = 'emotion-radio-teacher-session-v1';

  function makeAction(label, className, handler) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.textContent = label;
    button.addEventListener('click', handler);
    return button;
  }

  function createStoryCard(story, teacherView) {
    const emotion = emotions[story.emotionKey] || emotions.joy;
    const card = document.createElement('article');
    card.className = 'story-card';
    const header = document.createElement('div');
    header.className = 'story-card-header';
    const main = document.createElement('div');
    const meta = document.createElement('div');
    meta.className = 'story-meta';
    const emotionBadge = document.createElement('span');
    emotionBadge.className = 'emotion-badge';
    emotionBadge.style.background = emotion.surface;
    emotionBadge.textContent = `${emotion.emoji} ${emotion.label}`;
    const status = document.createElement('span');
    status.className = `status-chip status-${story.status}`;
    status.textContent = { pending: '승인 대기', approved: '방송 중', rejected: '반려됨' }[story.status] || '확인 필요';
    const date = document.createElement('span');
    date.className = 'story-date';
    date.textContent = formatDate(story.createdAt);
    meta.append(emotionBadge, status, date);
    const title = document.createElement('h3');
    title.className = 'story-title';
    title.textContent = story.title;
    const owner = document.createElement('p');
    owner.className = 'story-owner';
    owner.textContent = `${story.alias}의 마음 방송`;
    main.append(meta, title, owner);
    header.appendChild(main);
    card.appendChild(header);
    if (story.sentence) {
      const sentence = document.createElement('p');
      sentence.className = 'story-sentence';
      sentence.textContent = story.sentence;
      card.appendChild(sentence);
    }
    if (story.audioDataUrl) {
      const audio = document.createElement('audio');
      audio.controls = true;
      audio.src = story.audioDataUrl;
      card.appendChild(audio);
    } else {
      const fallback = document.createElement('p');
      fallback.className = 'privacy-note';
      fallback.textContent = '📝 글·그림 또는 교사 낭독으로 표현한 방송이에요.';
      card.appendChild(fallback);
    }
    if (story.fallbackNote) {
      const note = document.createElement('p');
      note.className = 'story-owner';
      note.textContent = `그림·글 메모: ${story.fallbackNote}`;
      card.appendChild(note);
    }
    if (teacherView) card.appendChild(createTeacherActions(story));
    return card;
  }

  function createTeacherActions(story) {
    const actions = document.createElement('div');
    actions.className = 'teacher-actions';
    if (story.status === 'pending') {
      actions.appendChild(makeAction('✅ 승인', 'small-action button-mint gi-pulse', () => updateStoryStatus(story.id, 'approved')));
    } else if (story.status === 'approved') {
      actions.appendChild(makeAction('↩ 승인 대기로', 'small-action', () => updateStoryStatus(story.id, 'pending')));
    } else {
      actions.appendChild(makeAction('🔎 다시 검토', 'small-action button-sun', () => updateStoryStatus(story.id, 'pending')));
    }
    actions.appendChild(makeAction('🗑️ 삭제', 'small-action danger', () => deleteStory(story.id)));
    return actions;
  }

  function renderTeacherStories() {
    if (!state.teacherUnlocked) return;
    const visible = state.teacherFilter === 'all'
      ? state.stories
      : state.stories.filter((story) => story.status === state.teacherFilter);
    el.teacherStoryList.innerHTML = '';
    if (visible.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = '이 조건에 맞는 방송이 없어요.';
      el.teacherStoryList.appendChild(empty);
    } else {
      visible.forEach((story) => el.teacherStoryList.appendChild(createStoryCard(story, true)));
    }
    el.pendingCount.textContent = state.stories.filter((story) => story.status === 'pending').length;
    el.approvedCount.textContent = state.stories.filter((story) => story.status === 'approved').length;
    el.totalCount.textContent = state.stories.length;
  }

  function persistTeacherStories() {
    if (!storage.saveStories(state.stories)) {
      App.showHelper('브라우저 저장 공간이 가득 찼어요. 방송을 정리해 주세요.');
      return false;
    }
    return true;
  }

  function updateStoryStatus(id, status) {
    if (!state.teacherUnlocked) return;
    state.stories = state.stories.map((story) => (story.id === id ? { ...story, status } : story));
    persistTeacherStories();
    App.renderStories();
  }

  function deleteStory(id) {
    if (!state.teacherUnlocked || !global.confirm('이 방송을 삭제할까요? 삭제한 음성은 되돌릴 수 없어요.')) return;
    state.stories = state.stories.filter((story) => story.id !== id);
    persistTeacherStories();
    App.renderStories();
  }

  function clearTodayStories() {
    if (!state.teacherUnlocked) return;
    const count = state.stories.filter((story) => isToday(story.createdAt)).length;
    if (!count || !global.confirm(`오늘 방송 ${count}개를 삭제할까요?`)) return;
    state.stories = state.stories.filter((story) => !isToday(story.createdAt));
    persistTeacherStories();
    App.renderStories();
  }

  function clearAllStories() {
    if (!state.teacherUnlocked || !state.stories.length) return;
    if (!global.confirm(`방송 ${state.stories.length}개를 모두 삭제할까요?`)) return;
    state.stories = [];
    persistTeacherStories();
    App.renderStories();
  }

  function updateStorageInfo() {
    const bytes = new Blob([JSON.stringify(state.stories)]).size;
    const mb = (bytes / 1024 / 1024).toFixed(2);
    el.storageInfo.textContent = `이 브라우저에만 저장 · ${RETENTION_DAYS}일 보관 · 최대 ${MAX_STORIES}개 · 현재 약 ${mb}MB`;
  }

  function cleanExpiredStories() {
    const cutoff = Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000;
    const before = state.stories.length;
    state.stories = state.stories.filter((story) => {
      const createdAt = new Date(story.createdAt).getTime();
      return Number.isNaN(createdAt) || createdAt >= cutoff;
    });
    const removed = before - state.stories.length;
    if (removed > 0) {
      storage.saveStories(state.stories);
      el.cleanupNotice.textContent = `보관 기간이 지난 방송 ${removed}개를 정리했어요.`;
    }
  }

  function isToday(value) {
    const date = new Date(value);
    const now = new Date();
    return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() && date.getDate() === now.getDate();
  }

  function formatDate(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '방금 전';
    return new Intl.DateTimeFormat('ko-KR', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(date);
  }

  function renderTeacherAccess() {
    el.teacherLocked.hidden = state.teacherUnlocked;
    el.teacherUnlocked.hidden = !state.teacherUnlocked;
    el.teacherModeButton.textContent = state.teacherUnlocked ? '🔒 교사 모드 잠그기' : '🔐 교사 모드';
    if (state.teacherUnlocked) renderTeacherStories();
  }

  function hasTeacherSession() {
    try {
      return global.sessionStorage.getItem(TEACHER_SESSION_KEY) === '1' && Boolean(storage.loadPinRecord());
    } catch (error) {
      return false;
    }
  }

  function setTeacherSession(unlocked) {
    try {
      if (unlocked) global.sessionStorage.setItem(TEACHER_SESSION_KEY, '1');
      else global.sessionStorage.removeItem(TEACHER_SESSION_KEY);
    } catch (error) {
      // Refreshing the page will lock the local tools when sessionStorage is unavailable.
    }
    state.teacherUnlocked = unlocked;
    renderTeacherAccess();
  }

  function openTeacherAuth() {
    const hasPin = Boolean(storage.loadPinRecord());
    state.authMode = hasPin ? 'login' : 'setup';
    el.authDialogTitle.textContent = hasPin ? '교사 모드 잠금 해제' : '이 기기의 교사 PIN 만들기';
    el.authDialogDescription.textContent = hasPin
      ? '이 브라우저에 저장한 교사 PIN을 입력해 주세요.'
      : '4~8자리 숫자로 정해 주세요. 이 PIN은 이 브라우저에서만 사용됩니다.';
    el.pinConfirmField.hidden = hasPin;
    el.authSubmitButton.textContent = hasPin ? '교사 모드 열기' : 'PIN 저장하고 열기';
    el.pinInput.value = '';
    el.pinConfirmInput.value = '';
    el.authError.textContent = '';
    el.teacherAuthDialog.hidden = false;
    document.body.classList.add('modal-open');
    global.setTimeout(() => el.pinInput.focus(), 0);
  }

  function closeTeacherAuth() {
    el.teacherAuthDialog.hidden = true;
    document.body.classList.remove('modal-open');
  }

  async function submitTeacherAuth(event) {
    event.preventDefault();
    const pin = el.pinInput.value.trim();
    if (!/^\d{4,8}$/.test(pin)) {
      el.authError.textContent = 'PIN은 숫자 4~8자리로 입력해 주세요.';
      return;
    }
    if (state.authMode === 'setup') {
      if (pin !== el.pinConfirmInput.value.trim()) {
        el.authError.textContent = '두 PIN이 같지 않아요. 다시 확인해 주세요.';
        return;
      }
      const record = await storage.createPinRecord(pin);
      if (!storage.savePinRecord(record)) {
        el.authError.textContent = '이 브라우저에 PIN을 저장하지 못했어요.';
        return;
      }
    } else if (!await storage.verifyPin(pin, storage.loadPinRecord())) {
      el.authError.textContent = 'PIN이 맞지 않아요. 다시 입력해 주세요.';
      return;
    }
    closeTeacherAuth();
    setTeacherSession(true);
    el.teacherPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function lockTeacherMode() {
    setTeacherSession(false);
    el.teacherPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function resetTeacherPin() {
    if (!state.teacherUnlocked || !global.confirm('이 기기의 교사 PIN 설정을 지울까요?')) return;
    storage.clearPinRecord();
    lockTeacherMode();
  }

  function openDialog(dialog) {
    dialog.hidden = false;
    document.body.classList.add('modal-open');
  }

  function closeDialog(dialog) {
    dialog.hidden = true;
    document.body.classList.remove('modal-open');
  }

  function bindTeacherEvents() {
    el.teacherModeButton.addEventListener('click', () => (state.teacherUnlocked ? lockTeacherMode() : openTeacherAuth()));
    el.unlockTeacherButton.addEventListener('click', openTeacherAuth);
    el.lockTeacherButton.addEventListener('click', lockTeacherMode);
    el.resetPinButton.addEventListener('click', resetTeacherPin);
    el.teacherFilter.addEventListener('change', (event) => { state.teacherFilter = event.target.value; renderTeacherStories(); });
    el.clearTodayStories.addEventListener('click', clearTodayStories);
    el.clearAllStories.addEventListener('click', clearAllStories);
    el.closeTeacherAuth.addEventListener('click', closeTeacherAuth);
    el.authSubmitButton.closest('form').addEventListener('submit', submitTeacherAuth);
    el.updatesDialog.addEventListener('click', (event) => {
      if (event.target === el.updatesDialog) closeDialog(el.updatesDialog);
    });
  }

  const teacherApi = {
    closeDialog,
    closeTeacherAuth,
    createStoryCard,
    formatDate,
    openDialog,
    renderTeacherStories,
    updateStorageInfo
  };
  global.EmotionRadioTeacher = teacherApi;

  function initializeTeacher() {
    cleanExpiredStories();
    state.teacherUnlocked = hasTeacherSession();
    bindTeacherEvents();
    renderTeacherAccess();
    App.initializeCore();
    App.renderStories();
  }

  initializeTeacher();
}(window));
