# agalbachicar.github.io

Personal site and tech blog of Agustin Alba Chicar, built with [Hugo](https://gohugo.io/)
and served by GitHub Pages from the `gh-pages` branch.

- **Home** (`/`): profile, intro cards for the Experience page and the blog, contact.
- **Experience** (`/experience/`): work, publications, teaching and education.
- **Blog** (`/posts/`): Markdown posts with math, figures, video clips and code.
- **Feeds**: `/index.xml` (all posts, full content), `/posts/index.xml`, `/tags/<tag>/index.xml`.

## Setup

Install **Hugo extended ≥ 0.163** (built and tested with 0.173.2):

```sh
# Option A: official .deb (pick the latest release)
wget https://github.com/gohugoio/hugo/releases/download/v0.173.2/hugo_extended_0.173.2_linux-amd64.deb
sudo dpkg -i hugo_extended_0.173.2_linux-amd64.deb

# Option B: snap
sudo snap install hugo
```

No Node, theme or other dependencies are needed.

## Writing

```sh
hugo new posts/my-post/index.md     # creates a draft from archetypes/posts.md
hugo server -D                      # live preview with drafts at http://localhost:1313
```

Each post is a folder (a *page bundle*). Put its images and clips next to `index.md`;
the folder name becomes the URL: `content/posts/my-post/` → `/posts/my-post/`.
Set `draft: false` when it is ready.

### Notes on a paper

```sh
hugo new --kind paper-notes posts/my-paper/
```

This creates a draft from `archetypes/paper-notes/`. Fill in the `paper` block of the front matter:
the post then shows a box that credits the authors, links the paper and, if `cite.bib` is in the
post's folder and `bibtex: "cite.bib"` is set, offers the BibTeX entry. The same credits go into the
RSS feed. The build stops with an error if `title`, `authors`, `year` or `url` is missing.

`content/posts/hello-world/` is a draft demo of everything below.

### Corrections to a published post

Do not change the text of a published post silently. Strike through the wrong words, explain the
change in an `amendment` box, and set `lastmod` in the front matter to the same date (the post
header then shows "updated …"):

```markdown
A sentence with ~~the wrong words~~.

{{< amendment date="2026-12-29" >}}
What changed, and why.
{{< /amendment >}}
```

### Math (KaTeX)

```md
Inline: $\omega_d = \omega_n\sqrt{1-\zeta^2}$ or \( … \)

$$
\dot{\mathbf{x}} = A\mathbf{x} + B\mathbf{u}
$$
```

Math is rendered to HTML by Hugo at build time (no JavaScript in the browser). The KaTeX
stylesheet in `static/katex/` is only loaded on pages that contain math. Invalid LaTeX fails the
build with the file and line. Write a literal dollar sign as `\$`.

### Images

```md
![Alt text, also used as caption](figure.png)
![Alt text](figure.png "A caption, which may contain *Markdown* and $math$")
```

Images on their own line become a `<figure>` with a caption. JPEG/PNG/WebP files in the post
folder are converted to responsive WebP sizes (480–1600 px). GIF and SVG are served as is.

### Video clips (self-hosted WebM / MP4)

```md
![Caption for the clip](clip.webm)
```

This renders a muted, looping `<video>` with controls. For more options:

```md
{{< video src="clip.webm" poster="poster.jpg" autoplay=true controls=false caption="…" >}}
```

**Keep clips small.** GitHub Pages rejects files over 100 MB, recommends keeping the whole
site under 1 GB, and **does not serve Git LFS files**, so commit clips normally and compress
them first, for example:

```sh
# VP9 WebM, 1280 px wide, no audio; raise -crf (30–50) for smaller files
ffmpeg -i input.mp4 -c:v libvpx-vp9 -crf 36 -b:v 0 -an -vf scale=1280:-2 clip.webm
# Poster frame
ffmpeg -i clip.webm -frames:v 1 -q:v 4 poster.jpg
```

Aim for a few MB per clip. Put longer videos on YouTube or Vimeo.

### External videos

```md
{{< youtube id="VIDEO_ID" title="Video title" >}}    <!-- youtube-nocookie.com, lazy loaded -->
{{< vimeo id="VIDEO_ID" >}}                          <!-- Hugo built-in -->
```

### Interactive apps (iframes)

Put your own app (plain HTML/JS, a WebAssembly build, a Vite `dist/`, a web game export…)
in `apps/<name>/` with an `index.html`. It is served at `/apps/<name>/`. Embed it in a post:

```md
{{< embed src="/apps/mass-spring/" title="Mass–spring–damper playground" height="560" caption="Drag the mass." >}}
```

External pages work too, and are sandboxed so they can't navigate the blog page:

```md
{{< embed src="https://www.desmos.com/calculator/…" title="…" ratio="16/9" allow="fullscreen" >}}
```

| Parameter | Meaning |
|---|---|
| `src`, `title` | Required. Site path or full URL; a title for screen readers. |
| `height` / `ratio` | Fixed height in px (default 480), or an aspect ratio like `16/9`. |
| `caption` | Optional, Markdown and math allowed. |
| `allow` | Permissions, e.g. `fullscreen; clipboard-write`. |
| `sandbox` | `auto` (default: off for own apps, restricted for external URLs), `none`, or a custom value. |
| `link` | `false` hides the "Open … in a new tab" link, which is also the fallback in RSS/email. |

Notes:

- **An app is deployed only when a published post embeds it.** The `embed` shortcode publishes
  the app's files when the page using it is rendered, and drafts aren't rendered in deploys.
  So an app used only by drafts stays private, and `hugo server -D` still shows it.
  This is why apps live in `apps/` (mounted into Hugo's assets in `hugo.toml`) and not in
  `static/`, which is always copied in full.
- An app that no post embeds is never deployed. To link to an app from a post without an iframe,
  embed it somewhere or move it to `static/`.
- If an app's `index.html` loads files by URL at runtime (e.g. `fetch("data.json")`), those files
  live in the same folder and are published along with it.
- HTML files can't live in a post folder: Hugo treats them as pages and stops the build. Use `apps/`.
- An app on this site can follow the blog's light/dark theme by reading
  `window.parent.document.documentElement.dataset.theme` (see `apps/mass-spring/app.js`).
- GitHub Pages can't send custom headers, so apps that need `SharedArrayBuffer` (threaded
  WebAssembly) need a workaround such as `coi-serviceworker`, or a build without threads.
- Sites that forbid being framed (`X-Frame-Options` / CSP `frame-ancestors`) show an empty box.

### Code

Fenced code blocks with a language (`cpp`, `python`, …) are highlighted at build time.
Set `toc: true` in front matter for a table of contents.

## Editing the profile

- Profile content (bio, skills, experience, publications, teaching, education, home cards, contact): `data/profile.yaml`
- Site settings, social links, newsletter: `hugo.toml`
- Photo: `assets/images/agalbachicar.jpeg`
- Styles: `assets/css/main.css` (syntax colours in `assets/css/syntax.css`)
- Templates: `layouts/`

## Deploying

```sh
scripts/deploy.sh            # build, commit to gh-pages, push
scripts/deploy.sh --no-push  # build and commit locally only
```

The script refuses to run with uncommitted changes, builds with `hugo --gc --minify`, copies
a temporary build folder into a `gh-pages` worktree at `.deploy/` and pushes it. Drafts are never published.

**One-time setup:** on GitHub, open *Settings → Pages → Build and deployment*, choose
*Deploy from a branch* and select `gh-pages` / `(root)`.

## Newsletter (later)

The RSS feed (`/index.xml`) carries full post content with absolute URLs, so RSS-to-email
services (e.g. Buttondown, Kit) can send each new post automatically. To show a signup form at
the end of posts and on the home page, set in `hugo.toml`:

```toml
[params.newsletter]
  enabled = true
  action = "https://<provider form URL>"
  emailField = "email"
```

## License

Copyright 2026 Agustin Alba Chicar. Licensed under the Apache License, Version 2.0 (see `LICENSE`).

Third-party components (KaTeX, Lucide, Chroma styles, Simple Icons) keep their own licenses.
Their attributions are in `NOTICE` and their full license texts in `LICENSES/`. The site's
**Licenses & credits** page (`/licenses/`, linked from the footer) is generated from `LICENSE`,
`NOTICE` and every file in `LICENSES/`, and links back to them in this repository. The files reach
the template through the `[module]` mounts in `hugo.toml`, so the page never goes stale.

When you add a third-party file (a font, a script, an icon, a stylesheet), add its entry to
`NOTICE` and its license text to `LICENSES/`.
