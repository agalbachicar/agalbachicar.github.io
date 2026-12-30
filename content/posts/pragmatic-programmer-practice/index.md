---
title: "The Pragmatic Programmer, part 2: design and debugging"
date: 2026-12-30T09:00:00Z
draft: false
tags: [software-engineering, books, debugging]
summary: "My notes on The Pragmatic Programmer, by Andrew Hunt and David Thomas, with cases from my own work. Part 2: one source for each fact, tracer bullets, a calm way to debug and code generators."
toc: true
aiAssisted: true
---

This is the second post with my notes on *The Pragmatic Programmer: From Journeyman to Master*, by Andrew Hunt and David Thomas (Addison-Wesley, 1999).
The [first post]({{< relref "/posts/pragmatic-programmer-attitude" >}}) was about attitude.
This one is about practice: design, debugging and code generators.

As before, the ideas are from the book, **unless** I say that they are mine.
The explanations are in my words, and the examples are my additions.

## Design

### Keep each fact in one place

DRY, "don't repeat yourself", is probably the best-known idea of the book.
Many people read it as "do not copy and paste code", but the definition is about knowledge:

> Every piece of knowledge must have a single, unambiguous, authoritative representation within a system.
>
> — Andrew Hunt and David Thomas, *The Pragmatic Programmer* (1999), "The Evils of Duplication"

The important word is *knowledge*.
Think about the length of a robot link.
It can be in the robot description, in the controller configuration, in a test and in a document.
No code is duplicated there, but one fact has four copies, and one day somebody will update only three of them.

The reverse is also useful, and this is my reading: two functions with the same lines are not always duplication.
If they represent different facts that are equal today by chance, one shared function connects things that must change separately.

Duplication also occurs between people, when two teams solve the same problem and do not know it.
The solution there is not a rule.
Make the existing code easier to find and to use than to write again.

#### Case: the rule of three

