---
title: Chapter-30-Running-a-PQ-Migration-Program
parent: Part-5-Migration-and-Deployment
---

# <a id="_top"></a>第 30 章：运行后量子迁移计划

[首页](../index) › [第五部分：迁移与部署](index) › 第 30 章：运行后量子迁移计划

## 本页目录

- [五接触点计划](#the-five-touchpoint-program)
- [背景：时间线与 PQRA 评分标准](#context-timelines-and-the-pqra-rubric)
- [四阶段计划](#the-program-in-four-phases)
  - [发现与评估（2025-2028）](#discovery-and-assessment-2025-2028)
  - [第一波部署（2028-2031）](#first-wave-deployment-2028-2031)
  - [广泛推广（2031-2035）](#broad-rollout-2031-2035)
  - [迁移收尾与经典算法弃用（2035+）](#end-of-migration-and-classical-deprecation-2035)
- [区块链接触点与计划](#blockchain-touchpoints-and-the-program)
- [计划级风险](#program-level-risks)
- [权衡](#tradeoffs)
- [第五部分的终点与第六部分的起点](#where-part-v-ends-and-part-vi-picks-up)
- [练习](#exercises)
- [参考文献](#references)

发布后量子迁移是一项计划，而非一个项目。单个 TLS 端点一旦其栈支持混合组且推广信号成立就可以迁移（第 28 章）。CA 层级无法这样安排，因为退役其经典链要等待客户端群体（第 29 章）。整个组织需要数年时间迁移，涉及每个接触密码学的团队，并受外部截止日期约束。第 30 章是第五部分的项目管理收尾。输入是第 25 章的五接触点 CBOM、第 26 章的敏捷策略、第 27 章的混合构造，以及第 28 章和第 29 章的动手迁移。输出是一份可度量的、多年期发布计划。

外部锚点是 NCSC 的 2025 迁移时间线（UK National Cyber Security Centre, 2025）、欧盟为其成员国制定的协调路线图（NIS Cooperation Group, 2025）、针对美国国家安全系统的 CNSA 2.0（US National Security Agency, 2022, 2026），以及针对美国民用联邦系统的第 14412 号行政命令（2026 年 6 月）及其实施备忘录 OMB M-26-15（Office of Management and Budget, 2026; The White House, 2026）。下文“背景：时间线与 PQRA 评分标准”一节说明了每份文件适用范围和时点。CNSA 2.0 通常不约束非 NSS 商业部署（该套件名为“Commercial National Security Algorithm Suite”，但强制要求针对的是国家安全系统）。一些商业计划仍将其日期作为参照点。

评估骨干是 Encryptorium 后量子就绪评估（Encryptorium Post-Quantum Readiness Assessment, PQRA），一份免费的七领域评分标准，用于评估组织迁移的就绪程度（Encryptorium, 2026）。本章将其调整为对第 25 章清单中的接触点进行评分和排序。Encryptorium 既发布该评分标准，也发布本书。任何等效的加权评估在下文中都能起到相同作用。本章的运维工具位于 [`solutions/ch30-migration-program/`](https://github.com/Encryptorium/book-of-pqc-code/tree/main/solutions/ch30-migration-program)。

## <a id="the-five-touchpoint-program"></a>五接触点计划

第 25 章的 CBOM 记录了五个接触点：`tls_endpoint_api`、`jwt_signing` 和 `password_hashing`，以及 `webhook_hmac` 和 `blockchain_validator_sig`。第 28 章落地了 `tls_endpoint_api` 向 TLS 1.3 配合 X25519MLKEM768 的迁移。第 29 章落地了 `jwt_signing` 从 RS256 向 Ed25519+ML-DSA-65 复合签名的迁移。`password_hashing` 和 `webhook_hmac` 仅受 Grover 影响而非受 Shor 影响，因此在当前参数下两者都保留了对量子攻击的裕度，并被排入第一波之后的广泛推广。`blockchain_validator_sig` 是受 Shor 影响的 Layer-1 链运营者密钥。其第一波操作手册不在第 28 / 第 29 章的 Web 与 PKI 范围内：第 37 章涵盖 L1 交易签名迁移，第 39 章涵盖共识与质押签名工作。固件签名位于相邻的设备群中，是尾巴最长的关注点：固件密钥是部署中寿命最长的密钥之一。

此时计划的问题不是使用哪种算法。第 27-29 章已经回答了这一点。问题是如何安排剩余工作，以便按时达成 NCSC 的 2028 发现与评估里程碑，在其 2031 第一波里程碑落地时最高优先级的接触点已完成迁移，并在其 2035 窗口关闭时经典链已退役。计划需要命名阶段、可由外部审计者检查的退出标准、可批准阶段门控的治理结构，以及带有缓解措施负责人的风险登记册。

## <a id="context-timelines-and-the-pqra-rubric"></a>背景：时间线与 PQRA 评分标准

外部边界由四条司法辖区赛道的政策文件设定：英国 NCSC 时间线、欧盟协调路线图、美国国家安全系统赛道（CNSA 2.0）以及美国民用联邦赛道（第 14412 号行政命令及 OMB M-26-15）。计划要确定哪份文件对其具有约束性义务（若有），并将其他文件视为参照点。

| 文件 | 适用于 | 里程碑 |
| --- | --- | --- |
| NCSC 2025 时间线 (UK National Cyber Security Centre, 2025) | 英国组织 | 2028 年盘点与发现；2031 年高优先级迁移；2035 年全面过渡 |
| NIS Cooperation Group 路线图，2025 年 6 月 (NIS Cooperation Group, 2025) | 欧盟成员国，针对公共行政和关键基础设施 | 2026 年 12 月 31 日初步措施与初期国家路线图；2030 年 12 月 31 日高风险用例完成过渡；2035 年 12 月 31 日中风险用例，低风险用例尽可能完成 |
| CNSSP 15 / NSA FAQ v2.2，2026 年 10 月 (US National Security Agency, 2026) | 美国国家安全系统 | 2027 年 1 月 1 日新采购；2030 年 12 月 31 日淘汰；2031 年 12 月 31 日强制使用；NSM-10 2035 NSS 目标 |
| NSA CNSA 2.0 咨询，2022 年 9 月 (US National Security Agency, 2022) | 美国 NSS，按资产类别 | 2030 年软件/固件签名与传统网络；2033 年 Web/云、操作系统及包括大型 PKI 在内的细分设备 |
| 第 14412 号行政命令与 OMB M-26-15，2026 年 6 月 (Office of Management and Budget, 2026; The White House, 2026) | 美国民用联邦系统，国家安全系统除外 | 2030 年 12 月 31 日高价值资产和高影响系统的密钥建立；2031 年 12 月 31 日数字签名；至 2035 年共五个阶段 |

CNSA 2.0 占据两行，因为其 NSS 范围的门槛与按类别的独占使用规划日期来自不同文件：2026 年 10 月的 FAQ 载有第一组，并未重述第二组，后者出自 2022 年 9 月的咨询。第一组的门槛通过 CNSSP 15 约束 NSS，受该政策规定的例外与豁免约束，而其 2035 年条目是该政策所述目标而非进一步的门槛（Committee on National Security Systems, 2024, para. 18）。两组通常都不约束非 NSS 商业部署，尽管一些商业计划将其作为参照点采用。

NCSC 这一行是国家指导而非法律强制。该指导提出英国产业、政府和监管机构可以遵循的“指示性时间线”，并将 2028、2031 和 2035 描述为所有组织“应努力实现”的“关键目标日期”（UK National Cyber Security Centre, 2025）。它主要面向大型组织、关键国家基础设施运营者以及拥有定制 IT 的组织，但也表示核心时间线对所有组织相关。如果英国计划在这些日期上承担硬性义务，该义务来自部门监管机构或合同，而非该指导。下文的风险登记册正是解决这一点的场所。

欧盟这一行是推荐时间线而非法律强制。它是 NIS Cooperation Group 后量子密码学工作流的首份交付物，“一份面向成员国的首份高层次文件”（NIS Cooperation Group, 2025 第 1 节）。公共行政和其他关键基础设施，尤其是《NIS 2 指令》范围内的实体，“应参照”它（NIS Cooperation Group, 2025 第 3.1 节）。NIS 2 是欧盟指令，要求其范围内实体采取网络安全风险管理措施，包括关于使用最先进密码学的措施（NIS Cooperation Group, 2025 第 1 节）。其 2030 里程碑涵盖高风险用例，此后按路线图的措辞，量子脆弱的公钥机制“不得单独使用”，其 2035 里程碑将该规则扩展到中风险用例（NIS Cooperation Group, 2025 第 4.1 节）。

美国民用联邦这一行合并了两份文件。其 2030 和 2031 日期出自行政命令。该命令指示 OMB 发布指导，要求各机构在这些日期前将其高价值资产和高影响系统迁移到后量子密钥建立和签名（The White House, 2026 第 4(b) 节）。

OMB M-26-15 实施该命令，并将迁移本身表述为一项义务。各机构“必须执行优先排序的迁移”，其“目标是在 2030 年 12 月 31 日前尽可能缓解量子风险”（Office of Management and Budget, 2026 第 3.A 节）。它们还必须在备忘录日期起 120 天内提交迁移计划，并与 NIST IR 8547 对齐，该计划“应”分五个阶段运行（Office of Management and Budget, 2026 第 3.D 节）。第五阶段是有条件的：它“应着重于到 2035 年完成剩余系统的迁移，并考虑风险评估和商业产品的可用性”（Office of Management and Budget, 2026 第 3.D 节）。

四份 NIST 文件提供了计划所处工作的技术框架。NIST IR 8547 指出了量子脆弱标准和产品与服务将需要过渡到的抗量子标准（Moody et al., 2024）。其初始公开草案（2024 年 11 月，截至 2026 年 10 月 19 日仍为现行）提议在 2030 年后弃用 112 位安全的量子脆弱签名和密钥建立（RSA-2048、2048 位有限域 Diffie-Hellman 和 224 位椭圆曲线），并在 2035 年后禁止所有量子脆弱公钥算法。128 位或以上的参数集（包括 P-256 和 Ed25519）在 2035 后直接进入禁止状态，没有弃用阶段。它是一份过渡规划报告而非发现指南，这正是第 25 章所作的区分。

NIST CSWP 39 提供了构建密码敏捷性的策略与实践（Barker et al., 2025）。对于密钥生命周期和密码周期决策，计划依赖 NIST SP 800-57 第 1 部分第 5 修订版（Barker, 2020）。对于后量子弃用框架，它依赖 NIST IR 8547 以及 SP 800-131A 第 3 修订版初始公开草案（2024 年 10 月）（Barker &amp; Roginsky, 2024），而不是 SP 800-131A 第 2 修订版（2019 年 3 月，早于 FIPS 203/204/205 标准）（Barker &amp; Roginsky, 2019）。

评估标准是 Encryptorium PQRA v1.0，一份七领域加权问卷，每个问题按 1-5 成熟度计分，并汇总为四个总体风险类别（Critical、High、Moderate、Low）（Encryptorium, 2026）。七个领域及其权重是：

| 领域 | 权重 |
| --- | --- |
| 盘点 | 20% |
| 迁移就绪度 | 20% |
| 数据敏感性 | 15% |
| 供应商与供应链 | 15% |
| 标准合规 | 10% |
| 时间线与紧迫性 | 10% |
| 治理与政策 | 10% |

盘点与迁移就绪度权重最高，因为用 PQRA 的话说，它们是“两个最具可操作性的维度：知道自己拥有什么，并能够改变它”（Encryptorium, 2026 第 46 页）。PQRA 称这些权重是“对大多数组织而言合理的默认值”，特定行业可能需要改动（Encryptorium, 2026 第 51 页）。PQRA 本身评估一个组织：每个领域的成熟度分数以及映射到风险类别的加权总分。第 30 章将同样的七领域评分标准按接触点而非按组织应用，因此 CBOM 汇总可以在一个组织内对接触点排序。按接触点使用是一种改编，并非 PQRA 自身的范围。

## <a id="the-program-in-four-phases"></a>四阶段计划

计划使用四个锚定到 NCSC 2025 里程碑的阶段。每个阶段都有命名的输入、命名的输出，以及计划负责人在推进门控前可以验证的退出标准。这些阶段映射到上面表格中的两条 CNSA 2.0 时间线：NSS 范围的采购、淘汰和强制使用门槛（US National Security Agency, 2026），以及按类别的独占使用规划日期（US National Security Agency, 2022）。商业部署可以压缩或延长阶段，但退出标准会保留。

图 30.1 展示如何确认接触点的当前阶段，并识别 NCSC 目标日期或 CNSA 截止日期是否是其退出的约束性条件。其标记的日期取自上下文表的 NCSC 和 CNSA 2.0 行。CNSSP 15 的强制使用日期有自己单独的标记，因为它与 NCSC 的 2031 里程碑同年，且来自不同文件。

![NCSC 2025 / CNSA 2.0 锚点上的计划阶段。](../figures/ch30-fig1.svg)

*图 30.1. 对照约束性日期确认接触点的当前阶段。黄色虚线标记 NCSC 2025 里程碑，紫色虚线标记 CNSA 2.0 咨询的按类别独占使用规划日期。紫色菱形标记 CNSSP 15 的强制使用日期，即 2031 年 12 月 31 日，与 NCSC 的 2031 里程碑同年。每行的绿色标记是该行所记录范围（对 `tls_endpoint_api` 而言是密钥建立而非认证）的计划退出，位于下一条虚线之前即为按计划。*

### <a id="discovery-and-assessment-2025-2028"></a>发现与评估（2025-2028）

该阶段的职责是产出一份排序好的优先级列表。输入：源代码、部署配置、HSM 目录、第三方集成。输出：按第 25 章的 CycloneDX CBOM、PQRA 评分表、为每个接触点指定的负责人，以及驱动第一波资源分配的优先级排序列表。退出标准：范围内每个资产环境的 CBOM 完整、PQRA 在七个领域完成评分、每个接触点均已分配负责人。

CBOM 承载第 25 章的量子状态与暴露轴。有两个条目例外：`tls_endpoint_api` 和 `jwt_signing`，它们在第 28 章和第 29 章完成迁移，携带的状态是针对那些章节所迁移角色而评估的，正如代码块 1 之后的汇总讨论所解释。因此代码块 1 在**残余快照**上运行，即那两次迁移之后的 CBOM，第一波一节对此有说明。第 25 章的 CBOM 将这两个条目都记录为 `vulnerable`。PQRA 增加七领域就绪度分数。优先级汇总将它们组合起来。脆弱的接触点在量子乘数上得 3，仅受 Grover 影响的接触点得 1，量子安全接触点得 0。公开暴露使乘数翻倍。某领域的就绪度差距为 `(5 - score) * weight`。求和覆盖全部七个 PQRA 领域。就绪度满分 5 对差距贡献零。

```python
# Block 1: pedagogical slice of migration_program.risk_rollup.migration_urgency (stdlib only).
# The score ranks quantum migration urgency, not general operational risk; a
# quantum-safe touchpoint can still have weak ownership, telemetry, or rollback
# discipline that this rollup does not measure.
QUANTUM_MULT = {"vulnerable": 3, "grover-only": 1, "quantum-safe": 0}
EXPOSURE_MULT = {"public": 2, "internal": 1}


WEIGHTS = {
    "inventory": 0.20,
    "data_sensitivity": 0.15,
    "standards_compliance": 0.10,
    "migration_readiness": 0.20,
    "vendor_supply_chain": 0.15,
    "timeline_urgency": 0.10,
    "governance_policy": 0.10,
}


CBOM = [
    {"name": "tls_endpoint_api", "quantum_status": "quantum-safe",
     "exposure": "public", "readiness": {d: 5 for d in WEIGHTS}},
    {"name": "jwt_signing", "quantum_status": "quantum-safe",
     "exposure": "internal", "readiness": {d: 5 for d in WEIGHTS}},
    {"name": "password_hashing", "quantum_status": "grover-only",
     "exposure": "internal",
     "readiness": {"inventory": 4, "data_sensitivity": 2,
                   "standards_compliance": 4, "migration_readiness": 3,
                   "vendor_supply_chain": 4, "timeline_urgency": 3,
                   "governance_policy": 4}},
    {"name": "webhook_hmac", "quantum_status": "grover-only",
     "exposure": "internal",
     "readiness": {"inventory": 4, "data_sensitivity": 3,
                   "standards_compliance": 4, "migration_readiness": 4,
                   "vendor_supply_chain": 4, "timeline_urgency": 4,
                   "governance_policy": 4}},
    {"name": "blockchain_validator_sig", "quantum_status": "vulnerable",
     "exposure": "public",
     "readiness": {"inventory": 4, "data_sensitivity": 2,
                   "standards_compliance": 1, "migration_readiness": 1,
                   "vendor_supply_chain": 2, "timeline_urgency": 1,
                   "governance_policy": 2}},
]


def migration_urgency(touchpoints, weights):
    scored = []
    for t in touchpoints:
        qm = QUANTUM_MULT[t["quantum_status"]]
        em = EXPOSURE_MULT[t["exposure"]]
        gap = sum((5 - t["readiness"][d]) * w for d, w in weights.items())
        scored.append((t["name"], qm * em * gap))
    scored.sort(key=lambda item: (-item[1], item[0]))
    return scored


for name, score in migration_urgency(CBOM, WEIGHTS):
    print(f"{name:<24} {score:.2f}")
# ==> blockchain_validator_sig 18.00
# ==> password_hashing         1.60
# ==> webhook_hmac             1.15
# ==> jwt_signing              0.00
# ==> tls_endpoint_api         0.00
```

本章打印的每个 Python 代码块也是配套仓库中 `chapter-code/ch30/` 下的独立文件，每块一个文件。[附录 C](../appendices/appendix-c-environment-setup) 介绍了克隆与环境。

该汇总评定的是量子迁移紧迫性，而非一般运营风险。记录为量子安全的接触点在该轴上得零。所有权薄弱、遥测或回滚纪律仍应属于单独的运营风险登记册。在此汇总下，第 28 章和第 29 章迁移的两个接触点得零。它们的状态记录了那些章节完成的角色——`tls_endpoint_api` 的混合密钥建立和 `jwt_signing` 的复合签名——来自对这些构造的评估，而非第 25 章的族查找。对于 TLS 端点，该状态涵盖针对“先收集、后解密”的被记录会话，但不涵盖认证：证书链仍是经典的，需要自己的迁移。退役两个接触点的经典半部分迁移后阶段的工作。

`blockchain_validator_sig` 落在 18.00，主导优先列表：一个受 Shor 影响的公开接触点对照其就绪度差距得到 `quantum_mult * exposure_mult = 6`。就绪度分数反映链尖 2026（第 36 章定义的日期）的部署差距，而非标准差距。FIPS 204 标准化了 ML-DSA（National Institute of Standards and Technology, 2024b），但主要链仍缺乏针对后量子交易或共识签名的最终协议配置档案、激活规则、验证者与钱包客户端发布，以及经治理批准的迁移路径。其第一波操作手册在第 37 章（L1 交易签名迁移）和第 39 章（共识与质押签名工作）中，时间线与第 28 章和第 29 章的工作不同。

两个仅受 Grover 影响的接触点在应用侧承担其余优先级。`password_hashing` 排名高于 `webhook_hmac`，因为其七个就绪度分数中有三个更低：数据敏感性（2 而非 3）、迁移就绪度（3 而非 4）以及时间线紧迫性（3 而非 4）。在默认权重下，这三个差距分别增加 0.15、0.20 和 0.10，汇总差值为 0.45。

`password_hashing` 在此承载所示的迁移紧迫性排名，但实践中的密码哈希安全主要由密码熵、盐唯一性、内存硬度、在线速率限制、泄露响应和凭据填充控制主导。这些控制不在本汇总之内，因此相对于 Shor / Grover 轴，迁移紧迫性分数低估了现实世界的密码哈希风险。

### <a id="first-wave-deployment-2028-2031"></a>第一波部署（2028-2031）

第一波从发现阶段取得排名最高的公开脆弱条目，并将每一条路由到相关领域的操作手册。Web 和 PKI 接触点遵循第 28 章和第 29 章；区块链验证者与共识签名密钥遵循后面的第 37 章和第 39 章操作手册。代码块 1 的残余快照在该阶段内取得：`tls_endpoint_api` 和 `jwt_signing` 的迁移作为第一波范例在第 28 章和第 29 章执行，这就是两者在汇总中都得 0.00 的原因。运行示例中残余的第一波优先级是 `blockchain_validator_sig`，其实现操作手册推迟到第 37 章（L1 交易签名迁移）和第 39 章（共识与质押签名工作），而非第 28 / 第 29 章的 Web 与 PKI 范围。

输入：发现阶段的优先列表、作为工作流结构的六个第 26 章架构领域，以及组织对 NCSC 2031 里程碑的授权。输出：已迁移的接触点、回滚演练报告、更新的 CBOM，以及相对于 PQRA 分数的差值。退出标准：公开脆弱接触点已迁移、JWT 签名已迁移、回滚演练已完成。

阶段门控检查刻意是机械式的。一条门控记录将每项标准在满足时映射为 `True`。检查器按定义顺序报告缺失标准，以便运行手册按序处理。下面的记录是示例性的：一个仅剩回滚演练未完成的门控，而运行示例尚未达到该状态。第一项标准涵盖 `blockchain_validator_sig`（一个公开脆弱接触点），因此在该密钥由第 37 章和第 39 章的工作完成迁移之前，它保持未满足。只要 `tls_endpoint_api` 的证书链仍是经典的，它也保持未满足：该接触点记录的状态涵盖密钥建立，而非认证。

```python
# Block 2: pedagogical slice of migration_program.phase_gate.check (stdlib only).
PHASE_EXIT_CRITERIA = {
    "discovery": (
        "cbom_complete", "pqra_scored", "owners_assigned",
    ),
    "first-wave": (
        "public_vulnerable_migrated", "jwt_signing_migrated",
        "rollback_drill_completed",
    ),
    "broad-rollout": (
        "remaining_vulnerable_migrated",
        "composite_client_adoption_above_threshold",
        "work_stream_reports_green",
    ),
    "end-of-migration": (
        "classical_retired", "pq_only_mode",
        "post_migration_review_signed",
    ),
}


def check(phase, record):
    if phase not in PHASE_EXIT_CRITERIA:
        raise ValueError(f"unknown phase: {phase!r}")
    criteria = PHASE_EXIT_CRITERIA[phase]
    missing = tuple(c for c in criteria if record.get(c) is not True)
    return {"phase": phase, "passed": len(missing) == 0, "missing": missing}


record = {
    "public_vulnerable_migrated": True,
    "jwt_signing_migrated": True,
    "rollback_drill_completed": False,
}
result = check("first-wave", record)
print(f"{result['phase']}: passed={result['passed']}, missing={list(result['missing'])}")
# ==> first-wave: passed=False, missing=['rollback_drill_completed']
```

检查器拒绝评估未知阶段名。只有字面值 `True` 才算满足；缺失键、`False` 或任何其他值都算未满足。这很重要：“大概做完了”不算完成，而“做完了但尚未在回滚下测试”也不算完成。

### <a id="broad-rollout-2031-2035"></a>广泛推广（2031-2035）

第一波落地后，计划在六个第 26 章架构领域（密码可观测性、治理与政策、模块化密码架构、协议级适应性、运维工具和生命周期管理）上并行推进。剩余的脆弱和仅受 Grover 影响的接触点按优先级顺序迁移。输入：第一波之后的残余优先列表、支持 NIST 标准的库和运行时发布（FIPS 203 ML-KEM（National Institute of Standards and Technology, 2024a）、FIPS 204 ML-DSA（National Institute of Standards and Technology, 2024b）、FIPS 205 SLH-DSA（National Institute of Standards and Technology, 2024c）），以及关于 KEM 使用的 SP 800-227 指导（National Institute of Standards and Technology, 2025）。输出：各接触点迁移完成情况、持续更新的 CBOM 差值以及更新的 PQRA 分数。退出标准：剩余脆弱接触点已迁移、具备复合感知的客户端群体超过阈值、每个工作流报告绿色。

具备复合感知客户端的阈值是一项策略选择，与第 28 章的推广阈值（TLS 工作流中 99.9% 的握手成功率）以及第 29 章的轮换阶段挂钩。第 29 章的条件是经典 kid 下签发的令牌不再在其生存时间内留存。若计划在此阶段开始时尚未落实第 26 章的敏捷策略，就会发现自己在把库版本假设编进每一个部署中。

### <a id="end-of-migration-and-classical-deprecation-2035"></a>迁移收尾与经典算法弃用（2035+）

最后阶段退役在推广窗口之后存活的经典链并关闭计划。输入：广泛推广的退出记录、显示在一个运营期（通常为一个季度）内没有仅经典流量的客户端群体遥测，以及第 26 章敏捷策略中设定的弃用节奏。输出：迁移后的 CBOM（其中没有接触点仍读作 `vulnerable`）、每个签名者的已退役经典 kid 列表，以及迁移后审查文档。退出标准：经典算法退役；断言仅 PQ 模式（每条复合链的经典组件现已退役，在每条复合链上留下单 PQ 签名者，门控标准 `pq_only_mode` 记录此状态）；迁移后审查已签署。

计划通过一份按 NCSC 2035 目标日期标注的里程碑列表来跟踪该阶段的进展。代码块 3 的里程碑是该阶段的三个退出标准，每个都有目标日期，报告在 2036 年 1 月运行。`pq_only_mode` 只涉及复合链，而 `classical_retired` 涉及每个经典公钥算法，因此前者可以在后者滑期时达成。跟踪器报告完成百分比，并将目标日期已过但未完成的里程碑标记为滑期。

```python
# Block 3: pedagogical slice of migration_program.milestone_tracker.report (stdlib only).
from datetime import date


MILESTONES = [
    ("classical_retired",            "2035-12-31", False),
    ("pq_only_mode",                 "2035-06-30", True),
    ("post_migration_review_signed", "2036-06-30", False),
]


def report(milestones, today):
    today_d = date.fromisoformat(today)
    parsed = [(name, date.fromisoformat(target), done)
              for name, target, done in milestones]
    total = len(parsed)
    completed = sum(1 for _, _, done in parsed if done)
    slipped = [name for name, d, done in parsed if (not done) and d < today_d]
    pct = (completed / total) if total > 0 else 0.0
    return {"total": total, "completed": completed,
            "percent": pct, "slipped": slipped}


r = report(MILESTONES, "2036-01-15")
print(f"{r['completed']}/{r['total']} complete ({r['percent'] * 100:.0f}%), "
      f"slipped={r['slipped']}")
# ==> 1/3 complete (33%), slipped=['classical_retired']
```

滑期的里程碑是项目管理信号。`classical_retired` 从 2035-12-31 滑期（在报告日期已逾期）表明要么是客户端差距（客户端仍发送仅经典流量，因此服务它们的经典链仍在服役），要么是记录差距（链已退役但未记录）。计划负责人在下一个报告周期之前补救，或在差距为结构性时上报给首席信息安全官（CISO）。

图 30.2 展示谁签署阶段门控请求，以及决策以何种方式返回。

![迁移计划的治理流程。](../figures/ch30-fig2.svg)

*图 30.2. 谁批准下一个阶段门控，以及什么会到达他们那里。计划负责人汇总来自六个第 26 章工作流的季度报告，并在退出标准满足时向 CISO 提交阶段门控请求。门控决策沿虚线箭头返回。该图绘制的是路径而非决定它的阈值。*

## <a id="blockchain-touchpoints-and-the-program"></a>区块链接触点与计划

五接触点的代码块 1 示例是应用层加上一个 Layer-1 链运营者密钥。三个区块链栈类别进入同样的四阶段形态，但工作流负责人不同，第一波截止日期也不同。这些类别是共识与质押签名、rollup 退出验证器合约，以及智能合约通过链上预编译调用的签名原语。

*共识与质押签名* 是验证者集合密钥（取决于链，为 secp256k1 上的 ECDSA、Schnorr、Ed25519 或 BLS12-381），用于认证区块提议和证明。发现阶段列出每个验证者的签名密钥，以及阈值和聚合参数。第一波部署是激活 PQ 签名方案的共识层硬分叉。第 39 章推导其五个候选集合的字节预算权衡以及按证明集的界限。广泛推广是激活区块之后验证者集合向仅 PQ 证明的推进。迁移收尾在没有任何验证者槽位仍发布 ECDSA 或 BLS 签名后，退役经典聚合原语。

*Rollup 退出验证器合约* 是已部署的 Layer-1 合约，将 Layer-2 证明最终确定回 Layer 1。发现阶段枚举每个已部署的验证器合约地址，并记录验证器栈：证明系统、多项式承诺方案（例如以 Kate、Zaverucha 和 Goldberg 命名的 KZG，或 FRI，即 Fast Reed-Solomon Interactive Oracle Proof of Proximity）、使用的配对与哈希预编译（BN254、BLS12-381、SHA-256、Keccak-256、Poseidon）、转录哈希，以及任何可信设置或升级权限。第一波部署是通过 rollup 治理多签进行的验证器合约升级。第 40 章推导已部署验证器合约的 gas 预算权衡和 Mosca 不等式分析。广泛推广是在 L1 承载的每个已部署 rollup 上完成切换，按每个 rollup 独立治理而采用逐个 rollup 的时间表。迁移收尾在链上遥测显示一个运营期内没有针对它们的证明提交后，退役仅经典的验证器合约。

*EVM 内签名验证原语* 是智能合约用于授权和记账所依赖的预编译以及字节码内 Ed25519 验证器库。预编译包括自启动以来就存在的 secp256k1 上的 ECRECOVER、2025 年 5 月 Pectra 升级中由以太坊改进提案（EIP）2537 添加的 BLS12-381 预编译，以及一个 P-256 ECDSA 验证器。EIP-7951 在 2025 年 12 月的 Fusaka 升级中添加了该验证器（Beekhuizen et al., 2025; Beiko et al., 2024）。发现阶段识别每个调用这些原语之一的合约。第一波部署取决于 L1 协议发布 PQ 验证预编译，或合约作者迁移到 PQ 验证器库。第 37 章推导每笔交易的字节和 gas 开销，并框定预编译与 EVM 字节码之间的权衡。广泛推广是在已部署合约基础上按合约迁移，采用联邦式节奏。

第三个类别是迁移收尾阶段不会像另外两个那样结束的类别。它不一定从 VM 中移除经典预编译。这些预编译是深厚的向后兼容面，L1 治理流程不太可能在某个截止日期将其移除。现实终态是链增加 PQ 验证支持，并弃用针对新合约或高价值合约的仅经典授权路径，同时为兼容性保留现有预编译，除非治理流程明确将其移除。

PQRA 七领域评分标准无需修改即可扩展到全部三个类别。标准合规领域得分较低，因为链特定的后量子配置档案在链尖 2026 仍处于草案级别。BIP-360，Pay-to-Merkle-Root（P2MR），由早先的 Pay-to-Quantum-Resistant-Hash（P2QRH）讨论演化而来，仍是一项草案提案（Beast et al., 2024）。它是一个哈希承诺构造，去掉了 Taproot 密钥路径花费，以抵御对已揭示公钥的长期暴露量子攻击。它本身不添加后量子签名，而共识层后量子 EIP 仍为草案。迁移就绪度领域得分较低，因为在链尖 2026 没有主要链发布经 PQ 验证的客户端。

时间线紧迫性领域反映链的“先收集、后解密”（HNDL）等价物。一旦当前被接受的签名密钥被恢复，攻击者可以在该密钥仍然有效时伪造对资产、验证者身份或协议操作的未来授权。旧的已最终确定历史不会被重写，但已暴露的历史公钥以及未花费或仍被授权的资产会造成长期暴露风险。第 37 章涵盖 Layer-1 交易签名迁移。第 39 章涵盖共识与质押签名。第 40 章涵盖 ZK rollup 验证器合约。第 41 章涵盖激活每项过渡的治理与硬分叉机制。

## <a id="program-level-risks"></a>计划级风险

第 27-29 章涵盖了原语和部署攻击。计划级威胁面不同。六种风险占主导。每一种都需要一个命名的缓解负责人，或在第 26 章工作流结构内，或在计划负责人层面。

*发现遗漏。* 漏掉某类资产的 CBOM（库内部的影子密码学、未暴露给源码扫描的 HSM 管理密钥、带外密码学）会让计划迁移错误的接触点集合。第 25 章“什么使盘点出错”一节的病理在此适用。缓解负责人：密码可观测性工作流每季度针对库版本清单和 HSM 目录进行第二轮盘点。计划负责人审计差值。

*计划期间的标准漂移。* 复合签名草案（`draft-ietf-lamps-pq-composite-sigs`，第 19 版，2026 年 4 月）已修订十九个版本，并可能在 RFC 发布前进一步修订（Ounsworth et al., 2026）。OID、线格式和测试向量可能在草案修订之间变动。固定于特定草案修订的计划，在草案推进时将不得不重新验证每个签名者。一个相关风险是推广期间插入的恶意或被攻陷的上游复合库包。该生态系统规模小且处于 RFC 之前，因此供应链完整性在这里比长期标准化的算法更重要。缓解负责人：治理与政策工作流跟踪 IETF lamps 进展，审计上游包来源，并在现有固定版本被取代时发布弃用通知。

*供应商依赖链。* OpenSSL 3.5（2025 年 4 月发布）（OpenSSL Project, 2025）是部署 X25519MLKEM768 的实用参照点：其默认组列表偏好该混合方案，其客户端默认发送 X25519MLKEM768 和 X25519 的密钥共享（The OpenSSL Project Authors, 2025）。下游运行时滞后。HSM 固件差距专门阻塞具有状态签名的 LMS 和 XMSS 部署。SP 800-208 的 LMS / XMSS 在 NSS 的 CNSA 2.0 2030 软件/固件签名独占使用截止日期下获准，但每个令牌的单调计数器及其固件对有状态密钥材料的支持才是起门控作用的工程成本。永远不发布具备后量子能力版本的库或 HSM，会迫使进行架构变更而不是配置切换。缓解负责人：模块化密码架构工作流维护逐依赖发布跟踪器，并在供应商滑过第一波窗口后在季度审查上提出问题。

*合规强制要求冲突。* CNSA 2.0 咨询关于固件签名独占使用的 2030 年目标可能与设备群刷新周期不匹配；NCSC 2031 第一波迁移可能与嵌入式运行时的支持终止窗口冲突。处理支付卡数据或在欧盟金融服务中运营的计划，也可能带有与后量子时间表相互作用的行业特定期望。支付卡行业数据安全标准（PCI DSS）和欧盟《数字运营韧性法案》（DORA）就是两项这样的强制要求。

DORA 可以将密码迁移纳入欧盟金融实体的信息与通信技术（ICT）风险管理和运营韧性测试计划，只要密码依赖支持关键或重要功能。此类功能上的实质性 PQ 差距可能通过正常的 ICT 风险、韧性测试、补救和第三方风险渠道成为监管关注。DORA 下的威胁导向渗透测试适用于选定的金融实体和关键或重要功能。它不是自动的“量子风险评估”触发条件。它是与 HNDL 相关的 PQ 差距可能作为监管发现出现的渠道。

PCI DSS 以经过行业测试和接受的算法、最低有效密钥强度以及适当的密钥管理来定义“强密码学”。随着 NIST IR 8547 和 SP 800-131A 第 3 修订版将量子脆弱公钥算法推向弃用和禁止，PCI 范围内的环境应将 NIST 时间线视为密码风险管理、审计准备和补偿控制讨论的输入，而不是自动的 PCI 特定 PQC 截止日期（Barker &amp; Roginsky, 2024; Moody et al., 2024）。在将 NCSC 或 CNSA 时间线作为约束性条件采用之前，确认适用的强制要求。缓解负责人：治理与政策工作流维护按部署地区划分的强制要求地图，并将冲突上报给 CISO。

*预算周期错位。* 一个五年到十年的计划跨越多个预算重置的财政年度。单个资金不足的年份就可能将第一波接触点推过 NCSC 的 2031 里程碑。缓解负责人：计划负责人在每个年度预算周期对照多年期计划基线报告偏差，在组织财务模型允许时将该预算作为多年期资本入账，并保留滑期准备金。

*计划漂移。* 范围蔓延（计划第 18 个月出现第十个接触点）或领导层变更后的降级会悄无声息地侵蚀进度。缓解负责人：计划负责人每季度向执行发起人对照发现阶段范围和 PQRA 分数报告。范围变更需要发起人批准。

## <a id="tradeoffs"></a>权衡

五个决策塑造每个迁移计划的姿态。每个决策的选择取决于两个因素：计划是否面临硬性外部截止日期（推向集中式、激进截止的一侧），以及组织是否在业务单元之间承担分布式合规暴露（推向联邦式、长尾的一侧）。

| 轴 | 选择 A | 选择 B | A 适合 | B 适合 |
| --- | --- | --- | --- | --- |
| 组织形态 | 集中式计划 | 联邦式工作流 | 具有单一硬性外部截止日期的计划 | 在独立时间线上运行许多业务单元的组织 |
| 过渡原语 | 复合（Ed25519+ML-DSA） | 单一后量子（ML-DSA） | 希望将经典假设与格假设并列保留、且每个依赖方都解析复合 OID 的过渡部署（遗留客户端兼容性来自并行链，见第 29 章，而非来自复合方案） | 标准、客户端支持和政策接受均已就位的终态部署 |
| 弃用激进程度 | 阶段门控硬截止 | 长尾直至客户端群体迁移 | 具有硬性外部截止日期的计划 | 拥有广泛外部客户端的计划 |
| 报告节奏 | 每月 | 每季度 | 存在活跃滑期的计划 | 轨迹稳定的计划 |
| 风险偏好 | 第一波硬截止 | 自适应时间表 | 受监管或声誉至关重要的组织 | 具有分布式合规暴露的组织 |

过渡原语这一行是从第 27 章继承的：复合构造是草案时代的答案，单一后量子是终态。一旦 RFC 9881（X.509 中的 ML-DSA，2025 年 10 月）（Massimo et al., 2025）和 RFC 9909（X.509 中的 SLH-DSA，2025 年 12 月）（Bashiri et al., 2025）在部署的客户端群体中具备客户端支持，计划便从复合切换到单 PQ。RFC 9881 / RFC 9909 是 X.509 算法标识符 RFC，而非监管强制要求。政策门控在其之外。

默认 ML-DSA 参数集取决于工作负载而非普遍适用。针对 NSS 的 CNSA 2.0 在所有密级上规定 ML-DSA-87，以及 ML-KEM-1024 和 AES-256（US National Security Agency, 2026）；商业部署通常默认为 ML-DSA-65，此时 NIST 类别 3 安全目标与更小的字节预算适合该工作负载。

组织形态与报告节奏这两行相互作用：采用每月节奏的集中式计划是对活跃滑期的响应；采用每季度节奏的联邦式计划是对跨许多业务单元稳定推广的响应。

## <a id="where-part-v-ends-and-part-vi-picks-up"></a>第五部分的终点与第六部分的起点

第五部分将 ML-KEM、ML-DSA、SLH-DSA 以及混合包装器视为给定的原语。重点是在六章中将其融入部署：盘点（第 25 章）、敏捷性（第 26 章）、复合构造（第 27 章）、TLS（第 28 章）、PKI 与代码签名（第 29 章）以及计划管理（本章）。运行示例中五个接触点里有三个受 Shor 影响，每个都归结为签名或密钥建立操作，其后量子替代在第二部分或第三部分构建。另外两个仅使用对称原语，因此 Shor 无法攻破它们，这就是 `password_hashing` 和 `webhook_hmac` 被排入广泛推广而非第一波的原因。

第六部分回到原语构造，但处于栈的另一个层次。证明系统由其自身的层次组装，而非由签名组装，部署已运行的签名位于证明之外，而不是被证明取代。第 31 章介绍四层分解（算术化、承诺、协议逻辑、非交互性），它组织该部分其余内容。

后续章节从更早的层次构建这些层。第 32 章使用第 13 章的筛选成本来分析其格承诺的量子姿态，并在第 14 章的默克尔树上构建其基于哈希的承诺。其 KZG 和内积论证（IPA）承诺既非来自第二部分也非第三部分：它们依赖于离散对数问题的变体，而 Shor 算法会攻破该问题（Shor, 1994）。第 33 章在 QROM 中处理 Fiat-Shamir 变换，与第四部分 SQIsign 一章所依赖的是同一变换。第一部分曾为签名总体预览过它。第 33 章还涵盖第 12 章带中止的 Fiat-Shamir（ML-DSA 所采取的形式）的 QROM 处理。该变换位于第四层内部，而不是自成一额外层。第 34 章的 FRI 依赖第 19 章的编码和最小距离，因为其邻近性测试询问一个已承诺字距离 Reed-Solomon 码有多远。

第 34 章重新审视 STARK（可扩展透明知识论证）和 FRI，第 35 章据此分解解读三个已部署系统。它们的姿态不同。Zcash 已部署的证明系统在承诺层和非交互性层都被 Shor 攻破。ZKsync Era 将基于哈希的内层证明系统与基于配对的经典外层包装器配对。内层系统是后量子候选，但截至 2026 年 10 月 19 日（第 34 章文献检索所及日期），尚未有按其部署参数进行的 QROM 核算发表。Starknet 在链上验证基于 FRI 的 STARK，完全没有外层包装器。

读完第五部分的读者拥有签名和 KEM 的迁移工具包。读完第六部分的读者额外拥有零知识系统的工具包，其中包括更清晰地了解哪些已部署的区块链和 rollup 管道当今已是后量子、哪些带有待定文献风险。迁移逻辑相同；被迁移的原语高了一层。第七部分为区块链栈涵盖同样的四阶段形态。第 37 章涵盖 Layer-1 交易签名。第 39 章涵盖共识与质押签名。第 40 章涵盖 ZK rollup 验证器合约。第 41 章涵盖激活每项过渡的治理与硬分叉机制。

## <a id="exercises"></a>练习

1. 使用代码块 1 的汇总，新增第六个虚构接触点 `legacy_gateway`，其 `quantum_status = "vulnerable"`、`exposure = "public"`，PQRA 就绪度分数为 `(inventory=3, data_sensitivity=2, standards_compliance=2, migration_readiness=1, vendor_supply_chain=2, timeline_urgency=1, governance_policy=3)`。手工计算其优先级。确认它相对于 `blockchain_validator_sig`、`password_hashing` 和 `webhook_hmac` 的位置，并说明当两个接触点得分相同时，是什么决定排序。指出这三个第 26 章架构领域（模块化密码架构、运维工具或生命周期管理）中哪一个负责其第一波缓解。
2. 为一个受英国监管的虚构组织撰写一页计划简报，主题是 NCSC 2028 发现与评估里程碑。简报必须指明范围（界内资产环境）、四个阶段及其退出标准、三个主要风险及缓解负责人，以及预算数量级。不要编造具体预算数字；说明该数字所依据的因素。
3. 从“计划级风险”一节中选一个计划风险，并在第 26 章工作流结构中指明一个具体的缓解负责人。描述该负责人在季度审查中向计划负责人报告的一个可度量信号。
4. 指出一个你预期会成为你选定组织计划瓶颈的第 26 章架构领域。说明瓶颈是在第 26 章领域本身（例如，模块化架构工作流依赖跟踪器的缺口），还是在其与计划的交互中（例如，一个无法度量复合链采用的密码可观测性领域）。提出一个位于该工作流内部的修复方案。
5. 从第 25 章 CBOM 中指出一个经典接触点，并描述其经典 kid 的弃用触发条件。触发条件必须可度量（例如，“在一个完整报告季度内，`rs256-2023` 下签发且在 TTL 内的令牌为零”），并必须说明由哪个工作流报告该测量。

这些练习的完整解答与编辑说明见[附录 D 第 30 章](../appendix-d-solutions/ch30)。另有一条面向重建而非阅读的独立赛道：包 `exercises/ch30-migration-program` 用占位桩替换了本章讲授的每个函数。运行 `PQC_IMPL=exercises pytest tests/ch30`，用证明参考实现的测试套件为你的版本评分。

## <a id="references"></a>参考文献

- <a id="bib-nist_sp800_57"></a>Barker, E. (2020). *Recommendation for Key Management, Part 1: General Revision 5*. NIST Special Publication 800-57 Part 1 Revision 5. [https://doi.org/10.6028/NIST.SP.800-57pt1r5](https://doi.org/10.6028/NIST.SP.800-57pt1r5)
- <a id="bib-nist_cswp_39"></a>Barker, E., Chen, L., Cooper, D., Moody, D., Regenscheid, A., Souppaya, M., Newhouse, B., Housley, R., Turner, S., Barker, W., &amp; Kent, K. (2025). *Considerations for Achieving Crypto Agility: Strategies and Practices* (Cybersecurity White Paper NIST CSWP 39-upd1). National Institute of Standards and Technology. [https://doi.org/10.6028/NIST.CSWP.39-upd1](https://doi.org/10.6028/NIST.CSWP.39-upd1)
- <a id="bib-nist_sp800_131a"></a>Barker, E., &amp; Roginsky, A. (2019). *Transitioning the Use of Cryptographic Algorithms and Key Lengths*. NIST Special Publication 800-131A, Revision 2. [https://doi.org/10.6028/NIST.SP.800-131Ar2](https://doi.org/10.6028/NIST.SP.800-131Ar2)
- <a id="bib-nist_sp800_131a_r3_ipd"></a>Barker, E., &amp; Roginsky, A. (2024). *Transitioning the Use of Cryptographic Algorithms and Key Lengths*. NIST Special Publication 800-131A, Revision 3 (Initial Public Draft). [https://doi.org/10.6028/NIST.SP.800-131Ar3.ipd](https://doi.org/10.6028/NIST.SP.800-131Ar3.ipd)
- <a id="bib-rfc9909"></a>Bashiri, K., Fluhrer, S., Gazdag, S.-L., Geest, D. V., &amp; Kousidis, S. (2025). *Internet X.509 Public Key Infrastructure – Algorithm Identifiers for the Stateless Hash-Based Digital Signature Algorithm (SLH-DSA)*. IETF RFC 9909. [https://doi.org/10.17487/RFC9909](https://doi.org/10.17487/RFC9909)
- <a id="bib-bip360"></a>Beast, H., Heilman, E., &amp; Foxen Duke, I. (2024). *BIP-360: Pay-to-Merkle-Root (P2MR)*. Bitcoin Improvement Proposal (Draft). [https://github.com/bitcoin/bips/blob/master/bip-0360.mediawiki](https://github.com/bitcoin/bips/blob/master/bip-0360.mediawiki)
- <a id="bib-eip7951"></a>Beekhuizen, C., Erdoğan, U., &amp; Alpaslan, D. (2025). *EIP-7951: Precompile for secp256r1 Curve Support*. Ethereum Improvement Proposal (Standards Track, Core; Final). [https://eips.ethereum.org/EIPS/eip-7951](https://eips.ethereum.org/EIPS/eip-7951)
- <a id="bib-eip7607"></a>Beiko, T., Stokes, A., &amp; Dietrichs, A. (2024). *EIP-7607: Hardfork Meta - Fusaka*. Ethereum Improvement Proposal (Meta). [https://eips.ethereum.org/EIPS/eip-7607](https://eips.ethereum.org/EIPS/eip-7607)
- <a id="bib-cnssp15_2024"></a>Committee on National Security Systems. (2024). *CNSS Policy No. 15: Use of Public Standards for Secure Information Sharing*. CNSSP 15, dated December 2024, released 4 March 2025. [https://www.cnss.gov/CNSS/issuances/Policies.cfm](https://www.cnss.gov/CNSS/issuances/Policies.cfm) [(archived 2026-09-13)](https://web.archive.org/web/20260913021708/https://www.cnss.gov/CNSS/issuances/Policies.cfm)
- <a id="bib-encryptoriumpqra2026"></a>Encryptorium. (2026). *Post-Quantum Readiness Assessment (PQRA), Version 1.0* &#91;Framework&#93;. Encryptorium. [https://encryptorium.com/pq-readiness-assessment/](https://encryptorium.com/pq-readiness-assessment/)
- <a id="bib-rfc9881"></a>Massimo, J., Kampanakis, P., Turner, S., &amp; Westerbaan, B. (2025). *Internet X.509 Public Key Infrastructure – Algorithm Identifiers for the Module-Lattice-Based Digital Signature Algorithm (ML-DSA)*. IETF RFC 9881. [https://doi.org/10.17487/RFC9881](https://doi.org/10.17487/RFC9881)
- <a id="bib-nist_ir_8547"></a>Moody, D., Perlner, R., Regenscheid, A., Robinson, A., &amp; Cooper, D. (2024). *Transition to Post-Quantum Cryptography Standards* (Internal Report NIST IR 8547 (Initial Public Draft)). National Institute of Standards and Technology. [https://doi.org/10.6028/NIST.IR.8547.ipd](https://doi.org/10.6028/NIST.IR.8547.ipd)
- <a id="bib-nist_fips203"></a>National Institute of Standards and Technology. (2024a). *FIPS 203: Module-Lattice-Based Key-Encapsulation Mechanism Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.203](https://doi.org/10.6028/NIST.FIPS.203)
- <a id="bib-nist_fips204"></a>National Institute of Standards and Technology. (2024b). *FIPS 204: Module-Lattice-Based Digital Signature Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.204](https://doi.org/10.6028/NIST.FIPS.204)
- <a id="bib-nist_fips205"></a>National Institute of Standards and Technology. (2024c). *FIPS 205: Stateless Hash-Based Digital Signature Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.205](https://doi.org/10.6028/NIST.FIPS.205)
- <a id="bib-nist_sp800_227"></a>National Institute of Standards and Technology. (2025). *Recommendations for Key-Encapsulation Mechanisms*. NIST Special Publication 800-227. [https://doi.org/10.6028/NIST.SP.800-227](https://doi.org/10.6028/NIST.SP.800-227)
- <a id="bib-eupqcroadmap2025"></a>NIS Cooperation Group. (2025). *A Coordinated Implementation Roadmap for the Transition to Post-Quantum Cryptography, Part 1, Version 1.1*. European Commission, Shaping Europe’s digital future. [https://digital-strategy.ec.europa.eu/en/library/coordinated-implementation-roadmap-transition-post-quantum-cryptography](https://digital-strategy.ec.europa.eu/en/library/coordinated-implementation-roadmap-transition-post-quantum-cryptography)
- <a id="bib-omb_m2615"></a>Office of Management and Budget. (2026). *OMB Memorandum M-26-15: Execution of the Migration to Post-Quantum Cryptography*. Executive Office of the President, OMB; whitehouse.gov. [https://www.whitehouse.gov/wp-content/uploads/2026/06/M-26-15-Execution-of-the-Migration-to-Post-Quantum-Cryptography.pdf](https://www.whitehouse.gov/wp-content/uploads/2026/06/M-26-15-Execution-of-the-Migration-to-Post-Quantum-Cryptography.pdf)
- <a id="bib-openssl350release"></a>OpenSSL Project. (2025). *OpenSSL 3.5.0 release announcement*. [https://openssl-library.org/post/2025-04-08-openssl-35-final-release/](https://openssl-library.org/post/2025-04-08-openssl-35-final-release/)
- <a id="bib-ounsworthpqcompositesigs"></a>Ounsworth, M., Gray, J., Pala, M., Klaussner, J., &amp; Fluhrer, S. (2026). *Composite Module-Lattice-Based Digital Signature Algorithm (ML-DSA) for use in X.509 Public Key Infrastructure*. IETF Internet-Draft, draft-ietf-lamps-pq-composite-sigs-19. [https://datatracker.ietf.org/doc/draft-ietf-lamps-pq-composite-sigs/](https://datatracker.ietf.org/doc/draft-ietf-lamps-pq-composite-sigs/)
- <a id="bib-shor1994"></a>Shor, P. W. (1994). Algorithms for quantum computation: discrete logarithms and factoring. *Proceedings of the 35th Annual Symposium on Foundations of Computer Science (FOCS)*, 124–134. [https://doi.org/10.1109/SFCS.1994.365700](https://doi.org/10.1109/SFCS.1994.365700)
- <a id="bib-openssl350changes"></a>The OpenSSL Project Authors. (2025). *OpenSSL 3.5.0 change log: changes between 3.4 and 3.5.0*. CHANGES.md at tag openssl-3.5.0. [https://github.com/openssl/openssl/blob/openssl-3.5.0/CHANGES.md](https://github.com/openssl/openssl/blob/openssl-3.5.0/CHANGES.md)
- <a id="bib-eo14412"></a>The White House. (2026). *Executive Order 14412: Securing the Nation Against Advanced Cryptographic Attacks*. Presidential Executive Order; Federal Register 91 FR 38483 (25 June 2026), FR Doc. 2026-12909. [https://www.whitehouse.gov/presidential-actions/2026/06/securing-the-nation-against-advanced-cryptographic-attacks/](https://www.whitehouse.gov/presidential-actions/2026/06/securing-the-nation-against-advanced-cryptographic-attacks/)
- <a id="bib-ncsc2025"></a>UK National Cyber Security Centre. (2025). *Timelines for migration to post-quantum cryptography*. NCSC guidance. [https://www.ncsc.gov.uk/guidance/pqc-migration-timelines](https://www.ncsc.gov.uk/guidance/pqc-migration-timelines)
- <a id="bib-nsa_cnsa2"></a>US National Security Agency. (2022). *Commercial National Security Algorithm Suite 2.0*. NSA Cybersecurity Advisory. [https://media.defense.gov/2025/May/30/2003728741/-1/-1/0/CSA\_CNSA\_2.0\_ALGORITHMS.PDF](https://media.defense.gov/2025/May/30/2003728741/-1/-1/0/CSA_CNSA_2.0_ALGORITHMS.PDF)
- <a id="bib-nsa_cnsa2_faq_v2_2"></a>US National Security Agency. (2026). *Commercial National Security Algorithm Suite 2.0 and Quantum Computing Frequently Asked Questions, Version 2.2*. NSA Cybersecurity Information Sheet. [https://media.defense.gov/2022/Sep/07/2003071836/-1/-1/0/CSI\_CNSA\_2.0\_\_FAQ\_v2.2.PDF](https://media.defense.gov/2022/Sep/07/2003071836/-1/-1/0/CSI_CNSA_2.0__FAQ_v2.2.PDF)

---

**← 上一页：** [第 29 章：PKI 与代码签名](ch29-pki-code-signing) ｜ **下一页：** [第 31 章：四层分解](../part-6-post-quantum-zero-knowledge/ch31-four-layer-decomposition) →

[返回 Part 索引](index) ｜ [返回总目录](../index)

*最后更新：2026 年 10 月 21 日*
