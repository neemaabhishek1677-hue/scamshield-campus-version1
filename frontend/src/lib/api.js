const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '')

async function request(path, options = {}, fallbackMessage = 'The request could not be completed.') {
  let response
  try {
    response = await fetch(`${API_URL}${path}`, options)
  } catch {
    throw new Error(`Can’t reach ScamShield API. Check that the backend is running at ${API_URL}.`)
  }
  const payload = await response.json().catch(() => null)
  if (!response.ok || !payload) {
    const detail = payload?.detail
    throw new Error(typeof detail === 'string' ? detail : `${fallbackMessage} (${response.status})`)
  }
  return payload
}

const jsonRequest = (value) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(value),
})

export const scanUrl = (url) => request('/api/scan-url', jsonRequest({ url }), 'URL scan failed')
export const scanChat = (text) => request('/api/scan-chat', jsonRequest({ text }), 'Chat scan failed')
export const scanUpi = (upi) => request('/api/scan-upi', jsonRequest({ upi }), 'UPI scan failed')

export const scanUpload = (type, file) => {
  const body = new FormData()
  body.append('file', file)
  return request(`/api/scan-${type}`, { method: 'POST', body }, `${type} scan failed`)
}

export const scanFile = scanUpload
export const scanUpiQr = (file) => scanUpload('upi', file)

export async function fetchDemoFile(type) {
  let response
  try {
    response = await fetch(`${API_URL}/api/demo/${type}`)
  } catch {
    throw new Error(`Can’t load the ${type} demo. Check that the backend is running at ${API_URL}.`)
  }
  if (!response.ok) throw new Error(`The ${type} demo sample is unavailable (${response.status}).`)
  const blob = await response.blob()
  const filename = type === 'document' ? 'fake_internship_offer.pdf' : 'synthetic_tone_demo.wav'
  return new File([blob], filename, { type: blob.type })
}

export const getHistory = async (limit = 100) => (await request(`/api/history?limit=${limit}`, {}, 'Could not load scan history')).items || []
export const getAnalytics = () => request('/api/analytics', {}, 'Could not load analytics')
export const getQuiz = () => request('/api/quiz', {}, 'Could not load the quiz')
export const submitQuizAnswer = (scenario_id, answer) => request('/api/quiz', jsonRequest({ scenario_id, answer }), 'Could not submit your answer')
export const generateReport = (scan) => request('/api/generate-report', jsonRequest(scan), 'Could not generate the action kit')