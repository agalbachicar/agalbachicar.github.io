---
title: "GR00T N1: a data pyramid for humanoid robots"
date: 2026-12-29
draft: false
tags: [physical-ai, paper-notes, vla, humanoids, synthetic-data]
summary: "My notes on GR00T N1. A vision-language model and a diffusion transformer control a humanoid robot, and the training data is a mixture of robot data, human video, simulation and generated video."
toc: true
aiAssisted: true
paper:
  title: "GR00T N1: An Open Foundation Model for Generalist Humanoid Robots"
  authors: 'NVIDIA: Johan Bjorck, Fernando Castañeda, Nikita Cherniadev, Xingye Da, Runyu Ding, Linxi "Jim" Fan, Yu Fang, Dieter Fox, Fengyuan Hu, Spencer Huang, Joel Jang, Zhenyu Jiang, Jan Kautz, Kaushil Kundalia, Lawrence Lao, Zhiqi Li, Zongyu Lin, Kevin Lin, Guilin Liu, Edith Llontop, Loic Magne, Ajay Mandlekar, Avnish Narayan, Soroush Nasiriany, Scott Reed, You Liang Tan, Guanzhi Wang, Zu Wang, Jing Wang, Qi Wang, Jiannan Xiang, Yuqi Xie, Yinzhen Xu, Zhenjia Xu, Seonghyeon Ye, Zhiding Yu, Ao Zhang, Hao Zhang, Yizhou Zhao, Ruijie Zheng, Yuke Zhu'
  year: 2025
  url: "https://arxiv.org/abs/2503.14734"
  links:
    - name: "Code"
      url: "https://github.com/NVIDIA/Isaac-GR00T"
    - name: "Model"
      url: "https://huggingface.co/nvidia/GR00T-N1-2B"
  license: "CC BY 4.0"
  bibtex: "cite.bib"
---

This is the sixth post in my notes on Physical AI papers.
[SmolVLA]({{< relref "/posts/smolvla" >}}) showed a small vision-language-action model (VLA) for low-cost arms.
GR00T N1 uses a similar architecture for a very different robot: a humanoid with two arms and two dexterous hands.
But for me, the most important part of this paper is the data, not the architecture.

## The problem: data islands

A generalist robot model needs a large quantity of data.
There is no "Internet of humanoid robot data", and one humanoid robot gives only a small dataset.
Teleoperation is slow and expensive, because a person must control both arms and both hands at the same time.

[Open X-Embodiment]({{< relref "/posts/open-x-embodiment" >}}) puts the data of many robots together.
But robots have different bodies, sensors and control modes.
The authors say that the result is an archipelago of "data islands", not one coherent dataset.

GR00T N1 has two answers to this problem:

- a model that accepts many embodiments, with one set of weights,
- a training method that also uses data without robot actions, for example human video.

## The architecture: two systems, one model

The names of the two parts come from the book of Daniel Kahneman about human thought:

- **System 2** is a vision-language model (VLM). It interprets the images and the instruction.
- **System 1** is a diffusion transformer (DiT). It generates the motor actions.

The public model, GR00T-N1-2B, has 2.2B parameters, and 1.34B of them are in the VLM.

### System 2: the VLM

The VLM is Eagle-2, with a SigLIP-2 image encoder and a SmolLM2 language model.
Each image has a size of 224 × 224 pixels and gives 64 tokens.
As in SmolVLA, the policy does not use the last layer of the language model.
It uses the features of layer 12, because this is faster and also gives a higher success rate.

### System 1: the diffusion transformer

The DiT generates a chunk of $H = 16$ actions.
It has two types of blocks, which alternate:

- **Self-attention** between the noisy action tokens and the robot state.
- **Cross-attention** from these tokens to the features of the VLM.

Each embodiment has its own small networks (MLPs) for the state encoder, the action encoder and the action decoder.
Thus, robots with different numbers of joints can use the same DiT.

### What goes from System 2 to System 1?

This was the main error in my study notes.
I wrote that the VLM gives chunks of 16 actions, and that the DiT makes them finer.
This is not correct.

