---
title: Chapter-14-One-Time-Signatures-from-Hash-Functions
parent: Part-3-Hash-Based-Signatures
---

# <a id="_top"></a>第 14 章：从哈希函数构造一次性签名

[首页](../index) › [第三部分：基于哈希的签名](index) › 第 14 章：从哈希函数构造一次性签名

## 本页目录

- [八位的 Lamport 签名](#a-lamport-signature-at-eight-bits)
- [原像抗性、碰撞抗性与 Grover 的查询开销](#preimage-resistance-collision-resistance-and-grovers-query-cost)
- [构建 Lamport 与 Merkle 构造](#building-the-lamport-and-merkle-constructions)
  - [256 位的 Lamport OTS](#lamport-ots-at-256-bits)
  - [为什么“一次性”至关重要](#why-one-time-is-load-bearing)
  - [Winternitz 压缩](#winternitz-compression)
  - [深度为 3 的默克尔树](#merkle-tree-at-depth-3)
  - [认证路径](#authentication-paths)
  - [Merkle 签名方案](#the-merkle-signature-scheme)
- [密码分析与已知攻击](#cryptanalysis-and-known-attacks)
  - [Lamport 层面的双签名伪造](#two-signature-forgery-at-the-lamport-level)
  - [默克尔树层面的第二原像攻击](#second-preimage-attacks-at-the-merkle-tree-level)
  - [Grover 对哈希原像安全性的影响](#grovers-impact-on-hash-preimage-security)
- [第三部分内部的权衡](#tradeoffs-inside-part-iii)
- [练习](#exercises)
- [参考文献](#references)

第二部分用格构建了加密与密钥交换；第三部分则仅用哈希函数构建签名。Lamport 一次性签名让签名者揭示一份公开哈希列表中选定的原像，验证者则检查每个被揭示的值能否哈希回正确的槽位。该方案除密码学哈希函数外不依赖任何其他东西。

它的安全性分为两层。在固定长度的摘要上，当用于发布秘密值的函数是单向的（原像抗性）时，Lamport 是一次性不可伪造的：伪造者必须在一个从未见过被揭示的位置上求哈希的逆。由于本章先对消息做哈希得到摘要 $d = H(m)$ 再进行签名，消息摘要函数还必须抵抗找到另一条摘要与被签名消息相同的消息。否则，针对该摘要的同一个 Lamport 签名会对这两条消息都验证通过。“一次性”这个说法始终至关重要：该断言只对恰好一个被签名的摘要成立。目标安全博弈是第 6 章的 EUF-CMA：拥有签名预言机访问权的对手必须在新消息上完成伪造。

记号：本章通篇用 $n$ 表示哈希输出长度，单位为**位**（与各页示例中 Lamport 摘要的宽度一致）。第 15 章至第 18 章在描述方案时把 $n$ 改为**字节**，与 FIPS 205 和 SPHINCS+ 的约定一致，并在其讨论哈希开销回到位时明确写出单位。附录 B 给出范围碰撞表。第二部分曾用 $n$ 表示格的维数。每处用法都是局部的。

问题在于“一次性”。在同一密钥下进行两次签名之后，看到这两次签名的对手可以把已揭示的原像混合起来，将伪造归约为受约束的摘要搜索。重用足够多次之后，密钥会彻底崩溃。默克尔树构造解决了这个问题：把许多一次性公钥作为二叉哈希树的叶子，只发布根。每个签名携带一个 Lamport 签名，外加一条从叶子到根的短认证路径。签名者跟踪哪些叶子已被使用；验证者依次检查路径和 Lamport 签名。

## <a id="a-lamport-signature-at-eight-bits"></a>八位的 Lamport 签名

Lamport 的构造只需要一个要素：一个正向易于计算、逆向难以求逆的函数 $H$（Lamport, 1979）。SHA-256 是我们在本章玩具构造中使用的具体标准哈希函数。该方案在任意输出长度 $n$ 下都成立。本节在 $n = 8$ 下逐步演示，以便完整密钥能放进一页。

**密钥生成。** 采样 $n = 8$ 对随机 32 字节字符串。每一对 $(s_0^{(i)}, s_1^{(i)})$ 是一个秘密密钥槽位。对每个字符串做哈希得到公钥槽位：$p_0^{(i)} = H(s_0^{(i)})$ 和 $p_1^{(i)} = H(s_1^{(i)})$。秘密密钥是这 8 对的列表；公钥是这 8 个哈希对的列表。

**签名。** 将消息哈希为 $n$ 位摘要 $d = H(m)$。对每个比特位置 $i$，揭示与 $d_i$ 对应的秘密：若 $d_i = 0$，揭示 $s_0^{(i)}$；若 $d_i = 1$，揭示 $s_1^{(i)}$。签名就是这 $n$ 个被揭示秘密的列表。

**验证。** 对每个被揭示的秘密做哈希，检查它是否与由同一摘要比特索引的公钥槽位匹配。如果全部 $n$ 项检查通过，则接受。

下面的代码片段在 $n = 8$ 下对单字节消息 `0xA3` 运行完整流程：

```python
import hashlib


seed = b"ch14-toy"
n = 8


# Key generation: 8 secret pairs and their SHA-256 public-key hashes.
sk = []
pk = []
for i in range(n):
    s0 = hashlib.sha256(seed + (2 * i).to_bytes(4, "big")).digest()
    s1 = hashlib.sha256(seed + (2 * i + 1).to_bytes(4, "big")).digest()
    sk.append((s0, s1))
    pk.append((hashlib.sha256(s0).digest(), hashlib.sha256(s1).digest()))


# Sign the single-byte message 0xA3.
message = bytes([0xA3])
digest = hashlib.sha256(message).digest()


# Extract the first 8 bits of the digest (MSB-first within the byte).
bits = [(digest[0] >> (7 - i)) & 1 for i in range(8)]
print(bits)
# ==> [0, 1, 1, 0, 1, 1, 0, 1]


# The signature reveals one secret per digest bit.
sig = [sk[i][bits[i]] for i in range(n)]


# Verification: hash each revealed secret and compare.
ok = all(
    hashlib.sha256(sig[i]).digest() == pk[i][bits[i]]
    for i in range(n)
)
print(ok)
# ==> True
```

本章打印的每个 Python 代码块同时也是配套仓库中的一个独立文件，位于 `chapter-code/ch14/` 下，每个代码块一个文件。[附录 C](../appendices/appendix-c-environment-setup) 介绍了克隆方式及其运行环境。

`0xA3` 在 SHA-256 下的摘要以字节 `0x6d` 开头，其二进制为 `01101101`。签名揭示 $s_0^{(0)}$（第 0 位为 0）、$s_1^{(1)}$（第 1 位为 1）、$s_1^{(2)}$（第 2 位为 1），依此类推。签名之后，签名者恰好发布了每个比特位置上的一个原像。其余 8 个原像保持秘密。八位摘要只是结构性示例：具有相同八位摘要的第二条消息大约在 $2^8$ 次尝试内就会出现，因此八位实例即使在一次签名之后，也能对任意消息伪造。下一节将给出使这种搜索不可行的摘要宽度。这里的秘密是用 SHA-256 从种子确定性派生出来的，以便复现记录。生产环境的密钥生成会从密码学安全伪随机数生成器（CSPRNG）抽取每个秘密，或像 FIPS 205 那样，使用以种子为输入、并按位置做域分离的伪随机函数（National Institute of Standards and Technology, 2024）。

## <a id="preimage-resistance-collision-resistance-and-grovers-query-cost"></a>原像抗性、碰撞抗性与 Grover 的查询开销

第 3 章定义了密码学哈希函数 $H: \\{0,1\\}^{\ast} \to \\{0,1\\}^n$ 的三个安全性质（Boneh &amp; Shoup, 2023）。

**原像抗性**：给定 $y$，找到满足 $H(x) = y$ 的 $x$。开销：$O(2^n)$。

**第二原像抗性**：给定 $x$，找到满足 $H(x') = H(x)$ 的 $x' \neq x$。开销：$O(2^n)$。

**碰撞抗性**：找到任意满足 $H(x) = H(x')$ 的一对输入。开销：$O(2^{n/2})$（生日界）。

第 6 章定义了 EUF-CMA 博弈：拥有签名预言机访问权的对手必须对它从未查询过的消息产生一个有效签名（Goldwasser et al., 1988）。Lamport OTS 达到一次性 EUF-CMA（OT-EUF-CMA）：对手恰好获得一次签名查询。下面的默克尔树构造将其提升到 $2^d$ 次查询。

Grover 算法使用 $O(\sqrt{N})$ 次量子预言机查询，在 $N$ 个元素的无结构空间中搜索一个被标记项（Grover, 1996）。应用于原像搜索：经典对手用 $O(2^n)$ 次求值求逆一个 $n$ 位哈希；使用 Grover 搜索的量子对手用 $O(2^{n/2})$ 次求值完成求逆。查询模型上的推论是：$n = 256$ 时求一个原像需要 $2^{128}$ 次理想串行量子哈希查询，$n = 192$ 时为 $2^{96}$。

对于基于哈希的签名，$2^{n/2}$ 次哈希求值的量子原像开销是查询模型下的经验法则，它给出了一个具有约束力的参数下界。SLH-DSA 在类别 1、3、5 中把这一开销放在 AES-128、AES-192 和 AES-256 的级别上。在本章的位记法下，它们分别是 128 位、192 位和 256 位的哈希输出。FIPS 205 以字节度量同一个参数 $n$，因此其参数集使用 $n = 16$、$n = 24$ 和 $n = 32$（National Institute of Standards and Technology, 2024）。

碰撞抗性与第二原像抗性在两处发挥作用。在消息哈希处，找到任意两条具有相同摘要的消息的对手可以让人签名其中一条，再把该签名重用到另一条上。XMSS 和 SLH-DSA 通过在哈希前添加每个签名各自的随机化因子来堵住这条路径；这里的教科书构造省略了它。SP 800-208 §9.2 解释了 LMS 和 XMSS 使用的随机化哈希（第 15 章）（Cooper et al., 2020），FIPS 205 §4.1 规定了 SLH-DSA 自己的消息随机化因子（第 17 章）（National Institute of Standards and Technology, 2024）。在默克尔树层面，能够碰撞两个内部节点输入、或找到某个叶子的第二原像的对手，可以尝试替换一个恶意子树。经典通用碰撞开销为 $O(2^{n/2})$（生日界）。

> **注意——为什么量子碰撞界不是一个类别数字**
>
> Brassard-Høyer-Tapp 算法在黑盒模型中用约 $O(2^{n/3})$ 次量子查询找到碰撞，但该查询界假设约有 $2^{n/3}$ 个经经典计算得到的表项保存在量子可访问内存中以便相干查找，而且它并不能换算成 NIST 的类别位（Brassard et al., 1998）。NIST 跨多个资源指标比较攻击。其参考表把 SHA-3 碰撞开销表示为经典门数，而对 AES 密钥搜索给出的是受深度限制的量子门估计（National Institute of Standards and Technology, 2016）。

基于哈希的签名在设计上不依赖单纯的碰撞抗性。RFC 8391 指出，XMSS“即使底层哈希函数的碰撞抗性被攻破也仍然安全”（Hülsing et al., 2018）。SLH-DSA 背后的 SPHINCS+ 证明框架使用可调哈希（tweakable hash）概念和多目标缓解措施，而不是单纯的碰撞抗性（Aumasson et al., 2020）。FIPS 205 规定了由此得到的算法，并称其安全性建立原像抗性及相关的哈希函数性质之上（National Institute of Standards and Technology, 2024）。第 17 章演示带地址的可调哈希如何实现这一点。

同样的认证路径模式直接出现在区块链区块头中。Bitcoin 把交易默克尔根提交到每个区块头，轻客户端通过沿认证路径从叶子走到已提交的根来验证交易。XMSS 等有状态基于哈希的方案在签名者一侧复用这一结构：把默克尔根作为长期公钥发布，然后通过认证路径使每个一次性签名针对该根得到认证（Merkle, 1989）。第七部分将展开利用这一认证路径结构的 L1 签名迁移。

## <a id="building-the-lamport-and-merkle-constructions"></a>构建 Lamport 与 Merkle 构造

### <a id="lamport-ots-at-256-bits"></a>256 位的 Lamport OTS

上面的 $n = 8$ 示例可以毫无结构变化地扩展到 $n = 256$。秘密密钥是 256 对 32 字节字符串（16,384 字节）。公钥是 256 对 SHA-256 摘要（16,384 字节）。签名是 256 个被揭示的秘密（8,192 字节）。无论按什么标准，这些尺寸都很大。下面的权衡一节将它们与第 15、16 章中的压缩方案进行比较。

```python
import hashlib


seed = b"ch14-full"
n = 256


# Key generation at n = 256.
sk = []
pk = []
for i in range(n):
    s0 = hashlib.sha256(seed + (2 * i).to_bytes(4, "big")).digest()
    s1 = hashlib.sha256(seed + (2 * i + 1).to_bytes(4, "big")).digest()
    sk.append((s0, s1))
    pk.append((hashlib.sha256(s0).digest(), hashlib.sha256(s1).digest()))


print(n * 2 * 32)
# ==> 16384
print(n * 32)
# ==> 8192
```

$n = 256$ 下的签名与验证遵循与 $n = 8$ 相同的模式。将消息哈希为 256 位摘要，每个比特揭示一个秘密，并通过重新哈希来验证：

```python
import hashlib


seed = b"ch14-full"
n = 256


sk = []
pk = []
for i in range(n):
    s0 = hashlib.sha256(seed + (2 * i).to_bytes(4, "big")).digest()
    s1 = hashlib.sha256(seed + (2 * i + 1).to_bytes(4, "big")).digest()
    sk.append((s0, s1))
    pk.append((hashlib.sha256(s0).digest(), hashlib.sha256(s1).digest()))


def bit(digest, i):
    return (digest[i // 8] >> (7 - (i % 8))) & 1


message = b"The Encryptorium Book of PQC"
digest = hashlib.sha256(message).digest()


sig = [sk[i][bit(digest, i)] for i in range(n)]
ok = all(
    hashlib.sha256(sig[i]).digest() == pk[i][bit(digest, i)]
    for i in range(n)
)
print(ok)
# ==> True
```

### <a id="why-one-time-is-load-bearing"></a>为什么“一次性”至关重要

在同一 Lamport 密钥下对两条不同消息 $m_1$ 和 $m_2$ 签名。第一个签名对每个比特位置 $i$ 揭示 $s_{d_{1,i}}^{(i)}$，其中 $d_1 = H(m_1)$。第二个签名揭示 $s_{d_{2,i}}^{(i)}$。在每个满足 $d_{1,i} \neq d_{2,i}$ 的比特位置上，对手现在掌握了秘密对的两半：$s_0^{(i)}$ 和 $s_1^{(i)}$。在 $d_{1,i} = d_{2,i}$ 的位置上，只知道一半。

完全泄露的位置数等于 $H(m_1)$ 与 $H(m_2)$ 之间的汉明距离。对于两个随机 256 位摘要，期望汉明距离为 128。

```python
import hashlib


seed = b"ch14-full"
n = 256


sk = []
pk = []
for i in range(n):
    s0 = hashlib.sha256(seed + (2 * i).to_bytes(4, "big")).digest()
    s1 = hashlib.sha256(seed + (2 * i + 1).to_bytes(4, "big")).digest()
    sk.append((s0, s1))
    pk.append((hashlib.sha256(s0).digest(), hashlib.sha256(s1).digest()))


def bit(digest, i):
    return (digest[i // 8] >> (7 - (i % 8))) & 1


m1 = b"first message"
m2 = b"second message"
d1 = hashlib.sha256(m1).digest()
d2 = hashlib.sha256(m2).digest()


sig1 = [sk[i][bit(d1, i)] for i in range(n)]
sig2 = [sk[i][bit(d2, i)] for i in range(n)]


hamming = sum(bin(a ^ b).count("1") for a, b in zip(d1, d2))
print(hamming)
# ==> 132
```

两次签名之后，对手在 256 个位置中的 132 个位置掌握两半，在其余 124 个位置掌握一半。要想对第三条消息 $m_3$ 伪造签名，对手需要在每个位置都拥有 $s_{d_{3,i}}^{(i)}$。在完全泄露的位置上，对手总是拥有所需的那一半。在部分泄露的位置上，只有当 $d_{3,i}$ 与两条合法签名之一已经揭示的比特值匹配时，对手才拥有所需的那一半。

对于随机的第三个摘要，每个部分泄露的位置有 $1/2$ 的概率可被伪造（对手从在该位置匹配的 $d_1$ 或 $d_2$ 中持有所需的那一半）。同时伪造全部 256 个位置的概率为 $(1)^{132} \cdot (1/2)^{124} = 2^{-124}$，可以忽略不计。该攻击不能对随机目标产生完整伪造。

当对手能够选择 $m_3$，使每个部分泄露的位置都与已知的一半对齐时，该攻击确实能产生完整伪造。在 124 个部分泄露的位置中，每个位置只有两个比特值之一可行。对手需要一条摘要与这 124 个受约束比特相匹配的消息。找到这样一条消息需要对 $2^{124}$ 个候选做部分原像搜索，这在计算上不可行。

实践中的教训是：不要在同一 Lamport 密钥下对两条消息签名。即使只多签一次，也会泄露足够多的结构来减少对手的工作量，而且泄露会随每次额外使用而增长。

### <a id="winternitz-compression"></a>Winternitz 压缩

Lamport 独立处理每个摘要比特，这使得签名长达 256 个秘密。Winternitz 一次性签名（WOTS）通过以 $w$ 为底而非以 2 为底来编码摘要，从而压缩签名（Merkle, 1989）。每个 $w$ 进制数字索引长度为 $w - 1$ 的哈希链上的一个位置：签名者揭示一个中间链值，验证者向前哈希到端点并比较。在本章的位记法下，链的数量从 $n$ 个比特槽降到大约 $\lceil n / \log_2 w \rceil$ 个（外加一个小校验和）。于是每条链在签名和验证期间最多需要 $w - 1$ 次哈希求值。第 15 章构建 XMSS 使用的 WOTS+ 变体，并讨论 $w$、签名大小与计算开销之间的权衡。

### <a id="merkle-tree-at-depth-3"></a>深度为 3 的默克尔树

单个 Lamport 密钥对支持一次签名。默克尔树用单个公开的根，把 $2^d$ 个一次性密钥对变成一个 $2^d$ 次方案（Merkle, 1989）。

**构造。** 生成 $2^d$ 个 Lamport 密钥对。将每个公钥序列化并哈希为 32 字节叶子：$\ell_i = H(\mathrm{pk}_i)$。构建深度为 $d$ 的完全二叉树：每个内部节点为 $H(\text{left child} \| \text{right child})$。签名者将根作为公钥分发。

下面的代码片段从固定的叶子值构建一棵 8 叶树（$d = 3$）并打印根：

```python
import hashlib


leaves = [hashlib.sha256(f"leaf-{i}".encode()).digest() for i in range(8)]


# Build the tree as a 1-indexed flat array of length 16.
# Indices 8..15 are leaves; indices 1..7 are internal nodes; index 0 is unused.
tree = [b""] * 16
for i in range(8):
    tree[8 + i] = leaves[i]
for i in range(7, 0, -1):
    tree[i] = hashlib.sha256(tree[2 * i] + tree[2 * i + 1]).digest()


root = tree[1]
print(root.hex()[:16])
# ==> 6e421edd382a1e45
```

扁平数组使用 $2 \cdot 2^d = 16$ 个槽位：槽 0 未使用，8 个叶子占据槽 8 到 15，7 个内部节点占据槽 1 到 7。索引 1 处的根是索引 2 和 3 处两个子节点的哈希，而它们又是各自子节点的哈希，如此直到叶子。这个玩具对每个节点都用单独一个 $H$ 做哈希；生产方案并非如此。FIPS 205 用角色特定的函数、一个公共种子以及每位置地址（ADRS）来个体化这些计算，因此为某一位置和角色计算出的值不能在另一位置和角色中重用（National Institute of Standards and Technology, 2024）。第 17 章构建那种地址机制。

### <a id="authentication-paths"></a>认证路径

为了让验证者相信某个特定叶子属于这棵树，签名者提供一条**认证路径**：从叶子到根的路径上 $d$ 个兄弟哈希。验证者从叶子出发，将其与兄弟节点一起哈希以恢复父节点，再将父节点与其兄弟节点一起哈希以恢复祖父节点，依此类推直到到达根。如果重算的根与公开的根匹配，则该叶子得到认证。

对于 8 叶树中的叶子 3（从零开始索引），认证路径有三个条目：叶子层的兄弟节点、第 1 层的兄弟节点和第 2 层的兄弟节点。

```python
import hashlib


leaves = [hashlib.sha256(f"leaf-{i}".encode()).digest() for i in range(8)]
tree = [b""] * 16
for i in range(8):
    tree[8 + i] = leaves[i]
for i in range(7, 0, -1):
    tree[i] = hashlib.sha256(tree[2 * i] + tree[2 * i + 1]).digest()


# Extract the authentication path for leaf 3.
leaf_index = 3
node = 8 + leaf_index  # = 11
path = []
for _ in range(3):
    sibling = node ^ 1  # XOR flips the last bit to get the sibling index.
    path.append(tree[sibling])
    node //= 2  # Move to the parent.


# Verify the path by recomputing the root from the leaf upward.
current = leaves[3]
idx = leaf_index
for s in path:
    if idx % 2 == 0:
        current = hashlib.sha256(current + s).digest()
    else:
        current = hashlib.sha256(s + current).digest()
    idx //= 2


print(current == tree[1])
# ==> True
```

下图展示一棵深度为 3、有 8 个叶子（$L_0$ 至 $L_7$）的默克尔树。叶子 $L_3$ 的认证路径用金色标出：验证者需要其哈希的三个兄弟节点。验证者将 $L_3$ 与兄弟 $L_2$ 一起哈希得到节点 $N_{1}$。它将 $N_1$ 与兄弟 $N_0$ 一起哈希得到 $N_3$，再将 $N_3$ 与兄弟 $N_2$ 一起哈希到达根。

![带 L3 认证路径的八叶默克尔树。](../figures/ch14-fig1.svg)

*图 14.1. 一棵深度为 3 的八叶默克尔树。目标叶子 `L3` 用青色标出；认证路径上的兄弟节点 `L2`、`N0` 和 `N2` 用金色标出。从 `L3` 和这三个兄弟节点重算根需要三次哈希调用。*

$L_3$ 的认证路径由三个兄弟哈希组成：叶子层的 $L_2$、第 1 层的 $N_0$（$L_0$ 与 $L_1$ 之上的节点）以及第 2 层的 $N_2$（$L_4$ 至 $L_7$ 之上的节点）。验证者用三次哈希调用重算根，并与公开的根比较。

无论选择哪个叶子，路径都恰好有 $d$ 个条目。在深度 $d = 3$ 时，认证路径给签名增加 $3 \times 32 = 96$ 字节。在 $d = 10$（1,024 个一次性密钥）时，开销为 $10 \times 32 = 320$ 字节。在 $d = 20$（约一百万个密钥）时，为 $20 \times 32 = 640$ 字节。这种对数增长正是默克尔树能够扩展的原因。

> **提示——交互式演示**
>
> 这棵树的交互式版本位于 [默克尔认证路径演示](../demos/ch14-merkle-tree.html)。任选一个叶子，观察其到根的认证路径；改变树的深度，观察路径长度如何随叶子数量的对数变化。

### <a id="the-merkle-signature-scheme"></a>Merkle 签名方案

完整的默克尔签名方案（MSS）将 Lamport OTS 与默克尔树结合（Merkle, 1989）。

**密钥生成。** 选择树深度 $d$。生成 $2^d$ 个独立的 Lamport 密钥对。序列化每个 Lamport 公钥，将序列化结果哈希为 32 字节叶子，并构建默克尔树。MSS 公钥是树的根（32 字节）。MSS 秘密密钥是全部 $2^d$ 个 Lamport 秘密密钥的集合加上这棵树。

**签名。** 要对第 $j$ 条消息签名（$j$ 由签名者作为状态跟踪），使用第 $j$ 个 Lamport 密钥对：对消息做 Lamport 签名，然后提取叶子 $j$ 的认证路径。MSS 签名是元组（Lamport 签名、Lamport 公钥、认证路径）再加上叶子索引。

**验证。** 给定 MSS 根、消息、Lamport 签名、Lamport 公钥、认证路径和叶子索引：先针对所提供的 Lamport 公钥验证 Lamport 签名。若通过，则对 Lamport 公钥做哈希以恢复叶子，并针对根验证认证路径。仅当两项检查都通过时才接受。

```python
import hashlib


def lamport_keygen(seed, n=256):
    sk, pk = [], []
    for i in range(n):
        s0 = hashlib.sha256(seed + (2 * i).to_bytes(4, "big")).digest()
        s1 = hashlib.sha256(seed + (2 * i + 1).to_bytes(4, "big")).digest()
        sk.append((s0, s1))
        pk.append((hashlib.sha256(s0).digest(), hashlib.sha256(s1).digest()))
    return sk, pk


def lamport_sign(sk, message):
    digest = hashlib.sha256(message).digest()
    return [sk[i][(digest[i // 8] >> (7 - (i % 8))) & 1] for i in range(len(sk))]


def lamport_verify(pk, message, sig):
    digest = hashlib.sha256(message).digest()
    return all(
        hashlib.sha256(sig[i]).digest() == pk[i][(digest[i // 8] >> (7 - (i % 8))) & 1]
        for i in range(len(pk))
    )


def serialize_pk(pk):
    return b"".join(h0 + h1 for h0, h1 in pk)


# MSS keygen at d = 3 (8 one-time keys).
d = 3
num_leaves = 1 << d
mss_seed = b"ch14-mss"


all_sk, all_pk, leaves = [], [], []
for j in range(num_leaves):
    sk_j, pk_j = lamport_keygen(mss_seed + j.to_bytes(4, "big"))
    all_sk.append(sk_j)
    all_pk.append(pk_j)
    leaves.append(hashlib.sha256(serialize_pk(pk_j)).digest())


tree = [b""] * (2 * num_leaves)
for i in range(num_leaves):
    tree[num_leaves + i] = leaves[i]
for i in range(num_leaves - 1, 0, -1):
    tree[i] = hashlib.sha256(tree[2 * i] + tree[2 * i + 1]).digest()


root = tree[1]


# MSS sign with leaf 0.
leaf_index = 0
sig_lamport = lamport_sign(all_sk[leaf_index], b"hello MSS")
pk_lamport = all_pk[leaf_index]


node = num_leaves + leaf_index
path = []
for _ in range(d):
    path.append(tree[node ^ 1])
    node //= 2


# MSS verify.
ok_lamport = lamport_verify(pk_lamport, b"hello MSS", sig_lamport)
leaf_hash = hashlib.sha256(serialize_pk(pk_lamport)).digest()
current = leaf_hash
idx = leaf_index
for s in path:
    if idx % 2 == 0:
        current = hashlib.sha256(current + s).digest()
    else:
        current = hashlib.sha256(s + current).digest()
    idx //= 2


print(ok_lamport and current == root)
# ==> True
```

在这个教科书式的 SHA-256 根构造中，无论 $d$ 为何，MSS 公钥都是 32 字节。SLH-DSA 公钥的构建方式不同，它由公共种子和根而非仅由根构成，因此是 $2n$ 字节。在类别 1 下为 32 字节，与本构造的大小相同；在类别 3 下升至 48 字节，在类别 5 下为 64 字节（National Institute of Standards and Technology, 2024）。签名大小为 $n \times 32 + n \times 2 \times 32 + d \times 32$ 字节：Lamport 签名 8,192 字节，Lamport 公钥 16,384 字节，认证路径 $32d$ 字节。叶子索引再增加 $\lceil d/8 \rceil$ 字节，因可忽略而不计入下面的总数。在 $d = 3$ 时，MSS 签名总计 24,672 字节。在 $d = 20$ 时，为 25,216 字节。Lamport 组件占主导；树的额外开销很小。

**正确性。** 按构造，每个有效的（叶子索引、Lamport 签名、Lamport 公钥、认证路径）元组都能针对根验证通过。Lamport 签名有效，是因为签名者使用了正确的秘密密钥。认证路径有效，是因为这棵树是由 Lamport 公钥诚实构建的。

**安全性梗概。** 伪造 MSS 签名的对手做了两件事之一。(1) 它为一个自己并不持有 Lamport 秘密密钥的叶子产生了有效 Lamport 签名。这归约为攻破 Lamport 的一次性不可伪造性，进而归约为对未揭示秘密求哈希的逆。(2) 它产生了一个叶子与认证路径，使某个它控制的公钥重算后得到公开的根。这需要在叶子哈希或某个内部节点中找到第二原像或碰撞。因此，教科书式的 MSS 论证需要 Lamport 的一次性不可伪造性，加上树哈希的第二原像抗性和碰撞抗性，并假定叶子和内部节点采用无歧义、域分离的编码（Merkle, 1989）。XMSS 通过用带地址的可调哈希调用替换裸树哈希来强化这一点，因此其证明依赖于比单纯碰撞抗性更弱、更有针对性的性质（Hülsing et al., 2018）。第 18 章给出 SLH-DSA 相应的证明框架。

该方案是有状态的：签名者必须跟踪哪些叶子索引已被使用。对同一个叶子签两次，会归约为上文“为什么‘一次性’至关重要”中所述的两签名 Lamport 伪造。危险不仅在于内存中丢失计数器。恢复虚拟机快照、数据库行或硬件安全模块（HSM）备份，可能重放一个已用过的叶子索引，这就是 NIST SP 800-208 将有状态方案的状态管理视为安全关键的原因（Cooper et al., 2020）。第 15 章介绍 XMSS（RFC 8391（Hülsing et al., 2018）），它加入了 Winternitz 压缩和这种状态管理。第 16 章构建 FORS（一种少次签名方案）和超树结构。第 17 章将二者组装为 SLH-DSA（FIPS 205），它彻底消除了状态。

## <a id="cryptanalysis-and-known-attacks"></a>密码分析与已知攻击

### <a id="two-signature-forgery-at-the-lamport-level"></a>Lamport 层面的双签名伪造

在同一密钥下对消息 $m_1$ 和 $m_2$ 做两次签名之后，对手在 $h$ 个位置掌握两半秘密。计数 $h$ 等于 $H(m_1)$ 与 $H(m_2)$ 之间的汉明距离。对于随机消息，$h \approx 128$。

要对选定消息 $m_3$ 伪造签名，对手需要在全部 256 个位置拥有 $s_{d_{3,i}}^{(i)}$。在 $h$ 个完全泄露的位置中的每一个，两半都可得。在 $256 - h$ 个部分泄露的位置中的每一个，对手只掌握一半。对于随机目标消息 $m_3$，每个部分泄露位置以 $1/2$ 的概率需要已知的那一半。对手能产生所需秘密的期望位置数为 $h + (256 - h)/2 = 128 + h/2$。当 $h = 132$ 时，即 $128 + 66 = 194$ 个位置，未达到完整伪造所需的 256 个位置。

两次签名之后，伪造全部 256 个位置的剩余经典困难度为 $2^{256 - h}$ 次部分原像求值，当 $h = 132$ 时为 $2^{124}$。在 Grover 搜索下，量子开销为 $2^{(256-h)/2} = 2^{62}$，低于 NIST 类别 1 所对应的 AES-128 密钥搜索的 $2^{64}$ 次 Grover 查询计数。这只是一个查询比较，而非类别判定，原因见“Grover 对哈希原像安全性的影响”一节的表格。无论哪种情况，该密钥都已从求逆一个未揭示秘密所需的 $2^{256}$ 经典开销下降。每增加一次签名都会泄露更多位置。在随机消息上签名 $k$ 次之后，两半都已知的期望位置数为 $256 \cdot (1 - 2^{1-k})$。在 $\log_2 256 + 1 = 9$ 次随机签名之后，几乎所有位置都已泄露。

那个 $2^{256}$ 是求逆一个未揭示秘密的开销，而不是该方案的不可伪造性。这个构造对任意的 $m$ 签名 $H(m)$，因此对手有一条更廉价的通用路径，根本不需要触碰秘密密钥。找到两条 SHA-256 摘要相同的消息，生日开销约为 $2^{128}$ 次求值，让其中一条被签名，再把该签名用于另一条。因此这里的经典不可伪造性从一开始就被限制在约 $2^{128}$；相比一条对新密钥本就敞开的路径，双签名泄露只多换来约四个经典比特。真正造成伤害的是退化到 $2^{62}$ 的量子降级。SP 800-208 通过在哈希前添加每个签名各自的随机化因子，为 LMS 和 XMSS 堵住了这条经典路径；这能击败无法预测该因子的任何人，却挡不住选择它的签名者（Cooper et al., 2020）。

### <a id="second-preimage-attacks-at-the-merkle-tree-level"></a>默克尔树层面的第二原像攻击

第二原像攻击针对叶子或内部节点。每个叶子是摘要 $\ell_j = H(\mathrm{serialize}(\mathrm{pk}_j))$。要在位置 $j$ 替换一个恶意公钥 $\mathrm{pk}'$，需要 $H(\mathrm{serialize}(\mathrm{pk}')) = \ell_j$，或沿认证路径找到某个内部节点的第二原像。无论哪种，对手都用它自己的秘密密钥签名。对于 SHA-256，经典开销为 $O(2^{256})$。在 Grover 搜索下，量子开销为 $O(2^{128})$ 次理想串行哈希查询（Grover, 1996）。

碰撞攻击实施起来更廉价，但并不自动构成伪造。对于 256 位哈希，找到任意一对具有相同内部哈希的不同输入，经典开销为 $O(2^{128})$（生日界）。然而，碰撞只有在对手能将其作为一个节点嵌入从它控制的叶子到公开根的有效路径上时才有用。SLH-DSA 用每位置地址（ADRS）、一个公共种子和角色特定的哈希函数来个体化每次树哈希与链哈希调用，从而钝化多目标版本（National Institute of Standards and Technology, 2024）。第 17 章详述细节。

### <a id="grovers-impact-on-hash-preimage-security"></a>Grover 对哈希原像安全性的影响

下表将哈希输出大小映射到经典与量子对手下的原像安全性。量子一列将指数除以二（Grover 的 $O(\sqrt{N})$ 界）。最后一列是查询模型下对应的 AES 密钥长度。NIST 的后量子安全类别比较的是攻击所需资源与攻破某个参考原语所需资源，而非固定的比特数。NIST 通过对 AES-128、AES-192 和 AES-256 的密钥搜索来定义类别 1、3、5，并通过对 SHA-256 和 SHA-384 的碰撞搜索来定义类别 2 和 4（National Institute of Standards and Technology, 2016）。$n$ 位哈希与同为该长度的 AES 密钥相匹配，因为两者都需要 $2^{n/2}$ 次 Grover 查询。这种配对是查询计数，而非类别断言。

类别比较横跨多个资源指标。对于量子攻击，NIST 限定可用的电路深度（MAXDEPTH），并以门数而非抽象预言机调用来给参考攻击计价：AES-128 为 $2^{170} / \mathrm{MAXDEPTH}$ 个量子门（National Institute of Standards and Technology, 2016）。Jaques 等人对每个 AES 变体给出显式 Grover 电路的开销，以细化这些数字（Jaques et al., 2020）。本表两种计价都不采用，因此具体的类别比较还需要哈希预言机的电路开销。

| $n$ | 经典原像 | 量子原像 | AES 对应（查询模型） |
| --- | --- | --- | --- |
| 128 | $2^{128}$ | $2^{64}$ | AES-128（类别 1） |
| 192 | $2^{192}$ | $2^{96}$ | AES-192（类别 3） |
| 256 | $2^{256}$ | $2^{128}$ | AES-256（类别 5） |
| 384 | $2^{384}$ | $2^{192}$ | 超出 AES-256 |
| 512 | $2^{512}$ | $2^{256}$ | 超出 AES-256 |

SLH-DSA 在类别 1、3、5 中把量子原像开销放在这些级别上。在本章的位记法下，它们分别是 128 位、192 位和 256 位的哈希输出。FIPS 205 以字节度量 $n$，因此其参数集使用 $n = 16$、$n = 24$ 和 $n = 32$（National Institute of Standards and Technology, 2024）。第 13 章用 BKZ 分块大小表述格的类别下界。基于哈希的下界更简单：$2^{n/2}$ 的量子原像查询计数，与相应 AES 变体上的 Grover 密钥搜索查询计数相匹配。

## <a id="tradeoffs-inside-part-iii"></a>第三部分内部的权衡

Lamport + Merkle 是最简单也是最大的基于哈希的签名方案。第三部分其余部分逐步压缩并扩展它。

- Lamport + Merkle（本章）：秘密密钥是 $2^d$ 个 Lamport 密钥对，公钥是 32 字节（根），在 $d = 3$ 时签名为 24,672 字节，其中仅 Lamport OTS 就占 8,192 字节。有状态：签名者必须跟踪下一个要使用哪个叶子索引。
- WOTS+ 与 XMSS（第 15 章）：Winternitz 压缩用以 $w$ 为底的哈希链取代了 Lamport 每个比特一个秘密的结构。在 $w = 16$、哈希长度为 32 字节时，WOTS+ 签名是 67 个链值（2,144 字节），比 Lamport 的 8,192 字节小约 4 倍。XMSS（NIST SP 800-208）把 WOTS+ 包裹进一棵默克尔树。仍然有状态。
- SLH-DSA / FIPS 205（第 17 章）：NIST 的基于哈希的签名标准。它用 FORS（一种少次签名）对消息摘要签名，并通过由 XMSS/WOTS+ 树构成的超树来认证 FORS 公钥，从而消除状态。签名大小从 7,856 字节（SLH-DSA-128s）到 49,856 字节（SLH-DSA-256f）不等，取决于参数集以及快速/小体积的权衡（National Institute of Standards and Technology, 2024）。其安全性论证建立在哈希函数和伪随机函数的性质之上，而非整数分解、离散对数、格或编码等代数假设之上。

## <a id="exercises"></a>练习

1. **手工完成 $n = 8$ 的 Lamport 密钥生成、签名与验证。** 使用种子 `b"exercise-1"` 和上面八位示例中的密钥生成模式，生成 8 个秘密对和 8 个公钥哈希对。对消息 `b"\x5C"` 签名。Lamport 的比特取自该消息的 SHA-256 摘要，而非原始字节 `0x5C`。列出 8 个被揭示的秘密（按索引和比特值）。对每个秘密做哈希并与公钥比较，逐一验证。
2. **$n = 256$ 下的双签名伪造。** 用种子 `b"exercise-2"` 生成一个 Lamport 密钥对。在同一密钥下对消息 `b"alpha"` 和 `b"beta"` 签名。计算两条消息摘要之间的汉明距离。列出对手现在掌握两半秘密的五个具体比特位置。对于目标消息 `b"gamma"`，统计 256 个位置中有多少仅用两条合法签名提供的秘密即可伪造。
3. **$d = 3$ 的默克尔根。** 给定按 `SHA256(f"ex3-leaf-{i}")` 计算的 8 个叶子哈希，其中 $i = 0, \ldots, 7$，手工构建默克尔树。写出根哈希（前 8 个十六进制字符）。提取叶子 5 的认证路径，并通过重算根来验证它。
4. **Grover 比特开销表。** 填写一张表，列出 $n \in \\{128, 160, 192, 224, 256, 384, 512\\}$ 对应的（哈希输出位数 $n$、经典原像开销 $2^n$、量子原像开销 $2^{n/2}$、查询模型下的 AES 对应项）。像正文中的表那样，为每个 $n$ 配上 Grover 密钥搜索查询计数等于该哈希量子原像查询计数的 AES 密钥长度。160 位或 224 位输出位于两个相邻 AES 密钥长度之间。对每个 $n$ 说明理想化查询计数是等于、介于还是高于 AES-128、AES-192 和 AES-256 的查询计数，并说明具体的 NIST 类别比较在查询计数之外还需要什么。

这些练习的详细解答与编辑注释见[附录 D 第 14 章](../appendix-d-solutions/ch14)。另有重构建而非阅读的独立路径：`exercises/ch14-lamport` 包把本章讲授的例程留成桩，而把本章完整打印的例程保留为实现。运行 `PQC_IMPL=exercises pytest tests/ch14`，将你的版本与证明参考实现的测试套件对照评分。

## <a id="references"></a>参考文献

- <a id="bib-bernsteinhulsingkolbletal2019"></a>Aumasson, J.-P., Bernstein, D. J., Beullens, W., Dobraunig, C., Eichlseder, M., Fluhrer, S., Gazdag, S.-L., Hülsing, A., Kampanakis, P., Kölbl, S., Lange, T., Lauridsen, M. M., Mendel, F., Niederhagen, R., Rechberger, C., Rijneveld, J., Schwabe, P., &amp; Westerbaan, B. (2020). *SPHINCS+: Submission to the NIST Post-Quantum Cryptography Standardization Process*. NIST PQC Round 3 submission; SPHINCS+ specification v3, 1 October 2020. [https://sphincs.org/data/sphincs+-round3-specification.pdf](https://sphincs.org/data/sphincs+-round3-specification.pdf)
- <a id="bib-bonehshoup2023"></a>Boneh, D., &amp; Shoup, V. (2023). *A Graduate Course in Applied Cryptography* (v0.6). Free online textbook. [https://toc.cryptobook.us/](https://toc.cryptobook.us/)
- <a id="bib-brassardhoyertapp1998"></a>Brassard, G., Høyer, P., &amp; Tapp, A. (1998). Quantum Cryptanalysis of Hash and Claw-Free Functions. *LATIN ’98: Theoretical Informatics*, *1380*, 163–169. [https://doi.org/10.1007/bfb0054319](https://doi.org/10.1007/bfb0054319)
- <a id="bib-nist_sp800_208"></a>Cooper, D., Apon, D., Dang, Q., Davidson, M., Dworkin, M., &amp; Miller, C. (2020). *Recommendation for Stateful Hash-Based Signature Schemes*. NIST Special Publication 800-208. [https://doi.org/10.6028/nist.sp.800-208](https://doi.org/10.6028/nist.sp.800-208)
- <a id="bib-goldwassermicalirivest1988"></a>Goldwasser, S., Micali, S., &amp; Rivest, R. L. (1988). A digital signature scheme secure against adaptive chosen-message attacks. *SIAM Journal on Computing*, *17*(2), 281–308. [https://doi.org/10.1137/0217017](https://doi.org/10.1137/0217017)
- <a id="bib-grover1996"></a>Grover, L. K. (1996). A fast quantum mechanical algorithm for database search. *Proceedings of the 28th Annual ACM Symposium on Theory of Computing (STOC)*, 212–219. [https://doi.org/10.1145/237814.237866](https://doi.org/10.1145/237814.237866)
- <a id="bib-rfc8391"></a>Hülsing, A., Butin, D., Gazdag, S., Rijneveld, J., &amp; Mohaisen, A. (2018). *XMSS: eXtended Merkle Signature Scheme*. IETF RFC 8391. [https://doi.org/10.17487/rfc8391](https://doi.org/10.17487/rfc8391)
- <a id="bib-jaques2020"></a>Jaques, S., Naehrig, M., Roetteler, M., &amp; Virdia, F. (2020). Implementing Grover oracles for quantum key search on AES and LowMC. *Advances in Cryptology – EUROCRYPT 2020*. [https://doi.org/10.1007/978-3-030-45724-2\_10](https://doi.org/10.1007/978-3-030-45724-2_10)
- <a id="bib-lamport1979"></a>Lamport, L. (1979). *Constructing Digital Signatures from a One Way Function*. [https://www.microsoft.com/en-us/research/publication/constructing-digital-signatures-one-way-function/](https://www.microsoft.com/en-us/research/publication/constructing-digital-signatures-one-way-function/)
- <a id="bib-merkle1989"></a>Merkle, R. C. (1989). A Certified Digital Signature. *Advances in Cryptology – CRYPTO ’89*, *435*, 218–238. [https://doi.org/10.1007/0-387-34805-0\_21](https://doi.org/10.1007/0-387-34805-0_21)
- <a id="bib-nist_pqc_criteria"></a>National Institute of Standards and Technology. (2016). *Submission Requirements and Evaluation Criteria for the Post-Quantum Cryptography Standardization Process*. Call for Proposals, Section 4.A.5 (Security Strength Categories). [https://csrc.nist.gov/CSRC/media/Projects/Post-Quantum-Cryptography/documents/call-for-proposals-final-dec-2016.pdf](https://csrc.nist.gov/CSRC/media/Projects/Post-Quantum-Cryptography/documents/call-for-proposals-final-dec-2016.pdf)
- <a id="bib-nist_fips205"></a>National Institute of Standards and Technology. (2024). *FIPS 205: Stateless Hash-Based Digital Signature Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.205](https://doi.org/10.6028/NIST.FIPS.205)

---

**← 上一页：** [第 13 章：格密码分析](../part-2-lattices/ch13-lattice-cryptanalysis) ｜ **下一页：** [第 15 章：多次签名](ch15-many-time-signatures) →

[返回部分索引](index) ｜ [返回总目录](../index)

*最后更新：Oct 21, 2026*
