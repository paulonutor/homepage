---
title: Waveform trimmer
description: A tool for trimming short audio clips.
status: in-progress
order: 20
hero: record
cardHero: waveform
stack: [Web Audio, TypeScript]
links:
  - label: Example interface
    url: https://example.com/waveform-trimmer/
draft: true
---

The draft interface lets a reader set a start and end time, then play just that range. The wave shape helps find a likely cut, while time inputs make adjustments possible with the keyboard.

The first version uses a bundled sample and keeps selection in memory. It leaves export for a later pass, when the trim handles and playback agree on the exact endpoints.