- **System 2 gives features, not actions.** Its output is a sequence of vision-language embeddings.
- **System 1 gives the full chunk.** The DiT starts from noise and generates all 16 actions.

Thus, there is no intermediate plan that you can read, for example a list of subtasks.
The two parts also train together, end-to-end.

### Flow matching

System 1 trains with flow matching.
The method mixes the demonstrated chunk $A_t$ with Gaussian noise $\epsilon$ at a random level $\tau$:

$$
A_t^\tau = \tau A_t + (1 - \tau)\,\epsilon, \qquad \epsilon \sim \mathcal{N}(0, I)
$$

The network $V_\theta$ learns the direction from the noise to the data.
Its inputs are the VLM features $\varphi_t$, the noisy chunk and the robot state $q_t$:

$$
\mathcal{L}(\theta) = \mathbb{E}_\tau\left[\,\left\lVert V_\theta\!\left(\varphi_t, A_t^\tau, q_t\right) - \left(A_t - \epsilon\right) \right\rVert^2\,\right]
$$

At inference, the model starts from noise and moves to a chunk in $K = 4$ steps:

$$
A_t^{\tau + 1/K} = A_t^\tau + \frac{1}{K}\,V_\theta\!\left(\varphi_t, A_t^\tau, q_t\right)
$$

