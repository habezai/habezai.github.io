---
title: Chapter-38-Wallets,-Addresses,-and-Key-Rotation
parent: Part-7-Post-Quantum-Blockchain
---

# <a id="_top"></a>第 38 章：钱包、地址与密钥轮换

[首页](../index) › [第七部分：后量子区块链](index) › 第 38 章：钱包、地址与密钥轮换

## 本页目录

- [一笔从 BIP-32 上的 ECDSA 迁移到 ML-DSA-65 的 Strand 钱包](#a-strand-wallet-migrating-from-ecdsa-over-bip-32-to-ml-dsa-65)
- [BIP-32 派生：硬化与非硬化、只读](#bip-32-derivation-hardened-versus-non-hardened-watch-only)
- [四部分钱包迁移指南](#the-four-part-wallet-migration-playbook)
  - [按托管形态挑选候选](#pick-the-candidate-per-custody-shape)
  - [设计派生树](#design-the-derivation-tree)
  - [规划轮换节奏](#plan-the-rotation-cadence)
  - [用复合完成切换](#cutover-with-a-composite)
- [密码分析：三类钱包攻击面攻击](#cryptanalysis-three-wallet-surface-attack-categories)
- [取舍](#tradeoffs)
- [练习](#exercises)
- [参考文献](#references)

分层确定性（HD）钱包是从一个种子到多把签名密钥的派生树。在 BIP-32（Wuille, 2012）下，钱包还可以向只读钱包提供扩展公钥，正如 BIP-32 自身的用例为审计员和商家的 Web 服务器所做的那样。只读钱包从该密钥计算树中位于其下方的地址，并跟踪进出这些地址的付款。它不持有任何私钥，因此接管它的攻击者能看到付款，却无法花费它们。

观察者之所以能做到这一点，是因为在 secp256k1 上，BIP-32 可以让子公钥成为父公钥加上一个仅由扩展公钥确定的点，而观察者自行计算该点。本章考虑的后量子候选都没有这种仅凭公钥的派生映射。ML-DSA 对其公钥做舍入，而舍入不与加上偏移量交换。基于哈希的候选承诺到一个由秘密种子材料计算出的树根，因此子节点的根需要秘密。在它们每一个之下，派生子公钥都需要秘密。因此，字面形式的 BIP-32 是 secp256k1 特有的，开放式的只读钱包若不经重新设计就无法在迁移后存活。

后量子签名还带来逐密钥状态。有状态哈希方案（XMSS-MT（Hülsing et al., 2018）和 LMS（McGrew et al., 2019））要求签名者永不复用一次性密钥索引。不在手机、桌面和硬件之间同步索引的多设备钱包，会有跨设备复用索引的风险。一把被复用的、对两条不同消息签名的一次性密钥，可能使该方案的安全性崩溃并容许伪造。

后量子钱包可以保留 BIP-32 的路径树以及为每个子节点赋予种子的 HMAC-SHA-512 调度，本章的设计正是如此。然后每个子密钥来自后量子方案自身的确定性密钥生成，在该子节点的种子上运行。在链尖 2026，没有任何 Bitcoin Improvement Proposal（BIP）、SatoshiLabs Improvement Proposal（SLIP）或 IETF RFC 定义 BIP-32 的后量子对应物。

第 37 章为逐花费交易攻击面确立了四个候选（classical-secp256k1 基线、ML-DSA-65、SLH-DSA-128s、Ed25519+ML-DSA-65 复合）。第 38 章新增两个有状态哈希候选（XMSS-MT 和 LMS），它们在仅硬件钱包的单设备托管中重新进入考虑。第 37 章中取消有状态方案在交易攻击面资格的理由（没有可靠的多设备同步）在此作为逐托管形态的过滤器回归，而非全球性排除。

## <a id="a-strand-wallet-migrating-from-ecdsa-over-bip-32-to-ml-dsa-65"></a>一笔从 BIP-32 上的 ECDSA 迁移到 ML-DSA-65 的 Strand 钱包

第 36 章夹具中的 Strand 钱包攻击面在 ECDSA-secp256k1 上部署 BIP-32 HD 派生，$X = 10$ 年（典型种子生命周期）、$Y = 4$ 年（托管运营者的地址簿完全迁移）。在 NCSC 2035 规划情景（$Z = 9$）下，按第 36 章练习 4，钱包攻击面的 Mosca 窗口为 5 年。运营 Strand 的运营者按托管形态选择一种后量子原语，并针对新原语所支持的 BIP-32 不变量重新设计派生树。

遗留派生链是 BIP-32 的（Wuille, 2012），并采用 BIP-44 的路径布局（Palatinus &amp; Rusnak, 2014）：主种子通过以常量 `"Bitcoin seed"` 为键的 HMAC-SHA-512 扩展为主扩展密钥。子密钥在深度 1（用途）、2（币种）、3（账户）、4（找零）、5（地址索引）处派生。前三层是硬化分支；后两层是非硬化分支，这使只读钱包能够仅凭父公钥派生子公钥。每个地址派生到一个 33 字节压缩 secp256k1 公钥。地址本身对遗留 P2PKH 或 P2WPKH 输出是 20 字节哈希，对 P2TR 则是 32 字节调整后公钥。

在 ML-DSA-65（National Institute of Standards and Technology, 2024a）下，链形态发生变化。钱包将 BIP-32 的 HMAC-SHA-512 链码调度复用为一种*类 BIP-32 种子调度*：每一步产生 32 字节的子种子和 32 字节的子链码。这不是字面的 BIP-32 子密钥派生，后者是按 secp256k1 标量偏移定义的。在 ML-DSA 下，BIP-32 路径语法和链码传播得以保留，但子密钥是通过将派生出的 32 字节种子馈入该方案的确定性密钥扩展层产生的，类似于 FIPS 204 中的 `ML-DSA.KeyGen_internal(`$\xi$`)`。对外的 `ML-DSA.KeyGen()` API 不接受调用方提供的种子：它从经批准的 RBG 抽取自己的 32 字节种子并调用 `KeyGen_internal`。若要为这一类 BIP-32 的 PQ-HD 构造制定 FIPS 验证配置文件，需要规定确定性种子调度如何与经批准的 RBG 及密钥生成边界对接。

硬化分支存活，因为硬化派生仅对字节运作：钱包从每个子种子运行确定性种子扩展，产生一个 ML-DSA-65 密钥对（按 FIPS 204 表 2，1952 字节公钥、3309 字节签名）。非硬化分支*不*存活，因为 ML-DSA 没有仅凭公钥的派生映射。在 ML-DSA-65 上的只读钱包要么退化为仅硬化的树（钱包保留父秘密以派生任何分支），要么接受只读地址来自与花费地址不同的父节点（对派生层次结构的重新设计）。

链上地址绑定的部分来自第 37 章。在 Bitcoin 上，钱包进入一条两层路径。BIP-360 P2MR（Beast et al., 2024）是长期暴露密钥路径的缓解：一种与 Taproot 相邻的、仅脚本的输出，它去掉总是暴露的密钥路径并承诺到脚本树默克尔根。本章将其视为最具体的公开提案，并用作贯穿的长期暴露缓解示例。第 37 章的地址格式一节记录了 BIP-360 的状态。

本章随后在这样一种 P2MR 风格承诺模式之上，为一种假设性的未来 PQ 签名软分叉建模。那个未来层*不属于 BIP-360*。它将定义的 ML-DSA / SLH-DSA 输出类型以及 `(public_key, signature)` 的 P2WPKH 风格先承诺后暴露见证，是本章的模型。BIP-360 P2MR 本身*不*增加后量子签名方案；它只改变 Bitcoin 输出承诺花费条件的方式。

在 Ethereum 上，钱包在 ERC-4337（Buterin et al., 2021）下进入智能合约钱包的部署字节码，ML-DSA 验证器存在于账户 `validateUserOp` 逻辑中，而非原生 EOA 签名校验中。生命周期（本地签名、广播、等待打包）与第 37 章交易攻击面迁移相同。本章的新成分是端到端的钱包侧派生链：主种子、类 BIP-32 派生路径、子密钥、公钥哈希（Bitcoin）或钱包合约地址（Ethereum），最后是花费。

## <a id="bip-32-derivation-hardened-versus-non-hardened-watch-only"></a>BIP-32 派生：硬化与非硬化、只读

BIP-32（Wuille, 2012）规定了一个子密钥派生函数，接受三个输入：父密钥（硬化模式下为秘密，非硬化模式下为公开）、32 字节链码，以及 32 位索引。该函数以链码为键、以（父密钥, 索引）对为数据，应用 HMAC-SHA-512。64 字节的 HMAC 输出拆分为 32 字节子密钥偏移和 32 字节子链码。硬化模式在父秘密前前置一个 `0x00` 字节；非硬化模式使用序列化的父公钥。在任一模式下，持有父 secp256k1 标量的人通过将偏移量加到其上（模曲线群阶）得到子私钥。硬化位是索引的最高位：低于 $2^{31}$ 的索引为非硬化；等于或高于 $2^{31}$ 的索引为硬化。该约定用尾随撇号标记硬化分支：`m/44'/0'/0'/0/0`。

硬化模式对任何签名原语都可行，因为派生仅对字节运作。钱包从子种子运行该方案的确定性种子扩展，以在运营者选定的任何原语下产生密钥对。ML-DSA-65、SLH-DSA-128s、Ed25519+ML-DSA-65 复合、XMSS-MT 和 LMS 都容许在*类 BIP-32* 的硬化种子调度下进行硬化派生。HMAC-SHA-512 链码传播和路径语法（`m/44'/0'/0'/0'/0'`）得以延续，但子密钥是由从派生种子运行的 PQ 方案自身确定性密钥扩展层产生的，而非由 BIP-32 的 secp256k1 标量加法规则产生。因此，PQ 钱包继承 BIP-32 的词汇和路径互操作性，而不继承 BIP-32 的曲线特定公钥派生。

对于 XMSS-MT 和 LMS，密钥生成边界比上文 ML-DSA 种子调度所满足的更为严格。SP 800-208 要求它们的种子来自熵源位于密码模块内部的经批准随机比特生成器（Cooper et al., 2020, sec. 6 and §8.1）。因此，从钱包主种子派生出的种子不属于这两种方案经批准的密钥生成。

生产级 PQ-HD 配置文件还应该按原语、网络、账户角色和密钥用途对派生种子做域分离（例如一个带配置文件版本标签的标签，如 `"Strand-PQHD/v1/ML-DSA-65/signing"`），而非将 BIP-32 字节流视为全局可复用的熵。若无域分离，ML-DSA、SLH-DSA、XMSS 和 LMS 之间相同的路径 + 相同的种子将耦合不相关的密钥材料，并削弱 PQ-HD 构造本应提供的方案独立性。

非硬化模式要求原语支持仅凭公钥的派生映射。在 secp256k1 上的 ECDSA 下，父公钥是曲线点 $K_\text{par}$；子公钥是 $K_i = K_\text{par} + tG$，其中调整量 $t$ 是 32 字节 HMAC 偏移，$G$ 是曲线生成元。持有父公钥和链码（不含父秘密）的观察者无需持有任何秘密密钥即可计算子公钥。两者合在一起构成扩展公钥（xpub：序列化的父公钥与链码连接）。这就是 BIP-32 的只读钱包属性：托管运营者将 xpub 发布给观察者。观察者派生出每个子地址并监控余额；观察者无法花费。

ML-DSA-65 不容许仅凭公钥的派生。按 FIPS 204，ML-DSA 公钥编码 $\rho$（一个 32 字节种子，$A$ 从其扩展而来）和 $\mathbf{t}_1$（$\mathbf{t} = A\mathbf{s}_1 + \mathbf{s}_2$ 的高位比特，在 Power2Round 丢弃每个系数的低 13 位之后）。私钥编码 $\rho$、$K$、$tr$、$\mathbf{s}_1$、$\mathbf{s}_2$ 和 $\mathbf{t}_0$。不存在能仅凭父公钥产生有效子 $(\rho_c, \mathbf{t}_{1,c})$ 的标量偏移类比。要产生有效子节点，需要在新种子材料上运行 ML-DSA.KeyGen 以抽取新的 $\mathbf{s}_1, \mathbf{s}_2$ 并重新派生一切。

下文图 38.1 比较遗留 ECDSA-secp256k1 下的 BIP-32 派生树与 ML-DSA-65 下的重新设计树。该图标出哪些派生边在每一侧存活，哪些需要重新设计。

![ECDSA 与 ML-DSA-65 下的 BIP-32 派生](../figures/ch38-fig1.svg)

*图 38.1。ECDSA 与 ML-DSA-65 下 BIP-32 派生的存活情况。左：每个 BIP-44 步骤在 ECDSA 下都存活，因为该曲线容许仅凭公钥的派生。右：主扩展和三个硬化节点（用途、coin\_type、账户）在 ML-DSA-65 下存活；两个非硬化步骤（找零、address\_index）不存活，标志着只读属性成为迁移的牺牲品。*

其余四个后量子候选以各自的结构性原因未通过同一测试。只有遗留基线通过它。

| 候选 | 仅凭公钥映射 | 结构性原因 |
| --- | --- | --- |
| ECDSA-secp256k1 | 是 | 子点为 $K_\text{par} + tG$ |
| ML-DSA-65 | 否 | 对 $(\rho, \mathbf{t}_1)$ 无标量偏移类比 |
| SLH-DSA-128s | 否 | 新种子材料馈入超树 |
| Ed25519+ML-DSA-65 | 否 | ML-DSA 那一半强制仅硬化 |
| XMSS-MT | 否 | 逐树种子派生自一个秘密种子，即 RFC 8391 推荐的伪随机构造 |
| LMS | 否 | 单树；多层时逐层新种子 |

SLH-DSA-128s 私钥是 `SK.seed`、`SK.prf`、`PK.seed`、`PK.root`，公钥是 `PK.seed`、`PK.root`。每个签名密钥都从新种子材料生成，馈入 FORS 加 WOTS+ 超树构造（第 17 章）（National Institute of Standards and Technology, 2024b）。复合在复合层面仅硬化，因为两半必须一致地派生。有状态哈希方案（XMSS-MT（Hülsing et al., 2018），其逐树种子如 RFC 8391 所推荐的那样派生自一个秘密种子；以及 LMS 的多层形式，即分层签名系统（Hierarchical Signature System）（McGrew et al., 2019），其密钥独立生成）从秘密种子而非共享的公钥派生映射派生子树密钥（Cooper et al., 2020）。SP 800-208 §6.1 和 §6.2 要求合规模块为每个 LMS 实例和每棵 XMSS 树（包括一个 XMSS-MT 密钥的各棵树）生成一个单独的随机秘密种子（Cooper et al., 2020）。在这样的模块中，XMSS-MT 的各棵树也独立播种。

因此，除非钱包运营者运行重新设计的层次结构，只读属性就是迁移的牺牲品。一种重新设计是*有界只读*架构：钱包为下一个监控区间预派生有限的一批地址，并将该批次（或对其的默克尔承诺）作为签名的*视图描述符*发布。观察者监控这个有界视野。超出该视野的新地址需要钱包运营者重新发布。

在这种重新设计下，“xpub”一词具有误导性。在 BIP-32 中，xpub 授权无界的非硬化子公钥派生；在仅硬化的 PQ 派生下，发布公钥加链码并不会给观察者提供超出钱包运营者已明确预派生并发布范围的任何派生能力。该重新设计放弃了开放式只读属性，增加了一种周期性发布的属性：观察者必须按声明的节奏刷新视图描述符，而派生能力现在位于钱包运营者一侧。

## <a id="the-four-part-wallet-migration-playbook"></a>四部分钱包迁移指南

### <a id="pick-the-candidate-per-custody-shape"></a>按托管形态挑选候选

Strand 运营者基于状态管理容忍度和签名大小经济学，为每种托管形态挑选一种原语。每种形态对这两条轴的约束各不相同，并且每种都有一个短键，供适配矩阵用作列标题。

| 托管形态 | 矩阵键 | 状态约束 |
| --- | --- | --- |
| 单设备热钱包 | `hot1` | 需要防篡改存储和原子计数器 |
| 多设备热钱包 | `hot+` | 跨设备的实时状态同步不可靠 |
| 仅硬件冷钱包 | `cold-hw` | 极少签名；一个安全元件即可 |
| 多签冷钱包 | `msig` | $N$ 中的 $M$ 台设备；每位共同签名者保留自己的密钥和自己的索引 |

单设备模型只有在相当于硬件钱包的设备上，而非典型消费级手机软件热钱包上，才能在每一条受支持的复位、出厂恢复和备份重放路径下存活。多设备热钱包在手机、桌面和浏览器插件之间共享种子。在独立设备之间协调单调递增的一次性密钥索引会引入竞态条件。在有状态方案下，后果是索引复用，以及在复用索引上的下一次签名出现可促成伪造的崩溃。

第一个内联代码块走过 6 乘 4 的适配矩阵。下述函数是 `wallet_rotation.custody_fit` 在六种原语和四种托管形态上的教学切片。

```python
# Block 1: pedagogical slice of wallet_rotation.custody_fit (stdlib only).
SHAPES = ("hot1", "hot+", "cold-hw", "msig")


PRIMS = {
    "ECDSA-secp256k1":   {"legacy": True,  "state": (1, 1, 1, 1), "marginal": (0, 0, 0, 0)},
    "ML-DSA-65":         {"legacy": False, "state": (1, 1, 1, 1), "marginal": (0, 0, 0, 0)},
    "SLH-DSA-128s":      {"legacy": False, "state": (1, 1, 1, 1), "marginal": (1, 1, 0, 0)},
    "Ed25519+ML-DSA-65": {"legacy": False, "state": (1, 1, 1, 1), "marginal": (0, 0, 0, 0)},
    "XMSS-MT":           {"legacy": False, "state": (1, 0, 1, 1), "marginal": (1, 0, 0, 0)},
    "LMS":               {"legacy": False, "state": (1, 0, 1, 1), "marginal": (1, 0, 0, 0)},
}




def fit(primitive, idx):
    p = PRIMS[primitive]
    if p["legacy"]:
        return "legacy"
    if not p["state"][idx]:
        return "unfit"
    return "marginal" if p["marginal"][idx] else "fit"




print(f"{'primitive':<19} {'hot1':<10} {'hot+':<10} {'cold-hw':<10} msig")
for primitive in PRIMS:
    a = fit(primitive, 0)
    b = fit(primitive, 1)
    c = fit(primitive, 2)
    d = fit(primitive, 3)
    print(f"{primitive:<19} {a:<10} {b:<10} {c:<10} {d}")
# ==> primitive           hot1       hot+       cold-hw    msig
# ==> ECDSA-secp256k1     legacy     legacy     legacy     legacy
# ==> ML-DSA-65           fit        fit        fit        fit
# ==> SLH-DSA-128s        marginal   marginal   fit        fit
# ==> Ed25519+ML-DSA-65   fit        fit        fit        fit
# ==> XMSS-MT             marginal   unfit      fit        fit
# ==> LMS                 marginal   unfit      fit        fit
```

本章打印的每一个 Python 代码块，同时也是配套仓库 `chapter-code/ch38/` 目录下的一个独立文件，每个代码块一个文件。[附录 C](../appendices/appendix-c-environment-setup) 涵盖了克隆方式和它们运行的环境。

ECDSA-secp256k1 处处为 `legacy`：它是迁移前基线，而非迁移目标。ML-DSA-65 通过每一种形态。3,309 字节的签名和在商用硬件上的快速验证都满足热路径和冷路径的约束（具体周期数依赖基准测试，FIPS 204 并未标准化）。SLH-DSA-128s 在逐花费热路径上为 `marginal`，因为 7,856 字节的签名紧压字节预算，且签名在受限处理器上代价高昂。其前置方案 SPHINCS+-SHA2-128s-simple 在可移植 C 中，在 pqm4 的 Cortex-M4 基准测试板上以 24 MHz 时钟运行，签名约需 319 秒（Kannwischer et al., 2026）。在运营者极少签名的冷路径上，它为 `fit`。复合在处处为 `fit`，开销为 64 字节和一次 Ed25519 验证。

XMSS-MT 和 LMS 在冷形态上为 `fit`，在单一安全元件内可以实施严格的单调计数器状态。它们在单设备热钱包上为 `marginal`。NIST SP 800-208 §8.1 要求在经验证的硬件模块内签名，该模块不能导出私钥材料，并在释放签名之前将递增后的叶索引写入非易失性存储（Cooper et al., 2020）。单设备热钱包只有在签名模块满足这些要求时才是合规签名者。它们在多设备热钱包（`hot+`）上为 `unfit`，因为那种形态跨设备复制一个种子，而单调递增的一次性密钥索引无法在同一密钥的独立副本之间协调而不暴露于竞态条件。

多签冷钱包（`msig`）是相反的安排：每位共同签名者持有一把带自己索引的独立密钥，因此每台设备是 `cold-hw` 单签名者状态机，不共享任何索引。SP 800-208 §7 描述了这种密钥安排，即分离模块中的独立密钥，不过它是针对一个接受其中任一签名的验证器，而非一个法定人数（Cooper et al., 2020）。残余风险是逐共同签名者的（克隆、备份重放，或任一共同签名者密钥的陈旧恢复），而运营成本是 `cold-hw` 状态纪律乘以 $N$。

下文图 38.2 是托管形态对原语适配矩阵。单元格用冗余的非颜色编码（标签文本加每个类别的角标）表示适配决策（`legacy`、`fit`、`marginal`、`unfit`），以便该图在单色渲染下仍然可读。

![托管形态对原语适配矩阵](../figures/ch38-fig2.svg)

*图 38.2。托管形态对原语适配矩阵。列：hot1（单设备热钱包）、hot+（多设备热钱包）、cold-hw（仅硬件冷钱包）、msig（多签冷钱包）。ML-DSA-65 和 Ed25519+ML-DSA-65 适配全部四种形态。SLH-DSA-128s 在两条热路径上为 marginal，在冷路径上为 fit。XMSS-MT 和 LMS 在仅硬件冷存储上以及在独立密钥多签冷钱包上为 fit，那里每台共同签名设备保留自己的密钥和索引；在单设备热钱包上为 marginal，那里合规签名需要满足 SP 800-208 §8.1 密钥限制和持久状态要求的硬件模块；在任何跨设备共享一个种子的形态上为 unfit。*

保守假设偏好把 SLH-DSA-128s 推到任何冷存储形态的首位。纯哈希安全论证依赖于底层 PRF 的伪随机性，以及底层哈希函数（SHA-2 或 SHAKE）的原像抗性及相关性质，其假设集在第 18 章中命名。它不依赖于结构化格假设。硬件适配偏好把 XMSS-MT 或 LMS 推到任何单设备形态的首位，适用于签名时间和签名大小要紧的受限硬件。NIST SP 800-208 §4 和 §5 固定了经批准的 LMS 和 XMSS-MT 配置文件（Cooper et al., 2020），其中若干产生的签名远小于 SLH-DSA-128s 的 7,856 字节（National Institute of Standards and Technology, 2024b）。按 RFC 8391 §4.2.3 和 RFC 8554 §5.4 的长度公式，XMSSMT-SHA2\_20/2\_256 产生 4,963 字节的签名，LMOTS\_SHA256\_N32\_W8 之上的 LMS\_SHA256\_M32\_H10 产生 1,452 字节的签名（Hülsing et al., 2018; McGrew et al., 2019）。签名时间是另一个问题：两个标准都没有发布基准，成本取决于参数集、实现和平台。代价是索引计数器必须存在于非易失性内存中，并在每次签名前原子推进。以丢失或回退的状态恢复同一密钥是一次密钥复用事件。

### <a id="design-the-derivation-tree"></a>设计派生树

所选候选下的派生树保留 BIP-32 硬化分支，并按存活图重做非硬化分支。第二个内联代码块在 ECDSA 和 ML-DSA-65 下走过 BIP-44 风格路径 `m/44'/0'/0'/0/0`，并打印每种情况下哪些步骤存活。

```python
# Block 2: pedagogical slice of wallet_rotation.derivation_tree (stdlib only).
import hmac
from hashlib import sha512


# ECDSA-secp256k1 admits a public-key-only derivation (scalar offset on the
# curve), so non-hardened branches survive. The post-quantum candidates
# below have no such map; only hardened branches survive.
NON_HARDENED_OK = {
    "ECDSA-secp256k1":   True,
    "ML-DSA-65":         False,
    "SLH-DSA-128s":      False,
    "Ed25519+ML-DSA-65": False,
    "XMSS-MT":           False,
    "LMS":               False,
}




def derive_step(parent_secret, chain_code, index, hardened):
    if hardened:
        idx_bytes = (index | 0x80000000).to_bytes(4, "big")
        data = b"\x00" + parent_secret + idx_bytes
    else:
        # Pedagogical placeholder: real BIP-32 non-hardened mode hashes
        # the serialized parent public key plus the index. This walker
        # substitutes parent_secret so the chain-code propagation continues
        # past non-hardened steps; the survival flag is the actual signal.
        data = parent_secret + index.to_bytes(4, "big")
    out = hmac.new(chain_code, data, sha512).digest()
    return out[:32], out[32:]




def walk(primitive, master_seed, path):
    master = hmac.new(b"Bitcoin seed", master_seed, sha512).digest()
    secret, chain_code = master[:32], master[32:]
    rows = [f"  {'master':<8} supported"]
    for raw in [p for p in path.split("/")[1:] if p]:
        hardened = raw.endswith("'")
        idx = int(raw[:-1] if hardened else raw)
        secret, chain_code = derive_step(secret, chain_code, idx, hardened)
        label = f"m/{idx}{'h' if hardened else ' '}"
        flag = "supported" if (hardened or NON_HARDENED_OK[primitive]) else "NOT supported"
        rows.append(f"  {label:<8} {flag}")
    return rows




SEED = bytes.fromhex(
    "000102030405060708090a0b0c0d0e0f"
    "101112131415161718191a1b1c1d1e1f"
)
PATH = "m/44'/0'/0'/0/0"
for primitive in ("ECDSA-secp256k1", "ML-DSA-65"):
    print(f"-- {primitive} on {PATH} --")
    for row in walk(primitive, SEED, PATH):
        print(row)
# ==> -- ECDSA-secp256k1 on m/44'/0'/0'/0/0 --
# ==>   master   supported
# ==>   m/44h    supported
# ==>   m/0h     supported
# ==>   m/0h     supported
# ==>   m/0      supported
# ==>   m/0      supported
# ==> -- ML-DSA-65 on m/44'/0'/0'/0/0 --
# ==>   master   supported
# ==>   m/44h    supported
# ==>   m/0h     supported
# ==>   m/0h     supported
# ==>   m/0      NOT supported
# ==>   m/0      NOT supported
```

在 ECDSA 下每个步骤都存活，因为非硬化派生在曲线上运作。在 ML-DSA-65 下，三个硬化步骤存活，但两个尾随的非硬化步骤（BIP-44 约定中的 `change` 和 `address_index`）不存活。ML-DSA-65 下的钱包有两种重新设计方案。方案 A：在每一层将 `change/address_index` 的非硬化尾部替换为硬化分支。钱包保留父秘密以按需派生子地址，接受失去只读属性。方案 B：运行上文“BIP-32 派生：硬化与非硬化、只读”一节中的有界只读架构。每个子账户在硬化分支上派生。钱包运营者发布一个覆盖下一个监控区间的签名视图描述符。观察者按声明的节奏刷新，并在刷新之间监控一组有界的预派生地址。

两种重新设计都通过第 37 章的两层 Bitcoin 路径交付（BIP-360 P2MR 作为长期暴露密钥路径的缓解，外加一个在花费时定义 ML-DSA / SLH-DSA 输出类型的未来 PQ 签名软分叉）。在 Ethereum 上，它们通过 ERC-4337 下的 CREATE2 风格智能账户地址交付，ML-DSA 验证器位于账户 `validateUserOp` 逻辑中。端到端的地址派生链是：主种子、候选下的类 BIP-32 硬化派生路径、子密钥、公钥哈希（Bitcoin）或钱包合约地址（Ethereum）、花费。

### <a id="plan-the-rotation-cadence"></a>规划轮换节奏

轮换节奏是运营者对钱包攻击面 Mosca 窗口的回应。第 36 章的钱包攻击面有 $X = 10$ 和 $Y = 4$。三个 Z 情景约束运营者的规划。激进情景是 $Z = 4$，恰好 $Z = Y$：迁移必须今天就启动，并且会在 CRQC 到达时才完成，从而不留给固定间隔轮换任何安全区间。NCSC 2035 规划情景是 $Z = 9$，锚定于 NCSC 的 2035 迁移完成里程碑（UK National Cyber Security Centre, 2025）。那是运营者可以据以规划的*目标日期*，而非 NCSC 对密码学相关量子计算机于 2035 年到达的预测。2040 年中期情景是 $Z = 14$，恰好 $Z = X + Y$：CRQC 在钱包种子生命周期加迁移的末尾到达，因此突破窗口收窄到零而非变为负值。第三个内联代码块在全部三个情景上运行推荐函数。

```python
# Block 3: pedagogical slice of wallet_rotation.mosca_wallet (stdlib only).
def breach_years(X, Y, Z):
    return X + Y - Z




def recommend(X, Y, Z):
    breach = breach_years(X, Y, Z)
    safe_window = max(0, Z - Y)
    if breach <= 0:
        return ("calendar", Y)
    if safe_window >= 1:
        return ("every-N-years", safe_window)
    return ("external-trigger", 0)




# Strand wallet surface from Ch 36: X=10, Y=4.
X, Y = 10, 4
for label, Z in (("aggressive Z=4", 4), ("ncsc-2035 Z=9", 9), ("mid-2040 Z=14", 14)):
    cadence, N = recommend(X, Y, Z)
    breach = breach_years(X, Y, Z)
    print(f"{label}: breach={breach:>3}y -> {cadence}, N={N}y")
# ==> aggressive Z=4: breach= 10y -> external-trigger, N=0y
# ==> ncsc-2035 Z=9: breach=  5y -> every-N-years, N=5y
# ==> mid-2040 Z=14: breach=  0y -> calendar, N=4y
```

在激进情景下，$Z = Y$ 使固定间隔轮换的安全窗口为零年。没有任何固定间隔节奏能清除 Mosca 不等式。推荐回退到 `external-trigger`。只有当触发器足够早地触发、留出迁移时间时，那才是有意义的缓解。在实践中，$Z = Y$ 下可行的回应是立即紧急迁移、明确减少钱包暴露（冻结或转移风险余额），或明确接受风险。在 NCSC 2035 规划情景下，$Z - Y = 5$ 年的安全窗口容许五年轮换间隔，使有效种子生命周期降至 5 并清除突破。在 2040 年中期下，不存在突破。运营者按地址簿已经更新的同一日历节奏轮换（每 $Y = 4$ 年）。

在上文三个情景中，有一种节奏选项从未被选中。`every-N-transactions` 节奏按花费次数而非日历时间限制逐密钥暴露。每当 `every-N-years` 可行时它就可行，但运营成本更高（每笔交易计数触发轮换），而这三个情景中没有任何一个选择它。`external-trigger` 节奏是上文激进情景的回退。它是唯一一个总是可定义但不总是能清除风险的选项。它只有在触发器足够早触发、留出迁移时间时才有效，且它承载最高的运营成本，因为运营者必须在触发事件上仓促应对。`calendar` 节奏仅在没有突破存在时才可行。可行时它是最便宜的选项。

### <a id="cutover-with-a-composite"></a>用复合完成切换

从遗留 ECDSA 到所选后量子原语的切换，使用第 27 章和第 37 章的 Ed25519+ML-DSA-65 复合框架。复合是一种钱包级和账户抽象级的设计模式，而非对任一链原生签名原语的直接替换。在链尖 2026，Bitcoin 没有 Ed25519 或 ML-DSA 共识操作码。在那里采用原生复合将需要新的脚本支持。该脚本支持还需要应对 Tapscript 对大型公钥和签名的 520 字节栈元素限制，要么为新操作码解除该限制，要么定义一种避免单个超大栈元素的编码策略（第 37 章）。Ethereum EOA 基于 secp256k1。复合更自然地适配于 ERC-4337 智能账户的 `validateUserOp` 主体内部，而非原生 EOA 签名校验。

在这些托管侧构造内，迁移窗口期间的每笔花费交易都携带两个签名。第一个是基于 Ed25519 的经典签名，在切换时替代 ECDSA，以与复合实现原语统一。第二个是所选的后量子签名：热钱包默认为 ML-DSA-65，冷钱包为 SLH-DSA-128s。钱包运营者对每次花费运行复合验证器。只有当两半都验证通过时，链（或账户合约）才接受该交易。

复合在切换期间换取纵深防御。在第 37 章的 AND 组合工程条件下（无歧义编码、域分离、独立密钥以及双验证语义），其 EUF-CMA 界是较强组件的界加上针对预哈希 PH 的碰撞优势（第 27 章）（Ounsworth et al., 2026, sec. 9.2.1）。如果日后针对 MLWE / MSIS 出现密码分析破解或证明缺陷，经典 Ed25519 那一半对非量子对手保留安全保证。如果 CRQC 到达，格 ML-DSA-65 那一半对量子对手保留保证。

代价是复合的字节开销。原始 Ed25519 签名为 64 字节。真实交易编码还携带一个 Ed25519 公钥和复合的算法标识符，使下界大小为 3309 + 64 = 3373 字节，对 ML-DSA-65 的 3309。运行时成本是每次花费额外一次 Ed25519 验证。字节成本相对格或哈希组件很小。验证成本则不然（第 37 章）。

回滚路径在运营者承诺进入仅后量子阶段之前，在复合切换背后保持遗留 ECDSA-secp256k1 派生链可运行。在格验证器中检测到运行时故障（例如某个主流全节点版本中一个有缺陷的 ML-DSA 实现）的钱包，可以回退到针对仍持有余额的 ECDSA 地址进行遗留花费。在弃用区块（运营者计划下最后一个遗留 ECDSA 花费区块）之后，回滚路径关闭。从那时起，钱包为仅后量子。

## <a id="cryptanalysis-three-wallet-surface-attack-categories"></a>密码分析：三类钱包攻击面攻击

钱包攻击面继承了托管环境下特有的三类攻击，超出了第 04 章所涵盖的通用 Shor 破解以及第 37 章所涵盖的逐输出类型内存池框架。

第一类是**状态暴露**。有状态哈希方案跟踪一个一次性密钥索引。在任何未使用索引处签名都会产生有效签名。窃取状态文件（索引加种子）的攻击者无需伪造任何东西：他们可以以合法密钥持有者的身份，在该路径上任何尚未消耗的索引处签名。缓解措施是仅硬件钱包的单设备托管：安全元件同时持有种子和当前索引，索引在任何签名导出之前在设备内部原子推进（Cooper et al., 2020）。

第 15 章的多设备排除在此更为尖锐。跨手机和桌面复制状态文件的多设备热钱包会产生竞态：任何设备都能推进索引，同步失败会在滞后设备上产生索引复用。如果同一把一次性密钥被用于对两条不同消息签名，该方案的安全性可能崩溃，伪造在由此产生的一次性密钥攻击面上变得计算可行。相关的 RFC 和 NIST 指南明确指出，私钥状态必须在签名导出之前更新到非易失性存储中（Cooper et al., 2020; Hülsing et al., 2018; McGrew et al., 2019）。缓解措施是从任何跨设备复制一个密钥状态文件的形态中舍弃 XMSS-MT 和 LMS。本章的托管适配矩阵出于这一原因将两者在 `multi-device-hot` 上都标为 `unfit`。多签冷钱包不复制任何东西：每位共同签名者只推进自己密钥的索引，因此那里不存在竞态。

第二类是**通过 Shor 的地址派生伪造**（更准确地说：迁移之前观察到的公钥，一旦 CRQC 能求解相关离散对数问题就变得可利用）。轮换前的 ECDSA 地址一旦其公钥对攻击者可观察——无论在链上还是链下——就容许 Shor 攻击。在链上，暴露发生在 P2TR 输出、P2WPKH 或 P2PKH 的首次花费，或花费传输途中的内存池。在链下，共享的 xpub 是宽阔的大门：它产生每个非硬化后代的公钥，而对父公钥施加 Shor 可恢复父私钥，并随之恢复每个非硬化后代。任何在 $Z$ 日仍持有资金的此类地址，都容许 CRQC 对暴露的点运行 Shor 以恢复私标量。按第 37 章的内存池框架，暴露向量取决于输出类型。

| 输出类型 | 公钥何时暴露 |
| --- | --- |
| Bitcoin P2WPKH、P2PKH | 首次花费时，在传输途中的内存池窗口内 |
| Bitcoin P2TR 密钥路径 | UTXO 创建时，在 scriptPubKey 中 |
| BIP-360 P2MR 之上的未来 PQ 类型 | 花费时，在暴露的见证中 |
| Ethereum EOA | 花费时，可从签名恢复 |

Taproot 在 UTXO 创建时的承诺使其威胁视野为从注资到花费，而非传输途中的内存池窗口。BIP-360 P2MR 之上的未来 PQ 签名输出类型（第 37 章）被建模为 P2WPKH 风格先承诺后暴露：输出承诺到后量子公钥的哈希，花费见证在签名旁边暴露公钥。Ethereum EOA 不将原始公钥序列化为单独的交易字段。它可由可恢复 ECDSA 签名加已签名交易哈希恢复，机制与全节点用来派生发送者的相同，因此 EOA 的花费活动实际上仍然暴露它。

钱包侧的缓解是轮换节奏：每 $N$ 年轮换一次，使有效种子生命周期在 $Z$ 之前降至 $Z - Y$，或者如果没有固定间隔能清除突破，就在外部触发器上轮换。本章的 `mosca_wallet.recommend_cadence` 产生逐 Z 的建议。练习 4 演算一个完整示例。

第三类是**多设备同步攻击**。跨手机、桌面和浏览器插件同步种子的钱包，会容许一个监视同步信道的攻击者。在无状态方案（ML-DSA-65、SLH-DSA-128s）下，同步信道是机密性风险：复制种子的攻击者得到签名密钥对。缓解措施与遗留 ECDSA 情形相同：在传输中和静止时加密种子，审计同步端点。在有状态方案（XMSS-MT、LMS）下，同步信道是签名密钥完整性风险：复制种子的攻击者还得到活的一次性密钥索引，而在任何尚未消耗的索引处产生的任何签名都有效。缓解措施是从任何跨设备同步一个种子的形态中舍弃有状态方案。本章的矩阵相应地将其在 `multi-device-hot` 上都标为 `unfit`。独立密钥多签没有可攻击的种子同步信道，这就是 `multisig-cold` 存活的原因。

## <a id="tradeoffs"></a>取舍

六个候选在四条轴上取舍。

| 候选 | 状态管理 | 硬件钱包适配 | 多设备可行性 | 轮换节奏交互 |
| --- | --- | --- | --- | --- |
| ECDSA-secp256k1 | 无状态（遗留） | 今日即可适配 | 今日即可适配 | 轮换来源，而非目标 |
| ML-DSA-65 | 无状态 | 适配所有形态 | 适配所有形态 | 独立于节奏 |
| SLH-DSA-128s | 无状态 | 热路径上 marginal | 热路径上 marginal | 独立于节奏 |
| Ed25519+ML-DSA-65 | 无状态 | 适配所有形态 | 适配所有形态 | 切换期间的经典回退 |
| XMSS-MT | 有状态（逐叶索引） | 适配单设备仅硬件；在消费级单设备热钱包上 marginal | 作为共享种子 unfit；作为独立密钥多签 fit | 逐花费索引推进；节奏触发新子树 |
| LMS | 有状态（逐叶索引） | 适配单设备仅硬件；在消费级单设备热钱包上 marginal | 作为共享种子 unfit；作为独立密钥多签 fit | 逐花费索引推进；节奏触发新子树 |

一个权衡格问题遭受结构攻击前景的运营者会采取保守假设偏好（上文已涵盖）：接受热路径上相对 ML-DSA-65 的字节预算边缘化，并在冷路径上运行 SLH-DSA-128s。

在单设备仅硬件形态上对 XMSS-MT 或 LMS 的硬件适配偏好，带有一个运营陷阱。索引计数器必须存在于非易失性内存（NVRAM）中，并在设备内部原子推进。彻底销毁密钥的供应商召回或出厂重置是密钥丢失事件，而非伪造事件。伪造下一次签名的事件，是一条在陈旧索引处恢复同一密钥的重置或恢复路径，而由种子派生的备份使这种恢复容易意外发生。NVRAM 单元还有有限的写入周期预算。频繁签名的单设备钱包可能在设备生命周期内磨损计数器单元。这正是这些方案即便在硬件上也更适合放在低频冷存储而非高频热钱包的部分原因。针对 XMSS-MT 或 LMS 的硬件供应商需要一个单调推进并在每条受支持复位路径下存活的计数器，并在安全元件的 NVRAM 存储区做磨损均衡。钱包运营者在部署前验证计数器纪律。

复合偏好仅在切换窗口期间适用。Ed25519+ML-DSA-65 相对单独的 ML-DSA-65 多携带 64 字节（2% 开销），并在一次 ML-DSA-65 验证之上加一次 Ed25519 验证。对于希望同时拥有两种对冲、并愿意在切换期间支付边际字节和验证开销的运营者，复合是正确的切换候选。在 AND 规则下，ML-DSA-65 这条腿承载针对早期 CRQC 的保护，而早期 CRQC 会直接破解 Ed25519 那条腿；如果较年轻的格方案在经典签名仍然安全时被证明存在缺陷，Ed25519 那条腿则维持经典保证。

部署形态轴是钱包供应商的问题，而非链的问题。Bitcoin 的两层路径（BIP-360 P2MR 加一个未来 PQ 签名软分叉，第 37 章）将地址格式变更放到链上。一旦该软分叉解决 BIP-342 栈元素限制并定义 ML-DSA / SLH-DSA 输出类型，逐花费候选决策就落到钱包供应商手中。Ethereum 的 ERC-4337 路径将候选决策放入智能合约钱包的部署字节码。无论哪种方式，按第 30 章框架，钱包供应商都是工作流所有者。运营者侧的时间线是钱包供应商的发布日程，而非链的硬分叉日程。

## <a id="exercises"></a>练习

1. **三种 Z 情景下的钱包 Mosca 窗口**。Strand 钱包攻击面有 $X = 10$ 和 $Y = 4$。在三种 Z 情景下计算突破窗口：$Z = 4$（激进）、$Z = 9$（NCSC 2035 规划情景）和 $Z = 14$（2040 年中期）。对每种情景按运营成本对四种节奏选项（`calendar`、`every-N-years`、`every-N-transactions`、`external-trigger`）排序，并挑选每种情景下最便宜的可行节奏。
2. **ML-DSA-65 下重新设计的类 BIP-32 派生树**。在 ML-DSA-65 下勾画一棵重新设计的类 BIP-32 派生树，保留有界只读属性。说明哪些分支是硬化、哪些（若有）是非硬化。论证钱包运营者向观察者发布新签名视图描述符的节奏。计算两次发布之间观察者地址派生视野的界。
3. **开放式：托管形态应用**。将本章的四形态托管分类法应用于三种托管安排。(a) 一家在单一企业热钱包下持有用户余额的托管交易所。(b) 一个在手机和桌面上运行、共享种子的自托管热钱包。(c) 由三位独立受托人持有的 2-of-3 硬件钱包多签。对每一种，指出托管形态，从本章矩阵中选择一个候选，并说明该候选施加的、遗留 ECDSA 设置未曾有的一项约束。
4. **$Z = 9$ 下的 Strand 轮换节奏**。Strand 有 20 万个活跃钱包地址。每个地址每次轮换花费运营者 12 分钟运营工作（轮换种子、重新签发公钥、更新地址簿）。运营者 24 小时运行轮换，并行度为 100。论证 $Z = 9$ 下的轮换节奏。计算完整轮换一次地址簿的总墙钟时间，以及运营者能维持的稳态节奏。与本章推荐的 `every-N-years` 节奏比较。
5. **开放式：映射到第 30 章四阶段计划**。将钱包迁移映射到第 30 章四阶段计划（发现、首波、广泛铺开、迁移收尾）。对每个阶段，按同一第 30 章框架指出钱包供应商工作流所有者（钱包供应商、硬件供应商、托管平台、终端用户）。用一句话证明每个映射。

位于 `solutions/ch38-wallets-addresses-key-rotation` 的本章代码包和位于 `tests/ch38` 的测试套件为练习复用的托管适配和节奏计算提供依据。练习 1、2 和 4 的解答见[附录 D 第 38 章](../appendix-d-solutions/ch38)；练习 3 和 5 是开放式的，采用编辑说明式处理，而非完整解答。

另有一条用于重建而非阅读的独立轨道：代码包 `exercises/ch38-wallets-addresses-key-rotation` 将本章讲授的每个函数替换为桩。运行 `PQC_IMPL=exercises pytest tests/ch38`，将你的版本对照那个证明参考版本的测试套件评分。

## <a id="references"></a>参考文献

- <a id="bib-bip360"></a>Beast, H., Heilman, E., &amp; Foxen Duke, I. (2024). *BIP-360: Pay-to-Merkle-Root (P2MR)*. Bitcoin Improvement Proposal (Draft). [https://github.com/bitcoin/bips/blob/master/bip-0360.mediawiki](https://github.com/bitcoin/bips/blob/master/bip-0360.mediawiki)
- <a id="bib-erc4337"></a>Buterin, V., Weiss, Y., Tirosh, D., Nacson, S., Forshtat, A., Gazso, K., &amp; Hess, T. (2021). *ERC-4337: Account Abstraction Using Alt Mempool*. Ethereum Request for Comments / EIP. [https://eips.ethereum.org/EIPS/eip-4337](https://eips.ethereum.org/EIPS/eip-4337)
- <a id="bib-nist_sp800_208"></a>Cooper, D., Apon, D., Dang, Q., Davidson, M., Dworkin, M., &amp; Miller, C. (2020). *Recommendation for Stateful Hash-Based Signature Schemes*. NIST Special Publication 800-208. [https://doi.org/10.6028/nist.sp.800-208](https://doi.org/10.6028/nist.sp.800-208)
- <a id="bib-rfc8391"></a>Hülsing, A., Butin, D., Gazdag, S., Rijneveld, J., &amp; Mohaisen, A. (2018). *XMSS: eXtended Merkle Signature Scheme*. IETF RFC 8391. [https://doi.org/10.17487/rfc8391](https://doi.org/10.17487/rfc8391)
- <a id="bib-kannwischerpetririjneveldschwabestoffelen2026"></a>Kannwischer, M. J., Petri, R., Rijneveld, J., Schwabe, P., &amp; Stoffelen, K. (2026). *PQM4: Post-quantum crypto library for the ARM Cortex-M4*. GitHub repository mupq/pqm4, benchmarks.md and index.md at commit 5e5cc76d (4 September 2026, full hash in the URL). [https://github.com/mupq/pqm4/blob/5e5cc76d0b072ee7077e58afcbc619a1a67a53b4/benchmarks.md](https://github.com/mupq/pqm4/blob/5e5cc76d0b072ee7077e58afcbc619a1a67a53b4/benchmarks.md)
- <a id="bib-rfc8554"></a>McGrew, D., Curcio, M., &amp; Fluhrer, S. (2019). *Leighton-Micali Hash-Based Signatures*. IRTF RFC 8554 (Informational). [https://www.rfc-editor.org/rfc/rfc8554.html](https://www.rfc-editor.org/rfc/rfc8554.html)
- <a id="bib-nist_fips204"></a>National Institute of Standards and Technology. (2024a). *FIPS 204: Module-Lattice-Based Digital Signature Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.204](https://doi.org/10.6028/NIST.FIPS.204)
- <a id="bib-nist_fips205"></a>National Institute of Standards and Technology. (2024b). *FIPS 205: Stateless Hash-Based Digital Signature Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.205](https://doi.org/10.6028/NIST.FIPS.205)
- <a id="bib-ounsworthpqcompositesigs"></a>Ounsworth, M., Gray, J., Pala, M., Klaussner, J., &amp; Fluhrer, S. (2026). *Composite Module-Lattice-Based Digital Signature Algorithm (ML-DSA) for use in X.509 Public Key Infrastructure*. IETF Internet-Draft, draft-ietf-lamps-pq-composite-sigs-19. [https://datatracker.ietf.org/doc/draft-ietf-lamps-pq-composite-sigs/](https://datatracker.ietf.org/doc/draft-ietf-lamps-pq-composite-sigs/)
- <a id="bib-bip44"></a>Palatinus, M., &amp; Rusnak, P. (2014). *BIP-44: Multi-Account Hierarchy for Deterministic Wallets*. Bitcoin Improvement Proposal (Specification). [https://github.com/bitcoin/bips/blob/master/bip-0044.mediawiki](https://github.com/bitcoin/bips/blob/master/bip-0044.mediawiki)
- <a id="bib-ncsc2025"></a>UK National Cyber Security Centre. (2025). *Timelines for migration to post-quantum cryptography*. NCSC guidance. [https://www.ncsc.gov.uk/guidance/pqc-migration-timelines](https://www.ncsc.gov.uk/guidance/pqc-migration-timelines)
- <a id="bib-bip32"></a>Wuille, P. (2012). *BIP-32: Hierarchical Deterministic Wallets*. Bitcoin Improvement Proposal (Informational). [https://github.com/bitcoin/bips/blob/master/bip-0032.mediawiki](https://github.com/bitcoin/bips/blob/master/bip-0032.mediawiki)

---

**← 上一页：** [第 37 章：第一层签名迁移：Bitcoin 与 Ethereum](ch37-l1-signature-migration) ｜ **下一页：** [第 39 章：共识与质押签名](ch39-consensus-staking-signatures) →

[返回 Part 索引](index) ｜ [返回总目录](../index)

*最后更新：Oct 21, 2026*
