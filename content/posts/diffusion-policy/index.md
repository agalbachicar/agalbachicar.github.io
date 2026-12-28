---
title: "Diffusion Policy: when one action is not enough"
date: 2026-12-20T12:00:00Z
draft: false
tags: [physical-ai, paper-notes, imitation-learning, diffusion-models]
summary: "My notes on Diffusion Policy. A regression policy averages the different ways to do a task. A diffusion model can keep all of them, and a robot can then select one."
toc: true
aiAssisted: true
paper:
  title: "Diffusion Policy: Visuomotor Policy Learning via Action Diffusion"
  authors: "Cheng Chi, Zhenjia Xu, Siyuan Feng, Eric Cousineau, Yilun Du, Benjamin Burchfiel, Russ Tedrake, Shuran Song"
  authorsNote: "Columbia University, Toyota Research Institute, MIT"
  year: 2024
  venue: "The International Journal of Robotics Research (IJRR); first version at RSS 2023"
  url: "https://arxiv.org/abs/2303.04137"
  links:
    - name: "Project page"
      url: "https://diffusion-policy.cs.columbia.edu/"
  license: "arXiv non-exclusive distribution license"
  bibtex: "cite.bib"
---

This is the second post in my notes on Physical AI papers.
The [first post]({{< relref "/posts/open-x-embodiment" >}}) was about data.
This post is about the policy: the function that changes observations into robot actions.
My notes use the extended journal version of the paper (arXiv v5).

## The problem: there is more than one correct action

The simplest way to learn from demonstrations is behavior cloning.
A network $\pi_\theta$ gets an observation $o$ and predicts an action $a$.
Training minimizes the mean squared error (MSE) between the predicted action and the demonstrated action:

$$
\mathcal{L}_{\text{MSE}}(\theta) = \mathbb{E}_{(o,a)}\left[\,\lVert a - \pi_\theta(o) \rVert^2\,\right]
$$

The minimum of this loss is the conditional mean of the demonstrated actions:

$$
\pi^*(o) = \mathbb{E}\left[\,a \mid o\,\right]
$$

This is a problem when there is more than one correct action.
Think about a robot that must go around an obstacle.
In half of the demonstrations, the operator goes to the left ($a = -1$).
In the other half, the operator goes to the right ($a = +1$).
The mean is $a = 0$, and the robot goes directly into the obstacle.
No operator did this, but the MSE loss tells the network that it is the best answer.

The paper calls this property *multimodality*: the distribution $p(a \mid o)$ has more than one peak (mode).
Human demonstrations have much multimodality.
Different operators use different strategies, and one operator does not always do the same thing.

## Earlier solutions

The paper puts earlier policies into two groups.

**Explicit policies** predict the action directly, with one forward pass.
To show more than one mode, they change the output representation:

- A mixture of Gaussians (for example LSTM-GMM, also known as BC-RNN, from robomimic).
- Discrete bins and a classifier. The number of bins increases exponentially with the number of action dimensions.
- Clustering with k-means and a prediction of the offset from the cluster center (Behavior Transformers, BET).

These methods are sensitive to their hyperparameters, and they can lose modes (mode collapse).

**Implicit policies**, for example Implicit Behavioral Cloning (IBC), learn an energy function $E_\theta(o, a)$.
A low energy means a good action.
At inference, the policy searches for the action with the lowest energy.
An energy function can have many minima, thus it can show many modes.
But the training needs negative samples to estimate a normalization constant, and this makes the training unstable.

## The idea: generate actions with a diffusion model

Diffusion models generate images from noise.
The authors use the same method to generate robot actions.

At inference, the policy starts with an action sequence $A_t^K$ of pure Gaussian noise.
Then it removes noise in $K$ steps.
Each step uses a noise prediction network $\varepsilon_\theta$ that gets the observation $O_t$, the noisy actions $A_t^k$ and the step number $k$:

$$
A_t^{k-1} = \alpha\left(A_t^{k} - \gamma\,\varepsilon_\theta\!\left(O_t, A_t^{k}, k\right) + \mathcal{N}\!\left(0, \sigma^2 I\right)\right)
$$

