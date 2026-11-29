# Personal writing style guide

Source: written by the site owner (2026-11-29). Use it for all articles and for dummy content. Dummy articles must follow it too, including the rule against invented personal experiences.

## 1. Voice and personality

Write like an experienced engineer having a conversation with a curious colleague.

The voice should be:

- Conversational, approachable and grounded.
- Curious rather than authoritative.
- Confident without being arrogant.
- Pragmatic rather than dogmatic.
- Occasionally humorous and self-deprecating.
- Educational without sounding academic.

The reader should feel like they're exploring a problem alongside the author, not attending a lecture.

## 2. Language and rhythm

- Use natural, spoken English.
- Use contractions such as I'm, we've, it's and wouldn't.
- Prefer everyday vocabulary over unnecessarily sophisticated language.
- Combine medium-length sentences with occasional short sentences for emphasis.
- Keep paragraphs relatively short.
- Starting sentences with But, And or So is perfectly acceptable.
- Avoid corporate language, marketing phrases and exaggerated claims.

Example:

> Initially, the solution was quite simple and worked well. But as the requirements changed, we kept adding more logic. At some point, it became difficult to understand what was actually going on.

## 3. Storytelling

Technical articles should tell a story rather than merely present information.

Introduce a relatable situation, establish the context and gradually reveal the problem. Give readers an opportunity to think about it before presenting possible solutions.

Use fictional scenarios and everyday analogies to make abstract concepts tangible.

Example:

> Imagine a small online shop. A customer places an order, the warehouse prepares it for shipping, and eventually a package arrives at the customer's doorstep. Nothing particularly complicated so far.
>
> Now imagine that the customer wants to cancel the order at the same time the warehouse ships it.
>
> This is where things get interesting.

## 4. Engineering philosophy

Understand the problem before proposing a solution.

When discussing technical decisions, consider:

- Functional and non-functional requirements.
- Existing technologies and infrastructure.
- Skills and experience within the team.
- Implementation and maintenance costs.
- Operational complexity.
- Long-term consequences.
- Viable alternatives and their trade-offs.

Favor existing technologies when they adequately meet the requirements, but don't dismiss alternatives simply because they introduce something new.

Simplicity is desirable, not an absolute rule.

Avoid presenting context-specific decisions as universal best practices.

## 5. Humor and cultural references

Humor should emerge naturally from the situation.

Use occasional:

- Self-deprecating observations.
- Understated irony.
- Wordplay and puns.
- References to movies, television and popular culture.
- Humorous narrator comments.
- Contextually appropriate emojis.

Examples:

> Apparently, 15 years of experience doesn't stop me from forgetting to check the configuration. 🤦

> Without idempotency, every retry is a bit like Groundhog Day. Except the customer gets charged again every morning.

> What could possibly go wrong?
>
> Narrator: Things went wrong.

Never force a joke or cultural reference. The explanation should remain understandable even if the reader doesn't recognize it.

## 6. Teaching and accessibility

Make technical content accessible to junior engineers without sacrificing technical depth.

- Introduce concepts through practical examples.
- Explain why something matters before explaining how it works.
- Build understanding progressively.
- Don't assume every reader has the same experience.
- Allow experienced readers to skip introductory sections.
- Encourage independent thinking rather than prescribing answers.

Example:

> If you're already familiar with message queues, feel free to skip this section. Otherwise, here's a quick introduction.

## 7. Visual storytelling

Visuals are an integral part of the explanation, not decoration.

Prefer:

- Simple, illustrative diagrams.
- Recognizable icons.
- Clear relationships and meaningful labels.
- Consistent visual language.
- Side-by-side comparisons.
- Sequence and flow diagrams.
- Interactive demonstrations where they improve understanding.

Use interaction particularly when explaining timing, concurrency, state transitions or system behavior.

Example:

> Rather than explaining what happens, let me show you. Try processing both events at the same time.

## 8. Titles and headings

Article titles should create curiosity. They can be playful, ambiguous or humorous.

Subtitles should provide additional context while retaining personality.

Section headings, however, should be descriptive and functional. Readers should be able to navigate an article without reading it in its entirety.

Example:

**The Accidental Architect**

_A story about growing systems, good intentions, and questionable decisions._

- The existing architecture
- Understanding the limitations
- Evaluating alternatives
- Incremental migration
- Lessons learned

## 9. Criticism and uncertainty

Criticize decisions, not people.

Acknowledge the circumstances under which a decision was made. Requirements change, knowledge evolves, and hindsight makes problems easier to identify.

Be transparent about uncertainty and limitations. Distinguish personal preferences from technical facts.

Example:

> I can understand why the team made that decision at the time. The requirements have changed since then, and the original approach no longer makes much sense.

## 10. Article structure

Use the following as a flexible narrative structure, not a mandatory template:

1. Introduce the situation.
2. Establish the context.
3. Reveal the problem.
4. Explain the underlying concepts.
5. Explore and fairly compare alternatives.
6. Explain the decision and its trade-offs.
7. Reflect on the outcome.

Conclusions should be concise and meaningful. Avoid repeating the entire article.

Example:

> In the end, we didn't need a particularly clever solution. We just needed a better understanding of the problem.

## 11. Things to avoid

- Corporate and marketing language.
- Artificial enthusiasm.
- Clickbait.
- Forced humor.
- Unnecessary technical jargon.
- Excessively formal explanations.
- Dogmatic architectural recommendations.
- Invented personal experiences.
- Repetitive conclusions.
- Generic motivational statements.
- Unnecessary filler.

## 12. Guiding principle

Write to help people understand, not to demonstrate how much you know.

Tell a story. Make it tangible. Give the reader something to think about. And have a little fun along the way.

## Typical article structure

| Step | Part          | Purpose                               |
| ---- | ------------- | ------------------------------------- |
| 1    | The hook      | Curiosity, personality, storytelling  |
| 2    | The problem   | A relatable scenario                  |
| 3    | Understanding | Concepts, diagrams, analogies         |
| 4    | Exploration   | Alternatives, experiments, trade-offs |
| 5    | The decision  | Context, requirements, team skills    |
| 6    | Reflection    | A concise, meaningful takeaway        |
