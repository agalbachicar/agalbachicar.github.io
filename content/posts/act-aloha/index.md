---
title: "ACT and ALOHA: precise skills from low-cost hardware"
date: 2026-12-23
draft: false
tags: [physical-ai, paper-notes, imitation-learning, teleoperation]
summary: "My notes on ACT and ALOHA. A low-cost bimanual teleoperation system collects good demonstrations, and a policy that predicts chunks of actions learns fine skills from only 50 of them."
toc: true
aiAssisted: true
paper:
  title: "Learning Fine-Grained Bimanual Manipulation with Low-Cost Hardware"
  authors: "Tony Z. Zhao, Vikash Kumar, Sergey Levine, Chelsea Finn"
  authorsNote: "Stanford University, UC Berkeley, Meta"
  year: 2023
  venue: "RSS 2023"
  url: "https://arxiv.org/abs/2304.13705"
  links:
    - name: "Project page"
      url: "https://tonyzhaozh.github.io/aloha/"
  license: "arXiv non-exclusive distribution license"
  bibtex: "cite.bib"
---

This is the third post in my notes on Physical AI papers.
The [Diffusion Policy post]({{< relref "/posts/diffusion-policy" >}}) was about how to show many correct actions.
This paper attacks a different problem: small errors that accumulate until the robot fails.
The paper has two parts that work together: ALOHA, a teleoperation system, and ACT, a learning algorithm.

## The problem: fine manipulation with imprecise hardware

Some tasks need millimeter precision.
Examples are to open the lid of a small cup, to put a battery into a slot or to thread a cable tie.
Robots usually do these tasks with expensive arms, accurate sensors and careful calibration.
The authors ask a different question: can learning let low-cost, imprecise hardware do these tasks?

Humans do not have very accurate proprioception, but they do fine tasks with visual feedback.
They see the error and correct it.
The authors use the same principle.
The policy maps camera images directly to joint targets and corrects errors in a closed loop.
For a task such as the cup, a model of the physics for planning is very difficult to make.
A policy that reacts to the position of the cup and the lid is much simpler.

## ALOHA: the teleoperation system

ALOHA (A Low-cost Open-source Hardware system for bimanual teleoperation) has two pairs of arms:

- Two **follower** arms (ViperX, 6 DoF with a parallel gripper, approximately USD 5,600 each) do the task.
- Two **leader** arms (WidowX, approximately USD 3,300 each) are smaller versions of the followers. The operator moves them by hand.

The joints of each follower copy the joints of its leader.
This is joint-space mapping, not task-space mapping.
The authors give these reasons:

- Fine tasks often occur near singularities of a 6-DoF arm. Inverse kinematics often fails there, but joint-space mapping always works within the joint limits.
- Joint-space mapping needs less computation, thus it has less latency.
- The mass of the leader arm prevents fast motions of the operator and decreases small vibrations.

The authors also add 3D-printed parts.
A "handle and scissor" mechanism makes the leader easier to move and gives continuous control of the gripper.
A rubber band partially balances the gravity on the leader, thus an operator can work for more than 30 minutes.
The follower has 3D-printed "see-through" fingers with grip tape.
Four Logitech C922x webcams give 480 × 640 images: one on each wrist, one at the front and one at the top.
Teleoperation and data recording run at 50 Hz.

The full system costs approximately USD 18,000, or USD 20,000 with optional parts such as the cameras.
The paper compares this with a system for two dexterous hands that costs more than USD 400,000.

### Is the hardware a detail or a part of the method?

The low cost is a part of the method.
Learning from demonstrations needs many good demonstrations.
A system that is cheap, easy to repair and easy to use makes the data collection possible.
The quality of the teleoperation is also a part of the method.

In a user study, 6 participants did two precise tasks at 50 Hz and at 5 Hz.
At 5 Hz, the tasks took 62% more time (for example, 33 s instead of 20 s to thread a cable tie).
Thus, a high control frequency is important for fine manipulation, and the policy uses the same 50 Hz.

## Compounding errors

