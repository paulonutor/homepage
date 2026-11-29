---
title: The Tab key takes a tour
description: A library's room finder shows how much a keyboard walk can tell you before an accessibility audit.
publishedAt: "2026-06-05"
tags: [Design, Web]
hero: waveform
draft: true
---

Imagine a library's room finder. A visitor opens the details for a study room and closes them again. With a mouse, all seems well. With a keyboard, the close button disappears and the visitor has to tab past the entire building before finding their place again.

Take your hand off the mouse for the first pass. Start at the address bar, press Tab and try to reach a room, inspect its details and return to the list. Watch where focus lands. If you can't see it, try the same path in the other theme. A focus ring that looks fine against white can disappear into a dark panel.

## Match the control to the action

Use a link when there's a destination, and a button when the control changes the current page. A link to the room's own page is an easy option if visitors can use the browser's Back button to get to the list. An inline disclosure can save the trip if the details are short. For a genuinely modal interaction, the team would need to handle initial focus, navigation inside the modal, dismissal and focus on return. The details panel doesn't need that cost unless there's a reason to interrupt the rest of the page.

A keyboard walk should include a long list and a narrow viewport. Check whether sticky navigation covers the focused item. Use labels specific enough that "View details" doesn't sound like ten identical choices. Then try the screen with a screen reader to check how it announces the control and the change. If a room gets a ✅ after you book it, listen for a status like "Room booked." A good keyboard result still leaves questions about names and announcements.

For the fictional library I'd start with room pages and add inline details only if visitors benefit from comparing places. Before celebrating the improvement I'd reopen the last room and close it by keyboard. If focus is on the first floor again, so am I.
