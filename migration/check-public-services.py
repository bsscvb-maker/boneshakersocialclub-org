#!/usr/bin/env python3
"""Read-only public-site integration safety regression (no network or submissions)."""
import json
import re
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit, urljoin, unquote
ROOT = Path(__file__).resolve().parents[1] / "docs"

# The imported private management application gets its own regression and path checks.
# Keep the public-site assertions intact for every existing public-site document.
def public_documents():
    return (p for p in ROOT.rglob("*.html") if p.relative_to(ROOT).parts[0] != "management")
PORTAL = "/management/?reauth=1"
MEMBER_TRAINING = "https://script.google.com/a/macros/boneshakerssocialclub.com/s/AKfycbz5mh45avqAvKNf7b-0OFvU46_MllMjwXyfGOJwtW0qUwpAA5rQZyKAImq5NAGDSniu/exec"
DONATE = "https://www.paypal.com/donate/?hosted_button_id=M8DNYNXEF5CSW"
PAYPAL = {DONATE, *("https://www.paypal.com/ncp/payment/" + k for k in ("UH8MQU6BXM4RJ", "KLTUG42YR8PML", "CNCP4YM3U7GCU", "CVVPZ9AEARFGS"))}
LEGACY = {"contact": "contact", "sponsors": "sponsor", "volunteer": "volunteer-with-bssc", "guest-waiver": "guest-waiver", "request-funding": "request-funding", "request-event-support": "request-event-support", "marketplace": "marketplace", "join": "join-the-boneshakers-1", "bft-donation-thank-you": "bft-donation-thank-you"}
class Page(HTMLParser):
    def __init__(self):
        super().__init__(); self.hrefs = set(); self.forms = 0; self.robots = set(); self.in_nav = False; self.nav_links = []; self.admin_links = 0
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "nav" and a.get("id") == "bssc-migration-nav": self.in_nav = True
        if tag == "a" and self.in_nav and a.get("href"):
            self.nav_links.append(a["href"])
            if a["href"] == "admin.html":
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
    markup = path.read_text(encoding="utf-8")
    # Google ownership proofs are plain-text files, not public navigation pages.
    if path.name == "googlec2ef5eec7bfd3789.html":
        assert markup.strip() == "google-site-verification: googlec2ef5eec7bfd3789.html", "Invalid Google ownership proof"
        continue
    page = Page(); page.feed(markup); pages[path.stem] = page
    if path.name == "members.html":
        # The public menu now opens the existing authenticated Firebase form directly.
        release = json.loads((ROOT / "member-login/portal-release.json").read_text(encoding="utf-8"))["version"]
        assert re.fullmatch(r"\d{8}-\d{2}", release), "Invalid release version"
        destination = "/member-login/?release=" + release
        assert page.hrefs == {destination}, "Member entry must have one versioned local login destination"
        assert page.forms == 0 and {"noindex", "nofollow", "noarchive"} <= page.robots
        assert f'http-equiv="refresh" content="0; url={destination}"' in markup
        assert f'location.replace("{destination}")' in markup and "no-referrer" in markup
        assert (ROOT / "member-login/index.html").is_file(), "Missing private Firebase login"
        continue
    if path.name == "admin.html":
        assert page.hrefs == {PORTAL} and page.forms == 0, "Admin must link only to the local reauthentication route"
        assert page.robots == {"noindex", "nofollow"} and 'name="referrer" content="no-referrer"' in markup
        assert f"location.replace('{PORTAL}')" in markup, "Incorrect admin redirect"
        assert f'http-equiv="refresh" content="0;url={PORTAL}"' in markup, "Missing no-script admin redirect"
        continue
    nav = re.search(r'<nav id="bssc-migration-nav"[^>]*>.*?</nav>', markup, re.S)
    assert nav, f"Missing shared navigation on {path.name}"
    nav = nav.group()
    assert "<summary>More</summary>" not in nav, f"Obsolete More dropdown on {path.name}"
    about = re.search(r"<details><summary>About</summary>.*?</details>", nav, re.S).group()
    assert 'href="gallery.html"' in about and nav.count('href="gallery.html"') == 1, f"Gallery not in About on {path.name}"
    assert re.search(r'</details><a href="contact.html"[^>]*>Contact</a><details class="mn-account">', nav), f"Contact must be directly beside account on {path.name}"
    account = re.search(r'<details class="mn-account">.*?</details>', nav, re.S).group()
    assert re.findall(r'<a href="([^"]+)"', account) == ["members.html", "admin.html"], f"Unexpected account dropdown on {path.name}"
    for link in re.findall(r'<a\b[^>]+>', account):
        assert 'target="_blank"' in link and 'rel="nofollow noopener noreferrer"' in link, f"Account links must open a separate protected tab on {path.name}"
    assert markup.count('aria-controls="bssc-site-links"') == 1, f"Missing or duplicate mobile menu on {path.name}"
    assert 'id="bssc-site-links"' in markup and 'aria-expanded="false"' in markup, f"Invalid mobile menu metadata on {path.name}"
    assert "assets/css/site-navigation.css" in markup and "assets/js/site-navigation.js" in markup, f"Missing shared navigation assets on {path.name}"
    assert page.forms == 0, f"Unexpected form on {path.name}"
    expected_robots = {"index", "follow"} if path.stem in {"index", "impact"} else {"noindex", "nofollow"}
    assert page.robots == expected_robots, f"Unexpected robots policy on {path.name}"
    assert {"forms.html", DONATE} <= page.hrefs, f"Missing public service navigation on {path.name}"
    assert page.admin_links == 1, f"Unexpected Administration link count on {path.name}"
    assert page.nav_links.count("members.html") == 1, f"Missing or duplicate Members Only link on {path.name}"
    for link in page.nav_links:
        url = urlsplit(link)
        if not url.scheme and not url.netloc and url.path:
            assert (ROOT / url.path).is_file(), f"Broken navigation link on {path.name}: {link}"
    for link in page.hrefs:
        if urlsplit(link).netloc == "www.paypal.com":
            assert link in PAYPAL, f"Unverified PayPal link on {path.name}"
        if link.split("#")[0] in ("forms.html", "marketplace.html", "guest-waiver.html", "request-funding.html", "request-event-support.html"):
            assert (ROOT / link.split("#")[0]).is_file(), f"Missing local route {link}"
