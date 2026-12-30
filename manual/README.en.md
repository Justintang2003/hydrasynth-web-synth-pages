# Hydrasynth WebSynth User Manual

**Language / 语言：** [中文](./README.md) | English

**An experimental browser-ready Hydrasynth soft synth and modern visual patch editor**

> [!NOTE]
> This guide is written for public sharing and everyday use. All screenshots were captured from a sanitized static build (with no restricted third-party preset banks and no real API keys). It highlights what **Hydrasynth WebSynth** adds beyond the hardware front panel and traditional editors across workflow, visualization, modulation matrix clarity, local patch management, and AI-assisted sound design.

---

## Contents

- [1. Overview & Feature Comparison](#1-overview--feature-comparison)
- [2. Hardware-Free Browser Synth & 8V / 16V Polyphony](#2-hardware-free-browser-synth--8v--16v-polyphony)
- [3. Overview Workflow & Panel Enhancements](#3-overview-workflow--panel-enhancements)
- [4. Show Patching Cables & Computer Keyboard Play](#4-show-patching-cables--computer-keyboard-play)
- [5. Upgraded Mod Matrix](#5-upgraded-mod-matrix)
- [6. `.syx` Import/Export & Local My Patches Library](#6-syx-importexport--local-my-patches-library)
- [7. AI Tutor Assistant (Static BYOK Mode)](#7-ai-tutor-assistant-static-byok-mode)
- [8. Smart Parameter Linking & Engine Highlights](#8-smart-parameter-linking--engine-highlights)
- [9. Shortcuts, Tips & FAQ](#9-shortcuts-tips--faq)
- [10. Credits & Disclaimer](#10-credits--disclaimer)

---

## 1. Overview & Feature Comparison

**Hydrasynth WebSynth** combines a full Hydrasynth parameter editor with an AudioWorklet-powered browser synthesizer engine:

- **No hardware required**: open the page to audition, modulate, play, and design patches right in your browser.
- **Hardware-ready**: when connected over USB MIDI, it works seamlessly as a live PatchSync editor (with `Web` / `HW` / `Follow HW` view modes).
- Designed to solve the biggest friction points of small hardware screens and dense editors: hidden modulation paths, blind phrase selection, menu diving, and a steep learning curve.

| Feature | Hardware Panel | Traditional Editors | Hydrasynth WebSynth |
| :--- | :--- | :--- | :--- |
| **Hardware-free auditioning** | Not supported | Usually parameter-only | Built-in AudioWorklet soft synth — play and listen instantly |
| **Polyphony limit switch** | Fixed by model (e.g., 8 voices) | None | Top-bar `0/8` dropdown switches **`8 voices`** / **`16 voices`** |
| **Overview panel density** | Paged menus | Cluttered flat cards | Complete signal path at a glance with `COMFORT` / compact density and live envelope/filter plots |
| **Arp Phrase preview** | Number only | Numeric dropdown | **64-phrase picker + live piano-roll preview** reflecting ties, half-steps, `Len`, `Gate`, `Offset`, and `Chance` |
| **Arp Off + Latch hold** | Varies by mode | No soft-keyboard hold | Direct **`Latch`** toggle; holds chords/notes **even when the Arp is off** |
| **VOICES header controls** | Nested inside Voice menu | Buried in card dialogs | Direct header controls for **`PB`** (`0–24 st`) and **`Vib`** (`0.0–12.0`) |
| **Virtual patch cables** | None | None | Canvas 2D **`Show Patching`**, color-coded by `Matrix` / `Macro` / `Built-in` with category cycling |
| **Mod Matrix layout** | 32-slot paged list | Cramped sparse table or page overflow on dense patches | **Container-locked scroll + adaptive columns (`92–148px`)**, leak-free sticky headers, three states, collapsible **`Active Routes`** rail |
| **Hardwired module routes** | Scattered across Filter/Amp pages | Hidden from the matrix | **10 `Hardwired` routes always visible** (including dashed `0` state, `Vel→Env` tags, and `HW` collision badges) |
| **Local patches & `.syx`** | External transfer tools | Single open/save only | **`My Patches`** local library (`MY` badge, search, categories, rename, confirmed delete, batch `.syx` import/export) |
| **BPM Sync switching** | Loses old timing context | Often shows `? (raw)` | **12 switches / 42 paired fields** auto-convert to the nearest value at the current BPM |
| **AI sound design tutor** | None | None | Built-in **AI Tutor** with step-by-step execution, global animation toggle, and static **BYOK** multi-provider model discovery |

![Overview main interface](./images/01-overview-main.png)

*Figure 1: Overview main workspace. The top bar houses the audio engine toggle, volume, polyphony counter, and output selector; below is the complete signal path covering OSC 1–3, Mutant 1–4, Mixer/Noise/Ring, ENV 1–5, Filter 1–2, FX, LFO 1–5, Arpeggiator, Macros, Voices, Expressive Sources, and the oscilloscope.*

---

## 2. Hardware-Free Browser Synth & 8V / 16V Polyphony

When you open the page, click **`Audio OFF`** in the top-left corner to start the WebSynth engine (it switches to `Audio ON`). The top bar provides:

- **Volume & output**: `Vol` slider (with dB readout) and output device selector on the right.
- **Panic**: immediately cuts all active voices and tails.
- **Web / HW / Follow HW**: switch smoothly between soft-synth auditioning, hardware monitoring, and hardware follow mode.
- **8V / 16V polyphony switch**: click **`0/8 ▾`** in the top bar to open the `Polyphony` dropdown and toggle anytime:
  - **`8 voices`** (`Default · matches DR`): matches the standard 8-voice spec with low CPU usage.
  - **`16 voices`** (`Extended · higher CPU / +6 dB`): expands the voice cap for lush pads, long releases, or dense arpeggios, with `+6 dB` headroom and higher CPU usage.

![8V / 16V polyphony dropdown](./images/02-voice-limit-dropdown.png)

*Figure 2: Click `0/8 ▾` in the top bar to open the `Polyphony` menu and switch live between `8 voices` and `16 voices`.*

> [!TIP]
> Stick to `8 voices` on laptop battery power or heavy Mutant/reverb patches. Switch to `16 voices` when layering long-release chords or when you want extra protection against voice stealing.

---

## 3. Overview Workflow & Panel Enhancements

The Overview is designed around fast visual feedback and direct access to performance parameters:

### 3.1 Arpeggiator Enhancements

- **Top-bar `Latch` toggle**: keep notes or arpeggios running after you release the keys.
- **Editable `BPM` (Arp Tempo)**: read and adjust tempo directly in the top-right corner of the `ARPEGGIATOR` card (e.g., `120.0 BPM`).
- **64-phrase `Phrase` picker & live piano-roll preview**:
  - Switch the Arp mode to **`Phrase`** to reveal a compact picker (`◀ P02 · 16s ▶`) supporting step buttons, vertical drag (`Shift` for fine drag), and keyboard jump across `P01–P64` (16- and 32-step phrases).
  - The **real-time piano-roll preview** on the right displays **ties**, **half-step (0.5-step) notes**, and updates dynamically as you tweak `Len`, `Offset`, `Gate`, `Ratchet`, and `Chance` (probability opacity).
- **`Arp Off + Latch` key hold**: even with the Arpeggiator disabled, enabling `Latch` works like a hold pedal so both hands are free to shape filters and envelopes.

![Arpeggiator Phrase mode and piano-roll preview](./images/03-arp-phrase-preview.png)

*Figure 3: Arpeggiator with `Latch` enabled in `Phrase` mode (`P02 · 16s`), displaying pitch contours, note lengths, and step timing on the live piano roll.*

### 3.2 Direct VOICES Header Controls

Two essential performance controls live directly in the `VOICES` card header — no submenu required:

- **`PB` (Pitch Bend Range)**: `0–24 st`, supporting vertical drag (`Shift` for fine control), double-click or typed input (e.g., `12`, `2 st`), and arrow keys.
- **`Vib` (Vibrato Amount)**: `0.0–12.0` (`0.1` step, `Shift` + arrow for `1.0` step).

### 3.3 Additional Panel Improvements

- **Fixed 4-knob Mutant layout**: `MUT 1`–`MUT 4` keep a consistent 4-knob row (`RATIO` / `FDBK` / `DEPTH` / `MIX`) alongside `MODE` and `SRC` selectors so muscle memory stays stable when switching algorithms.
- **Live envelope & filter curves**: `ENV 1–5`, `FILTER 1–2`, and `LFO 1–5` render live vector graphics that respond instantly to knob tweaks.
- **`COMFORT` density toggle**: switch between spacious and compact layouts to match your screen size.
- **`Motion…` controls**: inside the top-right `More` menu, toggle playheads, modulation rings, and cable animations individually (respects system "Reduce Motion" automatically).

---

## 4. Show Patching Cables & Computer Keyboard Play

### 4.1 Canvas 2D `Show Patching`

Click **`Show Patching`** in the top-right toolbar (or press **`P`**) to overlay Canvas 2D patch cables across the Overview and immediately see what modulates what:

- **Color-coded by source type**:
  - **`Matrix` cables**: cyan/blue (positive depth) and coral/pink (negative depth).
  - **`Macro` cables**: violet/lavender (positive) and magenta (negative) for `M1–M8`.
  - **`Built-in` hardwired cables**: cool silver/off-white showing `Env 1`, `LFO 1`, `LFO 2`, `Keytrack`, and `Vel Env` wired to Filter / Amp.
- **Cycle filter modes**: press **`/`** to cycle `Off → All → Modulation → Macros → Expression → Off` and keep dense patches readable.
- **Hover focus**: hover over any modulation source or destination knob to highlight its connected paths.

![Show Patching virtual cables](./images/04-show-patching.png)

*Figure 4: With `Show Patching` active, color-coded Bézier cables connect modulation sources to their targets, distinguishing source types and positive vs. negative depth.*

### 4.2 Computer Keyboard Play (`KB Play`)

No MIDI controller handy? Click **`KB Play`** in the top-right bar to play with your computer keyboard (plus an optional clickable mini keyboard):

| Key | Function |
| :--- | :--- |
| `A` `S` `D` `F` `G` `H` `J` `K` `L` `;` | White keys (starting at C4) |
| `W` `E` `T` `Y` `U` `O` | Sharp / black keys |
| `Z` / `X` | Octave down / up |
| `P` | **Reserved for `Show Patching`** (still toggles cables while `KB Play` is active) |

> [!NOTE]
> `KB Play` automatically yields keyboard focus whenever you are typing inside an input, dropdown, or open modal/popover so you won't trigger accidental notes.

---

## 5. Upgraded Mod Matrix

Click **`MOD MATRIX`** in the top navigation bar (or press **`2`**) to open the redesigned cross-grid matrix. Compared to a flat 32-slot list, it prioritizes **readability, completeness, and accident prevention**.

### 5.1 Container-Locked Scrolling, Adaptive Columns & Hierarchy

- **Contained scroll & leak-free sticky axes**: dense patches (15–17+ source columns, 20+ rows) scroll strictly inside the matrix frame without overflowing the page. Row targets (`156px`), source headers, and the top-left corner stay solidly pinned with zero bleed-through.
- **Adaptive column width (`92–148px`)**: columns scale smoothly to fill available space — sparse patches (such as `Init`) expand comfortably up to `148px`, while ultra-wide patches compact cleanly to `92px` with horizontal scrolling inside the matrix container.
- **Focused color hierarchy**:
  - Solid orange is reserved strictly for the primary **`+ Add Route`** action.
  - Subtle top borders and cyan focus outlines clearly distinguish selection, tracing, and upstream/downstream paths.
  - Positive depth renders in warm orange and negative depth in cyan for instant polarity recognition.

### 5.2 Collapsible `Active Routes` Side Rail (Drag & Inline Typing)

A collapsible **`Active Routes (N/32)`** panel sits beside the matrix and toggles from the toolbar **`Routes (N)`** button (persisted in browser storage; automatically stacks beneath the matrix on narrow viewports `< 1180px`):

- **Bidirectional highlight & locate**: hovering or clicking a rail row highlights the corresponding matrix cell and upstream/downstream trace chain; clicking selects the row (`.is-selected`) and smoothly scrolls inside the matrix container to locate the cell without jumping the page.
- **Vertical drag to adjust Depth**: drag any non-button area of a route row vertically (`3px` threshold distinguishes click vs. drag) to edit depth live — hold **`Shift`** for fine adjustment, grouped as a single Undo step.
- **Double-click value to type**: double-click a row's depth value to open an auto-selected inline input with zero row-height jitter (`-128.0` to `128.0`). Press `Enter` or blur to commit, `Esc` to cancel; invalid values safely revert.
- **Quick actions & matched polarity**: each row includes **`M`** (temporary mute; editing depth auto-unmutes) and **`×`** (clear slot), using the same orange/cyan polarity colors as the grid.

### 5.3 10 Always-Visible `Hardwired` Module Routes

Hydrasynth includes **10 built-in hardwired modulation routes** (`Env 1`, `LFO 1`, `LFO 2`, `Keytrack`, and `Vel Env` hardwired to Filter 1 Cutoff, Filter 2 Cutoff, and Amp Level). They are easy to overlook when troubleshooting why a sound moves:

- **`Hardwired` toggle (ON by default)**: located beside `X / 32 Active`; your preference persists in browser storage.
- **Default 3×5 grid on Init**: even before adding any Matrix slots, the Init patch shows `Filt 1 Cutoff × Keytrack = +50%` alongside the 9 cool-silver dashed zero-value routes.
- **`Vel→Env` clarity**: the three `Vel Env` routes display **`Vel→Env`** right inside the cell to indicate they scale the envelope's velocity response.
- **Direct drag & double-click reset**: drag any `Hardwired` cell vertically to edit (`Shift` for fine adjustment) or double-click to reset to center (`0`).
- **Zero slot cost**: these routes edit module parameters directly — they do not consume any of the 32 Mod Matrix slots or affect `Compact`.

![Default 10 Hardwired routes in Mod Matrix on Init patch](./images/05-mod-matrix-hardwired-init.png)

*Figure 5: Opening `MOD MATRIX` on the `Init` patch with `Hardwired` and the `Active Routes (0/32)` rail enabled shows the adaptive 3×5 grid with all 10 built-in routes (`Keytrack = +50%`, 9 dashed zero-value routes, and `Vel→Env` labels).*

### 5.4 Same-Cell Collision: Cool-Silver `HW` Badge

When you add a regular Mod Matrix slot that shares the **same source and target** as a `Hardwired` route (e.g., adding `#1` at `Filt 1 Cutoff × Env 1`), neither route hides or overwrites the other:

- The main cell displays the regular Matrix slot (`#1`, orange/cyan bar, mute/clear controls).
- A compact cool-silver **`HW` badge** (e.g., `HW 0`) sits cleanly along the bottom of the cell with full parameter details on hover and independent control.
- Adjacent cells keep their fixed pitch without layout jump.

![Mod Matrix same-cell collision with HW badge](./images/06-mod-matrix-collision.png)

*Figure 6: Adding Matrix routes including slot `#1` at `Filt 1 Cutoff × Env 1` shows the Matrix value in the main cell while keeping the cool-silver `HW 0` badge along the bottom; the `Active Routes` rail mirrors slots, paths, polarity-colored depths, and quick `M`/`×` buttons.*

### 5.5 Empty-State Guidance & Pinning

When a patch has no active Matrix slots and **`Hardwired`** is switched off, a clean **left-aligned empty-state guide** helps you get started immediately:

1. Pick a Target and Source in the top right and click **`+ Add Route`**.
2. Or click **`+ Pin Source`** / **`+ Pin Target`** to pin favorite rows or columns, then click any `+` cell to assign a route.

![Mod Matrix empty state guide](./images/07-mod-matrix-empty.png)

*Figure 7: Turning `Hardwired` off with no active slots reveals the left-aligned empty-state guide (`+ Pin Source` and `+ Pin Target`) beside the `Active Routes (0/32)` empty panel.*

---

## 6. `.syx` Import/Export & Local My Patches Library

Click the top-right **`≡` (More)** menu for full `.syx` file exchange and local patch management:

- **`Export .syx…`**: download the current patch as a standard `.syx` file (preserving all 2,790 bytes and the patch name).
- **`Import .syx…`**:
  - **Single patch `.syx`**: loads straight into the editor for auditioning and editing.
  - **Multi-patch bank `.syx`**: imports all patches in bulk into your local **`My Patches`** library.
- **`Save to My Patches`**: save the current patch locally. When editing an existing local patch, you can choose between **overwriting** or **saving as a new entry**.
- **`MY` badge**: patches loaded from `My Patches` display a distinct `MY` badge in the top-left bar so you never confuse them with factory presets.
- **Library tools**: search by name, filter by category, rename, delete with confirmation, and export your local collection.
- **Local-only storage**: `My Patches` lives entirely in browser `localStorage` and is never uploaded to any server (clearing site data removes it, so back up important patches with `.syx`).

![PatchBar More menu](./images/08-patchbar-more-menu.png)

*Figure 8: The top-right `More` menu gives quick access to `Export .syx…`, `Import .syx…`, `Save to My Patches`, `Motion…`, and more.*

> [!WARNING]
> Switching browsers, using incognito mode, or clearing browser site data removes `My Patches` stored in `localStorage`. Always export important patches with `Export .syx…`.

---

## 7. AI Tutor Assistant (Static BYOK Mode)

Click **`● Tutor`** in the top-right corner to open the **Hydrasynth AI Tutor** side panel. It turns natural-language prompts into step-by-step sound-design recipes and includes a **pure-static BYOK (Bring Your Own Key)** mode for hosted deployments.

### 7.1 Clean Layout & Global Step Animation Toggle

- **Single-line header + compact toolbar**: includes mode switching, `Presets (10)` built-in tutorial menu, and compact actions that keep the main synth canvas unobstructed; all **10 built-in tutorial presets** include detailed bilingual (EN/ZH) patch-deconstruction step descriptions grounded in real parameter values.
- **Structured step cards**: each card provides an independent **`Execute`** button, `⋯` menu, clear parameter summaries, and live progress (`0/4`).
- **Global step animation toggle**:
  - **ON (default)**: animates knobs and modulation routes one parameter at a time — great for learning and demos.
  - **OFF**: applies all parameters and routes in a step instantaneously with **identical final sound**, ideal for fast patch building.

![AI Tutor panel](./images/09-tutor-panel-en.png)

*Figure 9: The AI Tutor panel with a built-in Lo-Fi Pad tutorial loaded, showing the single-line header, compact toolbar, animation toggle, and structured step cards.*

### 7.2 Static BYOK Providers & Model List Discovery

On static hosting with no backend proxy, the Tutor runs directly in your browser using **BYOK mode**. Open the **`AI Settings`** panel at the bottom to configure it:

- **6 built-in provider presets**:
  - **`OpenRouter`** (browser CORS friendly, access to many models)
  - **`OpenAI`** (Chat Completions API)
  - **`DeepSeek`** (OpenAI-compatible API)
  - **`Gemini`** (Google Gemini native REST API)
  - **`Ollama (Local)`** (local server, API key optional; set `OLLAMA_ORIGINS` if browser CORS blocks requests)
  - **`Custom (OpenAI-compatible)`** (any `/chat/completions` base URL and model ID)
- **Key privacy by default**: API keys stay in **in-memory session state only** and are discarded on refresh. Keys are written to local browser storage only if you explicitly enable "Remember key on this device", and can be cleared anytime.
- **Fetch available models + searchable dropdown**: click **Fetch** next to the `Model` field to load available models from your configured base URL into a searchable dropdown (manual model entry always remains supported, and a failed fetch never clears your typed model name).
- **Connection test & CORS hints**: verify endpoint, model, and key in one click with clear CORS troubleshooting feedback when needed.

![AI Tutor BYOK settings and searchable model dropdown](./images/10-tutor-byok-models-en.png)

*Figure 10: Static BYOK settings with the searchable model dropdown populated via a simulated local response (no real API key entered).*

> [!IMPORTANT]
> In static BYOK mode, requests go **directly from your browser to the AI provider you selected** with no relay server in between. Never enable key persistence on shared or public computers.

---

## 8. Smart Parameter Linking & Engine Highlights

Beyond interface upgrades, WebSynth includes careful parameter-linking and engine refinements:

- **Smart `*bpmsync` conversion (no more `?`)**:
  - Across Delay, ENV 1–5, LFO 1–5, and Voice Vibrato, **12 `*bpmsync` switches / 42 paired fields** automatically convert to the nearest valid value at the current BPM (log-distance matching) when toggling between free time/rate and beat-sync modes.
- **Consistent LFO visuals & modulation**:
  - Modulated `LFO Rate` uses smooth phase integration inside a stable waveform window.
  - `One-Shot` mode properly locks on completion, and animation speed stays synced to `arptempo`.
- **Sound engine refinements**:
  - Improved **post-Mutant Bit Reduction** signal-chain placement and character.
  - Smoother, more natural envelope **Attack curves** and transient response.
  - Refined **`LP Ladder 12`** filter response and headroom calibration.
  - Complete **64-phrase `Arp Phrase` engine** matching the visual preview 1:1.

---

## 9. Shortcuts, Tips & FAQ

### 9.1 Keyboard Shortcuts

| Shortcut | Scope | Action |
| :--- | :--- | :--- |
| `1` / `2` / `3` / `4` | Global view | Switch `Overview` / `Mod Matrix` / `Macro Assign` / `Module Detail` |
| `M` | Overview | Toggle Mod mode (quick modulation assignment) |
| `P` | Overview / Global | Toggle `Show Patching` cables (works even while `KB Play` is on) |
| `/` | Overview | Cycle cable filter: `Off → All → Modulation → Macros → Expression → Off` |
| `⌘-Drag` | Overview | Drag from a modulation source to a target knob to create a route |
| `Shift` | Knob / Matrix drag | Fine adjustment / temporarily bypass center snap |
| `Double-click` | Knob / Matrix cell | Reset parameter to default / zero |
| `⌘Z` / `⇧⌘Z` | Global | Undo / Redo |
| `Esc` | Global | Close menus, exit Mod mode, or clear highlights |
| `?` | Global | Open the built-in shortcut cheat sheet |

### 9.2 FAQ

**Q: Why is there no sound when I play keys after opening the page?**  
A: Browser autoplay policies require a user gesture before audio starts. Click **`Audio OFF`** in the top-left corner to switch it to **`Audio ON`**, and verify `Vol` is not turned all the way down.

**Q: Why does clicking Fetch or Test Connection in AI Settings show a CORS error?**  
A: Some API providers do not allow direct browser cross-origin (CORS) requests. Use a CORS-enabled provider (such as OpenRouter) or run Ollama locally with `OLLAMA_ORIGINS` configured.

**Q: What if `16 voices` crackles or drops out on a complex patch?**  
A: Sixteen voices with heavy Mutants and long reverbs increase single-thread browser DSP load. Switch back to `8 voices` or disable non-essential animations under `More → Motion…`.

**Q: Can I use everything in this manual without a hardware Hydrasynth?**  
A: Yes. Aside from physical `Connect` / `HW` sync, the soft synth, 8V/16V polyphony, `Arp Phrase`, `Show Patching`, `Mod Matrix`, `My Patches`, `.syx` import/export, and AI Tutor BYOK all run completely standalone in the browser.

---

## 10. Credits & Disclaimer

- This manual documents the experimental **Hydrasynth WebSynth** project. It is not affiliated with or endorsed by Ashun Sound Machines (ASM); `Hydrasynth` is a trademark of its respective owner.
- All screenshots use public demo data from a sanitized build with no restricted third-party commercial preset banks or real API keys.
- Corrections, tips, and suggestions are welcome via Issues or Pull Requests.
