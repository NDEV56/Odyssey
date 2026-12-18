"""ODYSSEY backend: FRED proxy + static file server.

Menjalankan:
    pip install fastapi uvicorn aiohttp
    set FRED_API_KEY=...        (atau tulis ke .env)
    python server.py

Endpoint:
    GET /health
    GET /api/fred?series=DGS10&limit=120&order=asc
    GET /  dan file frontend (index.html, core.js, ...)
"""
import os
import re
import time

import aiohttp
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
FRED_URL = "https://api.stlouisfed.org/fred/series/observations"
FRONTEND_FILES = {
    "index.html",
    "core.js",
    "indicators.js",
    "chart.js",
    "drawing.js",
    "panels.js",
    "season.js",
    "macro.js",
    "app.js",
}

RSS_FEEDS = [
    "https://www.coindesk.com/arc/outboundfeeds/rss/",
    "https://cointelegraph.com/rss",
    "https://decrypt.co/feed",
    "https://www.theblock.co/rss.xml",
    "https://bitcoinmagazine.com/.rss/full/",
    "https://cryptoslate.com/feed/",
    "https://www.cnbc.com/id/100003114/device/rss/rss.html",
    "https://www.federalreserve.gov/feeds/press_all.xml",
]


def _load_dotenv():
    """Baca pasangan KEY=VALUE dari .env tanpa dependency tambahan."""
    try:
        with open(os.path.join(BASE_DIR, ".env"), "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                k, v = line.split("=", 1)
                k = k.strip()
                v = v.strip().strip('"').strip("'")
                if k and k not in os.environ:
                    os.environ[k] = v
    except FileNotFoundError:
        pass


_load_dotenv()

FRED_API_KEY = os.environ.get("FRED_API_KEY", "")
FINNHUB_API_KEY = os.environ.get("FINNHUB_API_KEY", "")

app = FastAPI(title="ODYSSEY", docs_url=None, redoc_url=None)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["GET"],
    allow_headers=["*"],
)


@app.get("/health")
async def health():
    return {"ok": True, "fred": bool(FRED_API_KEY)}


@app.get("/api/fred")
async def api_fred(series: str, limit: int = 120, order: str = "asc"):
    """Proxy FRED supaya frontend tidak perlu CORS dan key tidak
    terekspos di browser."""
    if not FRED_API_KEY:
        return JSONResponse({"error": "FRED_API_KEY belum diset"}, status_code=503)
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,40}", series or ""):
        return JSONResponse({"error": "series tidak valid"}, status_code=400)
    try:
        lim = int(limit)
    except (TypeError, ValueError):
        lim = 120
    lim = max(1, min(lim, 100000))
    sort_order = "desc" if str(order).strip().lower() == "desc" else "asc"
    params = {
        "series_id": series,
        "api_key": FRED_API_KEY,
        "file_type": "json",
        "sort_order": sort_order,
        "limit": lim,
    }
    try:
        timeout = aiohttp.ClientTimeout(total=10)
        async with aiohttp.ClientSession(timeout=timeout) as session:
            async with session.get(FRED_URL, params=params) as r:
                body = await r.json(content_type=None)
                if r.status != 200:
                    msg = ""
                    if isinstance(body, dict):
                        msg = str(body.get("error_message") or body.get("error") or "")
                    text = "FRED HTTP %s" % r.status
                    if msg:
                        text += " - " + msg
                    return JSONResponse({"error": text}, status_code=502)
                return JSONResponse(body)
    except Exception as e:
        return JSONResponse({"error": str(e)}, status_code=502)


@app.get("/api/news/rss")
async def api_news_rss(url: str):
    """Proxy RSS supaya frontend tidak kena CORS."""
    if not url.startswith(("http://", "https://")):
        return JSONResponse({"error": "URL tidak valid"}, status_code=400)
    try:
        timeout = aiohttp.ClientTimeout(total=10)
        async with aiohttp.ClientSession(headers={"User-Agent": "Odyssey/1.0"}) as session:
            async with session.get(url, timeout=timeout) as r:
                body = await r.text()
        import feedparser
        feed = feedparser.parse(body)
        items = []
        for e in feed.entries[:50]:
            items.append({
                "title": getattr(e, "title", ""),
                "url": getattr(e, "link", ""),
                "source": feed.feed.get("title", "RSS"),
                "ts": int(time.mktime(e.published_parsed)) if getattr(e, "published_parsed", None) else int(time.time()),
            })
        return JSONResponse({"items": items})
    except Exception as e:
        return JSONResponse({"error": str(e)}, status_code=502)


@app.get("/")
async def index():
    return FileResponse(os.path.join(BASE_DIR, "index.html"))


@app.get("/{fname}")
async def frontend_file(fname: str):
    if fname not in FRONTEND_FILES:
        return JSONResponse({"error": "tidak ditemukan"}, status_code=404)
    path = os.path.join(BASE_DIR, fname)
    if not os.path.isfile(path):
        return JSONResponse({"error": "tidak ditemukan"}, status_code=404)
    return FileResponse(path)


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=8000)
