#!/usr/bin/env python3
"""Refresh assets/pinned-globe/places.json from the public Google Maps list.

Runs daily in .github/workflows/pinned-globe.yml; can also be run by hand:
    python scripts/update_pinned_globe.py
Needs only the Python standard library.
"""
import json
import math
import re
import sys
import urllib.parse
import urllib.request
from pathlib import Path

LIST_ID = "tYcNJl-BNuNIp-DA-GnCxxYcoMtugA"  # shared list "I have already been here"
HOME_COUNTRY = "Slovenia"

# Entries on the list that are not places (a pin in the middle of a country)
SKIP = {"Cuba"}
# Nicer names than the ones Google gives
RENAME = {
    "Municipality of Bohinj": "Bohinj",
    "Novo Mesto": "Novo mesto",
    "Hradec Kralove": "Hradec Králové",
    "Kutna Hora": "Kutná Hora",
    "Kolin": "Kolín",
    "Vinales": "Viñales",
    "Camaguey": "Camagüey",
}
# Places right on a border, where the coordinates alone are ambiguous
COUNTRY_OF = {"Sněžka": "Czechia"}
# Google's country names that differ from the ones on the map
ALIASES = {
    "UK": "United Kingdom",
    "USA": "United States",
    "Türkiye": "Turkey",
    "Myanmar (Burma)": "Myanmar",
    "Czech Republic": "Czechia",
}

ASSETS = Path(__file__).resolve().parent.parent / "assets" / "pinned-globe"


def fetch_list():
    """Return [(name, address, lat, lon)] from the shared list."""
    pb = f"!1m4!1s{LIST_ID}!2e1!3m1!1e1!2e2!3e2!4i5000"
    url = ("https://www.google.com/maps/preview/entitylist/getlist?authuser=0&hl=en&gl=si&pb="
           + urllib.parse.quote(pb, safe="!"))
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0", "Accept-Language": "en"})
    with urllib.request.urlopen(req, timeout=60) as r:
        text = r.read().decode("utf-8")
    items = json.loads(re.sub(r"^\)\]\}'\s*", "", text))[0][8]
    return [(x[2], x[1][4] or x[1][2] or "", x[1][5][2], x[1][5][3]) for x in items]


def load_countries():
    """Decode world.json (TopoJSON) into {country: [polygon, ...]}, polygon = [ring, ...]."""
    topo = json.loads((ASSETS / "world.json").read_text(encoding="utf-8"))
    (sx, sy), (tx, ty) = topo["transform"]["scale"], topo["transform"]["translate"]
    arcs = []
    for arc in topo["arcs"]:
        x = y = 0
        points = []
        for dx, dy in arc:
            x, y = x + dx, y + dy
            points.append((x * sx + tx, y * sy + ty))
        arcs.append(points)

    def ring(indexes):
        out = []
        for i in indexes:
            out += arcs[i] if i >= 0 else arcs[~i][::-1]
        return out

    countries = {}
    for g in topo["objects"]["countries"]["geometries"]:
        polygons = {"Polygon": [g.get("arcs")], "MultiPolygon": g.get("arcs")}.get(g.get("type"), [])
        countries[g["properties"]["name"]] = [[ring(r) for r in p] for p in polygons]
    return countries


def inside(lon, lat, ring):
    hit = False
    for (x1, y1), (x2, y2) in zip(ring, ring[1:] + ring[:1]):
        if (y1 > lat) != (y2 > lat) and lon < (x2 - x1) * (lat - y1) / (y2 - y1) + x1:
            hit = not hit
    return hit


def locate(lon, lat, countries):
    """Country containing the point, else the one with the nearest border (coast, small islands)."""
    for name, polygons in countries.items():
        if any(inside(lon, lat, p[0]) and not any(inside(lon, lat, h) for h in p[1:]) for p in polygons):
            return name
    k = math.cos(math.radians(lat))
    return min((min(((x - lon) * k) ** 2 + (y - lat) ** 2 for p in ps for x, y in p[0]), name)
               for name, ps in countries.items() if ps)[1]


def country_of(name, address, lat, lon, countries):
    if name in COUNTRY_OF:
        return COUNTRY_OF[name]
    last = address.split(",")[-1].strip()
    last = ALIASES.get(last, last)
    if last in countries:
        return last
    # Google leaves the country out of Slovenian addresses: "4000 Kranj"
    if re.match(r"\d{4} \D", last):
        return HOME_COUNTRY
    return locate(lon, lat, countries)


def build(items):
    countries = load_countries()
    places = [dict(name=RENAME.get(n, n), country=country_of(n, a, lat, lon, countries),
                   lat=round(lat, 4), lon=round(lon, 4))
              for n, a, lat, lon in items if n not in SKIP]
    return sorted(places, key=lambda p: (p["country"], p["name"], p["lat"]))


def main():
    target = ASSETS / "places.json"
    old = json.loads(target.read_text(encoding="utf-8")) if target.exists() else []
    new = build(fetch_list())
    # A sudden drop means Google changed something, not that he un-visited half of Europe
    if len(new) < 0.8 * len(old) or not new:
        sys.exit(f"Got {len(new)} places, had {len(old)}. Keeping the old file.")
    if new == old:
        print(f"No changes ({len(new)} places).")
        return
    lines = ",\n".join(json.dumps(p, ensure_ascii=False) for p in new)
    target.write_text(f"[\n{lines}\n]\n", encoding="utf-8", newline="\n")
    print(f"Saved {len(new)} places in {len({p['country'] for p in new})} countries (was {len(old)}).")


if __name__ == "__main__":
    main()
