---
title: Chapter-3-Hard-Problems-at-a-Glance
parent: Part-1-Foundations
---

# <a id="_top"></a>第 3 章：困难问题一览

[首页](../index) › [第一部分：基础](index) › 第 3 章：困难问题一览

## 本页目录

- [一个可以画出来的格](#a-lattice-you-can-draw)
- [什么是困难问题](#what-a-hard-problem-is)
- [四个问题](#the-four-problems)
  - [格问题：SVP、CVP 与 LWE](#lattice-problems-svp-cvp-and-lwe)
  - [哈希问题：原像、第二原像、碰撞、多目标](#hash-problems-preimage-second-preimage-collision-multi-target)
  - [编码问题：随机线性码的伴随式译码](#code-problems-syndrome-decoding-of-a-random-linear-code)
  - [同源问题：寻找超奇异曲线之间的路径](#isogeny-problems-finding-walks-between-supersingular-curves)
- [每个问题如何被攻破](#how-each-problem-falls)
- [比较四个家族](#comparing-the-four-families)
- [第 3 章在哪里结束，第 4 章从哪里接续](#where-chapter-3-ends-and-chapter-4-picks-up)
- [练习](#exercises)
- [参考文献](#references)

本书研究的四个后量子家族围绕四类困难性假设组织。基于格的方案依赖于在高维整数网格中寻找短向量。基于哈希的方案依赖于反转或碰撞单向函数。基于编码的方案依赖于它们所公布的线性码的译码问题。基于同源的方案依赖于寻找超奇异椭圆曲线之间的路径，以及这些路径所揭示的自同态环结构。

还存在其他后量子构造：多变量签名、MPC-in-the-head 签名、秩度量及其他基于编码的变体，以及此处未深入讨论的其他格设计。这四个家族都具有当前的 FIPS 标准、已选定的未来标准，或活跃的 NIST 候选流程，它们也是本书余下部分深入讨论的家族。它们并非活跃流程中仅有的家族：NIST 的第三轮附加签名名单还包含多变量、MPC-in-the-head 和对称密码原语候选。第 3 章以后续章节用作安全假设的形式陈述这四个问题中的每一个。

## <a id="a-lattice-you-can-draw"></a>一个可以画出来的格

考虑整数格 $L \subset \mathbb{Z}^2$，其基向量为 $b_1 = (2, 7)$ 和 $b_2 = (5, 3)$。格 $L$ 是所有整数组合 $\alpha b_1 + \beta b_2$ 的集合，其中 $\alpha, \beta \in \mathbb{Z}$。因为 $b_1$ 与 $b_2$ 线性无关，$L$ 的每个点都恰好来自一对 $(\alpha, \beta)$，因此两个向量生成 $L$，而单个向量不能。第 7 章展开基在 $\mathbb{Z}$ 上的含义，第 2 章则刻意将其搁置，转而讨论 $\mathbb{F}_p$ 上的基。

两个基向量 $(2, 7)$ 和 $(5, 3)$ 的欧几里得范数分别为 $\sqrt{53} \approx 7.28$ 和 $\sqrt{34} \approx 5.83$。两者都不是 $L$ 中最短的非零向量。组合 $b_1 - b_2 = (-3, 4)$ 位于 $L$ 中，范数为 $\sqrt{9 + 16} = 5$。

要证明 5 是全局最短的，只需排除任何范数严格小于 5 的格点。这样的点会落在有限多个满足 $x^2 + y^2 < 25$ 的整数点 $(x, y) \neq (0, 0)$ 之中。点 $(x, y)$ 属于 $L$，当且仅当存在整数 $a, b$ 使 $x = 2a + 5b$ 且 $y = 7a + 3b$，这迫使同余式 $7x - 2y \equiv 0 \pmod{29}$ 成立。对每个满足 $x^2 + y^2 < 25$ 的整数点逐一核验该同余式（练习 1，附录会演示余数检验），结果为空集，因此 $\lambda_1(L) = 5$，在边界上由 $(\pm 3, \mp 4)$ 达到。

![二维格的最短向量，以及为什么它的基不能显示它](../figures/ch03-fig1.svg)

*图 3.1。由 $b_1 = (2, 7)$ 和 $b_2 = (5, 3)$ 生成的格 $L$，以原点为圆心、半径为 5 的圆用虚线画出。两个基向量都终止于该圆之外；它们的差 $b_1 - b_2 = (-3, 4)$ 终止于圆上。没有非零点严格位于圆内，这正是 $\lambda_1(L) = 5$ 而非仅仅是目前找到的最好值的原因。*

手工求出这个二维格的最短向量虽然烦人，但可行。ML-KEM-512（National Institute of Standards and Technology, 2024a）在次数为 256 的多项式环上使用模秩为 2 的 Module-LWE，给出自然的模维数 $2 \cdot 256 = 512$。针对 Module-LWE 的具体攻击将那个结构化带噪声线性代数问题转化为格归约实例，其维数取决于所选的原攻击或对偶攻击模型（第 13 章会推演两者）。它们不会将其转化为上面手工求解的精确玩具最短向量问题（SVP）。从维数 2 跃迁到 256 系数环上的模秩 2，就是从“本科练习”跃迁到“安全假设”。第 3 章余下部分指出发生类似跃迁的另外三个地方。

## <a id="what-a-hard-problem-is"></a>什么是困难问题

*计算*或*搜索*问题要求求解者产生一个对象：最短向量、一对碰撞、一个错误模式、一个同源。*判定*问题要求一个是或否的答案。两种形式都出现在下面的四个问题中，而判定问题并非都属于同一类：$\mathrm{GapSVP}$ 和 $\mathrm{GapCVP}$ 在两个被承诺的数值情形之间作出判定，而判定性 LWE 判定其样本来自两个分布中的哪一个。许多格 KEM（包括 ML-KEM）使用判定性 Module-LWE 假设作为其安全假设，而格签名（包括 ML-DSA）还涉及 SIS 类假设。两种情况下，困难性归约都通过同一问题的搜索变体来路由。

密码学关心的是*平均情形*困难性，而非*最坏情形*困难性。随机选取的密钥必须难以攻破，而不仅仅是某个特定的对抗性密钥。格密码学不同寻常之处在于它具有最坏情形到平均情形的归约。Ajtai 在 1996 年证明，最坏情况下将最短向量问题近似到多项式因子之内，可归约为平均情形下求解短整数解（SIS）问题（Ajtai, 1996）。这是密码学中第一个最坏情形到平均情形的归约。Regev 在 2005 年引入带误差学习，并将该方法扩展到它之上。扩展后的期刊版本于 2009 年发表（Regev, 2009）。

另外三个家族的处境不同。基于编码的密码学有一个针对伴随式译码的最坏情形困难性结果：Berlekamp、McEliece 和 van Tilborg 在 1978 年证明该判定问题是 NP 完全的，这使得相应的搜索问题是 NP 困难的（Berlekamp et al., 1978）。但与平均情形的联系是一个工作猜想，而非定理。基于哈希的密码学依赖于具体哈希函数派生原语的性质，底下没有 Ajtai/Regev 式的最坏情形格归约。基于同源的密码学更接近格图景而非哈希图景：超奇异自同态环问题带有一个随机自归约，将其最坏情形困难性转化为在超奇异曲线自然分布上的平均情形困难性。它没有做的是归约*到*同源世界之外的某个最坏情形问题。本章末尾的比较将这四个位置并排列出。

Shor 算法攻破 RSA 和椭圆曲线离散对数，是因为这些问题归约为量子周期查找，而后者属于 BQP（第 1 章）。下面的四个问题都没有已知的量子多项式时间算法。已知最好的量子加速是 Grover 式平方根加速及其推广。它们迫使参数增大，但不会使安全类别崩溃。

## <a id="the-four-problems"></a>四个问题

### <a id="lattice-problems-svp-cvp-and-lwe"></a>格问题：SVP、CVP 与 LWE

维数为 $n$ 的格是 $\mathbb{R}^n$ 中 $n$ 个线性无关向量的所有整数组合的集合。这些向量构成一个基。不同的基可以张成同一个格。第 7 章展开完整的代数；本章只需要定义以及在其之上陈述的三个问题。

**最短向量问题（SVP）** 以格 $L \subset \mathbb{R}^n$ 的一个基 $B$ 作为输入。它要求一个非零向量 $v \in L$，使欧几里得范数 $\lVert v \rVert_2$ 最小。**最近向量问题（CVP）** 以基 $B$ 和一个目标点 $t \in \mathbb{R}^n$ 作为输入。它要求一个向量 $v \in L$，使 $\lVert v - t \rVert_2$ 最小。

这些精确问题的两种松弛对密码学很重要。*近似*搜索版本 $\mathrm{SVP}_\gamma$ 和 $\mathrm{CVP}_\gamma$ 要求输出向量在最优值的因子 $\gamma$ 之内。*间隙*判定版本 $\mathrm{GapSVP}_\gamma$ 和 $\mathrm{GapCVP}_\gamma$ 额外接受一个阈值 $d > 0$。在两种情形之一成立的承诺下，它们要求求解者判定最优值至多为 $d$，还是严格大于 $\gamma d$。在合适的近似因子下，这些松弛对密码学而言仍然足够困难。在最短向量一侧，这就是 Ajtai 的结果（Ajtai, 1996）。第 7 章阐明重要的间隙参数。本章后面引用的最坏情形到平均情形归约针对包括 $\mathrm{GapSVP}$ 和 $\mathrm{SIVP}$ 在内的近似问题。由于 $\mathrm{SIVP}$ 是搜索问题而非判定问题，“间隙判定形式”并不能描述它们。

**带误差学习（LWE）** 问题有两种标准形式，搜索式和判定式。它们仅在额外的参数条件下等价，下一段将说明这些条件。搜索 LWE 以均匀矩阵 $A \in \mathbb{Z}_q^{m \times n}$ 和向量 $b = A s + e \in \mathbb{Z}_q^m$ 作为输入。这里 $s \in \mathbb{Z}_q^n$ 是均匀随机的秘密，$e$ 的条目取自一个窄误差分布。求解者必须恢复 $s$（Regev, 2009）。判定 LWE 给求解者要么是 $(A, A s + e)$ 这一对，要么是 $(A, u)$ 这一对，其中 $u \in \mathbb{Z}_q^m$ 均匀，求解者必须判定是哪一种。

Regev 的论文证明了两个归约，它们的假设不同。最坏情形到平均情形的归约同时约束模数 $q$ 和高斯噪声速率。在这些条件下，在量子归约下，平均情形求解搜索 LWE 至少与最坏情形近似 $\mathrm{GapSVP}$ 和最短独立向量问题 $\mathrm{SIVP}$ 一样困难。另外，对于多项式于 $n$ 的素数 $q$，判定 LWE 预言机可恢复搜索秘密，而该引理对 $\mathbb{Z}_q$ 上任意固定误差分布 $\chi$ 都成立，无需其自身的噪声速率条件（Regev, 2009）。第 8 章展开两个归约并陈述各自所需的确切假设。

误差分布很重要：太窄，LWE 容易；太宽，诚实的解密者也会失败。在环 $\mathbb{Z}_q[x]/(x^n + 1)$（第 2 章引入）上的 LWE 给出一种称为 Ring-LWE 的结构化变体。ML-KEM 使用 Ring-LWE 的模推广，称为 Module-LWE，对三个安全级别分别采用环 $\mathbb{Z}_{3329}[x]/(x^{256} + 1)$ 上模秩 2、3 或 4（National Institute of Standards and Technology, 2024a）。第 9 章展开 Ring-LWE 和 Module-LWE。从 $\mathrm{GapSVP}$ 和 $\mathrm{SIVP}$ 向下到 LWE/SIS 的最坏情形到平均情形谱系，是格密码学激发不寻常信心的原因之一。对于 ML-KEM 和 ML-DSA 等标准化的结构化方案，该谱系与模格假设、基于块 Korkine-Zolotarev（BKZ）格归约算法的具体密码分析、方案构造归约以及实现层面的要求相结合。最坏情形支撑只是安全故事中的一个要素，而非全部。

### <a id="hash-problems-preimage-second-preimage-collision-multi-target"></a>哈希问题：原像、第二原像、碰撞、多目标

密码哈希函数 $H: \\{0,1\\}^{\ast} \to \\{0,1\\}^n$ 将任意长度的消息映射为 $n$ 位摘要。密码哈希应满足三个安全性质（Boneh &amp; Shoup, 2023）。

对于一个设计良好的 $n$ 位哈希，在其定义域上作一阶近似视为随机预言机，标准界如下。**原像抗性**指，对于目标摘要 $y = H(x)$ 且 $x$ 未知，找到任意满足 $H(x') = y$ 的 $x'$ 大约需要 $2^n$ 次哈希求值。**第二原像抗性**指，给定一个特定输入 $x$ 及其摘要 $H(x)$，找到满足 $H(x') = H(x)$ 的不同输入 $x' \neq x$ 同样大约需要 $2^n$ 次求值（长消息变体和结构化定义域攻击可略为降低此值）。**碰撞抗性**指，根据生日界，找到任意满足 $x \neq x'$ 且 $H(x) = H(x')$ 的对 $(x, x')$ 大约需要 $2^{n/2}$ 次求值（Boneh &amp; Shoup, 2023）。第 5 章在其题为“‘在随机预言机模型中’意味着什么”的旁注中定义了随机预言机模型，位于[关于 Fujisaki-Okamoto 变换的小节](ch05-kem-vs-key-agreement-vs-pke#the-fujisaki-okamoto-transform-from-pke-component-to-cca-secure-kem)。

多目标设置会改变这些数字。如果对手获得 $k$ 个目标摘要，且只需反转其中任意一个，那么对于适中的 $k$，预期成本从大约 $2^n$ 降至大约 $2^n / k$。基于哈希的签名方案在设计上使多目标攻击不会成为主导威胁。

SLH-DSA 是 FIPS 205 基于哈希的签名标准（National Institute of Standards and Technology, 2024c），它是无状态的：它不维护一个确保一次性密钥至多被触及一次的计数器。相反，它通过 `PRF` 从 `SK.seed` 派生 WOTS+ 和 FORS 秘密值，并向每个依赖地址的调用传入一个不同的 32 字节 `ADRS` 地址：`PRF`、$T_\ell$、`H` 和 `F`。两个以消息为密钥的函数 `PRF_msg` 和 `H_msg` 不接收地址。然后它调整底层超树和 FORS 构造的规模，使得在高达 $2^{64}$ 条消息的批准签名上限内，有害密钥复用或碰撞的概率保持在安全目标之内。第 17 章会推演该构造。

### <a id="code-problems-syndrome-decoding-of-a-random-linear-code"></a>编码问题：随机线性码的伴随式译码

维数为 $k$ 的线性码 $\mathcal{C} \subseteq \mathbb{F}_2^n$ 是一个满秩校验矩阵 $H \in \mathbb{F}_2^{(n-k) \times n}$ 的核（满秩假设正是迫使 $\dim \ker H = k$ 的原因）。用符号表示，$\mathcal{C} = \\{c \in \mathbb{F}_2^n : H c^\top = 0\\}$。第 2 章展开了 $\mathbb{F}_2$ 和 $\mathbb{F}_p$ 上矩阵的代数；本章只需要校验矩阵的观点。

**伴随式译码问题（SDP）** 接受三个输入：校验矩阵 $H \in \mathbb{F}_2^{(n-k) \times n}$、伴随式 $s \in \mathbb{F}_2^{n-k}$，以及目标重量 $w \in \mathbb{N}$。求解者必须找到满足汉明重量 $\mathrm{wt}(e) \leq w$ 且 $H e^\top = s$ 的 $e \in \mathbb{F}_2^n$。相关的*判定*问题只问这样的 $e$ 是否存在。Berlekamp、McEliece 和 van Tilborg 在 1978 年证明，对于任意二进制线性码，该判定问题是 NP 完全的（Berlekamp et al., 1978）。上面陈述的搜索问题——它必须产生 $e$——是 NP 困难的。

NP 完全性是一个最坏情形陈述：它说的是伴随式译码的*某些*实例很困难，而不是随机实例平均而言很困难。基于编码的密码学依赖于一个更强的工作假设：随机线性码平均而言难以译码。第 19 章会推演该假设在安全论证中的位置。这种困难性是通用攻击的基准，通用攻击将方案的码当作一般线性码处理。利用方案自身码结构的攻击是另一条途径。

真实的基于编码的密码系统将它们的证明钉在该译码问题的特定变体上，而非赤裸的 SDP。HQC 使用准循环结构，并针对判定性准循环伴随式译码（QCSD）假设证明 IND-CCA2 安全性（适应性选择密文攻击下的不可区分性）（Gaborit et al., 2026）。Classic McEliece 使用二进制 Goppa 码，并将其假设表述为直接在 Goppa 派生的公钥上译码的单向性。文献还命名了一个额外不可区分性假设，即随机二进制 Goppa 码难以与随机线性码区分。该假设促使人们将区分器作为结构化攻击的最低门槛来研究，但提交文档拒绝依赖它（Albrecht et al., 2022，安全审查者指南第 3.1 节）。

有界距离译码（BDD）问题接受一个最小距离为 $d$ 的码 $\mathcal{C}$ 和一个接收字 $r$，在 $\mathrm{dist}(r, \mathcal{C}) \leq t < d/2$ 的承诺下，要求唯一的最近码字，或等价地要求其错误向量。界 $t < d/2$ 正是使答案唯一的原因；仅仅承诺存在某个低重量错误本身并不足够。BDD 是分析中会出现的一个相关搜索问题，但它不是 HQC 证明所针对的原语。第 19 章展开这些变体，第 21 章推演 HQC 如何使用 QCSD 形式。

### <a id="isogeny-problems-finding-walks-between-supersingular-curves"></a>同源问题：寻找超奇异曲线之间的路径

域 $k$ 上两条椭圆曲线 $E_1$ 与 $E_2$ 之间的*同源*是一个非常值有理映射 $\phi: E_1 \to E_2$，它将 $E_1$ 的单位元送到 $E_2$ 的单位元并保持群律。$\mathbb{F}_{p^2}$ 上的椭圆曲线称为*超奇异*的，当其 $p$ 挠子群在代数闭包上是平凡的。要陈述同源问题，读者只需要知道超奇异曲线构成一个在同源下连通的有限集合。

> **注记——结构留待第 22 章**
>
> 超奇异曲线上还附着另外两部分结构，陈述下面的问题都不需要它们。第 22 章展开用 Frobenius 迹对超奇异性的等价刻画，以及 Deuring 定理：超奇异曲线的自同态环是四元数代数中的一个极大序，该代数在 $p$ 和 $\infty$ 处分歧。该自同态环正是 SQIsign 核心困难假设所针对的对象，因此尽管下面的问题陈述不需要该定义，它稍后仍然重要。

**一般超奇异同源路径问题** 接受两条已知位于同一同源图中的 $\mathbb{F}_{p^2}$ 上的超奇异椭圆曲线 $E_1$ 和 $E_2$ 作为输入。它要求一个可高效表示的同源 $\phi: E_1 \to E_2$，或它们在图中的一条路径。某些协议特定的变体进一步规定 $\phi$ 的次数，或限制其为光滑的（小素数同源的乘积）。这以引入密码分析者可以利用的额外结构为代价，收窄了搜索空间。Couveignes 在 1997 年提出了第一个基于同源的密码系统（Castryck et al., 2018, sec. 1; Couveignes, 1997）。

SIDH 是第一个高效的基于同源的密钥交换，它是针对该问题的一个光滑次数变体实例化的。为使协议非交互，SIDH 公布了辅助挠点像，以冗余方式编码秘密同源。Castryck 与 Decru 在 2022 年利用该冗余，连同关于椭圆曲线乘积之间同源的 Kani 引理，在起始曲线的自同态环已知时、除少数由系统参数固定的整数的分解外，以启发式多项式经典时间恢复了秘密（Castryck &amp; Decru, 2023）。该攻击唯一地依赖于所公布的挠数据。

SQIsign 是截至 2026 年 10 月 19 日 NIST 附加签名标准化流程中的同源签名方案，它不暴露 Castryck-Decru 所消耗的产物：公开固定的挠基在秘密同源下的像。认为 SQIsign 完全不公布任何点像并不正确。它的签名用*插值数据*——若干点在其下的像——来表示响应同源，并且还包含用于重新生成挠基的紧凑提示（The SQIsign Team, 2026 中的 §1.3 与 §3.1）。

其核心困难假设是**超奇异自同态环问题**：给定 $\mathbb{F}_{p^2}$ 上的一条超奇异曲线 $E$，恢复极大序 $\mathrm{End}(E)$。

由于 SQIsign 转录不是 SIDH 转录，Castryck-Decru 攻击并不适用。第 22 章构建 SIDH，第 23 章构建 SQIsign，定义一种高效表示，并陈述哪些同源问题等价于自同态环问题。

## <a id="how-each-problem-falls"></a>每个问题如何被攻破

**格攻击。** 针对 LWE 以及一般而言针对格问题的主导攻击是 BKZ 系列格基归约算法。BKZ 的成本随攻击者选择的块大小增长，从而在运行时间与近似质量之间权衡。量子格筛法获得 Grover 式加速，但仍处于相同的渐近类别。第 13 章推演 BKZ、其量子变体，以及 FIPS 203 §8（National Institute of Standards and Technology, 2024a）的三个 ML-KEM 参数集所针对的具体安全裕度。

**哈希攻击。** $n$ 位哈希的原像抗性在经典情况下以 $2^n$ 次求值被攻击，在 Grover 搜索下约需 $2^{n/2}$ 次查询（Boneh &amp; Shoup, 2023）。碰撞抗性在经典情况下按生日界以 $2^{n/2}$ 次求值被攻击。量子碰撞寻找算法（Brassard-Høyer-Tapp 一系）可将查询数推至约 $2^{n/3}$（Brassard et al., 1998）。第 14 章推演基于哈希的签名，第 18 章推演密码分析。

> **警示——查询界不是安全类别**
>
> 将量子查询界映射到 NIST 的实际安全类别，取决于 NIST 采用的量子成本模型，包括电路深度限制、电路总规模以及并行化模型（National Institute of Standards and Technology, 2016）。一次攻击假设多大的大型相干量子内存也很重要，它正是 $2^{n/3}$ 界与假设更少内存的变体之间的区别（Chailloux et al., 2017）。NIST 的类别定义锚定于对应安全级别的特定参考原语（AES-128/192/256 和 SHA2/SHA3-256/384），而非锚定于单一攻击类别。上面的 $2^{n/3}$ 数字是一个查询计数，本身并不是一个类别。

**编码攻击。** 针对随机码伴随式译码的主导攻击是信息集译码（ISD）。所有已知的经典和量子变体对码长都是指数级的，算法改进的这一脉络收紧了指数常数，但没有改变该界。第 20 章推演 ISD 及其对 Classic McEliece 参数选择的影响。第 21 章涵盖 HQC。

**同源攻击。** 对同源图的中间相遇搜索在经典情况下以时间 $\tilde{O}(p^{1/2})$ 求解超奇异同源问题，但需要同样多的内存；Delfs 与 Galbraith 给出了一个具有相同时间指数的启发式低内存算法（Delfs &amp; Galbraith, 2016）。对于 SQIsign 所依赖的自同态环问题，2026 年 9 月的第三轮规范将其估算建立在一个 2026 年 7 月的经典算法之上。在关于某些随机整数光滑性的启发式假设下，它以 $p^{1/3+o(1)}$ 的时间和内存运行，并通过其内存所迫使的时间-内存权衡 $t^2 w = \tilde{O}(p)$ 来定价（The SQIsign Team, 2026; Wesolowski, 2026）。规范既定的量子攻击仍是 Biasse、Jao 和 Sankar 的 $\tilde{O}(p^{1/4})$ 算法，它假设广义黎曼假设（Biasse et al., 2014 中的定理 1；The SQIsign Team, 2026, sec. 8.2.1）。相对于经典的 $\tilde{O}(p^{1/2})$ 界，量子增益是一个平方根，而非 Shor 式崩溃。第 22 章推演精确的指数。

Castryck-Decru 攻击——对起始自同态环已知的 SIDH 是启发式多项式时间——特定于 SIDH 的挠点泄漏，并不推广到 SQIsign（Castryck &amp; Decru, 2023）。

## <a id="comparing-the-four-families"></a>比较四个家族

这四个家族在四个与部署相关的维度上有所不同。

*假设成熟度。* 哈希和编码是最古老的假设家族。格在非结构化形式上拥有最强的最坏情形到平均情形谱系，如今支撑着 NIST 的主要 KEM 和签名标准。同源是当前标准化讨论中最年轻、最专门的家族。超奇异自同态环问题有更古老的数学根源。相关的算术几何可追溯到 1990 年代（De Feo et al., 2020）。但 SQIsign 的具体构造始于 2020 年，该家族积累的密码分析历史远少于哈希、编码或格假设。

*产物大小。* 部署必须携带的产物从 200 字节到超过 1 兆字节不等。

| 方案与产物 | 家族 | 大小 |
| --- | --- | --- |
| SQIsign NIST-I / III / V 签名 | 同源 | 200 / 306 / 406 B（The SQIsign Team, 2026） |
| ML-DSA-44 / 65 / 87 签名 | 格 | 2,420 / 3,309 / 4,627 B（National Institute of Standards and Technology, 2024b） |
| SLH-DSA 签名 | 哈希 | 7,856 B 到 49,856 B（National Institute of Standards and Technology, 2024c） |
| ML-KEM-512 / 768 / 1024 密文 | 格 | 768 / 1,088 / 1,568 B（National Institute of Standards and Technology, 2024a） |
| HQC 公钥与密文 | 编码 | 几 kB 到低几十 kB（Gaborit et al., 2026） |
| Classic McEliece 公钥 | 编码 | 数百 kB 到超过 1 MB（Albrecht et al., 2022） |

SQIsign 在此讨论的方案中签名最小；这些数字来自 2026 年 9 月的第三轮规范，该规范在一种新的自同态环算法之后调高了第二轮的大小，之后的修订可能再次改变这些数字。SLH-DSA 的范围跨越其各个参数集，Classic McEliece 的数字在其最高参数集处达到。

*安全证据的种类。* 这四个家族提供的保证种类不同，差别在于将最坏情形结果与真实密钥所处的平均情形连接起来的是什么。

| 家族 | 最坏情形困难性结果 | 通往平均情形的途径 |
| --- | --- | --- |
| 格 | 近似最坏情形格问题：SVP 类、$\mathrm{GapSVP}$、$\mathrm{SIVP}$，取决于归约（Ajtai, 1996; Micciancio &amp; Regev, 2007; Regev, 2009） | 一条归约，到 SIS（Ajtai, 1996; Micciancio &amp; Regev, 2007）以及到 LWE（Regev, 2009） |
| 编码 | 伴随式译码：判定问题是 NP 完全的，搜索问题是 NP 困难的（Berlekamp et al., 1978） | 一个工作猜想，而非归约 |
| 哈希 | 无 | 对具体原语性质的研究 |
| 同源 | 无 | 超奇异曲线上的一个随机自归约 |

有三项限定是表格无法承载的。格归约是关于非结构化形式的陈述。标准实际使用的模变体具有结构化格类比，而非原始结果。同源自归约停留在同源世界之内：它将最坏情形困难性转化为超奇异曲线自然分布上的平均情形困难性，并未触及该设定之外的某个最坏情形问题。而同源那一行是关于 SQIsign 的假设，即超奇异自同态环问题和同源问题，与 Castryck-Decru 所攻破的 SIDH/SIKE 设定不同。

*截至 2026 年 10 月 19 日的标准化状态。* 这些方案中有三个是已定稿的标准，三个不是。

| 方案 | 家族 | 状态 |
| --- | --- | --- |
| ML-KEM | 格 | FIPS 203，2024 年 8 月（National Institute of Standards and Technology, 2024a） |
| ML-DSA | 格 | FIPS 204，2024 年 8 月（National Institute of Standards and Technology, 2024b） |
| SLH-DSA | 哈希 | FIPS 205，2024 年 8 月（National Institute of Standards and Technology, 2024c） |
| FN-DSA（Falcon） | 格 | 已选定，预计作为 FIPS 206（Perlner, 2025） |
| HQC | 编码 | 2025 年 3 月选定（National Institute of Standards and Technology, 2025a）；根据 NIST 2025 年 3 月的公告，最终标准预计在 2027 年（National Institute of Standards and Technology, 2025b） |
| SQIsign | 同源 | 附加数字签名入口，第三轮，2026 年 5 月（National Institute of Standards and Technology, 2026） |

FN-DSA 是另一种基于格的签名，本章将其与 ML-DSA 一道归入相同的格假设伞下，而非作为第五个家族。HQC 被选为第二个 KEM，意在作为 ML-KEM 的非格备用方案。NIST 2025 年 3 月的公告计划“大约一年内”推出标准草案，“最终标准预计在 2027 年”（National Institute of Standards and Technology, 2025b）。截至 2026 年 10 月 19 日，尚未发布任何草案。FN-DSA、HQC 和 SQIsign 都尚不是已定稿的 FIPS 标准。

## <a id="where-chapter-3-ends-and-chapter-4-picks-up"></a>第 3 章在哪里结束，第 4 章从哪里接续

本章命名了四个困难性假设，并精确地陈述了每一个，足以将其用作假设。它没有在其中任何一个之上构建任何东西。没有生成密钥，没有形成密文，上面表格中的每个大小都是从规范中引用的，而非推导出来的。

第 4 章从另一端、从已经部署的方案出发。它从零编写 RSA 和 ECDSA，这两个方案的困难性假设正是 Shor 算法所攻破的，作为衡量后量子家族的对照物。第二至第四部分随后按本章引入它们的顺序构建这些家族，并给出真实的数字。

## <a id="exercises"></a>练习

1. **求本章二维格的最短向量。** 取基矩阵 $B = \begin{pmatrix} 2 & 5 \\ 7 & 3 \end{pmatrix}$，其列向量为 $b_1 = (2, 7)$ 和 $b_2 = (5, 3)$，分三个阶段进行。对系数盒的暴力搜索只能证明该盒内的最小值，因此阶段 (b) 和 (c) 才是完成论证的关键。

   **(a) 暴力搜索。** 对每个满足 $(a, b) \neq (0, 0)$ 的 $(a, b) \in \\{-3, -2, -1, 0, 1, 2, 3\\}^2$，计算向量 $v = a(2, 7) + b(5, 3)$ 及其平方欧几里得范数。验证*在所检查的系数盒内*的最小平方范数为 25，由 $v = (-3, 4)$ 和 $v = (3, -4)$ 达到。统计你一共检查了多少对 $(a, b)$。

   **(b) 弥合全局最小值的缺口。** 列出所有满足 $x^2 + y^2 < 25$ 的整数点 $(x, y) \neq (0, 0)$，并解释为什么它们都不在 $L$ 中。提示：$(x, y)$ 在 $L$ 中，当且仅当存在整数 $a, b$ 使 $x = 2a + 5b$ 且 $y = 7a + 3b$。从这两个方程中消去 $a$，迫使同余式 $7x - 2y \equiv 0 \pmod{29}$ 成立，一次余数检验就能排除每个短候选。

   **(c) 检查边界。** 集合 $x^2 + y^2 = 25$ 包含十二个整数点。确认其中只有两个在 $L$ 中，即 $(-3, 4)$ 和 $(3, -4)$，从而得到 $\lambda_1(L) = 5$。
2. **译出一个玩具汉明伴随式。** 取 $[7, 4]$ 汉明码的标准校验矩阵 $H$，其第 $j$ 列是整数 $j$ 的 3 位二进制表示，其中 $j = 1, 2, \dots, 7$。给定伴随式 $s = (1, 0, 1)^\top$，求满足 $H e^\top = s$ 的重量 1 错误向量 $e \in \mathbb{F}_2^7$。提示是 $H$ 的各列是 1 到 7 的二进制表示，因此伴随式直接指出了错误位置。然后用一两句话解释为什么同样的策略对随机 $[7, 4]$ 线性码不奏效。
3. **凭记忆陈述三个格问题。** 不回头看本章的格问题定义，用各一句话写出*精确*最短向量问题、*精确*最近向量问题和*精确*（非间隙、非近似）带误差学习问题。为每个问题写出输入和所需输出。然后，每个问题额外用一句话，写出相应的*判定*变体 $\mathrm{GapSVP}_\gamma$、$\mathrm{GapCVP}_\gamma$ 和判定性 LWE，说明求解者要在什么之间作出判定。只有前两个是间隙问题；判定性 LWE 区分的是分布。对照 Regev 的原始论文核验你对 LWE 的陈述（Regev, 2009）。
4. **用两句话解释 SIDH 之后的教训。** 仅使用本章的同源问题与密码分析小节，解释 (a) Castryck-Decru 攻击（Castryck &amp; Decru, 2023）在 SIDH 密钥交换中利用了什么，以及 (b) 为什么同样的攻击不适用于 SQIsign。要具体说明 Castryck-Decru 消耗的是哪个协议产物（辅助挠点像），以及 SQIsign 用哪个假设（超奇异自同态环问题）替代了 SIDH 式的光滑次数路径寻找问题。

这些练习的详解与编辑说明见 [附录 D 第 3 章](../appendix-d-solutions/ch03)。另有一条重建而非阅读的赛道：包 `exercises/ch03-hard-problems` 将本章讲授的每个函数都替换成了桩。运行 `PQC_IMPL=exercises pytest tests/ch03`，将你的版本与证明参考实现正确的测试套件进行评分。

## <a id="references"></a>参考文献

- <a id="bib-ajtai1996"></a>Ajtai, M. (1996). Generating hard instances of lattice problems (extended abstract). *Proceedings of the 28th Annual ACM Symposium on Theory of Computing (STOC)*, 99–108. [https://doi.org/10.1145/237814.237838](https://doi.org/10.1145/237814.237838)
- <a id="bib-classicmceliecenist"></a>Albrecht, M. R., Bernstein, D. J., Chou, T., Cid, C., Gilcher, J., Lange, T., Maram, V., von Maurich, I., Misoczki, R., Niederhagen, R., Paterson, K. G., Persichetti, E., Peters, C., Schwabe, P., Sendrier, N., Szefer, J., Tjhai, C. J., Tomlinson, M., &amp; Wang, W. (2022). *Classic McEliece: conservative code-based cryptography*. NIST Post-Quantum Cryptography Round 4 submission. [https://classic.mceliece.org/nist.html](https://classic.mceliece.org/nist.html)
- <a id="bib-berlekampmceliecevantilborg1978"></a>Berlekamp, E. R., McEliece, R. J., &amp; van Tilborg, H. C. A. (1978). On the inherent intractability of certain coding problems. *IEEE Transactions on Information Theory*, *24*(3), 384–386. [https://doi.org/10.1109/TIT.1978.1055873](https://doi.org/10.1109/TIT.1978.1055873)
- <a id="bib-biassejaosankar2014"></a>Biasse, J.-F., Jao, D., &amp; Sankar, A. (2014). A quantum algorithm for computing isogenies between supersingular elliptic curves. *Progress in Cryptology – INDOCRYPT 2014*, *8885*, 428–442. [https://doi.org/10.1007/978-3-319-13039-2\_25](https://doi.org/10.1007/978-3-319-13039-2_25)
- <a id="bib-bonehshoup2023"></a>Boneh, D., &amp; Shoup, V. (2023). *A Graduate Course in Applied Cryptography* (v0.6). Free online textbook. [https://toc.cryptobook.us/](https://toc.cryptobook.us/)
- <a id="bib-brassardhoyertapp1998"></a>Brassard, G., Høyer, P., &amp; Tapp, A. (1998). Quantum Cryptanalysis of Hash and Claw-Free Functions. *LATIN ’98: Theoretical Informatics*, *1380*, 163–169. [https://doi.org/10.1007/bfb0054319](https://doi.org/10.1007/bfb0054319)
- <a id="bib-castryckdecru2023"></a>Castryck, W., &amp; Decru, T. (2023). An efficient key recovery attack on SIDH. *Advances in Cryptology – EUROCRYPT 2023, Part V*, *14008*, 423–447. [https://doi.org/10.1007/978-3-031-30589-4\_15](https://doi.org/10.1007/978-3-031-30589-4_15)
- <a id="bib-csidh2018"></a>Castryck, W., Lange, T., Martindale, C., Panny, L., &amp; Renes, J. (2018). CSIDH: An efficient post-quantum commutative group action. *Advances in Cryptology – ASIACRYPT 2018, Part III*, *11274*, 395–427. [https://doi.org/10.1007/978-3-030-03332-3\_15](https://doi.org/10.1007/978-3-030-03332-3_15)
- <a id="bib-chaillouxnayaplasenciaschrottenloher2017"></a>Chailloux, A., Naya-Plasencia, M., &amp; Schrottenloher, A. (2017). An Efficient Quantum Collision Search Algorithm and Implications on Symmetric Cryptography. *Advances in Cryptology — ASIACRYPT 2017*, 211–240. [https://doi.org/10.1007/978-3-319-70697-9\_8](https://doi.org/10.1007/978-3-319-70697-9_8)
- <a id="bib-couveignes1997"></a>Couveignes, J.-M. (1997). *Hard homogeneous spaces*. Cryptology ePrint Archive, Paper 2006/291. [https://eprint.iacr.org/2006/291](https://eprint.iacr.org/2006/291)
- <a id="bib-sqisignspec"></a>De Feo, L., Kohel, D., Leroux, A., Petit, C., &amp; Wesolowski, B. (2020). SQIsign: Compact Post-Quantum Signatures from Quaternions and Isogenies. *Advances in Cryptology – ASIACRYPT 2020, Part I*, *12491*, 64–93. [https://doi.org/10.1007/978-3-030-64837-4\_3](https://doi.org/10.1007/978-3-030-64837-4_3)
- <a id="bib-delfsgalbraith2016"></a>Delfs, C., &amp; Galbraith, S. D. (2016). Computing isogenies between supersingular elliptic curves over 𝔽<sub>p</sub>. *Designs, Codes and Cryptography*, *78*(2), 425–440. [https://doi.org/10.1007/s10623-014-0010-1](https://doi.org/10.1007/s10623-014-0010-1)
- <a id="bib-hqcspec2026"></a>Gaborit, P., Aguilar-Melchor, C., Aragon, N., Bettaieb, S., Bidoux, L., Blazy, O., Deneuville, J.-C., Persichetti, E., Zémor, G., Bos, J., Dion, A., Lacan, J., Robert, J.-M., Véron, P., Barreto, P. S. L. M., Ghosh, S., Gueron, S., Güneysu, T., Misoczki, R., … Vasseur, V. (2026). *HQC: Hamming Quasi-Cyclic*. [https://pqc-hqc.org/doc/hqc\_specifications\_2026\_10\_12.pdf](https://pqc-hqc.org/doc/hqc_specifications_2026_10_12.pdf)
- <a id="bib-micciancioregev2007"></a>Micciancio, D., &amp; Regev, O. (2007). Worst-Case to Average-Case Reductions Based on Gaussian Measures. *SIAM Journal on Computing*, *37*(1), 267–302. [https://doi.org/10.1137/S0097539705447360](https://doi.org/10.1137/S0097539705447360)
- <a id="bib-nist_pqc_criteria"></a>National Institute of Standards and Technology. (2016). *Submission Requirements and Evaluation Criteria for the Post-Quantum Cryptography Standardization Process*. Call for Proposals, Section 4.A.5 (Security Strength Categories). [https://csrc.nist.gov/CSRC/media/Projects/Post-Quantum-Cryptography/documents/call-for-proposals-final-dec-2016.pdf](https://csrc.nist.gov/CSRC/media/Projects/Post-Quantum-Cryptography/documents/call-for-proposals-final-dec-2016.pdf)
- <a id="bib-nist_fips203"></a>National Institute of Standards and Technology. (2024a). *FIPS 203: Module-Lattice-Based Key-Encapsulation Mechanism Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.203](https://doi.org/10.6028/NIST.FIPS.203)
- <a id="bib-nist_fips204"></a>National Institute of Standards and Technology. (2024b). *FIPS 204: Module-Lattice-Based Digital Signature Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.204](https://doi.org/10.6028/NIST.FIPS.204)
- <a id="bib-nist_fips205"></a>National Institute of Standards and Technology. (2024c). *FIPS 205: Stateless Hash-Based Digital Signature Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.205](https://doi.org/10.6028/NIST.FIPS.205)
- <a id="bib-nist_ir_8545"></a>National Institute of Standards and Technology. (2025a). *Status Report on the Fourth Round of the NIST Post-Quantum Cryptography Standardization Process* (Internal Report NIST IR 8545). National Institute of Standards and Technology. [https://doi.org/10.6028/NIST.IR.8545](https://doi.org/10.6028/NIST.IR.8545)
- <a id="bib-nist_hqc_selection_2025"></a>National Institute of Standards and Technology. (2025b). *NIST Selects HQC as Fifth Algorithm for Post-Quantum Encryption*. NIST news release. [https://www.nist.gov/news-events/news/2025/03/nist-selects-hqc-fifth-algorithm-post-quantum-encryption](https://www.nist.gov/news-events/news/2025/03/nist-selects-hqc-fifth-algorithm-post-quantum-encryption)
- <a id="bib-nist_ir_8610"></a>National Institute of Standards and Technology. (2026). *Status Report on the Second Round of the Additional Digital Signature Schemes for the NIST Post-Quantum Cryptography Standardization Process* (Internal Report NIST IR 8610). National Institute of Standards and Technology. [https://doi.org/10.6028/NIST.IR.8610](https://doi.org/10.6028/NIST.IR.8610)
- <a id="bib-nist_fips206_status_2025"></a>Perlner, R. (2025). *FIPS 206 Status Update: Fast-Fourier Lattice-Based Digital Signature Standard (FN-DSA, Falcon)*. NIST Computer Security Resource Center status presentation. [https://csrc.nist.gov/presentations/2025/fips-206-fn-dsa-falcon](https://csrc.nist.gov/presentations/2025/fips-206-fn-dsa-falcon)
- <a id="bib-regev2009"></a>Regev, O. (2009). On lattices, learning with errors, random linear codes, and cryptography. *Journal of the ACM*, *56*(6), 34:1-34:40. [https://doi.org/10.1145/1568318.1568324](https://doi.org/10.1145/1568318.1568324)
- <a id="bib-sqisignr3"></a>The SQIsign Team. (2026). *SQIsign: Algorithm Specifications and Supporting Documentation (Version 3.0)*. NIST Post-Quantum Cryptography Additional Signatures, Round 3 submission. [https://sqisign.org/spec/sqisign-20260901.pdf](https://sqisign.org/spec/sqisign-20260901.pdf)
- <a id="bib-wesolowski2026"></a>Wesolowski, B. (2026). *The supersingular isogeny problem in time and memory p<sup>1/3+o(1)</sup>*. Cryptology ePrint Archive, Paper 2026/1486. [https://eprint.iacr.org/2026/1486](https://eprint.iacr.org/2026/1486)

---

**← 上一页：** [第 2 章：数学预备知识](ch02-mathematical-preliminaries) ｜ **下一页：** [第 4 章：从经典到后量子](ch04-from-classical-to-post-quantum) →

[返回部分索引](index) ｜ [返回总目录](../index)

*最后更新：Oct 21, 2026*
