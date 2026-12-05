---
title: Chapter-33-Fiat-Shamir-in-the-QROM
parent: Part-6-Post-Quantum-Zero-Knowledge
---

# <a id="_top"></a>第 33 章：QROM 中的 Fiat-Shamir

[首页](../index) › [第六部分：后量子零知识](index) › 第 33 章：QROM 中的 Fiat-Shamir

## 本页目录

- [哪些变换能在量子预言机下存活](#which-transforms-survive-the-quantum-oracle)
- [一个 Schnorr 证明：交互式与编译后](#a-schnorr-proof-interactive-and-compiled)
- [随机预言机模型：经典与量子](#random-oracle-models-classical-and-quantum)
- [Fiat-Shamir 编译的三个层级](#three-tiers-of-fiat-shamir-compilation)
  - [带 Fiat-Shamir 的三步 sigma](#three-move-sigma-with-fiat-shamir)
  - [多轮 Fiat-Shamir](#multi-round-fiat-shamir)
  - [基于 FRI 的 SNARK Fiat-Shamir](#fri-based-snark-fiat-shamir)
- [测量并重编程技术](#the-measure-and-reprogram-technique)
- [量子预言机的代价](#cost-of-the-quantum-oracle)
  - [DFMS20 背后的假设，以及 FRI 为何使用专门的界](#hypotheses-behind-dfms20-and-why-fri-uses-a-dedicated-bound)
  - [L4 的运营者决策](#operator-decision-at-l4)
- [第 33 章的终点与第 34 章的接续](#where-chapter-33-ends-and-chapter-34-picks-up)
- [练习](#exercises)
- [参考文献](#references)

一个已部署的、使用 Fiat-Shamir 的后量子零知识系统，处于三个层级之一：三步 sigma 协议（第 1 层）、多轮交互式论证（第 2 层）和基于 FRI 的 SNARK（第 3 层）。三步 sigma 协议有已发表的 QROM 界（Don、Fehr、Majenz 与 Schaffner 2019，下文简称 DFMS19）。多轮交互式论证也有一个，来自其中三位作者（Don、Fehr 与 Majenz 2020，依其前作而标记为 DFMS20）。

在光滑乘法子群上按二折叠的 FRI 与批量 FRI，以及构建于其上的类 Plonk SNARK，具有一个渐近的 QROM Fiat-Shamir 界（Block 等，2023）。它来自把逐轮可靠性（round-by-round soundness）与 Chiesa、Manohar 和 Spooner 针对 Ben-Sasson-Chiesa-Spooner（BCS）变换的 QROM 定理相结合而提升得到。朴素的 FRI 子程序在已部署和接近部署的参数下也有一个经典 ROM 的具体安全性分析（Block-Tiwari 2024）。这两者都没有给出本部分所读生产流水线在其部署参数下的后量子可靠性数值，而能够给出该数值的 QROM 核算仍是未解问题（第 34 章第 5.6 节）。

L4 是第 31 章定义的四层分解中的非交互层。对于通过 Fiat-Shamir 变换把交互式协议编译为非交互证明的系统，L4 意味着随机预言机模型就是分析该编译所依据的哈希函数理想化。第 32 章构建了 L4 所编译的 L2 承诺方案。本章其余部分给出每个层级的 QROM 归约。对前两个层级，它推导出一个挑战宽度：第一个在 DFMS19 之下、并基于协议交互误差的一个前提，第二个在某个规定模型之下，其宽度并非经认证的最小值。对第三个层级，即 FRI，它则不推导任何宽度。

## <a id="which-transforms-survive-the-quantum-oracle"></a>哪些变换能在量子预言机下存活

三层分类对应着具体的已发表结果。对于通过单次随机预言机查询编译的三步 sigma 协议，DFMS19 给出一个 QROM 归约，其可靠性损失与攻击者的量子查询预算成二次关系（Don 等，2019）。对于通过逐轮预言机查询编译的多轮交互式论证，DFMS20 给出的 QROM 归约只有在轮数固定时，其损失才在查询预算上呈多项式：指数随轮数增长，而保持性推论是针对常数轮协议陈述的（Don 等，2020，第 5.2 节）。

对于基于 FRI 的 SNARK，Block 等 2023 证明了 FRI 与批量 FRI 在 QROM 中的一个渐近 Fiat-Shamir 安全性结果（Block 等，2023）。他们证明了 FRI 的逐轮可靠性，并从 Chiesa、Manohar 与 Spooner 的定理（逐轮可靠 IOP 的 BCS 变换在 QROM 中是安全的）得到该 QROM 结果（Chiesa 等，2019）。随后 Block-Tiwari 2024 在经典 ROM 中，于已部署和接近部署的参数设置（Plonky2、stone-prover、SHARP（StarkWare 的共享证明器）、dYdX、Miden、RISC Zero、era-boojum）以及 lambdaworks 库中，审计了不带批量处理的朴素 FRI 的具体安全性。他们报告说，在所调查的集合中，除一个例外（lambdaworks 的可证明目标设置）外，可证明安全性均比猜测安全性低 21 到 63 位（Block &amp; Tiwari，2024）。

在本部分所读的一条生产流水线上，具体的参数化 QROM 核算会把交互式 FRI 可靠性、Fiat-Shamir 损失、默克尔绑定、哈希输出宽度、grinding、递归以及各系统参数选择组合起来，而它正是第 34 章第 5.6 节记录的未解项。

## <a id="a-schnorr-proof-interactive-and-compiled"></a>一个 Schnorr 证明：交互式与编译后

Schnorr 协议是典型的三步 sigma 协议（Schnorr，1991）。将 Fiat-Shamir 变换（Fiat &amp; Shamir，1987）应用于它，是本章 QROM Fiat-Shamir 分析的完整示例。证明者证明自己知道 `Z_n` 中的见证 `x`，使得 `h = g^x mod p`，其中 `g` 与 `h` 是 `g` 所生成的阶为 `n` 的子群中的公开元素。之所以排除零见证 `x = 0`，只是因为它会迫使公钥 `h = 1`，使该关系变得平凡。因此验证者会拒绝 `h = 1`，并在做其他任何事之前先检查 `h^n = 1 mod p`。对于两项检查中任一失败的密钥，都不存在见证；然而当 `h = 1` 时，证明者却能通过每一次挑战，而当 `h` 位于该子群之外时，在本章的玩具群中能在 1013 次挑战中通过 507 次。整个第 33 章中，子群阶都写作 `n`，以便把 `q` 留给后续各节中攻击者的量子查询预算。复用自第 32 章 `toy_kzg` 模块的玩具群有 `p = 2027 = 2 * 1013 + 1`、`n = 1013`，生成元 `g = 4`，它张成 `F_p^*` 中阶为 `n` 的子群。

交互式协议有三步。证明者在 `Z_n` 中均匀选取一个新鲜随机数 `r`，并发送承诺 `a = g^r mod p`。参考实现也从 `[1, n - 1]` 中抽取 `r`，而协议定义并不要求这样做。下面印出的代码块省略了该项检查以及两项密钥检查，而它们诚实生成的密钥都能通过这些检查。验证者在 `Z_n` 中均匀选取一个挑战 `e` 并发送。证明者发送响应 `z = (r + e * x) mod n`。对于通过这两项检查的密钥，验证者当且仅当 `g^z == a * h^e mod p` 时接受。完备性由 `g^z = g^{r + e * x} = g^r * (g^x)^e = a * h^e` 得出。

Fiat-Shamir 编译把验证者的挑战替换为对迄今转录的哈希。编译后的证明者计算 `a = g^r`，然后对建模为随机预言机的哈希函数 `H` 推导 `e = H(pk || a)`，并发送 `(a, z)`。验证者重新计算 `e = H(pk || a)` 并运行同一验证等式。无需任何交互。随机预言机查询对每一方都是本地的。

运营者的决策在于：该部署是否需要非交互性，同时承担继承 QROM 归约损失的代价。

![交互式 Schnorr 转录及其 Fiat-Shamir 编译](../figures/ch33-fig1.svg)

*图 33.1。比较两个面板。在右侧，验证者的随机挑战被替换为对转录前缀的一次随机预言机查询。证明者发送 `(a, z)`，无需任何交互。*

```python
# Block 1: pedagogical slice of
# fiat_shamir_qrom.fiat_shamir.interactive_prove and interactive_verify
# (stdlib only).


PRIME, ORDER, G = 2027, 1013, 4  # toy group reused from Ch 32 toy_kzg


def interactive_prove(sk, challenge, nonce):
    commitment = pow(G, nonce, PRIME)
    response = (nonce + challenge * sk) % ORDER
    return commitment, response


def interactive_verify(pk, commitment, challenge, response):
    lhs = pow(G, response, PRIME)
    rhs = (commitment * pow(pk, challenge, PRIME)) % PRIME
    return lhs == rhs


sk = 123
pk = pow(G, sk, PRIME)
commitment, response = interactive_prove(sk, challenge=456, nonce=789)
print(interactive_verify(pk, commitment, 456, response))
# ==> True
```

本章印出的每个 Python 代码块，在配套仓库中也都是独立文件，位于 `chapter-code/ch33/` 下，每个块一个文件。[附录 C](../appendices/appendix-c-environment-setup) 介绍了克隆与环境运行方式。

第 31 章就从这个协议展开，并在同一个玩具群上展示了它的三条性质。它们是完备性、通过下一段中的抽取实现的特殊可靠性，以及完美的特殊诚实验证者零知识——其模拟转录与真实转录分布完全相同。这三条都是关于通过上述两项检查的密钥的陈述，因为任一项检查失败的密钥都没有可抽取的见证。第三条也是关于按定义（`r` 在 `Z_n` 上均匀分布）的协议的陈述。参考实现的随机数永不为 0，因此其承诺永不为 1，其转录会漏掉每个挑战下唯一那条具有 `a = 1` 的模拟转录。正如第 31 章所解释，那里展示的零知识既未覆盖从 `a` 计算 `e` 的验证者，也未覆盖下面的编译证明——后者的挑战来自一个固定哈希函数。

这是一个公开掷币的三步协议：验证者的消息就是它的随机掷币，此处即挑战 `e`。经典知识可靠性来自重绕抽取：给定两条带 `e_1 != e_2` 的接受转录 `(a, e_1, z_1)` 和 `(a, e_2, z_2)`，见证为 `x = (z_1 - z_2) * (e_1 - e_2)^{-1} mod n`。重绕是一种经典技术，QROM 分析必须替换掉它在预言机一侧的那一半。经典论证记录攻击者的预言机查询，并从决定性的那次查询出发、换一个答案重新运行它。量子攻击者以叠加态进行查询，而 DFMS19 的出发点正是：这类查询无法在不扰动它们的情况下被观察或复制，因此归约无法通过“查看”来找到决定性查询（Don 等，2019，第 1 节）。

## <a id="random-oracle-models-classical-and-quantum"></a>随机预言机模型：经典与量子

经典随机预言机模型（ROM）把一个哈希函数 `H` 视为从 `{0, 1}^*` 到其输出范围的理想化函数。攻击者通过经典查询访问 `H`：提交 `x`，收到 `H(x)`。对于新输入，输出从值域中均匀抽取并缓存；对于重复查询，返回缓存值。ROM 中的安全性证明利用两条性质。归约能看到每一次查询，因此可以在特定点编程预言机以注入挑战。归约可以重绕攻击者，从选定状态出发、针对新的预言机样本重新运行它。

量子随机预言机模型（QROM）通过量子查询授予攻击者预言机访问。对输入寄存器 `|x>` 与响应寄存器 `|y>` 的查询，被映射为 `|x> |y XOR H(x)>`。作用于叠加态 `sum_x alpha_x |x> |y>` 时，它产生 `sum_x alpha_x |x> |y XOR H(x)>`（Boneh 等，2011）。归约无法在不测量的情况下观察查询，而测量会使叠加态坍缩。不可克隆性排除了保留攻击者状态副本的可能，因此经典的“记录—重放”论证——保存状态并从中重新运行攻击者——没有直接的量子对应物。在额外假设下，测量后的重绕仍然可能，下文对 DFMS19 的讨论会陈述这些假设。因此，依赖查询观察或重绕的经典 ROM 证明无法直接移植到 QROM（Don 等，2019；Zhandry，2019）。

两种技术工具取代了经典工具集。测量并重编程技术（DFMS19）测量攻击者的某一次查询，记录输入，在该输入处重编程预言机，并从被测量的输入继续归约（Don 等，2019）。压缩预言机技术（Zhandry）维护攻击者查询叠加态的一种紧凑表示，使归约能够在预言机自身的寄存器中、在攻击者视野之外记录这些查询，而不被攻击者察觉（Zhandry，2019）。早期的 QROM NIZK 构造早于这两种技术，使用量身定制的量子感知模拟器（Unruh，2015）。

## <a id="three-tiers-of-fiat-shamir-compilation"></a>Fiat-Shamir 编译的三个层级

### <a id="three-move-sigma-with-fiat-shamir"></a>带 Fiat-Shamir 的三步 sigma

DFMS19 是带 Fiat-Shamir 编译的三步 sigma 协议的基线 QROM 结果。该定理（非正式地）：设 `Sigma` 是一个挑战空间为 `C`、可靠性误差为 `epsilon` 的三步公开掷币协议。假设 `Sigma` 对静态不诚实证明者是可靠的，且其挑战空间是超多项式大的。这就是 DFMS19 可靠性陈述对该协议的全部要求。下文讨论的面向量子的假设——量子计算唯一响应——属于知识证明陈述，而不属于此界（Don 等，2019）。设 `FS[Sigma]` 为通过值域为 `C` 的随机预言机 `H` 进行的 Fiat-Shamir 编译。那么对于任何至多对 `H` 发起 `q` 次查询的量子攻击者，`FS[Sigma]` 在 QROM 中的可靠性误差上界为

```plaintext
epsilon_qrom <= (2q + 1)^2 * epsilon.
```

该损失是去乘交互式可靠性误差，而不是与之并列相加。DFMS19 把系数渐近地表述为 `O(q^2)`，并附带一个低阶加性余项；DFMS20 把同一陈述收紧为精确的 `(2q + 1)^2`、不含加性项，这就是上面印出的形式（Don 等，2020）。对于交互式可靠性误差至多为 `1 / |C|`（相对于归约所产生的量子证明者）的协议，该界写作 `epsilon_qrom <= (2q + 1)^2 / |C|`，即本章其余部分据以确定参数大小的形式。下文的测量并重编程一节说明了该误差为何必须相对于那个证明者成立。交互式可靠性误差更大的协议，要在更大的数上付出同样的因子。Schnorr 展示了转录与抽取，而它的 `1 / |C|` 是一种知识误差，是另一个不同的概念。

二次的形状是承重的渐近结论，在具体方案的安全性证明内部计算裕度之前，应完整阅读这两处定理陈述。二次项是测量并重编程的归约损失，内在于引理的单次运行。下文的测量并重编程一节会推导它。简而言之：DFMS19 把归约分解为一个混合论证，该论证猜测攻击者的“决定性”查询位置，并用一个新样本替换该位置上的预言机响应。两个 `(2q + 1)` 因子来自混合论证的内部组合数学，而非攻击者的两次独立运行。该因子所乘的交互式可靠性误差是另行确立的（针对量子证明者的协议），不会再乘一次该因子。

“量子计算唯一响应”条件并非支撑重绕抽取的经典特殊可靠性性质的 QROM 对应物，也不是上述可靠性界的假设。DFMS19 把它用于知识证明陈述，并配以另一个独立假设：`t`-可靠性——从任意首条消息 `a` 和 `t` 条对 `t` 个独立均匀挑战的接受响应，能够以高效方式计算出一个见证，除非在挑战上出现可忽略概率的例外。`t`-可靠性是对多个挑战做量化的假设。唯一响应则不对任何数量做量化：它固定承诺与挑战，并对那一对约束响应。

形式上，验证谓词 `V(x, ., ., .)`——将其读作承诺—挑战对与响应之间的关系——必须从响应空间到承诺—挑战空间是*坍缩的*（collapsing）。对于固定的首条消息和挑战，任何量子攻击者都无法分辨对接受响应叠加态是否进行了测量。这严格强于经典要求：对同一首条消息和同一挑战的两条接受响应难以被*找到*。这一强化是承重的而非装饰性的：已知经典的计算版本并不充分（Don 等，2019，第 5 节）。该条件必须在每个具体方案中从底层代数假设加以论证，而不能泛泛假定。

对于在素数阶群上、响应在 `Z_n` 中取规范值的 Schnorr，固定承诺与挑战下的唯一响应在代数上成立。若两条响应 `z_1` 与 `z_2` 都对同一 `(a, e)` 验证通过，则 `g^{z_1} = g^{z_2}`，而在素数阶群中这迫使 `z_1 = z_2 mod n`。每对恰好存在一个接受响应，因而没有可分辨的叠加态，该关系直接就是坍缩的。Schnorr 在背后无需任何计算假设即可满足该条件。知识可靠性同样无需假设：如上面的抽取所示，两条挑战不同的接受转录即可给出见证。建立于离散对数困难性之上的，是该识别方案的安全性：在经典情形下，重绕一个成功的冒充者会得到这样两条转录，从而得到 `h` 的离散对数。

对于基于格的 sigma 协议，情况因方案而异。带中止的 Fiat-Shamir 签名（Fiat-Shamir-with-aborts），如 ML-DSA（标准前的构造是 Dilithium），并不适合朴素的 DFMS19 框架。FIPS 204 为 ML-DSA 的假设所引用的 QROM 处理（美国国家标准与技术研究院，2024，第 3.2 节）是 Kiltz、Lyubashevsky 与 Schaffner 的处理。它处理中止分支，并为一种修改过的 Dilithium-QROM 变体给出了从 Module-LWE 出发的紧归约，该变体的识别方案允许有损密钥。对于 Dilithium 自身的参数——其识别方案没有有损模式——它保留 Module-LWE 假设，并以另一个假设 SelfTargetMSIS 替代有损密钥步骤。于是该确定性方案在 Module-LWE 与 SelfTargetMSIS 共同假设下于 QROM 中是 UF-CMA 安全的（Kiltz 等，2018，第 1.1 节）。

此后 Barbosa 等与 Devevey 等发现了 Kiltz、Lyubashevsky 与 Schaffner 分析中的错误，并给出了修正后的证明（Barbosa 等，2023；Devevey 等，2023）。错误之一是一个缺口（Kiltz、Lyubashevsky 与 Schaffner 已确认），位于该分析从“对看不到签名之攻击者的安全性”到“对选择消息攻击的安全性”这一步（Barbosa 等，2023）。Barbosa 等表明，一旦补上该缺口，Dilithium 所声称的安全级别仍然成立（Barbosa 等，2023）。DFMS19 以另一条路径处理底层格协议：在 SIS 函数的坍缩性假设下将其作为知识证明，且不使用有损密钥（Don 等，2019，第 6.2 节）。

```python
# Block 2: pedagogical slice of fiat_shamir_qrom.fiat_shamir.fs_prove
# and fs_verify (stdlib only).


import hashlib


PRIME, ORDER, G = 2027, 1013, 4  # toy group reused from Ch 32 toy_kzg


class LazyOracle:
    def __init__(self, seed=b""):
        self.seed = seed
        self.cache = {}


    def query(self, x):
        if x in self.cache:
            return self.cache[x]
        digest = hashlib.sha256(self.seed + x).digest()
        value = int.from_bytes(digest, "big") % ORDER
        self.cache[x] = value
        return value


def transcript_bytes(pk, commitment):
    return pk.to_bytes(4, "big") + commitment.to_bytes(4, "big")


def fs_prove(sk, pk, nonce, oracle):
    commitment = pow(G, nonce, PRIME)
    challenge = oracle.query(transcript_bytes(pk, commitment))
    response = (nonce + challenge * sk) % ORDER
    return commitment, response


def fs_verify(pk, commitment, response, oracle):
    challenge = oracle.query(transcript_bytes(pk, commitment))
    lhs = pow(G, response, PRIME)
    rhs = (commitment * pow(pk, challenge, PRIME)) % PRIME
    return lhs == rhs


sk = 42
pk = pow(G, sk, PRIME)
oracle = LazyOracle(seed=b"ch33-demo")
commitment, response = fs_prove(sk, pk, nonce=200, oracle=oracle)
print(fs_verify(pk, commitment, response, oracle))
# ==> True
```

该代码块演示了编译的两条性质。挑战是转录的确定性函数：持有同一预言机的第二个验证者会重新计算出同一挑战与同一验证等式。证明仅由 `(commitment, response)` 组成。挑战通过单次预言机查询从转录重建。

有两点说明让该代码块作为演示保持诚实，而不是作为部署模板。`LazyOracle.query` 把一个 SHA-256 摘要对 `ORDER` 取模，对于任何不整除 `2^256` 的 `ORDER` 都是有偏的；这里的偏差至多为 `1013 / 2^256`，约 `2^-246`，无关紧要。生产环境中的挑战采样会补充一个明确的界：要么在取模前至少哈希 `log_2 |C| + 128` 位，使偏差可证明地低于安全目标；要么使用拒绝采样，它完全均匀。`transcript_bytes` 拼接两个固定宽度 4 字节编码，只有当玩具 `p = 2027` 能放进四字节时才无歧义。生产环境的 Fiat-Shamir 转录必须按用途标签做域分离并按长度定界，使得任何两个不同的证明者消息元组都不会产生相同的字节序列。

### <a id="multi-round-fiat-shamir"></a>多轮 Fiat-Shamir

多轮交互式论证通过逐轮 Fiat-Shamir 查询进行编译。证明者发送消息 `m_1`，推导 `e_1 = H(pk || m_1)`，发送 `m_2`，推导 `e_2 = H(pk || m_1 || e_1 || m_2)`，如此进行共 `r` 轮。本节中 `r` 始终计的是 Fiat-Shamir 验证者—挑战轮数，而非证明者或验证者消息的总数。每条证明者消息都被追加到供下一次预言机查询使用的转录前缀上。最终证明是证明者消息的完整转录。验证者通过把转录重放进预言机来重新计算每一个挑战。

DFMS20 的结果把 DFMS19 分析推广到任意轮数协议（Don 等，2020）。其推论 13 针对一个有 `r` 个挑战轮、挑战集为 `C` 的公开掷币协议，把一个发起 `q` 次查询的 Fiat-Shamir 攻击者转化为一个交互式证明者，其成功概率至少是攻击者的 `r! / (2q + r + 1)^{2r}` 倍，再减去一个在所有陈述上求和为 `r! / |C|` 的加性项。若读作对编译后协议的界，即

```plaintext
Pr[A breaks FS-compiled protocol]
    <= ((2q + r + 1)^{2r} / r!) * Pr[A breaks interactive protocol]
       + (2q + r + 1)^{2r} / |C|.
```

本章用一个规定性的代数模型而非该推论来确定参数大小。该模型保留乘性形状，把系数取整为 `(2q + 1)^{2r}`，并舍弃加性项：

```plaintext
Pr[A breaks FS-compiled protocol] <= (2q + 1)^{2r} * Pr[A breaks interactive protocol].
```

该模型并非对该推论的保守解读，它产生的宽度也不是有定理支撑的充分条件。决定这一点的是被舍弃的项：在 `q = 2^80`、`r = 12` 时，对于有 `2^173` 个元素的挑战集，它约为 `2^1771`，因此按原文陈述的推论，在本节计算的宽度下什么都认证不了。DFMS20 的注 14 针对顺序重复（交互误差为 `1 / |C|^r`）说明了这一点：“与 `1/|C|` 成正比的项使得上述定理给出的界变得平凡。”同一条注指出了补救办法：为每个挑战增加协议所忽略的比特，使加性项中的 `|C|` 增大，而协议自身的可靠性不变。一个想要定理而非模型的部署，会应用该填充，并以协议实际的交互误差实例化推论 13——对于基于 FRI 的协议，该误差并非 `1 / |C|^r`（见下文关于 DFMS20 假设的小节）。模型所保留的是“在 `q` 上多项式、在 `r` 上指数线性”的形状，这是宽度如何随 `q` 与 `r` 缩放所依赖的承重事实，且该形状并非更精细分析所能移除的证明技术产物。同一篇论文给出了一个 Grover 搜索攻击，表明 DFMS19 的二次损失在小常数因子范围内是最优的，而多轮界在仅依赖于轮数的因子范围内是紧的（Don 等，2020）。

因子 `(2q + 1)^{2r}` 把三步的 `(2q + 1)^2` 推广到 `r` 轮：每轮在引理的内部混合论证中增加一对索引猜测，因此指数随轮数线性增长。对于逐轮可靠性误差 `eps_round = 1 / |C|` 在各轮间独立复合并的情形（如 sigma 协议的顺序重复），交互式可靠性误差为 `1 / |C|^r`，模型编译后的界变为 `(2q + 1)^{2r} / |C|^r`。在该模型下，轮数很多的部署会确定 `|C|` 的大小，使 `|C|^r` 超过 `(2q + 1)^{2r}` 的增长。这句话的两半都属于模型：`1 / |C|^r` 是重复协议示例的假设，而非任何具有 `r` 个挑战的协议的性质；而该规则继承了被舍弃的加性项。

代码块 3 演示 DFMS20 归约的经典脚手架：从攻击者的查询中选一个来测量，记录输入，把该输入处的预言机重编程为一个新值，然后重新运行攻击者。第二次运行在被测量输入处的响应，按构造就等于重编程后的值。完整的量子归约并不等价于带有缓存查询日志的两次经典运行。它在一个单次量子模拟器内部使用重编程性质，该模拟器在攻击者首次查询之前就选定一个随机分支和一个测量位置。测量后的量子态无法被克隆以支持字面意义上的“重跑”。该经典代码块说明的是量子证明所建立其上的代数不变量，而非证明本身。

```python
# Block 3: pedagogical slice of the reference implementation's
# measure_and_reprogram.simulate_classical_extraction (stdlib only).


import hashlib


class LazyOracle:
    def __init__(self, modulus, seed=b""):
        self.modulus = modulus
        self.seed = seed
        self.cache = {}
        self.programmed = {}
        self.log = []


    def query(self, x):
        self.log.append(x)
        if x in self.cache:
            return self.cache[x]
        if x in self.programmed:
            value = self.programmed[x]
        else:
            digest = hashlib.sha256(self.seed + x).digest()
            value = int.from_bytes(digest, "big") % self.modulus
        self.cache[x] = value
        return value


    def reprogram(self, x, value):
        if x in self.cache:
            raise ValueError("cannot reprogram a queried point")
        if value < 0 or value >= self.modulus:
            raise ValueError("value outside oracle range")
        self.programmed[x] = value


def adversary(oracle):
    return tuple(oracle.query(t) for t in (b"q0", b"q1", b"q2"))


MODULUS, SEED = 1013, b"mr-demo"
first_oracle = LazyOracle(MODULUS, SEED)
first_output = adversary(first_oracle)


measured_index = 1
measured_input = first_oracle.log[measured_index]
second_oracle = LazyOracle(MODULUS, SEED)
second_oracle.reprogram(measured_input, 777)
second_output = adversary(second_oracle)


print(second_output[measured_index] == 777)
# ==> True
```

该代码块的不变量是：第二次运行在被测量索引处的响应等于重编程后的值。该代码块中的攻击者发出固定的、非自适应的查询调度，因此第一次与第二次运行共享同一查询序列。只有被测量输入处的响应改变。该代码块演示了经典环境下的重编程机制。量子归约并不论证重编程后的预言机与全新预言机不可区分。它关联的是成功概率，如下文测量并重编程一节所述。

### <a id="fri-based-snark-fiat-shamir"></a>基于 FRI 的 SNARK Fiat-Shamir

基于 FRI 的 SNARK 把多轮 Fiat-Shamir 编译、每轮的默克尔承诺，以及在 Reed-Solomon 码上的邻近性间隙论证组合起来（Ben-Sasson 等，2018，2020）。其 L2 构造就是第 32 章推导的那些。L4 编译增加了逐轮的 Fiat-Shamir 挑战，用于折叠证明者承诺的码字。通用的 DFMS20 多轮界在这里并不是可直接套用的合适工具。FRI 的 Fiat-Shamir 编译有一个专门的 QROM 分析，它利用协议结构：证明 FRI 的逐轮可靠性，并用 Chiesa、Manohar 与 Spooner 的定理将其提升进 QROM（Block 等，2023；Chiesa 等，2019）。因此正确的归约损失是 FRI 专属的界，而非与协议无关的 `(2q + 1)^{2r}` 形式。

Block、Garreta、Katz、Thaler、Tiwari 与 Zajac（ASIACRYPT 2023）是针对 FRI 及相关 SNARK 的专门 Fiat-Shamir 安全性分析（Block 等，2023）。该论文证明，FRI 在通过 Fiat-Shamir 变为非交互后，在量子随机预言机模型中是安全的。论文证明了 FRI 的逐轮可靠性，并从 Chiesa、Manohar 与 Spooner 的定理（逐轮可靠 IOP 的 BCS 变换在 QROM 中是安全的）得到该 QROM 结果（Chiesa 等，2019）。它引用该定理而非重新证明（Block 等，2023 中的定理 3.15）。针对 `O(q)` 查询量子攻击者的渐近 Fiat-Shamir 可靠性界，被陈述用于 FRI 与批量 FRI。该分析为 Plonky2 等类 Plonk 协议证明了结果，并为 ethSTARK 与 RISC Zero 作了勾勒，这些协议都在其编译流水线内部调用 FRI。

Block 与 Tiwari（SCN 2024）把该渐近分析带入经典 ROM 中的具体参数范围（Block &amp; Tiwari，2024）。他们审计了已部署和接近部署的参数设置（Plonky2、stone-prover、SHARP、dYdX、Miden、RISC Zero、era-boojum）以及 lambdaworks 库。他们报告说，在所调查的集合中，除一个例外（lambdaworks 的可证明目标设置）外，可证明的非交互 FRI 安全性均比猜测安全性低 21 到 63 位。他们针对约 100 位可证明安全性的参数指南是在不计算 grinding 的情况下得出的，以域大小、消息长度和码率为输入并推导查询次数，发现在 128 位域上不存在可行设置（Block &amp; Tiwari，2024，第 4.3 节）。Block-Tiwari 分析是在经典 ROM 中进行的，而非 QROM。

2025 年最接近的后续工作是 Chiesa 与 Orrù 的 duplex-sponge Fiat-Shamir 构造（Chiesa &amp; Orrù，2025）。它为已部署的基于海绵的 Fiat-Shamir 模式给出了具体的知识可靠性与零知识界，这些界是通用的，而非针对任何部署的参数；该模式是生产 STARK 流水线在通过海绵原语吸收证明者消息并挤出挑战时所使用的转录构造。编译后论证的零知识误差，由底层交互式证明的诚实验证者零知识误差所主导。同一篇论文报告说，不可区分性（对 duplex sponge 和许多其他模式已获证明）本身不足以确立非交互论证的任一性质。

该分析位于经典理想置换模型，而非 QROM，其作者把针对置换叠加查询的安全性列为未解问题（Chiesa &amp; Orrù，2025）。一篇 2026 年的预印本证明了该构造针对可双向访问置换的量子攻击者的自适应零知识，仅当攻击者的建议依赖于置换时，才假设一个亚指数安全的量子伪随机置换（Huang 等，2026 中的定理 11）。它只对三轮协议证明了可靠性（Huang 等，2026 中的定理 19）。作者写道，该证明“可以以额外的重编程为代价扩展到多轮协议”，但他们并未陈述这样的定理或界（Huang 等，2026，§G.1）。因此，像 FRI 这样的多轮编译不在其定理之列，而对截至 2026 年 10 月 19 日记录状况的文献检索，未发现更晚的论文为 duplex-sponge 变换针对量子攻击者证明多轮可靠性。

ethSTARK 文档规定了 80、100 与 128 位安全性的设置，按随机预言机模型计价并计入 grinding 位，其中在固定码率和 grinding 预算下，查询次数与扩域次数是三个目标之间发生变化的部分（Ben-Sasson，2021，第 5.10 节）。

> **注意——部署参数的 QROM 核算尚待完成**
>
> Block 等 2023 的 QROM 界是渐近的，覆盖的是在域的光滑乘法子群上按二折叠的 FRI，这就把 Stwo 的圆环 FRI 以及 Stone 与 Boojum 所用的更大折叠排除在外。其假设还包括一个码率条件，而该论文自己的演算参数就违反了它，因此它是否能达到已部署的码率仍是未解问题。上述结果均未给出 FRI 在部署参数下的后量子可靠性数值，而对于本部分所读的生产 FRI 流水线、能够给出该数值的 QROM 核算也同样是未解问题。第 34 章第 5.6 节记录了该检索、其范围与日期。

## <a id="the-measure-and-reprogram-technique"></a>测量并重编程技术

测量并重编程引理是本章 DFMS19 与 DFMS20 界所依赖的核心 QROM 归约。DFMS19 的陈述（为本章非正式复述）：设 `A` 是一个至多对随机预言机 `H: X -> Y` 发起 `q` 次查询的量子算法。设 `V` 是 `X * Y` 中数对 `(x, y)` 上的一个二元谓词。DFMS19 定理 2 把 `A` 输出满足 `V` 的数对 `(x, H(x))` 的概率，界定为某测量并重编程采样器产生满足 `V` 的 `(x_star, y_star)` 之概率的若干倍。

DFMS20 定理 2 的模拟器运行 `A` 并测量其 `q + 1` 次查询之一，最终输出计作一次查询。它以概率 `2 / (2q + 1)` 选择每一次实际查询，以概率 `1 / (2q + 1)` 选择最终输出，即在 `2q + 1` 个“位置—分支”对中均匀选择。被测量的输入是 `x_star`。第二阶段接收 `Y` 中一个新鲜均匀的 `Theta`，根据分支用原预言机或用将 `x_star` 重编程为 `Theta` 的预言机来回答被测量查询，用重编程后的预言机回答之后每一次查询，并输出 `A` 所输出的任何东西——一个可能为量子的 `z`。对于任意谓词 `V`，该界为

```plaintext
Pr[V(x, H(x), z)] <= (2q + 1)^2 * Pr[V(x_star, Theta, z)].
```

对于三步协议，该归约损失为 `(2q + 1)^2`。DFMS19 以渐近的 `O(q^2)` 系数和可忽略的加性余项证明该界；DFMS20 去掉余项并精确固定系数，这就是上面印出的形式（Don 等，2020）。当 `Pr[V(x_star, Theta, z)]`——即一个本身为量子的交互式证明者的成功概率——被针对此类证明者确立的交互式可靠性误差 `1 / |C|` 所界定时，该因子去乘它，得到上文针对三步 sigma 层陈述的 `(2q + 1)^2 / |C|` 界。

运营者的决策在于：候选部署属于三个层级（三步、多轮、基于 FRI）中的哪一个，从而适用哪个已发表的界。

![测量并重编程的归约路径](../figures/ch33-fig2.svg)

*图 33.2。看最下面一行。归约带着一个分支选取 `q + 1` 个查询位置之一，把被测量输入处的预言机重编程为一个新鲜的 `Theta`，并继续运行攻击者。其第一阶段产出一个经典的 `x*`，第二阶段返回攻击者返回的任何东西——一个可能为量子的 `z`——随后谓词针对 `Theta` 对它求值。`(2q + 1)^2` 因子关联的是两个成功概率，而非描述一对经典结果。*

`(2q + 1)^2` 因子内在于引理的单次运行。DFMS19 的证明把归约分解为一个混合论证。混合论证猜测攻击者的“决定性”查询位置，并把该位置上的预言机响应替换为一个新样本。两个 `(2q + 1)` 因子来自混合论证的内部组合数学，而非 `A` 的两次独立运行。

在被测点重编程预言机并非攻击者无法察觉的事情：一个在该点于重编程前经典查询过、且之后又查询过的攻击者，会以概率 `1 - 1/|Y|` 看到变化，而经典查询在 QROM 中是允许的。测量并重编程结果并不是一个不可区分性论断。它把模拟器的成功概率与攻击者的成功概率关联起来：DFMS19 的引理 1 与定理 2 带有一个 `1 / O(q^2)` 系数，以及一个对所有 `x_0` 求和后以 `1 / (2q|Y|)` 为界的加性余项；DFMS20 的定理 2 去掉了该余项，即上面印出的 `(2q + 1)^2` 形式（Don 等，2019，2020）。Boneh 等的引理 3 是一个不同的陈述：关于把整个预言机替换为这样一个预言机——其每个输出都从一个与均匀分布 `epsilon`-接近的分布中抽取——代价是攻击者输出分布上的 `4 q^2 sqrt(epsilon)`（Boneh 等，2011）。`q + 1` 个索引枚举了攻击者的 `q` 次预言机查询，外加为其最终输出预留的一个额外槽位。`2q + 1` 中的因子 2 来自 `q` 个查询位置各自的二选一选择器。输出槽位只有一个选项，所以数对共 `2q + 1` 个，而不是 `2(q + 1)` 个。DFMS19 的模拟器并非字面意义上的“测量所选查询，重编程，从那里继续”。相反，它在攻击者首次查询之前就选定位置和一个二元分支。然后它测量第 `i_star` 次查询的输入寄存器，采样一个新鲜的 `y_star`，并用选择器决定在被测量查询上如何作答，再继续针对重编程后的预言机运行攻击者。正是该选择器使被测量分支的成功概率与攻击者的成功概率相关联，而不是让测量毁掉归约；而 DFMS20 在 `2q + 1` 个“位置—分支”对上的均匀选择，正是去掉 DFMS19 加性余项的原因。

另有一个独立步骤把该引理应用于 Fiat-Shamir Sigma 协议。右端是一个交互式证明者的成功概率，而该证明者是量子的：它就是内部含有 `A` 的模拟器。因此，把界变为 `(2q + 1)^2 / |C|` 的那个 `1 / |C|`，必须是 sigma 协议针对量子不诚实证明者的可靠性误差，且是为协议本身确立的。计算特殊可靠性并不提供它。DFMS19 针对一个计算特殊可靠但非计算可靠的 sigma 协议说：“在量子环境中，特殊可靠性并不蕴含普通可靠性”（Don 等，2019）。这就是三步界为 `(2q + 1)^2 / |C|` 而非 `(2q + 1)^4 / |C|` 的原因：定理只应用一次，而它所乘的交互误差是一个独立的、另行确立的量。

完美特殊可靠性确实提供了 `1 / |C|`，且对任何证明者（包括量子证明者）都成立。对于一个假陈述和固定的首条消息，两条带接受响应的挑战将会给出该陈述所不具备的见证。因此至多只有一个挑战能被作答，而均匀挑战恰好是那一个的概率至多为 `1 / |C|`。这是对接受假陈述的界，也正是 DFMS19 定义可靠性的方式（Don 等，2019 中的定义 9）。通过 Schnorr 两项检查的每个密钥都有见证，因此 Schnorr 识别方案及其签名所需的是知识抽取，而 DFMS19 将其单独定义为知识证明（Don 等，2019 中的定义 14）。DFMS19 的签名结果要求“针对量子不诚实证明者的知识证明”（Don 等，2019）。

压缩预言机技术是对照性的方法。归约不测量查询，而是维护预言机的一种紧凑表示，即从被查询输入到攻击者当前响应叠加态的映射（Zhandry，2019）。该寄存器是攻击者状态的一种纯化，因此在攻击者完成后测量它无法被察觉，而 Zhandry 的引理 5 把攻击者关于某个预言机输出所知的内容与所测量的数据库所持有的内容关联起来。一个必须在运行期间测试数据库的模拟器确实会扰动它，而 Zhandry 的贡献在于表明该扰动很小。压缩预言机出现在 QROM 不可区分性证明与 Fujisaki-Okamoto 证明等专门论证中。本章已发表的 QROM Fiat-Shamir 界（DFMS19、DFMS20）使用测量并重编程，而 DFMS20 通过一个 Grover 搜索攻击表明其二次损失在小常数因子范围内是最优的（Don 等，2020）。

前面 Schnorr 一节所述的经典重绕抽取在向 QROM 过渡时并不成立。重绕要求从某个中间状态出发、针对一个不同的预言机运行攻击者，同时观察攻击者的查询。观察这些查询所需的测量会使叠加态坍缩，从而破坏归约本要重绕到的状态。测量并重编程替换了该论证的预言机一侧：在一次混合论证内部测量一个查询，并在被测量输入处重编程预言机，这就把 Fiat-Shamir 证明者转化为 sigma 协议的交互式证明者。抽取随后成为 sigma 协议自身的工作，而 DFMS19 为其提供的抽取器仍然需要重绕。定理 25 对响应进行测量并在被测状态上重绕攻击者，而量子计算唯一响应正是使该测量在计算上不可区分于一个不扰动接受状态的测量（Don 等，2019，第 5 节）。

## <a id="cost-of-the-quantum-oracle"></a>量子预言机的代价

对于前两个层级，QROM 归约损失转化为一个挑战宽度要求——第二个层级是通过本章的模型。令 `(2q + 1)^2 / |C| <= 2^{-k}` 并取对数，得 `c_bits >= 2 log_2(2q + 1) + k`。对于 `2q >> 1`，`log_2(2q + 1)` 严格大于 `q_bits + 1`（差距是一个可忽略小的 `log_2(1 + 2^{-(q_bits+1)})`），因此精确下界仅仅略大于 `2 q_bits + 2 + k`。用 `q` 近似 `2q + 1`——这会同时去掉翻倍和 +1——就得到常被引用的三步 sigma 最小值 `c_bits >= 2 q_bits + k`，与最小 2 的幂挑战空间相比，低估了 3 个整数位。

对于多轮协议，多轮一节的模型给出 `(2q + 1)^{2r} / |C|^r <= 2^{-k}`。这重排为每轮 `c_bits >= 2 log_2(2q + 1) + k / r`，约等于 `2 q_bits + 2 + k / r`，其中向上取整在最后对逐轮宽度取一次，而不是对 `k / r` 取。增加轮数会把目标可靠性项分摊到各轮上，因此随着 `r` 增大，逐轮挑战宽度从上方趋近 `2 (q_bits + 1)`。跨 `r` 轮的挑战总预算为 `r * c_bits >= 2 r (q_bits + 1) + k`，它随 `r` 线性缩放。

表 33.1。在 `q = 2^{80}`、`k = 128` 位 PQ 可靠性目标下的最小挑战宽度。

| 层级 | `c_bits` 的下界 | 最小整数宽度 | 常用近似 |
| --- | --- | --- | --- |
| 第 1 层：三步 sigma（DFMS20 的 `(2q + 1)^2`，相对于量子证明者的交互误差 1 / card(C)） | `2 log_2(2q + 1) + k`，略高于 `290.0` | 291 位 | `2 q_bits + k` = 288，少了 3 |
| 第 2 层：多轮 FS，`r = 12`（本章受 DFMS20 启发的模型） | `2 log_2(2q + 1) + k / r ≈ 172.67` | 每轮 173 位 | `2 q_bits + ⌈k / r⌉` = 171，少了 2 |
| 第 3 层：FRI / BCS SNARK | FRI 专属界，非此公式 | 此处未推导 | 通用 DFMS20 模型不适用 |

第一个表达式刚好位于一个整数之上，而严格不等式正是迫使其向上取整的原因：`290.0` 加上一个可忽略小的正项，排除了 290。第二个 `172.67`，无论怎么读都进位到 173。FRI 行不推导宽度，因为该层级是按专门的 FRI Fiat-Shamir 界、而非通用 DFMS20 公式来确定大小的。下面的表 33.2 增加了不含 FS 的 Groth16 行，它没有 QROM 归约损失，且迁移路径不同。Sapling 的 Spend 与 Output 电路就在该行中，作为第 31 章与第 32 章标记的已部署实例。大于 1 的界是空洞的，因为概率至多为 1。参数确定练习在于找到使该界降到目标 `2^{-k}` 以下的最小 `|C|`。

表 33.2。Fiat-Shamir 各层级与 QROM 安全态势。

| 协议结构 | 相关技术 | 已发表的损失形状 | 代表性系统 |
| --- | --- | --- | --- |
| 第 1 层：带 FS 的三步 sigma | 测量并重编程（DFMS19；无余项的 `(2q + 1)^2` 系数是 DFMS20 的定理 2） | `(2q + 1)^2 * epsilon`，乘性、无加性项 | Schnorr |
| 第 2 层：多轮 FS（r 轮） | 测量并重编程 2.0（DFMS20） | 推论 13：`((2q + r + 1)^{2r} / r!) * epsilon + (2q + r + 1)^{2r} / card(C)`；本章的模型保留 `(2q + 1)^{2r} * epsilon` 并舍弃加性项 | PLONK、Halo 2、Plonky2（非 FRI 子组件） |
| 第 3 层：FRI / 基于 BCS 的 SNARK | 专门的 FRI Fiat-Shamir 分析（Block 等 2023，ASIACRYPT 2023）；Chiesa-Manohar-Spooner 提升给出 QROM 界，针对按二折叠的 FRI，相对于 `O(q)` 查询的量子攻击者；经典 ROM 中的具体参数审计（Block-Tiwari 2024，SCN 2024） | 经典 NI/ROM：`eps_fs = q * eps_rbr + O(q^2 / 2^kappa)`。相对于 `O(q)` 查询量子攻击者（QROM）：`Theta(q * eps_fs)`，因此约为 `Theta(q^2 * eps_rbr + q^3 / 2^kappa)`。FRI 专属，非通用 DFMS20 形式。 | Plonky2、stone-prover、SHARP、dYdX、Miden、lambdaworks、RISC Zero、era-boojum |
| 通过配对 CRS 的 NIZK（L4 处无 FS） | 不适用（无 QROM 面：L4 是 CRS 而非变换，其陷门与 L2 配对一样落于同一 Shor 计算） | L4 处无 QROM 损失；L2 与 CRS 的破坏是结构性的，不能靠调整参数修复 | Groth16 及构建于其上的部署，包括 Sapling |

表 33.2 的 FRI 行使用本章的 `q` 并引入 `kappa`。`q` 是相对于随机预言机的量子查询预算，`kappa` 是随机预言机输出长度（以位计），`eps_rbr` 是交互式 FRI 的逐轮可靠性误差。Block 等 2023 论文用大写 `Q` 书写同样的量；表中使用小写 `q`，以与本章其他地方的记号保持一致。最后一行的 CRS 是公共参考串，即基于配对的 NIZK 在证明者与验证者之间共享、用以取代 Fiat-Shamir 预言机的公共设置产物。多轮 FS 行只对 Fiat-Shamir 转录形状进行分类。一个具体 PLONK、Halo 2 或 Plonky2 部署的后量子状态还取决于多项式承诺层（KZG 在 L2 被 Shor 攻破；IPA 基于离散对数；FRI 属于 FRI / BCS 行）。

FRI 行载有一个已发表的 QROM Fiat-Shamir 界，适用于在光滑乘法子群上按二折叠的 FRI（Block 等 2023），以及在已部署和接近部署参数下对朴素 FRI 子程序的经典 ROM 分析（Block-Tiwari 2024）。要在本部分所读的任何生产 FRI 流水线的参数上做具体部署参数的 QROM 审计，需要把 FRI Fiat-Shamir 界与默克尔绑定、哈希输出宽度、grinding 位、递归以及各系统参数选择组合起来。该组合分析因系统而异，且是未解问题，如第 34 章第 5.6 节所记录。

运营者的决策是把候选部署放入表 33.2 的三个 Fiat-Shamir 行之一。在第一行，挑战空间或重复次数可以按目标 PQ 位裕度下相对于归约损失来确定大小，前提是交互误差为 `1 / |C|`。在第二行，本章的模型只给出一个教学宽度，经认证的宽度来自推论 13 本身——经过填充并以协议实际的交互误差实例化。FRI 行不提供可据以确定大小的宽度，只有在该部署自身参数上的分析才能说明是否需要任何改动。

![Fiat-Shamir 各层级与 QROM 安全态势](../figures/ch33-fig3.svg)

*图 33.3。看中间一列。第 1 行是 DFMS20 对交互误差的精确因子 `(2q + 1)^2`，仅当该误差相对于量子证明者为 `1 / |C|` 时才给出 `(2q + 1)^2 / |C|`。第 2 行是本章对 DFMS20 推论 13 的模型：系数取整、加性项舍弃，且不认证任何宽度。第 3 行是 Block 等 2023 的渐近 QROM 界，以及 Block-Tiwari 2024 对朴素 FRI 的经典 ROM 分析（Block 等，2023；Block &amp; Tiwari，2024），而它在本书所读生产 FRI 流水线部署参数下的 QROM 核算仍是未解问题（第 34 章第 5.6 节）。三行在图 31.2 的刻度上都是琥珀色，其中琥珀色表示需要参数调整或尚待具体的参数核算。颜色只评定 Fiat-Shamir 这一步：Schnorr 的群仍落于 Shor 算法（第 35 章，表 35.2）。Block 等的 QROM 界是为在光滑乘法子群上按二折叠的 FRI 证明的。它只有通过扩展到更大折叠，以及第 34 章第 5.6 节记为未陈述的交互轨迹，才触及 Starknet 的 Stone 根，而 Stwo 各叶子的圆环 FRI 位于其范围之外。*

### <a id="hypotheses-behind-dfms20-and-why-fri-uses-a-dedicated-bound"></a>DFMS20 背后的假设，以及 FRI 为何使用专门的界

DFMS20 的推论 13 适用于任何用其定义 11 的多轮 Fiat-Shamir 变换编译的公开掷币交互式证明，其中挑战 `i` 是轮索引、前一挑战与当前证明者消息的哈希。它没有关于抽取器的假设。它交付的是一个针对该交互式协议的量子不诚实证明者，因此该交互式协议必须相对于那个量子证明者是安全的，而它的推论 15 说，对于常数轮数，可靠性与量子知识证明性质会延续到编译后的协议（Don 等，2020）。逐轮可靠性及其 Chiesa-Manohar-Spooner 向 QROM 的提升属于下面对 FRI 的单独分析，而不属于 DFMS20。Schnorr 与类 PLONK 的多轮协议是公开掷币的，这就是 DFMS19 与 DFMS20 可以现成适用于它们的原因，但要受多轮一节所记录的加性项约束。

基于 FRI 的 SNARK 与通用 DFMS20 应用分离开来，其理由比“文献缺失”更具体。该协议有一个专门的 Fiat-Shamir 分析，它证明 FRI 的逐轮可靠性，并用 Chiesa、Manohar 与 Spooner 的定理将其提升进 QROM（Block 等，2023；Chiesa 等，2019）。因此正确的归约损失是 FRI 专属的界，而非与协议无关的 `(2q + 1)^{2r}` 形式，直接套用 DFMS20 会在已发表的 QROM 损失上多出额外的 `q` 的幂。

Block 等 2023 陈述了两种不同的损失形状。相对于非交互 ROM 中的经典攻击者，可靠性误差为 `eps_fs = q * eps_rbr + O(q^2 / 2^kappa)`，其中查询界为 `q`、随机预言机输出长度为 `kappa`、交互式 FRI 的逐轮可靠性为 `eps_rbr`。相对于 `O(q)` 查询的量子攻击者（QROM 结果），变换后论证具有自适应可靠性与知识误差 `Theta(q * eps_fs)`，展开约为 `Theta(q^2 * eps_rbr + q^3 / 2^kappa)`。量子攻击者表达式比经典 NI/ROM 表达式重一个 `q` 因子，表 33.2 的 FRI 行同时载有这两者。

从任一形状确定真实部署的大小，仍需要上文边栏标记为尚待完成的组合：默克尔绑定、哈希输出宽度、grinding 位、递归深度以及各系统参数选择。Block-Tiwari 2024 在经典 ROM 中完成了该组合中朴素 FRI 的部分，计入了查询轮 grinding，并有意排除了批量处理与更大的折叠（Block &amp; Tiwari，2024，第 3.3 节）。它报告在所调查配置中，除一个例外，可证明安全性与猜测安全性之间存在 21 到 63 位的差距，并说其“分析只表明了 FRI 子程序的安全级别”（Block &amp; Tiwari，2024）。第 34 章与第 35 章相应地标注每一个基于 FRI 的具体数字。

### <a id="operator-decision-at-l4"></a>L4 的运营者决策

L4 处的运营者决策：把部署放入表中并读出归约损失。在第一层，依据 DFMS19 以及交互误差为 `1 / |C|` 这一单独前提，按该损失确定挑战空间的大小。在第二层，本章的模型仅把挑战空间与轮数的大小确定当作教学练习，想要经认证宽度的部署会用自身的交互误差与注 14 的填充来实例化推论 13。在 FRI 层，表在部署参数下不给出损失，本节最后两段说明其原因以及取而代之的是什么。

对于 Groth16 及其他基于配对的 NIZK，QROM 损失为零，因为 L4 是 CRS 而非变换，且 CRS 陷门与 L2 配对落于同一 Shor 计算（第 31 章、第 35 章）。Shor 算法通过在配对友好群中恢复离散对数，在曲线层面攻破该假设。推导在第 32 章“KZG：结构化参考串中的陷门”一节。Groth16 及其衍生方案的迁移路径不是 QROM 参数调整；而是 L2 替换。

带中止的 Fiat-Shamir 签名（如 ML-DSA）属于第 1 层，但其 QROM 归约不是 DFMS19 的：而是 Kiltz-Lyubashevsky-Schaffner 的处理，它处理中止分支，并在标准化参数下依托 Module-LWE 与 SelfTargetMSIS，第二个假设替代了那些参数所没有的有损密钥模式（Kiltz 等，2018），也就是 FIPS 204 为 ML-DSA 陈述的假设（美国国家标准与技术研究院，2024，第 3.2 节）。上文三步 sigma 小节记录了 2023 年对该处理的更正。DFMS19 以另一条路径达到底层格协议，在一个坍缩性假设下且不使用有损密钥（Don 等，2019，第 6.2 节）。

已部署的 L2 rollup 在 Fiat-Shamir 层继承本章的层级归位。基于 Plonky2 和基于 STARK 的 rollup 位于 FRI 行，并继承其“部署参数 QROM 核算尚待完成”的状态。基于 Halo2 的 rollup 的 Fiat-Shamir 转录由 DFMS20 的推论 13 覆盖，但受其加性项约束。该 rollup 的后量子态势反而由承诺层主导：KZG 落于 Shor，IPA 基于离散对数，如表 33.2 的注所记录，且没有任何 QROM 核算能修复那种破坏。

对于在光滑乘法子群上按二折叠的 FRI，其渐近 QROM Fiat-Shamir 安全性已发表（Block 等 2023）。对朴素 FRI 子程序在已部署和接近部署参数下的经典 ROM 分析已发表（Block-Tiwari 2024），并报告在所调查配置中除一个例外，可证明安全性比猜测安全性低 21 到 63 位。这些结果中不包含对本部分所读生产 FRI 流水线的部署参数 QROM 核算，第 34 章第 5.6 节记录了对它的检索（Block 等，2023；Block &amp; Tiwari，2024）。

在该核算缺失期间，运营者的应对不是参数调整。而是这些 rollup 出于无关原因已经具备的治理多签升级路径。Block-Tiwari 2024 已经为约 100 位可证明安全性提供了经典 ROM 参数指南，其计算未计入 grinding（Block &amp; Tiwari，2024，第 4.3 节），它们并不针对任何后量子改动确定大小。若某 rollup 在其自身部署参数上的 QROM 核算被发表，它可能认证那些参数、要求改动参数或方案，或让该问题保持未解。无论后续改动是什么，都通过该 rollup 的升级治理发布。运行机制见第 40 章；治理与升级激活机制见第 41 章。

## <a id="where-chapter-33-ends-and-chapter-34-picks-up"></a>第 33 章的终点与第 34 章的接续

本章把 Fiat-Shamir 编译划分为三个层级，并陈述了各自的 QROM 损失。三者中有两个是闭合的。DFMS19 的定理把三步 sigma 协议的交互式可靠性误差乘以 `(2q + 1)^2`，系数不含余项，由 DFMS20 提供。把该乘积读作 `(2q + 1)^2 / |C|` 需要定理并未提供的第二个前提：该协议的交互式可靠性误差相对于量子不诚实证明者为 `1 / |C|`，而计算特殊可靠性并不确立这一点。

一个 `r` 轮论证按本章规定性模型计价为 `(2q + 1)^{2r}` 乘以其交互误差，即 DFMS20 的推论 13 将系数取整、舍弃其加性挑战空间项后的形式。表 33.1 把定理与模型转化为在给定查询预算下的最小挑战宽度。这些宽度中只有第一个依靠经认证的归约，而且仅在那个 `1 / |C|` 前提下才如此。第三个层级并不闭合。一个其 FRI 在光滑乘法子群上按二折叠的基于 FRI 的 SNARK，是按专门的界而非通用 DFMS20 形式来确定大小的。能够把该界转化为部署数值的组合，正是上文边栏记为尚待完成的核算。

第 34 章接续第三个层级，并端到端地构建它。它把 STARK 所组合的四个阶段（AIR 算术化、低次扩展、FRI 邻近性测试，以及此处分析的 Fiat-Shamir 编译）组装成一条流水线，作用于 `F_97` 中的八步 Fibonacci 轨迹，所用域与第 32 章 FRI 模块相同。其可靠性一节组合出一个逐阶段预算，然后乘以此处规定的 DFMS20 形因子，这正是 `(2q + 1)^{2r}` 从一种渐近形状变为模型 QROM 界中一个因子的地方。

第 34 章增加的是运营者的调节旋钮。其表 34.2 列出七个参数旋钮，挑战空间只是其中一行，其余为放大因子、FRI 查询次数、折叠轮数、grinding 位、默克尔哈希宽度与轨迹长度，每个都有一个 ethSTARK 参考值。对于 FRI，本章不为其任何一个确定大小，且没有任何单一旋钮能独自决定组合后的可靠性。随后第 35 章对照这两章解读已部署的流水线。

## <a id="exercises"></a>练习

E1。一个类 PLONK 协议有 `r = 12` 轮。逐轮 Fiat-Shamir 挑战取自 `|C| = 2^{128}`，交互可靠性为 `eps_interactive = 1 / |C|^r`。目标后量子安全性为 128 位，相对于查询预算 `q = 2^{80}` 的量子攻击者。使用本章规定性模型 `(2q + 1)^{2r} * eps_interactive`，计算编译后的可靠性误差（以位计），说明在当前挑战空间下该模型是否足够；若不足，推导它要求的最小逐轮 `|C|`。

E2。把 Plonky3 的 Fiat-Shamir 结构归入三层方案。Plonky3 在内层使用经 FRI 编译的单变量 STARK，在外层使用多项式承诺接口。指出每一步编译属于哪一层，并说明在本章规定性模型下，组合后的归约如何以各层损失表示，以及为什么该组合并非 Plonky3 的经认证 QROM 界。

E3。陈述 Schnorr 的经典重绕论证：给定两条带 `e_1 != e_2` 的接受 Fiat-Shamir 转录 `(a, e_1, z_1)` 与 `(a, e_2, z_2)`，推导见证 `x`。指出当攻击者对 `H` 的访问通过量子查询进行时，论证中失效的确切步骤。一句话作答即可。

E4。在一个明确假设下，把三步界 `epsilon_qrom <= (2q + 1)^2 * epsilon` 应用于某个三步协议：相对于量子不诚实证明者，其交互式可靠性误差为 `epsilon = 1 / |C|`。该假设是练习的前提，也正是该界所需要的。计算特殊可靠性并不提供它，原因见测量并重编程一节。用本章的玩具 Schnorr 群做转录代数，子群阶为 `n = 1013`（故 `|C| = n`），量子查询预算为 `q = 2^{16}`。证明所得界是空洞的（大于 1）。然后计算在同一 `q` 下，`(2q + 1)^2 / |C|` 项达到 80 位 PQ 安全性所需的最小 `|C|`。以位为单位说明挑战空间必须比玩具的 `n = 1013` 增大多少，并说明该宽度不能确立关于 Schnorr 本身的什么。

这些练习的完整解答与编辑注在 [附录 D，第 33 章](../appendix-d-solutions/ch33)。另有一条轨道，面向重建而非阅读：包 `exercises/ch33-fiat-shamir-qrom` 把本章讲授的每个函数都替换为存根。运行 `PQC_IMPL=exercises pytest tests/ch33`，用证明参考实现的测试套件来给你的版本评分。

## <a id="references"></a>参考文献

- <a id="bib-barbosabarthedoczkaletal2023"></a>Barbosa, M., Barthe, G., Doczkal, C., Don, J., Fehr, S., Grégoire, B., Huang, Y.-H., Hülsing, A., Lee, Y., &amp; Wu, X. (2023). Fixing and Mechanizing the Security Proof of Fiat-Shamir with Aborts and Dilithium. In H. Handschuh &amp; A. Lysyanskaya (Eds.), *Advances in Cryptology – CRYPTO 2023* (Vol. 14085, pp. 358–389). Springer. [https://doi.org/10.1007/978-3-031-38554-4\_12](https://doi.org/10.1007/978-3-031-38554-4_12)
- <a id="bib-bensassonethstark2021"></a>Ben-Sasson, E. (2021). *ethSTARK Documentation*. IACR ePrint 2021/582. [https://eprint.iacr.org/2021/582](https://eprint.iacr.org/2021/582)
- <a id="bib-bensassonbentovhoreshriabzev2018fri"></a>Ben-Sasson, E., Bentov, I., Horesh, Y., &amp; Riabzev, M. (2018). Fast Reed-Solomon Interactive Oracle Proofs of Proximity. *45th International Colloquium on Automata, Languages, and Programming (ICALP 2018)*. [https://doi.org/10.4230/LIPIcs.ICALP.2018.14](https://doi.org/10.4230/LIPIcs.ICALP.2018.14)
- <a id="bib-bensassoncarmonishaikoppartysaraf2020"></a>Ben-Sasson, E., Carmon, D., Ishai, Y., Kopparty, S., &amp; Saraf, S. (2020). Proximity Gaps for Reed-Solomon Codes. *Proceedings of the 61st IEEE Annual Symposium on Foundations of Computer Science (FOCS 2020)*, 900–909. [https://doi.org/10.1109/FOCS46700.2020.00088](https://doi.org/10.1109/FOCS46700.2020.00088)
- <a id="bib-blockgarretakatzthalertiwarizajac2023"></a>Block, A. R., Garreta, A., Katz, J., Thaler, J., Tiwari, P. R., &amp; Zajac, M. (2023). Fiat-Shamir Security of FRI and Related SNARKs. *Advances in Cryptology — ASIACRYPT 2023*, 3–40. [https://doi.org/10.1007/978-981-99-8724-5\_1](https://doi.org/10.1007/978-981-99-8724-5_1)
- <a id="bib-blocktiwari2024"></a>Block, A. R., &amp; Tiwari, P. R. (2024). On the Concrete Security of Non-interactive FRI. *Security and Cryptography for Networks — SCN 2024*. [https://doi.org/10.1007/978-3-031-71070-4\_13](https://doi.org/10.1007/978-3-031-71070-4_13)
- <a id="bib-bonehdagdelenfischlinlehmannschaffnerzhandry2011"></a>Boneh, D., Dagdelen, Ö., Fischlin, M., Lehmann, A., Schaffner, C., &amp; Zhandry, M. (2011). Random Oracles in a Quantum World. *Advances in Cryptology — ASIACRYPT 2011*. [https://doi.org/10.1007/978-3-642-25385-0\_3](https://doi.org/10.1007/978-3-642-25385-0_3)
- <a id="bib-chiesamanoharspooner2019"></a>Chiesa, A., Manohar, P., &amp; Spooner, N. (2019). Succinct Arguments in the Quantum Random Oracle Model. *Theory of Cryptography — TCC 2019*, 1–29. [https://doi.org/10.1007/978-3-030-36033-7\_1](https://doi.org/10.1007/978-3-030-36033-7_1)
- <a id="bib-chiesaorru2025"></a>Chiesa, A., &amp; Orrù, M. (2025). A Fiat-Shamir Transformation From Duplex Sponges. *Theory of Cryptography — TCC 2025, Part I*, *16268*, 452–474. [https://doi.org/10.1007/978-3-032-12287-2\_16](https://doi.org/10.1007/978-3-032-12287-2_16)
- <a id="bib-deveveyfallahpourpasseleguestehle2023"></a>Devevey, J., Fallahpour, P., Passelègue, A., &amp; Stehlé, D. (2023). A Detailed Analysis of Fiat-Shamir with Aborts. In H. Handschuh &amp; A. Lysyanskaya (Eds.), *Advances in Cryptology – CRYPTO 2023* (Vol. 14085, pp. 327–357). Springer. [https://doi.org/10.1007/978-3-031-38554-4\_11](https://doi.org/10.1007/978-3-031-38554-4_11)
- <a id="bib-donfehrmajenzschaffner2020"></a>Don, J., Fehr, S., &amp; Majenz, C. (2020). The Measure-and-Reprogram Technique 2.0: Multi-Round Fiat-Shamir and More. *Advances in Cryptology — CRYPTO 2020*. [https://doi.org/10.1007/978-3-030-56877-1\_21](https://doi.org/10.1007/978-3-030-56877-1_21)
- <a id="bib-donfehrmajenzschaffner2019"></a>Don, J., Fehr, S., Majenz, C., &amp; Schaffner, C. (2019). Security of the Fiat-Shamir Transformation in the Quantum Random-Oracle Model. *Advances in Cryptology — CRYPTO 2019*. [https://doi.org/10.1007/978-3-030-26951-7\_13](https://doi.org/10.1007/978-3-030-26951-7_13)
- <a id="bib-fiatshamir1987"></a>Fiat, A., &amp; Shamir, A. (1987). How To Prove Yourself: Practical Solutions to Identification and Signature Problems. In A. M. Odlyzko (Ed.), *Advances in Cryptology — CRYPTO ’86* (pp. 186–194). Springer. [https://doi.org/10.1007/3-540-47721-7\_12](https://doi.org/10.1007/3-540-47721-7_12)
- <a id="bib-huanghulsingmaramritschsaha2026"></a>Huang, Y.-H., Hülsing, A., Maram, V., Ritsch, S., &amp; Saha, A. (2026). *Feistel Tools: Query-Recording and Reprogramming for QRPs*. IACR Cryptology ePrint Archive, Paper 2026/146. [https://eprint.iacr.org/2026/146](https://eprint.iacr.org/2026/146)
- <a id="bib-kiltzlyubashevskyschaffner2018"></a>Kiltz, E., Lyubashevsky, V., &amp; Schaffner, C. (2018). A Concrete Treatment of Fiat-Shamir Signatures in the Quantum Random-Oracle Model. *Advances in Cryptology — EUROCRYPT 2018*. [https://eprint.iacr.org/2017/916](https://eprint.iacr.org/2017/916)
- <a id="bib-nist_fips204"></a>National Institute of Standards and Technology. (2024). *FIPS 204: Module-Lattice-Based Digital Signature Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.204](https://doi.org/10.6028/NIST.FIPS.204)
- <a id="bib-schnorr1991"></a>Schnorr, C. P. (1991). Efficient Signature Generation by Smart Cards. *Journal of Cryptology*, *4*(3), 161–174. [https://doi.org/10.1007/BF00196725](https://doi.org/10.1007/BF00196725)
- <a id="bib-unruh2015"></a>Unruh, D. (2015). Non-Interactive Zero-Knowledge Proofs in the Quantum Random Oracle Model. *Advances in Cryptology — EUROCRYPT 2015*. [https://doi.org/10.1007/978-3-662-46803-6\_25](https://doi.org/10.1007/978-3-662-46803-6_25)
- <a id="bib-zhandry2019"></a>Zhandry, M. (2019). How to Record Quantum Queries, and Applications to Quantum Indifferentiability. *Advances in Cryptology — CRYPTO 2019*. [https://doi.org/10.1007/978-3-030-26951-7\_9](https://doi.org/10.1007/978-3-030-26951-7_9)

---

**← 上一页：** [第 32 章：PQ 安全的承诺方案](ch32-commitment-schemes) ｜ **下一页：** [第 34 章：重访 STARK 与 FRI](ch34-starks-fri-revisited) →

[返回部分索引](index) ｜ [返回总目录](../index)

*最后更新：2026 年 10 月 21 日*