[Rule of three](https://en.wikipedia.org/wiki/Rule_of_three_(computer_programming)). A reviewer taught me many years ago while working on [maliput](https://github.com/maliput). The rule states that having one duplicate is fine but a third copy is not, thus the refactor.

The wait has a reason: with only two copies, it is hard to know which parts are really common, and a wrong abstraction can cost more than a copy.

In a nutshell, say you have a function that wraps an angle in $[-\pi, \pi]$, you could do it with `std::fmod`, or `std::remainder`, or `std::atan2` and `std::cos` and `std::sin`, and many other ways... You might have strong ideas to use one variant or another, but this is up to a team discussion which one to settle on. You don't want to end up with duplicates of wrapping functions here and there, or worse, duplicates of functions that have different implementations and yield slightly different results in different parts of your system.

At the limit, for example, one variant can return $\pi$ and another one $-\pi$. Both are correct, but together they are a bug.
So I use the two ideas together: the rule of three tells me when to extract the _code_, but the _convention_ is knowledge, and the team must agree on it from the first copy.

That also triggered interesting architectural thinking to put stuff where it should go, rather than all over the place.

#### Case: one interface, many formats

When you have a system running a safe layer and a non-safe layer, typically on a safe PLC and then an IPC, the programs are different and there is a wire protocol to communicate them. However, keeping one in sync with the other is not that simple as the environments typically differ significantly. Every time you need to update 3 registers here, you touch 2 there and only test 1 because of distractions and carry 2 bugs with you.

When you have a small safety chain that is manageable, but you iterate on the components and their shared interfaces, that is not good.

ROS 2 Control offers hardware interfaces to abstract the specifics of each vendor with the controllers themselves. However, you need to configure the interfaces in the hardware controller, in the hardware interface via a URDF / XACRO configuration, and in the controller. Each piece of the puzzle has its own format. Moreover, _certain systems rewire addresses_ after a change thus producing changes all over the integration chain.

We ended up generating tools that generated this file, with a predecessor that found discrepancies between the multiple formats.

Sometimes, standards are there for a reason...

### Keep unrelated things independent

Two components are orthogonal if you can change one and the other does not notice.
A good question for a design is: if this requirement changes, how many modules must change?
The ideal answer is one.

In a robot, a new camera must not cause a change in the motion planner.
If it does, the planner knows too much about the camera.
Independent parts are easier to test and to reuse, and a failure stays in a smaller area.

#### Case: ROS 2

Well, I am not super good at it. I am always improving this part. Loosely coupled systems are not necessarily orthogonal.

Imagine a ROS 2 node that reads a lidar and publishes obstacles. It already has the scan, so somebody adds the check that slows the robot down. Then it gets a diagnostic, and then a parameter for one specific customer. Each step is small, and the graph still looks decoupled. But now, if you change the lidar, you must also test the speed of the robot.

Topics decouple how the nodes _talk_, not what they _know_.

### Expect decisions to change

Each important decision removes options: a database, a middleware, a vendor, a cloud provider.
Some of these decisions will be wrong, or will become wrong later.
The book recommends that you do not treat them as permanent.
Put the external product behind an interface of your own, and keep flexibility in the architecture and in the deployment, not only in the code.

This has a cost, so I would not do it for everything.
I would do it where a change is probable, or where a change would be very expensive.

#### Some reflections here

In an ongoing project where I am actively exercising [specification driven development](https://en.wikipedia.org/wiki/Spec-driven_development) it helped to track changes to decisions, and the implications. I have put a robust testing harness with proper traceability such that each specification and their requirements have at least one test referring to them. It is incredibly nice to see the evolution of them which in the past has been living in the mind of the eldest. Another hint: [EARS](https://en.wikipedia.org/wiki/Easy_Approach_to_Requirements_Syntax).

On the other hand, many times we don't change because it has a cost of everything we were doing before. This is called [sunk cost](https://en.wikipedia.org/wiki/Sunk_cost). Note for myself: the era of agentic engineering changed it.

The effort that we already spent was never a good reason to keep a bad decision. The good reason was the price of doing the work again, and that price is now much lower: an agent can rewrite a module in a fraction of the time.
What did not become cheap is to know _what_ the module must do, and to prove that the new one does it. That is why the specifications and the tests matter more than before: with them, the code is the part that you can replace.

### Fire tracer bullets

Tracer ammunition leaves a visible trail, so the shooter can see where the shots go and correct the aim.
Tracer code does the same for a project.
You build a thin path through the full system, from one end to the other, and you look at where it lands.

For a robot, that can be one camera image that goes through perception, planning and control, and moves one joint.
The perception can be trivial.
But the interfaces, the build, the deployment and the logs are real, and the team can start to integrate on the first day.

This is not a prototype, and the difference is important:

| | Tracer code | Prototype |
|---|---|---|
| **Question** | Do the parts work together, and is this the correct target? | Is this specific idea possible? |
| **Scope** | Thin, but through the full system | One part or one risk |
| **Quality** | Production quality, with tests and error checks | As low as the question permits |
| **After that** | You keep it and add functions | You discard it and keep the lesson |

The danger is a prototype that looks finished.
Somebody sees the demo and wants to ship it.
Tell everybody that the code is disposable *before* you write it, not after the demo.

#### Case: playing with fire

It has been the case where we developed a solution that required battle testing, i.e. TRL increasing without extra features.
That led to difficult conversations with our customer because _how do you explain that something that is feature complete_
now requires a significant amount of testing with real data but no new feature is added?

You proved the robot moves, now you need to make it follow a path, now you need to make it operate an hour without errors, then a day, then a week, then a month. The robot still just moves, but it moves following a path, stopping on obstacles, gently recovering from safety faults, surviving lossy networks. That is a matter of communication and the important fact is: it started with either a prototype or tracer bullets.

## Debugging

This is the part of my slides with the most text, and the part that I expect to use most.
The starting point of the book is an attitude: a bug is a problem to solve, not a person to blame.
From there, I keep this sequence.

**1. Start from a clean build.**
Set the compiler warnings to a high level and correct them first.
Do not spend an afternoon on an error that a tool can show you in seconds.

**2. Collect accurate data.**
A bug report that comes through another person loses details.
If necessary, watch the user while they reproduce the bug.

**3. Suspect your own code first.**
The bug can be in the operating system, in the compiler or in a library, but usually it is not.
It is more probable that your code calls the library incorrectly.
And if the system stopped after one change, start with that change, even if it looks unrelated.

**4. Divide the search space.**
If you have no idea where to start, do a binary search.
You can do it on the code, on the input data or on the history.
`git bisect` does the last one for you:

```sh
git bisect start
git bisect bad HEAD
git bisect good v1.4.0        # the last version that worked
git bisect run ./run_test.sh  # exit code 0 = good, 1 = bad
git bisect reset              # go back to where you started
```

**5. Trace what happens over time.**
A debugger shows the state now, and a stack trace shows how the program got to this line.
Neither of them shows what occurred before that, in another thread or in an earlier event.
For concurrent, real-time and event-based systems, simple log messages can be the better tool.
Robots are all three at the same time, and a breakpoint does not stop the physical world.

**6. Prove it, do not assume it.**
The code that "cannot be the problem" is also a suspect.
Test it with the data that caused the failure.

### After the fix

The fix is not the end of the work.
These are the questions that I want to ask each time, adapted from the advice in the book:

- Did I correct the cause, or only a symptom?
- Why did the tests not find this bug? Which test finds it now?
- Did bad data go through many layers before the failure? Which check could stop it earlier?
- Does the same error exist in other places?
- If the search was slow, what would make the next one faster: a better log, a test hook, a small analysis tool?

## Code generators

The last idea in my slides is about tools that write code.
The book compares them to the jig of a woodworker: you make it accurately once, and then each piece comes out the same.
It separates two types:

- A **passive** generator runs once. You then own and edit the result, as with a project template.
- An **active** generator runs each time that the source changes. You never edit the result, because you can always make it again.

The active type is DRY in practice.
ROS message definitions and Protocol Buffers are good examples: one file describes the message, and the tools generate the C++ and the Python code from it.
The two languages cannot disagree, because neither of them is the source.

The [contents list of the 2019 edition](https://pragprog.com/titles/tpp20/the-pragmatic-programmer-20th-anniversary-edition/) does not have a section with this name.
But I think that the distinction is very current.
**Code from an AI assistant is, in the terms of the book, the output of a passive generator: after you accept it, it is your code, and you must understand it and maintain it.**

## What I keep

If I must reduce my slides to five lines, these are the ones:

1. Repair small damage early, or make it visible.
2. Give each fact one home.
3. Connect the full system early, with a thin path.
4. In a bug hunt, suspect your own code first and test each assumption.
5. After each bug, make the next one easier to find.

If these ideas are useful to you, read the book.

*The Pragmatic Programmer is the work of Andrew Hunt and David Thomas, and the copyright of the book belongs to its rights holders.
This post has one short quotation, with its source, and is not connected to the authors or the publisher.
If you find an error in my interpretation, it is my error.*
