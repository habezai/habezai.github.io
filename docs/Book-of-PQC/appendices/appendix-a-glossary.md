---
title: Appendix-A-Glossary
parent: Appendices
---

# <a id="_top"></a>附录 A：术语表

[首页](../index) › [附录](index) › 附录 A：术语表

## 本页目录

- [A](#a)
- [B](#b)
- [C](#c)
- [D](#d)
- [E](#e)
- [F](#f)
- [G](#g)
- [H](#h)
- [I](#i)
- [J](#j)
- [K](#k)
- [L](#l)
- [M](#m)
- [N](#n)
- [O](#o)
- [P](#p)
- [Q](#q)
- [R](#r)
- [S](#s)
- [T](#t)
- [U](#u)
- [V](#v)
- [W](#w)
- [X](#x)
- [Z](#z)

本术语表是一张查阅表。每个词条给出一个一句话定义和一条回引。“首次定义于第 N 章”指明该术语首次被定义所在的章。前置知识页面假定的术语，例如 TLS 或 gas，则改为标注其在某一章中的首次使用位置。对于先给出定义、后文再展开构建的术语，词条会同时注明两处，因为定义与构造是两个不同的目标位置。指向附录 D 某页的回引会明确说明。别名形式指向规范词条。当某个方案既有构造名（Kyber）又有标准名（ML-KEM）时，规范词条取标准名，构造名指向该标准名。

全书使用、但不属于密码学领域的缩略语（NIST、IACR、NCSC、RFC、FIPS）也在此给出定义，因为它们的含义在很大程度上决定了本书的结构。

## <a id="a"></a>A

- **账户抽象（Account abstraction）**。让以太坊账户的有效性检查由合约代码执行，而不是由协议固定的 secp256k1 上的 ECDSA 检查执行，从而使钱包能够验证另一种签名方案，其中包括后量子签名方案。ERC-4337 通过智能合约账户提供这一能力，且无需改动协议。首次定义于第 36 章，在第 37 章展开。
- **账户模型（Account model）**。以太坊的交易模型，其中每个账户持有余额和 nonce，签名用于认证状态更新交易。它与 Bitcoin 的 UTXO 模型形成对照。首次定义于第 36 章。
- **ACD（All Core Devs，全核心开发者）**。以太坊的粗略共识协调论坛，跨客户端团队在此提出硬分叉提案，并就升级中交付哪些内容达成一致。首次定义于第 41 章。
- **ACVP（Automated Cryptographic Validation Protocol，自动化密码验证协议）**。NIST 用于依据已发布的测试向量验证密码实现的框架。本书的旗舰实现会逐字节地对照 ACVP 测试向量进行测试。首次定义于第 11 章。
- **ADRS（Address，地址）**。SLH-DSA 中的 32 字节域分隔符，用于编码超树中每次哈希调用的位置。首次定义于第 3 章，在第 17 章构建。
- **AEAD（Authenticated Encryption with Associated Data，带关联数据的认证加密）**。一种对称模式，在把未加密的关联数据绑定到密文的同时，为消息提供机密性和完整性。TLS 1.3 使用 AES-GCM、AES-CCM 或 ChaCha20-Poly1305。首次定义于第 1 章，在第 5 章引用。
- **AES（Advanced Encryption Standard，高级加密标准）**。FIPS 197 标准化的对称分组密码。在理想化的串行查询模型中，Grover 算法带来平方级的密钥搜索加速，但实际攻击成本要高得多；NIST 将第 1 类与 AES-128 密钥搜索作比较，而不是把 AES-128 视为已被攻破。即便在理想化界下，AES-256 仍保有 128 位的安全裕度。首次定义于第 1 章。
- **AIR（Algebraic Intermediate Representation，代数中间表示）**。STARK 将程序编译到的约束语言：追踪表上的一组多项式约束。首次定义于第 31 章，在第 34 章展开。
- **ALPN（Application-Layer Protocol Negotiation，应用层协议协商）**。TLS 扩展，让客户端和服务器在握手期间选择应用协议。它与后量子迁移相关，因为握手过程中的协商会约束线上格式。本书不构建它。它出现在第五部分：第 28 章度量了它对 ClientHello 大小的贡献，第 25 章的解答则指出，出口流量抓取必须记录协商出的组和密码套件，因为 ALPN 命名的是应用协议而非密码学。
- **AND 模式验证（AND-mode verification）**。混合签名仅当每个分量签名都验证通过时才有效的规则，因此即使攻击者能伪造其中一个分量，也无法产生有效的混合签名。它保护的是执行该验证的验证者，而不是只拿到单个分量的验证者（参见“不可分离性”）。首次定义于第 27 章。
- **ASIC（Application-Specific Integrated Circuit，专用集成电路）**。为单一计算任务定制的硅芯片。本版不讨论：第 13 章的成本模型按大内存访问计费，而不按定制硬件计费，因此其筛法估计受内存约束，而非受硅片约束。

## <a id="b"></a>B

- **BCS 变换（BCS transformation，Ben-Sasson-Chiesa-Spooner）**。把交互式预言机证明编译为非交互论证的编译器：证明者用默克尔树对每个预言机作出承诺，Fiat-Shamir 哈希导出验证者的挑战。Chiesa、Manohar 和 Spooner 证明，当交互式证明具有逐轮可靠性时，该变换在 QROM 中是安全的。首次定义于第 31 章，在第 33 章展开。
- **BDD（Bounded Distance Decoding，有界距离译码）**。一个格问题：在保证位于格某一指定距离之内的目标点中，找出离目标最近的格点。LWE 问题归约到 BDD，再经 Kannan 嵌入归约到 uSVP。首次定义于第 8 章。
- **BIP（Bitcoin Improvement Proposal，比特币改进提案）**。记录 Bitcoin 协议变更与约定的设计文档登记体系。单个提案均有编号，从 BIP-32（HD 钱包派生）到 BIP-360（一种输出类型，其状态记录于第 37 章）。首次引用在第 1 章。提案流程本身在第 41 章逐步讲解。
- **Bitcoin**。首个加密货币，于 2009 年推出。交易使用 secp256k1 上的 ECDSA 签名，Taproot 在同一曲线上增加了 Schnorr。首次定义于第 1 章，自第 36 章起展开。
- **BKZ（Block Korkine-Zolotarev，分块 Korkine-Zolotarev）**。一种以分块大小为参数的格基归约算法。BKZ-β 是第 13 章格攻击估计所建模的归约。分块大小驱动具体的格攻击成本估计，随后由指定的攻击模型将这些估计与 NIST 的类别基准进行比较。那些基准是独立于任何格攻击定义的参考原语成本。首次定义于第 3 章，在第 13 章展开。
- **区块链（Blockchain）**。一种分布式只追加账本，其中交易被分组为通过密码学链接的区块。首次定义于第 1 章，自第 36 章起展开。
- **BLS12-381**。一种适合配对的椭圆曲线，被 Zcash、以太坊质押以及许多基于配对的 SNARK 使用。Shor 算法会攻破其底层的离散对数假设。首次定义于第 31 章，在第 39 章作为共识签名曲线展开。
- **BLS 签名（BLS signature）**。基于配对的 Boneh-Lynn-Shacham 签名方案。它能在各证明（attestation）之间轻松聚合，而 Shor 算法会攻破其底层假设。不要与为 BLS12-381 命名的 Barreto-Lynn-Scott 曲线族混淆。首次定义于第 36 章，在第 39 章展开。

## <a id="c"></a>C

- **规范嵌入（Canonical embedding）**。把数域（例如 $\mathbb{Q}(\zeta_{2n})$）中的元素映射到该域的复嵌入下所得像构成的向量。Ring-LWE 最初的困难性归约在这一几何中陈述其误差宽度和对偶理想，而不是在本书计算所用的系数表示中陈述。在第 9 章命名，该章依赖此定义。
- **CBC（Cipher Block Chaining，密码分组链接）**。一种分组密码工作模式，用作现代认证模式的对照。它不是本书构建的构造。在第 26 章引用。
- **CBD（Centered Binomial Distribution，中心二项分布）**。ML-KEM 采样所用的离散误差分布，支撑集为 $\\{-\eta, \ldots, \eta\\}$，参数按安全级别固定。首次定义于第 8 章。采样器在第 11 章构建。
- **CBOM（Cryptographic Bill of Materials，密码物料清单）**。系统中每个密码原语、密钥、协议和依赖项的机器可读清单。CycloneDX 1.6 模式定义了第 25 章实践示例所用的格式。首次定义于第 25 章。
- **CCA（Chosen-Ciphertext Attack，选择密文攻击）**。攻击者可以查询解密预言机的对抗模型。参见 IND-CCA2。首次定义于第 5 章。
- **CCA2**。参见 IND-CCA2。
- **中心二项分布（Centered binomial distribution）**。参见 CBD。
- **证书透明度（Certificate Transparency）**。已签发的 TLS 服务器证书的公开、只追加日志，任何人都可以审计，从而使证书颁发机构的错误签发能够被发现。日志会返回一个已签名的证书时间戳（SCT）作为其收录证书的承诺，SCT 在 TLS 握手期间送达客户端。在第 29 章命名，该章依赖此定义。
- **流失上限（Churn limit）**。以太坊对验证者进入和离开活跃集合速度的上限。在 Electra 下，它按每个 epoch 至多 256 ETH 的预算，以 ETH 计量激活和退出，因此限制的是其持续速率，而不是每个 epoch 的总量。在第 36 章命名，在第 39 章定义。
- **Classic McEliece**。提交给 NIST PQC 流程的基于编码的 KEM，以 Niederreiter 形式构建在 McEliece 1978 年公钥加密方案所提出的隐藏 Goppa 码思想之上。公钥有数百 KB。首次定义于第 1 章，其底层的 McEliece 式公钥加密方案在第 20 章构建，该章不构建 Niederreiter KEM 包装层。
- **CNFL（Collect Now, Forge Later，先收集、后伪造）**。HNDL 的证明系统对应物：一个易受 Shor 攻击的验证者在量子交叉点之后仍在服役，因此未来的量子攻击者可以产生能通过遗留验证的证明。威胁在于仍在运行的验证者，而不是被收集的转录。第 34 章第 5.7 节还将该术语用于基于 FRI 的 STARK，而后者没有 Shor 攻击路径。在那里，暴露是条件性的：它取决于默克尔哈希的量子碰撞裕度，以及部署参数下对 Fiat-Shamir 步骤的 QROM 核算。在第 1 章提前命名，在第 34 章展开，在第 35 章应用。
- **CNSA 2.0（Commercial National Security Algorithm Suite 2.0，商业国家安全算法套件 2.0）**。NSA 于 2022 年发布、获批用于美国国家安全系统的算法套件：ML-KEM-1024、ML-DSA-87、AES-256、SHA-384 或 SHA-512，以及用于软件和固件签名的有状态 LMS 与 XMSS。SLH-DSA 不属于该套件，也未获准用于任何 NSS 用途。CNSSP 15 规定了合规日期。首次定义于第 1 章，在第 25 章和第 29 章应用。
- **CNSSP 15（Committee on National Security Systems Policy 15，国家安全系统委员会第 15 号政策）**。美国政策文件，规定了 CNSA 2.0 在国家安全系统上的合规日期，其中包括 2031 年 12 月 31 日的强制使用里程碑。首次定义于第 1 章，在第 29 章和第 30 章用作时间线锚点。
- **复合签名（Composite signature）**。被规定为单一算法的混合签名，具有一个组合公钥、一个组合签名和一个算法标识符。第 27 章构建的复合签名将 ML-DSA-65 与 Ed25519 配对，并以 AND 模式验证。参见“混合签名”。首次定义于第 27 章，在第 29 章应用。
- **共识签名（Consensus signature）**。在权益证明系统中，以链的心跳节奏认证验证者对某个区块投票的签名。在第 30 章命名，在第 36 章作为一类接口面定义，在第 39 章展开。
- **Core-SVP**。一种刻意粗糙的格攻击成本模型，把分块大小 $\beta$ 处的一次 SVP 预言机调用经典计为 $2^{0.292\beta}$、量子计为 $2^{0.265\beta}$，并忽略 BKZ 所作的多项式次数的调用。这是 Kyber 和 Dilithium 提交报告所采用的保守基线。Kyber 团队的最终参数选择建立在一个更精细的门计数模型之上，并一并报告。首次定义于第 13 章。
- **CPA（Chosen-Plaintext Attack，选择明文攻击）**。攻击者可以获得其选定明文的加密的对抗模型。对于公钥加密，公钥已经赋予它这一能力，因此无需预言机。参见 IND-CPA。首次定义于第 5 章。
- **CRQC（Cryptographically Relevant Quantum Computer，密码学相关量子计算机）**。一台容错量子计算机，规模足以对已部署的参数（如 RSA-2048 或 256 位椭圆曲线）运行 Shor 算法。Mosca 不等式中的 $Z$ 项就是直到这样一台计算机存在所需的时间。首次定义于第 1 章。
- **CRS（Common Reference String，公共参考串）**。证明者和验证者在零知识协议运行前共享的公开字符串。STARK 避免使用它，Groth16 需要一个可信的 CRS。首次定义于第 33 章。
- **CSIDH**。定义在 $\mathbb{F}_p$ 上的超奇异曲线上的基于同源的密钥交换，其中一个交换类群作用在这些曲线上。其公钥是单条曲线，且不公开任何挠点像，因此针对 SIDH 的 Castryck-Decru 攻击不适用。首次定义于第 22 章。
- **CSR（Certificate Signing Request，证书签名请求）**。主体向证书颁发机构发送、用于请求签发证书的 X.509 结构。本版未明确讨论，但为配合第 29 章而从事 CA 基础设施工作的从业者在此收入。
- **CSWP（Cybersecurity White Paper，网络安全白皮书）**。NIST 的短篇出版物系列。CSWP 39 是本书敏捷性框架所综合依据的密码敏捷性论文，同时参考了 RFC 7696 和 NIST IR 8547。首次定义于第 26 章。
- **CVP（Closest Vector Problem，最近向量问题）**。给定一个格和一个目标向量，找出离目标最近的格点。一般情况下是 NP 难的。首次定义于第 3 章。

## <a id="d"></a>D

- **DDH（Decisional Diffie-Hellman，判定性 Diffie-Hellman）**。该假设为：对于生成元为 $g$、指数 $a$ 和 $b$ 均匀的循环群 $G$，在给定 $g^a$ 和 $g^b$ 的情况下，$g^{ab}$ 与 $G$ 中的均匀元素不可区分。它是否成立取决于群，因此第 5 章在 DDH 成立的群上陈述 ElGamal 的安全性。它强于 CDH，并支持原始群元素的伪随机性。对于派生密钥，它是其中一条路径，需要合适的密钥派生函数。第 5 章采用的另一条路径是通过哈希 Diffie-Hellman 在随机预言机模型中使用 CDH。被 Shor 攻破。在第 5 章命名，该章依赖此定义。
- **判定性第二原像抗性（Decisional second-preimage resistance）**。可调哈希函数的一种多目标性质：对手必须说明其某个目标输入在该目标的 tweak 下是否存在第二原像，且其优势是与“总是回答是”这一平凡策略相比来衡量的。首次定义于第 18 章。
- **分解算子（Decompose）**。ML-DSA 的舍入算子，在大小为 $2\gamma_2$ 的窗口周围把系数拆分为高位部分和低位部分，使签名者可以只对其掩码乘积的高位作出承诺。首次定义于第 12 章。
- **DEEP-FRI**。FRI 的一个变体，其中在每个折叠轮，验证者还会在求值域之外采样一个点，证明者陈述折叠后多项式在该点的值，下一轮的函数就是折叠结果除以该点的商。其可靠性达到该码的列表译码半径。其配套的 DEEP-ALI 使用一个域外点把求值声明转化为低次声明。首次定义于第 32 章。
- **DEM（Data Encapsulation Mechanism，数据封装机制）**。KEM-DEM 混合加密方案中的对称部分：KEM 建立密钥，DEM 用该密钥加密消息。首次定义于第 5 章。
- **Deuring 对应（Deuring correspondence）**。由 $E \mapsto \mathrm{End}(E)$ 诱导的双射，介于按 Galois 共轭取商的超奇异 $j$-不变量与四元数代数 $B_{p,\infty}$ 中极大序的共轭类之间。第 3 章把其正向陈述（即每个这样的自同态环都是极大序）称为 Deuring 定理，第 22 章则把这一名称用于该双射，并称之为 Deuring 对应。在第 3 章命名，在第 22 章陈述，并在第 23 章以 SQIsign 所需的形式陈述。
- **DH（Diffie-Hellman）**。1976 年提出的循环群上的密钥协商协议。Shor 可在多项式时间内攻破它。首次定义于第 1 章，在第 5 章构建为玩具交换。
- **DHKEM**。把 Diffie-Hellman 群转化为 KEM 的通用构造。RFC 9180 规定了具体实例化。首次定义于第 27 章。
- **Dilithium**。在 FIPS 204 中标准化为 ML-DSA 的签名方案的构造名。在第 12 章作为 ML-DSA 从零构建，在第 33 章作为带中止的 Fiat-Shamir 签名引用。
- **离散对数（Discrete logarithm）**。给定群元素 $g$ 和 $h = g^x$，恢复指数 $x$。在为其部署的群中假定经典困难。Shor 可在多项式时间内求解。椭圆曲线情形参见 ECDLP。首次定义于第 1 章。第 4 章在椭圆曲线情形上构建 ECDSA，并勾勒 Shor 的归约。
- **不同函数多目标第二原像抗性（Distinct-function multi-target second-preimage resistance）**。SPHINCS+ 第 3 轮对 $F$、$H$ 和 $\text{T}_\ell$ 所要求的性质：给定函数族中不同的、预定义成员的随机输入，对手无法在各自成员下找到其中任何一个的第二原像。在第 16 章命名，在第 18 章定义。
- **DLWE（Decisional LWE，判定性 LWE）**。LWE 的判定版本：区分 LWE 样本与均匀样本。首次定义于第 8 章。
- **降级攻击（Downgrade attack）**。一种篡改未受保护的协商的攻击，使双方最终选择比双方都支持的更弱的算法或协议版本。POODLE 和 FREAK 是例子。RFC 7696 §2.4 建议对算法协商进行完整性保护以防范此类攻击。首次定义于第 26 章。
- **对偶 PRF（Dual PRF）**。一种双输入函数，以任一输入为密钥时看起来都是伪随机的。Bindel 等人的混合 KEM 组合器以此为基础，并把 HKDF 建模为其中一例，RFC 9954 依赖同一假设。首次定义于第 27 章。

## <a id="e"></a>E

- **ECDH（Elliptic Curve Diffie-Hellman，椭圆曲线 Diffie-Hellman）**。在椭圆曲线群上的密钥协商。Shor 可攻破它。首次定义于第 1 章。
- **ECDLP（Elliptic Curve Discrete Logarithm Problem，椭圆曲线离散对数问题）**。给定 $Q = dG$，恢复标量 $d$。Shor 在容错量子计算机上可在多项式时间内求解。首次定义于第 1 章。
- **ECDSA（Elliptic Curve Digital Signature Algorithm，椭圆曲线数字签名算法）**。基于 ECDLP 的签名方案，被大多数公共区块链和许多 TLS 服务器使用。Shor 可攻破它。首次定义于第 1 章，在第 4 章构造并逐步讲解。
- **Ed25519**。在 edwards25519 上实例化的 EdDSA 签名方案，该曲线是与 Curve25519 双有理等价的扭 Edwards 曲线（RFC 8032、RFC 7748）。Shor 可攻破它。在第 1、26、27、29 和 30 章引用。
- **EdDSA（Edwards-curve Digital Signature Algorithm，Edwards 曲线数字签名算法）**。Edwards 曲线签名族。Shor 可攻破它。在第 1 章引用。
- **自同态环（Endomorphism ring）**。从椭圆曲线 $E$ 到自身的同源连同零映射、在加法和复合下构成的环 $\mathrm{End}(E)$。对于 $\mathbb{F}_{p^2}$ 上的超奇异曲线，它是四元数代数 $B_{p,\infty}$ 中的一个极大序，恢复它正是 SQIsign 所依赖的困难性假设。在第 2 章和第 3 章命名，这些章依赖此定义。第 22 章陈述其结构，第 23 章用它进行计算。
- **ERC-4337（Ethereum Request for Comments 4337，以太坊意见征询 4337）**。通过智能合约账户实现账户抽象的以太坊标准。参见“账户抽象”。
- **Ethereum**。2015 年推出的智能合约平台。交易使用 secp256k1 上的 ECDSA 签名，合并后的共识签名使用 BLS12-381 上的 BLS。首次定义于第 1 章，自第 36 章起展开。
- **EUF-CMA（Existential Unforgeability under Chosen-Message Attack，选择消息攻击下的存在性不可伪造）**。签名方案的标准不可伪造性博弈：对手从签名预言机获得其选定消息的签名，并且必须对一条从未查询过的消息产生有效签名。首次定义于第 6 章。

## <a id="f"></a>F

- **Fiat-Shamir 变换（Fiat-Shamir transform）**。把公开硬币交互式证明编译为非交互证明的变换：从转录的哈希导出验证者的硬币。在第 12 章作为 ML-DSA 的挑战导出引入，在第 31 章推广，在第 33 章于 QROM 中分析。
- **带中止的 Fiat-Shamir（Fiat-Shamir with aborts）**。Fiat-Shamir 变换的格适配版本，其中签名者丢弃任何会泄露秘密的响应，并用新的随机性重新开始，因此公开的响应分布与秘密无关。这是 ML-DSA 的签名方法。首次定义于第 12 章。
- **最终性（Finality）**。区块无法再被链重组逆转的状态。第 36 章把它与罚没窗口的关闭一并称为旧证明失去共识相关性的时点。普通的支出竞态更早结束，即在首次被打包时（第 37 章），而要移走一笔已打包的交易则需要重组。在第 36 章引用。
- **FIPS（Federal Information Processing Standard，联邦信息处理标准）**。承载美国联邦密码要求的 NIST 出版物系列。后量子标准是 FIPS 203、204 和 205，均于 2024 年 8 月发布。截至 2026 年 10 月 19 日，FIPS 206 仍在制定中，尚未发布草案。FIPS 203 标准化 ML-KEM，FIPS 204 标准化 ML-DSA，FIPS 205 标准化 SLH-DSA。首次定义于第 1 章。
- **FO 变换（FO transform，Fujisaki-Okamoto transform）**。一族变换，在各自变体的正确性和去随机化假设下，于随机预言机模型中把合适的公钥加密方案转化为 IND-CCA2 KEM。界取决于变体以及预言机是经典的还是量子的。ML-KEM 使用带隐式拒绝的修改版 Fujisaki-Okamoto 变换，其中被篡改的密文返回一个由秘密拒绝种子和密文派生的伪随机密钥，而不是 $\perp$ 符号。用 Hofheinz、Hövelmanns 和 Kiltz 的术语来说，第 5 章讲授的构造是 $\mathrm{FO}^{\not\perp}$，它把他们的去随机化重加密步骤与隐式拒绝密钥派生组合在一起。首次定义于第 5 章，在第 11 章和第 21 章应用。
- **FN-DSA（Fast-Fourier lattice-based Digital Signature Algorithm，基于快速傅里叶格的数字签名算法）**。源自 Falcon 的 NTRU 格签名方案，由 NIST 选定，截至 2026 年 10 月 19 日正作为 FIPS 206 制定中。本版讨论它但不构建它。第七部分在第 39 章把 FN-DSA-512 视为共识候选。首次定义于第 1 章。
- **FORS（Forest Of Random Subsets，随机子集森林）**。SLH-DSA 内部的少次签名原语：一片默克尔树森林，每棵树对消息摘要的一个分块签名。首次定义于第 14 章，在第 16 章构建。
- **前向保密（Forward secrecy）**。长期密钥被攻破不会暴露过去会话的性质，因为会话密钥来自临时的密钥交换。当临时群可被 Shor 归约时，它无法在量子攻击者面前存活。首次定义于第 1 章。
- **FRI（Fast Reed-Solomon Interactive Oracle Proofs of Proximity，快速 Reed-Solomon 交互式预言机邻近性证明）**。通过测试与有界次数 Reed-Solomon 码的邻近性来支撑 STARK 的协议。可靠性是针对远离该码的字陈述的，而不是对每个被接受的预言机给出精确成员性保证。首次定义于第 30 章，在第 31 章解释，其折叠与可靠性在第 32 章构建，在第 34 章展开。
- **FROST（Flexible Round-Optimized Schnorr Threshold signatures，灵活轮次优化的 Schnorr 阈值签名）**。Komlo 和 Goldberg 在离散对数群上的阈值 Schnorr 方案：$n$ 个份额持有者中的任意 $t$ 个在其联合密钥下产生一个 Schnorr 签名。Shor 可攻破它，因此它不是后量子迁移目标。首次定义于第 39 章。
- **基本平行多面体（Fundamental parallelepiped）**。格基 $B$ 的半开平行多面体 $\\{Bx : 0 \leq x_i < 1\\}$。其体积等于格的行列式。首次定义于第 7 章。

## <a id="g"></a>G

- **GapSVP（Gap Shortest Vector Problem，间隙最短向量问题）**。SVP 的判定版本：在给定承诺下，判定最短向量是至多 1 还是至少 $\gamma$。首次定义于第 3 章。
- **Gas（燃料）**。以太坊的计算成本单位。首次定义于第 17 章，在第 37 章展开。
- **GCD（Greatest Common Divisor，最大公约数）**。整除两个整数的最大整数，由欧几里得算法计算。两次 gcd 调用——$\gcd(x - 1, n)$ 和 $\gcd(x + 1, n)$，其中 $x = a^{r/2}$——在量子周期查找返回可用的偶阶后，完成对 RSA 的 Shor 攻击。首次定义于第 2 章，在第 4 章逐步讲解。
- **Goppa 码（Goppa code）**。Classic McEliece 使用的代数编码族。通过 Patterson 算法进行高效译码即是陷门。首次定义于第 19 章，在第 20 章应用。
- **Gram-Schmidt 正交化（Gram-Schmidt orthogonalization, GSO）**。从格基按顺序取得、由每个基向量向所有更早基向量作正交投影而得到的一组相互正交的向量。第一个就是第一个基向量，它们的长度的乘积等于格的行列式，且它们通常不是格向量。LLL 的检验、BKZ 输出的形态以及原始攻击的成功条件都用它们来陈述。首次定义于第 13 章。
- **Grinding（研磨）**。Fiat-Shamir 转录中针对每个证明的工作量证明：在导出任何查询位置之前，证明者必须找到一个 nonce，使其与转录状态的哈希至少有 $g$ 个尾零比特。于是每个查询集使经典伪造者付出约 $2^g$ 次哈希求值，第 34 章第 5.4 节给出了量子情形下的数值。在第 31 章命名，在第 34 章定义。
- **Groth16**。基于配对的 zk-SNARK，其证明为三个群元素。Shor 攻破其配对假设。首次定义于第 31 章，在第 35 章作为量子威胁模型下基于配对的 ZK 的基线引用。
- **Grover 算法（Grover’s algorithm）**。具有平方加速的量子无结构搜索算法：相对经典的 $O(N)$，只需 $O(\sqrt{N})$ 次查询。减半比特的简写（AES-128 → 64 位，SHA-256 原像 → 128 位）是理想化的串行查询界，而不是具体攻击成本；后者会被电路深度、纠错和并行化推高得多。首次定义于第 1 章。
- **GSA（Geometric Series Assumption，几何级数假设）**。一种启发式假设：BKZ 归约后基的 Gram-Schmidt 长度呈几何级数下降，每一项约为前一项的 $\delta(\beta)^{-2}$ 倍。用于推导格密码分析中的原始攻击成功条件。首次定义于第 13 章。

## <a id="h"></a>H

- **硬分叉（Hard fork）**。向后不兼容的共识规则变更：升级后的节点会接受旧规则拒绝的区块，因此遵循并验证升级后链的全节点需要新规则。节点可以拒绝升级并继续按旧规则运行。这是区块链签名变更的若干迁移路径之一：以太坊的共识层签名需要一次硬分叉，而 Bitcoin 的 BIP-360 是软分叉提案，以太坊账户抽象则是合约层面的路径。首次定义于第 23 章，在第 41 章展开。
- **硬化派生（Hardened derivation）**。BIP-32 子密钥派生，其输入包含父私钥，因此不能仅凭父公钥计算子公钥。非硬化派生则使用父公钥，使观察型钱包也能派生公钥。首次定义于第 38 章。
- **HelloRetryRequest**。TLS 1.3 服务器消息，要求客户端为另一个双方都支持的组发送新的密钥份额，代价是多一次往返。首次定义于第 28 章。
- **Hint（提示，ML-DSA）**。签名者附带的一种每系数一比特的修正，使只持有截断公钥的验证者能够恢复重新计算的承诺的高位。由 MakeHint 生成、由 UseHint 应用。首次定义于第 12 章。
- **HKDF（HMAC-based Key Derivation Function，基于 HMAC 的密钥派生函数）**。RFC 5869 密钥派生函数，由 HKDF-Extract 步骤和 HKDF-Expand 步骤组成，两者都建立在 HMAC 之上。第 27 章的混合组合器通过 HKDF-SHA256 输入各分量秘密。首次定义于第 5 章，在第 27 章应用。
- **HNDL（Harvest Now, Decrypt Later，先收集、后解密）**。一种对抗策略：今天记录 TLS 流量，等量子计算机出现后再解密。这是后量子密钥交换如此紧迫的原因。首次定义于第 1 章。
- **诚实验证者零知识（Honest-verifier zero knowledge）**。仅要求对遵循协议、均匀且独立于承诺地抽取挑战的验证者保持零知识。Schnorr 协议以完美的特殊形式具有这一性质：给定任意挑战的模拟器所产生的转录，其分布与真实转录完全相同。首次定义于第 31 章。
- **HQC（Hamming Quasi-Cyclic，汉明准循环）**。NIST 于 2025 年 3 月选定、作为 ML-KEM 备份进行标准化的基于编码的 KEM。基于二进制汉明度量上的准循环码构建。截至 2026 年 10 月 19 日，尚未发布 HQC 标准草案。首次定义于第 1 章，其 IND-CPA 公钥加密核心的玩具版在第 21 章构建，该章描述了加盐的 Fujisaki-Okamoto 包装层而没有构建它。
- **HSM（Hardware Security Module，硬件安全模块）**。生成、存储和使用长期密钥的防篡改硬件。后量子迁移受制于 HSM 厂商推出支持新算法的固件的速度。首次定义于第 26 章，在第 29 章应用。
- **混合签名（Hybrid signature）**。把经典签名与后量子签名拼接（或组合）而成的签名，当二者都验证通过时才验证通过。首次定义于第 27 章，该章把它构建为复合签名（参见该词条），并在第 29 章应用。
- **混合密钥交换（Hybrid key exchange）**。将经典分量（X25519）和后量子分量（ML-KEM）并行组合的密钥协商，会话密钥由二者共同派生。已部署形式是 X25519MLKEM768。参见其自身词条。首次定义于第 1 章，在第 27 章构建。
- **超树（Hypertree）**。SLH-DSA 内部的多层默克尔树：每一层的叶子是 WOTS+，每一层的根由下一层签名。首次定义于第 14 章，在第 16 章展开，在第 17 章构建。

## <a id="i"></a>I

- **IACR（International Association for Cryptologic Research，国际密码学研究协会）**。运行 CRYPTO、EUROCRYPT、ASIACRYPT、TCC 并出版 ePrint 的专业机构。它是全书引用目标之一：它出现在每一章引用 ePrint 预印本时所渲染的参考文献列表中，而不是出现在任何章的正文里。
- **IKEv2（Internet Key Exchange Protocol Version 2，互联网密钥交换协议第 2 版）**。建立 IPsec 的协议。RFC 9370 为其扩展了最多七次额外的密钥交换，IPsec 正是借此在经典（EC）DH 交换之外承载后量子 KEM。首次定义于第 5 章，在第 26 章扩展。
- **IND-CCA2（Indistinguishability under Adaptive Chosen-Ciphertext Attack，自适应选择密文攻击下的不可区分性）**。标准加密安全博弈：对于 PKE，对手拥有解密预言机（但对挑战密文禁用），并且必须区分两条选定消息的加密。KEM 博弈不同，也是本书的目标。在 KEM 博弈中，对手拿到挑战密文以及要么真实封装的密钥、要么等长的独立均匀密钥，拥有解封装预言机（但对挑战密文禁用），并且完全不选择消息。首次定义于第 5 章。
- **IND-CPA（Indistinguishability under Chosen-Plaintext Attack，选择明文攻击下的不可区分性）**。没有解密预言机的较弱加密博弈。ML-KEM 底层的 K-PKE 是 IND-CPA 的。FO 变换将它提升为 IND-CCA2。自第 4 章起使用，在第 5 章作为博弈陈述，在第 10 章展开。
- **交错目标子集抗性（Interleaved target subset resilience）**。对 SLH-DSA 消息哈希 $\text{H}_{msg}$ 所要求的性质，该哈希把一条消息及其随机化输入映射到一个 FORS 实例以及该实例 $k$ 棵树中每棵树的一个索引。在看过许多已签名消息的选择之后，对手无法找到一条新消息和随机数，使其选中的实例中每个 $k$ 索引都已被某条更早的消息选过。首次定义于第 18 章。
- **IOP（Interactive Oracle Proof，交互式预言机证明）**。STARK 底层的证明系统框架：证明者发送预言机消息，验证者读取位置。首次定义于第 31 章。
- **IPD（Initial Public Draft，初始公开草案）**。NIST 对文档的首次公开修订，在最终发布前征求意见。本版中 SP 800-230 和 NIST IR 8547 均以 IPD 状态引用。首次定义于第 1 章，在第 39 章用作状态标签。
- **同源（Isogeny）**。椭圆曲线之间保持群律的非零态射。基于同源的密码学的基础。首次定义于第 3 章，在第 22 章展开。
- **ISD（Information Set Decoding，信息集译码）**。针对伴随式译码的最佳经典攻击族。决定 HQC 参数规模的指数。首次定义于第 3 章，在第 19 章构建，在第 20 章应用。

## <a id="j"></a>J

- **Johnson 界（Johnson bound）**。对于码率为 $\rho$ 的 Reed-Solomon 码，相对汉明半径 $1 - \sqrt{\rho}$ 即该码可列表译码、且邻近性间隙定理成立的半径。它大于唯一译码半径 $(1 - \rho)/2$，非正式的 STARK 文章常常把二者混为一谈。首次定义于第 32 章，在第 34 章展开。
- **JWT（JSON Web Token）**。由三个 base64url 编码部分以点分隔组成的紧凑令牌：一个头部（其 `alg` 成员命名签名算法）、一个声明载荷，以及对前两部分的签名。头部的 `RS256` 命名一种使用 SHA-256 的 RSA 签名（RSASSA-PKCS1-v1\_5）。JOSE（JSON Object Signing and Encryption）是定义这些格式的标准族。自第 25 章起使用，在第 26 章构建为类似 JWT 的令牌，其签名输入在第 29 章给出。

## <a id="k"></a>K

- **Kannan 嵌入（Kannan embedding）**。一种格构造，把 BDD 或 unique-SVP 问题编码进一个更大的格，使得在该嵌入上的 SVP 解能够恢复 BDD 目标。被针对 LWE 的原始攻击使用。首次定义于第 13 章。
- **KAT（Known Answer Test，已知答案测试）**。固定输入与合规实现必须产生的输出配对。本书的旗舰实现会对照 NIST KAT 进行检查；第 21 章的 HQC 玩具和第 23 章的 SQIsign 玩具则有意不检查。首次定义于第 21 章。
- **KDF（Key Derivation Function，密钥派生函数）**。从输入密钥材料以及（在适当时）上下文字符串派生一个或多个密钥的函数。它可以提取也可以扩展，输出不必长于输入：第 27 章的混合组合器把 64 字节拼接秘密映射为 32 字节密钥。首次定义于第 5 章。
- **KEM（Key Encapsulation Mechanism，密钥封装机制）**。一种具有三个算法（KeyGen、Encap、Decap）的公钥原语，其中 Encap 采样共享秘密，而不是把它作为输入。ML-KEM 是本书从零构建的后量子 KEM。第 21 章构建一个受 HQC 启发的 IND-CPA PKE 核心，并解释真实 HQC KEM 所使用的加盐 HHK 包装层，但不实现它。首次定义于第 5 章。
- **KEX（Key Exchange，密钥交换）**。双方派生共享秘密的协议的统称。Diffie-Hellman 是一种 KEX；KEM 是带特定 API 的 KEX。首次定义于第 1 章。
- **KLPT（Kohel-Lauter-Petit-Tignol）**。一种四元数算法：给定一个极大序的左理想和一个小素数 $\ell$，找出一个范数为 $\ell$ 的幂的等价左理想。在 Deuring 对应下，结果是对应曲线之间一个 $\ell$ 次幂次的同源。首次定义于第 23 章，该章还描述了 SQIsign 第 2 轮用什么取代了它。
- **KZG（Kate-Zaverucha-Goldberg）**。Plonk 底层的基于配对的多项式承诺方案。Shor 攻破它所依赖的配对离散对数假设。首次定义于第 30 章，在第 32 章展开。
- **Kyber**。NIST PQC 流程期间为在 FIPS 203 中标准化为 ML-KEM 的基于格的 KEM 所使用的工程名称。首次定义于第 9 章，在第 11 章构建。

## <a id="l"></a>L

- **Lamport 签名（Lamport signature）**。1979 年的一次性签名：对一条 $n$ 位消息签名时，揭示哈希函数下 $2n$ 个原像中的一半。这是所有基于哈希的签名所继承的基础。首次定义于第 14 章。
- **格（Lattice）**。对于基矩阵 $B$，整数组合集合 $L(B) = \\{B x : x \in \mathbb{Z}^n\\}$。首次定义于第 3 章，在第 7 章展开。
- **LDE（Low-Degree Extension，低次扩展）**。把短多项式或轨迹编码为在更大域上的求值，产生 STARK 可用 FRI 检验的 Reed-Solomon 码字。首次定义于第 34 章。
- **剩余哈希引理（Leftover hash lemma）**。该结论为：对具有足够最小熵的输入应用通用哈希函数，其输出在统计上接近均匀，即使对知道所用函数的人也是如此。第 10 章把它应用于 $r \mapsto [A \,\|\, u]^\top r$，其中 $r$ 在 $\\{0, 1\\}^m$ 中均匀，$A$ 和 $u$ 均匀；当 $m \geq (n + 1) \log_2 q + 2 \log_2 (1/\epsilon)$ 时，其输出在 $\mathbb{Z}_q^{n+1}$ 上 $\epsilon$-接近均匀。首次定义于第 10 章。
- **LLL（Lenstra-Lenstra-Lovász）**。1982 年的多项式时间格归约算法。它输出的基中，第一个向量被最短向量的指数倍因子所界定。首次定义于第 13 章。
- **LMS（Leighton-Micali Signature，Leighton-Micali 签名）**。RFC 8554 规定、NIST 在 SP 800-208 中批准的有状态基于哈希的签名方案。首次定义于第 6 章，在第 15 章引用，在第 29 章和第 38 章应用。
- **LWE（Learning With Errors，带误差学习）**。ML-KEM 以及 ML-DSA 密钥恢复底层的困难性假设：给定 $(A, As + e)$，其中误差 $e$ 很小，恢复 $s$。ML-DSA 的不可伪造性依赖于它以及 SelfTargetMSIS（Module-SIS 的一个变体，第 12 章）。首次定义于第 3 章，在第 8 章展开。

## <a id="m"></a>M

- **MAYO**。来自 NIST 附加签名赛道的多变量签名候选方案，截至 2026 年 10 月 19 日尚未标准化。首次定义于第 24 章。
- **测量并重编程（Measure-and-reprogram）**。Don、Fehr、Majenz 和 Schaffner 的量子随机预言机归约技术：归约测量对手的某次查询，记录输入，在该输入处重编程预言机，并从测量到的输入继续。它损失一个与查询次数成二次关系的因子，而经典论证损失一个线性因子。在第 31 章命名，在第 33 章定义。
- **内存池（Mempool）**。节点中尚未被打包进区块的广播交易池。一笔交易若首先在内存池中揭示其公钥，就开启了广播与打包之间的支出竞态。在第 36 章命名，该章依赖此定义。
- **Merkle-Damgård**。MD5、SHA-1 和 SHA-2 底层的迭代哈希构造。易受长度扩展攻击。SHA-3 改用海绵构造。本版未明确讨论。第二、第三部分使用 SHA-2 和 SHA-3 哈希原语，但没有命名底层构造。
- **默克尔树（Merkle tree）**。把许多叶子压缩为单一根的二叉哈希树。它把本书多次签名和无状态签名构造中的一次性公钥聚合起来，并在基于哈希的 STARK 构造中绑定预言机表。它不是一次性签名的前提：第 14 章在构建任何树之前先构建 Lamport OTS，而 WOTS+ 也独立存在。首次定义于第 14 章。
- **MinRank（最小秩问题）**。给定矩阵 $M_1, \ldots, M_K$，在有限域中寻找不全为零的系数 $x_1, \ldots, x_K$，使 $x_1 M_1 + \cdots + x_K M_K$ 的秩至多为 $r$。针对多变量方案的 MinRank 攻击从公钥映射构造这样的矩阵，并寻找低秩成员。首次定义于第 24 章。
- **ML-DSA（Module-Lattice-Based Digital Signature Algorithm，基于模格的数字签名算法）**。FIPS 204 标准化的基于格的签名方案。其安全性同时依赖于 Module-LWE 和 SelfTargetMSIS（FIPS 204 §3.2）。其密钥方程是一个 Module-LWE 样本，而 SelfTargetMSIS 是 Module-SIS 的一个变体，在随机预言机模型中至少与 Module-SIS 一样困难。它是 Dilithium 的标准化形式。首次定义于第 1 章，在第 6 章作为签名族处理，在第 12 章从零构建。
- **ML-KEM（Module-Lattice-Based Key-Encapsulation Mechanism，基于模格的密钥封装机制）**。FIPS 203 标准化的基于格的 KEM。由 Module-LWE 经 IND-CPA 的 K-PKE 核心、再通过 FO 变换提升为 IND-CCA2 构建。它是 Kyber 的标准化形式。首次定义于第 1 章，在第 11 章构建。
- **MLWE（Module-LWE，模块 LWE）**。秩为 $k$ 的多项式模上的结构化 LWE 变体。ML-KEM 底层的伪随机性假设。ML-DSA 的不可伪造性依赖于它以及 SelfTargetMSIS（第 12 章）。首次定义于第 3 章，在第 9 章展开。
- **模格（Module-Lattice）**。结构为多项式环上秩 $k$ 的模的格。它所承载的困难性假设参见 MLWE。首次定义于第 9 章。
- **Module-SIS（Module Short Integer Solution，模短整数解）**。模格上的短整数解问题：在 $R_q$ 上寻找齐次线性系统的短非零解。ML-DSA 的不可伪造性依赖于 SelfTargetMSIS（其中挑战被固定为承诺的哈希，而不是由对手选择，第 12 章）以及 Module-LWE，如 FIPS 204 §3.2 所述。首次定义于第 12 章，与它所特化的无结构 SIS 问题并列。
- **Mosca 不等式（Mosca inequality）**。一个粗略估算不等式 $X + Y > Z$，用于判断受量子脆弱密码保护的资产是否已经暴露：$X$ 是它必须保持受保护的时间（秘密的保质期，或一项信任决策必须维持的时间），$Y$ 是迁移时间，$Z$ 是 Mosca 的崩溃时间。也就是直到量子计算机或某种其他方法攻破当今部署的公钥密码所需的时间。对于量子威胁，它是直到 CRQC 存在的时间。第 36 章把 $X + Y - Z$ 的正值部分（以年计）定义为暴露窗口，第七部分也称之为 Mosca 窗口和泄露窗口。首次定义于第 1 章。
- **MTI（Mandatory-to-Implement，强制实现）**。RFC 7696 §2.2 要求协议的每个合规实现都必须支持的算法或套件集合，从而使任意两个实现至少共享一个。可选算法在不割裂该集合的前提下扩展它，而改变该集合正是标准机构推动一个生态系统完成迁移的方式。首次定义于第 26 章。
- **MTU（Maximum Transmission Unit，最大传输单元）**。链路在不分片情况下承载的最大网络层分组（含头部），因此应用可用的字节数是 MTU 减去其传输层增加的成帧开销。附录 D 的第 17 章练习 3 假设移动链路上约 1,400 字节的可用预算，并把签名大小换算为分组数，借此比较 SLH-DSA 两个参数集的代价。首次定义于附录 D 第 17 章。
- **多签（Multisig）**。一种 $k$-of-$n$ 授权：注册 $n$ 个独立公钥，交易携带 $k$ 个有效签名，每个签名对照各自密钥检查。阈值签名则注册一个联合密钥并验证一个签名。在第 23 章命名，在第 36 章与阈值签名对照。

## <a id="n"></a>N

- **NCSC（National Cyber Security Centre，国家网络安全中心）**。英国国家网络安全机构，其 2025 年时间线（2028 年完成发现与迁移计划，2031 年完成最高优先级迁移，2035 年全部完成）是本书部署各章的时间线锚点。首次定义于第 1 章。
- **NIST（National Institute of Standards and Technology，美国国家标准与技术研究院）**。运行 PQC 标准化流程并发布 FIPS 和 SP 文件的美国标准机构。首次定义于第 1 章。
- **不可分离性（Non-separability）**。RFC 9955 对混合签名防范剥离所要求的性质，分为两级。在弱不可分离性下，从混合签名中分离出的分量签名仍可在其算法的独立验证者下通过验证，但会留下分离的痕迹。在强不可分离性下，它验证失败。首次定义于第 27 章。
- **NSA（National Security Agency，美国国家安全局）**。发布 CNSA 2.0 及其 FAQ 的美国机构，本书部署各章引用了其中针对国家安全系统的日期。首次定义于第 1 章。
- **NTT（Number-Theoretic Transform，数论变换）**。FFT 的有限域对应物。当 $q$ 有本原 $2n$ 次单位根时，它在 $O(n \log n)$ 时间内完成 $\mathbb{Z}_q[x]/(x^n+1)$ 中的多项式乘法。首次定义于第 9 章。

## <a id="o"></a>O

- **OAEP（Optimal Asymmetric Encryption Padding，最优非对称加密填充）**。在随机预言机模型中把教科书式 RSA 转化为 IND-CCA2 加密的填充方案。首次定义于第 4 章，在第 5 章展开。
- **OCSP（Online Certificate Status Protocol，在线证书状态协议）**。检查 X.509 证书是否被吊销的协议。后量子迁移会涉及它，因为 OCSP 响应本身也是签名的。本版未讨论，但为配合第 29 章而从事证书颁发机构基础设施工作的从业者在此收入。
- **OID（Object Identifier，对象标识符）**。ASN.1 和 X.509 用于标识算法或参数集的点分十进制名称。SLH-DSA 的预哈希变体把一个 OID 绑定进被签名消息，而 PKI 清单以它们为索引。首次定义于第 17 章，在第 26 章和第 29 章使用。
- **OMB（Office of Management and Budget，管理和预算办公室）**。美国总统行政办公室内的机构，第 14412 号行政令指示其为文职联邦机构发布后量子指南。该行政令为该指南设定了两个日期，涵盖机构的高价值资产和高影响系统：2030 年针对密钥建立，2031 年针对签名。OMB 备忘录 M-26-15 以五个阶段规划迁移来实施该行政令，最后一个阶段应着重在 2035 年前完成其余系统。首次定义于第 1 章，在第 30 章用作时间线锚点。
- **链上验证者（On-chain verifier）**。以太坊 L1 上的智能合约函数，用于检查链下 rollup 状态转换正确执行的密码学证明。后量子迁移会升级该合约。在第 30 章作为 rollup 退出验证者合约引入，在第 36 章展开。升级本身是第 40 章的主题。
- **OTS（One-Time Signature，一次性签名）**。仅在给定密钥下使用一次时才保持安全的签名方案。Lamport、Winternitz 和 WOTS+ 都是 OTS 方案。首次定义于第 14 章。
- **OW-CPA（One-Wayness under Chosen-Plaintext Attack，选择明文攻击下的单向性）**。弱于 IND-CPA 的安全性概念：给定公钥和一条均匀随机消息的加密，对手无法恢复整条消息。Hofheinz、Hövelmanns 和 Kiltz 对 FO 变换的分析（FIPS 203 在 ML-KEM 中引用）给出两个界。从 OW-CPA 的 K-PKE 出发，归约损失一个随机预言机查询次数的因子；从 IND-CPA 的 K-PKE 出发则是紧的（第 5 章的定理，以及附录 D 第 5 章）。在第 11 章和第 13 章命名，这些章依赖此定义。

## <a id="p"></a>P

- **P-256（又名 NIST P-256、secp256r1、prime256v1）**。定义在 256 位素数上的 NIST 素数椭圆曲线。用于 TLS 和 WebPKI 中的 ECDH 密钥交换与 ECDSA 签名。被 Shor 攻破。在第 1、25、26、28 和 29 章引用。
- **Patterson 算法（Patterson’s algorithm）**。二进制 Goppa 码的多项式时间译码器，需要 Goppa 多项式 $g(x)$ 和支撑集 $L$。知道它们就是 Classic McEliece 的陷门。首次定义于第 19 章，在第 20 章构建。
- **PCS（Polynomial Commitment Scheme，多项式承诺方案）**。对多项式的承诺，支持在不揭示多项式的情况下证明某点的求值。它是本书剖析的每个证明系统的 L2 层。首次定义于第 32 章。
- **PKE（Public-Key Encryption，公钥加密）**。由公钥加密、私钥解密、发送者选择明文的原语。与 KEM 不同。首次定义于第 5 章。
- **PKI（Public Key Infrastructure，公钥基础设施）**。把公钥绑定到身份的一整套证书颁发机构、注册机构和信任存储。首次定义于第 29 章。
- **PLONK**。一种具有通用设置的 SNARK 构造。由于使用配对，它在 Shor 算法下被攻破。在第 31 章引用。
- **Power2Round**。ML-DSA 的舍入算子，丢弃公钥系数的低 $d$ 位，从而缩小公钥。被丢弃的低位部分 $\mathbf{t}_0$ 留在签名者处，验证期间从不重建。Hint 让验证者无需它也能恢复承诺的高位。首次定义于第 12 章。
- **PQC（Post-Quantum Cryptography，后量子密码学）**。其困难性假设没有已知多项式时间量子算法的密码学：Shor 算法攻破整数分解与离散对数，而 Grover 的平方搜索加速被计入参数规模，而不是被规避。截至 2026 年 10 月 19 日，NIST 已标准化基于格的 ML-KEM 和 ML-DSA 以及基于哈希的 SLH-DSA，并在 SP 800-208 中批准了有状态基于哈希的 LMS 和 XMSS。它正在把基于格的 FN-DSA 制定为 FIPS 206。它已选定基于编码的 HQC 进行标准化，其附加数字签名流程的第三轮包括基于同源的 SQIsign 以及多变量的 UOV、MAYO、QR-UOV 和 SNOVA 等方案。Classic McEliece 是第四轮基于编码的候选方案，NIST IR 8545 未选定它。这是本书的主题。
- **PQ-ZK（Post-Quantum Zero-Knowledge，后量子零知识）**。可靠性能在量子攻击者面前存活的 ZK 证明系统。第六部分的主题。
- **PQRA（Post-Quantum Readiness Assessment，后量子就绪评估）**。Encryptorium 的免费七域评分表，用于给组织迁移到后量子密码学的就绪程度打分。第 30 章改编它来为密码资产盘点的接触点排定优先级，并将其用作迁移计划的评估主干。首次定义于第 30 章。
- **Prange 算法（Prange’s algorithm）**。1962 年信息集译码的基线方法：随机选取一个信息集，针对支撑在其余位置上的错误求解校验方程，若其具有目标重量则输出，否则重复直到满足。当信息集避开所有错误位置时它成功。首次定义于第 19 章。
- **预编译合约（Precompile）**。位于固定地址的合约，其功能由以太坊虚拟机以原生方式而非字节码实现，gas 价格由协议设定。在第 26 章命名，在第 37 章就 ML-DSA 验证进行讨论。
- **PRF（Pseudorandom Function，伪随机函数）**。带密钥的函数，对任何高效对手都与随机函数不可区分。用于 ML-KEM 和 SLH-DSA 内部的去随机化。首次定义于第 11 章。
- **持有证明（Proof of possession）**。一种签名，表明公钥的登记者持有其秘密密钥，在密钥注册时检查。它阻止针对同消息聚合 BLS 验证的恶意密钥攻击，以太坊的验证者存款会携带一个。在第 39 章命名，该章依赖此定义。
- **邻近性间隙（Proximity gap）**。Reed-Solomon 码的一个性质，FRI 的可靠性以此为基础：带随机挑战的折叠只有在很小概率（坏挑战概率）下才会把远离该码的字拉近。Ben-Sasson、Carmon、Ishai、Kopparty 和 Saraf 证明该性质一直成立到 Johnson 界。在第 31 章命名，在第 32 章陈述，其各种情形与误差项见第 34 章第 5.1 节。

## <a id="q"></a>Q

- **QFT（Quantum Fourier Transform，量子傅里叶变换）**。Shor 算法核心的量子电路。其经典模拟在量子比特数上是指数级的。首次定义于第 4 章。
- **QROM（Quantum Random Oracle Model，量子随机预言机模型）**。随机预言机查询可以是量子叠加态的安全模型，因此经典 ROM 是其严格的特殊情况。首次定义于第 5 章，在第 31 章重述，在第 33 章深入分析。

## <a id="r"></a>R

- **R1CS（Rank-1 Constraint System，秩 1 约束系统）**。Groth16 等基于配对的 SNARK 所使用的双线性约束算术化。每个约束对见证 $\mathbf{w}$ 具有形式 $(A \mathbf{w}) \cdot (B \mathbf{w}) = (C \mathbf{w})$。首次定义于第 31 章，在第 35 章引用。
- **Rainbow**。提交到 NIST 标准化流程第三轮的多层 Oil and Vinegar 签名方案。Beullens 2022 年的密钥恢复攻击利用了其分层结构，NIST 未选定它。该攻击不能直接推广到单层 UOV。首次定义于第 24 章。
- **Reed-Solomon 码（Reed-Solomon code）**。对于大小为 $N$ 的求值域 $D$，求值码为 $\\{(f(x))_{x \in D} : \deg f \leq L - 1\\}$。STARK 把轨迹编码为 Reed-Solomon 码字，并用 FRI 检验与这一有界次数码的邻近性。在第 21 章作为 HQC 的外码引入，在第 34 章展开。
- **Regev 加密（Regev encryption）**。2005 年的格 PKE，表明 LWE 蕴含公钥加密。它是 ML-KEM 的 K-PKE 核心的直接祖先。首次定义于第 8 章，在第 10 章构建。
- **拒绝采样（Rejection sampling）**。抽取候选值，除非满足某个界否则丢弃，重复直到有一个通过。ML-DSA 的签名者用它把每个公开响应保持在一个盒子里，该盒子的分布与秘密无关。首次定义于第 6 章，在第 12 章展开。
- **回绕（Rewinding）**。经典提取技术：归约让证明者运行到一条接受转录，将其回绕到承诺之后，再用不同挑战运行一次，于是特殊可靠性把两条转录转化为见证。在随机预言机模型中，归约记录对手的查询，并从决定性查询处重新运行。量子对手的查询无法这样记录，这正是 QROM 分析必须替换的那一半。在第 31 章命名，在第 33 章定义。
- **RFC（Request for Comments，意见征询）**。互联网技术规范及相关文档的存档出版物系列。一份 RFC 的状态和流是两个需要分别核对的事实：RFC 5869（HKDF）和 RFC 8391（XMSS）都是 Informational 而非 Standards Track，而二者在这里都承担关键作用。在第五部分各处引用。
- **RLWE（Ring-LWE，环 LWE）**。多项式商环上的 LWE，也是 Module-LWE 的秩一终点。Module-LWE 是居间插值的构造，在其暴露的代数结构上介于 Ring-LWE 与扁平 LWE 之间。首次定义于第 3 章，在第 9 章展开。
- **ROM（Random Oracle Model，随机预言机模型）**。把哈希函数建模为真正随机函数的证明启发式。自第 3 章起使用，在第 5 章定义，在第 33 章展开。
- **根 Hermite 因子（Root-Hermite factor）**。对于 $d$ 维格的归约基，满足 $\|b_1\| \approx \delta^{d-1} \cdot \det(L)^{1/d}$ 的几何质量 $\delta$。其分块大小依赖 $\delta(\beta)$ 来自 Chen 2013 年的闭式解，并驱动 Core-SVP 成本估计。首次定义于第 13 章。
- **逐轮可靠性（Round-by-round soundness）**。一种针对多轮交互式证明的可靠性概念，分别界定每一轮。对于错误陈述，协议从注定状态开始，注定的最终转录会被拒绝，且无论证明者发送什么，每个验证者挑战只能以很小概率把注定状态带到非注定状态。Chiesa、Manohar 和 Spooner 将其经 BCS 变换提升进 QROM。在第 31 章命名，该章依赖此定义。
- **RS256**。JOSE 中用于使用 SHA-256 的 RSA 签名（RSASSA-PKCS1-v1\_5）的算法标识符。参见 JWT。

## <a id="s"></a>S

- **Schnorr 签名（Schnorr signature）**。用于离散对数的三消息 sigma 协议加上 Fiat-Shamir。Shor 可攻破它。它是第六部分中每个基于 sigma 协议的签名的模板。在第 1 章命名。其 sigma 协议形式即 Schnorr 识别协议，开启了第 31 章，第 33 章再次构建它并使其非交互化。
- **SBOM（Software Bill of Materials，软件物料清单）**。CBOM 更一般化的对应物。每个软件组件的清单。在第 25 章引用。
- **secp256k1**。具体的椭圆曲线 $y^2 = x^3 + 7$，定义在 $\mathbb{F}_p$ 上，$p = 2^{256} - 2^{32} - 977$。Bitcoin 使用的曲线。被 Shor 攻破。在第 4 章引用。
- **Sigma 协议（Sigma protocol）**。一种三消息（承诺、挑战、响应）公开硬币交互式证明。Fiat-Shamir 将其编译为签名的模板。在第 23 章的 SQIsign 讲解中命名。第 31 章以 Schnorr 识别协议这一典型例子开篇，第 33 章通过该例子引入该术语。
- **SHA-3**。FIPS 202 哈希族，建立在 Keccak 海绵构造上。用于 ML-KEM（SHA3-256、SHA3-512 和 SHAKE），并且仅经由其 SHAKE 函数用于 ML-DSA 和 SLH-DSA 的 SHAKE 参数集。在第 1、5 和 11 章引用，并经由其 SHAKE 函数在第 12 章和第 17 章引用。
- **SHAKE**。可扩展输出函数 SHAKE128 和 SHAKE256，与 SHA-3 并列规定于 FIPS 202，基于同一 Keccak 海绵。在 ML-KEM 和 ML-DSA 内部用作 XOF，也用于 SLH-DSA 的 SHAKE 参数集。首次定义于第 11 章，在第 5 章更早命名。
- **SHARP（SHARed Prover，共享证明者）**。StarkWare 的证明聚合器：它用 Cairo 编写的验证者程序在链下验证收到的每个证明，递归地聚合这些验证，并把最后一个证明发送给以太坊上的 Solidity 验证者。在第 33 章命名，在第 34 章描述。
- **Shor 算法（Shor’s algorithm）**。1994 年的量子算法，可在多项式时间内分解整数并计算离散对数。首次定义于第 1 章。
- **SIDH（Supersingular Isogeny Diffie-Hellman，超奇异同源 Diffie-Hellman）**。2022 年被 Castryck-Decru 攻击攻破的基于同源的密钥交换。在第 3 章和第 22 章引用。
- **模拟器（Simulator）**。在零知识证明中，一种无需见证即可产生与真实转录分布相同的转录的算法，其存在正是零知识的含义。Schnorr 的模拟器先选取挑战和响应，再针对承诺求解验证方程。在第 23 章命名，在第 31 章定义。
- **SIS（Short Integer Solution，短整数解）**。与 LWE 对偶的格困难性假设，用于格签名。其模版本 Module-SIS 是分叉引理归约从任何 SelfTargetMSIS 求解器中所能提取的东西，这就是为什么 SelfTargetMSIS 在随机预言机模型中至少与 Module-SIS 一样困难（第 12 章）。ML-DSA 的不可伪造性依赖于 SelfTargetMSIS 以及 Module-LWE。首次定义于第 12 章，在第 13 章引用。
- **罚没（Slashing）**。权益证明协议对被发现在签署冲突消息（例如同一时隙的两个不同区块或相互矛盾的证明）的验证者施加的惩罚。它销毁验证者的一部分质押，并将其移出验证者集合。在第 36 章命名，该章依赖此定义。
- **SLH-DSA（Stateless Hash-Based Digital Signature Algorithm，无状态基于哈希的数字签名算法）**。FIPS 205 标准化的无状态基于哈希的签名方案。它是 SPHINCS+ 的标准化形式。首次定义于第 1 章，在第 17 章构建。
- **SLIP（SatoshiLabs Improvement Proposal，SatoshiLabs 改进提案）**。由 SatoshiLabs 与 BIP 并行维护的钱包与派生约定登记体系。在第 38 章引用。
- **SNARK（Succinct Non-Interactive Argument of Knowledge，简洁非交互知识论证）**。一种具有短证明和快速验证的证明系统。部署中的大多数 SNARK 使用配对（会被 Shor 攻破）；基于哈希的 STARK 没有已知的量子攻破方式，但受哈希宽度以及量子随机预言机模型中 Fiat-Shamir 分析的条件约束（第 33 章）。首次定义于第 31 章。
- **SNOVA**。提交到 NIST 附加签名流程的多变量签名方案。首次定义于第 24 章。
- **软分叉（Soft fork）**。只收紧规则的共识规则变更，因此在新规则下有效的每个区块在旧规则下也有效，而未升级的节点无需检查新规则即可继续跟随链。参见“硬分叉”。在第 17 章命名，该章依赖此定义。第 41 章通过 BIP 流程追踪一个软分叉提案。
- **特殊可靠性（Special soundness）**。三消息协议的性质：任何两条具有相同承诺、不同挑战的接受转录都能产生见证。对于挑战集 $C$，它给出知识误差为 $1/|C|$ 的知识可靠性，因为无法计算见证的证明者对每个承诺至多只能回答一个挑战。首次定义于第 31 章，在第 33 章重述。
- **SPHINCS+**。在 FIPS 205 中标准化为 SLH-DSA 的无状态基于哈希的签名方案的构造名。参见 SLH-DSA，第 17 章以标准化名称讲解。
- **SQIsign**。在 Castryck-Decru 攻击中幸存下来的基于同源的签名方案。提交到 NIST 附加签名轮次。首次定义于第 1 章，在第 23 章构建。
- **SSZ（SimpleSerialize，简单序列化）**。以太坊共识层数据结构的序列化格式，其中包括 BeaconBlock 和 Attestation 容器。首次定义于第 39 章。
- **STARK（Scalable Transparent Argument of Knowledge，可扩展透明知识论证）**。一种验证者时间为多对数、无需可信设置且具有基于哈希可靠性的证明系统。构建在 FRI 之上。其后量子地位以哈希输出宽度以及部署参数下对其 Fiat-Shamir 步骤的 QROM 核算为条件。对于第 34 章第 5.6 节列出的生产 FRI 流水线，该节记录尚无已发表的端到端 QROM 核算，并分别记录了悬而未决的码率问题，以及更大折叠和圆 STARK 留下的空白。首次定义于第 31 章，在第 34 章构建，在第 35 章应用。
- **SVP（Shortest Vector Problem，最短向量问题）**。给定一个格，找出欧几里得范数最小的非零向量。格困难性问题的典范。首次定义于第 3 章。
- **伴随式（Syndrome）**。校验矩阵 $H$ 与接收字 $r$ 的乘积 $s = H r^T$（按第 19 章和附录 B 使用的列约定）。它只取决于错误模式：当错误本身是码字（包括零错误）时恰好为零，这是任何码都无法检测的情形，否则非零。首次定义于第 3 章，在第 19 章展开。
- **伴随式译码（Syndrome decoding）**。从伴随式恢复低重量错误的问题。最坏情况下是 NP 难的。它是 HQC 和 Classic McEliece 都依赖的任务，区别于各方案自身的假设。Classic McEliece 陈述其公开码的译码单向性（第 20 章），而 HQC 的 IND-CPA 安全性依赖于两个判定性准循环伴随式译码假设（第 21 章）。首次定义于第 3 章，在第 19 章展开。
- **系统形式（Systematic form）**。形式为 $[I_k \mid A]$ 的生成矩阵，或形式为 $[B \mid I_{n-k}]$ 的校验矩阵，使消息在码字的前 $k$ 个位置中原样出现。第 19 章的 $[7, 4, 3]$ 汉明码写作 $G = [I_4 \mid A^T]$ 和 $H = [A \mid I_3]$。首次定义于第 19 章。

## <a id="t"></a>T

- **目标碰撞抗性（Target-collision resistance）**。可调哈希函数的一种多目标性质：对手在得知公开种子之前固定其目标（每个 tweak 下的一个输入），随后必须在该目标的 tweak 下找到与其中某个输出相同的另一输入。它要求的是预先固定目标的第二原像，而不是自由碰撞。首次定义于第 18 章。
- **阈值签名（Threshold signature）**。一种签名方案，其中持有同一个联合生成密钥的 $n$ 方中的任意 $t$ 方可以共同签名，产生一个在联合公钥下验证通过的签名。$t$-of-$n$ 多签则注册 $n$ 个密钥并检查 $t$ 个签名。首次定义于第 35 章，在第 36 章应用于治理，在第 39 章展开。
- **TLS（Transport Layer Security，传输层安全）**。保护 HTTPS 的协议。它是后量子混合密钥交换 X25519MLKEM768 首个广泛部署的传输协议。其线上格式参见该词条。首次定义于第 1 章，在第 28 章展开。
- **挠子群（Torsion subgroup）**。对于整数 $n$，椭圆曲线 $E$ 上满足 $nP$ 等于单位元的点 $P$，记作 $E[n]$。对于不同于域特征的素数 $\ell$，在代数闭包上 $E[\ell] \cong (\mathbb{Z}/\ell\mathbb{Z})^2$。SIDH 公开了其秘密同源下挠点的像，这正是 Castryck-Decru 攻击所利用的泄露。自第 1 章起命名，在第 22 章以例子展示，其中满足 $2T = \mathcal{O}$ 的点 $T$ 是 2-挠点，而 $E[\ell]$ 中 $\ell + 1$ 个 $\ell$ 阶循环子群给出同源图的边。
- **TTL（Time To Live，生存时间）**。缓存或签发的工件过期前的生命周期。在第 29 章的 JWKS 轮换中，它决定退役密钥何时可以离开密钥集的令牌生存时间。首次定义于第 29 章。
- **可调哈希（Tweakable hash）**。一种额外接受 tweak 输入的哈希变体，用于 SLH-DSA 以缓解多目标攻击。自第 14 章起命名，在第 17 章定义并构建。

## <a id="u"></a>U

- **不可检测性（Undetectability）**。基于哈希的签名证明中对哈希函数族所要求的一种性质：对手无法区分其在隐藏随机输入上的输出与均匀随机字符串。第 15 章把它列为 Hülsing 的 WOTS+ 证明对带密钥函数族所要求的性质之一，第 18 章把它陈述为基于 tweak 的多目标博弈。在第 15 章命名，在第 18 章定义。
- **UOV（Unbalanced Oil and Vinegar，非平衡油醋）**。1999 年的多变量签名构造。MAYO 和 SNOVA 的基础。首次定义于第 24 章。
- **uSVP（Unique Shortest Vector Problem，唯一最短向量问题）**。SVP 的一种承诺版本，其中最短向量比所有与它线性无关的格向量都短得多。LWE 通过 BDD 到 uSVP 的嵌入所归约到的问题。首次定义于第 13 章。
- **UTXO（Unspent Transaction Output，未花费交易输出）**。Bitcoin 的交易模型，其中每个价值单位都是一个不可变输出，所有权通过支出交易上的签名转移。首次定义于第 36 章。

## <a id="v"></a>V

- **Velu 公式（Velu’s formulas）**。Velu 1971 年针对具有给定有限核 $H$ 的同源 $E \to E/H$ 的显式有理公式。其求值形式通过对每个核元素求和一项修正来计算点的像。首次定义于第 22 章。
- **VEX（Vulnerability Exploitability eXchange，漏洞可利用性交换）**。CycloneDX 的配套格式，记录已知漏洞在给定产品中是否实际可利用。CBOM 盘点原语；VEX 是承载可利用性的独立工件。首次定义于第 25 章。

## <a id="w"></a>W

- **钱包（Wallet）**。持有私钥并产生交易签名的软件或硬件。首次定义于第 38 章。
- **观察型钱包（Watch-only wallet）**。持有扩展公钥而不持有私钥的钱包。它可以计算非硬化 BIP-32 派生在该密钥之下可达的地址并跟踪其支付，但不能花费它们。首次定义于第 38 章。
- **WOTS+（Winternitz One-Time Signature Plus，Winternitz 增强型一次性签名）**。具有改进多目标安全性的哈希链一次性签名。用于 XMSS 和 SLH-DSA 内部。首次定义于第 14 章，在第 15 章构建。

## <a id="x"></a>X

- **X25519**。Curve25519 上的 Diffie-Hellman 密钥交换。被 Shor 攻破。用作 X25519MLKEM768 的经典一半。在第 1、25、27、28 和 30 章引用。
- **X25519MLKEM768**。已部署的混合 KEM，组合 X25519 和 ML-KEM-768。首次定义于第 27 章。
- **X.509**。大多数 PKI 底层的证书格式。首次定义于第 29 章。
- **XMSS（eXtended Merkle Signature Scheme，扩展默克尔签名方案）**。RFC 8391 规定、NIST 在 SP 800-208 中批准的有状态基于哈希的签名方案。首次定义于第 6 章，在第 15 章构建。
- **XOF（Extendable-Output Function，可扩展输出函数）**。产生任意长度输出的哈希函数变体。SHAKE128 和 SHAKE256 是标准 XOF。用于 ML-KEM、ML-DSA 和 SLH-DSA 内部。首次定义于第 11 章。

## <a id="z"></a>Z

- **Zcash**。注重隐私的加密货币，其屏蔽池运行两套证明系统：Sapling 验证 BLS12-381 上基于配对的 Groth16 证明，Orchard 验证 Halo 2 证明，后者的内积论证建立在 Pallas 和 Vesta 上的离散对数之上，不使用配对。自 2026 年 7 月 28 日的 NU6.3 升级起，Orchard 协议的新价值流入 Ironwood 池，该池使用相同的 Halo 2 证明，而 Orchard 池只能从中支出。两套证明系统都会在 Shor 算法下失效。第 35 章有一个关于将需要后量子重新证明的系统的案例研究。首次定义于第 31 章。
- **ZK（Zero-Knowledge，零知识）**。验证者除陈述为真外学不到任何东西的证明系统。第六部分是本书对后量子 ZK 的处理。首次定义于第 31 章。
- **ZKsync**。以太坊 Layer-2 rollup，其 STARK 式证明在 L1 验证者读取之前，会先被基于配对的外层包装压缩。首次定义于第 30 章，在第 35 章展开。

---

**← 上一页：** [第 41 章：治理、硬分叉与迁移案例研究](../part-7-pqc-blockchain/ch41-governance-hard-forks-case-studies) ｜ **下一页：** [附录 B：记号参考](appendix-b-notation) →

[返回附录索引](index) ｜ [返回总目录](../index)
