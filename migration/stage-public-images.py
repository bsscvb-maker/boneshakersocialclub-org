#!/usr/bin/env python3
"""Stage exact public website image copies; retain remote URLs on any failure."""
import concurrent.futures
import hashlib
import json
import pathlib
import re
import sys
import urllib.error
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[1]
LIMIT = 10 * 1024 * 1024
BATCH = sys.argv[1] if len(sys.argv) > 1 else "public-image"
if BATCH not in {"public-image", "third-party-image"}:
    raise ValueError("Unknown batch")
HOSTS = {"img1.wsimg.com"} if BATCH == "public-image" else {
    "www.wavy.com", "ewscripps.brightspotcdn.com", "www.fusioncyclesinc.com",
    "static.spotapps.co", "www.sunrisecycle.com", "www.commitmentissuesband.com"
}

class SameHost(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        u = urllib.parse.urlsplit(newurl)
        if u.scheme != "https" or u.hostname != urllib.parse.urlsplit(req.full_url).hostname:
            raise ValueError("Redirect outside approved host")
        return super().redirect_request(req, fp, code, msg, headers, newurl)

def fetch(entry):
    url = entry["url"]
    u = urllib.parse.urlsplit(url)
    if u.scheme != "https" or u.hostname not in HOSTS or (BATCH == "public-image" and not u.path.startswith("/isteam/ip/")):
        raise ValueError("URL is outside the public image allowlist")
    request = urllib.request.Request(url, headers={"User-Agent": "BoneShakers public website asset migration"})
    with urllib.request.build_opener(SameHost()).open(request, timeout=20) as response:
        if not response.headers.get_content_type().startswith("image/"):
            raise ValueError("Response is not an image")
        data = response.read(LIMIT + 1)
    if not data or len(data) > LIMIT:
        raise ValueError("Image is empty or exceeds 10 MiB")
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        ext = "png"
    elif data[:3] == b"\xff\xd8\xff":
        ext = "jpg"
    elif data[:6] in (b"GIF87a", b"GIF89a"):
        ext = "gif"
    elif data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        ext = "webp"
    elif data[4:8] == b"ftyp" and data[8:12] in (b"avif", b"avis"):
        ext = "avif"
    else:
        raise ValueError("Unsupported image signature")
    digest = hashlib.sha256(data).hexdigest()
    name = "assets/public-media/" + digest[:24] + "." + ext
    return entry, data, name, digest

def main():
    inventory = json.loads((ROOT / f"migration/{BATCH}-inventory.json").read_text())
    allowed_pages = {p.relative_to(ROOT).as_posix() for p in (ROOT / "docs").glob("*.html")}
    report = []
    total = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        futures = {pool.submit(fetch, item): item for item in inventory}
        for future in concurrent.futures.as_completed(futures):
            entry = futures[future]
            try:
                entry, data, name, digest = future.result()
                if total + len(data) > 150 * 1024 * 1024:
                    raise ValueError("Total migration cap reached")
                for page in entry["pages"]:
                    if page not in allowed_pages:
                        raise ValueError("Unexpected page path")
                output = ROOT / "docs" / name
                output.parent.mkdir(parents=True, exist_ok=True)
                output.write_bytes(data)
                total += len(data)
                report.append({"url": entry["url"], "status": "copied", "path": name, "sha256": digest, "bytes": len(data)})
            except Exception as exc:
                report.append({"url": entry["url"], "status": "retained", "reason": str(exc)})
    # Exact longest-first matches protect resized URL variants and retained failures.
    copied = {x["url"]: x["path"] for x in report if x["status"] == "copied"}
    for page in sorted(allowed_pages):
        urls = {item["url"] for item in inventory if page in item["pages"]}
        if not urls:
            continue
        pattern = re.compile("|".join(re.escape(url) for url in sorted(urls, key=len, reverse=True)))
        target = ROOT / page
        html = target.read_text(encoding="utf-8")
        target.write_text(pattern.sub(lambda match: copied.get(match.group(0), match.group(0)), html), encoding="utf-8")
    report.sort(key=lambda x: x["url"])
    (ROOT / f"migration/{BATCH}-report.json").write_text(json.dumps(report, indent=2) + "\n")
    print("Copied", sum(x["status"] == "copied" for x in report), "of", len(report), "references;", total, "bytes. Failed URLs retained unchanged.")

if __name__ == "__main__":
    main()
