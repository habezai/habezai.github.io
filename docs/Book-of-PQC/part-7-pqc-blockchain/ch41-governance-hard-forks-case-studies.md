---
title: Chapter-41-Governance,-Hard-Forks,-and-Case-Studies
parent: Part-7-Post-Quantum-Blockchain
---

# <a id="_top"></a>第 41 章：治理、硬分叉与迁移案例研究

[首页](../index) › [第七部分：后量子区块链](index) › 第 41 章：治理、硬分叉与迁移案例研究

## 本页目录

- [从逐票 Schnorr-secp256k1 迁移到后量子候选方案的 Strand 治理面](#a-strand-governance-surface-migrating-from-schnorr-secp256k1-per-vote-to-a-post-quantum-candidate)
- [三种协调工具及其连接方式](#three-coordination-tools-and-how-they-connect)
- [四部分跨利益相关方治理操作手册](#the-cross-stakeholder-governance-playbook-in-four-parts)
  - [将利益相关方集合分解为三组并选择逐动作工作流负责人](#decompose-the-stakeholder-set-into-three-groups-and-pick-a-per-action-work-stream-owner)
  - [量化跨利益相关方激活窗口](#quantify-the-cross-stakeholder-activation-window)
  - [规划治理轮换节奏](#plan-the-governance-rotation-cadence)
  - [编排具名案例研究](#choreograph-the-named-case-studies)
- [密码分析：三类治理面攻击](#cryptanalysis-three-governance-surface-attack-categories)
- [权衡](#tradeoffs)
- [第七部分在哪里结束、本书在哪里收束](#where-part-vii-ends-and-the-book-closes)
- [练习](#exercises)
- [参考文献](#references)

区块链治理论坛是用于激活某个验证器面变更的多利益相关方协调过程。后量子迁移并不总是硬分叉。

按已收束的第 36 章 / 第 37 章框架，Bitcoin 的两层路径是软分叉：BIP-360 Pay-to-Merkle-Root（P2MR）（Beast et al., 2024）是长暴露密钥路径缓解。完整的短暴露保护将需要一个单独的后量子签名提案，若它遵循 Bitcoin 当前的扩展模型，很可能设计为软分叉式脚本或 tapscript 扩展，而 BIP-360 并未规定该提案的机制。第 37 章的地址格式小节记录了 BIP-360 的状态。

Ethereum 的共识层签名变更通过硬分叉网络升级协调，而执行层账户签名迁移可通过账户抽象和合约级验证路径发生。ERC-4337（Buterin et al., 2021）已经展示了智能账户如何在不改变共识层的情况下使用可编程验证。公开的 Ethereum 后量子路线图（ethereum.org contributors, 2026a）指向协议支持的账户抽象工作。路线图的签名敏捷性钩子是 EIP-8141（“Frame Transaction”）（Buterin et al., 2026；ethereum.org contributors, 2026a）。第 37 章的部署小节记录了它在 Ethereum Hegotá 升级中的阶段。

因此，运维者的问题不仅是“是否硬分叉”，而是哪个验证器面发生变化、哪个利益相关方组拥有它，以及激活窗口是否在治理面上清除 Mosca 不等式。

第 37、38、39、40 章涵盖：第一层交易面、钱包与密钥轮换面、共识签名面以及链上验证器合约面。本章涵盖第 36 章表面分类法中的治理面。第 26 章介绍了迁移据以组织的六个架构领域，第 30 章在四阶段迁移计划（发现、第一波、广泛推出、迁移结束）下将它们作为工作流运行。下述利益相关方分类法是本章自己的：在公链上，拥有者不是内部团队。本章将两者接入跨利益相关方编排，并走查三个具名案例研究。

## <a id="a-strand-governance-surface-migrating-from-schnorr-secp256k1-per-vote-to-a-post-quantum-candidate"></a>从逐票 Schnorr-secp256k1 迁移到后量子候选方案的 Strand 治理面

第 36 章夹具中的 Strand 治理面部署 Schnorr-secp256k1（Wuille et al., 2020），$X = 4$ 年（治理密钥重用窗口）且 $Y = 3$ 年（治理分叉推出窗口）。该面逐票签名：一个固定阈值委员会通过链上 Schnorr 签名批准金库提案、参数变更和协议升级。在第 36 章严格不等式框架下，$X + Y = 7$。该面在任何 $Z \geq 7$ 下清除，在 $Z \leq 6$ 下违约。

动机示例：Strand 治理委员会计划在链上 Schnorr 验证器于 Shor 下被攻破之前迁移到后量子候选方案（Shor, 1994）。本章后文涵盖的候选集包括用于过渡窗口的复合 Schnorr+ML-DSA-65（National Institute of Standards and Technology, 2024a）、用于长寿命治理密钥的 SLH-DSA-128s（National Institute of Standards and Technology, 2024b），以及研究级阈值 ML-DSA 组合器。经典部分是 Schnorr 而非第 37 章和第 38 章复合方案使用的 Ed25519，因为 Strand 的治理面部署的是 Schnorr-secp256k1 而非 Ed25519。

该迁移不是一个团队的推出。它横跨三个利益相关方组。Strand 核心开发团队编写提案。Strand 验证者运维者运行共识客户端。基础设施服务提供商（RPC 提供商、索引器、区块浏览器、钱包供应商）为最终用户前置链。每个组都有自己的协调节奏。跨利益相关方激活窗口由顺序关键路径（提案审查、经济参与者或客户端团队提前量、共识参与者更新）设定，并行的基础设施就绪度只有在落后于共识发布路径时才成为约束。

下面的四部分运维手册将利益相关方集合分解为三组和三动作，以周为单位量化跨利益相关方激活窗口，针对 Mosca 窗口规划治理轮换节奏，并编排三个端到端走查。这些走查是一个 Bitcoin 草案软分叉提案经 BIP 流程走查、以 BIP-360 P2MR 为实时钩子（Beast et al., 2024），一个通过 All Core Devs 论坛的 Ethereum 硬分叉，以及一个 Strand 跨链桥升级。

## <a id="three-coordination-tools-and-how-they-connect"></a>三种协调工具及其连接方式

第 36 章表面分类法中的治理面是 Strand 签名节奏最慢的表面。交易面每次花费滚动；共识面每 slot 滚动；钱包面每地址滚动；链上验证器面每证明滚动。治理面逐票签名，每票代表一个经委员会批准的提案，该提案通过一笔携带 M-of-N 签名集的治理交易上链。今天该签名集是一个 Schnorr 阈值聚合。在迁移后的设计中，它按权衡部分的后量子阈值签名姿态改为携带多个独立签名。逐票节奏设定密钥重用的下限：一年内签署十个提案的委员会，除非在投票之间并行进行轮换，否则至少整整一年复用同一密钥。

本章的三利益相关方分类法将迁移映射到三个工作流。每个工作流有一个负责人、一个节奏和一个交付物。

| 工作流 | 拥有 | 节奏 | 交付物 |
| --- | --- | --- | --- |
| 协议开发者 | 提案：BIP 草案、EIP 或 rollup 论坛帖子 | 提案审查，数周到数月 | 一个参考实现 |
| 验证者运维者 | 共识规则部署：客户端发布、验证者集合轮换、激活区块 | 验证者集合更新，数周 | 验证者在激活时运行新客户端 |
| 基础设施服务提供商 | 读侧部署：RPC 表面、索引器模式、浏览器渲染器、钱包显示 | 与客户端团队发布提前量并行 | 激活期间最终用户的连续性 |

在该模型的规划假设下，基础设施服务提供商的节奏位于关键路径之外。实践中，当升级在基础设施未协调就绪的情况下落地时，索引器、RPC 或钱包不兼容仍可能成为硬性约束。

第 30 章的四阶段计划（发现、第一波、广泛推出、迁移结束）映射到跨利益相关方编排如下。发现运行在协议开发者工作流，以一份书面提案结束。第一波联合运行：协议开发者交付参考实现，验证者运维者在公共测试网上运行它，基础设施服务提供商测试最终用户的破坏情况。广泛推出在验证者运维者与基础设施服务提供商工作流上联合运行：验证者集合升级与基础设施表面并行切换。迁移结束运行在验证者运维者工作流，在遗留签名操作码停用时结束。

## <a id="the-cross-stakeholder-governance-playbook-in-four-parts"></a>四部分跨利益相关方治理操作手册

### <a id="decompose-the-stakeholder-set-into-three-groups-and-pick-a-per-action-work-stream-owner"></a>将利益相关方集合分解为三组并选择逐动作工作流负责人

Strand 运维者将利益相关方集合分解为三组，并走查三利益相关方乘三动作的矩阵。动作是提议、审计和部署：提案落到公开论坛，外部审计审查提案和参考实现，部署阶段在整个网络上推出变更。下面的函数是 `governance.stakeholder_matrix.lookup` 的教学用切片，逐单元格记录工作流负责人角色。

```python
# Block 1: pedagogical slice of governance.stakeholder_matrix
# (stdlib only).
STAKEHOLDERS = (
    "protocol-developer",
    "validator-operator",
    "infrastructure-service-provider",
)
ACTIONS = ("propose", "audit", "deploy")


# (work_stream_owner, coordination_role) per (stakeholder, action).
MATRIX = {
    ("protocol-developer", "propose"): (
        "core-development-team", "primary",
    ),
    ("protocol-developer", "audit"): (
        "core-development-team", "primary",
    ),
    ("protocol-developer", "deploy"): (
        "core-development-team", "co-owner",
    ),
    ("validator-operator", "propose"): (
        "validator-coordinator", "downstream-consumer",
    ),
    ("validator-operator", "audit"): (
        "validator-coordinator", "co-owner",
    ),
    ("validator-operator", "deploy"): (
        "validator-coordinator", "primary",
    ),
    ("infrastructure-service-provider", "propose"): (
        "rpc-provider-and-indexer-team", "downstream-consumer",
    ),
    ("infrastructure-service-provider", "audit"): (
        "rpc-provider-and-indexer-team", "co-owner",
    ),
    ("infrastructure-service-provider", "deploy"): (
        "rpc-provider-and-indexer-team", "primary",
    ),
}


primaries_per_action = {action: [] for action in ACTIONS}
for (stakeholder, action), (owner, role) in MATRIX.items():
    if role == "primary":
        primaries_per_action[action].append(stakeholder)


for action in ACTIONS:
    print(f"{action}: {primaries_per_action[action]}")
# ==> propose: ['protocol-developer']
# ==> audit: ['protocol-developer']
# ==> deploy: ['validator-operator', 'infrastructure-service-provider']
```

本章打印的每个 Python 代码块同时是配套仓库中 `chapter-code/ch41/` 下的一个独立文件，每个代码块一个文件。[附录 C](../appendices/appendix-c-environment-setup) 涵盖克隆以及它们运行的环境。

提议动作有一个主要拥有者。审计动作有一个主要拥有者：核心开发团队将外部安全审计公司的修复整合进提案。部署动作在不同子表面上有两个主要拥有者：验证者运维者拥有共识规则部署，基础设施服务提供商拥有读侧部署。下面的代码块 2 给出逐单元格协调节奏。

图 41.1 将三个利益相关方组映射到三个治理分叉阶段（提议、审计、部署）。每个单元格命名其协调角色：主要拥有者、共同拥有者或下游消费者。九格中有四格还带有以周计的协调节奏。

![带逐单元格协调节奏的按动作利益相关方治理分解](../figures/ch41-fig1.svg)

*图 41.1。哪个利益相关方组拥有哪个治理分叉阶段：协议开发者拥有提议和审计；验证者运维者拥有共识规则部署；基础设施服务提供商拥有读侧部署。共同拥有者单元格位于验证者运维者和基础设施服务提供商的审计列，以及协议开发者的部署单元格。下游消费者单元格位于验证者运维者和基础设施服务提供商的提议列。部署列上的三角标记标示出在 2026 年链尖后量子状态为易受 Shor 攻击的单元格：激活所移除的遗留 Schnorr-secp256k1 验证器操作码会因底层离散对数问题而被 Shor 算法攻破。基础设施提前量窗口并行运行，不叠加到关键路径上。*

### <a id="quantify-the-cross-stakeholder-activation-window"></a>量化跨利益相关方激活窗口

第二个内嵌代码块演示两个具名协调周期下的激活窗口运算：Bitcoin 式软分叉 / BIP 流程和 Ethereum 式 All Core Devs 硬分叉流程。激活窗口对关键路径上的三个分量求和：提案审查周数、经济参与者或客户端团队提前量周数，以及共识参与者更新周数。共识参与者更新窗口按第 39 章框架涵盖 Ethereum 侧验证者集合轮换，以及针对激活高度的 Bitcoin 侧全节点 / 矿工 / 矿池就绪度。基础设施提前量周数与客户端团队发布提前量并行运行，不叠加到关键路径上。每个报告的量都带有其周期名称后缀。

```python
# Block 2: pedagogical slice of governance.fork_choreography
# (stdlib only). Constants are illustrative anchors at chain-tip
# 2026; a production hard fork measures against its own
# coordination history.


# Bitcoin BIP cycle.
BIP_PROPOSAL_REVIEW_WEEKS = 16
BIP_ECONOMIC_ACTOR_LEAD_WEEKS = 26


# Ethereum All Core Devs cycle.
ACD_PROPOSAL_REVIEW_WEEKS = 12
ACD_CLIENT_TEAM_RELEASE_WEEKS = 8


# Cross-cycle critical-path component. Chain-neutral name: Ethereum-
# side validator-set rotation + Bitcoin-side full-node / miner /
# mining-pool readiness against the activation height.
CONSENSUS_PARTICIPANT_UPDATE_WEEKS = 4


# Off-critical-path parallel component.
INFRASTRUCTURE_LEAD_WEEKS = 8


btc_window_weeks = (
    BIP_PROPOSAL_REVIEW_WEEKS
    + BIP_ECONOMIC_ACTOR_LEAD_WEEKS
    + CONSENSUS_PARTICIPANT_UPDATE_WEEKS
)
eth_window_weeks = (
    ACD_PROPOSAL_REVIEW_WEEKS
    + ACD_CLIENT_TEAM_RELEASE_WEEKS
    + CONSENSUS_PARTICIPANT_UPDATE_WEEKS
)


print(f"bitcoin_bip_cycle activation_window_weeks={btc_window_weeks}")
print(f"ethereum_acd_cycle activation_window_weeks={eth_window_weeks}")
print(f"bitcoin years={btc_window_weeks/52:.3f}")
print(f"ethereum years={eth_window_weeks/52:.3f}")
print(f"infrastructure_lead_weeks (off critical path)={INFRASTRUCTURE_LEAD_WEEKS}")
# ==> bitcoin_bip_cycle activation_window_weeks=46
# ==> ethereum_acd_cycle activation_window_weeks=24
# ==> bitcoin years=0.885
# ==> ethereum years=0.462
# ==> infrastructure_lead_weeks (off critical path)=8
```

在这一示例性规划模型下，Bitcoin 式案例研究运行时间长于 Ethereum 式案例研究，因为经济参与者提前量窗口占主导。在建模周期中，矿池、交易所、托管人和钱包供应商针对激活高度准备发布构建约六个月。Ethereum 式案例研究运行较短，因为在建模周期中，大多数硬分叉的客户端团队发布提前量与 AllCoreDevs 论坛审查并行运行。八周常量吸收剩余的串行提前量。16 周、26 周、12 周、8 周和 4 周常量是本章运维手册的示例性模型参数，而非实测协议常量。任何生产硬分叉都按其自身协调历史来测量。

图 41.2 用堆叠柱比较两个激活窗口：Bitcoin 式 46 周 BIP 周期对 Ethereum 式 24 周 All Core Devs 周期。每段按分量标注，主导差异的 26 周经济参与者提前量是任一根柱上最长的段。

![两个具名周期的跨利益相关方激活窗口比较](../figures/ch41-fig2.svg)

*图 41.2。在这一示例性规划模型下，每条链上跨利益相关方激活窗口有多长：Bitcoin 式案例研究使用 46 周激活窗口；Ethereum 式案例研究使用 24 周激活窗口。22 周的差异由 Bitcoin 上的经济参与者提前量主导，它吸收了矿池、交易所和托管人的发布构建准备。16 / 26 / 12 / 8 / 4 周常量是本章运维手册的模型参数，而非实测协议常量。Strand 跨链桥 L2 到 L1 案例研究沿用 AllCoreDevs 式节奏，并在其上叠加 rollup 侧覆盖层。柱段仅通过填充颜色和内联文本标签编码。本图不使用全章通用的三角与圆形后量子状态标记。*

### <a id="plan-the-governance-rotation-cadence"></a>规划治理轮换节奏

第三个内嵌代码块对 Strand 治理面运行 Mosca 窗口计算。该计算应用与第 40 章相同的节奏推荐逻辑，但限制在逐票节奏选项：per-vote-cycle、every-N-vote-cycles、governance-trigger、hard-fork-trigger。第二个代码块中的跨利益相关方激活窗口位于节奏之内而非驱动节奏：46 周的 Bitcoin BIP 周期适合 Strand 夹具狭窄情景下的三年安全窗口，在更宽情景下更是从容适合。节奏函数使用带符号裕度 $X + Y - Z$，其正值部分是第 36 章的暴露窗口。

```python
# Block 3: pedagogical slice of governance.governance_mosca
# (stdlib only). Recommends a governance-rotation cadence under
# the Strand governance anchor (X=4, Y=3) per the Ch 36 fixture.


X, Y = 4, 3  # Strand governance surface anchor.
SCENARIO_Z_VALUES = {"narrow": 6, "central": 9, "wide": 13}


def recommend_cadence(X, Y, Z):
    breach = X + Y - Z
    safe_window = max(0, Z - Y)
    if breach <= 0:
        return ("governance-trigger", breach, safe_window, 0)
    if safe_window >= 1:
        return ("every-N-vote-cycles", breach, safe_window, safe_window)
    return ("hard-fork-trigger", breach, safe_window, 0)


for scenario, Z in SCENARIO_Z_VALUES.items():
    cadence, breach, safe_window, interval = recommend_cadence(X, Y, Z)
    print(
        f"{scenario:8s} Z={Z:2d} breach={breach:+3d} "
        f"safe_window={safe_window:2d} interval={interval:2d} "
        f"cadence={cadence}"
    )
# ==> narrow   Z= 6 breach= +1 safe_window= 3 interval= 3 cadence=every-N-vote-cycles
# ==> central  Z= 9 breach= -2 safe_window= 6 interval= 0 cadence=governance-trigger
# ==> wide     Z=13 breach= -6 safe_window=10 interval= 0 cadence=governance-trigger
```

在 $Z = 6$ 的狭窄情景下，该面违约一年。安全窗口为 $Z - Y = 3$ 年。节奏是 every-N-vote-cycles，其中 $N$ 经调校使有效密钥重用保持在三年安全窗口之内，并满足第 39 章附加于共识面的同样三个条件。该间隔向绝对到达日期倒计时。后量子治理密钥切换在 $Y$ 之内完成。并且每个经典委员会密钥都在窗口内退役，因为一旦 CRQC 存在，用一个经典密钥替换另一个什么都清除不了。在 $Z = 9$ 的中段情景下，裕度为 $X + Y - Z = 4 + 3 - 9 = -2$ 年（富余两年）。节奏是 governance-trigger：在具名治理事件而非固定日历间隔轮换。在 $Z = 13$ 的宽广情景下，节奏保持 governance-trigger，并有舒适的十年安全窗口。严格不等式 $X + Y > Z$ 的边界情形是 $Z = 7$。在 $Z = 6$ 时，该面超过违约边界一年，是矩阵允许的最小违约。

狭窄的 $Z = 6$ 值是 $X + Y = 7$ 表面下最窄的情景。中段 $Z = 9$ 值沿用第 36 章 NCSC 2035 规划情景，即第 39 章和第 40 章用于共识面与链上验证器面的同一锚点。宽广的 $Z = 13$ 值比第 36 章中段 2040 情景低一年，给出第三个明确清除的情景。代码块 2 的跨周期激活窗口在 Bitcoin 上最多一年，在 $Z = 6$ 下适合三年安全窗口。

### <a id="choreograph-the-named-case-studies"></a>编排具名案例研究

三个案例研究通过三种不同的协调流程运行同样的三个工作流。下表列出每个案例中每个工作流由谁填补。

| 工作流 | Bitcoin BIP 软分叉 | Ethereum ACD 硬分叉 | Strand L2 跨链桥升级 |
| --- | --- | --- | --- |
| 协议开发者 | BIP 草案及其参考实现 | EIP 草案与客户端拉取请求，外加客户端团队集合本身 | rollup 治理提案和跨链桥合约升级 |
| 验证者运维者 | 矿工与矿池，以及全节点运维者 | 独立质押者、质押池、机构运维者、节点提供商 | 排序器与证明器团队，外加 L1 多签委员会 |
| 基础设施服务提供商 | 交易所、托管人、钱包供应商、支付处理器、浏览器 | RPC 提供商，外加索引器与浏览器生态 | 同上，外加逐 rollup 浏览器和跨链桥 UI |

Bitcoin 案例研究按本章的建模，追踪一个草案软分叉提案经过 BIP 流程的六个阶段。它们是 bitcoin-dev 邮件列表上的草案、BIP 仓库接受、参考实现拉取请求、审计、经济参与者提前量窗口，以及跨经济参与者的激活。2026 年链尖的链上钩子是 BIP-360（Beast et al., 2024），一个 Pay-to-Merkle-Root（P2MR）提案，而非已部署的后量子签名操作码。第 37 章的地址格式小节记录了其状态。P2MR 是一个软分叉式提案（Layer: Consensus, soft fork），通过移除 Taproot 密钥路径并仅承诺一个脚本默克尔根来缓解长暴露量子风险。按已收束的第 36 章 / 第 37 章框架，完整的短暴露后量子签名支持留给一个单独的提案，BIP-360 并未规定它。若该提案遵循 Bitcoin 当前的扩展模型，它很可能是一个软分叉式脚本或 tapscript 扩展。

BIP 发布流程是编辑性的而非决策性的，它区别于其后的实现、激活和采用阶段。BIP-3（Murch, 2025）赋予 BIP 编辑者“行政与编辑职责”，并声明一旦提案推进到 Complete，“就由 Bitcoin 社区来评估、采用、忽略或拒绝一个 BIP”。激活发生在别处。矿工和矿池出块，并可通过 BIP 9 versionbits 或 BIP 8 等软分叉激活机制发出就绪信号。全节点运维者验证共识规则，并最终执行或拒绝已激活的规则集。在读侧，交易所针对激活高度准备发布构建，托管人迁移冷存储签名路径，钱包供应商更新地址派生逻辑。代码块 2 中的 26 周经济参与者提前量窗口吸收了所有这三者。

Ethereum 案例研究追踪一个后量子硬分叉经过 All Core Devs（ACD）论坛，即粗略共识的跨客户端团队协调过程，它提出硬分叉计划而非具有约束力的命令权威。EIP-233（Beregszaszi, 2017）通过一个 Meta EIP 框定硬分叉协调，该 EIP 命名分叉代号、激活区块、时间线和所包含的 EIP。该 EIP 本身在 2026 年链尖处于 Stagnant，因此应将其读作流程的形态，而非其当前的治理文件。实际做法以 All Core Devs 执行（ACDE）和共识（ACDC）电话系列运行，大约每两周一次。

Ethereum 上的协议开发者工作流同时也是客户端团队集合。它横跨执行客户端团队（Geth、Nethermind、Besu、Erigon、Reth、ethrex）和共识客户端团队（Lighthouse、Prysm、Teku、Nimbus、Lodestar、Grandine），即 ethereum.org 列出的主网客户端（ethereum.org contributors, 2026b）。每个团队交付一个通过新 EIP 下跨客户端测试网的发布构建。验证者运维者工作流是在分叉激活 epoch 之前部署这些发布构建的任何人。代码块 2 中的八周客户端团队发布提前量窗口吸收了跨客户端协调。八周基础设施提前量窗口并行运行。

Ethereum 后量子路线图（ethereum.org contributors, 2026a）不是单一的签名替换。2026 年 10 月 19 日读取时，它横跨四个量子脆弱领域：共识层 BLS 签名、数据可用性的 KZG 承诺、执行层账户签名，以及 rollup 使用的 ZK 证明系统。其共识层的公开方向将一个基于哈希的验证者签名（leanXMSS）与一个聚合较大签名的最小 zkVM（leanVM）配对。

执行层的签名敏捷性钩子是账户抽象。ERC-4337（Buterin et al., 2021）已经展示了按字节码验证的模式。EIP-8141，即 Frame Transaction（Buterin et al., 2026），将把原生账户抽象引入协议。第 37 章的部署小节记录了 Hegotá 的 Meta EIP 何时将其排入纳入列表，按 EIP-7723 的话说，这一阶段“表明 EIP 有望被纳入，除非出现未预见的问题”（Beiko et al., 2024, 2025）。在原生账户抽象下，各个账户可以在单次协议级迁移之前选择加入后量子验证。2026 年 10 月 19 日，路线图将 Hegotá 定在 2027 年，并将其所有时间线称为“可能变动的估计”（ethereum.org contributors, 2026a）。最终方向由 All Core Devs 流程决定。

Strand 跨链桥案例研究追踪一个 L2 跨链桥升级，从 rollup 侧治理论坛到 L1 激活。Strand 跨链桥是一个合成示例，建模一个通用的乐观 rollup 到 L1 的跨链桥。其激活编排沿用第 40 章的五阶段验证器合约升级（提议、审计、多签批准、激活、过渡窗口），并在其上加入代码块 1 和 2 的跨利益相关方协调。

## <a id="cryptanalysis-three-governance-surface-attack-categories"></a>密码分析：三类治理面攻击

三类攻击为治理面所特有。

第一类是 **治理密钥泄露**。一个被腐化的委员会签名者试图伪造治理投票，或一个在 CRQC 存在后从账本恢复签名密钥的对手。泄露机制是针对账上公钥的 Shor 式攻击，区别于针对加密流量的 HNDL 保密性收集框架。针对经典对手，缓解是阈值策略：Strand 的 5-of-9 委员会在其密钥的同一分享内最多容忍四个被腐化签名者，因为少于五个份额无法签名。针对 CRQC，它一个都不容忍。委员会在账本上一个联合生成的密钥下签名（第 36 章），Shor 恢复该密钥的离散对数，即整个委员会的签名密钥（Komlo &amp; Goldberg, 2020），而无需腐化任何签名者。刷新份额无法撤销已恢复的密钥，因此委员会必须退役联合密钥并用后量子密钥取而代之。

在 SLH-DSA-128s（National Institute of Standards and Technology, 2024b）下，长寿命治理密钥是仅哈希安全的：其不可伪造性依赖底层 PRF 的伪随机性以及底层哈希函数的原像抗性和相关性质，精确的假设集在第 18 章给出。在过渡窗口期间的复合 Schnorr+ML-DSA-65（National Institute of Standards and Technology, 2024a）下，遗留与后量子验证路径并行运行。只有两条路径都返回有效时验证者才接受。通过 Shor 伪造 Schnorr 部分的对手仍必须产生有效的 ML-DSA-65 部分。

第二类是 **利益相关方协调失败**。一个利益相关方组未能及时升级，使网络在仍接受分叉前签名操作码的遗留验证器集合与不接受的后量子验证器集合之间分裂。若验证者运维者工作流落后，分裂体现为链分裂；若基础设施服务提供商工作流落后，则体现为最终用户破坏（浏览器损坏、索引器模式过时、钱包供应商显示错误）。

缓解是代码块 2 的分阶段激活编排。激活区块的选择使得验证者集合更新在提案审查以及经济参与者或客户端团队提前量窗口关闭之后运行。基础设施提前量窗口并行运行，而非阻塞关键路径。第二个缓解是类似于第 40 章验证器合约升级窗口的过渡窗口：遗留与后量子签名操作码在固定的数周期间并行运行，给钱包、浏览器、托管人和落后者迁移的时间。过渡窗口减少应用层破坏；若出块者和验证节点对已激活规则集不一致，它本身并不能消除共识分裂风险，因此它不能取代底层的激活纪律要求。

第三类是 **治理流程操纵**。对手提交一个利用流程缺口的恶意提案：遗漏审计公司委托、审批阈值设得过低、激活窗口穿过低关注期（假期、大型行业会议）。缓解是利益相关方矩阵的审计阶段和多周提案审查窗口。审计阶段强制外部审计员审查提案和参考实现；提案审查窗口强制协议开发者工作流在提案到达批准之前将其呈现给验证者运维者和基础设施服务提供商工作流。

16 周 BIP 提案审查窗口吸收大约四个月度周期的公众审查；12 周 ACD 提案审查窗口吸收大约三个月度周期的论坛电话议程纳入（六个双周周期）。更长的窗口减少但不能消除低关注时点风险：假期、行业会议和市场危机可能跨越数周，仅靠日历长度并不能击败治理流程操纵。

每个类别位于四部分手册中的不同点。治理密钥泄露位于部署阶段，即提案上链之后。利益相关方协调失败位于验证者集合更新窗口，即关键路径分量。治理流程操纵位于提案审查窗口，即批准之前。

## <a id="tradeoffs"></a>权衡

治理面上的四个候选方案在四个轴上权衡：协调节奏、工作流负责人清晰度、回滚可行性和 2026 年链尖的后量子就绪度。

| 候选方案 | 协调节奏 | 工作流负责人清晰度 | 回滚可行性 | 2026 年后量子就绪度 |
| --- | --- | --- | --- | --- |
| Schnorr-secp256k1 基线 | 低（无迁移） | 高（现状） | 高（无升级） | 在 Shor 下被攻破 |
| 复合 Schnorr+ML-DSA-65 | 中（过渡窗口） | 高（并行路径） | 高（去掉后量子部分：无需重新生成密钥，但属于规则放宽，需要同样的激活机制） | 仅过渡；类别 3，结构化格假设 |
| SLH-DSA-128s | 中（一次性替换） | 高（单原语） | 中（通过硬分叉回滚） | 假设置信度高，类别 1 |
| 阈值 ML-DSA | 高（研究级） | 中（组合器不明确） | 低（硬分叉加委员会重新生成密钥） | 研究阶段 |

复合候选方案具有最高的回滚可行性，因为去掉后量子部分会回退到对随复合方案注册的逐签名者 Schnorr 密钥的经典 5-of-9 多签，无需重新生成密钥也无需新原语。它仍是共识规则变更。接受没有有效 ML-DSA-65 部分的投票会放宽接受规则，因此它是硬分叉，除非引入复合方案的激活已经授权了回退；而一个逐节点去掉该部分的委员会会恰好在该部分所保护的投票上分裂。放弃的安全就是后量子部分本身：仅 Schnorr 接受可被 CRQC 伪造。SLH-DSA-128s 在 2026 年链尖具有最高的后量子置信度。其仅哈希的不可伪造性依赖 PRF 伪随机性以及底层哈希函数的原像抗性和相关性质（第 18 章），不依赖诸如离散对数或 LWE 的结构化假设。

两者并非同一 NIST 安全类别。FIPS 205（National Institute of Standards and Technology, 2024b）将 SLH-DSA-128s 置于类别 1，而 FIPS 204（National Institute of Standards and Technology, 2024a）将 ML-DSA-65 置于类别 3。本章选择 SLH-DSA-128s 是保守假设选择，而非同类别选择。若要在 ML-DSA-65 的类别 3 水平选择基于哈希的参数集，则应改用 SLH-DSA-192s，其大小为 16,224 字节而非 7,856 字节，签名预算大约大两倍。

阈值 ML-DSA 在 2026 年链尖是研究级的。按第 39 章，阈值组合器对 SLH-DSA 是开放问题；对 FALCON 存在一个已发布并基准测试但无共识部署的协议（Garg et al., 2026）；ML-DSA 组合器存在于已发表提案中，但尚未部署于生产链。第 39 章“按验证者集合字节预算选择候选方案”一节载有它与 SLH-DSA-128s 之间的字节预算权衡。其回滚一栏标为低，原因并非有状态性。阈值委员会在 M-of-N 委员会注册 N 个独立公钥的位置注册一个联合生成的公钥。仅此并不强制重新生成密钥。一个保留其 Schnorr 联合密钥和份额的委员会可以通过一次授权回退的分叉回滚任一路径，无需新密钥；而一个退役了它们的委员会在任一路径上都需要新密钥。该行的重新生成密钥假设阈值切换退役了它们，而 SLH-DSA-128s 行假设它们被保留。FROST（Komlo &amp; Goldberg, 2020）是典型的经典 Schnorr 阈值先例。第 39 章涵盖其通过底层 ECDLP 继承的 Shor 脆弱性以及后量子类似物的开放状态。

长寿命治理密钥的保守假设偏好是 SLH-DSA-128s。SLH-DSA 没有阈值变体：按第 39 章，阈值组合器是开放研究问题。Strand 的治理面如今是 5-of-9 Schnorr 阈值签名（第 36 章），因此它交付一个聚合签名。下文每条后量子路径都失去该聚合，并为每个投票签名者交付一个签名。

| 每票载荷 | 签名材料 | 加上新传输的公钥 |
| --- | --- | --- |
| 今天的 Schnorr-secp256k1，一个聚合签名 | 64 B | 64 B |
| 复合 Schnorr+ML-DSA-65，五个签名者 | $5 \times (64 + 3{,}309) = 16{,}865$ B | $16{,}865 + 5 \times 1{,}952 = 26{,}625$ B |
| SLH-DSA-128s，五个签名者 | $5 \times 7{,}856 = 39{,}280$ B | $39{,}280 + 5 \times 32 = 39{,}440$ B |

右列假设逐签名者 Schnorr 密钥在引入复合方案时注册，因为阈值委员会只注册一个密钥。它还假设每票内联携带其签名者的后量子密钥，因此这些就是它新增的密钥。改为内联携带每个验证密钥，会使 Schnorr 行变为 96 B，复合行变为 $5 \times (64 + 3{,}309 + 32 + 1{,}952) = 26{,}785$ B，多 160 字节，而 SLH-DSA 行保持不变，因为它没有经典分量。签名大小是 ML-DSA-65 的 FIPS 204 值（National Institute of Standards and Technology, 2024a）和 SLH-DSA-128s 的 FIPS 205 值（National Institute of Standards and Technology, 2024b）。32 字节 Schnorr 密钥与 64 字节签名是 BIP-340 的值（Wuille et al., 2020）。

因此，过渡窗口期间的字节预算偏好是复合 Schnorr+ML-DSA-65：无论是否内联密钥，它都小于 SLH-DSA-128s 替代方案，且两者具有相同的逐票节奏。两者都是今天阈值 Schnorr 聚合所交付 64 字节的数百倍，而这一差距有两个因素而非一个。失去聚合乘以 5，即签名者数量。原语对 3,373 字节复合签名再乘以 52.7，对 7,856 字节 SLH-DSA 签名乘以 122.8，各自相对于 Schnorr 的 64 字节。

两种偏好之间的选择是治理委员会作出的姿态决策，而非本章强加的原语决策。优先考虑回滚可行性高于后量子置信度的委员会选择复合方案。优先考虑后量子置信度高于字节预算的委员会选择 SLH-DSA-128s。

## <a id="where-part-vii-ends-and-the-book-closes"></a>第七部分在哪里结束、本书在哪里收束

第七部分像第六部分拆解一个证明系统那样拆解了一条链。第 36 章设定了分类法：一条虚构链上的五个密码学表面，每个都有自己的原语、自己的 $X$、自己的 $Y$，以及相同的 $Z$。随后五章各迁移一个表面。第 37 章处理每次花费的交易签名，第 38 章处理钱包派生，第 39 章处理共识证明，第 40 章处理链上验证器合约，本章处理治理投票。

第四部分构建的内容在其中任何地方都不是候选方案。第七部分没有任何一章为任何表面提议 McEliece、HQC、SQIsign、UOV、MAYO 或 SNOVA，这延续了第 24 章做出的交接，当时它记录第五部分也不部署它们中的任何一个。一条链迁移到基于格和基于哈希的签名（第二和第三部分构建的两个家族），或迁移到其中之一与其所取代的经典原语的复合方案。

跨越六章移动的是硬性约束所在的位置，它稳步远离原语。在交易面上是吞吐量，第 37 章建模 Bitcoin 上 12.7 倍的下降。在钱包面上是一个没有任何候选方案具备的性质，因为第 38 章表明 BIP-32 的仅公钥子密钥派生无法在替换后存活。在共识面上是失去 BLS 聚合带来的 26,452 倍字节税，即每个验证者一个完整签名。第 39 章表明，其下方的底线是签名方案从不触及的参与位图，这就是为什么即使阈值 ML-DSA 的归一化载荷下限也位于 BLS 载荷的 1.03 倍而非更低。在验证器面上是每证明 gas 税，EIP-7825 的上限排除了单笔交易中的字节码 SHAKE-256 验证器（第 40 章）。在这个面上是一个日历：建模的 Ethereum 周期上为 24 周，建模的 Bitcoin 周期上为 46 周，而这些周中没有一周花在密码学上。

这也是本书以及这一部分的弧线。第 01 章用三个项提出 Mosca 不等式，并为每一项指定拥有者：$X$ 属于数据拥有者，$Y$ 属于组织，而 $Z$ 不属于任何人。第二、三、四部分构建了使 $Y$ 有限的那些原语，因为没有目的地的迁移没有时长。第五部分将 $Y$ 变成一个单个组织可以运行和审计的计划。第六和第七部分随后为两个已部署领域测量 $X$ 和 $Y$。最后一部分的最后一个表面正是这种归属破裂之处：公链没有组织，因此其 $Y$ 是一个跨越无人拥有的各方的协调窗口。本章中的三个工作流之所以存在，是因为那个拥有者必须被发明出来。

$Z$ 是本书开始的地方，也是它停下的地方。第 01 章说无法为 CRQC 指定可靠的到达日期，此后四十章中没有任何内容改变这一点。本章中的每个数字都以某个情景为条件，而三个情景是选定的而非测量的。本书反而能提供的是另外两项。$X$ 你可以从自己的数据中读出。$Y$ 你现在可以估计，因为你知道你将迁移到什么，以及大致代价。这足以开始，而开始是不等式中唯一受你控制的部分。

## <a id="exercises"></a>练习

**练习 1（计算）**。计算某一声明链的跨利益相关方激活窗口（以周计）。假设一条链具有以下协调周期：20 周提案审查窗口、12 周经济参与者提前量窗口、6 周验证者集合更新窗口、10 周并行运行的基础设施提前量窗口。说明激活窗口总周数并转换为分数年数字。将结果与参考 Ethereum 硬分叉（12 + 8 + 4 = 24 周）比较，并指出主导分量。

**练习 2（计算）**。为一个后量子提案草拟 Bitcoin BIP 流程。采用 Bitcoin 案例研究列出的六个阶段，从 bitcoin-dev 草案到跨经济参与者的激活。对每个阶段，说明本章利益相关方矩阵中的工作流负责人，以及结束该阶段的一行交付物描述。链上钩子是 BIP-360 P2MR（Pay-to-Merkle-Root）（Beast et al., 2024）：按第 37 章地址格式小节的记录说明其状态，以及该状态将其置于哪个阶段。解释它是一个通过移除 Taproot 密钥路径缓解长暴露量子风险的软分叉提案。将其与后来的后量子签名操作码提案区分开，后者 BIP-360 并未规定，将是一个单独的 BIP。

**练习 3（开放题）**。将三利益相关方分类法应用到一个声明的 rollup 或 L2 跨链桥。选择一个具名系统（一个第二层 rollup、一个跨链桥、一个验证者聚合服务），并将后量子迁移分解为三个工作流（协议开发者、验证者运维者、基础设施服务提供商）。对每个工作流，说明以周计的节奏以及结束该工作流对激活贡献的交付物。

**练习 4（计算）**。在给定代码块 2 的利益相关方协调节奏下，为 $Z = 9$ 的 Strand 治理面论证一个治理轮换节奏。使用第 36 章夹具的 Strand 锚点 $X = 4$、$Y = 3$。按第三个内嵌代码块计算带符号裕度 $X + Y - Z$、安全窗口和推荐节奏。验证代码块 2 的跨利益相关方激活窗口适合安全窗口。指出该节奏在不强制投票之间轮换的情况下所吸收的逐利益相关方动作。

**练习 5（开放题）**。将治理迁移映射到第 30 章的四阶段计划（发现、第一波、广泛推出、迁移结束），并为每个阶段从本章利益相关方矩阵指定工作流负责人。说明结束每个阶段的交付物以及允许该阶段进入下一阶段的门控标准。迁移结束的交付物是遗留 Schnorr-secp256k1 验证器操作码的停用。指出允许这最后阶段的门控标准。

这些练习的完整解答与编辑说明见[附录 D 第 41 章](../appendix-d-solutions/ch41)。另有一条独立轨道，面向重建而非阅读：包 `exercises/ch41-governance` 将本章教授的每个函数替换为桩。运行 `PQC_IMPL=exercises pytest tests/ch41`，将你的版本对照证明参考实现的测试套件进行评分。

## <a id="references"></a>参考文献

- <a id="bib-bip360"></a>Beast, H., Heilman, E., &amp; Foxen Duke, I. (2024). *BIP-360: Pay-to-Merkle-Root (P2MR)*. Bitcoin Improvement Proposal (Draft). [https://github.com/bitcoin/bips/blob/master/bip-0360.mediawiki](https://github.com/bitcoin/bips/blob/master/bip-0360.mediawiki)
- <a id="bib-eip7723"></a>Beiko, T., Stokes, A., Dietrichs, A., Nixo, &amp; Jayanthi, P. (2024). *EIP-7723: Network Upgrade Inclusion Stages*. Ethereum Improvement Proposal (Meta; Last Call). [https://eips.ethereum.org/EIPS/eip-7723](https://eips.ethereum.org/EIPS/eip-7723)
- <a id="bib-eip8081"></a>Beiko, T., Stokes, A., Dietrichs, A., Nixo, &amp; Jayanthi, P. (2025). *EIP-8081: Hardfork Meta - Hegotá*. Ethereum Improvement Proposal (Meta; Draft). [https://eips.ethereum.org/EIPS/eip-8081](https://eips.ethereum.org/EIPS/eip-8081)
- <a id="bib-eip233"></a>Beregszaszi, A. (2017). *EIP-233: Formal process of hard forks*. Ethereum Improvement Proposal (Meta, Stagnant). [https://github.com/ethereum/EIPs/blob/master/EIPS/eip-233.md](https://github.com/ethereum/EIPs/blob/master/EIPS/eip-233.md)
- <a id="bib-eip8141"></a>Buterin, V., lightclient, Lange, F., Weiss, Y., Forshtat, A., Tirosh, D., Nacson, S., Chiang, D., Wahrstätter, T., &amp; Vlachakis, S. (2026). *EIP-8141: Frame Transaction*. Ethereum Improvement Proposal (Draft). [https://eips.ethereum.org/EIPS/eip-8141](https://eips.ethereum.org/EIPS/eip-8141)
- <a id="bib-erc4337"></a>Buterin, V., Weiss, Y., Tirosh, D., Nacson, S., Forshtat, A., Gazso, K., &amp; Hess, T. (2021). *ERC-4337: Account Abstraction Using Alt Mempool*. Ethereum Request for Comments / EIP. [https://eips.ethereum.org/EIPS/eip-4337](https://eips.ethereum.org/EIPS/eip-4337)
- <a id="bib-ethroadmapfutureproofing"></a>ethereum.org contributors. (2026a). *A more secure Ethereum*. Ethereum Foundation roadmap page. [https://ethereum.org/roadmap/security/](https://ethereum.org/roadmap/security/)
- <a id="bib-ethereumorgnodesclients2026"></a>ethereum.org contributors. (2026b). *Nodes and clients*. ethereum.org developer documentation. [https://ethereum.org/developers/docs/nodes-and-clients/](https://ethereum.org/developers/docs/nodes-and-clients/)
- <a id="bib-gargescuderopolychroniadoutakahashiwang2026"></a>Garg, R., Escudero, D., Polychroniadou, A., Takahashi, A., &amp; Wang, X. (2026). *Thresholdizing Standardized FALCON Signatures*. IACR ePrint 2026/1300. [https://eprint.iacr.org/2026/1300](https://eprint.iacr.org/2026/1300)
- <a id="bib-komlogoldberg2020"></a>Komlo, C., &amp; Goldberg, I. (2020). FROST: Flexible Round-Optimized Schnorr Threshold Signatures. *Selected Areas in Cryptography - SAC 2020*, *12804*, 34–65. [https://doi.org/10.1007/978-3-030-81652-0\_2](https://doi.org/10.1007/978-3-030-81652-0_2)
- <a id="bib-bip3"></a>Murch. (2025). *BIP-3: Updated BIP Process*. Bitcoin Improvement Proposal (Process, Deployed). [https://github.com/bitcoin/bips/blob/master/bip-0003.md](https://github.com/bitcoin/bips/blob/master/bip-0003.md)
- <a id="bib-nist_fips204"></a>National Institute of Standards and Technology. (2024a). *FIPS 204: Module-Lattice-Based Digital Signature Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.204](https://doi.org/10.6028/NIST.FIPS.204)
- <a id="bib-nist_fips205"></a>National Institute of Standards and Technology. (2024b). *FIPS 205: Stateless Hash-Based Digital Signature Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.205](https://doi.org/10.6028/NIST.FIPS.205)
- <a id="bib-shor1994"></a>Shor, P. W. (1994). Algorithms for quantum computation: discrete logarithms and factoring. *Proceedings of the 35th Annual Symposium on Foundations of Computer Science (FOCS)*, 124–134. [https://doi.org/10.1109/SFCS.1994.365700](https://doi.org/10.1109/SFCS.1994.365700)
- <a id="bib-bip340"></a>Wuille, P., Nick, J., &amp; Ruffing, T. (2020). *BIP-340: Schnorr Signatures for secp256k1*. Bitcoin Improvement Proposal. [https://github.com/bitcoin/bips/blob/master/bip-0340.mediawiki](https://github.com/bitcoin/bips/blob/master/bip-0340.mediawiki)

---

**← 上一页：** [第 40 章：ZK rollup 的量子威胁](ch40-zk-rollups-under-quantum) ｜ **下一页：** [附录 A：术语表](../appendices/appendix-a-glossary) →

[返回 Part 索引](index) ｜ [返回总目录](../index)

*最后更新：2026 年 10 月 21 日*
