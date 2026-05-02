---
title: 'Mini SGLang 代码阅读笔记（二）'
description: 'A introduction to mini sglang'
pubDate: 'April 11 2026'
heroImage: '../../assets/blog-placeholder-4.jpg'
---

# Mini SGLang 代码阅读笔记 (二)

## 简单回顾一下 server/

args 负责参数解析，包括 model、dtype、tp-size(几张卡并行)、max-running-req、max-seq-len-override(?)、memory-ratio(供 KV cache 的 GPU memory 比例)、dummy_weight(?)、disable_pynccl(nccl 是多卡并行的信息沟通通道)等一堆参数,launch 负责启动进程（tokenizer、detokenizer）, api_server 负责前端信息管理以及提供 openai 兼容的接口（支持 online 推理）。

## core.py

core.py 中定义了四个非常重要的类 :

* SamplingParams
* Req
* Batch
* Context
这四个类的关系分别是 Req 使用 SamplingParams (每条请求都有对应的采样参数), Batch 使用 Req (批次对应多个请求)，同时管理是处于 prefill or decode 阶段, Context 是全局的，会管理所有 batch

## Tokenizer

server 作为这部分的入口文件，提供tokenize_worker 调用 detokenzier.py和tokenize.py。

tokenize_worker 的细节是
```python
def tokenize_worker(
    *,
    tokenizer_path: str,        # 模型路径：加载分词器
    addr: str,                  # 接收地址：监听来自调度器的消息
    create: bool,               # 是否创建ZMQ socket
    backend_addr: str,          # 后端地址：发送推理请求给模型
    frontend_addr: str,         # 前端地址：发送结果给用户
    local_bs: int,              # 本地批次大小：批处理优化
    tokenizer_id: int = -1,     # 分词器ID：日志标识
    model_source: str = "huggingface",
    ack_queue: mp.Queue[str] | None = None,  # 确认队列：启动完成通知
) -> None:
```
其函数体实现的是搭建通信队列，加载分词器，然后对信息进行分类处理，发送给前后端。

detokenize.py:
实现 detokenizaiton , 但是比 tokenization 要复杂的多，需要启发式算法 (find_printable_text),同时需要 read_ids、surr_ids 来确保解码正确，因为流式输出中输出的 token 需要上下文才能正确解码，但是只需要输出增量的内容

tokenize.py:
实现对 msgs 的tokenization

## Scheduler
`Scheduler`是 `minisglang`中的核心内容，负责调用 `request`,负责资源管理（如 gpu、memory）。
看一眼 sheduler 目录，可以发现 `Scheduler`需要负责管理 `cache`，`io`,`decode`这些。
我们先读一下 `config.py`,了解一下 `SchedulerConfig` 大体的设计，`SchedulerConfig`继承 `EngineConfig`,拥有 `EngineConfig`的 model_path、tp_info属性，也拥有自己的 `max_extend_tokens`等属性.
`max_extend_tokens`限制单次 prefill 处理多少 token , 分批处理过长输入； `cache_type`意味管理缓存的方式， `radix`是共享前缀， `lru`淘汰最久没用的，`offline_mode`影响使用方式， online需要启动进程通信、网络监听。
然后读一下 `scheduler.py`本体。
`__init__`函数初始化各种资源调度，
然后是重点的 `overlap_loop`的函数设计，有效提高了GPU资源利用率.GPU前向计算，CPU处理结果。对比 `overlap_loop`和`normal_loop`的设计，就可以发现 `noraml_loop`是 `ongoing data`在被 gpu 处理后，然后传到 cpu,就造成了浪费.
`process_last_data`函数处理decode,还需要注意一些细节设计，比如 `finished_reqs`防止重复处理。（overlaploop 的缺陷）。
`_scheduler_next_batch`支持 prefill优先。
`_forward`前向处理。