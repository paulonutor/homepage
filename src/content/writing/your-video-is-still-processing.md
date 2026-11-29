---
title: Your video is still processing
description: What a fictional video site has to do between accepting a file and letting anyone press Play.
publishedAt: "2026-10-15"
tags: [Architecture, Media, Operations]
hero: waveform
draft: true
---

A community video site is preparing for a fictional kite festival. A volunteer uploads the opening film. The progress bar reaches the end. The volunteer closes the laptop, happy to have finished their bit. The following morning, the page still says "processing."

That single word covers a surprising number of possible events. The file might be waiting in a queue. A worker might be turning it into playable video. The video might be ready, but a publish step failed. The site could say "processing" in all three cases and technically be telling a sort of truth. It isn't giving the volunteer much of a clue about what to do next.

## Give every step a reason to exist

The upload gets a file into storage. The site still needs to know whether it can decode the file and what it contains. For example, its image could be sideways according to the metadata, the audio might be missing or a duration could be impossible to determine until the file is read. A probe reads the container and streams so the pipeline can decide what to try. The team would still handle corrupt or incomplete data when decoding later. Being able to read the label on the box is a good first step. It tells you very little about how carefully it was packed.

The encoding step takes the source and creates renditions suited to the site. A rendition might be a smaller picture that plays over a slower connection. The packaging step prepares segments and a manifest for the player. A manifest describes what the player can request and where to get it. In some systems the encoder does both jobs. Separating the ideas helps when the site's player expects a different package but the encoded video can be reused.

Then something has to commit to publishing those files. A viewer will request the manifest and the media it points to. Give them a manifest with missing segments and the player might fail halfway through, which is a particularly effective way of turning a cheery kite film into a buffering icon.

<figure>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 272" width="100%" role="img" aria-labelledby="kite-pipeline-title" aria-describedby="kite-pipeline-desc" fill="currentColor" font-size="15" text-anchor="middle">
<title id="kite-pipeline-title">The video stages from upload to publication</title>
<desc id="kite-pipeline-desc">The source upload completes first. A probe reads its streams. Workers encode and package renditions. The site verifies the manifest and referenced files before publishing the playback link.</desc>
<g fill="none" stroke="currentColor" stroke-width="1.5">
<rect x="20" y="10" width="240" height="40" rx="8"/>
<rect x="20" y="78" width="240" height="40" rx="8"/>
<rect x="20" y="146" width="240" height="40" rx="8"/>
<rect x="20" y="214" width="240" height="40" rx="8"/>
<path d="M140 51v25m-5-5 5 5 5-5M140 119v25m-5-5 5 5 5-5M140 187v25m-5-5 5 5 5-5"/>
</g>
<text x="140" y="35">Complete upload</text>
<text x="140" y="103">Probe source</text>
<text x="140" y="171">Encode and package</text>
<text x="140" y="239">Verify and publish</text>
</svg>
<figcaption>The site can give an uploader useful information at each boundary, even when it can't give a meaningful percentage.</figcaption>
</figure>

## Work out what the audience actually needs

Before the team settles on adaptive streaming, it could ship a single downloadable or progressively playable video. A short clip with modest quality requirements may only need one version. This approach means fewer encoding jobs, fewer objects in storage and a simple player to support. A longer film that needs to play across devices and patchy connections benefits more from a choice of renditions. Multiple renditions cost processing time and storage, so choose them against actual viewing requirements.

The festival crew expects a mix of home viewers and people watching at the windy field. Its small team can pick a low-bandwidth version and a higher-quality one for film screenings, assume compatible player and codec choices, then test the combination on actual devices. Uploading a much smaller source doesn't suddenly produce a sharper film because the team asked the encoder for a bigger output. Capping the output to the source's useful frame size avoids spending work on an illusion.

Check how captions will arrive too. If captions are separate tracks, their availability may be another condition for publication. If someone has to prepare captions after the upload, the team should agree which videos can wait and how an uploader sees that status. The technical pipeline only knows that the assets it's been told to require are in place. "Ready to publish" is a policy decision the site makes with the people supplying the films.

## Put slow work somewhere it can wait

The original upload could call the encoder and wait for it. For a tiny local preview that's straightforward. For films, it means the caller's request has to stay open while the site reads and transforms a potentially large file. If it times out, the uploader may try again and make an already busy encoder even busier. A background job with an ID lets the site acknowledge the upload while keeping the work visible to users.

