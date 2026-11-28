---
title: Record shelf
description: Browse a small record collection.
status: in-progress
order: 10
hero: record
cardHero: record
year: 2026
role: Design and development
stack: [Astro, TypeScript, CSS, Markdown, Playwright]
links:
  - label: Prototype
    url: https://example.org/record-shelf/demo/
  - label: Source
    url: https://example.org/record-shelf/source/
  - label: Sample catalogue
    url: https://example.org/record-shelf/data/
  - label: Design notes
    url: https://example.org/record-shelf/notes/
draft: true
---

Record shelf is a draft case study about browsing a small collection of records. The example catalogue uses fictional titles, and the project links are placeholders.

## A shelf to browse

A handwritten list is enough to remember what is on a shelf. It is less useful when all you remember is the label on the sleeve or that a record came out around 1980. The design starts with a plain list and adds a few ways to narrow it down.

Each result shows the artist, title, release year and format. A record can have a sleeve image, but the title and artist need to carry the same information when the image is absent. Release years stay optional because some records have several pressings and the date is easy to get wrong. An expanded entry can show a short audio preview.

<figure>
  <div class="dot-picture">
    <img class="dot-picture__still" data-theme-img="light" src="/hero/waveform-light-120x40.png" width="120" height="40" alt="Blue, orange and green waveform ribbons.">
    <img class="dot-picture__still" data-theme-img="dark" src="/hero/waveform-dark-120x40.png" width="120" height="40" alt="Blue, orange and green waveform ribbons.">
  </div>
  <figcaption>Waveform artwork for the catalogue's audio preview.</figcaption>
</figure>

## Keep filters in the address

The search and format filters should survive a reload and be easy to share. A query string gives each view an address, so the browser's Back button can return to the filtered list after someone opens a record.

The default view has no query string. Entering a search adds one, and clearing the search removes it again. Both forms of the address take readers to the same list when the search is empty.

<div class="table-scroll" tabindex="0" role="region" aria-label="Catalogue interaction">

| Action                   | Result                                      | Address change                   |
| ------------------------ | ------------------------------------------- | -------------------------------- |
| Open the shelf           | Show the full catalogue                     | Leave the query empty            |
| Choose one format        | Show matching records and update the count  | Add the format to the query      |
| Clear the active filters | Restore the full list and keep search focus | Remove the filter parameters     |
| Follow a record title    | Open the record's details                   | Navigate to the record's address |

</div>

The filters can be read from the current address on load. This example shows the format check.

```ts
const format = new URLSearchParams(location.search).get("format");
const visibleRecords = records.filter(
  (record) => format === null || record.format === format,
);
```

## Check the empty and narrow views

An empty list should explain which filters are in use and offer a clear way back to the full catalogue. Keep the search field in the same place so readers can revise a query without finding the controls again.

On small screens, put the artist and release details below the title. Let long titles wrap and keep the reading order the same across viewport sizes. Check the list with the keyboard as well as a pointer, including the trip back from a record to its previous place in the list.

## What to try next

The next draft needs enough sample records to reveal whether the chosen filters are helpful. Start with several releases that share a title, a few records with unknown dates, and one unusually long title. Those cases will tell us where the list needs more room or better labels.
