---
title: "SO-ARM101: experiment notes"
date: 2026-12-28
# Internal notes for future work. Drafts are not built by `hugo` or scripts/deploy.sh.
draft: true
summary: "Plans for hands-on experiments with an SO-ARM101 arm. Each part links the paper post that it comes from."
toc: true
---

These notes collect the lessons from the paper posts that I want to try on an SO-ARM101.
The SO-ARM101 is a low-cost open-source robot arm.
Each section links the post that it comes from.

## Dataset design

Source: [Open X-Embodiment: one dataset for many robots]({{< relref "/posts/open-x-embodiment" >}}).

My setup is different from OXE: I have one robot, one lab and a small amount of data.
For this reason, I do not need the standardization of OXE.
OXE removes information to put many robots in one format.
With one embodiment, I can keep all the information.

I will copy these points from OXE:

- **A standard format.** I will use the LeRobot dataset format, because LeRobot supports the SO-ARM101 and other people can use the data.
- **A language instruction for each episode.** It costs almost nothing when I record the data, and later I can use it with language-conditioned policies.
- **Diversity.** I will change the object positions, the objects, the background and the light between episodes.

I will do these things differently from OXE:

- **Keep the proprioception.** I will record the joint positions together with the images.
- **Keep all the cameras.** I will record a wrist camera and a fixed camera, together with the calibration of each camera.
- **Keep the native control rate.** I will not resample the data to a common rate.
- **Record recoveries.** Most demonstrations show a correct execution. I also want some episodes where the robot recovers after an error.

## Experiment: a pre-trained policy against a policy from scratch

Source: [Open X-Embodiment: one dataset for many robots]({{< relref "/posts/open-x-embodiment" >}}), Result 1.

This experiment is a small version of Result 1 of the paper.
The experiment has two policies for one task.
The first policy learns only from my demonstrations.
The second policy starts from a model that learned from community data for similar arms, and then I fine-tune it on my demonstrations.
I will compare the success rates for different numbers of demonstrations.

If the result agrees with the paper, the pre-trained policy is better when I have only a few demonstrations.
When I have more demonstrations, the difference decreases.
