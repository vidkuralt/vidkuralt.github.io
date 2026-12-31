# vidkuralt.github.io

Personal website of Vid Kuralt, PhD student at the Faculty of Pharmacy, University of Ljubljana, Slovenia: <https://vidkuralt.github.io>

Built with Jekyll on GitHub Pages, based on the [AcademicPages](https://github.com/academicpages/academicpages.github.io) template (MIT licence, see `LICENSE`).

## Where things are

| What | File / folder |
| --- | --- |
| Site settings, sidebar bio and profile links | `_config.yml` |
| Top navigation | `_data/navigation.yml` |
| Home page (About me) | `_pages/about.md` |
| Other Projects page | `_pages/other-projects.md` |
| Gallery (all Instagram posts, updated nightly by `scripts/update_instagram.py`) | `_pages/instagram.html`, `_data/instagram.json`, `assets/instagram/` |
| Social page links | `_data/socials.yml` |
| Shared Folder (encrypted links, edit via `/shared/lock/`) | `_data/vault.yml` |
| The VK front page (posts, RSS at `/feed.xml`) | `_posts/` (template in `_drafts/example-thought.md`) |
| The Pinned Globe (updated nightly from the Google Maps list, settings at the top of `scripts/update_pinned_globe.py`) | `_pages/pinned-globe.html`, `assets/pinned-globe/` |
| Terms & privacy | `_pages/terms.md` |
| Game pages (download links in `_data/games.yml`) | `_pages/games/`, `images/games/` |
| Ribe game helper | `assets/ribe/` |
| Game rule books (PDF, Word) | `files/` |
| Learning trainers and notes, by school and subject | `school/` (see below) |
| Text Locker | `locker/` |
| Tools in their own repositories, served from this domain | [`SiPT`](https://github.com/vidkuralt/SiPT), [`CSV_reader`](https://github.com/vidkuralt/CSV_reader), [`text-locker`](https://github.com/vidkuralt/text-locker) |
| Archive of the previous website (old look, including the old game pages) | `archive/` |

## School folder

```
school/
├── languages/
│   ├── german/        trainers and grammar notes
│   ├── english/       trainer and grammar notes
│   ├── polish/        A1-A2 dictionary, flashcards and exercises, both directions (CSV data)
│   ├── czech/         A1-A2 dictionary, flashcards and exercises, both directions (CSV data)
│   └── shared/        script, styles and Slovenian verbs used by polish/ and czech/
├── master_of_pharmacy/
│   ├── medicines/     drug trainer, data and structures
│   ├── pharmacognosy/ crude-drug trainer, data and photos
│   ├── microbiology/  slide trainer, data and slides
│   └── osce/          exam trainer, simulation and question bank
└── gimnazija/
    └── history_practicer/
```

Names are lower case with underscores. Each trainer finds its CSV files and pictures beside it, so a folder can be moved as a whole (`polish/` and `czech/` also need `shared/` beside them). To add a Czech or Polish word, add a line to `words.csv` in its folder. Put `1` in the `nsfw` column for vulgar words; they stay hidden until the reader ticks the 18+ box. After moving something, add its old address to the list in `_pages/404.md`.

## Posting on The VK front page

1. Copy `_drafts/example-thought.md` to `_posts/YYYY-MM-DD-short-slug.md`.
2. Set `title` (or `title: ""` for a short note), optionally `type: achievement`.
3. Write the text in Markdown and push. It appears on `/front-page/` and in the RSS feed.

## Instagram gallery

The nightly workflow reads the posts through the official Instagram API. It needs one repository secret, `IG_TOKEN`:

1. The Instagram account with the gallery must be a public professional one (Creator or Business).
2. On <https://developers.facebook.com/apps> create an app with the Instagram use case and connect it to a business portfolio (free, no verification needed). Add the Instagram account to the same portfolio.
3. Under Use cases > Customize > API setup with Unified login, create a configuration: system user access token, expiration never, permission `instagram_basic`.
4. Add the account under Generate access tokens, accept the tester invite on instagram.com and click Generate token. Select only the gallery account.
5. On GitHub, open Settings > Secrets and variables > Actions > New repository secret, name it `IG_TOKEN` and paste the token.
6. In the Actions tab, run "Update the Instagram gallery" once.

The token does not expire. If the workflow ever reports an invalid token, repeat steps 4 to 6.

## Run locally

```bash
bundle install
bundle exec jekyll serve
```

Then open <http://localhost:4000>.
