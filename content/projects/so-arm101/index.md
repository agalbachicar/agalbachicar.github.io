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

## Pre-trained generalist policies

Source: [Octo: an open generalist policy that you can fine-tune]({{< relref "/posts/octo" >}}).

- **A new action head for joint positions.** Octo pre-trains on delta end-effector actions, but the paper fine-tunes it to joint position control (Berkeley Pick-Up, 60%, and ALOHA, 80%). The SO-ARM101 uses joint positions, thus I need a new action head.
- **Approximately 100 demonstrations.** The paper uses this number for all fine-tuning tasks, with 50k steps. It is a good first target for my datasets.
- **Compute.** Fine-tuning Octo-Base takes approximately 5 hours on one A5000 with 24 GB. I must check if it fits in the memory of my GPU, or use Octo-Small (27M).
- **Code.** Octo uses JAX. I must check if LeRobot supports it, or if I need the Octo repository and a conversion of my dataset.
- **Wrist camera.** Octo did not use wrist cameras well. I will test the fine-tuning with and without the wrist camera.
- **Proprioception.** The paper reports that proprioceptive inputs made the pre-trained policies worse. I will test the fine-tuning with and without the joint positions as input.
- **Goal images.** Octo works better with goal images than with language. For a fixed task, a goal image is easy to record.

## Experiment: Octo fine-tuning against a policy from scratch

Source: [Octo: an open generalist policy that you can fine-tune]({{< relref "/posts/octo" >}}), section "Fine-tuning to new setups".

This experiment is the Octo version of the "pre-trained policy against a policy from scratch" experiment above.
The SO-ARM101 is not in the pre-training data, and it uses a new action space, thus it is similar to the Berkeley Pick-Up and Berkeley Coke tasks of the paper.

1. Record approximately 100 demonstrations of one pick-and-place task.
2. Fine-tune Octo-Small with a new joint-position action head.
3. Train ACT and Diffusion Policy from scratch on the same data.
4. Compare the success rates with 25, 50 and 100 demonstrations.

The paper found that large transformers overfit when they train from scratch on 100 demonstrations, and that ResNet encoders are better in that case.
I expect that Octo is better with few demonstrations, and that ACT gets closer when the number of demonstrations increases.

## SmolVLA: the first VLA to test

Source: [SmolVLA: a small VLA for low-cost robots]({{< relref "/posts/smolvla" >}}).

- **The closest pre-training data.** SmolVLA pre-trains on community datasets of the SO-100. The SO-ARM101 has the same kinematics, thus SmolVLA is the best first VLA for my arm.
- **Recording format.** Record my datasets with LeRobot, with a short, action-oriented task instruction. Name the cameras in the order of the paper: top, wrist and side.
- **Dataset size.** The paper uses 50 demonstrations for each task: 10 for each of 5 start positions. This is a good template for my first datasets.
- **Compute.** The model has 450M parameters and the VLM is frozen, thus fine-tuning must fit on my GPU. Measure the inference time on the GPU and on the CPU.
- **Asynchronous inference.** Use it with ACT and Diffusion Policy too, because it works with any policy that predicts chunks. Calculate the minimum threshold from the measured inference time: $g \geq (\mathbb{E}[\ell_S] / \Delta t) / n$.

## Experiment: synchronous against asynchronous inference

Source: [SmolVLA: a small VLA for low-cost robots]({{< relref "/posts/smolvla" >}}), section "Asynchronous inference".

1. Fine-tune SmolVLA on one pick-and-place task with 50 demonstrations.
2. Run 10 trials each with $g = 0$ (synchronous), $g = 0.5$, $g = 0.7$ and $g = 1$.
3. Record the success rate, the time for one task, and the number of cubes in 60 s.
4. Run the policy server on the GPU computer and on a CPU, and compare.

The paper found the same success rate and a 30% faster task with asynchronous inference.
But the Sorting task became worse (70% to 50%), thus I will also test a longer task.

## GR00T: a larger VLA for the same arm

Source: [GR00T N1: a data pyramid for humanoid robots]({{< relref "/posts/gr00t-n1" >}}), section "Can a small lab use it?".

My first idea was that the architecture is too large for my setup. This is not correct: NVIDIA has an [official guide](https://huggingface.co/blog/nvidia/gr00t-n1-5-so101-tuning) for GR00T N1.5 on the SO-101.

What I can use:

- **The model.** The SO-101 is not in the pre-training data of N1.5, thus the guide trains it as a `new_embodiment`. I need two cameras (wrist and front) or one camera.
- **My LeRobot datasets.** GR00T reads the LeRobot format. I must add a `modality.json` file.
- **The synthetic data recipe.** Start with a few demonstrations, make more in simulation, and measure if they help on the real arm.

What I cannot use, or must check:

- **Pre-training.** It used approximately 50,000 H100 GPU hours.
- **GPU memory.** Fine-tuning N1.5 needs approximately 25 GB with the default configuration. For N1.7, NVIDIA recommends 40 GB or more for fine-tuning, and 16 GB or more for inference. I must compare these values with my GPU.
- **Version.** As of 2026-12-29, LeRobot supports only N1.7. N1.5 needs `lerobot==0.5.1`.
- **Humanoid skills.** The skills for two arms and dexterous hands do not transfer directly to one arm with a gripper.

SmolVLA stays my first VLA to test, because it is smaller and its pre-training data comes from the SO-100.

## Experiment: synthetic demonstrations on a small arm

Source: [GR00T N1: a data pyramid for humanoid robots]({{< relref "/posts/gr00t-n1" >}}), sections "Simulation" and "Generated video in post-training".

1. Record 50 real demonstrations of one pick-and-place task.
2. Make more demonstrations in simulation from a few teleoperated ones, with new object positions.
3. Fine-tune the same policy with real data only, and with real and synthetic data in a 1:1 ratio.
4. Compare the success rates with 10, 25 and 50 real demonstrations, with 20 trials or more for each.

The paper found an increase of 4 to 9 points with generated video. With 20 trials, one trial is 5 points, thus I possibly need more trials to see the difference.

I also want to check if fine-tuning removes skills.
I will record demonstrations on one side of the table only, and then test the policy on the other side.
