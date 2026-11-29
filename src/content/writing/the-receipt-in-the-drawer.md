---
title: The receipt in the drawer
description: A shop loses its order emails, and a database transaction turns out to be only half the story.
publishedAt: "2025-02-19"
tags: [Architecture, Reliability, Data]
hero: waveform
draft: true
---

A fictional stationery shop lets customers order notebooks with their names stamped on the cover. Orders appear on the workshop's screen right away, and an email tells the customer what they picked. If both messages arrive, everybody has something to work with. If the workshop sees the order and the customer sees nothing, the customer may order again.

The checkout handler saves the order and publishes an event. That sounds like two lines. Through the marvelous economy of those two lines, the developer also gets to decide what happens if a process disappears at every possible moment between them.

## Commit the order before there can be an order event

Start with saving the order. If the event goes out first and the database commit fails, a worker can be asked to stamp a name on a notebook for an order that doesn't exist. If the order goes in first, the process can die before publishing and the workshop never hears about it.

The shop might try publishing while the transaction is open. That leaves the same problem in a different spot. The broker can accept the event while the database is unable to commit, and the consumer may see it before the database row is visible. A database rollback can't take back a message another system already accepted.

Imagine running the counter by hand. You sell a notebook, write up the sale and drop a copy of the slip into a drawer. At the end of the shift, someone takes the copies to the workshop. The idea only works if the person ringing up the sale can't finish it without putting the slip in the drawer. The database gives us a way to tie those two steps together.

## Put the order and the event in the same transaction

A transactional outbox is a table of messages the application intends to send. Write the order and the outbox row inside one transaction. When it commits, both are visible to other transactions. If it rolls back, both are gone. A separate process publishes committed rows and records its progress.

<figure>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 248" width="100%" role="img" aria-labelledby="drawer-title" aria-describedby="drawer-desc" fill="currentColor" font-size="15" text-anchor="middle">
<title id="drawer-title">Commit the order with its outbox row</title>
<desc id="drawer-desc">One database transaction writes both the order and its outbox row. After commit, a relay reads the row and publishes the event to the broker.</desc>
<g fill="none" stroke="currentColor" stroke-width="1.5">
<rect x="20" y="12" width="240" height="86" rx="8"/>
<rect x="20" y="130" width="240" height="36" rx="8"/>
<rect x="20" y="198" width="240" height="36" rx="8"/>
<path d="M140 99v28m-5-5 5 5 5-5M140 167v28m-5-5 5 5 5-5"/>
</g>
<text x="140" y="42">Database transaction</text>
<text x="140" y="73">Order + outbox row</text>
<text x="140" y="153">Relay</text>
<text x="140" y="221">Broker</text>
</svg>
<figcaption>A committed order leaves a durable record of the event the relay owes the broker.</figcaption>
</figure>

Here's a sketch of the two writes. Assume the application generates a unique event ID and uses a separate checkout idempotency key to recover the result of an earlier request when a response gets lost.

```sql
BEGIN;

INSERT INTO orders (id, status) VALUES ($1, 'placed');

INSERT INTO outbox (id, kind, aggregate_id, payload)
VALUES ($2, 'order.placed', $1, $3);

COMMIT;
```

The row needs a stable event ID, a type, the order ID and enough content for the consumer to act safely. Save details that belong to the event at write time. If the relay reconstructs the event by re-reading the order tomorrow, a message saying `order.placed` might contain details from an order the customer has since amended. For the workshop that might be appropriate if the event only means "check this order." If the event claims to describe what was placed, it should describe what was placed.

Deciding which facts go into the event also affects who gets to see them. The workshop needs the inscription and the notebook style. The mailing service may only need the order ID and a reference it can use to look up the confirmation. There's little reason to put a complete customer record into a message just because a serializer can do it in one call.

## Publish a batch with room for failure

For this shop, a worker that checks the outbox periodically is an approachable starting point. It can claim a small batch, commit the claim, publish each event and record each confirmation from the broker. Use a claim that expires or a recovery procedure that can release abandoned claims. Give each attempt a token so a stale worker can't mark a newer attempt complete. If two workers overlap because a lease expires while a publish is still in flight, the same event can be sent twice. The consumer still needs to recognize the event ID.