assert MEMBER_TRAINING not in pages["members"].hrefs, "Training entry must not appear on member login"
assert PORTAL in pages["admin"].hrefs, "Missing unified administration sign-in"
assert (ROOT / "management/index.html").is_file(), "Missing unified management portal"
for path in public_documents():
    markup = path.read_text(encoding="utf-8")
    assert not re.search(r"https?://(?:www\.)?boneshakerssocialclub\.com(?:[/:?#\"']|$)", markup, re.I), f"Old website reference on {path.name}"
assert "contact.html" in pages["join"].hrefs
assert "contact.html" in pages["code-of-conduct"].hrefs
assert "forms-live/contact.html" in pages["bft-donation-thank-you"].hrefs
assert "/marketplace-preview/?category=All%20Gear" in pages["marketplace"].hrefs
assert PAYPAL <= pages["sponsors"].hrefs, "Missing sponsorship/donation link"
assert {"contact.html", "volunteer.html", "sponsors.html", "guest-waiver.html", "request-funding.html", "request-event-support.html", "join.html", "code-of-conduct.html"} <= pages["forms"].hrefs
# Standalone forms are intentionally outside the public-page no-form rule.
# These tests inspect markup only and never send personal data or HTTP requests.
FORM_NAMES = {"contact", "volunteer", "sponsors", "guest-waiver", "request-funding", "request-event-support"}
live_forms = {p.stem for p in (ROOT / "forms-live").glob("*.html")}
assert live_forms == FORM_NAMES, f"Unexpected standalone form set: {live_forms}"
for name in sorted(FORM_NAMES):
    path = ROOT / "forms-live" / (name + ".html")
    markup = path.read_text(encoding="utf-8")
    parsed = Page(); parsed.feed(markup)
    assert parsed.forms == 1, f"Expected exactly one form: {name}"
    assert "noindex" in parsed.robots, f"Standalone form must stay out of search: {name}"
    assert "forms-live/" + name + ".html" in pages[name].hrefs, f"Missing form handoff: {name}"
    endpoints = set(re.findall(r"https://script\.google\.com/macros/s/[A-Za-z0-9_-]+/exec", markup))
    assert len(endpoints) == 1, f"Missing or unexpected backend endpoint: {name}"
    assert re.search(r"method\s*[:=]\s*['\"]post['\"]", markup, re.I), f"Form must use POST: {name}"
    assert "required" in markup, f"Required-field validation missing: {name}"

