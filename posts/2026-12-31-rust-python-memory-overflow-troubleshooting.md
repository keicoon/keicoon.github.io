---
title: "Rust·Python 메모리 오버플로(OOM) 실전 트러블슈팅과 글로벌 방어 설계"
date: 2026-12-31
category: troubleshooting
type: article
summary: "무한 루프 테스트가 메모리를 고갈시킨 Rust 사고, 맥북을 재부팅시킨 Python 메모리 폭주와 글로벌 감시기(sitecustomize.py + libproc ri_phys_footprint) 도입, 그리고 RTX 2080 Ti(11GB)·WSL(27GB) 환경의 ComfyUI/PyTorch VRAM·RAM·스왑 방어 설계를 실측과 코드로 정리한다."
tags: ["troubleshooting", "oom", "rust", "python", "pytorch", "cuda", "memory", "automation"]
---

AI 에이전트와 함께 게임 엔진 테스트(Rust)와 로컬 도트 생성 파이프라인(Python/ComfyUI/PyTorch)을 병렬로 돌리다 보면, 가장 자주 컴퓨터를 멈추게 만드는 원인이 **메모리 오버플로(OOM)**다.

두 언어에서 터지는 메모리 문제는 크게 **세 가지 양상**으로 나타났다.
- **Rust**: 코드가 안전해도 **논리적 무한 루프 + 누적 할당(`String`, `Vec`)** 하나면 몇 초 만에 시스템 RAM을 다 먹는다.
- **Python (macOS 로컬 스크립트·수치 연산)**: 잘못된 배열 할당이나 루프 한 번으로 **압축 메모리까지 폭발해 맥북 자체가 재부팅**되는 사고가 일어났다.
- **Python (GPU/ML, ComfyUI/PyTorch)**: 루프가 정상이어도 **CUDA 할당자 호환성, 고해상도 중간 텐서, 연속 실행 시 캐시 누적** 때문에 VRAM(11GB)과 WSL RAM(27GB)·스왑이 한계까지 찬다.

실제로 겪은 이 세 축의 이슈와, 지침 대신 **시스템이 직접 멈추게 만든 글로벌 방어 구조**를 정리한다.

---

## 1. Rust: 종료되지 않는 테스트 루프와 시스템 메모리 고갈

### 증상과 원인
2026-12-29, 스토리 분기가 길어지며 종료 조건이 맞지 않게 된 테스트가 `cargo test` 안에서 멈추지 않고 계속 돌았다. 반복문에 상한이 없었고, 매 스텝마다 출력 로그를 `String`에 계속 이어 붙이면서 **호스트 메모리를 통째로 고갈**시켰다.

핵심 교훈은 단순했다. **"지금 끝나는 반복도 데이터가 바뀌면 끝나지 않을 수 있다."**

### 해결 1: 코드 레벨 — 상한 없는 `loop` / `while` 금지
테스트·봇·밸런스 시뮬레이션에서 게임을 진행시키는 모든 반복문에 명시적 횟수 상한을 두고, 초과 시 조용히 빠져나오지 않고 **실패 위치와 함께 즉시 `panic!`** 시키도록 규칙화했다.

```rust
for _ in 0..10_000 {
    if game.step() == Done {
        return;
    }
}
panic!("{level}: does not end"); // 어디서 멈췄는지 남긴다
```

### 해결 2: 러너 레벨 — `scripts/limited.py`로 `cargo` 프로세스 4GB 상한 강제
문서에 "조심하자"고 적어두는 것만으로는 에이전트가 생성한 모든 테스트를 막을 수 없다. `.cargo/config.toml`의 러너 훅을 이용해 **`cargo test`, `cargo run`, `cargo bench`가 띄우는 모든 바이너리를 감싸는 Python 래퍼(`limited.py`)**를 적용했다.

```toml
# .cargo/config.toml
[target."cfg(unix)"]
runner = ".cargo/limited.py"
```

`limited.py`의 핵심 동작은 다음과 같다.

