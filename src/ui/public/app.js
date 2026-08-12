import {
  LANGUAGE_STORAGE_KEY,
  chooseInitialLanguage,
  getMessage,
  normalizeLanguage
} from './i18n.js';

const state = {
  mode: 'single',
  config: null,
  running: false,
  authBusy: false,
  pendingLoginProfile: null,
  sessions: [],
  language: 'en',
  serverStatusKey: 'app.loading',
  status: {
    kind: 'idle',
    labelKey: 'status.idle',
    summaryKey: 'status.ready'
  },
  lastView: {
    type: 'empty'
  }
};

const archiveForm = document.querySelector('#archiveForm');
const serverStatus = document.querySelector('#serverStatus');
const outputHint = document.querySelector('#outputHint');
const resultSummary = document.querySelector('#resultSummary');
const resultBody = document.querySelector('#resultBody');
const statusBadge = document.querySelector('#statusBadge');
const submitButton = document.querySelector('#submitButton');
const resetButton = document.querySelector('#resetButton');
const singleField = document.querySelector('#singleField');
const batchField = document.querySelector('#batchField');
const urlInput = document.querySelector('#urlInput');
const urlsInput = document.querySelector('#urlsInput');
const outInput = document.querySelector('#outInput');
const skipExistingInput = document.querySelector('#skipExistingInput');
const dryRunInput = document.querySelector('#dryRunInput');
const forceInput = document.querySelector('#forceInput');
const imageRetriesInput = document.querySelector('#imageRetriesInput');
const imageTimeoutInput = document.querySelector('#imageTimeoutInput');
const languageButtons = document.querySelectorAll('.language-button');
const authStatus = document.querySelector('#authStatus');
const authActions = document.querySelector('#authActions');
const loginConfirmButton = document.querySelector('#loginConfirmButton');
const logoutAllButton = document.querySelector('#logoutAllButton');

state.language = chooseInitialLanguage({
  storedLanguage: readStoredLanguage(),
  navigatorLanguages: getNavigatorLanguages()
});
applyLanguage(state.language);

for (const button of document.querySelectorAll('.mode-button')) {
  button.addEventListener('click', () => setMode(button.dataset.mode));
}

for (const button of languageButtons) {
  button.addEventListener('click', () => {
    const language = normalizeLanguage(button.dataset.language);
    saveStoredLanguage(language);
    applyLanguage(language);
  });
}

archiveForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (state.running) {
    return;
  }

  setRunning(true);
  setStatus('running', {
    labelKey: 'archive.running',
    summaryKey: 'archive.inProgress'
  });

  try {
    const response = await fetch('/api/archive', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(readPayload())
    });
    const body = await response.json();

    if (!response.ok || !body.ok) {
      throw new Error(body.error || t('archive.errorDefault'));
    }

    showResult(body);
  } catch (error) {
    setStatus('failed', {
      labelKey: 'archive.failed',
      summaryKey: 'archive.requestFailed'
    });
    state.lastView = {
      type: 'error',
      message: error.message
    };
    renderCurrentView();
  } finally {
    setRunning(false);
  }
});

resetButton.addEventListener('click', () => {
  archiveForm.reset();
  hydrateDefaults(state.config);
  setMode('single');
  setStatus('idle', {
    labelKey: 'status.idle',
    summaryKey: 'status.ready'
  });
  state.lastView = {
    type: 'empty'
  };
  renderCurrentView();
});

skipExistingInput.addEventListener('change', () => {
  if (skipExistingInput.checked) {
    forceInput.checked = false;
  }
});

forceInput.addEventListener('change', () => {
  if (forceInput.checked) {
    skipExistingInput.checked = false;
  }
});

// Per-profile login/logout buttons are rendered from /api/auth/status, so new
// auth profiles only need a session.js entry plus an i18n label.
authActions.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-auth-action]');
  if (!button || button.disabled) {
    return;
  }

  runAuthAction(button.dataset.authAction, button.dataset.authProfile);
});
loginConfirmButton.addEventListener('click', () => confirmPendingLogin());
logoutAllButton.addEventListener('click', () => runAuthAction('logout', 'all'));

boot();

