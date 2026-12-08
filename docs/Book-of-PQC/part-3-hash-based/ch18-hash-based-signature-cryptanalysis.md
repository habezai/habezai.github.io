---
title: Chapter-18-Hash-Based-Signature-Cryptanalysis
parent: Part-3-Hash-Based-Signatures
---

# <a id="_top"></a>第 18 章：基于哈希的签名密码分析

[首页](../index) › [第三部分：基于哈希的签名](index) › 第 18 章：基于哈希的签名密码分析

## 本页目录

- [SLH-DSA-128s 上的多目标原像](#multi-target-preimage-on-slh-dsa-128s)
- [多目标优势、生日界与量子代价公式](#multi-target-advantage-birthday-bound-and-quantum-cost-formulas)
  - [多目标原像优势](#multi-target-preimage-advantage)
  - [FORS 伪造概率](#fors-forgery-probability)
  - [Grover 算法与哈希原像](#grovers-algorithm-and-hash-preimage)
  - [BHT 量子碰撞查找](#bht-quantum-collision-finding)
  - [ADRS 域分离](#adrs-domain-separation)
- [逐攻击的代价分析](#attack-by-attack-cost-analysis)
  - [默克尔树上的第二原像攻击](#second-preimage-attacks-on-merkle-trees)
  - [所有 FIPS 205 参数集上的多目标原像](#multi-target-preimage-across-all-fips-205-parameter-sets)
  - [Grover 与 BHT 量子代价估计](#grover-and-bht-quantum-cost-estimates)
  - [SHA-256/SHA-512 拆分的理由](#sha-256sha-512-split-rationale)
- [FORS 伪造与实现攻击](#fors-forgery-and-implementation-attacks)
  - [各参数集下的 FORS 重用阈值](#fors-reuse-thresholds-across-the-parameter-sets)
  - [(k, t) 参数权衡](#k-t-parameter-tradeoffs)
  - [故障注入与时序侧信道](#fault-injection-and-timing-side-channels)
  - [嫁接：超树中由故障诱发的 WOTS+ 重用](#grafting-fault-induced-wots-reuse-in-the-hypertree)
- [第三部分各方案的安全性比较](#security-comparison-across-part-iii)
- [第三部分在哪里结束，第四部分从哪里接续](#where-part-iii-ends-and-part-iv-picks-up)
- [练习](#exercises)
- [参考文献](#references)

Hülsing 与 Kudinov 于 2022 年给出的 SPHINCS+ 证明——FIPS 205 引用它来确立 SLH-DSA 的安全性（National Institute of Standards and Technology, 2024, sec. 11）——要求每个函数具备特定性质。他们的定理 3 用一个求和来界定伪造者的成功概率，其中每一项都是某个函数在某一性质下的不安全度，而下表列出了每个函数被要求的性质（Theorem 3 in Hülsing &amp; Kudinov, 2022）。

| 函数 | 它计算什么 | 定理 3 对它要求什么 |
| --- | --- | --- |
| $\text{PRF}$ | WOTS+ 与 FORS 的秘密值 | 伪随机函数安全性 |
| $\text{PRF}_{\text{msg}}$ | 随机化值 $R$ | 伪随机函数安全性 |
| $\text{H}_{msg}$ | 消息摘要，用于选择 FORS 索引和签名位置 | 交错目标子集抗性 |
| $F$ | 每个 WOTS+ 链步和每个 FORS 叶节点 | 不可检测性、目标碰撞抗性、原像抗性和判定性第二原像抗性 |
| $H$ | 由两个子节点得到的每个默克尔节点 | 目标碰撞抗性 |
| $\text{T}_\ell$ | 来自 WOTS+ 链末端或 FORS 根的一个值 | 目标碰撞抗性 |

对 $F$、$H$ 和 $\text{T}_\ell$ 所要求的性质是单函数多目标性质：每个目标都携带自己的调节参数，而这三个函数共享同一个公共种子（Hülsing &amp; Kudinov, 2022）。

> **注意——这些性质要求什么，以及它们背后的模型**
>
> 每个多目标性质都是关于许多目标的博弈，每个目标处于各自的调节参数之下（Hülsing &amp; Kudinov, 2022 中的定义 2 到 7）。目标碰撞抗性：对手在获知公共种子之前先固定其目标，即每个调节参数下的一个输入，之后必须在该目标的调节参数下找到另一个不同的输入，使其输出与其中一个目标的输出相同。这要求的是事先固定目标的第二原像，而不是自由碰撞。原像抗性：目标是隐藏随机输入上的输出，对手必须找到一个输入，使其在对应的调节参数下映射到其中一个目标。不可检测性：对手无法把隐藏随机输入上的输出与均匀随机串区分开。判定性第二原像抗性：对手必须判断其某个目标输入在该目标的调节参数下是否存在第二原像，而其优势是相对于“总是回答是”这一平凡策略来衡量的（Hülsing &amp; Kudinov, 2022 中的定义 6）。
>
> 交错目标子集抗性是针对 $\text{H}_{msg}$ 要求的，它把消息及其随机化值映射到一个 FORS 实例，以及该实例 $k$ 棵树中每棵树的一个索引。在看过许多已签名消息的选择之后，对手无法找到一条新消息和随机化值，使其选出的实例中，所选的 $k$ 个索引中的每一个都已被此前的某条消息选过（Aumasson et al., 2022, sec. 9.1）。定理 3 对 $F$、$H$ 和 $\text{T}_\ell$ 要求的是上述性质，而本章后面提到的第三轮定理对它们要求的是异函数多目标第二原像抗性。其目标是某个函数族中互不相同、预先定义的成员上的随机输入，对手无法在某个成员自身的调节参数下找到其任何一个的第二原像（Aumasson et al., 2022, sec. 9.1）。
>
> FIPS 205 只批准简单实例（National Institute of Standards and Technology, 2024 中的附录 A）。对它们而言，表中的性质可以从如下假设推导出来：即使面对以叠加态进行查询的量子对手，哈希函数也表现得像随机预言机（Aumasson et al., 2022, sec. 9）。这就是量子随机预言机模型（QROM），第 5 章关于随机预言机模型的注释介绍了它，第 33 章给出了它的定义，而 Hülsing 与 Kudinov 在其中分析了简单构造（Hülsing &amp; Kudinov, 2022, p. 6）。该模型是一种理想化，而不是关于 SHA-2 或 SHAKE 的证明。这些紧致估计还保留了若干明确陈述的猜想，其中三项由 Hülsing 与 Kudinov 的表 1 标出：其关于判定性第二原像抗性和交错目标子集抗性的通用界是猜想，而关于原像抗性的界则依赖于一个猜想（Table 1 in Hülsing &amp; Kudinov, 2022）。FIPS 205 并不批准的稳健实例，仅对其生成位掩码的函数假设随机预言机（Aumasson et al., 2022, sec. 9）。

第三轮规范中较早的那个定理及其证明中的缺陷，会在本章后面讨论。本章为其定价的攻击用三个更简单的术语来表述。原像抗性：给定 $y$，找到 $x$ 使得 $H(x) = y$。第二原像抗性：给定 $x$，找到 $x' \neq x$ 使得 $H(x') = H(x)$。碰撞抗性：找到任意不同的 $x, x'$ 使得 $H(x) = H(x')$。

第三部分中的每个方案都把伪造归约到上述性质之一，且各自有各自的目标总体：

| 方案 | 伪造归约为 |
| --- | --- |
| Lamport（第 14 章） | 为消息所选摘要位置找到尚未揭示的原像 |
| WOTS+（第 15 章） | 在至少一条哈希链中向后移动，即链函数的一个原像问题 |
| FORS（第 16 章） | 获取新消息摘要所选全部 $k$ 个叶索引的秘密值 |
| SLH-DSA（第 17 章） | 上述任一情形，发生在一棵每次哈希调用都由 ADRS 绑定到某个位置的超树上 |

问题在于：一个签名暴露多少个哈希目标，对手攻击其中任意一个能获得什么，以及 FIPS 205 参数集是否吸收了由此产生的安全性损失？下面的数字回答了这全部三个问题。

## <a id="multi-target-preimage-on-slh-dsa-128s"></a>SLH-DSA-128s 上的多目标原像

一个 SLH-DSA-SHA2-128s 签名是一串 $n$ 字节字符串。它们并非都是哈希输出。FORS 贡献 $k = 14$ 个秘密值（PRF 输出）和 $k \cdot a = 168$ 个认证路径默克尔节点，合计 $k(1+a) = 182$ 个字符串。超树贡献 $d = 7$ 个各含 $\ell = 35$ 个链值的 WOTS+ 签名，即 $d \cdot \ell = 245$ 个字符串。这里 $\ell = \ell_1 + \ell_2$，其中 $\ell_1 = 32$ 条消息数字链，$\ell_2 = 3$ 条校验和链。校验和迫使至少一条链向后，因此伪造的摘要无法缩短每一条链（第 15 章）。

签名还携带位于 WOTS+ 叶节点之上的 XMSS 认证路径：总共 $h = 63$ 个默克尔节点，因为 $d$ 个 XMSS 签名各自贡献 $h/d = 9$ 个节点。加上 $n$ 字节的随机化值 $R$，完整签名是 $1 + 182 + 245 + 63 = 491$ 个 $n$ 字节字符串。即 $491 \times 16 = 7{,}856$ 字节，正是 SLH-DSA-SHA2-128s 在 FIPS 205 中的签名大小（National Institute of Standards and Technology, 2024）。

原像式攻击面与签名组成部分清单并不相同。WOTS+ 签名元素是链值。伪造其中一个意味着在链中向后移动，即链函数的一个原像问题。FORS 伪造要么重用已揭示的 FORS 秘密值，要么——对于未揭示的索引——找到对应叶哈希 $F(\text{sk})$ 的一个原像，因为验证者接受该叶哈希的任意原像来代替秘密。每条 FORS 认证路径的第一个节点就是这样一个叶哈希，即被揭示索引的兄弟节点。其余 FORS 认证路径节点和 XMSS 节点属于默克尔第二原像攻击面，将在“逐攻击的代价分析”下单独分析。全部 $k \cdot a$ 个 FORS 节点和 $h$ 个 XMSS 认证节点都计入签名大小。这 $k$ 个 FORS 兄弟叶哈希已包含在下面的 $k \cdot t$ 个原像目标之中。其余认证节点不为该模型增加目标。

作为一种直觉模型，统计一个 FORS 实例位置空间内的 FORS 叶哈希数 $k \cdot t$，再加上对应超树层产生的 WOTS+ 已揭示链值数 $d \cdot \ell$。对 128s 而言，即 $57{,}344 + 245 = 57{,}589$ 个原像式目标。

> **注意——这个计数是什么，不是什么**
>
> 这并不是 SPHINCS+/SLH-DSA 安全证明字面上所统计的东西。完整的参数搜索还会考虑签名查询、位置重用、FORS 的少次使用退化，以及构造特有的项（Aumasson et al., 2020）。位置随机化在总共 $Q$ 次签名之后使每位置的期望签名次数保持在 $Q / 2^h$，因此上面的数字是一个以位置为范围的直觉模型：既不是每次签名的暴露量，也不是密钥层面的证明项。本章中每一个“无 ADRS”的数字都继承这一范围。

在没有 ADRS 域分离的情况下，针对这一直觉模型总体的多目标原像优势为 $\log_2(57{,}589) \approx 15.8$ 比特，这会把有效原像安全性从 128 比特降到 $128 - 15.8 = 112.2$ 比特。有了 ADRS，每次哈希调用都使用一个不同的调节函数，因此对一个目标求逆不会提供关于任何其他目标的信息，多目标项便回到 128 比特的单目标原像界（Aumasson et al., 2020）。

```python
import math


n_bytes = 16
n_bits = 8 * n_bytes
k, a = 14, 12
t = 2**a
w = 16


lg_w = w.bit_length() - 1                 # log2(w), since w is a power of two
ell_1 = (8 * n_bytes + lg_w - 1) // lg_w  # ceil(8 * n_bytes / lg_w)
mc = ell_1 * (w - 1)
ell_2 = (mc.bit_length() + lg_w - 1) // lg_w  # bit_length() is floor(log2) + 1
ell = ell_1 + ell_2
d = 7


revealed_fors = k * (1 + a)
revealed_wots = d * ell
h = 63
randomizer = 1
sig_elements = randomizer + revealed_fors + revealed_wots + h
sig_bytes = sig_elements * n_bytes
fors_wots_elems = revealed_fors + revealed_wots


fors_instance_targets = k * t
wots_layer_targets = d * ell
per_instance_total = fors_instance_targets + wots_layer_targets


adv = math.log2(per_instance_total)
eff_no_adrs = n_bits - adv


print(f"FORS signature values (n-byte): {revealed_fors}")
# ==> FORS signature values (n-byte): 182
print(f"WOTS+ chain values (n-byte)   : {revealed_wots}")
# ==> WOTS+ chain values (n-byte)   : 245
print(f"XMSS auth-path nodes (n-byte) : {h}")
# ==> XMSS auth-path nodes (n-byte) : 63
print(f"randomizer R (n-byte)         : {randomizer}")
# ==> randomizer R (n-byte)         : 1
print(f"signature n-byte strings      : {sig_elements}")
# ==> signature n-byte strings      : 491
print(f"signature size (bytes)        : {sig_bytes:,}")
# ==> signature size (bytes)        : 7,856
print(f"FORS+WOTS+ signature elems    : {fors_wots_elems}")
# ==> FORS+WOTS+ signature elems    : 427
print(f"FORS targets per instance     : {fors_instance_targets:,}")
# ==> FORS targets per instance     : 57,344
print(f"WOTS+ targets per instance    : {wots_layer_targets}")
# ==> WOTS+ targets per instance    : 245
print(f"per-instance total            : {per_instance_total:,}")
# ==> per-instance total            : 57,589
print(f"multi-target advantage        : {adv:.1f} bits")
# ==> multi-target advantage        : 15.8 bits
print(f"effective security (no ADRS)  : {eff_no_adrs:.1f} bits")
# ==> effective security (no ADRS)  : 112.2 bits
print(f"single-target preimage bound  : {n_bits} bits")
# ==> single-target preimage bound  : 128 bits
```

本章打印的每个 Python 代码块，在配套仓库中同时也是 `chapter-code/ch18/` 下的一个独立文件，一个代码块对应一个文件。[附录 C](../appendices/appendix-c-environment-setup) 介绍了克隆方式以及它们运行的环境。

如果每个目标都能通过一个未调节的哈希函数到达，这 15.8 比特的削减就会把类别 1 降到其 128 比特参考值以下。ADRS 消除了这种简单的 $N$ 目标放大：每个树节点、链步和秘密值派生都携带其占据的位置，因此针对一个目标的一次求值不会同时成为针对其他目标的求值。地址命名的是结构中的一个位置，而不是对调用计数，因此验证者在重新计算某个节点时使用的是与签名者相同的地址。在算法层面，地址是 32 字节。SHA-2 参数集在地址进入哈希函数之前将其压缩为 22 字节的 $\text{ADRS}^c$（National Institute of Standards and Technology, 2024）。这并没有把完整的 SPHINCS+/SLH-DSA 证明损失清零。它消除的是占主导的共享函数多目标项。剩余的签名查询损失和构造损失由 SPHINCS+ 的参数搜索承担，而 FIPS 205 批准的就是该搜索得出的参数集（Aumasson et al., 2020, sec. 7.1.2; National Institute of Standards and Technology, 2024）。

下图在风格化的 SLH-DSA 超树上标注了三个攻击面：FORS 叶哈希上的多目标原像（底部）、内部默克尔节点上的第二原像（中部），以及 WOTS+ 链端点求逆（每个层边界处）。

![SLH-DSA 攻击面示意图](../figures/ch18-fig1.svg)

*图 18.1. SLH-DSA 超树上的三个攻击区域。底部（红色）：FORS 多目标原像，即无 ADRS 模型，ADRS 将其收缩为单目标。中部（琥珀色）：默克尔第二原像。顶部（青色）：WOTS+ 已揭示链值的原像。ADRS 把每次哈希调用绑定到一个位置（32 字节 ADRS，SHA-2 下为 22 字节 ADRS^c），从而消除简单的共享函数多目标放大。*

## <a id="multi-target-advantage-birthday-bound-and-quantum-cost-formulas"></a>多目标优势、生日界与量子代价公式

约定：在下面的公式中，$n$ 表示以比特计的哈希输出长度。FIPS 205 用 $n$ 表示以字节计的安全参数。二者的关系是 $n_{\text{bits}} = 8 \times n_{\text{bytes}}$。代码块使用 `n_bytes` 和 `n_bits` 来区分两者。

第二个约定：这里的“128 比特”“192 比特”和“256 比特”数字是量级的简写。FIPS 205 并不声称某一单一数字的比特安全性。其类别主张是相对性的。它声称，在现实的计算模型下，攻破类别 1、3 或 5 的参数集所需的资源至少与攻破具有 128、192 或 256 比特密钥的通用分组密码相当（National Institute of Standards and Technology, 2024）。

### <a id="multi-target-preimage-advantage"></a>多目标原像优势

把 $H : \\{0,1\\}^{\ast} \to \\{0,1\\}^n$ 建模为一个理想的 $n$ 比特哈希。这就是 Boneh 与 Shoup 明确采用的随机函数启发式，而单向性是模型所提供的一条性质，而非输出宽度的推论（Boneh &amp; Shoup, 2023 中的第 8.10.2 节和第 8.11.1 节）。给定一个目标 $y$，一次新查询命中它的概率为 $1/2^n$，因此原像搜索在期望上需要 $2^n$ 次求值。当对手在同一函数下持有 $N$ 个不同的目标摘要 $(y_1, \ldots, y_N)$ 时，一次新查询命中其中一个的概率为 $N / 2^n$，因此通用原像搜索在期望上需要 $2^n / N$ 次求值。有效比特安全性从 $n$ 降到 $n - \log_2 N$。

$$
\text{effective preimage security} = n - \log_2 N \text{ bits}
$$

对于本章中的原像式攻击，$N$ 统计 FORS 叶哈希和 WOTS+ 已揭示链值目标。内部默克尔节点构成一个相关但不同的第二原像目标面，下文单独处理。

### <a id="fors-forgery-probability"></a>FORS 伪造概率

FORS 伪造并不需要对哈希求逆。观察到同一 FORS 实例上 $q$ 个签名的对手，已经看到了 $q$ 个索引集合，每个集合包含来自 $\\{0, \ldots, t-1\\}$ 的 $k$ 个索引。如果对手找到一条消息 $m^{\ast}$，其 $k$ 个 FORS 索引恰好都是此前签名在对应树中揭示了秘密值的索引，则伪造成功。一棵树中的某个给定索引被全部 $q$ 个签名都错过的概率为 $(1 - 1/t)^q$，因此它被覆盖的概率为 $1 - (1 - 1/t)^q$。全部 $k$ 棵树都被覆盖的概率为 $\left(1 - (1 - 1/t)^q\right)^k$，仅当 $q \ll t$ 时才简化为 $(q/t)^k$（Aumasson et al., 2020）。对于“f”参数集，这一近似较为宽松，因为其中的 $t$ 小到 64。

这是对单个固定 FORS 实例重用 $q$ 次、针对一个新的随机候选摘要的条件覆盖概率。它不是完整的 SLH-DSA 密钥层面伪造概率。SPHINCS+ 的交错目标子集抗性界还会权衡摘要在 $2^h$ 中选中同一实例的机会，对 $q$ 个先前签名中有多少落在该实例上求和，并计入对手离线的 $\text{H}_{msg}$ 尝试（Aumasson et al., 2020）。

$$
P_{\text{forgery}} = \left(1 - \left(1 - \tfrac{1}{t}\right)^{q}\right)^{k} \approx \left(\frac{q}{t}\right)^k \quad (q \ll t)
$$

在 SLH-DSA 中，超树叶空间至少有 $2^{63}$ 个位置，每个位置派生自己的 FORS 实例。用生日悖论估计 $q$ 次签名后 FORS 实例碰撞期望数为 $q^2 / 2^{64}$，这是一种直觉，而非 FIPS 的生命周期限制。FIPS 205 将其参数集设计为在每个密钥至多 $2^{64}$ 次签名时保持 EUF-CMA 安全（National Institute of Standards and Technology, 2024）。在 $h = 63$ 时，该设计限制平均每个位置约两次签名。位置重用是真实存在的，由 FORS 的少次使用界吸收（第 16 章），而不是被假设消除。上面的公式给出的是一个固定 FORS 实例在 $q$ 次使用条件下的平均新目标覆盖率，并对独立的均匀索引选择取平均。它不描述密钥的总生命周期，也不描述最坏的已实现暴露历史。它回答一个问题：如果一个 FORS 实例被重用 $q$ 次，$q$ 能增长到多大，伪造才变得可行？

### <a id="grovers-algorithm-and-hash-preimage"></a>Grover 算法与哈希原像

Grover 算法把暴力搜索从 $O(2^n)$ 次经典求值降到 $O(2^{n/2})$ 次量子求值（Grover, 1996）。对于一个 $n$ 比特哈希，量子原像搜索的代价约为 $2^{n/2}$ 次量子哈希调用。NIST 相对于攻破特定对称原语的代价来定义后量子安全类别：类别 1 需要的资源与 AES-128 密钥搜索相当，类别 3 与 AES-192 相当，类别 5 与 AES-256 相当。$2^{n/2}$ 的 Grover 界是一阶近似。NIST 的初步指南限制了电路深度，并以门数来衡量量子攻击代价。在深度限制下，Grover 的长串行计算必须作为许多较小的并行实例来运行，这使得加速不那么显著（National Institute of Standards and Technology, 2016）。

### <a id="bht-quantum-collision-finding"></a>BHT 量子碰撞查找

Brassard-Høyer-Tapp（BHT）算法使用 $O(2^{n/3})$ 项量子可访问 RAM（QRAM），在 $O(2^{n/3})$ 次量子求值内找到碰撞（Brassard et al., 1998）。对于 $n = 128$，这约为 $2^{42.7}$ 次量子求值，低于朴素的 Grover 指数 $2^{64}$。这并不直接确定 NIST 类别：类别是在现实计算模型下把完整攻击资源与参考原语相比较，而不是比较朴素的量子查询指数。

$2^{n/3}$ 这个数字是在具有大量量子可访问内存的理想化黑盒模型中的一个查询复杂度结果。它不是门代价估计。NIST 式的类别比较并不会仅凭该查询数就把碰撞指数 $n/2$ 换成 $n/3$。NIST 用其认为与实践安全相关的每一项资源指标来衡量攻击，并对电路深度加以限制（National Institute of Standards and Technology, 2016），而查询数忽略了 BHT 以叠加态读取的 $2^{n/3}$ 项的成本。BHT 值得解释，但在本章所用的简化模型中，它并不是决定 SLH-DSA 类别的瓶颈。那个瓶颈是 Grover 下的原像抗性，而不是碰撞抗性，下文对 Grover 与 BHT 代价估计的讨论会说明这一点。

### <a id="adrs-domain-separation"></a>ADRS 域分离

在没有地址绑定的情况下，一次哈希求值可以被视为对一个大型结构相同目标总体的尝试，而对于 $N$ 个目标，通用原像指数大约下降 $\log_2 N$。SLH-DSA 的可调哈希构造 $\text{Tw}(\text{PK.seed}, \text{ADRS}, M)$ 来自 SPHINCS+ 框架，它把公共种子和一个位置地址输入到每一次 WOTS+、FORS 和默克尔节点的哈希调用中（Aumasson et al., 2020）。地址编码了超树层、子树索引、密钥位置、链索引以及链内的步：在算法层面为 32 字节，在 SHA-2 实例化中为压缩后的 22 字节 $\text{ADRS}^c$（National Institute of Standards and Technology, 2024）。针对一个地址的查询不是针对其他每一个目标的查询，因此简单的 $N$ 目标放大不再适用。

这并不意味着证明的损失为零。第三轮规范的定理 9.1 在第 9 节陈述、在第 9.2 节证明，是该规范所尝试的紧致归约，它并不是关于单目标哈希安全性的陈述。随它而来的证明没能成立，本小节最后会讨论其缺陷和修复。该定理假设五件事（Aumasson et al., 2020）：

- $F$、$H$ 和 $T$ 满足后量子异函数多目标第二原像概念。
- $F$ 满足规范的等式（14）：每个像值至少有两个原像。
- $\text{PRF}$ 和 $\text{PRF}_{\text{msg}}$ 是后量子伪随机函数族。
- 位掩码生成器 $\text{PRF}_{\text{BM}}$ 被建模为量子可访问的随机预言机。
- $H_{\text{msg}}$ 具有后量子交错目标子集抗性。

第三轮清单中的异函数多目标第二原像假设，正是本小节开头所述地址绑定的形式化对应物。ADRS 正是使“异调节参数多目标”假设成为应当陈述的正确假设的原因，也正是它消除了占主导的共享函数多目标项。随后有两个步骤把该定理与关于已部署 SLH-DSA 的主张区分开来。其一，是将其界解读为针对单目标哈希实例化的安全性估计。其二，是把它迁移到最终构造上，而位掩码假设正是在这里产生要害：位掩码属于稳健变体，而 FIPS 205 只批准简单实例（National Institute of Standards and Technology, 2024 中的附录 A）。剩余的构造损失由那些获准参数集背后的参数搜索吸收，而不是通过把 $n$ 扩大到超出 NIST 类别目标来吸收（Aumasson et al., 2020, sec. 7.1.2）。

第三轮定理的证明存在缺陷。Kudinov、Kiktenko 和 Fedorov 于 2020 年在该构造所依赖的 Winternitz 一次性签名的安全性论证中发现了这一缺陷。它从未被转化为对 SPHINCS+ 的攻击（Hülsing &amp; Kudinov, 2022）。幸存下来的只是一个非紧致归约，无法支撑规范所声称的参数集。Hülsing 与 Kudinov 于 2022 年在不改变方案的情况下恢复了一个紧致证明，代价是相对于最初声称的界损失一个因子 $w$。

Hülsing 与 Kudinov 的定理 3 建立在本章开头表格所列的假设之上，其中目标数量由树参数和链参数设定。他们的结果同时涵盖简单与稳健的可调哈希构造，其中简单构造的紧致原像界依赖于 2019 年那篇阐述 SPHINCS+ 框架的论文中关于多目标判定性第二原像抗性的一个猜想（Hülsing &amp; Kudinov, 2022）。因此，上面的五条假设是第三轮定理所声称需要的假设，而不是 Hülsing 与 Kudinov 2022 年紧致界所依赖的假设。

## <a id="attack-by-attack-cost-analysis"></a>逐攻击的代价分析

### <a id="second-preimage-attacks-on-merkle-trees"></a>默克尔树上的第二原像攻击

默克尔树的内部节点 $v = H(\text{left} \| \text{right})$ 易受第二原像攻击：找到另一个不同的对 $(\text{left}', \text{right}')$ 使得 $H(\text{left}' \| \text{right}') = v$。如果对手在任意内部节点上成功，就能在不让根失效的情况下替换整棵子树。

在没有域分离的情况下，同一个未调节的压缩函数会在各树层间重复使用。与某个节点值匹配的候选子节点对在语法上并不绑定到某一层，因此为某个节点找到的第二原像并不绑定到它所在的位置。有了 ADRS，位置地址是函数输入的一部分，因此同一子节点对在不同层上是不同的哈希查询，某一层上的匹配无法转移。

```python
import hashlib
import struct


left  = hashlib.sha256(b"node-left").digest()[:16]
right = hashlib.sha256(b"node-right").digest()[:16]


h_level1 = hashlib.sha256(left + right).hexdigest()[:16]
h_level2 = hashlib.sha256(left + right).hexdigest()[:16]
print(f"without ADRS: level 1 == level 2 ? {h_level1 == h_level2}")
# ==> without ADRS: level 1 == level 2 ? True


adrs1 = struct.pack(">I", 1) + b"\x00" * 28
adrs2 = struct.pack(">I", 2) + b"\x00" * 28
h_adrs1 = hashlib.sha256(adrs1 + left + right).hexdigest()[:16]
h_adrs2 = hashlib.sha256(adrs2 + left + right).hexdigest()[:16]
print(f"with ADRS:    level 1 == level 2 ? {h_adrs1 == h_adrs2}")
# ==> with ADRS:    level 1 == level 2 ? False
```

该代码块是对跨位置分离的玩具演示，而非第二原像攻击模拟。没有 ADRS 时，不同树层上的相同输入产生相同的哈希，因此在某一层找到的第二原像会转移到任何其他层。有了 ADRS，层字节使输入不同，输出也就不同。

### <a id="multi-target-preimage-across-all-fips-205-parameter-sets"></a>所有 FIPS 205 参数集上的多目标原像

下表计算全部六个 FIPS 205 SHA-2 参数集的多目标原像优势。对每个参数集，每个 FORS 实例的目标数为 $k \cdot t$（FORS 叶哈希）加上 $d \cdot \ell$（WOTS+ 已揭示链值）。“no\_adrs”列显示所有目标可同时被攻击时的有效原像安全性。“adrs”列显示 ADRS 防护下的安全性（单目标）。“cat”列是 NIST 安全类别。

```python
import math


def wots_ell(n_bytes, w):
    lg_w = w.bit_length() - 1                 # log2(w), since w is a power of two
    ell_1 = (8 * n_bytes + lg_w - 1) // lg_w  # ceil(8 * n_bytes / lg_w)
    mc = ell_1 * (w - 1)
    ell_2 = (mc.bit_length() + lg_w - 1) // lg_w  # bit_length() is floor(log2) + 1
    return ell_1 + ell_2


params = [
    ("SLH-DSA-SHA2-128s", 16, 63, 7, 12, 14, 16),
    ("SLH-DSA-SHA2-128f", 16, 66, 22, 6, 33, 16),
    ("SLH-DSA-SHA2-192s", 24, 63, 7, 14, 17, 16),
    ("SLH-DSA-SHA2-192f", 24, 66, 22, 8, 33, 16),
    ("SLH-DSA-SHA2-256s", 32, 64, 8, 14, 22, 16),
    ("SLH-DSA-SHA2-256f", 32, 68, 17, 9, 35, 16),
]


header = f"{'name':<22} {'n':>3} {'targets':>10} {'adv':>6} {'no_adrs':>8} {'adrs':>5} {'cat':>4}"
print(header)
for nm, n, h, d, a, k, w in params:
    t = 2**a
    ell = wots_ell(n, w)
    targets = k * t + d * ell
    adv = math.log2(targets)
    n_bits = 8 * n
    eff_no_adrs = n_bits - adv
    eff_adrs = n_bits
    cat_num = {128: 1, 192: 3, 256: 5}[n_bits]
    print(f"{nm:<22} {n_bits:>3} {targets:>10,} {adv:>6.1f} {eff_no_adrs:>8.1f} {eff_adrs:>5} {cat_num:>4}")
# ==> name                     n    targets    adv  no_adrs  adrs  cat
# ==> SLH-DSA-SHA2-128s      128     57,589   15.8    112.2   128    1
# ==> SLH-DSA-SHA2-128f      128      2,882   11.5    116.5   128    1
# ==> SLH-DSA-SHA2-192s      192    278,885   18.1    173.9   192    3
# ==> SLH-DSA-SHA2-192f      192      9,570   13.2    178.8   192    3
# ==> SLH-DSA-SHA2-256s      256    360,984   18.5    237.5   256    5
# ==> SLH-DSA-SHA2-256f      256     19,059   14.2    241.8   256    5
```

“s”（小签名）变体比“f”（快速）变体暴露更多的 FORS 目标，但并不是因为它们使用了更多的树。“s”变体使用更大的 FORS 树（$a = 12$ 到 $14$，因此 $t = 2^a$ 从 $4{,}096$ 到 $16{,}384$），并且树的数目*更少*（$k = 14$ 到 $22$）。“f”变体使用小树（$a = 6$ 到 $9$，$t = 64$ 到 $512$），并且树的数目更多（$k = 33$ 到 $35$）。“s”参数集的每实例目标数 $k \cdot t$ 更大，因为 $t = 2^a$ 增长得比 $k$ 缩小得更快。

如果每个目标都能通过一个未调节的哈希函数被攻击，每个参数集都会低于其类别名称所对应的原像查询数：128 比特参数集降到 112 或 116 比特，256 比特参数集降到 237 或 241 比特。那些是单个哈希上的查询数，而不是类别判定；NIST 在深度限制下相对于其参考问题把这些定为攻击代价（National Institute of Standards and Technology, 2016）。ADRS 消除了这一共享函数多目标项，因此每个参数集回到其单目标原像界。剩余的 SPHINCS+/SLH-DSA 证明损失则由获准参数集背后的 SPHINCS+ 参数搜索承担，而不是通过扩大 $n$ 来承担（Aumasson et al., 2020, sec. 7.1.2）。

### <a id="grover-and-bht-quantum-cost-estimates"></a>Grover 与 BHT 量子代价估计

下表报告 FIPS 205 中所用每种哈希输出大小的经典与量子攻击代价。经典原像为 $2^n$。量子原像（Grover）为 $2^{n/2}$。经典碰撞（生日）为 $2^{n/2}$。BHT 量子碰撞为 $2^{n/3}$（需要大量量子内存）（Brassard et al., 1998; Grover, 1996）。

```python
import math


header = f"{'n_bits':>10} {'class_pre':>10} {'quant_pre':>10} {'class_coll':>11} {'bht_coll':>10} {'nist_cat':>9}"
print(header)
for n_bits, cat in [(128, 1), (192, 3), (256, 5)]:
    cp = n_bits
    qp = n_bits // 2
    cc = n_bits // 2
    bht = n_bits / 3
    print(f"{n_bits:>10} {cp:>10} {qp:>10} {cc:>11} {bht:>10.1f} {cat:>9}")
# ==>     n_bits  class_pre  quant_pre  class_coll   bht_coll  nist_cat
# ==>        128        128         64          64       42.7         1
# ==>        192        192         96          96       64.0         3
# ==>        256        256        128         128       85.3         5
```

BHT 碰撞列显示，在不受限的黑盒内存模型下，量子碰撞查找会比量子原像搜索更便宜（$n = 128$ 时为 $2^{42.7}$ 对 $2^{64}$）。仅凭 BHT 的查询指数并不能确定 NIST 类别：NIST 用多项资源指标（而非单一指标）来衡量攻击，而比较需要一个具体的电路与内存代价模型，$2^{42.7}$ 这个数字并未提供该模型（National Institute of Standards and Technology, 2016）。SLH-DSA 的安全性论证并不依赖于碰撞抗性。它使用的是 Hülsing 与 Kudinov 证明所要求的性质，本章开头已列出。FIPS 205 指出，普遍认为 SLH-DSA 内部哈希函数上的碰撞不会对其安全性产生不利影响（National Institute of Standards and Technology, 2024, sec. 10.2）。替换子树也不例外：伪造的计算必须重新连接到固定公共根所认证的某个节点，这意味着要用不同的输入去匹配一个现有哈希目标，而不是找到一个自由碰撞。真正的约束瓶颈是 $2^{n/2}$ 的量子原像，这正是每个类别参考所对应的查询数。类别本身由 FIPS 205 针对完整方案赋予，而不是基于这个指数（National Institute of Standards and Technology, 2024）。

密钥对内部的地址分离与涉及多个密钥对的攻击是两个不同的问题。FIPS 205 附录 A 在它与第三轮规范的差异中列出了：把 PK.seed 加入 PRF 以缓解多密钥攻击；以及另行把 $R$ 和 PK.seed 加入 SHA-2 $\text{H}_{msg}$ 的 MGF1 输入，以抵御长消息多目标第二原像攻击（National Institute of Standards and Technology, 2024）。

### <a id="sha-256sha-512-split-rationale"></a>SHA-256/SHA-512 拆分的理由

这一拆分只属于 SHA2 家族。在该家族内，FIPS 205 在每个类别下都为 F 和 PRF 函数使用 SHA-256，当 $n \geq 24$（安全类别 3 和 5）时把 H 和 $\text{T}_\ell$ 改用 SHA-512。两个消息哈希角色也随之改变，不过并不是改为裸哈希调用：$\text{PRF}_{msg}$ 变为截断的 HMAC-SHA-512，$\text{H}_{msg}$ 变为在 SHA-512 摘要上进行的 MGF1-SHA-512 扩展。六个 SHAKE 参数集完全不拆分，在每个类别下都用 SHAKE256 实例化全部六个角色（National Institute of Standards and Technology, 2024）。

一个主要原因是链接值的宽度。SHA-256 具有 256 位的内部状态（链接值）。SLH-DSA 中的 H 函数对两个 $n$ 字节输入（默克尔节点的左、右子节点）进行哈希，当 $n = 32$ 时即 64 字节的有效载荷。可调哈希构造会在前面加上 PK.seed 和压缩后的 ADRS，因此总输入跨越多个 SHA-256 压缩块。攻击链接值而非最终哈希输出的对手，面对的是针对 256 位链接值的多目标第二原像问题，而不是针对 $8n$ 比特哈希输出的问题。对于类别 5（$n = 32$，目标为 256 比特安全性），256 位的链接值宽度提供的裕度为零。

FIPS 205 附录 A 把改用 SHA-512 记录为相对 SPHINCS+ 提交版本的一项有意变更，是在发现用 SHA-256 达到类别 5 安全性存在弱点之后作出的。附录 A 的另一项独立变更把 $R$ 和 PK.seed 加入 SHA-2 $\text{H}_{msg}$ 的 MGF1 输入，以削弱多目标长消息第二原像攻击（National Institute of Standards and Technology, 2024）。

SHA-512 具有 512 位的链接值。对于 $n = 32$，链接值宽度（512 位）超出安全目标（256 位）256 位，可以轻松吸收多目标削减。F 函数在每个安全类别下仍然使用 SHA-256。其 SHA-256 输入是补零到完整 64 字节块的 PK.seed，然后加上 22 字节的压缩 ADRS 和一个 $n$ 字节值。对于 $n \leq 32$，这一依赖消息的部分能放进另一个 SHA-256 块，因此那个促使 H 和 $\text{T}_\ell$ 改用 SHA-512 的多块链接值问题不会影响 F。

## <a id="fors-forgery-and-implementation-attacks"></a>FORS 伪造与实现攻击

### <a id="fors-reuse-thresholds-across-the-parameter-sets"></a>各参数集下的 FORS 重用阈值

FORS 伪造不需要攻破哈希函数。对手利用索引覆盖：在观察到足够多的签名之后，对手可能已经看到每棵 FORS 树中的每一个索引，从而能够对任意消息伪造。该概率取决于 $k$（树的数量）、$t$（每棵树的叶节点数）和 $q$（同一 FORS 实例上的签名数）。

在 $q = 1$（单个签名）时，伪造概率为 $(1/t)^k = 2^{-ak}$。下表给出全部六个 SHA-2 参数集的这一概率，随后给出 $P_{\text{forgery}}$ 达到 $2^{-128}$ 和 $2^{-64}$ 时的精确首个重用次数 $q$，它是通过对精确覆盖公式（而非 $q \ll t$ 近似）进行二分查找得到的。

```python
import math


params_fors = [
    ("SLH-DSA-128s", 14, 12),
    ("SLH-DSA-128f", 33, 6),
    ("SLH-DSA-192s", 17, 14),
    ("SLH-DSA-192f", 33, 8),
    ("SLH-DSA-256s", 22, 14),
    ("SLH-DSA-256f", 35, 9),
]


def log2_fors_forgery(q, k, t):
    if q == 0:
        return float("-inf")
    log_miss = q * math.log1p(-1.0 / t)   # ln (1 - 1/t)^q
    covered = -math.expm1(log_miss)        # 1 - (1 - 1/t)^q
    return k * math.log2(covered)


def first_q_at_or_above(k, t, threshold_bits):
    lo, hi = 0, 1
    while log2_fors_forgery(hi, k, t) < -threshold_bits:
        hi *= 2
    while lo + 1 < hi:
        mid = (lo + hi) // 2
        if log2_fors_forgery(mid, k, t) < -threshold_bits:
            lo = mid
        else:
            hi = mid
    return hi


print("single-signature forgery: log2(P) = -a*k")
header = f"{'name':<16} {'k':>3} {'a':>3} {'t':>6} {'log2_P':>8}"
print(header)
for nm, k, a in params_fors:
    t = 2**a
    print(f"{nm:<16} {k:>3} {a:>3} {t:>6} {-a*k:>8}")
print()
print("exact first q with P >= 2^-128 and >= 2^-64")
header2 = f"{'name':<16} {'k':>3} {'t':>6} {'q@2^-128':>9} {'q@2^-64':>9}"
print(header2)
for nm, k, a in params_fors:
    t = 2**a
    q128 = first_q_at_or_above(k, t, 128)
    q64 = first_q_at_or_above(k, t, 64)
    print(f"{nm:<16} {k:>3} {t:>6} {q128:>9} {q64:>9}")
# ==> single-signature forgery: log2(P) = -a*k
# ==> name               k   a      t   log2_P
# ==> SLH-DSA-128s      14  12   4096     -168
# ==> SLH-DSA-128f      33   6     64     -198
# ==> SLH-DSA-192s      17  14  16384     -238
# ==> SLH-DSA-192f      33   8    256     -264
# ==> SLH-DSA-256s      22  14  16384     -308
# ==> SLH-DSA-256f      35   9    512     -315
# ==>
# ==> exact first q with P >= 2^-128 and >= 2^-64
# ==> name               k      t  q@2^-128   q@2^-64
# ==> SLH-DSA-128s      14   4096         8       176
# ==> SLH-DSA-128f      33     64         5        20
# ==> SLH-DSA-192s      17  16384        89      1253
# ==> SLH-DSA-192f      33    256        18        78
# ==> SLH-DSA-256s      22  16384       293      2341
# ==> SLH-DSA-256f      35    512        43       170
```

单签名伪造概率远低于安全目标：SLH-DSA-128s 为 $2^{-168}$，而目标是 $2^{-128}$。精确阈值列给出了 $P_{\text{forgery}}$ 达到或超过所述阈值的最小整数 $q$。对于 SLH-DSA-128s，$q = 7$ 仍低于 $2^{-128}$，而 $q = 8$ 已经超过它；$q = 176$ 是首个达到 $2^{-64}$ 的值。小 $t$ 的“f”参数集更早越过阈值：SLH-DSA-128f 在 $2^{-128}$ 下为 $q = 5$。

这些 $q$ 是对同一个固定 FORS 实例的重用，是一种局部重用的直觉，而不是密钥生命周期界。密钥层面的伪造概率是 SPHINCS+ 的交错目标子集抗性界，而不是这个单实例数字（Aumasson et al., 2020）。把二者区分开来的，是本章首次推导覆盖公式时所述的位置分布。随机化的消息哈希把签名分散到 $2^h \geq 2^{63}$ 个位置上，因此 $2^{64}$ 次签名的设计限制平均每个位置约两次，而不是把它们集中在一个位置上。

### <a id="k-t-parameter-tradeoffs"></a>(k, t) 参数权衡

在给定 $q$ 下，更大的 $t$（每棵 FORS 树更多的叶节点）会降低伪造概率，因为每棵树有更多位点需要对手覆盖。当 $q$ 远小于 $t$ 时，概率约为 $(q/t)^k$，因此它随 $t$ 多项式下降，随 $a = \log_2 t$ 指数下降。更大的 $k$（更多的树）会以指数方式降低概率，因为对手必须同时匹配全部 $k$ 棵树。两者都会增加签名大小：每棵 FORS 树贡献 $(1 + a) \cdot n$ 字节（一个秘密值加上 $a = \log_2 t$ 个认证路径节点），并且有 $k$ 棵树。这一权衡在“s”与“f”的区分中可见：“s”变体使用较大的 $t$ 和适中的 $k$ 以获得更小的签名；“f”变体使用较小的 $t$ 和较大的 $k$ 以更快地构建树（每棵树的认证路径节点更少）。

### <a id="fault-injection-and-timing-side-channels"></a>故障注入与时序侧信道

在 WOTS+ 链计算过程中的故障注入可能暴露较早的链值。一条链在密钥生成和公钥重计算时运行到第 $w - 1$ 步，在签名时运行到消息数字 $d_i$。如果故障反而返回第 $j$ 步的值，对手便可以从该值向前哈希，到达任何更靠后的步 $j, \ldots, w - 1$。这就能为任何在该位置数字落在该范围内的消息伪造签名。对策是签名后验证（verify-after-sign）：在计算完 WOTS+ 签名后，使用验证算法从签名重新推导公钥，并与存储的公钥比较。任何故障都会改变中间值，进而传播为不同的公钥，检查便会失败。

故障攻击不属于普通的 EUF-CMA 模型。它们是实现层面的问题，FIPS 205 明确指示实现者保护 SLH-DSA 免受侧信道和故障攻击（National Institute of Standards and Technology, 2024）。签名后验证只有在重计算独立且覆盖公钥根路径时，才能捕获简单的局部计算故障。它不是完整的防御：在下文的嫁接攻击中，被注入故障的签名仍然能通过验证，因此真实的实现还需要冗余、重复或独立重计算的树计算，或者故障传感器。

时序侧信道的产生，是因为 WOTS+ 签名对链 $i$ 恰好进行 $d_i$ 次哈希，其中 $d_i$ 是消息编码的第 $i$ 个数字（包括校验和数字）。哈希求值的次数随消息摘要和校验和变化，而不随 SK.seed 变化，因此泄漏的是消息摘要结构，而非私钥。在许多签名 API 中消息本来就是公开的，这限制了影响。当签名输入是机密时、当时间信息与故障攻击组合时，或在共享硬件上时，它仍然重要，因此加固后的实现无论消息如何都对每条链哈希 $w - 1$ 次，并选出正确的中间值。代价是每次签名 $(w - 1) \cdot \ell$ 次哈希求值，而不是消息数字之和，在 $w = 16$ 时大致使签名时间翻倍。

### <a id="grafting-fault-induced-wots-reuse-in-the-hypertree"></a>嫁接：超树中由故障诱发的 WOTS+ 重用

对嫁接的防御是冗余：重复或独立重计算的树计算，在释放签名之前进行比较，并覆盖签名所承诺的每个子树根（Castelnovi et al., 2018, sec. 3.4）。对冲签名（FIPS 205 的默认方式）把新的随机性混入每个签名的随机化值 $R$（National Institute of Standards and Technology, 2024, sec. 9.2），但它本身并不能阻止该攻击。签名后验证也不能阻止，因为被注入故障的签名通常能通过验证。Genêt 仍然建议进行验证，因为验证失败的签名表明发生了故障（Genêt, 2023, sec. 7）。

Genêt 称冗余是当前最佳的解决方案。关于随机化签名，他写道：“除非对手能够针对任意消息查询签名，否则随机化签名可以被禁用，因为这种措施并不是防止故障攻击的可靠方式”（Genêt, 2023, sec. 7）。他的判断只涉及对冲作为一种故障对策，而 FIPS 205 指出，在存在侧信道攻击顾虑的平台上应当使用它（National Institute of Standards and Technology, 2024, sec. 9.2）。与上面的链故障一样，嫁接是 EUF-CMA 模型之外的实现攻击，FIPS 205 指示实现者保护 SLH-DSA 免受故障攻击（National Institute of Standards and Technology, 2024）。

超树中的每个 WOTS+ 密钥对其下方计算出的值签名，即一个 XMSS 根，或者在最底层是一个 FORS 公钥。它总是对相同的值签名，因此完好签名者的重用不会揭示任何新东西（第 16 章）。该计算中的一次故障使该密钥对第二个值签名：即第 15 章“叶重用”代码块在其玩具密钥上打印的链重用。对手随后可以对候选根中不可忽略的一部分签名，并通过对其构建的子树进行搜索得到通用伪造（Castelnovi et al., 2018, sec. 3）。原始攻击从确定性签名中取得这种重用：在确定性签名中，$R$ 因而签名位置只取决于消息和秘密密钥。对同一条消息的两次签名中的第二次发生故障，就会改变所签的值。对冲消除了这一前提，但没有消除攻击，因为上层 WOTS+ 密钥位于许多签名路径上（Genêt, 2023）。

有三项结果把该攻击从故障模型推进到在签名者旁边运行的软件：

| 年份与工作 | 故障来源 | 签名模式 | 结果 |
| --- | --- | --- | --- |
| 2018，Castelnovi、Martinelli 与 Prest（Castelnovi et al., 2018） | 作为模型的、子树计算中的一次故障 | 确定性 | 针对 SPHINCS、Gravity-SPHINCS 和 2017 年 SPHINCS+ 提交版本的通用伪造。被注入故障的签名总能通过验证（Castelnovi et al., 2018, sec. 3.2 中的注记 2） |
| 2023，Genêt（Genêt, 2023） | 每次签名一个随机故障，位于均匀选取的一次哈希调用中，在其实验中来自时钟毛刺（Genêt, 2023 中的第 3、4.1 和 6.1 节） | 随机化 | 该攻击在随机化签名下仍然有效，代价见下文。一次随机故障有 86% 到 95% 的概率留下可通过验证的签名（Genêt, 2023, sec. 4.1 中的表 4） |
| 2026，Boy、Purnal、Pätschke、Wilke 与 Eisenbarth（Boy et al., 2026） | Rowhammer，来自签名者逻辑 CPU 核心上的用户级代码（Boy et al., 2026, sec. 3） | 确定性与随机化 | 在商用台式机上针对 OpenSSL 3.5.1 的端到端通用伪造（Boy et al., 2026 中的表 2） |

Genêt 给出了在 FORS 树或顶层以下的 XMSS 树中发生故障时的平均代价。当被攻陷的密钥产生两个不同的 WOTS+ 签名时，嫁接步骤的代价为 $2^{30}$ 到 $2^{55}$ 次哈希求值；当有 32 个签名时为 $2^{13}$ 到 $2^{22}$。把每条伪造消息引导到被嫁接的子树上还需额外 $2^{3}$ 到 $2^{68}$（Genêt, 2023 中的表 2）。他的六个参数集中只有两个——192f 和 256s——属于 FIPS 205（Genêt, 2023 中的表 2 和表 3；National Institute of Standards and Technology, 2024, sec. 11 中的表 2）。

Rowhammer 攻击在确定性模式下经过一小时的攻击活动伪造了 SHAKE-128f 签名，在随机化模式下经过八小时的活动伪造了 SHA2-128s 和 SHAKE-192f 签名（Boy et al., 2026 中的表 2）。其作者对每种模式只运行了一种活动时长，因此这一差距并不能衡量对冲在多大程度上减慢了攻击（Boy et al., 2026, sec. 8）。它假设有一个可用于准备的目标系统副本、DDR4 内存、高分辨率计时器，以及一种能影响签名者何时分配受攻击内存的手段（Boy et al., 2026, sec. 3）。作者没有说明它在更新的硬件和更新的软件上表现如何（Boy et al., 2026, sec. 8.1）。OpenSSL 对他们的披露作出回应，将故障攻击置于其威胁模型之外（Boy et al., 2026, sec. 1.2）。

缓存是另一项被研究的对策。从内存读回 WOTS+ 签名而不是重新计算的签名者，无法被注入故障使它用该密钥对第二个根签名，而且它具有更快的签名速度（Genêt, 2023, sec. 5）。内存把缓存限制在顶部少数几层，而 Genêt 发现他所研究的两种形式都不能妥善保护 SPHINCS+（Genêt, 2023 中的第 5 和 5.1 节）。压缩缓存出自一篇 2026 年由物理故障激发的预印本，它存储每个已缓存 WOTS+ 签名的一个短哈希，并对新计算出的签名进行校验。它检测故障而非排除故障，在缓存内存低于约 256 kB 时优于标准缓存（Azouaoui et al., 2026 中的第 1、3.2 和 7 节）。

## <a id="security-comparison-across-part-iii"></a>第三部分各方案的安全性比较

```python
header = f"{'scheme':<24} {'pre_cl':>7} {'pre_qu':>7} {'coll_cl':>8} {'coll_qu':>8} {'state':>10}"
print(header)
rows = [
    ("Lamport+Merkle (n=32)", 256, 128, 128, 85, "stateful"),
    ("WOTS+/XMSS (n=32)",    256, 128, 128, 85, "stateful"),
    ("SLH-DSA-128s",          128,  64,  64, 42, "stateless"),
    ("SLH-DSA-192s",          192,  96,  96, 64, "stateless"),
    ("SLH-DSA-256s",          256, 128, 128, 85, "stateless"),
]
for nm, pc, pq, cc, cq, st in rows:
    print(f"{nm:<24} {pc:>7} {pq:>7} {cc:>8} {cq:>8} {st:>10}")
# ==> scheme                    pre_cl  pre_qu  coll_cl  coll_qu      state
# ==> Lamport+Merkle (n=32)        256     128      128       85   stateful
# ==> WOTS+/XMSS (n=32)            256     128      128       85   stateful
# ==> SLH-DSA-128s                 128      64       64       42  stateless
# ==> SLH-DSA-192s                 192      96       96       64  stateless
# ==> SLH-DSA-256s                 256     128      128       85  stateless
```

Lamport+Merkle 与 WOTS+/XMSS 使用 $n = 32$ 字节（256 比特）并且是有状态的。它们的原像安全性为 256 比特经典、128 比特量子。SLH-DSA 以更小的 $n$ 值（类别 1 下低至 16 字节）和更大的签名为代价换取无状态性。

量子列一致地是经典原像列的一半（Grover 的平方根加速）。这比格的情形更简单，在格的情形中经典与量子筛法代价之间的差距更窄，且取决于具体的筛法算法。在通用查询模型中，Grover 搜索将原像安全指数减半。目前已知没有亚指数级的量子算法可用于哈希求逆。

碰撞抗性不是瓶颈。固定的公共根使被替换的子树必须重新连接到已认证的计算上，因此对内部节点的攻击需要某个现有节点的第二原像，而不是自由碰撞。第二原像抗性与原像抗性相当，经典为 $2^n$，量子为 $2^{n/2}$。ADRS 分离了位置，因此一次哈希求值不能原样地针对每个位置的目标进行检验，尽管形式化的安全性陈述仍然是异调节参数多目标的。在本章所用的简化通用攻击模型中，占主导的类别直觉是量子原像代价。完整的 SLH-DSA 类别主张还依赖于 FORS 的少次使用分析、超树位置空间、签名查询限制以及具体的参数搜索（Aumasson et al., 2020, sec. 7.1.2）。

## <a id="where-part-iii-ends-and-part-iv-picks-up"></a>第三部分在哪里结束，第四部分从哪里接续

第三部分端到端地构建了一个方案家族，然后对它发起攻击。第 14 章从 Lamport 的一次性签名出发。第 15 章推进到 WOTS+ 和 XMSS，在链长度与签名大小之间权衡，随后付出了状态管理的代价。第 16 章用 FORS 和超树去除了状态。第 17 章把结果组装为 FIPS 205 的 SLH-DSA，而本章对其面临的攻击进行了定价。这五章中的每一种构造都依赖于哈希函数性质，而不依赖任何代数结构；本章开头列出了 Hülsing 与 Kudinov 2022 年证明对其中最后一个方案 SLH-DSA 所要求的性质。对手没有可供利用的数论结构，这就是为什么上面的量子列是一个干净的平方根，而不是一个悬而未决的问题。

第四部分探讨其他假设能换来什么。第 19 章介绍编码理论及其背后的译码问题：借助码的结构很容易，而没有结构的通用译码则是指数级的，尽管对手也可能攻击隐藏结构本身。第 20 章构建 McEliece，它于 1978 年提出，与 RSA 同年。此后没有实际攻击在合适的参数下攻破其二进制 Goppa 路线，但 2026 年的结构分析要求对提交的参数重新评估，第 20 章的状态说明报告了这些分析。第 21 章构建 HQC，NIST 于 2025 年 3 月将其选为附加的基于编码的 KEM。两者把同样的预算花在相反的方向上：McEliece 用 261 KB 的公钥换取 96 字节的密文。

第 22 和 23 章转向同源，先讲数学，再讲 SQIsign，其第三轮规范把一个 83 字节的公钥与一个 200 字节的签名配对。第 24 章以多变量签名结束这次概览。有一个警告跨越了边界：编码相关的章节 19 到 21 把 $n$ 记为码长，或准循环码的一个循环块的长度，而第三部分把 $n$ 记为哈希输出的长度。第 24 章再次把 $n$ 重置为多变量系统中变量的总数。

请把这两个部分理解为同一个光谱的两端，而不是非此即彼的替代方案。第三部分以最大的签名大小提供了全书中最保守的假设。第四部分则在部署范围更窄或密码分析暴露期更短的假设下，提供了基于哈希的构造无法达到的大小。两个部分都没有决定该部署什么。第五部分做这项工作，把 SLH-DSA 与 ML-KEM、ML-DSA 一并作为给定的原语，将它们纳入清单、协议和迁移计划。基于哈希的线索随后两次重新浮现：第 32 章把默克尔承诺构建为第六部分零知识系统的四个承诺家族之一；第 37 章在第七部分中权衡 SLH-DSA-128s 与 ML-DSA-65 用于 Layer-1 交易签名。

## <a id="exercises"></a>练习

1. 自定义参数下的多目标优势。考虑一个假想的类 SLH-DSA 方案，$n = 20$ 字节，$k = 10$，$t = 1{,}024$（$a = 10$），$d = 5$，$w = 16$。计算 $\ell_1$、$\ell_2$、$\ell$、FORS 目标数、WOTS+ 目标数、以比特计的总多目标优势，以及无 ADRS 时的有效原像安全性。在没有 ADRS 的情况下，这个参数集还能达到 128 比特的经典原像查询目标吗？而一个 NIST 类别判定在此算术之外还需要什么？
2. FORS 伪造阈值。对于 SLH-DSA-SHA2-128f（$k = 33$，$t = 64$），计算伪造概率超过 $2^{-64}$ 时的 FORS 实例重用次数 $q$。与 SLH-DSA-SHA2-128s（$k = 14$，$t = 4{,}096$）比较。哪个参数集在 $2^{-64}$ 阈值之前能容忍更多重用，多多少？
3. BHT 碰撞与 NIST 类别。对于 $n$ 比特哈希，BHT 量子碰撞查找算法的代价为 $O(2^{n/3})$ 次量子求值。对于 $n = 128$，这是 $2^{42.7}$，远低于类别 1 的理想化 Grover 查询数 $2^{64}$。解释 NIST 为什么不把类别 1 的下限降到 $2^{42.7}$。从类别 1 与 SLH-DSA 伪造各自需要什么出发，然后讨论量子内存（QRAM）模型、电路深度和门复杂度。
4. 签名后验证的代价。一个 $w = 16$、$\ell = 35$ 的 WOTS+ 实现先对消息签名，然后通过把每个链值向前哈希到公钥端点来验证签名。如果消息数字为 $d_0, d_1, \ldots, d_{\ell-1}$，签名需要 $\sum_i d_i$ 次哈希求值，验证需要 $\sum_i (w - 1 - d_i) = \ell(w-1) - \sum_i d_i$ 次求值。证明无论消息如何，签名后验证总是恰好需要 $\ell(w-1) = 525$ 次哈希求值。解释为什么这使“先签名后验证”的合计哈希调用次数相对于消息保持恒定。说明为什么仅仅次数恒定并不等于完整的常数时间：实现还必须避免泄漏中间值或时序，并且必须在没有数据相关泄漏的情况下完成选择与比较。

这些练习的完整解答和编辑注记见[附录 D，第 18 章](../appendix-d-solutions/ch18)。这是一个独立的练习轨道，用于重建而非阅读。包 `exercises/ch18-hash-cryptanalysis` 实现了本章打印的每一个数字，因为本章打印了它们。它留出的是五个以文字陈述、从未编码的结果：FORS 覆盖的 $q \ll t$ 近似、重复位置的生日估计、多目标归约的量子形式，以及练习 4 的两个分量代价。运行 `PQC_IMPL=exercises pytest tests/ch18`，将你的版本与证明参考实现的那套测试进行评分对照。

## <a id="references"></a>参考文献

- <a id="bib-bernsteinhulsingkolbletal2019"></a>Aumasson, J.-P., Bernstein, D. J., Beullens, W., Dobraunig, C., Eichlseder, M., Fluhrer, S., Gazdag, S.-L., Hülsing, A., Kampanakis, P., Kölbl, S., Lange, T., Lauridsen, M. M., Mendel, F., Niederhagen, R., Rechberger, C., Rijneveld, J., Schwabe, P., &amp; Westerbaan, B. (2020). *SPHINCS+: Submission to the NIST Post-Quantum Cryptography Standardization Process*. NIST PQC Round 3 submission; SPHINCS+ specification v3, 1 October 2020. [https://sphincs.org/data/sphincs+-round3-specification.pdf](https://sphincs.org/data/sphincs+-round3-specification.pdf)
- <a id="bib-aumassonbernsteinbeullensetal2022"></a>Aumasson, J.-P., Bernstein, D. J., Beullens, W., Dobraunig, C., Eichlseder, M., Fluhrer, S., Gazdag, S.-L., Hülsing, A., Kampanakis, P., Kölbl, S., Lange, T., Lauridsen, M. M., Mendel, F., Niederhagen, R., Rechberger, C., Rijneveld, J., Schwabe, P., &amp; Westerbaan, B. (2022). *SPHINCS+: Submission to the NIST Post-Quantum Project, v.3.1*. SPHINCS+ specification v3.1, 10 June 2022. [https://sphincs.org/data/sphincs+-r3.1-specification.pdf](https://sphincs.org/data/sphincs+-r3.1-specification.pdf)
- <a id="bib-azouaouischneiderverbakel2026"></a>Azouaoui, M., Schneider, T., &amp; Verbakel, D. (2026). *A Scalable Fault Countermeasure for SLH-DSA: Trade-offs Between Memory, Performance, and Fault Resilience*. Cryptology ePrint Archive, Paper 2026/759. [https://eprint.iacr.org/2026/759](https://eprint.iacr.org/2026/759)
- <a id="bib-bonehshoup2023"></a>Boneh, D., &amp; Shoup, V. (2023). *A Graduate Course in Applied Cryptography* (v0.6). Free online textbook. [https://toc.cryptobook.us/](https://toc.cryptobook.us/)
- <a id="bib-boypurnalpaetschkeetal2026"></a>Boy, J., Purnal, A., Pätschke, A., Wilke, L., &amp; Eisenbarth, T. (2026, February). SLasH-DSA: Breaking SLH-DSA Using an Extensible End-To-End Rowhammer Framework. *Proceedings of the 2nd Microarchitecture Security Conference (uASC 2026)*. [https://doi.org/10.46586/uasc.2026.009](https://doi.org/10.46586/uasc.2026.009)
- <a id="bib-brassardhoyertapp1998"></a>Brassard, G., Høyer, P., &amp; Tapp, A. (1998). Quantum Cryptanalysis of Hash and Claw-Free Functions. *LATIN ’98: Theoretical Informatics*, *1380*, 163–169. [https://doi.org/10.1007/bfb0054319](https://doi.org/10.1007/bfb0054319)
- <a id="bib-castelnovimartinelliprest2018"></a>Castelnovi, L., Martinelli, A., &amp; Prest, T. (2018). Grafting Trees: a Fault Attack against the SPHINCS Framework. *Post-Quantum Cryptography – PQCrypto 2018*, *10786*, 165–184. [https://doi.org/10.1007/978-3-319-79063-3\_8](https://doi.org/10.1007/978-3-319-79063-3_8)
- <a id="bib-genet2023"></a>Genêt, A. (2023). On Protecting SPHINCS+ Against Fault Attacks. *IACR Transactions on Cryptographic Hardware and Embedded Systems*, *2023*(2), 80–114. [https://doi.org/10.46586/tches.v2023.i2.80-114](https://doi.org/10.46586/tches.v2023.i2.80-114)
- <a id="bib-grover1996"></a>Grover, L. K. (1996). A fast quantum mechanical algorithm for database search. *Proceedings of the 28th Annual ACM Symposium on Theory of Computing (STOC)*, 212–219. [https://doi.org/10.1145/237814.237866](https://doi.org/10.1145/237814.237866)
- <a id="bib-hulsingkudinov2022"></a>Hülsing, A., &amp; Kudinov, M. (2022). Recovering the Tight Security Proof of SPHINCS+. In S. Agrawal &amp; D. Lin (Eds.), *Advances in Cryptology – ASIACRYPT 2022, Part IV* (Vol. 13794, pp. 3–33). Springer. [https://doi.org/10.1007/978-3-031-22972-5\_1](https://doi.org/10.1007/978-3-031-22972-5_1)
- <a id="bib-nist_pqc_criteria"></a>National Institute of Standards and Technology. (2016). *Submission Requirements and Evaluation Criteria for the Post-Quantum Cryptography Standardization Process*. Call for Proposals, Section 4.A.5 (Security Strength Categories). [https://csrc.nist.gov/CSRC/media/Projects/Post-Quantum-Cryptography/documents/call-for-proposals-final-dec-2016.pdf](https://csrc.nist.gov/CSRC/media/Projects/Post-Quantum-Cryptography/documents/call-for-proposals-final-dec-2016.pdf)
- <a id="bib-nist_fips205"></a>National Institute of Standards and Technology. (2024). *FIPS 205: Stateless Hash-Based Digital Signature Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.205](https://doi.org/10.6028/NIST.FIPS.205)

---

**← 上一页：** [第 17 章：从零实现 SLH-DSA（FIPS 205）](ch17-slh-dsa-fips-205) ｜ **下一页：** [第 19 章：面向密码学家的编码理论](../part-4-code-isogeny/ch19-coding-theory-for-cryptographers) →

[返回 Part 索引](index) ｜ [返回总目录](../index)

*最后更新：Oct 21, 2026*