Behavior cloning has a well-known problem: compounding errors.
A small error in one action moves the robot to a state that is a little different from the demonstrations.
In that state, the next action has a larger error, and the robot drifts away from the training distribution.
Fine tasks are very sensitive to this problem, because an error of some millimeters can cause a failure.

The data also has pauses.
Operators stop for a short time in the middle of a task.
A policy that sees only the current state cannot know if it must wait or move.
The correct behavior depends on time, not only on the state.

## Action chunking

The authors take the idea of action chunking from psychology and neuroscience.
People group actions into a chunk and execute the chunk as one unit.
In ACT, the policy predicts the next $k$ actions, not only the next action:

$$
\pi_\theta\left(a_{t:t+k} \mid s_t\right) \quad \text{instead of} \quad \pi_\theta\left(a_t \mid s_t\right)
$$

If the robot executes the full chunk before the next prediction, the policy decides only once every $k$ steps.
This decreases the effective horizon of the task by a factor of $k$.
An episode of 500 steps at 50 Hz with $k = 100$ needs only 5 decisions, not 500.
Thus, there are fewer points where an error can start to accumulate.
A chunk can also include a pause, thus a pause in the data does not confuse the policy.

The paper shows a large effect.
Without temporal ensembling, the mean success rate in simulation increases from 1% with $k = 1$ to 44% with $k = 100$.
With longer chunks ($k = 200$ and $k = 400$), the success rate decreases a little.
At these lengths, the control is almost open loop, and the robot cannot react.
Chunking also helps the baselines: when the authors add chunking to BC-ConvMLP and VINN, both become much better.

## Temporal ensembling

Chunking has a cost.
If the policy gets a new observation only every $k$ steps, the motion can change abruptly at the start of each chunk.
Also, the robot does not react to changes during the chunk.

ACT solves this with temporal ensembling.
The policy predicts a new chunk at each time step.
The chunks overlap, thus for each time step there are many predicted actions.
The robot executes a weighted average of all the actions that the chunks predict for the current time step:

$$
a_t = \frac{\sum_i w_i\, A_t[i]}{\sum_i w_i}, \qquad w_i = e^{-m\, i}
$$

In this equation, $A_t[i]$ is a prediction for time step $t$, and $w_0$ is the weight of the oldest prediction.
The constant $m$ sets how fast new observations change the action: a smaller $m$ gives new predictions more weight.
This is not a usual low-pass filter.
The method averages different predictions for the same time step, not actions of adjacent time steps.
It adds no training cost, but it needs one inference at each step.

My interpretation: with temporal ensembling, the robot gets a new prediction at each step, thus it is not open loop.
But the oldest predictions have the largest weights.
Thus, a new observation changes the action slowly, and the value of $m$ is a trade-off between smoothness and reaction speed.
In the paper, temporal ensembling increases the success rate of ACT by 3.3%.

## The CVAE: a model of human variation

Human demonstrations are noisy.
For the same observation, an operator can use different trajectories.
Operators are also less precise where precision is not important.
ACT trains the policy as a conditional variational autoencoder (CVAE) to handle this variation.

The CVAE has two parts:

- The **encoder** gets the demonstrated action chunk and the joint positions. It compresses them into a "style variable" $z$. For faster training, the encoder does not get the images.
- The **decoder** is the policy. It gets the images, the joint positions and $z$, and it predicts the action chunk.

The training loss has a reconstruction term and a regularization term:

$$
\mathcal{L} = \underbrace{\left\lVert \hat{a}_{t:t+k} - a_{t:t+k} \right\rVert_1}_{\text{reconstruction}} + \beta\, D_{\mathrm{KL}}\!\left(q_\phi\!\left(z \mid a_{t:t+k}, \bar{o}_t\right) \,\middle\|\, \mathcal{N}(0, I)\right)
$$

Here, $\bar{o}_t$ is the observation without the images, and $\beta = 10$ in the paper.
The authors use an L1 loss, not an L2 loss, because L1 gives more precise action sequences.

The encoder is only for training.
At inference, the authors remove it and set $z = 0$, the mean of the prior.
Thus, the policy is deterministic: the same observation always gives the same chunk.