async function boot() {
  try {
    const [configResponse, authResponse] = await Promise.all([
      fetch('/api/config'),
      fetch('/api/auth/status')
    ]);
    const body = await configResponse.json();
    if (!configResponse.ok || !body.ok) {
      throw new Error(body.error || 'Config failed.');
    }
    state.config = body;
    hydrateDefaults(body);
    state.serverStatusKey = 'app.local';
    updateServerStatus();

    const authBody = await authResponse.json();
    if (authResponse.ok && authBody.ok) {
      state.sessions = authBody.sessions ?? [];
      renderAuthStatus();
    }
  } catch (error) {
    state.serverStatusKey = 'app.configError';
    updateServerStatus();
    setStatus('failed', {
      labelKey: 'archive.failed',
      summaryKey: 'app.configError'
    });
    state.lastView = {
      type: 'error',
      message: error.message
    };
    renderCurrentView();
  }
}

function hydrateDefaults(body) {
  if (!body) {
    return;
  }

  outInput.value = body.config.out;
  skipExistingInput.checked = Boolean(body.config.skipExisting);
  forceInput.checked = Boolean(body.config.force);
  dryRunInput.checked = Boolean(body.config.dryRun);
  imageRetriesInput.value = body.config.imageRetries;
  imageTimeoutInput.value = body.config.imageTimeoutMs;
  outputHint.textContent = body.outDir;
}

function setMode(mode) {
  state.mode = mode;

  for (const button of document.querySelectorAll('.mode-button')) {
    const active = button.dataset.mode === mode;
    button.classList.toggle('active', active);
    button.setAttribute('aria-selected', String(active));
  }

  singleField.classList.toggle('hidden', mode !== 'single');
  batchField.classList.toggle('hidden', mode !== 'batch');
}

function readPayload() {
  const payload = {
    mode: state.mode,
    out: outInput.value,
    skipExisting: skipExistingInput.checked,
    dryRun: dryRunInput.checked,
    force: forceInput.checked,
    imageRetries: Number(imageRetriesInput.value),
    imageTimeoutMs: Number(imageTimeoutInput.value)
  };

  if (state.mode === 'batch') {
    payload.urls = urlsInput.value;
  } else {
    payload.url = urlInput.value;
  }

  return payload;
}

function setRunning(running) {
  state.running = running;
  submitButton.disabled = running;
  updateSubmitButton();
}

function setStatus(kind, status) {
  statusBadge.className = `status-badge ${kind}`;
  state.status = {
    kind,
    ...status
  };
  updateStatus();
}

function showResult(body) {
  state.lastView = {
    type: 'result',
    body
  };
  renderCurrentView();
}

function renderCurrentView() {
  if (state.lastView.type === 'empty') {
    resultBody.className = 'result-body empty';
    resultBody.innerHTML = renderEmpty();
    return;
  }

  resultBody.className = 'result-body';

  if (state.lastView.type === 'error') {
    resultBody.innerHTML = renderError(state.lastView.message);
    return;
  }

  renderResult(state.lastView.body);
}

function renderResult(body) {
  resultBody.className = 'result-body';

  if (body.mode === 'batch') {
    const failed = body.result.summary.failed > 0;
    const warning = failed || body.result.summary.dryRun > 0;
    setStatus(warning ? 'warning' : 'success', {
      labelKey: warning ? 'archive.review' : 'archive.done',
      summaryText: formatBatchSummary(body.result.summary)
    });
    resultBody.innerHTML = renderBatch(body.result);
    return;
  }

  const result = body.result;
  const hasWarnings = Array.isArray(result.warnings) && result.warnings.length > 0;
  const kind = result.status === 'success' && !hasWarnings ? 'success' : 'warning';
  setStatus(kind, {
    labelKey: statusKeyFor(result.status),
    summaryText: result.title || result.articleDir || t('archive.resultFallback')
  });
  resultBody.innerHTML = renderSingle(result);
}

function renderSingle(result) {
  return `
    <article class="run-card">
      <strong>${escapeHtml(result.title || result.status)}</strong>
      <p>${escapeHtml(result.articleDir || '')}</p>
      <div class="run-meta">
        ${result.quality ? `<span>${escapeHtml(t('result.quality'))}: ${escapeHtml(result.quality)}</span>` : ''}
        ${result.source?.id ? `<span>${escapeHtml(t('result.source'))}: ${escapeHtml(result.source.id)}</span>` : ''}
        ${result.markdownPath ? `<span>${escapeHtml(t('result.markdown'))}: ${escapeHtml(result.markdownPath)}</span>` : ''}
        ${result.manifestPath ? `<span>${escapeHtml(t('result.manifest'))}: ${escapeHtml(result.manifestPath)}</span>` : ''}
      </div>
      ${renderWarnings(result.warnings)}
    </article>
  `;
}