The result $A_t^0$ is the action sequence that the robot executes.
Each step is similar to one step of gradient descent with noise.
The functions $\alpha$, $\gamma$ and $\sigma$ of $k$ are the *noise schedule*.
The authors get the best results with the square cosine schedule from iDDPM.

At training, the method adds noise $\varepsilon^k$ to a demonstrated action sequence $A_t^0$.
The network must predict this noise:

$$
\mathcal{L}(\theta) = \operatorname{MSE}\left(\varepsilon^k,\ \varepsilon_\theta\!\left(O_t,\ A_t^0 + \varepsilon^k,\ k\right)\right)
$$

This loss is also an MSE, but it is not the MSE of the first section.
The network does not predict an action.
It predicts a direction that moves a noisy action closer to the demonstrated data.

Think again about the two modes.
A noisy action near the left mode moves to the left mode.
A noisy action near the right mode moves to the right mode.
The random noise at the start selects the mode.

### Why the training is stable

The paper connects this to the energy view.
The noise prediction network approximates the gradient of the log-probability of the actions (the *score*):

$$
\nabla_a \log p(a \mid o) = -\nabla_a E_\theta(a, o) - \underbrace{\nabla_a \log Z(o, \theta)}_{=\,0} \approx -\varepsilon_\theta(a, o)
$$

The normalization constant $Z(o, \theta)$ does not depend on $a$, thus its gradient is zero.
Diffusion Policy never calculates $Z$, and it does not need negative samples.
This is the reason why the training is more stable than the training of IBC.
The paper shows that the success rate of IBC oscillates during training.
For this reason, the IBC authors evaluate each checkpoint and report the best one.
On a real robot, this means many evaluations on the hardware.

## Predict a sequence, execute a part, then predict again

Diffusion Policy does not predict one action.
It predicts a sequence of actions.
The paper uses three horizons:

- $T_o$, the observation horizon: the number of recent observations that the policy gets.
- $T_p$, the prediction horizon: the number of actions that the policy predicts.
- $T_a$, the action horizon: the number of actions that the robot executes before the next prediction.

After $T_a$ steps, the policy gets new observations and predicts a new sequence.
This is receding horizon control, the same principle as in model predictive control.
The authors can also start the next inference from the last predicted sequence (warm start) to make the motion smoother.
The previous prediction is not an input of the network.
It is only the start point of the denoising.

The sequence helps in three ways:

- **Temporal consistency.** One sample of the diffusion model gives a full sequence from one mode. A single-step policy can select the left mode at one step and the right mode at the next step. Then the robot oscillates between the two modes.
- **Idle actions.** Operators often stop for a short time during a demonstration. A single-step policy can learn to stop and then not move again. The paper reports that IBC and LSTM-GMM often stop in real-world tests when the idle actions are not removed from the data.
- **Latency.** The robot executes the actions of the sequence while the policy calculates the next sequence. In simulation, Diffusion Policy keeps its best performance with a latency of up to 4 steps.

The action horizon has a trade-off.
A long horizon gives more consistency, but the robot reacts more slowly to changes.
For most tasks, the authors found that 8 steps is the best action horizon.

### Position control is better than velocity control

Most earlier behavior cloning work uses velocity commands as actions.
In the simulation study of the paper, Diffusion Policy works better with position commands, but the baselines work better with velocity commands.
The authors give two possible reasons.
First, position actions have more multimodality than velocity actions, and Diffusion Policy can show multimodality better than other methods.
Second, position control has less compounding error than velocity control, and this is important when the robot executes a sequence without feedback.

## Visual conditioning

Some earlier diffusion planners model the joint distribution $p(A_t, O_t)$ of actions and observations.
Diffusion Policy models only the conditional distribution $p(A_t \mid O_t)$.
The observation is an input of the denoising network, not a part of its output.

This has a large effect on speed.
The vision encoder calculates the image features once for each inference.
All $K$ denoising steps then use the same features.
Thus, the policy does not predict future observations, and the cost of the vision encoder does not increase with $K$.

