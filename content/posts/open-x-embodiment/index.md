---
title: "Open X-Embodiment: one dataset for many robots"
date: 2026-12-20
draft: false
tags: [physical-ai, paper-notes, datasets, robot-learning]
summary: "My notes on the Open X-Embodiment paper. Many labs put their robot data together, and one model learns from all of it. Robots with little data get the most benefit."
toc: true
aiAssisted: true
paper:
  title: "Open X-Embodiment: Robotic Learning Datasets and RT-X Models"
  authors: "Open X-Embodiment Collaboration"
  authorsNote: "294 authors from 21 institutions"
  year: 2023
  url: "https://arxiv.org/abs/2310.08864"
  links:
    - name: "Project page"
      url: "https://robotics-transformer-x.github.io/"
  license: "CC BY 4.0"
  bibtex: "cite.bib"
---

## About this series

I study Physical AI: machine learning for robots that operate in the physical world.
I read one paper at a time, and I write one post for each paper.
Each post gives my notes, my interpretation and my open questions.
Later, I will do experiments with an SO-ARM101, a low-cost open-source robot arm.

This first post is about data.
Before a robot can learn a skill, somebody must collect the data for that skill.

## The problem: robots do not have an internet

Language models and vision models learn from internet-scale data.
This data is very large and very diverse.
Robot learning does not have a data source of this type.
Each lab records demonstrations with its own robot, in its own scenes and for its own tasks.
Thus, each dataset is small, and a policy that learns from one dataset usually works on one robot only.

In computer vision and in language processing, a general model that learns from diverse data is frequently better than a specialist model.
The authors examine if this is also true for robot manipulation.
Their question is: can one policy learn from the data of many different robots and become better on each robot?
If the answer is yes, the data of one lab can help the robots of all labs.

## The dataset

The Open X-Embodiment (OXE) dataset combines 60 robot datasets from 34 robotics research labs.
All these datasets existed before the project.
Teams from 21 institutions are part of the collaboration.
The dataset has these properties:

- More than 1 million real robot trajectories.
- 22 robot embodiments, from single arms to bimanual robots and quadrupeds.
- 527 skills and 160,266 tasks.

