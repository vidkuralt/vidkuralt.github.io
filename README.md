# vidkuralt.github.io

Personal website of Vid Kuralt, PhD student at the Faculty of Pharmacy, University of Ljubljana, Slovenia: <https://vidkuralt.github.io>

Built with Jekyll on GitHub Pages, based on the [AcademicPages](https://github.com/academicpages/academicpages.github.io) template (MIT licence, see `LICENSE`).

## Where things are

| What | File / folder |
| --- | --- |
| Site settings, sidebar bio and profile links | `_config.yml` |
| Top navigation | `_data/navigation.yml` |
| Home page (About me) | `_pages/about.md` |
| Other Projects page | `other-projects/other-projects.md` |
| Gallery (Instagram widget) | `_pages/instagram.html` |
| Social page links | `_data/socials.yml` |
| Shared Folder (encrypted links, edit via `/shared/lock/`) | `_data/vault.yml` |
| The VK front page (posts, RSS at `/feed.xml`) | `_posts/` (template in `_drafts/example-thought.md`) |
| The Pinned Globe (updated nightly from the Google Maps list, settings at the top of `scripts/update_pinned_globe.py`) | `_pages/pinned-globe.html`, `assets/pinned-globe/` |
| Terms & privacy | `_pages/terms.md` |
| PDFs linked from the site | `files/` |
| Standalone tools and trainers | `school/`, `medication/`, `pharmacognosy/`, `history_practicer/` |
| Tools in their own repositories, served from this domain | [`SiPT`](https://github.com/vidkuralt/SiPT), [`CSV_reader`](https://github.com/vidkuralt/CSV_reader), [`text-locker`](https://github.com/vidkuralt/text-locker) |
| Archive of the previous website (hosts the old games) | `archive/` |

## Posting on The VK front page

1. Copy `_drafts/example-thought.md` to `_posts/YYYY-MM-DD-short-slug.md`.
2. Set `title` (or `title: ""` for a short note), optionally `type: achievement`.
3. Write the text in Markdown and push. It appears on `/front-page/` and in the RSS feed.

## Run locally

```bash
bundle install
bundle exec jekyll serve
```

Then open <http://localhost:4000>.
