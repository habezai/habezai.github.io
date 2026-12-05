---
title: Chapter-36-Blockchain-Threat-Model
parent: Part-7-Post-Quantum-Blockchain
---

# <a id="_top"></a>第 36 章：区块链的量子威胁模型

[首页](../index) › [第七部分：后量子区块链](index) › 第 36 章：区块链的量子威胁模型

## 本页目录

- [2026 年链尖上的 Strand](#strand-at-chain-tip-in-2026)
- [公开账本上的 Mosca 不等式](#moscas-inequality-on-a-public-ledger)
- [五个攻击面](#the-five-surfaces)
  - [交易签名](#transaction-signatures)
  - [共识签名](#consensus-signatures)
  - [钱包与密钥轮换签名](#wallet-and-key-rotation-signatures)
  - [链上验证器](#on-chain-verifier)
  - [治理签名](#governance-signatures)
- [密码分析：四类攻击](#cryptanalysis-four-attack-categories)
- [取舍](#tradeoffs)
- [练习](#exercises)
- [参考文献](#references)

2026 年链尖上的区块链是一摞密码学攻击面，而非单一的密码学对象。每一笔花费、每一次区块提议、每一次地址派生、每一次链上证明、每一次治理投票，都落在不同的攻击面上，具有不同的原语、不同的生命周期，以及与所记录账本的不同关系。只说一条链“使用 ECDSA”或“使用 BLS”并不能锁定其暴露情况。每个攻击面继承不同的 X（数据生命周期）、不同的 Y（迁移时间），以及相同的 Z（第 01 章中建模的未知 CRQC 到达时间）。第七部分依次考察这些攻击面，以及运营者针对每个攻击面的迁移指南。本章确立威胁模型和攻击面分类法，第七部分其余各章贯穿使用。

在第七部分中，“chain-tip 2026”（也写作“chain-tip in 2026”）指截至 2026 年 10 月 19 日各链及其提案所处的状态。给出不同日期的句子自有其日期。

有两种威胁专门作用于公开账本。第一种是静止公钥暴露。任何记录在链上、可从交易中恢复、跨协议复用、在脚本中暴露或以其他方式与活跃资产关联的公开验证密钥，都会成为日后 Shor 算法的攻击目标。目标并非签名本身，而是公开验证密钥；不同的地址格式在何时暴露该密钥上各有差异。

| 输出或账户类型 | 验证密钥何时变得可见 |
| --- | --- |
| P2PKH、P2WPKH | 首次花费时。在此之前，密钥隐藏在 HASH160（SHA-256 的 RIPEMD-160）之后，因此花费过一次的地址已将其暴露，而从未花费的地址则未暴露。 |
| P2TR（Taproot） | 输出创建时。BIP-341 将 32 字节的 Taproot 输出密钥放入 scriptPubKey，并指向 BIP-340 的 x-only 公钥与 Schnorr 验证规则（Wuille, Nick, &amp; Ruffing, 2020; Wuille, Nick, &amp; Towns, 2020）。 |
| Ethereum 外部拥有账户 | 首次交易时。协议在每次花费时从签名摘要和签名中恢复 secp256k1 公钥。 |

第二种威胁是花费时的竞速。一笔交易在仍停留在内存池中时首次暴露公钥，这为一个运行 Shor 算法的快时钟 CRQC 提供了从广播到打包该交易的区块之间的竞速窗口。在该窗口内，CRQC 及时恢复私标量，从而抢先于合法花费（Aggarwal et al., 2018, sec. 3.2; Babbush et al., 2026）。第一种威胁是同一套针对离散对数假设的 Shor 破解，即第 04 章所涵盖的内容，作用于静态目标；第二种则将其作用于一场实时竞速。

Bitcoin 和 Ethereum 都承载这一威胁。Bitcoin 的交易层在传统花费和 SegWit 版本 0 花费中对 secp256k1 上的 ECDSA 进行校验，在 Taproot 花费中对同一曲线上的 BIP-340 Schnorr 进行校验（Wuille, Nick, &amp; Ruffing, 2020; Wuille, Nick, &amp; Towns, 2020）。Ethereum 外部拥有账户用 secp256k1 上的 ECDSA 授权协议交易。智能合约钱包和账户抽象路径（Ethereum Request for Comments, ERC-4337）可以引入自定义验证逻辑，但在链尖 2026 占主导的基础账户模型仍是 secp256k1 ECDSA。合并后的 Ethereum 共识层用 BLS12-381 上的 BLS 对证明（attestation）签名。这两个名称缩写的是不同的作者列表：BLS 是 Boneh-Lynn-Shacham 签名方案，BLS12-381 是 Barreto-Lynn-Scott 族中的一条曲线。上述每一个原语都对 Shor 算法脆弱。迁移并非假设，而是第七部分所展开的工作。

## <a id="strand-at-chain-tip-in-2026"></a>2026 年链尖上的 Strand

贯穿全篇的示例是一条名为 Strand 的虚构第一层区块链。此名虚构，是为了让攻击面分类法保持清晰，同时又不把每个细节都钉死在某一个已部署的协议上。除此之外 Strand 并无特别之处：一条自 2024 年起部署的公开、无需许可的权益证明链，拥有第二层 rollup 生态。这条链贯穿第七部分其余各章。第 37 章迁移交易签名，第 38 章迁移钱包派生。第 39 章、第 40 章和第 41 章依次涵盖共识签名、链上验证器和治理阈值签名。

Strand 承载五个密码学攻击面，与下文分类法中的类别一一对应。其中四个是签名；第五个是证明验证与哈希参数攻击面，本章其余部分将其保留为一种独特的攻击面类型。

| 攻击面 | Strand 部署 | 链尖 2026 的原语 |
| --- | --- | --- |
| 交易 | 每笔第一层交易的逐次花费授权 | secp256k1 上的 ECDSA |
| 共识 | 逐时隙的委员会证明，每位验证者每个 epoch 一次 | BLS12-381 上的 BLS |
| 钱包 | BIP-32 分层确定性（HD）派生，叶节点处使用 ECDSA | secp256k1 上的 ECDSA |
| 链上验证器 | 一条锚定于 Strand 的第二层 rollup 所用的基于 FRI 的 STARK 验证器合约 | FRI 承诺内部的 SHA-256 |
| 治理 | 协议参数更新上的 5-of-9 Schnorr 阈值签名，位于账本上单一联合生成的密钥之下，而 5-of-9 多签则会登记九把独立密钥 | secp256k1 上的 Schnorr |

三个规划情景为讨论提供依据，其中两个是政策日期，一个是假设。

| 规划情景 | 日期 | $Z$（距 2026 年的年数） |
| --- | --- | --- |
| NCSC 2025 迁移时间线：完成后量子迁移，未指定 CRQC 到达日期（UK National Cyber Security Centre, 2025） | 2035 | 9 |
| NSM-10 NSS 抗量子目标：国家安全系统（National Security Systems）的政策目标（US National Security Agency, 2026） | 2035 | 9 |
| 假设的中期到达情景，第七部分用于迁移尾巴较长的攻击面 | 2040 | 14 |

这两个政策日期都不是概率分布。二者都是完成工作的截止日期，而非对 CRQC 何时到达的预测。

这个动机示例在每种 Z 下逐一走过 Strand 每个攻击面的 Mosca 计算。三个情景归约为两个不同的 $Z$ 值，下图将这两者叠加，并标出每个 Strand 攻击面的 X 加 Y 线。在 Z 等于 9 时，五个攻击面中有两个突破不等式（交易、钱包）；在那种情景下，其余三个落在迁移窗口之内。在 Z 等于 14 时，只有交易攻击面仍然突破。本章将 Z 等于 9 和 Z 等于 14 用作规划压力测试值，而非概率预测。

![Strand 贯穿示例的 Mosca 不等式：X 加 Y 对 Z](../figures/ch36-fig1.svg)

*图 36.1。在每种情景下哪些 Strand 攻击面突破 Mosca 不等式。红色柱在两个 Z 值下都突破；琥珀色柱仅在 Z 等于 9 时突破；绿色柱在两个 Z 值下都落在迁移窗口之内。坐标轴以单一比例绘制（每年 8.67 像素），因此柱宽可直接对照 Z 标记读取。交易攻击面位于价值生命周期上限处（Strand 夹具中为 50 年，代表从不轮换的密钥），因此无论 Y 为何，X 都主导其柱长。*

## <a id="moscas-inequality-on-a-public-ledger"></a>公开账本上的 Mosca 不等式

威胁模型从第 01 章一脉相承。对手是第 01 章所定义的量子对手：一台大型、容错、可编程的量子计算机，拥有足够多的逻辑量子比特，可对 256 位椭圆曲线离散对数运行 Shor，同时配备国家级经典资源用于收集和留存。该对手自创世区块以来一直在记录每个区块，并将继续记录。知识模型保持不变：公开算法、公开账本、无限等待时间。

重述 Mosca 不等式（Mosca, 2018），它给出迁移的紧迫性。设 $X$ 为数据生命周期（年），$Y$ 为迁移时间（年），$Z$ 为 CRQC 到达前的年数。当

$$
X + Y > Z.
$$

时，资产处于暴露状态。暴露窗口（年）为 $\max(X + Y - Z, 0)$。第七部分也将这个量称为 Mosca 窗口和突破窗口。

对于通用企业资产（第 01 章已涵盖），$X$ 受数据保留策略和部署组织的弃用节奏约束。对于公开账本上的区块链交易签名，密钥可被观察多久只受攻击者能存档多久的约束，而不受每个节点保留多久的约束。普通 Bitcoin 节点可能会裁剪，而 Ethereum 一直在向 EIP-4444 等提案所设想的历史过期方向推进。无论如何，区块浏览器、存档服务、索引器、研究者和对手都能无限期保留公钥暴露。一旦某个公开验证密钥出现在公开账本上，暴露层的 $X$ 就只受攻击者选择等待多久的约束。

因此，Mosca 不等式的区块链特化将 $X$ 解读为两层。*暴露生命周期*是公钥对攻击者保持可观察的时长，一旦上链，实际上就是无限的。*价值生命周期*是那把密钥仍控制资产、权限或共识权重的时长。在 $X$ 进入 $X + Y > Z$ 之处，它是价值生命周期：对账本上的每一把密钥而言，暴露生命周期都是无限的，因此它使攻击成为可能，却无法将不同攻击面区分开来。$Y$ 仍是全网迁移协调时间（受硬分叉节奏和验证者集轮换限制），而 $Z$ 就是支撑第一部分的同一个 Z。

签名博弈同样一脉相承。第 06 章定义的 EUF-CMA 给予对手对签名预言机的自适应查询访问权，并要求对任意未签名消息给出伪造。公开账本的特化比通用情形更为尖锐：公开账本就是签名预言机的转录，对手对每个公开验证密钥下曾记录过的每一个签名都具有读取权限。链本身就是转录。对手无需查询活的预言机。密钥恢复本身运行在*公开验证密钥*上，而非孤立地运行在签名上。一旦 Shor 从对手在链上观察到的公钥中恢复出私标量，该密钥下的每一条既往消息都可轻易伪造。在密钥轮换之前的每一条未来消息同样可被伪造。

在经典对手下，ECDLP 的困难性使私标量无法企及，EUF-CMA 博弈是可靠的。在量子对手下，Shor 在多项式时间内恢复私标量，EUF-CMA 伪造是构造性的。因此在公开账本上，Mosca 不等式有两个要紧的部分。实时伪造期是 $Y$ 部分：未迁移的签名者继续签名多久。已记录的伪造期是 $X$ 部分：链的历史对仍具有价值相关性的密钥回溯多远。

## <a id="the-five-surfaces"></a>五个攻击面

在链尖 2026，一条通用的区块链承载五个密码学攻击面。每个攻击面部署不同的原语，处于生命周期中的不同位置，并继承不同的 X。五个之中有四个是签名。第五个（链上验证器）是证明验证与哈希参数攻击面，因其继承相同的运营者迁移框架而被纳入分类法。

分类器是一次查表，而非一次推导。本章代码包中的 `classify_all` 遍历一组资产记录，读取 `primitive` 字段，并返回量子脆弱性类别。

```python
# Block 1: pedagogical slice of blockchain_threat.surface_taxonomy.classify_all (stdlib only).
PRIMITIVE_CLASSIFICATION = {
    "ECDSA-secp256k1":   "shor-vulnerable",
    "Schnorr-secp256k1": "shor-vulnerable",
    "BLS-BLS12-381":     "shor-vulnerable",
    "EdDSA-Ed25519":     "shor-vulnerable",
    "SHA-256":           "hash-quantum-degraded",
    "ML-DSA-65":         "post-quantum-standardized",
    "SLH-DSA-128s":      "post-quantum-standardized",
}


STRAND_ASSETS = [
    {"surface": "transaction",       "primitive": "ECDSA-secp256k1"},
    {"surface": "consensus",         "primitive": "BLS-BLS12-381"},
    {"surface": "wallet",            "primitive": "ECDSA-secp256k1"},
    {"surface": "on-chain-verifier", "primitive": "SHA-256"},
    {"surface": "governance",        "primitive": "Schnorr-secp256k1"},
]




def classify(asset):
    primitive = asset["primitive"]
    assert primitive in PRIMITIVE_CLASSIFICATION, f"unknown primitive: {primitive!r}"
    return PRIMITIVE_CLASSIFICATION[primitive]




for asset in STRAND_ASSETS:
    print(f"{asset['surface']:<18} {asset['primitive']:<19} {classify(asset)}")
# ==> transaction        ECDSA-secp256k1     shor-vulnerable
# ==> consensus          BLS-BLS12-381       shor-vulnerable
# ==> wallet             ECDSA-secp256k1     shor-vulnerable
# ==> on-chain-verifier  SHA-256             hash-quantum-degraded
# ==> governance         Schnorr-secp256k1   shor-vulnerable
```

本章打印的每一个 Python 代码块，同时也是配套仓库 `chapter-code/ch36/` 目录下的一个独立文件，每个代码块一个文件。[附录 C](../appendices/appendix-c-environment-setup) 涵盖了克隆方式和它们运行的环境。

五个 Strand 攻击面中有四个对 Shor 算法脆弱；第五个是哈希被量子削弱（Grover 降低有效安全级别，但不产生多项式时间的破解，而 Brassard-Høyer-Tapp 在量子可访问内存模型下把抗碰撞性降低到大约 $2^{n/3}$ 次查询）。见下文密码分析一节。四个对 Shor 脆弱的攻击面是第七部分的迁移目标。哈希被量子削弱的攻击面（链上验证器）是参数提升的候选，而非原语替换。

每个攻击面的 Mosca 窗口是第二个教学代码块。该函数在给定非负整数输入的情况下计算 $\max(X + Y - Z, 0)$。

```python
# Block 2: pedagogical slice of blockchain_threat.mosca_window.evaluate (stdlib only).


# Z = 9 models a 2035 planning scenario measured from 2026. NCSC's
# 2035 target and NSM-10's 2035 goal are migration dates, not
# predicted CRQC arrival dates.
Z_2035_PLANNING = 9


STRAND_XY = [
    ("transaction",       50, 5),
    ("consensus",          2, 1),
    ("wallet",            10, 4),
    ("on-chain-verifier",  3, 2),
    ("governance",         4, 3),
]




def mosca_window(x, y, z):
    assert x >= 0 and y >= 0 and z >= 0
    breach = x + y - z
    return breach if breach > 0 else 0




for surface, x, y in STRAND_XY:
    window = mosca_window(x, y, Z_2035_PLANNING)
    flag = "BREACH" if window > 0 else "ok"
    print(f"{surface:<18} X={x:>2} Y={y:>2} Z={Z_2035_PLANNING:>2}  window={window:>2}  {flag}")
# ==> transaction        X=50 Y= 5 Z= 9  window=46  BREACH
# ==> consensus          X= 2 Y= 1 Z= 9  window= 0  ok
# ==> wallet             X=10 Y= 4 Z= 9  window= 5  BREACH
# ==> on-chain-verifier  X= 3 Y= 2 Z= 9  window= 0  ok
# ==> governance         X= 4 Y= 3 Z= 9  window= 0  ok
```

在 Z 等于 9 时，五个 Strand 攻击面中有两个突破不等式：交易攻击面（窗口 46）和钱包攻击面（窗口 5）。其余三个落在迁移窗口之内。无论 Z 为何，交易攻击面都是主要暴露，因为其 X 只受那些密钥从不轮换的持有物生命周期的约束。钱包攻击面的暴露较短但仍然非零，其驱动假设是某个 HD 钱包的主种子在轮换前会使用十年。

依次来看这五个攻击面：

### <a id="transaction-signatures"></a>交易签名

第一层交易上的逐次花费或逐次状态更新签名。Bitcoin 在传统花费和 SegWit 版本 0 花费中对 secp256k1 上的 ECDSA 进行校验，在 Taproot 花费中对同一曲线上的 BIP-340 Schnorr 进行校验（Wuille, Nick, &amp; Ruffing, 2020）。Ethereum 用 secp256k1 上的 ECDSA 对每笔交易签名。两者都对 Shor 脆弱。暴露生命周期 $X$ 是链的存档视野：链上暴露的每一个公开验证密钥都无限期地留在账本或对手的存档中，任何运行存档节点或抓取区块浏览器的人都能观察。暴露本身不算风险，价值生命周期才是。使交易攻击面的 $X$ 对一条链而言无界的，是链无法轮换其持有者的密钥：休眠和遗失的持有物，以及持有者永不迁移的任何地址，都使其暴露密钥在账本存在的整个期间内保持价值相关性。Strand 夹具将其上限设为 50 年，以便算术有个数字，而该上限是一种规划假设而非测量值。

针对该攻击面的伪造攻击任何其公开验证密钥已在链上暴露的地址。2035 年的 CRQC 可以取任一曾暴露的公钥，伪造新的交易，而链会将其接受为来自该密钥的有效花费。暴露的密钥可能位于 P2PK 输出、花费过一次的 P2PKH 或 P2WPKH 地址、Taproot 输出密钥，或已经发生过交易的 Ethereum 外部拥有账户中。恢复利用的是对公钥的 Shor，而非孤立地对签名施加。如果该密钥在 2035 年仍控制资金，资金便面临即时风险。如果该密钥在 2035 年之前已轮换并清空，历史暴露会泄露秘密，但不留下任何活跃资金。

一个只曾在 P2PKH 或 P2WPKH 输出中接收过资金、从未花费过的地址，其公钥隐藏在 HASH160（SHA-256 的 RIPEMD-160）之后。这在首次花费之前挡住了直接对该公钥施加 Shor 的攻击。它并不提供完整的 256 位哈希裕度：HASH160 的输出是 160 位，因此针对它的通用量子原像搜索大约是 $2^{80}$ 次 Grover 查询，而非 $2^{128}$。更迫近的交易层风险仍是公钥首次暴露时的花费时竞速。下文取舍一节涵盖轮换的取舍。第 37 章涵盖迁移指南。

### <a id="consensus-signatures"></a>共识签名

在权益证明系统中由时隙所在委员会进行的逐时隙证明（在 Ethereum 上，每个活跃验证者每个 epoch 证明一次），或在基于领导者的协议中的区块提议者签名。合并后的 Ethereum 用 BLS12-381 上的 BLS 对证明签名。BLS 的聚合特性是核心效率所在：数万条证明聚合为每个时隙一个常数大小的签名，验证者校验一个配对等式。对底层基于配对的假设施加 Shor 破解，会同时破解聚合签名和逐验证者签名（Shor, 1994）。整个 BLS 构造都对 Shor 脆弱。

共识签名具有较短的*消息相关性*，但未必具有较短的*密钥生命周期*。Ethereum 验证者每个 epoch 用长期存续的验证者 BLS 签名密钥对证明签名，这些密钥在退出之前一直登记在验证者集中。旧的证明很快失去共识相关性（终局性已达成，罚没窗口关闭），但被恢复的验证者密钥在其活跃期的剩余时间里仍具有经济相关性。因此，Strand 贯穿示例中所用的 $X$（2 年）是一个*价值相关性*视野，取决于验证者集轮换和在提款受限导致的流失下的退出节奏，而非逐 epoch 的证明生命周期。

即使在共识攻击面内部，这种攻击面之摞的框架同样适用。在 Ethereum 的设计中，验证者的 BLS 签名密钥（用于证明和罚没）与控制底层质押 ETH 的提款凭证是不同的。提款凭证通常指定一个独立的 secp256k1 执行层地址，形式要么是原始的执行地址，要么是 EIP-7251 最大有效余额设计新增的复利形式。从未更新过的验证者仍然带有遗留的哈希 BLS 凭证。对 BLS 验证者密钥施加 Shor 破解，会授予对共识权重和可罚没行为的控制权。质押本金位于另一个密码学攻击面上，并按其自身的时间线迁移。

迁移时间 $Y$ 也很短，因为共识协议是任何链中最活跃的共识规则变更点。第 39 章涵盖后量子候选及其聚合取舍。在链尖 2026，后量子候选的聚合表现很差。

### <a id="wallet-and-key-rotation-signatures"></a>钱包与密钥轮换签名

钱包内部使用的签名原语，包括 HD 派生和地址轮换。Bitcoin 钱包通常使用 BIP-32 风格的 HD 派生（Bitcoin 的经典 HD 钱包标准），其上叠加 BIP-39 助记词种子和 BIP-44 路径约定。实践中，Ethereum 钱包和托管栈通常使用相同的 BIP-32 / BIP-39 / BIP-44 派生模式，但 Ethereum 协议并不要求特定的 HD 方案。在两个生态系统中，叶节点都用 secp256k1 上的 ECDSA 签名。种子是长期存续的秘密。在其下派生的地址继承相同的脆弱性。

钱包的 $X$ 受种子的生命周期约束。托管运营者很少轮换种子（冷存储为数年乃至数十年），对热钱包则频繁轮换（按地址、按会话）。有状态哈希签名（第 15 章中的 XMSS）带有状态管理约束，排除了任何在一台设备间复制同一密钥状态的托管形态，因为同一密钥的独立副本无法可靠地协调一次性密钥索引。每位签名者在单一设备内各自保留自己的计数器的形态，即仅硬件冷存储和独立密钥多签冷存储，仍然可行。SLH-DSA（第 17 章）消除了状态要求，在无状态性和保守哈希假设占主导之处颇具吸引力。在签名大小和验证成本主导用户体验与逐交易费用之处，ML-DSA 很可能是实用基线。正确的候选因攻击面而异。第 38 章涵盖钱包轮换的具体细节。

### <a id="on-chain-verifier"></a>链上验证器

链上验证器本身并非签名攻击面。它是证明验证与哈希参数攻击面：一个校验第三方提交的密码学证明的智能合约函数。该证明通常是 SNARK 或 STARK。验证器合约是已部署协议的一部分。Strand 的验证器校验锚定于第一层链的第二层 rollup 状态转换的基于 FRI 的 STARK 证明。验证器用 SHA-256 对输入做哈希，Grover 会削弱它但不破解它。相关的成本是 Brassard-Høyer-Tapp 碰撞界，而非完整的原像恢复。证明系统本身（基于 FRI 的 STARK）是第六部分的主题。第 34 章展开其构造，第 35 章将同一形态的一个已部署实例——Starknet 的链上验证器——放入 (L2 x L4) 网格并计算其比特裕度。

验证器合约的 $X$ 是*活跃验证器视野*：在需要参数提升或证明系统替换之前，已部署的参数集和证明系统实例化保持权威多久。旧的已接受证明仍是历史的一部分，但不泄露签名秘密。前瞻风险是在验证器保持权威校验者期间对未来的虚假证明的接受。$Y$ 是链上升级节奏：智能合约默认不可变，因此替换验证器需要硬分叉或合约替换部署。第 40 章涵盖运营者对这两条路径的指南。

### <a id="governance-signatures"></a>治理签名

用于授权协议参数更新、费用变更或金库决策的多签、阈值或验证者集轮换签名。Strand 在 secp256k1 上使用 5-of-9 Schnorr 阈值签名。Bitcoin 使用多签 P2SH 和 P2WSH 输出进行金库托管；Ethereum 使用智能合约多签（Gnosis Safe 及类似方案）。每一种经典实例化都对 Shor 脆弱。

治理签名的 X 受治理密钥集的轮换节奏约束。Y 受多方利益相关者协调开销约束。第 41 章涵盖硬分叉机制和案例研究。

五个攻击面在攻击面层面回映到第 25 章的五个接触点 CBOM（每个攻击面是一个接触点，以第 25 章所用的 CycloneDX `primitive` 标签记录）。它们在时间线层面回映到第 30 章的四阶段迁移计划（发现、首波、广泛铺开、迁移收尾）。

下图将五个攻击面映射到链尖区块周围，并逐攻击面给以量子脆弱性着色。

![区块链密码学攻击面图](../figures/ch36-fig2.svg)

*图 36.2。每个 Strand 攻击面部署哪种原语，以及哪种量子攻击能触及它。四个红色攻击面对 Shor 脆弱，需要原语替换；琥珀色攻击面是哈希被量子削弱的（Grover 和 Brassard-Høyer-Tapp 降低有效安全级别，但不产生多项式时间的破解），是参数提升的候选。脆弱性类别不是迁移顺序，图中也不编码紧迫性：四个红色攻击面中的两个，即共识和治理，在 Z 等于 9 时落在迁移窗口之内。每个攻击面继承不同的 X、不同的 Y，以及来自第 01 章的同一个 Z。上文的 Mosca 图才是对它们排序的依据。*

## <a id="cryptanalysis-four-attack-categories"></a>密码分析：四类攻击

对区块链密码学攻击面的量子攻击分类法归为四类。

第一类是**签名破解**：Shor 攻击任何离散对数签名。secp256k1 上的 ECDSA、secp256k1 上的 Schnorr 以及 Ed25519 上的 EdDSA 都依赖椭圆曲线离散对数的困难性；BLS12-381 上的 BLS 依赖配对友好椭圆曲线群中基于配对的困难性假设。Shor 的离散对数算法在这四个族所用的曲线子群上都在多项式时间内运行（Shor, 1994），因此 CRQC 在每种情形下都能恢复私标量。签名破解攻击贯穿示例中的交易、共识、钱包和治理攻击面。缓解措施是替换为后量子签名原语：ML-DSA（FIPS 204）、SLH-DSA（FIPS 205），或对具有状态管理容忍度的攻击面使用 XMSS 之类的有状态哈希方案。第 37 章至第 39 章以及第 41 章涵盖逐攻击面的指南。

第二类是**哈希破解**：对区块头、默克尔树、地址派生和证明系统内部所用哈希的量子攻击。Grover 为无结构原像搜索提供平方根加速，因此 SHA-256 的量子原像成本降至约 $2^{128}$ 次理想串行哈希查询，而非 $2^{256}$（Grover, 1996）。量子碰撞搜索遵循 Brassard-Høyer-Tapp 界，对于 $n$ 位哈希输出约为 $2^{n/3}$ 次查询，因此 SHA-256 的碰撞搜索大约在 $2^{85.3}$ 次量子查询，同时需要差不多同样多条目的量子可访问内存，而非经典的 $2^{128}$ 生日界（Brassard et al., 1998）。哈希破解并不破解链；它降低有效安全级别。缓解措施是参数提升（以 SHA-512 或 SHA3-512 替代 SHA-256，或使用更长的默克尔标签），而非原语替换。哈希破解只在链上验证器攻击面上是主要关注点，在那里 FRI 承诺依赖于底层哈希的抗碰撞性。

第三类是**KEM 破解**：Shor 攻击运营者栈中任何密钥封装机制。链尖 2026 的生产区块链设计并不将 KEM 作为链上有效性原语部署：区块有效性、区块生产和共识签名的账本规则不依赖于 KEM。因此 KEM 破解在下文的链上攻击面分类法中不在范围内。它作为一个整体*并非*不在区块链运营的范围内。节点间传输（Ethereum 的 RLPx、libp2p、用于 RPC 的 TLS、托管设备之间的 Noise 帧）、RPC 基础设施、托管系统加密，以及跨链桥或中继运营，都承载着 KEM 或密钥协商原语，它们作为独立的链下攻击面属于运营者的 CBOM。它们的迁移沿用第 28 章的 TLS 指南，并与链上原语相互独立。

第四类是**证明系统破解**：对链上验证器证明系统的量子攻击。基于配对的 SNARK 部署，如 Groth16，以及在 BN254 或 BLS12-381 上以 KZG 多项式承诺实例化的 PLONK 族系统，通过其配对友好曲线假设而对 Shor 脆弱。以透明哈希承诺实例化的 PLONK 风格算术化具有不同的量子画像，转而遵循 FRI-STARK 分析。基于哈希的证明系统（基于 FRI 的 STARK、基于哈希承诺的透明 SNARK）是后量子候选，但需在第 VI 部分分析的 Fiat-Shamir 变换的 QROM 安全性上附有条件。第 40 章展开运营者对链上验证器的迁移指南。第六部分涵盖底层协议理论。证明系统破解的上界是底层原语破解：对配对的 Shor 破解会破解链上每一个 KZG-PLONK 或 Groth16 验证器，无论验证器合约做什么。

## <a id="tradeoffs"></a>取舍

对链级运营者而言，无论其余四条成本轴如何比较，交易攻击面都是首波目标，因为链无法约束其持有者的密钥生命周期，且 Mosca 窗口由 $X$ 主导。控制该攻击面上每一把密钥的运营者（托管方、交易所）则转而继承钱包攻击面的可轮换 $X$，并用该输入以同样的算术排序。

每个攻击面针对四条成本轴的取舍各不相同。账本永久性问的是：暴露密钥的价值生命周期，或活跃验证器权威，是否受轮换约束，还是会永远延续。硬分叉成本问的是：需要哪一项共识规则变更。密钥轮换摩擦问的是：该攻击面的密钥集多久周转一次。Gas 成本影响问的是：以 gas 或等价费用单位计的逐次验证成本。下表将每个攻击面与相关成本轴配对。条目描述的是 Strand 假设的迁移路径，并标出 Bitcoin 或 Ethereum 特有的分叉机制在何处有所不同。

| 攻击面 | 账本永久性 | 硬分叉成本 | 密钥轮换摩擦 | Gas 成本影响 |
| --- | --- | --- | --- | --- |
| 交易 | 公钥暴露：永久（存档）。风险资金：至轮换为止。 | UTXO 风格（Bitcoin）：按 BIP-360 P2MR 草案，通过软分叉在现有输出类型之外新增一种抗长期暴露的输出类型。账户模型（Ethereum）：协议级签名变更、账户抽象或智能钱包验证路径。 | 按地址；账户模型下按花费 | 高（PQ 验证成本是逐交易税） |
| 共识 | 逐 epoch 的消息相关性。验证者密钥生命周期横跨验证者的活跃期 | 硬分叉（共识规则变更） | 按验证者集轮换 | 链下（验证者客户端成本，非 gas） |
| 钱包 | 与种子生命周期挂钩 | 链上无（链下客户端变更） | 按地址派生 | 链上无 |
| 链上验证器 | 活跃验证器生命周期（仅前瞻风险：旧的已接受证明不泄露秘密） | 软分叉或合约替换部署 | 按参数集 | 每个证明高，若一个证明聚合多个系统则分摊 |
| 治理 | 按联合密钥轮换 | 多方利益相关者协调 | 按轮换节奏 | 中等（按治理投票） |

四条成本轴并不对齐。交易攻击面承载最长的价值生命周期 $X$，但在 UTXO 模型下根本不需要硬分叉：例如 BIP-360 的 P2MR 设计之类的软分叉输出类型提案（Beast et al., 2024）。BIP-360 本身通过改变输出承诺花费条件的方式来降低长期暴露的公钥风险。它*并非*完整的后量子签名迁移，短暴露／花费时保护还需要在它旁边配一个独立的抗量子签名提案。账户模型链（Ethereum）无法获得 UTXO 输出类型的捷径，需要协议级签名变更、账户抽象或智能钱包验证。

共识攻击面承载较短的消息相关性，但有长期存续的验证者 BLS 密钥，以及最昂贵的硬分叉路径，因为共识规则变更要求每个节点同时采纳。钱包迁移没有链上成本。面向用户的摩擦才是约束。链上验证器的成本按证明支付，若一个证明聚合了几个系统的工作，那些系统分摊它。Starknet 的证明通过 SHARP 抵达 Ethereum，这是 StarkWare 的共享证明聚合器（StarkWare, 2025）。L2BEAT 对 Starknet 向 Ethereum 支付多少的估计，将其全部自身状态更新交易计费给它，但自 2026 年 2 月起，每次 SHARP 验证调用只计 8.4%，即 Starknet 的估计份额（L2BEAT, 2026a, 2026b）。因此 SHARP 客户的 L1 账单并不能显示每个证明的验证成本，第 40 章用一个示例数字为 Strand 的验证器演算这笔账。治理在每条轴上都属中等，因为它在设计上就是移动最慢的攻击面。

决定性的取舍在账本永久性与硬分叉成本之间。交易攻击面继承实际上无界的价值生命周期 $X$，迫使运营者无论 $Y$ 如何都要在 $Z$ 之前迁移。链上验证器继承永久的*历史*，但有界的活跃验证器 $X$：旧的已接受证明仍留在链上，但不泄露签名秘密，前瞻风险是在验证器保持权威期间接受未来的虚假证明。具有可轮换 $X$ 的攻击面（共识、钱包、治理）由轮换节奏约束价值生命周期，前提是每一把轮换出的密钥都被退役，并让运营者按已知的 $Z$ 来定 $Y$ 的大小。一条链迁移的首波是交易攻击面，无论任何其他攻击面在成本轴比较下显得多么便宜，因为它是唯一一个链条治理无法通过轮换缩短其 $X$ 的攻击面。

## <a id="exercises"></a>练习

1. **Strand 共识下的 Mosca 计算**。Strand 的共识攻击面部署 BLS12-381 上的 BLS。使用本章贯穿示例值 $X = 2$ 和 $Y = 1$。在 $Z$ 等于 9（NCSC 2035）下计算 Mosca 不等式，确认共识攻击面不突破。然后在 $Z$ 等于 2 的激进早期 CRQC 情景下计算，并报告突破窗口。
2. **虚构 rollup 上的攻击面分类**。一条锚定于 Strand 的虚构第二层 rollup 有三个攻击面：一个 STARK 验证器合约（FRI 内部的 SHA-256）、对每个状态更新批次的运营者密钥签名（Ed25519），以及对运营者密钥轮换的验证者集签名（BLS12-381 上的 BLS）。运营者每年轮换其密钥，验证者集每八年轮换其密钥，并各自退役轮换出的密钥。取验证器的 $X$ 和 $Y$ 为 3 年和 2 年，运营者密钥签名为 1 年和 2 年，验证者集签名为 8 年和 4 年。对每个攻击面应用攻击面分类法和 $Z$ 等于 9 下的 Mosca 不等式。说明哪些攻击面是首波、哪些是第二波、哪些是参数提升候选。
3. **开放式分类**。取本章代码包中 `PRIMITIVE_CLASSIFICATION` 查找表中的原语，将每一个归入三个桶之一：(a) 在链尖 2026 部署于 Bitcoin 或 Ethereum；(b) 标准化为 NIST PQC 算法；(c) 两者皆否。陈述你的分类以及你使用的来源。
4. **排序迁移紧迫性**。取 Strand 五攻击面贯穿示例，在 $Z$ 等于 9 下按迁移紧迫性对攻击面排序。用本章中每个攻击面的 $X$ 和 $Y$ 值证明每个位置，并为前三名指出主导成本轴。
5. **映射到 CBOM 与计划**。将每个 Strand 攻击面映射到第 25 章的 CBOM 接触点及其 CycloneDX `primitive` 标签，并映射到第 30 章四阶段计划中的一个阶段（发现、首波、广泛铺开、迁移收尾）。用一句话证明每个映射。

位于 `solutions/ch36-blockchain-threat-model` 的本章代码包和位于 `tests/ch36` 的测试套件为贯穿示例以及练习复用的两项计算提供依据。练习 1、2 和 4 的解答见[附录 D 第 36 章](../appendix-d-solutions/ch36)。练习 3 和 5 是开放式的，采用编辑说明式处理，而非完整解答。

另有一条用于重建而非阅读的独立轨道：代码包 `exercises/ch36-blockchain-threat-model` 将本章讲授的每个函数替换为桩。运行 `PQC_IMPL=exercises pytest tests/ch36`，将你的版本对照那个证明参考版本的测试套件评分。

## <a id="references"></a>参考文献

- <a id="bib-aggarwalbrennenleesanthatomamichel2018"></a>Aggarwal, D., Brennen, G. K., Lee, T., Santha, M., &amp; Tomamichel, M. (2018). Quantum Attacks on Bitcoin, and How to Protect Against Them. *Ledger*, *3*, 68–90. [https://doi.org/10.5195/ledger.2018.127](https://doi.org/10.5195/ledger.2018.127)
- <a id="bib-babbush2026"></a>Babbush, R., Zalcman, A., Gidney, C., Broughton, M., Khattar, T., Neven, H., Bergamaschi, T., Drake, J., &amp; Boneh, D. (2026). Securing Elliptic Curve Cryptocurrencies against Quantum Vulnerabilities: Resource Estimates and Mitigations. *PRX Quantum*, *7*(3), 031001. [https://doi.org/10.1103/j3xf-bw18](https://doi.org/10.1103/j3xf-bw18)
- <a id="bib-bip360"></a>Beast, H., Heilman, E., &amp; Foxen Duke, I. (2024). *BIP-360: Pay-to-Merkle-Root (P2MR)*. Bitcoin Improvement Proposal (Draft). [https://github.com/bitcoin/bips/blob/master/bip-0360.mediawiki](https://github.com/bitcoin/bips/blob/master/bip-0360.mediawiki)
- <a id="bib-brassardhoyertapp1998"></a>Brassard, G., Høyer, P., &amp; Tapp, A. (1998). Quantum Cryptanalysis of Hash and Claw-Free Functions. *LATIN ’98: Theoretical Informatics*, *1380*, 163–169. [https://doi.org/10.1007/bfb0054319](https://doi.org/10.1007/bfb0054319)
- <a id="bib-grover1996"></a>Grover, L. K. (1996). A fast quantum mechanical algorithm for database search. *Proceedings of the 28th Annual ACM Symposium on Theory of Computing (STOC)*, 212–219. [https://doi.org/10.1145/237814.237866](https://doi.org/10.1145/237814.237866)
- <a id="bib-l2beatstarknet2026"></a>L2BEAT. (2026a). *L2BEAT: Starknet project page*. L2BEAT, scaling/projects/starknet, milestones, sequencing and costs sections, read 15 and 29 September and 20 October 2026. [https://l2beat.com/scaling/projects/starknet](https://l2beat.com/scaling/projects/starknet)
- <a id="bib-l2beatstarknetconfig2026"></a>L2BEAT. (2026b). *Starknet project configuration*. l2beat/l2beat repository, file starknet.ts in packages/config/src/projects/starknet, main branch, read 29 September 2026. [https://github.com/l2beat/l2beat/blob/main/packages/config/src/projects/starknet/starknet.ts](https://github.com/l2beat/l2beat/blob/main/packages/config/src/projects/starknet/starknet.ts)
- <a id="bib-mosca2018"></a>Mosca, M. (2018). Cybersecurity in an era with quantum computers: will we be ready? *IEEE Security &amp; Privacy*, *16*(5), 38–41. [https://doi.org/10.1109/MSP.2018.3761723](https://doi.org/10.1109/MSP.2018.3761723)
- <a id="bib-shor1994"></a>Shor, P. W. (1994). Algorithms for quantum computation: discrete logarithms and factoring. *Proceedings of the 35th Annual Symposium on Foundations of Computer Science (FOCS)*, 124–134. [https://doi.org/10.1109/SFCS.1994.365700](https://doi.org/10.1109/SFCS.1994.365700)
- <a id="bib-starkwaresharp"></a>StarkWare. (2025). *SHARP*. Starknet documentation, learn/protocol/sharp. [https://docs.starknet.io/learn/protocol/sharp](https://docs.starknet.io/learn/protocol/sharp)
- <a id="bib-ncsc2025"></a>UK National Cyber Security Centre. (2025). *Timelines for migration to post-quantum cryptography*. NCSC guidance. [https://www.ncsc.gov.uk/guidance/pqc-migration-timelines](https://www.ncsc.gov.uk/guidance/pqc-migration-timelines)
- <a id="bib-nsa_cnsa2_faq_v2_2"></a>US National Security Agency. (2026). *Commercial National Security Algorithm Suite 2.0 and Quantum Computing Frequently Asked Questions, Version 2.2*. NSA Cybersecurity Information Sheet. [https://media.defense.gov/2022/Sep/07/2003071836/-1/-1/0/CSI\_CNSA\_2.0\_\_FAQ\_v2.2.PDF](https://media.defense.gov/2022/Sep/07/2003071836/-1/-1/0/CSI_CNSA_2.0__FAQ_v2.2.PDF)
- <a id="bib-bip340"></a>Wuille, P., Nick, J., &amp; Ruffing, T. (2020). *BIP-340: Schnorr Signatures for secp256k1*. Bitcoin Improvement Proposal. [https://github.com/bitcoin/bips/blob/master/bip-0340.mediawiki](https://github.com/bitcoin/bips/blob/master/bip-0340.mediawiki)
- <a id="bib-bip341"></a>Wuille, P., Nick, J., &amp; Towns, A. (2020). *BIP-341: Taproot: SegWit version 1 spending rules*. Bitcoin Improvement Proposal. [https://github.com/bitcoin/bips/blob/master/bip-0341.mediawiki](https://github.com/bitcoin/bips/blob/master/bip-0341.mediawiki)

---

**← 上一页：** [第 35 章：案例研究：Zcash、ZKsync、Starknet](../part-6-post-quantum-zero-knowledge/ch35-case-studies) ｜ **下一页：** [第 37 章：第一层签名迁移：Bitcoin 与 Ethereum](ch37-l1-signature-migration) →

[返回 Part 索引](index) ｜ [返回总目录](../index)

*最后更新：Oct 20, 2026*
