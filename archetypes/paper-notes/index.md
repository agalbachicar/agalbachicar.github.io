---
title: "{{ replace .File.ContentBaseName "-" " " | title }}"
date: {{ .Date }}
draft: true
tags: [physical-ai, paper-notes]
summary: ""
toc: true
# Shows a note at the top: I used Claude to put my study notes into this post.
aiAssisted: true
# Credits box at the top of the post (layouts/_partials/paper.html).
paper:
  title: ""
  authors: ""          # e.g. "First Author, Second Author, et al."
  authorsNote: ""      # optional, e.g. "12 authors from 3 institutions"
  year: 2026
  venue: ""            # optional, only if a source confirms it
  url: ""              # arXiv abstract page or publisher page
  links: []            # optional: - name: "Project page" / url: "https://..."
  license: ""          # optional: the license of the paper, from its arXiv page
  bibtex: ""           # optional: save the BibTeX entry as cite.bib and set "cite.bib"
---

<!--
Write in ASD-STE100 Simplified Technical English:
descriptive sentences of 25 words or fewer, one topic per paragraph,
not more than 6 sentences in a paragraph, active voice, simple tenses.
-->

## The problem

## What the authors did

## Results

## Limitations

<!--
Put the SO-ARM101 lessons in content/projects/so-arm101/index.md (internal notes),
with a link back to this post. Do not put them in this post.
-->
