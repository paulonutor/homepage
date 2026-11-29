---
title: Who gets to hold the keyboard?
description: A pairing session at a fictional library gets better when the mentor asks where a date came from.
publishedAt: "2026-06-18"
tags: [Teams]
hero: waveform
draft: true
---

A library's website says a book reservation expires on Monday. The librarian's screen says Tuesday. A junior engineer gets the bug and brings it to a pairing session. The senior engineer has a plausible guess about time zones and can already imagine typing the fix.

The wrinkle is that the junior engineer has another guess. The screen might be counting days the library is closed. Either could explain a date changing by a day. If the senior engineer takes over the keyboard immediately, they'll get to test exactly one of those ideas, whichever one they happened to think of first.

## Ask what each screen knows

Start with the facts the pair can inspect. What does each screen get from the service? Does it get an expiry date ready to display, or a timestamp that the browser has to turn into a date? Does the librarian's screen call the same endpoint? One small example can distinguish a difference in the data from a difference in rendering.

Let the person working on the bug pick the first test. They might create a synthetic reservation on a day before a holiday, then examine the data supplied to both pages. If the values differ before the browser sees them, the time zone guess can wait. If the values agree but one display crosses midnight, the next check has somewhere to go. The mentor can ask what evidence would make either guess less likely. I like that question because it's also a polite way to tell my own first guess to sit down for a minute.

## Offer context when it changes the experiment

Sometimes the junior engineer can't pick the next step because they have no way to know the system. The mentor might know that one screen reads a report refreshed overnight or that the date policy changed when the library added Sunday hours. Give them that information. Making someone discover undocumented history through a carefully arranged sequence of hints can turn pairing into a very dull escape room.

If nobody knows the rule, go to the librarian. Ask what the date should mean near closing time, on a holiday and at a branch with different hours. Pick a concrete book and reservation date, then ask for the expected pickup deadline. Both engineers might learn that Tuesday is right for one branch and Monday is right for another. Put a case in a test using the terms the librarian uses. "Holiday closure moves the deadline to the next open day" helps the next reader understand why a date is there.

## Choose when to demonstrate

If the pair has time, let the person with the bug write the small reproduction and explain what they expect it to show. They can ask the mentor to drive for a bit if the next step depends on a tool they've never used. The mentor can demonstrate one inspection and hand control back for the next example. Both get to see where the instruction stopped being obvious.

Give the engineer a chance to summarize the result in their own words. If they can explain why a check distinguishes the two hypotheses, they'll have a useful way to start the next bug without either person around.

During a live incident affecting today's reservations, a senior engineer might need to take the fastest safe route to a correction. Ask the other person to follow the timeline or gather evidence while the fix happens. Then make time to reconstruct the decision afterward. A fast handover is reasonable when people are already driving to the library. Using that mode for every ordinary bug would leave the team relying on the same person for the next one.

The useful thing to carry back to the team is an independent way to check that the two screens agree. It might be a contract test for the expiry date, or a shared date rule if both screens are deriving it themselves. The pairing session should leave the engineer able to explain which evidence ruled out the first guess. There's better material in that explanation than in a diff that merely changes Monday to Tuesday.

At the end I'd ask the engineer to show me a reservation that still makes them uneasy. If they choose one I hadn't thought of, we can both get a little better at deciding what the library is promising.