Equation 1 of the paper has the opposite sign for the target, $\epsilon - A_t$.
That sign does not agree with the inference formula of the paper.
The [released code](https://github.com/NVIDIA/Isaac-GR00T/blob/n1-release/gr00t/model/action_head/flow_matching_action_head.py) uses $A_t - \epsilon$, thus I use this version here.

### What do 10 Hz and 120 Hz mean?

The paper says that System 2 runs at 10 Hz on an NVIDIA L40 GPU, and that System 1 generates actions at 120 Hz.
It is easy to think of two control loops that run in parallel.
The paper gives no details about such loops, and the released code does not have them.

In the released code, one call does these steps:

1. The VLM runs one time.
2. The DiT runs 4 times, with the same VLM features.
3. The call returns 16 actions.

The paper gives 63.9 ms for one chunk on an L40.
The [README](https://github.com/NVIDIA/Isaac-GR00T/blob/n1-release/README.md) of the N1 release gives similar values for each part:

| Part | Time on an L40 |
|---|---|
| VLM | 22.9 ms |
| DiT, 4 steps | 39.6 ms |
| Full model | 62.5 ms |

My interpretation: 120 Hz is the rate of the actions, not the rate of new predictions.
At 120 Hz, a chunk of 16 actions lasts 133 ms, and the model needs approximately half of this time to make the next chunk.
The paper does not explain this calculation.

## The data pyramid

The authors organize the training data as a pyramid.
At the base, there is a large quantity of data that is not specific to the robot.
At the top, there is a small quantity of data from the target robot.

- **Base:** web data and human videos. They give general visual knowledge and examples of human behavior.
- **Middle:** synthetic data from physics simulation and from video generation models.
- **Top:** data from real robots. It connects the model to real execution.

These are the quantities for the pre-training, from Table 7 of the paper:

| Source | Hours | Part of the total |
|---|---|---|
| Real robots | 3,288.8 | 39% |
| Human video | 2,517.0 | 30% |
| Simulation | 1,742.6 | 21% |
| Generated video | 827.3 | 10% |
| **Total** | 8,375.7 | |

The table does not have the shape of a pyramid, because it does not include the web data that trained the VLM.
The top is also very narrow: the teleoperation data of the target humanoid, the Fourier GR-1, is only 88.4 hours.
This is approximately 1% of the total.
Most of the real robot data comes from other robots: AgiBot-Alpha (1,979.4 hours) and seven datasets from Open X-Embodiment (1,158.5 hours).

### Generated video ("neural trajectories")

The authors fine-tune image-to-video models on the 88 hours of GR-1 teleoperation.
Then they give the model a first frame and a new instruction, for example "use the left hand" and not "the right hand".
The model generates a video of an execution that did not occur.
This changes 88 hours into 827 hours, approximately 10 times more.

A multimodal language model examines 8 frames of each video.
It finds the videos that do not follow the instruction, and these videos get a new description.

This method is expensive.
One second of video needs 2 minutes on an L40 GPU, and the full set used approximately 105,000 GPU hours.
For comparison, the pre-training of the model used approximately 50,000 H100 GPU hours.

### Simulation

DexMimicGen starts with a few dozen human demonstrations in simulation.
It cuts them into segments, one for each object, and adapts the segments to new object positions.
It then executes the result in simulation and keeps only the successful demonstrations.

For pre-training and post-training together, this gave 780,000 trajectories in 11 hours.
The authors say that this is equivalent to 6,500 hours of human demonstrations.

### How to learn from video without actions

Human videos and generated videos have no robot actions.
The authors use two types of labels:

- **Latent actions.** A VQ-VAE looks at a frame $x_t$ and a future frame $x_{t+H}$. It compresses the change between them into a small code, the latent action. The same model trains on all the data, thus humans and robots share one latent action space.
- **Pseudo-actions.** An inverse dynamics model (IDM) trains on real robot data. It predicts the robot actions that connect two frames.

Human videos use only latent actions, and generated videos use both types.
GR00T N1 treats each type of label as one more embodiment, with its own encoder and decoder.
This is an elegant solution: the DiT does not need a special case for data without actions.

### Why mix all these sources?

Each source has what the others do not have:

| Source | Advantage | Disadvantage |
|---|---|---|
| Human video | much variety, low cost | no actions, a different body |
| Simulation | exact actions, very fast | the gap between simulation and reality |
| Generated video | realistic images, new situations | possible physics errors, no actions |
| Teleoperation | real actions on the real robot | slow and expensive |

My notes said that the mixture gives a more general action space.
The authors have a similar idea, but they are careful.
They say that a shared latent space can *potentially* improve the generalization between embodiments.

The paper does not test this idea directly.
There is no pre-training experiment without human video, or without simulation.
Thus, the results show that the full recipe works, but not how much each layer of the pyramid helps.

## Training

- **Pre-training:** 200,000 steps with a batch size of 16,384, on up to 1,024 GPUs.
- **Post-training:** 20,000 to 60,000 steps with a batch size of 128 or 1,024, on the data of one embodiment.
- **Frozen part:** the language model of the VLM stays frozen. The vision encoder and the DiT train. (Figure 3 shows the full VLM as frozen. I follow the text and Table 6.)
- **Additional loss:** the model also predicts the position of the target object in the image. This helps its spatial understanding.

## Results

### Simulation

The authors compare GR00T N1 with two policies that train from scratch: BC-Transformer and [Diffusion Policy]({{< relref "/posts/diffusion-policy" >}}).
These are the success rates with 100 demonstrations for each task (Table 2):

| Policy | RoboCasa (24 tasks) | DexMimicGen (9 tasks) | GR-1 (24 tasks) | Average |
|---|---|---|---|---|
| BC-Transformer | 26.3% | 53.9% | 16.1% | 26.4% |
| Diffusion Policy | 25.6% | 56.1% | 32.7% | 33.4% |
| GR00T-N1-2B | 32.1% | 66.5% | 50.0% | 45.0% |

The largest difference is on the GR-1 tasks, which are the most similar to the pre-training data.

One column is not consistent in the paper.
For DexMimicGen, the detailed results in Table 4 give 46.9% for Diffusion Policy and 58.5% for GR00T N1.
The difference between the two policies is similar in both tables, thus the conclusion does not change.

### Real robot, without post-training

The authors first test the pre-trained model on the real GR-1, with 15 trials for each task:

| Task | Success rate |
|---|---|
| Move an object from the left hand to the right hand, then put it on a shelf | 76.6% (11.5 of 15) |
| Put a new object into a new container | 73.3% (11 of 15) |

A correct grasp without a correct placement gives 0.5 points.

### Real robot, with post-training

The main real-world test has 13 tasks on the GR-1, in four groups.
People recorded between 15 minutes and 3 hours of data for each task.
The only baseline here is Diffusion Policy.

| Policy | Pick-and-place (5) | Articulated (3) | Industrial (3) | Coordination (2) | Average |
|---|---|---|---|---|---|
| Diffusion Policy, 10% of the data | 3.0% | 14.3% | 6.7% | 27.5% | 10.2% |
| Diffusion Policy, all data | 36.0% | 38.6% | 61.0% | 62.5% | 46.4% |
| GR00T N1, 10% of the data | 35.0% | 62.0% | 31.0% | 50.0% | 42.6% |
| GR00T N1, all data | 82.0% | 70.9% | 70.0% | 82.5% | 76.8% |

With the same data, GR00T N1 is better by 32.4 points (10% of the data) and 30.4 points (all data).
With 10% of the data, it is almost as good as Diffusion Policy with all the data, but not better.
This is the data efficiency that a pre-trained model must give.

### Generated video in post-training

The authors also add generated videos to the post-training data, with one generated sample for each real sample.

| Test | Increase of the success rate |
|---|---|
| RoboCasa, 30 demonstrations | +4.2 points |
| RoboCasa, 100 demonstrations | +8.8 points |
| RoboCasa, 300 demonstrations | +6.8 points |
| Real GR-1, 8 tasks, 10% of the data | +5.8 points |

This is the only part of the pyramid that has its own test, and it is a test of the post-training.
The authors call these results preliminary.

### Post-training can remove a skill

One observation in the paper is very useful.
The authors put an apple to the left of the robot and tell it to put the apple in a basket.
The pre-trained model takes the apple with the left hand, gives it to the right hand and puts it in the basket.
The post-trained model fails.

The reason is the data: all the post-training demonstrations use only the right hand.
Thus, fine-tuning made the model better on the tasks in the data, but the model lost a more general skill.

## Can a small lab use it?

My first answer was no, because the model is too large.
This was too pessimistic.
The *pre-training* is not possible for a small lab, but the fine-tuning and the inference are.

- **Fine-tuning.** The paper tests it on one A6000 GPU. The batch size is up to 200 for the DiT and the adapters, and up to 16 with the vision encoder.
- **Inference.** The README of the N1 release lists the RTX 3090 and the RTX 4090. It says that the speed on an RTX 4090 is similar to the speed on an L40.
- **Small arms.** NVIDIA has an [official guide](https://huggingface.co/blog/nvidia/gr00t-n1-5-so101-tuning) to fine-tune the next version, N1.5, on an SO-101 arm. The default configuration needs approximately 25 GB of GPU memory.
- **Data format.** GR00T N1 uses the LeRobot dataset format, with one more file that describes the state and the actions.

The data recipe is more difficult to copy.
The simulation part is possible with a few demonstrations and a simulator.
The generated video is much more expensive, but the idea can work at a small scale, because the post-training tests also use it.

## Limitations

The authors give these limitations:

- **Short tasks.** The model works mainly on short manipulation tasks on a table. Long tasks and tasks that include walking are future work.
- **Synthetic data.** The generation methods have difficulty with data that is diverse and also obeys the laws of physics.
- **The VLM.** A stronger VLM can improve the spatial reasoning and the language understanding.

I add these observations about the evaluation:

- **Few trials.** Each real task has 10 trials, and Machinery Packing has only 5. Some results show this noise. For example, GR00T N1 gets 86.6% on the Dark Cabinet task with 10% of the data, but 69.7% with all the data.
- **Partial scores.** The real-world values include partial points, thus they are not pure success rates.
- **One real robot.** All the real tests use the GR-1. The results on other embodiments come only from simulation.
- **No comparison with another VLA.** The baselines train from scratch. The paper does not compare GR00T N1 with π0, OpenVLA or Octo.
- **Many differences at the same time.** GR00T N1 and Diffusion Policy differ in size, architecture and pre-training. The tests do not show which difference is the most important.
- **Not always better.** With 10% of the data, Diffusion Policy is better on Machinery Packing (20% against 8%).

The "open" in the title also needs a comment.
The code has an Apache 2.0 license, but the [model card](https://huggingface.co/nvidia/GR00T-N1-2B) of GR00T-N1-2B links a non-commercial license.

The next paper on my list is π1.
