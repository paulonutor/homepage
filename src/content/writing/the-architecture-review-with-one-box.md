---
title: The architecture review with one box
description: A bike library has a growing application and a diagram that looks suspiciously simple. The discussion starts at the returns desk.
publishedAt: "2026-04-14"
tags: [Architecture, Teams, Reliability]
hero: waveform
draft: true
---

Imagine a neighborhood bike library. Its application takes bookings, tracks returns and emails reminders. On the whiteboard this is one box. Inside the box, the code that sends a reminder knows how to recalculate availability, and the code that takes a return knows which template to use for an overdue email. When the mail provider is slow, the volunteer at the returns desk waits with the person who brought back the bike.

A proposal arrives with several smaller boxes, each with a service name. It's a much easier diagram to point at. Before booking another review, ask the volunteer to show what happens when a return takes too long.

## State the behavior the team wants to change

The library needs the return screen to confirm a bike is back before the borrower walks away. It also needs overdue reminders to stop eventually. A delayed reminder might bother a borrower, but holding up the return desk affects everyone in the queue. Write down the two requirements separately and ask what "eventually" means in practice. The people at the desk can probably distinguish a delay until the next batch from the same borrower receiving an email every day.

One useful review artifact is a short timeline of a single return while the mail provider is unreachable. Mark when the bike becomes available again, when the borrower hears that the return worked and when a reminder can still be sent. Do the same for a normal return. A timeline points to the decision the team is making. A generic box called Notifications could otherwise mean a synchronous call, a background worker or the name of the drawer where someone has left the requirements.

## Compare changes at the boundary that matters

The first option keeps one deployable application and puts the return and reminders into separate modules. The return commits to the library's database and removes the pending reminder or changes the state the reminder worker checks. A durable job can handle email independently of the desk request. If the team deploys everything together and the load is modest, that can make failure behavior much better without changing the people who operate it.

The second option extracts notifications as a separate service. It can have independent releases and resources. If several products use it or a different group supports it, that can be worth paying for. The bike library would need to move messages between components, tolerate delayed updates and trace a wrong reminder across processes. It would also need a policy for an email already in flight when the bike is returned. Having a separate deployable won't settle that race for the team.

A third option delays reminders on purpose and queries the current outstanding rentals during one scheduled run. It works if the reminder schedule can be coarse and the dataset is small. There's still a question about duplicates and an in-flight send. The team can avoid getting too clever about calculating overdue times while it learns how often the delay actually matters.

## Make it possible to change your mind

For a team of a few people who already know the app and its database, I'd start with separating the return from the reminder in the same application. Give the reminder worker a small interface for looking up what it needs. Add a test that makes the provider fail and check that a return still succeeds. Then ask the desk to try that flow. If support still regularly needs to pause the app to work on email, or another product starts sharing notifications, the service discussion has something concrete to build on.

Write the decision down in a page the team can find. Include the failed return that prompted it, the alternatives they considered and a condition for looking at it again. For example, if everyone agrees to revisit it when notification releases regularly block desk fixes, define how the team will recognize that happening. A vague promise to "review at scale" tends to survive longer than the person who remembers writing it.

In the next review I'd ask for the simplest demo that can prove the volunteer may hand the borrower a receipt while the email provider is down. If it works with one box, the team can spend the rest of the meeting on what happens to the bike. There are always more interesting things to discuss than the number of rectangles.