function renderBatch(result) {
  const summary = result.summary;
  return `
    <div class="batch-summary">
      ${renderMetric(t('result.total'), summary.total)}
      ${renderMetric(t('result.saved'), summary.success)}
      ${renderMetric(t('result.skipped'), summary.skipped)}
      ${renderMetric(t('result.dryRun'), summary.dryRun)}
      ${renderMetric(t('result.failed'), summary.failed)}
    </div>
    ${result.reportPath ? `<article class="run-card"><strong>${escapeHtml(t('result.report'))}</strong><p>${escapeHtml(result.reportPath)}</p></article>` : ''}
    ${result.items.map((item) => `
      <article class="run-card">
        <strong>${escapeHtml(t(statusKeyFor(item.status)))}: ${escapeHtml(item.url)}</strong>
        <p>${escapeHtml(item.articleDir || item.error || '')}</p>
      </article>
    `).join('')}
  `;
}

function renderMetric(label, value) {
  return `<div class="metric"><span>${escapeHtml(label)}</span><strong>${escapeHtml(String(value ?? 0))}</strong></div>`;
}

function renderWarnings(warnings = []) {
  if (!warnings.length) {
    return '';
  }

  return `<ul class="warning-list">${warnings.map((warning) => `<li>${escapeHtml(warning)}</li>`).join('')}</ul>`;
}

function renderError(message) {
  const hint = /auth login/i.test(message)
    ? `<p class="auth-hint">${escapeHtml(t('auth.hint'))}</p>`
    : '';

  return `
    <article class="run-card">
      <strong>${escapeHtml(t('result.error'))}</strong>
      <p>${escapeHtml(message)}</p>
      ${hint}
    </article>
  `;
}

