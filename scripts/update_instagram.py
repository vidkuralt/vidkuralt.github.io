#!/usr/bin/env python3
"""Refresh the Gallery page from my Instagram account (official Instagram API).

Runs daily in .github/workflows/instagram.yml and needs the repository secret
IG_TOKEN (see README). Needs only the Python standard library.

Post data goes to _data/instagram.json, pictures to assets/instagram/. They are
copied because the picture links that Instagram returns expire.

The token comes from "API setup with Unified login" in the Meta app dashboard.
It is a system user token set to never expire, so there is nothing to renew.
"""
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

MAX_POSTS = 30  # newest posts shown in the gallery
API = "https://graph.facebook.com/v26.0"
FIELDS = "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,alt_text"

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "_data" / "instagram.json"
IMAGES = ROOT / "assets" / "instagram"


def get(path, **params):
    """Call the API and return the decoded JSON. Never prints the URL (it holds the token)."""
    try:
        with urllib.request.urlopen(f"{API}/{path}?{urllib.parse.urlencode(params)}", timeout=60) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        try:
            message = json.load(e)["error"]["message"]
        except (ValueError, KeyError, TypeError):
            message = e.reason
        raise RuntimeError(f"Instagram API, HTTP {e.code}: {message}") from None


def account_id(token):
    """Return the ID of the one Instagram account the token was made for."""
    accounts = get("me/assigned_instagram_accounts", fields="id,username", access_token=token).get("data", [])
    if len(accounts) != 1:
        names = ", ".join(a.get("username", a["id"]) for a in accounts) or "none"
        sys.exit(f"IG_TOKEN must give access to exactly one Instagram account, it has: {names}.")
    print(f"Reading posts of {accounts[0].get('username')}.")
    return accounts[0]["id"]


def fetch_posts(token):
    account, posts, after = account_id(token), [], {}
    while len(posts) < MAX_POSTS:
        page = get(f"{account}/media", fields=FIELDS, limit=MAX_POSTS, access_token=token, **after)
        posts += page.get("data", [])
        cursor = page.get("paging", {})
        if "next" not in cursor:
            break
        after = {"after": cursor["cursors"]["after"]}
    return posts[:MAX_POSTS]


def jpeg_size(data):
    """Return (width, height) of a JPEG, or None."""
    i = 2
    while data[:2] == b"\xff\xd8" and i + 9 <= len(data) and data[i] == 0xFF:
        marker = data[i + 1]
        if 0xC0 <= marker <= 0xCF and marker not in (0xC4, 0xC8, 0xCC):
            return int.from_bytes(data[i + 7:i + 9], "big"), int.from_bytes(data[i + 5:i + 7], "big")
        i += 2 + int.from_bytes(data[i + 2:i + 4], "big")
    return None


def main():
    token = os.environ.get("IG_TOKEN", "").strip()
    if not token:
        print("::notice::IG_TOKEN is not set yet, nothing to do.")
        return
    items = fetch_posts(token)
    if not items:
        sys.exit("Instagram returned no posts, keeping the current gallery.")

    IMAGES.mkdir(parents=True, exist_ok=True)
    posts = []
    for p in items:
        # Videos have a cover picture in thumbnail_url; an album uses its first picture
        source = p.get("thumbnail_url") or (p.get("media_url") if p["media_type"] != "VIDEO" else None)
        picture = IMAGES / f"{p['id']}.jpg"
        if not picture.exists():
            if not source:
                print(f"No picture for {p['permalink']}, skipped.")
                continue
            with urllib.request.urlopen(source, timeout=60) as r:
                picture.write_bytes(r.read())
        size = jpeg_size(picture.read_bytes()) or (None, None)
        posts.append({
            "image": f"/assets/instagram/{picture.name}",
            "width": size[0],
            "height": size[1],
            "url": p["permalink"],
            "caption": p.get("caption", "").strip(),
            "alt": p.get("alt_text") or "",
            "date": p["timestamp"][:10],
        })
    if not posts:
        sys.exit("No post has a picture, keeping the current gallery.")

    DATA.write_text(json.dumps(posts, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    used = {Path(p["image"]).name for p in posts}
    for old in IMAGES.glob("*.jpg"):
        if old.name not in used:
            old.unlink()
    print(f"{len(posts)} posts in the gallery.")


if __name__ == "__main__":
    main()
