---
title: The server in the cupboard
description: One tool has to run in a warehouse and in the cloud. The application can share a build even when the rooms differ.
publishedAt: "2026-01-22"
tags: [Architecture, Operations, Reliability]
hero: waveform
draft: true
---

A fictional distributor wants the same stock-counting tool in two places. In a warehouse, staff have to keep counting if the internet goes out. At a second site, the team wants to run the tool in the cloud and access it over the internet. Someone suggests using Kubernetes in both places for consistency. Someone else points out that the first site has a server in a cupboard and an engineer who visits on Thursdays.

It's worth separating the software that does the counting from the software that keeps it running. They have different things to agree on.

## Decide what must work when the network is gone

The warehouse needs to accept scans locally and show the people counting what's already been scanned. It can send summaries to headquarters later. That implies a durable local write and a way to catch up when internet access returns. It doesn't necessarily imply active writes to the same inventory records at headquarters while the warehouse is disconnected. Set ownership of those counts first. Connecting a cloud database to a local app over an unreliable link gives the team one database but leaves exactly the users who need the offline path unable to save.

One option is a local service installed with its own database and a sync process for completed counts. Another is a client that stores scans in the browser and synchronizes later. That could suit people counting individually on managed devices, but the warehouse wants several scanners to see each other's progress. A local service gives them a shared record while the building's network is available. If someone cuts power to the building, that's a different failure and the team needs a recovery procedure.

## Give both deployments the same application contract

Package the app as one artifact and give it explicit settings for the database, listen address and whether upstream sync is enabled. Inject secrets through the local service manager or the cloud platform's secret mechanism. Keep storage and backup requirements visible in the deployment checklist. Any background sync that retries should be safe to repeat and should say how long it's been waiting.

The Go service might expose separate endpoints for process health and readiness. The first can answer if the process is alive. The second can say whether it can serve its core traffic. If the warehouse can run with an unreliable upstream, including headquarters in local readiness would take the app out of service at the exact moment it was meant to be useful.

```go
mux := http.NewServeMux()
mux.HandleFunc("GET /live", func(w http.ResponseWriter, r *http.Request) {
    w.WriteHeader(http.StatusNoContent)
})
mux.HandleFunc("GET /ready", app.checkLocalReadiness)
```

This is a sketch of route registration. The application supplies the readiness handler. It should have a short time budget and only check dependencies required to accept local scans. It should report sync status separately, where an operator can see it without turning a sync delay into a restart loop. A failed readiness probe in a Kubernetes service can stop routing traffic to a pod. It makes sense to check what that pod needs to do its immediate job.

## Compare the operations each site can support

If the warehouse already has a supported container runtime and backup procedure, a single service and database can fit there. An ordinary service manager can also run the Go binary and restart it on failure. Either choice leaves the team responsible for the host, spare hardware and checking that a backup can actually be restored. A container image gives the team a repeatable package. It won't produce a spare machine when the cupboard floods.

In the cloud, a managed application service and database could be simpler than a new cluster. If the company already operates Kubernetes with deployment templates and staff on call, putting the app there may be the more ordinary choice. Both can use the same app contract for settings and health. The number of hosts, the failure tolerance and who owns updates matter more than using the same deployment manifest.

```sh
curl --fail --silent --show-error http://127.0.0.1:8080/ready
```

This smoke check only proves that the app's readiness endpoint answered successfully. For the warehouse, unplug the upstream connection, record a synthetic count from two devices and reconnect. Check that both see the right local records and headquarters eventually receives each count once in its own view. For the cloud, test a rolling update with pending counts and a restore of the managed database. Those exercises tell the team more than two identical diagrams with different provider logos.

I'd share the build and configuration contract, then let each site use the deployment its operators can recover. The future engineer in the cupboard has enough to do without learning a second way to switch the lights back on.
