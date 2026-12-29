---
title: "SmolVLA: a small VLA for low-cost robots"
date: 2026-12-23T18:00:00Z
lastmod: 2026-12-29
draft: false
tags: [physical-ai, paper-notes, vla, so-arm101]
summary: "My notes on SmolVLA. A 450M-parameter vision-language-action model learns from community data of low-cost arms, runs on consumer hardware, and is as good as VLAs that are approximately 7 times larger."
toc: true
aiAssisted: true
paper:
  title: "SmolVLA: A Vision-Language-Action Model for Affordable and Efficient Robotics"
  authors: "Mustafa Shukor, Dana Aubakirova, Francesco Capuano, Pepijn Kooijmans, Steven Palma, Adil Zouitine, Michel Aractingi, Caroline Pascal, Martino Russi, Andres Marafioti, Simon Alibert, Matthieu Cord, Thomas Wolf, Remi Cadene"
  authorsNote: "Hugging Face, Sorbonne University, valeo.ai, École Normale Supérieure Paris-Saclay"
  year: 2025
  url: "https://arxiv.org/abs/2506.01844"
  links:
    - name: "Code (LeRobot)"
      url: "https://github.com/huggingface/lerobot"
  license: "arXiv non-exclusive distribution license"
  bibtex: "cite.bib"
---

This is the fifth post in my notes on Physical AI papers, and the most direct one for my own robot.
SmolVLA learns from data of the SO-100, the predecessor of the SO-ARM101, and the authors also test it on an SO-101.
It uses ideas from the earlier posts.
It predicts [action chunks]({{< relref "/posts/act-aloha" >}}), it has a generative action head as in [Diffusion Policy]({{< relref "/posts/diffusion-policy" >}}), and it pre-trains on many datasets as in [Octo]({{< relref "/posts/octo" >}}).

## The problem: VLAs are large and expensive

A vision-language-action model (VLA) starts from a vision-language model (VLM) and adds the ability to output robot actions.
The VLM gives knowledge about objects and language from web data.
Examples are RT-2, OpenVLA and π0.
But these models have billions of parameters.
They are expensive to train, and they need large GPUs to run.
They also learn from academic and industrial datasets, and they do not use the data that the community records with low-cost robots.

The authors want a VLA that:

- trains on one GPU and runs on consumer GPUs or even CPUs,
- learns from public community datasets,
- is fully open: model, code, training data and robot hardware.

## The architecture

SmolVLA has two parts: a VLM for perception and an **action expert** that generates the actions.

### The VLM

The VLM is SmolVLM-2, a small model that can process many images.
It has a SigLIP vision encoder and a SmolLM2 language decoder.
The ablations use a SmolVLM-2 with 500M parameters.
The authors make three changes to make it faster:

- **Fewer visual tokens.** SmolVLM-2 usually processes many crops of each image (tiling). SmolVLA uses only the global image and a pixel shuffle, thus each image gives only 64 tokens.
- **Layer skipping.** The action expert does not use the last layer of the language model. It uses the features of layer $N$, and the authors remove all layers above $N$. With $N = L/2$, the computation of the language model and the action expert decreases by half.
- **The robot state as one token.** A linear layer projects the sensorimotor state (for example, the joint positions) to one token.

The image tokens, the instruction tokens and the state token go together into the language decoder.

Why does layer skipping work?
Other research shows that the best features for downstream tasks do not always come from the last layer of a pre-trained model.
My interpretation: the last layers of a language model specialize in the prediction of the next word, and a robot does not need that.

### The action expert

The action expert $v_\theta$ is a transformer of approximately 100M parameters.
It predicts a chunk of $n = 50$ actions $A_t = (a_t, \ldots, a_{t+n})$ from the VLM features.
It has two types of layers, which alternate:

- **Cross-attention layers.** The action tokens attend to the VLM features (keys and values from the VLM).
- **Causal self-attention layers.** Each action token attends to the earlier action tokens of the same chunk.

The authors train the action expert with **flow matching**.
They mix the demonstrated chunk $A_t$ with Gaussian noise $\epsilon$ at a random level $\tau$:

$$
A_t^\tau = \tau A_t + (1 - \tau)\,\epsilon, \qquad \epsilon \sim \mathcal{N}(0, I)
$$

The network learns the vector field that connects the noisy chunk and the data:

$$
\mathcal{L}^\tau(\theta) = \mathbb{E}\left[\,\left\lVert v_\theta\!\left(A_t^\tau, o_t\right) - u\!\left(A_t^\tau \mid A_t\right) \right\rVert^2\,\right], \qquad u\!\left(A_t^\tau \mid A_t\right) = \epsilon - A_t
$$

Here, $o_t$ are the VLM features at layer $N$.
As in π0, the value of $\tau$ comes from a Beta distribution.
At inference, the action expert integrates this vector field from noise to a chunk in 10 steps.