1. **0.2초 간격으로 프로세스 트리 RSS 감시**: `ps -axo pid=,ppid=,rss=,comm=`로 대상 프로세스와 자식 프로세스 전체의 RSS(KB)를 수집한다.
2. **합산이 아닌 단일 프로세스 최대값으로 판정**: 병렬로 여러 컴파일러나 워커가 뜨는 정상 상황을 오탐하지 않기 위해 `max(all_of_it)`만 4GB(`4 * 1048576` KB) 상한과 비교한다.
3. **초과 시 트리 전체 `SIGKILL` + 종료 코드 `137`**: 프로세스가 죽지 않고 버티지 못하게 `SIGKILL`로 즉시 끝내고, 어느 프로세스가 몇 GB를 먹었는지 stderr에 출력한다.
4. **자가 검증(`--self-test`) 내장**: 실제로 메모리를 무한히 늘리는 파이썬 프로세스와 손자 프로세스(중첩 실행)를 띄워 둘 다 `137`로 끊는지, 정상 종료 코드(`3`)와 `SIGTERM` 신호는 그대로 보존하는지 테스트한다.

운영 규칙도 명확히 고정했다.
- `cargo`를 거치지 않고 `./target/release/examples/sim`처럼 직접 띄우는 바이너리는 `python3 scripts/limited.py ./target/...`로 감싼다.
- `137`로 종료되면 **상한부터 올리지 않고** 무한 루프와 계속 커지는 `Vec`/`String`부터 찾는다. 정말 필요한 실행에 한해서만 `HWE_MEMORY_LIMIT_GB=8`처럼 일회성으로 올린다(`0`으로 끄는 것은 금지).

> **보너스 (디스크 폭주 방어):** Rust는 메모리뿐 아니라 `target/` 디스크도 빠르게 찬다(실측: 새로 빌드하면 1.4GB인 게임이 6일 만에 15GB). `Cargo.toml`에 `[profile.dev] debug = "line-tables-only"`를 넣어 파일·줄 번호는 유지하면서 빌드 폴더 크기를 약 30% 줄였고, 5GB 초과 시 `cargo clean`을 권장하도록 검증 스크립트에 경고를 넣었다.

---

## 2. Python (macOS 로컬): 맥북 재부팅을 부른 할당 버그와 글로벌 감시기 도입

### 증상과 원인
2026-12-31, macOS에서 돌던 Python 작업이 **메모리를 폭주시키며 맥북 전체가 재부팅**되는 사고가 발생했다.

초기에는 Rust(`cargo`) 쪽에만 4GB 감시기가 걸려 있었고, `python3`로 직접 돌리는 스크립트나 `numpy`·이미지 처리 코드는 아무런 제한 없이 실행되는 사각지대였다. 게다가 macOS에서는 `ps`의 RSS만으로 프로세스를 감시하면 **압축 메모리(Compressed Memory)**가 제대로 반영되지 않아, 실제로는 이미 시스템이 버티기 힘든 수준까지 메모리를 쓰고 있는데도 뒤늦게 감지하는 문제가 있었다.

### 해결: Rust와 동일한 철학의 글로벌 Python 메모리 감시기 (`~/.local/lib/memlimit`)

Rust의 `~/Repo/.cargo/limited.py`와 함께, macOS 전역에서 실행되는 **모든 Python 프로세스에 자동으로 붙는 감시기**를 구축했다.

```text
python3 / python3.12 호출 (~/.local/bin 래퍼)
  └─ PYTHONPATH에 ~/.local/lib/memlimit 추가 후 실제 인터프리터 exec
       └─ sitecustomize.py 자동 실행 ──▶ limit.start()
            └─ 독립 감시 프로세스 스폰 (`python3 -I -S limit.py <root_pid>`)
                 └─ 0.1초마다 libproc proc_pid_rusage(ri_phys_footprint)로 트리 감시
                      ├─ 단일 프로세스 > 4 GB  ──▶ 트리 전체 SIGKILL
                      └─ 자식 트리 합계 > 10 GB (2.5배) ──▶ 트리 전체 SIGKILL
```

설계상 특히 신경 쓴 포인트는 네 가지다.

1. **RSS 대신 `libproc`의 `ri_phys_footprint` 사용**
   `/usr/lib/libproc.dylib`의 `proc_pid_rusage(pid, RUSAGE_INFO_V0, buf)`(인덱스 9)를 읽어, macOS **활성 상태 보기(Activity Monitor)**가 보여 주는 실제 메모리 점유량(압축 메모리 포함)을 기준으로 판단한다. 이후 Rust용 `~/Repo/.cargo/limited.py`도 똑같이 `ri_phys_footprint` + 단일 4GB / 트리 합계 10GB(2.5배) 이중 상한으로 업그레이드했다.
