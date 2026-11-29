---
title: The twenty-seventh partner
description: A marketplace adds another supplier and finally asks which parts of an order belong to whom.
publishedAt: "2025-07-28"
tags: [Architecture, APIs, Reliability]
hero: waveform
draft: true
---

Imagine a marketplace where independent shops sell houseplants. One partner wants the order as a JSON request. Another picks up a file on a schedule. A third sends ten separate updates about the same peace lily, including one to say it has received your request for an update.

The original marketplace code handled three partners in one place. That was reasonable. The same developer could name all three and explain how they shipped. Now a fictional twenty-seventh partner arrives. It sells bundles, accepts orders through an API and can confirm each item separately. The team needs to add it without finding out what a change to the order status switch does to twenty-six unrelated integrations.

## Give the marketplace its own vocabulary

Look at the order from a buyer's perspective. They ordered two plants. One is coming tomorrow. The other was unavailable and they're waiting for a refund. If the marketplace has a useful model, it should be able to tell that story without knowing which partner calls its item state `ALLOC_OK`.

That suggests drawing a line around decisions the marketplace owns. It decides what the buyer can see, when to collect or return money and how to combine line-level updates into an order view. Each partner adapter handles the channel, authentication, partner identifiers and message format. The adapter maps a partner observation into terms the marketplace understands, leaving the order workflow to decide what follows.

There's a trap in assuming every difference can be translated into a status. A partner might call an order accepted when its API validates the payload, before checking stock. Another partner might use accepted to mean it reserved every item. Mapping both to the same business event would give the buyer an assurance the first partner couldn't make. In that case, the model needs separate observations for receipt and reservation. When an adapter has no evidence, it can record that and leave the order waiting. The appropriate fallback might even be to keep the feature unavailable for that partner.

<figure>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 234" width="100%" role="img" aria-labelledby="plant-adapter-title" aria-describedby="plant-adapter-desc" fill="currentColor" font-size="15" text-anchor="middle">
<title id="plant-adapter-title">Different channels feed one order workflow</title>
<desc id="plant-adapter-desc">An API callback and a scheduled file go through separate adapters. Both adapters produce item observations for the marketplace order workflow.</desc>
<g fill="none" stroke="currentColor" stroke-width="1.5">
<rect x="8" y="12" width="126" height="62" rx="8"/>
<rect x="146" y="12" width="126" height="62" rx="8"/>
<rect x="38" y="108" width="204" height="38" rx="8"/>
<rect x="38" y="180" width="204" height="38" rx="8"/>
<path d="M71 75v15h69m69-15v15h-69v16m-5-5 5 5 5-5M140 147v31m-5-5 5 5 5-5"/>
</g>
<text x="71" y="37">API callback</text>
<text x="71" y="57">API adapter</text>
<text x="209" y="37">Scheduled file</text>
<text x="209" y="57">File adapter</text>
<text x="140" y="132">Item observations</text>
<text x="140" y="204">Order workflow</text>
</svg>
<figcaption>Two adapters can report the same kind of observation even when the partners deliver it differently.</figcaption>
</figure>

## Translate evidence before acting on it

A partner callback saying "line A reserved" can become a small typed record. The example below assumes the payload has already been validated and the caller has supplied the marketplace's own order and line IDs from a verified mapping. Feel free to skip the code if the names already tell you enough.

```ts
type Reservation = {
  kind: "item-reserved";
  orderId: string;
  lineId: string;
  sourceMessageId: string;
};

function toReservation(
  message: { notificationId: string },
  mapping: { orderId: string; lineId: string },
): Reservation {
  return {
    kind: "item-reserved",
    ...mapping,
    sourceMessageId: message.notificationId,
  };
}
```

That record leaves out the next action on purpose. An item reserved observation could arrive after the buyer cancelled. The workflow sees that conflict and can ask the partner to release stock. If the adapter calls straight into the payment system, it'll need a copy of the order rules, including the exceptions that will change next month.

Use partner identity together with the source message ID for deduplication. Two different suppliers can both send a message numbered 42. And if a partner has no stable notification ID, the marketplace needs to look at what can be repeated safely. A repeated absolute state and a repeated "subtract one item" operation are quite different. Ask the partner for a reliable ordering or identity contract before inferring one from a sample file.

Store an external ID as soon as it becomes known, with the identity of the partner that issued it. A late callback can arrive before the request handler has recorded the response that carried the ID. If the API lets the marketplace pass its own reference, send one and ask the partner to return it in notifications. If a callback still comes in too early, keep it in a recoverable state and retry the mapping. Someone should be able to see the difference between an ordinary race and an ID the partner has never sent before.

## Keep differences visible where they matter

