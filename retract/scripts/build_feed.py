#!/usr/bin/env python3
"""Build retract/feed.json from official sources (RSS/Atom + Steam News).

- Uses official/public feeds (no scraping of arbitrary HTML).
- Normalizes into Retract's item schema.
- Keeps a rolling archive (deduped by URL/id) so items don't disappear after 24h.
"""
from __future__ import annotations
import json, os, re, hashlib, time, sys
from datetime import datetime, timezone
from urllib.request import Request, urlopen
from urllib.parse import urlsplit, urlunsplit, parse_qsl, urlencode
import xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOURCES_PATH = os.path.join(ROOT, 'sources.json')
OUT_PATH = os.path.join(ROOT, 'feed.json')
MAX_ITEMS = 120
PER_SOURCE = 8
TIMEOUT = 20
UA = 'RetractFeedBot/1.0 (+https://github.com/coderzrobotics2-spec/My-Project; official-feed reader)'

def now_iso():
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace('+00:00','Z')

def clean_text(s: str) -> str:
    if not s:
        return ''
    s = re.sub(r'<[^>]+>', ' ', s)
    s = s.replace('&nbsp;', ' ').replace('&amp;', '&').replace('&quot;', '"').replace('&#39;', "'").replace('&lt;','<').replace('&gt;','>')
    s = re.sub(r'\s+', ' ', s).strip()
    return s

def truncate(s: str, n: int) -> str:
    s = clean_text(s)
    if len(s) <= n:
        return s
    cut = s[:n].rsplit(' ', 1)[0].strip()
    return (cut or s[:n].strip()) + '…'

def canonical_url(url: str) -> str:
    if not url:
        return ''
    try:
        parts = urlsplit(url.strip())
        scheme = (parts.scheme or 'https').lower()
        netloc = parts.netloc.lower()
        # drop tracking params
        q = [(k,v) for k,v in parse_qsl(parts.query, keep_blank_values=True) if not k.lower().startswith('utm_') and k.lower() not in ('fbclid','gclid')]
        query = urlencode(q)
        path = parts.path or '/'
        return urlunsplit((scheme, netloc, path, query, ''))
    except Exception:
        return url.strip()

def stable_id(prefix: str, url: str) -> str:
    h = hashlib.sha1((prefix + '|' + canonical_url(url)).encode('utf-8')).hexdigest()[:12]
    return f'{prefix}-{h}'

def parse_date(value: str) -> str:
    if not value:
        return datetime.now(timezone.utc).strftime('%Y-%m-%d')
    value = value.strip()
    # ISO
    try:
        v = value.replace('Z', '+00:00')
        dt = datetime.fromisoformat(v)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc).strftime('%Y-%m-%d')
    except Exception:
        pass
    # RFC2822 / RSS pubDate
    try:
        dt = parsedate_to_datetime(value)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc).strftime('%Y-%m-%d')
    except Exception:
        pass
    # loose YYYY-MM-DD
    m = re.search(r'(\d{4}-\d{2}-\d{2})', value)
    if m:
        return m.group(1)
    return datetime.now(timezone.utc).strftime('%Y-%m-%d')

def fetch_bytes(url: str) -> bytes:
    req = Request(url, headers={'User-Agent': UA, 'Accept': 'application/rss+xml, application/atom+xml, application/xml, text/xml, application/json;q=0.9,*/*;q=0.8'})
    with urlopen(req, timeout=TIMEOUT) as r:
        return r.read()

def text(el, names):
    if el is None:
        return ''
    for name in names:
        # try with and without namespace wildcard
        found = el.find(name)
        if found is None:
            # wildcard search
            for child in el.iter():
                tag = child.tag.split('}',1)[-1].lower()
                want = name.split('}',1)[-1].lower().lstrip('./')
                if tag == want and (child.text or '').strip():
                    return child.text.strip()
        else:
            if (found.text or '').strip():
                return found.text.strip()
    # deeper scan
    for child in el.iter():
        tag = child.tag.split('}',1)[-1].lower()
        if tag in [n.split('}',1)[-1].lower().lstrip('./') for n in names]:
            if (child.text or '').strip():
                return child.text.strip()
    return ''

