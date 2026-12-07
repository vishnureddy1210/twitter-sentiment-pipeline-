# Sentify — Everything-Proof Sentiment Analyzer

A full-stack sentiment analysis web app powered by **React + FastAPI + Google Gemini API**, featuring batch CSV analysis, live feed simulation, interactive charts, and 3D/Motion UI enhancements.

## Live Links

- **Live Web App (Frontend):** https://sentify-frontend-nksw.onrender.com
- **Backend API Base URL:** https://twitter-sentiment-pipeline-xghv.onrender.com
- **Interactive API Docs (Swagger UI):** https://twitter-sentiment-pipeline-xghv.onrender.com/docs
- **Health Check Endpoint:** https://twitter-sentiment-pipeline-xghv.onrender.com/api/health
- **GitHub Repository:** https://github.com/vishnureddy1210/twitter-sentiment-pipeline-

## Features

- **Single-Text & Batch CSV Analysis**
  - Positive / Negative / Neutral classification
  - Sentiment score from `-1.00` to `+1.00`
  - Dominant emotion detection, confidence estimate, concise explanation, and keyword extraction
  - Upload CSV files (up to 25 rows, supporting quoted and multi-line cells) and export session results as CSV
- **Multi-View Dashboard (`Dashboard`, `Live Feed`, `Reports`, `Settings`, `Help`)**
  - Sentiment trend line chart, mood gauge, and topic/keyword cloud
  - Simulated real-time Live Feed stream with negative-sentiment alert notifications
  - Interactive onboarding tour and `localStorage` session persistence
- **3D & Motion UI**
  - Lazy-loaded WebGL 3D ambient background (`AmbientScene3D`) that reacts to pointer movement and sentiment color, protected by `SceneErrorBoundary`
  - 3D perspective tilt cards with cursor-tracking teal glare (`TiltCard`)
  - Smooth transitions and micro-interactions via `motion/react` with `prefers-reduced-motion` support
- **Backend-Only API Key**
  - Gemini API key stays strictly on the FastAPI backend

## Stack

- **Frontend:** React 18, Vite 6, Recharts, Lucide, Motion (`motion/react`), Three.js (`@react-three/fiber`, `@react-three/drei`)
- **Backend:** Python, FastAPI, Pydantic, `google-genai`
- **AI:** Google Gemini Developer API (`gemini-3.1-flash-lite` by default)

## Project Structure

```text
├── backend/
│   ├── main.py              # FastAPI app (/api/health, /api/analyze, /api/analyze-batch)
│   ├── requirements.txt     # Python dependencies
│   └── .env.example         # Backend environment template
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── AmbientScene3D.jsx     # Lazy-loaded Three.js background orb & particles
│   │   │   ├── SceneErrorBoundary.jsx # WebGL fallback boundary
│   │   │   └── TiltCard.jsx           # 3D tilt & radial glare wrapper
│   │   ├── App.jsx          # Main Sentify UI, charts, CSV batching, live feed
│   │   ├── main.jsx         # React entry point
│   │   └── style.css        # Dark teal theme & responsive styles
│   ├── vite.config.js       # Vite config with vendor chunk splitting
│   └── package.json
└── README.md
```

## 1. Get a Gemini API key

1. Open https://aistudio.google.com/apikey
2. Sign in and create an API key.
3. Use a model currently marked as **Free of charge** for your project in the Gemini API pricing page: https://ai.google.dev/gemini-api/docs/pricing
4. Check the model's current free-tier quotas and availability in AI Studio. Quotas can change.

**Important:** Free tier means no token charge while within Google's free quota. It is not unlimited or guaranteed to remain free. Do not attach a paid billing account if your requirement is a strict ₹0 spend. If quota is exhausted, wait for reset rather than switching to paid billing. Google's free-tier data-use terms may allow submitted prompts to be used to improve its products; do not send sensitive/private text.

## 2. Configure & start the backend

Open a terminal in the project root:

### Windows PowerShell

```powershell
cd backend
py -m venv venv
.\venv\Scripts\Activate.ps1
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
uvicorn main:app --reload --port 8000
```

Check `http://localhost:8000/api/health`.

## 3. Start the frontend

Open a **second terminal** at the project root:

```powershell
cd frontend
npm install
npm run dev
```

Open the URL printed by Vite, normally `http://localhost:5173`.

To create a production build:

```powershell
npm --prefix frontend run build
```

## 4. Test

Try these example inputs:

- **Positive:** `I absolutely love this app. It makes my work so much easier and saves me hours!`
- **Negative:** `The delivery was late and customer support was incredibly rude. Very disappointed.`
- **Neutral:** `The team product sync meeting is scheduled for 3 PM tomorrow.`

The result shows the sentiment category, score, dominant emotion, confidence, explanation, and keywords. Charts, the topic cloud, and session history update automatically. You can also test **Upload CSV** with a file containing a `text` (or `review`, `tweet`, `comment`) column.

## API endpoints

- `GET /api/health` — backend and key configuration status
- `POST /api/analyze` — analyze a single text: `{"text": "I love this product!"}`
- `POST /api/analyze-batch` — analyze up to 25 texts: `{"texts": ["Great app!", "Too slow."]}` (validates safety filters, token truncation, and exact result count alignment)

## Security and cost notes

- Never put your Gemini API key in frontend source code or commit `backend/.env`.
- `.env` is ignored by Git.
- Do not expose the development server publicly with an unrestricted API key.
- This starter has no user authentication, persistent database, or public deployment hardening.
- The free quota has provider-defined RPM, TPM, and RPD limits. This app does not bypass them. Add rate limiting and abuse protection before public deployment.
- Gemini's confidence is a model-estimated indicator, not a calibrated statistical probability.
- Emotion labels are an AI interpretation of text, not a diagnosis or definitive statement about a person's internal state.

## Troubleshooting

- **API key missing:** Confirm the key is in `backend/.env`, with no quotes needed, then restart FastAPI.
- **Quota or rate-limit error:** Inspect backend terminal logs and AI Studio usage. Wait for quota reset. Do not enable paid billing if you need to keep costs at ₹0.
- **Model not found / unavailable:** Set `GEMINI_MODEL` to a model available to your project and listed as free on Google's current pricing page.
- **Frontend cannot connect:** Make sure FastAPI is running on port `8000` and Vite on port `5173`, and that `FRONTEND_ORIGINS` in `backend/.env` matches your frontend URL.
