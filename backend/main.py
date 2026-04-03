from fastapi import FastAPI, HTTPException, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
from mistralai import Mistral
from tavily import TavilyClient
from supabase import create_client
from serpapi import GoogleSearch
from youtube_transcript_api import YouTubeTranscriptApi
from newsapi import NewsApiClient
import finnhub
import yfinance as yf
import requests
import pytesseract
from PIL import Image
import io
import os
import json
from datetime import datetime, timedelta

load_dotenv()


pytesseract.pytesseract.tesseract_cmd = os.getenv(
    "TESSERACT_PATH",
    r"C:\Program Files\Tesseract-OCR\tesseract.exe"
)


mistral = Mistral(api_key=os.getenv("MISTRAL_API_KEY"))
tavily = TavilyClient(api_key=os.getenv("TAVILY_API_KEY"))
supabase = create_client(os.getenv("SUPABASE_URL"), os.getenv("SUPABASE_KEY"))
newsapi = NewsApiClient(api_key=os.getenv("NEWSAPI_KEY"))
finnhub_client = finnhub.Client(api_key=os.getenv("FINNHUB_KEY"))

MISTRAL_MODEL = "mistral-large-latest"

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── health check ──────────────────────────────────────────
@app.get("/health")
def health():
    return {
        "status": "ok",
        "mistral_key_set": bool(os.getenv("MISTRAL_API_KEY")),
        "tavily_key_set": bool(os.getenv("TAVILY_API_KEY")),
        "supabase_url_set": bool(os.getenv("SUPABASE_URL")),
        "serpapi_key_set": bool(os.getenv("SERPAPI_KEY")),
        "newsapi_key_set": bool(os.getenv("NEWSAPI_KEY")),
        "finnhub_key_set": bool(os.getenv("FINNHUB_KEY")),
        "tesseract_path": os.getenv("TESSERACT_PATH"),
    }

# ── mistral chat helper ───────────────────────────────────
def call_mistral(prompt: str) -> str:
    response = mistral.chat.complete(
        model=MISTRAL_MODEL,
        messages=[{"role": "user", "content": prompt}]
    )
    return response.choices[0].message.content.strip()

# ── mistral embedding helper ──────────────────────────────
def get_embedding(text: str) -> list[float]:
    response = mistral.embeddings.create(
        model="mistral-embed",
        inputs=[text]
    )
    return response.data[0].embedding

# ── youtube transcript ────────────────────────────────────
def extract_youtube_transcript(url: str) -> str:
    if "youtu.be/" in url:
        video_id = url.split("youtu.be/")[1].split("?")[0]
    elif "watch?v=" in url:
        video_id = url.split("watch?v=")[1].split("&")[0]
    else:
        raise ValueError("Invalid YouTube URL format")
    try:
        transcript_list = YouTubeTranscriptApi.get_transcript(video_id)
        full_text = " ".join([entry["text"] for entry in transcript_list])
        if not full_text.strip():
            raise ValueError("Transcript is empty")
        return full_text.strip()
    except Exception as e:
        raise ValueError(f"Could not fetch transcript: {str(e)}")

# ── ocr ───────────────────────────────────────────────────
def extract_text_from_image(file_bytes: bytes) -> str:
    image = Image.open(io.BytesIO(file_bytes))
    if image.mode != "RGB":
        image = image.convert("RGB")
    text = pytesseract.image_to_string(image).strip()
    if not text:
        raise ValueError("No text could be extracted from the image")
    return text

# ── rag query ─────────────────────────────────────────────
def query_rag(claim: str) -> list[dict]:
    try:
        embedding = get_embedding(claim)
        response = supabase.rpc("match_claims", {
            "query_embedding": embedding,
            "match_threshold": 0.85,
            "match_count": 3
        }).execute()
        results = response.data
        if not results:
            return []
        evidence = []
        for r in results:
            evidence.append({
                "source": "rag",
                "query": claim,
                "title": f"Previously verified: {r['claim_text'][:60]}",
                "url": r.get("source", ""),
                "content": r.get("explanation", ""),
                "similarity": r.get("similarity", 0),
                "verdict": r.get("verdict", ""),
                "result": r.get("result", "")
            })
        return evidence
    except Exception as e:
        print(f"RAG query failed: {str(e)}")
        return []

