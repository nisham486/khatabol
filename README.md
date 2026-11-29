# KhataBol — Voice-First Daily Ledger & Udhaar Helper for India

KhataBol is a voice-first daily transaction, credit (*udhaar*), repayment, and end-of-day summary (*Aaj Ka Hisaab*) web app built for Indian micro-merchants (kirana shops, vegetable/fruit vendors, tea stalls) and their everyday customers.

It boots out of the box on `http://localhost:3000` with **zero secret API keys** and **no `.env` file required**.

## Key Features
- **True Multi-Language Voice & Speech**: Supports **Kannada (`kn-IN`)**, **Hindi (`hi-IN`)**, **Tamil (`ta-IN`)**, **Telugu (`te-IN`)**, and **English - India (`en-IN`)** via browser-native `SpeechRecognition` (with live interim transcript & one-tap retry) and `speechSynthesis` (with OS voice matching and clean fallback).
- **Code-Mixed NLP Parser**: Understands phrases like:
  - `"Ramesh 2 kilo rice 120, 50 UPI, baaki udhaar"`
  - `"Priya ka balance batao"`
  - `"Priya 50 cash diya"`
  - `"Aaj ka hisaab"`
- **Safety & Disambiguation**: Highlights uncertain or conflicting fields in amber and speaks a clarification prompt in the selected language before saving.
- **Persistent Local Ledger & Backups**: Stores customers and transactions in `data/khata.json` with one-click **Export CSV**, **Backup JSON**, **Manual Entry**, and **Reset Demo**.
- **Aaj Ka Hisaab & Safe Draft Reminders**: Summarizes daily Sales, Cash, UPI, and New Udhaar with polite draft reminders in the selected language (preview only — never sent externally without confirmation).

## Run Locally (Node.js)

```bash
npm install
npm start
```
Open **http://localhost:3000** in Chrome or Edge.

## Run with Docker (Port 3000)

```bash
docker compose up --build
```
Open **http://localhost:3000**.

## Project Structure

- `server.js` — Express backend, persistent `data/khata.json` storage, code-mixed NLP parser, and CSV/JSON export & demo reset routes
- `public/index.html` — Responsive 3-tab UI (*Counter & Voice*, *Aaj Ka Hisaab*, *How It Works & Pitch*)
- `public/styles.css` — High-contrast warm Indian fintech theme (`>= 48px` touch targets)
- `public/app.js` — Multi-language Web Speech API integration, live confirmation card, and local fallbacks
- `data/khata.json` — Persistent JSON ledger on disk
- `Dockerfile` & `docker-compose.yml` — Containerized deployment mapped to `3000:3000`