Some differences belong in configuration. A file pickup schedule, partner account identifier or date format can be data. Fixed settings are easy to review when the partner changes them. Other differences need code. Interpreting a file that lists all currently open orders is different from interpreting one that contains only the changes since yesterday. In the snapshot, absence may mean something. In a delta, absence usually means the partner had nothing new to say.

The attractive middle ground is a general configuration language. It starts with a field mapping and takes on an expression for a special date. Later someone adds conditionals, network calls and code that only the original author can debug. A small mapping configuration still earns its keep for predictable differences. For the bundle partner, a short adapter with typed inputs and tests is easier to inspect than a programming language the team would have to maintain on the side.

Capability differences also show up in the user interface. Does the partner support partial cancellation? Can it cancel after accepting stock? A few named capabilities are clearer than a generic flag that means "call the integration if this partner happens to support it." Name capabilities after specific actions the marketplace is willing to offer, and keep the underlying evidence the order workflow needs to decide whether they can happen now. A partner might support cancellation in principle while this particular order is too far along.

## Put a limit on how much a partner can slow down the shop

On the outbound path, the marketplace can record an order submission and send it from a worker. That makes it possible to retry after a partner's API goes away for a while. A partner that needs a file can assemble submissions on its schedule. Either way, the buyer sees an order status that says what the marketplace knows so far. They shouldn't see "confirmed" while the file is sitting on disk waiting for pickup.

The next question is whether every adapter needs its own queue and deployment. The team can keep adapters in one application and use per-partner concurrency limits, with each operation storing its attempt and outcome. That keeps tooling and releases familiar. It takes care to ensure a noisy partner can't consume all available workers. A partner with stricter deployment or isolation needs could get a dedicated worker or deployment later. Turning every integration into a separate service would buy independent releases at the price of separate deploys, alerting and a larger incident map. That's a real option if different teams own partners around the clock. Our fictional marketplace has one small team and a shared order workflow.

Timeouts deserve special treatment. When the marketplace submits an order and gets no response, "retry" might create a second order at the partner. Some partners can deduplicate a marketplace reference. Others let the marketplace query by that reference. For a partner without either feature, stop automated retries when the outcome is uncertain and give support enough information to reconcile the attempt. There's a considerable difference between a message that never left the building and one that might be halfway to a nursery.

## Give an odd order somewhere to wait

Consider one order for a fern and a matching pot. The partner accepted the fern but rejected the pot. If the marketplace promised the pair as a bundle, collecting money for the fern and sending it alone may be the wrong outcome. If the buyer selected them separately, shipping the fern on schedule might be exactly right. The adapter can report each item outcome. Decision-making belongs with the order rules and the information the buyer saw when they checked out.

This is a useful conversation to have with whoever sells the bundle. Try describing the case in two sentences without the partner's status names. What should the buyer see? Who pays return postage if they never wanted the fern on its own? Producers of order events will have a much easier time naming what they publish once the team can answer that.

Sometimes the team can't get the missing evidence from an API. A file might show one plant rejected but omit the reservation state of its matching pot. Save the original decision inputs according to the retention policy, leave the order waiting, and show support what would resolve it. A small exception queue costs money to staff. It's also something the marketplace can count. If half the new partner's bundles land there, that's evidence that the agreement or technical contract needs work before the shop sends more volume.

The adapter's error path should preserve the distinction between a message whose format the team doesn't recognize and a perfectly valid message that leaves the business decision unresolved. The first might need an engineering fix. The second belongs with the team who can call the plant shop.

## Test the bad Tuesday before the good Friday

Start with synthetic examples of each partner's messages. Include a duplicate reservation, a late cancellation response, a bundle with one item rejected and a file whose headers suddenly change. Compare the adapter's output and the order workflow's decision separately. The first test should tell you whether the adapter understood the message. The second should tell you whether the business rule acted sensibly on that evidence.

Write down what happens when a file is missing. If the partner regularly sends empty files to say nothing changed, an absent file is a different signal. An alert on "last successful import" can catch both broken credentials and silent delivery. Keep metadata such as partner ID, source message ID, attempt number and the last known decision. Share enough with support to follow a case without spraying buyer details into logs.

Before switching traffic, try the new adapter on synthetic or appropriately approved samples with outbound side effects disabled. Compare the new observations to what the old integration would produce. Pick the cases that disagreed and decide which behavior the marketplace actually wants. A successful migration sometimes means changing an old behavior after a conscious decision. Blindly matching old output can preserve the very bug the team found while adding the new partner.

The useful review question for partner twenty-seven is "what does its message let us say to the buyer?" Answer that and most of the code has somewhere obvious to go. The peace lily might still be late. At least support can explain where it is.