The vision encoder is a standard ResNet-18 with two changes:

- A spatial softmax replaces the global average pooling, to keep the spatial information.
- GroupNorm replaces BatchNorm. This makes the training stable with the exponential moving average of the weights, which diffusion models usually use.

Each camera has its own encoder, and the encoder trains end-to-end together with the policy.
An encoder without pre-training works well.
The paper also compares pre-trained encoders on the simulated Square task:

| Encoder | From scratch | Pre-trained, frozen | Pre-trained, fine-tuned |
|---|---|---|---|
| ResNet-18 (ImageNet-21k) | 0.94 | 0.58 | 0.92 |
| ResNet-34 (ImageNet-21k) | 0.92 | 0.40 | 0.94 |
| ViT-B/16 (CLIP) | 0.22 | 0.70 | 0.98 |

A frozen pre-trained encoder gives bad results.
The authors conclude that Diffusion Policy needs different visual features from the features of popular pre-training methods.
A pre-trained encoder that they fine-tune with a learning rate 10 times smaller than the policy gives the best results.
On the real-world Push-T task, the end-to-end encoder is better than the pre-trained ImageNet and R3M encoders.

## Two network architectures

The paper gives two networks for $\varepsilon_\theta$:

- **CNN-based.** A 1D temporal convolution network along the action sequence. The observation features condition each convolution layer with FiLM (Feature-wise Linear Modulation).
- **Transformer-based.** The noisy actions are the input tokens of a transformer decoder. The observation features go into each decoder block through cross-attention. Each action token can only attend to itself and to the earlier actions (causal attention).

The CNN works well on most tasks with few changes to its hyperparameters.
But it does not work well when the actions change quickly, for example with velocity commands.
The authors think that temporal convolutions prefer low-frequency signals.
In the experiments with state observations, the transformer is better on complex tasks with fast action changes.
But it is more sensitive to hyperparameters.
The authors recommend the CNN as the first attempt on a new task.

## Speed

Diffusion is slower than one forward pass of a regression policy, because it calls the network $K$ times.
The authors use DDIM, which lets the policy use fewer denoising steps at inference than at training.
With 100 training steps and 10 inference steps, one inference takes 0.1 s on an NVIDIA RTX 3080 GPU.
On the real robots, the policies run at 10 Hz with camera images of 320 × 240 pixels.
On the UR5, a linear interpolation increases the 10 Hz commands to 125 Hz for the robot.
On the Franka Panda, a mid-level controller at approximately 1 kHz follows the commands.

## Results

The authors test Diffusion Policy on 15 tasks from 4 benchmarks, in simulation and on real robots.
The paper reports an average improvement of 46.9% in success rate, when compared with the best earlier methods.

### Simulation

The table gives some results with image observations, from Table 2 of the paper.
Each cell shows the success rate of the best checkpoint and then the average of the last 10 checkpoints.
"ph" means demonstrations from proficient operators, and "mh" means demonstrations from a mix of proficient and non-proficient operators.

| Method | Square ph | Square mh | Transport ph | Transport mh | ToolHang ph | Push-T |
|---|---|---|---|---|---|---|
| LSTM-GMM | 0.82 / 0.59 | 0.64 / 0.38 | 0.88 / 0.62 | 0.44 / 0.24 | 0.68 / 0.49 | 0.69 / 0.54 |
| IBC | 0.03 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.75 / 0.64 |
| Diffusion Policy (CNN) | 0.98 / 0.92 | 0.98 / 0.84 | 1.00 / 0.93 | 0.89 / 0.69 | 0.95 / 0.73 | 0.91 / 0.84 |
| Diffusion Policy (Transformer) | 1.00 / 0.90 | 0.94 / 0.80 | 0.98 / 0.81 | 0.73 / 0.50 | 0.76 / 0.47 | 0.78 / 0.66 |

The difference is largest on the difficult tasks, such as Transport and ToolHang.
With images, the CNN version is better than the transformer version on most tasks.

