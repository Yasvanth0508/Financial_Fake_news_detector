# 🐍 FinGuard AI - Backend API Service

FastAPI Python backend service for **FinGuard AI**. Integrates LLM analysis (Mistral AI), web search (Tavily), financial market data (Finnhub, yFinance, NewsAPI), OCR image scanning (Tesseract), and database logging (Supabase).

## 🚀 Quick Start

```bash
# 1. Create & activate virtual environment
python -m venv venv

# Windows:
venv\Scripts\activate
# Linux/macOS:
source venv/bin/activate

# 2. Install dependencies
pip install -r requirements.txt

# 3. Setup environment variables
cp .env.example .env

# 4. Start backend server
uvicorn main:app --reload --port 8000
```

## 🐳 Docker

```bash
docker build -t finguard-backend .
docker run -p 8000:8000 --env-file .env finguard-backend
```

## 📖 API Documentation

Interactive OpenAPI (Swagger) documentation is available at `http://localhost:8000/docs` when running the server.
