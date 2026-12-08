---
title: Chapter-16-FORS-and-the-Stateless-Hypertree
parent: Part-3-Hash-Based-Signatures
---

# <a id="_top"></a>第 16 章：FORS 与无状态超树

[首页](../index) › [第三部分：基于哈希的签名](index) › 第 16 章：FORS 与无状态超树

## 本页目录

- [玩具参数下的 FORS](#fors-at-toy-parameters)
- [少次安全性与生日界](#few-time-security-and-the-birthday-bound)
- [超树层寻址](#hypertree-layer-addressing)
- [构建 FORS 与超树](#building-fors-and-hypertrees)
  - [教学参数下的 FORS](#fors-at-teaching-parameters)
  - [少次碰撞演示](#the-few-time-collision-demo)
  - [超树构造](#hypertree-construction)
  - [FORS 与超树如何结合](#how-fors-and-hypertrees-combine)
- [密码分析与已知攻击](#cryptanalysis-and-known-attacks)
  - [通过索引碰撞伪造 FORS](#fors-forgery-via-index-collision)
  - [FORS 树上的多目标原像](#multi-target-preimage-on-fors-trees)
  - [超树 WOTS+ 密钥重用](#hypertree-wots-key-reuse)
- [第三部分内部的权衡](#tradeoffs-inside-part-iii)
- [练习](#exercises)
- [参考文献](#references)

XMSS 在签名者用完叶子之前最多签名 $2^h$ 条消息（$h$ 为树高）。叶子计数器是该方案的运维负担：备份一个 XMSS 密钥，在签名后恢复它，恢复的副本就会重用某个 WOTS+ 叶子（第 15 章）。NIST 在 SP 800-208 §8.1 中的一致性要求通过不可导出的私钥和在经验证的硬件模块内持久推进叶子索引来应对这一点，但根本问题依然存在：有状态签名方案把密码学安全绑定到运维纪律上（Cooper et al., 2020）。

有两种思路可以消除计数器。第一，在消息层用 FORS（Forest of Random Subsets，随机子集森林）取代 WOTS+；FORS 是一种少次签名方案，它容忍有界重用，因为签名揭示的是其秘密值的一个随机选择，而非一个唯一的一次性密钥（Aumasson et al., 2020）。第二，用超树（一种由 WOTS+ 树构成的树）取代扁平默克尔树，使每个签名落在天文数字般巨大的叶子空间中的一个伪随机位置，而不是递增计数器（Bernstein et al., 2015）。二者结合，FORS 与超树产生了无状态的基于哈希的签名。代价是尺寸：SLH-DSA 签名从 7,856 字节到 49,856 字节不等（National Institute of Standards and Technology, 2024），而 XMSS-SHA2\_10\_256（树高 $h = 10$ 的 256 位输出参数集）为 2,500 字节（Hülsing et al., 2018, sec. 5.3.1）。

## <a id="fors-at-toy-parameters"></a>玩具参数下的 FORS

下面的 FORS 演示使用一个远小于任何 FIPS 205 参数集的玩具，并且“教学参数下的 FORS”一节的注释列出了其叶子、公钥和参数偏离 FIPS 205 之处。

FORS 存储 $k$ 棵独立的默克尔树，每棵建立在 $t$ 个秘密值之上，以每个值的哈希作为其叶子。要对消息签名，签名者对消息做哈希以提取 $k$ 个索引（每棵树一个，各自在 $\\{0, \ldots, t-1\\}$ 中），然后从每棵树揭示选定的秘密值及其认证路径。验证者把每个被揭示的值哈希进其叶子，从叶子和认证路径重建 $k$ 个树根，把根一起哈希，并将结果与公钥比较。

在 $k = 3$、$t = 4$、$n = 4$ 字节（为便于阅读将 SHA-256 截断到 4 字节）时，整个结构能放进一页。

```python
import hashlib


def sha_n(data, n=4):
    """SHA-256 truncated to n bytes."""
    return hashlib.sha256(data).digest()[:n]


seed = b"ch16-fors-toy"
k, t, n = 3, 4, 4


# Generate k lists of t secret values; each tree's leaves are their hashes.
all_secrets = []
all_trees = []
roots = b""
for j in range(k):
    secrets = []
    for i in range(t):
        sk = sha_n(seed + b"fors" + j.to_bytes(4, "big") + i.to_bytes(4, "big"), n)
        secrets.append(sk)
    all_secrets.append(secrets)


    # Merkle tree: 1-indexed flat array, same layout as Chapter 14.
    tree = [b""] * (2 * t)
    for i, sk in enumerate(secrets):
        tree[t + i] = sha_n(sk, n)  # the leaf is F(secret), never the secret
    for i in range(t - 1, 0, -1):
        tree[i] = sha_n(tree[2 * i] + tree[2 * i + 1], n)
    all_trees.append(tree)
    roots += tree[1]


pk = sha_n(roots, n)
print(f"Tree 0 root: {all_trees[0][1].hex()}")
# ==> Tree 0 root: 8a6b98ad
print(f"Tree 1 root: {all_trees[1][1].hex()}")
# ==> Tree 1 root: c9a89a2e
print(f"Tree 2 root: {all_trees[2][1].hex()}")
# ==> Tree 2 root: 69143929
print(f"pk = {pk.hex()}")
# ==> pk = 969f73b4
```

本章打印的每个 Python 代码块同时也是配套仓库中的一个独立文件，位于 `chapter-code/ch16/` 下，每个代码块一个文件。[附录 C](../appendices/appendix-c-environment-setup) 介绍了克隆方式及其运行环境。

公钥是三个根拼接后的单个 4 字节哈希。签名需要从消息哈希中提取 $k = 3$ 个索引。每个索引需要 $\log_2 t = 2$ 位，因此签名者从 SHA-256(message) 的第一个字节读取 6 位：

```python
import hashlib


def sha_n(data, n=4):
    return hashlib.sha256(data).digest()[:n]


seed = b"ch16-fors-toy"
k, t, n = 3, 4, 4


# Regenerate the key material.
all_secrets = []
all_trees = []
roots = b""
for j in range(k):
    secrets = []
    for i in range(t):
        sk = sha_n(seed + b"fors" + j.to_bytes(4, "big") + i.to_bytes(4, "big"), n)
        secrets.append(sk)
    all_secrets.append(secrets)
    tree = [b""] * (2 * t)
    for i, sk in enumerate(secrets):
        tree[t + i] = sha_n(sk, n)
    for i in range(t - 1, 0, -1):
        tree[i] = sha_n(tree[2 * i] + tree[2 * i + 1], n)
    all_trees.append(tree)
    roots += tree[1]
pk = sha_n(roots, n)


# Extract k=3 indices from the message hash.
message = b"test FORS"
digest = hashlib.sha256(message).digest()
indices = []
for idx_i in range(k):
    shift = 6 - idx_i * 2
    val = (digest[0] >> shift) & 0x03
    indices.append(val)
print(f"Indices: {indices}")
# ==> Indices: [3, 0, 1]


# Sign: reveal the selected secret value and its auth path from each tree.
sig = []
for j in range(k):
    secret = all_secrets[j][indices[j]]
    node = t + indices[j]
    path = []
    for _ in range(2):  # depth = log2(t) = 2
        path.append(all_trees[j][node ^ 1])
        node //= 2
    sig.append((secret, path))
    print(f"Tree {j}: secret[{indices[j]}] = {secret.hex()}")
# ==> Tree 0: secret[3] = 176ff120
# ==> Tree 1: secret[0] = 9c88ece5
# ==> Tree 2: secret[1] = fe0e9264


# Verify: hash each revealed secret into its leaf, then climb the auth path.
recon_roots = b""
for j in range(k):
    current = sha_n(sig[j][0], n)
    idx = indices[j]
    for sib in sig[j][1]:
        if idx % 2 == 0:
            current = sha_n(current + sib, n)
        else:
            current = sha_n(sib + current, n)
        idx //= 2
    recon_roots += current


recon_pk = sha_n(recon_roots, n)
print(recon_pk == pk)
# ==> True
```

验证者看到 $k$ 个秘密值，每棵树一个，并且绝不会看到它没有请求的秘密：认证路径由叶子哈希和内部节点构成，因此被揭示位置的兄弟节点隐藏在一次哈希之后。如果秘密本身就是默克尔叶子，那么路径的第一个元素就会是相邻的秘密，一次签名就会覆盖全部目标的 $(2/t)^k$，而非 $(1/t)^k$。每棵树贡献一个被揭示的秘密值和一条 2 节点的认证路径，因此在这些玩具参数下签名总计 $3 \times (4 + 2 \times 4) = 36$ 字节。

下图展示 $k = 3$、$t = 4$ 的一个 FORS 实例。每棵树有 4 个叶子，每个叶子是一个秘密值的哈希，并具有深度为 2 的默克尔结构。被签名的索引（每棵树一个）用青色高亮。认证路径上的兄弟节点用琥珀色高亮。三个根汇入一次哈希以产生公钥。

![FORS 签名操作](../figures/ch16-fig1.svg)

*图 16.1. $k = 3$、$t = 4$ 的 FORS。消息哈希提取三个索引，每棵树一个。每个被签名的叶子（青色）贡献其认证路径（琥珀色）。三个根馈入一次哈希以产生 FORS 公钥，验证者通过把每个被揭示的秘密哈希进其叶子并沿路径向上攀爬来重建该公钥。*

## <a id="few-time-security-and-the-birthday-bound"></a>少次安全性与生日界

FORS 不是一次性的。用同一个 FORS 密钥签名两次会揭示第二组 $k$ 个秘密值，它们来自相同的 $k$ 棵树。如果两条消息在某棵给定的树中选择了相同索引，签名者两次揭示同一个秘密值，不会泄露新信息。一旦目标消息的 $k$ 个选定索引都落在其树已揭示的集合中，对手就能伪造该目标，而这些索引可能来自若干不同的早期签名，而不是来自某一条匹配的消息。

有两种不同的量可以描述这一点，它们很容易混淆。第一个是重复抽取的生日计数。在一个有 $k$ 棵树、每棵 $t$ 个叶子的 FORS 实例上签名 $q$ 次之后，由期望的线性性，单棵树中碰撞索引*对*的期望数为 $\binom{q}{2}/t$，因此跨 $k$ 棵树为：

$$
E_q = \frac{k\binom{q}{2}}{t} = \frac{k\,q(q-1)}{2t} \approx \frac{k q^2}{2t}
$$

马尔可夫不等式用同一个量界定实例中任意位置至少出现一次重复抽取的概率，$\Pr[\text{any repeat}] \leq E_q$。在 $q^2$ 近似下，它在 $q = \sqrt{t/k}$ 时达到 $1/2$（$k = 6$、$t = 16$ 时约为 $1.63$）。重复抽取不是伪造：它只是重新揭示签名者已经暴露过的秘密值。

在简化的随机目标模型中，支配伪造的量是每棵树中其秘密值已被签名揭示的*不同*索引数。令 $U_j$ 为 $q$ 次签名后树 $j$ 中被揭示的不同索引数。给定索引被全部 $q$ 次签名错过的概率为 $(1 - 1/t)^q$，因此：

$$
\mathbb{E}[U_j] = t\left(1 - \left(1 - \tfrac{1}{t}\right)^{q}\right)
$$

随机目标摘要能仅凭已揭示材料被伪造，当且仅当其选定索引落在每棵树的已揭示集合中。以 $U_j$ 为条件，该概率为 $\prod_{j} U_j / t$。取期望后得到：

$$
P_{\text{forgery}} \approx \left(1 - \left(1 - \tfrac{1}{t}\right)^{q}\right)^{k} \approx \left(1 - e^{-q/t}\right)^{k}
$$

当 $q \ll t$ 时，它退化为 $(q/t)^k$，即密码分析文献通常引用的简单界，仅在 $q$ 相对于 $t$ 保持很小时有效。在教学参数 $k = 6$、$t = 16$ 下，两种形式很快分离：

| $q$ | 占用率 $(1 - (1 - 1/t)^{q})^{k}$ | 小 $q$ $(q/t)^{k}$ |
| --- | --- | --- |
| 3 | $2.97 \times 10^{-5}$ | $4.35 \times 10^{-5}$ |
| 10 | $0.012$ | $0.060$ |
| 16 | $0.071$ | $1.000$ |
| 20 | $0.145$ | $3.815$ |

在 $q = t = 16$ 时，占用率形式给出约十四分之一，而非必然，而小 $q$ 形式已经达到恰好 1。到 $q = 20$，它已超过 1 并失去意义，而下一小节的演示测得确定性覆盖率为 $0.1246$，约八分之一。

SLH-DSA 生产参数使 $q$ 远低于 $t$：SLH-DSA-128s 有 $k = 14$ 和 $t = 2^{a} = 4{,}096$，其中 $a = 12$，因此对于任何现实的每实例 $q$，$(1 - e^{-q/t})^{14}$ 都可忽略（National Institute of Standards and Technology, 2024）。完整的 SLH-DSA EUF-CMA 论证还覆盖自适应消息选择、目标总数，以及 $H_{\text{msg}}$（下文“FORS 与超树如何结合”中定义的消息哈希）的性质。FIPS 205 §11 陈述了安全目标和 $2^{64}$ 条消息的界，并把论证本身交给研究文献（National Institute of Standards and Technology, 2024）。第 18 章依据这些来源展开该形式化模型。

## <a id="hypertree-layer-addressing"></a>超树层寻址

总高度为 $h$、具有 $d$ 层的超树，其子树高度为 $h' = h / d$。每棵子树是一棵标准的、含 $2^{h'}$ 个 WOTS+ 叶子的默克尔树（Hülsing, 2013; Merkle, 1989）。

第 $d - 1$ 层（顶层）有一棵子树。其根就是超树公钥。第 $d - 2$ 层有 $2^{h'}$ 棵子树。每个下层树的根由上一层的一个 WOTS+ 密钥签名。对应的上层默克尔叶子是该签名密钥的压缩 WOTS+ 公钥，而非下层根本身。一般而言，第 $j$ 层有 $2^{(d - 1 - j) \cdot h'}$ 棵子树。叶子位置总数为 $2^h = 2^{d \cdot h'}$。

在 $d = 2$、$h' = 4$ 时：总高度为 8，有 $2^8 = 256$ 个叶子位置。底层有 $2^4 = 16$ 棵子树，每棵 16 个 WOTS+ 叶子。顶层有 1 棵含 16 个 WOTS+ 叶子的子树。WOTS+ 密钥对总计：$16 \times 16 + 16 = 272$。

SLH-DSA 将超树位置随机化与 FORS 结合，以去除 XMSS 和 LMS 所需的每签名者计数器。消息哈希函数接收消息和一个每签名随机化因子，产生超树叶子位置，从而产生该位置处的 FORS 实例。签名者不维护也不同步叶子计数器，即使签名由同一私钥的独立副本产生也是如此（National Institute of Standards and Technology, 2024）。因此区块链签名者可以运行各自独立的种子而无需任何协调层。第七部分展开 L1 签名迁移，其中 SLH-DSA-128s 是保守假设候选之一。

## <a id="building-fors-and-hypertrees"></a>构建 FORS 与超树

### <a id="fors-at-teaching-parameters"></a>教学参数下的 FORS

扩展到 $k = 6$、$t = 16$、$n = 32$（完整 SHA-256 输出）时，FORS 结构大到足以说明真实的权衡。

这些参数下的索引提取：每个索引需要 $\log_2 16 = 4$ 位，$k = 6$ 个索引需要 $6 \times 4 = 24$ 位，即 SHA-256 摘要中的 3 个字节。提取按 MSB 优先读取比特：

```python
import hashlib


def message_indices(message, k, t):
    """Extract k indices from SHA-256(message), each in {0, ..., t-1}."""
    lg_t = t.bit_length() - 1            # t is a power of two; no float log
    digest = hashlib.sha256(message).digest()
    indices = []
    bit_offset = 0
    for _ in range(k):
        value = 0
        for b in range(lg_t):
            cur = bit_offset + b
            by = cur // 8
            bi = 7 - (cur % 8)
            value = (value << 1) | ((digest[by] >> bi) & 1)
        indices.append(value)
        bit_offset += lg_t
    return indices


indices = message_indices(b"FORS example", 6, 16)
print(indices)
# ==> [10, 9, 6, 9, 13, 4]
print(f"Bits used: {6 * 4} of 256")
# ==> Bits used: 24 of 256
```

FORS 密钥生成产生 $k \times t = 96$ 个秘密值，把每个哈希为一个默克尔叶子，构建 $k = 6$ 棵默克尔树，并把它们的根一起哈希为单个 32 字节公钥：

```python
import hashlib


def sha(data):
    return hashlib.sha256(data).digest()


seed = b"ch16-fors-teach"
k, t, n = 6, 16, 32


roots_concat = b""
for j in range(k):
    secrets = []
    for i in range(t):
        sk = sha(seed + b"fors" + j.to_bytes(4, "big") + i.to_bytes(4, "big"))[:n]
        secrets.append(sk)
    tree = [b""] * (2 * t)
    for i, sk in enumerate(secrets):
        tree[t + i] = sha(sk)[:n]  # leaf = F(secret)
    for i in range(t - 1, 0, -1):
        tree[i] = sha(tree[2 * i] + tree[2 * i + 1])
    roots_concat += tree[1]


pk = sha(roots_concat)[:n]
print(f"pk: {pk.hex()[:16]}...")
# ==> pk: 5618a209f1b98db8...
print(f"Secret key: {k * t * n} bytes")
# ==> Secret key: 3072 bytes
print(f"Signature: {k * (n + 4 * n)} bytes")
# ==> Signature: 960 bytes
print(f"Public key: {n} bytes")
# ==> Public key: 32 bytes
```

签名为 $k \times (n + \log_2 t \times n) = 6 \times (32 + 4 \times 32) = 960$ 字节：六个被揭示的秘密值加上六条深度为 $\log_2 t = 4$ 的认证路径。

> **注意——本章的 FORS 叶子、公钥与参数在何处偏离 FIPS 205**
>
> 上面的叶子哈希是对秘密做裸 `sha_n`。SLH-DSA 用 PRF 派生秘密，并在位置地址下用可调函数 $F$ 对其做哈希，因此某一位置上的叶子不会成为在另一位置做同样猜测的目标（National Institute of Standards and Technology, 2024）。FIPS 205 还用一个在专用 FORS 根地址下的可调哈希调用 $T_k$，把 $k$ 个根压缩成 FORS 公钥；这既不是这里使用的普通拼接再哈希，也不是对根再做一棵默克尔树（National Institute of Standards and Technology, 2024）。第 17 章加入这两者。
>
> FIPS 205 的 SLH-DSA-128s（第 17 章）使用 $k = 14$、$a = 12$，因此 $t = 2^{12} = 4{,}096$，哈希输出为 $n = 16$ 字节（National Institute of Standards and Technology, 2024）。在其 SHA2 实例化 SLH-DSA-SHA2-128s 中，这些 16 字节输出是截断到 $n$ 的 SHA-256，消息摘要是 $m = 30$ 字节的 MGF1-SHA-256（National Institute of Standards and Technology, 2024）。本章的玩具为 $k = 3$、$t = 4$、$n = 4$，其教学实例为 $k = 6$、$t = 16$、$n = 32$。

### <a id="the-few-time-collision-demo"></a>少次碰撞演示

用同一个 FORS 密钥对多条消息签名会揭示更多索引。原始饱和计数会增长，但对伪造真正重要的量是每棵树中其秘密值已被揭示的*不同*索引数：

```python
import hashlib


def message_indices(message, k, t):
    lg_t = t.bit_length() - 1            # t is a power of two; no float log
    digest = hashlib.sha256(message).digest()
    indices = []
    bit_offset = 0
    for _ in range(k):
        value = 0
        for b in range(lg_t):
            cur = bit_offset + b
            by = cur // 8
            bi = 7 - (cur % 8)
            value = (value << 1) | ((digest[by] >> bi) & 1)
        indices.append(value)
        bit_offset += lg_t
    return indices


k, t = 6, 16
for q_max in [5, 10, 15, 20]:
    used = [set() for _ in range(k)]
    redundant = 0
    for q in range(1, q_max + 1):
        idxs = message_indices(f"msg-{q}".encode(), k, t)
        for j in range(k):
            if idxs[j] in used[j]:
                redundant += 1
            used[j].add(idxs[j])
    print(f"q={q_max:2d}: {redundant} redundant draws")
# ==> q= 5: 3 redundant draws
# ==> q=10: 18 redundant draws
# ==> q=15: 32 redundant draws
# ==> q=20: 52 redundant draws


# Distinct revealed indices per tree is what a reuse forgery needs, not the raw count.
k, t, q = 6, 16, 20
used = [set() for _ in range(k)]
for s in range(1, q + 1):
    for j, ix in enumerate(message_indices(f"msg-{s}".encode(), k, t)):
        used[j].add(ix)
distinct = [len(u) for u in used]
print(f"distinct indices/tree at q={q}: {distinct}")
# ==> distinct indices/tree at q=20: [12, 11, 10, 12, 12, 11]
coverage = 1.0
for u in distinct:
    coverage *= u / t
print(f"random-target coverage = {coverage:.4f}")
# ==> random-target coverage = 0.1246
occ = (1 - (1 - 1 / t) ** q) ** k
print(f"occupancy estimate = {occ:.4f}")
# ==> occupancy estimate = 0.1451
print(f"small-q (q/t)^k = {(q / t) ** k:.4f}")
# ==> small-q (q/t)^k = 3.8147
```

该循环统计冗余抽取：每当一次签名抽取了在该树中已被揭示的索引。这是饱和计数，不是生日对计数 $E_q$，也不是伪造概率。冗余抽取会重新揭示签名者已经暴露的秘密值。在 $q = 20$ 时，六棵树只有 $[12, 11, 10, 12, 12, 11]$ 个不同的已揭示索引，而非全部 16 个。随机目标覆盖率 $\prod_j U_j/t \approx 0.1246$ 与占用率估计 $(1 - (1 - 1/t)^{q})^{k} \approx 0.1451$ 相符，而小 $q$ 形式 $(20/16)^6 \approx 3.81$ 已超出其有效范围，在此没有意义。在 $q = t$ 时伪造并非必然：$q = 16$ 时的占用率估计约为 $0.071$（约十四分之一），远低于上面 $q = 20$ 的覆盖率（约 $0.1246$，约八分之一）。SLH-DSA 的 $t = 4{,}096$ 使现实的重复使用水平下每实例的真实概率保持可忽略。

### <a id="hypertree-construction"></a>超树构造

超树用 $d$ 层较小默克尔子树的堆叠取代 XMSS 的单棵默克尔树。每棵子树高度为 $h' = h/d$，其 $2^{h'}$ 个叶子保存经 L-tree 压缩的 WOTS+ 公钥，与第 15 章完全一样。底层包含许多这样的子树。每棵子树的根由上一层的一个 WOTS+ 密钥签名。顶层只有一棵子树，其根就是超树的公钥。

> **注意——教学超树在何处偏离 FIPS 205**
>
> 这里构建的超树为保持连续性而沿用第 15 章的 L-tree。FIPS 205 SLH-DSA 不使用 RFC 8391 的 L-tree。它用一个带地址的可调哈希调用 $T_{\text{len}}(\text{PK.seed}, \text{ADRS}, \cdot)$ 直接压缩 $\text{len}$ 个 WOTS+ 公开链值，第 17 章采用这种形式（National Institute of Standards and Technology, 2024）。

在 $d = 2$ 层、$h' = 4$ 时：

- 底层（第 0 层）有 $2^4 = 16$ 棵子树，每棵包含 $2^4 = 16$ 个 WOTS+ 叶子。
- 顶层（第 1 层）有 1 棵含 16 个 WOTS+ 叶子的子树。顶层子树中位置 $j$ 处的 WOTS+ 密钥签署底部子树 $j$ 的根。
- 顶层根是超树公钥。
- WOTS+ 密钥对总计：$16 \times 16 + 16 = 272$。

要在超树中叶子索引 $u$ 处对消息签名：

- 把 $u$ 分解为两个 $h'$ 位的部分。低 $h' = 4$ 位选择底部子树内的叶子。接下来的 $h'$ 位选择哪棵底部子树（等价地，顶层子树中的哪个叶子）。
- 在底层：用选定的 WOTS+ 密钥对消息签名，产生底部子树内的认证路径。
- 在顶层：“消息”是底部子树的根。用相应的 WOTS+ 密钥对其签名，产生顶层子树内的认证路径。

下图展示 $d = 2$、$h' = 4$ 的超树。顶层有一棵含 16 个 WOTS+ 叶子的子树。每个顶层叶子都是一个 WOTS+ 密钥的压缩公钥，该密钥签署某棵底层子树（同样含 16 个 WOTS+ 叶子）的根。穿过两层的签名路径被高亮：底层对消息签名，顶层对底部子树的根签名。

![两层超树](../figures/ch16-fig2.svg)

*图 16.2. $d = 2$、$h' = 4$ 的两层超树。顶层子树中的 WOTS+ 密钥 $j$ 签署底部子树 $j$ 的根；底部子树中的 WOTS+ 密钥 $i$ 签署消息。验证沿两层向上走到公钥。*

签名包含 $d = 2$ 层，每层由一个 WOTS+ 签名和一条默克尔认证路径组成。验证者通过把每条链补全到端点，从签名中恢复每个 WOTS+ 公钥（如第 15 章的 WOTS+ 验证那样），然后对恢复的公钥做 L-tree 压缩以获得叶子哈希。

```python
import hashlib


# Hypertree size computation at d=2, h'=4, w=16, n=32.
# FIPS 205 forbids floating point in SLH-DSA implementations, so ell is
# computed with integer arithmetic only.
d, h_prime, w, n = 2, 4, 16, 32


lg_w = w.bit_length() - 1               # w is a power of two
ell_1 = (8 * n + lg_w - 1) // lg_w      # ceil(8n / lg_w)
max_c = ell_1 * (w - 1)
ell_2 = 1
capacity = w
while capacity <= max_c:
    ell_2 += 1
    capacity *= w
ell = ell_1 + ell_2


total_leaves = 1 << (d * h_prime)
print(f"Total leaf positions: {total_leaves}")
# ==> Total leaf positions: 256


wots_sig_bytes = ell * n
auth_path_bytes = h_prime * n
layer_sig = wots_sig_bytes + auth_path_bytes
print(f"WOTS+ signature: {ell} chains * {n} B = {wots_sig_bytes} B")
# ==> WOTS+ signature: 67 chains * 32 B = 2144 B
print(f"Auth path: {h_prime} nodes * {n} B = {auth_path_bytes} B")
# ==> Auth path: 4 nodes * 32 B = 128 B


total_sig = d * layer_sig
print(f"Hypertree signature: {d} layers * {layer_sig} B = {total_sig} B")
# ==> Hypertree signature: 2 layers * 2272 B = 4544 B
```

每层贡献 2,272 字节：一个 2,144 字节的 WOTS+ 签名加上一条 128 字节的认证路径。在这些教学参数下，超树签名总计 $2 \times 2{,}272 = 4{,}544$ 字节。WOTS+ 公钥不会被传输。验证者通过从签名值补全每条链来派生它们，然后对结果做 L-tree 压缩以获得默克尔叶子哈希。

验证从底层向上行进。在每一层，验证者：

- 从签名值补全每条 WOTS+ 链到端点，恢复 WOTS+ 公钥。
- 对恢复的公钥做 L-tree 压缩成单个叶子哈希。
- 验证从叶子哈希到子树根的默克尔认证路径。
- 把子树根用作下一层的“消息”。

最终的子树根必须与公开的超树公钥匹配。若匹配，则签名有效。

### <a id="how-fors-and-hypertrees-combine"></a>FORS 与超树如何结合

SLH-DSA（FIPS 205）在超树的每个叶子位置派生一个 FORS 密钥对（National Institute of Standards and Technology, 2024）。超树位置不是被选择并存储的。签名者和验证者都计算 $\text{digest} = H_{\text{msg}}(R, \text{PK.seed}, \text{PK.root}, M)$，并将其拆分为 FORS 消息摘要、超树树索引和叶子索引。签名者从 SK.seed 派生该位置处的 FORS 和 WOTS+ 秘密值，用 FORS 对消息签名，并在每一层用 WOTS+ 把 FORS 公钥向上认证穿过超树。

签名包含三个字段：

- 消息随机化因子 $R$（$n$ 字节）
- FORS 签名（$k$ 个被揭示的秘密值和认证路径）
- 超树签名（$d$ 层 WOTS+ 签名和默克尔认证路径）

没有计数器。没有状态。位置是 $R$ 和消息的函数。验证者重算它，关于它的任何东西都不会被传输。两个签名在相同位置上碰撞的概率约为 $q(q-1)/(2 \cdot 2^h)$，在普通签名量级下很小。SLH-DSA 并不假设它不发生：FIPS 205 设计其标准参数集，使每个密钥在最多 $2^{64}$ 次签名内保持 EUF-CMA 安全。因此重复的 FORS 位置由 FORS 的少次界吸收，而不是被视为不可能（National Institute of Standards and Technology, 2024）。碰撞会重用同一个 FORS 密钥对（确定性派生），因此适用的是少次界，而不是一次性破解。

最初的 SPHINCS 构造（Bernstein et al., 2015）使用 HORST（HORS with trees）而非 FORS。HORST 在 HORS 密钥的叶子值之上构建一棵二叉哈希树，把公钥从 $t$ 个哈希值缩小为一个，代价是每个被揭示秘密值都要带一条认证路径（Bernstein et al., 2015）。

SPHINCS+ 用 FORS 取代 HORST，因为 HORS 和 HORST 容许弱消息。它们的 $k$ 个索引都从同一组秘密值中选择，因此索引重复的消息揭示的秘密更少，极端情况下整个签名只需要一个秘密。FORS 给每个索引各自独立的秘密集合，因此 $k$ 个重复索引仍然需要 $k$ 个不同的秘密值。这种增强的安全性使 $k$ 和 $t$ 得以重新选择，而重新选择的参数使签名比 HORST 更小，尽管 FORS 构建的是 $k$ 棵树而非一棵（Aumasson et al., 2020）。

FIPS 205 将 SPHINCS+ 标准化为 SLH-DSA。它只把 FORS 和超树定义为内部组件。二者都不是获批的独立签名方案，本章中独立的 FORS 和超树是教学用的（National Institute of Standards and Technology, 2024）。第 17 章实现 FIPS 205 中完整的 SLH-DSA 构造。

## <a id="cryptanalysis-and-known-attacks"></a>密码分析与已知攻击

### <a id="fors-forgery-via-index-collision"></a>通过索引碰撞伪造 FORS

对手的目标是一条签名者未曾签名的消息 $m^{\ast}$，其 $k$ 个 FORS 索引中的每一个都落在对应树中由早先签名揭示了秘密值的索引集合内，这些索引可能来自若干不同的早期签名。手握这些秘密值及其认证路径，对手就能为 $m^{\ast}$ 组装出一个有效签名。

在教学参数（$k = 6$、$t = 16$）下，每实例伪造概率是占用率形式 $(1 - (1 - 1/t)^{q})^{6}$，其小 $q$ 近似为 $(q/16)^6$。签名 $q = 10$ 次后，占用率值约为 $0.012$；小 $q$ 形式则高估到约 $0.060$。单棵树匹配还不够；$k$ 棵树中的每一棵都必须已经暴露目标索引。

SLH-DSA-128s 使用 $k = 14$、$a = 12$、$t = 4{,}096$。每个超树位置派生自己的 FORS 密钥对。SLH-DSA-128s 有 $h = 63$，因此在完整的 $2^{64}$ 次签名设计上限下，平均占用约为每个超树位置两次签名。位置重用是真实存在的，并未被假设消除。少次分析将其吸收：即使在某一个实例上 $q = 16$，小 $q$ 界为 $(16/4096)^{14} = (2^{-8})^{14} = 2^{-112}$，占用率形式则更小。SLH-DSA-256s 使用 $k = 22$ 和 $t = 16{,}384$（$a = 14$）（National Institute of Standards and Technology, 2024）。在这些参数下，FORS 伪造在计算上不可行。

### <a id="multi-target-preimage-on-fors-trees"></a>FORS 树上的多目标原像

每个 FORS 签名暴露 $k$ 个秘密值、它们的 $k$ 个叶子哈希，以及 $k \times \log_2 t$ 个认证路径节点。一个 FORS 实例总共有 $k \cdot t$ 个叶子值，每个都是哈希输出。求逆其中之一即可得到原像，验证者会接受它代替某棵树缺失的秘密。这只是对目标计数的直觉，并非完整伪造。一次伪造仍然需要在 $k$ 棵树中的每一棵里都有一个可用的选定值和匹配的认证路径，外加 FORS 公钥之上一条完好的超树链。

多目标攻击面也比单个实例更宽。在整个 $2^{h}$ 位置结构中，每个 FORS 叶子、FORS 内部节点、WOTS+ 链步和树节点都是一次单独的、域分离（带 ADRS 标记）的哈希调用。域分离防止一次成功的原像或碰撞被跨角色或跨位置重用，这消除了目标计数的放大，而不是为其设界。SPHINCS+ 对区分函数多目标第二原像抗性的通用界与目标数量无关（Aumasson et al., 2020）。FIPS 205 把这项工作交给 ADRS，对 $F$、$H$ 和 $T_\ell$ 的每次调用使用不同地址（National Institute of Standards and Technology, 2024）。参数搜索仍需要吸收的是签名查询和构造损失，而不是树中哈希目标的数量。

域分离值多少，可以通过追问没有它的构造要付出什么来衡量。如果那些值中的每一个都能通过同一个未加可调处理的哈希函数到达，损失的一阶估计为 $\log_2(k \cdot t)$ 比特。在 $k = 6$、$t = 16$ 时为 $\log_2(96) \approx 6.6$ 比特，在教学参数 $n = 32$ 下把经典原像安全性从 $2^{256}$ 降到约 $2^{249}$。在 SLH-DSA-128s 的形态（$k = 14$、$t = 4{,}096$）下为 $\log_2(57{,}344) \approx 15.8$ 比特，面对 128 位哈希输出，这会把原像查询计数降到其类别名称所对应的 128 位数字以下。ADRS 正是 SLH-DSA 不付出这一代价的原因（National Institute of Standards and Technology, 2024）。第 18 章在六个 FIPS 205 SHA-2 参数集上推演这一反事实。

### <a id="hypertree-wots-key-reuse"></a>超树 WOTS+ 密钥重用

在 SLH-DSA 中，两条消息可能映射到同一个超树位置。某个位置的 FORS 密钥对和超树结构由 SK.seed 和 PK.seed 固定，因此在重复的位置上，超树 WOTS+ 密钥两次都认证同一个 FORS 公钥和相同的下层根。它们签署相同的输入，因此不会暴露新的 WOTS+ 链值。这是安全的：WOTS+ 的一次性安全要求一个密钥只签一个值，而这里它两次签署同一个值。

只有该位置处的 FORS 实例签署两条不同的消息，而 FORS 在设计上容忍有界重用。上文占用率分析中的少次界适用，依赖消息的重用负担被完全推给 FORS。

## <a id="tradeoffs-inside-part-iii"></a>第三部分内部的权衡

- Lamport + Merkle（第 14 章）：8,192 字节的 Lamport 一次性签名（256 个被揭示值）。第 14 章验证的完整默克尔签名还携带 16,384 字节的 Lamport 公钥和认证路径，在 $d = 20$ 时为 25,216 字节。有状态。构造最简单，签名最大。
- WOTS+ + XMSS（第 15 章）：树高 $h = 10$ 时签名为 2,500 字节。有状态。通过哈希链相比 Lamport 约压缩 4 倍。
- 独立 FORS（第 16 章，$k = 6$、$t = 16$）：960 字节签名。少次。无状态，但每个密钥限于有界次数的签名。
- 超树（第 16 章，$d = 2$、$h' = 4$）：4,544 字节签名。自身不需要计数器，但这只是因为 SLH-DSA 把位置交给它：$H_{\text{msg}}$ 覆盖 $2^h \geq 2^{63}$ 个位置，由 FORS 吸收重复。在 256 个位置时，随机选择约 19 次签名后就会重复，而一次重复会使某个底层 WOTS+ 密钥签署两条消息。比 XMSS 大，因为 $d$ 层中的每一层都贡献一个完整的 WOTS+ 签名和认证路径。
- SLH-DSA（第 17 章）：依据参数集，从 7,856 字节到 49,856 字节不等（National Institute of Standards and Technology, 2024）。无状态。安全性论证完全归约为哈希函数性质，不含格或数论假设。

消除叶子计数器的代价是签名尺寸。第 17 章针对典型的 SLH-DSA-128s 和 SLH-DSA-128f 参数集讨论尺寸与无状态性之间的权衡，并指出每种选择适合的运营场景（TLS 服务器、云 HSM、固件签名器）。

## <a id="exercises"></a>练习

1. **FORS 索引提取。** 计算字符串 `"exercise"` 的 SHA-256，并在 $t = 16$ 下提取 6 个索引（每个索引 4 位）。以二进制展示摘要的前 3 个字节，并指出六个 4 位分组。
2. **FORS 碰撞阈值。** 对于 SLH-DSA-128s 参数 $k = 14$、$t = 4{,}096$，计算使任意树碰撞概率的马尔可夫界超过 0.5 的签名数 $q$。使用公式 $P \leq q^2 k / (2t)$。给出连续阈值以及高于它的第一个整数 $q$。
3. **超树签名大小。** 计算 $d = 3$、$h' = 5$、$w = 16$、$n = 32$ 时完整超树签名大小（WOTS+ 签名 + 认证路径）。把计算分解为每层的组成部分。
4. **为什么底部用 FORS？** SLH-DSA 在消息层使用 FORS 而非 WOTS+。假设底层改用 WOTS+，并且两条消息碰巧映射到同一个随机叶子索引 $r$。解释对手会学到什么，以及为什么这比 FORS 情形更糟。
5. **验证方向。** SLH-DSA 从底层向上验证超树。验证者能否改为从顶层向下进行？解释验证者在每一步拥有什么信息，以及自顶向下验证是否可行。

这些练习的详细解答与编辑注释见[附录 D 第 16 章](../appendix-d-solutions/ch16)。另有重构建而非阅读的独立路径。`exercises/ch16-fors` 包交付时已实现 FORS，因为本章打印了它，并把三个超树例程留成桩，本章只在正文中讲解这些例程但从未构建它们。运行 `PQC_IMPL=exercises pytest tests/ch16`，将你的版本与证明参考实现的测试套件对照评分。

## <a id="references"></a>参考文献

- <a id="bib-bernsteinhulsingkolbletal2019"></a>Aumasson, J.-P., Bernstein, D. J., Beullens, W., Dobraunig, C., Eichlseder, M., Fluhrer, S., Gazdag, S.-L., Hülsing, A., Kampanakis, P., Kölbl, S., Lange, T., Lauridsen, M. M., Mendel, F., Niederhagen, R., Rechberger, C., Rijneveld, J., Schwabe, P., &amp; Westerbaan, B. (2020). *SPHINCS+: Submission to the NIST Post-Quantum Cryptography Standardization Process*. NIST PQC Round 3 submission; SPHINCS+ specification v3, 1 October 2020. [https://sphincs.org/data/sphincs+-round3-specification.pdf](https://sphincs.org/data/sphincs+-round3-specification.pdf)
- <a id="bib-bernsteinhopwoodhulsingetal2015"></a>Bernstein, D. J., Hopwood, D., Hülsing, A., Lange, T., Niederhagen, R., Papachristodoulou, L., Schneider, M., Schwabe, P., &amp; Wilcox-O’Hearn, Z. (2015). SPHINCS: Practical Stateless Hash-Based Signatures. *Advances in Cryptology – EUROCRYPT 2015*, *9056*, 368–397. [https://doi.org/10.1007/978-3-662-46800-5\_15](https://doi.org/10.1007/978-3-662-46800-5_15)
- <a id="bib-nist_sp800_208"></a>Cooper, D., Apon, D., Dang, Q., Davidson, M., Dworkin, M., &amp; Miller, C. (2020). *Recommendation for Stateful Hash-Based Signature Schemes*. NIST Special Publication 800-208. [https://doi.org/10.6028/nist.sp.800-208](https://doi.org/10.6028/nist.sp.800-208)
- <a id="bib-huelsing2013"></a>Hülsing, A. (2013). W-OTS+ – Shorter Signatures for Hash-Based Signature Schemes. *Progress in Cryptology – AFRICACRYPT 2013*, *7918*, 173–188. [https://doi.org/10.1007/978-3-642-38553-7\_10](https://doi.org/10.1007/978-3-642-38553-7_10)
- <a id="bib-rfc8391"></a>Hülsing, A., Butin, D., Gazdag, S., Rijneveld, J., &amp; Mohaisen, A. (2018). *XMSS: eXtended Merkle Signature Scheme*. IETF RFC 8391. [https://doi.org/10.17487/rfc8391](https://doi.org/10.17487/rfc8391)
- <a id="bib-merkle1989"></a>Merkle, R. C. (1989). A Certified Digital Signature. *Advances in Cryptology – CRYPTO ’89*, *435*, 218–238. [https://doi.org/10.1007/0-387-34805-0\_21](https://doi.org/10.1007/0-387-34805-0_21)
- <a id="bib-nist_fips205"></a>National Institute of Standards and Technology. (2024). *FIPS 205: Stateless Hash-Based Digital Signature Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.205](https://doi.org/10.6028/NIST.FIPS.205)

---

**← 上一页：** [第 15 章：多次签名](ch15-many-time-signatures) ｜ **下一页：** [第 17 章：从零实现 SLH-DSA（FIPS 205）](ch17-slh-dsa-fips-205) →

[返回部分索引](index) ｜ [返回总目录](../index)

*最后更新：Oct 21, 2026*