Two tasks with state observations examine long-horizon multimodality, where the order of the subtasks is free.
In Block Pushing, the robot pushes two blocks into two squares in any order.
The best baseline (BET) pushes both blocks in 71% of the tests, and the transformer version of Diffusion Policy does it in 94%.
In Franka Kitchen, the robot must interact with 4 or more objects.
BET does this in 44% of the tests, and the CNN version does it in 99%.

### Real robots

| Task | Robot | Diffusion Policy | Best baseline | Human |
|---|---|---|---|---|
| Push-T (success) | UR5 | 95% | 20% (LSTM-GMM) | 100% |
| Mug flipping (success) | not given | 90% | 0% (LSTM-GMM) | 100% |
| Sauce pouring (IoU) | Franka Panda | 0.74 | 0.06 (LSTM-GMM) | 0.79 |
| Sauce spreading (coverage) | Franka Panda | 0.77 | 0.27 (LSTM-GMM) | 0.79 |

In the real Push-T task, the policy also continues the task after disturbances.
When a hand covers the camera for 3 seconds, the actions have a small jitter, but the policy continues.
When somebody moves the block during the push, the policy pushes it from the opposite side.
When somebody moves the block after the push, the policy goes back and corrects it.
No demonstration shows this second behavior.

In the sauce tasks, the robot must stay still while the ladle fills, and it must do a periodic spiral motion.
Both behaviors are usually difficult for behavior cloning.

The journal version adds three bimanual tasks with 20 trials each:

| Task | Demonstrations | Success |
|---|---|---|
| Egg beater | 210 | 55% |
| Mat unrolling | 162 | 75% |
| Shirt folding | 284 | 75% |

The authors write that Diffusion Policy worked on these tasks without changes to the hyperparameters.
Most of their work was on the teleoperation and the control system for two arms.
For the egg beater, haptic feedback was necessary: without it, an expert operator failed in all 10 attempts.

## A check with control theory

The paper also gives a simple case that a control engineer can examine.
Consider a linear system with Gaussian noise $w_t$:

$$
s_{t+1} = A s_t + B a_t + w_t
$$

The demonstrations come from a linear feedback policy $a_t = -K s_t$, for example an LQR controller.
For a prediction horizon of one step, the optimal denoiser converges to $a = -K s$.
Thus, Diffusion Policy finds the correct controller.
For a longer horizon, the optimal prediction of a future action is:

$$
a_{t+t'} = -K\,(A - BK)^{t'}\, s_t
$$

To predict this sequence, the policy must also learn the closed-loop dynamics $A - BK$.
Thus, a policy that predicts action sequences must also learn a model of the task dynamics.
(In this section, $A$ is the system matrix and not an action sequence.)

## Limitations

The authors give these limitations:

- Diffusion Policy is still behavior cloning. With bad or insufficient demonstrations, the policy is also bad.
- The computation cost and the latency are higher than for simpler methods such as LSTM-GMM. The action sequences hide some of the latency, but this is possibly not sufficient for tasks that need high-rate control.

The authors suggest faster solvers, new noise schedules and consistency models to decrease the number of denoising steps.

## Diffusion Policy or ACT?

The paper does not compare Diffusion Policy with ACT (Action Chunking with Transformers), from the ALOHA work.
The two methods came out at almost the same time, and both predict sequences of actions.
This comparison is my own analysis, not a result of the paper.

ACT generates a sequence in one forward pass.
It uses a conditional variational autoencoder (CVAE) to model the variation between the demonstrations.
At inference, it overlaps the sequences with temporal ensembling to make the motion smooth.
Diffusion Policy needs $K$ network calls for each sequence, but it can show complex multimodal distributions.

I use these rules:

- **Diffusion Policy** when the demonstrations have much multimodality, for example many operators or many strategies, and the task accepts some latency.
- **ACT** when the compute is limited or the control rate must be high. The demonstrations must also be consistent, for example from one operator with one strategy.

Later VLA models, for example π0 and SmolVLA, use flow matching for their action experts.
Flow matching is related to diffusion, and it also generates action sequences from noise in a small number of steps.
Thus, the ideas of this paper continue in the current models.

The next post is about ACT and ALOHA.
