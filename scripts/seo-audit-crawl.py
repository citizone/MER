#!/usr/bin/env python3
"""Ahrefs-equivalent crawl over Next.js prerendered HTML.
Usage: ahrefs-crawl.py <server/app dir> [--json out.json]"""
import sys, os, re, json, html as htmlmod
from collections import Counter, defaultdict

root = sys.argv[1]
pages = {}
for dirpath, _, files in os.walk(root):
    for f in files:
        if f.endswith(".html"):
            full = os.path.join(dirpath, f)
            rel = os.path.relpath(full, root)[:-5]  # strip .html
            if rel.endswith("/index"): rel = rel[:-6]
            if rel == "index": rel = ""
            path = "/" + rel if rel else "/"
            pages[path] = open(full, encoding="utf-8", errors="ignore").read()

def meta(h, name):
    m = re.search(r'<meta[^>]+name="%s"[^>]+content="([^"]*)"' % re.escape(name), h)
    if not m:
        m = re.search(r'<meta[^>]+content="([^"]*)"[^>]+name="%s"' % re.escape(name), h)
    return htmlmod.unescape(m.group(1)) if m else None

def canon(h):
    m = re.search(r'<link[^>]+rel="canonical"[^>]+href="([^"]*)"', h)
    if not m:
        m = re.search(r'<link[^>]+href="([^"]*)"[^>]+rel="canonical"', h)
    return m.group(1) if m else None

def jsonlds(h):
    out = []
    for m in re.finditer(r'<script type="application/ld\+json">(.*?)</script>', h, re.S):
        try: out.append(json.loads(htmlmod.unescape(m.group(1))))
        except Exception as e: out.append({"_parse_error": str(e)})
    return out

def types_of(d):
    t = d.get("@type")
    return t if isinstance(t, list) else [t] if t else []

# Google rich-results required-field rules (subset relevant to this site)
def rich_errors(d, path):
    errs = []
    for t in types_of(d):
        if t in ("Product", "SoftwareApplication", "MobileApplication", "WebApplication"):
            if not d.get("name"): errs.append(f"{t}: missing name")
            if not (d.get("offers") or d.get("review") or d.get("aggregateRating")):
                errs.append(f"{t}: missing offers/review/aggregateRating")
            off = d.get("offers")
            if isinstance(off, dict):
                if off.get("@type") == "AggregateOffer":
                    for k in ("lowPrice", "priceCurrency"):
                        if off.get(k) in (None, ""): errs.append(f"AggregateOffer: missing {k}")
                else:
                    for k in ("price", "priceCurrency"):
                        if off.get(k) in (None, ""): errs.append(f"Offer: missing {k}")
        if t in ("Article", "BlogPosting", "NewsArticle"):
            for k in ("headline", "image", "datePublished", "author"):
                if not d.get(k): errs.append(f"{t}: missing {k}")
        if t == "FAQPage":
            for q in d.get("mainEntity", []):
                if not q.get("name") or not q.get("acceptedAnswer", {}).get("text"):
                    errs.append("FAQPage: Question missing name/acceptedAnswer.text")
        if t == "BreadcrumbList":
            for i, el in enumerate(d.get("itemListElement", [])):
                if el.get("position") != i + 1: errs.append("BreadcrumbList: bad position")
                if not el.get("name"): errs.append("BreadcrumbList: missing name")
                if i < len(d["itemListElement"]) - 1 and not el.get("item"):
                    errs.append("BreadcrumbList: non-last missing item")
        if t == "ItemList":
            for el in d.get("itemListElement", []):
                if not (el.get("url") or el.get("item")): errs.append("ItemList: element missing url/item")
        if t == "Organization":
            if not d.get("name") or not d.get("url"): errs.append("Organization: missing name/url")
        if t == "HowTo":
            if not d.get("name") or not d.get("step"): errs.append("HowTo: missing name/step")
        if t == "ProfilePage":
            if not d.get("mainEntity"): errs.append("ProfilePage: missing mainEntity")
    return errs

