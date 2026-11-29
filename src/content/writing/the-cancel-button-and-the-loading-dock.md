---
title: The cancel button and the loading dock
description: Two perfectly sensible requests arrive at the same time. Which one gets to decide where the parcel goes?
publishedAt: "2025-02-06"
updatedAt: "2025-04-17"
tags: [Architecture, Reliability, Data]
hero: waveform
draft: true
---

Imagine a small shop that sells lamps. One customer realizes she's ordered the tall floor lamp when she meant to buy the desk lamp. She opens her order and presses Cancel. In the warehouse, a worker has just scanned the tall lamp onto a pallet waiting at the loading dock.

Both screens say it worked. The customer can see her refund. The warehouse can see a parcel ready to leave. Somewhere between the two screens there's a perfectly good lamp that now belongs to nobody.

It helps to resist the urge to start with a database lock. The shop needs a rule about what a cancel button promises. Even the nicest lock can't tell the worker whether to pull a box off a pallet.

## Find the point where the promise changes

In this fictional warehouse, workers can remove a lamp from a pallet until the carrier accepts the shipment. That sounds like a sensible point to stop offering a cancellation. The catch is that the carrier sends its acceptance later, in a file. If the web shop looks at that file to decide whether to allow a cancellation, it can approve one while the truck is already gone.

So the shop makes the boundary a warehouse action it can observe. Before handing anything to the carrier, the warehouse claims the order for dispatch. Up to that point, the site can promise a cancellation. Afterward it can offer a return or have support check whether the parcel can still be intercepted. A dispatch claim can precede the carrier scan by a few minutes. That's a real loss of flexibility for the customer and the shop should weigh it against the cost of cancelling an order it can no longer stop.

There are other choices. A shop with real-time carrier integration might confirm the handoff at the dock. If its new warehouse can reliably pull a parcel right up until the truck leaves, the original rule might turn away cancellations that would have been easy to honor. Here the team controls its dispatch screen and gets a late carrier file. The rule fits that set of tools.

## See why both screens can say yes

If you already know what a lost update looks like, feel free to skip to the conditional write.

A natural first implementation reads the order, checks that it's ready and then updates it. Test cancel on its own and it passes. Test dispatch on its own and it passes. Run both and something more interesting happens.

<figure>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 184" width="100%" role="img" aria-labelledby="lamp-race-title" aria-describedby="lamp-race-desc" fill="currentColor" font-size="14">
<title id="lamp-race-title">Cancel and dispatch both read the same state</title>
<desc id="lamp-race-desc">Cancel reads ready, then dispatch reads ready. Cancel records cancelled and dispatch then records dispatching. Both requests made their decisions using the original state.</desc>
<path d="M22 52v115m126-115v115" stroke="currentColor" opacity=".5" fill="none"/>
<text x="14" y="32">Cancel request</text>
<text x="140" y="32">Dispatch request</text>
<circle cx="22" cy="66" r="4"/><text x="32" y="71">Read ready</text>
<circle cx="148" cy="92" r="4"/><text x="158" y="97">Read ready</text>
<circle cx="22" cy="120" r="4"/><text x="32" y="125">Write cancelled</text>
<circle cx="148" cy="148" r="4"/><text x="158" y="153">Write dispatching</text>
</svg>
<figcaption>Time runs downward. Each request makes a reasonable decision about an order that may have changed by the time it writes.</figcaption>
</figure>

The dangerous gap sits between the decision and the write. Even if the last writer happens to leave the desired state behind, both callers may already have moved on to their next action. A prettier final status won't un-refund the customer.

This is also why checking again in frontend code doesn't solve the problem. The server can change the order between the second check and the write. Besides, the warehouse scanner may run a completely different client. The rule needs to live somewhere both callers share.

## Make the state change conditional

For the lamp shop, the order row is already the shared source of truth. Put the condition on the update and let the database decide whether the caller won the transition.

```sql
UPDATE orders
SET status = 'cancelled'
WHERE id = $1 AND status = 'ready'
RETURNING id;
```

The dispatch path uses the same predicate and sets the state to `dispatching`. PostgreSQL's default Read Committed isolation makes an updater wait for a concurrent updater of the same row and recheck the predicate against the committed version. After commit, a returned row means this request made the transition. No row means the caller needs to inspect the outcome. Did someone already cancel it? Is the shipment in progress? Is this employee even allowed to see the order? Authorization belongs in the request path before the transition, and a response should respect that boundary too. [PostgreSQL transaction isolation](https://www.postgresql.org/docs/17/transaction-iso.html#XACT-READ-COMMITTED)

