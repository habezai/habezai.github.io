---
title: Chapter-39-Consensus-and-Staking-Signatures
parent: Part-7-Post-Quantum-Blockchain
---

# <a id="_top"></a>第 39 章：共识与质押签名

[首页](../index) › [第七部分：后量子区块链](index) › 第 39 章：共识与质押签名

## 本页目录

- [从 BLS-BLS12-381 迁移到 ML-DSA-65 的 Strand 共识面](#a-strand-consensus-surface-migrating-from-bls-bls12-381-to-ml-dsa-65)
- [BLS 签名、聚合与离散对数归约](#bls-signatures-aggregation-and-the-discrete-log-reduction)
- [四部分共识迁移操作手册](#the-four-part-consensus-migration-playbook)
  - [按验证者集合字节预算选择候选方案](#pick-the-candidate-per-validator-set-byte-budget)
  - [在阈值签名与逐验证者签名之间抉择](#decide-between-threshold-and-per-validator-signing)
  - [规划验证者密钥轮换节奏](#plan-the-validator-key-rotation-cadence)
  - [Ethereum 硬分叉编排](#the-ethereum-hard-fork-choreography)
- [密码分析：三类共识面攻击](#cryptanalysis-three-consensus-surface-attack-categories)
- [权衡](#tradeoffs)
- [练习](#exercises)
- [参考文献](#references)

共识签名在链的心跳上认证验证者对区块的投票：每个 slot、每个 epoch。Ethereum 的信标链在 BLS12-381 配对友好曲线上运行 BLS 签名（Boneh et al., 2022；Ethereum Foundation, 2024）。该构造具有一个后量子候选方案无法匹敌的架构特性：基于配对的聚合可将来自 $N$ 个验证者的 $N$ 个部分签名折叠为一个 96 字节的聚合签名，任何验证者都能对照聚合公钥对其进行校验。后量子格与哈希类候选方案会为每个证明集合生成 $N$ 个独立签名。每集合字节预算随 $N$ 线性增长，而不是保持平坦。

第 37 章和第 38 章涵盖：每次花费的交易面（Bitcoin 上的 BIP-360 P2MR、Ethereum 上的 ERC-4337）以及钱包与派生面（后量子原语下的 BIP-32 重新设计）。第 36 章表面分类法中的共识面是本章的目标。第 38 章的钱包供应商迁移时间线与本章的链级共识迁移相互独立。钱包按其托管供应商的节奏迁移，链协议则按硬分叉节奏迁移。

## <a id="a-strand-consensus-surface-migrating-from-bls-bls12-381-to-ml-dsa-65"></a>从 BLS-BLS12-381 迁移到 ML-DSA-65 的 Strand 共识面

作为动机示例：100 个验证者在 BLS-BLS12-381 和 ML-DSA-65 下分别对同一份证明签名，每个验证者集合的字节预算对比如下。在 BLS 下，100 个部分签名聚合为一个 96 字节签名外加一个 13 字节的参与位图（每个验证者一位，向上取整到字节），总计 109 字节。在 ML-DSA-65 下，100 个部分签名各自以 3309 字节独立传输，总计 330 900 字节。相对于 BLS 聚合的字节预算倍数为 3036 比 1。在 Ethereum 主网约一百万活跃验证者的取整锚点上，同一倍数为 26 452 比 1。共识签名迁移带来一种按验证者集合计量的字节税，除非采用基于 SNARK 的聚合包装（2026 年链尖的一项开放研究方向），否则在链上没有缓解手段。

本章通篇的字节预算框架是一种归一化的按验证者集合比较，而非 Ethereum 每区块的字面估计。假设 $N$ 个验证者对一条共识消息签名，且协议必须在一个载荷中表示全部 $N$ 份贡献。Ethereum 实际的信标链证明按 slot、委员会、子网和聚合结构划分。Electra 的 `Attestation` 携带 `aggregation_bits`、`data`、`signature` 和 `committee_bits`，因此在任一时点，每 slot 的区块载荷只是按验证者集合总量的一部分。归一化模型隔离出密码学聚合效应。所讨论的架构特性（聚合将 $N$ 折叠为一个签名，而后量子方案产生 $N$ 个签名）在任意子集上都成立。对非聚合候选方案而言，归一化数字也是部署总量，因为把集合拆分到各委员会后，同样的 $N$ 个签名只是被分成更小的份额。对聚合候选方案而言，它是一个单载荷下限而非总量，一次部署要支付多少个载荷属于协议选择。

在 100 万验证者时，Ethereum 的委员会公式上限为每 slot 64 个委员会、跨 32 个 slot，即每 epoch 2 048 个；自 Electra（2025 年 5 月 7 日）起，EIP-7549 将委员会索引排除在被签名的 `AttestationData` 之外，因此跨委员会的相同投票会聚合成一个签名，BLS 不必为每个委员会各付一次（dapplion &amp; Kalinin, 2023；Ethereum Foundation, 2024）。若按每个委员会一个签名施加比较，阈值 ML-DSA 大约为 $2048 \times 3309$ 个签名字节加上位图，接近每个 epoch 6.9 MB，而同等方式计价的 BLS 约为 322 KB：对这一强加形态而言倍数约为 21，而非归一化的 1.03；这是针对该强加形态，而非针对 Ethereum 自 Electra 以来的聚合，后者的真实载荷取决于实际投出并纳入的不同 attestation data 数量。下文若有某个数字属于此下限而非部署价格，其前后文会予以说明。

共识签名的迁移需要硬分叉，因为 BeaconBlock 与 Attestation 数据结构、这些结构所使用的 SimpleSerialize（SSZ）编码、验证者集合逻辑以及罚没条件都会改变。

第 36 章夹具中的 Strand 共识面按每 slot 部署 BLS-BLS12-381，$X = 2$ 年（验证者密钥重用窗口）且 $Y = 1$ 年（共识签名推出窗口）。四部分运维手册将动机示例的字节预算数字转化为四项决策：按字节预算选择候选方案；在阈值签名与逐验证者签名之间抉择；规划验证者密钥轮换节奏；编排硬分叉推出。

## <a id="bls-signatures-aggregation-and-the-discrete-log-reduction"></a>BLS 签名、聚合与离散对数归约

配对友好曲线上的 BLS 签名实现 Boneh-Lynn-Shacham 构造（Boneh et al., 2004）。签名密钥是一个标量 $x \in \mathbb{Z}_q$；公钥是曲线 $E_1$ 上的点 $g_1^x \in G_1$，其中 $g_1$ 是固定生成元，$q$ 是 $G_1$ 与 $G_2$ 的素数阶。对消息 $m$ 的签名是点 $\sigma = H(m)^x \in G_2$，其中 $H$ 是目标为 $G_2$（$E_2$ 的阶为 $q$ 的子群）的 hash-to-curve 函数。验证在一侧计算配对 $e(g_1, \sigma)$，在另一侧计算 $e(g_1^x, H(m))$。当且仅当两个配对相等时签名验证通过。

Ethereum 共识规范将规范签名形式固定为 96 字节（压缩后的 $G_2$ 点），将规范公钥形式固定为 48 字节（压缩后的 $G_1$ 点）（Boneh et al., 2022；Ethereum Foundation, 2024）。这些大小作为命名常量记录在包中。将来的修订可以只更新一个数字，而不必重新计算每个图。

聚合特性是配对的结构性属性。Boneh、Gentry、Lynn 与 Shacham 将对不同消息的签名聚合为其群乘积（Boneh et al., 2003, sec. 3.1）。给定来自公钥 $\mathsf{pk}_1, \ldots, \mathsf{pk}_N$、对同一消息 $m$ 的 $N$ 个签名 $\sigma_1, \ldots, \sigma_N$，聚合签名是 $G_2$ 上的同一乘积 $\sigma_\text{agg} = \prod_{i=1}^{N} \sigma_i$。对照 $G_1$ 上的聚合公钥 $\mathsf{pk}_\text{agg} = \prod_{i=1}^{N} \mathsf{pk}_i$ 验证该聚合签名，无论 $N$ 多大，每侧都只需一次配对（同消息快速聚合验证）。双线性给出 $e(g_1, \sigma_\text{agg}) = e(\mathsf{pk}_\text{agg}, H(m))$。多消息聚合需要为每个不同消息各做一次配对。同消息聚合验证路径只有在流氓密钥缓解下才安全：Ethereum 的验证者注册包含一个 BLS 持有证明，在公钥通过 `add_validator_to_registry` 加入验证者注册表之前，由 `is_valid_deposit_signature` 校验该持有证明（Ethereum Foundation, 2024）。

因此，聚合带来的好处比初看起来更窄。BLS 使密码学签名分量在 $N$ 上保持常量：$N$ 个同消息签名折叠为一个 96 字节聚合签名。完整的链上载荷并非常量，因为链仍需为每个验证者携带一个参与位。在归一化的全验证者集合模型中，总量为 $96 + \lceil N / 8 \rceil$ 字节，位图随 $N$ 线性增长。第二项正是本章后文反复遇到的东西：它在每次候选方案替换后依然存在，而在 100 万验证者时，它比与之伴随的签名大三个数量级。

Boneh、Lynn 与 Shacham（他们将公钥放在 $G_2$、签名放在 $G_1$）证明了 BLS 在随机预言机模型下对自适应选择消息攻击具有存在不可伪造性（Boneh et al., 2004 中的定理 3.2）。该定理假设计算 co-Diffie-Hellman 问题是困难的，且从公钥群到签名群的同构可高效计算（Boneh et al., 2004 中的定义 2.1）。在本章的取向下，令 $h$ 为 $G_2$ 中的随机元素，co-Diffie-Hellman 意指从 $g_1$、$g_1^x$ 和 $h$ 计算 $h^x$ 是困难的。没有该同构时，证明需要更强的假设，即为该输入加入 $g_2$ 与 $g_2^x$，其中 $g_2$ 是 $G_2$ 的生成元（Boneh et al., 2004, sec. 3.1）。这种形式的证明无需同构，因此适用于所部署的曲线。

无论哪种方式，一个能解出 $G_1$ 或 $G_2$ 中离散对数的算法，都能从公钥 $g_1^x$ 或从任意签名 $H(m)^x$ 恢复签名标量 $x$，从而攻破 BLS。Shor 算法（Shor, 1994）在足够大的量子计算机上用多项式时间解出离散对数，一旦 CRQC 到来，就会在每位活跃验证者的公钥上攻破 BLS（Babbush et al., 2026）。共识面的第一波暴露是验证者集合注册表：每个已注册验证者的公钥从存款处理起就一直位于 `BeaconState.validators[].pubkey` 中（Ethereum Foundation, 2024），无论该验证者是否已被激活，或是否在某个特定 slot 签过名。对任意已注册的 $\mathsf{pk}_i = g_1^{x_i}$ 运行 Shor 的 CRQC 能在多项式时间内恢复签名标量 $x_i$。

后量子候选方案并不能简单地聚合。ML-DSA-65（National Institute of Standards and Technology, 2024a）是一种 Fiat-Shamir 格签名，其签名上没有群同态。验证方程检查响应向量上的范数界，以及对承诺的哈希相等性，两者在签名相加下都不保持，并且签名者的拒绝采样循环（第 12 章）没有留下可供组合器利用的代数结构。SLH-DSA-128s（National Institute of Standards and Technology, 2024b）用量次有限的 FORS 密钥对消息摘要签名，并用一棵 XMSS 签名的超树认证该密钥，其中每个 XMSS 签名是一个 WOTS+ 签名加一条默克尔认证路径（第 17 章）。因此一个签名既携带签名者专属的签名材料，也携带认证节点，两部分都无法跨签名者组合，所以聚合不减少任何字节。FN-DSA-512 是一种针对 NTRU 格的哈希后签名（hash-then-sign）：签名者用快速傅里叶变换近似离散高斯采样，以找到一个接近于由随机化消息哈希导出的目标的格点（Perlner, 2025）。验证从该哈希、传输的另一半以及签名者公钥重新计算短向量的一半，然后仅当整个向量的范数落在固定界内时才接受（Fouque et al., 2020 中的算法 16）。与 ML-DSA-65 一样，该检查绑定于单个公钥，在签名相加下不保持，因此该构造不提供 BLS 式聚合。其 666 字节签名与 897 字节公钥是 Falcon-512 在第 3 轮提交中的数字（Fouque et al., 2020）。截至 2026 年 10 月 19 日，NIST 尚未发布任何 FIPS 206 文件（草稿或最终版）来取代它们。

阈值构造是唯一有望恢复类似聚合的方向，且在各候选方案间发展并不均衡。ML-DSA 是阈值变体的活跃研究与标准化领域，其中 $T$ 个共同签名者在链下通过多轮组合协议生成一个验证者兼容的 ML-DSA-65 签名。NIST 于 2026 年 1 月举办的多人阈值方案研讨会（MPTS 2026）听取了为回应 NIST 阈值征集（NIST IR 8214C）而计划提交方案的预告，Quorus 便是其中之一（National Institute of Standards and Technology, 2026）。Quorus 是本章计价所用的模型（Bienstock et al., 2025）。其分布式密钥生成联合产生一个固定的 ML-DSA 公钥加若干秘密份额，随后任何获授权子集都能在该联合密钥下生成一个标准的 FIPS 204 签名。

SLH-DSA 的阈值组合器在 2026 年链尖仍是开放研究问题。2026 年 9 月的一篇预印本对 Winternitz、XMSS 和 FORS 做了阈值化，使组合后的签名保持普通格式。该文表示该框架并不直接适用于 SLH-DSA，因为密钥生成将不得不物化每个 FORS 秘密密钥及其默克尔森林，作者称这过于昂贵。超树剪枝使其只能达到一个缩减规模的 SLH-DSA（Boneh et al., 2026）。FALCON 的高斯采样步骤一直抗拒标准阈值技术，直到 Garg、Escudero、Polychroniadou、Takahashi 与 Wang（2026 年 6 月，7 月修订）在多方可计算内运行采样器，并提出他们所称的第一个其签名能在未修改的 FALCON 验证算法下通过的阈值协议，并在 N 方和三方设置中实现与基准测试（Garg et al., 2026）。它是否与最终 FN-DSA 标准一致，以及是否适合共识部署，是该论文未予解决的问题。

共识面上可部署的阈值后量子（threshold-PQ）协议仍会在链上随组合签名一起携带一个按验证者计的参与位图，格式上类似 BLS 位图，以记录哪些验证者获得证明奖励。与 BLS 位图不同，它不是验证的输入：对联合密钥做一次标准验证即可证明某个获授权阈值参与了签名，但不会指明任何共同签名者。因此奖励与罚没需要单独的问责机制（组合转录中的可归因部分签名，或可问责阈值扩展），而本章的字节数字并未为其计价。

## <a id="the-four-part-consensus-migration-playbook"></a>四部分共识迁移操作手册

### <a id="pick-the-candidate-per-validator-set-byte-budget"></a>按验证者集合字节预算选择候选方案

Strand 运维者根据对五候选集合的每验证者集合字节预算来选择一种原语。第一个内嵌代码块演示字节运算。下面的函数是 `consensus_staking.aggregation_overhead.evaluate` 在 100 万验证者下对五种原语的教学用切片。

```python
# Block 1: pedagogical slice of consensus_staking.aggregation_overhead
# (stdlib only).
N = 1_000_000  # Ethereum mainnet round-figure anchor.
BLS_AGG_BYTES = 96  # canonical G2 aggregate signature size.


CANDIDATES = {
    "BLS-BLS12-381":    {"sig_bytes":   96, "aggregates": True},
    "ML-DSA-65":        {"sig_bytes": 3309, "aggregates": False},
    "SLH-DSA-128s":     {"sig_bytes": 7856, "aggregates": False},
    "FN-DSA-512":       {"sig_bytes":  666, "aggregates": False},
    "threshold-ML-DSA": {"sig_bytes": 3309, "aggregates": True},
}




def per_set_bytes(primitive, N):
    spec = CANDIDATES[primitive]
    bitmap_bytes = (N + 7) // 8  # one bit per validator, byte-aligned.
    if primitive == "BLS-BLS12-381":
        return BLS_AGG_BYTES + bitmap_bytes
    if primitive == "threshold-ML-DSA":
        # One combined ML-DSA-65 signature plus the per-validator
        # participation bitmap the chain records for rewards. Unlike
        # BLS's bitmap it is not an input to verification.
        return spec["sig_bytes"] + bitmap_bytes
    return N * spec["sig_bytes"]




baseline = per_set_bytes("BLS-BLS12-381", N)
print(f"{'primitive':<19} {'per-set bytes':>15} {'factor vs BLS':>15}")
for primitive in CANDIDATES:
    total = per_set_bytes(primitive, N)
    factor = total / baseline
    print(f"{primitive:<19} {total:>15,} {factor:>15.2f}")
# ==> primitive             per-set bytes   factor vs BLS
# ==> BLS-BLS12-381               125,096            1.00
# ==> ML-DSA-65             3,309,000,000        26451.69
# ==> SLH-DSA-128s          7,856,000,000        62799.77
# ==> FN-DSA-512              666,000,000         5323.91
# ==> threshold-ML-DSA            128,309            1.03
```

本章打印的每个 Python 代码块同时是配套仓库中 `chapter-code/ch39/` 下的一个独立文件，每个代码块一个文件。[附录 C](../appendices/appendix-c-environment-setup) 涵盖克隆以及它们运行的环境。

在 100 万验证者时，BLS 聚合承载 96 字节签名加上 125 000 字节参与位图，总计 125 096 字节。参与位图在 BLS 载荷中占主导；在这个规模下，96 字节的聚合签名相对于位图只是舍入误差。ML-DSA-65 每个证明集合产生 3.3 GB 签名，相对于 BLS 基线倍数为 26 452。SLH-DSA-128s 产生 7.86 GB，倍数为 62 800。FN-DSA-512 产生 666 MB，倍数为 5324（三个普通后量子候选中最小，因为基于 NTRU 的签名最紧凑）。阈值 ML-DSA 承载 3 309 字节组合签名加上与 BLS 相同的 125 000 字节参与位图，每个证明集合总计 128 309 字节。相对于 BLS 聚合的倍数为 1.03。在 100 万验证者时，threshold-PQ 载荷与 BLS 聚合大小大致相同，因为位图在两者中都占主导。这种持平仅是载荷大小的持平：BLS 位图选择聚合验证所对照的公钥，而阈值位图则伴随在一个无需它即可完成验证的签名旁边。它同样是一个归一化下限而非部署价格：按委员会部署时，每个委员会需支付一个 3 309 字节组合签名，而 BLS 为 96 字节。在 Ethereum 每 epoch 2 048 个委员会时，两个总量（签名加上参与位图）分别接近 6.9 MB 与 322 KB，倍数约为 21。

下面的图 39.1 比较了 $N$ 个验证者下 BLS 聚合与后量子非聚合。

![100 万验证者下 BLS 聚合与后量子非聚合对比](../figures/ch39-fig1.svg)

*图 39.1。100 万验证者下 BLS 聚合与后量子非聚合对比。左：BLS 将 N 个部分签名折叠为一个 96 字节聚合签名（在 N 上为常量）外加一个 125000 字节的参与位图（在 N 上线性，每个验证者一位），总计 125096 字节。右：三个普通后量子候选方案各自产生 N 个独立签名，其每集合总量随 N 线性增长，范围从 666 MB（FN-DSA-512）到 7.86 GB（SLH-DSA-128s）。在共识面上，聚合是运维者的硬性字节预算约束。*

阈值 ML-DSA 的字节预算覆盖链上载荷（组合签名加参与位图）；它不包含真实协议为使位图在奖励和罚没中可执行而可能添加的任何问责证据。生成单个签名的组合协议在链下、跨参与验证者子集运行。组合轮次带来随共同签名者数量增长的多轮消息传递开销。该包将链下组合开销记录为一个标志而非字节数，因为链下字节不会随 BeaconBlock 传输。

保守假设偏好会把 SLH-DSA-128s 推到任何长寿命验证者集合密钥的首选。仅哈希的安全论证依赖于底层 PRF 的伪随机性，以及底层哈希函数（SHA-2 或 SHAKE）的原像抗性及相关性质（National Institute of Standards and Technology, 2024b）。第 18 章列出了当前紧证明所依赖的假设集。它不依赖结构化格假设。若 FIPS 206 在共识迁移硬分叉之前作为最终标准落地，字节预算偏好会把 FN-DSA-512 推到普通、非聚合后量子签名中的首选。若阈值构造达到可部署状态（2026 年链尖尚未达到），聚合密度偏好会把阈值 ML-DSA 推到首选。

Ethereum 的路线图指出了一个在这五个候选之外的方向。截至 2026 年 10 月 19 日，ethereum.org 将 leanXMSS（一种基于哈希的验证者签名）与 leanVM（一个聚合较大签名的最小零知识虚拟机，zkVM）配对，并将其后量子里程碑称为可能变动的规划目标（ethereum.org contributors, 2026）。第 41 章的 Ethereum 案例研究涵盖该路线图。为在 Ethereum 共识中取代 BLS 而提出的哈希类多签，是 XMSS 的同步（有时称为有状态）变体：每个密钥在每个时间段内至多签名一次，并用一个简洁论证聚合这些签名（Drake et al., 2025）。那就是动机示例所称开放研究方向的基于 SNARK 的包装，它被规划在路线图上而非已部署。

第 38 章将 XMSS-MT 与 LMS 在一个安全元件中的评分定为 `fit`，在一个在线设备上定为 `marginal`，因为它们的每个签名都会推进一个已存储的计数器。同步密钥则改从时间段取得其索引，Drake、Khovratovich、Kudinov 与 Wagner 发现，同步方案足以用于权益证明，因为在一个时间段内签名两次本就已受惩罚（Drake et al., 2025）。验证者客户端是一个在线签名者（`hot1`），它仍必须在一个时间段内绝不签名两次，而在两台机器上同时运行的验证者密钥属于 `hot+`，即第 38 章评为 `unfit` 的形态。

### <a id="decide-between-threshold-and-per-validator-signing"></a>在阈值签名与逐验证者签名之间抉择

阈值与逐验证者的抉择与候选方案抉择相互正交。第二个内嵌代码块演示阈值方案与候选支持度矩阵。下面的函数是 `consensus_staking.threshold_compare.lookup` 在五种原语和三种阈值协议角色上的教学用切片。

```python
# Block 2: pedagogical slice of consensus_staking.threshold_compare
# (stdlib only).
PRIMITIVES = (
    "BLS-BLS12-381",
    "ML-DSA-65",
    "SLH-DSA-128s",
    "FN-DSA-512",
    "threshold-ML-DSA",
)


# Each cell records the deployment status at chain-tip 2026 across
# three threshold-protocol roles. ``--`` means the cell is not a
# candidate for the operator (incompatible primitive plus role).
MATRIX = {
    "BLS-BLS12-381":    ("production", "classical-only", "--"),
    "ML-DSA-65":        ("fips-final", "--",             "research"),
    "SLH-DSA-128s":     ("fips-final", "--",             "research-early"),
    "FN-DSA-512":       ("pre-draft",  "--",             "research-early"),
    "threshold-ML-DSA": ("research",   "--",             "research"),
}


ROLES = ("no-threshold", "classical-FROST", "threshold-PQ")


print(f"{'primitive':<19} {'no-thr':<14} {'FROST':<16} threshold-PQ")
for primitive in PRIMITIVES:
    a, b, c = MATRIX[primitive]
    print(f"{primitive:<19} {a:<14} {b:<16} {c}")
# ==> primitive           no-thr         FROST            threshold-PQ
# ==> BLS-BLS12-381       production     classical-only   --
# ==> ML-DSA-65           fips-final     --               research
# ==> SLH-DSA-128s        fips-final     --               research-early
# ==> FN-DSA-512          pre-draft      --               research-early
# ==> threshold-ML-DSA    research       --               research
```

只有一个单元格记录了在活跃链上已部署的原语：BLS 的 no-threshold 列。该列四个后量子行中，三个普通签名候选方案处于 NIST 已定稿标准或 NIST 标准化流水线中。第四个 threshold-ML-DSA 在该列中也标为 research。运维者如今即可部署 ML-DSA-65 或 SLH-DSA-128s，并在 FIPS 206 达到最终标准后部署 FN-DSA-512。截至 2026 年 10 月 19 日，FIPS 206 仍在制定中，尚未发布供公众评议的初始公开草案（Perlner, 2025）。

每一个后量子阈值单元格都处于研究阶段。这里的意思是：没有 NIST 标准化的阈值签名协议，也没有用于任何活跃链的共识，而并非说没有实现存在。Celi、del Pino、Espitau、Niot 与 Prest 实现了一个与 ML-DSA 完全兼容的阈值方案，最多支持六方（Celi et al., 2026）。本章计价的模型 Quorus 声称可扩展到任意方数，并报告了高达 63 方的基准测试（Bienstock et al., 2025），比本章计价的百万验证者集合低几个数量级。2026 年 10 月 19 日的一次检索未发现任何链的共识使用阈值后量子方案签名。因此，想要在一个验证者集合上获得一个阈值后量子签名的运维者，在 2026 年链尖没有可链上部署的选项：没有标准化的，没有在该规模上演示过的，也尚无任何链的共识在用。

classical-FROST 单元格是为了被排除而列入的。FROST（Flexible Round-Optimized Schnorr Threshold signatures，灵活轮次优化的 Schnorr 阈值签名，Komlo &amp; Goldberg, 2020）是一种基于离散对数曲线的阈值 Schnorr 方案。它易受 Shor 攻击，不是后量子迁移目标。矩阵记录 FROST，是为了明确区分经典阈值（FROST 已在一些 Bitcoin 托管产品中实现，但易受 Shor 攻击）与后量子阈值（每种变体都处于上文定义的研究阶段）。

在 Mosca 违约下的运维者决策：今天就部署一个非阈值后量子候选方案，接受每验证者集合的字节税，并在某个候选达到可链上部署状态后重新考虑 threshold-PQ。针对 Mosca 窗口的验证者集合轮换节奏（下一小节）决定了这次非阈值部署必须有多激进。

### <a id="plan-the-validator-key-rotation-cadence"></a>规划验证者密钥轮换节奏

验证者密钥轮换节奏是运维者针对共识面 Mosca 窗口的响应。第 36 章的 Strand 共识面处于 $X = 2$ 与 $Y = 1$。下面的节奏函数使用带符号裕度 $X + Y - Z$。第 36 章的暴露窗口是其正值部分，因此负裕度意味着多年的富余，而非违约。在第 36 章的全部三个规划情景中，该面的 Mosca 窗口均为零。两个 2035 政策日期（NCSC 与 NSM-10）都处于 $Z = 9$，给出 $-6$ 年裕度（富余六年）以及 8 的安全窗口。$Z = 14$ 的假设中段到达情景给出 $-11$。第 36 章的三个情景都没有给共识面带来任何压力。因此，本章出于教学目的自增两个情景：$Z = 0$ 的激进情景和 $Z = 2$ 的狭窄情景。狭窄情景违约 1 年、安全窗口为 1 年，这是下文固定间隔节奏唯一需要作出决定的设定。

第三个内嵌代码块在横跨三种节奏制度的四个情景上运行推荐函数。

```python
# Block 3: pedagogical slice of consensus_staking.consensus_mosca
# (stdlib only).
def breach_years(X, Y, Z):
    return X + Y - Z




def recommend(X, Y, Z):
    breach = breach_years(X, Y, Z)
    safe_window = max(0, Z - Y)
    if breach <= 0:
        return ("no-rotation", 0)
    if safe_window >= 1:
        return ("every-N-years", safe_window)
    return ("hard-fork-trigger", 0)




# Strand consensus surface from Ch 36: X=2, Y=1.
X, Y = 2, 1
SCENARIOS = (
    ("aggressive   Z=0",  0),
    ("narrow       Z=2",  2),
    ("ncsc-2035    Z=9",  9),
    ("mid-2040     Z=14", 14),
)
for label, Z in SCENARIOS:
    cadence, N = recommend(X, Y, Z)
    breach = breach_years(X, Y, Z)
    print(f"{label}: breach={breach:>4}y -> {cadence}, N={N}y")
# ==> aggressive   Z=0: breach=   3y -> hard-fork-trigger, N=0y
# ==> narrow       Z=2: breach=   1y -> every-N-years, N=1y
# ==> ncsc-2035    Z=9: breach=  -6y -> no-rotation, N=0y
# ==> mid-2040     Z=14: breach= -11y -> no-rotation, N=0y
```

在激进情景下，$Z = 0$ 没有为固定间隔轮换留下安全窗口。推荐回退为 `hard-fork-trigger`。运维者在指定的硬分叉事件（CRQC 到达传闻、辖区强制要求、后量子激活分叉）协调一次轮换。在狭窄情景下，$Z = 2$ 允许一年轮换间隔，使有效密钥重用降至 1 并闭合运算，但需满足该运算未声明的三个条件。该间隔向绝对到达日期倒计时，因此随着 $Z$ 缩小而缩短，而不是在每次轮换时重置。后量子共识签名推出在 $Y$ 之内、该日期之前完成，且此后签发的每个密钥都是后量子密钥。并且每个经典密钥都在签发后一年内退役，因此当 CRQC 到来时没有任何一个仍被信任。一旦机器存在，用一个经典密钥替换另一个对 Shor 毫无作用，因为新激活的公钥与旧公钥一样可被恢复。更短的间隔买到的是在切换点之后仍有效的遗留密钥更短的尾巴，而这就是它的全部好处。

在第 36 章规划情景所用的两个不同 Z 值下都不存在违约，因此不需要紧急的验证者签名密钥轮换。运维者继续正常的验证者生命周期管理（通过链的流失限额队列进行激活与退出），并为迁移分叉引入的后量子注册窗口做准备。在 2026 年链尖的 Ethereum 协议下，原地强制轮换签名密钥需要退出再重新进入，而不是一次协议内的密钥变更调用。未来的硬分叉可能加入显式的验证者密钥变更机制，此后节奏将由安全窗口界定。

Ethereum 在 epoch 边界处理验证者激活、退出和委员会重排：32 个 12 秒的 slot 构成一个 6.4 分钟的 epoch。委员会每个 epoch 重排，但验证者注册表的成员仅通过激活与退出队列变化，Ethereum 自 Electra 分叉起按 ETH 而非按验证者计量这些队列。在 Electra 下，每 epoch 的激活与退出流失限额为 `min(MAX_PER_EPOCH_ACTIVATION_EXIT_CHURN_LIMIT, get_balance_churn_limit(state))`，下限为 128 ETH，上限为 256 ETH。自 Electra 激活以来主网一直处于 256 ETH 上限，因为约 4 410 万 ETH 的总质押（依据 validatorqueue.com 上由 beaconcha.in 提供数据的仪表盘，读取于 2026 年 10 月 19 日）使余额导出的项远高于上限（validatorqueue.com, 2026）。在 Strand 的 10 万验证者、每个持有 32 ETH 的规模下，128 ETH 下限反而生效，即每 epoch 4 个验证者。Strand 将其流失限额参数化为每 epoch 8 个验证者，即比该下限高一倍的链专属上限。

> **注意——为什么配置里仍写着 4**
>
> 在 2026 年链尖，`MIN_PER_EPOCH_CHURN_LIMIT` 仍以 4 存在于 Ethereum 主网配置中，所以用 grep 查找它的读者会发现旧数字。它的仅有两个调用点——phase 0 的 `process_registry_updates` 与 `initiate_validator_exit`——在 Electra 中都被替换，且该常量与 `get_validator_churn_limit` 都不出现在 Electra 或之后的规范中。它是残留物。上文的 ETH 到验证者换算还假设最小规模的验证者：在 EIP-7251 下，复利验证者最多持有 2048 ETH，这会降低按验证者计量的速率。正因如此，主网约 81.7 万活跃验证者（同一来源与日期）平均每个约 54 ETH（validatorqueue.com, 2026）。

`every-N-validator-rotations` 节奏是运维者针对确实加入显式密钥变更的协议的应急方案。Ethereum 的流失限额按 ETH 计量激活与退出，对照 Electra 下每 epoch 最多 256 ETH 的预算，因此它界定的是其持续速率而非每 epoch 的总量。它是周转的上限而非来源：验证者可以无限期保持活跃，委员会重排不会轮换其 BLS 密钥，该上限也推不出任何半衰期（Ethereum Foundation, 2024）。饱和的退出队列若要移动 2026 年 10 月 19 日快照中已质押 4 410 万 ETH 的一半，至少需要 $22.05 \times 10^6 / (256 \times 225)$ 个 epoch 的天数，约 383 天，而这是基于某项明确假设的吞吐量下限，而非观测到的周转率。

若运维者希望将显式密钥变更节奏与验证者集合的自然流失而非日历时间对齐，就选择 `every-N-validator-rotations`。该包在 `options` 中列出它，但从不推荐，因为日历时间框架对 Mosca 运算更为锐利。

### <a id="the-ethereum-hard-fork-choreography"></a>Ethereum 硬分叉编排

共识签名的硬分叉编排所触及的协议部分远多于签名字段本身。这次迁移不是字段大小替换；它是一次打包、验证、gossip 与罚没格式的重设计，下表是实现者据以工作的变更清单。

`Attestation` 容器会依迁移设计的不同以两种不同方式变化，它是清单其余条目所依附的入口。在 threshold-PQ 设计中，现有的聚合证明形态大体保留（带 `committee_bits` 的 Electra `Attestation`，而附录 D 对练习 2 的解答中的假想设计按每委员会一个计价），单个签名字段从 96 字节的 `BLSSignature` 变为 3,309 字节的组合 ML-DSA-65 签名。在非阈值设计中，协议必须表示每个参与验证者一个签名。容器变得更接近一组 `SingleAttestation` 式记录（含 `committee_index`、`attester_index`、`data` 以及每验证者 `signature`），或一个由验证者索引加签名对组成的打包向量（Ethereum Foundation, 2024）。签名大小类别随候选方案加宽：每个签名 666 字节（FN-DSA-512）、3,309 字节（ML-DSA-65 或 threshold-ML-DSA）或 7,856 字节（SLH-DSA-128s），在非阈值情形下还要乘以验证者数量。

| 协议领域 | 分叉改变了什么 | 为什么不能推迟 |
| --- | --- | --- |
| BeaconBlock 与 Attestation SSZ | 签名字段大小，以及非阈值下容器形态本身 | 线上格式是共识关键 |
| 验证者注册表 | 在遗留 BLS 密钥旁增加一个后量子公钥或凭据 | 验证者在过渡期间需要两者 |
| 域分离 | 签名根上的后量子域标签 | 对同一 `AttestationData` 的 BLS 与后量子签名不得可互换 |
| 验证者集合逻辑 | 配对验证被候选方案的验证例程取代 | 每 slot 验证是可行性边界 |
| Gossip 验证 | 子网接受新的证明类型，拒绝不匹配的原语与域对 | 传播规则决定什么能到达提议者 |
| 聚合与打包 | 在非阈值下，是逐验证者签名列表而非一个聚合签名 | 区块体打包效率随之改变 |
| 罚没证据 | 双冲突证明交集规则在逐验证者签名下保留；联合密钥阈值设计需要可归因部分签名或可问责阈值扩展 | 模棱两可检测可能需要不同逻辑 |
| 分叉选择 | 若候选方案改变每 slot 验证预算则更新 | 验证时间在该集合中相差数个数量级 |
| 轻客户端与同步委员会 | 没有 BLS 聚合时证明规模随委员会规模增长 | 两者都依赖聚合来获得紧凑证明 |
| 验证者客户端与远程签名器 | API 暴露后量子签名调用 | 否则运维者无法签名 |
| 构建者、中继以及 MEV-boost 区块构建中间件 | 兼容性跟随证明格式 | 构建者消费并重新发布证明 |
| 回滚语义 | 说明已注册的后量子密钥材料是保留还是清零 | 第二次分叉回 BLS 会使其暴露但不再被依赖 |

切换与回滚流程作为一个协调的激活区块运行。在激活区块之前，验证者在一个注册窗口内于既有 BLS 公钥旁注册一个后量子公钥。协议将注册窗口的结束作为硬性截止期限强制执行。到窗口结束时仍未注册后量子公钥的验证者，在激活时被视为不活跃。在激活区块处，共识规则从 BLS 验证变为后量子验证。激活区块之后的 BLS 证明无效。回滚路径是第二次硬分叉，若后量子实现在一大批验证者客户端中出现运行时故障，则回到 BLS 验证。

按第 30 章框架，工作流负责人是每个主要 Ethereum 共识客户端（Lighthouse、Prysm、Teku、Nimbus、Lodestar）的共识客户端团队。按同一框架，验证者协调负责人是运行候选密钥注册的验证者集合运维者（质押池、独立验证者、托管平台）。按第 41 章，链治理负责人是协调硬分叉激活区块的 All Core Devs 论坛。第 30 章的四阶段计划让迁移依次经过发现（验证者密钥注册窗口）、第一波（早期采用客户端部署后量子验证器）、广泛推出（主网激活区块）和迁移结束（对任何新验证者关闭 BLS 密钥注册窗口）。

## <a id="cryptanalysis-three-consensus-surface-attack-categories"></a>密码分析：三类共识面攻击

除第 04 章涵盖的一般性 Shor 攻破以及第 37 章涵盖的按输出类型框架之外，共识面特有的三类攻击。

第一类是 **BLS 下的聚合者模棱两可与无效聚合构造**。在 Ethereum 的 BLS 证明流程中，聚合者是由协议 BLS 选择证明机制（`is_aggregator()` 检查以及带选择证明的 `SignedAggregateAndProof` 广播）选出的验证者，其职责是从子网收集委员会签名并广播单个聚合签名（Ethereum Foundation, 2024）。不存在单独的长期聚合者密钥。聚合者角色附加于验证者在该 slot 被选中时所用的普通 BLS 签名密钥。恶意聚合者可以省略贡献、延迟传播或发布无效聚合。在诚实 BLS 下它做不到的是：在密码学上声称来自它并不持有其签名的验证者的参与——除非聚合者实际持有匹配的部分签名，否则聚合验证会在所声称的参与者集合上失败。

在具备 Shor 能力的对手面前，威胁发生质变。已注册的 BLS 公钥成为离散对数恢复的充分目标，因此一个能恢复任意验证者签名密钥子集的对手，可以为这些验证者伪造签名，并拼装出其参与位图与所伪造子集相匹配的聚合。缓解手段是原语替换（从 BLS 换成后量子候选方案），而非轮换一个名义上的聚合者密钥。后量子候选方案在非阈值候选方案中完全消除了聚合者角色，因为每个验证者的签名独立传输；threshold-ML-DSA 重新引入了一个类似聚合者角色的组合轮协调者，其部分签名泄漏风险记录在下面第三类攻击中。协调者的位图作为证据也比 BLS 聚合者的位图更弱：无论位图声称什么，组合签名都会对照固定的联合密钥验证通过。因此，一个达到阈值规模的联盟可以签署一份名单上验证者从未作出的归因，而逐验证者奖励与罚没需要签名本身之外的问责证据。

第二类是 **针对链上公钥的已注册验证者 Shor 攻击**。每个已注册验证者的公钥从存款处理起就一直位于 `BeaconState.validators[].pubkey` 中（Ethereum Foundation, 2024），无论该验证者是否已被激活，或是否在某个特定 slot 签过名。验证者需要每个已注册验证者的 $\mathsf{pk}$，以便在证明验证期间计算聚合的 $\mathsf{pk}_\text{agg}$。对任意已注册的 $\mathsf{pk}_i = g_1^{x_i}$ 运行 Shor 的 CRQC 能在多项式时间内恢复签名标量 $x_i$（Shor, 1994）。暴露期是从存款到轮换：自 2026 年链尖以来在链上注册过公钥的每个验证者，其密钥都会在 CRQC 到来时可被恢复。缓解手段是原语替换（从 BLS 换成后量子候选方案）。轮换节奏与协议的密钥变更机制，决定遗留密钥在多大程度上可以陈旧而不违反 Mosca 不等式。

第三类是 **单签名者设置中不存在的阈值签名攻击面**。一个允许 $N$ 中 $T$ 个共同签名者生成一个验证者兼容签名的 threshold-PQ 方案，引入了单签名者方案不会面对的若干攻击面。这些包括跨共同签名者集合的 nonce 生成失败、中止协议执行带来的中止轮泄漏、协调者信任假设、多轮组合协议的转录泄漏、部分签名生成中的侧信道、密钥份额泄露，以及阈值特定密码分析。这些是各协议特有的风险类别，而非对每个 threshold-PQ 提案的通用攻破。各个方案会依其构造而具有不同的暴露特征。

在 2026 年链尖，threshold ML-DSA 是一个活跃的研究与标准化领域（Quorus 于 2026 年 1 月 28 日在 NIST 的 MPTS 2026 研讨会上做了预告（National Institute of Standards and Technology, 2026）），而非 NIST 已定稿、多客户端、已部署于共识的原语。保守的运维者会把 threshold-PQ 部署推迟到某个候选方案拥有公开规范、安全证明、可互操作的实现以及数年的密码分析之后。因此，共识面的保守假设偏好会在切换期间转向一个非阈值后量子候选方案，并在某个候选达到可链上部署状态后再重新考虑 threshold-PQ。

## <a id="tradeoffs"></a>权衡

五种候选方案在五个轴上权衡。安全类别列区分假设类别与 NIST 类别，以免把字节与时序数字读成同等安全的比较。

| 候选方案 | 类别 / 假设 | 聚合 | 每集合字节开销（100 万验证者） | 签名时间类别 | 部署状态（2026 年链尖） |
| --- | --- | --- | --- | --- | --- |
| BLS-BLS12-381 | 经典配对（易受 Shor 攻击） | 是（G2 乘积） | 125 KB | 快 | 已部署于 Ethereum 主网 |
| ML-DSA-65 | 格，NIST 类别 3 | 无 | 3.3 GB | 快 | FIPS 204 已定稿 |
| SLH-DSA-128s | 基于哈希，NIST 类别 1 | 无 | 7.86 GB | 慢 | FIPS 205 已定稿 |
| FN-DSA-512 | NTRU 格，NIST 类别 1 | 无 | 666 MB | 快 | FIPS 206 制定中 |
| threshold-ML-DSA | 格阈值，研究阶段 | T-of-N 组合 | 链上 128 KB | 中等（组合轮） | 研究阶段 |

两个聚合行是归一化的单载荷数字。按每委员会一个签名计价，BLS 的 125 KB 增长到约 322 KB，threshold-ML-DSA 的 128 KB 增长到每 epoch 约 6.9 MB。Ethereum 自 Electra 以来自身的 BLS 载荷会跨委员会聚合相同投票，因此小于该强加数字。

表中的签名时间层级是定性的。`fast` 单元格对应服务器级 CPU 上微秒级签名（BLS、ML-DSA-65 与 FN-DSA-512，其 Falcon-512 前身在规范与 SUPERCOP 的测量中签名不到一毫秒（Bernstein &amp; Lange, 2026；Fouque et al., 2020））。`moderate` 单元格对应低毫秒级签名（threshold-ML-DSA 加上组合轮）。`slow` 单元格对应数百毫秒或更长的签名（SLH-DSA-128s 为超树认证路径付出代价）。在锁定候选方案之前，做一次第一手基准测试是运维者的责任。

权衡格问题遭受结构性攻击前景的运维者会采取保守假设偏好：为长寿命验证者集合密钥部署 SLH-DSA-128s，接受每个证明较长的签名时间，并支付每验证者集合 7.86 GB 的字节预算。字节预算偏好则青睐 FN-DSA-512（待 FIPS 206 达到最终标准后）。FN-DSA-512 产生最小的普通后量子签名，为 666 字节。聚合密度偏好则青睐 threshold-ML-DSA（待该构造达到可链上部署状态后）。

对于在 2026 年链尖选定的任何候选方案，部署状态轴都是硬性约束。threshold-ML-DSA 处于研究阶段，没有 NIST 标准化的阈值协议，也没有多年的密码分析历史，且不存在可部署的阈值 SLH-DSA。部署 threshold-ML-DSA 的运维者会接受上文阈值部分泄漏小节记录的各协议特有风险类别。截至 2026 年 10 月 19 日，FN-DSA-512 处于 FIPS 206 制定中，尚未发布供公众评议的初始公开草案（Perlner, 2025）。在 FIPS 206 达到最终标准之前部署它的运维者，要接受参数集可能在定稿时改变。ML-DSA-65 与 SLH-DSA-128s 均为 NIST 已定稿。部署其中任一个的运维者，在后量子选项中拥有最坚实的标准依据。

下面的图 39.2 是五乘四的候选-轴矩阵。行是五个候选方案；列是聚合属性、每集合字节开销类别、签名时间类别和部署状态。单元格用一个标签加一个冗余的非颜色标记来编码决策，沿用第 38 章图 38.2 的约定。

![共识签名的候选-轴矩阵](../figures/ch39-fig2.svg)

*图 39.2。共识签名的候选-轴矩阵。BLS 是已部署的遗留基线：一个常量 96 字节聚合签名加上一个线性参与位图、快速签名以及易受 Shor 攻击的状态。ML-DSA-65 在 FIPS 204 已定稿下具有 3.3 GB 字节开销和快速签名。FN-DSA-512 在 FIPS 206 制定中时具有 666 MB 字节开销和快速签名。SLH-DSA-128s 付出最大的字节开销（7.86 GB），并以慢速签名运行。threshold-ML-DSA 经由组合轮具有 128 KB 归一化链上下限（一个签名加参与位图，尽管按委员会部署时每个委员会支付一个组合签名），但在 2026 年链尖处于研究阶段。*

相对于 BLS 聚合的每验证者集合字节税，是共识迁移据以规划的约束。100 万验证者时的 BLS 承载 125 096 字节的聚合加位图；在同样验证者数量下，ML-DSA-65 承载 33 亿字节的独立签名，倍数为 26 452。2026 年 10 月 19 日的一次检索未发现任何链上部署的基于 SNARK 的聚合包装。在 SNARK 聚合器达到可部署阶段或 threshold-PQ 达到可部署阶段之前，每验证者集合字节税都是硬性约束。

## <a id="exercises"></a>练习

1. **100 万验证者时的归一化每验证者集合字节预算**。计算五种候选方案（BLS-BLS12-381、ML-DSA-65、SLH-DSA-128s、FN-DSA-512、threshold-ML-DSA）在 $N = 1\,000\,000$ 活跃验证者下、协议必须在一个载荷中表示全部 $N$ 份贡献时的归一化每证明集合字节预算。报告相对于 BLS 聚合基线的乘数因子。说明哪种候选方案的每集合字节预算最小、哪种最大。注意这不是 Ethereum 每区块的字面估计：Ethereum 将验证者集合拆分到 slot、委员会与子网。
2. **面向后量子证明的 BeaconBlock SSZ 变更**。自 Electra 起，Ethereum 的 `Attestation` SSZ 容器携带 `aggregation_bits`、`data`、`signature`（96 字节的 `BLSSignature`）和 `committee_bits`。为把共识签名从 BLS 切换出去，草拟两种 SSZ 设计：

   1. 一种朴素的逐验证者 ML-DSA-65 证明设计：每个签名验证者一个 `Attestation`，没有委员会级聚合。指出哪些字段消失、出现哪些新字段（验证者索引、签名），以及新的每证明字节数是多少。
   2. 一种假定存在可部署组合协议的假想 threshold-ML-DSA 设计：每个委员会一个组合 ML-DSA-65 签名，外加一个保持 `aggregation_bits` 格式的参与位图。指出哪些字段大小改变、哪些保留 BLS 时代的形态，以及哪些在验证中失去作用。对每种设计，说明验证者集合必须实现的新验证规则。
3. **开放题：权限证明链上的表面分类法**。将第 36 章表面分类法应用到一个固定 21 个验证者的权限证明链。说明哪些表面存在（交易、共识、钱包、链上验证器、治理），以及哪些与 Ethereum 权益证明设置不同。对共识面，从本章矩阵中选一个候选方案，并对照该链的约束（小型固定验证者集合、无流失、通过链下协调治理）论证该决策。
4. **$Z = 9$ 下 Strand 验证者密钥轮换节奏**。Strand 有 10 万活跃验证者。每次验证者密钥轮换花费运维者 5 分钟运营工作（在旧密钥下停止签名、注册新密钥、恢复签名）。假设 Strand 将其流失限额参数化为每 epoch 8 个验证者（一个 Strand 专属上限，为此验证者数量与余额下 Ethereum 128 ETH Electra 流失下限所允许的每 epoch 4 个验证者的两倍）。在 $Z = 9$ 下论证一个验证者密钥轮换节奏。计算在链的流失限额下轮换整个验证者集合一次的挂钟时间。与本章关于 $Z = 9$ 下不需要紧急签名密钥轮换的框架进行比较。
5. **开放题：映射到第 30 章的四阶段计划**。将共识迁移映射到第 30 章的四阶段计划（发现、第一波、广泛推出、迁移结束）。对每个阶段，按同一第 30 章框架指定验证者协调工作流负责人（共识客户端团队、验证者集合运维者、链治理论坛、罚没监控服务）。用一句话论证每个映射。

练习 1、2 和 4 的解答见[附录 D 第 39 章](../appendix-d-solutions/ch39)；练习 3 和 5 是开放题，提供编辑说明式处理而非完整解答。另有一条独立轨道，面向重建而非阅读：包 `exercises/ch39-consensus-staking` 将本章教授的每个函数替换为桩。运行 `PQC_IMPL=exercises pytest tests/ch39`，将你的版本对照证明参考实现的测试套件进行评分。

## <a id="references"></a>参考文献

- <a id="bib-babbush2026"></a>Babbush, R., Zalcman, A., Gidney, C., Broughton, M., Khattar, T., Neven, H., Bergamaschi, T., Drake, J., &amp; Boneh, D. (2026). Securing Elliptic Curve Cryptocurrencies against Quantum Vulnerabilities: Resource Estimates and Mitigations. *PRX Quantum*, *7*(3), 031001. [https://doi.org/10.1103/j3xf-bw18](https://doi.org/10.1103/j3xf-bw18)
- <a id="bib-supercop_amd64hertz_2026"></a>Bernstein, D. J., &amp; Lange, T. (2026). *eBACS: ECRYPT Benchmarking of Cryptographic Systems, SUPERCOP results for amd64-hertz (AMD Ryzen 7 7700, Zen 4)*. eBACS amd64-hertz results, sign, kem and dh pages; supercop-20260831, read 14 September 2026. [https://bench.cr.yp.to/results-sign/amd64-hertz.html](https://bench.cr.yp.to/results-sign/amd64-hertz.html)
- <a id="bib-quorus2025"></a>Bienstock, A., de Castro, L., Escudero, D., Polychroniadou, A., &amp; Takahashi, A. (2025). *Quorus: Efficient, Scalable Threshold ML-DSA Signatures from MPC*. IACR Cryptology ePrint Archive, Paper 2025/1163. [https://eprint.iacr.org/2025/1163](https://eprint.iacr.org/2025/1163)
- <a id="bib-bonehbunzdlitchevnazirkhanova2026"></a>Boneh, D., Bünz, B., D., J., Litchev, Y., &amp; Nazirkhanova, K. (2026). *PRAWNS: Threshold Hash-Based Signatures from Threshold PRFs*. IACR Cryptology ePrint Archive, Paper 2026/2142. [https://eprint.iacr.org/2026/2142](https://eprint.iacr.org/2026/2142)
- <a id="bib-bonehgentrylynnshacham2003"></a>Boneh, D., Gentry, C., Lynn, B., &amp; Shacham, H. (2003). Aggregate and Verifiably Encrypted Signatures from Bilinear Maps. *Advances in Cryptology - EUROCRYPT 2003*, *2656*, 416–432. [https://doi.org/10.1007/3-540-39200-9\_26](https://doi.org/10.1007/3-540-39200-9_26)
- <a id="bib-ietf_bls_signature_draft"></a>Boneh, D., Gorbunov, S., Wahby, R. S., Wee, H., Wood, C. A., &amp; Zhang, Z. (2022). *BLS Signatures*. IRTF CFRG Internet-Draft draft-irtf-cfrg-bls-signature-05. [https://datatracker.ietf.org/doc/html/draft-irtf-cfrg-bls-signature-05](https://datatracker.ietf.org/doc/html/draft-irtf-cfrg-bls-signature-05)
- <a id="bib-bonehlynnshacham2004"></a>Boneh, D., Lynn, B., &amp; Shacham, H. (2004). Short Signatures from the Weil Pairing. *Journal of Cryptology*, *17*(4), 297–319. [https://doi.org/10.1007/s00145-004-0314-9](https://doi.org/10.1007/s00145-004-0314-9)
- <a id="bib-celidelpinoespitauniotprest2026"></a>Celi, S., del Pino, R., Espitau, T., Niot, G., &amp; Prest, T. (2026). Efficient Threshold ML-DSA. *35th USENIX Security Symposium (USENIX Security 26)*, 6305–6324. [https://www.usenix.org/conference/usenixsecurity26/presentation/celi](https://www.usenix.org/conference/usenixsecurity26/presentation/celi)
- <a id="bib-eip7549"></a>dapplion, &amp; Kalinin, M. (2023). *EIP-7549: Move committee index outside Attestation*. Ethereum Improvement Proposals. [https://eips.ethereum.org/EIPS/eip-7549](https://eips.ethereum.org/EIPS/eip-7549)
- <a id="bib-drakekhovratovichkudinovwagner2025"></a>Drake, J., Khovratovich, D., Kudinov, M., &amp; Wagner, B. (2025). Hash-Based Multi-Signatures for Post-Quantum Ethereum. *IACR Communications in Cryptology*, *2*(1). [https://doi.org/10.62056/aey7qjp10](https://doi.org/10.62056/aey7qjp10)
- <a id="bib-ethereum_consensus_specs"></a>Ethereum Foundation. (2024). *Ethereum Consensus Specifications*. GitHub repository at ethereum/consensus-specs. [https://github.com/ethereum/consensus-specs](https://github.com/ethereum/consensus-specs)
- <a id="bib-ethroadmapfutureproofing"></a>ethereum.org contributors. (2026). *A more secure Ethereum*. Ethereum Foundation roadmap page. [https://ethereum.org/roadmap/security/](https://ethereum.org/roadmap/security/)
- <a id="bib-falconspec2020"></a>Fouque, P.-A., Hoffstein, J., Kirchner, P., Lyubashevsky, V., Pornin, T., Prest, T., Ricosset, T., Seiler, G., Whyte, W., &amp; Zhang, Z. (2020). *FALCON: Fast-Fourier Lattice-based Compact Signatures over NTRU*. Specification v1.2, NIST post-quantum cryptography standardization round-3 submission. [https://falcon-sign.info/falcon.pdf](https://falcon-sign.info/falcon.pdf)
- <a id="bib-gargescuderopolychroniadoutakahashiwang2026"></a>Garg, R., Escudero, D., Polychroniadou, A., Takahashi, A., &amp; Wang, X. (2026). *Thresholdizing Standardized FALCON Signatures*. IACR ePrint 2026/1300. [https://eprint.iacr.org/2026/1300](https://eprint.iacr.org/2026/1300)
- <a id="bib-komlogoldberg2020"></a>Komlo, C., &amp; Goldberg, I. (2020). FROST: Flexible Round-Optimized Schnorr Threshold Signatures. *Selected Areas in Cryptography - SAC 2020*, *12804*, 34–65. [https://doi.org/10.1007/978-3-030-81652-0\_2](https://doi.org/10.1007/978-3-030-81652-0_2)
- <a id="bib-nist_fips204"></a>National Institute of Standards and Technology. (2024a). *FIPS 204: Module-Lattice-Based Digital Signature Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.204](https://doi.org/10.6028/NIST.FIPS.204)
- <a id="bib-nist_fips205"></a>National Institute of Standards and Technology. (2024b). *FIPS 205: Stateless Hash-Based Digital Signature Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.205](https://doi.org/10.6028/NIST.FIPS.205)
- <a id="bib-nist_mpts2026"></a>National Institute of Standards and Technology. (2026). *MPTS 2026: NIST Workshop on Multi-Party Threshold Schemes 2026*. NIST Computer Security Resource Center, event page. [https://csrc.nist.gov/events/2026/mpts2026](https://csrc.nist.gov/events/2026/mpts2026)
- <a id="bib-nist_fips206_status_2025"></a>Perlner, R. (2025). *FIPS 206 Status Update: Fast-Fourier Lattice-Based Digital Signature Standard (FN-DSA, Falcon)*. NIST Computer Security Resource Center status presentation. [https://csrc.nist.gov/presentations/2025/fips-206-fn-dsa-falcon](https://csrc.nist.gov/presentations/2025/fips-206-fn-dsa-falcon)
- <a id="bib-shor1994"></a>Shor, P. W. (1994). Algorithms for quantum computation: discrete logarithms and factoring. *Proceedings of the 35th Annual Symposium on Foundations of Computer Science (FOCS)*, 124–134. [https://doi.org/10.1109/SFCS.1994.365700](https://doi.org/10.1109/SFCS.1994.365700)
- <a id="bib-validatorqueuesnapshot2026"></a>validatorqueue.com. (2026). *Ethereum validator queue dashboard*. Analytics page, data provided by beaconcha.in. [https://www.validatorqueue.com/](https://www.validatorqueue.com/)

---

**← 上一页：** [第 38 章：钱包、地址与密钥轮换](ch38-wallets-addresses-key-rotation) ｜ **下一页：** [第 40 章：ZK rollup 的量子威胁](ch40-zk-rollups-under-quantum) →

[返回 Part 索引](index) ｜ [返回总目录](../index)

*最后更新：2026 年 10 月 21 日*
