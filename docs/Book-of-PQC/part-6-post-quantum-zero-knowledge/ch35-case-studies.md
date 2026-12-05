---
title: Chapter-35-Case-Studies-Zcash,-ZKsync,-Starknet
parent: Part-6-Post-Quantum-Zero-Knowledge
---

# <a id="_top"></a>第 35 章：案例研究：Zcash、ZKsync、Starknet

[首页](../index) › [第六部分：后量子零知识](index) › 第 35 章：案例研究：Zcash、ZKsync、Starknet

## 本页目录

- [三个已部署系统，一套分类法](#three-deployed-systems-one-taxonomy)
- [再论量子降临时的 Zcash Sapling](#zcash-sapling-at-quantum-landfall-revisited)
- [（L2 x L4）网格与比特裕度算术](#the-l2-x-l4-grid-and-bit-margin-arithmetic)
- [三个案例研究](#three-case-studies)
  - [Zcash：Sapling 与 Orchard 并列](#zcash-sapling-and-orchard-side-by-side)
  - [ZKsync Era：复合架构](#zksync-era-composite-architecture)
  - [Starknet：根部的 Stone，叶部的 Stwo](#starknet-stone-at-the-root-stwo-at-the-leaves)
- [按攻击面的密码分析及 QROM 待定说明](#per-attack-surface-cryptanalysis-and-the-qrom-pending-caveat)
- [迁移成本、候选参数与待定文献风险](#migration-cost-candidate-parameters-and-pending-literature-risk)
- [第六部分止于何处、第七部分从何处接续](#where-part-vi-ends-and-part-vii-picks-up)
- [练习](#exercises)
- [参考文献](#references)

三个已部署的零知识系统，在 L2 与 L4 上做出三种不同选择，并呈现两种后量子态势：Zcash 与 ZKsync 的外层封装为红色，Starknet 与 ZKsync 的内层证明为琥珀色。Zcash 运行 Groth16（Sapling）与 Halo 2（Orchard）。ZKsync Era 运行 Boojum，这是一套基于 FRI 的 STARK，在链上验证前由基于配对的封装层压缩。Starknet 运行一条不含外层配对封装的基于 FRI 的 STARK 流水线。已部署的证明器于 2025 年底在主网上从 Stone 切换到 Stwo，2025 年 11 月 3 日发布公告（StarkWare, 2025b），L2BEAT 的里程碑日志把切换日期定在 10 月 19 日（L2BEAT, 2026a）。第 31 章的四层分解，加上下文图 35.1 的双轴网格，把这三项选择转化为操作者可以直接从图上读出的决策。

## <a id="three-deployed-systems-one-taxonomy"></a>三个已部署系统，一套分类法

第六部分的研究内核针对每个已部署系统提出同一个问题（Renz, 2026）。哪一层承载量子脆弱的假设，该层是否有一个可分离的替代方案？第 31 章把答案形式化为四层分解，以及表 31.2 中按 L2、L4 两个轴划分的分类。第 32 章、第 33 章与第 34 章分别填充了 L2 原语、L4 的 QROM 分析以及组合后的 STARK 流水线。一个已部署系统的态势，就是它在网格中 (L2, L4) 单元格的主导颜色。

Zcash、ZKsync 与 Starknet 三者合起来占据了该网格六个单元格中的两个。Sapling 与 Orchard 都落在红色 L2、红色 L4 的单元格，二者经由两条不同的密码学路径得到同一裁决。ZKsync Era 横跨两个单元格：其红色外层（配对封装）与 Sapling、Orchard 同处一格，其琥珀色内层（FRI）与 Starknet 同处一格，因此其内层证明与外层证明在同一个已部署系统中处于不同的 L2 位置。

Starknet 横跨其 Stone 根证明与 Stwo 叶部证明，落在琥珀色 L2、琥珀色 L4 的单元格。在三个已部署系统中，它是唯一一个 L2 与 L4 都不会败于 Shor 对手的系统。其 Fiat-Shamir 编译在已部署参数下是否达到后量子目标、或哪些改动能使其达到，这是对组合部署做 QROM 分析才能回答的问题，第 34 章第 5.6 节将其记为尚未发表。

![标注了 Zcash、ZKsync 与 Starknet 位置的 L2×L4 双轴网格](../figures/ch35-fig1.svg)

*图 35.1。读取网格单元格即可告诉操作者，在 2026 年已部署的参数下最坏情况的后量子态势。红色单元格需要替换 L2 或 L4。琥珀色单元格没有 Shor 路径。对于其所容纳的默克尔树加 FRI 系统，哈希宽度裕度由 BHT 与 CNPS 界得出。它们的 Fiat-Shamir 编译在已部署参数下是否达到目标、或哪些改动能使其达到，这是对组合部署做 QROM 分析才能回答的问题。绿色 L2 列是信息论 IOP，没有任何承诺绑定其预言机，也没有已部署系统使用它。已部署的 FRI 用默克尔树承诺其 Reed-Solomon 预言机，这正是其 L2 呈琥珀色的原因。*

## <a id="zcash-sapling-at-quantum-landfall-revisited"></a>再论量子降临时的 Zcash Sapling

第 31 章以 Sapling 作为基于配对的系统的典范收尾：BLS12-381 上的 Groth16 证明，验证时一个配对等式，在 Shor 下多项式时间攻破（Groth, 2016; Hopwood et al., 2026; Shor, 1994）。同一系统也是本案例研究演练的锚点。Sapling 是红色的入口点。揭示 Sapling 态势的审计流程，原样适用于 Orchard、ZKsync Era 与 Starknet。

该流程有五步。识别 L2 承诺以及绑定它的困难假设。识别 L4 非交互化方法及其预言机模型。在项目公布已部署参数之处引用这些参数，在未公布之处标记为未公布。通过读取 L2 颜色与 L4 颜色，把系统放入图 35.1 的网格。按已部署参数计算相对于量子对手的比特裕度，或在 Shor 适用之处宣告裕度为零。

## <a id="the-l2-x-l4-grid-and-bit-margin-arithmetic"></a>（L2 x L4）网格与比特裕度算术

已部署系统固定一项 L2 选择与一项 L4 选择。图 35.1 的双轴网格为笛卡尔积的每个单元格赋予一种颜色，把第 31 章的表 31.2 扩展到 2026 年部署的各类别。表 35.2 列出覆盖 2026 年已部署系统的三类 L2 与三类 L4，并说明每一类为何具有其颜色。图中按颜色对这些类别分组。此处引用的 BHT 与 CNPS 界分别假设具备 QRACM（量子随机访问经典内存）与不具备 QRACM。第 32 章的默克尔小节对两者都给出了尺寸。

表 35.1。第 35 章引入或沿用的符号。

| 符号 | 含义 |
| --- | --- |
| (L2, L4) | 图 35.1 中的网格单元格名称 |
| n\_hash | 哈希输出位宽，BHT / CNPS 的输入 |
| r\_FS | Fiat-Shamir 轮数，依配置而定（沿用自第 34 章，本章全程 ethSTARK r\_FS = 6） |
| mu | 独立的 FRI 查询路径数，每条路径选取一个 LDE 位置并贯穿每个折叠层（沿用自第 34 章） |
| g | 转录上的研磨比特数（沿用自第 34 章） |
| q | QROM 数学中的对手量子查询预算（沿用自第 33 章） |

表 35.2。2026 年已部署系统的 L2 与 L4 类别及其各自占据的单元格。

| 层 | 类别 | 单元格 | 原因 |
| --- | --- | --- | --- |
| L2 | 配对、离散对数 | 红色 | Shor 在多项式时间内求解离散对数（Shor, 1994） |
| L2 | 默克尔树加 FRI | 琥珀色 | BHT `2^{n_hash/3}`，CNPS `2^{2 n_hash/5}`（Brassard et al., 1998; Chailloux et al., 2017） |
| L2 | 格 PCS | 琥珀色 | Module-SIS 绑定性，参数针对经典与量子筛法调优（第 32 章） |
| L4 | 配对 CRS 信任 | 红色 | 陷门随曲线一同沦陷 |
| L4 | DL 论证上的 FS | 红色 | 在 QROM 起作用之前 L2 已败于 Shor |
| L4 | 哈希转录上的 FS | 琥珀色 | 针对在光滑乘法子群上按二折叠的 FRI 与批量 FRI 已证明渐近 QROM 界（Block et al., 2023），圆 FRI 尚无（第 34 章），部署参数核算待定 |

有两项 CNFL 特化对第 35 章很重要，Renz（2026）第 6 节针对基于配对的 zk-SNARK 部署把二者都列了出来。前向伪造（forward forgery）是这样一种风险：持有量子计算机的对手为虚假陈述生成证明，而仍在服役的、易受 Shor 攻击的旧验证者会接受它们。追溯性信任侵蚀（retroactive trust erosion）是这样一种风险：一旦在该同一验证者下伪造证明与真实证明无法区分，长期保留的证明消息就会失去证据效力。该文献明确指出，历史证明本身并未被追溯性判为无效：退化的是其证明力，而非其可靠性。

把二者对应到四个层，是本书自己的分析，而非 Renz（2026）所推导的结论。前向伪造经由 CRS 进入 L4，因为按第 31 章的分解，Groth16 的 L4 是 CRS，而被恢复的陷门正是伪造证明所需之物。信任侵蚀则从 L2 读出，因为每一份历史证明所据以校验的配对等式，正是 Shor 所攻破的 L2 机制。Renz 自己的分层方案在二者中的第一项上有所不同：他把 L4 保留给 Fiat-Shamir 与预言机模型，而把 CRS 陷门伪造放在 L2。第 31 章指出，本书所用分解是 Encryptorium 的分析框架而非标准分类法，这里正是两者分道扬镳的场合之一。

基于 FRI 的 STARK 没有 L2 群 DLP 路径，因此彻底避开了 Shor 攻破曲线所导致的伪造路径。长期风险转而分裂为两个琥珀色表面。在 BHT 与 CNPS 碰撞搜索下，L2 哈希与默克尔绑定性会定量地退化，因此除非加宽 `n_hash`，有效哈希裕度相对于量子对手会缩小（Brassard et al., 1998; Chailloux et al., 2017）。建立在 FRI 转录之上的 L4 Fiat-Shamir 带有部署参数级的 QROM 说明，本章下文按第 33 章的三级分类与第 34 章第 5.6 节展开（Block et al., 2023）。代数邻近测试本身是信息论组件；面向操作者的风险位于 L2（哈希）与 L4（Fiat-Shamir），而不在 AIR 层或邻近性层。

在 CRQC 对手模型中，基于配对的系统的比特裕度为零，无论域宽如何，因为 Shor 算法能在多项式时间内求解其 L2 绑定性所需的离散对数问题（Shor, 1994）。第 32 章的代码块 2 在一个玩具 KZG 设置上运行了该攻破，用暴力搜索代替 Shor：它从 SRS 中恢复陷门，并为其选定的求值伪造一个开口。

L2 处的琥珀色分类不是一个单一数字。它取决于哈希输出宽度、FRI 邻近间隙、查询数量与研磨比特。各系统的算术见下文代码块 1、2 与 3。

> **注意——裕度按哪个译码半径给出**
>
> 本章的每一个 FRI 比特裕度都是在 Johnson / Guruswami-Sudan 半径 `delta_0 = 1 - sqrt(rho)` 处求值的三项模型，其中坏 beta 项取线性形状 `r_FRI (N + 1) / |F|`。BCIKS 定理 1.2 证明邻近间隙严格位于该半径之下，且其 Johnson 区间内的误差随松弛量 `eta = 1 - sqrt(rho) - delta_0` 变小而增大（Ben-Sasson et al., 2020），因此这些数字并非该定理的输出。它们是第 34 章第 5.5 节建立的模型，在该定理区间所收敛到的半径处读取的结果，属于参数敏感性数字，而非已证明的下界。Ben-Sasson、Carmon、Haböck、Kopparty 与 Saraf 对任意正松弛量、Johnson 界以下的每个半径都证明了与 `N` 成线性的误差，其常数随松弛量缩小而增大（Ben-Sasson et al., 2025）。把该结果代入下述配置的计算留给读者。生产流水线转而把 `delta_0` 设向容量界 `1 - rho`，依据的是直到容量界的列表译码猜想，而 Crites 与 Stewart 在 2025 年底否证了这些猜想（Crites &amp; Stewart, 2025）。他们的否证并未动摇 Johnson 半径以下的任何东西。消失的是流水线通过在其上方参数化所获得的折扣，下文 Starknet 案例研究会在两个半径处读取同一套已部署参数。第 34 章第 5.1 节载有三个半径及其各自的状态。

## <a id="three-case-studies"></a>三个案例研究

### <a id="zcash-sapling-and-orchard-side-by-side"></a>Zcash：Sapling 与 Orchard 并列

**规范与背景。** Zcash 是一种保护隐私的加密货币。截至 2026 年初，Sapling 与 Orchard 是 Zcash 网络活跃共识规则中共存的两个屏蔽池：ZIP 252 部署了 NU5 网络升级，该升级在主网区块高度 1687104 处激活了 Orchard（Hopwood et al., 2026; Hopwood &amp; teor, 2021）。屏蔽交易携带一个证明，证明发送者知道一个有效 note、空值符推导正确，且余额等式成立。验证者当且仅当陈述通过时才接受该证明。Sapling 在 BLS12-381 上验证 Groth16 证明（Groth, 2016; Hopwood et al., 2026）。Orchard 在 Pallas 与 Vesta 曲线循环上验证 Halo 2 证明（Bowe et al., 2019; Hopwood et al., 2022）。

自 NU6.3 网络升级以来，新的 Orchard 协议价值进入一个新的屏蔽池。NU6.3 于 2026 年 7 月 28 日挖出的主网区块高度 3428143 处生效。它创建了 Ironwood 池，作为 Orchard 协议的又一次使用，且自该高度起，Orchard 池只能被花费、不能被追加（Hopwood, 2026; Nighthawk Apps, 2026）。因此 Ironwood 的证明就是 Orchard 的 Halo 2 证明，本节关于 Orchard 四层的论述同样适用于 Ironwood。

**L1 算术化。** Sapling 使用 R1CS，Orchard 使用 Halo 2 的 PLONKish 算术化。

**L2 承诺。** Sapling 通过 Groth16 配对等式绑定证明：三个群元素，一个配对等式，知识可靠性在一般双线性群模型中证明，而非归约到某个标准假设（Groth, 2016, sec. 3.2）。配对曲线上的离散对数求解器能恢复设置陷门，论文自带的模拟器再把它转化为对任意陈述的证明。Orchard 通过 Halo 2 的内积论证（inner-product argument, IPA）绑定证明（Zcash, 2026），运行在 Pallas-Vesta 循环的 Vesta 曲线上（Hopwood et al., 2026, sec. 5.4.9.6），其可靠性按 Halo 引入的论证归约到该曲线上的离散对数问题（Bowe et al., 2019）。在足够大的量子计算机上，两种 L2 构造都在多项式时间内败于 Shor（Shor, 1994）。

**L3 协议。** Groth16 是一种代数 NIZK 论证，没有 Fiat-Shamir 步骤。Halo 2 使用多轮公开抛币协议并以内积论证开口收尾，经 Fiat-Shamir 编译为非交互式。

**L4 非交互性。** Sapling 的非交互性来自 Groth16 的公共参考串（CRS）。该 CRS 由专门的两阶段 Sapling MPC 生成：先是通用的 Powers of Tau，随后是 Sapling 专用电路参数生成，于 2017—2018 年运行（Bowe, 2018）。该仪式与 2016 年的 Sprout 仪式相互独立，后者生成了最初的 Zcash 电路参数。信任态势基于 CRS；验证时不调用任何 Fiat-Shamir 预言机（Groth, 2016）。Orchard 的非交互性来自 IPA 转录上的 Fiat-Shamir。Halo 2 去掉了 Sapling 式的可信设置，但仍在基于群的 L2 之上运行 Fiat-Shamir。因此 L4 态势被 L2 的红色单元格所主导：在预言机模型分析起作用之前，Shor 对手就已伪造了 IPA 开口。

**PQ 态势。** Sapling 落在（L2 红、L4 红）单元格。Orchard 以不同路径落在同一单元格。在离散对数与配对假设下，面对 CRQC 对手，两者都继承了红色 L2 的零比特裕度：Sapling 在 BLS12-381 上，Orchard 则依据同一论证在 Pallas 与 Vesta 上。

**CNFL 路由。** Sapling 的 CNFL 表面分裂为一条可靠性路径与一条独立的隐私路径，两者必须分别分析：证明转录的隐私与 note 加密的隐私是不同的攻击面。可靠性路径是经由 CRS 的前向伪造。未来的量子对手恢复 CRS 陷门（由 Shor 在 BLS12-381 上攻破），并针对旧验证者伪造新的 Sapling 证明（Renz, 2026）。对历史证明的信任随之侵蚀。一旦陷门被恢复，对手为虚假陈述伪造的证明在同一旧验证者下与诚实证明无法区分，于是旧证明不再是其陈述为真的证据。证明并未被追溯性地判为无效，它所证明的陈述也不会变假。失去的是验证者区分二者的能力（Renz, 2026）。

隐私路径经由 Sapling 的 note 加密，它使用 Jubjub 曲线上的半临时 Diffie-Hellman 密钥协商。规范设定 `epk = KA.DerivePublic(esk, g_d)` 与 `sharedSecret = KA.Agree(esk, pk_d)`，其中多样化基为 `g_d = DiversifyHash(d)`，多样化传输密钥为 `pk_d`（Hopwood et al., 2026）。`(d, pk_d)` 合起来是收款人的支付地址，这一细节决定了整条路径。`esk` 是 `epk` 相对于基 `g_d` 的离散对数，而非相对于某个固定生成元，因此只持有输出描述的对手甚至无法提出该 Shor 实例：`d` 位于加密的 note 明文中传递。地址同时提供 `g_d` 与 `pk_d`，由此 Shor 恢复 `esk`，共享秘密随之得到，note 明文（金额、多样化子、承诺随机性）被追溯性解密。

由于 Sapling 支付地址为接收资金而经常公开，该前提在实践中通常得到满足。它仍是一个前提，并且在链上不可见：仅持有区块链的观察者不具备该攻击。出站密文是第二条入口，因为它携带 `esk` 与 `pk_d`，二者以由发送者出站查看密钥派生的密钥加密，这使得泄漏的 `ovk` 成为通往同一明文的经典路径。两条路径下 Groth16 证明转录都不受影响。它是统计零知识的，因此即使对无界对手也无法从证明中推导出任何见证信息。因此，在量子攻击下，证明层不是隐私隐患；note 加密层才是，且以收款方材料为前提。

Orchard 以同样的前向伪造论证把 CNFL 路由经 IPA 验证者：Halo 2 的 IPA 承诺归约到 Vesta 上的离散对数（Bowe et al., 2019; Zcash, 2026），Shor 恢复同样的伪造能力。其隐私路径与 Sapling 形状相同：在 note 加密层面存在量子脆弱的椭圆曲线密钥协商层，具有同样的地址侧前提，且与证明层相互独立。

**迁移路径。** 一个具备 PQ 韧性的 Zcash 屏蔽池，需要一个 L2 不基于离散对数的后继证明系统，并配以一个密钥协商不是椭圆曲线 Diffie-Hellman 的后继 note 加密方案。两类候选证明系统家族是基于 FRI 的 STARK（纯哈希 L2，带有第六部分全程标注的 QROM 待定 Fiat-Shamir 说明）与基于格的 SNARK（L2 为 Module-SIS 绑定性，其生产级证明大小仍在向基于配对的基线靠拢）。任一家族下的迁移都需要一次协调的网络升级（硬分叉）以部署后继验证者、为仍在共识规则中的 Sapling 与 Orchard 验证者制定退役计划，以及为历史 note 承诺制定政策。Orchard 升级并未消除 PQ 差距：Halo 2 替换了 Groth16 的可信设置，但仍经由 IPA 易受 Shor 攻击（Bowe et al., 2019; Zcash, 2026）。

NU6.3 还使每一笔新的 Ironwood note 都具备量子可恢复性（Hopwood, 2026）。恢复本身是一个未来协议，ZIP 2005 只勾勒而未具体规定，将（有可能）在后续升级中引入。若基于离散对数的屏蔽协议在攻击发生前被关闭，它可以让持有者恢复 Ironwood 资金，且 ZIP 2005 期望它能对量子对手保持安全。其安全性论证假设一个后量子知识可靠证明系统，而 ZIP 2005 有意不指定该系统。仍留在 Sprout、Sapling 或 Orchard 池中的资金无法被恢复（Hopwood &amp; Grigg, 2025）。

ZIP 2005 称该变更“本身并不能使协议对量子对手安全”。它对每个池的隐私都不作改变：Ironwood 的 note 加密仍对同时持有收款地址的对手开放先收集、后解密（HNDL），即上文为 Sapling 与 Orchard 设定的前提（Hopwood &amp; Grigg, 2025）。它不改变网格中的任何一个单元格。Ironwood 的证明仍依赖于离散对数承诺，NU6.3 所增加的是一个使此类恢复成为可能的 note 格式。

![Zcash Sapling 与 Orchard 四层堆栈并列](../figures/ch35-fig2.svg)

*图 35.2。操作者的决策在于：哪一步迁移能弥补最大的后量子差距。Orchard 解决了可信设置问题，但没有消除 Shor 差距；只有 L2 不基于离散对数的后继证明系统才能同时消除两者。*

Tachyon 路线图（以 2026 年 10 月 19 日当时的状态阅读，且未载发布日期）是一项拟议的 Zcash 升级，包含三条轨道（Project Tachyon, 2026）。Ragu 是一个 Rust 证明携带数据（proof-carrying-data）库，沿袭原始 Halo 构造。一个具有简化密钥结构的新屏蔽协议建立在其之上，作为独立于现有 Orchard 池的池。它不是 NU6.3 的 Ironwood 池，后者复用 Orchard 协议。在支付协议轨道中，一种方法使用私有信息检索与后量子密钥交换，以实现支付投递的后量子隐私，这是路线图中唯一一个后量子目标。Ragu 的 Halo 血统意味着证明层仍停留在离散对数承诺上，因此路线图没有为证明可靠性提出后量子替代方案。截至 2026 年 10 月 19 日，Tachyon 尚未在主网上激活：路线图称激活须经社区共识与 Zcash 的 ZIP 要求。因此本章把 Tachyon 视为已提议、未部署。

### <a id="zksync-era-composite-architecture"></a>ZKsync Era：复合架构

**规范与背景。** ZKsync Era 是 Ethereum 上的一个零知识 rollup。证明器生成一个证明，表明一批 L2 交易有效，排序器把证明发布到 L1，链上验证者合约接受该批次。Boojum 证明系统于 2023 年 7 月公布，并在主网影子模式下与现有证明器并排首次运行（ZKsync, 2023），它大幅改变了证明架构。L2BEAT 的 Era 页面将其记录为已部署的证明系统（页面截至 2026 年 10 月 19 日）（L2BEAT, 2026b）。在 Boojum 之前，内层系统是一个基于配对的 PLONK 式 SNARK。Boojum 之后，它在 Goldilocks 域 `p = 2^{64} - 2^{32} + 1` 上基于 FRI，保留了 PLONKish 算术化：公告称升级后的系统“将继续采用 PLONK 式算术化”（ZKsync, 2023）。

同一公告记载，最终的链上证明并非原始内层 STARK。它说明在最后一步“我们将用非透明、基于配对的 SNARK 封装 STARK 证明，本质上是对当前证明系统略作升级的版本，而在 Ethereum 上被验证的正是这个 SNARK”（ZKsync, 2023）。因此链上验证者读取的是外层封装证明，而非原始 STARK。具体的封装实例随验证者版本而变化：V27 EVM 模拟升级（ZIP-9）为 L1 验证者合约增加了 Fflonk 验证器支持，该合约现在同时接受 PLONK 与 Fflonk 证明（ZKsync Association, 2025）。因此本章把外层封装笼统地视为基于配对的，而不把分析绑定到某一种具体的 SNARK 构造。

**L1 算术化。** Boojum 的内层系统使用带查找门的 PLONKish 算术化。其算术化类别与 Plonky2 同属一族（Polygon Zero Team, 2022）。外层封装作用于内层证明本身，因而继承了它所实例化的任意基于配对 SNARK 的算术化。

**L2 承诺。** 内层系统通过 Goldilocks 域上的默克尔树加 FRI 绑定。外层封装通过 KZG 绑定，即 L1 验证者所接受的 PLONK 与 Fflonk 封装所用的基于配对的密码学承诺（第 32 章）。内层 L2 基于哈希且抗 Shor；外层 L2 按与 Sapling 相同的论证被 Shor 攻破。

**L3 协议。** 内层：在门、复制约束与查找的 PLONKish 算术化之上的交互式预言机证明（IOP）。Boojum 不使用 AIR，后者的约束跨越轨迹的多行（Matter Labs, 2026 中的 README）。外层：PLONK 或 Fflonk 的多项式恒等式协议，其细节依配置而定。

**L4 非交互性。** 内层：在 Plonkish 算术化加 FRI 转录之上的 Fiat-Shamir，按第 33 章三级分类属第 3 级。已发表的 FRI 渐近 QROM Fiat-Shamir 结果，经由 Chiesa-Manohar-Spooner 提升得到，是理论起点（Block et al., 2023; Chiesa et al., 2019）。它们并不证明 Boojum 的完整转录。Block 等人并未按名称处理 Boojum，并且只针对按二折叠的 FRI 陈述其结果，而 Boojum 按 8 折叠（第 34 章第 5.6 节）。同一节记载，在 Boojum 的部署参数下尚无任何 QROM 组合结果发表。

外层：L4 机制取决于具体封装实例。Groth16 式封装是 CRS 原生的，在封装层不调用 Fiat-Shamir 步骤。ZKsync Era 的 L1 验证者所用的 PLONK 与 Fflonk 封装确实调用 Fiat-Shamir：PLONK 在早期部署中就已存在，Fflonk 在 V27 EVM 模拟升级中加入（ZKsync Association, 2025）。两者都通过在 KZG / 基于配对的转录之上运行 Fiat-Shamir 而变为非交互式，验证者挑战通过对转录做哈希得到，而非由诚实验证者采样。无论哪种方式，封装的 L4 态势都保持红色。封装的代数承诺 / SRS 层在任何 QROM 裕度来得及挽救它之前就已败于 Shor。Plonk 家族中的 Fiat-Shamir 步骤是一个转录哈希细节，位于被 Shor 攻破的配对之下游。

**PQ 态势。** 内层系统落在琥珀色 L2 与琥珀色 L4。外层封装落在红色 L2 与红色 L4。部署后的复合态势由最薄弱环节主导：红色，因为外层封装先对链上验证者合约进行验证，任何攻破外层封装的伪造者都能产生一笔被接受的交易，而无需触及内层。代码块 1 在内层 Boojum 流水线的一个示例性配置上应用第 34 章的复合可靠性公式。

```python
# Block 1: Boojum inner FRI-STARK classical-ROM margin via the Ch 34
# Section 5.5 composed-soundness formula. The proximity threshold
# delta_0 = 1 - sqrt(rho) is the Johnson / Guruswami-Sudan
# list-decoding radius. BCIKS Theorem 1.2 proves the proximity gap
# strictly below it, and the linear bad-beta term below is the Ch 34
# Section 5.5 model's rather than the theorem's error term, so the
# figure printed is the model's output at that radius and not a
# proven floor; Ch 34 Section 5.1 sets out the three radii. A
# pipeline that sets delta_0 above it is in the conjectured regime,
# which is the discount Ch 34 Section 5.1's note records as having
# fallen in late 2025. The DFMS20-shaped challenge-width rule from
# Ch 33's multi-round subsection then gives the model's per-round
# requirement at a target PQ margin. The values below are
# illustrative of a Goldilocks extension-field configuration. No
# claim is made that any Boojum layer uses them.
# Source: Ch 34 Sections 5.1 and 5.5; Ch 33 'Multi-round
# Fiat-Shamir'; Ben-Sasson, Carmon, Ishai, Kopparty, Saraf (2020,
# proximity gap below the Johnson bound); ZKsync (2023); Block et al.
# (2023, classical NI/ROM bound; the same paper's QROM
# bound is one factor of q heavier).
import math




def stark_classical_margin(field_bits: int, L: int, N: int, mu: int,
                           r_FRI: int, grinding: int) -> float:
    if min(field_bits, L, N, mu, r_FRI) <= 0:
        raise ValueError("field_bits, L, N, mu, r_FRI must be positive")
    if grinding < 0:
        raise ValueError("grinding must be non-negative")
    if L >= N:
        raise ValueError("L must be less than N")
    rho = L / N
    # Johnson / Guruswami-Sudan radius. BCIKS Theorem 1.2 proves the
    # gap strictly below it; the model reads its terms here.
    delta_0 = 1.0 - math.sqrt(rho)
    log_bad_beta = math.log2(r_FRI * (N + 1)) - field_bits
    log_per_round = mu * math.log2(1.0 - delta_0)
    log_consistency = mu * math.log2((L - 1) / N)
    # Ch 34 Section 5.5: grinding attenuates the query-miss terms only.
    # A forger who wins on a bad fold challenge never re-grinds.
    composed_prob = (2.0 ** log_bad_beta
                     + 2.0 ** -grinding * (2.0 ** log_per_round
                                           + 2.0 ** log_consistency))
    return round(-math.log2(composed_prob), 1)




def dfms20_exact_cbits(k_target: int, q_bits: int, r_FS: int) -> int:
    if k_target <= 0 or r_FS <= 0 or q_bits < 0:
        raise ValueError("k_target, r_FS must be positive; q_bits non-negative")
    # Exact width under this chapter's DFMS20-shaped model, from Ch 33's
    # quantum-oracle-cost section: c_bits >= 2 log2(2 q + 1) + k / r_FS.
    # Exact is arithmetic about the model and not a certified QROM bound:
    # the model drops the corollary's additive challenge-space term.
    # That log is strictly greater than q_bits + 1 by a vanishing amount,
    # so a bound whose float value lands on an integer sits just above
    # it and still needs the next width up; at these q_bits the excess
    # is below float resolution, so the integer case is tested outright.
    # The approximation 2 q_bits + ceil(k / r_FS) drops the
    # log2(2 q + 1) correction and lands about 2 bits short.
    exact = 2.0 * math.log2(2 * (2 ** q_bits) + 1) + k_target / r_FS
    width = math.ceil(exact)
    return width + 1 if width == exact else width




# Illustrative Boojum inner.
k_classical_boojum = stark_classical_margin(field_bits=128, L=2 ** 16,
                                            N=2 ** 20, mu=40, r_FRI=16,
                                            grinding=20)
c_bits_required = dfms20_exact_cbits(k_target=128, q_bits=80, r_FS=6)
print(k_classical_boojum, c_bits_required)
# ==> 99.9 184
```

本章印出的每个 Python 代码块也都是配套仓库中的独立文件，位于 `chapter-code/ch35/` 下，每个代码块一个文件。[附录 C](../appendices/appendix-c-environment-setup) 介绍了克隆与环境运行方式。

在该示例性配置下，模型的经典 ROM 数字为 99.9 比特，按上述注意在 Johnson 半径处读取。研磨在此几乎买到了 20 比特中的全部，因为 FRI 查询未命中项（代码清单中的 `log_per_round`）仍占主导。练习 2 走过一个越过交叉点的配置，那里情况并非如此。

DFMS20 形挑战宽度规则把每轮 184 比特设为针对 `q = 2^{80}` 对手、达到 128 比特 QROM 目标的阈值。该规则是第 34 章第 5.3 节所用的协议无关模型，而非 FRI 专用界。该模型既不紧也不保守：它保留了 DFMS20 推论的乘法损失（该损失以 `q` 的幂次超过专用 FRI 损失），并丢掉了推论的加性挑战空间项，因此其宽度是某一规定规则的输出，而非经认证的最小值（第 33 章）。第 34 章第 5.6 节记载，对于本部分所读的生产 FRI 流水线，尚无以部署参数对 FRI 专用界所做组合来替代它。对于 Stone 与 Boojum 的较大折叠，以及 Stwo 的圆 FRI，它记载该界本身尚未被陈述。

对照该模型，若某部署的每轮挑战空间宽度窄于 184 比特，则在 `k = 128` 处未达模型阈值，这并不构成任何一方的裁决。代码块 1 的数值是示例性的，本章并不声称任何 Boojum 层使用这些数值。代码块 1 还设定 `r_FRI = log_2 L`，它计算的是按二折叠的 FRI 轮数，而 Boojum 按 8 折叠（第 34 章第 5.6 节）。因此其 99.9 比特是模型在示例性数值下对二比一 FRI 给出的数字，而非 Boojum 裕度。184 比特的要求带有同样的模型说明。

**CNFL 路由。** 按 Boojum 公告，外层封装承载主导的 CNFL 路由（ZKsync, 2023）。未来的量子对手恢复封装的基于配对陷门（Shor），针对旧链上验证者伪造一个被接受的外层证明，并迫使验证者接受伪造者选定的任意内层陈述。内层系统承载两条次要 CNFL 路由。L2 哈希与默克尔绑定性会定量退化：除非加宽 `n_hash`，BHT 与 CNPS 会缩小相对于量子对手的有效哈希碰撞裕度（Brassard et al., 1998; Chailloux et al., 2017）。

L4 Fiat-Shamir 参数点是一个保障缺口，而非已知攻击。Block 等人在 QROM 中证明了 FRI 与批量 FRI 的 Fiat-Shamir 安全性，这些结果给出的是可靠性误差的上界（Block et al., 2023 中的推论 4.3 与 4.4）。可靠性误差的上界并不是攻击成本的上界。一个过于宽松、无法认证目标裕度的界，既展示不出伪造，也不说明对手能达成什么。要把定理应用于该部署，需要实际的协议参数与组合项。只有当 FRI 专用界在部署参数下组合后达到该裕度时，才能为仍在服役的旧内层验证者确立目标裕度，而 DFMS20 形模型在任一方向上都不作定论（Renz, 2026）。

封装表面在封装被替换之前一直存在。两个内层表面在内层各层（无论按已部署状态还是按变更后状态）被证明达到目标裕度之前一直存在。

**迁移路径。** 封装替换是首要的，因为外层基于配对的 SNARK 在多项式时间内败于 Shor，而 L1 验证者首先读取外层证明（ZKsync, 2023）。候选的 PQ 兼容压缩器包括递归 STARK 折叠（一路把内层 STARK 结构保留到链上验证者，代价是更大的链上证明与更多验证 gas）以及透明递归 SNARK，例如 Fractal 构造（Chiesa et al., 2020）。

2024 年 9 月，ZKsync 把升级权限从一个中心化实体移交给其链上治理系统 ZK Nation（ZKsync Association, 2024）。三个独立机构（由代币持有者与代表组成的 Token Assembly、由技术审查者组成的安全委员会，以及负责信条一致性的 Guardians）现在共享常规升级路径，任何单一主体都无法单方面升级协议。这就是会执行封装替换的治理路径（也是落地 V27 Fflonk 增补的同一路径（ZKsync Association, 2025））。加宽内层哈希输出会按既有界提升 BHT 与 CNPS 裕度，与下文 Starknet 相同。研磨比特、FRI 查询与挑战空间宽度是次要候选，它们会对现有流水线重新参数化，至于它们是否足够、或内层 STARK 是否需要更多，取决于对组合部署的 QROM 分析。

任何内层参数变更都会经由同一治理机制发布（ZKsync Association, 2024, 2025）。一条单独的加速路径，用于应急响应与安全补丁，会跳过 Token Assembly，并且需要安全委员会、Guardians 与 ZKsync Foundation 三者全部批准（第 40 章）。

![ZKsync Era Boojum 复合结构：内层 FRI-STARK 加外层配对封装](../figures/ch35-fig3.svg)

*图 35.3。操作者的决策是先替换外层封装，因为链上验证者会针对旧验证者合约读取外层证明。*

### <a id="starknet-stone-at-the-root-stwo-at-the-leaves"></a>Starknet：根部的 Stone，叶部的 Stwo

**规范与背景。** Starknet 是一个零知识 rollup，其证明器于 2025 年底在主网上从 Stone 切换到 Stwo（StarkWare, 2025b）。链上验证者接受一个 STARK 证明，表明一批 L2 交易有效。与 ZKsync Era 不同，已部署的 Starknet 路径不组合任何外层基于配对的封装：链上验证者直接读取一个基于 FRI 的 STARK 证明。该证明是 Stone 的，位于 SHARP 递归树的根上。叶部的 Stwo 证明由位于其下方的 Cairo 验证器程序在电路内验证（StarkWare, 2025a）。

StarkWare 的公告确定了切换的范围：Stwo 已上线 Starknet 主网，取代 Stone 成为网络的证明器，且每个 Starknet 区块现在都由 Stwo 证明（StarkWare, 2025b）。Starknet 关于 SHARP（SHARed Prover，即把这些证明携带到 Ethereum 的聚合器）的文档，确定了 Stone 仍保留的位置。从 Starknet 版本 0.14.0 起，除其递归树的根之外，SHARP 聚合的每个证明都由 Stwo 生成，而根仍由 Stone 证明，以便 SHARP 的链上验证者无需改动。每个 Stwo 证明都由一个以 Cairo 编写的验证器程序在链下验证，这些验证被递归聚合，而根的 Stone 证明才是 Solidity 验证者所读取的（StarkWare, 2025a）。

这是该路径最后公开记录的状态，而非关于今日所部署合约的断言。StarkWare 于 2026 年 3 月 31 日写道，SHARP“将很快纳入基于电路的递归证明，且 L1 验证者（solidity）将被改为验证一个 S-two 电路证明”（StarkWare, 2026c）。未发现任何公开记录表明该变更在 2026 年 10 月 19 日前已上线。Stone 在此之前还保障了 StarkEx 达六年。本章不对 StarkEx 作任何断言。

该案例研究分为两个参数点，二者都仍在使用，且都组合在已部署路径上，而非一个退役、一个现行。**Stone 根路径**是 Stone 的 Cairo 验证器，它在 252 比特的 Cairo 域上运行 FRI 并从中抽取每一个挑战（StarkWare, 2023）。它证明递归根，即 L1 合约所强制执行的证明。第 34 章所展开的可靠性算术直接适用。代码块 2 在 ethSTARK Documentation v1.2 参考配置处读取该算术，即小素数基域加从扩域抽取的 FRI 挑战，因为该文档正是按此配置定价的。它不是 Stone 实际交付的域。**Stwo 叶路径**是 Mersenne-31 域 `p = 2^{31} - 1`（M31）上的 Circle STARK，这种构造用圆曲线 `x^2 + y^2 = 1` 替换了经典 STARK 的光滑阶乘法子群（Haböck et al., 2024）。它证明叶部，而递归 Cairo 验证器强制其参数。其公布的默认值以 96 比特的猜想安全性为目标（StarkWare, 2026b）。L2 哈希绑定性分析与 L4 Fiat-Shamir 分析在家族层面贯穿两个参数点。

**L1 算术化。** 代数中间表示（Algebraic Intermediate Representation, AIR），与第 34 章关于 AIR、LDE 与 Reed-Solomon 提升一节所引入的同一类别（Ben-Sasson et al., 2018b）。Stwo 使用针对 Mersenne-31 域特化的 Circle STARK 算术化（StarkWare, 2025b）；Stone 根路径使用第 34 章详细论述的素数域上 AIR 算术化，以 252 比特 Cairo 域作为该素数域。

**L2 承诺。** 两个参数点都是默克尔树加 FRI。Stone 根路径在 Cairo 域上承诺并测试邻近性，该域为 252 比特素数 `P = 2^{251} + 17 \cdot 2^{192} + 1`。Stone 交付的 Cairo 参数指名该域，并将 `use_extension_field` 设为 false，其通道把每个挑战作为该域的一个元素返回，因此挑战熵为 `log_2 P = 251.0` 比特（StarkWare, 2023）。代码块 2 所建模的 ethSTARK 参考配置则是另一个：约 61 比特的基域（`p = 2^{61} + 20 \cdot 2^{32} + 1`），FRI 挑战按 ethSTARK Documentation v1.2 第 5.10 节从扩域抽取（Ben-Sasson, 2021; Ben-Sasson et al., 2018a）。Stwo 叶路径以 Mersenne-31 域为基域运行 FRI，并从 QM31 抽取 Fiat-Shamir 挑战，QM31 是四次扩域，Stwo 的 README 称其为“用于 Fiat-Shamir 挑战的安全域”（StarkWare, 2025b, 2026a）。该挑战空间宽 `4 log_2(2^{31} - 1) = 124.0` 比特，下文 DFMS20 解读会回到这一数字。

**L3 协议。** 带 AIR 约束的交互式预言机证明、组合多项式流水线，以及最后阶段的 FRI 邻近性。Starknet 已部署的流水线使用组合多项式。第 34 章的玩具流水线省略了这一步，因此代码块 2 中各系统的可靠性算术跟踪的是 DEEP 组合多项式，即 FRI 所测试的轨迹商与组合多项式商的组合，而非独立地跟踪每一 AIR 列。

**L4 非交互性。** 在 AIR 加 FRI 转录之上的 Fiat-Shamir，按第 33 章的三级分类属第 3 级。对于 Stone 根的素数域 FRI，已发表的结果经由 Chiesa-Manohar-Spooner 提升给出渐近 QROM Fiat-Shamir 界（Block et al., 2023; Chiesa et al., 2019）。但这些结果只有在扩展到 Stone 更大的折叠及其交互轨迹之后才成立，而这一扩展在第 34 章第 5.6 节中被记为未陈述。这些定理都不覆盖 Stwo 叶部的圆 FRI，其逐轮可靠性由 S-two 白皮书仅以经典随机预言机模型下的非交互界证明，并将 QROM 推迟（Carmon et al., 2026）。按第 34 章第 5.6 节，两个参数点在部署参数下的端到端 QROM 分析均仍待完成。

**PQ 态势。** 两个参数点都是琥珀色 L2、琥珀色 L4。代码块 2 是一个示例性的 ethSTARK 式参数计算，把第 34 章第 5.5 节公式应用于一个类参考配置。随后它按推荐的 ethSTARK 挑战域检查 DFMS20 形挑战宽度规则（第 34 章第 5.7 节用同样的算术做同样的检查）。该代码块是示例性的，不是经核实的已部署 Starknet 参数表。ethSTARK Documentation v1.2 第 7.1.1 节给出其自身具体设置：80 比特配置取 `s = 79` 个 FRI 查询，100 比特取 `s = 105`，128 比特取 `s = 141`，且在较早轮次有 4 个研磨比特、在最后查询轮有 20 个。其第 5.10.2 节是另一种分析，即可证明的 IOP 知识可靠性，对应 79 / 104 / 140 以及用于 128 比特的四次扩域。这些设置应与本模型计算分开引用。

```python
# Block 2: illustrative ethSTARK-style classical-ROM margin at a
# reference-like parameter point (not a verified deployed Starknet
# parameter table), via the Ch 34 Section 5.5 composed-soundness
# formula at the Johnson-bound proximity radius (same regime note as
# Block 1: the model's output at that radius, not a proven floor).
# The DFMS20-shaped challenge-width check compares
# the F_{p^4} challenge-field width (~244 bits, recommended in
# ethSTARK Documentation v1.2 Section 5.10.2 for provable 128-bit
# IOP knowledge soundness) against the required challenge width at
# the 128-bit PQ target Ch 34 Section 5.7 uses as the headline
# worked example. Source: Ch 34 Sections 5.1, 5.5 and 5.7;
# Ch 33 'Multi-round Fiat-Shamir' and 'Cost of the quantum oracle';
# Ben-Sasson, Bentov, Horesh, Riabzev (2018); Ben-Sasson (2021,
# ethSTARK documentation, §5.10.2); Block et al. (2023,
# classical NI/ROM bound; the same paper's QROM bound is
# one factor of q heavier).
import math




def stark_classical_margin(field_bits: int, L: int, N: int, mu: int,
                           r_FRI: int, grinding: int) -> float:
    if min(field_bits, L, N, mu, r_FRI) <= 0:
        raise ValueError("field_bits, L, N, mu, r_FRI must be positive")
    if grinding < 0:
        raise ValueError("grinding must be non-negative")
    if L >= N:
        raise ValueError("L must be less than N")
    rho = L / N
    delta_0 = 1.0 - math.sqrt(rho)
    log_bad_beta = math.log2(r_FRI * (N + 1)) - field_bits
    log_per_round = mu * math.log2(1.0 - delta_0)
    log_consistency = mu * math.log2((L - 1) / N)
    # Ch 34 Section 5.5: grinding attenuates the query-miss terms only.
    # A forger who wins on a bad fold challenge never re-grinds.
    composed_prob = (2.0 ** log_bad_beta
                     + 2.0 ** -grinding * (2.0 ** log_per_round
                                           + 2.0 ** log_consistency))
    return round(-math.log2(composed_prob), 1)




def dfms20_exact_cbits(k_target: int, q_bits: int, r_FS: int) -> int:
    if k_target <= 0 or r_FS <= 0 or q_bits < 0:
        raise ValueError("k_target, r_FS must be positive; q_bits non-negative")
    # Ch 33's exact form; a value that lands on an integer rounds up.
    exact = 2.0 * math.log2(2 * (2 ** q_bits) + 1) + k_target / r_FS
    width = math.ceil(exact)
    return width + 1 if width == exact else width




# Illustrative ethSTARK-style reference point at blowup 16, mu = 48,
# r_FRI = 20, grinding = 20. Not a verified deployed Starknet
# parameter table; see ethSTARK Documentation v1.2 Section 7.1.1 for
# its concrete settings (s = 79 / 105 / 141 queries at 80 / 100 / 128
# bits, with grinding; Section 6 is the round-by-round soundness proof
# and prints none of them). The challenge-field
# width 244 corresponds to F_{p^4} per ethSTARK Documentation v1.2
# Section 5.10.2 for provable 128-bit IOP knowledge soundness; the
# conjectured-soundness path uses F_{p^3} at 183 bits. The model's
# target is k = 128 to match Ch 34 Section 5.7's headline
# worked example.
k_classical_ethstark = stark_classical_margin(field_bits=244, L=2 ** 20,
                                              N=2 ** 24, mu=48, r_FRI=20,
                                              grinding=20)
c_bits_required_k128 = dfms20_exact_cbits(k_target=128, q_bits=80,
                                          r_FS=6)
c_bits_deployed = 244
print(k_classical_ethstark, c_bits_required_k128, c_bits_deployed)
# ==> 116.0 184 244
```

在该示例性配置下，模型的经典 ROM 数字为 116 比特，同样在 Johnson 半径处读取。这建模的是一个类参考 ethSTARK 配置；它不是经核实的已部署 Starknet 参数表。ethSTARK 文档在同一配置类别下规定了 80、100 与 128 比特设置，在随机预言机模型中定价并计入研磨（Ben-Sasson, 2021, sec. 5.10），其第 7.1.1 节给出可证明可靠性设置：80 比特安全取 `s = 79` 条查询路径，100 比特取 `s = 105`，128 比特取 `s = 141` 并额外研磨。它们来自三项模型无法复现的分析，因此无论哪个方向都不是对模型 116 比特的检验。把 116 读作本三项模型在 `mu = 48` 处的输出，而不要读作对 Starknet 参数的断言。

`r_FS = 6` 这个值计算的是协议各不相同的公开抛币轮数，而不是 `r_FRI = 20` 个 FRI 折叠轮。第 34 章第 5.3 节记载了依配置而定的定义及随之而来的划分。ethSTARK 文档的定理 5 给出 `r_eth = 3 + |fri_step_list|` 轮，而其证明还多计一轮。该证明计算验证者的每一次抽取：约束随机性、DEEP 查询、FRI 组合随机性、每个 FRI 承诺阶段层一个挑战，以及查询轮。按该定理的计数，六意味着一个三层的步骤列表，而把该列表与 `r_FRI = 20` 次折叠配对属于示例性做法，而非已发布的配置。玩具模型则坍缩为 `r_FRI + 1 = 4`，每次折叠一个挑战，然后是查询轮。

在 `k = 128`、`q = 2^{80}`、`r_FS = 6` 处，DFMS20 形挑战宽度检查给出每轮 184 比特，这是一个既不紧也不保守的模型的阈值（第 33 章）：该检查应用协议无关的 DFMS20 形规则，而非 FRI 专用界。第 33 章关于 DFMS20 假设的小节解释了为何 FRI 是在一个专用界下定尺寸的。第 34 章第 5.6 节记载了仍待完成的内容：该界在部署参数下的组合、其对已部署码率的覆盖、其向 Stone 更大折叠与交互轨迹的扩展，以及针对 Stwo 圆 FRI 的任何 QROM 陈述。

对照该模型，`F_{p^4}` 244 比特挑战域以 60 比特通过要求，而猜想可靠性配置所用的 `F_{p^3}` 183 比特域差一比特。相对于一个规定模型差一比特，并不构成任何一方的裁决。ethSTARK Documentation v1.2 §5.10.2 为可证明 128 比特 IOP 知识可靠性所推荐的 `e = 4` 提升（第 34 章第 5.7 节详述），依据的是该文档自身的可证明分析，而非本模型。

Stone 交付的 Cairo 域，挑战熵为 `log_2 P = 251.0` 比特，高出同一阈值 67 比特（第 34 章第 5.7 节）。Stwo 的 QM31 挑战域为 124.0 比特，低于该阈值 60 比特。这是证明缺口而非攻破，按第 34 章第 5.7 节解读每一个此类数字的方式来看。一个过于宽松、无法在某参数点认证 `k = 128` 的界，意味着该证明在那里并未确立 128 比特，而模型本身不认证任何东西。

对于 Stwo 的圆 FRI，第 34 章第 5.6 节记载尚无任何 QROM 陈述发表，更不用说部署参数组合。Stwo 自身公布的目标也是 96 比特的猜想安全性，而非模型所定尺寸的 128 比特（StarkWare, 2026b）。该算术所说明的是：在 `k = 128` 处对 Stwo 的 QROM 认证不可能来自本模型。它并未说明的是：会有人伪造 Stwo 证明。

第 34 章第 5.6 节记载，对于任一参数点，都尚无在部署参数下经 QROM 证明的可靠性数字发表。Stone 根素数域 FRI 的渐近 QROM 界，依赖于把已发表的光滑子群结果扩展到 Stone 的折叠与交互轨迹，而该节记载这一扩展尚未陈述。对于 Stwo 的圆 FRI，已发表的结果是带经典 ROM 编译的逐轮可靠性（Carmon et al., 2026）。116 比特数字是三项模型计入研磨后的输出，而非已证明的下界；184 比特与 60 比特数字继承 DFMS20 模型说明。

代码块 3 与使用示例性配置的代码块 1、2 不同：它读取 Stwo 自身公布的默认值。`stwo-cairo` 的 README 直接给出这些值：`pow_bits = 26`、`log_blowup_factor = 1` 与 `n_queries = 70`，以 96 比特猜想安全性为目标（StarkWare, 2026b）。在 2026 年 10 月 19 日，该 README 与 Stwo 自身的 README 都以一则通知开头，说明开发已于 2026 年 7 月底迁移到 StarkWare 的 `proving` 仓库，因此这些数字是该仓库最后发布的数字。“conjectured”（猜想）一词是这句话的关键，代码块 3 展示了它在何处起作用。

```python
# Block 3: Stwo's published defaults, read at all three decoding
# radii. A blowup of 2^log_blowup gives rate rho; each of the
# n_queries FRI query paths misses a delta_0-far word with
# probability at most (1 - delta_0), and grinding adds pow_bits on
# top. Source: starkware-libs/stwo-cairo README (the defaults);
# Ch 34 Section 5.1 (the three radii); Ben-Sasson, Carmon, Ishai,
# Kopparty, Saraf (2020); Crites and Stewart (2025).
import math




def query_miss_bits(n_queries: int, pow_bits: int, log_blowup: int,
                    regime: str) -> float:
    if min(n_queries, log_blowup) <= 0 or pow_bits < 0:
        raise ValueError("n_queries, log_blowup positive; pow_bits"
                         " non-negative")
    rho = 2.0 ** (-log_blowup)
    if regime == "capacity":
        delta_0 = 1.0 - rho
    elif regime == "johnson":
        delta_0 = 1.0 - math.sqrt(rho)
    elif regime == "unique":
        delta_0 = (1.0 - rho) / 2.0
    else:
        raise ValueError(f"unknown regime: {regime!r}")
    return round(-n_queries * math.log2(1.0 - delta_0) + pow_bits, 1)




stwo = {"n_queries": 70, "pow_bits": 26, "log_blowup": 1}
print(query_miss_bits(**stwo, regime="capacity"),
      query_miss_bits(**stwo, regime="johnson"),
      query_miss_bits(**stwo, regime="unique"))
# ==> 96.0 61.0 55.1
```

96 是精确的，而其精确有其原因。在容量界 `1 - rho = 1/2` 处，每条查询路径恰好贡献一比特，因此 70 条路径加 26 个研磨比特就是 96，无任何取整。移到 Johnson 界，即 BCIKS 已证明区间所上达但不包含的半径，同一套公布参数给出 61。那 35 比特的差异就是折扣，而 Crites 与 Stewart 在 2025 年底移除了它所依赖的猜想（Crites &amp; Stewart, 2025）。

该算术并未说明两件事。它并非声称 Stwo 具有 61 比特安全性：这只是查询未命中项，而 StarkWare 自身的分析还计入上文模型省略的项。它也不是隐瞒指控，因为 README 在与数字同一句中印出了“conjectured”一词。它真正是第六部分面向操作者的要点被归结为三个公布整数。已证明与猜想这条轴，才是已部署证明系统裕度实际所在之处，也是最不常与头条数字并列报告的轴。

**CNFL 路由。** 两个参数点都有两个琥珀色表面。除非针对量子对手加宽 `n_hash`，L2 哈希与默克尔绑定性会在 BHT 与 CNPS 下定量退化（Brassard et al., 1998; Chailloux et al., 2017）。L4 Fiat-Shamir 参数点带有 DFMS20 形模型的条件性。本章的三项模型追问：已部署参数点是否以目标裕度吸收了 DFMS20 形损失。第 34 章明确说明了这一答案的价值。通用归约损失只有在协议的假设、交互界、哈希假设与实际参数都在一份已发表分析中被实例化之后，才成为关于某个部署的陈述。因此，通过该模型既不确立任一验证者对未来的量子伪造者安全，未通过它也不展示任何伪造（Renz, 2026）。

两个参数点都没有 L2 群 DLP 路径。因此，主导 Sapling、Orchard 与 ZKsync 外层封装的 Shor 攻破曲线伪造路径在结构上不存在。链上验证者可通过已记录的治理框架升级，因此重新部署是 Stone 根处变更所要走的渠道。在 L4，第 34 章第 5.6 节记为未发表的那项分析必须说明：已部署常量是否达到目标，若不达到哪些变更足够，以及仅靠常量是否足够。在针对组合的 Stone 根与 Stwo 叶路径发表这样一项分析之前，按模型定尺寸的重新部署只能弥补模型所度量的缺口，而那未必是实际存在的缺口。

**迁移路径。** 两个琥珀色表面都没有 Shor 路径，因此都不面对 Shor 强加给 Zcash 与 ZKsync 封装的那种结构性替换。这种缺失并不能表明参数变更就足够。增大哈希输出尺寸以拓宽 BHT 与 CNPS 裕度，这一权衡建立在既有界之上（第 32 章），无需等待 QROM 分析，尽管该配置届时是否达到目标仍需等待。

在 L4 Fiat-Shamir 参数点（挑战空间与研磨所在之处），第一步是那项分析：形式化验证已部署流水线的 QROM 编译并发表结果。其结果可能认证已部署参数、为特定变更提供依据，或让问题悬而未决。候选变更包括更宽的 Fiat-Shamir 挑战空间（DFMS20 形模型为其定价）与更多研磨比特，它们的充分性取决于该结果。ethSTARK Documentation v1.2 §5.10.2 所推荐的从 `F_{p^3}` 到 `F_{p^4}` 的扩域提升，是 ethSTARK 参考配置中最小的此类加宽，但它不适用于任何一个已部署参数点。Stone 已从 252 比特域抽取挑战，Stwo 则从 M31 的四次扩域 QM31 抽取。

任何重新参数化的验证者都会经由其所涉合约的升级权限发布，L2BEAT 的 Starknet 页面按 2026 年 10 月 19 日当时的状态列出了这一点（L2BEAT, 2026a）。共享的 SHARP 验证者位于一个 2-of-4 多签之后，附带八天延迟；Starknet 核心合约位于一个 2-of-6 多签之后，延迟相同；一个 9-of-12 安全委员会可以无延迟地升级核心合约。若候选变更足够，架构不变。证明大小与验证 gas 成本会随任何加宽而增长，它们在生成的实现上度量，而非从模型读出。

Stone 到 Stwo 的迁移本身就是这条链能够更换证明器堆栈的存在性证明。它于 2025 年底在 Starknet 主网上线，既未改变 L2 承诺类别，也未改变 L4 编译：前后两条路径都是 Fiat-Shamir 之下的默克尔树加 FRI（StarkWare, 2025b）。它表明这条链能够更换其证明器，但并不表明该分析会要求采取哪一项变更（如果有的话）。

![Starknet 四层堆栈：递归根部的 Stone 与叶部的 Stwo](../figures/ch35-fig4.svg)

*图 35.4。L4 处操作者的决策有待第 34 章第 5.6 节记为未发表的工作：两条路径在部署参数下的 QROM 核算，而对 Stwo 叶部而言，这还需要先有圆 FRI 的 QROM 陈述。该工作可能认证已部署参数、为特定变更提供依据，或让问题保持开放。L4 的候选变更是更宽的 Fiat-Shamir 挑战空间（DFMS20 形模型为其定价）与更多研磨比特，它们的充分性取决于那项工作。加宽哈希输出无需等待它即可提升 BHT 与 CNPS 裕度，任何变更都经由其所涉合约的升级权限发布。*

2026 年 6 月 30 日，StarkWare 发布了一份量子就绪路线图，它作用于本可靠性分析并未触及的层。它用 BLAKE2 替换 Pedersen 哈希，覆盖状态承诺、合约地址推导与网络配置哈希（StarkWare, 2026e）。其中部分此后已上线：Starknet v0.14.3 把核心合约所检查的操作系统程序哈希与配置哈希从 Pedersen 迁移到 BLAKE 哈希，其预发布说明把主网定在 2026 年 7 月 6 日（StarkWare, 2026d）。Starknet 状态页记录 v0.14.3 主网升级于 2026 年 7 月 8 日完成（Starknet, 2026a）。2026 年 9 月 9 日的 v0.14.4 预发布说明把主网定在 2026 年 10 月 5 日、待治理批准，且未列出对状态承诺或合约地址背后哈希函数的任何变更（StarkWare, 2026f）。状态页记录 v0.14.4 主网升级于 2026 年 10 月 6 日完成（Starknet, 2026b）。trie 与合约地址变更仍属已公布的方向，尚未上线。

该路线图还陈述了朝向后量子共识与账户签名的方向，采用诸如 Falcon-512 的方案（StarkWare, 2026e）。该路线图针对的是这条链的哈希层与签名层，而非此处分析的 STARK 验证器的 FRI 邻近可靠性，因此琥珀色 L2 与 L4 态势以及上述迁移路径都依然成立。它是当前状态的背景，而非对可靠性结论的改变。

## <a id="per-attack-surface-cryptanalysis-and-the-qrom-pending-caveat"></a>按攻击面的密码分析及 QROM 待定说明

下文按攻击面而非按系统组织。每个标题点出该攻击，并说明三个案例研究各自继承了什么。

**L2 处的 Shor。** Sapling、Orchard 与 ZKsync Era 外层封装都败于对某条具体曲线离散对数的多项式时间 Shor 攻击（Sapling 为 BLS12-381，Orchard 为 Pallas 与 Vesta，外层封装为一条配对友好曲线）。Ironwood 随 Orchard 一同沦陷。在现有架构内增大任何参数都无法关闭该路径。L2 承诺必须替换为非基于群的密码原语。Zcash 的迁移路径需要一个后继证明系统。完全后量子的 Zcash 存在公开目标（Swihart, 2026），但对项目路线图、ZIP 与研究报告按 2026 年 10 月 19 日当时状态的检索，未发现任何已发布规范选定该证明系统。Tachyon 的 Ragu 轨道沿袭基于离散对数的 Halo 构造，其后量子目标是支付隐私（Project Tachyon, 2026）。ZKsync 的迁移路径要求把外层封装替换为 PQ 兼容压缩器。两者都是结构性变更，而非参数调优。

**L2 处的 BHT 与 CNPS。** Boojum 内层、Stone 根路径、Stwo 叶路径以及每一个默克尔树加 FRI 系统，都会在量子碰撞搜索下定量退化（Brassard et al., 1998; Chailloux et al., 2017）。BHT 的 `2^{n_hash/3}` 界在具备 QRACM 时把 256 比特哈希降为 85 比特 PQ 强度；CNPS 的 `2^{2 n_hash/5}` 界在不具备 QRACM 时把同一哈希降为约 102 比特。第 32 章的默克尔小节列出了交叉宽度，并按 FIPS 202 附录 A.1 遵守 SHAKE128 的 128 比特碰撞强度上限，无论输出长度如何。达到或超过 384 的宽度必须使用 SHA-384、SHA-512、SHA3-384、SHA3-512 或 SHAKE256。操作者的选择是：在目标 PQ 裕度为 128 比特之处把 `n_hash` 提升到 384 或 512，或在原宽度接受较低的裕度。该路径通过一次哈希宽度提升即可关闭。

**L4 处的 DFMS19 与 DFMS20。** 三动作 sigma 编译（第 1 级）损失 `(2q+1)^2 * epsilon`，对于交互可靠性误差 `1 / |C|` 即损失 `(2q+1)^2 / |C|`：这是 DFMS19 的归约，采用 DFMS20 定理 2 的无残余系数。多轮版本（第 2 级，DFMS20）对交互可靠性误差损失 `(2q+1)^{2r}`，按第 33 章的每轮模型即 `(2q+1)^{2r} / |C|^r`。两者都按每轮挑战空间宽度为 Fiat-Shamir 的 QROM 可靠性定价：前者作为一个定理，后者作为第 33 章的规定模型（Don et al., 2019, 2020）。

挑战宽度规则为：三动作情形 `c_bits >= 2 log_2(2q + 1) + k`，或在 DFMS20 形模型下每轮 `c_bits >= 2 log_2(2q + 1) + k/r`，向上取整到下一个整数，绝不下取。符号是 `+k`。第 33 章的量子预言机成本小节推导了该形式，其表 33.1 显示近似 `2 q_bits + ⌈k/r⌉` 比它短约 2 比特。

按 DFMS20 形规则读出的每轮宽度是教学模型的输出，而非部署最小值：只有在补入推论的加性项与协议实际的交互误差之后，它才认证某个目标（第 33 章）。三动作宽度仅在对量子证明者交互误差为 `1 / |C|` 的前提下才基于 DFMS19。对于本章的 FRI 流水线，适用的分析是对组合部署的 QROM 分析（第 34 章第 5.6 节），而任何加宽的成本都在实现上度量，而非从模型读出。

**L4 处基于 FRI 的 SNARK 部署参数 QROM 核算待定（第 3 级）。** 第 34 章第 5.6 节记载了 FRI 已发表 QROM 结果与已部署流水线之间的差距，每一项都附带日期，本章的三个 FRI 表面继承这些差距。它记载其中点名的五条流水线（本章这三条也在其中）在部署参数下都无端到端 QROM 核算。Boojum 内层与 Stone 根在光滑乘法子群上运行 FRI，因此它们还带有已发表定理是否覆盖已部署码率的开放问题。两者都需要向更大折叠的未陈述扩展，而对 Stone 根而言，该扩展还必须覆盖其交互轨迹。Stwo 叶部则带有圆 FRI 缺失的 QROM 陈述。

因此，这些流水线针对量子对手的每一个具体可靠性数字，都以适用于其流水线的差距为条件。琥珀色的 Boojum 内层、琥珀色的 Stone 根与琥珀色的 Stwo 叶部都在正文中带有该说明，而不只是在表 35.3 中。

**组合多项式与逐列可靠性。** 第 34 章的玩具流水线省略了生产 STARK 系统所用的组合多项式。已部署系统（Boojum 内层、Stone 根路径、Stwo 叶路径）把其约束（Stone 根与 Stwo 叶为 AIR，Boojum 为 PLONKish 门）组合成一个组合多项式。FRI 并不单独测试该多项式：在 ethSTARK 文档中它测试 DEEP 组合多项式，即由轨迹列与组合多项式列构建的商的随机线性组合（Ben-Sasson, 2021 中 §3.8 与 §3.9.1）。第 34 章的可靠性公式适用于该组合，而非独立地适用于每一列。阅读 ethSTARK 文档的操作者应把该组合跟踪为 FRI 邻近性的对象。逐列视角是教学性的，会低估 FRI 在生产中所做的工作。

**每条迁移路径关闭了什么、留下了什么。** Zcash 的路径是一个后继屏蔽池，以非基于群的 L2 配以非 ECDH 的 note 加密方案。它同时关闭 L2 红色单元格、L4 红色单元格与 ECDH 隐私路径。其迁移范围在三个案例研究中最大，因为 L2 替换会级联到算术化、电路设计与链上验证者重写。Tachyon 路线图并未提出这一重设计：它提出在基于 Halo 的证明层上新建一个屏蔽池，并为支付投递提供后量子隐私，而截至 2026 年 10 月 19 日二者都未在主网激活（Project Tachyon, 2026）。就 Zcash 路径的证明系统一半而言，L2 处 Shor 项下描述的检索发现了公开目标（Swihart, 2026），但未发现已发布规范。

ZKsync 的路径是外层封装替换。它关闭外层红色单元格，但保留内层琥珀色单元格原样。内层仍带有 QROM 待定说明与 BHT / CNPS 哈希宽度问题。

在 L4 Fiat-Shamir 参数点，Starknet 的路径从一项分析而非一项变更开始：部署参数下的 QROM 核算，以及对 Stwo 叶部而言的圆 FRI QROM 陈述。它们的发表本身不会是一个有利结果。它们可能认证已部署参数、为特定变更提供依据，或让问题悬而未决。Stone 根与 Stwo 叶部的参数变更是候选路径。

叶部的 Stone 到 Stwo 切换本身已于 2025 年底在主网上线，且未改变链上验证者（L2BEAT, 2026a; StarkWare, 2025a, 2025b）。该迁移是一个存在性证明，表明 Starknet 能够在不做结构性 L2 或 L4 重设计的情况下更换证明器堆栈，但并非将无需重设计的证据。BHT / CNPS 问题仍然开放，与 ZKsync 内层相同。任何 gas 成本增量都随变更确定后而定，并且是度量所得，而非从模型推导。

![Zcash、ZKsync 与 Starknet 的后量子态势时间线](../figures/ch35-fig5.svg)

*图 35.5。操作者的决策是在治理延迟下的迁移排序。ZKsync 必须在 CRQC 窗口之前关闭其红色外层封装单元格。两条基于 FRI 的轨道都以虚线琥珀色收尾，因为图 35.1 无论参数如何都把默克尔树加 FRI 的 L2 放在其琥珀色列。在 L4，它们有待对组合部署的 QROM 分析，第 34 章第 5.6 节记为未发表。Zcash 需要一个后量子后继池，而截至 2026 年 10 月 19 日没有任何已发布规范定义它：在 NU6.3 部署的 Ironwood，以及在 2026 年 10 月 19 日尚未激活的 Tachyon 池，都保留了离散对数证明层。日期为示意性，CRQC 区间模糊。*

## <a id="migration-cost-candidate-parameters-and-pending-literature-risk"></a>迁移成本、候选参数与待定文献风险

表 35.3。Zcash、ZKsync 与 Starknet 的迁移路径比较。

| 系统 | L2 态势 | L4 态势 | CNFL 主导路由 | 迁移范围 | 候选参数 | 待定文献 |
| --- | --- | --- | --- | --- | --- | --- |
| Zcash Sapling | 红色（配对） | 红色（CRS） | L4-via-CRS 可靠性，本书的归类，Renz 把其读作 L2 且无 Fiat-Shamir 层；ECDH-Jubjub 隐私以收款地址 `(d, pk_d)` 为条件（Hopwood et al., 2026; Renz, 2026） | 后继证明系统 + 非 ECDH note 加密（有公开目标（Swihart, 2026），但截至 2026 年 10 月 19 日无选定证明系统的已发布规范；Tachyon 提出在基于 Halo 的证明层上实现后量子支付隐私，截至该日未激活）（Project Tachyon, 2026） | 不适用，替换 | 无阻塞（Shor 已有定论） |
| Zcash Orchard 与 Ironwood | 红色（IPA / DLP） | 红色（IPA 上的 FS） | L2-via-IPA 可靠性（Shor 恢复生成元的离散对数关系并伪造开口），ECDH 隐私以收款方地址材料为条件（Bowe et al., 2019; Hopwood et al., 2026） | 后继证明系统 + 非 ECDH note 加密 | 不适用，替换 | 无阻塞 |
| ZKsync Era（外层） | 红色（配对 / SRS） | 红色（Groth16 式为 CRS；PLONK 与 Fflonk 为 KZG / 配对转录上的 Fiat-Shamir，按 V27（ZKsync Association, 2025）） | L2-via-KZG（Shor 恢复 SRS 陷门并促成虚假开口） | 把封装替换为 PQ 兼容压缩器（Chiesa et al., 2020），经 ZK Nation 治理（ZKsync Association, 2024） | 封装不适用，替换 | 替换本身无阻塞 |
| ZKsync Era（内层） | 琥珀色（FRI） | 琥珀色（第 3 级） | L2 哈希绑定 + L4 参数点（QROM 核算待定） | 在既有界上提升哈希宽度，其他参数变更作为候选，待 QROM 分析 | `n_hash`、`c_bits`、研磨、查询 | FRI 在部署参数下的 QROM 待定；渐近界仅对二比一 FRI 得到证明，其向 Boojum 8 折叠的扩展未陈述、其对已部署码率的覆盖开放（如第 34 章第 5.6 节所记），且仅有对普通 FRI 子例程的经典 ROM 分析（Block et al., 2023; Block &amp; Tiwari, 2024; Matter Labs, 2026） |
| Starknet Stone（递归根，L1 合约所读的证明） | 琥珀色（252 比特 Cairo 域上的 FRI） | 琥珀色（第 3 级） | L2 哈希绑定 + L4 参数点（QROM 核算待定） | 在既有界上提升哈希宽度，其他参数变更作为候选，待 QROM 分析；任何变更作为验证者升级发布 | `n_hash`、`c_bits`、研磨、查询 | FRI 在部署参数下的 QROM 待定；该渐近界是对已发表结果的扩展，第 34 章第 5.6 节记为未陈述，且这些结果对已部署码率的覆盖开放（Ben-Sasson, 2021; Block et al., 2023; Chiesa et al., 2019） |
| Starknet Stwo（每个 Starknet 主网区块，在 Stone 根之下于电路内验证；不对 StarkEx 作任何断言） | 琥珀色（叶部 M31 上的 FRI） | 琥珀色（第 3 级） | L2 哈希绑定 + L4 参数点（QROM 核算待定） | 在既有界上提升哈希宽度，其他参数变更作为候选，待 QROM 分析（Stone 到 Stwo 切换本身未改变任何链上验证者（StarkWare, 2025a, 2025b）） | `n_hash`、`c_bits`、研磨、查询 | 圆 FRI 无 QROM 陈述，如第 34 章第 5.6 节所记（S-two 白皮书的界仅为经典 ROM）（Carmon et al., 2026） |

```python
# Block 4: taxonomy grid classifier. Takes a dict describing a
# deployed system's L2 and L4 layers and returns the grid cell color
# per Figure 35.1 plus the CNFL route per the two specializations from
# the math-preliminaries section of this chapter. Red dominates amber
# dominates green. Grid: Table 31.2 in Ch 31. Renz (2026) Section 6
# names the two specializations; assigning them to layers is this
# chapter's own analysis.
L2_COLORS = {"pairing": "red", "ipa_dlp": "red",
             "fri": "amber", "lattice_pcs": "amber"}
L4_COLORS = {"crs": "red", "fs_over_dlp": "red",
             "fs_tier1": "amber", "fs_tier2": "amber",
             "fs_tier3_classical_rom": "amber"}




def classify(system: dict) -> dict:
    if "l2" not in system or "l4" not in system:
        raise ValueError("system dict must include l2 and l4 keys")
    l2_color = L2_COLORS.get(system["l2"])
    l4_color = L4_COLORS.get(system["l4"])
    if l2_color is None:
        raise ValueError(f"unknown l2 value: {system['l2']!r}")
    if l4_color is None:
        raise ValueError(f"unknown l4 value: {system['l4']!r}")
    order = {"red": 0, "amber": 1, "green": 2}
    dominant = min(l2_color, l4_color, key=lambda c: order[c])
    if dominant == "red":
        if system["l2"] == "pairing":
            cnfl = "pairing forward forgery plus retroactive trust erosion"
        else:
            cnfl = "DLP forward forgery plus retroactive trust erosion"
    else:
        # The amber route depends on what the L2 commitment binds with:
        # a FRI Merkle tree binds by hash, a lattice PCS by SIS.
        l2_route = {"fri": "L2 hash binding (BHT/CNPS)",
                    "lattice_pcs": "L2 SIS binding"}[system["l2"]]
        cnfl = l2_route + " plus L4 Fiat-Shamir parameter point, QROM-pending"
    return {"cell": (l2_color, l4_color), "posture": dominant,
            "cnfl_route": cnfl}




sapling = classify({"l2": "pairing", "l4": "crs"})
orchard = classify({"l2": "ipa_dlp", "l4": "fs_over_dlp"})
boojum_outer = classify({"l2": "pairing", "l4": "fs_over_dlp"})
boojum_inner = classify({"l2": "fri", "l4": "fs_tier3_classical_rom"})
stone_root = classify({"l2": "fri", "l4": "fs_tier3_classical_rom"})
print(sapling["posture"], orchard["posture"], boojum_outer["posture"],
      boojum_inner["posture"], stone_root["posture"])
# ==> red red red amber amber
```

链上验证者合约首先读取 ZKsync Era 的外层封装，因此在封装被替换之前，部署后的复合态势由外层单元格主导。

## <a id="where-part-vi-ends-and-part-vii-picks-up"></a>第六部分止于何处、第七部分从何处接续

第六部分拆解了一个证明系统，并追问量子对手能触及哪一层。第 31 章设定四个层。第 32 章为位于 L2 的承诺家族定尺寸。第 33 章对位于 L4 的 Fiat-Shamir 编译进行分类。第 34 章组合出一条完整的基于 FRI 的 STARK 及其可靠性预算，本章则从所得网格中读出三个已部署系统。全篇的分析单位是证明系统：一个对象、四个层、每个单元格一个裁决。

第七部分把该单位从证明系统换成了链。2026 年链尖（chain-tip）上的区块链承载五个密码学表面，而第六部分花了五章论述的链上验证者只是其中之一。另外四个都是签名表面：每笔花费的交易、钱包密钥轮换、共识证明消息以及治理投票。它们在链尖上运行经典签名——ECDSA、Schnorr 与 BLS——第七部分把它们迁移到第二、第三部分的标准原语，而不是第六部分所构建的任何东西。第 36 章在一虚构链 Strand 上建立该分类法，并直言证明系统是第六部分的主题，构造方面交由第 34 章，网格归位方面交由本章。第 40 章是四层分解回归之处，应用于一个已部署的验证者合约。它在开篇即说，它从本章止步之处接续。

这条线索还要再交叉回来一次，而且是以否定的形式交叉。第 39 章迁移共识签名，其中覆盖一百万验证者的 BLS 载荷为 125,096 字节，而同一验证者集合在 ML-DSA-65 下为 33 亿字节，相差 26,452 倍。该 BLS 载荷的绝大部分是参与位图；聚合签名本身只有 96 字节。该章提出两种缓解措施：基于 SNARK 的聚合封装，以及在 Quorus 模型上的阈值后量子签名。本书核查时（2026 年 10 月 19 日），两者都未在链上部署。阈值路径用一个联合密钥下的一个签名替换验证者集合的独立签名，这与聚合独立签名是不同的构造。第六部分的机制，正是第七部分最严峻尺寸约束的两个拟定答案之一。

这种反转正是跨越边界延续下来的东西。第六部分分析了已部署的东西，发现裕度建立在猜想之上，其中一条在本部分写作过程中被否证。第七部分部署标准化了的东西，发现尺寸高得令人望而却步。两个部分都无权假定对方的问题已经解决。

## <a id="exercises"></a>练习

1. 一个假想的 SNARK 具有 L2 = bulletproofs（secp256k1 上的 IPA）与 L4 = IPA 转录上的 Fiat-Shamir。把它分类到网格中。陈述 CNFL 路由。若操作者以 128 比特 PQ 对等为目标，指出成本最低的迁移步骤。
2. 使用代码块 1 的 `stark_classical_margin`，在一个假想 Boojum 配置下计算经典 ROM 裕度：`field_bits = 128`、`L = 2^{18}`、`N = 2^{22}`（膨胀 16）、`mu = 48`、`r_FRI = 18`、`grinding = 20`。第 34 章第 5.5 节公式中的三项里，哪一项主导求和？然后相对于原始示例性配置（`L = 2^{16}`、`N = 2^{20}`、`mu = 40`、`r_FRI = 16`）逐一为两项变更定价。在 `mu = 40` 处，更大的轨迹连同其 `N` 与 `r_FRI` 使裕度移动多少比特？在原始轨迹处，额外查询又使其移动多少？
3. 某系统公布每 Fiat-Shamir 轮 `c_bits = 96`、`r_FS = 6`，并在 `q_bits = 80` 的查询预算下声称 80 比特 PQ 可靠性。以其精确形式检验 DFMS20 形挑战宽度规则：`c_bits >= 2 log_2(2q + 1) + k/r`。该参数点是否满足规则？若不满足，给出在 `k = 80` 处满足规则的每轮最小 `c_bits`，并说明该数字对上述声称确立了什么、未确立什么。
4. ZKsync Era 的外层封装替换候选包括递归 STARK 折叠（使链上验证者仅保留 STARK）与透明递归 SNARK，例如 Fractal（Chiesa et al., 2020）。就链上验证者的 gas 成本，说明两种选项之间一个面向操作者的权衡。引用每个候选的 L2 与 L4 分类。
5. 用同样的案例研究流程，把你自选的第四个已部署零知识系统（Aleo、Polygon zkEVM、Mina 或其他）放入 (L2, L4) 网格。每项断言引用一个一手来源。

这些练习的完整解答与编者注见[附录 D 第 35 章](../appendix-d-solutions/ch35)。另有一条轨道，面向重建而非阅读：包 `exercises/ch35-case-studies` 把本章所教但未印出的每个例程替换为存根。运行 `PQC_IMPL=exercises pytest tests/ch35`，把你的版本对照那套证明参考实现的测试套件来评分。

## <a id="references"></a>参考文献

- <a id="bib-bensassonethstark2021"></a>Ben-Sasson, E. (2021). *ethSTARK Documentation*. IACR ePrint 2021/582. [https://eprint.iacr.org/2021/582](https://eprint.iacr.org/2021/582)
- <a id="bib-bensassonbentovhoreshriabzev2018fri"></a>Ben-Sasson, E., Bentov, I., Horesh, Y., &amp; Riabzev, M. (2018a). Fast Reed-Solomon Interactive Oracle Proofs of Proximity. *45th International Colloquium on Automata, Languages, and Programming (ICALP 2018)*. [https://doi.org/10.4230/LIPIcs.ICALP.2018.14](https://doi.org/10.4230/LIPIcs.ICALP.2018.14)
- <a id="bib-bensassonbentovhoreshriabzev2018"></a>Ben-Sasson, E., Bentov, I., Horesh, Y., &amp; Riabzev, M. (2018b). *Scalable, Transparent, and Post-Quantum Secure Computational Integrity*. IACR ePrint 2018/046. [https://eprint.iacr.org/2018/046](https://eprint.iacr.org/2018/046)
- <a id="bib-bensassoncarmonhabockkoppartysaraf2025"></a>Ben-Sasson, E., Carmon, D., Haböck, U., Kopparty, S., &amp; Saraf, S. (2025). *On Proximity Gaps for Reed-Solomon Codes*. IACR ePrint 2025/2055. [https://eprint.iacr.org/2025/2055](https://eprint.iacr.org/2025/2055)
- <a id="bib-bensassoncarmonishaikoppartysaraf2020"></a>Ben-Sasson, E., Carmon, D., Ishai, Y., Kopparty, S., &amp; Saraf, S. (2020). Proximity Gaps for Reed-Solomon Codes. *Proceedings of the 61st IEEE Annual Symposium on Foundations of Computer Science (FOCS 2020)*, 900–909. [https://doi.org/10.1109/FOCS46700.2020.00088](https://doi.org/10.1109/FOCS46700.2020.00088)
- <a id="bib-blockgarretakatzthalertiwarizajac2023"></a>Block, A. R., Garreta, A., Katz, J., Thaler, J., Tiwari, P. R., &amp; Zajac, M. (2023). Fiat-Shamir Security of FRI and Related SNARKs. *Advances in Cryptology — ASIACRYPT 2023*, 3–40. [https://doi.org/10.1007/978-981-99-8724-5\_1](https://doi.org/10.1007/978-981-99-8724-5_1)
- <a id="bib-blocktiwari2024"></a>Block, A. R., &amp; Tiwari, P. R. (2024). On the Concrete Security of Non-interactive FRI. *Security and Cryptography for Networks — SCN 2024*. [https://doi.org/10.1007/978-3-031-71070-4\_13](https://doi.org/10.1007/978-3-031-71070-4_13)
- <a id="bib-saplingmpc2018"></a>Bowe, S. (2018). *Completion of the Sapling MPC*. Electric Coin Company blog. [https://electriccoin.co/blog/completion-of-the-sapling-mpc/](https://electriccoin.co/blog/completion-of-the-sapling-mpc/)
- <a id="bib-bowegrigghopwood2019"></a>Bowe, S., Grigg, J., &amp; Hopwood, D. (2019). *Recursive Proof Composition without a Trusted Setup*. IACR ePrint 2019/1021. [https://eprint.iacr.org/2019/1021](https://eprint.iacr.org/2019/1021)
- <a id="bib-brassardhoyertapp1998"></a>Brassard, G., Høyer, P., &amp; Tapp, A. (1998). Quantum Cryptanalysis of Hash and Claw-Free Functions. *LATIN ’98: Theoretical Informatics*, *1380*, 163–169. [https://doi.org/10.1007/bfb0054319](https://doi.org/10.1007/bfb0054319)
- <a id="bib-carmonetal2026stwo"></a>Carmon, D., Goldberg, L., Haböck, U., Lerer, L., Lesokhin, I., Papini, S., &amp; Samocha, S. (2026). *S-two Whitepaper*. IACR Cryptology ePrint Archive, Paper 2026/532. [https://eprint.iacr.org/2026/532](https://eprint.iacr.org/2026/532)
- <a id="bib-chaillouxnayaplasenciaschrottenloher2017"></a>Chailloux, A., Naya-Plasencia, M., &amp; Schrottenloher, A. (2017). An Efficient Quantum Collision Search Algorithm and Implications on Symmetric Cryptography. *Advances in Cryptology — ASIACRYPT 2017*, 211–240. [https://doi.org/10.1007/978-3-319-70697-9\_8](https://doi.org/10.1007/978-3-319-70697-9_8)
- <a id="bib-chiesamanoharspooner2019"></a>Chiesa, A., Manohar, P., &amp; Spooner, N. (2019). Succinct Arguments in the Quantum Random Oracle Model. *Theory of Cryptography — TCC 2019*, 1–29. [https://doi.org/10.1007/978-3-030-36033-7\_1](https://doi.org/10.1007/978-3-030-36033-7_1)
- <a id="bib-chiesaojhaspooner2019fractal"></a>Chiesa, A., Ojha, D., &amp; Spooner, N. (2020). Fractal: Post-Quantum and Transparent Recursive Proofs from Holography. *Advances in Cryptology — EUROCRYPT 2020*, 769–793. [https://doi.org/10.1007/978-3-030-45721-1\_27](https://doi.org/10.1007/978-3-030-45721-1_27)
- <a id="bib-critesstewart2025"></a>Crites, E., &amp; Stewart, A. (2025). *On Reed-Solomon Proximity Gaps Conjectures*. IACR ePrint 2025/2046. [https://eprint.iacr.org/2025/2046](https://eprint.iacr.org/2025/2046)
- <a id="bib-donfehrmajenzschaffner2020"></a>Don, J., Fehr, S., &amp; Majenz, C. (2020). The Measure-and-Reprogram Technique 2.0: Multi-Round Fiat-Shamir and More. *Advances in Cryptology — CRYPTO 2020*. [https://doi.org/10.1007/978-3-030-56877-1\_21](https://doi.org/10.1007/978-3-030-56877-1_21)
- <a id="bib-donfehrmajenzschaffner2019"></a>Don, J., Fehr, S., Majenz, C., &amp; Schaffner, C. (2019). Security of the Fiat-Shamir Transformation in the Quantum Random-Oracle Model. *Advances in Cryptology — CRYPTO 2019*. [https://doi.org/10.1007/978-3-030-26951-7\_13](https://doi.org/10.1007/978-3-030-26951-7_13)
- <a id="bib-groth2016"></a>Groth, J. (2016). On the Size of Pairing-based Non-interactive Arguments. *Advances in Cryptology — EUROCRYPT 2016*. [https://doi.org/10.1007/978-3-662-49896-5\_11](https://doi.org/10.1007/978-3-662-49896-5_11)
- <a id="bib-haboecklevitpapini2024"></a>Haböck, U., Levit, D., &amp; Papini, S. (2024). *Circle STARKs*. IACR ePrint 2024/278. [https://eprint.iacr.org/2024/278](https://eprint.iacr.org/2024/278)
- <a id="bib-zip258nu63"></a>Hopwood, D.-E. (2026). *ZIP 258: Deployment of the NU6.3 Network Upgrade*. Zcash Improvement Proposal. [https://zips.z.cash/zip-0258](https://zips.z.cash/zip-0258)
- <a id="bib-hopwoodbowehornbywilcox2025"></a>Hopwood, D.-E., Bowe, S., Hornby, T., &amp; Wilcox, N. (2026). *Zcash Protocol Specification, Version v2026.7.0 &#91;NU6.2&#93;* &#91;Protocol Specification&#93;. [https://zips.z.cash/protocol/protocol.pdf](https://zips.z.cash/protocol/protocol.pdf)
- <a id="bib-zip2005ironwoodqr"></a>Hopwood, D.-E., &amp; Grigg, J. (2025). *ZIP 2005: Ironwood Quantum Recoverability*. Zcash Improvement Proposal. [https://zips.z.cash/zip-2005](https://zips.z.cash/zip-2005)
- <a id="bib-zip224orchard"></a>Hopwood, D.-E., Grigg, J., Nuttycombe, K., &amp; Bowe, S. (2022). *ZIP 224: Orchard Shielded Protocol*. Zcash Improvement Proposal. [https://zips.z.cash/zip-0224](https://zips.z.cash/zip-0224)
- <a id="bib-zip252nu5"></a>Hopwood, D.-E., &amp; teor. (2021). *ZIP 252: Deployment of the NU5 Network Upgrade*. Zcash Improvement Proposal. [https://zips.z.cash/zip-0252](https://zips.z.cash/zip-0252)
- <a id="bib-l2beatstarknet2026"></a>L2BEAT. (2026a). *L2BEAT: Starknet project page*. L2BEAT, scaling/projects/starknet, milestones, sequencing and costs sections, read 15 and 29 September and 20 October 2026. [https://l2beat.com/scaling/projects/starknet](https://l2beat.com/scaling/projects/starknet)
- <a id="bib-l2beatzksyncera2026"></a>L2BEAT. (2026b). *L2BEAT: ZKsync Era project page*. L2BEAT, scaling/projects/zksync-era, state-validation section, read 15 September and 20 October 2026. [https://l2beat.com/scaling/projects/zksync-era](https://l2beat.com/scaling/projects/zksync-era)
- <a id="bib-matterlabsboojum2026"></a>Matter Labs. (2026). *Boojum: proof configuration and FRI schedule*. GitHub repository of Matter Labs, zksync-crypto, crate boojum, tag v0.32.11 (commit 80581a12, full hash in the URL). [https://github.com/matter-labs/zksync-crypto/tree/80581a12573cc4399496fba47f2f693b68202719/crates/boojum](https://github.com/matter-labs/zksync-crypto/tree/80581a12573cc4399496fba47f2f693b68202719/crates/boojum)
- <a id="bib-nighthawkzcashblock3428143"></a>Nighthawk Apps. (2026). *Zcash block 3428143*. Zcash Block Explorer. [https://mainnet.zcashexplorer.app/blocks/3428143](https://mainnet.zcashexplorer.app/blocks/3428143)
- <a id="bib-polygonzeroplonky2_2022"></a>Polygon Zero Team. (2022). *Plonky2: Fast Recursive Arguments with PLONK and FRI*. Polygon Zero technical whitepaper. [https://github.com/0xPolygonZero/plonky2/blob/main/plonky2/plonky2.pdf](https://github.com/0xPolygonZero/plonky2/blob/main/plonky2/plonky2.pdf)
- <a id="bib-zcashtachyon2026"></a>Project Tachyon. (2026). *Roadmap*. Zcash project documentation. [https://tachyon.z.cash/roadmap/](https://tachyon.z.cash/roadmap/)
- <a id="bib-renz2026"></a>Renz, A. (2026). *Post-Quantum Risk in Deployed Zero-Knowledge Architectures: A Layered Analysis*. Self-published technical report, Zenodo. [https://doi.org/10.5281/zenodo.21425310](https://doi.org/10.5281/zenodo.21425310)
- <a id="bib-shor1994"></a>Shor, P. W. (1994). Algorithms for quantum computation: discrete logarithms and factoring. *Proceedings of the 35th Annual Symposium on Foundations of Computer Science (FOCS)*, 124–134. [https://doi.org/10.1109/SFCS.1994.365700](https://doi.org/10.1109/SFCS.1994.365700)
- <a id="bib-starknetv0143mainnetstatus2026"></a>Starknet. (2026a). *Mainnet 0.14.3 upgrade*. Starknet status page, scheduled-maintenance record. [https://status.starknet.io/incidents/6l23lrrdvy9y](https://status.starknet.io/incidents/6l23lrrdvy9y)
- <a id="bib-starknetv0144mainnetstatus2026"></a>Starknet. (2026b). *Mainnet upgrade to v0.14.4*. Starknet status page, scheduled-maintenance record. [https://status.starknet.io/incidents/wqlk2plzryd4](https://status.starknet.io/incidents/wqlk2plzryd4)
- <a id="bib-stoneprover"></a>StarkWare. (2023). *Stone Prover*. GitHub repository, starkware-libs/stone-prover. [https://github.com/starkware-libs/stone-prover](https://github.com/starkware-libs/stone-prover)
- <a id="bib-starkwaresharp"></a>StarkWare. (2025a). *SHARP*. Starknet documentation, learn/protocol/sharp. [https://docs.starknet.io/learn/protocol/sharp](https://docs.starknet.io/learn/protocol/sharp)
- <a id="bib-stwostarknet2025"></a>StarkWare. (2025b). *S-two Is Live on Starknet Mainnet: The Fastest Prover for a More Private Future*. Starknet blog. [https://www.starknet.io/blog/s-two-is-live-on-starknet-mainnet-the-fastest-prover-for-a-more-private-future/](https://www.starknet.io/blog/s-two-is-live-on-starknet-mainnet-the-fastest-prover-for-a-more-private-future/)
- <a id="bib-stworeadme2026"></a>StarkWare. (2026a). *Stwo*. GitHub repository README, starkware-libs/stwo. [https://github.com/starkware-libs/stwo](https://github.com/starkware-libs/stwo)
- <a id="bib-stwocairoreadme2026"></a>StarkWare. (2026b). *stwo-cairo: Cairo AIR and Prover on Stwo*. GitHub repository, starkware-libs/stwo-cairo. [https://github.com/starkware-libs/stwo-cairo](https://github.com/starkware-libs/stwo-cairo)
- <a id="bib-starkwarerecursivecircuit2026"></a>StarkWare. (2026c). *Minutes to Seconds: Efficiency Gains with Recursive Circuit Proving*. StarkWare blog, 31 March 2026. [https://starkware.co/blog/minutes-to-seconds-efficiency-gains-with-recursive-circuit-proving/](https://starkware.co/blog/minutes-to-seconds-efficiency-gains-with-recursive-circuit-proving/)
- <a id="bib-starknetv0143prerelease2026"></a>StarkWare. (2026d). *Starknet v0.14.3 Prerelease Notes*. Starknet community forum, created 26 May 2026, edited 18 June 2026. [https://community.starknet.io/t/starknet-0-14-3-pre-release-notes/116211](https://community.starknet.io/t/starknet-0-14-3-pre-release-notes/116211)
- <a id="bib-starknetpqroadmap2026"></a>StarkWare. (2026e). *The Architecture Advantage: Starknet’s Quantum-Readiness Roadmap*. StarkWare blog. [https://starkware.co/blog/the-architecture-advantage-starknets-quantum-readiness-roadmap/](https://starkware.co/blog/the-architecture-advantage-starknets-quantum-readiness-roadmap/)
- <a id="bib-starknetv0144prerelease2026"></a>StarkWare. (2026f). *Starknet v0.14.4 Prerelease Notes*. Starknet community forum, created 9 September 2026. [https://community.starknet.io/t/starknet-v0-14-4-prerelease-notes/116341](https://community.starknet.io/t/starknet-v0-14-4-prerelease-notes/116341)
- <a id="bib-swihart2026zodl"></a>Swihart, J. (2026). *Why now? ZODL update on Zcash*. Zcash Community Forum. [https://forum.zcashcommunity.com/t/why-now-zodl-update-on-zcash/55644](https://forum.zcashcommunity.com/t/why-now-zodl-update-on-zcash/55644)
- <a id="bib-zcashhalo2book2026"></a>Zcash. (2026). *The halo2 Book*. zcash.github.io/halo2, read 15 September 2026. [https://zcash.github.io/halo2/](https://zcash.github.io/halo2/)
- <a id="bib-zksyncboojum2023"></a>ZKsync. (2023). *Boojum Upgrade: zkSync Era’s New High-Performance Proof System for Radical Decentralization*. ZKsync blog. [https://paragraph.com/@zksync/boojum-upgrade-zksync-era-s-new-high-performance-proof-system-for-radical-decentralization](https://paragraph.com/@zksync/boojum-upgrade-zksync-era-s-new-high-performance-proof-system-for-radical-decentralization)
- <a id="bib-zknationgovernance2024"></a>ZKsync Association. (2024). *Welcome to ZKsync Onchain Governance*. ZK Nation blog. [https://zknation.io/blog/zksync-governance-system](https://zknation.io/blog/zksync-governance-system)
- <a id="bib-zip9zksyncv27"></a>ZKsync Association. (2025). *ZIP-9: V27 EVM Emulation Upgrade*. ZK Nation governance forum. [https://forum.zknation.io/t/zip-9-v27-evm-emulation-upgrade/626](https://forum.zknation.io/t/zip-9-v27-evm-emulation-upgrade/626)

---

**← 上一页：** [第 34 章：重新审视 STARK 与 FRI](ch34-starks-fri-revisited) ｜ **下一页：** [第 36 章：区块链的量子威胁模型](../part-7-pqc-blockchain/ch36-blockchain-threat-model) →

[返回部分索引](index) ｜ [返回总目录](../index)

*最后更新：Oct 21, 2026*
