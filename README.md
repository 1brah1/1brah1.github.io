# Muhammad Ibrahim Khalid

**[1brah1.github.io](https://1brah1.github.io/)** · [GitHub](https://github.com/1brah1) · [LinkedIn](https://www.linkedin.com/in/muhammad-ibrahim-khalid-475621382/) · [OpenReview](https://openreview.net/profile?id=~Muhammad_Ibrahim_Khalid1)

This is the source for my academic homepage. I'm a final-year Electronic Engineering student at HKUST, and I work on efficient ML systems: LLM inference memory, edge AI on NVIDIA Jetson, and generating rare, safety-critical events.

## Papers

**[Fine-grained Safety-Critical Event Generation via a Vision-as-Inverse Graphics pipeline with Verifiable Feedback](https://arxiv.org/abs/2612.47764)**<br>
Raahim Arbaz, Walid Khalid, **Muhammad Ibrahim Khalid**, Daneyal Rafique, Irtaza Khalid<br>
*Preprint, Dec 2026* · Under review<br>
[arXiv:2612.47764](https://arxiv.org/abs/2612.47764) · [interactive write-up](https://1brah1.github.io/rare-events/)

**[Why does π₀ forget to speak? Model stitching locates different captioning failures in π₀ and π₀.₅](https://arxiv.org/abs/2612.47722)**<br>
Raahim Arbaz, **Muhammad Ibrahim Khalid**, Walid Khalid, Eury Raza, Daneyal Rafique, Irtaza Khalid<br>
*UniReps 2026 (NeurIPS Workshop), Extended Abstract* · Accepted<br>
[arXiv:2612.47722](https://arxiv.org/abs/2612.47722) · [OpenReview](https://openreview.net/forum?id=fflfLqnxZh) · [interactive write-up](https://1brah1.github.io/pi0/)

## Pages

| Page | What's there |
|---|---|
| [Home](https://1brah1.github.io/) | Research, projects, news and experience. Press `a` to see how each number was obtained, or `t` to switch theme. |
| [Rare-events write-up](https://1brah1.github.io/rare-events/) | Lift one photo to 3D, break a staged fall, and repair it until it passes the check that labels it. |
| [π₀ write-up](https://1brah1.github.io/pi0/) | Stitch PaliGemma and a robot policy together and see which captions survive. |
| [Jetson VQA](https://1brah1.github.io/jetson/) | Pool a vision-language model's image tokens and see what happens to latency and accuracy on a Jetson Orin NX. |

## How it's built

Plain HTML, CSS and JavaScript, with no framework or build step. GitHub Pages serves the `main` branch directly, and the diagrams are drawn in code so they follow the light and dark themes.

```
index.html                homepage
rare-events/index.html    interactive write-up of the rare-events preprint
pi0/index.html            interactive write-up of the UniReps 2026 paper
jetson/index.html         project page for the Jetson VQA work
404.html                  "page not resident" error page
assets/css/site.css       all styles, light and dark
assets/js/main.js         theme toggle and audit mode
assets/js/hero.js         homepage research plates and page memory map
assets/js/diagrams.js     small SVG figures
assets/js/rare-events.js  pipeline and verifiable-feedback explorer
assets/js/pi0.js          model-stitching explorer
assets/js/jetson.js       token-pooling explorer
```

To run it locally, start a server in the repo root and open <http://localhost:8000>:

```bash
python -m http.server 8000
```
