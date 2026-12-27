# Old School RuneScape — Gielinor & Barrows Clone

A playable browser-based clone of **Old School RuneScape (OSRS)** built with vanilla HTML, CSS, and JavaScript, featuring **Lumbridge Courtyard** and the complete **Barrows Brothers** minigame.

## Features

- **Authentic 600ms Tick System & 2.5D Rotatable Canvas**: Smooth camera rotation (`A`/`D`, Arrow keys, or Middle-click drag), scroll zoom, rotating circular minimap with clickable compass, yellow/red click markers, hit splats, overhead prayers, and floating XP drops.
- **Animated Low-poly Models**: The player, monsters, scenery and item icons are 3D models built in code (`src/mesh.js`, `characters.js`, `scenery.js`, `icons.js`), with no image files. Worn gear and the tool in use show on the player, who turns, walks, runs and attacks.
- **Complete Barrows Brothers Minigame**:
  - All 6 canonical Morytania mounds (**Dharok, Ahrim, Karil, Guthan, Torag, Verac**) with Spade digging and underground crypts.
  - Authentic brother mechanics: **Dharok** hits massively harder at low HP, **Ahrim** casts Fire Wave & weakens Strength, **Karil** fires rapid crossbow bolts, **Guthan** heals on hit, **Torag** drains Run Energy, and **Verac** can pierce through Protect from Melee.
  - Randomized **Hidden Tunnel** each run leading to the 3×3 **Barrows Catacombs**, roaming crypt monsters for **Reward Potential %**, spooky underground **spectral prayer drain**, tunnel brother ambushes, and the **Barrows Reward Chest** with all **24 equipable Barrows unique pieces** and a **Collection Log**.
- **Mining & Smithing**: Mine copper, tin and iron south-east of the bridge, or coal to runite in Lumbridge Dungeon. Smelt bars at the furnace and forge bronze-to-rune scimitars and armour at the anvil in the courtyard (bring a hammer).
- **Slayer**: Vannaka in the courtyard assigns monsters that suit your level. Tasks pay Slayer XP and points for the **Slayer helmet** and other rewards. Cave crawlers need Slayer 10 and bloodvelds need 50.
- **Lumbridge Dungeon & King Black Dragon**: Take the trapdoor north of the castle past Hill Giants, bloodvelds and lesser demons to the lair. Dragon breath hits up to 50 without an anti-dragon shield (sold in the General Store).
- **Classic OSRS Systems**:
  - 28-slot Inventory, Worn Equipment paper-doll with Combat Bonuses & Barrows set effects, Banking, Lumbridge General Store, Standard Spellbook (**Iban Blast**, **Ice Burst**, **High Alchemy**, Teleports), and Prayer Book (Protection Prayers + **Piety**).
  - Skilling in Lumbridge (Woodcutting trees/oaks, Fishing shrimp/trout in the River Lum, Cooking on the range, burying bones, praying at altars).
  - Special attacks (**Dragon Dagger**, **Dragon Scimitar**, **Abyssal Whip**, **Magic Shortbow**), Karambwan combo-eating, procedural Web Audio retro SFX, and automatic `localStorage` save/load.

## Running Locally

Serve the repository root with any static HTTP server:

```bash
python3 -m http.server 4173
```

Then open `http://localhost:4173` in your browser.

## Tests

```bash
npm test
```

Runs the engine tests with Node's built-in runner (Node 22 or newer, nothing to install).