2. **외부 프로세스(Out-of-process)로 분리**
   C 확장이나 `numpy`의 거대한 배열 할당처럼 GIL을 붙잡고 블로킹되는 호출이 걸리면, 같은 프로세스 안의 감시 스레드도 같이 멈춘다. 그래서 `limit.py`는 `start_new_session=True`, 최소 기동 옵션(`-I -S`), `PYTHONPATH` 제거 상태로 **별도의 감시 프로세스**를 띄워 0.1초마다 폴링한다.
3. **래퍼 + `sitecustomize.py`로 투명한 전역 적용**
   `~/.local/bin/python3`와 `~/.local/bin/python3.12` 래퍼가 `PYTHONPATH`에 `~/.local/lib/memlimit`을 끼워 넣고 실제 인터프리터를 `exec`한다. `sitecustomize.py`는 `MEMORY_WATCHED` 환경 변수로 재귀 실행을 막으며 `limit.start()`를 호출하므로, 에이전트가 즉석에서 실행하는 `python3 -c ...` 명령까지 빠짐없이 보호된다.
4. **자가 검증(`--self-test`)**
   단일 폭주 프로세스(`SIGKILL`), 5개 자식 프로세스의 합계 초과(`SIGKILL`), 정상 소형 프로세스(`exit 3`)를 직접 띄워 감시기가 실제로 동작하는지 검증한다.

```bash
# 필요 시 단일 실행에만 상한 조정 (0으로 끄는 것은 권장하지 않음)
HWE_MEMORY_LIMIT_GB=8 python3 heavy_script.py

# 감시기 동작 자가 검증
python3 ~/.local/lib/memlimit/limit.py --self-test
```

---

## 3. Python (ComfyUI / PyTorch): RTX 2080 Ti(11GB)·WSL(27GB) 메모리 한계

도트 생성 파이프라인(`spritekiln`)을 로컬 데스크톱(**RTX 2080 Ti 11GB VRAM, WSL RAM 27GB**)에서 돌리면서는 전혀 다른 유형의 메모리 이슈가 연달아 나왔다.

### 이슈 A: 두 번째 그림 생성 시 프로세스가 끝나던 문제 (Turing CUDA 할당자)
- **증상**: 첫 번째 워크플로는 정상 동작하지만, 같은 ComfyUI 세션에서 두 번째 그림을 생성하면 비정상 종료되었다.
- **해결**: ComfyUI 기동 옵션에 **`--disable-cuda-malloc`**을 기본으로 추가해 RTX 20(Turing) 세대의 CUDA 메모리 할당자 문제를 우회했다.

### 이슈 B: 해상도 960 및 연속 실행 시 RAM·스왑 고갈
실제 워크플로(`desktop/run.py`)의 측정 스레드가 `/proc/meminfo`와 `nvidia-smi`를 1초마다 기록한 최고치(`peak_gb`)는 다음과 같았다.

| 동작 / 설정 | 시간 | VRAM 최고치 | RAM 최고치 | 스왑 사용 | 비고 |
|---|---|---|---|---|---|
| 걷기 `10b`, `640` | 113초 | 10.5 GB | 18.1 GB | **0 GB** | 안정적 |
| 발차기 `10`, `640` | 109초 | 10.5 GB | 26.5 GB | 1.2 GB | 안정적 |
| 걷기 `10b`, `960` | 254초 | 10.3 GB | 26.9 GB | **3.9 GB** | 2배 이상 느림 |
| 발차기 `10`, `960` | 239초 | 10.3 GB | 26.6 GB | **7.0 GB** | 스왑 거의 포화 |
| 발차기 `10` (`steps/15`, 3동작 연속 끝) | 107초 | — | **27.7 GB** | **5.8 GB** | RAM 한계 도달 |

### 해결 방안: "모델을 바꾸기 전에 파이프라인 격리부터"

1. **적정 해상도 고정 (`960` → `640`)**
   140칸 캐릭터도 `640` 캔버스면 충분했다. `960`은 소요 시간이 두 배로 늘어나고 스왑이 7GB까지 차오르며 시스템 전체를 느리게 만들 뿐이었다.
