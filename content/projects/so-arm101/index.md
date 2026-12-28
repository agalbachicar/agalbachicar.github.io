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

## Policy design: action sequences and position control

Source: [Diffusion Policy: when one action is not enough]({{< relref "/posts/diffusion-policy" >}}).

- **Use position actions.** The SO-ARM101 servos take joint position targets, and the paper shows that Diffusion Policy works better with position control than with velocity control.
- **Keep the pauses.** I will not remove idle actions from the demonstrations when the task needs them. Action sequences make the policy robust to these pauses.
- **Start with the CNN version.** The paper recommends it as the first attempt. I will try the transformer version only if the CNN version fails on a task with fast motions.
- **Train the vision encoder end-to-end, or fine-tune it.** A frozen pre-trained encoder gives bad results in the paper.
- **Measure the latency.** I will measure the inference time on my GPU with 10 DDIM steps, and compare it with the 0.1 s of the paper on an RTX 3080.
- **Start with the values of the paper.** The paper runs the policies at 10 Hz with images of 320 × 240 pixels, and an action horizon of 8 steps is the best for most tasks.

## Experiment: Diffusion Policy against ACT on multimodal demonstrations

Source: [Diffusion Policy: when one action is not enough]({{< relref "/posts/diffusion-policy" >}}), section "Diffusion Policy or ACT?".

LeRobot has implementations of both ACT and Diffusion Policy, thus I can train both on the same dataset.
The task has two correct strategies, for example a path around an obstacle on the left side or on the right side.
I will record two datasets:

1. A consistent dataset: all demonstrations use the left path.
2. A multimodal dataset: half of the demonstrations use the left path, and half use the right path.

For each dataset and each policy, I will measure the success rate, the inference time and the smoothness of the motion.
I also want to see if a policy oscillates between the two paths.
I expect that ACT and Diffusion Policy are almost equal on the consistent dataset.
On the multimodal dataset, I expect that Diffusion Policy is better.

## Teleoperation and ACT settings

Source: [ACT and ALOHA: precise skills from low-cost hardware]({{< relref "/posts/act-aloha" >}}).

The SO-ARM101 kit also uses a leader arm and a follower arm with joint-space mapping, as ALOHA does.
Thus, many lessons of the paper apply directly:

- **Record the leader positions as actions.** The difference between the leader target and the follower position contains the force that I apply. ACT uses the leader positions, not the follower positions.
- **Use absolute joint targets.** The paper reports worse results with delta joint positions.
- **Use a high control rate.** In the user study of the paper, teleoperation at 5 Hz took 62% more time than at 50 Hz. I will check the rate that my setup can keep with the cameras.
- **Add a wrist camera.** ALOHA has a camera on each wrist, and fine tasks need the close view.
- **Keep the CVAE.** Without it, the success rate with human data decreased from 35.3% to 2% in the paper.
- **Start with the values of the paper:** chunk size 100 at 50 Hz (2 s), β = 10, and L1 loss. I will check the defaults of the LeRobot implementation against these values.

## Experiment: chunk size and temporal ensembling

Source: [ACT and ALOHA: precise skills from low-cost hardware]({{< relref "/posts/act-aloha" >}}), sections "Action chunking" and "Temporal ensembling".

I want to repeat the chunk size ablation of the paper on one SO-ARM101 task:

1. Train ACT with $k = 1, 10, 50, 100$ and $200$, without temporal ensembling.
2. Train the best $k$ again with temporal ensembling and different values of $m$.
3. During the tests, move the object after the start of the motion, to measure how fast the robot reacts.

I expect that the success rate increases with $k$ up to an optimum.
I also expect that temporal ensembling gives smoother motion, but slower reactions when $m$ is large.
