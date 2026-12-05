---
title: Chapter-1-The-Quantum-Threat
parent: Part-1-Foundations
---

# <a id="_top"></a>第 1 章：量子威胁

[首页](../index) › [第一部分：基础](index) › 第 1 章：量子威胁

## 本页目录

- [经典整数分解：为威胁提供标尺](#classical-factoring-to-calibrate-the-threat)
- [Shor 与 Grover：工作层面的理解](#shor-and-grover-at-working-level)
  - [Shor，1994](#shor-1994)
  - [Grover，1996](#grover-1996)
- [先收集、后解密](#harvest-now-decrypt-later)
- [什么依然有效，以及到哪里寻找](#what-survives-and-where-to-find-it)
- [练习](#exercises)
- [参考文献](#references)

> **开始之前。** 全书整体上假设读者掌握模运算、基础线性代数、基础离散概率、经典算法思维、对已部署密码学（TLS、Diffie-Hellman、AES、证书）的熟悉度，以及 Python 3。本章的要求低于此。本章是对既有结论的推理而非推导，因此权重主要落在已部署密码学相关条目上，数学内容留到第 2 章。完整清单见 [预备知识](../prerequisites) 页面，按每项内容的使用时机分组，并为每个缺口指明一份免费补充资料。本书不会从零教授量子计算。在第六部分之前没有任何内容需要它；预备知识页面为希望更早接触的读者列出了 Quantum Country 的免费入门读物，更深入的参考则是 Nielsen 与 Chuang（Nielsen &amp; Chuang, 2010）。

攻击者坐在一条骨干线缆上，捕获一次仅用经典算法的 TLS 1.3 握手——这次握手协商的是 X25519 或 P-256，而不是混合后量子群。交换中的明文部分很小但至关重要：`ClientHello` 携带客户端临时 Diffie-Hellman 公钥份额，`ServerHello` 携带服务器的公钥份额。两个份额对链路上的任何人都可见（Rescorla, 2026）。随后的 Certificate 与 CertificateVerify 消息都在握手加密下发送，而证书本来就不是保护会话秘密的要素：会话密钥由临时密钥交换派生。攻击者将所有内容（明文密钥份额、加密的握手消息、加密的应用数据）写入廉价磁盘，然后等待。

今天，攻击者无法解密所记录的会话。从 X25519 临时份额中恢复标量在经典计算下不可行，破解 RSA-2048 或 ECDSA/P-256 证书密钥在经典计算下同样困难，而 AES-GCM 会话本身依赖于不受 Shor 算法影响的对称密码原语。经典假设依然成立。

明天，攻击者针对捕获到的 X25519 临时份额运行 Shor 算法。脆弱的对象是临时密钥交换，而不是证书。在 TLS 1.3 中，`CertificateVerify` 签名针对证书公钥进行验证，用于认证此前的握手转录；会话的机密性则来自临时密钥交换（Rescorla, 2026）。事后攻破证书密钥本身并不能解密过去的流量。一旦 Shor 恢复任一方的临时标量，共享秘密便可被重构，握手流量密钥与应用流量密钥便可被派生，所记录的应用数据也就能被解密。当临时群可被 Shor 归约时，经典前向保密并不意味着后量子前向保密。

证书密钥是一个单独的问题。如果服务器使用 RSA、ECDSA、EdDSA 或基于 Shor 可归约群的 Schnorr 进行认证，那么未来的量子攻击者可以从公开验证密钥中恢复签名密钥，并在未来会话中冒充该身份。这是一种不同的威胁：它不会回溯解密所记录的会话，但它让攻击者从今往后能够冒充服务器，除非认证也已经迁移。

“今天”与“明天”之间的差距就是威胁。它有一个名字：先收集、后解密。

当今部署的几乎所有公钥密码学都依赖两个困难问题：分解一个大整数，以及求离散对数。Shor 算法在一台大型容错量子计算机上运行，能在多项式时间内求解这两个问题。这攻破了 RSA、有限域 Diffie-Hellman、椭圆曲线 Diffie-Hellman、ECDSA、EdDSA，以及任何 Shor 可归约群上的 Schnorr：也就是当今部署的大部分公钥认证。本书引用 Shor 的结论，而不对其加以推导。

本书余下部分讲述取代它们的构造以及如何部署这些构造。本章为威胁给出数字和出处；后续每一章都假定此处设定的威胁模型。

本书在第一部分通篇使用一个威胁模型，并在之后加以细化。该威胁模型包含三部分。

1. **对手能力。** 存在一台密码学相关量子计算机（CRQC）：规模足够大、容错、可编程，具备足够多的逻辑量子比特和足够长的运行时间，能够对 256 位椭圆曲线离散对数或 2048 位 RSA 模数执行 Shor 算法。同一对手拥有国家级经典资源用于采集、索引和长期留存；它不具备足够的经典算力，在没有 Shor 的情况下暴力破解现代对称密码原语，或攻击 RSA 与椭圆曲线离散对数问题（ECDLP）。
2. **攻击目标。** 通过 Shor 对非对称原语进行密钥恢复，通过 Grover 对对称密码原语实现暴力破解加速。伪造那些在长期存活的经典公钥下仍能通过验证的对象、解密过去的密文、在未来会话中冒充身份，都属于攻击范围。针对待处理公共账本交易的实时 on-spend 攻击也在范围内——当一笔待处理交易在一个区块将其包含之前暴露出（或使攻击者能够恢复）Shor 可攻破的公钥验证密钥时。攻击者有足够时间恢复私钥并对合法交易进行抢跑或替换。在 Babbush 等人分析的分钟级场景中，这需要快速时钟的超导硬件（Babbush et al., 2026）。
3. **知识模型。** 对手知道公开算法。对手多年来一直在记录密文和握手，并将继续这样做。对手可以在捕获与攻击之间等待。

关于该模型有两点说明。

第一，它并不假设量子计算机仍待在学术实验室里。最坏情况是国家级对手，或资金充足的商业运营者，拥有维持一台容错机器运行的预算。下面的资源估算告诉你“资金充足”必须覆盖什么。

第二，该模型刻意独立于迁移时间表。“何时”是密码学界无法用一个日期回答的问题。“什么会被攻破，以及被攻破到什么程度”则是密码学界已经用数字回答的问题。本章余下部分讲这些数字。

第 2 章引入代数，第 3 章引入后量子各家族所依赖的问题，第 4 至第 6 章将该威胁模型应用于它所攻破的原语。目前，三条要点已经足够。

## <a id="classical-factoring-to-calibrate-the-threat"></a>经典整数分解：为威胁提供标尺

在 Shor 之前，整数分解是困难的。在 Shor 之后，整数分解变得容易。

RSA 的安全性依赖一个实际假设：没有高效的经典算法能分解一个正确生成的公开模数 $n = pq$。已知最好的通用经典算法运行于亚指数时间，而非多项式时间。目前尚不知道任何超多项式经典下界的证明。教科书式攻击是试除法：从 $2$ 到 $\sqrt{n}$ 逐一尝试每个候选除数，并在第一个整除 $n$ 的除数处停止。对于玩具模数，这会在微秒内完成。对于真实模数，它在宇宙的年龄内也无法完成。

下面是一个极小的 RSA 模数，以及破解它的试除法例程：

```python
def factor_trial_division(n: int) -> tuple[int, int] | None:
    """Return (p, q) with p * q == n if n is composite, else None.


    Trial division up to sqrt(n) is correct for any composite, since every
    composite has a prime factor at most sqrt(n). It is just catastrophically
    slow for moduli the size of any real RSA key.
    """
    candidate = 2
    while candidate * candidate <= n:
        if n % candidate == 0:
            return candidate, n // candidate
        candidate += 1
    return None




toy_modulus = 3233  # the secret factors are 53 and 61
result = factor_trial_division(toy_modulus)
assert result is not None
p, q = result
print(f"{toy_modulus} = {p} x {q}")
# ==> 3233 = 53 x 61
```

本章打印的每个 Python 代码块也是配套仓库 `chapter-code/ch01/` 下的独立文件，每个代码块一个文件。[附录 C](../appendices/appendix-c-environment-setup) 介绍了克隆方式和它们运行的环境。

在 $n = 3233$ 时，这会立即返回。现在扩大规模。对于 RSA-2048，$\sqrt{n}$ 的量级为 $2^{1024} \approx 1.8 \times 10^{308}$。单核以每秒 $10^9$ 次试除计算，大约需要 $1.8 \times 10^{308} / 10^9 \approx 1.8 \times 10^{299}$ 秒。一年约有 $3.15 \times 10^7$ 秒，因此大约为 $5.7 \times 10^{291}$ 年。宇宙年龄约为 $1.4 \times 10^{10}$ 年。差距不是靠增加更多核心就能解决的问题。

存在更快的经典整数分解算法。通用数域筛法运行于亚指数时间，其首项常数复杂度为

$$
\exp\!\left(\left(\left(64/9\right)^{1/3} + o(1)\right) (\ln n)^{1/3} (\ln \ln n)^{2/3}\right),
$$

其中 $(64/9)^{1/3} \approx 1.923$。这就是现代 RSA 参数所针对的算法。选择 RSA-2048 是为了让数域筛法攻击的预期成本超出任何愿意资助的经典预算。

Shor 算法将整数分解变成量子计算机上的多项式时间问题。运行时间不是 $\log n$ 的亚指数，而是 $\log n$ 的多项式。同一个在经典计算下遥不可及的 2048 位模数，在已发表的容错资源估算下，成为一项耗时数小时到数月的任务，具体取决于体系结构和所选的时空点。对于 256 位椭圆曲线离散对数，最新的估算在快速时钟超导假设下可达到分钟级运行时间。下一节给出资源数字。

## <a id="shor-and-grover-at-working-level"></a>Shor 与 Grover：工作层面的理解

两个量子算法造成了这种破坏。两个都要了解。

### <a id="shor-1994"></a>Shor，1994

Shor 算法（Shor, 1994）在容错量子计算机上以多项式时间求解整数分解和离散对数。这足以攻破当今大规模使用的前量子公钥原语：

- RSA 加密与签名，因为分解模数即可恢复私钥
- 有限域 Diffie-Hellman，因为高效的离散对数算法可以从公钥份额中恢复私有指数并攻破该交换
- 椭圆曲线 Diffie-Hellman（包括 X25519），因为针对椭圆曲线离散对数问题的高效算法可以从公钥份额中恢复私有标量，而 Shor 正是这样一种算法
- ECDSA 与 EdDSA（Ed25519、Ed448），因为 Shor 可以从公钥验证密钥中恢复签名者的私有标量，之后伪造便轻而易举
- 任何 Shor 可归约群上的 Schnorr 签名，包括 Bitcoin Taproot 中使用的 secp256k1 Schnorr

Bitcoin Taproot 输出（Wuille, Nick, &amp; Ruffing, 2020; Wuille, Nick, &amp; Towns, 2020）在输出脚本中公布一个 32 字节的 x-only secp256k1 输出公钥。该密钥可能是内部密钥加上脚本树承诺的调整，但它仍然是一个离散对数公钥。一旦 Shor 对 secp256k1 变得实用，对应的私有标量便可被恢复。Ethereum 有一个相关的暴露模式：任何发送过标准 ECDSA 交易的外部拥有账户（EOA）都已暴露足够的签名材料，可据以恢复其公钥验证密钥。Ethereum 设计上使用可恢复的 ECDSA 签名来签署交易，Yellow Paper 的附录 F 定义了实现这一点的恢复函数（Wood, 2025）。从公钥验证密钥出发，未来具备 Shor 能力的攻击者可以恢复私钥。这两类密钥都位于不可篡改的账本上，一旦 Shor 落地便变得可伪造。第七部分（第 36 章和第 37 章）详细讲述 L1 签名迁移。

随着算法改进不断累积，针对具体参数集运行 Shor 的资源估算在过去五年里不断收紧。

- Roetteler、Naehrig、Svore 和 Lauter（Roetteler et al., 2017）给出了针对 256 位椭圆曲线离散对数运行 Shor 的 2023 年前权威资源估算。
- Gidney 与 Ekerå（Gidney &amp; Ekerå, 2021）表明，借助表面码纠错层，使用约 2000 万个带噪声的物理量子比特，可在约 8 小时内分解 RSA-2048。
- Webber 等人（Webber et al., 2022）研究了资源估算如何依赖硬件规格，其中包括码周期时间——在超导与离子阱等不同设计之间，码周期时间可能相差数个数量级。他们的密码学案例研究是 Bitcoin 网络使用的 256 位椭圆曲线密钥。他们报告称，在一小时内破解一把密钥需要 3.17 亿个物理量子比特，在一天内破解则需要 1300 万个。这些数字假设表面码具有一微秒的码周期、$10^{-3}$ 的物理门错误率，以及约 10 微秒的反应时间——即测量、通信、解码一个结果并将其向前传递所需的时间。要点在于方法论：这些成本数字是硬件模型的函数，而非物理常数，当假设改变时它们也会改变。
- Litinski（Litinski, 2023）削减了针对 256 位 ECDLP 的 Toffoli 门计数。其头条数字——每把密钥约 5000 万个 Toffoli 门——是在更多实例同时破解密钥、共享模逆运算时的极限。它包含一个 $10/9$ 的因子，用于在密钥之间复用同一个量子态。在严格的二维最近邻网格上，以同样方式复用其状态的单个实例，在该因子之前每把密钥需要 1.09 亿个 Toffoli 门，占用 6000 个逻辑量子比特。这两个数字都没有覆盖整把密钥：量子计算机产出 256 位中的 208 位，留下 $2^{48}$ 个候选，供约 $10^6$ CPU 小时的经典搜索。
- Roetteler 等人对一整把密钥统计为 $1.26 \times 10^{11}$ 个 Toffoli 门（Roetteler et al., 2017 中的表 2），这还没有计入 Litinski 引入并称为最多 5 倍的三种修改。这三项修改至多只能解释该计数与 Litinski 的 5000 万之间约 2,500 倍差距中的 5 倍。运行时间取决于体系结构，而不仅仅是门数，并且这样的计算从未被执行过。
- Gidney（Gidney, 2025）在《How to factor 2048-bit RSA integers with less than a million noisy qubits》一文中回到 RSA-2048 问题，将物理量子比特估算从约 2000 万降低到不足 100 万。在与 2021 年估算相同的表面码和门错误假设下，运行时间延长到不足一周。这一下降来自算法和纠错方面的改进（近似余数算术、yoked 表面码、魔术态培养），而非硬件假设的变化。该论文是这些技术的参考文献，本书不涵盖这些技术。
- Webster 等人（Webster et al., 2026）在一篇预印本中将 RSA-2048 的物理量子比特数降至 10 万以下，使用的是量子低密度奇偶校验（qLDPC）码架构而非表面码。他们假设 $10^{-3}$ 的物理错误率、一微秒的码周期和 10 微秒的反应时间。在这些假设下，该计数是量子比特与预期运行时间之间权衡曲线上的一个点：约一个月时不足 10 万个物理量子比特，约一周时约 14 万个，约一天时约 40 万个。该码需要物理量子比特之间超出最近邻的连接，而表面码不需要，因此它假设的硬件与上述估算不同。相对于 Gidney 的表面码估算——该论文将其定为 100 万量子比特和五天——其一天点通过该架构和 Gidney 算法的并行版本节省了量子比特和时间。更小的计数则以更长的运行时间换取量子比特。
- Babbush 等人（Babbush et al., 2026）报告了在不足 50 万个物理量子比特和分钟级运行时间下，针对 secp256k1 的 ECDLP 资源估算。该运行时间与 Bitcoin 约 10 分钟的平均出块间隔相当，这就将 on-spend 攻击纳入范围。攻击者在待处理交易中看到 Shor 可攻破的验证密钥后，能够及时恢复私钥，在一个区块将其包含之前抢先或替换它。该论文在快速时钟超导配置下分析了这一点。

关于这些数字，有两点很重要。

第一，它们中的每一个都是成本估算，而不是时间表。估算回答的是“如果你建造了一台，机器需要多大，任务需要多长时间”；它不回答“什么时候会有人建造一台”。“何时”的答案取决于硬件进展，而估算并不对此建模。

第二，轨迹是向右下方移动的。年复一年，新的工作发表出更紧的界。威胁模型应针对已发表的最紧估算，而不是最松的估算，并应在新估算出现时更新。

在 2024 年底——这三幅图所覆盖的最晚日期——已演示的硬件处于什么水平？IBM Condor 有 1,121 个物理量子比特（Gambetta, 2023）。IBM Heron r2 有 156 个物理量子比特（Gambetta &amp; Mandelbaum, 2024）。Google Willow 有 105 个物理量子比特（Acharya et al., 2024）。这些都不具备上述任何 Shor 估算所假设的规模下的容错能力；Willow 是首个演示了低于阈值的逻辑量子比特错误抑制的超导设备，而这是容错机制的前提条件，而非其展示。

“已演示的物理量子比特”与“在 RSA-2048 或 secp256k1 上运行 Shor 所需的物理量子比特”之间的差距在原始数量上是数个数量级，但原始数量并不是真正重要的指标。相关的维度是容错、逻辑量子比特错误率、表面码周期时间、量子比特连通性，以及可靠运行长电路的能力。这些维度上的进展才是缩小差距的关键。本书对长期存活密码材料的工作假设是，该差距最终会闭合。威胁模型基于这一假设，而非某个具体的到来日期。

厂商路线图在这条轨迹上给出了具体日期。IBM 的量子路线图计划在 2029 年向客户提供 Starling：一台模块化、纠错的量子中心超级计算机，拥有 200 个量子比特，能够运行 1 亿个门（IBM Research, 2025）。IBM 2025 年 6 月对该路线图的公告将这 200 个算作逻辑量子比特（IBM, 2025）。本书将厂商目标视为预测而非承诺，并继续基于轨迹、而非任何单一标注日期的里程碑来设定威胁模型。

### <a id="grover-1996"></a>Grover，1996

Grover 算法（Grover, 1996）在非结构化搜索上带来二次加速。如果对某个原语的攻击可归约为在 $N$ 个可能值中搜索，经典攻击者的运行时间为 $O(N)$，而 Grover 攻击者的运行时间为 $O(\sqrt{N})$。

朴素的 $\sqrt{N}$ 是理想化串行查询模型中的成本，而不是具体的攻击成本。每一次 Grover 迭代都必须在纠错下、在攻击者能够容忍的任何电路深度预算内，可逆地评估目标原语。真实成本是 $\sqrt{N}$ 乘以一次预言机调用的量子成本，再加上随之而来的深度与并行化开销。Grassl 等人（Grassl et al., 2016）与 Jaques 等人（Jaques et al., 2020）计算了针对 AES 密钥搜索的具体 Grover 成本，发现它远高于朴素界。这就是为什么 NIST 将 AES-128 密钥搜索用作 Category 1 基准，而不是在 Grover 之下将 AES-128 视为过时。

对于对称密码原语，Grover 仍然是需要考量的主要量子攻击。在下界近似层面，其效果比 Shor 更简单：

- AES-128 经典情况下有 $2^{128}$ 的暴力搜索空间。在理想化串行查询模型中，Grover 将其降至约 $2^{64}$ 次量子预言机查询，但具体成本仍然更高，因为每次预言机调用都必须可逆地评估 AES，而且深度、纠错和并行化开销都很重要（Grassl et al., 2016; Jaques et al., 2020）。NIST 将其保留为 Category 1。
- AES-256 经典情况下为 $2^{256}$，Grover 下为 $2^{128}$（下界），这没问题。
- SHA-256 原像搜索经典情况下为 $2^{256}$，Grover 下为 $2^{128}$（下界），同样没问题。
- SHA-384、SHA-512、SHA3-384、SHA3-512 的安全性裕度更大。

原像抗性与碰撞抗性不会以相同速率退化，这就是下面的类别同时点名两者的原因。Grover 以约 $2^{n/2}$ 次查询搜索 $n$ 位的原像空间。碰撞寻找更便宜：Brassard-Høyer-Tapp 算法以约 $2^{n/3}$ 次量子求值找到一个碰撞（Brassard et al., 1998），而经典生日界约为 $2^{n/2}$。查询计数并非具体成本，这里的差距很重要。BHT 以同样 $2^{n/3}$ 规模的量子可访问内存换取其加速，因此仅凭查询指数并不能决定一个 NIST 类别。NIST 针对多种资源指标来衡量一次攻击，而非单一指标，类别比较需要具体的电路与内存成本模型（National Institute of Standards and Technology, 2016）。第 18 章针对基于哈希的签名推演这两个界，第 32 章据其确定参数规模。

对对称密码原语的缓解通常很简单：增大相关的安全参数（分组密码的密钥长度、哈希函数的输出长度、MAC 在需要时的标签与密钥大小）。更困难的迁移是非对称的，因为 RSA、有限域 DH、ECDH、ECDSA、EdDSA 以及 Shor 可归约群上的 Schnorr 都没有类似的单行修复。它们需要新的原语。NIST 的后量子安全类别正是按这些术语定义的（National Institute of Standards and Technology, 2016）。共有五个，而不是三个：

- Category 1：至少与 AES-128 密钥搜索一样困难的任何攻击
- Category 2：SHA-256 或 SHA3-256 碰撞搜索
- Category 3：AES-192 密钥搜索
- Category 4：SHA-384 或 SHA3-384 碰撞搜索
- Category 5：AES-256 密钥搜索

FIPS 203、204 和 205 中标准化的每个 PQC 参数集都对应到这些类别之一。讨论格参数选择时，第 13 章会回到这些类别。

在 Shor 可归约的问题上，Grover 被 Shor 支配；对于对称密码原语，它仍是需要考量的主要量子攻击。阅读大众报道时不要把两种算法混为一谈。它们经常被混为一谈。


## <a id="harvest-now-decrypt-later"></a>先收集、后解密

Shor 的后果是：威胁并不会等到量子计算机到来才发生。任何密文，只要其机密性依赖于 Shor 可攻破的公钥层，或依赖于今天记录的仅经典密钥交换，那么在 Shor 能够大规模执行的那一天便已暴露。这就是“先收集、后解密”，缩写为 HNDL。第 34 章将同一时间问题的证明系统版本称为“先收集、后伪造”，即 CNFL（Renz, 2026），其中暴露的资产是一个在交叉点之后仍然接受证明的验证者。签名一侧不具备那种形态，故此处不另命名：验证密钥按构造即是公开的，因此无需先记录任何东西。一旦 Shor 从仍受信任的验证密钥中恢复出签名密钥，攻击者就能伪造在旧信任锚下通过验证的对象，无论它此前是否收集过任何东西。

Mosca（Mosca, 2018）用一个不等式来刻画时间问题。设 $X$ 为秘密的有用寿命，$Y$ 为迁移系统所需的时间，$Z$ 为量子计算机（或其他某种方法）攻破当今已部署公钥密码学所需的时间。Mosca 将 $Z$ 称为崩溃时间。如果 $X + Y > Z$，问题已经到来：在迁移结束时仍受量子脆弱密码学保护的数据，可能在 $X$ 年到期之前就被攻破。该不等式有三个未知数。$X$ 是数据所有者的责任，$Y$ 是组织的责任，而 $Z$ 不属于任何人。估算 $Y$ 对任何非平凡系统都是一项长达数年的规划工作；估算 $X$ 取决于数据类别；$Z$ 没有可靠的共识日期。机构可以设定迁移截止日期，专家可以为规划区间辩护，但截至 2026 年 10 月 19 日，没有人能为 CRQC 给出一个可靠的到来日期。

实际后果是：对于机密性必须维持到 2030 年代中期及以后的数据，迁移不是可以推迟的事情。本书采用“机密性寿命超过约 2035 年”作为操作经验法则，用来将某个秘密归类为 HNDL 暴露。该阈值是一种规划启发式，而非从那些政策截止日期推导出来的。每个部署的正确阈值取决于其自身假设的量子到来区间。

若干国家政策锚定了时间表。英国国家网络安全中心（NCSC）设定了一条分阶段的路径，包含三个日期：2028 年前制定迁移计划，2031 年前完成高优先级迁移，2035 年前完成全面迁移（UK National Cyber Security Centre, 2025）。在美国，第 10 号国家安全备忘录（NSM-10，一份 2022 年的白宫备忘录）提出了到 2035 年尽可能缓解量子风险的目标。国家安全局（NSA）打算让国家安全系统远早于 2035 年目标实现抗量子（US National Security Agency, 2026）。国家安全系统委员会政策 15（CNSSP 15）设定了 2031 年 12 月 31 日的里程碑，强制使用 NSA 商业国家安全算法套件 2.0（CNSA 2.0）中的算法（US National Security Agency, 2026）。

对于民用联邦系统，第 14412 号行政命令（2026 年 6 月）指示管理和预算办公室（OMB）发布包含两个日期的指南。根据该指南，各机构必须在 2030 年 12 月 31 日前将其高价值资产和高影响系统迁移到后量子密钥建立，并在 2031 年 12 月 31 日前迁移到后量子签名。OMB 备忘录 M-26-15 为非国家安全联邦系统实施了该命令。各机构必须执行优先排序的迁移，分为五个阶段规划，最后一个阶段应在 2035 年前完成剩余系统，并考虑风险以及商业产品所能提供的能力（Office of Management and Budget, 2026; The White House, 2026）。这些时间表对本书余下部分至关重要。第五部分正是关于如何满足它们。

下图显示了任何长期数据所关心的时间窗口。上排是数据的机密性需求。下排是周围世界的密码学能力。右侧的重叠部分就是 HNDL 暴露：密文仍然敏感、而对手此时已拥有 Shor 的那段时间跨度。

![HNDL 窗口](../figures/ch01-fig1.svg)

*图 1.1。当今天捕获的数据必须在 CRQC 到来日期 Z 之后仍保持机密时，HNDL 暴露便存在。2035 标记是迁移规划目标，而不是对 Z 的预测。*

## <a id="what-survives-and-where-to-find-it"></a>什么依然有效，以及到哪里寻找

Shor 并不会攻破每一个公钥原语。它攻破的是那些安全性依赖于整数分解或离散对数困难性的原语。本书从零构建的四个家族背后的问题，截至 2026 年 10 月 19 日尚无已知的量子多项式时间算法。

四个家族构成了本书技术部分的基础。

- **基于格**的方案依赖结构化格假设。ML-KEM（FIPS 203，(National Institute of Standards and Technology, 2024a)）基于模带误差学习（Module Learning With Errors, MLWE）问题，ML-DSA（FIPS 204，(National Institute of Standards and Technology, 2024b)）基于 MLWE 以及一个称为 SelfTargetMSIS 的模短整数解（Module Short Integer Solution）非标准变体。MLWE 本身的困难性依赖于模格上的计算问题被假定为困难，该家族由此得名。ML-KEM 是旗舰密钥封装机制（KEM），ML-DSA 是两个签名旗舰之一。第二部分从零构建两者。
- **基于哈希的签名**依赖哈希函数的原像抗性及相关性质，例如由其构建的带密钥函数的伪随机性，而非依赖碰撞抗性。FIPS 205 对后半部分有明确说明：即使对实例化 SLH-DSA 内部结构的函数而言碰撞是可行的，据信也不会对其安全性产生不利影响。碰撞抗性在摘要环节发挥作用——当消息在签名前被哈希时，以及对于需要消息绑定签名的应用（National Institute of Standards and Technology, 2024c）。SLH-DSA 是无状态基于哈希签名的旗舰。第三部分从零构建 SLH-DSA。
- **基于编码**的方案归约为纠错码的译码问题。Classic McEliece 在一个 Goppa 码族中隐藏结构；HQC 使用基于准循环码的设计，并于 2025 年 3 月被 NIST 选为 ML-KEM 的备用 KEM（National Institute of Standards and Technology, 2025a），NIST 预计最终 FIPS 出版物将在 2027 年推出（National Institute of Standards and Technology, 2025b）。截至 2026 年 10 月 19 日，尚未发布该标准的任何草案。第四部分从零构建两者，从 1978 年最初的 McEliece 构造开始。
- **基于同源**的方案归约为寻找两条超奇异椭圆曲线之间的同源。SQIsign 于 2026 年 5 月晋级 NIST 附加数字签名流程的第三轮（National Institute of Standards and Technology, 2026），且截至 2026 年 10 月 19 日尚不是 FIPS 标准。它没有像 SIDH 或 SIKE 那样受到影响，因为其安全性并不依赖 Castryck 与 Decru 所利用的挠点泄漏。第四部分讲解一个简化版 SQIsign。

截至 2026 年 10 月 19 日，一项计划中的第三项 NIST 签名标准——源自 FALCON 的 FN-DSA（快速傅里叶基于格的数字签名算法，Fast-Fourier lattice-based digital signature algorithm）——正作为 FIPS 206 制定中，将与 ML-DSA（FIPS 204）和 SLH-DSA（FIPS 205）并列。2025 年 9 月，NIST 称 FIPS 206 初始公开草案即将发布、正等待批准（Perlner, 2025）。截至 2026 年 10 月 19 日，该初始公开草案尚未发布，最终标准将在其公开征求意见期之后推出。本书先讲解 ML-DSA 和 SLH-DSA，因为它们已经最终定稿。

对称密码原语完全不受 Shor 影响，并在相关安全参数按需配置时不受 Grover 影响。AES-256 对对称加密而言是保守选择。SHA-256 与 SHA3-256 仍然适合原像和 MAC 类用途，对于碰撞敏感的设计则根据所需的 NIST 类别选择更长的输出（SHA-384、SHA3-384 或更长）。HMAC 在使用足够的密钥和输出进行实例化时仍然可靠。不能存活的是任何将对称材料包裹在 Shor 可归约公钥层内的协议。例如在 TLS 1.3 握手中，保护会话的带关联数据的对称认证加密（AEAD）（通常是 AES-GCM 或 ChaCha20-Poly1305）是没问题的。脆弱点在于用于建立共享秘密的 X25519 密钥交换，TLS 流量密钥正是由此派生。替换密钥交换，保留 AEAD。第 27 章给出混合构造，第 28 章详细讲述整个机群的迁移。

本书没有从零构建的一个家族是多变量二次型。UOV 有着悠久的历史。它、MAYO 和 SNOVA 于 2026 年 5 月晋级 NIST 附加数字签名流程的第三轮（National Institute of Standards and Technology, 2026），一同晋级的还有 SQIsign 以及从 NIST 于 2024 年 10 月宣布的 14 个第二轮晋级者中选出的另外五个方案（National Institute of Standards and Technology, 2024d）。多变量签名可以非常小，有时可与 ECDSA 竞争，但代价通常是很大的公钥。这种权衡加上一段艰难的分析历史，使得保守的参数选择比格或哈希更难。第 24 章讲述它们以及附加签名入口（on-ramp）——该入口存在的部分目的就是应对 ML-DSA 和 SLH-DSA 产生的千字节级签名。这些大小在 TLS、QUIC 和证书繁多的协议中造成了真实的带宽压力。

NIST 也在从 SLH-DSA 一侧解决这个问题。SP 800-230（2026 年 4 月初始公开草案）为有限使用的签名密钥增加了参数集，签名上限为 $2^{24}$ 次，面向不需要无限签名预算的软件签名、固件签名和数字证书场景（Moody &amp; Dang, 2026）。第 29 章从部署角度讲述软件与固件签名。

标准化跑在部署前面，而部署是不均衡的。混合密钥交换（X25519 + ML-KEM）是 Chrome 131 及更高版本的默认设置（Adrian et al., 2024; Westerbaan, 2025），并且只要客户端提供混合群，Cloudflare 的边缘就会为几乎所有客户协商它（Westerbaan, 2025）。签名则更加落后。WebPKI 证书、SSH 主机密钥、代码签名与固件签名系统以及区块链签名仍以经典算法为主。迁移本书涵盖的这些内容，是第五部分（WebPKI、代码与固件签名）和第七部分（区块链）的工作。

## <a id="exercises"></a>练习

1. 考虑一条今天记录的 TLS 1.3 连接，它使用 X25519 进行密钥交换、使用基于 P-256 的 ECDSA 进行服务器认证、并使用 AES-256-GCM 传输应用数据。对于这三种原语中的每一种，说明适用哪种量子算法（Shor 或 Grover）、未来的量子攻击者从中能获得什么，以及该原语必须被替换还是可以保持不变。然后用两三句话解释，为什么多年后恢复服务器的 ECDSA 签名密钥本身并不能解密所记录的会话。
2. 编写试除法例程的一个计数变体 `factor_trial_division_counted`，在返回因子对的同时返回候选除法的次数。从上面打印的代码块出发，保持其不变。计数才是练习，搜索不是，本章的测试套件会检查两者一致。打印出计数与因子对，并针对 $3233 = 53 \times 61$ 予以确认。然后，利用本章的 RSA-2048 试除法估算，用两句话解释为什么即使将经典实现加速四十个数量级，攻击仍然不可行。（可选：将 2048 位模数上的最坏情况计数表示为 10 的幂，并假设每次候选除法耗时一纳秒，将其与以纳秒计的宇宙年龄（约 $4 \times 10^{26}$ ns）作比较。）
3. 选择一个你依赖的、必须在许多年内保持机密或可验证的系统或数据类别：文档存档、固件签名密钥、长期存活的 TLS 会话日志，或区块链账户。估算 $X$（数据必须受保护的年限）和 $Y$（你的组织迁移它所需的年限）。然后在 $Z$（CRQC 到来的年限）的两个假设值下评估 Mosca 不等式 $X + Y > Z$。取一个较早值和一个较晚值，取自诸如 Global Risk Institute 调查（Mosca &amp; Piani, 2026）之类的概率预测，而非取自迁移截止日期。说明 $X$、$Y$ 和 $Z$ 中哪些是你已知的、哪些是你假设的，并说明迁移是否应立即开始。如果某个值未知，说明你会测量什么来将其确定下来。
4. （可选。）阅读 Gidney 与 Ekerå（Gidney &amp; Ekerå, 2021）的摘要，并将其头条 RSA-2048 估算与 Gidney（Gidney, 2025）进行比较。记录各自报告的物理量子比特数和运行时间。然后用两句话解释，为什么两者之间四年的差距是时空与纠错设计的比较，而不是量子硬件提升了二十倍的证据。目的是练习在摘要层面阅读资源估算论文，而不必钻研其内部细节。

这些练习的详解与编辑说明见 [附录 D 第 1 章](../appendix-d-solutions/ch01)。另有一条重建而非阅读的赛道：包 `exercises/ch01-quantum-threat` 将本章讲授的每个函数都替换成了桩。运行 `PQC_IMPL=exercises pytest tests/ch01`，将你的版本与证明参考实现正确的测试套件进行评分。

## <a id="references"></a>参考文献

- <a id="bib-willow2024"></a>Acharya, R., et al. (2024). Quantum error correction below the surface code threshold. *Nature*, *638*, 920–926. [https://doi.org/10.1038/s41586-024-08449-y](https://doi.org/10.1038/s41586-024-08449-y)
- <a id="bib-googlechromemlkem131"></a>Adrian, D., Benjamin, D., Beck, B., &amp; O’Brien, D. (2024). *A new path for Kyber on the web*. security.googleblog.com/2024/09/a-new-path-for-kyber-on-web.html. [https://security.googleblog.com/2024/09/a-new-path-for-kyber-on-web.html](https://security.googleblog.com/2024/09/a-new-path-for-kyber-on-web.html)
- <a id="bib-babbush2026"></a>Babbush, R., Zalcman, A., Gidney, C., Broughton, M., Khattar, T., Neven, H., Bergamaschi, T., Drake, J., &amp; Boneh, D. (2026). Securing Elliptic Curve Cryptocurrencies against Quantum Vulnerabilities: Resource Estimates and Mitigations. *PRX Quantum*, *7*(3), 031001. [https://doi.org/10.1103/j3xf-bw18](https://doi.org/10.1103/j3xf-bw18)
- <a id="bib-brassardhoyertapp1998"></a>Brassard, G., Høyer, P., &amp; Tapp, A. (1998). Quantum Cryptanalysis of Hash and Claw-Free Functions. *LATIN ’98: Theoretical Informatics*, *1380*, 163–169. [https://doi.org/10.1007/bfb0054319](https://doi.org/10.1007/bfb0054319)
- <a id="bib-ibm_condor_2023"></a>Gambetta, J. (2023). *The hardware and software for the era of quantum utility is here*. IBM Quantum Computing Blog. [https://www.ibm.com/quantum/blog/quantum-roadmap-2033](https://www.ibm.com/quantum/blog/quantum-roadmap-2033)
- <a id="bib-ibm_heron_r2_2024"></a>Gambetta, J., &amp; Mandelbaum, R. (2024). *IBM Quantum delivers on performance challenge made two years ago*. IBM Quantum Computing Blog. [https://www.ibm.com/quantum/blog/qdc-2024](https://www.ibm.com/quantum/blog/qdc-2024)
- <a id="bib-gidney2025"></a>Gidney, C. (2025). *How to factor 2048 bit RSA integers with less than a million noisy qubits*. arXiv:2505.15917. [https://arxiv.org/abs/2505.15917](https://arxiv.org/abs/2505.15917)
- <a id="bib-gidneyekera2021"></a>Gidney, C., &amp; Ekerå, M. (2021). How to factor 2048 bit RSA integers in 8 hours using 20 million noisy qubits. *Quantum*, *5*, 433. [https://doi.org/10.22331/q-2021-04-15-433](https://doi.org/10.22331/q-2021-04-15-433)
- <a id="bib-grassl2016"></a>Grassl, M., Langenberg, B., Roetteler, M., &amp; Steinwandt, R. (2016). Applying Grover’s algorithm to AES: quantum resource estimates. *Post-Quantum Cryptography – PQCrypto 2016*, 29–43. [https://arxiv.org/abs/1512.04965](https://arxiv.org/abs/1512.04965)
- <a id="bib-grover1996"></a>Grover, L. K. (1996). A fast quantum mechanical algorithm for database search. *Proceedings of the 28th Annual ACM Symposium on Theory of Computing (STOC)*, 212–219. [https://doi.org/10.1145/237814.237866](https://doi.org/10.1145/237814.237866)
- <a id="bib-ibm_starling_2025"></a>IBM. (2025). *IBM Sets the Course to Build World’s First Large-Scale, Fault-Tolerant Quantum Computer at New IBM Quantum Data Center*. IBM Newsroom. [https://newsroom.ibm.com/2025-06-10-IBM-Sets-the-Course-to-Build-Worlds-First-Large-Scale,-Fault-Tolerant-Quantum-Computer-at-New-IBM-Quantum-Data-Center](https://newsroom.ibm.com/2025-06-10-IBM-Sets-the-Course-to-Build-Worlds-First-Large-Scale,-Fault-Tolerant-Quantum-Computer-at-New-IBM-Quantum-Data-Center)
- <a id="bib-ibm_roadmap_2025"></a>IBM Research. (2025). *IBM Quantum Roadmap*. IBM Technology Atlas. [https://www.ibm.com/roadmaps/quantum/](https://www.ibm.com/roadmaps/quantum/)
- <a id="bib-jaques2020"></a>Jaques, S., Naehrig, M., Roetteler, M., &amp; Virdia, F. (2020). Implementing Grover oracles for quantum key search on AES and LowMC. *Advances in Cryptology – EUROCRYPT 2020*. [https://doi.org/10.1007/978-3-030-45724-2\_10](https://doi.org/10.1007/978-3-030-45724-2_10)
- <a id="bib-litinski2023"></a>Litinski, D. (2023). *How to compute a 256-bit elliptic curve private key with only 50 million Toffoli gates*. [https://arxiv.org/abs/2306.08585](https://arxiv.org/abs/2306.08585)
- <a id="bib-nist_sp800230ipd"></a>Moody, D., &amp; Dang, Q. (2026). *NIST SP 800-230 ipd: Additional SLH-DSA Parameter Sets for Limited-Signature Use Cases*. National Institute of Standards and Technology. [https://doi.org/10.6028/NIST.SP.800-230.ipd](https://doi.org/10.6028/NIST.SP.800-230.ipd)
- <a id="bib-mosca2018"></a>Mosca, M. (2018). Cybersecurity in an era with quantum computers: will we be ready? *IEEE Security &amp; Privacy*, *16*(5), 38–41. [https://doi.org/10.1109/MSP.2018.3761723](https://doi.org/10.1109/MSP.2018.3761723)
- <a id="bib-gri_qtt_2025"></a>Mosca, M., &amp; Piani, M. (2026). *Quantum Threat Timeline Report 2025*. Global Risk Institute. [https://globalriskinstitute.org/publication/quantum-threat-timeline-report-2025b/](https://globalriskinstitute.org/publication/quantum-threat-timeline-report-2025b/)
- <a id="bib-nist_pqc_criteria"></a>National Institute of Standards and Technology. (2016). *Submission Requirements and Evaluation Criteria for the Post-Quantum Cryptography Standardization Process*. Call for Proposals, Section 4.A.5 (Security Strength Categories). [https://csrc.nist.gov/CSRC/media/Projects/Post-Quantum-Cryptography/documents/call-for-proposals-final-dec-2016.pdf](https://csrc.nist.gov/CSRC/media/Projects/Post-Quantum-Cryptography/documents/call-for-proposals-final-dec-2016.pdf)
- <a id="bib-nist_fips203"></a>National Institute of Standards and Technology. (2024a). *FIPS 203: Module-Lattice-Based Key-Encapsulation Mechanism Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.203](https://doi.org/10.6028/NIST.FIPS.203)
- <a id="bib-nist_fips204"></a>National Institute of Standards and Technology. (2024b). *FIPS 204: Module-Lattice-Based Digital Signature Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.204](https://doi.org/10.6028/NIST.FIPS.204)
- <a id="bib-nist_fips205"></a>National Institute of Standards and Technology. (2024c). *FIPS 205: Stateless Hash-Based Digital Signature Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.205](https://doi.org/10.6028/NIST.FIPS.205)
- <a id="bib-nist_onramp_r2_2024"></a>National Institute of Standards and Technology. (2024d). *Additional Digital Signature Schemes for the Post-Quantum Cryptography Standardization Process: Round 2 Submissions*. NIST Computer Security Resource Center, on-ramp round-2 announcement. [https://csrc.nist.gov/news/2024/pqc-digital-signature-second-round-announcement](https://csrc.nist.gov/news/2024/pqc-digital-signature-second-round-announcement)
- <a id="bib-nist_ir_8545"></a>National Institute of Standards and Technology. (2025a). *Status Report on the Fourth Round of the NIST Post-Quantum Cryptography Standardization Process* (Internal Report NIST IR 8545). National Institute of Standards and Technology. [https://doi.org/10.6028/NIST.IR.8545](https://doi.org/10.6028/NIST.IR.8545)
- <a id="bib-nist_hqc_selection_2025"></a>National Institute of Standards and Technology. (2025b). *NIST Selects HQC as Fifth Algorithm for Post-Quantum Encryption*. NIST news release. [https://www.nist.gov/news-events/news/2025/03/nist-selects-hqc-fifth-algorithm-post-quantum-encryption](https://www.nist.gov/news-events/news/2025/03/nist-selects-hqc-fifth-algorithm-post-quantum-encryption)
- <a id="bib-nist_ir_8610"></a>National Institute of Standards and Technology. (2026). *Status Report on the Second Round of the Additional Digital Signature Schemes for the NIST Post-Quantum Cryptography Standardization Process* (Internal Report NIST IR 8610). National Institute of Standards and Technology. [https://doi.org/10.6028/NIST.IR.8610](https://doi.org/10.6028/NIST.IR.8610)
- <a id="bib-nielsenchuang2010"></a>Nielsen, M. A., &amp; Chuang, I. L. (2010). *Quantum Computation and Quantum Information: 10th Anniversary Edition*. Cambridge University Press. [https://www.cambridge.org/highereducation/books/quantum-computation-and-quantum-information/01E10196D0A682A6AEFFEA52D53BE9AE](https://www.cambridge.org/highereducation/books/quantum-computation-and-quantum-information/01E10196D0A682A6AEFFEA52D53BE9AE)
- <a id="bib-omb_m2615"></a>Office of Management and Budget. (2026). *OMB Memorandum M-26-15: Execution of the Migration to Post-Quantum Cryptography*. Executive Office of the President, OMB; whitehouse.gov. [https://www.whitehouse.gov/wp-content/uploads/2026/06/M-26-15-Execution-of-the-Migration-to-Post-Quantum-Cryptography.pdf](https://www.whitehouse.gov/wp-content/uploads/2026/06/M-26-15-Execution-of-the-Migration-to-Post-Quantum-Cryptography.pdf)
- <a id="bib-nist_fips206_status_2025"></a>Perlner, R. (2025). *FIPS 206 Status Update: Fast-Fourier Lattice-Based Digital Signature Standard (FN-DSA, Falcon)*. NIST Computer Security Resource Center status presentation. [https://csrc.nist.gov/presentations/2025/fips-206-fn-dsa-falcon](https://csrc.nist.gov/presentations/2025/fips-206-fn-dsa-falcon)
- <a id="bib-renz2026"></a>Renz, A. (2026). *Post-Quantum Risk in Deployed Zero-Knowledge Architectures: A Layered Analysis*. Self-published technical report, Zenodo. [https://doi.org/10.5281/zenodo.21425310](https://doi.org/10.5281/zenodo.21425310)
- <a id="bib-rfc9846"></a>Rescorla, E. (2026). *The Transport Layer Security (TLS) Protocol Version 1.3*. RFC 9846. [https://doi.org/10.17487/RFC9846](https://doi.org/10.17487/RFC9846)
- <a id="bib-roetteler2017"></a>Roetteler, M., Naehrig, M., Svore, K. M., &amp; Lauter, K. (2017). Quantum resource estimates for computing elliptic curve discrete logarithms. *Advances in Cryptology – ASIACRYPT 2017*, 241–270. [https://doi.org/10.1007/978-3-319-70697-9\_9](https://doi.org/10.1007/978-3-319-70697-9_9)
- <a id="bib-shor1994"></a>Shor, P. W. (1994). Algorithms for quantum computation: discrete logarithms and factoring. *Proceedings of the 35th Annual Symposium on Foundations of Computer Science (FOCS)*, 124–134. [https://doi.org/10.1109/SFCS.1994.365700](https://doi.org/10.1109/SFCS.1994.365700)
- <a id="bib-eo14412"></a>The White House. (2026). *Executive Order 14412: Securing the Nation Against Advanced Cryptographic Attacks*. Presidential Executive Order; Federal Register 91 FR 38483 (25 June 2026), FR Doc. 2026-12909. [https://www.whitehouse.gov/presidential-actions/2026/06/securing-the-nation-against-advanced-cryptographic-attacks/](https://www.whitehouse.gov/presidential-actions/2026/06/securing-the-nation-against-advanced-cryptographic-attacks/)
- <a id="bib-ncsc2025"></a>UK National Cyber Security Centre. (2025). *Timelines for migration to post-quantum cryptography*. NCSC guidance. [https://www.ncsc.gov.uk/guidance/pqc-migration-timelines](https://www.ncsc.gov.uk/guidance/pqc-migration-timelines)
- <a id="bib-nsa_cnsa2_faq_v2_2"></a>US National Security Agency. (2026). *Commercial National Security Algorithm Suite 2.0 and Quantum Computing Frequently Asked Questions, Version 2.2*. NSA Cybersecurity Information Sheet. [https://media.defense.gov/2022/Sep/07/2003071836/-1/-1/0/CSI\_CNSA\_2.0\_\_FAQ\_v2.2.PDF](https://media.defense.gov/2022/Sep/07/2003071836/-1/-1/0/CSI_CNSA_2.0__FAQ_v2.2.PDF)
- <a id="bib-webber2022"></a>Webber, M., Elfving, V., Weidt, S., &amp; Hensinger, W. K. (2022). The impact of hardware specifications on reaching quantum advantage in the fault tolerant regime. *AVS Quantum Science*, *4*(1), 013801. [https://doi.org/10.1116/5.0073075](https://doi.org/10.1116/5.0073075)
- <a id="bib-pinnacle2026"></a>Webster, P., Berent, L., Chandra, O., Hockings, E. T., Baspin, N., Thomsen, F., Smith, S. C., &amp; Cohen, L. Z. (2026). *The Pinnacle Architecture: Reducing the cost of breaking RSA-2048 to 100,000 physical qubits using quantum LDPC codes*. arXiv:2602.11457. [https://arxiv.org/abs/2602.11457](https://arxiv.org/abs/2602.11457)
- <a id="bib-cloudflarepq2025"></a>Westerbaan, B. (2025). *State of the post-quantum Internet in 2025*. The Cloudflare Blog. [https://blog.cloudflare.com/pq-2025/](https://blog.cloudflare.com/pq-2025/)
- <a id="bib-wood2025"></a>Wood, G. (2025). *Ethereum: A Secure Decentralised Generalised Transaction Ledger*. Shanghai version efc5f9a, 2025-02-04. [https://ethereum.github.io/yellowpaper/paper.pdf](https://ethereum.github.io/yellowpaper/paper.pdf)
- <a id="bib-bip340"></a>Wuille, P., Nick, J., &amp; Ruffing, T. (2020). *BIP-340: Schnorr Signatures for secp256k1*. Bitcoin Improvement Proposal. [https://github.com/bitcoin/bips/blob/master/bip-0340.mediawiki](https://github.com/bitcoin/bips/blob/master/bip-0340.mediawiki)
- <a id="bib-bip341"></a>Wuille, P., Nick, J., &amp; Towns, A. (2020). *BIP-341: Taproot: SegWit version 1 spending rules*. Bitcoin Improvement Proposal. [https://github.com/bitcoin/bips/blob/master/bip-0341.mediawiki](https://github.com/bitcoin/bips/blob/master/bip-0341.mediawiki)

---

**← 上一页：** [预备知识](../prerequisites) ｜ **下一页：** [第 2 章：数学预备知识](ch02-mathematical-preliminaries) →

[返回部分索引](index) ｜ [返回总目录](../index)

*最后更新：Oct 21, 2026*
