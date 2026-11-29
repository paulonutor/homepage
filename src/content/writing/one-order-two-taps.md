---
title: One order, two taps
description: A slow checkout teaches a coffee shop why a retry should carry a name.
publishedAt: "2024-12-20"
updatedAt: "2025-02-03"
tags: [Architecture, APIs, Reliability]
hero: waveform
draft: true
---

Imagine ordering a coffee on your phone while you wait for a train. You tap Pay. Nothing comes back. You tap again. You've got a train to catch and the spinner doesn't.

The fictional café has received both requests. Its register has two orders for a flat white and the customer has two charges. It's a tiny Groundhog Day where every repeat comes with another bill.

Disabling the button after the first tap helps against impatient fingers. It doesn't help when the phone reconnects and retries after a lost response. The café needs a way to tell whether the second request belongs to the same checkout.

## Name the attempt before sending it

If you're comfortable with idempotency keys, feel free to skip to what the server records.

An idempotent operation can be repeated without adding another intended effect. Asking for the same order again is easy to make safe. Creating an order ordinarily makes a new one each time. An idempotency key is a way for the client to say "same checkout" when communicating across an unreliable connection.

Have the client make a fresh key when the customer starts the actual submission. Retries use that key with the same order details. If they edit the basket and decide to buy something else, that starts a new attempt with a fresh key. A checkout flow can preserve the pending key through a page reload, or recover it from a server-side checkout session if the user returns later.

A hash of the basket would be tempting. Two customers can order the same coffee, and one customer can actually want two separate coffees. Basket contents describe the order. The key identifies this act of ordering it. Otherwise the developer has to explain why the second coffee of the day is unexpectedly free or impossible to buy.

## Store the result in the database

The server can scope the key to the authenticated buyer and endpoint, then use a unique constraint so two simultaneous requests can't both claim it. Store a fingerprint of the normalized order details. When a request uses the same key with different details, respond with a conflict. Returning yesterday's flat white to a request for today's tea would leave the interface guessing at something the server already knows.

For an order that only needs a local database write, keep the key, order and the result in the same transaction. A repeat request can find the order ID and return the documented result. If the first write rolls back, the same key can be tried again. Decide and document whether "result" means the original response or a link to the current order. The latter stays useful as the order moves through the café.

Here's an example of the client naming the submission. Error handling is outside this small function. The caller is responsible for reusing the key and request details on a retry.

```ts
function submitOrder(key: string, order: { drink: string; quantity: number }) {
  return fetch("/orders", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Idempotency-Key": key,
    },
    body: JSON.stringify(order),
  });
}
```

## Recover the charge when the network goes quiet

Payments involve a second system. The café can save a pending order and a payment attempt together. A worker can call the provider using a stable key for that attempt, then record the result. That way a duplicate order request recovers the existing attempt even if the charge is still pending. If the payment provider can't safely deduplicate a retry, look for a way to query the attempted charge or put it in a queue for reconciliation. "Payment pending" is a fair answer until the café has evidence.

An alternative is to create the checkout at a stable resource URL first and update it until the customer confirms. This can simplify recovery if the site already has long-lived carts, but adds another resource and a lifecycle to a café that just wants a few drinks on an order. A key on the create operation suits that smaller flow. Both approaches still need a policy for when the service can forget an attempt. Match retention to realistic retry and reconciliation windows, and tell clients how long they can expect recovery to work.

I'd test this by stopping the successful response at the last possible moment. Let the database commit, then let the client time out. Send the same request again and check the number of orders and charges. The test can pass even if the train is gone. That one belongs to the timetable.
