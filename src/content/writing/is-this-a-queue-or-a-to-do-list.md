---
title: Is this a queue or a to-do list?
description: A cinema has some work to hand out and some news to share. One word covers both.
publishedAt: "2025-04-24"
tags: [Architecture, Reliability, Operations]
hero: waveform
draft: true
---

At a fictional neighborhood cinema, someone changes the poster for tonight's film. One worker needs to generate a small version for the schedule. The listings site and the ticket kiosk also need to hear that the poster changed.

"Put it on a queue," someone says. That sounds like an answer. It's also the start of a surprisingly good question. If the kiosk gets there first, should the listings site ever see the message?

## Distinguish a task from an announcement

A job is an instruction to perform some work. "Generate a thumbnail for poster version seven" has an input and a useful outcome. Run one successful copy and the cinema has the thumbnail it needs. Workers can take turns picking up jobs, which is handy if several films appear on the schedule at once.

A message can announce something has happened. "Poster version seven is ready" may interest the kiosk and the listings site. If they compete for the same message, only one hears the news. Give each subscriber its own delivery or a position in a shared stream. Within each subscriber, several workers may still share the work. Who gets to see it depends on where the subscription boundary sits.

Products often support more than one of these patterns. You can use a broker to distribute jobs, or a table to hold messages for several consumers. Pick the delivery behavior before picking a product. The box marked "queue" can safely contain both ideas, provided the cinema knows which one it's opening.

<figure>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 180" width="100%" role="img" aria-labelledby="cinema-queue-title" aria-describedby="cinema-queue-desc" fill="currentColor" font-size="15">
<title id="cinema-queue-title">One worker generates the thumbnail, then two subscribers are notified</title>
<desc id="cinema-queue-desc">A thumbnail job goes to the available worker. When it finishes, the poster-ready event goes separately to the kiosk and the listings site.</desc>
<g stroke="currentColor" stroke-width="1.5" fill="none">
<path d="M140 36v27m-5-5 5 5 5-5M140 102v18H66v22m-5-5 5 5 5-5M140 120h74v22m-5-5 5 5 5-5"/>
</g>
<g text-anchor="middle">
<text x="140" y="28">Thumbnail job</text>
<text x="140" y="91">Worker publishes poster ready</text>
<text x="66" y="166">Kiosk</text>
<text x="214" y="166">Listings site</text>
</g>
</svg>
<figcaption>Workers share the generation work. Each subscriber gets its own chance to act on the result.</figcaption>
</figure>

## Decide what counts as finished

Say a job worker saves the thumbnail and crashes before acknowledging the job. The queue will eventually offer the job again if it's configured to recover unfinished deliveries. If retrying writes to a stable object name for that exact poster version, the result can be safe. If retrying updates whatever poster happens to be current, a late retry may replace the poster for a newer version. Carry the version in the job and compare it before making an output visible.

Events have their own finish line. If the kiosk receives an announcement while it's restarting, it needs to catch up later. That may mean durable subscriptions and acknowledgements. Alternatively, if the kiosk can always ask what poster is current, an announcement can be a hint to refresh and the kiosk can catch up at startup with a direct read. The choice is about what happens if one hint disappears.

For the listings site, the same event can arrive after a newer one. If it records the poster version with its local state, it can ignore an older version. The kiosk might instead refresh the current poster from the cinema every time it hears anything.

An acknowledgement is a promise about one stage. "Worker received the job" and "thumbnail stored and linked" are different promises. Set the acknowledgement point to match the recovery behavior the operator expects. A sensible worker lease or visibility timeout gives a dead worker's job back to the queue, but a slow live worker may still be around. Design work to tolerate that overlap.

## Pick a place for the first queue

The cinema already backs up a database and has one person comfortable with its admin tools. A job table alongside the poster record lets the site commit a poster change and the thumbnail job together. It will need a claim mechanism, a retry limit, an age alert and a way to inspect failed jobs. A purpose-built job runner can supply those things, which may save work if the team has one it can operate.

A broker with durable subscriptions becomes more interesting when several independent systems need the same announcements, or if maintaining and cleaning up a database queue is interfering with normal site work. A broker costs a little expertise and another place to look when the poster is late. If the site and kiosk can both read a small shared endpoint for the current poster, the cinema might not need brokered announcements yet.

Before choosing, try drawing two arrows out of the queue and ask who gets a copy. Then ask what happens if one recipient comes back after the film has started. There's more design information in those answers than in the label on the service.