inventory = json.loads((ROOT.parent / "migration/redirect-inventory.json").read_text(encoding="utf-8"))
assert inventory["apply"] is False, "Pre-launch redirect map must never be active"
assert inventory["old_origin"] == "https://boneshakerssocialclub.com"
assert inventory["new_origin"] == "https://boneshakerssocialclub.org"
routes = inventory["routes"]
assert len(routes) == len({r["old_path"] for r in routes}), "Duplicate legacy route"
candidates = []
for route in routes:
    old_path, target, status = route["old_path"], route["new_path"], route["status"]
    assert old_path.startswith("/") and not old_path.startswith("//")
    if target:
        assert target.startswith("/") and not target.startswith("//")
        assert (ROOT / ("index.html" if target == "/" else target.lstrip("/"))).is_file(), f"Missing destination: {target}"
    if status == "candidate_after_launch_validation":
        assert target is not None, f"Candidate without destination: {old_path}"
        assert not old_path.startswith(("/m/", "/ols/")), f"Protected route: {old_path}"
        page = pages[Path("index.html" if target == "/" else target).stem]
        assert not any(link.rstrip("/") == inventory["old_origin"] + old_path.rstrip("/") for link in page.hrefs if link.rstrip("/") != inventory["old_origin"]), f"Redirect loop: {old_path}"
        candidates.append(route)
    else:
        assert status.startswith("hold_"), f"Unexpected route status: {status}"
for local, remote in LEGACY.items():
    assert any(r["old_path"] == "/" + remote and r["status"] == "hold_legacy_dependency" for r in routes), f"Legacy service must remain held: {remote}"
print(f"PASS: {len(pages)} public pages; {len(live_forms)} standalone forms; no old-site links; 5 approved PayPal links; {len(routes)} old routes classified ({len(candidates)} candidates, {len(routes)-len(candidates)} held); no forms submitted or network calls made.")

# Validate every literal local page/media reference, not only the navigation.
# Root-relative, relative, encoded and versioned URLs are resolved as a browser
# would resolve them. "top" is an HTML-defined special fragment.
class LocalRefs(HTMLParser):
    def __init__(self):
        super().__init__(); self.ids = set(); self.refs = []
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if a.get("id"): self.ids.add(a["id"])
        if tag == "a" and a.get("name"): self.ids.add(a["name"])
        for attr in ("href", "src", "poster", "data-modal-img", "data-src"):
            if a.get(attr): self.refs.append((tag, attr, a[attr]))
        for url in re.findall(r"url\(\s*['\"]?([^'\")\s]+)", a.get("style", "")):
            self.refs.append((tag, "style", url))
local_pages = {}
for path in sorted(public_documents()):
    markup = path.read_text(encoding="utf-8")
    parsed = LocalRefs(); parsed.feed(markup)
    for css in re.findall(r"<style\b[^>]*>(.*?)</style>", markup, flags=re.S | re.I):
        for url in re.findall(r"url\(\s*['\"]?([^'\")\s]+)", css):
            parsed.refs.append(("style", "url", url))
    local_pages[path.resolve()] = parsed
local_count = 0
for path, parsed in local_pages.items():
    parent_url = "https://boneshakerssocialclub.org/" + path.relative_to(ROOT.resolve()).as_posix()
    for tag, attr, value in parsed.refs:
        if value in ("", "#"): continue
        resolved = urlsplit(urljoin(parent_url, value))
        if resolved.scheme not in ("http", "https") or resolved.netloc not in ("boneshakerssocialclub.org", "www.boneshakerssocialclub.org"):
            continue
        target = (ROOT / unquote(resolved.path).lstrip("/")).resolve()
        if resolved.path.endswith("/"): target = target / "index.html"
        assert target.is_relative_to(ROOT.resolve()) and target.is_file(), f"Broken local reference on {path.name}: {value}"
        fragment = unquote(resolved.fragment)
        if tag == "a" and attr == "href" and fragment and fragment.lower() != "top" and target in local_pages:
            assert fragment in local_pages[target].ids, f"Broken local fragment on {path.name}: {value}"
        local_count += 1
