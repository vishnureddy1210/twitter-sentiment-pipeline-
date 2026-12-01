# Everything-Proof Sentiment Analyzer

A full-stack sentiment analysis web app using **React + FastAPI + Google Gemini API**.

## Features

- Positive / Negative / Neutral classification
- Sentiment score from -1.00 to +1.00
- Dominant emotion detection
- Confidence estimate and short explanation
- Keyword extraction
- Session dashboard with distribution pie chart and category bar chart
- Recent analysis list
- No CSV dataset required
- Gemini API key stays on the backend

## Stack

- Frontend: React, Vite, Recharts, Lucide
- Backend: Python, FastAPI, Pydantic
- AI: Google Gemini Developer API (`gemini-3.1-flash-lite` by default)

## 1. Get a Gemini API key

1. Open https://aistudio.google.com/apikey
2. Sign in and create an API key.
3. Use a model currently marked as **Free of charge** for your project in the Gemini API pricing page: https://ai.google.dev/gemini-api/docs/pricing
4. Check the model's current free-tier quotas and availability in AI Studio. Quotas can change.

**Important:** Free tier means no token charge while within Google's free quota. It is not unlimited or guaranteed to remain free. Do not attach a paid billing account if your requirement is a strict ₹0 spend. If quota is exhausted, wait for reset rather than switching to paid billing. Google's free-tier data-use terms may allow submitted prompts to be used to improve its products; do not send sensitive/private text.

## 2. Configure the backend

Open a terminal in the project root:

### Windows PowerShell

```powershell
cd backend
py -m venv .venv
.\\.venv\\Scripts\\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

Open `backend/.env` and replace the placeholder:

```env
GEMINI_API_KEY=your_actual_key_here
GEMINI_MODEL=gemini-3.1-flash-lite
FRONTEND_ORIGINS=http://localhost:5173
```

If that model is not available to your AI Studio project, choose a model currently shown as free in the official pricing page and update `GEMINI_MODEL`.

Start FastAPI:

```powershell
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

Check `http://127.0.0.1:8000/api/health`.

## 3. Start the frontend

Open a **second terminal** at the project root:

```powershell
cd frontend
npm install
npm run dev
```

Open the URL printed by Vite, normally http://localhost:5173.

## 4. Test

Try these example inputs:

- Positive: `I absolutely love this app. It makes my work so much easier!`
- Negative: `The delivery was late and customer support was incredibly rude.`
- Neutral: `The meeting is scheduled for 3 PM tomorrow.`

The result should show the category, score, emotion, confidence, explanation and keywords. Charts update as you analyze more text.

## API endpoints

- `GET /api/health` — backend and key configuration status
- `POST /api/analyze` — analyze a JSON body such as `{"text":"I love this product!"}`

## Security and cost notes

- Never put your Gemini API key in frontend source code or commit `backend/.env`.
- `.env` is ignored by Git.
- Do not expose the development server publicly with an unrestricted API key.
- This starter has no user authentication, persistent database, or public deployment hardening.
- The free quota has provider-defined RPM, TPM and RPD limits. This app does not bypass them. Add rate limiting and abuse protection before public deployment.
- Gemini's confidence is a model-estimated indicator, not a calibrated statistical probability.
- Emotion labels are an AI interpretation of text, not a diagnosis or definitive statement about a person's internal state.

## Troubleshooting

**API key missing:** confirm the key is in `backend/.env`, with no quotes needed, then restart FastAPI.

**Quota or rate-limit error:** inspect backend terminal logs and AI Studio usage. Wait for quota reset. Do not enable paid billing if you need to keep costs at ₹0.

**Model not found / unavailable:** set `GEMINI_MODEL` to a model available to your project and listed as free on Google's current pricing page.

**Frontend cannot connect:** make sure FastAPI is running on port 8000 and Vite on port 5173.
