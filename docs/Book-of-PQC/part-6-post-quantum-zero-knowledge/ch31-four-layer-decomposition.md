---
title: Chapter-31-The-Four-Layer-Decomposition
parent: Part-6-Post-Quantum-Zero-Knowledge
---

# <a id="_top"></a>第 31 章：四层分解

[首页](../index) › [第六部分：后量子零知识](index) › 第 31 章：四层分解

## 本页目录

- [Schnorr 识别：一个协议上的三条性质](#schnorr-identification-three-properties-on-one-protocol)
- [四个层](#the-four-layers)
- [用一个玩具运行示例看四层](#the-four-layers-in-a-toy-running-example)
- [密码分析：逐层量子安全性](#cryptanalysis-per-layer-quantum-safety)
- [承诺方案与非交互性选择之间的权衡](#tradeoffs-across-commitment-and-non-interactivity-choices)
- [量子冲击下的 Zcash Sapling](#zcash-sapling-at-quantum-landfall)
- [第 31 章在哪里结束，第 32 章从哪里接续](#where-chapter-31-ends-and-chapter-32-picks-up)
- [练习](#exercises)
- [参考文献](#references)

零知识证明能让验证者相信某个陈述为真，而不向它透露其他任何信息。第六部分要问的是：量子对手会对产生这类证明的已部署系统做些什么。为回答这个问题，本章把每个系统拆成四个层。定义零知识证明的三条性质，最容易先在本书用到的最小编程上看到，即 Schnorr 识别（Schnorr, 1991）；第 33 章会再次构造它，并把它变成非交互式。

## <a id="schnorr-identification-three-properties-on-one-protocol"></a>Schnorr 识别：一个协议上的三条性质

证明者知道 `Z_n` 中的一个秘密 `x`，并已公开公钥 `h = g^x mod p`，其中 `g` 生成模素数 `p` 的非零整数中一个阶为素数 `n` 的子群。该协议有三步。证明者在 `Z_n` 中均匀选取一个随机数 `r`，发送承诺 `a = g^r mod p`。验证者回复一个挑战 `e`，同样在 `Z_n` 中均匀选取。证明者回答 `z = (r + e * x) mod n`，验证者若满足 `g^z = a * h^e mod p` 则接受。下面的代码块在第 32、33 章也会使用的玩具群上运行它，`p = 2027`、`n = 1013`、`g = 4`，然后检查三条性质。

```python
# Block 1: pedagogical slice of Schnorr identification on a toy group
# (stdlib only): an honest run, an extraction, and a simulation.
P, N, G = 2027, 1013, 4  # G generates the subgroup of prime order N mod P




def verify(h, a, e, z):
    return pow(G, z, P) == a * pow(h, e, P) % P




def extract(e1, z1, e2, z2):
    # Two accepted answers to one commitment, for challenges e1 != e2.
    return (z1 - z2) * pow(e1 - e2, -1, N) % N




def simulate(h, e, z):
    # The commitment that makes (a, e, z) accepted, computed without x.
    return pow(G, z, P) * pow(h, -e, P) % P




x = 123                # the prover's secret
h = pow(G, x, P)       # its public key
r, e = 789, 456        # nonce and challenge, uniform in Z_N in a real run
a = pow(G, r, P)       # the prover's commitment
z = (r + e * x) % N    # its response
print(verify(h, a, e, z))
# ==> True


e2 = 31                # a second challenge to the same commitment
print(extract(e, z, e2, (r + e2 * x) % N))
# ==> 123


print(verify(h, simulate(h, e, 500), e, 500))
# ==> True


real = {(pow(G, r, P), e, (r + e * x) % N) for r in range(N)}
simulated = {(simulate(h, e, z), e, z) for z in range(N)}
print(real == simulated, len(real))
# ==> True 1013
```

本章打印的每个 Python 代码块，同时也是配套仓库中 `chapter-code/ch31/` 下的一个独立文件，每个代码块一个文件。[附录 C](../appendices/appendix-c-environment-setup) 介绍了仓库克隆及其运行环境。

完备性是第一条性质：诚实的证明者总能说服诚实的验证者。`g` 的指数按模 `n` 运算，所以 `g^z = g^(r + e * x) = g^r * (g^x)^e = a * h^e mod p`，代码块的第一次检查即为一次诚实运行。

可靠性是第二条性质，也是第六部分所分析的那条：证明者不应能让验证者相信一个假陈述。对于子群中的密钥，Schnorr 的陈述——`h` 是 `g` 的幂——永远为真。真正起作用的是知识可靠性，它更强：能说服验证者的证明者必须知道该秘密。Schnorr 协议以一种强形式具备它，称为特殊可靠性：对同一承诺的两个被接受的回答会泄露秘密。若 `(a, e1, z1)` 与 `(a, e2, z2)` 均被接受且 `e1 != e2`，用一个验证方程除以另一个得到 `g^(z1 - z2) = h^(e1 - e2) mod p`，故 `x = (z1 - z2) * (e1 - e2)^(-1) mod n`，即代码块的第二次检查。

因此，一个无法计算 `x` 的证明者，对每个承诺至多能对其中一个挑战预先备好回答，而验证者均匀选取的挑战命中它的概率为 `1/n`，此处是 1013 分之 1。这个 `1/n` 是协议的知识误差，其背后的提取不依赖任何假设。阻止冒充者计算 `x` 的是离散对数问题的困难性，而 Shor 算法在量子多项式时间内求解它（Shor, 1994）。第 33 章描述了把成功的冒充者转化为 `h` 的离散对数的倒带论证，以及为何该论证无法沿用到量子随机预言机模型。

零知识是第三条：转录 `(a, e, z)` 不应告诉验证者任何它自己无法产生的东西。一个从不接触 `x` 的模拟器先均匀选取 `e` 与 `z`（都在 `Z_n` 中），再对承诺求解验证方程：`a = g^z * h^(-e) mod p`。它的转录按构造即被接受，即代码块的第三次检查，且分布与真实转录完全相同。对固定的 `e`，从 `r` 到 `z = (r + e * x) mod n` 的映射是 `Z_n` 上的双射，因此均匀的随机数给出均匀的回答；真实承诺同样满足 `a = g^r = g^z * h^(-e) mod p`。代码块的最后一次检查对一个挑战说明了这一点：遍历所有随机数、所有回答，真实与模拟的转录构成相同的 1013 个元素的集合。

这就是零知识的含义：一个不掌握见证（此处为秘密 `x`）的模拟器能复现验证者的视图，其转录分布与真实的一致，而不只是被接受（Goldwasser et al., 1985）。Schnorr 协议以受限形式具备该性质，即完美特殊诚实验证者零知识。完美，是因为两个分布完全相同；特殊，是因为模拟器对交给它的任意挑战都有效；诚实验证者，是因为它假设验证者按协议所述，独立于 `a` 地均匀抽取 `e`。它不覆盖从 `a` 计算 `e` 的验证者，因为模拟器在 `a` 存在之前就固定了 `e`。它也不覆盖第 33 章从本协议编译出的非交互式证明——那里 `e` 是公钥与 `a` 的哈希，因为必须使用同一固定哈希函数的模拟器无法先选取 `e`。

模拟器不是作弊的证明者，因为它在承诺之前选取挑战，而协议恰恰禁止这样做：证明者在看到 `e` 之前发送 `a`，`1/n` 正来源于此。在非交互式证明中，没有验证者在承诺之后发送挑战，因此模拟器需要某种证明者不具备的其他能力，否则模拟器自己就成了作弊的证明者。结束本章的那个案例，取决于对手如何利用这种能力。

## <a id="the-four-layers"></a>四个层

一个已部署的 zk-SNARK（零知识简洁非交互式知识论证）并不是单一的密码学对象。它是一个具有不同代数层的栈，每一层都可以按其自身的方式被攻击。说一个系统使用椭圆曲线，或者说它使用 STARK（可扩展透明知识论证），都不足以判定量子对手会使其崩溃、使其退化，还是对它毫无影响。第六部分用四层分解来区分这些情况。本章介绍该分解，并以综述深度陈述逐层的量子安全性姿态。更深入的分析留待后续：第 32 章讲承诺方案，第 33 章讲量子随机预言机模型中的 Fiat-Shamir，第 34 章从零讲 STARK，第 35 章讲 Zcash、ZKsync 与 Starknet 案例研究。

第六部分意义上的零知识证明系统，对多项式时间运行的验证者具有三条性质。Goldwasser-Micali-Rackoff 知识复杂性框架确立了它们的正式定义（Goldwasser et al., 1985）：完备性、可靠性、零知识。Schnorr 协议展示了第二条性质的更强形式——知识可靠性，以及第三条性质的更弱形式——诚实验证者零知识。部署又增加了第四项要求：证明要足够短、足够实用，即 SNARK 中的 S。

只有零知识是针对多项式时间对手（作弊验证者）量化的。可靠性对任意证明者都成立，对其计算量不设界，正如 Schnorr 的知识可靠性那样；完备性则是关于诚实双方的一个承诺。第六部分中每个已部署系统都削弱了这一点：它是论证而非证明，只对无法攻破其计算假设的证明者可靠——这正是 SNARK 与 STARK 中 A 的含义，也是量子可靠性被攻破之所以可能的原因。

许多现代已部署系统通过交互式预言机证明（IOP）结构实现可靠性放大，再经 Fiat-Shamir 变换编译为非交互式（Ben-Sasson et al., 2019; Fiat &amp; Shamir, 1987）。Groth16 这类基于配对的非交互式零知识证明（NIZK）是第六部分所覆盖的主要例外（Groth, 2016）。四层分解是一种把一个已部署系统拆解为若干可独立分析部分的方法。

四层汇总于表 31.1。

表 31.1. 四个层。

| 层 | 名称 | 作用 |
| --- | --- | --- |
| L1 | 算术化 / 编码 | 将计算表达为有限域上的代数约束或多项式。 |
| L2 | 承诺 + 一致性 | 将证明者绑定到见证数据，并暴露一种验证者可对少量查询运行的一致性检查机制。 |
| L3 | 协议逻辑 | 将陈述归约为一系列预言机访问检查的 IOP 或论证结构。 |
| L4 | 非交互性 + 提取 | Fiat-Shamir 变换、预言机模型（ROM 或 QROM），以及可提取性假设。 |

这一分解是 Encryptorium 的分析框架，而非标准文献分类法。文献中常见两种混淆。STARK 分析倾向于合并 L2 与 L3，因为 FRI 同时扮演两种角色：对求值表的默克尔树承诺即 L2 多项式承诺，而接近性检验的各轮即对其提问的 L3 IOP。Groth16 分析倾向于合并 L3 与 L4，因为 Groth16 没有 Fiat-Shamir 或 QROM 暴露面。它的非交互性与可提取性来自结构化参考串（SRS）以及三元素证明的代数形状，因此 L4 的转录哈希层并不存在：Groth16 的 L4 就是 SRS 本身，其后量子攻破就是攻破 L2 的同一个 Shor 计算。该分解通过要求每一层说明它绑定什么、归约什么、依赖什么假设，来澄清这些情形。第 32 至 35 章深入分析每一层；本章综述每一层并指向后文。

## <a id="the-four-layers-in-a-toy-running-example"></a>用一个玩具运行示例看四层

取陈述“我知道使 `sha256(x) = y` 成立的 `x`”，其中 `y` 是一个公开的 32 字节目标。在 L1，计算是对 `x` 应用 SHA-256 压缩函数，然后与 `y` 比较是否相等。要用 Groth16 这类基于 R1CS 的 SNARK 证明它，需把计算表达为约 255 位域 `F_p`（BLS12-381 的标量域）上的秩 1 约束。每条约束形如 `(A·z) * (B·z) = C·z`，其中 `A, B, C` 是系数行，`z` 是保存每个中间比特的见证向量。在典型的 libsnark / bellman 基准中，一个完整的 SHA-256 会展开为数万条这样的约束。这里的教学要点只在于格式。本章并不尝试完整编码 SHA-256。

下面的代码块在一个小系统上展示 R1CS 格式。陈述是“我知道 `F_p` 中的 `a, b`，使得 `a * b = 35` 且 `a + b = 12`”。见证 `z = (1, a, b, 35, 12)` 满足两条约束。

```python
# Block 2: pedagogical slice of the R1CS format used at L1 (stdlib only).
# A pairing-based SNARK like Groth16 uses a ~256-bit prime field. Some
# systems in this Part do not: Boojum runs over Goldilocks and Stwo over
# Mersenne-31 (Ch 35), and Binius commits over binary-field towers (Ch 32).
P = 97  # toy prime, small enough to check by hand


# Columns of z: (one, a, b, a*b, a+b)
#   Constraint 1: (a) * (b) = (a*b)
#   Constraint 2: (a + b) * (1) = (a+b)
A = [[0, 1, 0, 0, 0], [0, 1, 1, 0, 0]]
B = [[0, 0, 1, 0, 0], [1, 0, 0, 0, 0]]
C = [[0, 0, 0, 1, 0], [0, 0, 0, 0, 1]]




def dot(row, z):
    return sum(r * v for r, v in zip(row, z)) % P




def check_r1cs(A, B, C, z):
    for i, (a_row, b_row, c_row) in enumerate(zip(A, B, C)):
        lhs = (dot(a_row, z) * dot(b_row, z)) % P
        rhs = dot(c_row, z)
        if lhs != rhs:
            raise ValueError(f"constraint {i} failed: {lhs} != {rhs}")
    return True




z = (1, 5, 7, 35, 12)  # witness for a=5, b=7
print(check_r1cs(A, B, C, z))
# ==> True
```

L1 本身是量子安全的。它是关于有限域算术的陈述。这一层不引入任何密码学假设。模素数的算术是陈述的载体，而不是对手能够攻击的困难性假设。

在 L2，证明者承诺见证 `z` 或编码 `z` 的多项式。承诺本身很短：KZG 是单个群元素，默克尔是单个哈希摘要。打开证明随结构而伸缩：KZG 为常数大小，默克尔为叶子数的对数，FRI 为多对数——FRI 在默克尔承诺的求值表外包装一个接近性检验证明。绑定性是承载可靠性的性质：承诺了 `z` 的证明者必须无法在之后把承诺打开成另一个值。

对 KZG，绑定性归约到配对友好群中的 $t$-强 Diffie-Hellman 假设（及相关配对群假设）（Kate et al., 2010）。对基于抗碰撞哈希的默克尔承诺，绑定性来自抗碰撞性。同一叶子索引处的两个不同打开会经过相同的父位置序列。这些位置上兄弟值的任何分歧都会强制一次哈希碰撞。FRI 用一个接近性检验协议替代多项式承诺接口，该协议确保所承诺的求值表接近某个低次多项式（Ben-Sasson et al., 2018, 2020）。下面的代码块展示一个教学用的默克尔承诺和单叶打开。

```python
# Block 3: pedagogical slice of a Merkle commitment at L2 (stdlib only).
# Production trees domain-separate leaves and internal nodes,
# e.g. H(b"\x00" + leaf) vs H(b"\x01" + left + right); omitted here.
import hashlib




def H(data: bytes) -> bytes:
    return hashlib.sha256(data).digest()




def commit(leaves):
    if len(leaves) == 0 or (len(leaves) & (len(leaves) - 1)) != 0:
        raise ValueError("leaves must be a nonempty power of two")
    nodes = [H(leaf) for leaf in leaves]
    while len(nodes) > 1:
        nodes = [H(nodes[i] + nodes[i + 1]) for i in range(0, len(nodes), 2)]
    return nodes[0]




def open_path(leaves, index):
    path = []
    nodes = [H(leaf) for leaf in leaves]
    while len(nodes) > 1:
        path.append(nodes[index ^ 1])
        nodes = [H(nodes[i] + nodes[i + 1]) for i in range(0, len(nodes), 2)]
        index //= 2
    return path




def verify_path(leaf, index, path, root):
    # The index is public input, so the verifier derives the left/right
    # position at each level from it rather than trusting the prover.
    acc = H(leaf)
    for sibling in path:
        acc = H(sibling + acc) if index & 1 else H(acc + sibling)
        index //= 2
    return acc == root




leaves = [b"x0", b"x1", b"x2", b"x3"]
root = commit(leaves)
path = open_path(leaves, 2)
print(verify_path(b"x2", 2, path, root))
# ==> True
```

L2 是后量子分析中承重的层。下面的密码分析小节陈述每种常见选择的量子安全性姿态。

在 L3，证明者与验证者运行一个协议，把陈述“我知道满足该 R1CS 的见证”归约为对 L2 承诺的一系列预言机访问检查。对另外两种算术化同样如此，即代数中间表示（AIR）与 PLONKish 门。对 STARK，L3 是低次检验加上在算术化轨迹与所声明的多项式求值之间的一致性检查（Ben-Sasson et al., 2018）。对 Groth16，L3 是三元素证明的代数结构，验证者用它对结构化参考串做配对（Groth, 2016）。

在 STARK 和 PLONKish 系统这类 IOP 风格或多项式协议风格系统中，一旦 L2 多项式承诺接口固定，L3 的很大部分是信息论的。L3 的可靠性由 L2 的绑定性加上一个预言机查询论证复合而成，并不依赖单独的计算假设（Ben-Sasson et al., 2019）。在 Groth16 这类配对 SNARK 中，代数协议逻辑与基于 SRS 的承诺耦合更紧，因此 L3/L2 的边界是分析性的而非字面模块化的。无论哪种情形，L3 的后量子姿态都继承自 L2。文献中 L3 很少获得自己的后量子分析。

在 L4，按照 Fiat-Shamir，用对转录的哈希摘要替换验证者的随机挑战，使协议变为非交互式（Fiat &amp; Shamir, 1987）。经典安全性证明在随机预言机模型中工作；量子环境要求量子随机预言机模型，其中对手可以叠加态查询哈希预言机。Don-Fehr-Majenz-Schaffner 2019 确立了 Fiat-Shamir 对任意三轮 Sigma 协议在 QROM 中同时保持可靠性和知识证明（Don et al., 2019）。第 33 章陈述该定理、具体方案必须满足的附带条件，以及证明这些条件合理性的依据。measure-and-reprogram 归约在 QROM 中损失约 `q_H^2`，相比 ROM 证明中的 `q_H` 因子，且最终提取器在其之上还继承了底层 Sigma 协议自身的量子提取损失（Don et al., 2019）。

多轮 IOP、递归证明组合以及 FRI 风格的接近性论证需要各自的 QROM 分析。第 33 章处理多轮与 FRI 情形，并把递归作为部署级核算中的一项，第 34 章第 5.6 节把本部分所读生产流水线的这一项记录为未发表。

并非每个已部署系统都在 L4 使用 Fiat-Shamir。Groth16 是一个例外：它的非交互性与可提取性来自结构化参考串和三元素 NIZK 的代数形状，而非来自转录哈希编译（Groth, 2016）。在本分解中，Groth16 的 L4 是其通用参考串（CRS），一种结构化的 CRS，而不是 Fiat-Shamir 变换。它的后量子攻破与 L2 的 Shor 攻破相同：SRS 陷门是公开串中的一组离散对数，Shor 能恢复它。确实在 L4 使用 Fiat-Shamir 的系统包括 PLONK、STARK、Bulletproofs 和 Halo 2（Ben-Sasson et al., 2018; Gabizon et al., 2019）。
## <a id="cryptanalysis-per-layer-quantum-safety"></a>密码分析：逐层量子安全性

逐层威胁模型在此以综述深度陈述。第 32 至 34 章推导细节。

L1 不承载任何密码学假设。`F_p` 或 `F_{2^k}` 上的算术化对任意多项式时间对手（无论量子与否）都是封闭的。L1 唯一与量子相关的问题是域的选择是否会促成针对承诺层的小域攻击，而这问题属于 L2。

L2 划分为三种情形。

第一种情形是基于配对与基于离散对数的承诺。例子包括 PLONK 的 KZG、Groth16 的 SRS 中编码的基于配对的承诺、Halo 2 与 Bulletproofs 的内积论证（IPA），以及 Nova 等折叠方案中基于 Pedersen 的承诺。Groth16 不使用 KZG：它的承诺由电路特定的 SRS 固定，并由单个配对方程检查，没有可替换的多项式承诺模块。KZG、IPA 和 Pedersen 的绑定性归约到素数阶群中离散对数问题的变体，而 Groth16 的知识可靠性在通用双线性群模型下证明，其陷门可被离散对数求解器恢复。Shor 在量子多项式时间内解离散对数，因此它们的绑定性全部崩溃（Shor, 1994）。当 L2 接口无法与验证者分离（Groth16）时，这一攻破是结构性的；当 L2 接口是暴露的、可替换的多项式承诺模块（PLONK）时，它则是可模块化替换的（Gabizon et al., 2019; Groth, 2016）。

第二种情形是基于哈希的承诺。例子包括用于 STARK 的默克尔，以及用于 Plonky2、Plonky3 和 Circle STARK 的 FRI。Binius 以另一条路径属于同一情形：本书所引用的论文使用对里德-所罗门编码矩阵的 Brakedown 风格默克尔承诺，而非 FRI（Diamond &amp; Posen, 2025）。绑定性归约到底层哈希函数的抗碰撞性。在 Brassard-Høyer-Tapp 量子碰撞搜索下，假设量子随机访问经典内存（QRACM），查询模型界对 $n$ 位哈希约为 $2^{n/3}$（Brassard et al., 1998）；没有 QRACM 时，小量子内存变体给出约 $2^{2n/5}$ 的时间，使用约 $2^{n/5}$ 的经典内存（Chailloux et al., 2017）。在 BHT 查询模型界下，256 位哈希提供约 85 位的后量子抗碰撞性。因此，一个在同一查询模型下以 128 位碰撞裕度为目标部署的 STARK，会转向 384 位或更大的哈希输出，第 32 章推导了这一点。ethSTARK 文档的经典规则——摘要至少为安全级别的两倍——在 128 位时要求 256 位（Ben-Sasson, 2021, sec. 5.10）。查询模型界是最坏情况的理论目标，而不是字面的部署成本数字。

![三种代表性已部署系统上的四层栈。](../figures/ch31-fig1.svg)

*图 31.1。先审计红色单元：如果 L2 机制无法与验证者分离（Groth16），具备 Shor 能力的对手会迫使整体替换验证者，而不是替换承诺。对 PLONK，红色单元是可隔离的，指向多项式承诺迁移。对 STARK，琥珀色单元把迁移问题设定为哈希输出尺寸，而不是代数替换。此处只有 L2 单元带有姿态颜色，其余每个单元均为中性。图 31.2 为每一层着色，并定义了红色与琥珀色。*

第三种情形是基于格的承诺，在第 32 章覆盖，不属本章范围。

FRI 在 L2 增加第二个组成部分：接近性间隙。接近性检验是信息论的，即其分析不依赖任何计算假设（Ben-Sasson et al., 2020）。量子对手通过两条路径进入 FRI 论证。第一条是默克尔绑定性：证明者能否对所承诺的求值含糊其辞？第二条是交互协议的 QROM 编译：Fiat-Shamir 变换是否仍然成立？

Block、Garreta、Katz、Thaler、Tiwari 和 Zajac 证明了 FRI、批量 FRI 以及一类低次接近性协议中类似 Plonk 的成员的 Fiat-Shamir 安全性，以 Plonky2 为完整演算案例，并为 ethSTARK 和 RISC Zero 勾勒了论证（Block et al., 2023）。Block 和 Tiwari 随后将该分析带入具体参数区间。他们考察已部署和接近部署的 FRI 参数设置，并报告在所调查的参数集中，除一组外，可证明的非交互式 FRI 安全性比猜测的安全性落后 21 至 63 位（Block &amp; Tiwari, 2024）。若改在 ethSTARK 猜想下，同样的参数与目标的差距在一位以内（Block &amp; Tiwari, 2024）。该猜想假设安全性可达容量上限，第 34 章把这一区间记录为自 2025 年末以来仍在变动。

> **注记——在部署参数下仍然开放的问题**
>
> 这些数字中没有一个是在部署参数下的后量子数字。能为本部分所读生产流水线给出这样一个数字的 QROM 核算尚属开放，第 34 章第 5.6 节记录了该检索、其范围及其日期。

在第六部分覆盖的 IOP 风格系统中，一旦 L2 绑定接口固定，L3 在很大程度上是信息论的。它的后量子姿态就是它所基于的 L2 的姿态。L2 使用 KZG 的 PLONK 论证在 L3 继承 KZG 的 Shor 攻破；L2 使用格承诺的同一 PLONK 论证在 L3 继承格承诺的假设。在 Groth16 中，L2/L3 边界是分析性的而非模块化的，因此后量子攻破仍然最好归到配对与 SRS 层，而不是算术化或 Fiat-Shamir。L3 并不是后量子分析所在之处。

L4 分为两种情形。Groth16 在 L4 没有 Fiat-Shamir/QROM 暴露面。它的 L4 是 CRS，L2 与 L4 都倒在配对曲线（Zcash Sapling 为 BLS12-381，即结束本章的案例）上的同一次 Shor 计算之下，这就是为何第 35 章把两个单元都涂成红色。应用 Fiat-Shamir 的系统需要 QROM 证明，而该证明取决于协议形状。三轮 Sigma 协议有 Don-Fehr-Majenz-Schaffner 结果：在 QROM 中，可靠性与知识证明两者都经受住该变换，代价是 measure-and-reprogram 归约中 $O(q_H^2)$ 的损失（Don et al., 2019）。知识陈述要求该 Sigma 协议本身已是量子知识证明。量子计算唯一回答加上 $t$-可靠性，是 DFMS19 给出的确立该点的路径，每个方案都必须从自身代数出发论证它。

证明者可以分支的多轮有状态 IOP 需要更多。对于用默克尔承诺和 Fiat-Shamir 编译的那些（BCS 变换），量子步骤是通用的。Chiesa、Manohar 和 Spooner 表明，在输出为 $\lambda$ 位的随机预言机上，面对 $t$ 次查询的量子攻击者，逐轮可靠性误差 $\varepsilon$ 变为 $O(t^2 \varepsilon + t^3 / 2^\lambda)$（Chiesa et al., 2019 中的定理 3）。因此每个此类系统都欠一个经典逐轮可靠性证明，而不是它自己的 QROM 归约。经典 ROM 中非交互式论证的安全性一般并不蕴含 QROM 中的安全性（Chiesa &amp; Orrù, 2025），这就是逐轮性质之所以重要的原因。第 33 章覆盖哪些变换能存活、哪些需要重构。

![逐层量子安全性分类。](../figures/ch31-fig2.svg)

*图 31.2。读一列即可回答一个运维问题：参数修正、结构性替换，还是待定的具体参数核算。红色单元意味着对其所指的系统类别，该层需要结构性替换。琥珀色单元表示参数提升可恢复裕度（L2 的哈希尺寸、L4 的 grinding），或者该协议形状的端到端具体 QROM 核算可能仍待定。绿色单元在给定攻击下无需动作。灰色的 L3 单元继承其上方 L2 单元的姿态，因此孤立地审计 L3 没有用处。*

## <a id="tradeoffs-across-commitment-and-non-interactivity-choices"></a>承诺方案与非交互性选择之间的权衡

一个双轴分类按 L2 承诺选择和 L4 非交互性变换对已部署系统进行归类。表 31.2 展示常见选择的落点。

表 31.2. 代表性 L2 与 L4 选择之间的双轴权衡。

| L2 选择 | L4 变换 | Shor 下的 L2 | Grover / BHT 下的 L2 | 证明者 | 验证者 | 证明大小 |
| --- | --- | --- | --- | --- | --- | --- |
| 配对 + SRS | CRS，无 Fiat-Shamir（Groth16） | 攻破 | 不适用 | 快 | 极快（配对） | 最小（约 192 B） |
| KZG（配对） | Fiat-Shamir（PLONK） | 攻破 | 不适用 | 快 | 极快（配对） | 小（亚 KB） |
| IPA（离散对数） | Fiat-Shamir（Halo 2、Bulletproofs） | 攻破 | 不适用 | 中等 | `O(N)` 多指数（可批量） | 中等（对数大小） |
| 默克尔 + FRI（基于哈希） | Fiat-Shamir（STARK、Plonky2） | L2 不受影响（基于哈希） | Grover / BHT 退化；在 BHT 最坏情况下 `n >= 384` 可恢复 | 慢 | 中等 | 大（约数百 KB） |
| 格（module-SIS / ring-SIS） | Fiat-Shamir | 后量子假设 | 不适用 | 慢 | 中等 | 大（约 50 KB） |

该表是粗略的。部署参数下的逐系统数字见第 32 章（承诺）和第 35 章（案例研究）。L2 是承重的量子安全轴：Shor 列中的每个条目都反映该行的 L2 承诺选择，而不是 L1，也不是 L3。Groth16 的 L4 中没有 Fiat-Shamir 暴露面，这并不是安全优势；正是这种形状使 L2 攻破成为结构性的，而非可模块化替换的。

## <a id="zcash-sapling-at-quantum-landfall"></a>量子冲击下的 Zcash Sapling

Zcash Sapling 使用配对友好曲线 BLS12-381 上的 Groth16 证明，来证明一笔屏蔽交易有效，而不泄露发送者、接收者或金额（Groth, 2016; Hopwood et al., 2026）。Sapling Spend 电路证明 Pedersen 哈希票据承诺树成员资格、基于 BLAKE2s 的无效化符推导，以及把随机化验证密钥 `rk` 固定为消费授权密钥 `ak` 的正确再随机化的代数关系（Hopwood et al., 2026）。消费授权签名本身不在电路中：`spendAuthSig` 在证明之外针对 `rk` 验证，作为一条单独的交易验证共识规则（Zcash Protocol Specification § 4.4）（Hopwood et al., 2026）。

这些电路内陈述的证明是三个群元素，在 BLS12-381 上约为 192 字节（两个压缩的 $\mathbb{G}_1$ 元素各 48 字节，加一个压缩的 $\mathbb{G}_2$ 元素 96 字节）。验证者检查一个包含四次配对的配对乘积方程。由于 $e(\alpha, \beta)$ 项只依赖验证密钥，实现会预先计算它一次，因此在线检查通常被描述为三次配对（Groth, 2016）。

拥有足够硬件的量子对手可在多项式时间内攻破 BLS12-381 上的离散对数问题（Shor, 1994）。仅此就足以伪造 Groth16 证明：其知识可靠性在通用双线性群模型下证明，而离散对数求解器能恢复设置的陷门标量。Groth16 的模拟器从陷门工作，这正是它获得证明者所不具备的能力之处，因此任何恢复陷门的人都能像伪造者一样运行它（第 35 章）。

Sapling 电路内部的任何组件都救不了这个系统。算术化内部的 BLAKE2s 在 256 位输出下保持了针对 Grover 的足够原像裕度：256 位哈希给出约 $2^{128}$ 的理想量子原像查询（Grover, 1996）。这是一个查询计数，而不是一个 NIST 类别：类别在深度限制下把攻击折算为针对 AES 密钥搜索的门数，AES-128 的理想 Grover 查询规模为 $2^{64}$，第 14 章划定了这条界线（National Institute of Standards and Technology, 2016）。电路内的 Pedersen 哈希基于离散对数：在 Jubjub 曲线上运行 Shor 会攻破其抗碰撞性，这又单独削弱了票据承诺树。验证者处的配对方程是承重的攻破点，在该层伪造的对手无需触及电路。因此迁移不可能只是更换一个哈希函数。验证语义本身必须改变。

该分解使这一结论精确化。攻破位于 L2 与 L4，二者都倒在 BLS12-381 上的同一次 Shor 计算之下，而 L3 继承 L2 的姿态。Groth16 没有可替换的多项式承诺模块，因此迁移替换的是验证者，而不是某一层。

## <a id="where-chapter-31-ends-and-chapter-32-picks-up"></a>第 31 章在哪里结束，第 32 章从哪里接续

本章命名了四个层，并为每个已部署族在每一层分配了一种姿态。它没有推导这些姿态中的任何一个。表 31.2 的每个单元都概括了在别处论证的结果，这就是该表坦言自己粗略、并指向两个使之精确的章节的原因。

第 32 章推导 L2 这一列。三个承诺族在承诺定义、打开协议、绑定归约和量子对手分析上达到共同深度：KZG、默克尔和 FRI。格多项式承诺得到定义、Module-SIS 绑定归约和量子姿态，但近期构造所依赖的求值协议建立在第 32 章排除在外的环结构之上，因此那里用一个系数承诺玩具代替打开协议。一个尾声覆盖内积论证，它无需可信设置，却同样被 Shor 攻破。表 32.2 用具体参数扩展表 31.2。上面打印的二叉默克尔树变成一个可配置元数和可配置哈希输出宽度的树，正是在这里 384 位这个数字不再是不等式，而开始成为一个部署选择。

其余各层分布在本部分其余章节。L4 是第 33 章，上面引用的 Fiat-Shamir 结果在那里被推导而非仅仅点名。L3 从未单独成章，原因正如密码分析小节所述：分解没有为它分配单独的计算困难性假设，因此其姿态继承自 L2。它的信息论贡献仍然被分析，在第 34 章的可靠性预算中，接近性间隙、译码区间和查询误差各占一项。第 34 章把 L1、L2 和 L4 组装成一个端到端 STARK，并把这些阶段复合成单一可靠性预算，第 35 章则从 Zcash、ZKsync 和 Starknet 读取该分解。

第七部分在面向区块链运维者的系统层面接续四层分解。每一层都有一个面向运维者的对应物。L1 算术化位于电路设计治理之后：R1CS、PLONKish 或 AIR 的选择在部署时固定于验证者合约字节码，因此任何更改都需要重新部署或代理升级。L2 承诺是已部署 rollup 权衡的落点：KZG 对 FRI，基于配对的一侧由 Shor 驱动的 L2 替换，FRI 一侧则是 BHT 哈希宽度定尺寸。L4 Fiat-Shamir 承载第 33 章推导的待定 QROM 条件项。运维者的应对是第 41 章覆盖的治理机制。哈希原语是链上哈希：Bitcoin 用 SHA-256，Ethereum 用 Keccak-256，zk-rollup 电路用 Poseidon。第 40 章为生产 L2 rollup 推导逐层运维分解，并命名每一层的运维者决策。

## <a id="exercises"></a>练习

1. Halo 2 把 PLONKish 算术化与内积论证（IPA）承诺以及用于递归的 Fiat-Shamir 累积方案结合起来。按 L2 选择与 L4 变换的双轴分类法对 Halo 2 归类。说明在一次量子安全审查中你会先审计哪一层，以及为什么。
2. 取玩具陈述“我知道使 `sha256(x) = y` 的 `x`”，其中 `y` 是 4 字节 ASCII 字符串 `"open"` 的 SHA-256 摘要。在 L1，当两个 32 位输入已经表示为受布尔约束的线（因此输入的布尔性约束不再重复计数）时，计算一个 32 位 `XOR` 门（用于 SHA-256 压缩函数内部）需要多少条额外的 R1CS 约束？使用标准的逐位编码 $a \oplus b = a + b - 2ab$。你无需编码完整的 SHA-256。
3. 本章把算术化放在 L1，而不是把它嵌套在 L3 内。为这一选择辩护。指出若把算术化视为 IOP 框架的一部分而非独立一层，会随之产生的一个后果。一段话。
4. 对 Groth16、使用 KZG 的 PLONK 以及 Bulletproofs，分别说出 Shor 算法结构性攻破、因而完全不具备后量子裕度的那一层。使用默克尔 + FRI 的 STARK 没有这样的层，因此对它们换一个问题：说出安全性由通用量子碰撞搜索而非困难性假设设定的那一层，并说出在 Brassard-Høyer-Tapp 界下维持 128 位后量子碰撞安全性时部署必须调整的参数。然后说明为何该答案是某一层预算的必要条件，而不是对流水线端到端裕度的排序，并说出这种排序需要而本练习未提供的两个量。

这些练习的完整解答与编辑说明见[附录 D 第 31 章](../appendix-d-solutions/ch31)。另有一条用于重建而非阅读的独立路径：包 `exercises/ch31-zk-layers` 把本章讲授的每个函数都替换为占位实现。运行 `PQC_IMPL=exercises pytest tests/ch31`，用证明参考实现的那套测试来给你的版本评分。

## <a id="references"></a>参考文献

- <a id="bib-bensassonethstark2021"></a>Ben-Sasson, E. (2021). *ethSTARK Documentation*. IACR ePrint 2021/582. [https://eprint.iacr.org/2021/582](https://eprint.iacr.org/2021/582)
- <a id="bib-bensassonbentovhoreshriabzev2018"></a>Ben-Sasson, E., Bentov, I., Horesh, Y., &amp; Riabzev, M. (2018). *Scalable, Transparent, and Post-Quantum Secure Computational Integrity*. IACR ePrint 2018/046. [https://eprint.iacr.org/2018/046](https://eprint.iacr.org/2018/046)
- <a id="bib-bensassonaurora2018"></a>Ben-Sasson, E., Chiesa, A., Riabzev, M., Spooner, N., Virza, M., &amp; Ward, N. P. (2019). Aurora: Transparent Succinct Arguments for R1CS. *Advances in Cryptology — EUROCRYPT 2019*. [https://doi.org/10.1007/978-3-030-17653-2\_4](https://doi.org/10.1007/978-3-030-17653-2_4)
- <a id="bib-bensassongoldbergkoppartysaraf2019"></a>Ben-Sasson, E., Goldberg, L., Kopparty, S., &amp; Saraf, S. (2020). DEEP-FRI: Sampling Outside the Box Improves Soundness. *Proceedings of the 11th Innovations in Theoretical Computer Science Conference (ITCS 2020)*. [https://doi.org/10.4230/LIPIcs.ITCS.2020.5](https://doi.org/10.4230/LIPIcs.ITCS.2020.5)
- <a id="bib-blockgarretakatzthalertiwarizajac2023"></a>Block, A. R., Garreta, A., Katz, J., Thaler, J., Tiwari, P. R., &amp; Zajac, M. (2023). Fiat-Shamir Security of FRI and Related SNARKs. *Advances in Cryptology — ASIACRYPT 2023*, 3–40. [https://doi.org/10.1007/978-981-99-8724-5\_1](https://doi.org/10.1007/978-981-99-8724-5_1)
- <a id="bib-blocktiwari2024"></a>Block, A. R., &amp; Tiwari, P. R. (2024). On the Concrete Security of Non-interactive FRI. *Security and Cryptography for Networks — SCN 2024*. [https://doi.org/10.1007/978-3-031-71070-4\_13](https://doi.org/10.1007/978-3-031-71070-4_13)
- <a id="bib-brassardhoyertapp1998"></a>Brassard, G., Høyer, P., &amp; Tapp, A. (1998). Quantum Cryptanalysis of Hash and Claw-Free Functions. *LATIN ’98: Theoretical Informatics*, *1380*, 163–169. [https://doi.org/10.1007/bfb0054319](https://doi.org/10.1007/bfb0054319)
- <a id="bib-chaillouxnayaplasenciaschrottenloher2017"></a>Chailloux, A., Naya-Plasencia, M., &amp; Schrottenloher, A. (2017). An Efficient Quantum Collision Search Algorithm and Implications on Symmetric Cryptography. *Advances in Cryptology — ASIACRYPT 2017*, 211–240. [https://doi.org/10.1007/978-3-319-70697-9\_8](https://doi.org/10.1007/978-3-319-70697-9_8)
- <a id="bib-chiesamanoharspooner2019"></a>Chiesa, A., Manohar, P., &amp; Spooner, N. (2019). Succinct Arguments in the Quantum Random Oracle Model. *Theory of Cryptography — TCC 2019*, 1–29. [https://doi.org/10.1007/978-3-030-36033-7\_1](https://doi.org/10.1007/978-3-030-36033-7_1)
- <a id="bib-chiesaorru2025"></a>Chiesa, A., &amp; Orrù, M. (2025). A Fiat-Shamir Transformation From Duplex Sponges. *Theory of Cryptography — TCC 2025, Part I*, *16268*, 452–474. [https://doi.org/10.1007/978-3-032-12287-2\_16](https://doi.org/10.1007/978-3-032-12287-2_16)
- <a id="bib-diamondposen2023"></a>Diamond, B. E., &amp; Posen, J. (2025). Succinct Arguments over Towers of Binary Fields. *Advances in Cryptology — EUROCRYPT 2025, Part IV*, *15604*, 93–122. [https://doi.org/10.1007/978-3-031-91134-7\_4](https://doi.org/10.1007/978-3-031-91134-7_4)
- <a id="bib-donfehrmajenzschaffner2019"></a>Don, J., Fehr, S., Majenz, C., &amp; Schaffner, C. (2019). Security of the Fiat-Shamir Transformation in the Quantum Random-Oracle Model. *Advances in Cryptology — CRYPTO 2019*. [https://doi.org/10.1007/978-3-030-26951-7\_13](https://doi.org/10.1007/978-3-030-26951-7_13)
- <a id="bib-fiatshamir1987"></a>Fiat, A., &amp; Shamir, A. (1987). How To Prove Yourself: Practical Solutions to Identification and Signature Problems. In A. M. Odlyzko (Ed.), *Advances in Cryptology — CRYPTO ’86* (pp. 186–194). Springer. [https://doi.org/10.1007/3-540-47721-7\_12](https://doi.org/10.1007/3-540-47721-7_12)
- <a id="bib-gabizonwilliamsonciobotaru2019"></a>Gabizon, A., Williamson, Z. J., &amp; Ciobotaru, O. (2019). *PLONK: Permutations over Lagrange-bases for Oecumenical Noninteractive Arguments of Knowledge*. IACR ePrint 2019/953. [https://eprint.iacr.org/2019/953](https://eprint.iacr.org/2019/953)
- <a id="bib-goldwassermicalirackoff1985"></a>Goldwasser, S., Micali, S., &amp; Rackoff, C. (1985). The Knowledge Complexity of Interactive Proof-Systems. *Proceedings of the Seventeenth Annual ACM Symposium on Theory of Computing (STOC ’85)*, 291–304. [https://doi.org/10.1145/22145.22178](https://doi.org/10.1145/22145.22178)
- <a id="bib-groth2016"></a>Groth, J. (2016). On the Size of Pairing-based Non-interactive Arguments. *Advances in Cryptology — EUROCRYPT 2016*. [https://doi.org/10.1007/978-3-662-49896-5\_11](https://doi.org/10.1007/978-3-662-49896-5_11)
- <a id="bib-grover1996"></a>Grover, L. K. (1996). A fast quantum mechanical algorithm for database search. *Proceedings of the 28th Annual ACM Symposium on Theory of Computing (STOC)*, 212–219. [https://doi.org/10.1145/237814.237866](https://doi.org/10.1145/237814.237866)
- <a id="bib-hopwoodbowehornbywilcox2025"></a>Hopwood, D.-E., Bowe, S., Hornby, T., &amp; Wilcox, N. (2026). *Zcash Protocol Specification, Version v2026.7.0 &#91;NU6.2&#93;* &#91;Protocol Specification&#93;. [https://zips.z.cash/protocol/protocol.pdf](https://zips.z.cash/protocol/protocol.pdf)
- <a id="bib-katezaveruchagoldberg2010"></a>Kate, A., Zaverucha, G. M., &amp; Goldberg, I. (2010). Constant-Size Commitments to Polynomials and Their Applications. In *Advances in Cryptology — ASIACRYPT 2010* (Vol. 6477, pp. 177–194). Springer. [https://doi.org/10.1007/978-3-642-17373-8\_11](https://doi.org/10.1007/978-3-642-17373-8_11)
- <a id="bib-nist_pqc_criteria"></a>National Institute of Standards and Technology. (2016). *Submission Requirements and Evaluation Criteria for the Post-Quantum Cryptography Standardization Process*. Call for Proposals, Section 4.A.5 (Security Strength Categories). [https://csrc.nist.gov/CSRC/media/Projects/Post-Quantum-Cryptography/documents/call-for-proposals-final-dec-2016.pdf](https://csrc.nist.gov/CSRC/media/Projects/Post-Quantum-Cryptography/documents/call-for-proposals-final-dec-2016.pdf)
- <a id="bib-schnorr1991"></a>Schnorr, C. P. (1991). Efficient Signature Generation by Smart Cards. *Journal of Cryptology*, *4*(3), 161–174. [https://doi.org/10.1007/BF00196725](https://doi.org/10.1007/BF00196725)
- <a id="bib-shor1994"></a>Shor, P. W. (1994). Algorithms for quantum computation: discrete logarithms and factoring. *Proceedings of the 35th Annual Symposium on Foundations of Computer Science (FOCS)*, 124–134. [https://doi.org/10.1109/SFCS.1994.365700](https://doi.org/10.1109/SFCS.1994.365700)

---

**← 上一页：** [Chapter 30: Running a PQ migration program](../part-5-migration-deployment/ch30-running-a-pq-migration-program) ｜ **下一页：** [Chapter 32: PQ-secure commitment schemes](ch32-commitment-schemes) →

[返回 Part 索引](index) ｜ [返回总目录](../index)

*最后更新：Oct 21, 2026*
