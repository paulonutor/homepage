---
title: Rename the column while the shop is open
description: An innocent database change gets awkward when two versions of the application share a counter.
publishedAt: "2025-09-08"
tags: [Architecture, Data, Reliability]
hero: waveform
draft: true
---

A fictional repair shop keeps its pickup details in a PostgreSQL column called `pickup_spot`. It wants to replace the old field with a more explicit `pickup_note`. A new note can contain things like "leave it at the front counter," so in this example the team agrees to copy the old text as a starting value and allow richer notes once the change is complete.

The first deployment plan says to rename the column and deploy the new binaries. The team deploys gradually, so for a little while old and new processes will run together. Which name should the database answer to in that little while?

## Make space for both versions

If you already use expand and contract migrations, feel free to skip to the backfill.

An additive change gives the database a place for both versions. First add the new column and leave it nullable. An old worker that only knows the old column still works, assuming its queries don't depend on the positional shape of `SELECT *`. Inventory all writers including imports, repair scripts and queued workers. A forgotten writer can keep the old value current while the new one quietly gets stale.

```sql
BEGIN;
SET LOCAL lock_timeout = '2s';
ALTER TABLE repairs ADD COLUMN pickup_note text;
COMMIT;
```

The timeout is an example for this shop, chosen to keep the migration from waiting indefinitely behind other traffic. Adding a nullable column without a default avoids rewriting all the rows for this change. It still needs a table lock. A long-running transaction can delay it and a waiting schema change can cause a queue behind it. Test with representative traffic and make sure the deploy process handles a failed migration by stopping or retrying safely. [PostgreSQL ALTER TABLE](https://www.postgresql.org/docs/17/sql-altertable.html)

## Keep the old value authoritative through rollout

Deploy an app version that writes both columns in the same transaction while still reading the old one. Wait for all write paths to run that version before relying on the new value. While the old and new binaries coexist, the old ones can still update only the old column, making a previously copied new value wrong. That's fine while reads use the old field and the team treats copied values as provisional.

The team could use a database trigger during the switch, especially if there are several writers it can't move together. That keeps copying inside the database but adds behavior that won't be obvious at each call site. A trigger can be a good fit if the team already knows how to roll out and troubleshoot them. With a handful of known writers, application writes and a clear deployment sequence may be easier for this team to follow.

## Backfill in batches you can stop

After the old writers have drained, copy the authoritative value across. Small transactions let the team pause the backfill if query latency or replica lag rises. Choose batches using a stable key and give the job a way to resume. A repeat run should correct mismatches without requiring anybody to remember how far the last one got.

Use current values in the database when updating. A script that reads rows into memory and writes them back later can overwrite a newer edit. While both columns still represent the same value, the backfill can update the new one from the old one in the same SQL statement. The ordinary writer updates both together, so either update order can preserve agreement. Check for differences before switching reads.

That leaves one more question. Does every repair need a note? If yes, validate that promise with data and constraints. If "no note" is an ordinary case, a nullable column may be the right model. Filling everything with an empty string merely to get a green migration would leave the product question unanswered.

## Delay changes the old application cannot read

Move reads to the new column while both writes continue, and leave a rollback window. The team can revert to the previous compatible application version without losing the text. Once the new field starts to carry information the old field can't represent, rolling back to an old reader may give customers the wrong instructions. Time that product change with the decision to end compatibility. Drop the old column in a later release after the rollback target and remaining tools no longer reference it.

If the shop could afford a brief outage and stop every writer, a maintenance window and one migration might be simpler. Here the counter works all day and a gradual deploy is already normal. The extra migration steps buy continued service and a chance to inspect real data before changing what users see.

Rehearse the change with a worker running the old release, one running the new release and a repair edited halfway through the backfill. A test that starts with an empty database will give the prettiest possible answer to the least interesting question.