A database lock held while publishing would simplify the claim at the cost of holding a transaction open across network calls. Whether that's tolerable depends on the batch size, the number of writers and the ordinary length of a broker slowdown. If a broker outage starts to tie up database connections needed by checkout, a service that's meant to absorb the outage has just handed it back to the customer.

There are two relevant questions after every publish. Did the broker accept it durably under the guarantees the shop configured? And did the relay manage to record that acceptance? The relay can lose its connection after acceptance and before receiving confirmation. Or it can receive confirmation and lose its database connection before updating the outbox. In both cases it should be allowed to try again. Deleting the row before publishing would remove that protection entirely.

On the receiving end, a consumer that creates a workshop ticket in another database can insert the event ID and the ticket in the same transaction there. Make the event ID unique for that consumer. A repeat delivery finds the earlier insert and acknowledges the message without creating a second ticket. A consumer sending an email through a remote provider can't wrap the send in that transaction. It needs a provider-level idempotency key, a lookup, or a decision about the impact of a duplicate email versus a missed one. The two consumers may reasonably have different policies.

## Decide which ordering is worth paying for

An outbox table with an increasing ID makes messages convenient to read, but it doesn't automatically guarantee the order seen by downstream services. One transaction may allocate an ID then commit late. Two relay workers may publish in a different order. A broker retry can delay the event everyone expected first.

For a confirmation email, the service might check whether the current order is still placed and choose the right message to send. For the workshop, it matters that "change inscription" doesn't get followed by a late "stamp the original inscription" instruction. The workshop could use an order-level revision, ignoring stale updates if its action depends only on the latest state. If it needs every transition, it could require contiguous revisions and handle gaps or use a feed with ordering defined per order. In either case, sequence numbers must come from the same change that commits the order.

Think about what has to happen in order for a particular order. Often there's no reason to hold up a red notebook while a green notebook's message retries. Choosing the order ID as a partition key can help when the publisher and the broker support that ordering, but the application still has to handle old messages that arrive from a replay or a separate repair tool.

## Compare the other ways to get a receipt

| Approach                                    | What the shop owns                                               | When it fits                                                                      |
| ------------------------------------------- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Scan placed orders directly                 | A place to track each downstream action and whether it completed | One consumer can read the database and only needs the latest state                |
| Poll an outbox table                        | A relay, a growing table and duplicate handling                  | A few consumers need durable messages and the team already operates the database  |
| Stream outbox inserts from the database log | Connector health, log retention, offsets and recovery            | Polling is a measured bottleneck or the team already operates change data capture |

Reading order rows directly can be the cheapest design. If there's only a workshop to notify and its screen already reads from the shop database, another message and broker may add nothing. Work that has to happen once, like sending a receipt, still needs a place to record its progress. Building that tracking into the order table can be fine for one action. It gets awkward when every new consumer needs a column and permission to update it.

Streaming committed outbox rows from a database log can remove polling round trips and share a mechanism across applications. It introduces a component whose downtime may affect how much database log history has to be retained. Someone needs to know what happens to messages when the connector hasn't caught up or has to start again. In a shop with one application and no team already running connectors, I'd start with polling and measure where it hurts. That changes if a supported connector already handles the same database and the team can comfortably recover it.

## Leave a trail support can use

A row that says `published` means the relay got a confirmation. A customer asking about a receipt cares about the mail service's outcome. Keep an event ID somewhere support can look up, then follow it through the outbox, broker and consumer's record. An age alert on the oldest unsent row gives the team a chance to notice checkout is outpacing dispatch. An alert on consumer failures catches problems after successful publication. If a message can't be processed, capture the reason and give the team a controlled way to retry it after correction. Blindly retrying the same bad inscription every few seconds makes for a very busy workshop that stamps nothing.

Decide how long to keep rows once they're confirmed, how much history support needs and how long consumers should remember IDs. A replay policy has to agree with that duplicate window. If the team deletes deduplication records after a week and then routinely replays a month's worth of messages, those two perfectly reasonable choices work poorly together.

The smallest useful test involves killing the relay between publishing and recording the confirmation. The workshop should see one ticket, the outbox should eventually move on, and an operator should be able to find the repeat attempt. Try that before congratulating the two-line checkout handler. It's going to be fine. The drawer is where all the interesting work happens.
