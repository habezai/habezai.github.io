---
title: Chapter-37-L1-Signature-Migration-Bitcoin-and-Ethereum
parent: Part-7-Post-Quantum-Blockchain
---

# <a id="_top"></a>第 37 章：第一层签名迁移：Bitcoin 与 Ethereum

[首页](../index) › [第七部分：后量子区块链](index) › 第 37 章：第一层签名迁移：Bitcoin 与 Ethereum

## 本页目录

- [一笔迁移到 ML-DSA-65 的 Strand 交易](#a-strand-transaction-migrating-to-ml-dsa-65)
- [链尖 2026 的大小与原语](#sizes-and-primitives-at-chain-tip-2026)
- [四部分迁移指南](#the-four-part-migration-playbook)
  - [选择候选](#choose-the-candidate)
  - [设计地址格式](#design-the-address-format)
  - [部署软分叉或账户抽象](#deploy-the-soft-fork-or-the-account-abstraction)
  - [用复合签名完成切换](#cutover-with-a-composite-signature)
- [密码分析：三类交易攻击面攻击](#cryptanalysis-three-transaction-surface-attacks)
- [取舍](#tradeoffs)
- [练习](#exercises)
- [参考文献](#references)

Bitcoin 和 Ethereum 用 secp256k1 上的 ECDSA 或 Schnorr 对每一笔第一层交易签名。两者都归约为 ECDLP，并在 Shor 下被破解（Shor, 1994）。迁移目标是一种后量子签名原语，它要契合逐区块字节预算和逐次验证成本包络。第 36 章为 Strand 贯穿示例设定了威胁模型和攻击面分类法。本章引导运营者从候选决策一路走到已部署的 Bitcoin 软分叉或已部署的 Ethereum 账户抽象。在链尖 2026，Bitcoin 路径是两层的。BIP-360 提出 Pay-to-Merkle-Root（P2MR），一种与 Taproot 相邻的、仅脚本的输出，它移除了总是暴露的密钥路径并降低长期暴露的量子风险（Beast et al., 2024）。随后的一次软分叉——BIP-360 本身并未规定——将引入在花费时验证 ML-DSA 或 SLH-DSA 的后量子签名操作码。下文地址格式一节记录了 BIP-360 的状态。

Ethereum 路径是 ERC-4337 账户抽象。候选集有四个元素：classical-secp256k1、ML-DSA-65（National Institute of Standards and Technology, 2024a）、SLH-DSA-128s（National Institute of Standards and Technology, 2024b），以及按第 27 章框架的 Ed25519+ML-DSA-65 复合。

对链级运营者而言，交易攻击面是首波迁移目标。其 X 只受那些密钥从不轮换的持有物生命周期的约束，因此无论迁移路径看起来多么便宜，Mosca 窗口都由 X 主导。本章以两种单位衡量迁移税：Bitcoin 上在 400 万权重单位（weight unit, WU）的 SegWit 区块限制下的逐区块交易数，以及 Ethereum 上在链尖 2026 区块 gas 限制下的逐区块交易数。

## <a id="a-strand-transaction-migrating-to-ml-dsa-65"></a>一笔迁移到 ML-DSA-65 的 Strand 交易

第 36 章中的 Strand 链在其交易攻击面上部署 secp256k1 ECDSA（Taproot 激活后还有 BIP-340 Schnorr）。每笔交易在见证（witness）中携带一个 64 字节签名。遗留 P2WPKH 花费还会在其旁边暴露一个 33 字节的压缩公钥。本章为典型的 1-in-1-out segwit 交易使用一个约整的 380 权重单位开销。BIP-141 将每个非见证字节计为 4 单位，每个见证字节计为 1 单位（Lombrozo et al., 2015）。该形态的剥离序列化（版本、一个带 outpoint 的输入、空 scriptSig 长度字节和 sequence、一个带其 value 的输出、script 长度字节和 34 字节 script、locktime，以及两个计数）在加约 4 个见证帧单位之前是 94 字节，即 376 权重单位。确切开销随交易形态变化。380 权重单位这一数字是下文每一项逐区块计算所用的钱包输出锚点。Taproot 之后的基线是 BIP-341 的 P2TR 密钥路径花费：32 字节的调整后 Schnorr 公钥位于输出脚本中，见证只暴露 64 字节的 Schnorr 签名。因此每笔交易大约花费 444 权重单位（380 开销加 64 见证），链在 400 万 WU 的区块中每块接纳 floor(4{,}000{,}000 / 444) = 9009 笔交易。

一位准备迁移的 Strand 运营者按本章的规划决策选择 ML-DSA-65 作为候选。本章对未来 PQ 签名软分叉的模型遵循 P2WPKH 风格的先承诺后暴露模式。输出脚本对后量子公钥做哈希承诺，见证在花费时同时暴露公钥（ML-DSA-65 为 1952 字节）和签名（按 FIPS 204 表 2 为 3309 字节）。一笔交易现在在见证中携带 5261 字节的密码学材料。以 380 权重单位的开销和 5261 字节的见证，每次 ML-DSA-65 花费花费 5641 权重单位。链每块接纳 floor(4{,}000{,}000 / 5641) = 709 笔交易，相对 Taproot 之后的基线吞吐量下降 12.7 倍。同一笔花费的精确 BIP-141 序列化，连同其两个三字节见证长度前缀，落在 5646 权重单位和 708 笔交易。这个单一常数模型对下文每个候选都比精确计数差不到一笔交易。

> **注意——BIP-360 涵盖与不涵盖的内容**
>
> BIP-360 P2MR 本身并不定义后量子签名方案。该 BIP 的安全考量文本将 ML-DSA 和 SLH-DSA 列为“使用前应经过审视”的抗量子方案示例，并将后量子签名留给一个单独的提案（Beast et al., 2024）。上文化价的先承诺后暴露见证是本章对 BIP-360 本身并未规定的后续层的模型。因此，本章中针对后量子候选的每一项逐区块数字，都是对未来输出类型的模型，而不是对某个已规定输出类型的测量。

生命周期保持相同形态：本地签名、广播到内存池、等待打包、观察终局性。数字变了。内存池压力上升，因为单个区块清算的交易更少。同一优先级下的每费用字节费率相应上升。签署该交易的钱包持有 ML-DSA-65 密钥对，而非 secp256k1 密钥对。地址由后量子公钥在 P2WPKH 风格框架下（本章为未来 PQ 签名输出类型所假设）的哈希派生。遗留方案则改为对 secp256k1 公钥做哈希。每个全节点上的验证器运行 FIPS 204 验证例程，替代 secp256k1 ECDSA 验证。

Ethereum 遵循不同的部署路径。Strand 的 ERC-4337 风格账户抽象让智能合约钱包选择签名方案（Buterin et al., 2021）。钱包暴露一个 `validateUserOp` 入口点，任何后量子验证器都可以实现它。EntryPoint 合约调用钱包来认证每个用户操作。账户级迁移取代第一层硬分叉。成本转移到钱包运营者和用户身上，他们为每次交易的验证器 gas 包络付费。

## <a id="sizes-and-primitives-at-chain-tip-2026"></a>链尖 2026 的大小与原语

secp256k1 上的 ECDSA 产生一个 64 字节的规范签名：一对 32 字节大端整数的 `(r, s)`。Bitcoin 在 Taproot 之前的 DER 编码将同一 `(r, s)` 包裹在 70 到 72 字节中，见证或 scriptSig 通常在其旁边携带一个一字节的 sighash 标志。本章的“64 字节”是规范密码学下界，而非确切的链上编码。BIP-340 Schnorr-secp256k1（Wuille, Nick, &amp; Ruffing, 2020）也产生一个 64 字节签名，配以 32 字节公钥。它通过 Taproot 按 BIP-341（密钥路径）（Wuille, Nick, &amp; Towns, 2020a）和 BIP-342（脚本路径）（Wuille, Nick, &amp; Towns, 2020b）部署，自 2021 年 11 月起在 Bitcoin 上激活。本章的柱状图和逐区块计算对 ECDSA 和 Schnorr 都使用 64 字节规范形式作为玩具模型下界。64 字节形式是与 Bitcoin 上 Taproot 之后的交易攻击面以及 Ethereum 上每笔交易相关的数字。

按 FIPS 204 表 2，ML-DSA-65 产生一个 3,309 字节签名，配以 1,952 字节公钥。验证（FIPS 204 算法 8，ML-DSA.Verify\_internal）主要由 NTT 域中的多项式矩阵-向量乘法、一次 SampleInBall 计算、通过 UseHint 的提示应用、对响应向量的无穷范数校验，以及对承诺的哈希相等校验所主导。签名者的中止并重试循环属于签名（FIPS 204 算法 7），而非验证。验证者径直运行，没有这样的循环，不过其 ExpandA 和 SampleInBall 调用仍会拒绝越界样本，如第 12 章所述，且它们拒绝多少只取决于公开输入。第 12 章从零演算了 ML-DSA 验证，通过 UseHint 重算承诺。成本核算很简单：验证者求值固定数目的 NTT 域多项式乘法和一条哈希链，没有曲线运算。

按 FIPS 205 表 2，SLH-DSA-128s 产生一个 7,856 字节签名，配以 32 字节公钥。验证期间的哈希树遍历触及固定数目的 FORS 认证路径和固定数目的 WOTS+ 链求值。第 17 章从零展开其构造。‘s’参数集（‘s’表示 small）相对‘f’集以签名速度换取更小的签名。第一层交易攻击面每次花费签名一次，并在每个节点上验证。更小签名的取舍使‘s’成为该攻击面的默认选择。

按第 27 章框架，Ed25519+ML-DSA-65 复合在给定抗碰撞消息代表时携带一个 3,373 字节签名（64 来自 Ed25519 加 3,309 来自 ML-DSA-65），配以 1,984 字节公钥（32 来自 Ed25519 加 1,952 来自 ML-DSA-65）。若任一组件是 EUF-CMA 安全的，则复合也是 EUF-CMA 安全的。Ed25519 在 RFC 8032 中规定（Josefsson &amp; Liusvaara, 2017）。复合在切换窗口期间以由较大组件主导的边际字节成本换取纵深防御。

下文图 37.1 是跨候选集的逐签名字节预算柱状图。该图以绝对字节锚定吞吐量取舍，以便运营者一眼看出哪个候选最改变逐区块包络。

![跨候选集的逐签名字节预算](../figures/ch37-fig1.svg)

*图 37.1。按候选的签名字节预算。64 字节的 ECDSA 和 Schnorr 设定字节基线；3,309 字节的 ML-DSA-65 约大 50 倍；7,856 字节的 SLH-DSA-128s 约大 120 倍。在 Ethereum 的合约钱包模型上，吞吐量税对应基线上方的柱长。在 Bitcoin 上，暴露的后量子公钥会加在其上（下文代码块 1）。*

XMSS-MT 和 LMS 是有状态哈希方案。状态管理无法在第一层交易所假定的多设备钱包模式下存活。拥有手机钱包、桌面钱包和硬件钱包的运营者无法可靠地跨设备同步一次性密钥索引。重复使用索引会破解任一方案。第 15 章详细演算了状态负担。此处的结论一脉相承。有状态哈希方案不是通用逐花费钱包签名的良好默认选择。具有单签名者状态机的专门场景仍然可行。

## <a id="the-four-part-migration-playbook"></a>四部分迁移指南

迁移是一个四部分的决策与部署过程：候选选择、地址格式设计、部署形态（在 Bitcoin 与 Ethereum 之间分支），以及切换。

### <a id="choose-the-candidate"></a>选择候选

Strand 运营者按本章的规划说明从四元素候选集中挑选。ML-DSA-65 赢得逐区块吞吐量轴。SLH-DSA-128s 赢得保守假设轴：其安全性依赖于哈希函数，而非结构化格假设。复合赢得切换信心轴，代价是任何选择加入的地址都要永远携带两种签名。遗留的 classical-secp256k1 行留在表中，作为衡量迁移税的合约钱包基线。

代码块 1 的 Ethereum 锚点是 6000 万 gas，即 EIP-7935（Informational，为 Fusaka 周期而写）中执行层客户端的默认建议（Gold et al., 2025）。Fusaka 元 EIP 列出它，并将该分叉的主网激活定于 2025 年 12 月 3 日（Beiko et al., 2024）。EIP-7935 是咨询性的客户端配置指导，而非共识钉死的常数。验证者可以配置不同的目标。Pectra 升级（2025 年 5 月）包含了 EIP-7623（calldata 底价定价）、EIP-7691（blob 吞吐量目标）和 EIP-7702（EOA 账户代码规则）等。Pectra 本身并未改变区块 gas 限制（Beiko, 2024; Wahrstätter &amp; Buterin, 2024）。代码块 1 的 Bitcoin 和 Ethereum 逐区块计数都倾向于经典 secp256k1 基线。相对 ML-DSA-65，Bitcoin 差距为 12.7 倍，超过一个数量级。在代码块 1 的 calldata 模型下，Ethereum 差距为 3.4 倍，只有把该模型略去的在 EVM 字节码中验证 ML-DSA-65 的成本计入后，才达到一个数量级。

跨候选集的字节预算是第一个内联代码块。下述函数是 `l1_migration.byte_budget.evaluate` 的教学切片。

```python
# Block 1: pedagogical slice of l1_migration.byte_budget.evaluate (stdlib only).
BTC_BLOCK_WEIGHT_LIMIT = 4_000_000
BTC_TX_OVERHEAD_WU = 380
ETH_BLOCK_GAS_LIMIT = 60_000_000  # EIP-7935 / Fusaka, Dec 2025
ETH_TX_BASE_GAS = 21_000
ETH_GAS_PER_NONZERO_CALLDATA_BYTE = 16


# The 64-byte classical row is the deployed baseline on both chains, and
# the primitive differs by chain: BIP-340 Schnorr for a Taproot key-path
# spend on the Bitcoin side, ECDSA for the Ethereum contract wallet.
# Both are 64 bytes. On the Bitcoin side the tweaked public key lives in
# the output script, so the witness reveals only the signature; pk_bytes
# below is the 33-byte Ethereum compressed key, and BIP-340's own key is
# 32-byte x-only and never enters the Bitcoin figure.
# The PQ candidates are modeled as P2WPKH-style commit-then-reveal,
# so the spend witness reveals both the public key and the signature.
CANDIDATES = {
    "classical-secp256k1":     {"sig_bytes": 64,        "pk_bytes":   33, "reveal_pk": False},
    "ML-DSA-65":           {"sig_bytes": 3309,      "pk_bytes": 1952, "reveal_pk": True},
    "SLH-DSA-128s":        {"sig_bytes": 7856,      "pk_bytes":   32, "reveal_pk": True},
    "Ed25519+ML-DSA-65":   {"sig_bytes": 64+3309,   "pk_bytes": 32+1952, "reveal_pk": True},
}




def evaluate(primitive):
    assert primitive in CANDIDATES, f"unknown primitive: {primitive!r}"
    sig = CANDIDATES[primitive]["sig_bytes"]
    pk = CANDIDATES[primitive]["pk_bytes"]
    witness = sig + (pk if CANDIDATES[primitive]["reveal_pk"] else 0)
    btc_tx = BTC_BLOCK_WEIGHT_LIMIT // (BTC_TX_OVERHEAD_WU + witness)
    # Ethereum side assumes the wallet contract stores the public key
    # in state (paid at deployment), so only the signature rides in
    # calldata per user operation.
    eth_per_tx_gas = ETH_TX_BASE_GAS + sig * ETH_GAS_PER_NONZERO_CALLDATA_BYTE
    eth_tx = ETH_BLOCK_GAS_LIMIT // eth_per_tx_gas
    return sig, pk, btc_tx, eth_tx




for primitive in CANDIDATES:
    sig, pk, btc, eth = evaluate(primitive)
    print(f"{primitive:<20} sig={sig:>5} pk={pk:>5} btc_tx={btc:>5} eth_tx={eth:>4}")
# ==> classical-secp256k1  sig=   64 pk=   33 btc_tx= 9009 eth_tx=2724
# ==> ML-DSA-65            sig= 3309 pk= 1952 btc_tx=  709 eth_tx= 811
# ==> SLH-DSA-128s         sig= 7856 pk=   32 btc_tx=  483 eth_tx= 409
# ==> Ed25519+ML-DSA-65    sig= 3373 pk= 1984 btc_tx=  697 eth_tx= 800
```

本章打印的每一个 Python 代码块，同时也是配套仓库 `chapter-code/ch37/` 目录下的一个独立文件，每个代码块一个文件。[附录 C](../appendices/appendix-c-environment-setup) 涵盖了克隆方式和它们运行的环境。

Bitcoin 列报告 ML-DSA-65 相对 Taproot 之后基线的吞吐量下降 12.7 倍：花费见证同时携带 1952 字节公钥和 3309 字节签名，因此每笔交易权重为 5641，对照 400 万 WU 预算。Ethereum 在同一比较下按上述边际 calldata 模型报告下降 3.4 倍。差异是结构性的。Bitcoin 的 380 权重开销相对 PQ 花费的见证很小，因此公钥暴露主导逐区块包络。Ethereum 的 21000 gas 基础成本使 ECDSA 签名的 calldata 成本（1024 gas）相形见绌。本章的 Ethereum 模型假定公钥存放在智能合约钱包的状态中，而非逐交易 calldata 中，因此增加签名字节的扩展更接近线性。复合行在 Bitcoin 上落后 ML-DSA-65 行 1.7 个百分点，在 Ethereum 上落后 1.4 个百分点。Ed25519 组件贡献 64 字节和 1024 gas，被较大的 PQ 组件主导。

上文 Ethereum 数字是以执行 gas 为主的边际模型。它们计入 legacy 16 gas/非零字节的 calldata 成本，该成本适用于 EIP-7623 max() 的标准路径分支。Pectra 之后，EIP-7623 向交易收取 `21000` 加上两个分支中较大者（Wahrstätter &amp; Buterin, 2024）。标准分支收取 `STANDARD_TOKEN_COST * tokens` 加上 `execution_gas_used`；底价分支收取 `TOTAL_COST_FLOOR_PER_TOKEN * tokens` 且别无其他。`STANDARD_TOKEN_COST` 为 4，`TOTAL_COST_FLOOR_PER_TOKEN` 为 10，而 `tokens` 将每个零 calldata 字节计一次、每个非零字节计四次。`execution_gas_used` 项是选择分支的依据，因此相对于其载荷运行很少 EVM 代码的交易会落入底价分支。

对于底价分支赢得 max 的以 calldata 为主的交易，全非零签名载荷实际上每个非零字节花费 40 gas，而非标准分支收取的 16。验证器相对于签名大小执行的 EVM 操作很少的 ERC-4337 UserOperation 落入底价机制；PQ 验证器在 EVM 字节码中消耗超过一百万 gas 的 UserOperation 落入以执行 gas 为主的边际机制。本章代码包暴露这两种敏感性。数据底价数字如下：

| 候选 | 签名字节 | 边际（16 gas/字节） | EIP-7623 底价（40 gas/字节） |
| --- | --- | --- | --- |
| classical-secp256k1（合约钱包，签名位于 calldata） | 64 | 2,724 tx/块 | 2,546 tx/块 |
| ML-DSA-65 | 3,309 | 811 tx/块 | 391 tx/块 |
| SLH-DSA-128s | 7,856 | 409 tx/块 | 178 tx/块 |
| Ed25519+ML-DSA-65 | 3,373 | 800 tx/块 | 384 tx/块 |

两个模型都不包含在 EVM 字节码中验证 ML-DSA 或 SLH-DSA 的成本。普通 EOA 转账将其 secp256k1 签名携带在交易包络中，而非 calldata 中，只支付 21000 gas 的基础成本，每 6000 万 gas 区块给出 2,857 笔交易。上文的 ECDSA 行是合约钱包数字，多付 5 到 12 个百分点的 gas，因此其吞吐量相应地低于 2,857。PQ 行没有 EOA 对应物，因为没有 PQ 签名位于包络中。一个从验证器合约内部调用 `ECRECOVER` 的 ERC-4337 智能合约钱包，在基础成本之上还支付预编译固定的 3000 gas 成本。

在链尖 2026，ML-DSA-65 和 SLH-DSA-128s 没有预编译。验证在 EVM 字节码中运行，ML-DSA 每次调用超过一百万 gas。ZKNOX 2026 年 9 月 16 日的 README 报告，在一个实验性、未经审计的分支上，一次 ML-DSA-65 验证为 154 万 gas。对于 ML-DSA-44 的参数，它给出主分支 810 万 gas、实验分支 1,196,707 gas（ZKNOX, 2026）。该成本还必须通过 ERC-4337 的准入规则：遵循规范的 bundler 会丢弃 `verificationGasLimit` 不低于 `MAX_VERIFICATION_GAS`（500,000 gas）的 UserOperation（Buterin et al., 2021）。因此，成本超过一百万 gas 的验证器需要要么一个优化到该线以下的实现，要么一个放宽验证规则的替代内存池，其规程 ERC 未予规定。

因此，Ethereum 上实际的逐区块 PQ 吞吐量远低于此处报告的仅 calldata 上限：忽略验证给出的是一个成本下限，也就是吞吐量上限。仅 calldata 成本与实际 EVM 验证成本之间的这一差距，正是未来设立 ML-DSA 和 SLH-DSA 验证预编译的理由。

### <a id="design-the-address-format"></a>设计地址格式

BIP-360 引入 Pay-to-Merkle-Root（P2MR）作为与 Taproot 并列的 SegWit 版本 2 输出类型（Beast et al., 2024）。所提议的输出脚本是 `OP_2 OP_PUSHBYTES_32 <hash>`，承诺到脚本树的默克尔根，而非密钥路径公钥。P2MR 与 Taproot 相邻，但移除了总是暴露的密钥路径。花费见证暴露脚本以及针对已承诺根验证该花费所需的脚本叶数据。在链尖 2026，该 BIP 为 Draft v0.12.1。其变更日志记录了两次更名的提案，从 Pay-to-Quantum-Resistant-Hash（P2QRH）经 Pay-to-Tapscript-Hash（P2TSH）改为 P2MR：

| 版本 | 日期 | 变更 |
| --- | --- | --- |
| v0.8.0 | 2025-07-07 | P2TR 风格输出，移除密钥路径花费 |
| v0.10.0 | 2025-09-17 | 将 P2QRH 更名为 P2TSH |
| v0.11.0 | 2026-02-10 | 将 P2TSH 更名为 P2MR |
| v0.12.0 | 2026-06-18 | 深度为零的脚本树变为任何人都可花费（anyone-can-spend） |
| v0.12.1 | 2026-07-24 | Python 示例实现，测试向量修正 |

该 BIP 明确声明 P2MR 本身并不引入后量子签名方案。它将 ML-DSA 和 SLH-DSA 列为“使用前应经过审视”的抗量子方案示例，并将后量子签名留给一个单独的提案。

因此，本章的贯穿示例将 Bitcoin 路径视为两层。第一层是 P2MR，它通过以脚本树承诺替代 Taproot 调整密钥承诺，降低长期暴露的密钥路径风险。第二层是一个假设性的未来 PQ 签名软分叉。它将定义后量子验证操作码（或某种带叶版本标签的默克尔根语义），在此之下 ML-DSA 或 SLH-DSA 花费得以验证。上文代码块 1 中的字节预算算术将第二层的输出类型建模为 P2WPKH 风格的先承诺后暴露模式。输出脚本对后量子公钥做哈希承诺，见证在花费时同时暴露公钥和签名。这与 P2WPKH 相对 P2PK 的形态相同，也是本章为任何引入 ML-DSA 花费的未来 BIP 所假定的类比。确切的线格式是未来 BIP 作者的选择。专用操作码变体的先承诺后暴露只以几个见证开销字节改变预算。带叶版本标签的默克尔根变体在花费时还会暴露一个叶脚本和一个控制块。上文记录的草案将深度为 $m$ 的树的控制块固定为 $1 + 32m$ 字节，因此深度 1 时为 33 字节（Beast et al., 2024）。叶脚本自身的操作码和压入框架留给未来 BIP 确定，本章的模型将其设为几个字节。这将 ML-DSA-65 的吞吐量因子从 12.7 移到约 12.8。

下文图 37.2 并排比较三种 Bitcoin 输出形态：遗留 P2TR 密钥路径基线、BIP-360 P2MR 脚本根承诺（仅长期暴露缓解），以及本章假定的未来 PQ 签名输出类型（叠加在 P2MR 之上的 P2WPKH 风格先承诺后暴露）。该图阐明两层激活包络：P2MR 移除总是暴露的密钥路径，一个单独的未来软分叉将改变见证形态，在花费时携带后量子公钥和签名。

![P2TR、P2MR 与未来 PQ 签名输出形态比较](../figures/ch37-fig2.svg)

*图 37.2。三种 Bitcoin 输出形态并排比较。P2TR（已部署）将调整后的公钥放在 scriptPubKey 中，并在见证中暴露 64 字节 Schnorr 签名。BIP-360 P2MR（Draft v0.12.1）将 32 字节脚本树根放在 scriptPubKey 中，并从静止暴露面移除密钥路径公钥。一个未来的 PQ 签名软分叉——此处建模为 P2WPKH 风格先承诺后暴露——将把后量子公钥的 32 字节哈希放在 scriptPubKey 中。花费时的见证将同时暴露 1952 字节的 ML-DSA-65 公钥和 3309 字节的签名（共 5261 字节）。*

字节预算模型还假定未来 PQ 签名软分叉取消或绕过 Tapscript 的 520 字节最大栈元素大小。BIP-342 明确保留 Taproot 之前 Bitcoin Script 的限制：“每个栈元素最大 520 字节的现有限制仍然保留，无论在初始栈中还是在压入操作码中”（Wuille, Nick, &amp; Towns, 2020b）。1,952 字节的 ML-DSA-65 公钥和 3,309 字节的签名分别超出该限制约 3.8 倍和 6.4 倍；7,856 字节的 SLH-DSA-128s 签名超出 15 倍。BIP-342 保留 `OP_SUCCESSx` 操作码范围（OP\_SUCCESS80、OP\_SUCCESS98 以及若干其他操作码）作为软分叉升级钩子。在 BIP-342 规则下遇到这些操作码之一会验证成功，因此未来软分叉可以定义新的操作码语义，包括一个接纳更大栈元素的新 `OP_CHECKMLDSA`（或等效物）。本章的“P2WPKH 风格先承诺后暴露”模型假定这一未来软分叉将新操作码与一条接受 ML-DSA / SLH-DSA 载荷的栈元素规则配对。

派生路径遵循 BIP-32。未来的 PQ 签名输出类型将承诺到逐花费的公钥哈希，而非逐地址的公钥。钱包应按策略将 PQ 签名输出视为一次性使用：一旦密钥在首次花费时暴露，公钥复用就会重新制造长期暴露的密钥恢复风险。那是一条钱包卫生规则，而非 BIP-360 的共识属性。第 38 章详细展开钱包侧的派生。输出脚本和见证形态正是未来 PQ 签名软分叉相对于 P2MR 基线会改变的内容。

已部署的 Ethereum 没有等效的协议变更，不过一条协议路径已被排上日程，下一小节将予以记录。ERC-4337 通过智能合约钱包的 `validateUserOp` 入口点接纳任何签名方案。EntryPoint 合约对每个用户操作调用钱包的验证器。钱包编写者交付一个 ML-DSA-65 验证器（或任何其他验证器）作为实现。地址派生完全存在于钱包合约的部署代码中，而非存在于链级地址方案中。

### <a id="deploy-the-soft-fork-or-the-account-abstraction"></a>部署软分叉或账户抽象

Bitcoin 的软分叉路径与 Taproot 并列激活 BIP-360。链在同一批区块中接纳遗留 ECDSA 输出和新的 P2MR 输出。节点运营者异步升级，软分叉在一个协调好的区块高度强制执行新的验证规则。该 BIP 本身对量子计算时间线不表态。在一次访谈中，共同作者 Heilman 猜测总共七年，将激活前的规范工作计算在内，尽管他自己的阶段加起来是八年：激活前三年，然后再过五年，直到 90% 完成更新（Fenton, 2026）。那是一个以所有人就路线图达成一致为条件的个人预测，附带“实际上没人知道”的告诫，并非 BIP-360 的参数。

Strand 贯穿示例有 X = 50、Y = 5、Z = 9。Heilman 的视野，按其总数七年、按其阶段八年，如果工作始于 2026 年，将在 Z = 9 之前结束。按第 36 章练习 4，突破窗口仍然是 46 年。那个视野是运营者一旦承诺该候选就要开始的工作。工作将在激活后持续半个十年，伴随钱包和交易所迁移用户余额。

Ethereum 的账户抽象路径是一个钱包部署问题。EntryPoint 合约自 2023 年起已部署，2023 年 4 月 24 日的 v0.6 版本记录了已部署合约的地址（eth-infinitism, 2023）。该 ERC 本身为 Final（Buterin et al., 2021）。ERCs 仓库的历史将其于 2026 年 6 月 2 日移入该状态（Weiss, 2026）。2026 年 10 月 19 日，v0.6 地址在 Ethereum 主网、Arbitrum One、OP Mainnet、Base 和 Polygon PoS 上持有相同的 23,689 字节合约代码。部署是各链生态的采纳，而非协议强制。

因此在已部署的 Ethereum 上，后量子迁移是钱包铺开，而非链升级。每个想要 ML-DSA-65 的智能合约钱包都在其 `validateUserOp` 实现中交付验证器，而且该验证器必须满足标准 bundler 的验证 gas 准入规则，即 `MAX_VERIFICATION_GAS` 为 500,000 gas（Buterin et al., 2021），或通过一个有自己规则的替代内存池运行。后量子验证的成本落在钱包运营者和用户身上，按交易以 gas 支付。

ML-DSA 验证的预编译将为每个钱包提供一个原生验证器，其 gas 价格由协议设定，但在链尖 2026 尚无此类预编译标准化。两个草案 EIP 提出了一个（Dubois &amp; Masson, 2025; Ferrin, 2026）。EIP-8051 创建于 2025 年 10 月，仅涵盖 ML-DSA-44，因此它不会服务上述 ML-DSA-65 钱包。EIP-8355 创建于 2026 年 7 月，涵盖全部三个参数集。Ethereum Hegotá 升级的元 EIP 于 2026 年 9 月 2 日将其列为 Proposed for Inclusion，并于 2026 年 10 月 8 日将其改为 Declined for Inclusion，截至 2026 年 10 月 19 日它处于该状态（Beiko et al., 2025）。在其中一个被采纳之前，成本存在于钱包的 EVM 字节码中。

一条协议路径与钱包铺开并排排上日程。Hegotá 的元 EIP 自 2026 年 8 月 27 日起将 EIP-8141（Frame Transaction）列为 Scheduled for Inclusion，而截至 2026 年 10 月 19 日，Hegotá 没有主网激活日期（Beiko et al., 2025）。EIP-8141 的动机提到一条“原生下匝道”，从当下用于认证交易的椭圆曲线密码学通向抗量子的安全系统（Buterin et al., 2026）。它让协议验证的仅有的签名方案是 secp256k1 和 P-256，因此帧交易中的后量子签名仍由账户提供的 EVM 代码验证，并花费该代码的 gas。

因此部署形态在失败模式上有所不同。一个在没有足够运营者侧迁移坡度的情况下激活的 Bitcoin PQ 签名软分叉，会让网络留下一个鲜有用户能够花费的原语变更。无论落地的交易多么少，吞吐量税都由每个全节点支付。一个迁移坡度很小的 Ethereum 账户抽象铺开，会让链上大多数交易仍用 ECDSA-secp256k1 签名。吞吐量税只由选择加入的钱包支付。

### <a id="cutover-with-a-composite-signature"></a>用复合签名完成切换

复合签名是切换窗口的候选。每笔交易在正确规定的 AND 组合下，为同一消息同时携带一个 Ed25519 签名和一个 ML-DSA-65 签名。所需的工程条件是：组件签名的无歧义编码、两个组件哈希输入之间的域分离、每个组件的独立密钥生成，以及要求两个签名都针对其共享消息验证通过的验证器语义。在这些条件下，对复合的伪造会产生对每个组件的伪造，或在预哈希 PH 中产生碰撞（第 27 章），因此其界是较强组件的界加上 PH 的碰撞优势（Ounsworth et al., 2026, sec. 9.2.1）。在切换期间，运行 Ed25519+ML-DSA-65 的运营者即使日后针对 MLWE / MSIS 出现密码分析破解或证明缺陷，仍保留针对非量子对手的经典保证。

复合相对单独的 ML-DSA-65 携带 64 字节开销。验证工作在一次 ML-DSA-65 验证之上增加一次 Ed25519 验证。在实测的 x86-64 上，一次 Ed25519 验证和一次 Dilithium3 验证（第 3 轮名称，因为 SUPERCOP 没有发布 FIPS 204 ML-DSA-65 行）成本大致相同，因此复合大致将验证工作翻倍（Bernstein &amp; Lange, 2026）。ML-DSA-65 验证又远低于 SLH-DSA-128s 验证，后者要为哈希树遍历和 WOTS+ / FORS 链求值付出代价。附录 D 练习 2 在给定的示例计时下演算字节与验证时间算术。具体计时取决于 CPU、实现、参数集和常数时间加固。

遗留 ECDSA 花费的弃用时间表与 Strand 贯穿示例的切换平行。随着后量子地址累积余额，Strand 的链治理为新 ECDSA 输出安排落日。现有 ECDSA 输出在清空之前仍可花费。在落日区块之后，链不接受新的 ECDSA 输出。落日是运营者能够回滚的最后一点：此后，该链的首波迁移即告承诺。这一落日是 Strand 特有的治理政策。BIP-360 P2MR 本身并不施加这样的落日；它只提出一种新的输出形式。Bitcoin 最终的迁移路径将需要它自己单独的落日提案。

吞吐量排序函数是第二个内联代码块。下述函数是 `l1_migration.throughput_compare.rank` 的教学切片。

```python
# Block 2: pedagogical slice of l1_migration.throughput_compare.rank (stdlib only).
BTC_BLOCK_WEIGHT_LIMIT = 4_000_000
BTC_TX_OVERHEAD_WU = 380
ETH_BLOCK_GAS_LIMIT = 60_000_000
ETH_TX_BASE_GAS = 21_000
ETH_GAS_PER_NONZERO_CALLDATA_BYTE = 16


# The classical row is BIP-340 Schnorr on the Bitcoin side (Taproot
# key path, no key in the witness) and ECDSA on the Ethereum side.
CANDIDATES = {
    "classical-secp256k1":    {"sig": 64,       "pk":   33, "reveal_pk": False},
    "ML-DSA-65":          {"sig": 3309,     "pk": 1952, "reveal_pk": True},
    "SLH-DSA-128s":       {"sig": 7856,     "pk":   32, "reveal_pk": True},
    "Ed25519+ML-DSA-65":  {"sig": 64+3309,  "pk": 32+1952, "reveal_pk": True},
}




def btc_tx_per_block(primitive):
    c = CANDIDATES[primitive]
    witness = c["sig"] + (c["pk"] if c["reveal_pk"] else 0)
    return BTC_BLOCK_WEIGHT_LIMIT // (BTC_TX_OVERHEAD_WU + witness)




def eth_tx_per_block(primitive):
    # Calldata-only lower bound; pk is assumed in wallet contract state.
    per_tx = ETH_TX_BASE_GAS + CANDIDATES[primitive]["sig"] * ETH_GAS_PER_NONZERO_CALLDATA_BYTE
    return ETH_BLOCK_GAS_LIMIT // per_tx




def rank(budget):
    assert budget in ("btc", "eth"), f"unknown budget: {budget!r}"
    fn = btc_tx_per_block if budget == "btc" else eth_tx_per_block
    scored = [(p, fn(p)) for p in CANDIDATES]
    return sorted(scored, key=lambda pair: (-pair[1], pair[0]))




for budget in ("btc", "eth"):
    print(f"-- {budget} --")
    for primitive, count in rank(budget):
        print(f"{primitive:<20} {count:>6}")
# ==> -- btc --
# ==> classical-secp256k1    9009
# ==> ML-DSA-65               709
# ==> Ed25519+ML-DSA-65       697
# ==> SLH-DSA-128s            483
# ==> -- eth --
# ==> classical-secp256k1    2724
# ==> ML-DSA-65               811
# ==> Ed25519+ML-DSA-65       800
# ==> SLH-DSA-128s            409
```

两种预算下的排序相同。经典 secp256k1 基线在逐区块吞吐量上占主导，在 Bitcoin 侧是 BIP-340 Schnorr 密钥路径花费，在 Ethereum 侧是 ECDSA 合约钱包。ML-DSA-65 在后量子候选中领先，在 Bitcoin 上领先 1.5 倍，在 Ethereum 上领先 2 倍。复合在 Bitcoin 上落后单独的 ML-DSA-65 1.7 个百分点，在 Ethereum 上落后 1.4 个百分点，由 Ed25519 组件的 64 字节签名和 32 字节公钥贡献驱动。SLH-DSA-128s 在两者上都处于垫底。因此，运营者的决定性取舍不是吞吐量排名（两种预算下的排名相同），而是保守假设的偏好。对于任何将纯哈希安全论证看得比逐区块成本更重的运营者，这种偏好都会把 SLH-DSA-128s 在表中上移。

## <a id="cryptanalysis-three-transaction-surface-attacks"></a>密码分析：三类交易攻击面攻击

交易攻击面继承了公共账本环境下特有的三类攻击，超出了第 04 章和第 36 章所涵盖的通用 Shor 破解。

第一类是**内存池抢跑**。一笔广播到内存池的交易在广播事件与打包事件之间敞开着，Bitcoin 上通常为几分钟，Ethereum 上为一到几个 12 秒时隙。Bitcoin 的平均区块间隔为十分钟，而费率低于清算费率的交易要等待一个以上区块。一个运行 Shor 的快时钟 CRQC 若能在该窗口内读取公钥，就会在合法交易被打包之前恢复私标量，然后签署一笔将价值重定向给攻击者的替换交易。

因输出类型而异的是公钥首次变得可读的时刻，而非内存池等待的长度。

| 输出类型 | 公钥可从何处读取 | 暴露区间 |
| --- | --- | --- |
| Ethereum 交易 | 发送方地址恢复，在传输途中 | 广播到打包 |
| Bitcoin P2PKH、P2WPKH | 见证或 scriptSig，在花费时 | 广播到打包 |
| Bitcoin P2TR 密钥路径 | scriptPubKey，自注资起 | 注资到花费 |
| BIP-360 P2MR | 暴露的脚本叶，在花费时 | 广播到打包 |
| 未来 PQ 输出（建模） | 见证，在花费时 | 广播到打包 |

Ethereum 交易不携带显式公钥字段。secp256k1 公钥可在执行客户端的发送方地址恢复期间从签名和消息哈希中恢复，因此一笔传输途中的交易交给攻击者的材料，与一笔 Bitcoin P2WPKH 花费直接披露的材料相同。Taproot 密钥路径花费是极限情形：调整后的公钥从 UTXO 获得注资的那一刻起就在 scriptPubKey 中，因此威胁视野是整个 UTXO 的生命周期，而非内存池等待。

BIP-360 P2MR 通过承诺到脚本树根而非暴露的 Taproot 密钥来移除那种长期暴露，而未来的 P2WPKH 风格后量子输出类型表现如同 P2WPKH：在输出时做哈希承诺，在花费时暴露。两种形态都不能关闭花费时窗口，因为花费期间暴露的任何签名在交易等待时都可读。因此，完全缓解需要后量子签名本身，而非输出形态。

在 Babbush 等人所分析的快时钟 CRQC 假设下（Babbush et al., 2026），在花费时竞速窗口内恢复 secp256k1 密钥，在区块时间尺度或更低尺度上变得可信。这是一种情景分析，而非实际作战能力。缓解措施是原语替换：ML-DSA-65、SLH-DSA-128s 或复合将 ECDLP 目标从内存池暴露路径中移除。Aggarwal 等人用更早的资源估计分析了 Bitcoin 上的同一抢跑攻击，并判定其为他们所列签名攻击中最严重的一种（Aggarwal et al., 2018, sec. 3.2）。

第二类是**历史伪造**。曾记录在公共账本上的每一个签名都永远可观察。2035 年到达的 CRQC 可以攻击 2035 年之前记录的任一签名，只要其公钥仍然活跃或控制资金。缓解措施是在 $Z$ 之前轮换密钥：在 $Z$ 日持有价值的地址必须在 $Z$ 之前轮换到后量子原语，而已轮换并清空的地址无论签名的存档状态如何都不面临风险。Strand 贯穿示例为交易攻击面设定 X 等于 50（价值生命周期上限），主导迁移窗口。第 36 章练习 4 将该攻击面列为紧迫性遥遥领先的第一名。第 38 章详细涵盖钱包侧的轮换指南。

第三类是**复合签名交互**。对复合的伪造会产生对每个组件的伪造，或在预哈希 PH 中产生碰撞，因此其界是较强组件的界加上 PH 的碰撞优势（第 27 章）（Ounsworth et al., 2026, sec. 9.2.1）。实际的密码分析关注点不是该界，而是切换期间的失败模式。一个要求两个组件都验证的复合验证器，若 Ed25519 验证或 ML-DSA-65 验证失败，就会拒绝一笔交易。在单一全节点实现上格验证器的一个缺陷会产生链分裂：接受该交易的节点继续挖矿，拒绝它的节点不继续，链便分叉。缓解措施是分阶段铺开：先在测试网上部署复合验证器，要求多实现就验证规则达成一致后再激活主网，并在激活本身中携带一条全网回退规则，说明是否以及在什么信号下接受回退到仅经典。一个自行回退的节点会像那个缺陷一样分裂链，而回退期间以仅经典方式接受的每笔交易都已放弃了后量子那条腿。

## <a id="tradeoffs"></a>取舍

四个候选在四条轴上取舍。本章代码包的 `byte_budget.evaluate` 填充逐交易列。该行的其余部分属运营层面而非计算所得。

| 候选 | 逐签名字节 | 逐验证成本类别 | 逐公钥字节 | 部署形态 |
| --- | --- | --- | --- | --- |
| classical-secp256k1 | 64 | EC 标量乘（原生代码中快） | 33 | 已部署基线 |
| ML-DSA-65 | 3,309 | 格 NTT（原生代码中快） | 1,952 | P2MR 之上的未来 PQ 签名软分叉，或账户抽象合约 |
| SLH-DSA-128s | 7,856 | 哈希树遍历（相对格慢） | 32 | P2MR 之上的未来 PQ 签名软分叉，或账户抽象合约 |
| Ed25519+ML-DSA-65 | 3,373 | 各组件之和 | 1,984 | 复合切换 |

保守假设偏好把 SLH-DSA-128s 在表中上移。SLH-DSA 的安全论证依赖于底层 PRF 的伪随机性，以及底层哈希函数（SHA-2 或 SHAKE）的原像抗性及相关性质，其假设集在第 18 章中命名。它不依赖于 ML-DSA 从 MLWE 和 MSIS 继承的结构化格假设。一个权衡格问题遭受结构攻击前景的运营者，将以接受相对 ML-DSA-65 的 1.5 倍 Bitcoin 吞吐量惩罚（Ethereum 上 2 倍）来换取纯哈希安全论证。成本是每签名 7,856 字节对 3,309 字节，以及在优化的原生实现中因哈希树遍历和 WOTS+ / FORS 链求值而显著慢于 ML-DSA-65 验证的验证成本。

吞吐量偏好把 ML-DSA-65 推到首位。ML-DSA 在任一预算上相对 SLH-DSA 赢得 1.5 到 2 倍的逐区块吞吐量，且格验证在绝对意义上很快。成本是结构化格安全论证和 61 倍大的公钥（1,952 字节对 SLH-DSA-128s 的 32 字节），这在钱包派生层面（第 38 章）有影响，在 Bitcoin 上也在逐区块吞吐量层面有影响，因为先承诺后暴露见证携带公钥：本章 ML-DSA-65 的 5,641 WU 是 380 + 3,309 + 1,952。只有在密钥已经存储的 Ethereum 智能账户模型上，公钥在边际上才是免费的。

复合偏好仅在切换窗口期间适用。Ed25519+ML-DSA-65 相对单独的 ML-DSA-65 多携带 64 字节（2% 开销），以及大致多一次验证的工作量（在一次 ML-DSA-65 验证之上加一次 Ed25519 验证）。对于希望同时拥有两种对冲、并愿意在切换期间支付边际字节和验证开销的运营者，复合是正确的切换候选。在 AND 规则下，ML-DSA-65 这条腿承载针对早期 CRQC 的保护，而早期 CRQC 会直接破解 Ed25519 那条腿；如果较年轻的格方案在经典签名仍然安全时被证明存在缺陷，Ed25519 那条腿则维持经典保证。

部署形态轴将 Bitcoin 与 Ethereum 分开。Bitcoin 的路径是两层的（P2MR 加一个未来的 PQ 签名软分叉），代价是运营者需要多年激活视野以及每层一次全网验证升级。Ethereum 的账户抽象路径代价是运营者的一次钱包部署和逐交易 gas，由选择加入的钱包支付。第 29 章涵盖了新签名算法标识符的 X.509 OID 先例，该先例适用于 Bitcoin 侧地址格式注册表层面。Ethereum 侧则是第 26 章模块化密码学架构的案例：验证器是钱包合约 `validateUserOp` 接口背后可替换的组件，而版本化的单元是已部署的合约，而非注册的标识符。

## <a id="exercises"></a>练习

1. **ML-DSA-65 下的 Bitcoin 区块权重**。Strand 的交易攻击面正通过叠加在 BIP-360 P2MR 之上的未来 P2WPKH 风格 PQ 签名软分叉迁移到 ML-DSA-65。使用本章的贯穿示例值：每笔交易 380 权重单位开销，花费时在见证中暴露 1952 字节 ML-DSA-65 公钥加 3309 字节签名。计算 400 万 WU 区块限制下的逐区块交易吞吐量。与约每块 9 千笔交易的 Taproot 密钥路径基线（其 64 字节见证签名是 BIP-340 Schnorr 而非 ECDSA）比较。以倍数报告吞吐量税。
2. **比较两种复合设计**。计算两种复合签名的字节开销和验证工作：Ed25519+ML-DSA-65（本章参考）和 Ed25519+SLH-DSA-128s（纯哈希替代）。对每一种，报告复合签名大小、相对单独较大组件的开销，以及复合大小与较大组件之比。使用本章代码包中的 FIPS 204 和 FIPS 205 大小。
3. **开放式：虚构 rollup 上的攻击面分类**。一条锚定于 Strand 的虚构第二层 rollup 用 BLS12-381 上的 BLS 作为其对每个状态更新批次的运营者密钥签名，并用 Ed25519 作为 rollup 内部的终端用户交易签名。运营者每年轮换其密钥并退役轮换出的密钥，而 rollup 无法轮换其用户的密钥。取运营者密钥签名的 $X$ 和 $Y$ 为 1 年和 2 年，终端用户签名为 50 年和 5 年，即第 36 章给 Strand 交易攻击面的值。对每一种应用第 36 章的攻击面分类法和 $Z$ 等于 9 下的 Mosca 不等式。说明在第 37 章候选集中哪个是首波、适用哪种迁移路径（软分叉或账户抽象），以及合理的切换复合是什么样。用一句话证明每个决定。
4. **Strand 的 BIP-360 激活参数**。Strand 按 NCSC 2035 规划情景（$Z = 9$）规划，交易攻击面迁移目标为 ML-DSA-65，走本章的两层 Bitcoin 路径（BIP-360 P2MR 加一个未来 PQ 签名软分叉）。草拟第二层的激活参数：激活区块高度、运营者侧迁移坡度时长，以及 Strand 特有的遗留 ECDSA 落日区块。针对 Heilman 约七年的规划估计和本章交易攻击面的 Mosca 窗口，论证激活窗口的合理性。
5. **开放式：映射到第 30 章四阶段计划**。将 Bitcoin 和 Ethereum 迁移路径映射到第 30 章四阶段计划（发现、首波、广泛铺开、迁移收尾）。对每个阶段，指出主导工作流所有者（运营者、钱包供应商、交易所、治理多签）。用一句话证明每个映射。

位于 `solutions/ch37-l1-signature-migration` 的本章代码包和位于 `tests/ch37` 的测试套件为练习复用的字节预算和吞吐量排序计算提供依据。练习 1、2 和 4 的解答见[附录 D 第 37 章](../appendix-d-solutions/ch37)；练习 3 和 5 是开放式的，采用编辑说明式处理，而非完整解答。

另有一条用于重建而非阅读的独立轨道：代码包 `exercises/ch37-l1-signature-migration` 将本章讲授的每个函数替换为桩。运行 `PQC_IMPL=exercises pytest tests/ch37`，将你的版本对照那个证明参考版本的测试套件评分。

## <a id="references"></a>参考文献

- <a id="bib-aggarwalbrennenleesanthatomamichel2018"></a>Aggarwal, D., Brennen, G. K., Lee, T., Santha, M., &amp; Tomamichel, M. (2018). Quantum Attacks on Bitcoin, and How to Protect Against Them. *Ledger*, *3*, 68–90. [https://doi.org/10.5195/ledger.2018.127](https://doi.org/10.5195/ledger.2018.127)
- <a id="bib-babbush2026"></a>Babbush, R., Zalcman, A., Gidney, C., Broughton, M., Khattar, T., Neven, H., Bergamaschi, T., Drake, J., &amp; Boneh, D. (2026). Securing Elliptic Curve Cryptocurrencies against Quantum Vulnerabilities: Resource Estimates and Mitigations. *PRX Quantum*, *7*(3), 031001. [https://doi.org/10.1103/j3xf-bw18](https://doi.org/10.1103/j3xf-bw18)
- <a id="bib-bip360"></a>Beast, H., Heilman, E., &amp; Foxen Duke, I. (2024). *BIP-360: Pay-to-Merkle-Root (P2MR)*. Bitcoin Improvement Proposal (Draft). [https://github.com/bitcoin/bips/blob/master/bip-0360.mediawiki](https://github.com/bitcoin/bips/blob/master/bip-0360.mediawiki)
- <a id="bib-eip7600"></a>Beiko, T. (2024). *EIP-7600: Hardfork Meta - Pectra*. Ethereum Improvement Proposal / Meta. [https://eips.ethereum.org/EIPS/eip-7600](https://eips.ethereum.org/EIPS/eip-7600)
- <a id="bib-eip7607"></a>Beiko, T., Stokes, A., &amp; Dietrichs, A. (2024). *EIP-7607: Hardfork Meta - Fusaka*. Ethereum Improvement Proposal (Meta). [https://eips.ethereum.org/EIPS/eip-7607](https://eips.ethereum.org/EIPS/eip-7607)
- <a id="bib-eip8081"></a>Beiko, T., Stokes, A., Dietrichs, A., Nixo, &amp; Jayanthi, P. (2025). *EIP-8081: Hardfork Meta - Hegotá*. Ethereum Improvement Proposal (Meta; Draft). [https://eips.ethereum.org/EIPS/eip-8081](https://eips.ethereum.org/EIPS/eip-8081)
- <a id="bib-supercop_amd64hertz_2026"></a>Bernstein, D. J., &amp; Lange, T. (2026). *eBACS: ECRYPT Benchmarking of Cryptographic Systems, SUPERCOP results for amd64-hertz (AMD Ryzen 7 7700, Zen 4)*. eBACS amd64-hertz results, sign, kem and dh pages; supercop-20260831, read 14 September 2026. [https://bench.cr.yp.to/results-sign/amd64-hertz.html](https://bench.cr.yp.to/results-sign/amd64-hertz.html)
- <a id="bib-eip8141"></a>Buterin, V., lightclient, Lange, F., Weiss, Y., Forshtat, A., Tirosh, D., Nacson, S., Chiang, D., Wahrstätter, T., &amp; Vlachakis, S. (2026). *EIP-8141: Frame Transaction*. Ethereum Improvement Proposal (Draft). [https://eips.ethereum.org/EIPS/eip-8141](https://eips.ethereum.org/EIPS/eip-8141)
- <a id="bib-erc4337"></a>Buterin, V., Weiss, Y., Tirosh, D., Nacson, S., Forshtat, A., Gazso, K., &amp; Hess, T. (2021). *ERC-4337: Account Abstraction Using Alt Mempool*. Ethereum Request for Comments / EIP. [https://eips.ethereum.org/EIPS/eip-4337](https://eips.ethereum.org/EIPS/eip-4337)
- <a id="bib-eip8051"></a>Dubois, R., &amp; Masson, S. (2025). *EIP-8051: Precompile for ML-DSA signature verification*. Ethereum Improvement Proposal (Standards Track, Core; Draft). [https://eips.ethereum.org/EIPS/eip-8051](https://eips.ethereum.org/EIPS/eip-8051)
- <a id="bib-erc4337entrypointv06"></a>eth-infinitism. (2023). *Account-Abstraction release v0.6.0*. GitHub release, 24 April 2023. [https://github.com/eth-infinitism/account-abstraction/releases/tag/v0.6.0](https://github.com/eth-infinitism/account-abstraction/releases/tag/v0.6.0)
- <a id="bib-heilmanquantumtimeline2026"></a>Fenton, A. (2026). *Bitcoin may take 7 years to upgrade to post-quantum: BIP-360 co-author*. Cointelegraph Magazine. [https://web.archive.org/web/20260221015210/https://cointelegraph.com/magazine/bitcoin-7-years-upgrade-post-quantum-bip-360-co-author/](https://web.archive.org/web/20260221015210/https://cointelegraph.com/magazine/bitcoin-7-years-upgrade-post-quantum-bip-360-co-author/) [(archived 2026-02-21)](https://web.archive.org/web/20260221015210/https://cointelegraph.com/magazine/bitcoin-7-years-upgrade-post-quantum-bip-360-co-author/)
- <a id="bib-eip8355"></a>Ferrin, D. (2026). *EIP-8355: Precompiles for ML-DSA Verification*. Ethereum Improvement Proposal (Standards Track, Core; Draft). [https://eips.ethereum.org/EIPS/eip-8355](https://eips.ethereum.org/EIPS/eip-8355)
- <a id="bib-eip7935"></a>Gold, S., Jayanthi, P., Wahrstätter, T., Beekhuizen, C., Dietrichs, A., Feist, D., Stokes, A., Rudolph, J., Rebuffo, G., Slivkoff, S., &amp; Chodoła, K. (2025). *EIP-7935: Set default gas limit to 60M*. Ethereum Improvement Proposal. [https://eips.ethereum.org/EIPS/eip-7935](https://eips.ethereum.org/EIPS/eip-7935)
- <a id="bib-rfc8032"></a>Josefsson, S., &amp; Liusvaara, I. (2017). *Edwards-Curve Digital Signature Algorithm (EdDSA)*. IETF RFC 8032. [https://doi.org/10.17487/RFC8032](https://doi.org/10.17487/RFC8032)
- <a id="bib-bip141"></a>Lombrozo, E., Lau, J., &amp; Wuille, P. (2015). *BIP-141: Segregated Witness (Consensus layer)*. Bitcoin Improvement Proposal. [https://github.com/bitcoin/bips/blob/master/bip-0141.mediawiki](https://github.com/bitcoin/bips/blob/master/bip-0141.mediawiki)
- <a id="bib-nist_fips204"></a>National Institute of Standards and Technology. (2024a). *FIPS 204: Module-Lattice-Based Digital Signature Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.204](https://doi.org/10.6028/NIST.FIPS.204)
- <a id="bib-nist_fips205"></a>National Institute of Standards and Technology. (2024b). *FIPS 205: Stateless Hash-Based Digital Signature Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.205](https://doi.org/10.6028/NIST.FIPS.205)
- <a id="bib-ounsworthpqcompositesigs"></a>Ounsworth, M., Gray, J., Pala, M., Klaussner, J., &amp; Fluhrer, S. (2026). *Composite Module-Lattice-Based Digital Signature Algorithm (ML-DSA) for use in X.509 Public Key Infrastructure*. IETF Internet-Draft, draft-ietf-lamps-pq-composite-sigs-19. [https://datatracker.ietf.org/doc/draft-ietf-lamps-pq-composite-sigs/](https://datatracker.ietf.org/doc/draft-ietf-lamps-pq-composite-sigs/)
- <a id="bib-shor1994"></a>Shor, P. W. (1994). Algorithms for quantum computation: discrete logarithms and factoring. *Proceedings of the 35th Annual Symposium on Foundations of Computer Science (FOCS)*, 124–134. [https://doi.org/10.1109/SFCS.1994.365700](https://doi.org/10.1109/SFCS.1994.365700)
- <a id="bib-eip7623"></a>Wahrstätter, T., &amp; Buterin, V. (2024). *EIP-7623: Increase calldata cost*. Ethereum Improvement Proposal (Standards Track, Core). [https://eips.ethereum.org/EIPS/eip-7623](https://eips.ethereum.org/EIPS/eip-7623)
- <a id="bib-erc4337finalcommit2026"></a>Weiss, Y. (2026). *Update ERC-4337: Move to Final*. ethereum/ERCs repository, commit c8d8c2107f63, 2 June 2026. [https://github.com/ethereum/ERCs/commit/c8d8c2107f63c996fe8b60af20081d4d911e1f9d](https://github.com/ethereum/ERCs/commit/c8d8c2107f63c996fe8b60af20081d4d911e1f9d)
- <a id="bib-bip340"></a>Wuille, P., Nick, J., &amp; Ruffing, T. (2020). *BIP-340: Schnorr Signatures for secp256k1*. Bitcoin Improvement Proposal. [https://github.com/bitcoin/bips/blob/master/bip-0340.mediawiki](https://github.com/bitcoin/bips/blob/master/bip-0340.mediawiki)
- <a id="bib-bip341"></a>Wuille, P., Nick, J., &amp; Towns, A. (2020a). *BIP-341: Taproot: SegWit version 1 spending rules*. Bitcoin Improvement Proposal. [https://github.com/bitcoin/bips/blob/master/bip-0341.mediawiki](https://github.com/bitcoin/bips/blob/master/bip-0341.mediawiki)
- <a id="bib-bip342"></a>Wuille, P., Nick, J., &amp; Towns, A. (2020b). *BIP-342: Validation of Taproot Scripts (Tapscript)*. Bitcoin Improvement Proposal. [https://github.com/bitcoin/bips/blob/master/bip-0342.mediawiki](https://github.com/bitcoin/bips/blob/master/bip-0342.mediawiki)
- <a id="bib-zknoxethdilithium2026"></a>ZKNOX. (2026). *ETHDILITHIUM: Implementation of MLDSA and its Variants for Ethereum*. GitHub repository ZKNoxHQ/ETHDILITHIUM, README at commit f9f4fe1 of 16 September 2026. [https://github.com/ZKNoxHQ/ETHDILITHIUM](https://github.com/ZKNoxHQ/ETHDILITHIUM)

---

**← 上一页：** [第 36 章：区块链的量子威胁模型](ch36-blockchain-threat-model) ｜ **下一页：** [第 38 章：钱包、地址与密钥轮换](ch38-wallets-addresses-key-rotation) →

[返回 Part 索引](index) ｜ [返回总目录](../index)

*最后更新：Oct 21, 2026*
