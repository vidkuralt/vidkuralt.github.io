# vidkuralt.github.io

Personal website of Vid Kuralt, PhD student at the Faculty of Pharmacy, University of Ljubljana: <https://vidkuralt.github.io>

Built with Jekyll on GitHub Pages, based on the [AcademicPages](https://github.com/academicpages/academicpages.github.io) template (MIT licence, see `LICENSE`).

## Where things are

| What | File / folder |
| --- | --- |
| Site settings, sidebar bio and profile links | `_config.yml` |
| Top navigation | `_data/navigation.yml` |
| Home page (About me) | `_pages/about.md` |
| Other Projects page | `other-projects/other-projects.md` |
| Gallery (Instagram widget) | `_pages/instagram.html` |
| Terms & privacy | `_pages/terms.md` |
| PDFs linked from the site | `files/` |
| Standalone tools and trainers | `CSV_reader/`, `school/`, `medication/`, `pharmacognosy/`, `history_practicer/` |
| Archive of the previous website (hosts the old games) | `old-website/` |

## Run locally

```bash
bundle install
bundle exec jekyll serve
```

Then open <http://localhost:4000>.
