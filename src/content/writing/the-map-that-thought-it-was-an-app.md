---
title: The map that thought it was an app
description: A museum keeps the useful parts of an old Backbone map while working out what a component framework would buy.
publishedAt: "2026-02-11"
tags: [Architecture, Web]
hero: waveform
draft: true
---

Imagine a small museum with an online gallery map. A visitor can choose a floor, look for the lift and read what's in each room. The first version used Backbone models and views. A model held the selected floor and a view listened for changes and updated part of the page. Somebody on the team now knows React, somebody else knows Vue and nobody is especially keen to spend another afternoon tracing who listens to what.

A rewrite is tempting. Start with one question. If a visitor closes a room's detail panel, where should focus go? If the answer is still "we'll work that out once the map is in the new framework," the team already has a request it can put in a test.

## Find the state the visitor can see

The existing page can set a floor in three ways. The visitor can press a floor button, follow a link to a room or use the browser's Back button. If each action updates a different view directly, the highlighted floor and the room panel can drift apart. The fix begins by writing down which value is authoritative. For the museum, the selected room or floor belongs in the URL so the visitor can share it. Whether the detail panel is open can be derived from that location.

An older Backbone implementation can do this with a router and a model whose updates get rendered consistently. The team doesn't have to wait for a new framework to stop a view from retaining yesterday's floor. A component approach can express the screen as the output of state and make the data flow easier to see. React and Vue offer different ways to describe that rendering, but either can still produce competing sources of truth if every widget decides to keep its own copy.

## Mark the parts that need interactivity

The room names, floor links and directions can be ordinary HTML. A map illustration and a list of rooms can be used together. The interactive layer can highlight a room and add a preview without making the link depend on JavaScript. It can also restore focus to the triggering control when it dismisses an overlay. Those are behaviors the team can keep across implementation changes.

There are good reasons to build a richer app. If the museum wants live availability, a multi-step tour planner and changes synchronized between panels, a shared component model can keep all those pieces coordinated. A framework also helps when the same team maintains other frontends with the same tooling and knows how to debug it. On the other hand, a map with three floors and the occasional exhibition change may do quite well with stable pages and a little enhancement. Someone still has to keep a framework's build pipeline running, especially between exhibitions.

## Replace one panel where you can compare it

Suppose the team tries a new component for the room panel. It can use the same room data and URLs as the current map. Mount it in a well-defined DOM region that the old view leaves alone. Let the surrounding page own history and pass the selected room in. Compare how the old and new panels behave when you load a room directly, navigate back and use only the keyboard. Check what happens with script off. If both systems listen to every click and write history, the team has created a demonstration of the original problem in two libraries.

A full rewrite can remove the cost of operating two stacks, and it may be justified if the current build won't run in the supported environment. A trial panel gives this museum a way to learn whether the new approach really makes changes easier before it commits the whole map. The temporary cost is the seam between the two systems. Give that seam an owner and a point at which the prototype is accepted or removed.

I'd start by keeping the static directions and moving the page to one source of navigation state. Then I'd try a panel in the framework the people maintaining it already know. I'd also test it on the path visitors use to find the lift. A surprisingly good way to review frontend architecture is to ask whether someone holding a wet umbrella can get what they came for.
