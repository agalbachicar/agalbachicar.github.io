# agalbachicar.github.io

Personal site and tech blog of Agustin Alba Chicar, built with [Hugo](https://gohugo.io/)
and served by GitHub Pages from the `gh-pages` branch.

- **Home** (`/`): profile, latest posts, experience, teaching, education, contact.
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

`content/posts/hello-world/` is a draft demo of everything below.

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

### Code

Fenced code blocks with a language (`cpp`, `python`, …) are highlighted at build time.
Set `toc: true` in front matter for a table of contents.

## Editing the profile

- Profile content (bio, skills, experience, teaching, education, contact): `data/profile.yaml`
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
`public/` into a `gh-pages` worktree at `.deploy/` and pushes it. Drafts are never published.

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
