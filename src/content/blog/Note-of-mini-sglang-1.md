---
title: 'Mini SGLang 代码阅读笔记（一）'
description: 'A introduction to mini sglang'
pubDate: 'April 10 2026'
heroImage: '../../assets/blog-placeholder-2.jpg'
---


# Mini SGLang 代码阅读笔记（一）

> **写在前面**：笔者将尝试阅读 mini sglang 代码，理解推理服务的设计，同时记录下个人的理解。
> 使用 AI 对本文进行润色

## 阅读指南

根据 GPT 老师给我们的开源代码阅读指南：

1. **看 README**（5 min）
2. **跑起来**（10 min）
3. **找入口**（5 min）
4. **画调用链**（20 min）
5. **找核心模块**（10 min）
6. **深入一个点**（1–2 小时）


补充：ZMQ 就是一个轻量级的消息队列库，来帮助个组件的通信。
## README 分析

README 中主要介绍了 mini sglang 的核心特性，这些特性也是我们后续源码阅读的重点：

### 核心特性

- **高性能**：通过先进优化实现最优吞吐和延迟
- **轻量级可读**：代码简洁、模块化、完整类型注解
- **高级优化**：
  - **Radix Cache**：跨请求共享前缀的 KV 缓存
  - **Chunked Prefill**：减少长上下文服务的内存峰值
  - **Overlap Scheduling**：用 GPU 计算隐藏 CPU 调度开销
  - **Tensor Parallelism**：多 GPU 推理扩展
  - **优化内核**：集成 FlashAttention 和 FlashInfer

### 架构文档

惊喜的是，项目提供了详细的架构文档：
- `docs/feature.md`：详细特性说明
- `docs/structure.md`：代码结构分析

## 项目架构分析

### 整体数据流

根据 structure.md 中的架构图，整个程序的数据流向如下：

```
用户请求 → Frontend API → Tokenizer → Scheduler → Model Workers → Detokenizer → 响应
```

### 核心组件

1. **Frontend API**：FastAPI 服务器，处理 HTTP 请求
2. **Tokenizer**：文本 tokenization 处理
3. **Scheduler**：请求调度和批处理
4. **Model Workers**：实际模型推理（支持张量并行）
5. **Detokenizer**：token 转文本输出

## 入口文件夹：server/

入口文件夹包含三个核心文件：
- [args.py](python/minisgl/server/args.py)：参数解析和配置
- [launch.py](python/minisgl/server/launch.py)：服务器启动流程
- [api_server.py](python/minisgl/server/api_server.py)：API 服务器实现

### 1. args.py - 配置管理

**主要功能**：
- 解析命令行参数
- 定义服务器配置
- 管理 ZMQ 通信地址

**核心配置类**：
```python
@dataclass(frozen=True)
class ServerArgs(SchedulerConfig):
    server_host: str = "127.0.0.1"     # API 服务器地址
    server_port: int = 1919           # API 服务器端口
    num_tokenizer: int = 0            # Tokenizer 进程数量
    silent_output: bool = False       # 是否静默输出
```

**通信架构设计**：
- 使用 ZMQ 进行进程间通信
- 定义多个 IPC 地址用于不同组件间通信
- 支持共享或独立的 tokenizer/detokenizer

### 2. launch.py - 启动流程

**核心函数**：`launch_server()`

**启动流程**：
1. **参数解析**：解析命令行参数
2. **进程启动**：创建多进程架构
   - Tensor Parallel 进程（`world_size` 个）
   - Tokenizer 进程（`num_tokenizer` 个）
   - Detokenizer 进程（1 个）
3. **同步等待**：等待所有子进程就绪
4. **API 服务器**：启动 FastAPI 服务器

**多进程架构**：
```python
# 创建 TP 进程
for i in range(world_size):
    mp.Process(target=_run_scheduler, args=(new_args, ack_queue))

# 创建 Detokenizer 进程
mp.Process(target=tokenize_worker, kwargs={...})

# 创建 Tokenizer 进程
for i in range(num_tokenizer):
    mp.Process(target=tokenize_worker, kwargs={...})
```

**同步机制**：
- 使用 `multiprocessing.Queue` 接收子进程就绪确认
- 确保所有进程初始化完成后再开始服务

**Scheduler 启动**：
每个 TP 进程都运行一个 `_run_scheduler` 函数：
```python
def _run_scheduler(args: ServerArgs, ack_queue: mp.Queue[str]) -> None:
    scheduler = Scheduler(args)
    scheduler.sync_all_ranks()  # 同步所有 rank
    scheduler.run_forever()     # 主调度循环
```

### 3. api_server.py - API 服务器

**核心组件**：`FrontendManager`

**主要功能**：
- 管理 ZMQ 通信队列
- 处理用户请求和响应
- 实现 OpenAI 兼容 API

