---
title: "The Pragmatic Programmer, part 1: attitude"
date: 2026-12-30T08:00:00Z
draft: false
tags: [software-engineering, books]
summary: "My notes on The Pragmatic Programmer, by Andrew Hunt and David Thomas, with cases from my own work. Part 1: broken windows, slow changes, good enough software and communication."
toc: true
aiAssisted: true
---

Almost a year ago I read *The Pragmatic Programmer: From Journeyman to Master*, by Andrew Hunt and David Thomas (Addison-Wesley, 1999).
I made some slides with the parts that I liked most, and then the slides stayed in a folder.
Two posts put those ideas in a place where I can find them again together with
some experience of my own that proves the point.

The ideas are from the book, **unless** I say that they are mine.
The explanations are in my words, and the examples are my additions.
This is a selection, not a summary: the book has much more, and its authors explain it better. Go and read it.
There is also a [20th Anniversary Edition](https://pragprog.com/titles/tpp20/the-pragmatic-programmer-20th-anniversary-edition/) from 2019, which is the one to buy today.

This first post is about attitude: how to care for a project and how to work with people.
The [second post]({{< relref "/posts/pragmatic-programmer-practice" >}}) is about practice: design, debugging and code generators.

## Attitude

### Repair the first broken window

The book compares a software project to a building.
One broken window that nobody repairs tells people that nobody cares, and then the damage grows quickly.
In code, the broken window is a test that always fails, a compiler warning that everybody ignores or a bad design that nobody corrects.

The opposite is also true, and I like this part more.
When a codebase is clean, nobody wants to be the first person to make it dirty, even with a deadline near.
Quality protects itself, but only while somebody maintains it.

If you cannot repair the window today, make the damage visible and contain it.
Disable the broken test with a link to an issue, for example.
Do not let people get used to a red build.

#### Case: SITL

In a recent large project I have been involved in, a Simulation In The Loop system with system tests was created and maintained for some weeks. Then, after a few days of broken nightlies, we all just dismissed the red light. This is the part where everything went wrong, and I was part of it. We just left a soft failure in the tests not throwing away a full build...

Those were **there** to remind us that **something broke**. But keeping it up was _hard_, until it simply became _impossible_ to maintain.


It took days (not just working hours - that would have been weeks) to restore them and bring them back to life. A lesson for the future, repair the broken window.

By the way, where I come from, this story is also told with two cars, see the reference [here](https://en.wikipedia.org/wiki/Broken_windows_theory).

### Look up from your own task

The second story is the frog that does not notice that its water becomes hotter.
The authors make a useful distinction between the two stories.
With broken windows, people see the problem and stop caring.
With the frog, nobody sees the problem, because each change is _small_.

Projects have many slow changes of this type: the build takes a few seconds more each week, or the scope grows by one small request at a time.
A person who looks only at their own task does not see them.
A number on a chart, for example the build time, makes a slow change visible.

A note on the facts: both stories are better as metaphors than as science.
The authors say that they did not try the frog experiment, and [real frogs usually leave the water](https://en.wikipedia.org/wiki/Boiling_frog).
The effect of disorder on crime is also [disputed](https://news.northeastern.edu/2019/05/15/northeastern-university-researchers-find-little-evidence-for-broken-windows-theory-say-neighborhood-disorder-doesnt-cause-crime/).
The advice for software does not depend on either of them.

### Agree on what "good enough" means

"Good enough" does not mean bad work.
It means that quality is a requirement, and that you discuss it with the users as you discuss the features.
How accurate must the robot be? How frequently can it fail? What happens when it fails?

Without this discussion, the engineers select the quality level alone, and they can be wrong in both directions.
Users frequently prefer a good system now to a perfect system much later, and their early feedback makes the final system better.
But there is a limit: the authors do not accept a deadline as a reason to skip basic engineering.

#### Case (well not a case, just a special mention)

Here I have a special mention to NASA: [Technology Readiness Level](https://www.nasa.gov/directorates/somd/space-communications-navigation-program/technology-readiness-levels/). The EU Commission also adopted [its own TRL](https://euraxess.ec.europa.eu/career-development/researchers/manual-scientific-entrepreneurship/major-steps/trl).
When dealing with project plans, using TRLs helped a lot to anchor expectations first on what we are talking about in ballpark mode. Then we put _quantitative metrics_, but first let's align on the expected TRL of a new system. It is especially relevant when dealing with robotic projects where _complexity is just another trait_. 

### Communicate as carefully as you code

A good idea has no effect if nobody understands it.
The advice in the book is simple, and easy to forget:

- Find your message first. If you cannot make an outline, the idea is not ready.
- Think about what your audience needs, knows and has time for.
- Take care of the presentation, because it affects how people receive the idea.
- Listen. If you do not listen to people, they have no reason to listen to you.

#### Reflection

Life itself, period.

## Next

[Part 2]({{< relref "/posts/pragmatic-programmer-practice" >}}) continues with design, debugging and code generators, and ends with the five ideas that I keep.

*The Pragmatic Programmer is the work of Andrew Hunt and David Thomas, and the copyright of the book belongs to its rights holders.
This post is not connected to the authors or the publisher.
If you find an error in my interpretation, it is my error.*
