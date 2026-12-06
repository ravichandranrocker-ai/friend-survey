const QUESTIONS = [
  {
    id: 'name',
    number: '01',
    title: 'What is your name?',
    subtitle: 'Just your first name or whatever you like to be called.',
    type: 'text',
    placeholder: 'Type your name...',
    required: true,
  },
  {
    id: 'hasFriends',
    number: '02',
    title: 'Do you have friends in your life?',
    type: 'choice',
    options: ['Yes', 'No', 'A few'],
    required: true,
  },
  {
    id: 'friendsCount',
    number: '03',
    title: 'How many friends do you have?',
    subtitle: 'An honest estimate is completely fine.',
    type: 'number',
    quickValues: [0, 1, 2, 3, 5, 10],
    required: true,
  },
  {
    id: 'closeFriendsCount',
    number: '04',
    title: 'How many of them are you genuinely close to?',
    subtitle: 'People who truly know you beyond surface-level conversation.',
    type: 'number',
    quickValues: [0, 1, 2, 3, 5],
    required: true,
  },
  {
    id: 'hasTrustedPerson',
    number: '05',
    title: 'Do you have someone you can completely trust?',
    subtitle: 'Pick an option or write what feels true for you.',
    type: 'choice_or_text',
    options: ['Yes', 'No', 'Not completely'],
    placeholder: 'Or describe in your own words (optional)...',
    required: true,
  },
  {
    id: 'canShareWithoutFear',
    number: '06',
    title: 'Can you share your deepest thoughts and personal problems with them without fear of being judged?',
    subtitle: 'Pick an option or share honestly in your own words.',
    type: 'choice_or_text',
    options: ['Yes', 'No', 'Sometimes'],
    placeholder: 'Or describe in your own words (optional)...',
    required: true,
  },
  {
    id: 'feelsLonelyInCrowd',
    number: '07',
    title: 'Do you sometimes feel lonely, even when surrounded by people?',
    type: 'choice',
    options: ['Yes', 'No', 'Sometimes'],
    required: true,
  },
  {
    id: 'wantsGenuineFriend',
    number: '08',
    title: 'Would you like to find a genuine friend?',
    type: 'choice',
    options: ['Yes', 'No', 'Maybe'],
    required: true,
  },
  {
    id: 'wantsToShareLife',
    number: '09',
    title: 'Would you like someone with whom you can share your life experiences, happiness, sadness, and emotional burdens?',
    type: 'choice',
    options: ['Yes', 'No', 'Maybe'],
    required: true,
  },
  {
    id: 'beMyFriendAnswer',
    number: '10',
    title: 'A personal message from the creator',
    type: 'creator_message',
    options: [
      'Yes, I would like to be your friend ❤️',
      'Maybe — let’s talk first',
      'Not right now, wishing you well',
    ],
    required: true,
  },
];

const state = {
  step: -1,
  answers: {
    name: '',
    hasFriends: '',
    friendsCount: '',
    closeFriendsCount: '',
    hasTrustedPerson: '',
    canShareWithoutFear: '',
    feelsLonelyInCrowd: '',
    wantsGenuineFriend: '',
    wantsToShareLife: '',
    beMyFriendAnswer: '',
    personalNote: '',
    contactInfo: '',
  },
  submitting: false,
};

