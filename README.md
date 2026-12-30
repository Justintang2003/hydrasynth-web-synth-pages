# Hydrasynth WebSynth (Static Build)

Prebuilt static web distribution for **Hydrasynth WebSynth** (AudioWorklet soft synth + patch editor UI + Web MIDI).

- **Live site**: https://justintang2003.github.io/hydrasynth-web-synth-pages/
- **Demo mode**: https://justintang2003.github.io/hydrasynth-web-synth-pages/?demo
- **Manual**: [图文用户手册（中文）](./manual/README.md)
- **Browser support**: Chrome / Edge / Firefox (Safari has no Web MIDI; soft synth playback still works in browser).
- **Note**: This repo hosts only the sanitized static build (`dist/` without `banks-deluxe/`). Local-only bridges (Tutor AI dev proxy and optional local hardware audio bridge) are not active on static hosting.

Based on [privatepublic-de/hydrasynth-editor](https://github.com/privatepublic-de/hydrasynth-editor) and Sean Luke's [Edisyn](https://github.com/eclab/edisyn).
