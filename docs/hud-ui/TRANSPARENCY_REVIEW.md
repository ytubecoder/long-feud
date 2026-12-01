# HUD transparency review

**2 December 2026. Presentation revision for Long Feud; research and documentation preview, not a runtime change.**

The live HUD should leave more terrain visible. Replace the first preview's nearly opaque enclosing cards with crisp floating text, icons and meters, supported by light local backing. Keep stronger surfaces for deliberate reading and interaction. The [HUD specification](../HUD_AND_UI_SPEC.md#4-default-desktop-composition) owns the resulting contract; this note records the evidence and initial tuning.

## What the reference games show

| Reference and inspected state | Visible treatment | Confidence and boundary |
|---|---|---|
| **Starsiege: Tribes:** original manual, printed pp.38–39 / PDF page 20. [T1] | Compact resource instruments, a narrow equipment strip and small upper-right instruments leave the world open between them. Chat has a locally shaded region. | High confidence in broad composition. The small embedded image cannot establish exact opacity, fonts or widescreen behavior. Modern custom HUDs are separate. |
| **Tribes: Vengeance:** original manual, printed p.13 / PDF page 7. [TV] | Narrow resource meters, contextual text and compact equipment occupy relatively little enclosing surface. | Moderate visual confidence: the grayscale image is small and appears in the single-player chapter. It does not establish every multiplayer overlay. |
| **Tribes 3: Rivals:** official Steam gallery image G2, visible build v0.1.10.0. [R3] | Most groups use floating glyphs and thin bars, with localized tiles rather than one filled enclosure around each corner. | High confidence for this official capture; a dated build, not proof of every later default. |
| **Original Midair:** Steam capture O3, uploaded 29 January 2019. [MA] | Compact translucent rows, a strong selected weapon row and small resource groups preserve much of the scene. Inactive chat is visibly faded. | Primary player capture; exact build and personal settings unknown. Faded chat is a caution for our readability, not a recommendation. |
| **Midair 2:** developer's 31 May 2025 HUD and Loadouts images. [MA2] | Terrain and the weapon remain visible through the broad dark scoreboard; the loadout view also uses translucent columns. | High confidence for these development screenshots. This successor is separate from original Midair, and later menus changed. |

The common lesson is **small occupied footprints and separate foreground/backing**, not an established universal opacity percentage. Screenshots cannot reveal the exact alpha, asset masks or player settings. No general player-facing HUD-opacity slider was verified for these references in this review.

## What the classic code confirms

The pinned Tribes 1 weapon HUD explicitly draws a translucent background using `GFX_ALPHA_FILL`, then resets to `GFX_ALPHA_NONE` for subsequent rendering. The chat display has a separate translucent-background path. These establish deliberate separation of backing from content. Their `254` fill argument is a **palette index**, not 254/255 opacity; an exact alpha cannot be inferred from it. [T1-C]

Vengeance's `HUDElement` exposes separate background and foreground textures and material draw colors. Its default element alpha is 1 and default draw-color alpha is 255. That does **not** make every HUD region an opaque rectangle: the material, masking and occupied footprint determine where anything is drawn. It supports the architectural distinction without establishing final retail material alphas. [TV-C]

Both trees are pinned community-preserved source evidence, not certified reproductions of every stock retail patch. See the [classic dossiers](README.md#historical-dossiers) for version and campaign/multiplayer boundaries. No original game client was run or commercial HUD assets copied into the repository.

## Long Feud treatment

These are **our initial tuning values**, not measurements from the historical games. Percentages describe each backing layer's opacity; nested fills compose, so they do not promise an identical final scene contribution everywhere.

| Surface | Default backing |
|---|---|
| Live resources, equipment, score/time, routine feed, passive chat | Local feathered gradient: 18% peak, fading to 0% |
| Small objective/carrier badge, marker label, personal result | 28% |
| Active chat entry | 60% |
| Station prompt | 50% |
| Open scoreboard | 65%; no full-screen scrim |
| Menu, editor, result dialog | 90%; outside scrim at most 12% |
| Selected weapon slot | 12% light tint plus explicit underline |

Expose **HUD background opacity**, 0–60%, default 18%, for ordinary live groups. Badges follow that value plus 10 percentage points, with an 80% defensive cap; the current slider therefore yields 10–70%. Active chat, station prompts, scoreboards and dialogs retain independent defaults. High contrast temporarily overrides local backing to 95%, preserving the saved live value for restoration. Selection tint and underline remain separate foreground-state cues.

Keep text, silhouettes, numbers, bar fills and the reticle crisp at normal foreground opacity. Use restrained glyph outlines/shadows and feather backing close to the information. Never fade a containing element that also holds the foreground. Do not add backdrop blur, a persistent combat scrim or large vignette. These would obscure terrain detail that helps the player read slopes and speed.

## Validation before implementation is accepted

The [interactive review](mockup.html) demonstrates the proposed treatment over existing project artwork. Its static painting cannot validate moving gameplay. [Review notes](REVIEW_NOTES.md) record checks actually performed, separately from required production checks.

Test bright sky/snow, dark interiors and busy moving terrain while skiing, jetting, tracking targets and carrying the flag. Check default backing, slider endpoints, saved-value restoration and high contrast; confirm important counts and selected-slot underlines remain clear. Exercise active chat, stations and the scoreboard independently of the live slider. Preserve the specification's viewport, text-scaling, contrast and input requirements. If reading fails, adjust the local outline/backing or contrast preset and repeat the affected scene. The percentages remain provisional until those gates pass.

## Primary evidence links

- **[T1]** [Original manual, PDF page 20](https://library.theexiled.pwnageservers.com/upload/Tribes/Lore/TribesManual.pdf#page=20); inspected spread rendered at 1800×700.
- **[T1-C]** [Weapon HUD](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/CurWeapHud.cpp) and [chat display](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/FearGuiChatDisplay.cpp), pinned `1105fd08`.
- **[TV]** [Original manual](https://library.theexiled.pwnageservers.com/upload/TV/TribesVengeanceManual.pdf), PDF page 7; inspected spread rendered at 1800×1327.
- **[TV-C]** [HUDElement.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/TribesGUI/Classes/HUD/HUDElement.uc), pinned `8e13d7ac`.
- **[R3]** [Official Steam G2 image](https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/2687970/ss_f7e88442f18ef588ee55a5a3779edb31df74a197.1920x1080.jpg), 1920×1080; see [Rivals ledger](research/tribes-3-rivals.md).
- **[MA]** [Original Midair O3 capture](https://steamcommunity.com/sharedfiles/filedetails/?id=1639401057), 1920×1080; see [edition-specific ledger](research/midair.md).
- **[MA2]** [Developer update, 31 May 2025](https://www.patreon.com/Midair2/posts/midair-2-update-130320064), images “HUD – Your team is always left” (1600×873) and “Loadouts” (1600×897).