# ── rag ingest ────────────────────────────────────────────
def ingest_to_rag(claim_results: list, verdict: str) -> None:
    try:
        for claim in claim_results:
            result = claim.get("result", "")
            if result not in ["SUPPORTED", "REFUTED"]:
                continue
            claim_text = claim.get("claim", "")
            if not claim_text:
                continue
            embedding = get_embedding(claim_text)
            supabase.table("claim_vectors").insert({
                "claim_text": claim_text,
                "verdict": verdict,
                "result": result,
                "source": claim.get("source", ""),
                "explanation": claim.get("explanation", ""),
                "embedding": embedding
            }).execute()
    except Exception as e:
        print(f"RAG ingest failed silently: {str(e)}")

# ── phase 2: extract claims ───────────────────────────────
def extract_claims(text: str) -> dict:
    prompt = f"""
You are a financial fact-checking assistant.
Analyze the following financial news text and extract structured information.

Return ONLY valid JSON with this exact shape, no prose, no markdown:
{{
  "entities": {{
    "companies": [],
    "tickers": [],
    "periods": [],
    "amounts": []
  }},
  "claims": [],
  "search_queries": []
}}

Rules:
- claims: list of individual checkable factual statements from the text
- search_queries: exactly 5 targeted search strings to verify those claims
- entities: key financial entities mentioned

News text:
{text}
"""
    raw = call_mistral(prompt)
    if raw.startswith("```"):
        raw = raw.split("```")[1]
        if raw.startswith("json"):
            raw = raw[4:]
    raw = raw.strip()
    return json.loads(raw)

# ── phase 2.5: route claims ───────────────────────────────
def route_claims(claims: list[str], entities: dict) -> list[dict]:
    """
    Mistral reads each claim and decides which
    additional APIs to call on top of Tavily + SERP.
    Tavily + SERP always run — this decides what extra APIs run.
    """
    prompt = f"""
You are a financial fact-checking assistant.
For each claim below, decide which ADDITIONAL data sources should be used
to verify it. Note that Tavily and SERP web search will ALWAYS run for
every claim. You are only deciding what specialist APIs to add on top.

Return ONLY valid JSON as a list, no prose, no markdown:
[
  {{
    "claim": "<exact claim text>",
    "api_categories": ["COMPANY_NEWS" | "FINANCIAL_NUMBERS" | "STOCK_MARKET" | "GENERAL"],
    "ticker": "<stock ticker if mentioned, else empty string>",
    "company": "<company name if mentioned, else empty string>"
  }}
]

Category rules — pick all that apply:
- COMPANY_NEWS: CEO changes, acquisitions, product launches, layoffs, partnerships
  → adds: NewsAPI + Finnhub
- FINANCIAL_NUMBERS: revenue, earnings, profit, growth percentage, EPS, debt amounts
  → adds: SEC EDGAR + Yahoo Finance
- STOCK_MARKET: stock price, market cap, 52 week high/low, trading volume
  → adds: Yahoo Finance + Finnhub
- GENERAL: macroeconomic claims, no specific company or ticker
  → adds: NewsAPI only

A claim can have multiple categories.
Extract ticker from context: Tesla=TSLA, Apple=AAPL, Microsoft=MSFT,
Amazon=AMZN, Nvidia=NVDA, Meta=META, Google=GOOGL, Netflix=NFLX

Claims to route:
{json.dumps(claims, indent=2)}

Known entities:
{json.dumps(entities, indent=2)}
"""
    raw = call_mistral(prompt)
    if raw.startswith("```"):
        raw = raw.split("```")[1]
        if raw.startswith("json"):
            raw = raw[4:]
    raw = raw.strip()
    return json.loads(raw)

# ── tavily search (always runs) ───────────────────────────
def search_tavily(query: str) -> list[dict]:
    """
    Always called for every claim.
    General web search for broad evidence.
    """
    try:
        result = tavily.search(query=query, max_results=3)
        evidence = []
        for r in result.get("results", []):
            evidence.append({
                "source": "tavily",
                "query": query,
                "title": r.get("title", ""),
                "url": r.get("url", ""),
                "content": r.get("content", "")[:500]
            })
        return evidence
    except Exception as e:
        print(f"Tavily search failed: {str(e)}")
        return []