print(f"PASS: {local_count} local page, asset and anchor references across {len(local_pages)} HTML documents.")

# Owner-approved restricted member preview must contain no credentials
# or private data. The Apps Script deployment, not this static page, enforces access.
standalone_path = ROOT / "member-standalone-pilot/index.html"
standalone = standalone_path.read_text(encoding="utf-8")
pilot = Page(); pilot.feed(standalone)
assert {"noindex", "nofollow", "noarchive"} <= pilot.robots
assert pilot.forms == 0
assert "https://script.google.com/a/macros/boneshakerssocialclub.com/s/AKfycbz1N4aL4HjXW44MRc1jcMPosL5dM8UriiRe-Py66Cgtrd5F3ZDhZVTEMc8vrPiCkbes/exec" in pilot.hrefs
assert set(link for link in pilot.hrefs if urlsplit(link).scheme) == {"https://script.google.com/a/macros/boneshakerssocialclub.com/s/AKfycbz1N4aL4HjXW44MRc1jcMPosL5dM8UriiRe-Py66Cgtrd5F3ZDhZVTEMc8vrPiCkbes/exec"}
assert {"/", "/members.html", "/contact.html"} <= pilot.hrefs
assert not re.search(r"<(?:script|iframe|input)\b", standalone, re.I)
assert "no-referrer" in standalone and "/assets/css/account.css" in standalone
for path in public_documents():
    if path != standalone_path:
        assert "member-standalone-pilot" not in path.read_text(encoding="utf-8"), f"Pilot route linked publicly: {path.name}"
assert "https://script.google.com/a/macros/boneshakerssocialclub.com/s/AKfycbz1N4aL4HjXW44MRc1jcMPosL5dM8UriiRe-Py66Cgtrd5F3ZDhZVTEMc8vrPiCkbes/exec" not in (ROOT / "member-pilot/index.html").read_text(encoding="utf-8"), "Existing v27 pilot changed"
member_source = (ROOT / "members.html").read_text(encoding="utf-8")
assert "Administrator preview" not in member_source and "Continue to secure member sign-in" not in member_source
assert "Administration" not in member_source, "No administrator selection in the member login route"
firebase_source = (ROOT / "member-login/index.html").read_text(encoding="utf-8")
assert "signInWithEmailAndPassword" in firebase_source and "getIdToken()" in firebase_source, "Private login must remain authenticated"
assert 'href="/management/"' in firebase_source, "Missing unified Authority Center entry"
assert 'href="/management/profile-requests.html"' in firebase_source, "Missing unified profile review entry"
for page in ROOT.glob("*.html"):
    assert "https://bsscvb-maker.github.io/bsscportal/" not in page.read_text(encoding="utf-8"), f"Legacy portal dependency: {page.name}"
assert "https://bsscvb-maker.github.io/bsscportal/" not in (ROOT / "management/public-website.js").read_text(encoding="utf-8"), "Legacy public data or sponsor dependency"
for path in public_documents():
    if path not in (standalone_path, ROOT / "members.html"):
        assert "https://script.google.com/a/macros/boneshakerssocialclub.com/s/AKfycbz1N4aL4HjXW44MRc1jcMPosL5dM8UriiRe-Py66Cgtrd5F3ZDhZVTEMc8vrPiCkbes/exec" not in path.read_text(encoding="utf-8"), f"Restricted deployment linked from {path.name}"
print("PASS: member entrance routes to the restricted pilot; existing training entry preserved.")

assert "authuser=" not in member_source, "Member login must not select a Google account"
for path in public_documents():
    if path != ROOT / "members.html":
        assert "https://script.google.com/a/macros/boneshakerssocialclub.com/s/AKfycby9aaFSajMtRy2En7lRCLTtYJExdA-vZa_WacZr8GIbqbF9038X6tcMSamzuJIgvrrZ/exec" not in path.read_text(encoding="utf-8"), f"Password-only pilot linked from {path.name}"
