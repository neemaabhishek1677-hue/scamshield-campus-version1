const API_URL = 'http://localhost:8000'
const CIRCUMFERENCE = 2 * Math.PI * 48

const pageUrl = document.getElementById('page-url')
const scanButton = document.getElementById('scan-button')
const buttonLabel = document.getElementById('button-label')
const errorBanner = document.getElementById('error-banner')
const resultPanel = document.getElementById('result')
const riskScore = document.getElementById('risk-score')
const verdict = document.getElementById('verdict')
const verdictText = document.getElementById('verdict-text')
const summary = document.getElementById('summary')
const gaugeProgress = document.getElementById('gauge-progress')
const gaugeLabel = document.getElementById('gauge-label')
const flags = document.getElementById('flags')
const flagCount = document.getElementById('flag-count')

let activeUrl = ''

function showError(message) {
  errorBanner.textContent = message
  errorBanner.hidden = false
}

function clearError() {
  errorBanner.textContent = ''
  errorBanner.hidden = true
}

function getActiveTabUrl() {
  return new Promise((resolve, reject) => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const error = chrome.runtime.lastError
      if (error) {
        reject(new Error(error.message))
        return
      }
      resolve(tabs?.[0]?.url || '')
    })
  })
}

function makeFlag(flag) {
  const item = document.createElement('li')
  item.className = 'flag'
  const titleRow = document.createElement('div')
  titleRow.className = 'flag-title'
  const title = document.createElement('span')
  title.textContent = flag.title || flag.code || 'Risk indicator'
  const severity = document.createElement('span')
  severity.className = 'flag-severity'
  severity.textContent = flag.severity || 'LOW'
  titleRow.append(title, severity)
  item.append(titleRow)
  if (flag.evidence) {
    const evidence = document.createElement('div')
    evidence.className = 'flag-evidence'
    evidence.textContent = flag.evidence
    item.append(evidence)
  }
  return item
}

function renderResult(data) {
  const score = Math.max(0, Math.min(100, Number(data.risk_score) || 0))
  const verdictValue = ['SAFE', 'SUSPICIOUS', 'HIGH RISK'].includes(data.verdict) ? data.verdict : 'SUSPICIOUS'
  const verdictClass = verdictValue.toLowerCase().replace(' ', '-')
  riskScore.textContent = String(score)
  verdictText.textContent = verdictValue
  verdict.className = `verdict ${verdictClass}`
  summary.textContent = data.summary || 'The URL scan is complete.'
  gaugeProgress.style.strokeDashoffset = String(CIRCUMFERENCE * (1 - score / 100))
  gaugeProgress.style.stroke = verdictValue === 'HIGH RISK' ? '#f43f5e' : verdictValue === 'SAFE' ? '#10b981' : '#f59e0b'
  gaugeLabel.setAttribute('aria-label', `${verdictValue}, risk score ${score} out of 100`)

  const topFlags = (Array.isArray(data.red_flags) ? data.red_flags : []).slice(0, 3)
  flagCount.textContent = `${topFlags.length} FLAG${topFlags.length === 1 ? '' : 'S'}`
  flags.replaceChildren()
  if (topFlags.length) {
    topFlags.forEach((flag) => flags.append(makeFlag(flag)))
  } else {
    const empty = document.createElement('li')
    empty.className = 'no-flags'
    empty.textContent = 'No known red flags matched. This is not a safety guarantee.'
    flags.append(empty)
  }
  resultPanel.hidden = false
}

async function scanActivePage() {
  clearError()
  resultPanel.hidden = true
  if (!activeUrl) {
    showError('The active tab URL is unavailable. Open a regular web page and try again.')
    return
  }
  if (!['http:', 'https:'].includes(new URL(activeUrl).protocol)) {
    showError('Only regular HTTP or HTTPS pages can be scanned. Browser settings pages are not supported.')
    return
  }

  scanButton.disabled = true
  buttonLabel.textContent = 'Scanning page…'
  const spinner = document.createElement('span')
  spinner.className = 'spinner'
  spinner.setAttribute('aria-hidden', 'true')
  scanButton.prepend(spinner)

  try {
    const response = await fetch(`${API_URL}/api/scan-url`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: activeUrl }),
    })
    const payload = await response.json().catch(() => null)
    if (!response.ok || !payload || typeof payload.risk_score !== 'number') {
      const detail = typeof payload?.detail === 'string' ? payload.detail : `The API returned ${response.status}.`
      throw new Error(detail)
    }
    renderResult(payload)
  } catch (error) {
    if (error instanceof TypeError) {
      showError(`ScamShield API is unreachable at ${API_URL}. Start the backend, then scan again.`)
    } else {
      showError(error.message || 'The URL scan could not be completed.')
    }
  } finally {
    spinner.remove()
    buttonLabel.textContent = 'Scan This Page'
    scanButton.disabled = false
  }
}

scanButton.addEventListener('click', scanActivePage)

getActiveTabUrl().then((url) => {
  activeUrl = url
  pageUrl.textContent = url || 'No active page URL is available.'
  pageUrl.title = url
}).catch((error) => {
  pageUrl.textContent = 'Could not read the active tab.'
  showError(error.message || 'The active tab URL could not be read.')
})