def attr(el, name):
    if el is None: return ''
    return (el.attrib.get(name) or '').strip()

def get_link(entry):
    # Atom: <link href="..."/>
    for child in entry.iter():
        tag = child.tag.split('}',1)[-1].lower()
        if tag == 'link':
            href = attr(child, 'href')
            rel = attr(child, 'rel') or 'alternate'
            if href and rel in ('alternate', '', 'self'):
                return href
    # RSS: <link>...</link>
    return text(entry, ['link'])

def parse_feed(xml_bytes: bytes, source):
    try:
        root = ET.fromstring(xml_bytes)
    except Exception as e:
        print(f"[warn] XML parse failed for {source.get('id')}: {e}", file=sys.stderr)
        return []
    items = []
    root_tag = root.tag.split('}',1)[-1].lower()
    entries = []
    if root_tag == 'rss':
        channel = None
        for child in root.iter():
            if child.tag.split('}',1)[-1].lower() == 'channel':
                channel = child
                break
        parent = channel if channel is not None else root
        for child in parent:
            if child.tag.split('}',1)[-1].lower() == 'item':
                entries.append(child)
    else:
        # Atom or other
        for child in root.iter():
            if child.tag.split('}',1)[-1].lower() == 'entry':
                entries.append(child)
        if not entries:
            # some feeds use item
            for child in root.iter():
                if child.tag.split('}',1)[-1].lower() == 'item':
                    entries.append(child)

    for entry in entries[:PER_SOURCE]:
        title = clean_text(text(entry, ['title']))
        link = canonical_url(get_link(entry) or source.get('site',''))
        if not title or not link:
            continue
        date_raw = text(entry, ['pubDate', 'published', 'updated', 'date', 'dc:date'])
        date = parse_date(date_raw)
        summary = clean_text(text(entry, ['description', 'summary', 'content', 'content:encoded']))
        # Steam/RSS sometimes includes HTML in description; trim nicely
        deck = truncate(summary, 180) or f'Official update from {source.get("name","the developer")}.'
        body = []
        if summary:
            body.append(truncate(summary, 320))
        body.append(f'Official post from {source.get("name","source")}. Open the source link for the full details.')
        item = {
            'id': stable_id(source.get('id','src'), link),
            'type': source.get('type','news'),
            'typeLabel': 'Official statement' if source.get('type') == 'statement' else 'Official news',
            'breaking': True,  # show in breaking wire; it's recent official feed content
            'featured': False,
            'title': title,
            'deck': deck,
            'source': source.get('name') or source.get('sourceName') or 'Official source',
            'sourceUrl': link,
            'date': date,
            'readTime': 'Official link',
            'image': source.get('image') or pick_image_for(source),
            'tags': source.get('tags') or ['Official', 'Developer update'],
            'body': body,
            'facts': {
                'Source type': 'Official feed',
                'Studio': source.get('name') or source.get('sourceName') or 'Official',
                'Posted': date,
                'Link': (urlsplit(link).hostname or '').replace('www.','')
            }
        }
        items.append(item)
    return items

def pick_image_for(source):
    sid = (source.get('id') or '').lower()
    if 'rockstar' in sid:
        return 'https://images.unsplash.com/photo-1534423861386-85a16f5d13fd?auto=format&fit=crop&w=1600&h=900&q=80'
    if 'helldivers' in sid:
        return 'https://images.unsplash.com/photo-1538481199705-c710c4e965fc?auto=format&fit=crop&w=1600&h=900&q=80'
    if 'arc' in sid:
        return 'https://images.unsplash.com/photo-1480714378408-67cf0d13bc1b?auto=format&fit=crop&w=1600&h=900&q=80'
    if 'marathon' in sid:
        return 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1600&h=900&q=80'
    if 'xbox' in sid:
        return 'https://images.unsplash.com/photo-1605901309584-818e25960a8f?auto=format&fit=crop&w=1600&h=900&q=80'
    if 'playstation' in sid:
        return 'https://images.unsplash.com/photo-1607853202273-797f1c22a38e?auto=format&fit=crop&w=1600&h=900&q=80'
    if 'hades' in sid:
        return 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1600&h=900&q=80'
    return 'https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=1600&h=900&q=80'