const els = {
  introScreen: document.getElementById('introScreen'),
  questionScreen: document.getElementById('questionScreen'),
  thankyouScreen: document.getElementById('thankyouScreen'),
  progressWrap: document.getElementById('progressWrap'),
  progressLabel: document.getElementById('progressLabel'),
  progressBar: document.getElementById('progressBar'),
  progressFill: document.getElementById('progressFill'),
  questionNumber: document.getElementById('questionNumber'),
  questionTitle: document.getElementById('questionTitle'),
  questionSubtitle: document.getElementById('questionSubtitle'),
  questionBody: document.getElementById('questionBody'),
  fieldError: document.getElementById('fieldError'),
  enterHint: document.getElementById('enterHint'),
  startBtn: document.getElementById('startBtn'),
  backBtn: document.getElementById('backBtn'),
  nextBtn: document.getElementById('nextBtn'),
  thankyouTitle: document.getElementById('thankyouTitle'),
  thankyouMessage: document.getElementById('thankyouMessage'),
  summaryList: document.getElementById('summaryList'),
  copySummaryBtn: document.getElementById('copySummaryBtn'),
  saveStatus: document.getElementById('saveStatus'),
  startOverBtn: document.getElementById('startOverBtn'),
};

function showError(message) {
  if (!message) {
    els.fieldError.hidden = true;
    els.fieldError.textContent = '';
    return;
  }
  els.fieldError.hidden = false;
  els.fieldError.textContent = message;
}

function updateProgress() {
  if (state.step < 0 || state.step >= QUESTIONS.length) {
    els.progressWrap.hidden = true;
    return;
  }
  els.progressWrap.hidden = false;
  const current = state.step + 1;
  const total = QUESTIONS.length;
  els.progressLabel.textContent = `Question ${current} of ${total}`;
  els.progressBar.setAttribute('aria-valuenow', String(current));
  els.progressFill.style.width = `${(current / total) * 100}%`;
}

function buildChoiceButtons(options, currentVal, onSelect) {
  const grid = document.createElement('div');
  grid.className = 'options-grid';

  options.forEach((opt, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'option-btn' + (currentVal === opt ? ' is-selected' : '');
    btn.innerHTML = `
      <span class="option-left">
        <span class="option-key">${String.fromCharCode(65 + idx)}</span>
        <span>${opt}</span>
      </span>
      <span class="option-check" aria-hidden="true">✓</span>
    `;
    btn.addEventListener('click', () => {
      grid.querySelectorAll('.option-btn').forEach((b) => b.classList.remove('is-selected'));
      btn.classList.add('is-selected');
      onSelect(opt);
    });
    grid.appendChild(btn);
  });

  return grid;
}