Why does the encoder help if the policy does not use it at inference?
During training, $z$ tells the decoder which "style" the demonstration has.
Thus, the decoder does not need to average different styles into one bad action.
The effect is large.
With human demonstrations in simulation, the success rate decreases from 35.3% to 2% without the CVAE.
With scripted demonstrations, which have no variation, the CVAE makes almost no difference.

## The network

The policy is a transformer:

- A ResNet-18 changes each 480 × 640 image into a 15 × 20 × 512 feature map, thus 300 features for each camera.
- The 1,200 image features, the joint positions and $z$ go into a transformer encoder, with 2D sinusoidal position embeddings.
- A transformer decoder uses cross-attention to the encoder output and predicts $k$ actions.
- Each action is the absolute target position of the 14 joints of the two arms (6 joints and 1 gripper for each arm).

The actions are the joint positions of the **leader** arms, not of the followers.
The PID controllers in the motors apply force from the difference between the target and the actual position.
Thus, the leader positions also contain the force that the operator applies.
The authors also report that absolute target positions work better than changes of the joint positions (delta actions).

The model has approximately 80 million parameters, and it trains from scratch for each task.
The training takes approximately 5 hours on one RTX 2080 Ti GPU.
One inference takes approximately 0.01 s, thus the policy can run at 50 Hz.
The default chunk size is $k = 100$, which is 2 seconds of motion at 50 Hz.

## Results

The authors test 2 simulated tasks and 6 real tasks.
For each real task, they record 50 demonstrations (100 for Thread Velcro).
This is approximately 10 to 20 minutes of data for each task.
The baselines are BC-ConvMLP, BeT, RT-1 and VINN.

| Task | Data | Best baseline | ACT |
|---|---|---|---|
| Cube transfer (sim) | scripted / human | 27% / 1% (BeT) | 86% / 50% |
| Bimanual insertion (sim) | scripted / human | 3% / 0% (BeT) | 32% / 20% |
| Slide Ziploc (real) | human | 0% | 88% |
| Slot Battery (real) | human | 0% | 96% |
| Open Cup (real) | human | 0% (BeT) | 84% |
| Thread Velcro (real) | human | 0% (BeT) | 20% |
| Prep Tape (real) | human | 0% (BeT) | 64% |
| Put On Shoe (real) | human | 0% (BeT) | 92% |

The table gives the success rate of the full task.
In simulation, the values are the mean of 3 seeds with 50 trials each.
On the real robot, there is 1 seed with 25 trials.
For the last four real tasks, the paper compares ACT only with BeT, the best baseline.

The baselines often complete the first subtask, but not the full task.
The authors explain this with compounding errors and with pauses: the baseline robots sometimes stop and do not continue.
All methods are worse with human data than with scripted data, because human data has more variation.

Thread Velcro is the most difficult task.
The success rate decreases by approximately one half at each stage, from 92% to 20%.
The black cable tie has a low contrast with the black table, and it is small in the images.

## Limitations

The authors give these limitations:

- **Hardware.** ALOHA cannot do tasks that need many fingers, high forces or finger nails. Examples are child-proof pill bottles, sealed water bottles and soda cans.
- **Perception and data.** ACT failed to unwrap a candy and to open a ziploc bag that lies flat on the table. The authors think that pre-training, more data and better perception can help.

I add two observations.
First, each real task has only one training seed and 25 trials, thus the real success rates have a large uncertainty.
Second, each policy learns one task from scratch, without language and without pre-training.
Later models, for example Octo and SmolVLA, add pre-training on large datasets.

## ACT and Diffusion Policy

Both papers came out in 2023, within some weeks.
Both predict sequences of actions, and both work at the same problem from different directions.

- ACT focuses on compounding errors and precision. It uses one forward pass, and the CVAE handles the variation during training. At inference, it gives one deterministic chunk.
- Diffusion Policy focuses on multimodal actions. It can sample different modes at inference, but it needs many network calls for each sequence.

The paper does not compare the two methods.
I compare them on the SO-ARM101 in my experiment notes.

The next post is about Octo.
