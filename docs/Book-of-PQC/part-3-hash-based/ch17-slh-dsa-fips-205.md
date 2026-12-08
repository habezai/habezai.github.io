---
title: Chapter-17-SLH-DSA-from-Scratch-(FIPS-205)
parent: Part-3-Hash-Based-Signatures
---

# <a id="_top"></a>第 17 章：从零实现 SLH-DSA（FIPS 205）

[首页](../index) › [第三部分：基于哈希的签名](index) › 第 17 章：从零实现 SLH-DSA（FIPS 205）

## 本页目录

- [ADRS 与可调哈希函数](#adrs-and-tweakable-hash-functions)
  - [地址结构](#the-address-structure)
  - [压缩 ADRS](#compressed-adrs)
  - [可调哈希函数](#tweakable-hash-functions)
- [逐步构建 SLH-DSA](#building-slh-dsa-step-by-step)
  - [带 ADRS 的 WOTS+](#wots-with-adrs)
  - [带 ADRS 与 F 函数分离的 FORS](#fors-with-adrs-and-f-function-separation)
  - [超树](#the-hypertree)
  - [完整的 SLH-DSA 签名](#full-slh-dsa-signing)
  - [外部接口：纯模式与预哈希](#the-external-interface-pure-and-pre-hash)
  - [FIPS 205 参数集与签名大小](#fips-205-parameter-sets-and-signature-sizes)
- [玩具参数下的 SLH-DSA](#slh-dsa-at-toy-parameters)
- [密码分析与已知攻击](#cryptanalysis-and-known-attacks)
  - [多目标原像攻击](#multi-target-preimage-attacks)
  - [Grover 算法与哈希安全性](#grovers-algorithm-and-hash-security)
  - [类别 3 和 5 的哈希函数拆分](#hash-function-split-for-categories-3-and-5)
- [第三部分内部的权衡](#tradeoffs-inside-part-iii)
  - [应用：区块链交易](#applications-blockchain-transactions)
- [练习](#exercises)
- [参考文献](#references)

第 16 章构建 FORS 时只用了裸的 SHA-256 调用：构成其叶节点、默克尔节点和公钥的哈希，都仅对各自的数据调用同一个 `sha_n()` 函数。用于在位置 $(j, i)$ 派生 FORS 叶节点的哈希，与在另一位置或另一子树中使用的哈希无法区分，因为唯一的差别只是输入的数据。FIPS 205 通过两项新增内容弥补了这一缺陷（National Institute of Standards and Technology, 2024b）。第一，32 字节的地址结构（ADRS）编码了每一次依赖地址的哈希调用的精确位置。第二，可调哈希函数把 ADRS 作为调节参数（tweak），于是同一取值位于两个不同位置时，会作为两个不同的输入进入哈希。

其结果就是 SLH-DSA：一个由 NIST 于 2024 年 8 月标准化的无状态、仅基于哈希的数字签名方案。其构造与第 16 章中“FORS 位于超树底部”的架构相同，只是每一层都加入了域分离。SLH-DSA 的安全性依赖于原像抗性及相关的哈希函数性质，第 18 章对此作了精确陈述（National Institute of Standards and Technology, 2024b, sec. 1.1）。

下图展示了 SLH-DSA 签名的各个组成部分。消息从顶部进入，经过 $\mathbf{H}_{msg}$ 产生 FORS 摘要以及树/叶索引，随后 FORS 在选定位置对摘要签名。FORS 公钥向上经过 $d$ 层超树完成认证，每一层贡献一个 WOTS+ 签名和一条默克尔认证路径。ADRS 标注显示了每一层当前生效的类型。

![SLH-DSA 签名的组成部分。](../figures/ch17-fig1.svg)

*图 17.1. SLH-DSA 签名的组成部分。`H_msg` 产生 FORS 摘要、树索引和叶索引。FORS 对摘要签名。FORS 公钥经过 `d` 层超树完成认证，每一层贡献一个 WOTS+ 签名和一条默克尔路径。*

## <a id="adrs-and-tweakable-hash-functions"></a>ADRS 与可调哈希函数

开篇的说法是，地址把同一取值在两个位置上变成两个不同的哈希输入；这可以通过在两个位置各调用一次 F 来检验。下面的代码块沿用开篇自己的例子，即一个 FORS 叶节点，用两种方式从同一取值计算索引 5 处的叶节点和索引 6 处的叶节点。第 16 章的叶哈希 `sha_n` 只接受该取值。本章的 F 还接受公共种子和一个地址，而代码块设置了地址的两个字段：类型 FORS\_TREE，以及树索引——在树高度为 0 时，树索引指明是哪一个叶节点。代码块之后的各小节会展开其余内容。

```python
import hashlib, struct


n = 16  # hash output bytes
pk_seed = bytes.fromhex("f1e2d3c4b5a6f7e8d9c0b1a2f3e4d5c6")
value = hashlib.sha256(b"one value").digest()[:n]


def sha_n(data):
    """Chapter 16's leaf hash: SHA-256 truncated to n bytes, and no other input."""
    return hashlib.sha256(data).digest()[:n]


def leaf_adrs(index):
    ad = bytearray(32)                     # layer, tree and keypair address 0
    struct.pack_into(">I", ad, 16, 3)      # type 3, FORS_TREE; tree height 0
    struct.pack_into(">I", ad, 28, index)  # tree index: which leaf
    return ad


def compress(ad):  # the 22 of the address's 32 bytes that F hashes
    return bytes([ad[3]]) + bytes(ad[8:16]) + bytes([ad[19]]) + bytes(ad[20:32])


def f_input(pk_s, ad, m):
    """What SHA-256 hashes inside F."""
    return pk_s + b"\x00"*(64-n) + compress(ad) + m


def tw_F(pk_s, ad, m):
    return hashlib.sha256(f_input(pk_s, ad, m)).digest()[:n]


# One value hashed into the leaf at index 5, and the same value at index 6
for index in (5, 6):
    ad = leaf_adrs(index)
    print(f"leaf {index}: sha_n {sha_n(value).hex()[:16]}...  "
          f"F {tw_F(pk_seed, ad, value).hex()[:16]}...")
in_5 = f_input(pk_seed, leaf_adrs(5), value)
in_6 = f_input(pk_seed, leaf_adrs(6), value)
print(f"F inputs differ: {in_5 != in_6}")
# ==> leaf 5: sha_n 821718ddb2e0d51e...  F 479205c2592aeadd...
# ==> leaf 6: sha_n 821718ddb2e0d51e...  F 78b2ea28bd060b80...
# ==> F inputs differ: True
```

本章打印的每个 Python 代码块，在配套仓库中同时也是 `chapter-code/ch17/` 下的一个独立文件，一个代码块对应一个文件。[附录 C](../appendices/appendix-c-environment-setup) 介绍了克隆方式以及它们运行的环境。

裸哈希对两个叶节点给出相同的输出，因为其输入中没有任何东西说明它正在计算哪个叶节点。F 的两个输入仅在树索引上不同。为不同位置使用不同输入正是 ADRS 所保证的：FIPS 205 对每个函数的每次调用都使用不同的地址（National Institute of Standards and Technology, 2024b, sec. 4.2）。两个不同的输出是观察到的结果，而非某种保证。

### ## <a id="the-address-structure"></a>地址结构

SLH-DSA 的六个哈希函数角色中，有四个——PRF、F、H 和 $\mathbf{T}_\ell$——在输入中包含一个 32 字节地址。ADRS 编码了所计算的值在整个树结构中的精确位置：哪一层超树、哪一棵子树、哪一个 WOTS+ 密钥、哪一条链，以及链中的哪一步（National Institute of Standards and Technology, 2024b）。两个消息哈希角色 $\mathbf{PRF}_{msg}$ 和 $\mathbf{H}_{msg}$ 不接受地址；下文的可调哈希函数小节会回到全部六个角色。

32 字节的布局（所有取值均为大端序）遵循 FIPS 205 第 4.2 节：

| 字节 | 字段 | 含义 |
| --- | --- | --- |
| 0 到 3 | 层地址 | 哪一层超树 |
| 4 到 15 | 树地址 | 该层内的哪一棵子树 |
| 16 到 19 | 类型 | 下文七种上下文之一 |
| 20 到 23 | 密钥对地址 | 哪一个 WOTS+ 或 FORS 密钥，或填充 |
| 24 到 27 | 链地址 | 或在 TREE 和 FORS\_TREE 下表示树高度 |
| 28 到 31 | 哈希地址 | 或在 TREE 和 FORS\_TREE 下表示树索引 |

七种类型取值为 WOTS\_HASH 0、WOTS\_PK 1、TREE 2、FORS\_TREE 3、FORS\_ROOTS 4、WOTS\_PRF 5 和 FORS\_PRF 6。

下图展示了 32 字节 ADRS 及其字节偏移，以及第 20 到 31 字节随类型而变的解释。图中展示了三种常见类型：WOTS\_HASH（链与哈希寻址）、TREE（高度与索引）和 FORS\_TREE（密钥对、高度与索引）。

![ADRS 字段布局。](../figures/ch17-fig2.svg)

*图 17.2. ADRS 的 32 字节字段布局。第 0 到 3 字节是层地址，4 到 15 字节是树地址，16 到 19 字节是类型，20 到 31 字节依上下文而定。下面三行展示了 WOTS\_HASH、TREE 和 FORS\_TREE 各自随类型而变的解释。*

设置类型字段会将第 20 到 31 字节（依上下文而定的字段）清零。这可以防止上一次哈希调用遗留的陈旧值泄漏到新的上下文中。

```python
import hashlib, struct


def new_adrs():
    return bytearray(32)


def set_type_clear(ad, v):
    struct.pack_into(">I", ad, 16, v)
    ad[20:32] = b"\x00" * 12


def set_kp(ad, v):
    struct.pack_into(">I", ad, 20, v)


ad = new_adrs()
set_kp(ad, 42)
print(f"Before set_type: kp = {struct.unpack_from('>I', ad, 20)[0]}")
set_type_clear(ad, 2)  # TREE
print(f"After set_type:  kp = {struct.unpack_from('>I', ad, 20)[0]}")
# ==> Before set_type: kp = 42
# ==> After set_type:  kp = 0
```

### ## <a id="compressed-adrs"></a>压缩 ADRS

对于 SHA2 参数集，FIPS 205 将 32 字节的 ADRS 压缩为 22 字节；SHAKE 参数集则保留完整的 32 字节地址。压缩形式保留第 3 字节（层地址的低有效字节）、第 8 到 15 字节（树地址）、第 19 字节（类型低有效字节）以及第 20 到 31 字节（依上下文而定的字段）。在 SHA2 构造中，PK.seed 与零填充填满第一个哈希压缩块；压缩后的 ADRS 与函数输入从下一块开始（National Institute of Standards and Technology, 2024b）。

### ## <a id="tweakable-hash-functions"></a>可调哈希函数

SLH-DSA 定义了六个哈希函数角色。其中四个——PRF、F、H 和 $\mathbf{T}_\ell$——把 ADRS 作为调节参数；$\mathbf{PRF}_{msg}$ 和 $\mathbf{H}_{msg}$ 则绑定随机化值、消息和公钥材料。FIPS 205 并未使用“可调（tweakable）”一词。F、H 和 $\mathbf{T}_\ell$ 的可调哈希形式来自 SPHINCS+ 框架（Aumasson et al., 2020）。对于 $n = 16$（安全类别 1）的 SHA2 参数集，六个角色都使用 SHA-256。对于 $n \in \\{24, 32\\}$（类别 3 和 5），F 和 PRF 使用 SHA-256，而 H、$\mathbf{T}_\ell$、$\mathbf{H}_{msg}$ 和 $\mathbf{PRF}_{msg}$ 改用 SHA-512（National Institute of Standards and Technology, 2024b）。

在 $n = 16$ 时，F 的构造为：

$$
\mathbf{F}(\text{PK.seed}, \text{ADRS}, M_1) = \text{Trunc}_n(\text{SHA-256}(\text{PK.seed} \| \text{toByte}(0, 64-n) \| \text{ADRS}^c \| M_1))
$$

PK.seed 与零填充合起来恰好填满 64 字节（一个 SHA-256 块）。压缩后的 ADRS 与输入 $M_1$ 构成第二个块。由于 ADRS 编码了位置——某个链步或某个 FORS 叶节点——同一 $M_1$ 在不同位置会给 SHA-256 不同的输入。

对于 $n \geq 24$，SHA2 的 H 函数改用 SHA-512：

$$
\begin{aligned}
\mathbf{H}(\text{PK.seed}, \text{ADRS}, M_1, M_2) = {} & \text{Trunc}_n(\text{SHA-512}(\text{PK.seed} \\
& {} \| \text{toByte}(0, 128-n) \| \text{ADRS}^c \| M_1 \| M_2))
\end{aligned}
$$

这一拆分并非效率上的选择。FIPS 205 附录 A 记录了两项彼此独立的变更。在类别 3 和 5 的 SHA2 参数集中，$\mathbf{H}_{msg}$、$\mathbf{PRF}_{msg}$、H 和 $\mathbf{T}_\ell$ 中的 SHA-256 被 SHA-512 替换，原因是在用 SHA-256 达到类别 5 安全性时发现了弱点。另一项独立变更是：在 SHA2 的 $\mathbf{H}_{msg}$ 构造中把 R 和 PK.seed 加入 MGF1 的输入，以缓解多目标长消息第二原像攻击。密码分析一节会回到为什么 256 位的链接值是那个约束瓶颈（National Institute of Standards and Technology, 2024b）。

## <a id="building-slh-dsa-step-by-step"></a>逐步构建 SLH-DSA

### ## <a id="wots-with-adrs"></a>带 ADRS 的 WOTS+

第 15 章构建 WOTS+ 时使用了一种简化的域分离：`seed || chain_index || step_index || value`。SLH-DSA 用完整的 ADRS 机制取而代之。秘密值来自类型为 WOTS\_PRF 的 PRF。链迭代使用类型为 WOTS\_HASH 的 F。公钥压缩使用类型为 WOTS\_PK 的 $\mathbf{T}_\ell$。

```python
import hashlib, struct


n, w = 16, 16
lg_w = w.bit_length() - 1                # log2(w), since w is a power of two
ell_1 = (8 * n + lg_w - 1) // lg_w       # ceil(8n / lg_w)
mc = ell_1 * (w - 1)
ell_2 = (mc.bit_length() + lg_w - 1) // lg_w   # bit_length() is floor(log2) + 1
ell = ell_1 + ell_2


def compress(ad):
    return bytes([ad[3]]) + bytes(ad[8:16]) + bytes([ad[19]]) + bytes(ad[20:32])


def tw_F(pk_s, ad, m):
    return hashlib.sha256(pk_s + b"\x00"*(64-n) + compress(ad) + m).digest()[:n]


def tw_T(pk_s, ad, m):
    return hashlib.sha256(pk_s + b"\x00"*(64-n) + compress(ad) + m).digest()[:n]


def tw_PRF(pk_s, sk_s, ad):
    return hashlib.sha256(pk_s + b"\x00"*(64-n) + compress(ad) + sk_s).digest()[:n]


def set_type_clear(ad, v):
    struct.pack_into(">I", ad, 16, v)
    ad[20:32] = b"\x00" * 12


def set_kp(ad, v):
    struct.pack_into(">I", ad, 20, v)


def get_kp(ad):
    return struct.unpack_from(">I", ad, 20)[0]


def set_chain(ad, v):
    struct.pack_into(">I", ad, 24, v)


def set_hash_addr(ad, v):
    struct.pack_into(">I", ad, 28, v)


pk_seed = bytes.fromhex("f1e2d3c4b5a6f7e8d9c0b1a2f3e4d5c6")
sk_seed = bytes.fromhex("a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6")


ad = bytearray(32)
set_kp(ad, 0)


# Generate one WOTS+ secret and chain it to the endpoint
sk_ad = bytearray(ad); set_type_clear(sk_ad, 5); set_kp(sk_ad, 0)
set_chain(sk_ad, 0)
secret = tw_PRF(pk_seed, sk_seed, sk_ad)


w_ad = bytearray(ad); set_type_clear(w_ad, 0); set_kp(w_ad, 0)
set_chain(w_ad, 0)
val = secret
for j in range(w - 1):
    set_hash_addr(w_ad, j)
    val = tw_F(pk_seed, w_ad, val)


print(f"WOTS+ chain 0: secret {secret.hex()[:16]}... -> endpoint {val.hex()[:16]}...")
print(f"Chain length: {w - 1} F calls, ell = {ell} chains, sig = {ell * n} bytes")
# ==> WOTS+ chain 0: secret 36c81ce3666e22c6... -> endpoint 19f71540b3d7e140...
# ==> Chain length: 15 F calls, ell = 35 chains, sig = 560 bytes
```

每个 WOTS+ 密钥由 $\ell = 35$ 条链组成（$\ell_1 = 32$ 条消息链加上 $\ell_2 = 3$ 条校验和链）。签名是 35 个各 16 字节的链值，共 560 字节。这与第 15 章的 WOTS+ 构造一致，但如今每次哈希调用都携带一个编码了（层、树、密钥对、链、步）的 ADRS。

### ## <a id="fors-with-adrs-and-f-function-separation"></a>带 ADRS 与 F 函数分离的 FORS

第 16 章用裸的 `sha_n` 把每个秘密哈希成其叶节点。SLH-DSA 用 PRF（类型为 FORS\_PRF）派生秘密，再用 `F(PK.seed, ADRS, secret)` 对它哈希，因此叶节点既绑定到其位置，也绑定到其秘密。公开的叶节点是 F 的输出。签名仍然会揭示原始秘密，但仅在摘要所选择的 FORS 索引处。只看到公开叶节点的对手必须求逆 F 才能恢复秘密（National Institute of Standards and Technology, 2024b）。

```python
import hashlib, struct


n = 16


def compress(ad):
    return bytes([ad[3]]) + bytes(ad[8:16]) + bytes([ad[19]]) + bytes(ad[20:32])


def tw_F(pk_s, ad, m):
    return hashlib.sha256(pk_s + b"\x00"*(64-n) + compress(ad) + m).digest()[:n]


def tw_PRF(pk_s, sk_s, ad):
    return hashlib.sha256(pk_s + b"\x00"*(64-n) + compress(ad) + sk_s).digest()[:n]


def set_type_clear(ad, v):
    struct.pack_into(">I", ad, 16, v)
    ad[20:32] = b"\x00" * 12


def set_kp(ad, v):
    struct.pack_into(">I", ad, 20, v)


def set_idx(ad, v):
    struct.pack_into(">I", ad, 28, v)


def set_height(ad, v):
    struct.pack_into(">I", ad, 24, v)


pk_seed = bytes.fromhex("f1e2d3c4b5a6f7e8d9c0b1a2f3e4d5c6")
sk_seed = bytes.fromhex("a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6")


ad = bytearray(32)


# Generate FORS secret at tree 0, index 5
sk_ad = bytearray(ad); set_type_clear(sk_ad, 6); set_kp(sk_ad, 0)  # FORS_PRF
set_idx(sk_ad, 5)
secret = tw_PRF(pk_seed, sk_seed, sk_ad)


# Hash through F to get the leaf node (F-function separation)
leaf_ad = bytearray(ad); set_type_clear(leaf_ad, 3); set_kp(leaf_ad, 0)  # FORS_TREE
set_height(leaf_ad, 0); set_idx(leaf_ad, 5)
leaf_node = tw_F(pk_seed, leaf_ad, secret)


print(f"FORS secret: {secret.hex()[:16]}...")
print(f"FORS leaf:   {leaf_node.hex()[:16]}...")
print(f"Different:   {secret != leaf_node}")
# ==> FORS secret: ba9ea0e47b175e85...
# ==> FORS leaf:   7663b64f96a03367...
# ==> Different:   True
```

秘密与叶节点是不同的取值。签名会揭示秘密（因此验证者可以通过施加 F 重新计算叶节点），但只看到公开树中该叶节点的对手，若不对 F 求逆就无法恢复秘密，而这需要对 SHA-256 求逆。

这是 SLH-DSA 对第 16 章 FORS 新增的两项内容中的第一项。第二项位于树的上方。第 16 章通过拼接 $k$ 个根并对其哈希来构成 FORS 公钥。FIPS 205 在类型为 FORS\_ROOTS 的地址下用单次 $\mathbf{T}_k$ 调用将它们压缩（算法 17，第 21 到 24 行）。该地址携带与下方 FORS\_TREE 地址相同的密钥对地址，最后两个字为零（National Institute of Standards and Technology, 2024b）。它既不是简单的拼接后哈希，也不是在根之上再建一棵默克尔树；专用的类型正是让这一次调用不会与压缩 WOTS+ 公钥的 $\mathbf{T}_\ell$ 调用相冲突的原因。

### ## <a id="the-hypertree"></a>超树

超树堆叠 $d$ 层 XMSS 树。每棵 XMSS 树的高度为 $h' = h/d$。在最底层（第 0 层），WOTS+ 密钥对 FORS 公钥签名。在每个上层，WOTS+ 密钥对其下方各子树的根签名。顶层树（第 $d - 1$ 层）的根就是 PK.root。

FIPS 205 的算法 9（xmss\_node）递归地计算树节点。叶节点（高度 0）是压缩后的 WOTS+ 公钥。内部节点通过带 TREE 类型 ADRS 的 H 将两个子节点合并（National Institute of Standards and Technology, 2024b）。

### ## <a id="full-slh-dsa-signing"></a>完整的 SLH-DSA 签名

在 SLH-DSA 下对消息 $M$ 签名遵循五个步骤（FIPS 205 算法 19）：

- 计算随机化值 $R = \mathbf{PRF}_{msg}(\text{SK.prf}, opt\_rand, M)$。在默认的对冲（hedged）变体中，$opt\_rand$ 是一个全新的 $n$ 字节随机值。在确定性变体中，它是 PK.seed，因此对同一消息签名两次会得到相同的签名（National Institute of Standards and Technology, 2024b, sec. 9.2）。
- 计算消息摘要 $= \mathbf{H}_{msg}(R, \text{PK.seed}, \text{PK.root}, M)$
- 从摘要中提取 $(idx_{tree}, idx_{leaf}, md)$：$md$ 选择 FORS 索引，$idx_{tree}$ 选择最底层的子树，$idx_{leaf}$ 选择该子树内的 WOTS+ 密钥
- 在位置 $(idx_{tree}, idx_{leaf})$ 用 FORS 对 $md$ 签名，产生 SIG\_FORS 和 PK\_FORS
- 让 PK\_FORS 经过 $d$ 层超树签名，产生 SIG\_HT

签名就是 $R \| \text{SIG}_{FORS} \| \text{SIG}_{HT}$。

### ## <a id="the-external-interface-pure-and-pre-hash"></a>外部接口：纯模式与预哈希

算法 19 是 `slh_sign_internal`。FIPS 205 第 10 节把它包装成两个面向应用的接口，二者都会在内部签名器看到消息之前，前置一个域分隔符和一个由调用方提供的上下文字符串。纯接口 `slh_sign(M, ctx, SK)` 对下式签名

$$
M' = \text{toByte}(0, 1) \, \| \, \text{toByte}(|ctx|, 1) \, \| \, ctx \, \| \, M
$$

预哈希接口 `hash_slh_sign(M, ctx, PH, SK)` 对下式签名

$$
M' = \text{toByte}(1, 1) \, \| \, \text{toByte}(|ctx|, 1) \, \| \, ctx \, \| \, OID \, \| \, PH(M)
$$

其中 $OID$ 标识预哈希函数 $PH$。上下文字符串至多 255 字节，默认为空。验证时会在调用 `slh_verify_internal` 之前重建相同的 $M'$（National Institute of Standards and Technology, 2024b）。

> **注意——配套包涵盖的内容**
>
> 该包只实现内部核心：密钥生成、`slh_sign_internal` 以及与之匹配的验证。它不实现上述两个包装接口，包括预哈希对象标识符（OID）的处理。这也是它针对 FIPS 205 ACVP 向量中的 `internal` 组（而非 `external` 组）进行检验的原因：这些组直接把输入送入内部签名器，消息前面没有域分隔符，也没有上下文字符串。

### ## <a id="fips-205-parameter-sets-and-signature-sizes"></a>FIPS 205 参数集与签名大小

签名大小公式包含三个组成部分：

- $R$：$n$ 字节（随机化值）
- $\text{SIG}_{FORS}$：$k(1 + a) \cdot n$ 字节（$k$ 棵树，每棵贡献一个秘密值和 $a$ 个认证路径节点）
- $\text{SIG}_{HT}$：$d(\ell + h') \cdot n$ 字节（$d$ 层，每层贡献一个 $\ell \cdot n$ 字节的 WOTS+ 签名和一条 $h' \cdot n$ 字节的认证路径）

```python
def sig_size(name, n, h, d, a, k, w):
    hp = h // d
    lg_w = w.bit_length() - 1                # log2(w), since w is a power of two
    ell_1 = (8 * n + lg_w - 1) // lg_w       # ceil(8n / lg_w)
    mc = ell_1 * (w - 1)
    ell_2 = (mc.bit_length() + lg_w - 1) // lg_w   # bit_length() is floor(log2) + 1
    ell = ell_1 + ell_2
    r_bytes = n
    fors_bytes = k * (1 + a) * n
    ht_bytes = d * (ell + hp) * n
    total = r_bytes + fors_bytes + ht_bytes
    print(f"{name:24s}  n={n:2d}  sig={total:6,d} B  "
          f"(R={r_bytes}, FORS={fors_bytes:,d}, HT={ht_bytes:,d})")


sig_size("SLH-DSA-SHA2-128s", 16, 63, 7, 12, 14, 16)
sig_size("SLH-DSA-SHA2-128f", 16, 66, 22, 6, 33, 16)
sig_size("SLH-DSA-SHA2-192s", 24, 63, 7, 14, 17, 16)
sig_size("SLH-DSA-SHA2-192f", 24, 66, 22, 8, 33, 16)
sig_size("SLH-DSA-SHA2-256s", 32, 64, 8, 14, 22, 16)
sig_size("SLH-DSA-SHA2-256f", 32, 68, 17, 9, 35, 16)
# ==> SLH-DSA-SHA2-128s         n=16  sig= 7,856 B  (R=16, FORS=2,912, HT=4,928)
# ==> SLH-DSA-SHA2-128f         n=16  sig=17,088 B  (R=16, FORS=3,696, HT=13,376)
# ==> SLH-DSA-SHA2-192s         n=24  sig=16,224 B  (R=24, FORS=6,120, HT=10,080)
# ==> SLH-DSA-SHA2-192f         n=24  sig=35,664 B  (R=24, FORS=7,128, HT=28,512)
# ==> SLH-DSA-SHA2-256s         n=32  sig=29,792 B  (R=32, FORS=10,560, HT=19,200)
# ==> SLH-DSA-SHA2-256f         n=32  sig=49,856 B  (R=32, FORS=11,200, HT=38,624)
```

这六个参数集各自都有一个参数与大小相同的 SHAKE 孪生版本，因此 FIPS 205 共批准十二个参数集，其表 2 列出了它们（National Institute of Standards and Technology, 2024b, sec. 11）。“s”变体（小签名）使用更深的子树（$h' = 8$ 或 $9$）和更少的超树层数（$d = 7$ 或 $8$），这会在每一层集中更多的 WOTS+ 密钥，并减少 SIG\_HT 中 WOTS+ 签名的总数。“f”变体（快速签名）使用较浅的子树（$h' = 3$ 或 $4$）和很多层（$d = 17$ 或 $22$），这使每棵子树更易于构建，但会成倍增加 WOTS+ 签名的数量。SLH-DSA-SHA2-128s 产生 7,856 字节的签名；SLH-DSA-SHA2-128f 产生 17,088 字节的签名。“f”变体的签名更快，因为每棵子树只有 $2^3 = 8$ 个叶节点，而不是 $2^9 = 512$ 个（National Institute of Standards and Technology, 2024b）。

对所有参数集，公钥都是 $2n$ 字节：PK.seed（$n$ 字节）和 PK.root（$n$ 字节）。秘密密钥是 $4n$ 字节：SK.seed、SK.prf、PK.seed 和 PK.root。

> **注意——另外六个参数集（草案）**
>
> FIPS 205 脚注 20 指向一份即将发布的 SP 800-230，用于“获准使用的其他参数集”。该文件此后已经面世：NIST SP 800-230 ipd，《面向有限签名用例的附加 SLH-DSA 参数集》（*Additional SLH-DSA Parameter Sets for Limited-Signature Use Cases*），2026 年 4 月 13 日发布，意见征询期于 6 月 12 日结束（Moody &amp; Dang, 2026）。**它是初始公开草案，因此获准的参数集仍然是表 2 中的那十二个**，本章中每一个大小都依然成立。
>
> 它提议的内容值得了解，因为它针对的正是本章权衡部分建议改用 XMSS 的那些部署。六个参数集 `SLH-DSA-{SHA2,SHAKE}-{128,192,256}-24`，每个密钥的上限为 $2^{24}$ 次签名，而非 $2^{64}$ 次。这一上限换来了类别 1 下 3,856 字节的签名，而 SLH-DSA-128s 为 7,856 字节；它通过把 $d$ 降到 1 来实现：完全没有超树，只有一棵高度为 21 或 22 的 XMSS 树。Winternitz 参数则朝另一个方向变化，在类别 1 和 5 下为 $w = 4$，在类别 3 下为 $w = 8$，这正是让验证快、签名慢的原因。NIST 声明的目标是软件、固件和证书签名，即“签名一次、验证多次”的情形。

## <a id="slh-dsa-at-toy-parameters"></a>玩具参数下的 SLH-DSA

下面的代码计算一个玩具 SLH-DSA 构造的公钥根：它在顶层 XMSS 树的每个叶节点处构建 WOTS+ 公钥，并向上哈希到 PK.root。上面几节逐一讲解了 WOTS+、FORS 和超树签名这几部分。完整的密钥生成、签名和验证流程位于配套包的 solutions/ch17-slh-dsa/ 下。WOTS+、FORS、XMSS 和超树都是 SLH-DSA 的组成部分，而非 FIPS 205 批准的独立签名方案（National Institute of Standards and Technology, 2024b）。这些参数并非来自 FIPS 205。它们足够小，使根计算能在不到一秒内完成，一个完整的玩具签名大约为 2 KB。其结构同真正的方案完全相同：带 ADRS 标签的可调哈希、带域分离链的 WOTS+、采用 F 函数叶节点分离的 FORS，以及把各部分组装起来的超树。

```python
import hashlib, struct


# --- Toy parameters (NOT FIPS 205) ---
n = 16       # hash output bytes
h, d = 9, 3  # total height, layers -> hp = 3
hp = h // d  # subtree height
a, k = 3, 3  # FORS: t = 2^a = 8 leaves, k trees
w = 16       # Winternitz parameter


# --- ADRS (32-byte mutable address) ---
def new_adrs():
    return bytearray(32)


def set_layer(ad, v):
    struct.pack_into(">I", ad, 0, v)


def set_tree(ad, v):
    ad[4:16] = v.to_bytes(12, "big")


def set_type_clear(ad, v):
    struct.pack_into(">I", ad, 16, v)
    ad[20:32] = b"\x00" * 12


def set_kp(ad, v):
    struct.pack_into(">I", ad, 20, v)


def get_kp(ad):
    return struct.unpack_from(">I", ad, 20)[0]


def set_chain(ad, v):
    struct.pack_into(">I", ad, 24, v)


def set_hash_addr(ad, v):
    struct.pack_into(">I", ad, 28, v)


def set_height(ad, v):
    struct.pack_into(">I", ad, 24, v)


def set_idx(ad, v):
    struct.pack_into(">I", ad, 28, v)


def compress(ad):
    return bytes([ad[3]]) + bytes(ad[8:16]) + bytes([ad[19]]) + bytes(ad[20:32])


# --- Tweakable hashes (SHA-256 for n=16) ---
def tw_F(pk_s, ad, m):
    return hashlib.sha256(pk_s + b"\x00"*(64-n) + compress(ad) + m).digest()[:n]


def tw_H(pk_s, ad, m1, m2):
    return hashlib.sha256(pk_s + b"\x00"*(64-n) + compress(ad) + m1 + m2).digest()[:n]


def tw_T(pk_s, ad, m):
    return hashlib.sha256(pk_s + b"\x00"*(64-n) + compress(ad) + m).digest()[:n]


def tw_PRF(pk_s, sk_s, ad):
    return hashlib.sha256(pk_s + b"\x00"*(64-n) + compress(ad) + sk_s).digest()[:n]


# --- Keygen: compute top XMSS tree root ---
lg_w = w.bit_length() - 1                # log2(w), since w is a power of two
ell_1 = (8 * n + lg_w - 1) // lg_w       # ceil(8n / lg_w)
mc = ell_1 * (w - 1)
ell_2 = (mc.bit_length() + lg_w - 1) // lg_w   # bit_length() is floor(log2) + 1
ell = ell_1 + ell_2


sk_seed = bytes.fromhex("a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6")
sk_prf  = bytes.fromhex("01020304050607080910111213141516")
pk_seed = bytes.fromhex("f1e2d3c4b5a6f7e8d9c0b1a2f3e4d5c6")


def wots_pk(sk_s, pk_s, ad):
    """Compressed WOTS+ public key (n bytes)."""
    kp = get_kp(ad)
    sk_ad = bytearray(ad); set_type_clear(sk_ad, 5); set_kp(sk_ad, kp)
    w_ad = bytearray(ad); set_type_clear(w_ad, 0); set_kp(w_ad, kp)
    tmp = b""
    for i in range(ell):
        set_chain(sk_ad, i)
        val = tw_PRF(pk_s, sk_s, sk_ad)
        set_chain(w_ad, i)
        for j in range(w - 1):
            set_hash_addr(w_ad, j)
            val = tw_F(pk_s, w_ad, val)
        tmp += val
    pk_ad = bytearray(ad); set_type_clear(pk_ad, 1); set_kp(pk_ad, kp)
    return tw_T(pk_s, pk_ad, tmp)


def xmss_node(sk_s, i, z, pk_s, ad):
    if z == 0:
        set_type_clear(ad, 0); set_kp(ad, i)
        return wots_pk(sk_s, pk_s, ad)
    left = xmss_node(sk_s, 2*i, z-1, pk_s, bytearray(ad))
    right = xmss_node(sk_s, 2*i+1, z-1, pk_s, bytearray(ad))
    set_type_clear(ad, 2); set_height(ad, z); set_idx(ad, i)
    return tw_H(pk_s, ad, left, right)


ad = new_adrs(); set_layer(ad, d - 1)
pk_root = xmss_node(sk_seed, 0, hp, pk_seed, ad)
pk = pk_seed + pk_root
print(f"Public key: {pk.hex()[:32]}... ({len(pk)} bytes)")
# ==> Public key: f1e2d3c4b5a6f7e8d9c0b1a2f3e4d5c6... (32 bytes)
```

公钥是 32 字节：PK.seed（16 字节）与 PK.root（16 字节）拼接。密钥生成通过递归地在每个叶节点处构建 WOTS+ 公钥并向上哈希，计算出了顶层 XMSS 树的根。

## <a id="cryptanalysis-and-known-attacks"></a>密码分析与已知攻击

### ## <a id="multi-target-preimage-attacks"></a>多目标原像攻击

在没有 ADRS 域分离的情况下，对手只要为树中任意一次哈希调用找到原像就能伪造签名，而一个密钥整个生命周期内的每一次哈希调用都会汇入同一个大型多目标池。ADRS 并没有把分析移出多目标环境；它让目标域变得明确，而这正是使通用界与目标数量无关的原因。在一个带 ADRS 标签的位置上对哈希求逆，对另一个位置没有帮助，因为经过调节的输入不同（Aumasson et al., 2020）。FIPS 205 参数集的选取使得 EUF-CMA 主张在每个密钥至多 $2^{64}$ 次签名时成立，同时考虑了相关的多目标效应和多次签名效应（National Institute of Standards and Technology, 2024b）。

SLH-DSA-SHA2-128s 中的“128”是安全参数 $n$ 的比特长度。FIPS 205 第 11 节把参数集名称中的这个数字正好定义为该长度，因此 $n = 16$ 字节。所声称的 NIST 安全类别是在表 2 中单独赋予的，对两个 128 参数集而言都是类别 1，而不是 128（National Institute of Standards and Technology, 2024b）。标准明确指出，这两者是不同种类的量：该方法下的安全强度“不能用一个单一数字来描述，例如‘128 比特安全性’”，而应表述为一种主张，即攻破该参数集的代价至少与攻破一个具有规定密钥大小的分组密码相当（National Institute of Standards and Technology, 2024b）。$8n$ 也不是方案内部每个摘要的宽度。$\mathbf{H}_{msg}$ 产生 $m$ 字节，对该参数集为 30，而 SHA-2 构造围绕它进行截断和扩展（National Institute of Standards and Technology, 2024b）。第 18 章给出了多目标算术，以及参数搜索所吸收的残余证明损失。

### ## <a id="grovers-algorithm-and-hash-security"></a>Grover 算法与哈希安全性

Grover 算法（第 1 章）把暴力搜索的代价从 $O(2^n)$ 降到 $O(2^{n/2})$。对于原像抗性，这会把一个 $n$ 比特哈希对抗量子对手的有效安全性从 $n$ 比特降到大约 $n/2$ 比特。SLH-DSA-SHA2-128s 使用 $n = 128$ 比特（16 字节），因此量子原像攻击需要大约 $2^{64}$ 次量子哈希求值。这与 NIST 安全类别 1 背后的直觉一致，该类别由攻破 AES-128 所需的计算资源来定义，而不是由比特数定义。完整的 SLH-DSA 安全性主张是一个参数集层面的主张，而不是“$n/2 = 64$”这样的陈述（National Institute of Standards and Technology, 2024b）。第 18 章给出了“每次签名 / 每个 FORS 实例 / 整个生命周期”的目标计数分类法，以及每个 FIPS 205 参数集的多目标原像算术。

对于碰撞抗性，生日界给出 $2^{n/2}$ 的经典安全性，而在拥有约 $2^{n/3}$ 项量子可访问内存的查询模型中，第 3 章的 Brassard-Høyer-Tapp（BHT）算法把它降到 $2^{n/3}$ 次查询（Brassard et al., 1998）。SLH-DSA 内部哈希函数中的通用碰撞本身并不构成伪造。预哈希有其自身的碰撞要求，需要消息绑定签名的应用也是如此——在这种应用中，同一密钥下的一个签名不能对两条不同消息同时有效（National Institute of Standards and Technology, 2024b, sec. 10.2）。

这类应用需要额外的一步。FIPS 205 第 11 节指出，密钥所有者可能找到一次 $\mathbf{H}_{msg}$ 碰撞，并把同一个签名复用于两条消息。此类应用应当选择一个具有足够 $\mathbf{H}_{msg}$ 碰撞裕度的参数集，或者施加诸如 BUFF 之类的消息绑定变换（National Institute of Standards and Technology, 2024b）。第 18 章还分析了针对 WOTS+ 链计算的故障注入、时序侧信道，以及嫁接（grafting）——在嫁接攻击中，FORS 或超树计算中的一次故障使某个 WOTS+ 密钥对第二个根签名。这种复用可以让对手以远少于通用原像搜索的工作量伪造签名。

### ## <a id="hash-function-split-for-categories-3-and-5"></a>类别 3 和 5 的哈希函数拆分

SHA-256/SHA-512 的拆分在 FIPS 205 第 11.2.2 节中规定，并在附录 A 中给出了动机。H 函数处理两个 $n$ 字节的输入，它们跨越多个 SHA-256 压缩函数块。SHA-256 的 256 位链接值限制了可调哈希构造中有效的多目标第二原像抗性。对于 $n = 32$（类别 5，目标是 256 比特经典安全性），这一链接值宽度是不够的。具有 512 位链接值的 SHA-512 提供了所需的裕度。F 和 PRF 仍然使用 SHA-256，因为它们只有单个 $n$ 字节输入，且 SHA-256 的原像抗性对所有类别都足够（National Institute of Standards and Technology, 2024b）。

## <a id="tradeoffs-inside-part-iii"></a>第三部分内部的权衡

- Lamport + Merkle（第 14 章）：8,192 字节的 Lamport 一次性签名。第 14 章所验证的完整默克尔签名还携带 16,384 字节的 Lamport 公钥和认证路径，在 $d = 20$ 时为 25,216 字节。有状态。构造最简单，签名最大。消息哈希的每一位对应一个秘密。
- WOTS+ + XMSS（第 15 章）：在 $h = 10$、$n = 32$ 时约 2,500 字节的签名。有状态。通过 $w = 16$ 的哈希链，相比 Lamport 约压缩 4 倍。叶计数器绝不能重用。
- FORS（第 16 章）：在 $k = 6$、$t = 16$、$n = 32$ 时 960 字节的签名。少次使用。没有计数器，但每个密钥的签名次数有界：伪造需要目标 $k$ 个索引中的每一个都已在其树中被揭示，即第 16 章的占用形式，而这一概率随每次签名而增长。
- SLH-DSA-SHA2-128s（FIPS 205）：7,856 字节的签名。无状态。$\mathbf{H}_{msg}$ 从随机化值、公钥材料和消息中，在 $2^h = 2^{63}$ 个可能位置上派生出伪随机的 (idx\_tree, idx\_leaf) 对。位置重用确实会发生：在 $q$ 次签名之后，至少出现一次重复的概率约为 $q(q-1) / 2^{64}$，对低用量密钥来说很小，但对任意高用量的密钥则不然。FORS 是少次使用的，因此偶发的位置重用不会令方案崩溃，但同一个位置被反复重用会累积已揭示的 FORS 秘密值。EUF-CMA 主张依赖于 FIPS 205 的参数化以及“每密钥 $2^{64}$ 次签名”的设计目标，而不是依赖于位置从不碰撞（第 16 章）。
- SLH-DSA-SHA2-128f（FIPS 205）：17,088 字节的签名。无状态。签名更快（浅子树），代价是签名更大。
- ML-DSA（FIPS 204）：签名大小依参数集在 2,420 到 4,627 字节之间（National Institute of Standards and Technology, 2024a）。无状态。除哈希性质外，还依赖格假设（密钥恢复用 Module-LWE，不可伪造性用 Module-SIS）。签名更小，但安全基础根本不同。

SLH-DSA 的大签名是“仅基于哈希安全 + 无状态”的代价。无法保证副本间状态同步的应用（TLS 服务器、云 HSM、从备份恢复的密钥）会接受这一大小代价。具有单一、严格控制签名方的应用（固件签名、证书根）则可能更青睐 XMSS 的 2,500 字节签名，以及随之而来的状态管理负担（Hülsing et al., 2018; National Institute of Standards and Technology, 2024b）。

### ## <a id="applications-blockchain-transactions"></a>应用：区块链交易

FIPS 205 批准十二个参数集：六个 SHA2 集和六个 SHAKE 集。它们在两个维度上归结为六种结构轮廓：NIST 安全类别（1、3、5）和签名大小轮廓（`s` 表示小，`f` 表示快）。`s` 集以较慢的签名为代价使签名大小最小。`f` 集以更大的签名和更多的验证工作为代价使签名时间最小（National Institute of Standards and Technology, 2024b）。对于区块链用途，真正重要的两个数字是每笔交易的签名字节数（区块吞吐量）和每个节点的验证成本（以太坊 gas）。

FIPS 205 大小表中的四个角落情形：

| 参数集 | 签名 | 公钥 | 类别 |
| --- | --- | --- | --- |
| SLH-DSA-128s | 7,856 B | 32 B | 1 |
| SLH-DSA-128f | 17,088 B | 32 B | 1 |
| SLH-DSA-256s | 29,792 B | 64 B | 5 |
| SLH-DSA-256f | 49,856 B | 64 B | 5 |

交易的签名对每次花费而言都是一次性的，因此 `s` 集是自然的默认选择：更小的签名降低了每个区块的压力，而每次验证更少的哈希次数也降低了以太坊 gas 的用量范围。只有当签名方一侧的延迟占主导时，`f` 集才占优，而且它要付出更大交易和更多验证工作的代价。签名字节预算可以追溯到第 4 章的 secp256k1 基线，在那里，一个 64 字节的 Schnorr 签名在 BIP-340 / BIP-341 下与一个 32 字节的 x-only 公钥配对使用（Wuille, Nick, &amp; Ruffing, 2020; Wuille, Nick, &amp; Towns, 2020）。第 37 章会展开这一字节预算差距所产生的每区块迁移税，并介绍 BIP-360 草案提案（Pay-to-Merkle-Root）——一个软分叉草案，其目标是为比特币输出提供长暴露期的抗量子性，而非完整的后量子签名（Beast et al., 2024）。

上面每一个数字都是大小或速度，而这正是运维人员挑选参数集时依据的东西。它们没有一个是安全裕度。第 18 章为第三部分收尾，补上另一半。它在“不存在 ADRS 域分离”这一反事实假设下，统计一个 FORS 实例的位置空间所含的哈希目标——$k \cdot t$ 个 FORS 叶节点加上 $d \cdot \ell$ 个 WOTS+ 链值——并把这一多目标原像算术贯穿到每个 FIPS 205 参数集。该模型以位置为范围：它既不是统计一个对手每次签名能收集到多少目标，也不是密钥层面的证明项。它还采用第 16 章的精确占用形式，求出每个参数集的重用阈值，把单个固定 FORS 实例的重用与密钥层面的安全性区分开来。随后它走出 EUF-CMA 模型，讨论故障攻击和嫁接攻击，而 FIPS 205 把这两者视为实现层面的问题，而非构造本身的性质。

## <a id="exercises"></a>练习

1. 压缩 ADRS 计算。构造一个 ADRS，其层地址为 3、树地址为 100、类型为 WOTS\_HASH（0）、密钥对地址为 7、链地址为 12、哈希地址为 5。通过提取 ADRS&#91;3&#93;、ADRS&#91;8:16&#93;、ADRS&#91;19&#93; 和 ADRS&#91;20:32&#93; 计算 22 字节的压缩形式。验证压缩形式为 22 字节。
2. 签名大小推导。从基本原理出发计算 SLH-DSA-SHA2-192s（$n = 24$、$h = 63$、$d = 7$、$a = 14$、$k = 17$、$w = 16$）的 SLH-DSA 签名大小。展示 WOTS+ 参数推导（$\ell_1$、$\ell_2$、$\ell$）、FORS 部分、超树部分以及总和。
3. 类型清零的理由。假设改变 ADRS 的类型时不清零第 20 到 31 字节。说明上一次操作遗留的字段如何改变用于同一逻辑哈希调用的地址。解释遵循不同操作历史的签名方和验证方随后为何可能产生分歧。
4. 参数权衡。从玩具参数（$n = 16$、$h = 9$、$d = 3$、$a = 3$、$k = 3$、$w = 16$）出发，修改 $h$、$d$ 或 $w$ 以减少超树签名部分。计算新的部分大小并解释代价：更少的签名位置、更多的超树层，或更长更慢的 WOTS+ 链。
5. 何时选择 s 还是 f。一个应用在具有 8 个副本的服务器上每秒对 100 条消息签名。每个签名都必须由移动客户端通过蜂窝连接验证。论证 SLH-DSA-SHA2-128s 还是 SLH-DSA-SHA2-128f 是更好的选择，考虑签名速度、验证速度和带宽。

这些练习的完整解答和编辑注记见[附录 D，第 17 章](../appendix-d-solutions/ch17)。这是一个独立的练习轨道，用于重建而非阅读。包 `exercises/ch17-slh-dsa` 附带时已经实现了 ADRS 设置函数、密钥对获取函数、压缩地址、WOTS+ 公钥例程和 XMSS 节点递归，因为本章打印了它们。它留出 25 个待实现的函数桩，本章对它们作了说明但未完整打印：其他 ADRS 获取函数和 32 字节形式、签名大小计算、四个可调哈希、两个消息哈希、任意起始索引处的链函数、WOTS+ 签名与验证、FORS、超树，以及三个顶层 SLH-DSA 例程。运行 `PQC_IMPL=exercises pytest tests/ch17`，将你的版本与证明参考实现的那套测试进行评分对照。

## <a id="references"></a>参考文献

- <a id="bib-bernsteinhulsingkolbletal2019"></a>Aumasson, J.-P., Bernstein, D. J., Beullens, W., Dobraunig, C., Eichlseder, M., Fluhrer, S., Gazdag, S.-L., Hülsing, A., Kampanakis, P., Kölbl, S., Lange, T., Lauridsen, M. M., Mendel, F., Niederhagen, R., Rechberger, C., Rijneveld, J., Schwabe, P., &amp; Westerbaan, B. (2020). *SPHINCS+: Submission to the NIST Post-Quantum Cryptography Standardization Process*. NIST PQC Round 3 submission; SPHINCS+ specification v3, 1 October 2020. [https://sphincs.org/data/sphincs+-round3-specification.pdf](https://sphincs.org/data/sphincs+-round3-specification.pdf)
- <a id="bib-bip360"></a>Beast, H., Heilman, E., &amp; Foxen Duke, I. (2024). *BIP-360: Pay-to-Merkle-Root (P2MR)*. Bitcoin Improvement Proposal (Draft). [https://github.com/bitcoin/bips/blob/master/bip-0360.mediawiki](https://github.com/bitcoin/bips/blob/master/bip-0360.mediawiki)
- <a id="bib-brassardhoyertapp1998"></a>Brassard, G., Høyer, P., &amp; Tapp, A. (1998). Quantum Cryptanalysis of Hash and Claw-Free Functions. *LATIN ’98: Theoretical Informatics*, *1380*, 163–169. [https://doi.org/10.1007/bfb0054319](https://doi.org/10.1007/bfb0054319)
- <a id="bib-rfc8391"></a>Hülsing, A., Butin, D., Gazdag, S., Rijneveld, J., &amp; Mohaisen, A. (2018). *XMSS: eXtended Merkle Signature Scheme*. IETF RFC 8391. [https://doi.org/10.17487/rfc8391](https://doi.org/10.17487/rfc8391)
- <a id="bib-nist_sp800230ipd"></a>Moody, D., &amp; Dang, Q. (2026). *NIST SP 800-230 ipd: Additional SLH-DSA Parameter Sets for Limited-Signature Use Cases*. National Institute of Standards and Technology. [https://doi.org/10.6028/NIST.SP.800-230.ipd](https://doi.org/10.6028/NIST.SP.800-230.ipd)
- <a id="bib-nist_fips204"></a>National Institute of Standards and Technology. (2024a). *FIPS 204: Module-Lattice-Based Digital Signature Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.204](https://doi.org/10.6028/NIST.FIPS.204)
- <a id="bib-nist_fips205"></a>National Institute of Standards and Technology. (2024b). *FIPS 205: Stateless Hash-Based Digital Signature Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.205](https://doi.org/10.6028/NIST.FIPS.205)
- <a id="bib-bip340"></a>Wuille, P., Nick, J., &amp; Ruffing, T. (2020). *BIP-340: Schnorr Signatures for secp256k1*. Bitcoin Improvement Proposal. [https://github.com/bitcoin/bips/blob/master/bip-0340.mediawiki](https://github.com/bitcoin/bips/blob/master/bip-0340.mediawiki)
- <a id="bib-bip341"></a>Wuille, P., Nick, J., &amp; Towns, A. (2020). *BIP-341: Taproot: SegWit version 1 spending rules*. Bitcoin Improvement Proposal. [https://github.com/bitcoin/bips/blob/master/bip-0341.mediawiki](https://github.com/bitcoin/bips/blob/master/bip-0341.mediawiki)

---

**← 上一页：** [第 16 章：FORS 与无状态超树](ch16-fors-and-stateless-hypertree) ｜ **下一页：** [第 18 章：基于哈希的签名密码分析](ch18-hash-based-signature-cryptanalysis) →

[返回 Part 索引](index) ｜ [返回总目录](../index)

*最后更新：Oct 21, 2026*
