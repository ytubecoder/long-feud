# Public site deployment

## Hosted routes

| Repository path | Hosted route |
|---|---|
| `public/index.html` | `https://ytubecoder.github.io/long-feud/` |
| `public/battlefield/index.html` | `https://ytubecoder.github.io/long-feud/battlefield/` |
| `public/art/index.html` | `https://ytubecoder.github.io/long-feud/art/` |
| `public/lore/index.html` | `https://ytubecoder.github.io/long-feud/lore/` |
| `public/audio/index.html` | `https://ytubecoder.github.io/long-feud/audio/` |
| `public/standalone.html` | `https://ytubecoder.github.io/long-feud/standalone.html` |

`public/` is the deployment root, not an extra URL segment. Relative links and imports support GitHub's `/long-feud/` project prefix and other static hosts.

## Previous verified deployment

**Live and verified on 1 December 2026.** Commit [`b3265f9`](https://github.com/ytubecoder/long-feud/commit/b3265f97587eb9c345ca0f1b92e7b723b0990c4c) integrates the five concept paintings into the game briefing, procedural art direction, illustrated lore guide, gallery and production workflow. The original art assets were added in [`b52ce3f`](https://github.com/ytubecoder/long-feud/commit/b52ce3f83a887af299690f97ed7adbb2a702949b).

[GitHub Actions run 46629926590](https://github.com/ytubecoder/long-feud/actions/runs/46629926590) completed successfully for the integration commit. Both the **test** and **deploy** jobs passed, including **Configure Pages**, **Upload public site only** and **Deploy to GitHub Pages**.

Live browser checks confirmed that the game entry point loads, its WebGL fallback links open the illustrated lore and art pages, and all five gallery PNGs load at their expected 1,672 × 941 dimensions. The 18 simulation tests also passed again locally. This confirms deployment and artwork delivery; it does not establish a successful 3D playtest. The checking browser reports a disabled graphics driver, so rendering, mouse capture, frame rate and movement feel still require a device with WebGL 2.

[The initial deployment](https://github.com/ytubecoder/long-feud/actions/runs/46601668927) stopped at **Configure Pages** with `Get Pages site failed` / `Not Found`. That setup failure is resolved by the successful deployment above; the site no longer awaits Pages activation.

## Relay Valley next-build package

**Published and verified on 1 December 2026.** Commit [`8d5fafe`](https://github.com/ytubecoder/long-feud/commit/8d5fafe8a5cf60891981c91e37256be3a580cc0d) adds three Relay Valley concept paintings, eleven original sound assets and their runtime, direct grounded walking, and the specifications linked from [NEXT_BUILD.md](NEXT_BUILD.md). Both author and committer are **Long Feud Agent <long-feud-agent@users.noreply.github.com>**.

[GitHub Actions run 46653725935](https://github.com/ytubecoder/long-feud/actions/runs/46653725935) passed its test and deploy jobs for that exact commit. Hosted browser checks confirmed all eight gallery images loaded at 1,672 × 941 pixels, including the three new Relay Valley paintings. The audio audition page played and stopped the skiing loop with no media error. The three new hosted PNGs and the five core handoff/specification documents at the published commit matched local bytes by SHA-256.

Local automated and browser checks, including their limits, are recorded in [HANDOFF.md](HANDOFF.md). The map transformation and HP/equipment/combat systems remain specified work; this publication does not establish a successful 3D playtest or subjective audio review.

## One-time GitHub Pages setup

The current site is already configured. These steps are retained for a new repository or deployment recovery.

1. Open [repository Pages settings](https://github.com/ytubecoder/long-feud/settings/pages).
2. Under **Build and deployment → Source**, select **GitHub Actions**.
3. Open [Actions](https://github.com/ytubecoder/long-feud/actions), choose **Test and deploy public site**, and run it on `main` if the initial push occurred before Pages was enabled.
4. After a successful deployment, follow the `github-pages` environment URL and verify the game, `/battlefield/`, `/art/` and `/lore/`.

GitHub Pages availability for a private repository depends on the owner's GitHub plan. GitHub's documentation lists private-repository Pages support for Pro, Team and Enterprise plans. This repository is public, so that restriction does not apply.

## Workflow behaviour

`.github/workflows/pages.yml` runs on pushes to `main`, pull requests and manual dispatch. Tests run for all three. Only a push or manual dispatch on `main` can deploy. The deployment job uploads **only `public/`**, then publishes the artifact through the official Pages action.

The deployment job requests `contents: read`, `pages: write` and `id-token: write`, and targets the `github-pages` environment. It uses GitHub's short-lived workflow token; no personal access token or external hosting secret is needed for routine deployment. Enabling Pages itself is a separate repository setup action.

The site is static: there is no backend, database, authentication or multiplayer service. Runtime files inside `public/` are intended to be publicly downloadable. Do not place private notes, credentials, environment files or backend secrets in that directory.

## Troubleshooting

- **Configure Pages reports a missing site:** finish the one-time Pages setup, then rerun the failed workflow.
- **Private-repository plan restriction:** use an eligible plan or an already authorised static host that can deploy this repository's `public/` directory. No plan purchase or visibility change is included in this project setup.
- **Deployment environment waits for approval:** follow the repository's existing deployment protection rule.
- **HTML loads but modules fail:** verify that `public/` was uploaded as the artifact root and paths remain relative.
- **WebGL unavailable:** test a browser/device with WebGL 2 available. The game shows an explicit error rather than a blank scene.

## Official references

- [Configuring the Pages publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
- [Deploying a website automatically](https://docs.github.com/en/get-started/start-your-journey/deploying-your-website-automatically)
- [Configure Pages action and enablement requirements](https://github.com/actions/configure-pages/blob/main/action.yml)
- [Deploy Pages action](https://github.com/actions/deploy-pages)
