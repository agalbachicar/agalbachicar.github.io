---
title: "Octo: an open generalist policy that you can fine-tune"
date: 2026-12-23T12:00:00Z
draft: false
tags: [physical-ai, paper-notes, generalist-policies, robot-learning]
summary: "My notes on Octo. A transformer policy learns from 800k robot episodes, and a flexible token design lets you fine-tune it to new cameras, sensors and action spaces with approximately 100 demonstrations."
toc: true
aiAssisted: true
paper:
  title: "Octo: An Open-Source Generalist Robot Policy"
  authors: "Octo Model Team: Dibya Ghosh, Homer Walke, Karl Pertsch, Kevin Black, Oier Mees, Sudeep Dasari, Joey Hejna, Tobias Kreiman, Ria Doshi, Charles Xu, Jianlan Luo, You Liang Tan, Lawrence Yunliang Chen, Pannag Sanketi, Quan Vuong, Ted Xiao, Dorsa Sadigh, Chelsea Finn, Sergey Levine"
  authorsNote: "UC Berkeley, Stanford, Carnegie Mellon University, Google DeepMind"
  year: 2024
  venue: "RSS 2024"
  url: "https://arxiv.org/abs/2405.12213"
  links:
    - name: "Project page"
      url: "https://octo-models.github.io/"
  license: "CC BY 4.0"
  bibtex: "cite.bib"
---

This is the fourth post in my notes on Physical AI papers.
The [Open X-Embodiment post]({{< relref "/posts/open-x-embodiment" >}}) showed that one model can learn from the data of many robots.
The [ACT post]({{< relref "/posts/act-aloha" >}}) showed a policy that learns one task from scratch on one robot.
Octo connects these two ideas: a policy that learns from many robots first, and then adapts to your robot with a small dataset.

## The problem: generalist policies are not flexible

The authors call these models *generalist robot policies* (GRPs).
A GRP maps observations directly to low-level actions, for many tasks, environments and robots.
Earlier GRPs, for example RT-1-X and RT-2-X, have three problems:

- They accept only a fixed set of inputs, for example one camera.
- They do not support fine-tuning to a new robot with new sensors or a new action space.
- The largest models are not available to the public.

A real lab has its own cameras, its own sensors and its own controller.
If a pre-trained policy cannot accept these, the lab cannot use it.
Octo is a GRP that you can adapt to these differences.
All of it is open source: the weights, the training code and the data loaders.

## The architecture: everything is a token

Octo has three parts (see Figure 2 in the paper):

1. **Tokenizers** change the task and the observations into tokens.
2. A **transformer backbone** processes all the tokens.
3. **Readout heads** change the output of the transformer into actions.

The tokenizers depend on the type of input:

- **Language.** A frozen, pre-trained T5-base model (111M parameters) changes the instruction into 16 tokens.
- **Images.** A shallow convolution stack processes each image, and then the image becomes a sequence of 16 × 16 patches. A third-person image of 256 × 256 pixels gives 256 tokens, and a wrist image of 128 × 128 pixels gives 64 tokens.
- **Goal images.** A goal image uses the same image tokenizer. Thus, you can give the task as a sentence or as an image of the result.

Learned position embeddings go on all tokens.
Then the task tokens and the observation tokens of each time step form one sequence.

### Block-wise attention and readout tokens

The attention in the transformer is block-wise masked:

- Observation tokens attend only to the task tokens and to observation tokens of the same or earlier time steps.
- If an input does not exist, for example a dataset without language, its tokens are fully masked.
- For each time step, there are learned **readout tokens**. A readout token attends to the task and observation tokens before it, but no other token attends to it.

Thus, the readout tokens read the sequence, but they do not change it.
They are similar to the [CLS] token of BERT: a compact summary of the observations up to that time.
An action head uses the readout embedding to predict the actions.