A basic job can cover probe, encode and package together. That's a practical first version if a video is small enough to retry cheaply and the team has one kind of worker. Splitting by stage or rendition creates more points where you can retry only what's missing. It also creates more tasks to coordinate. Someone has to decide whether to publish when the small rendition completes but the high-quality one fails. "Wait for both" keeps the playback contract simple but can delay a usable video. Publishing one first gives people something to play and requires a later update to the version they can see. For this festival site, publishing once the required renditions and captions are ready is worth the simpler recovery procedure.

Bound the number of encoding jobs that can run simultaneously. A source that takes a lot of memory can slow down other processes sharing that worker. The site should keep web requests responsive even if an entire festival uploads at once. Separate worker resources help. In a container environment, that might be a distinct worker deployment with its own resource requests and limits. On a small single-machine setup, a worker concurrency cap and separate process limits might be more manageable. Either way, start measuring how long work waits separately from how long encoding takes. A slow queue and a slow encoder lead you to different fixes.

## Publish a version you can name

Suppose two workers try to encode the same film because a lease expired. If they both write the same set of object keys, the result can be a manifest from one attempt and a package from the other. Give each attempt its own storage prefix, verify that its files exist and then publish a pointer to the winning version. That last change can be a conditional write in the database. A worker from an older attempt may finish, but it can't replace the version the site already chose. In an application with re-uploads, include the source revision in the comparison. Otherwise a late attempt for the original video can quietly promote it over the corrected upload.

Successful jobs can leave old objects behind. An operator needs a policy for removing abandoned attempts, and the cleanup process needs to know which prefixes are still active and which versions are served to viewers. A viewer might be using a cached manifest for an older version, so removing its files immediately after a switch can break playback that was already underway. Keeping a short, explicit retention window for older published content gives that cache time to expire. If the content must be taken down sooner, access control and cache invalidation are a separate part of the removal procedure. Storage cleanup alone can't revoke copies already fetched by viewers.

## Check a tiny film all the way through

Before accepting feature-length uploads, the festival team can make a short test clip with motion, a few spoken words and a visible change of scene. Give it a caption track with cue times the testers can recognize. The useful checks go further than whether the encoder reported success.

- Start playback on the slowest connection the festival expects people to use. Check whether the small rendition actually starts and whether switching changes the picture without skipping the words.
- Seek past a scene change, turn captions on and check that the words still line up.
- Replace the source with a corrected edit. Follow the public link and check when the site shows the newer version. Leave a player open on the older version and see what happens when it requests its next segment.

These are different from queue tests. A job can finish with a playable file while the browser refuses the codec or the manifest has URLs that only the encoding worker can reach. A quick end-to-end check with the production-shaped storage and player can catch those boundaries. The team can use an independent video probe to verify the output's streams, but a real playback check still has a job.

The site can keep that clip as a diagnostic example. If a new encoder setting makes it fail on the older tablet at the ticket desk, someone can compare two versions of a ten-second clip before asking the volunteer to upload the entire festival again.

## Make processing explain itself

The page can show uploaded, waiting, encoding, ready or failed. Say what the uploader can do when a failure needs them. "We couldn't read the audio track. Try exporting the video again" gives the volunteer more than "job exited." Some failures belong with the team. A worker crash or a temporary storage error can often be retried, and displaying every attempt to the uploader can confuse them. Give operators the stage, version, elapsed time and error category, with a way to correlate attempts. Avoid dumping the source file into logs just to give an error some company.

A managed transcoding service can take away much of the worker maintenance. In return, the team has to understand its job contract, costs, callbacks and supported outputs. Running the worker itself can be economical when jobs are predictable or there are deployment restrictions. It means owning encoder upgrades, resource limits and recovery. For a site with a handful of volunteers, I'd compare what each choice asks them to do during the festival. A cheaper encode matters less if the only person who can restart it is currently running the kite competition.

The demo I'd ask for is simple. Upload a film, interrupt the worker between creating files and publishing, and refresh the viewer page. The upload should still tell the volunteer where the work is. Nobody should get a manifest for half a film. Once a complete version is ready, the volunteer can go back to worrying about the wind.