incoming = Counter(); incoming_src = defaultdict(set)
report = {}
for path, h in sorted(pages.items()):
    title_m = re.search(r"<title>(.*?)</title>", h, re.S)
    title = htmlmod.unescape(title_m.group(1)) if title_m else ""
    desc = meta(h, "description") or ""
    robots = meta(h, "robots") or ""
    lds = jsonlds(h)
    all_types = [t for d in lds for t in types_of(d)]
    errs = [e for d in lds for e in rich_errors(d, path)]
    links = []
    for m in re.finditer(r'<a [^>]*href="([^"]*)"[^>]*>', h):
        href = htmlmod.unescape(m.group(1))
        tag = m.group(0)
        if href.startswith("/") and not href.startswith("//"):
            clean = href.split("#")[0].split("?")[0].rstrip("/") or "/"
            links.append(clean)
            if 'rel=' not in tag or 'nofollow' not in tag:
                if clean != path:
                    incoming[clean] += 1
                    incoming_src[clean].add(path)
    report[path] = dict(
        title=title, title_len=len(title), desc_len=len(desc), desc=desc,
        canonical=canon(h), robots=robots, types=all_types, rich_errors=errs,
        h1=len(re.findall(r"<h1[\s>]", h)),
        time_datetime=len(re.findall(r"<time[^>]+datetime=", h, re.I)),
        out_links=len(set(links)),
        size_kb=round(len(h.encode())/1024),
    )

indexable = {p: r for p, r in report.items()
             if "noindex" not in r["robots"] and not p.startswith("/_")}
def bucket(prefix): return {p: r for p, r in indexable.items() if p.startswith(prefix)}

summary = {
    "total_pages": len(report), "indexable": len(indexable),
    "noindex": sorted(p for p, r in report.items() if "noindex" in r["robots"]),
    "title_gt60": sorted(p for p, r in indexable.items() if r["title_len"] > 60),
    "title_gt65": sorted(p for p, r in indexable.items() if r["title_len"] > 65),
    "desc_lt110": sorted(p for p, r in indexable.items() if r["desc_len"] < 110),
    "desc_gt160": sorted(p for p, r in indexable.items() if r["desc_len"] > 160),
    "desc_missing": sorted(p for p, r in indexable.items() if r["desc_len"] == 0),
    "canonical_missing_or_wrong": sorted(
        p for p, r in indexable.items()
        if r["canonical"] != ("https://mercms.shop" if p == "/" else f"https://mercms.shop{p}")),
    "h1_not_1": sorted(p for p, r in indexable.items() if r["h1"] != 1),
    "product_pages": len(bucket("/san-pham/")),
    "product_missing_Product_schema": sorted(
        p for p, r in bucket("/san-pham/").items() if "Product" not in r["types"]),
    "article_pages": len([p for p in indexable if re.match(r"^/bai-viet/[^/]+$", p) and p != "/bai-viet/module"]),
    "article_missing_Article_schema": sorted(
        p for p, r in indexable.items()
        if re.match(r"^/(bai-viet|huong-dan)/[^/]+$", p) and p not in ("/bai-viet/module",)
        and "Article" not in r["types"] and "BlogPosting" not in r["types"]),
    "article_missing_time_datetime": sorted(
        p for p, r in indexable.items()
        if re.match(r"^/(bai-viet|huong-dan)/", p) and p.count("/") >= 2
        and "/danh-muc/" not in p and r["time_datetime"] == 0),
    "category_missing_ItemList": sorted(
        p for p, r in indexable.items()
        if re.match(r"^/(giai-phap|bai-viet/danh-muc|huong-dan/danh-muc|tags)/[^/]+$", p)
        and "ItemList" not in r["types"] and "CollectionPage" not in r["types"]),
    "rich_error_pages": sorted(p for p, r in indexable.items() if r["rich_errors"]),
    "rich_error_kinds": Counter(e for r in indexable.values() for e in r["rich_errors"]).most_common(),
    "only_one_incoming_indexable": sorted(
        p for p in indexable if len(incoming_src.get(p, set())) == 1),
    "zero_incoming_indexable": sorted(
        p for p in indexable if len(incoming_src.get(p, set())) == 0),
    "lt3_incoming_indexable": sorted(
        p for p in indexable if len(incoming_src.get(p, set())) < 3),
    "http_internal_links": sorted(set(
        m for h in pages.values() for m in re.findall(r'href="(http://[^"]*)"', h)))[:20],
    "largest_pages": sorted(((r["size_kb"], p) for p, r in indexable.items()), reverse=True)[:8],
}
for k, v in summary.items():
    print(k, "=", len(v) if isinstance(v, list) else v)
    if isinstance(v, list) and v and k not in ("largest_pages",):
        for item in v[:12]: print("   ", item)
        if len(v) > 12: print(f"    ... +{len(v)-12}")
if "--json" in sys.argv:
    out = sys.argv[sys.argv.index("--json") + 1]
    json.dump({"summary": {k: (v if not isinstance(v, list) or not v or isinstance(v[0], (str, list)) else [list(x) for x in v]) for k, v in summary.items()},
               "pages": report,
               "incoming_sources": {p: sorted(s) for p, s in incoming_src.items()}},
              open(out, "w"), ensure_ascii=False, indent=1)