async function runAuthAction(action, profile) {
  if (state.authBusy) {
    return;
  }

  if (action === 'login') {
    await runAuthLogin(profile);
    return;
  }

  state.authBusy = true;
  updateAuthButtons();

  try {
    const response = await fetch(`/api/auth/${action}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ profile })
    });
    const body = await response.json();

    if (!response.ok || !body.ok) {
      throw new Error(body.error || t('auth.logoutFailed'));
    }

    await refreshAuthStatus();
  } catch (error) {
    setStatus('failed', {
      labelKey: 'archive.failed',
      summaryKey: 'auth.logoutFailed'
    });
    state.lastView = {
      type: 'error',
      message: error.message
    };
    renderCurrentView();
  } finally {
    state.authBusy = false;
    updateAuthButtons();
  }
}

async function runAuthLogin(profile) {
  state.authBusy = true;
  state.pendingLoginProfile = profile;
  updateAuthButtons();
  setStatus('running', {
    labelKey: 'auth.loggingIn',
    summaryKey: 'auth.loggingIn'
  });

  try {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ profile })
    });
    const body = await response.json();

    if (!response.ok || !body.ok) {
      throw new Error(body.error || t('auth.loginFailed'));
    }

    await refreshAuthStatus();
    setStatus('success', {
      labelKey: 'auth.present',
      summaryKey: 'auth.present'
    });
  } catch (error) {
    setStatus('failed', {
      labelKey: 'archive.failed',
      summaryKey: 'auth.loginFailed'
    });
    state.lastView = {
      type: 'error',
      message: error.message
    };
    renderCurrentView();
  } finally {
    state.pendingLoginProfile = null;
    state.authBusy = false;
    updateAuthButtons();
  }
}

async function confirmPendingLogin() {
  if (!state.pendingLoginProfile) {
    return;
  }

  loginConfirmButton.disabled = true;

  try {
    const response = await fetch('/api/auth/login/confirm', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ profile: state.pendingLoginProfile })
    });
    const body = await response.json();

    if (!response.ok || !body.ok) {
      throw new Error(body.error || t('auth.confirmFailed'));
    }
  } catch (error) {
    setStatus('failed', {
      labelKey: 'archive.failed',
      summaryKey: 'auth.confirmFailed'
    });
    state.lastView = {
      type: 'error',
      message: error.message
    };
    renderCurrentView();
  } finally {
    updateAuthButtons();
  }
}

async function refreshAuthStatus() {
  const response = await fetch('/api/auth/status');
  const body = await response.json();

  if (!response.ok || !body.ok) {
    throw new Error(body.error || t('auth.loginFailed'));
  }

  state.sessions = body.sessions ?? [];
  renderAuthStatus();
}

function renderAuthStatus() {
  authStatus.innerHTML = state.sessions.map((session) => {
    const label = profileLabel(session.id);
    const status = session.present ? t('auth.present') : t('auth.absent');
    const savedAt = session.present && session.savedAt
      ? `${t('auth.savedAt')} ${formatSavedAt(session.savedAt)}`
      : '';

    return `
      <div class="auth-row">
        <strong>${escapeHtml(label)}</strong>
        <span>${escapeHtml(savedAt ? `${status} · ${savedAt}` : status)}</span>
      </div>
    `;
  }).join('');

  renderAuthActions();
}

function renderAuthActions() {
  authActions.innerHTML = state.sessions.map((session) => `
    <button
      class="secondary-button"
      type="button"
      data-auth-action="${session.present ? 'logout' : 'login'}"
      data-auth-profile="${escapeHtml(session.id)}"
    >${escapeHtml(authActionLabel(session.present ? 'logout' : 'login', session.id))}</button>
  `).join('');

  updateAuthButtons();
}

function profileLabel(profileId) {
  const key = `auth.${profileId}`;
  const label = t(key);
  return label === key ? profileId : label;
}

function authActionLabel(action, profileId) {
  const verb = t(action === 'login' ? 'auth.login' : 'auth.logout');
  const name = profileLabel(profileId);
  return state.language === 'zh-CN' ? `${verb}${name}` : `${verb} ${name}`;
}

function updateAuthButtons() {
  const disabled = state.authBusy;
  for (const button of authActions.querySelectorAll('button')) {
    button.disabled = disabled;
  }
  logoutAllButton.disabled = disabled;
  loginConfirmButton.classList.toggle('hidden', !state.pendingLoginProfile);
  loginConfirmButton.disabled = !state.pendingLoginProfile;
}

function formatSavedAt(savedAt) {
  try {
    return new Date(savedAt).toLocaleString(state.language);
  } catch {
    return savedAt;
  }
}

function formatBatchSummary(summary) {
  if (state.language === 'zh-CN') {
    return `${summary.total} ${t('result.total')}，${summary.success} ${t('result.saved')}，${summary.failed} ${t('result.failed')}`;
  }

  return `${summary.total} total, ${summary.success} saved, ${summary.failed} failed`;
}

export function applyLanguage(language) {
  state.language = normalizeLanguage(language);
  document.documentElement.lang = state.language;

  for (const element of document.querySelectorAll('[data-i18n]')) {
    element.textContent = t(element.dataset.i18n);
  }

  for (const element of document.querySelectorAll('[data-i18n-aria-label]')) {
    element.setAttribute('aria-label', t(element.dataset.i18nAriaLabel));
  }

  for (const button of languageButtons) {
    const active = normalizeLanguage(button.dataset.language) === state.language;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  }

  if (!state.config) {
    outputHint.textContent = t('archive.outputHint');
  }

  updateServerStatus();
  updateStatus();
  updateSubmitButton();
  updateAuthButtons();
  renderAuthStatus();
  renderCurrentView();
}

function updateServerStatus() {
  serverStatus.textContent = t(state.serverStatusKey);
}

function updateStatus() {
  statusBadge.className = `status-badge ${state.status.kind}`;
  statusBadge.textContent = state.status.labelText ?? t(state.status.labelKey);
  resultSummary.textContent = state.status.summaryText ?? t(state.status.summaryKey);
}

function updateSubmitButton() {
  submitButton.textContent = state.running ? t('archive.running') : t('archive.submit');
}

function renderEmpty() {
  return `
    <div class="empty-state">
      <strong>${escapeHtml(t('empty.title'))}</strong>
      <span>${escapeHtml(t('empty.body'))}</span>
    </div>
  `;
}

function statusKeyFor(status) {
  return `result.status.${status}`;
}

function t(key) {
  return getMessage(state.language, key);
}

function readStoredLanguage() {
  try {
    return window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
  } catch {
    return null;
  }
}

function saveStoredLanguage(language) {
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch {
    // Local storage may be disabled; language switching still works for this session.
  }
}

function getNavigatorLanguages() {
  return navigator.languages?.length ? navigator.languages : [navigator.language];
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
