"""Daily market snapshot: pulls key macro series from FRED and headlines from
Google News RSS, then writes dashboard/data/latest.json and appends to
dashboard/data/history.csv. Standard library only, so the GitHub Action needs no installs."""
import csv
import datetime as dt
import io
import json
import os
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "dashboard", "data")
UA = {"User-Agent": "Mozilla/5.0 (market-dashboard; +https://github.com)"}

# id: (FRED series, label, transform)
SERIES = {
    "fed_upper": ("DFEDTARU", "Fed funds target (upper)", "level"),
    "fed_lower": ("DFEDTARL", "Fed funds target (lower)", "level"),
    "cpi_yoy": ("CPIAUCSL", "CPI inflation, y/y", "yoy"),
    "core_pce_yoy": ("PCEPILFE", "Core PCE, y/y", "yoy"),
    "unemployment": ("UNRATE", "Unemployment rate", "level"),
    "ust10": ("DGS10", "10-year Treasury yield", "level"),
    "ust2": ("DGS2", "2-year Treasury yield", "level"),
    "mortgage30": ("MORTGAGE30US", "30-year mortgage rate", "level"),
    "sp500": ("SP500", "S&P 500", "level"),
}

NEWS = {
    "retail": ["retail sales", "retail stocks", "Urban Outfitters", "Abercrombie Fitch"],
    "markets": ["stock market today", "Federal Reserve rates", "inflation report", "Oracle stock", "homebuilder stocks", "Affirm stock"],
}


def get(url, timeout=30):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read().decode("utf-8", "replace")


def fred(series_id):
    text = get(f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={series_id}")
    rows = []
    for row in csv.reader(io.StringIO(text)):
        if len(row) < 2 or row[1] in (".", "") or not row[0][:1].isdigit():
            continue
        try:
            rows.append((row[0], float(row[1])))
        except ValueError:
            continue
    return rows


def latest(rows, transform):
    if not rows:
        return None, None
    date, value = rows[-1]
    if transform == "yoy":
        target = (dt.date.fromisoformat(date) - dt.timedelta(days=365)).isoformat()[:7]
        prior = [v for d, v in rows if d[:7] == target]
        if not prior:
            return date, None
        value = round((value / prior[0] - 1) * 100, 1)
    return date, round(value, 2)


def news(query, n=6):
    url = "https://news.google.com/rss/search?" + urllib.parse.urlencode(
        {"q": query + " when:2d", "hl": "en-US", "gl": "US", "ceid": "US:en"})
    root = ET.fromstring(get(url))
    out = []
    for item in root.iter("item"):
        title = (item.findtext("title") or "").strip()
        link = (item.findtext("link") or "").strip()
        source = (item.findtext("source") or "").strip()
        pub = (item.findtext("pubDate") or "").strip()
        if source and title.endswith(" - " + source):
            title = title[: -len(" - " + source)]
        out.append({"title": title, "link": link, "source": source, "published": pub, "query": query})
        if len(out) >= n:
            break
    return out


def yahoo_closes(ticker):
    url = f"https://query1.finance.yahoo.com/v8/finance/chart/{ticker}?range=3mo&interval=1d"
    data = json.loads(get(url))["chart"]["result"][0]
    stamps = data.get("timestamp") or []
    closes = data["indicators"]["quote"][0].get("close") or []
    out = []
    for t, c in zip(stamps, closes):
        if c is None:
            continue
        day = dt.datetime.fromtimestamp(t, dt.timezone.utc).date().isoformat()
        out.append({"date": day, "close": round(float(c), 2)})
    return out


def stooq_closes(ticker):
    text = get(f"https://stooq.com/q/d/l/?s={ticker.lower()}.us&i=d")
    rows = [r for r in csv.DictReader(io.StringIO(text)) if r.get("Close") not in (None, "", "N/D")]
    return [{"date": r["Date"], "close": round(float(r["Close"]), 2)} for r in rows[-65:]]


def update_prices(errors):
    """Previous closes for the watchlist tickers; keeps the old series if both sources fail."""
    wl_path = os.path.join(DATA, "watchlist.json")
    pr_path = os.path.join(DATA, "prices.json")
    if not os.path.exists(wl_path):
        return
    tickers = [r["ticker"] for r in json.load(open(wl_path))["rows"]]
    old = json.load(open(pr_path))["prices"] if os.path.exists(pr_path) else {}
    prices = {}
    for t in tickers:
        series = []
        for fetch in (yahoo_closes, stooq_closes):
            try:
                series = fetch(t)
                if len(series) >= 2:
                    break
            except Exception as e:
                errors.append(f"prices {t} via {fetch.__name__}: {e}")
        if len(series) < 2:
            series = old.get(t, [])
        prices[t] = series[-65:]
    with open(pr_path, "w") as f:
        json.dump({"updated": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"), "prices": prices}, f, indent=1)


def main():
    now = dt.datetime.now(dt.timezone.utc)
    macro, errors = [], []
    for key, (sid, label, transform) in SERIES.items():
        try:
            date, value = latest(fred(sid), transform)
        except Exception as e:  # keep going if one series fails
            date, value = None, None
            errors.append(f"{sid}: {e}")
        macro.append({"id": key, "series": sid, "label": label, "value": value, "as_of": date,
                      "source": f"https://fred.stlouisfed.org/series/{sid}"})

    headlines = {}
    for group, queries in NEWS.items():
        seen, items = set(), []
        for q in queries:
            try:
                for it in news(q):
                    if it["title"] not in seen:
                        seen.add(it["title"])
                        items.append(it)
            except Exception as e:
                errors.append(f"news '{q}': {e}")
        headlines[group] = items[:15]

    os.makedirs(DATA, exist_ok=True)
    update_prices(errors)
    with open(os.path.join(DATA, "latest.json"), "w") as f:
        json.dump({"updated": now.isoformat(timespec="seconds"), "macro": macro,
                   "headlines": headlines, "errors": errors}, f, indent=1)

    hist = os.path.join(DATA, "history.csv")
    cols = ["date"] + list(SERIES)
    today = now.date().isoformat()
    rows = []
    if os.path.exists(hist):
        with open(hist) as f:
            rows = [r for r in csv.DictReader(f) if r.get("date") != today]
    rows.append({"date": today, **{m["id"]: "" if m["value"] is None else m["value"] for m in macro}})
    with open(hist, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=cols, extrasaction="ignore")
        w.writeheader()
        w.writerows(rows)
    print(f"Updated {today}; {len(errors)} errors")
    for e in errors:
        print("  ", e)


if __name__ == "__main__":
    main()
