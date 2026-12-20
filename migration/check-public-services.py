#!/usr/bin/env python3
"""Read-only public-site integration safety regression (no network or submissions)."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
ROOT = Path(__file__).resolve().parents[1] / "docs"
PORTAL = "https://bsscvb-maker.github.io/bsscportal/"
DONATE = "https://www.paypal.com/donate/?hosted_button_id=M8DNYNXEF5CSW"
PAYPAL = {DONATE, *("https://www.paypal.com/ncp/payment/" + k for k in ("UH8MQU6BXM4RJ", "KLTUG42YR8PML", "CNCP4YM3U7GCU", "CVVPZ9AEARFGS"))}
LEGACY = {"contact": "contact", "sponsors": "sponsor", "volunteer": "volunteer-with-bssc", "guest-waiver": "guest-waiver", "request-funding": "request-funding", "request-event-support": "request-event-support", "marketplace": "marketplace", "join": "join-the-boneshakers-1"}
class Page(HTMLParser):
    def __init__(self):
        super().__init__(); self.hrefs = set(); self.forms = 0; self.robots = set(); self.in_nav = False; self.nav_links = []; self.admin_links = 0
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "nav" and a.get("id") == "bssc-migration-nav": self.in_nav = True
        if tag == "a" and self.in_nav and a.get("href"):
            self.nav_links.append(a["href"])
            if a["href"] == PORTAL:
                assert "nofollow" in a.get("rel", "").split(), "Portal link must remain nofollow during preview"
                self.admin_links += 1
        if tag == "form": self.forms += 1
        if tag == "a" and a.get("href"): self.hrefs.add(a["href"])
        if tag == "meta" and a.get("name") == "robots":
            self.robots.update(x.strip().lower() for x in a.get("content", "").split(","))
    def handle_endtag(self, tag):
        if tag == "nav": self.in_nav = False
pages = {}
for path in sorted(ROOT.glob("*.html")):
    page = Page(); page.feed(path.read_text(encoding="utf-8")); pages[path.stem] = page
    assert page.forms == 0, f"Unexpected form on {path.name}"
    assert {"noindex", "nofollow"} <= page.robots, f"Missing preview robots on {path.name}"
    assert {"forms.html", DONATE} <= page.hrefs, f"Missing public service navigation on {path.name}"
    assert page.admin_links == 1, f"Missing or duplicate Administration link on {path.name}"
    for link in page.nav_links:
        url = urlsplit(link)
        if not url.scheme and not url.netloc and url.path:
            assert (ROOT / url.path).is_file(), f"Broken navigation link on {path.name}: {link}"
    for link in page.hrefs:
        if urlsplit(link).netloc == "www.paypal.com":
            assert link in PAYPAL, f"Unverified PayPal link on {path.name}"
        if link.split("#")[0] in ("forms.html", "marketplace.html", "guest-waiver.html", "request-funding.html", "request-event-support.html"):
            assert (ROOT / link.split("#")[0]).is_file(), f"Missing local route {link}"
for local, remote in LEGACY.items():
    assert "https://boneshakerssocialclub.com/" + remote in pages[local].hrefs, f"Missing existing service fallback: {local}"
assert PAYPAL <= pages["sponsors"].hrefs, "Missing sponsorship/donation link"
assert {"contact.html", "volunteer.html", "sponsors.html", "guest-waiver.html", "request-funding.html", "request-event-support.html", "join.html", "code-of-conduct.html"} <= pages["forms"].hrefs
print(f"PASS: {len(pages)} pages; 8 service fallbacks; 5 approved PayPal links; Administration link and local navigation verified; no forms submitted or network calls made.")
