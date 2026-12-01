# The Long Feud — first concept studies

**Version:** 1 · **Created:** 1 December 2026 · **Status:** Original concept artwork for review.

The five paintings establish a visual direction for the lore guide and future game assets. They are concept studies, not gameplay screenshots or production-ready 3D assets. Their designs, insignia and scene names remain provisional.

The first integration now uses these paintings in the game briefing, armour study, illustrated lore guide and battlefield page. The procedural valley adopts the mineral palette, warm sky, pale remote infrastructure and ceramic launcher. See the [asset production process](ART_PIPELINE.md) for the current mapping and the remaining model work.

**View the illustrated fieldbook:** <https://ytubecoder.github.io/long-feud/art/>. The live gallery and all five full-size images were verified on 1 December 2026; see [deployment status](DEPLOYMENT.md). Its source is `public/art/index.html`, and the full-size images below can also be viewed directly in this repository.

## 01 — Relay Valley: The Quiet Works

[![Two armoured runners cross broad mineral slopes beneath a colossal relay complex.](../public/art/images/01-relay-valley-v1.png)](../public/art/images/01-relay-valley-v1.png)

An automated relay and reservoir complex spans a violet mineral valley. Its scale suggests generations of investment; warm occupied galleries show that the apparent emptiness is compatible with continuing work.

**Game use:** terrain and outpost silhouette reference. Broad bowls, rounded crests and open ground beneath the structure offer an immediately readable movement direction. The painting does not fix the playable map's dimensions or provide a collision layout.

## 02 — The Deep Works: A Mountain Made Useful

[![An immense service hall combines exposed mountain rock, pale structural arches and warm human workspaces.](../public/art/images/02-deep-works-v1.png)](../public/art/images/02-deep-works-v1.png)

A mountain has become an inhabited machine. Large structural spans, repeated galleries and suspended process volumes establish the scale; the staffed alcove makes the place understandable as a working environment.

**Game use:** an interior kit and lighting reference for future installations. The broad floor and ramps provide a starting point for movement studies. Vehicles and machinery are illustrative and require separate design work.

## 03 — Household Transport: Convoy Tender

[![A large pale military transport rests on articulated landing legs beside a working cargo ramp.](../public/art/images/03-household-transport-v1.png)](../public/art/images/03-household-transport-v1.png)

A major transport connects the enormous installation to a human logistics operation. Loading doors, crew, cargo containers and a small tracked mover establish relative scale. The hull uses the same pale manufactured surfaces and restrained warm illumination as the buildings.

**Game use:** vehicle and fleet silhouette reference. The suggested size in the generation prompt is an art target, not a measured specification. Landing gear, centre of mass, propulsion, cargo clearances and scale need resolution before modelling.

## 04 — The Muster: People Owed, People Committed

[![An identifiable command group confers in front of finite household formations at a rain-soaked embarkation court.](../public/art/images/04-household-muster-v1.png)](../public/art/images/04-household-muster-v1.png)

Several household contingents assemble for embarkation. Aisles, standards and formation boundaries keep the force comprehensible. The foreground report gives the mass a chain of responsibility: particular people are committing others to a particular campaign.

**Lore use:** the densely occupied counterpart to the frontier plates. Weather and disciplined formations supply severity while working hangars and transport activity preserve the civilization's ability to function. The visible standard is a provisional unit mark, not an approved faction emblem.

## 05 — Pressure Armour: Light, Medium, Heavy

[![Three related armour suits progress from light to heavy, with close studies of a boot contact surface and an integrated jet unit.](../public/art/images/05-three-suits-v1.png)](../public/art/images/05-three-suits-v1.png)

One equipment family spans three weights. Pale protective shells, dark flexible joints, compact sensor bands and integrated jet units establish the shared construction language. Extra protection and carried capacity distinguish the heavier suits.

**Game use:** silhouette and material reference. The display is a concept arrangement, not an orthographic turnaround or exact scale comparison. A modelling pass should normalize wearer proportions, define joints and jet clearances, and test all three silhouettes at gameplay distance. The boot inset suggests a manufactured sliding contact system; it does not establish the physical mechanism or friction values.

## Review and next decisions

The strongest shared elements are large purposeful forms, readable terrain, pale engineered surfaces, restrained occupation light and a consistent relationship between human and industrial scales. The muster demonstrates that dense armies can belong to the same world as quiet automated outposts.

Keep the following open for a second design pass:

- Give selected houses more distinctive insignia, finishes and repair traditions while keeping the same equipment available to all factions.
- Broaden the mineral and climate palette beyond the first set's pale shells, amber light and slate or lilac ground.
- Specify helmet closure and pressure seals. Open-faced ceremonial or embarkation configurations should be distinguished from sealed combat equipment.
- Resolve armour articulation, propulsion direction and boot contact geometry in dedicated model sheets.
- Test landmark scale and terrain routes from the moving player's view before importing monumental structures into the demo.

## Files and provenance

All five images were created with the built-in image-generation tool for this project. The supplied reference images informed composition, industrial scale, military density and mood; they are not included as project assets. No original Tribes game assets are used in these plates.

Each image is a **1,672 × 941 PNG**. Full-resolution files live in `public/art/images/` with versioned `-v1` names. Original generated files were retained. The [asset manifest](../public/art/manifest.json) records file sizes and SHA-256 checksums. The [prompt record](art-prompts-v1.json) contains the exact prompts and generation method.

The [art-direction guide](ART_DIRECTION.md) defines the durable visual principles. The [setting document](SETTING.md) remains the source for the proposed factions and political premise; the paintings do not independently establish new canon.
