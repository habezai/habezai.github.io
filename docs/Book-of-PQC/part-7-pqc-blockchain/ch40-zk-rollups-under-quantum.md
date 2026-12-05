---
title: Chapter-40-ZK-Rollups-under-the-Quantum-Threat
parent: Part-7-Post-Quantum-Blockchain
---

# <a id="_top"></a>第 40 章：ZK rollup 的量子威胁

[首页](../index) › [第七部分：后量子区块链](index) › 第 40 章：ZK rollup 的量子威胁

## 本页目录

- [从 STARK 内的 SHA-256 迁移到更宽哈希的 Strand 链上验证器面](#a-strand-on-chain-verifier-surface-migrating-from-sha-256-inside-a-stark-to-a-wider-hash)
- [后量子原语下第 31 章的四层分解](#the-ch-31-four-layer-decomposition-under-post-quantum-primitives)
- [四部分验证器合约迁移操作手册](#the-four-part-verifier-contract-migration-playbook)
  - [将验证器分解为层并选择逐层候选方案](#decompose-the-verifier-into-layers-and-pick-a-per-layer-candidate)
  - [量化每证明的 gas 开销变化](#quantify-the-per-proof-gas-cost-change)
  - [规划验证器升级节奏](#plan-the-verifier-upgrade-cadence)
  - [Ethereum 可升级验证器合约编排](#the-ethereum-upgradeable-verifier-contract-choreography)
- [密码分析：三类链上验证器面攻击](#cryptanalysis-three-on-chain-verifier-surface-attack-categories)
- [权衡](#tradeoffs)
- [练习](#exercises)
- [参考文献](#references)

ZK rollup 验证器合约是 Ethereum L1 上的智能合约，它检查某条链下 rollup 状态转换正确执行的密码学证明。验证器从 calldata 读取一个证明字节串，以 EVM 字节码运行验证算法，并输出一个比特：接受或拒绝。在后量子原语下，验证器合约按第 31 章框架分解为四层（L1 算术化、L2 承诺 + 一致性、L3 协议逻辑、L4 非交互性 + 提取），量子敏感的原语暴露主要由 L2 和 L4 承担。运维者的问题是：先迁移哪一层、在候选配置下每证明 gas 开销影响如何，以及 Ethereum 上可升级验证器合约的编排如何为推出把关。

第 37、38、39 章涵盖：每次花费的交易面、钱包与派生面以及共识签名面。第 36 章表面分类法中的链上验证器面是本章的目标。第 35 章将 Zcash、ZKsync Era 和 Starknet 置于后量子比特裕度网格上。本章从第 35 章停下的地方继续，引领运维者从定位走向部署。第 41 章涵盖硬分叉激活区块的链治理编排；本章涵盖位于其中的验证器合约升级编排。

## <a id="a-strand-on-chain-verifier-surface-migrating-from-sha-256-inside-a-stark-to-a-wider-hash"></a>从 STARK 内的 SHA-256 迁移到更宽哈希的 Strand 链上验证器面

第 36 章夹具中的 Strand 链上验证器面在基于 FRI 的 STARK 内以 $X = 3$ 年（验证器参数集重用窗口）和 $Y = 2$ 年（验证器升级推出窗口）部署 SHA-256。验证器合约位于单个 Ethereum L1 地址。每个 rollup 周期（Strand 夹具中每小时一次），rollup 运维者将其证明提交到 L1，验证器对每个已提交证明运行一次。在第 36 章严格不等式框架下，$X + Y = 5$。该面在任何 $Z \geq 5$ 下清除，在 $Z \leq 4$ 下违约。

动机示例：一位 Strand 运维者考虑将 L4 Fiat-Shamir 哈希从 SHA-256 迁移到更宽的转录哈希。SHA-256 是一个 EVM 预编译（地址 0x02），而 Keccak-256 是原生 EVM 操作码（0x20）。截至 2026 年链尖，SHAKE-256 没有预编译或原生操作码。因此，基于 SHAKE-256 的验证器要么为 EVM 内的 Keccak-f&#91;1600&#93; 置换支付字节码实现税，要么等待未来引入 SHAKE 预编译的 EIP。务实的链上更宽输出构造是使用原生操作码的多遍 Keccak-256 转录。本章的“更宽哈希”路线将这一务实构造作为示例配置。

本章中的遗留 SHA-256 STARK 验证器在 Ethereum L1 上每证明约消耗 500 万 gas。该数字是示例性的教学锚点，而非来自第一手来源的实测基准。在这一示例敏感性下，采用多遍 Keccak 构造的更宽哈希 STARK 产生更长的 Fiat-Shamir 转录，每证明的链上哈希量大约增加百分之三十，使每证明验证器开销约为 650 万 gas。在没有预编译支持的情况下以 EVM 字节码实现的 SHAKE-256 验证器会承担大得多的代价，可能比遗留基线高一个数量级。

三条独立的预算线约束该数字，且它们容易被混为一谈。本章模型中 Ethereum 的区块 gas 上限为每区块 6000 万 gas，即 EIP-7935 执行层（EL）客户端默认协调目标（Gold et al., 2025）（Informational，为 Fusaka 周期而写），也是第 37 章使用的锚点；该 EIP 建议一个客户端默认值，并未记录任何区块头测量。这是一种验证者与客户端默认体制，而非固定的协议常量。EIP-1559 基础费机制的目标是上限的一半每区块，因此持续吞吐量规划应对照 3000 万目标而非 6000 万上限。Fusaka 于 2025 年 12 月 3 日在主网激活，其纳入清单还包含 EIP-7825（交易 Gas 上限）（Beiko et al., 2024；Rebuffo &amp; Wahrstätter, 2024），该 EIP 拒绝任何 gas 上限超过 $2^{24} = 16{,}777{,}216$ gas 的交易，与区块 gas 上限无关。

| 预算线 | 遗留，每证明 5M | 更宽哈希，每证明 6.5M |
| --- | --- | --- |
| 60M 区块上限（EIP-7935） | 12 个证明 | 9 个证明 |
| 30M 持续目标（EIP-1559） | 6 个证明 | 4 个证明 |
| 16.78M 每交易上限（EIP-7825） | 通过 | 通过 |

每交易上限同时约束内存池准入和区块验证，它是把某种配置排除在外、而不仅仅使其昂贵的界线。在单次验证器调用下，没有任何示例配置违反它：遗留的 5M、更宽哈希的 6.5M 以及递归外层证明的 7M 都远低于 16.78M。一个以字节码实现、相对遗留基线承担一个数量级惩罚的 SHAKE-256 验证器则根本无法放进单笔交易。在那种体制下，SHAKE-256 不只是昂贵：除非把验证流程拆分到多笔交易、改变证明形态或等待原生 SHAKE 预编译，否则它无法作为单次验证器调用部署。

四部分运维手册将这一 gas 数字转化为四项决策。第一项将验证器分解为四层并选择逐层候选方案。第二项对照三种候选配置量化每证明 gas 开销变化。第三项针对 Mosca 窗口规划验证器升级节奏。第四项编排 Ethereum 可升级验证器合约升级。

## <a id="the-ch-31-four-layer-decomposition-under-post-quantum-primitives"></a>后量子原语下第 31 章的四层分解

第 31 章的四层分解命名 L1（算术化）、L2（承诺加一致性）、L3（协议逻辑，即 IOP）和 L4（非交互性加提取，即 Fiat-Shamir 变换）。每层都为可靠性误差界贡献一个硬性项。每层都有自己的量子攻击叙事。对链上 ZK rollup 验证器而言，L1 算术化在证明者中链下运行。L2（承诺与一致性检查）和 L4（Fiat-Shamir 变换）承载在链上运行的后量子原语。L3（协议逻辑）大部分在证明者中链下运行，但验证器合约仍编码 L3 侧的验证算法：验证密钥、参数常量、开点选择，以及对照 L2 打开证明的一致性检查。量子敏感的原语暴露主要由 L2 和 L4 承担。L3 验证器侧逻辑通过 gas 开销而非通过原语替换触及链。

下面的图 40.1 将验证器合约分解为第 31 章的四层，并给出逐层后量子状态。运维者的第一步迁移动作由 L2 和 L4 单元格决定。

![带逐层后量子状态的验证器合约四层分解](../figures/ch40-fig1.svg)

*图 40.1。后量子原语下验证器合约的四层分解。L1 位于证明者内链下，L3 大多如此；L2（承诺 + 一致性）与 L4（Fiat-Shamir）承载链上量子敏感原语。L3 验证器侧逻辑（验证密钥、参数常量、对照 L2 打开证明的一致性检查）编码在链上，但不是原语替换面。应首先迁移的 L2 单元格是 KZG（2026 年链尖已被 Shor 攻破）。SHAKE-128 与 SHAKE-256 是输出长度由调用者选择的 XOF。在 256 位输出下，SHAKE-128 给出约 85 位后量子碰撞抗性（与 SHA-256 相当）；在 512 位输出下，SHAKE-256 给出约 170 位后量子安全性。截至 2026 年链尖，SHAKE 没有 EVM 操作码或预编译，因此更宽输出的偏好通过多遍 Keccak-256 构造在链上实现。*

L2 承载两项链上检查中的第一项。在多项式承诺方案（PCS）下，证明者在链下对其算术化见证做承诺，验证者在链上于一个或多个挑战点检查打开证明。第 32 章讲解四个 PCS 家族。KZG 基于配对，在 d-强 Diffie-Hellman 假设下被 Shor 攻破（Kate et al., 2010）。默克尔绑定性归约到哈希碰撞抗性（Merkle, 1989）。FRI 是默克尔加上快速 Reed-Solomon 交互式接近性预言证明（Ben-Sasson et al., 2018a）。基于格的 PCS 候选通常构建在 SIS / Module-SIS 式假设上。它们没有 Shor 式多项式时间量子攻破，但具体安全性仍依赖格估算器假设以及已知的经典 / 量子格攻击开销。前三个在 2026 年链尖已部署于生产 rollup 验证器；第四个尚无广泛的 rollup 部署，处于研究到早期采用类别。

L4 承载第二个链上暴露层。Fiat-Shamir 变换（Fiat &amp; Shamir, 1987）通过从证明者迄今的转录哈希派生验证者的挑战，将公开币交互协议改写为非交互协议。Fiat-Shamir 哈希不仅仅是抗碰撞的转录压缩器。在随机预言机模型中，它替代验证者的公开币随机性。可靠性损失取决于协议形态、挑战空间、轮数以及对手的预言机查询。哈希碰撞是攻击的充分条件但非必要条件。QROM 归约决定具体的后量子安全损失。

第 33 章讲解 QROM 分析，并将已部署系统分为三级。三消息情形有一个紧的 QROM 归约，在交互可靠性误差上的损失因子为 $(2q + 1)^2$，在 $\varepsilon = 1 / |C|$ 时读作 $(2q + 1)^2 / |C|$，即 DFMS19 的 $O(q^2)$ 归约，系数取自 DFMS20 定理 2 的无余项形式（Don et al., 2019, 2020）。多轮情形有一个 QROM 归约，即 DFMS20 的推论 13，其在交互可靠性误差上的损失为 $(2q + r + 1)^{2r} / r!$ 加上一个加性 $(2q + r + 1)^{2r} / |C|$ 项；第 33 章用一个规定模型为其计价，该模型保留 $(2q + 1)^{2r}$ 并舍弃加性项，因此在 $\varepsilon_{\text{int}} = |C|^{-r}$ 时 $(2q + 1)^{2r} / |C|^r$ 是模型数字而非经过认证的界（Don et al., 2020）。

对于在光滑乘法子群上按二折叠的 FRI，基于 FRI 的 SNARK 情形具有渐近 QROM Fiat-Shamir 界，该界通过用 Chiesa、Manohar 与 Spooner 的 QROM 定理提升逐轮可靠性获得（Block et al., 2023；Chiesa et al., 2019）。该界依赖参数假设，第 34 章第 5.6 节将其对已部署速率的适用性记录为开放问题。Block 等人针对该 FRI 以及类 Plonk SNARK 陈述该界，而要达到 Stone 与 Boojum 更大的折叠以及 Stone 的交互轨迹，需要一项该节记录为未陈述的扩展。Starknet 的 Stwo 叶子运行圆 FRI，该节对此未记录任何已发表的 QROM 陈述。

普通 FRI 子程序在已部署和接近部署的设置下也有具体参数分析，但它位于经典 ROM 而非 QROM 中（Block &amp; Tiwari, 2024）。第 34 章第 5.6 节记录，在其列出的生产 FRI 流水线的部署参数下，尚无已发表的端到端 QROM 记账。因此，加宽转录哈希输出是一种保守的工程举措，而非在已部署 FRI 参数下对后量子可靠性的完整证明。

链上 L4 哈希候选集按 EVM 开销分为两组。原生组有直接的 EVM 操作码或固定地址预编译支持。SHA-256 位于预编译 0x02，256 位输出，在 BHT 界下约 85 位后量子碰撞抗性，其查询次数假设约 $2^{85}$ 条量子可访问内存条目（Brassard et al., 1998）。Keccak-256 是原生 KECCAK256 操作码 0x20，使用标准之前的 Keccak 填充而非最终 FIPS SHA3-256 填充，对通用查询量子碰撞界具有与 SHA3-256 相同的容量导出碰撞抗性裕度。非原生组没有预编译。SHAKE-128 与 SHAKE-256 是 SHA-3 可扩展输出函数，具名安全强度为 128 位与 256 位，输出长度由调用者选择。512 位 SHAKE-256 输出在 BHT 界下给出约 170 位后量子碰撞抗性，即保守假设目标；256 位 SHAKE-128 输出给出与 SHA-256 大致相同的约 85 位。

在链上实现非原生组需要 Keccak-f&#91;1600&#93; 置换的字节码实现（相对原生组有数量级 gas 税），或未来引入 SHAKE 预编译的 EIP。务实的更宽输出构造是使用原生操作码的多遍 Keccak-256，而非字节码实现的 SHAKE-256。多遍构造通过每遍不同的域分离计数字节将 256 位输出加宽为 512 位转录（例如两半分别使用 `Keccak(transcript ‖ 0x00)` 与 `Keccak(transcript ‖ 0x01)`），给出两个独立的 256 位块，拼接为 512 位转录而不耦合。

Poseidon 和 Rescue-Prime 等域哈希被排除在链上 L4 候选集之外：它们是为电路内证明者侧转录设计的，而非为验证器合约操作码所评估的链上 Fiat-Shamir 哈希设计的。

L1 与 L3 承载链下候选集，本章为完整起见记录它们但不在链上约束。L1 候选：AIR（STARK 式代数中间表示（Ben-Sasson et al., 2018b, sec. 2.2））、R1CS（Groth16（Groth, 2016）与 Aurora（Ben-Sasson et al., 2019）中使用的秩 1 约束系统）、Plonkish（PLONK 门集，在 ZKsync Era 的 Boojum 升级下部署（ZKsync, 2023））。L3 候选：Sumcheck-IOP（在 IOP 层是信息论的）、FRI-IOP（FRI 接近性叠加在默克尔承诺上）、IPA-IOP（内积论证系统的多项式 IOP）。IPA-IOP 的 Shor 暴露位于系统的 L2 承诺中，因为 IPA 的绑定性归约到离散对数（Bowe et al., 2019；Bünz et al., 2018）。

## <a id="the-four-part-verifier-contract-migration-playbook"></a>四部分验证器合约迁移操作手册

### <a id="decompose-the-verifier-into-layers-and-pick-a-per-layer-candidate"></a>将验证器分解为层并选择逐层候选方案

Strand 运维者将验证器分解为四层，并基于后量子状态选择逐层候选方案。第一个内嵌代码块演示矩阵一个代表性切片上的逐单元格决策。下面的函数是 `zk_rollups.verifier_layers.lookup` 在四层以及每层一个小候选集上的教学用切片。

```python
# Block 1: pedagogical slice of zk_rollups.verifier_layers
# (stdlib only).
LAYERS = (
    "L1-arithmetization",
    "L2-commitment",
    "L3-protocol-logic",
    "L4-fiat-shamir",
)


# Per-cell decision: post-quantum status per (layer, candidate).
# off-chain means the layer's work runs in the prover and the layer
# carries no primitive the verifier contract can swap. It does not
# mean the contract runs none of that layer: the L3 verifier
# algorithm, its verification key, parameter constants and the
# consistency checks against the L2 openings all execute on chain.
MATRIX = {
    "L1-arithmetization": {
        "AIR":      "off-chain",
        "Plonkish": "off-chain",
    },
    "L2-commitment": {
        "KZG":         "shor-broken",
        "FRI":         "grover-weakened",
        "lattice-PCS": "pq-secure",
    },
    "L3-protocol-logic": {
        "FRI-IOP": "off-chain",
        "IPA-IOP": "off-chain",
    },
    "L4-fiat-shamir": {
        "SHA-256":    "grover-weakened",
        "SHAKE-256":  "grover-weakened",
        "Keccak-256": "grover-weakened",
    },
}




def lookup(layer, candidate):
    assert layer in LAYERS
    assert candidate in MATRIX[layer]
    return MATRIX[layer][candidate]




# Print the on-chain layers (L2 and L4) for a small
# candidate set. L1 and L3 carry no primitive-swap decision of
# their own, which is the only decision this table records.
print(f"{'layer':<19} {'candidate':<14} pq_status")
for layer in ("L2-commitment", "L4-fiat-shamir"):
    for candidate in MATRIX[layer]:
        status = lookup(layer, candidate)
        print(f"{layer:<19} {candidate:<14} {status}")
# ==> layer               candidate      pq_status
# ==> L2-commitment       KZG            shor-broken
# ==> L2-commitment       FRI            grover-weakened
# ==> L2-commitment       lattice-PCS    pq-secure
# ==> L4-fiat-shamir      SHA-256        grover-weakened
# ==> L4-fiat-shamir      SHAKE-256      grover-weakened
# ==> L4-fiat-shamir      Keccak-256     grover-weakened
```

本章打印的每个 Python 代码块同时是配套仓库中 `chapter-code/ch40/` 下的一个独立文件，每个代码块一个文件。[附录 C](../appendices/appendix-c-environment-setup) 涵盖克隆以及它们运行的环境。

该代码块记录运维者的决策。在 L2，KZG 通过配对离散对数落入 Shor 之下（Kate et al., 2010；Shor, 1994）。FRI 本身是一种信息论接近性测试。后量子退化通过 FRI 绑定的默克尔承诺哈希层进入。Grover 式原像搜索给出大约平方根加速；BHT 式量子碰撞搜索对理想碰撞查找给出大约立方根查询复杂度，量子可访问内存在同一量级（Brassard et al., 1998）。Lattice-PCS 与基于哈希的 FRI 和默克尔构造一样，没有已知的多项式时间量子攻击。两个后量子家族的区别在于量子对手实际获得什么：针对格，最佳结果是筛法，它把核心 SVP 指数常数从 `0.292 β` 削减到 `0.265 β`（第 13 章）。针对哈希，则是上述通用的 Grover 与 BHT 加速。两者都由参数吸收，而非由结构性改变吸收，这正是它们与基于配对选项的区别，后者中 Shor 是结构性的。

在 L4，每个可用的链上哈希候选都被通用量子搜索削弱。Grover 将原像搜索从约 $2^n$ 降到约 $2^{n/2}$ 次查询，BHT 将碰撞搜索从经典生日开销约 $2^{n/2}$ 降到约 $2^{n/3}$ 次查询，并需要约 $2^{n/3}$ 条量子可访问内存条目，其指数为 $n/3$，而非经典开销的立方根。没有该内存时，CNPS 以 $O(n)$ 个量子比特达到约 $2^{2n/5}$ 时间，并需要约 $2^{n/5}$ 位的经典存储（Brassard et al., 1998；Chailloux et al., 2017）。L4 的哈希选择问题在于有效转录输出宽度与 EVM 开销，而不在于家族。512 位转录输出在 BHT 界下给出约 170 位后量子碰撞抗性，较 256 位转录的约 85 位有所提高。比特裕度运算是通用查询启发式，而非已部署 STARK 参数下的完整可靠性定理。SHA-256 与 Keccak-256 的抉择见下方权衡表。两者都是 256 位输出，处于相同的后量子碰撞抗性裕度，区别在于 EVM 开销与转录填充约定。

2026 年链尖已部署的生产系统处于 L2=FRI 或 FRI 加配对包装，L4 处于 SHA-2 / SHA-3 / Keccak 家族，具体细节因 rollup 和升级周期而异。ZKsync Era 在 Boojum 证明系统下运行 L1=Plonkish，内层证明基于 FRI，于 2023 年发布（ZKsync, 2023），并在 L2BEAT 的 Era 页面上于 2026 年 10 月 19 日记录为已部署系统（L2BEAT, 2026b）。公开的 ZKsync 文档支持这样的运营图景：L1 验证路径在 Boojum 时代内层证明周围包含 SNARK 式验证器组件。按该框架，外层 L2 单元格属于基于配对的组，运维者的第一步迁移动作是退役外层配对包装。

如第 34 章和第 35 章所记录，Starknet 的已部署路径在同一条到 Ethereum 的路线上组合了两个参数点。Stwo（Circle STARK）证明器自 2025 年 10 月下旬起在 Starknet 主网运行（L2BEAT 的里程碑日志记录为 2025-10-19（L2BEAT, 2026a），Starknet 于 2025-11-03 发布公告（StarkWare, 2025b）），它证明叶子：在 Mersenne-31 素域上 L1=AIR，L2=Circle FRI。SHARP 用 Cairo 验证器程序在链下验证这些证明并递归聚合它们，递归根仍由 Stone（StarkWare 的第一代证明器）在 252 位 Cairo 域而非 ethSTARK 参考配置的 61 位基域上证明（Ben-Sasson, 2021, sec. 5.10），因为那才是 Ethereum 上的 Solidity 验证器所读取的证明（StarkWare, 2025a）。

转录哈希因表面而异，且没有一个是 SHA-256。ethSTARK 文档为其参考测量指定 BLAKE2s。StarkWare 为 Ethereum 验证器发布的 Solidity 源码在其 `Prng` 与 `VerifierChannel` 合约中使用 Keccak-256（EVM 的原生哈希）来抽取通道随机性（StarkWare Industries, 2026）。本章和第 34 章玩具示例使用的 SHA-256 转录是本书自己的教学选择，并非任何已部署 Starknet 通道。

StarkWare 于 2026 年 3 月 31 日宣布 L1 验证器将改为验证 S-two 电路证明。截至 2026 年 10 月 19 日，未发现该变更已上线的公开记录，因此此清单是最后公开记录的状态。无论哪种方式，迁移教训形态相同。Starknet 一路到底运行 FRI 变体接近性测试。L4 的第一步迁移动作是更宽的转录输出，需对照该清单所读取的规范来考量。已确立的碰撞界支持这一动作，因此它无需等待 QROM 分析。更宽的哈希本身并不会加宽挑战域，对于 Stone 根而言，该域是第 35 章描述的 252 位域。

此后，Starknet 已在另一表面开始执行一项已发布的迁移。StarkWare 的量子就绪路线图用 BLAKE2 取代 Pedersen 哈希（StarkWare, 2026b），Starknet v0.14.3 为操作系统程序哈希与配置哈希承载该变更，其预发布说明中主网计划于 2026 年 7 月 6 日（StarkWare, 2026a）。Starknet 的状态页面记录 v0.14.3 主网升级于 2026 年 7 月 8 日完成（Starknet, 2026）。在 2026 年链尖，合约地址和 trie 变更仍未完成。该工作位于链的状态承诺与寻址层，而非本手册所针对的 L4 Fiat-Shamir 转录，因此它并不解决验证器合约问题。它是本章所论证的排序的证据：运行该分解的运维者一次迁移一个表面。

### <a id="quantify-the-per-proof-gas-cost-change"></a>量化每证明的 gas 开销变化

第二项决策是候选验证器配置下每证明 gas 开销变化。第二个内嵌代码块演示三种配置下的 gas 运算：遗留 SHA-256 STARK、使用多遍 Keccak 示例构造的更宽哈希 STARK，以及在内部证明批次上摊薄的递归 STARK 包装。下面的函数是 `zk_rollups.gas_budget.evaluate` 的教学用切片。

```python
# Block 2: pedagogical slice of zk_rollups.gas_budget
# (stdlib only).
ETH_BLOCK_GAS_LIMIT = 60_000_000  # EIP-7935 EL-client default; Fusaka, December 2025.


# Per-proof gas anchors at chain-tip 2026 (ethSTARK-shaped). All three
# are illustrative pedagogical anchors, not measured benchmarks from a
# primary source. The block gas limit above is a scenario too, matching
# the 60M execution-layer client default EIP-7935 recommends, which is
# a validator-and-client-default regime and not a fixed protocol constant.
GAS_PER_PROOF = {
    "legacy-sha256-stark":      5_000_000,
    "wider-hash-stark":         6_500_000,
    "recursive-outer":          7_000_000,
}
RECURSIVE_BATCH = 100  # inner proofs per outer recursive proof.




def per_effective_proof_gas(config):
    if config == "recursive-stark-wrapper":
        return GAS_PER_PROOF["recursive-outer"] // RECURSIVE_BATCH
    return GAS_PER_PROOF[config]




def proofs_per_block_max(config):
    if config == "recursive-stark-wrapper":
        outer = ETH_BLOCK_GAS_LIMIT // GAS_PER_PROOF["recursive-outer"]
        return outer * RECURSIVE_BATCH
    return ETH_BLOCK_GAS_LIMIT // GAS_PER_PROOF[config]




CONFIGS = (
    "legacy-sha256-stark",
    "wider-hash-stark",
    "recursive-stark-wrapper",
)


legacy_gas = GAS_PER_PROOF["legacy-sha256-stark"]
print(f"{'configuration':<26} {'gas/proof':>10} {'factor':>8} {'max/block':>10}")
for config in CONFIGS:
    gas = per_effective_proof_gas(config)
    factor = gas / legacy_gas
    max_per_block = proofs_per_block_max(config)
    print(f"{config:<26} {gas:>10,} {factor:>8.3f} {max_per_block:>10}")
# ==> configuration               gas/proof   factor  max/block
# ==> legacy-sha256-stark         5,000,000    1.000         12
# ==> wider-hash-stark            6,500,000    1.300          9
# ==> recursive-stark-wrapper        70,000    0.014        800
```

遗留配置每证明约 500 万 gas：一个示例性教学锚点，不是实测基准，也不绑定任何特定已部署验证器。在多遍 Keccak 示例敏感性下，更宽哈希配置在遗留之上增加约百分之三十。每证明 gas 升至 650 万，每区块证明数从 12 降到 9。没有预编译支持、以字节码实现的 SHAKE-256 会远高于百分之三十这个数字（一个数量级是可能的）。百分之三十这个数字是敏感性案例，不是实测基准。递归包装配置每外层证明约运行 700 万 gas 的外层递归 STARK。包装器每外层证明验证一百个内部证明的批次。在 6000 万 gas 上限锚点下，每有效证明 gas 为七万，每区块有效证明数为八百。

下面的图 40.2 比较三种候选验证器配置的每证明 gas。柱长按遗留与更宽哈希配置的每有效证明 gas 成比例渲染。70 K gas 的递归柱在所选比例下低于一个像素，按最小可见宽度显示并标注 gas 数字。Ethereum 6000 万 gas 上限（EIP-7935 EL 客户端默认值，Fusaka 周期）作为每区块上限标注。

![候选验证器配置的每证明 gas](../figures/ch40-fig2.svg)

*图 40.2。2026 年链尖 Ethereum L1 上三种候选验证器配置的每证明 gas。三个每证明数字都是示例性教学锚点，而非实测基准。6000 万上限是一个区块预算情景，匹配 EIP-7935 建议的执行层客户端默认值，而非固定协议常量。遗留 SHA-256 STARK 锚定在每证明 500 万 gas，每区块容纳 12 个证明。采用多遍 Keccak 示例构造的更宽哈希 STARK 以遗留的 1.3 倍运行，每区块容纳 9 个证明。递归 STARK 包装在 100 个内部证明的批次上摊薄，将每有效证明 gas 降至七万，每区块容纳八百个有效证明。*

递归数字是运维者据以规划的。Strand 夹具将每个 L1 承诺周期一百个状态转换证明作为每周期运算的教学锚点。在遗留配置下，rollup 每周期花费约 5 亿 gas。在 6000 万 gas 上限下，那约为 8.3 个区块的 gas，打包为 9 个。在递归包装下，rollup 每周期花费一次外层证明验证器调用：700 万 gas，不到一个区块的八分之一。摊薄因子就是争夺九个区块与争夺不到一个区块八分之一之间的差别。

每证明 gas 数字是示例性锚点，不是精确基准数字。任何生产 rollup 运维者都应针对自己部署的验证器进行测量。生产验证器侧的 gas 数字可在 Etherscan 上针对 ZKsync Era 与 Starknet 已部署的验证器合约地址观察到。证明者侧的时序数字位于各 rollup 发布的证明者时间基准中，而非本书前面部分的后量子签名方案基准中。

### <a id="plan-the-verifier-upgrade-cadence"></a>规划验证器升级节奏

第三项决策是针对 Mosca 窗口的验证器升级节奏。第 36 章的 Strand 链上验证器面处于 $X = 3$ 与 $Y = 2$，因此带符号裕度 $X + Y - Z$ 为 $5 - Z$，安全窗口为 $Z - 2$。下面的节奏函数使用该带符号裕度。第 36 章的暴露窗口是其正值部分，因此负裕度意味着多年的富余，而非违约。节奏所计数的轮换是验证器参数或证明系统变更。重新部署相同字节码不会重启任何东西，因为哈希的后量子裕度是参数集的属性，而非部署年龄的属性。

| 情景 | $Z$ | 裕度 $X + Y - Z$ | 安全窗口 |
| --- | --- | --- | --- |
| 狭窄 | 4 | $+1$ 年 | 2 年 |
| 中段 | 9 | $-4$ 年 | 7 年 |
| 宽广 | 13 | $-8$ 年 | 11 年 |

狭窄情景是边界情形，也是三者中唯一违约的。由于 $X + Y = 5$，严格不等式阈值位于 $Z = 4$。这与第 39 章 $Z = 2$ 的狭窄锚点不同，因为边界跟踪每个表面自己的 $X + Y$ 之和，而第 39 章共识面的 $X + Y = 3$。

中段与宽广情景都清除该面。中段 $Z = 9$ 是第 36 章赋予两个 2035 政策日期 NCSC 与 NSM-10 的值。宽广 $Z = 13$ 比第 36 章的中段 2040 情景（$Z = 14$）低一年，为链上验证器面给出一个明确清除的情形。

第三个内嵌代码块在三个具名情景上运行推荐函数。下面的函数是 `zk_rollups.verifier_mosca` 中 `evaluate_named_scenario` 的教学用切片。

```python
# Block 3: pedagogical slice of zk_rollups.verifier_mosca
# (stdlib only).
def breach_years(X, Y, Z):
    return X + Y - Z




def recommend(X, Y, Z):
    breach = breach_years(X, Y, Z)
    safe_window = max(0, Z - Y)
    # The second tuple element is the rotation interval the
    # recommendation prescribes. governance-trigger and
    # hard-fork-trigger are event-driven and carry interval 0.
    if breach <= 0:
        return ("governance-trigger", 0)
    if safe_window >= 1:
        return ("every-N-rollup-cycles", safe_window)
    return ("hard-fork-trigger", 0)




# Strand on-chain-verifier surface from Ch 36: X=3, Y=2.
X, Y = 3, 2
SCENARIOS = (
    ("narrow    Z=4",  4),
    ("central   Z=9",  9),
    ("wide      Z=13", 13),
)
for label, Z in SCENARIOS:
    cadence, interval = recommend(X, Y, Z)
    breach = breach_years(X, Y, Z)
    safe_window = max(0, Z - Y)
    print(f"{label}: breach={breach:>3}y -> {cadence}, interval={interval}y, safe_window={safe_window}y")
# ==> narrow    Z=4: breach=  1y -> every-N-rollup-cycles, interval=2y, safe_window=2y
# ==> central   Z=9: breach= -4y -> governance-trigger, interval=0y, safe_window=7y
# ==> wide      Z=13: breach= -8y -> governance-trigger, interval=0y, safe_window=11y
```

在狭窄情景下，$Z = 4$ 允许两年轮换间隔。将轮换间隔视为有效参数集重用窗口（$X_\text{eff} = 2$），严格不等式检查 $X_\text{eff} + Y > Z$ 读作 $4 > 4$，为假。按第 36 章严格不等式框架，违约在边界处清除。运维者选择 `every-N-rollup-cycles`，其每周期间隔总计两年挂钟时间（按每小时一个 rollup 周期，约为一万七千五百个周期）。在中段与宽广情景下不存在违约。运维者按 `governance-trigger` 节奏轮换。治理窗口本身比 Mosca 运算所暗示的轮换间隔更长，因此节奏由治理委员会而非由不等式设定。

`per-rollup-cycle` 节奏在技术上可行（每个周期更改验证器参数），但运营上不可行：每个周期都需要完整的提议-审计-多签批准-激活-过渡编排。该包将其记录为零间隔下限，即模型能命名的最短时间表，且从不推荐它；零是轮换间隔，而非开销，而开销正是使其代价高昂的原因。`hard-fork-trigger` 节奏是 $Z \leq Y$ 情形下始终可行的回退，此时不存在日历时间轮换间隔。运维者与 L1 硬分叉事件协调验证器轮换。

### <a id="the-ethereum-upgradeable-verifier-contract-choreography"></a>Ethereum 可升级验证器合约编排

可升级 rollup 上的验证器合约升级编排分五个阶段运行。第一阶段是 **提议（propose）**：提议者（rollup 核心团队或治理成员）将新的验证器合约字节码连同证明系统规范变更（rollup 正在迁移到的候选配置）提交到公开提议队列。第二阶段是 **审计（audit）**：外部审计员审查字节码的可靠性缺陷、gas 开销回归以及与规范的一致性。审计窗口从数天到数周不等。rollup 运维者从协议金库为其提供资金。

第三阶段是 **多签批准（multisig-approve）**：治理签名者集合批准激活交易。2026 年链尖的批准阈值因协议而异，而非跨 rollup 统一的同形多签。ZKsync Era 的快速升级路径要求其安全委员会（Security Council）、守护者（Guardians）和 ZKsync 基金会三者均达到其多签阈值，分别为六、五和三签名者，而普通协议变更则通过 Token Assembly 进行，附安全委员会的技术审查和守护者的否决窗口（ZKsync Association, 2025）。Token Assembly 于 2026 年 8 月 24 日将该路径从 Emergency Upgrades 更名为 Instant Upgrades，将每一项归类为安全补丁或紧急响应，而权限、阈值和执行程序保持不变；为本版读取时，治理程序本身仍沿用旧名称（Matter Labs, 2026b）。这些程序的附录 3 描述安全委员会，给出八名成员委员会中的六名。为本版读取时，其概览与附录 2 仍印为十二名中的九名（ZKsync Association, 2025）。

L2BEAT 的 Starknet 页面截至 2026 年 10 月 19 日记录了 Starknet 核心合约与共享 SHARP 验证器的升级路径。常规升级位于 2-of-6 多签之后，核心合约有八天延迟，共享 SHARP 验证器有 2-of-4 多签及相同延迟。9-of-12 安全委员会为核心合约提供无延迟升级路径（L2BEAT, 2026a）。该委员会已发布的框架声明其紧急阈值为 75%，常规路径为安全审查后七天延迟，首先应用于质押合约，核心基础设施作为后续阶段（StarkWare, 2024）。Strand 虚构夹具代表任一种模式。无论具体签名者集合如何，逐阶段的运维者侧决策形态相同。

第四阶段是 **激活（activate）**：激活交易落到 L1，验证器合约代理将字节码指针指向新验证器。第五阶段是 **过渡窗口（transition window）**：遗留验证器与新验证器可在过渡窗口期间并行运行，rollup 在一个队列上按旧配置提交证明，在第二个队列上按新配置提交。运维者侧决策逐阶段运行。提议决定哪个候选配置。审计决定审计预算与时间线。多签批准协调签名者集合。激活决定激活区块。过渡决定遗留验证器接受证明的时长。

除非协议带有紧急升级权限，回滚路径遵循与原始升级相同的治理路线。对生产 rollup 而言，紧急路径阈值、延迟期和暂停权限是迁移风险模型的一部分。在非紧急情形下，回滚作为第二个提议-审计-多签批准循环运行，将验证器合约代理返回遗留字节码。一次失误的升级（新验证器的可靠性缺陷、破坏 rollup 每周期证明量的 gas 开销回归）会在激活到回滚之间的时间里烧掉运维者资金。缓解办法是为审计阶段慷慨提供资金，并保持过渡窗口足够长，使任何缺陷在遗留验证器退役之前暴露。

按第 30 章框架，工作流负责人是每个主要 rollup 的 rollup 核心团队（ZKsync 的 Matter Labs、Starknet 的 StarkWare）（Starknet, 2022；ZKsync, 2023）。按同一框架，验证器合约运维负责人是运行激活的治理多签签名者集合。按第 41 章，链治理负责人是协调提议日历的 rollup 侧治理论坛。第 30 章的四阶段计划让迁移依次经过发现（审计与签名者集合协调）、第一波（测试网 rollup 上的早期采用候选配置）、广泛推出（主网激活区块）和迁移结束（遗留验证器在过渡窗口结束时退役）。

## <a id="cryptanalysis-three-on-chain-verifier-surface-attack-categories"></a>密码分析：三类链上验证器面攻击

除第 04 章涵盖的一般性 Shor 攻破以及第 37 章涵盖的按输出类型框架之外，链上验证器面特有的三类攻击。

第一类是 **升级窗口期间的验证器合约缺陷利用**。验证器升级在可升级代理地址引入新字节码。新字节码中任何可靠性缺陷都让攻击者伪造一个遗留验证器会拒绝的证明。攻击者将伪造证明提交给新验证器，rollup 接受无效状态转换。攻击窗口从激活持续到回滚。一次失误的升级在此窗口期间烧掉运维者资金。生产 rollup 上处于风险的资金是 rollup 的跨链桥余额加上每周期证明接受吞吐量。缓解是激活前的审计阶段加上之后的并行运行过渡窗口。

第二类是 **具体部署参数下的 Fiat-Shamir QROM 缺口**。对于具有逐轮可靠性的 IOP（如 FRI），当每条证明者消息在抽取下一个挑战之前都被吸收进转录时，Fiat-Shamir 编译在随机预言机模型中是可靠的（Block et al., 2023 中的定理 3.15）。在 QROM 下，第 33 章的规定模型为 $r$ 轮协议将多轮 Fiat-Shamir 损失在交互可靠性误差上计为 $(2q + 1)^{2r}$，在 $\varepsilon_{\text{int}} = |C|^{-r}$ 时为 $(2q + 1)^{2r} / |C|^r$，并舍弃 DFMS20 的加性挑战空间项，因此该数字是模型输出而非经过认证的界（Don et al., 2020）。对于在 Block 与 Tiwari 为 StarkWare 的 Stone 证明器所列参数下的基于 FRI 的 SNARK（252 位 Cairo 素数、18 次 FRI 查询和 24 个研磨位到 96 位目标（Block &amp; Tiwari, 2024）），该分析部分完成。

Block 等人 2023 为在光滑乘法子群上按二折叠的 FRI 提供了渐近 QROM Fiat-Shamir 界（Block et al., 2023）。第 34 章第 5.6 节将其对已部署速率的适用性记录为开放问题，并将扩展到 Stone 证明器更大的折叠与交互轨迹记录为未陈述。随后 Block 与 Tiwari 在已部署和接近部署流水线的参数设置下，审计了经典 ROM 中 FRI 子程序的具体安全性（Block &amp; Tiwari, 2024）。这些设置包括 Starknet 背后的 stone-prover 与 SHARP 配置，以及两个 era-boojum 配置，其中包含该库的默认配置。其表 1（数字日期为 2024 年 5 月 6 日）将 era-boojum 列为“To replace zkSync-Era”。他们报告，在所调查的全部集合中除一个之外，可证明安全性比推测安全性低 21 到 63 位。对于第 34 章第 5.6 节列出的生产 FRI 流水线，该节记录在部署参数下没有已发表的端到端 QROM 记账。

对 L4 哈希运行 BHT 式量子碰撞搜索的对手，是 QROM 归约必须覆盖的若干攻击模型之一。BHT 界预测的每次攻击开销，是其内存模型中的通用查询攻击开销估计，是一次碰撞所需工作量的上界，而非 FRI Fiat-Shamir 步骤的完整可靠性界。

已确立的界所支持的缓解是将 L4 哈希换为更宽的有效转录输出。其注意事项是：第 34 章第 5.6 节记录，在本章所读取的 Stone 与 Boojum 流水线的部署参数下，没有已发表的端到端 QROM 记账，也没有针对 Stwo 圆 FRI 的已发表 QROM 陈述。哈希替换在 BHT 与 CNPS 下加宽转录的碰撞裕度。挑战空间宽度由抽取挑战的域设定，更宽的哈希并不改变它。第 35 章的 Starknet 过渡路径将哈希宽度视为一项已确立的权衡，将挑战空间视为一项其充分性有待 QROM 分析的候选。

第三类是 **后量子原语下的递归证明组合**。递归证明系统将一条证明的验证器嵌入另一条证明的证明者中，产生一条压缩为单个外层证明的证明链。Halo 将递归构建在改编自 Bulletproofs 的内积论证上（Bowe et al., 2019；Bünz et al., 2018），并在该层被 Shor 攻破。Bulletproofs 本身不组合证明：它自己的递归在单个内积论证内将维数减半，其验证器在陈述上线性而非简洁。基于哈希的 STARK 递归（将一个 STARK 验证器嵌入另一个 STARK 证明器）避免引入被 Shor 攻破的群假设，前提是递归验证器、承诺层、Fiat-Shamir 转录以及哈希输出宽度被一致地参数化。它继承与非递归 STARK 相同的 FRI / 默克尔 / QROM 注意事项，而不是自动证明完整的后量子可靠性。缓解办法是选择基于哈希的递归（基于 FRI 承诺的递归 STARK），而非基于配对或基于 IPA 的递归。ZKsync Era 的外层配对包装（ZKsync, 2023）是要迁离该单元格的典型例子。

## <a id="tradeoffs"></a>权衡

逐层-候选权衡表记录跨后量子状态、部署就绪度和验证器侧开销的逐单元格决策。

| 层 | 候选 | 后量子状态 | 部署（2026 年链尖） | 验证器侧开销驱动因素 |
| --- | --- | --- | --- | --- |
| L2 | KZG | shor-broken | 生产 | 每次打开一次配对 |
| L2 | FRI | grover-weakened | 生产 | 默克尔树深度加接近性 |
| L2 | lattice-PCS | pq-secure | 研究到早期采用（无广泛 rollup 部署） | 证明者上的 Module-SIS 采样，验证器中的环运算 |
| L4 | SHA-256 | grover-weakened（256 位输出下按 BHT 约 85 位后量子碰撞抗性） | 预编译 0x02（遗留默认） | 每字节低 gas |
| L4 | SHAKE-256 | grover-weakened（512 位输出下按 BHT 约 170 位后量子碰撞抗性） | 仅字节码链上（2026 年链尖无预编译） | 512 位转录（多遍 Keccak 是务实替代） |
| L4 | Keccak-256 | grover-weakened（256 位输出下按 BHT 约 85 位后量子碰撞抗性） | 原生 EVM 操作码 0x20 | 每输入字节链上最便宜，标准前 Keccak 填充 |

保守假设偏好将 L4 哈希移向更宽的有效转录输出。更宽输出的实现是 512 位输出的 SHAKE-256（若 EIP 引入 SHAKE 预编译），或基于原生操作码的多遍 Keccak-256 构造。该偏好接受每证明 gas 惩罚，并将 L2 默克尔哈希上的立方根量子碰撞界视为 L2 层的硬性安全论证。字节预算偏好选择 L2 层的递归 STARK 包装，以在内部证明批次上摊薄每有效证明 gas。包装器的每有效证明 gas 降至遗留的十分之一以下。部署就绪度轴是 2026 年链尖选定任何候选方案的硬性约束：L2 的 lattice-PCS 未广泛部署于 rollup 验证器生产环境，处于研究到早期采用类别，而非立即可部署组。

选择保守假设路径的运维者运行 L1=AIR、L2=FRI、L3=FRI-IOP、L4 通过基于原生操作码的多遍 Keccak-256 加宽（或在 EIP 引入 SHAKE 预编译时用 SHAKE-256），并可选择递归 STARK 包装用于摊薄。选择字节预算路径的运维者运行相同配置，但默认启用递归包装。

已经运行 ZKsync Era Boojum 配置的运维者（L1=Plonkish，L2=FRI 内层配基于配对的外层包装，L4 在已发布外层包装处用 Keccak 转录，在被包装阶段用 Poseidon2 转录，依据固定证明流水线（Matter Labs, 2026a））有两步迁移动作。两者都不需要先做 QROM 分析。第一步是去掉配对外层包装，即 L2 一路到底换为 FRI。第二步是通过基于原生操作码的多遍 Keccak-256 构造加宽 L4 转录输出，若 EIP 引入则将来可选 SHAKE-256 预编译。内层 STARK 是否也需要挑战空间或其他变更，取决于一项适用的 QROM 分析（第 35 章）。

相对于遗留 SHA-256 STARK 基线的每证明 gas 税，是验证器合约迁移据以规划的约束。在多遍 Keccak 示例敏感性下，更宽哈希配置相对遗留带有 1.3 倍乘数；无预编译支持、以字节码实现的 SHAKE-256 会带有大得多的因子（一个数量级是可能的）。递归包装配置通过摊薄将因子降至约遗留的百分之一。本章模型中 Ethereum 的 gas 上限（每区块 6000 万 gas，EIP-7935 EL 客户端默认值（Gold et al., 2025），第 37 章的锚点）在上限处将每区块证明吞吐量限制为九个证明（更宽哈希）到八百个有效证明（递归包装）。持续吞吐量规划应对照 3000 万 EIP-1559 目标而非 6000 万上限。rollup 运维者的每 rollup 周期证明量决定哪种配置清除 gas 预算余量。

## <a id="exercises"></a>练习

1. **Fiat-Shamir 哈希替换下的每证明 gas 开销变化**。计算在某一声明证明形态下，L4 Fiat-Shamir 哈希从 SHA-256 换为更宽输出构造时的每证明 gas 开销变化。假设遗留 SHA-256 STARK 每证明运行 500 万 gas，示例性更宽哈希因子为 1.3（代表基于原生 EVM 操作码的多遍 Keccak-256 构造）。以字节码实现的 SHAKE-256 会带更大因子。报告更宽哈希配置下的每证明 gas、相对于遗留的乘数因子，以及在 Ethereum 6000 万 gas 上限下每区块最大证明数。
2. **草拟验证器合约升级编排**。列出可升级验证器合约升级编排的五个阶段（提议、审计、多签批准、激活、过渡窗口）。对每个阶段，指出该阶段解决的运维者侧决策。说明回滚路径，以及若新验证器字节码出现可靠性缺陷，每个阶段为启用回滚所采取的运维者侧动作。
3. **开放题：某一声明 rollup 上的四层分解**。将第 31 章四层分解应用到你选择的某一声明 rollup（你在第 35 章读到的 rollup，或你独立研究的另一个 rollup）。指出哪些层暴露链上表面，哪些层在证明者中链下运行。说明该 rollup 在 2026 年链尖部署的 L2 承诺方案和 L4 Fiat-Shamir 哈希。
4. **$Z = 9$ 下 Strand 验证器升级节奏**。Strand 每小时提交一个 rollup 周期。每次验证器合约升级花费运维者三周挂钟时间（提议、审计、多签批准、激活、过渡）。Strand 链上验证器面处于 $X = 3$ 与 $Y = 2$。证明 $X + Y = 5 \leq Z = 9$ 意味着不需要 Mosca 强制的周期性轮换，且本章推荐节奏是 `governance-trigger` 而非 `every-N-rollup-cycles`。然后提出一个治理定义的最大验证器年龄（例如每十二个月一次轮换审查），并按每小时一个周期计算两次轮换之间的相应周期数。
5. **开放题：映射到第 30 章的四阶段计划**。将验证器合约迁移映射到第 30 章的四阶段计划（发现、第一波、广泛推出、迁移结束）。对每个阶段，按同一第 30 章框架指定验证器合约运维工作流负责人（rollup 核心团队、治理多签签名者集合、rollup 治理论坛、审计公司）。用一句话论证每个映射。

练习 1、2 和 4 的解答见[附录 D 第 40 章](../appendix-d-solutions/ch40)；练习 3 和 5 是开放题，提供编辑说明式处理而非完整解答。

另有一条独立轨道，面向重建而非阅读。包 `exercises/ch40-zk-rollups` 将本章教授的每个函数替换为桩。运行 `PQC_IMPL=exercises pytest tests/ch40`，将你的版本对照证明参考实现的测试套件进行评分。

## <a id="references"></a>参考文献

- <a id="bib-eip7607"></a>Beiko, T., Stokes, A., &amp; Dietrichs, A. (2024). *EIP-7607: Hardfork Meta - Fusaka*. Ethereum Improvement Proposal (Meta). [https://eips.ethereum.org/EIPS/eip-7607](https://eips.ethereum.org/EIPS/eip-7607)
- <a id="bib-bensassonethstark2021"></a>Ben-Sasson, E. (2021). *ethSTARK Documentation*. IACR ePrint 2021/582. [https://eprint.iacr.org/2021/582](https://eprint.iacr.org/2021/582)
- <a id="bib-bensassonbentovhoreshriabzev2018fri"></a>Ben-Sasson, E., Bentov, I., Horesh, Y., &amp; Riabzev, M. (2018a). Fast Reed-Solomon Interactive Oracle Proofs of Proximity. *45th International Colloquium on Automata, Languages, and Programming (ICALP 2018)*. [https://doi.org/10.4230/LIPIcs.ICALP.2018.14](https://doi.org/10.4230/LIPIcs.ICALP.2018.14)
- <a id="bib-bensassonbentovhoreshriabzev2018"></a>Ben-Sasson, E., Bentov, I., Horesh, Y., &amp; Riabzev, M. (2018b). *Scalable, Transparent, and Post-Quantum Secure Computational Integrity*. IACR ePrint 2018/046. [https://eprint.iacr.org/2018/046](https://eprint.iacr.org/2018/046)
- <a id="bib-bensassonaurora2018"></a>Ben-Sasson, E., Chiesa, A., Riabzev, M., Spooner, N., Virza, M., &amp; Ward, N. P. (2019). Aurora: Transparent Succinct Arguments for R1CS. *Advances in Cryptology — EUROCRYPT 2019*. [https://doi.org/10.1007/978-3-030-17653-2\_4](https://doi.org/10.1007/978-3-030-17653-2_4)
- <a id="bib-blockgarretakatzthalertiwarizajac2023"></a>Block, A. R., Garreta, A., Katz, J., Thaler, J., Tiwari, P. R., &amp; Zajac, M. (2023). Fiat-Shamir Security of FRI and Related SNARKs. *Advances in Cryptology — ASIACRYPT 2023*, 3–40. [https://doi.org/10.1007/978-981-99-8724-5\_1](https://doi.org/10.1007/978-981-99-8724-5_1)
- <a id="bib-blocktiwari2024"></a>Block, A. R., &amp; Tiwari, P. R. (2024). On the Concrete Security of Non-interactive FRI. *Security and Cryptography for Networks — SCN 2024*. [https://doi.org/10.1007/978-3-031-71070-4\_13](https://doi.org/10.1007/978-3-031-71070-4_13)
- <a id="bib-bowegrigghopwood2019"></a>Bowe, S., Grigg, J., &amp; Hopwood, D. (2019). *Recursive Proof Composition without a Trusted Setup*. IACR ePrint 2019/1021. [https://eprint.iacr.org/2019/1021](https://eprint.iacr.org/2019/1021)
- <a id="bib-brassardhoyertapp1998"></a>Brassard, G., Høyer, P., &amp; Tapp, A. (1998). Quantum Cryptanalysis of Hash and Claw-Free Functions. *LATIN ’98: Theoretical Informatics*, *1380*, 163–169. [https://doi.org/10.1007/bfb0054319](https://doi.org/10.1007/bfb0054319)
- <a id="bib-bunzbootlebonehpoelstrawuillemaxwell2018"></a>Bünz, B., Bootle, J., Boneh, D., Poelstra, A., Wuille, P., &amp; Maxwell, G. (2018). Bulletproofs: Short Proofs for Confidential Transactions and More. *2018 IEEE Symposium on Security and Privacy (SP)*. [https://doi.org/10.1109/SP.2018.00020](https://doi.org/10.1109/SP.2018.00020)
- <a id="bib-chaillouxnayaplasenciaschrottenloher2017"></a>Chailloux, A., Naya-Plasencia, M., &amp; Schrottenloher, A. (2017). An Efficient Quantum Collision Search Algorithm and Implications on Symmetric Cryptography. *Advances in Cryptology — ASIACRYPT 2017*, 211–240. [https://doi.org/10.1007/978-3-319-70697-9\_8](https://doi.org/10.1007/978-3-319-70697-9_8)
- <a id="bib-chiesamanoharspooner2019"></a>Chiesa, A., Manohar, P., &amp; Spooner, N. (2019). Succinct Arguments in the Quantum Random Oracle Model. *Theory of Cryptography — TCC 2019*, 1–29. [https://doi.org/10.1007/978-3-030-36033-7\_1](https://doi.org/10.1007/978-3-030-36033-7_1)
- <a id="bib-donfehrmajenzschaffner2020"></a>Don, J., Fehr, S., &amp; Majenz, C. (2020). The Measure-and-Reprogram Technique 2.0: Multi-Round Fiat-Shamir and More. *Advances in Cryptology — CRYPTO 2020*. [https://doi.org/10.1007/978-3-030-56877-1\_21](https://doi.org/10.1007/978-3-030-56877-1_21)
- <a id="bib-donfehrmajenzschaffner2019"></a>Don, J., Fehr, S., Majenz, C., &amp; Schaffner, C. (2019). Security of the Fiat-Shamir Transformation in the Quantum Random-Oracle Model. *Advances in Cryptology — CRYPTO 2019*. [https://doi.org/10.1007/978-3-030-26951-7\_13](https://doi.org/10.1007/978-3-030-26951-7_13)
- <a id="bib-fiatshamir1987"></a>Fiat, A., &amp; Shamir, A. (1987). How To Prove Yourself: Practical Solutions to Identification and Signature Problems. In A. M. Odlyzko (Ed.), *Advances in Cryptology — CRYPTO ’86* (pp. 186–194). Springer. [https://doi.org/10.1007/3-540-47721-7\_12](https://doi.org/10.1007/3-540-47721-7_12)
- <a id="bib-eip7935"></a>Gold, S., Jayanthi, P., Wahrstätter, T., Beekhuizen, C., Dietrichs, A., Feist, D., Stokes, A., Rudolph, J., Rebuffo, G., Slivkoff, S., &amp; Chodoła, K. (2025). *EIP-7935: Set default gas limit to 60M*. Ethereum Improvement Proposal. [https://eips.ethereum.org/EIPS/eip-7935](https://eips.ethereum.org/EIPS/eip-7935)
- <a id="bib-groth2016"></a>Groth, J. (2016). On the Size of Pairing-based Non-interactive Arguments. *Advances in Cryptology — EUROCRYPT 2016*. [https://doi.org/10.1007/978-3-662-49896-5\_11](https://doi.org/10.1007/978-3-662-49896-5_11)
- <a id="bib-katezaveruchagoldberg2010"></a>Kate, A., Zaverucha, G. M., &amp; Goldberg, I. (2010). Constant-Size Commitments to Polynomials and Their Applications. In *Advances in Cryptology — ASIACRYPT 2010* (Vol. 6477, pp. 177–194). Springer. [https://doi.org/10.1007/978-3-642-17373-8\_11](https://doi.org/10.1007/978-3-642-17373-8_11)
- <a id="bib-l2beatstarknet2026"></a>L2BEAT. (2026a). *L2BEAT: Starknet project page*. L2BEAT, scaling/projects/starknet, milestones, sequencing and costs sections, read 15 and 29 September and 20 October 2026. [https://l2beat.com/scaling/projects/starknet](https://l2beat.com/scaling/projects/starknet)
- <a id="bib-l2beatzksyncera2026"></a>L2BEAT. (2026b). *L2BEAT: ZKsync Era project page*. L2BEAT, scaling/projects/zksync-era, state-validation section, read 15 September and 20 October 2026. [https://l2beat.com/scaling/projects/zksync-era](https://l2beat.com/scaling/projects/zksync-era)
- <a id="bib-matterlabszkevmtestharness2026"></a>Matter Labs. (2026a). *era-zkevm\_test\_harness: proof wrapper utilities*. GitHub, commit e4a7fa5b (full hash in the URL). [https://github.com/matter-labs/era-zkevm\_test\_harness/blob/e4a7fa5b6ec1785d8415cbd5c29a32da66eb3b98/src/proof\_wrapper\_utils/wrapper.rs](https://github.com/matter-labs/era-zkevm_test_harness/blob/e4a7fa5b6ec1785d8415cbd5c29a32da66eb3b98/src/proof_wrapper_utils/wrapper.rs)
- <a id="bib-zksynceravmsecurityupdate2026"></a>Matter Labs. (2026b). *Hardening EraVM*. ZKsync blog, 4 September 2026. [https://www.zksync.io/blog/eravm-security-update](https://www.zksync.io/blog/eravm-security-update)
- <a id="bib-merkle1989"></a>Merkle, R. C. (1989). A Certified Digital Signature. *Advances in Cryptology – CRYPTO ’89*, *435*, 218–238. [https://doi.org/10.1007/0-387-34805-0\_21](https://doi.org/10.1007/0-387-34805-0_21)
- <a id="bib-eip7825"></a>Rebuffo, G., &amp; Wahrstätter, T. (2024). *EIP-7825: Transaction Gas Limit Cap*. Ethereum Improvement Proposal (Standards Track, Core). [https://eips.ethereum.org/EIPS/eip-7825](https://eips.ethereum.org/EIPS/eip-7825)
- <a id="bib-shor1994"></a>Shor, P. W. (1994). Algorithms for quantum computation: discrete logarithms and factoring. *Proceedings of the 35th Annual Symposium on Foundations of Computer Science (FOCS)*, 124–134. [https://doi.org/10.1109/SFCS.1994.365700](https://doi.org/10.1109/SFCS.1994.365700)
- <a id="bib-starknetdecentralization2022"></a>Starknet. (2022). *Part 2: A Decentralization and Governance Proposal for Starknet*. Starknet blog. [https://www.starknet.io/blog/part-2-a-decentralization-and-governance-proposal-for-starknet/](https://www.starknet.io/blog/part-2-a-decentralization-and-governance-proposal-for-starknet/)
- <a id="bib-starknetv0143mainnetstatus2026"></a>Starknet. (2026). *Mainnet 0.14.3 upgrade*. Starknet status page, scheduled-maintenance record. [https://status.starknet.io/incidents/6l23lrrdvy9y](https://status.starknet.io/incidents/6l23lrrdvy9y)
- <a id="bib-starknetsecuritycouncil2024"></a>StarkWare. (2024). *Starknet’s Security Council*. Starknet blog, 25 November 2024, and the protocol documentation. [https://www.starknet.io/blog/starknets-security-council/](https://www.starknet.io/blog/starknets-security-council/)
- <a id="bib-starkwaresharp"></a>StarkWare. (2025a). *SHARP*. Starknet documentation, learn/protocol/sharp. [https://docs.starknet.io/learn/protocol/sharp](https://docs.starknet.io/learn/protocol/sharp)
- <a id="bib-stwostarknet2025"></a>StarkWare. (2025b). *S-two Is Live on Starknet Mainnet: The Fastest Prover for a More Private Future*. Starknet blog. [https://www.starknet.io/blog/s-two-is-live-on-starknet-mainnet-the-fastest-prover-for-a-more-private-future/](https://www.starknet.io/blog/s-two-is-live-on-starknet-mainnet-the-fastest-prover-for-a-more-private-future/)
- <a id="bib-starknetv0143prerelease2026"></a>StarkWare. (2026a). *Starknet v0.14.3 Prerelease Notes*. Starknet community forum, created 26 May 2026, edited 18 June 2026. [https://community.starknet.io/t/starknet-0-14-3-pre-release-notes/116211](https://community.starknet.io/t/starknet-0-14-3-pre-release-notes/116211)
- <a id="bib-starknetpqroadmap2026"></a>StarkWare. (2026b). *The Architecture Advantage: Starknet’s Quantum-Readiness Roadmap*. StarkWare blog. [https://starkware.co/blog/the-architecture-advantage-starknets-quantum-readiness-roadmap/](https://starkware.co/blog/the-architecture-advantage-starknets-quantum-readiness-roadmap/)
- <a id="bib-starkwareevmverifier"></a>StarkWare Industries. (2026). *starkex-contracts: EVM verifier, Prng.sol and VerifierChannel.sol*. GitHub, starkware-libs/starkex-contracts, commit f3b25069 (full hash in the URL), evm-verifier/solidity/contracts. [https://github.com/starkware-libs/starkex-contracts/tree/f3b250690c5d927a6e398e9c1735d9193a643034/evm-verifier/solidity/contracts](https://github.com/starkware-libs/starkex-contracts/tree/f3b250690c5d927a6e398e9c1735d9193a643034/evm-verifier/solidity/contracts)
- <a id="bib-zksyncboojum2023"></a>ZKsync. (2023). *Boojum Upgrade: zkSync Era’s New High-Performance Proof System for Radical Decentralization*. ZKsync blog. [https://paragraph.com/@zksync/boojum-upgrade-zksync-era-s-new-high-performance-proof-system-for-radical-decentralization](https://paragraph.com/@zksync/boojum-upgrade-zksync-era-s-new-high-performance-proof-system-for-radical-decentralization)
- <a id="bib-zksyncgovernanceprocedures2025"></a>ZKsync Association. (2025). *ZKsync Governance Procedures: overview, Schedule 1 (standard governance), Schedule 2 (emergency response) and Schedule 3 (Security Council)*. docs.zknation.io. [https://docs.zknation.io/zksync-governance-procedures/zksync-governance-procedures-overview](https://docs.zknation.io/zksync-governance-procedures/zksync-governance-procedures-overview)

---

**← 上一页：** [第 39 章：共识与质押签名](ch39-consensus-staking-signatures) ｜ **下一页：** [第 41 章：治理、硬分叉与案例研究](ch41-governance-hard-forks-case-studies) →

[返回 Part 索引](index) ｜ [返回总目录](../index)

*最后更新：2026 年 10 月 21 日*
