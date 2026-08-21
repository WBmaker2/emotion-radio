(function startEmotionRadioApp(global) {
  const storage = global.EmotionRadioStorage;
  const MAX_RECORDING_SECONDS = 30;
  const MAX_STORIES = 12;
  const RETENTION_DAYS = 7;
  const TEACHER_SESSION_KEY = 'emotion-radio-teacher-session-v1';

  const emotions = {
    joy: {
      label: '기쁨', adjective: '기쁜', emoji: '😊', surface: 'var(--sun)', accent: 'var(--sun-strong)',
      title: '기쁨은 퐁퐁', poem: ['기쁨이 퐁퐁,', '웃음이 통통,', '내 마음 라디오가', '딩동댕 노래해요!'],
      situations: ['친구와 재미있게 놀았어요', '좋아하는 일을 해냈어요', '고마운 말을 들었어요'],
      bodySignals: ['입꼬리가 올라가요', '가슴이 따뜻해요', '몸이 가볍고 폴짝거려요'],
      helps: ['고마워라고 말해요', '친구와 함께 기뻐해요', '기쁜 마음을 그림으로 남겨요']
    },
    sad: {
      label: '슬픔', adjective: '슬픈', emoji: '😢', surface: 'var(--sky)', accent: 'var(--sky-strong)',
      title: '눈물은 또르르', poem: ['눈물이 또르르,', '마음은 살랑,', '괜찮아 한마디가', '포근히 안아 줘요!'],
      situations: ['친구와 헤어졌어요', '실수해서 속상했어요', '하고 싶은 일이 잘 안 됐어요'],
      bodySignals: ['눈물이 날 것 같아요', '어깨가 축 처져요', '가슴이 조용하고 무거워요'],
      helps: ['도와주세요라고 말해요', '잠깐 쉬고 천천히 말해요', '믿을 만한 어른에게 알려요']
    },
    surprised: {
      label: '당황', adjective: '당황한', emoji: '😳', surface: 'var(--mint)', accent: 'var(--mint-strong)',
      title: '깜짝 마음 콩콩', poem: ['깜짝 놀라 콩콩,', '눈이 동그랗고,', '천천히 숨을 쉬면', '마음도 진정돼요!'],
      situations: ['갑자기 질문을 받았어요', '처음 해 보는 일이에요', '예상하지 못한 일이 생겼어요'],
      bodySignals: ['눈이 동그래져요', '심장이 콩콩 뛰어요', '말이 잠깐 멈춰요'],
      helps: ['잠깐 생각할 시간을 말해요', '모르면 물어봐요', '천천히 다시 해 볼게요라고 말해요']
    },
    angry: {
      label: '화남', adjective: '화난', emoji: '😡', surface: 'var(--coral)', accent: 'var(--coral-strong)',
      title: '화산은 후우', poem: ['화가 보글보글,', '가슴이 쿵쿵,', '후우 하고 말하면', '마음이 차분해요.'],
      situations: ['친구가 내 물건을 가져갔어요', '내 차례를 기다리기 어려웠어요', '원하는 대로 되지 않았어요'],
      bodySignals: ['얼굴이 뜨거워져요', '주먹에 힘이 들어가요', '가슴이 쿵쿵 뛰어요'],
      helps: ['나는 지금 화가 났어라고 말해요', '잠깐 쉬고 다시 이야기해요', '도와주세요라고 요청해요']
    }
  };

  const state = {
    stories: storage.loadStories(),
    selectedEmotionKey: null,
    selectedSituation: '',
    selectedBodySignal: '',
    selectedHelp: '',
    latestAudioDataUrl: '',
    fallbackCompleted: false,
    mediaRecorder: null,
    currentStream: null,
    audioChunks: [],
    recordTimerId: 0,
    recordStartedAt: 0,
    teacherUnlocked: false,
    authMode: 'login',
    teacherFilter: 'pending'
  };

  const $ = (id) => document.getElementById(id);
  const el = {
    emotionButtons: $('emotionButtons'), emptyState: $('emptyState'), studioState: $('studioState'),
    selectedBadge: $('selectedBadge'), poemTitle: $('poemTitle'), poemLines: $('poemLines'),
    situationOptions: $('situationOptions'), bodyOptions: $('bodyOptions'), helpOptions: $('helpOptions'),
    sentencePreview: $('sentencePreview'), recordConsent: $('recordConsent'), startRecord: $('startRecord'),
    stopRecord: $('stopRecord'), playRecord: $('playRecord'), previewAudio: $('previewAudio'),
    helperMessage: $('helperMessage'), recordStatus: $('recordStatus'), recordStatusText: $('recordStatusText'),
    recordDot: $('recordDot'), recordTimer: $('recordTimer'), fallbackBox: $('fallbackBox'),
    fallbackMessage: $('fallbackMessage'), fallbackNote: $('fallbackNote'), completeFallback: $('completeFallback'),
    studentAlias: $('studentAlias'), storyTitle: $('storyTitle'), nameCheck: $('nameCheck'),
    kindCheck: $('kindCheck'), approvalCheck: $('approvalCheck'), submitStory: $('submitStory'),
    studentSubmissionNotice: $('studentSubmissionNotice'), studentStoryList: $('studentStoryList'),
    studentStoryCount: $('studentStoryCount'), storageInfo: $('storageInfo'), cleanupNotice: $('cleanupNotice'),
    teacherModeButton: $('teacherModeButton'), teacherPanel: $('teacherPanel'), teacherLocked: $('teacherLocked'),
    teacherUnlocked: $('teacherUnlocked'), unlockTeacherButton: $('unlockTeacherButton'), lockTeacherButton: $('lockTeacherButton'),
    resetPinButton: $('resetPinButton'), teacherFilter: $('teacherFilter'), teacherStoryList: $('teacherStoryList'),
    pendingCount: $('pendingCount'), approvedCount: $('approvedCount'), totalCount: $('totalCount'),
    clearTodayStories: $('clearTodayStories'), clearAllStories: $('clearAllStories'), updatesButton: $('updatesButton'),
    updatesDialog: $('updatesDialog'), closeUpdates: $('closeUpdates'), teacherAuthDialog: $('teacherAuthDialog'),
    closeTeacherAuth: $('closeTeacherAuth'), authDialogTitle: $('authDialogTitle'), authDialogDescription: $('authDialogDescription'),
    pinConfirmField: $('pinConfirmField'), pinInput: $('pinInput'), pinConfirmInput: $('pinConfirmInput'),
    authError: $('authError'), authSubmitButton: $('authSubmitButton')
  };

  function showHelper(message) {
    el.helperMessage.textContent = message;
  }

  function renderEmotionButtons() {
    el.emotionButtons.innerHTML = '';
    Object.entries(emotions).forEach(([key, emotion]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'emotion-button';
      button.style.setProperty('--emotion-surface', emotion.surface);
      button.style.setProperty('--emotion-accent', emotion.accent);
      button.setAttribute('aria-pressed', String(state.selectedEmotionKey === key));
      button.innerHTML = `<span aria-hidden="true">${emotion.emoji}</span><span>${emotion.label}</span>`;
      button.addEventListener('click', () => selectEmotion(key));
      el.emotionButtons.appendChild(button);
    });
  }

  function selectEmotion(key) {
    if (state.mediaRecorder && state.mediaRecorder.state === 'recording') {
      showHelper('녹음 중에는 감정을 바꿀 수 없어요. 녹음 완료를 먼저 눌러 주세요.');
      return;
    }

    state.selectedEmotionKey = key;
    state.selectedSituation = '';
    state.selectedBodySignal = '';
    state.selectedHelp = '';
    resetRecording();
    const emotion = emotions[key];
    el.emptyState.hidden = true;
    el.studioState.hidden = false;
    el.selectedBadge.textContent = `${emotion.emoji} ${emotion.label}`;
    el.selectedBadge.style.background = emotion.surface;
    el.poemTitle.textContent = emotion.title;
    el.poemLines.innerHTML = emotion.poem.map((line) => `<span class="poem-line">${line}</span>`).join('');
    renderLearningChoices();
    showHelper('상황, 몸의 느낌, 도움 말을 하나씩 골라 보세요.');
    renderEmotionButtons();
    refreshActionStates();
  }

  function renderChoiceGroup(container, options, selectedValue, onSelect) {
    container.innerHTML = '';
    options.forEach((option) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'option-button';
      button.textContent = option;
      button.setAttribute('aria-pressed', String(selectedValue === option));
      button.addEventListener('click', () => onSelect(option));
      container.appendChild(button);
    });
  }

  function renderLearningChoices() {
    const emotion = emotions[state.selectedEmotionKey];
    if (!emotion) return;
    renderChoiceGroup(el.situationOptions, emotion.situations, state.selectedSituation, (value) => {
      state.selectedSituation = value;
      renderLearningChoices();
      updateSentence();
    });
    renderChoiceGroup(el.bodyOptions, emotion.bodySignals, state.selectedBodySignal, (value) => {
      state.selectedBodySignal = value;
      renderLearningChoices();
      updateSentence();
    });
    renderChoiceGroup(el.helpOptions, emotion.helps, state.selectedHelp, (value) => {
      state.selectedHelp = value;
      renderLearningChoices();
      updateSentence();
    });
  }

  function getSentence() {
    const emotion = emotions[state.selectedEmotionKey];
    if (!emotion || !state.selectedSituation || !state.selectedBodySignal || !state.selectedHelp) {
      return '상황·몸의 느낌·도움 말을 모두 고르면 내 마음 한 문장이 완성돼요.';
    }
    return `나는 ${emotion.adjective} 마음이 들었어요. ${state.selectedSituation}. 그때 몸에서 “${state.selectedBodySignal}” 신호가 왔어요. 그래서 “${state.selectedHelp}”라고 말해 볼래요.`;
  }

  function updateSentence() {
    el.sentencePreview.textContent = getSentence();
    refreshActionStates();
  }

  function hasLearningChoices() {
    return Boolean(state.selectedEmotionKey && state.selectedSituation && state.selectedBodySignal && state.selectedHelp);
  }

  function setRecorderStatus(text, color, recording) {
    el.recordStatusText.textContent = text;
    el.recordDot.style.background = color;
    el.recordDot.classList.toggle('recording-pulse', recording);
    el.recordStatus.style.borderColor = color;
    el.recordTimer.classList.toggle('hidden', !recording);
  }

  function refreshActionStates() {
    const canRecord = hasLearningChoices() && el.recordConsent.checked && !state.mediaRecorder;
    const canSubmit = hasLearningChoices() && (state.latestAudioDataUrl || state.fallbackCompleted)
      && el.nameCheck.checked && el.kindCheck.checked && el.approvalCheck.checked;
    el.startRecord.disabled = !canRecord;
    el.startRecord.classList.toggle('gi-pulse', canRecord);
    el.submitStory.classList.toggle('gi-pulse', canSubmit);
    el.completeFallback.classList.toggle('gi-pulse', hasLearningChoices() && !state.fallbackCompleted);
  }

  function getSupportedMimeType() {
    const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
    return types.find((type) => global.MediaRecorder.isTypeSupported(type)) || '';
  }

  async function startRecording() {
    if (!hasLearningChoices()) {
      showHelper('상황, 몸의 느낌, 도움 말을 먼저 골라 주세요.');
      return;
    }
    if (!el.recordConsent.checked) {
      showHelper('녹음 전 약속을 확인해 주세요.');
      el.recordConsent.focus();
      return;
    }
    if (!global.navigator.mediaDevices || !global.MediaRecorder) {
      showFallback('이 브라우저에서는 녹음 기능을 사용할 수 없어요. 아래 대체 활동으로 이어 가세요.');
      return;
    }

    try {
      stopActiveStream();
      const stream = await global.navigator.mediaDevices.getUserMedia({ audio: true });
      state.currentStream = stream;
      state.audioChunks = [];
      state.latestAudioDataUrl = '';
      state.fallbackCompleted = false;
      const mimeType = getSupportedMimeType();
      const recorder = mimeType ? new global.MediaRecorder(stream, { mimeType }) : new global.MediaRecorder(stream);
      state.mediaRecorder = recorder;
      recorder.addEventListener('dataavailable', (event) => {
        if (event.data.size > 0) state.audioChunks.push(event.data);
      });
      recorder.addEventListener('stop', () => finishRecording(recorder));
      recorder.start();
      startRecordTimer();
      el.startRecord.disabled = true;
      el.stopRecord.disabled = false;
      el.playRecord.disabled = true;
      setRecorderStatus('녹음 중', 'var(--danger)', true);
      showHelper(`지금 녹음하고 있어요. ${MAX_RECORDING_SECONDS}초 안에 천천히 읽어 주세요.`);
      refreshActionStates();
    } catch (error) {
      stopRecordTimer();
      stopActiveStream();
      state.mediaRecorder = null;
      setRecorderStatus('마이크 확인 필요', 'var(--danger)', false);
      showFallback('마이크 권한을 사용할 수 없어요. 글·그림·교사 낭독 활동으로 이어 가세요.');
      refreshActionStates();
    }
  }

  async function finishRecording(recorder) {
    const audioBlob = new Blob(state.audioChunks, { type: recorder.mimeType || 'audio/webm' });
    state.latestAudioDataUrl = await blobToDataUrl(audioBlob);
    state.mediaRecorder = null;
    el.previewAudio.src = state.latestAudioDataUrl;
    el.previewAudio.classList.remove('hidden');
    el.playRecord.disabled = false;
    el.stopRecord.disabled = true;
    setRecorderStatus('미리 듣기 준비', 'var(--mint-strong)', false);
    stopRecordTimer();
    stopActiveStream();
    showHelper('내 목소리를 들어 본 뒤, 다시 녹음하거나 게시 전 약속을 확인해 보세요.');
    refreshActionStates();
  }

  function stopRecording() {
    if (state.mediaRecorder && state.mediaRecorder.state === 'recording') {
      el.stopRecord.disabled = true;
      state.mediaRecorder.stop();
    }
  }

  function playRecording() {
    if (!state.latestAudioDataUrl) {
      showHelper('먼저 목소리를 녹음해 주세요.');
      return;
    }
    el.previewAudio.currentTime = 0;
    el.previewAudio.play().catch(() => showHelper('재생 버튼을 한 번 더 눌러 보세요.'));
  }

  function startRecordTimer() {
    state.recordStartedAt = Date.now();
    el.recordTimer.textContent = '00:00';
    global.clearInterval(state.recordTimerId);
    state.recordTimerId = global.setInterval(() => {
      const elapsed = Math.floor((Date.now() - state.recordStartedAt) / 1000);
      el.recordTimer.textContent = `${String(Math.floor(elapsed / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`;
      if (elapsed >= MAX_RECORDING_SECONDS) {
        showHelper(`${MAX_RECORDING_SECONDS}초가 되어 녹음을 자동으로 마쳤어요.`);
        stopRecording();
      }
    }, 250);
  }

  function stopRecordTimer() {
    global.clearInterval(state.recordTimerId);
    state.recordTimerId = 0;
  }

  function stopActiveStream() {
    if (!state.currentStream) return;
    state.currentStream.getTracks().forEach((track) => track.stop());
    state.currentStream = null;
  }

  function resetRecording(hideFallback = true) {
    if (state.mediaRecorder && state.mediaRecorder.state === 'recording') state.mediaRecorder.stop();
    state.mediaRecorder = null;
    stopRecordTimer();
    stopActiveStream();
    state.latestAudioDataUrl = '';
    state.fallbackCompleted = false;
    el.previewAudio.removeAttribute('src');
    el.previewAudio.classList.add('hidden');
    el.playRecord.disabled = true;
    el.stopRecord.disabled = true;
    if (hideFallback) el.fallbackBox.hidden = true;
    setRecorderStatus('준비 완료', 'var(--muted)', false);
  }

  function showFallback(message) {
    el.fallbackMessage.textContent = message;
    el.fallbackBox.hidden = false;
    showHelper(message);
  }

  function completeFallbackActivity() {
    if (!hasLearningChoices()) {
      showHelper('대체 활동 전에도 상황, 몸의 느낌, 도움 말을 골라 주세요.');
      return;
    }
    state.fallbackCompleted = true;
    el.fallbackMessage.textContent = '대체 활동을 마쳤어요. 이제 게시 전 약속을 확인해 주세요.';
    showHelper('글·그림 또는 교사 낭독으로 활동을 마쳤어요.');
    refreshActionStates();
  }

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.addEventListener('loadend', () => resolve(reader.result));
      reader.addEventListener('error', reject);
      reader.readAsDataURL(blob);
    });
  }

  function persistStories() {
    const saved = storage.saveStories(state.stories);
    if (!saved) showHelper('브라우저 저장 공간이 가득 찼어요. 선생님 모드에서 오래된 방송을 정리해 주세요.');
    return saved;
  }

  function submitCurrentStory() {
    if (!hasLearningChoices()) {
      showHelper('감정, 상황, 몸의 느낌, 도움 말을 모두 골라 주세요.');
      return;
    }
    if (!state.latestAudioDataUrl && !state.fallbackCompleted) {
      showHelper('목소리를 녹음하거나 대체 활동을 완료해 주세요.');
      return;
    }
    if (!el.nameCheck.checked || !el.kindCheck.checked || !el.approvalCheck.checked) {
      showHelper('게시 전 세 가지 약속을 모두 확인해 주세요.');
      return;
    }
    if (state.stories.length >= MAX_STORIES) {
      showHelper(`방송은 최대 ${MAX_STORIES}개까지 보관해요. 선생님 모드에서 먼저 정리해 주세요.`);
      return;
    }

    const story = {
      id: storage.createId(), alias: el.studentAlias.value.trim() || '익명 친구',
      title: el.storyTitle.value.trim() || `${emotions[state.selectedEmotionKey].label} 마음 방송`,
      emotionKey: state.selectedEmotionKey, situation: state.selectedSituation,
      bodySignal: state.selectedBodySignal, helpMessage: state.selectedHelp,
      sentence: getSentence(), fallbackNote: el.fallbackNote.value.trim(),
      audioDataUrl: state.latestAudioDataUrl, activityMode: state.latestAudioDataUrl ? 'voice' : 'text',
      status: 'pending', createdAt: new Date().toISOString()
    };
    state.stories = [story, ...state.stories];
    if (!persistStories()) {
      state.stories.shift();
      return;
    }
    el.studentSubmissionNotice.textContent = '제출 완료! 선생님이 확인한 뒤 친구 방송국에 나타나요.';
    el.studentSubmissionNotice.hidden = false;
    resetStudentActivity();
    renderStories();
  }

  function resetStudentActivity() {
    state.selectedEmotionKey = null;
    state.selectedSituation = '';
    state.selectedBodySignal = '';
    state.selectedHelp = '';
    resetRecording();
    el.emptyState.hidden = false;
    el.studioState.hidden = true;
    el.studentAlias.value = '';
    el.storyTitle.value = '';
    el.fallbackNote.value = '';
    [el.recordConsent, el.nameCheck, el.kindCheck, el.approvalCheck].forEach((input) => { input.checked = false; });
    renderEmotionButtons();
    refreshActionStates();
  }

  function renderStories() {
    const approved = state.stories.filter((story) => story.status === 'approved');
    el.studentStoryCount.textContent = `${approved.length}개 승인 방송`;
    el.studentStoryList.innerHTML = '';
    if (approved.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = '아직 선생님이 승인한 방송이 없어요.';
      el.studentStoryList.appendChild(empty);
    } else {
      approved.forEach((story) => el.studentStoryList.appendChild(global.EmotionRadioTeacher.createStoryCard(story, false)));
    }
    global.EmotionRadioTeacher.updateStorageInfo();
    if (state.teacherUnlocked) global.EmotionRadioTeacher.renderTeacherStories();
  }


  function bindStudentEvents() {
    el.recordConsent.addEventListener('change', refreshActionStates);
    [el.nameCheck, el.kindCheck, el.approvalCheck].forEach((input) => input.addEventListener('change', refreshActionStates));
    el.startRecord.addEventListener('click', startRecording);
    el.stopRecord.addEventListener('click', stopRecording);
    el.playRecord.addEventListener('click', playRecording);
    el.completeFallback.addEventListener('click', completeFallbackActivity);
    el.submitStory.addEventListener('click', submitCurrentStory);
    el.updatesButton.addEventListener('click', () => global.EmotionRadioTeacher.openDialog(el.updatesDialog));
    el.closeUpdates.addEventListener('click', () => global.EmotionRadioTeacher.closeDialog(el.updatesDialog));
    global.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        if (!el.updatesDialog.hidden) global.EmotionRadioTeacher.closeDialog(el.updatesDialog);
        if (!el.teacherAuthDialog.hidden) global.EmotionRadioTeacher.closeTeacherAuth();
      }
    });
    global.addEventListener('beforeunload', stopActiveStream);
  }

  function initializeCore() {
    bindStudentEvents();
    renderEmotionButtons();
    refreshActionStates();
  }

  global.EmotionRadioApp = {
    el,
    emotions,
    refreshActionStates,
    renderEmotionButtons,
    renderStories,
    showHelper,
    state,
    storage,
    initializeCore
  };
}(window));