def fetch_steam(source):
    appid = source.get('appid')
    if not appid:
        return []
    url = f'https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid={appid}&count={PER_SOURCE}&maxlength=500&format=json'
    try:
        data = json.loads(fetch_bytes(url).decode('utf-8', errors='ignore'))
    except Exception as e:
        print(f"[warn] Steam fetch failed for {source.get('id')}: {e}", file=sys.stderr)
        return []
    items = []
    for n in (data.get('appnews', {}) or {}).get('newsitems', []) or []:
        title = clean_text(n.get('title'))
        link = canonical_url(n.get('url') or source.get('site',''))
        if not title or not link:
            continue
        # unix timestamp
        ts = n.get('date')
        if isinstance(ts, (int, float)) and ts > 0:
            date = datetime.fromtimestamp(ts, tz=timezone.utc).strftime('%Y-%m-%d')
        else:
            date = parse_date(str(ts))
        summary = clean_text(n.get('contents') or '')
        deck = truncate(summary, 180) or f'Official Steam update from {source.get("sourceName") or source.get("name")}.'
        body = []
        if summary:
            body.append(truncate(summary, 320))
        body.append(f'Official post from {source.get("sourceName") or source.get("name")}. Open the source link for the full details.')
        items.append({
            'id': stable_id(source.get('id','steam'), link),
            'type': source.get('type','statement'),
            'typeLabel': 'Official statement' if source.get('type') == 'statement' else 'Official news',
            'breaking': True,
            'featured': False,
            'title': title,
            'deck': deck,
            'source': source.get('sourceName') or source.get('name') or 'Steam News',
            'sourceUrl': link,
            'date': date,
            'readTime': 'Official link',
            'image': source.get('image') or pick_image_for(source),
            'tags': ['Official', 'Steam', 'Developer update'],
            'body': body,
            'facts': {
                'Source type': 'Official Steam feed',
                'AppID': str(appid),
                'Posted': date,
                'Link': (urlsplit(link).hostname or '').replace('www.','')
            }
        })
    return items[:PER_SOURCE]

def load_existing():
    if not os.path.exists(OUT_PATH):
        return {'version':1, 'updatedAt': None, 'items': []}
    try:
        with open(OUT_PATH, 'r', encoding='utf-8') as f:
            return json.load(f)
    except Exception:
        return {'version':1, 'updatedAt': None, 'items': []}

def main():
    with open(SOURCES_PATH, 'r', encoding='utf-8') as f:
        sources = json.load(f)
    existing = load_existing()
    existing_items = existing.get('items') or []
    # index existing by sourceUrl/id
    by_key = {}
    for it in existing_items:
        key = canonical_url(it.get('sourceUrl') or '') or it.get('id')
        if key:
            by_key[key] = it

    fresh = []
    for src in sources:
        try:
            if src.get('kind') == 'steam':
                got = fetch_steam(src)
            elif src.get('kind') in ('rss','atom','feed'):
                xml = fetch_bytes(src['url'])
                got = parse_feed(xml, src)
            else:
                print(f"[warn] Unknown source kind: {src.get('kind')}", file=sys.stderr)
                got = []
            print(f"[ok] {src.get('id')}: {len(got)} items")
            fresh.extend(got)
        except Exception as e:
            print(f"[warn] {src.get('id')} failed: {e}", file=sys.stderr)

    # merge (fresh wins)
    for it in fresh:
        key = canonical_url(it.get('sourceUrl') or '') or it.get('id')
        if not key:
            continue
        by_key[key] = it

    merged = list(by_key.values())
    # sort by date desc, then title
    def sort_key(it):
        d = it.get('date') or '0000-00-00'
        return (d, it.get('title') or '')
    merged.sort(key=sort_key, reverse=True)
    merged = merged[:MAX_ITEMS]

    out = {
        'version': 1,
        'updatedAt': now_iso(),
        'sourceCount': len(sources),
        'itemCount': len(merged),
        'items': merged
    }
    with open(OUT_PATH, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
        f.write('\n')
    print(f"[done] wrote {OUT_PATH} ({len(merged)} items)")

if __name__ == '__main__':
    main()