**数据结构**：
```python
@dataclass
class FrontendManager:
    config: ServerArgs
    send_tokenizer: ZmqAsyncPushQueue[BaseTokenizerMsg]    # 发送到 tokenizer
    recv_tokenizer: ZmqAsyncPullQueue[BaseFrontendMsg]     # 从 detokenizer 接收
    uid_counter: int = 0                                   # 用户 ID 计数器
    ack_map: Dict[int, List[UserReply]]                    # 响应缓存
    event_map: Dict[int, asyncio.Event]                    # 异步事件
```

**关键方法**：

1. **用户管理**：
   - `new_user()`：分配唯一用户 ID
   - `abort_user()`：中断用户请求

2. **消息处理**：
   - `listen()`：监听来自 detokenizer 的响应
   - `send_one()`：发送请求到 tokenizer
   - `wait_for_ack()`：等待异步响应

3. **流式响应**：
   - `stream_generate()`：简单生成流式响应
   - `stream_chat_completions()`：OpenAI 格式流式响应
   - `stream_with_cancellation()`：支持客户端断开检测

**API 端点**：

1. **`POST /generate`**：简单生成接口
   ```python
   @app.post("/generate")
   async def generate(req: GenerateRequest, request: Request)
   ```

2. **`POST /v1/chat/completions`**：OpenAI 兼容聊天接口
   ```python
   @app.post("/v1/chat/completions")
   async def v1_completions(req: OpenAICompletionRequest, request: Request)
   ```

3. **`GET /v1/models`**：模型列表接口
   ```python
   @app.get("/v1/models")
   async def available_models()
   ```

**请求处理流程**：
```python
# 1. 创建用户 ID
uid = state.new_user()

# 2. 发送 tokenization 请求
await state.send_one(TokenizeMsg(uid=uid, text=prompt, sampling_params=params))

# 3. 流式返回响应
return StreamingResponse(
    state.stream_with_cancellation(state.stream_chat_completions(uid), request, uid),
    media_type="text/event-stream"
)
```

**流式响应处理**：
```python
async def stream_with_cancellation(self, generator, request: Request, uid: int):
    try:
        async for chunk in generator:
            # 检测客户端断开
            if await request.is_disconnected():
                raise asyncio.CancelledError
            yield chunk
    except asyncio.CancelledError:
        asyncio.create_task(self.abort_user(uid))  # 清理资源
```

**通信模式**：
- **请求路径**：API → Tokenizer（ZMQ PUSH）
- **响应路径**：Detokenizer → API（ZMQ PULL）
- **异步处理**：使用 asyncio 处理并发请求
- **UID 追踪**：每个请求分配唯一 ID 用于追踪

## 核心设计模式

### 1. 多进程架构
- 每个 TP rank 独立进程
- Tokenizer/Detokenizer 独立进程
- 进程间通过 ZMQ 通信
- 避免全局解释器锁（GIL）

### 2. 异步 I/O
- FastAPI 异步端点
- asyncio 事件循环
- 流式响应处理
- 客户端断开检测

### 3. 消息队列
- ZMQ 进行进程间通信
- 生产者-消费者模式
- 异步消息处理
- 请求-响应追踪

### 4. 资源管理
- UID 分配和追踪
- 异步事件同步
- 优雅的请求中断
- 资源清理机制

##  调用链分析

### 请求处理流程
```
1. 用户 HTTP 请求
   ↓
2. FastAPI 端点接收（/generate 或 /v1/chat/completions）
   ↓
3. FrontendManager 分配 UID
   ↓
4. 发送 TokenizeMsg 到 Tokenizer（ZMQ）
   ↓
5. Tokenizer 处理并转发到 Scheduler
   ↓
6. Scheduler 调度模型推理
   ↓
7. Detokenizer 处理输出并发送响应（ZMQ）
   ↓
8. FrontendManager 接收并流式返回给用户
```

### 进程启动流程
```
1. launch_server() 启动
   ↓
2. 解析配置参数（parse_args）
   ↓
3. 创建多个子进程：
   - TP 进程（world_size 个）
   - Tokenizer 进程（num_tokenizer 个）
   - Detokenizer 进程（1 个）
   ↓
4. 等待所有进程就绪（ack_queue）
   ↓
5. 初始化 FrontendManager（ZMQ 队列）
   ↓
6. 启动 API 服务器（uvicorn）
   ↓
7. 开始处理请求
```

### 消息流向
```
Frontend API Server:
  ↓ (ZMQ PUSH) TokenizeMsg
Tokenizer Process:
  ↓ (ZMQ PUSH) Tokenized请求
Scheduler Process (TP ranks):
  ↓ (GPU) 模型推理
  ↓ (ZMQ PUSH) 生成结果
Detokenizer Process:
  ↓ (ZMQ PUSH) UserReply
Frontend API Server:
  ↓ (HTTP SSE) 流式响应
Client
```

---

**下一步计划**：
- [ ] 深入 Scheduler 调度机制
- [ ] 分析 Radix Cache 实现
- [ ] 研究 Tensor Parallelism 实现
- [ ] 探索 Tokenizer/Detokenizer 工作流程