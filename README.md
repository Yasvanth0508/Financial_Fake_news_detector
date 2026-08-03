# 🛡️ FinGuard AI - Financial Fake News & Scam Detector

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![FastAPI](https://img.shields.io/badge/Backend-FastAPI-009688.svg?logo=fastapi)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/Frontend-React_19-61DAFB.svg?logo=react)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Build-Vite-646CFF.svg?logo=vite)](https://vitejs.dev/)
[![TypeScript](https://img.shields.io/badge/Language-TypeScript-3178C6.svg?logo=typescript)](https://www.typescriptlang.org/)
[![Python](https://img.shields.io/badge/Python-3.10+-3776AB.svg?logo=python)](https://www.python.org/)

**FinGuard AI** is an intelligent, multi-modal financial fake news and scam detection platform. It empowers users, investors, and traders to verify financial claims, social media rumors, investment tips, news articles, OCR screenshots, and YouTube videos against real-time market data and authoritative web sources.

---

## ✨ Key Features

- **📰 Financial Claim & News Verification**: Analyzes text claims using **Mistral AI (LLM)** combined with real-time web search (**Tavily**), financial market feeds (**Finnhub**, **yFinance**), and live news reports (**NewsAPI**).
- **🖼️ Image & OCR Screenshot Analysis**: Upload screenshots of financial advice, chat messages, or promo images. Uses **Tesseract OCR** to extract text and evaluate claim credibility.
- **🎥 YouTube Video Fact-Checker**: Automatically extracts transcripts from YouTube financial advice videos to detect misleading investment advice or fake news.
- **📊 Interactive Dashboard & History**: View verified reports, truth scores, and detailed breakdowns backed by **Supabase**.
- **🌐 Glassmorphic Modern UI**: Built with React 19, Tailwind CSS, Motion animations, and Three.js background visuals for a premium user experience.

---

## 📁 Repository Structure

```text
Fintech_fake_news_2/
├── frontend/                 # Vite + React 19 + TypeScript Web Client
│   ├── public/               # Static assets & web redirects
│   ├── src/                  # React source code
│   │   ├── components/       # Reusable UI components
│   │   ├── lib/              # Supabase client & utilities
│   │   ├── pages/            # App pages (Landing, Analyzer, Dashboard, Auth)
│   │   ├── App.tsx           # Main application routing
│   │   └── main.tsx          # Entrypoint
│   ├── package.json          # Frontend dependencies & scripts
│   ├── vite.config.ts        # Vite configuration
│   └── .env.example          # Environment variable template
│
├── backend/                  # FastAPI Python Service
│   ├── main.py               # API endpoints & verification engine
│   ├── requirements.txt      # Python dependencies
│   ├── Dockerfile            # Container configuration
│   └── .env.example          # Environment variable template
│
├── .gitignore                # Root Git ignore rules
└── README.md                 # Project documentation
```

---

## 🛠️ Tech Stack

### Frontend
- **Framework**: React 19, Vite, TypeScript
- **Styling**: Tailwind CSS, Lucide Icons, Motion (Framer Motion)
- **Visuals**: Three.js, `@react-three/fiber`, `@react-three/drei`
- **Database / Auth**: Supabase JS Client

### Backend
- **Framework**: FastAPI, Uvicorn
- **AI & LLM**: Mistral AI SDK (`mistral-large-latest`)
- **Web & Fact Search**: Tavily API, SerpAPI
- **Market Data**: Finnhub, NewsAPI, yFinance
- **OCR Engine**: PyTesseract, Pillow (PIL)
- **Database**: Supabase Python Client

---

## 🚀 Getting Started

### Prerequisites
- **Node.js** >= 18.x
- **Python** >= 3.10
- **Tesseract OCR** installed on your system (Required for image scanning):
  - **Windows**: Download installer from [UB-Mannheim Tesseract Wiki](https://github.com/UB-Mannheim/tesseract/wiki)
  - **macOS**: `brew install tesseract`
  - **Linux**: `sudo apt-get install tesseract-ocr`

---

### 1️⃣ Setting Up the Backend

```bash
# Navigate to the backend directory
cd backend

# Create a virtual environment
python -m venv venv

# Activate virtual environment
# On Windows:
venv\Scripts\activate
# On macOS/Linux:
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Copy environment template & configure your API keys
cp .env.example .env
```

Edit your `backend/.env` file to provide the required API keys:
```env
MISTRAL_API_KEY=your_mistral_key
TAVILY_API_KEY=your_tavily_key
SUPABASE_URL=your_supabase_url
SUPABASE_KEY=your_supabase_key
NEWSAPI_KEY=your_newsapi_key
FINNHUB_KEY=your_finnhub_key
SERPAPI_KEY=your_serpapi_key
TESSERACT_PATH=C:\Program Files\Tesseract-OCR\tesseract.exe
```

Start the FastAPI server:
```bash
uvicorn main:app --reload --port 8000
```
Backend API will be live at `http://localhost:8000` (Swagger docs available at `http://localhost:8000/docs`).

---

### 2️⃣ Setting Up the Frontend

```bash
# Open a new terminal and navigate to the frontend directory
cd frontend

# Install Node dependencies
npm install

# Copy environment template & configure environment variables
cp .env.example .env
```

Edit your `frontend/.env` file:
```env
VITE_SUPABASE_URL=https://your-supabase-project.supabase.co
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
VITE_API_BASE_URL=http://localhost:8000
```

Start the Vite development server:
```bash
npm run dev
```
Frontend will be available at `http://localhost:3000`.

---

## 🐳 Running with Docker (Backend)

To run the backend inside a Docker container:

```bash
cd backend

# Build Docker image
docker build -t finguard-backend .

# Run container
docker run -d -p 8000:8000 --env-file .env finguard-backend
```

---

## 📡 API Reference Overview

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Health check endpoint returning API key status & Tesseract path |
| `POST` | `/analyze` | Analyze text claims & news articles for authenticity |
| `POST` | `/ocr` | Upload screenshot image and verify extracted financial text |
| `POST` | `/youtube` | Fact-check YouTube video transcript for financial claims |

---

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