# ── serp search (always runs) ─────────────────────────────
def search_serp(query: str) -> list[dict]:
    """
    Always called for every claim.
    Google search fallback for broad evidence.
    """
    try:
        search = GoogleSearch({
            "q": query,
            "api_key": os.getenv("SERPAPI_KEY"),
            "num": 3
        })
        results = search.get_dict()
        evidence = []
        for r in results.get("organic_results", []):
            evidence.append({
                "source": "serp",
                "query": query,
                "title": r.get("title", ""),
                "url": r.get("link", ""),
                "content": r.get("snippet", "")[:500]
            })
        return evidence
    except Exception as e:
        print(f"SERP search failed: {str(e)}")
        return []

# ── newsapi search (conditional) ─────────────────────────
def search_newsapi(query: str, company: str = "") -> list[dict]:
    """
    Called when category is COMPANY_NEWS or GENERAL.
    Searches verified news publishers only.
    """
    try:
        search_query = f"{company} {query}".strip() if company else query
        response = newsapi.get_everything(
            q=search_query,
            language="en",
            sort_by="relevancy",
            page_size=5
        )
        evidence = []
        for article in response.get("articles", []):
            if not article.get("title") or not article.get("url"):
                continue
            evidence.append({
                "source": "newsapi",
                "query": search_query,
                "title": article.get("title", ""),
                "url": article.get("url", ""),
                "content": article.get("description", "")[:500],
                "publisher": article.get("source", {}).get("name", ""),
                "published_at": article.get("publishedAt", "")
            })
        return evidence
    except Exception as e:
        print(f"NewsAPI search failed: {str(e)}")
        return []

# ── finnhub search (conditional) ─────────────────────────
def search_finnhub(ticker: str) -> list[dict]:
    """
    Called when category is COMPANY_NEWS or STOCK_MARKET.
    Fetches last 30 days of company specific news.
    """
    if not ticker:
        return []
    try:
        today = datetime.today().strftime("%Y-%m-%d")
        month_ago = (datetime.today() - timedelta(days=30)).strftime("%Y-%m-%d")
        news = finnhub_client.company_news(ticker.upper(), _from=month_ago, to=today)
        evidence = []
        for article in news[:5]:
            evidence.append({
                "source": "finnhub",
                "query": ticker,
                "title": article.get("headline", ""),
                "url": article.get("url", ""),
                "content": article.get("summary", "")[:500],
                "publisher": article.get("source", "")
            })
        return evidence
    except Exception as e:
        print(f"Finnhub search failed: {str(e)}")
        return []

# ── sec edgar search (conditional) ───────────────────────
def search_sec_edgar(company: str, query: str) -> list[dict]:
    """
    Called when category is FINANCIAL_NUMBERS.
    Searches official SEC filings — 10-K, 10-Q, 8-K.
    """
    if not company:
        return []
    try:
        search_term = f"{company} {query}".strip()
        url = f"https://efts.sec.gov/LATEST/search-index?q={requests.utils.quote(search_term)}&dateRange=custom&startdt=2020-01-01&forms=10-K,10-Q,8-K"
        headers = {"User-Agent": "FinFact financial-fact-checker@example.com"}
        response = requests.get(url, headers=headers, timeout=10)
        if response.status_code != 200:
            return []
        data = response.json()
        hits = data.get("hits", {}).get("hits", [])
        evidence = []
        for hit in hits[:5]:
            source = hit.get("_source", {})
            evidence.append({
                "source": "sec_edgar",
                "query": search_term,
                "title": source.get("file_date", "") + " — " + source.get("form_type", ""),
                "url": f"https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&company={requests.utils.quote(company)}&type={source.get('form_type', '')}&dateb=&owner=include&count=10",
                "content": source.get("period_of_report", "") + " | " + source.get("display_names", "")[:300],
                "form_type": source.get("form_type", ""),
                "filed_date": source.get("file_date", "")
            })
        return evidence
    except Exception as e:
        print(f"SEC EDGAR search failed: {str(e)}")
        return []