This design is the key to flexibility.
To add a new sensor, you add a new tokenizer and new position embeddings.
To add a new action space, you add a new action head on the readout tokens.
The pre-trained transformer stays the same, because its attention does not depend on a fixed list of inputs.
In earlier designs, a change of inputs or outputs meant that you must initialize or train large parts of the model again.

### The action head: diffusion in a small network

The action head is a diffusion model, similar to [Diffusion Policy]({{< relref "/posts/diffusion-policy" >}}).
It predicts a chunk of several future actions, similar to [ACT]({{< relref "/posts/act-aloha" >}}).
The head starts from Gaussian noise $x^K$ and removes noise in $K = 20$ steps:

$$
x^{k-1} = \alpha\left(x^{k} - \gamma\,\epsilon_\theta\!\left(x^{k}, e, k\right) + \mathcal{N}\!\left(0, \sigma^2 I\right)\right)
$$

Here, $e$ is the output embedding of the readout token.
There is an important difference from Diffusion Policy.
The large transformer runs only once for each prediction.
All 20 denoising steps run in the small action head: a 3-layer MLP with a hidden size of 256.
Thus, the diffusion process adds only a small cost.

## The training data

Octo learns from 800k episodes from the Open X-Embodiment dataset.
This is more than twice the 350k episodes that the RT-X models used.
The authors select 25 datasets with these rules:

- Remove all datasets without images.
- Remove all datasets that do not use delta end-effector control.
- Remove datasets that are too repetitive, that have a low image resolution or that have very specialized tasks.
- Give double weight to the more diverse datasets, and less weight to datasets with many repetitive episodes.

The authors also align the gripper actions (+1 means open, 0 means closed) and fill missing cameras with zeros.
Thus, the pre-training uses one action space: delta end-effector control.
The flexibility of Octo is mostly in the inputs during pre-training, and in the outputs during fine-tuning.

Not all datasets have language instructions.
For training, the authors select a future state of the episode as a goal image (hindsight goal relabeling).
They also randomly remove the instruction or the goal image from each training example.
Thus, the model learns to use either one, and it can learn from data without language labels.

## Training

The authors train two sizes:

| Model | Layers | Hidden size | Heads | Parameters |
|---|---|---|---|---|
| Octo-Small | 12 | 384 | 6 | 27M |
| Octo-Base | 12 | 768 | 12 | 93M |

Octo-Base trained for 300k steps with a batch size of 2048 on a TPU v4-128 pod, in 14 hours.
The model gets 2 frames of observation history.
More history gave almost no additional benefit in the first experiments.

For fine-tuning, the authors use one recipe for all tasks:

- A target dataset of approximately 100 demonstrations.
- 50k steps with a cosine learning rate decay and a linear warm-up.
- The same diffusion loss as in pre-training, with an update of all the weights. This was better than to freeze parts of the model.

One fine-tuning run takes approximately 5 hours on one NVIDIA A5000 GPU with 24 GB of memory.

## Results

### Zero-shot control

First, the authors test Octo without fine-tuning, on three robots from the pre-training data: the WidowX, a UR5 and the RT-1 robot.
The tasks are from the pre-training data, but the object positions, lights, backgrounds and distractors change.

- On average, Octo has a 29% higher success rate than RT-1-X (35M parameters).
- On the WidowX and RT-1 robot tasks, Octo performs similarly to RT-2-X (55B parameters).
- With goal images, Octo has a 25% higher success rate on the WidowX than with language.

The paper also tests different types of generalization on the WidowX, with Octo-Small:

| Generalization | Success rate |
|---|---|
| In distribution | 85% |
| New objects | 80% |
| New environment | 40% |
| New skill | 5% |

Thus, Octo transfers well to new objects and less well to new scenes.
It almost cannot do skills that the WidowX data does not have.

### Fine-tuning to new setups

This is the most important result for me.
The authors fine-tune Octo on six setups with approximately 100 demonstrations each, and 20 trials for each test:

