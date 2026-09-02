---

title: 'Mini SGLang Source Code Walkthrough (Part 2)'
description: 'An architectural introduction to Mini SGLang'
pubDate: 'April 11, 2026'
---

## Brief Recap of `server/`

In the previous note, we explored the `server/` module:

* `args.py` handles CLI argument parsing and server configuration, covering parameters such as `model`, `dtype`, `tp-size` (number of GPUs for tensor parallelism), `max-running-req`, `max-seq-len-override` (capping or extending maximum context length), `memory-ratio` (the proportion of GPU VRAM dedicated to the KV cache), `dummy_weight` (initializing models without loading real checkpoints, useful for testing/benchmarking), and `disable_pynccl` (disabling PyNCCL as the communication backend across multi-GPU ranks).
* `launch.py` manages process lifecycle and bootstrap orchestration (spawning workers for Tokenizer, Detokenizer, and TP ranks).
* `api_server.py` manages frontend state and exposes OpenAI-compatible HTTP endpoints for online serving.


## `core.py`

`core.py` defines four foundational abstractions in Mini SGLang:

* **`SamplingParams`**: Defines generation hyper-parameters (temperature, top-p, max tokens, etc.).
* **`Req`**: Represents an individual user request, holding its prompt, states, generated tokens, and its corresponding `SamplingParams`.
* **`Batch`**: Encapsulates a collection of `Req` objects scheduled together, managing whether the current execution pass is in the **prefill** or **decode** phase.
* **`Context`**: Acts as the global execution context, tracking and coordinating all active batches across the engine.

Their relationships follow a hierarchical structure: a `Req` embeds a `SamplingParams` instance; a `Batch` aggregates multiple `Req` instances and tracks phase state; and the global `Context` supervises all concurrent batches.

---

## Tokenizer Subsystem

The `server/` layer acts as the entry point, invoking `tokenize_worker` to drive `tokenize.py` and `detokenize.py`.

### `tokenize_worker` Signature

```python
def tokenize_worker(
    *,
    tokenizer_path: str,                    # Model path: loads the tokenizer
    addr: str,                              # Ingress address: listens for messages from the scheduler
    create: bool,                           # Whether to bind or connect the ZMQ socket
    backend_addr: str,                      # Backend address: dispatches inference requests to the scheduler
    frontend_addr: str,                     # Frontend address: forwards decoded results to the API server
    local_bs: int,                          # Local batch size: optimizes batch processing
    tokenizer_id: int = -1,                 # Tokenizer worker ID: used for logging and tracking
    model_source: str = "huggingface",
    ack_queue: mp.Queue[str] | None = None, # Confirmation queue: notifies the master process upon ready
) -> None:

```

The worker body initializes ZMQ IPC channels, loads the Hugging Face tokenizer, classifies incoming messages, and orchestrates two-way message routing between the frontend API and the inference backend.

### `tokenize.py` vs. `detokenize.py`

* **`tokenize.py`**: Handles inbound text tokenization, converting raw prompt strings into input token IDs.
* **`detokenize.py`**: Decodes generated token IDs into strings. Detokenization is significantly more complex than tokenization because multi-byte UTF-8 sequences (e.g., emojis, Chinese characters) or BPE merges may span across multiple generated tokens. It relies on a heuristic algorithm (`find_printable_text`) alongside tracking structures like `read_ids` and `surr_ids` (surrounding context IDs) to ensure valid character boundaries while streaming back incremental text diffs.

---

## `Scheduler`

The `Scheduler` is the core orchestrator of Mini SGLang, responsible for scheduling active `Req` objects and managing compute and hardware resources (GPU memory, KV cache blocks).

A quick inspection of the `scheduler/` directory reveals that it oversees caching policies, async I/O, and decoding loops.

### Configuration: `config.py`

`SchedulerConfig` extends `EngineConfig`, inheriting fundamental cluster and model properties like `model_path` and `tp_info` (Tensor Parallelism setup) while adding scheduler-specific controls:

* **`max_extend_tokens`**: Restricts the maximum number of tokens processed in a single chunked prefill pass, breaking long-context inputs into chunks to avoid out-of-memory (OOM) spikes.
* **`cache_type`**: Determines the KV cache management strategy (e.g., `radix` for prefix-sharing via a radix tree; `lru` for least-recently-used eviction).
* **`offline_mode`**: Toggles offline benchmarking vs. online serving. In online mode, inter-process communication (ZMQ) and network socket polling are active.

### Engine Core: `scheduler.py`

#### Initialization (`__init__`)

Sets up memory pools, KV cache allocators (e.g., RadixCache), model execution runners, and internal scheduling queues.

#### `overlap_loop` vs. `normal_loop`

Mini SGLang implements an **overlap scheduling loop** to maximize GPU utilization:

* **`normal_loop` (Sequential)**: The CPU constructs the batch, dispatches the forward pass to the GPU, blocks until GPU execution finishes, and only then processes token generation and scheduling. This leaves the GPU idle during CPU post-processing and scheduling.
* **`overlap_loop` (Pipelined)**: Overlaps CPU scheduling overhead with GPU computation. While the GPU executes the forward pass for step $N$, the CPU concurrently processes the results of step $N-1$ and prepares step $N+1$.

#### Key Methods

* **`process_last_data`**: Handles decoding outputs from the previous forward step. Under overlap scheduling, because the CPU prepares the next batch before the current step's outputs are finalized, extra bookkeeping (such as tracking `finished_reqs`) is required to avoid redundant scheduling or off-by-one forward steps on terminated requests.
* **`_scheduler_next_batch`**: Implements batch selection logic, typically giving priority to prefill/extend phases to admit new requests before filling remaining slots with ongoing decode steps.
* **`_forward`**: Triggers the actual model forward pass across worker ranks using FlashAttention or FlashInfer kernels.