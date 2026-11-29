---
title: The menu and the order pad
description: A takeaway shop uses two ways of asking for data and learns where each one earns its keep.
publishedAt: "2025-07-10"
tags: [Architecture, APIs, Web]
hero: waveform
draft: true
---

A fictional takeaway has a menu site and a kitchen display. The menu wants name, price, picture and allergens. The kitchen wants the order items and the time they need to be ready. A new app for couriers wants the collection status. Pretty soon someone proposes one endpoint to suit them all. Then someone proposes GraphQL. Lunch is still in an hour.

The real questions are about who owns each view and how often it changes. A menu with a predictable shape is easy to serve as one cacheable resource. A display that changes weekly and needs data from several places might want more control over what it asks for.

## Read a menu as a resource

With a resource-oriented HTTP API, `GET /menu` can return the public menu for a location. Give it clear cache headers and a validator such as an ETag if the team wants inexpensive revalidation. The browser and a caching proxy can reuse the response where policy permits. Stop and think about where the user's identity matters before reusing a response. An order belongs to a customer or an authorized worker and has very different caching requirements.

An endpoint can return a focused representation for a known screen. That might mean a kitchen orders endpoint rather than making the display retrieve every order and then request each line separately. If three screens have stable needs, the few tailored endpoints may be straightforward to operate. If many clients release independently and ask for slightly different combinations, the API team can spend more time adding fields to representations and maintaining another variant for the next client.

## Let clients choose fields when it helps

GraphQL gives clients a typed schema and a way to ask for selected fields. The kitchen could ask for the next orders with just the items and due time. The courier app could ask for the smaller status view from the same schema. Changes to clients don't necessarily require new routes. On the server, a resolver for each order item can accidentally do a separate database query per order. Batching and testing a representative query with many orders are part of making that flexibility work.

GraphQL clients can cache responses or individual objects. A server can work with stable known queries and HTTP caching for suitable public reads. The details are more involved if arbitrary queries arrive in request bodies or if the same query mixes public and user-specific fields. The takeaway team would need to decide which queries to accept, how to limit expensive ones and which field selections should be available to which roles.

| Concern                                 | Resource-oriented HTTP                               | GraphQL                                                  |
| --------------------------------------- | ---------------------------------------------------- | -------------------------------------------------------- |
| Public menu shared across clients       | A named representation fits normal HTTP caching      | A stable public query can be cached with the right setup |
| Client chooses a changing set of fields | Add or evolve a representation and document it       | Select fields from a shared schema                       |
| Diagnosis                               | Inspect the route and response, plus downstream work | Inspect the named operation and resolver costs           |
| Compatibility                           | Maintain a resource contract as clients deploy       | Evolve the schema and track use before removing fields   |

## Keep the business rules in one place

Regardless of query style, the kitchen can't mark an order collected before it's ready. A GraphQL mutation and a resource action could both call the same application method implementing that transition. The transport layer handles the caller, shape and result. The rule has one owner. This also helps when the takeaway adds a screen in the shop that doesn't need access to the same fields as the courier app.

The team should pick useful cache and error behavior for failures too. If allergen information is temporarily unavailable, serving an empty list could imply there are no allergens. A GraphQL response with partial data still needs the menu UI to recognize the error. An HTTP response from a resource composed of several records has the same product problem. Decide how to present it before deciding which error envelope looks tidier.

## Choose for the people maintaining it

The team knows HTTP caching, has one public menu and controls the kitchen screen. I'd start with the resource API. It can learn more about what the courier apps actually need while keeping the menu cheap to serve. If the shops later have several independent apps with rapidly changing views, I'd try GraphQL for that group with named operations, authorization tests and a measurable query budget. It could live alongside the menu endpoint. A takeaway can have a printed menu at the counter even if someone in the kitchen uses a whiteboard.

Ask each client maintainer to show a change that was hard to ship. If the slow part is deciding what "ready" means, switching APIs will leave the team with the same conversation and a different syntax for having it.