| Setup | What is new | From scratch | VC-1 | Octo |
|---|---|---|---|---|
| Berkeley Insertion | force-torque input | 10% | 5% | 70% |
| Stanford Coffee | task | 45% | 0% | 75% |
| CMU Baking | task | 25% | 30% | 50% |
| Berkeley Pick-Up | joint position control | 0% | 0% | 60% |
| Berkeley Coke | robot (ViperX) | 20% | 10% | 100% |
| Berkeley Bimanual | robot (ALOHA), joint position control | 20% | 50% | 80% |
| **Average** | | 20% | 15% | 72% |

"From scratch" is a ResNet with FiLM and a small transformer with a diffusion head (28M parameters).
The authors found that the large Octo transformer overfits quickly when it trains from scratch on 100 demonstrations.
"VC-1" is a pre-trained visual representation with an MLP action head.

On average, Octo is 52% better than the next best method.
It also adapts to a new sensor (force-torque), a new action space (joint positions) and new robots that are not in the pre-training data.
For the ALOHA task, the authors initialize a new action head for the 14 joint positions of the two arms.

## Design decisions

The paper tests the design decisions with Octo-Small on the WidowX:

| Variant | Success rate |
|---|---|
| Octo-Small | 83% |
| ResNet-50 + transformer | 70% |
| Smaller data mix (the 11 datasets of RT-X) | 60% |
| Only the target robot data (Bridge) | 43% |
| MSE action head | 35% |
| Discrete action head | 18% |

These are the lessons:

- **Data.** More and more diverse datasets give better results.
- **Action head.** The diffusion head is better than an MSE head and a discrete head. The MSE head gives "hedging" policies that move very slowly. The discrete head (256 bins, as in RT-1) gives decisive policies that are not precise and often miss the grasp.
- **Architecture.** A "transformer-first" design with a very shallow CNN scales better with large data than a ResNet encoder. But on small datasets, ResNet encoders are better than ViTs.
- **Model size.** Octo-Tiny (10M), Octo-Small (27M) and Octo-Base (93M): the zero-shot success rate increases with the size.

The appendix also lists other findings:

- **Temporal ensembling** gave no benefit when compared with receding horizon control. This is different from the result in the ACT paper.
- **Proprioceptive inputs** made the policies generally worse. The authors think that the robot state and the future actions have a strong correlation.
The model then uses this correlation instead of the images (causal confusion).
- **Larger language models** (T5-large) or fine-tuning of the language model did not help. The authors think that the datasets do not have sufficiently rich language.
- **Smaller patches** (16 × 16 instead of 32 × 32) did help, mostly for grasps and fine tasks. But they give 4 times more tokens.

## Octo and OpenVLA

My study notes compared Octo with OpenVLA.
OpenVLA came out one month after Octo, thus the Octo paper does not compare them.
This comparison is my own summary from the [OpenVLA paper](https://arxiv.org/abs/2406.09246).

- **OpenVLA** starts from a vision-language model (Prismatic, with a Llama 2 7B language model) and fine-tunes it to output actions as discrete tokens. It has 7 billion parameters.
- **Octo** does not start from a vision-language model. Its transformer trains from scratch on robot data, with a frozen language encoder. It outputs continuous actions with a diffusion head, and it has 27M or 93M parameters.

Thus, OpenVLA gets more knowledge about language and objects from web pre-training.
Octo is much smaller, faster to fine-tune and easier to adapt to new inputs and outputs.

## Limitations

The authors give these limitations, and they think that most of them come from the training data:

- **Wrist cameras.** Fine-tuning was often better with only the third-person camera than with both cameras. Only 27% of the pre-training data has a wrist camera.
- **Language.** Language-conditioned control is weaker than goal-image control. Only 56% of the pre-training data has language instructions.
- **Optimal data only.** The training data has only successful demonstrations. The model does not learn from bad attempts or from online interaction.
- **Only arms.** The authors did not train or test on navigation or mobile manipulation.

I add one observation.
The zero-shot tests use 10 trials for each task, and the fine-tuning tests use 20 trials.
Thus, a difference of 10% can be only one or two trials.

The next post is about SmolVLA.