function renderQuestion() {
  const q = QUESTIONS[state.step];
  showError('');
  updateProgress();

  // Re-trigger gentle entrance animation
  els.questionScreen.style.animation = 'none';
  void els.questionScreen.offsetWidth;
  els.questionScreen.style.animation = '';

  els.questionNumber.textContent = q.number;
  els.questionTitle.textContent = q.title;

  if (q.subtitle) {
    els.questionSubtitle.hidden = false;
    els.questionSubtitle.textContent = q.subtitle;
  } else {
    els.questionSubtitle.hidden = true;
  }

  els.questionBody.innerHTML = '';
  els.nextBtn.innerHTML =
    state.step === QUESTIONS.length - 1
      ? 'Send my response <span class="arrow" aria-hidden="true">❤️</span>'
      : 'Continue <span class="arrow" aria-hidden="true">→</span>';

  els.enterHint.style.display = q.type === 'creator_message' ? 'none' : '';

  if (q.type === 'text') {
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'text-input';
    input.placeholder = q.placeholder || '';
    input.value = state.answers[q.id] || '';
    input.maxLength = 120;
    input.autocomplete = 'name';
    input.addEventListener('input', (e) => {
      state.answers[q.id] = e.target.value;
      showError('');
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        goNext();
      }
    });
    els.questionBody.appendChild(input);
    requestAnimationFrame(() => input.focus());
  } else if (q.type === 'number') {
    const input = document.createElement('input');
    input.type = 'number';
    input.min = '0';
    input.max = '9999';
    input.inputMode = 'numeric';
    input.className = 'number-input';
    input.placeholder = '0';
    input.value = state.answers[q.id] !== '' ? String(state.answers[q.id]) : '';

    const chips = document.createElement('div');
    chips.className = 'quick-chips';

    const syncChips = (val) => {
      chips.querySelectorAll('.chip-btn').forEach((chip) => {
        chip.classList.toggle('is-selected', val !== '' && Number(val) === Number(chip.dataset.val));
      });
    };

    q.quickValues.forEach((num) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'chip-btn';
      chip.dataset.val = String(num);
      chip.textContent = String(num);
      chip.addEventListener('click', () => {
        input.value = String(num);
        state.answers[q.id] = num;
        syncChips(num);
        showError('');
      });
      chips.appendChild(chip);
    });

    input.addEventListener('input', (e) => {
      const val = e.target.value;
      state.answers[q.id] = val === '' ? '' : Number(val);
      syncChips(val);
      showError('');
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        goNext();
      }
    });

    syncChips(input.value);
    els.questionBody.appendChild(input);
    els.questionBody.appendChild(chips);
    requestAnimationFrame(() => input.focus());
  } else if (q.type === 'choice') {
    const grid = buildChoiceButtons(q.options, state.answers[q.id], (choice) => {
      state.answers[q.id] = choice;
      showError('');
    });
    els.questionBody.appendChild(grid);
  } else if (q.type === 'choice_or_text') {
    const current = state.answers[q.id] || '';
    const isPreset = q.options.includes(current);
    const customInput = document.createElement('input');
    customInput.type = 'text';
    customInput.className = 'text-input';
    customInput.placeholder = q.placeholder || '';
    customInput.maxLength = 120;
    customInput.value = isPreset ? '' : current;

    const grid = buildChoiceButtons(q.options, isPreset ? current : '', (choice) => {
      state.answers[q.id] = choice;
      customInput.value = '';
      showError('');
    });

    customInput.addEventListener('input', (e) => {
      const val = e.target.value;
      state.answers[q.id] = val;
      if (val.trim()) {
        grid.querySelectorAll('.option-btn').forEach((b) => b.classList.remove('is-selected'));
      }
      showError('');
    });
    customInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        goNext();
      }
    });

    const wrap = document.createElement('div');
    wrap.className = 'optional-note-wrap';
    wrap.appendChild(customInput);

    els.questionBody.appendChild(grid);
    els.questionBody.appendChild(wrap);
  } else if (q.type === 'creator_message') {
    const letter = document.createElement('div');
    letter.className = 'creator-letter';
    letter.innerHTML = `
      <p>Hi! I'm Ravichandran.</p>
      <p>
        I sometimes feel lonely in life too. I wish to have someone with whom I can share my life experiences,
        thoughts, happiness, and emotional burdens without being judged.
      </p>
      <p>
        I created this space because I believe everyone deserves someone who listens and understands.
      </p>
      <p>Would you like to be my friend? ❤️</p>
    `;

    const grid = buildChoiceButtons(q.options, state.answers[q.id], (choice) => {
      state.answers[q.id] = choice;
      showError('');
    });

    const extras = document.createElement('div');
    extras.className = 'creator-extras';

    const noteWrap = document.createElement('div');
    const noteLabel = document.createElement('label');
    noteLabel.className = 'field-label';
    noteLabel.setAttribute('for', 'personalNoteInput');
    noteLabel.textContent = 'Leave a personal message for Ravichandran (optional)';
    const noteInput = document.createElement('textarea');
    noteInput.id = 'personalNoteInput';
    noteInput.className = 'textarea-input';
    noteInput.placeholder = 'Share whatever is on your heart...';
    noteInput.maxLength = 1500;
    noteInput.value = state.answers.personalNote || '';
    noteInput.addEventListener('input', (e) => {
      state.answers.personalNote = e.target.value;
    });
    noteWrap.append(noteLabel, noteInput);

    const contactWrap = document.createElement('div');
    const contactLabel = document.createElement('label');
    contactLabel.className = 'field-label';
    contactLabel.setAttribute('for', 'contactInfoInput');
    contactLabel.textContent = 'How can Ravichandran reach you? (Instagram, WhatsApp, email, etc. — optional)';
    const contactInput = document.createElement('input');
    contactInput.id = 'contactInfoInput';
    contactInput.type = 'text';
    contactInput.className = 'text-input';
    contactInput.placeholder = 'e.g. @username or email (only if you want to connect)';
    contactInput.maxLength = 200;
    contactInput.value = state.answers.contactInfo || '';
    contactInput.addEventListener('input', (e) => {
      state.answers.contactInfo = e.target.value;
    });
    contactWrap.append(contactLabel, contactInput);

    extras.append(noteWrap, contactWrap);
    els.questionBody.append(letter, grid, extras);
  }
}