An application can also lock the row in a transaction, read it and decide what to write. That makes sense when the rule needs several values or when the transaction has to update a related row consistently. It takes care to keep the transaction short, and access to multiple rows needs a consistent locking order. For a single state change, the conditional update is easy to read and leaves less opportunity to accidentally do something slow while holding a lock.

A version column is another option. Clients carry the version they saw and writes only succeed at that version. This is useful when overwriting a change to any part of a record would surprise the caller. Here the cancellation rule cares about fulfilment status. Refusing a cancellation because a worker corrected the capitalization in the delivery note would be a peculiar interpretation of customer service.

## Decide who can act after a timeout

Suppose the cancellation wins, commits and then the response disappears. The customer's browser tries again. The condition now fails because the order is already cancelled. That should take the customer to the cancelled state, with the status of the refund. It should never refund a second time.

Dispatch needs a little more care. Suppose that request times out too. A different scanner sees `dispatching`. Does that mean the first scanner handed it to the carrier? Or that the first request lost its response and the lamp is still sitting there? The state alone gives the second scanner permission to investigate. The original dispatch claim needs a stable ID and an assigned worker or station. A repeated request for the same claim can recover the original receipt. A different claim should enter a handover or recovery flow with a clear check of the parcel's physical whereabouts.

A reservation timeout can help flag forgotten claims, but automatically reopening the cancellation window would be risky. A carrier can pick up the parcel without the warehouse screen seeing the final scan. Releasing that claim needs evidence from the dock or the carrier. If the team has to make a manual check here, the screen should tell them what to check.

## Keep the refund and the database in agreement

The temptation is to put the refund call in the same block of code as the order update. Take a moment to work through the failures. If the shop calls the payment provider before committing and the database rolls back, the customer may keep the order and the refund. If it commits first and then the process dies, the customer may never get the refund. Keeping a SQL transaction open across the call still leaves the provider outside the transaction, and a slow provider would make warehouse work wait on the database lock.

The shop can record its intent to refund in the same transaction as the cancellation. A worker picks up that durable instruction and uses a stable ID with the provider's idempotency mechanism, where one is available. If the provider has a limited idempotency window, the team needs a way to reconcile an uncertain payment before issuing another refund outside that window. The order page can say `Cancelled. Refund pending.` while the worker is doing its job. That status is worth making visible to support too. A person who sees a refund pending can ask when it will settle before reaching for a manual refund button.

Dispatch has a similar hole. Recording a dispatch claim is a commitment by the shop. Confirming the parcel left is a later observation. Keeping these separate means the team can find an order stuck between the two without telling a customer that the parcel has already arrived at the carrier.

## Rehearse both ways the race can end

A unit test of the state rules is a good place to document which transitions make sense. For the race itself, use the real database. Give the two requests separate connections and arrange for both to start with a ready order. Have one transaction hold the row while the other attempts the update, then commit the first. Run it with cancellation winning and then with dispatch winning. Verify the durable refund or dispatch record as well as the final order status. Otherwise a test can pass while both actors still do their follow-up work.

What if the first transaction rolls back? The waiting request should be able to take the transition. What if the winning request commits and loses its response? Repeat it and check the receipt or pending state. What if the scanner is offline? The warehouse may need a queue for observations that have already happened, but a queued request to claim a parcel doesn't give anyone permission to ship it. Make the offline behavior part of the warehouse procedure.

## Say what the losing request can do next

In the dispatch-wins case, the customer needs a response that explains why the button couldn't do what it offered a moment ago. The button can become a link to the return or support flow. In the cancel-wins case, the scanner should show an instruction the warehouse can act on, such as "Take this parcel off the dispatch pallet." If the worker has already printed a carrier label, the warehouse should know whether to discard or void it. A conflict response tells the client what happened. Giving the next person an action completes the job.

> The parcel is still on the pallet. Please take it to the returns bench.

That's the sort of instruction worth testing with a warehouse worker. A generic "order changed" response leaves the operation physically halfway done.

The best test question might come from the person at the door. Give them two screens that disagree and ask what they would do with the box. Their answer will tell you where you still need an explicit status or a way to recover. If the state machine reads beautifully on a slide but the worker needs to call engineering to figure out whether the lamp can leave, there's another useful change to make.