# ── yahoo finance search (conditional) ───────────────────
def search_yahoo_finance(ticker: str) -> list[dict]:
    """
    Called when category is FINANCIAL_NUMBERS or STOCK_MARKET.
    Returns real financial data — revenue, earnings, price, market cap.
    """
    if not ticker:
        return []
    try:
        stock = yf.Ticker(ticker.upper())
        info = stock.info
        if not info:
            return []
        content_parts = []
        if info.get("totalRevenue"):
            content_parts.append(f"Total Revenue: ${info['totalRevenue']:,}")
        if info.get("revenueGrowth"):
            content_parts.append(f"Revenue Growth: {info['revenueGrowth']*100:.1f}%")
        if info.get("netIncomeToCommon"):
            content_parts.append(f"Net Income: ${info['netIncomeToCommon']:,}")
        if info.get("trailingEps"):
            content_parts.append(f"EPS: {info['trailingEps']}")
        if info.get("marketCap"):
            content_parts.append(f"Market Cap: ${info['marketCap']:,}")
        if info.get("currentPrice"):
            content_parts.append(f"Current Price: ${info['currentPrice']}")
        if info.get("52WeekHigh"):
            content_parts.append(f"52 Week High: ${info['52WeekHigh']}")
        if info.get("52WeekLow"):
            content_parts.append(f"52 Week Low: ${info['52WeekLow']}")
        if not content_parts:
            return []
        return [{
            "source": "yahoo_finance",
            "query": ticker,
            "title": f"{info.get('longName', ticker)} — Financial Data",
            "url": f"https://finance.yahoo.com/quote/{ticker.upper()}",
            "content": " | ".join(content_parts)
        }]
    except Exception as e:
        print(f"Yahoo Finance search failed: {str(e)}")
        return []

# ── phase 3: evidence search ──────────────────────────────
def search_evidence(claims: list[str], queries: list[str], entities: dict) -> list[dict]:
    """
    Evidence search strategy:
    1. RAG always checked first for every claim
    2. If RAG hit → use stored evidence, still run Tavily + SERP
    3. Tavily + SERP always run for every claim regardless
    4. Additional APIs called on top based on LLM routing decision
    """
    try:
        tagged_claims = route_claims(claims, entities)
    except Exception as e:
        print(f"Routing failed, using GENERAL for all claims: {str(e)}")
        tagged_claims = [
            {
                "claim": c,
                "api_categories": ["GENERAL"],
                "ticker": "",
                "company": ""
            }
            for c in claims
        ]

    all_evidence = []

    for i, tagged in enumerate(tagged_claims):
        claim = tagged.get("claim", "")
        categories = tagged.get("api_categories", ["GENERAL"])
        ticker = tagged.get("ticker", "")
        company = tagged.get("company", "")
        query = queries[i] if i < len(queries) else claim

        print(f"\nClaim {i+1}: {claim[:60]}")
        print(f"Categories: {categories} | Ticker: {ticker} | Company: {company}")

        # ── step 1: rag check ─────────────────────────────
        rag_results = query_rag(claim)
        if rag_results:
            print(f"RAG hit — adding stored evidence")
            all_evidence.extend(rag_results)
        else:
            print(f"RAG miss")

        # ── step 2: tavily always runs ────────────────────
        print(f"Running Tavily...")
        all_evidence.extend(search_tavily(query))

        # ── step 3: serp always runs ──────────────────────
        print(f"Running SERP...")
        all_evidence.extend(search_serp(query))

        # ── step 4: additional apis based on routing ──────
        if "COMPANY_NEWS" in categories:
            print(f"Running NewsAPI + Finnhub (COMPANY_NEWS)...")
            all_evidence.extend(search_newsapi(query, company))
            all_evidence.extend(search_finnhub(ticker))

        if "FINANCIAL_NUMBERS" in categories:
            print(f"Running SEC EDGAR + Yahoo Finance (FINANCIAL_NUMBERS)...")
            all_evidence.extend(search_sec_edgar(company, query))
            all_evidence.extend(search_yahoo_finance(ticker))

        if "STOCK_MARKET" in categories:
            print(f"Running Yahoo Finance + Finnhub (STOCK_MARKET)...")
            all_evidence.extend(search_yahoo_finance(ticker))
            all_evidence.extend(search_finnhub(ticker))

        if "GENERAL" in categories:
            print(f"Running NewsAPI (GENERAL)...")
            all_evidence.extend(search_newsapi(query, company))

    return all_evidence