function validateCurrentStep() {
  const q = QUESTIONS[state.step];
  const val = state.answers[q.id];

  if (q.type === 'text' || q.type === 'choice_or_text') {
    if (!String(val || '').trim()) {
      showError('Please share an honest answer before continuing.');
      return false;
    }
    state.answers[q.id] = String(val).trim();
  } else if (q.type === 'number') {
    if (val === '' || val === null || val === undefined || Number.isNaN(Number(val)) || Number(val) < 0) {
      showError('Please enter 0 or a positive number.');
      return false;
    }
    if (
      q.id === 'closeFriendsCount' &&
      state.answers.friendsCount !== '' &&
      Number(val) > Number(state.answers.friendsCount)
    ) {
      showError('Your close friends count cannot be higher than your total friends count.');
      return false;
    }
    state.answers[q.id] = Math.floor(Number(val));
  } else if (q.type === 'choice' || q.type === 'creator_message') {
    if (!val) {
      showError('Please select one of the options above.');
      return false;
    }
  }

  return true;
}

function startQuestionnaire() {
  els.introScreen.hidden = true;
  els.thankyouScreen.hidden = true;
  els.questionScreen.hidden = false;
  state.step = 0;
  renderQuestion();
}

function goBack() {
  if (state.step <= 0) {
    els.questionScreen.hidden = true;
    els.introScreen.hidden = false;
    state.step = -1;
    updateProgress();
    return;
  }
  state.step -= 1;
  renderQuestion();
}

async function goNext() {
  if (state.submitting) return;
  if (!validateCurrentStep()) return;

  if (state.step < QUESTIONS.length - 1) {
    state.step += 1;
    renderQuestion();
    return;
  }

  await submitAnswers();
}

function formatSummaryRows() {
  const a = state.answers;
  const rows = [
    ['Name', a.name],
    ['Friends in life', a.hasFriends],
    ['Number of friends', String(a.friendsCount)],
    ['Genuinely close friends', String(a.closeFriendsCount)],
    ['Someone to completely trust', a.hasTrustedPerson],
    ['Share without fear of judgment', a.canShareWithoutFear],
    ['Feel lonely around people', a.feelsLonelyInCrowd],
    ['Would like a genuine friend', a.wantsGenuineFriend],
    ['Want someone to share life with', a.wantsToShareLife],
    ['Response to Ravichandran', a.beMyFriendAnswer],
  ];
  if (a.personalNote.trim()) {
    rows.push(['Your message', a.personalNote.trim()]);
  }
  if (a.contactInfo.trim()) {
    rows.push(['Contact info', a.contactInfo.trim()]);
  }
  return rows;
}

function renderSummary() {
  const rows = formatSummaryRows();
  els.summaryList.innerHTML = '';
  for (const [label, value] of rows) {
    const item = document.createElement('div');
    item.className = 'summary-item';
    const dt = document.createElement('dt');
    dt.textContent = label;
    const dd = document.createElement('dd');
    dd.textContent = value;
    item.append(dt, dd);
    els.summaryList.appendChild(item);
  }
}

function formatTimestamp12Hour(date = new Date()) {
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(date);
}

