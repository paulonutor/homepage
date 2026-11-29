---
title: When the shelf tag lies
description: A stockroom caches the answer to an easy question and learns that it has two different questions.
publishedAt: "2026-09-03"
tags: [Architecture, Data, Reliability]
hero: waveform
draft: true
---

A fictional hardware shop shows stock counts on its product pages. The warehouse updates them after every sale. On Saturday the site gets busy and uses a cache to avoid reading the same stock row every time someone views a hammer.

The next customer sees one hammer left. By checkout the hammer has gone. "We should invalidate the cache faster" is a fair suggestion. It misses a distinction that would save the team some work. Does "one left" mean that the last stock count was one, or that this customer can have it?

## Give the product page a different job from checkout

A product page can give an estimate. The shop might show "usually in stock" when that estimate is uncertain, and the copy should say when availability gets confirmed. Checkout makes a stronger promise, so it asks the authoritative inventory store to reserve the item. A conditional update or another transaction-safe allocation can prevent two customers from being promised the same hammer. Removing the cache doesn't close the gap between opening a product page and trying to buy. Stock can change during the walk from one page to the next.

Instead of a count, the shop might display a coarse status and point customers at a store for exact availability. This is a product choice. Someone taking a bus to collect the last hammer needs a stronger assurance than someone browsing. The team might offer an actual reservation for collection. That costs a little warehouse time and takes the hammer out of stock for other customers until the reservation expires. A more accurate cache would offer an estimate at lower cost. Decide which promise matters.

## Start by measuring the slow read

Before adding a cache, measure read time and where it goes. The count could be slow because the server recomputes it from a long inventory history. Keeping a transactional stock summary might help the product page and checkout together. If the query already reads one small row and the real delay comes from picture downloads, a stock cache is unlikely to be the most useful Saturday project.

If repeated reads actually load the database, a short time-to-live on an availability snapshot can be enough. A request within that window can reuse a recently read value. The trade-off is a period when the estimate can be wrong. It gives the team one policy to tune without requiring every writer to notify a separate cache.

A shop could evict the cached entry after a successful sale so the next request goes back to the database. That improves freshness when invalidation arrives promptly. It still has a race. A request can read the old value, another process can commit a sale and evict the cache, and the first request can then put the old value back. A time limit bounds how long that particular stale value sticks around after insertion. A version-aware update can do better, with more shared protocol and testing.

## Decide which stock count you're caching

Include store and SKU in the key if availability differs by location. A cache keyed by SKU alone might show one hammer at every branch when it's sitting at just one of them. Include other variations only if they affect the meaning of the response. Prefer public inventory summaries separated from user-specific reservations, which have different access and freshness rules.

When a popular entry expires, several requests can race to fill it. The shop can let one request refresh it and let the others wait for that result. Serving a slightly stale value while it refreshes can also work if the UI accounts for that age. If the cache fails completely, a read-through fallback can hit the database harder than it can handle. A modest request limit or temporarily showing availability only at checkout may be kinder to the shop than attempting every refresh in parallel.

For this shop I'd measure the existing query, keep the promise at checkout and add a short-lived public estimate only if it saves meaningful work. Test a sale between the read and the cache write so the team sees what the current policy allows. The estimate can be a little late. The reservation needs to get the last hammer right.
