# Hydrasynth WebSynth

**Language:** English | [中文](./README.zh.md)

**A browser-ready Hydrasynth soft synth, visual patch editor, and Web MIDI control surface — powered by AudioWorklet.**

- **Live site**: https://justintang2003.github.io/hydrasynth-web-synth-pages/
- **Demo mode**: https://justintang2003.github.io/hydrasynth-web-synth-pages/?demo
- **Illustrated Manual**: [English](./manual/README.en.md) | [中文](./manual/README.md)

![Hydrasynth WebSynth Overview](./manual/images/01-overview-main.png)

## Highlights

- **Hardware-free browser soft synth**: play and design patches immediately via AudioWorklet with top-bar **`8 voices` / `16 voices`** polyphony switching, output selection, Panic, and `KB Play`.
- **Canvas 2D `Show Patching` (`P`)**: color-coded Bézier virtual patch cables for `Matrix`, `Macro`, and `Built-in` routes with hover focus and category cycling (`/`).
- **Redesigned `Mod Matrix` with 10 `Hardwired` routes**: fixed-pitch cross-grid with sticky headers, decluttered hierarchy, empty-state guide, always-visible module hardwired routes (including dashed `0` state and `Vel→Env`), and cool-silver `HW` collision badges.
- **Enhanced Overview (`ARP` & `VOICES`)**: direct **`Latch`** (works even with Arp off), editable **`BPM`**, **64-phrase `Phrase` picker** with real-time piano-roll preview, plus **`PB`** and **`Vib`** controls right in the `VOICES` header.
- **`.syx` exchange & local `My Patches` library**: single-patch and multi-patch `.syx` import/export plus browser-local storage with `MY` badge, search, categories, rename, and confirmed delete.
- **Built-in AI Tutor & static BYOK mode**: clean step-by-step recipe cards, a global step animation toggle, and multi-provider **BYOK** (OpenRouter / OpenAI / DeepSeek / Gemini / Ollama / Custom) with searchable model list fetching.
- **Smart parameter linking & engine fidelity**: automatic BPM-aware conversion across **12 `*bpmsync` switches / 42 paired fields**, phase-integrated `LFO Rate` visuals, refined `LP Ladder 12` response, and high-note FM-Linear anti-aliasing.

## Browser Support

- **Chrome / Edge / Firefox**: full soft synth playback, editor UI, and Web MIDI (Firefox/Chrome/Edge).
- **Safari**: soft synth playback and editor UI work in browser (Web MIDI is not natively available).

## Static Build & Privacy Notes

- This repository hosts the sanitized static build (`dist/` without restricted third-party preset banks). Local-only dev bridges (such as the Tutor dev proxy and optional local hardware audio bridge) are inactive on static hosting.
- **Privacy (BYOK & local data)**: in static hosting, AI Tutor BYOK sends requests **directly from your browser to the AI provider you select** with no relay server in between. API keys live in session memory by default and are only saved to browser storage if you explicitly opt in; `My Patches` is stored locally in `localStorage` only. See [privacy.html](./privacy.html) for details.

## Credits & Disclaimer

Based on [privatepublic-de/hydrasynth-editor](https://github.com/privatepublic-de/hydrasynth-editor) and Sean Luke's [Edisyn](https://github.com/eclab/edisyn). Licensed under MIT — see [LICENSE](./LICENSE) and [NOTICE](./NOTICE) (including third-party license texts under `./LICENSES/`). This is an experimental community project and is not affiliated with or endorsed by Ashun Sound Machines (ASM).