async function fetchPublicIp() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch('https://api.ipify.org?format=json', { signal: controller.signal });
    if (!res.ok) return '';
    const data = await res.json();
    return typeof data.ip === 'string' ? data.ip : '';
  } catch {
    return '';
  } finally {
    clearTimeout(timer);
  }
}

async function submitViaAppsScript(scriptUrl) {
  const ipAddress = await fetchPublicIp();
  const entry = {
    id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    submittedAt: formatTimestamp12Hour(new Date()),
    ...state.answers,
    ipAddress,
  };
  const res = await fetch(scriptUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ entry }),
    redirect: 'follow',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) {
    throw new Error(data.error || 'Could not send to Google Sheets.');
  }
}

async function submitAnswers() {
  state.submitting = true;
  els.nextBtn.disabled = true;
  els.nextBtn.textContent = 'Sending...';
  showError('');

  let savedToServer = false;
  let errorDetail = '';

  const appsScriptUrl = (window.APP_CONFIG && window.APP_CONFIG.googleAppsScriptUrl || '').trim();
  const isLocalServer =
    window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

  try {
    if (!isLocalServer && appsScriptUrl) {
      await submitViaAppsScript(appsScriptUrl);
      savedToServer = true;
    } else if (isLocalServer) {
      const res = await fetch('/api/responses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(state.answers),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Could not save response.');
      }
      savedToServer = true;
    } else if (appsScriptUrl) {
      await submitViaAppsScript(appsScriptUrl);
      savedToServer = true;
    } else {
      throw new Error('Google Apps Script URL is not configured yet in config.js.');
    }
  } catch (err) {
    errorDetail = err.message || 'Server unreachable.';
  } finally {
    state.submitting = false;
    els.nextBtn.disabled = false;
  }

  els.questionScreen.hidden = true;
  els.thankyouScreen.hidden = false;
  state.step = QUESTIONS.length;
  updateProgress();

  const name = state.answers.name || 'Friend';
  els.thankyouTitle.textContent = `Thank you, ${name}.`;

  if (state.answers.beMyFriendAnswer.startsWith('Yes')) {
    els.thankyouMessage.textContent =
      'Your honesty means more than words can say. Ravichandran has received your answers and would truly value getting to know you as a genuine friend.';
  } else if (state.answers.beMyFriendAnswer.startsWith('Maybe')) {
    els.thankyouMessage.textContent =
      'Thank you for being open and honest. Real friendships grow at their own gentle pace, and Ravichandran appreciates you taking this moment.';
  } else {
    els.thankyouMessage.textContent =
      'Thank you for taking the time to reflect and answer honestly. Wishing you warmth, peace, and meaningful connections ahead.';
  }

  renderSummary();

  els.saveStatus.classList.remove('is-error');
  if (savedToServer) {
    els.saveStatus.textContent = '✓ Your response has been saved for Ravichandran.';
  } else {
    els.saveStatus.classList.add('is-error');
    els.saveStatus.textContent = `Could not reach the server (${errorDetail}). You can copy your summary above and share it directly.`;
  }
}

els.startBtn.addEventListener('click', startQuestionnaire);
els.backBtn.addEventListener('click', goBack);
els.nextBtn.addEventListener('click', goNext);

els.copySummaryBtn.addEventListener('click', async () => {
  const text = formatSummaryRows()
    .map(([k, v]) => `${k}: ${v}`)
    .join('\n');
  try {
    await navigator.clipboard.writeText(text);
    els.copySummaryBtn.textContent = 'Copied ✓';
    setTimeout(() => {
      els.copySummaryBtn.textContent = 'Copy summary';
    }, 2000);
  } catch {
    els.copySummaryBtn.textContent = 'Copy failed';
  }
});

els.startOverBtn.addEventListener('click', () => {
  Object.keys(state.answers).forEach((key) => {
    state.answers[key] = '';
  });
  els.thankyouScreen.hidden = true;
  els.introScreen.hidden = false;
  state.step = -1;
  updateProgress();
});