Flow matching has the same purpose as diffusion: it can show many modes of the action distribution.
The structure is also similar to Octo.
The large model (the VLM) runs once for each chunk, and only the smaller action expert runs 10 times.

### One prediction, not two control loops

My study notes said that the VLM runs at a low frequency and the action expert at a high frequency.
The paper does not describe this.
For each chunk, the VLM runs once and the action expert runs 10 integration steps.
The robot then executes the actions of the chunk.
Thus, the action expert runs more often than the VLM, but both parts belong to the same prediction.
A system with two separate control loops at different rates is a different design, ~~for example GR00T N1~~.

{{< amendment date="2026-12-29" >}}
GR00T N1 was a wrong example, thus I crossed it out.
Its [paper](https://arxiv.org/abs/2503.14734) gives two rates, 10 Hz for the VLM and 120 Hz for the actions, but it does not describe two separate control loops.
In the [released code](https://github.com/NVIDIA/Isaac-GR00T/blob/n1-release/gr00t/model/gr00t_n1.py), one call runs the VLM once and then the action head, as in SmolVLA.
{{< /amendment >}}

## The data: community datasets

The pre-training uses 481 community datasets from the Hugging Face Hub:

| Datasets | Episodes | Frames |
|---|---|---|
| 481 | 22.9k | 10.6M |

This is approximately one order of magnitude less data than other VLAs.
For example, OpenVLA uses approximately 1 million trajectories.

Community data is noisy, thus the authors clean it in two ways:

- **Task descriptions.** Many datasets have bad instructions, for example "task desc", "Hold", "Up" or no instruction. The authors use a VLM (Qwen2.5-VL-3B-Instruct) to write a short, action-oriented instruction for each dataset from sample frames.
- **Camera names.** The same camera name can mean a top, side or wrist camera in different datasets. The authors manually map the cameras to a standard order: top, wrist and side.

## Asynchronous inference

This is the most practical part of the paper for me.
With action chunks, a robot usually executes the full chunk and then waits for the next prediction.
The authors call this *synchronous* inference.
During the wait, the robot does not move.
The alternative of [ACT]({{< relref "/posts/act-aloha" >}}) and Diffusion Policy is to predict at each step, but this needs a lot of computation.

SmolVLA separates the execution from the prediction:

- A **RobotClient** executes actions from a queue and sends observations.
- A **PolicyServer** predicts chunks. It can be on a different computer with a GPU.

When the fraction of actions that remain in the queue drops below a threshold $g$, the client sends a new observation:

$$
\frac{|A_t|}{n} < g
$$

When the new chunk arrives, the client combines it with the actions that remain in the queue.
The client also ignores an observation if the joint positions are almost the same as in the last observation that it sent.
This prevents a robot that does not move from always getting the same chunk.

The threshold $g$ controls the trade-off:

- $g = 0$ is synchronous inference. The robot waits for each chunk.
- $g = 1$ sends an observation at each step. The robot reacts fastest, but the policy runs at each control step.
- $g = 0.7$ is the example in the paper. The client asks for a new chunk after it executes approximately 30% of the current chunk.

The queue never becomes empty if the remaining actions last longer than the inference time.
With the mean inference latency $\mathbb{E}[\ell_S]$ and the control period $\Delta t$, the condition is:

$$
g \geq \frac{\mathbb{E}[\ell_S] / \Delta t}{n}
$$

For example, with $\Delta t = 33$ ms (30 frames per second) and $n = 50$, an inference time of 0.5 s needs $g \geq 0.3$.
This example is my own calculation, not a value from the paper.

On the real SO-100 tasks, asynchronous inference gave these results:

| Metric | Synchronous | Asynchronous |
|---|---|---|
| Mean success rate (3 tasks) | 78.3% | 73.3% |
| Mean time for one Pick-Place | 13.75 s | 9.70 s |
| Cubes placed in a fixed time (total of all runs) | 9 | 19 |

The success rate is approximately the same, but the robot is approximately 30% faster.
The authors also see that the robot reacts better when somebody moves the objects.
The method works with any policy that predicts action chunks, thus it is also useful for ACT or Diffusion Policy.

## Training

- **Pre-training:** 200k steps with a batch size of 256, on 4 GPUs. Images have a size of 512 × 512.
- **Frozen VLM:** the implementation section says that only the action expert trains, and the VLM stays frozen. (The introduction says "end-to-end". I follow the implementation section.)
- **Size:** the main model has 450M parameters, approximately 100M in the action expert, and it uses the first 16 layers of the language model.
- **Efficiency:** bfloat16 and `torch.compile`. When compared with π0, SmolVLA trains approximately 40% faster and uses 6 times less memory.
- **Total cost:** the full project used approximately 30k GPU hours.

## Results

### Simulation

In simulation, SmolVLA has no pre-training on robot data: it starts only from the VLM.

| Policy | Parameters | Robot pre-training | LIBERO | Meta-World |
|---|---|---|---|---|
| Diffusion Policy | – | no | 72.4% | 10.5% |
| Octo | 0.09B | yes | 75.1% | – |
| OpenVLA | 7B | yes | 76.5% | – |
| π0 | 3.3B | yes | 86.0% | 47.9% |
| SmolVLA | 0.45B | no | 87.3% | 57.3% |

The values are mean success rates over all the task groups.
The paper also has a larger SmolVLA (2.25B), with 88.75% on LIBERO and 68.24% on Meta-World.

### Real robots

The authors record four datasets with 50 demonstrations each: three on the SO-100 and one on the SO-101.
The real-world tests use partial scores, for example 0.5 for the grasp and 0.5 for the placement.

| Policy (SO-100) | Pick-Place | Stacking | Sorting | Average |
|---|---|---|---|---|
| ACT (one task, from scratch) | 70% | 50% | 25% | 48.3% |
| π0 (3.3B, multi-task fine-tuning) | 100% | 40% | 45% | 61.7% |
| SmolVLA (0.45B, multi-task fine-tuning) | 75% | 90% | 70% | 78.3% |

On the SO-101, the task is to put a small Lego brick into a transparent box.
No pre-training dataset comes from the SO-101.
SmolVLA gets 90% in distribution and 50% with new positions, and ACT gets 70% and 40%.

### Pre-training and multi-task training

| SmolVLA training | Average (SO-100) |
|---|---|
| One task, no robot pre-training | 40.0% |
| Multi-task, no robot pre-training | 51.7% |
| Multi-task, with community pre-training | 78.3% |

Both the community pre-training and the multi-task fine-tuning help.
This agrees with the [Open X-Embodiment]({{< relref "/posts/open-x-embodiment" >}}) and Octo results: data from other tasks and robots helps when the target data is small.

## Ablations

All ablations are on LIBERO, without robot pre-training:

- **Attention.** Interleaved cross-attention and self-attention gets 85.5%. Only cross-attention gets 79.0%, and only self-attention gets 74.5%.
- **Causal or bidirectional.** Causal self-attention between the action tokens (74.5%) is better than bidirectional attention (67.5%).
- **Layer skipping.** The first 16 layers of a large VLM (78.5%) are better than a smaller VLM (75.8%) or every second layer (75.5%). More layers give a small increase: 75.0% with 8 layers and 80.3% with 32 layers.
- **Training objective.** Flow matching (80.25%) is better than an L1 regression (75.25%), mostly on the long tasks (53% against 38%).
- **Robot state.** With cross-attention, the state is better as an input token of the VLM (80.3%) than as an input of the action expert (73.3%). The text says that this is also true with self-attention, but the table shows the opposite (53.3% against 74.8%).

Two ablations are about chunks:

| Chunk size $n$ | 1 | 10 | 30 | 50 | 100 |
|---|---|---|---|---|---|
| LIBERO success | 50.0% | 84.0% | 78.5% | 80.3% | 74.5% |

| Actions executed before a new observation | 1 | 10 | 30 | 50 |
|---|---|---|---|---|
| LIBERO success | 80.3% | 82.8% | 70.8% | 51.8% |

A chunk of 10 to 50 actions is a good compromise.
But a new observation every 1 to 10 steps is much better than the execution of the full chunk.
This is the reason for asynchronous inference: it gives frequent observations without a pause in the motion.

## SmolVLA or π0 for an SO-ARM101?

This section is my own analysis.

I would select **SmolVLA** when:

- the robot is an SO-100 or an SO-101, because the pre-training data comes from very similar arms,
- the compute is limited: a laptop GPU, or even a CPU for inference,
- I want to fine-tune quickly and use the full LeRobot stack.

I would select **π0** when:

- the task needs more general knowledge of language or objects, or a larger variety of robots in the pre-training data,
- a large GPU is available for fine-tuning and inference.

On the SO-100 tasks of the paper, π0 was better on Pick-Place (100% against 75%), but SmolVLA was better on the average.

## Limitations

The authors give these limitations:

- **One robot type.** The pre-training data comes only from the SO-100. Data from more robots can help generalization to new robots.
- **Small dataset.** 23k trajectories is much less than other VLAs use.
- **The VLM.** SmolVLM-2 trained mainly on document reading and OCR. A VLM that is better for robotics can help.
- **Short tasks.** SmolVLA works on short tasks. Long tasks possibly need hierarchical policies.
- **Imitation only.** Reinforcement learning can possibly help on difficult tasks.

I add some observations.
The real-world tests have few trials, and the scores are partial, thus a difference of 5% to 10% is small.
The asynchronous results use hyperparameters that the authors tuned on Pick-Place.
With asynchronous inference, the Sorting success decreased from 70% to 50%.
Also, the main real-world comparison uses synchronous inference, thus the speed advantage and the success rates come from different tests.

This post closes the review of the papers that I read before I started this series.
The next post is about GR00T N1.
