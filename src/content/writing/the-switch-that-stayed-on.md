---
title: The switch that stayed on
description: A fictional cinema rolls out reserved seats and discovers what a feature flag needs before anyone can delete it.
publishedAt: "2024-12-09"
tags: [Architecture, Operations]
hero: waveform
draft: true
---

Picture a cinema adding reserved seating. The staff would like to try it at one screening before the whole cinema wakes up with seat maps. A feature flag lets them put both paths in the release and choose where to use the new one.

On the trial night, staff notice a problem and flip the flag off. The seat map disappears. The reservations stay right where they are. Which seat is now available to the next person walking up to the counter?

## Decide what the switch actually controls

The flag can govern whether a screening starts taking reserved bookings. Once there's a booking, its seat assignment becomes part of the ticket. Turning off the option shouldn't wipe that information or let the old path sell the seat twice. The cinema can use a permanent per-screening booking mode and use the flag to control whether staff can select the new mode for upcoming screenings.

A simple branch at page render might be enough for a new preview of the seating chart. This change affects what the cinema has promised people, so it needs a rule the ticket desk and the website can both follow. A hard stop on new reservations may help during an incident, but tickets already sold still need a way to get people through the door.

## Give the trial an end date

For one screening, a setting in the application can do the job. A flag service makes more sense if the cinema already uses one or needs targeting, audit history and a fast switch that doesn't depend on deploying. Either way, write down who can flip it, how long it takes to propagate and what happens if the configuration can't be read. Keep someone responsible for removing the flag once the team decides the new mode can stay.

The question to ask at the desk is "can I still scan this ticket after we turn it off?" If the answer takes longer than it takes to scan the ticket, the cinema has another rehearsal to run.
