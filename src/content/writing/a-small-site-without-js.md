---
title: A small site without JavaScript
description: A quick way to see which parts of a page depend on the browser running a script.
publishedAt: "2026-10-03"
tags: [Web]
hero: waveform
draft: true
---

Load a page with JavaScript disabled and try its ordinary links. Open an article, use the skip link and return to the index. If navigation depends on a click handler, this takes less than a minute to find.

Next look at the place where a script usually adds something. An animated illustration can leave a still. A theme toggle can leave the operating system preference in charge. A list of dates and titles can usually arrive as HTML.

It is worth keeping this check around even after a page is finished. A later refactor can accidentally move an essential link into the same script that handles a convenience.