2. **배타적 GPU 락 + 사전 가용 VRAM 체크**
   `run.py` 시작 시 `~/flux/gpu.lock`에 `fcntl.flock(..., LOCK_EX)`를 걸어 다른 작업과 GPU가 겹치지 못하게 하고, `nvidia-smi`로 **가용 VRAM이 8,500MB 미만이면 실행 자체를 거부(`sys.exit(3)`)**하도록 막았다. 외부 큐(`buildq`)에서도 단독 슬롯(`ALONE`)으로만 돌린다.
3. **실패 시 프로세스 완전 재기동 + 경량 모델 자동 폴백 (`light.json`)**
   원본 모델(Z-Image 12.3GB, Qwen3 4B 8.0GB, FLUX.2 klein 7.8GB, UMT5 11.4GB, Wan 2.2 Q4 9.7GB×2)로 단계가 실패하면, 같은 ComfyUI 세션에서 재시도하지 않고 **프로세스 그룹을 완전히 종료 후 재기동(`stop(); start()`)**해 VRAM·RAM을 비운다. 이후 가벼운 양자화 파일(int8/fp8/Q3)이 준비돼 있으면 자동으로 교체해 한 번 더 시도하는 구조를 갖췄다.
   (실제로는 일곱 단계 모두 원본 모델로 2080 Ti에서 통과해 경량 파일을 받지 않고 버텼다.)
4. **연결 끊김 감지 데몬 스레드로 고아 프로세스 차단**
   MacBook에서 SSH로 원격 데스크톱의 `run.py`를 호출하는 구조라, 중간에 네트워크나 터미널이 끊기면 데스크톱의 ComfyUI가 메모리를 쥔 채 방치될 위험이 있었다. `caller()` 데몬 스레드가 `sys.stdin.read()`로 EOF를 감지하면 즉시 `os.killpg(ui.pid, signal.SIGKILL)`로 ComfyUI 프로세스 그룹을 날려버린다.
5. **후처리(`post.py`)에서 GPU 완전 분리**
   원본 비디오(무손실 WebP)에서 프레임을 다시 뽑고 배경을 지우는 후처리는 `CUDA_VISIBLE_DEVICES=`로 **GPU를 전혀 점유하지 않고 CPU만으로** 5~15초 만에 끝나도록 분리했다.

---

## 정리: 세 환경의 메모리 방어 체크리스트

| 관점 | Rust (테스트·시뮬레이션) | Python (macOS 로컬 스크립트) | Python (로컬 ML·ComfyUI) |
|---|---|---|---|
| 주된 폭주 원인 | 무한 루프 + 누적 `String`/`Vec` 할당 | 잘못된 배열 shape·할당, 무한 루프, 압축 메모리 급증 | CUDA 할당자 버그, 고해상도 텐서, 연속 실행 캐시 누적 |
| 측정 기준 | `libproc` `ri_phys_footprint` (macOS) / RSS | `libproc` `ri_phys_footprint` (압축 메모리 포함) | `nvidia-smi` VRAM + `/proc/meminfo` RAM·스왑 |
| 코드/실행 레벨 방어 | `for _ in 0..MAX` + 실패 위치 `panic!` | `python3` 래퍼 + `sitecustomize.py` 전역 주입 | 적정 해상도(`640`) 고정, 무모델 후처리 CPU 분리 |
| 프로세스 레벨 방어 | `.cargo/config.toml` → `limited.py` (단일 4GB / 합계 10GB) | 독립 감시 프로세스 (`-I -S`, 0.1초, 단일 4GB / 합계 10GB) | `flock` 배타 락, 가용 VRAM `< 8.5GB` 차단, EOF 감지 `SIGKILL` |
| 복구·자가 검증 | `limited.py --self-test` | `limit.py --self-test` | 실패 시 ComfyUI 재기동으로 메모리 반환 + 경량 모델 폴백 |
| 핵심 원칙 | "137이면 상한부터 올리지 말고 루프와 누수부터 본다" | "블로킹 C 호출에 안 막히게 밖에서, 압축 메모리까지 잰다" | "GPU 작업은 반드시 한 번에 하나씩, 끊기면 즉시 정리한다" |