All the datasets use the [RLDS](https://arxiv.org/abs/2111.02767) format.
RLDS keeps the episodes in serialized TFRecord files.
It can keep different action spaces and different input modalities, for example many RGB cameras, depth cameras or point clouds.

The data is not balanced.
The Franka arm occurs in more datasets than any other robot, thus the Franka data has the largest diversity of scenes.
But the most trajectories come from a small number of large datasets for the xArm and the Google Robot.
Most skills are in the pick-and-place family.
Skills such as wiping and assembly are less frequent.

## Standardization and its cost

RLDS can keep each dataset in full, but the RT-X models use only a small part of this data.
For the models, the authors make these simplifications.

**Observations.**
The model gets a short history of images and a language instruction.
The authors select one canonical camera view from each dataset and change its size to a common resolution.

**Actions.**
The model predicts a 7-dimensional action for the end effector.
An eighth dimension tells the robot to stop the episode.

$$
a_t = \left(x,\ y,\ z,\ \text{roll},\ \text{pitch},\ \text{yaw},\ g\right)
$$

In this vector, $g$ is the gripper opening.
Each value is a position or a velocity, absolute or relative, as in the original control scheme of each robot.
The authors do not align the coordinate frames across the datasets.
If a robot does not use a dimension, the value of that dimension is zero.

**Tokens.**
The authors normalize the actions of each dataset separately.
Then they divide each of the 8 dimensions into 256 uniform bins, and the model predicts one bin for each dimension.
For a dimension with the limits $a_{\min}$ and $a_{\max}$, a uniform discretization gives the bin index $k$:

$$
k = \min\left(255,\ \left\lfloor 256 \cdot \frac{a - a_{\min}}{a_{\max} - a_{\min}} \right\rfloor\right)
$$

This design has an important result.
The same action vector can cause very different motions on two different robots.
The model must find what an action means from the camera image.
The image shows which robot the model controls.

The standardization gives scale, but each dataset loses some of its information.
The model input has no proprioception, for example no joint positions.
The model also does not use the other cameras, the depth data or the force data that some datasets have.

## The models: RT-1-X and RT-2-X

The authors train two models on the same robot data mixture:

- **RT-1-X** uses the architecture of [RT-1](https://arxiv.org/abs/2212.06817), a Transformer with 35 million parameters.
  It learns only from robot data.
- **RT-2-X** uses the RT-2-PaLI-X variant of [RT-2](https://arxiv.org/abs/2307.15818), with 55 billion parameters.
  This vision-language model has a ViT image encoder and a UL2 language model, and it starts from pre-training on web data.
  The authors fine-tune it on approximately equal parts of web data and robot data.

The robot data mixture is smaller than the full OXE dataset.
It has 12 datasets from 9 manipulators, because the dataset continued to grow after the experiments.
At inference, each model runs at the control rate of its robot, from 3 Hz to 10 Hz.

## Result 1: robots with little data get the most benefit

The authors test RT-1-X on five domains with small datasets.
They compare it with two baselines:

- The **Original Method**: the model of the dataset creators, trained only on that dataset.
- **RT-1**, trained only on that dataset.

RT-1-X is better than the Original Method on 4 of the 5 domains.
Its mean success rate is 50% higher than the mean success rate of each baseline.
RT-1 and RT-1-X have the same architecture.
Thus, the increase comes from the data of the other robots, not from a better model.

## Result 2: robots with much data need a larger model

The authors also test on two domains with large datasets: Bridge on the WidowX arm, and the RT-1 data on the Google Robot.
The table shows the success rates from the paper.

| Evaluation | Robot | Original Method | RT-1 | RT-1-X | RT-2-X (55B) |
|---|---|---|---|---|---|
| Bridge, IRIS (Stanford) | WidowX | 13% | 40% | 27% | 50% |
| Bridge, RAIL Lab (UC Berkeley) | WidowX | 13% | 30% | 27% | 30% |
| RT-1 paper, 6 skills (Google) | Google Robot | – | 92% | 73% | 91% |

In these domains, RT-1-X is worse than RT-1 that learns only from the data of its own robot.
The authors explain this as underfitting: the small model does not have sufficient capacity for the diverse data.
RT-2-X is equal to RT-1 or better in two of the three evaluations, and it is almost equal on the Google Robot.

A simple interpretation is "more data from more robots always helps".
The result is more precise than that.
Data from other robots helps a robot with much data only when the model has sufficient capacity.
When the data becomes more diverse, the model must also become larger.

## Result 3: skills move from one robot to another

The most important test is about emergent skills.
The authors evaluate RT-2-X on the Google Robot with tasks that are not in the Google Robot data.
These tasks use objects and skills that occur only in the Bridge data, which comes from a different robot, the WidowX.
Many tasks examine spatial relations, for example "move apple near cloth", "move apple on cloth" and "move apple between can & orange".
A small change in the preposition must change the motion of the robot.

| Model | Emergent skills | Generalization |
|---|---|---|
| RT-2 (55B), Google Robot data only | 27.3% | 62% |
| RT-2-X (55B), full robot data mixture | 75.8% | 61% |
| RT-2-X (55B), all robot data except Bridge | 42.8% | 54% |

RT-2-X is approximately 3 times better than RT-2 on the emergent skills.
When the authors remove the Bridge data, the success rate decreases from 75.8% to 42.8%.
This controlled comparison shows that a large part of the new skills comes from the data of the WidowX.
For unseen objects and unseen backgrounds (the "Generalization" column), RT-2 and RT-2-X are almost equal.

The paper also gives ablations with a 5-billion-parameter RT-2-X:

- **Image history.** With a history of 2 images, the success rate on emergent skills is 44.4%. Without history, it is 14.5%.
- **Web pre-training.** A 5B model that starts from random weights gets 0%. Web pre-training is necessary for large models.
- **Co-fine-tuning.** Fine-tuning on robot data only gives 48.7%, and co-fine-tuning with web data gives 44.4%. The authors think that the robot data is now sufficiently diverse.
- **Model size.** The 55B model without image history gets 75.8%. The 5B model with a history of 2 images gets 44.4%. The two models differ in size and in history, thus the comparison is not fully controlled. But the larger model is better, although it does not get the help of the history.

### What transfers between robots

The paper does not explain exactly what transfers, but the results give some indications.
The action spaces are not aligned, thus the model cannot copy motor commands from one robot to another.
My interpretation is that the transfer is mostly visual and semantic.
The model learns objects, words and spatial relations.
It also learns how these relate to the motion of an end effector in the image.
The web data tells the model what words and objects are.
The data from other robots connects these words and objects to physical tasks.

## Limitations

The authors give these limitations:

- The experiments do not include robots with very different sensors or actuators.
- The experiments do not examine the generalization to new robots.
- The paper does not give a rule that tells when transfer between robots is positive and when it is not.

I add two observations.
First, all the evaluation robots are also in the training mixture.
Second, in the domains with large datasets, the data of other robots does not always help.
On the RAIL Lab evaluation, RT-2-X and RT-1 have the same success rate, and on the Google Robot, RT-2-X is 1 point lower.
The paper reports 3,600 evaluation trials in total, but it does not give the number of trials for each table cell.

The next paper in this series is Diffusion Policy.
It is about a different problem: what to do when there are many correct ways to do a task.
