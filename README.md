# ScamShield Campus v2.0

**Aether '27 / Cosmo Hacks 2026 edition** · Verify before you click, pay, or pick up.

ScamShield Campus helps students inspect suspicious Indian campus opportunities before acting on them. Fake internship selection letters, phishing domains, WhatsApp task jobs, UPI refund tricks, and voice-cloning pressure can all exploit urgency and trust. The app turns submitted links, files, chats, payment requests, and audio into one explainable 0–100 risk score with evidence and practical next steps.

This is a local-first safety aid, not a malware sandbox, identity verifier, or guarantee that something is safe or fraudulent. Its findings are heuristic signals; verify important claims through independently obtained official channels.

## Features

- **URL & phishing inspector:** HTTPS/TLS, bounded redirect checks, shorteners, risky TLDs, raw IP and punycode domains, WHOIS age, and lookalike matching for Indian banks, education portals, and employers. Private/local destinations and non-standard ports are not contacted.
- **Offer document forensics:** PDF text extraction and image OCR fallback; advance fees, UPI pressure, personal recruiter mailboxes, urgency, missing company details, and mismatched domains; source lines are highlighted and each finding includes a legitimate-practice contrast.
- **Chat thread analyzer:** LinkedIn-to-Telegram migration, easy-money task bait, prepaid task deposits, artificial deadlines, and credential requests.
- **UPI / QR inspector:** Raw VPA, `upi://pay` URI, or QR image; suspicious handle terms, prefilled debit amounts, missing merchant codes, and graceful decoder fallback.
- **Voice note inspector:** MP3, WAV, or OGG acoustic features (MFCC variance, spectral flatness, zero-crossing rate, and silence ratio). These measurements do not identify a speaker or prove a deepfake.
- **Official Action Kit:** Copy-ready cybercrime/1930 draft, class or placement-group warning, and safe reply template.
- **Spot-the-Scam Quiz:** Six student scenarios with a 60-second timer, answer explanations, and session score.
- **Analytics & history:** Recharts category and risk charts, daily volume, searchable/filterable SQLite scan history, and JSON export. Source URLs, files, and chat contents are not stored in history.
- **Browser extension:** Chrome/Edge Manifest V3 popup that sends the active HTTP(S) tab URL to the local URL scanner.

## Architecture

```text
Chrome / Edge popup ───────────────┐
																	 v
React + Vite dashboard ───────> FastAPI scanner API
	Scanner Hub (5 inputs)           ├─ URL heuristics + bounded DNS/TLS/WHOIS
	Analytics / History              ├─ PDF/image text + campus-scam rules
	Timed safety quiz                ├─ chat / UPI / QR / audio analysis
	Official Action Kit              ├─ unified risk response + report templates
																	 └─ SQLite (WAL, anonymized aggregates/history)
```

All five `POST /api/scan-*` routes return the same response shape: `scan_id`, `scan_type`, `risk_score`, `verdict`, `confidence`, `summary`, `red_flags` (including `legit_contrast`), `highlighted_text`, `recommended_actions`, `report_kit`, and `metadata`. Verdict thresholds are SAFE 0–30, SUSPICIOUS 31–69, HIGH RISK 70–100.

## Requirements

- Windows 10/11 with PowerShell 5.1 or PowerShell 7
- Python 3.11
- Node.js 18 or newer and npm
- Chrome or Edge for the optional unpacked extension
- Tesseract OCR and the ZBar native library are optional. Without them, OCR/QR scanning returns a clear fallback result.

## Run the backend (PowerShell)

Open Terminal 1 at the repository root (`scamshield-campus/`):

```powershell
cd .\backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
Copy-Item .env.example .env
python samples\generate_samples.py
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

The API health check is http://localhost:8000/health. If PowerShell blocks activation, use `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass` in that terminal, then activate the environment again.

## Run the frontend (PowerShell)

Open Terminal 2 at the repository root:

```powershell
cd .\frontend
npm install
Copy-Item .env.example .env
npm run dev
```

Open http://localhost:5173. `VITE_API_URL` defaults to `http://localhost:8000`; change it in `frontend/.env` only if the API is listening elsewhere. Restart Vite after changing the environment file.

## Load the browser extension

1. Start the backend on `http://localhost:8000`.
2. In Chrome, open `chrome://extensions`; in Edge, open `edge://extensions`.
3. Turn on **Developer mode**.
4. Choose **Load unpacked** and select the repository's `extension/` folder.
5. Pin ScamShield Campus, open an HTTP(S) page, open the extension popup, and choose **Scan This Page**. The first request asks the local API to analyze the active page URL; the popup shows the verdict and up to three flags.

The extension requests `activeTab` and `tabs` permissions and only calls the explicitly listed local API host. Browser-internal pages (`chrome://`, `edge://`) and non-HTTP(S) URLs cannot be scanned. The full dashboard link opens http://localhost:5173.

## Judge demo inputs

Use **Load Realistic Demo** in each Scanner Hub tab to submit its example in one click. The document and voice-note buttons fetch their generated samples from the backend; the URL, chat, and UPI buttons submit deterministic sample text.

- URL: `http://internshalaa-campus.xyz/offer?registration=1499`
- Offer PDF: `backend/samples/fake_internship_offer.pdf` (fictional sample generated by `python samples\generate_samples.py`)
- Chat: “Found you on LinkedIn, move to Telegram. Earn ₹2,000/day liking videos. Pay a refundable ₹499 task deposit today to unlock withdrawal.”
- UPI: `upi://pay?pa=refund-desk@ybl&pn=Campus%20Refund%20Desk&am=1499&cu=INR`
- Voice note: `backend/samples/synthetic_tone_demo.wav` (steady tone fixture for testing the non-speech warning; it is not a deepfake sample)

Try `GET /api/analytics`, `GET /api/history`, and `GET /api/quiz` after scans to see local aggregates, anonymized history, and the six quiz scenarios. The extension URL endpoint is `POST /api/scan-url`.

## AI & Tool Usage Disclosure

This project was implemented with AI coding assistance from **GitHub Copilot in VS Code** using the team-authored ScamShield specifications. Copilot helped draft and revise application code, styles, sample data, and documentation; the implementation was iteratively checked with local Python/API runs, frontend builds, and browser interaction checks. The project authors remain responsible for reviewing the code, validating findings, and accurately describing their contributions.

The normal scan path is deterministic and rule-based. No external LLM inference is required; the optional explanation integration is disabled by default and only sends a request if an operator deliberately configures an API key and enables it. Audio scores are acoustic heuristics, not an ML deepfake verdict. Optional OCR and QR decoding depend on local binaries and fail back without uploading their content to an outside service.

**Event-window disclosure:** this repository and its AI-assisted implementation were worked on before the published Aether '27 build window (4 Jan–29 Jan 2027). Do not claim that this code was created inside that window. Confirm the current Cosmo Hacks 2026 and Aether '27 rules with the organizers and disclose this development history and any team contributions accurately. No separate pre-existing Cosmo Hacks helper module was intentionally imported for this build.

## Safety and privacy notes

SQLite stores scan ID, time, type, score, verdict, short summary, and flag codes; it does not persist submitted URLs, files, chat text, audio, or filenames. URL checks have short timeouts, do not automatically follow redirects, pin requests to verified public addresses, and refuse local/private hosts and non-standard ports. WHOIS, DNS, HTTP, OCR, QR, and audio decode failures return heuristic or unreadable results rather than being treated as proof of safety.

For suspected financial cybercrime in India, preserve the original evidence and report through the official channel at https://cybercrime.gov.in or call 1930. Never share an OTP, UPI PIN, password, or card CVV with a recruiter or support contact.