---
title: "Hello, world: what a post can contain"
date: 2026-12-28T12:00:00+01:00
draft: true
tags: [meta, demo]
summary: "A tour of everything a post supports: math, figures, self-hosted WebM clips, YouTube embeds, interactive apps and highlighted code."
toc: true
---

This is a **draft** demo post. It only shows up with `hugo server -D` and is never
published. Use it as a reference, then delete it or flip `draft` to `false`.

## Math

Inline math goes between single dollars, like $\omega_d = \omega_n\sqrt{1-\zeta^2}$, or
between `\(` and `\)`. Display math goes between double dollars:

$$
\ddot{x} + 2\zeta\omega_n\,\dot{x} + \omega_n^2\,x = 0
\quad\Longrightarrow\quad
x(t) = e^{-\zeta\omega_n t}\cos(\omega_d t)
$$

Matrices and aligned equations work too:

$$
\begin{aligned}
\dot{\mathbf{x}} &= A\mathbf{x} + B\mathbf{u}, &
A &= \begin{bmatrix} 0 & 1 \\ -\omega_n^2 & -2\zeta\omega_n \end{bmatrix}
\end{aligned}
$$

Math is rendered to HTML when the site is built, so readers' browsers don't run any
math JavaScript. A typo in the LaTeX stops the build and reports the file and line.

To write a literal dollar sign, escape it: \$5.

## Figures

Put the image next to `index.md` and reference it by file name. The title in quotes
becomes the caption. Without a title, the alt text is used as the caption.

![Free response of a damped oscillator](damped-oscillator.png "Free response for $\zeta = 0.05$, $0.2$ and $0.7$.")

## Self-hosted clips (WebM)

A `.webm` (or `.mp4`) file used with image syntax becomes a looping, muted video with controls:

![A Mandelbrot zoom, encoded as a 150 KB VP9 WebM](mandelbrot.webm)

The `video` shortcode gives more control, for example a poster frame and autoplay:

{{< video src="mandelbrot.webm" poster="mandelbrot-poster.jpg" autoplay=true controls=false caption="Same clip, autoplaying with a poster frame." >}}

## External videos

YouTube uses the site's `youtube` shortcode (privacy-friendly `youtube-nocookie.com`, lazy loaded).
Vimeo uses Hugo's built-in `{{</* vimeo id="…" */>}}`.

{{< youtube id="0RKpf3rK57I" title="Hugo in 100 Seconds" >}}

## Interactive apps

Apps are embedded with the `embed` shortcode. Your own apps live in
`apps/<name>/` and are served at `/apps/<name>/`, but only once a published
post embeds them: while this post is a draft, the app is not deployed. This one is plain
HTML, CSS and JavaScript with no build step, so it follows the site's
light and dark theme:

{{< embed src="/apps/mass-spring/" title="Mass–spring–damper playground" height="560" caption="Drag the mass and let it go, then change $\zeta$ and $\omega_n$. The dashed curves are the envelope $\pm x_0 e^{-\zeta\omega_n t}$." >}}

External pages work the same way with a full URL, e.g.
`{{</* embed src="https://www.desmos.com/calculator/…" title="…" ratio="16/9" */>}}`.
They are sandboxed so they cannot navigate away from the post. Pages that
forbid framing show an empty box.

## Code

```cpp
// Explicit Euler step of x'' + 2ζω x' + ω² x = 0
State step(const State& s, double zeta, double omega, double dt) {
  const double a = -2.0 * zeta * omega * s.v - omega * omega * s.x;
  return {s.x + dt * s.v, s.v + dt * a};
}
```

```python
import numpy as np

def response(t, zeta=0.2, wn=2 * np.pi):
    wd = wn * np.sqrt(1 - zeta**2)
    return np.exp(-zeta * wn * t) * np.cos(wd * t)
```

## Everything else

> Blockquotes, **bold**, _italics_, `inline code`, [links](https://gohugo.io/), and tables:

| Damping ratio | Behaviour         |
| ------------- | ----------------- |
| $\zeta < 1$   | Underdamped       |
| $\zeta = 1$   | Critically damped |
| $\zeta > 1$   | Overdamped        |
