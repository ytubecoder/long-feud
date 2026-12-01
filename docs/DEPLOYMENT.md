# Public site deployment

## Intended routes

| Repository path | Hosted route |
|---|---|
| `public/index.html` | `https://ytubecoder.github.io/long-feud/` |
| `public/battlefield/index.html` | `https://ytubecoder.github.io/long-feud/battlefield/` |
| `public/art/index.html` | `https://ytubecoder.github.io/long-feud/art/` |
| `public/lore/index.html` | `https://ytubecoder.github.io/long-feud/lore/` |
| `public/standalone.html` | `https://ytubecoder.github.io/long-feud/standalone.html` |

`public/` is the deployment root, not an extra URL segment. Relative links and imports support GitHub's `/long-feud/` project prefix and other static hosts.

## Deployment status

The complete project was uploaded to `main` in commit `a3bb45c4aab46a59ed588bb53b7dddba4b7e26da` on 1 December 2026. All 29 tracked file paths and sizes were verified against the prepared project.

[The first GitHub Actions run](https://github.com/ytubecoder/long-feud/actions/runs/46601668927) passed the simulation tests and public entry-point checks. Deployment stopped at **Configure Pages** with `Get Pages site failed` / `Not Found`; the site needs its one-time Pages configuration. The connected GitHub toolset does not expose Pages-settings changes, and the available browser is signed out.

The intended addresses above are **not yet confirmed live**. Enable Pages using GitHub Actions, then rerun the failed deployment or run the workflow manually. Keep the repository private.

## One-time GitHub Pages setup

1. Open [repository Pages settings](https://github.com/ytubecoder/long-feud/settings/pages).
2. Under **Build and deployment → Source**, select **GitHub Actions**.
3. Open [Actions](https://github.com/ytubecoder/long-feud/actions), choose **Test and deploy public site**, and run it on `main` if the initial push occurred before Pages was enabled.
4. After a successful deployment, follow the `github-pages` environment URL and verify the game, `/battlefield/`, `/art/` and `/lore/`.

GitHub Pages availability for a private repository depends on the owner's GitHub plan. GitHub's documentation lists private-repository Pages support for Pro, Team and Enterprise plans. Preserve the existing repository visibility; do not make the entire repository public to solve a hosting limitation.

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
