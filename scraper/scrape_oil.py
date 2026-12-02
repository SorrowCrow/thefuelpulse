"""Fetch daily Brent crude oil futures closes and write output/src/data/oil-price.json.

Standard library only. Source: Yahoo Finance public chart endpoint (symbol BZ=F).
Output shape: {symbol, currency, last_updated, points: [{date: "YYYY-MM-DD", close: number}]}
"""
import json
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

SYMBOL = "BZ=F"
URL = f"https://query1.finance.yahoo.com/v8/finance/chart/{SYMBOL}?range=6mo&interval=1d"
OUT = Path(__file__).resolve().parent.parent / "output" / "src" / "data" / "oil-price.json"


def fetch():
    req = urllib.request.Request(URL, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=20) as resp:
        return json.load(resp)


def parse(payload):
    result = payload["chart"]["result"][0]
    stamps = result.get("timestamp") or []
    closes = result["indicators"]["quote"][0].get("close") or []
    points = []
    for ts, close in zip(stamps, closes):
        if close is None:
            continue
        date = datetime.fromtimestamp(ts, tz=timezone.utc).strftime("%Y-%m-%d")
        points.append({"date": date, "close": round(float(close), 2)})
    return {
        "symbol": SYMBOL,
        "currency": result.get("meta", {}).get("currency", "USD"),
        "last_updated": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "points": points,
    }


def main():
    try:
        data = parse(fetch())
    except Exception as exc:  # network or payload problems must not break the data job
        print(f"Oil price fetch failed ({exc}); keeping existing file.")
        return
    if not data["points"]:
        print("No oil price points returned; keeping existing file.")
        return
    OUT.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {len(data['points'])} oil price points to {OUT}")


if __name__ == "__main__":
    main()
