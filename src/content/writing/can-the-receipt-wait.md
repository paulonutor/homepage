---
title: Can the receipt wait?
description: A bakery tries to work out which steps belong in the customer's request and which can happen after it.
publishedAt: "2025-02-27"
tags: [Architecture, APIs, Reliability]
hero: waveform
draft: true
---

Picture a bakery taking online reservations for Saturday bread. At checkout, it checks the remaining loaves, reserves one and sends a receipt. The bakers also want a tally by bread type. The application makes those calls in a row. On a good day, everybody gets what they need before the page changes.

On a less good day, the tally service is offline. The customer has already reserved a loaf, but the page looks as if the reservation failed. If they try again, the bakery has a new problem. It could make the tally service more reliable. It could also ask why the customer was waiting for the tally in the first place.

## Put the customer's question first

The person at checkout needs to know whether the bakery has set aside a loaf. That makes the inventory result part of the request. If the inventory and reservation already live in one database, one transaction can decide and save the result. If inventory belongs to another service, a bounded call might be appropriate. The API still needs a response for uncertain outcomes. It can say the reservation is pending while reconciling if the inventory service times out after accepting it.

A tally can be a little late. So can a receipt if the confirmation page already gives the reservation ID and pickup time. Thinking about those requirements separately lets the team decide which failure should keep the customer waiting.

## Compare direct calls and events

If you're familiar with events, feel free to skip ahead to how the bakery recovers.

With request and response, one caller asks for something and expects an answer. A direct inventory request works well because the caller owns the next step and needs to know the outcome. It makes the dependency easy to see in code. It can also make checkout wait when an upstream service slows down.

An event reports something that has already happened. A reservation service could publish `reservation.confirmed` after committing it. The tally service and receipt sender can each react at their own pace. This suits a case where checkout shouldn't have to know all the people interested in the result. It also means the customer may see "confirmed" before the email arrives. Workers need durable delivery and recovery, and consumers need to cope with repeats.

| Question                    | Direct request                               | Event                                            |
| --------------------------- | -------------------------------------------- | ------------------------------------------------ |
| What does the caller need?  | A result before deciding what to do next     | A durable fact available to interested consumers |
| Who knows the next step?    | The caller names the recipient and operation | Each consumer decides how it responds            |
| What does a failure affect? | The waiting request may fail or time out     | The downstream view or action may fall behind    |

A direct background call is also possible. Write a receipt job alongside the reservation, run it later, and let its worker call the mail provider. With one obvious recipient and no broker in the bakery's infrastructure, that can be a smaller change than adding a shared event stream. If the bakery later has independent consumers for tallies, receipts and inventory planning, an event may give the team a cleaner place to add them.

## Follow a reservation when things go missing

Suppose the bakery chooses to publish the event. A database commit and a broker publish are separate operations. Keep a record of the message in the same transaction as the reservation so an outage doesn't lose it. Bring the reservation ID with the event and persist the consumer's progress. Then the person answering a customer can check whether the bread was reserved and whether the email was sent. They can see two stages of one story.

What happens when the tally catches up from earlier messages? If the same event arrives twice, adding one to a counter twice produces a very unhelpful Saturday. The tally can count unique reservation records or remember which event IDs it processed in the same transaction as updating the total. If cancellations also change the tally, decide how to handle an update that arrives out of order. The baker may be perfectly happy with a fresh snapshot while the service learns to replay a full history safely.

For this bakery I'd keep the confirmation in the checkout request and send the receipt from a durable job. The tally can query the source data until its traffic or independence justifies a separate consumer. The part worth bringing to the design discussion is the order in which the customer sees things. A confirmation page with a pickup time can answer the customer's question while the rest of the system catches up.
