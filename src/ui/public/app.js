const state = {
  mode: 'single',
  config: null,
  running: false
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

for (const button of document.querySelectorAll('.mode-button')) {
  button.addEventListener('click', () => setMode(button.dataset.mode));
}

archiveForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (state.running) {
    return;
  }

  setRunning(true);
  setStatus('running', 'Running', 'Archive in progress');

  try {
    const response = await fetch('/api/archive', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(readPayload())
    });
    const body = await response.json();

    if (!response.ok || !body.ok) {
      throw new Error(body.error || 'Archive failed.');
    }

    renderResult(body);
  } catch (error) {
    setStatus('failed', 'Failed', 'Request failed');
    resultBody.className = 'result-body';
    resultBody.innerHTML = renderError(error.message);
  } finally {
    setRunning(false);
  }
});

resetButton.addEventListener('click', () => {
  archiveForm.reset();
  hydrateDefaults(state.config);
  setMode('single');
  setStatus('idle', 'Idle', 'Ready');
  resultBody.className = 'result-body empty';
  resultBody.innerHTML = '<div class="empty-state"><strong>No run yet</strong><span>Results will appear here.</span></div>';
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

boot();

async function boot() {
  try {
    const response = await fetch('/api/config');
    const body = await response.json();
    if (!response.ok || !body.ok) {
      throw new Error(body.error || 'Config failed.');
    }
    state.config = body;
    hydrateDefaults(body);
    serverStatus.textContent = 'Local';
  } catch (error) {
    serverStatus.textContent = 'Config error';
    setStatus('failed', 'Failed', 'Config error');
    resultBody.className = 'result-body';
    resultBody.innerHTML = renderError(error.message);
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
  submitButton.textContent = running ? 'Running' : 'Archive';
}

function setStatus(kind, label, summary) {
  statusBadge.className = `status-badge ${kind}`;
  statusBadge.textContent = label;
  resultSummary.textContent = summary;
}

function renderResult(body) {
  resultBody.className = 'result-body';

  if (body.mode === 'batch') {
    const failed = body.result.summary.failed > 0;
    const warning = failed || body.result.summary.dryRun > 0;
    setStatus(warning ? 'warning' : 'success', warning ? 'Review' : 'Done', formatBatchSummary(body.result.summary));
    resultBody.innerHTML = renderBatch(body.result);
    return;
  }

  const result = body.result;
  const hasWarnings = Array.isArray(result.warnings) && result.warnings.length > 0;
  const kind = result.status === 'success' && !hasWarnings ? 'success' : 'warning';
  setStatus(kind, result.status, result.title || result.articleDir || 'Archive result');
  resultBody.innerHTML = renderSingle(result);
}

function renderSingle(result) {
  return `
    <article class="run-card">
      <strong>${escapeHtml(result.title || result.status)}</strong>
      <p>${escapeHtml(result.articleDir || '')}</p>
      <div class="run-meta">
        ${result.quality ? `<span>Quality: ${escapeHtml(result.quality)}</span>` : ''}
        ${result.source?.id ? `<span>Source: ${escapeHtml(result.source.id)}</span>` : ''}
        ${result.markdownPath ? `<span>Markdown: ${escapeHtml(result.markdownPath)}</span>` : ''}
        ${result.manifestPath ? `<span>Manifest: ${escapeHtml(result.manifestPath)}</span>` : ''}
      </div>
      ${renderWarnings(result.warnings)}
    </article>
  `;
}

function renderBatch(result) {
  const summary = result.summary;
  return `
    <div class="batch-summary">
      ${renderMetric('Total', summary.total)}
      ${renderMetric('Saved', summary.success)}
      ${renderMetric('Skipped', summary.skipped)}
      ${renderMetric('Dry run', summary.dryRun)}
      ${renderMetric('Failed', summary.failed)}
    </div>
    ${result.reportPath ? `<article class="run-card"><strong>Report</strong><p>${escapeHtml(result.reportPath)}</p></article>` : ''}
    ${result.items.map((item) => `
      <article class="run-card">
        <strong>${escapeHtml(item.status)}: ${escapeHtml(item.url)}</strong>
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
  return `
    <article class="run-card">
      <strong>Error</strong>
      <p>${escapeHtml(message)}</p>
    </article>
  `;
}

function formatBatchSummary(summary) {
  return `${summary.total} total, ${summary.success} saved, ${summary.failed} failed`;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
