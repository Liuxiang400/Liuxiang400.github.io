---
title: 'CS336: The Overall Landscape of LLMs'
description: 'A high-level summary of Stanford CS336, covering LLM architecture, parallelism, and scaling laws.'
tags: ['CS336', 'LLM', '大模型系统']
pubDate: '2026-04-08'
---

CS336 consists of five labs that cover several core components of modern LLM systems: **LLM Architecture, Parallelism, Scaling Laws, Data, and Reinforcement Learning**.

Together, these topics provide a useful high-level framework for understanding how modern large language models are designed, trained, and scaled.

## LLM Architecture

The LLM Architecture part starts from the standard Transformer architecture and then introduces several important architectural variants used in modern language models, such as **Linear Attention, Sparse Attention, and Mixture of Experts (MoE)**.

These architectural changes are usually designed to address different bottlenecks.

For example, the computational and memory costs of standard Attention grow rapidly with sequence length. Linear Attention and related approaches attempt to reduce the computational or memory complexity of attention, making long-context processing more efficient.

MoE takes a different approach. Instead of activating the entire model for every token, it routes each token to only a small subset of expert networks. This allows the model to significantly increase its total number of parameters while keeping the amount of computation per token relatively manageable.

In other words, the key idea behind MoE is:

> **Increase model capacity without proportionally increasing the computation required for each token.**

However, the full set of expert parameters still needs to be stored somewhere, so MoE does not eliminate the memory cost associated with the total parameter count.

LLM architecture is also one of the fastest-evolving areas in the field. Beyond the material covered in CS336, technical reports from major open-source models are a good way to keep track of recent architectural developments.

## Parallelism

Parallelism can roughly be divided into two levels: **optimization within a single accelerator** and **parallel computation across multiple accelerators**.

At the single-GPU or single-NPU level, the main concern is kernel optimization.

Techniques such as **tiling, operator fusion, and vectorization** are used to improve hardware utilization and reduce unnecessary HBM memory accesses and kernel launch overhead.

At a high level, kernel optimization is about balancing computation, memory movement, and hardware parallelism.

At the multi-device level, large-scale training and inference rely on several parallelization strategies, including:

* **DP (Data Parallelism)**
* **TP (Tensor Parallelism)**
* **PP (Pipeline Parallelism)**
* Parameter-sharding approaches such as **FSDP** and **ZeRO**

These techniques are largely orthogonal and can therefore be combined. In practice, large training systems often use combinations such as DP + TP + PP.

The fundamental problem they are trying to solve is:

> **When a model can no longer be efficiently executed on a single accelerator, how should its parameters, activations, computation, and communication be distributed across multiple devices?**

## Scaling Laws

Scaling Laws attempt to describe the relationship between model performance and several key variables, including **model size $N$**, **training data size $D$**, and **compute $C$**.

Two classic examples are the **Kaplan Scaling Laws** and the **Chinchilla Scaling Laws**.

Empirically, language-model loss often follows an approximate power-law relationship with model size and dataset size. For example:

$$
L(N) \approx L_\infty + A N^{-\alpha}
$$

and

$$
L(D) \approx L_\infty + B D^{-\beta}
$$

where $N$ represents the number of model parameters and $D$ represents the amount of training data.

Why such stable power-law relationships emerge is still not fully understood. At the moment, they are better viewed as robust empirical observations rather than consequences of a universally accepted theory.

The practical importance of Scaling Laws is that they help answer an important engineering question:

> **Given a fixed compute budget, how should we allocate resources between model size and training data in order to achieve the lowest possible loss?**

Earlier work such as Kaplan et al. suggested scaling model size relatively aggressively. Chinchilla later showed that many large language models were significantly under-trained: under a fixed compute budget, allocating more compute to additional training tokens, rather than simply increasing parameter count, could lead to better performance.

Scaling Laws therefore provide an empirical bridge between **model architecture, dataset size, and computational resources**.

They are particularly useful before launching expensive large-scale training runs, because they can help estimate which model and data configurations are likely to make the most efficient use of a given compute budget.

## After Completing the Course

After completing the course, I now have a comprehensive understanding of the LLM field and can further explore areas that interest me, such as interpretability.