# ── phase 5: generate verdict ─────────────────────────────
def generate_verdict(text: str, claims: list, evidence: list) -> dict:
    evidence_text = "\n\n".join([
        f"Source ({e['source']}): {e['url']}\nTitle: {e['title']}\nSnippet: {e['content']}"
        for e in evidence
    ])
    prompt = f"""
You are a financial fact-checking assistant.
Given the original news text, extracted claims, and evidence snippets,
produce a verification verdict.

Return ONLY valid JSON with this exact shape, no prose, no markdown:
{{
  "verdict": "REAL" | "FAKE" | "UNVERIFIED",
  "confidence": <integer 0-100>,
  "summary": "<one sentence>",
  "claim_results": [
    {{
      "claim": "<claim text>",
      "result": "SUPPORTED" | "REFUTED" | "UNVERIFIED",
      "source": "<url or empty string>",
      "explanation": "<one sentence>"
    }}
  ]
}}

Rules:
- If confidence is below 70, force verdict to "UNVERIFIED"
- Be strict, financial misinformation is dangerous
- Prefer evidence from established financial sources
- SEC EDGAR and Yahoo Finance evidence is highly reliable
- RAG evidence from previous verified analyses is reliable

Original text:
{text}

Extracted claims:
{json.dumps(claims, indent=2)}

Evidence:
{evidence_text}
"""
    raw = call_mistral(prompt)
    if raw.startswith("```"):
        raw = raw.split("```")[1]
        if raw.startswith("json"):
            raw = raw[4:]
    raw = raw.strip()
    result = json.loads(raw)
    if result.get("confidence", 0) < 70:
        result["verdict"] = "UNVERIFIED"
    return result

# ── main endpoint ─────────────────────────────────────────
@app.post("/analyze")
async def analyze(
    text: str = Form(default=""),
    user_id: str = Form(default=""),
    image: UploadFile = File(default=None),
    youtube_url: str = Form(default="")
):
    image_used = False
    youtube_used = False

    if youtube_url and youtube_url.strip():
        try:
            text = extract_youtube_transcript(youtube_url.strip())
            youtube_used = True
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))

    elif image and image.filename:
        try:
            file_bytes = await image.read()
            text = extract_text_from_image(file_bytes)
            image_used = True
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"OCR failed: {str(e)}")

    if not text or len(text.strip()) < 20:
        raise HTTPException(
            status_code=400,
            detail="Provide a text, image, or valid YouTube URL"
        )

    try:
        # phase 2 — extract claims
        extracted = extract_claims(text)
        claims = extracted.get("claims", [])
        queries = extracted.get("search_queries", [])
        entities = extracted.get("entities", {})

        # phase 3 — evidence search
        # tavily + serp always run
        # additional apis based on llm routing
        evidence = search_evidence(claims, queries, entities)

        # phase 5 — generate verdict
        verdict_data = generate_verdict(text, claims, evidence)

        # phase 6 — ingest verified claims into rag
        ingest_to_rag(
            verdict_data.get("claim_results", []),
            verdict_data.get("verdict", "UNVERIFIED")
        )

        # save to supabase
        supabase.table("analyses").insert({
            "user_id": user_id if user_id else None,
            "input_text": text,
            "claims": claims,
            "evidence": evidence,
            "verdict": verdict_data.get("verdict"),
            "confidence": verdict_data.get("confidence"),
            "summary": verdict_data.get("summary"),
            "claim_results": verdict_data.get("claim_results"),
            "image_used": image_used,
        }).execute()

        return verdict_data

    except json.JSONDecodeError as e:
        raise HTTPException(
            status_code=500,
            detail=f"Mistral returned invalid JSON: {str(e)}"
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))