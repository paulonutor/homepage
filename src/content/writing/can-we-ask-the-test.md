---
title: Can we ask the test?
description: A code review at a fictional ticket desk goes more smoothly once both people can see the same failure.
publishedAt: "2025-09-26"
tags: [Teams, Reliability]
hero: waveform
draft: true
---

A theater is adding a button that transfers a ticket. In review, someone comments "this looks unsafe" next to a line that reads the ticket's current owner. The author has tested it and it works. The reviewer has a concurrency problem in mind but has left most of the explanation in their head. Now the author is being asked to debug a sentence.

## Put the second request in the comment

Describe what worries you in terms of behavior. What if the owner submits two transfers at once? Could both requests check the same owner, send successful receipts, and then leave the ticket with whoever updated it last? Now the author has something they can check. They may show that the operation already locks the ticket in a transaction. Or they can add a test that makes both requests reach the database together and verifies which one succeeds.

If the reviewer suggests an implementation, make the requirement clear first. A lock and a conditional write might both solve the problem. The author may know a reason that one is easier to operate in this system. Either approach can have a test that proves what the ticket buyer will see.

## Mark what can wait

A wrong owner is worth blocking the change for. A clearer variable name might be worth a quick suggestion if it takes a second. Label a preference as a preference. If a change is small and follow-up work is obvious, an asynchronous comment is cheap. If both people are reasoning about transactions they can't see, pairing on the reproduction may save more time than the next round of comments.

I'd leave the review with a case both people can name. "Only one recipient gets a successful transfer" will still make sense when the theater next changes its ticket screen. "Looks unsafe" will leave the next reviewer the same puzzle.
