---
title: "{{ replace .File.ContentBaseName "-" " " | title }}"
date: {{ .Date }}
draft: true
tags: []
summary: ""
# Set to true to show a table of contents at the top of the post.
toc: false
# Optional social card image, relative to this post's folder.
# images: ["cover.png"]
---

Write the post here. Inline math: $e^{i\pi} + 1 = 0$. Display math:

$$
\dot{x} = A x + B u
$$

![A caption for the figure](figure.png)

![A short clip caption](clip.webm)
