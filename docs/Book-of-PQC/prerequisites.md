---
title: Prerequisites
parent: Book-of-PQC
---

# <a id="_top"></a>前置知识

[首页](index) › 前置知识

## 本页目录

- [你应当已经熟悉的内容](#what-you-should-already-be-comfortable-with)
  - [阅读第 1 章之前](#before-chapter-1)
  - [阅读第 2 章之前](#before-chapter-2)
  - [做编程练习之前](#before-the-coding-exercises)
- [你无需事先了解的内容](#what-you-do-not-need-to-know-already)
- [如果你尚未达到，可在此补足](#if-you-are-not-yet-there-brush-up-here)
- [补充资料](#supporting-material)
- [关于本书形态的一点说明](#a-note-on-the-shape-of-the-book)
- [参考文献](#references)

本页是一份清单。如果你能读完并觉得“是的，这些我都具备”，请前往第 1 章。如果某项让你觉得不踏实，下面的补足小节为每处缺口列出了一种资源。

简而言之，按你何时需要它来划分。第 1 章需要算法思维，以及对已部署密码学的足够接触，能够跟上一个 TLS 握手、说出 Diffie-Hellman 和 AES 各自提供什么、并说出证书绑定了什么。从第 2 章起，你还需要高中代数和模运算、基础线性代数以及基础离散概率。练习需要 Python 3。入门无需量子计算背景。本书将 Shor 算法与 Grover 算法的相关复杂性结果视为既定结论，而非需要推导的材料。

## <a id="what-you-should-already-be-comfortable-with"></a>你应当已经熟悉的内容

下面的每一项先指出一项技能，然后提出一个你可以回答的问题来检验它。答案已折叠收起，所以先尝试，之后再看。答错一项只是告诉你该读哪条补足条目，而不是说你应当停下。

### <a id="before-chapter-1"></a>阅读第 1 章之前

第 1 章是威胁建模章节，不是数学章节。它假定你接受 Shor 算法作为一个已引用的结果，并据此推理这对 RSA、ECDH 和 ECDSA 意味着什么。数学章节是第 2 章，因此一位擅长已部署密码学、但对代数生疏的读者可以从这里开始，并在第 2 章展开时重建代数。

**每种原语的用途。** 你能说出哪种原语解决哪个问题：加密用于机密性；签名用于任何人都能校验的真实性；密钥协商用于双方都不传输的共享秘密；哈希用于一个绑定但不隐藏的指纹。

四种情形。(a) 两方想通过公开信道获得一个共享密钥。(b) 一家厂商希望任何人至少能够校验某个固件镜像来自他们。(c) 某个文件日后必须能被标识，而不必存储该文件。(d) 两方已经共享一个密钥，想检测篡改。为每种情形说出对应的原语。

核对你的答案

它们是密钥协商或 KEM、数字签名、哈希，以及消息认证码。其中两项值得细想。签名可由任何持有公钥的人校验，而 MAC 只能由持有共享秘密的人校验，这就是本书的真实性论述经由签名而非 MAC 展开的原因。而公钥加密仅在密钥传输的意义上回答 (a)，即加密某一方选择的密钥，这与密钥协商、也与 KEM 是不同的接口，并且它对其他三种情形一个都答不上。机密性是一个独立的问题，本书大部分时间花在其他三种上。

MAC 是这里本书并不讲授的那一项。它仅作为一种已部署的原语被提及（例如第 27 章中 HKDF 内部），所以认出这个名字就够了。

**经典算法。** 你能读懂伪代码并推理 Big-O 复杂度。你在公钥接口层面知道 RSA 做什么：一个安全性依赖于分解模数之困难的方案，因为恢复因子就恢复了私钥。你不需要实现过它。

一个循环从 2 到 $\sqrt{n}$ 逐一尝试每个候选除数，每步做一次除法。用 $n$ 给出其运行时间，再用 $n$ 的位数给出。

核对你的答案

按 $n$ 的数值计是 $O(\sqrt{n})$，按位数 $b$ 计是 $O(2^{b/2})$，因为一个 $b$ 位整数的数值接近 $2^b$。第二种形式才是真正要紧的：$\sqrt{n}$ 看起来不大，直到你注意到 $n$ 本身在输入规模上是指数的。第 1 章把这一差距换算成年。

**Diffie-Hellman 密钥协商。** 你知道两方可以各自公布一份公开份额、保守一个私有值，并派生出同一个共享秘密，而假定一个被动窃听者无法计算它。你能认出椭圆曲线形式，即 ECDH，其中私有值是一个标量，公开份额是一个曲线点。你能认出 X25519 和 P-256 是用于这一角色的具名群。

Alice 公布 $A$，Bob 公布 $B$，双方派生出同一个秘密。说出各自保守什么为私有，并说出一个同时看到 $A$ 与 $B$ 的窃听者被假定无法计算什么。

核对你的答案

各自保守一个私有指数，或在椭圆曲线形式下是一个私有标量。窃听者被假定无法仅凭 $A$ 与 $B$ 计算出共享秘密，这就是计算性 Diffie-Hellman 假设。第 4 章从零构建曲线算术，第 5 章在一个小素数上构建玩具 Diffie-Hellman，因此两者都不是前置要求。

**对称原语。** 你知道 AES 是一个以 128、192 或 256 位为密钥的分组密码，且 AES-GCM 是一种认证加密模式。你知道密码学哈希函数把任意长度的输入映射为固定长度的摘要。

AES-GCM 执行加密，还做另一件事。说出它。然后说出本书最依赖的两条哈希性质。

核对你的答案

它进行认证，因此接收方能检测篡改，而不是把被改动的密文解密成看似合理的垃圾。两条哈希性质是抗原像性，即难以找到具有给定摘要的输入，以及抗碰撞性，即难以找到共享同一摘要的两个输入。第 1 章只需要这些名称及各自提供什么。第 3 章会精确重述这些性质。

**TLS 1.3 握手。** 你能跟上这种交换在其常见形式下的形状：服务器用证书认证，双方各自提供一份临时份额。你能认出 `ClientHello` 和 `ServerHello` 是携带份额的消息，`CertificateVerify` 是对握手转录签名的消息。第 1 章恰好以一段这种形式的录制握手开场。

服务器发送一份证书和一个 `CertificateVerify`。说出客户端在信任该连接之前所做的三项检查。

核对你的答案

第一，证书链一路校验回到客户端已经信任的信任锚。第二，`CertificateVerify` 对握手转录的签名能在该证书中的公钥下验证通过。第三，也是最常被遗忘的一项，证书标识了客户端本想连接的服务器，这意味着要把预期的主机名与该证书所呈现的标识符相匹配（RFC 9525 第 6 节“Verifying Service Identity”）。仅前两项检查，就能被一个持有完全有效证书（以及与之匹配的私钥）但用于不同域名的攻击者满足。

还要注意这三项都不做的一件事：在这里，认证与机密性是分开的。会话密钥来自临时交换，而非证书密钥，这就是第 1 章能够攻破那段录制、却不攻破证书的原因。

### <a id="before-chapter-2"></a>阅读第 2 章之前

第 2 章从高中水平重建代数，因此下面这些是它所依赖的内容，而不是它从零讲授的内容。

**数学语言。** 你能读懂量化的陈述，并说出什么是被假定的、什么是被结论的。你熟悉集合、函数、下标和求和记号。附录 B 列出了本书的符号，但它是参考，而非阅读数学的入门。

阅读：对每一个高效对手 $A$，存在一个可忽略函数 $\nu$，使得 $A$ 赢得该博弈的概率至多为 $1/2 + \nu(\lambda)$。说出什么对什么量化，以及 $\lambda$ 是什么。

核对你的答案

该陈述先对每一个对手量化，之后才断言存在一个界，因此每个对手都允许有自己的可忽略函数。把两者对调，让一个可忽略函数同时界定每一个对手，是比该定义本身严格更强的论断。$\lambda$ 是安全参数，该论断讲的是当 $\lambda$ 增长时的行为，而非它在任何单一取值处的行为。

**模运算。** 你能处理余数、同余和负的代表元。你能认出 $\mathbb{Z}/n\mathbb{Z}$ 是模 $n$ 的整数，配以通常的加法与乘法。

计算 $7^{200} \bmod 13$。然后说出 $-3 \bmod 13$ 是多少。

核对你的答案

第一个是 3。先把指数对 12 取模，化为 $7^8 \bmod 13$，这是费马小定理。第 2 章会重述它，因此无需事先按名字知道该定理。第二个是 10，而这一步正是读者会跳过的：一个负值在 $\\{0, \dots, 12\\}$ 中也像其他任何值一样有代表元，本书的代码全程依赖这一点。

**群论词汇。** 你知道什么是群，也知道 order 一词的两种含义：有限群中元素的个数，以及对于一个元素 $g$，使 $g^r = 1$ 的最小正整数 $r$。你知道当每个元素都是某个元素（生成元）的幂时群是循环群。你知道什么是子群，以及拉格朗日定理：在有限群中，子群的阶整除群的阶。你知道什么是群之间的同态，也知道一个双射同态是同构，因此 $G \cong H$ 表示存在一个同构。并且你知道直积 $G \times H$，即来自 $G$ 与 $H$ 的配对逐分量组合。

模 13 的非零剩余在乘法下构成一个群，写作 $(\mathbb{Z}/13\mathbb{Z})^\times$，阶为 12。求出其中 3 的阶，并说出为什么其中没有元素的阶为 5。然后，用 $C_m$ 表示阶为 $m$ 的循环群，说出 $C_2 \times C_3$ 是否循环，以及 $C_2 \times C_2$ 是否循环。

核对你的答案

3 的阶是 3，因为 $3^2 = 9$ 且 $3^3 = 27 \equiv 1 \pmod{13}$。没有元素的阶为 5。一个阶为 $r$ 的元素 $g$ 有 $r$ 个不同的幂 $1, g, \ldots, g^{r-1}$，因为若 $0 \le i < j < r$ 时 $g^i = g^j$，就会得到 $0 < j - i < r$ 且 $g^{j-i} = 1$。之后的每个幂都会重复这些幂之一，因为 $g^r = 1$，所以这 $r$ 个幂构成一个子群，即 $g$ 所生成的那个子群。由拉格朗日定理，$r$ 整除 12，而 5 不整除。同样的计数表明，$g$ 生成整个群，当且仅当 $r$ 是群的阶。第 4 章用同样的拉格朗日定理用法证明欧拉定理。

$C_2 \times C_3$ 是循环的：两个生成元的配对阶为 6，即 2 与 3 的最小公倍数，所以它有六个不同的幂，正好是全部六个元素。$C_2 \times C_2$ 不是循环的，因为它的四个元素每一个的阶都是 1 或 2，而一个生成元需要阶为 4。一般地，$C_m \times C_n$ 是循环的，当且仅当 $\gcd(m, n) = 1$，下面的补足条目指向 Shoup 的证明。第 6 章练习 1 的完整答案用这一点处理 RSA 模数 $n = pq$ 的单位群，该群同构于 $C_{p-1} \times C_{q-1}$。

一个同态 $f$ 满足 $f(xy) = f(x) f(y)$。在任意运算可交换的群上，取一个固定幂 $d$ 是一个同态，因为 $(xy)^d = x^d y^d$，第 6 章正是由这一恒等式伪造出教科书式 RSA 的签名。

**线性代数。** 你能在纸上相乘两个 $3 \times 3$ 矩阵。你知道矩阵的秩是什么、一组向量线性无关意味着什么，以及基是什么。你知道行列式和矩阵逆是什么，以及向量的欧几里得范数度量什么。

说出方阵的行列式告诉你什么，以及向量的欧几里得范数度量什么。

核对你的答案

行列式是矩阵缩放体积所带符号的倍数，且它为零当且仅当各列线性相关。欧几里得范数是各元素平方和的开方，即向量的长度。第 7 章倚赖两者，却没有定义任何一个。它把格的格行列式定义为 $|\det B|$，其中 $B$ 是任一格基，这假定你已经知道 $\det B$ 是什么；它用欧几里得范数度量最短向量，却没有说明该范数是什么。

**离散概率。** 你知道什么是均匀分布，并能计算离散随机变量的期望。你知道两个事件独立意味着什么、条件概率是什么，以及如何计数排列与组合。

两个事件相互独立。写出 $\Pr[A \wedge B]$。然后用期望写出一个离散随机变量的方差。

核对你的答案

独立性给出 $\Pr[A \wedge B] = \Pr[A] \cdot \Pr[B]$，这是关于事件的一个假设，而非概率的一条规则。方差是 $\operatorname{Var}[X] = \mathbb{E}[X^2] - \mathbb{E}[X]^2$。两者都出现在本书的攻击分析中，在那里，对样本偏离其均值的程度所设的界，决定一次攻击成功还是失败。

**安全参数与可忽略概率。** 你认识到“可忽略概率”是安全参数的一个函数的性质，而非某个单一数值的性质。

$2^{-40}$ 是可忽略概率吗？

核对你的答案

这个问题无法按所问的形式回答，而注意到这一点正是本项技能。可忽略描述的是安全参数 $\lambda$ 的一个函数 $\nu$：对每一个多项式 $p$，它最终会降到 $1/p(\lambda)$ 以下。固定的 $2^{-40}$ 是在某一个参数选择下的一个单一小数值，而产生它的函数是否可忽略，完全取决于当 $\lambda$ 增长时它如何变化。“在这里足够小”与“可忽略”是不同的论断，而本书的安全性论证依靠的是后者。

### <a id="before-the-coding-exercises"></a>做编程练习之前

**Python 3。** 你能读写使用列表、字典、类和标准库的 Python。你能在字节、十六进制和整数之间转换。本书所针对的确切环境记录在[附录 C：环境配置](appendices/appendix-c-environment-setup)。

`3 ** 2` 和 `3 ^ 2` 分别求值为什么？把 `b'\xff\x01'` 转换为整数。然后说出哪个模块给你一个密钥，哪个给你一个可复现的测试。

核对你的答案

`3 ** 2` 是 9，`3 ^ 2` 是 1，因为 `^` 是按位 XOR 而不是幂运算。本书不断使用 XOR，在一次性密码本、基于哈希的构造以及代码章节中都用到，因此这两者绝不能混淆。`int.from_bytes(b'\xff\x01', 'big')` 是 65281。密钥来自 `secrets`，它取自操作系统的密码学来源；可复现的测试向量来自带固定种子的 `random`。用 `random` 生成密钥是真实漏洞，而用 `secrets` 做测试会使测试不可重复。

第 1 章的第二个练习是编程练习，所以如果你边读边做练习，这一项的到点会比标题所暗示的更早。

## <a id="what-you-do-not-need-to-know-already"></a>你无需事先了解的内容

以下主题你无需在开始前掌握。本书从底层构建其中大部分内容。唯一的例外在下面点名。

- 量子计算，作为起点。这就是那个例外，而且这一区分很重要：本书并不讲授它。第 1 至第 30 章将 Shor 与 Grover 的结果视为已引用，并推理其后果，这些章节只需要这些，它们从不把量子比特作为状态向量引入。第六部分不同。第 31 章依赖量子随机预言机模型，其中对手以叠加态查询哈希预言机，而第 33 章直接处理叠加、测量、不可克隆性以及量子态的 Dirac 记号。如果在第六部分之前对这些都不熟悉，请阅读本页末尾的可选入门读物。
- 格理论
- 编码理论
- 椭圆曲线之间的同源
- 基础模运算之外数论
- 研究生层次的群论
- 零知识证明系统
- 设计或实现区块链

第七部分假定你对一两条生产链有基本了解（Bitcoin 的 UTXO 模型、Ethereum 的账户模型与 gas、作为升级路径的硬分叉），并从第一性原理构建密码学威胁模型。它不假定你设计或实现过链。对于 Bitcoin，GitHub 上的 *Mastering Bitcoin* 位于 [https://github.com/bitcoinbook/bitcoinbook](https://github.com/bitcoinbook/bitcoinbook)，采用 CC BY-SA 许可，是一份免费且更深入的读物。对于 Ethereum，官方文档涵盖第七部分所倚赖的两个概念：[accounts](https://ethereum.org/developers/docs/accounts/) 讲述外部拥有账户与合约账户的区别，以及地址如何从密钥派生；[gas](https://ethereum.org/developers/docs/gas/) 讲述一笔交易的费用是多少以及为什么。在第 36 章之前把两者都读了；更早并不需要。

## <a id="if-you-are-not-yet-there-brush-up-here"></a>如果你尚未达到，可在此补足

对于每处缺口，本节点出一种免费资源、其中应读什么，以及之后你应能回答上面的哪项检查。书籍列在下面的[补充资料](#supporting-material)中。

条目遵循清单自身的顺序，因此针对你答错的那项检查的资源，在这里的位置与上面那项检查的位置相同。

**每种原语的用途。** Christof Paar 的 *Introduction to Cryptography* 讲座课程在 YouTube 上免费，共 25 讲，链接自 [cryptography-textbook.com](https://www.cryptography-textbook.com/)，该网站声明跟上它只需要高中数学。观看关于对称加密、公钥加密、数字签名、密钥建立和哈希函数的讲座。目标是能够说出每种原语提供什么、不提供什么，因为本书经常依赖这一区别。加密提供机密性，本身不提供完整性，后者是认证加密所增加的。签名提供真实性，不提供机密性。密钥协商产生一个共享秘密，而不是传输一个，而哈希绑定但不隐藏。密钥派生函数在第 5 章登场，在那里一个共享秘密必须变成一个密钥，而第 27 章在其基础上构建混合组合器。之后你应能回答上面的原语角色检查。

**算法复杂度。** Victor Shoup，*A Computational Introduction to Number Theory and Algebra*（Shoup, 2009），免费 PDF 位于 [shoup.net/ntb](https://shoup.net/ntb/)，第 3 章“Computing with large integers”：第 3.1 节讲渐近记号，第 3.2 节讲机器模型与复杂性理论，第 3.3 节讲基础整数算术。读它，首要的是抓住一个区分：整数的数值与其位长之间的区分，因为本书每一条不可行性论证都以此为基础。Jeff Erickson 的 *Algorithms* 免费发布于 [https://jeffe.cs.illinois.edu/teaching/algorithms/](https://jeffe.cs.illinois.edu/teaching/algorithms/)，采用 CC BY 4.0 许可，是更深入的处理，但 Erickson 明确表示它并非算法入门，所以应第二本再读。Erickson 的“Appendix II: Solving Recurrences”是一份单独 22 页的讲义，位于 [https://jeffe.cs.illinois.edu/teaching/algorithms/notes/99-recurrences.pdf](https://jeffe.cs.illinois.edu/teaching/algorithms/notes/99-recurrences.pdf)，采用 CC BY-NC-SA 4.0 许可，而非教材的 CC BY 4.0。之后你应能回答上面的经典算法检查。

**Diffie-Hellman 与 ECDH。** NIST SP 800-56A Rev. 3，*Recommendation for Pair-Wise Key-Establishment Schemes Using Discrete Logarithm Cryptography*，免费发布于 [https://csrc.nist.gov/pubs/sp/800/56/a/r3/final](https://csrc.nist.gov/pubs/sp/800/56/a/r3/final)，涵盖当前使用的有限域形式与椭圆曲线形式。读它以掌握词汇，跳过参数表。原始论文是 Diffie 与 Hellman 的“New directions in cryptography”（Diffie &amp; Hellman, 1976）。X25519 在 RFC 7748 第 5 节“The X25519 and X448 Functions”中规定，位于 [rfc-editor.org/rfc/rfc7748](https://www.rfc-editor.org/rfc/rfc7748)（Langley et al., 2016）；P-256 及其他 NIST 曲线在 NIST SP 800-186（Chen et al., 2023）中。之后你应能回答上面的 Diffie-Hellman 检查。

**对称原语。** AES 是 FIPS 197，*Advanced Encryption Standard (AES)*，免费发布于 [https://csrc.nist.gov/pubs/fips/197/final](https://csrc.nist.gov/pubs/fips/197/final)。GCM 认证模式是 NIST SP 800-38D，*Recommendation for Block Cipher Modes of Operation: Galois/Counter Mode (GCM) and GMAC*，免费发布于 [https://csrc.nist.gov/pubs/sp/800/38/d/final](https://csrc.nist.gov/pubs/sp/800/38/d/final)。SHA-2 是 FIPS 180-4，位于 [https://csrc.nist.gov/pubs/fips/180-4/upd1/final](https://csrc.nist.gov/pubs/fips/180-4/upd1/final)，SHA-3 是 FIPS 202，位于 [https://csrc.nist.gov/pubs/fips/202/final](https://csrc.nist.gov/pubs/fips/202/final)。每份读摘要和引言，不必再往下。第 3 章给出本书实际使用的哈希安全性质。之后你应能回答上面的对称原语检查。

**TLS 1.3 与证书。** RFC 9846 第 2 节“Protocol Overview”免费发布于 [rfc-editor.org/rfc/rfc9846](https://www.rfc-editor.org/rfc/rfc9846)，给出了第 1 章所假定的层次的握手（Rescorla, 2026）。RFC 9846 于 2026 年 7 月发布，废止了 2018 年规定 TLS 1.3 的 RFC 8446。它是一次小幅更新，保留了 TLS 1.3 的版本号，并向后兼容。读到第 2.1 节即可停下。其后的恢复与 0-RTT 小节超出了前置范围。证书在 RFC 5280 *Internet X.509 Public Key Infrastructure Certificate and Certificate Revocation List (CRL) Profile* 中规定，免费发布于 [rfc-editor.org/rfc/rfc5280](https://www.rfc-editor.org/rfc/rfc5280)（Cooper et al., 2008）。读其引言了解模型即可，不必再往下。对于自测所问的身份检查，RFC 9525 第 6 节“Verifying Service Identity”位于 [rfc-editor.org/rfc/rfc9525](https://www.rfc-editor.org/rfc/rfc9525)，篇幅简短，且是其现行表述。之后你应能回答上面的 TLS 检查。第 28 章走查 TLS 迁移，第 29 章走查 PKI。

**数学语言。** Mike Rosulek，*The Joy of Cryptography*，免费发布于 [joyofcryptography.com](https://joyofcryptography.com/)。阅读“Math Review”附录，直接位于 [joyofcryptography.com/math-review](https://joyofcryptography.com/math-review/)，其中涵盖安全性定义所用的字符串与概率记号。集合与函数在那里以使用中出现，而非作为独立小节。之后你应能回答上面的数学语言检查。

**模运算与初等代数。** 从 Eric Lehman、F. Thomson Leighton 和 Albert R. Meyer 的 *Mathematics for Computer Science* 开始，采用 CC BY-SA 许可免费发布于 [https://courses.csail.mit.edu/6.042/spring18/mcs.pdf](https://courses.csail.mit.edu/6.042/spring18/mcs.pdf)，其第 9 章“Number Theory”从头构建整除性、同余和模逆，且节奏比下面这份参考更平缓。然后再次是 Shoup：第 1 章“Basic properties of the integers”，以及第 2 章“Congruences”。Shoup 一开始就难度较高，所以请做第 1 章的练习，而不是直接通读。本书第 2 章背后的材料全在这两章里。环、有限域和多项式材料在 Shoup 中更靠后。之后你应能回答上面的模运算检查。

**群论词汇。** 再次是 Shoup，采用第 2 版，本条目遵循其编号。第 2.7 节“Euler’s theorem and Fermat’s little theorem”是上一条目所给阅读的一部分，定义了元素模 $n$ 的乘法阶。第 6 章“Abelian groups”包含其余内容。读第 6.1 节了解定义与直积，6.2 节了解子群，6.3 节了解拉格朗日定理，6.4 节了解同态与同构，6.5 节了解循环群与元素的阶。Shoup 的 $\mathbb{Z}_n$ 即模 $n$ 加法下的整数，是阶为 $n$ 的循环群，例 6.56 推演出 $\mathbb{Z}_{n_1} \times \mathbb{Z}_{n_2}$ 何时循环。一般群在那里以加法记号书写，因此本书的 $g^k$ 就是 Shoup 的 $kg$，而标题为“Multiplicative notation”的段落翻译了主要定义。Shoup 只处理阿贝尔群，即运算可交换的群，而第一部分不使用其他种类。之后你应能回答上面的群论词汇检查。

**线性代数。** MIT OpenCourseWare 18.06SC *Linear Algebra*，Gilbert Strang 讲授，采用 CC BY-NC-SA 4.0 许可免费发布于 [https://ocw.mit.edu/courses/18-06sc-linear-algebra-fall-2011/](https://ocw.mit.edu/courses/18-06sc-linear-algebra-fall-2011/)。你只需其中六次课而非整门课程。在第一单元中，为秩选“Multiplication and Inverse Matrices”“Independence, Basis and Dimension”和“The Four Fundamental Subspaces”。在第二单元中，为行列式选“Properties of Determinants”和“Determinant Formulas and Cofactors”，为点积与长度选“Orthogonal Vectors and Subspaces”。第二单元第三次关于行列式的课“Cramer’s Rule, Inverse Matrix and Volume”在这里是可选的：第 7 章在用行列式的体积解读之处加以构建。Jim Hefferon 的 *Linear Algebra* 免费发布于 [hefferon.net/linearalgebra](https://hefferon.net/linearalgebra/)，以阅读材料而非视频覆盖同样的内容，见其向量空间、线性映射与矩阵、行列式各章。之后你应能回答上面的线性代数检查。

**离散概率。** Charles Grinstead 和 J. Laurie Snell，*Introduction to Probability*，免费 PDF 位于 [https://math.dartmouth.edu/~prob/prob/prob.pdf](https://math.dartmouth.edu/~prob/prob/prob.pdf)。读第 1.2 节了解离散分布，第 3.1 与 3.2 节了解排列与组合，第 4.1 节了解离散条件概率，第 6.1 与 6.2 节了解期望值与方差。MIT OpenCourseWare 6.042J *Mathematics for Computer Science* 位于 [https://ocw.mit.edu/courses/6-042j-mathematics-for-computer-science-spring-2015/](https://ocw.mit.edu/courses/6-042j-mathematics-for-computer-science-spring-2015/)，以讲座形式覆盖同样的词汇。之后你应能回答上面的离散概率检查。

**安全参数与可忽略概率。** 再次是 Rosulek，第 4 章“Modern Computational Cryptography”，位于 [joyofcryptography.com/comp](https://joyofcryptography.com/comp/)。其第 4.2 节“The asymptotic approach to provable security”正是把多项式运行时间与可忽略概率定义为它们本来的渐近陈述之处。Katz 与 Lindell 更深入地覆盖同样的内容。见[补充资料](#supporting-material)。之后你应能回答上面的可忽略概率检查。

**Python 3。** 官方 Python 教程位于 [docs.python.org/3/tutorial](https://docs.python.org/3/tutorial/)，覆盖本书所用内容。第 3 至 5 节读数据类型与控制流，第 9 节读类。对于上面检查的字节与整数部分，[`int.from_bytes`](https://docs.python.org/3/builtins/stdtypes.html#int.from_bytes) 与 [`secrets`](https://docs.python.org/3/library/secrets.html) 的标准库文档是参考，而 `secrets` 页面陈述了用于密钥的随机性与用于其他一切的随机性之间的区别。之后你应能回答上面的 Python 检查。

**量子计算入门读物（可选）。** Quantum Country 的“Quantum computing for the very curious”文章，由 Andy Matuschak 和 Michael Nielsen 撰写，免费发布于 [quantum.country/qcvc](https://quantum.country/qcvc)，以间隔重复提示介绍量子比特、量子门和量子电路。开始前有两点提醒。它有自己的前置条件，而本书并不共享这些条件：它声明假定你熟悉复数和线性代数，并熟悉经典逻辑门。而且它止步于通用量子计算，因此 Shor 算法只作为一个具名应用出现，没有推导。在第六部分之前没有任何内容需要它。第 1 章把 Shor 的多项式时间论断视为已引用的结果。

## <a id="supporting-material"></a>补充资料

这些教材是更深入的参考。阅读本书并不需要其中任何一本。上面的免费资源已足以满足前置条件。

- Cormen、Leiserson、Rivest 和 Stein，*Introduction to Algorithms*（CLRS）。覆盖的算法比 Erickson 更多，并在网络流、NP 完全性与随机化算法方面更深入。
- Nielsen 与 Chuang，*Quantum Computation and Quantum Information*（Nielsen &amp; Chuang, 2010）。一本研究生层次的教材。除 Shor 算法（第 5 章）外，它还涵盖量子搜索（第 6 章）、纠错（第 10 章）与量子信息论（第 12 章）。
- Katz 与 Lindell，*Introduction to Modern Cryptography*。一本围绕可证明安全性组织的密码学教材。第 1 至 3 章涵盖支撑本书每一条安全性定义的概率词汇，第 3.1 节是可忽略函数与渐近设定的参考。
- Jean-Philippe Aumasson，*Serious Cryptography: A Practical Introduction to Modern Encryption*，第 2 版（No Starch Press, 2024）。与本书所假定背景最接近的单本书：AES 与分组密码、哈希函数、认证加密、RSA、椭圆曲线与 TLS，为工程师而写，而非作为证明课程。如果自测中某项已部署密码学内容让你觉得不踏实，这本书很可能就是覆盖它的那一本。
- Christof Paar、Jan Pelzl 和 Tim Güneysu，*Understanding Cryptography: From Established Symmetric and Asymmetric Ciphers to Post-Quantum Algorithms*，第 2 版（Springer, 2024）。一本带演算习题的课程教材。第 2 版增加了一章后量子内容。Paar 的配套讲座视频与幻灯片免费发布于 [cryptography-textbook.com](https://www.cryptography-textbook.com/)，这使它成为偏好讲座而非阅读者的最佳选择。

## <a id="a-note-on-the-shape-of-the-book"></a>关于本书形态的一点说明

第 1 章假定读者具备经典算法的成熟度并接受一个量子结果，第 2 章从高中代数起步，两者之间的错位是刻意为之。第 1 章是激发本书其余部分的威胁简报。第 2 章是从零构建开始之处。

在量子方面较弱的读者有两个选择：先通读上面列出的 Quantum Country 入门读物，或把 Shor 的多项式时间论断视为已引用而继续。在第六部分之前两者都可以。量子方面较强但代数较弱的读者可以正常阅读第 1 章，并从第 2 章重建代数。

## <a id="references"></a>参考文献

- <a id="bib-nist_sp_800_186"></a>Chen, L., Moody, D., Regenscheid, A., Robinson, A., &amp; Randall, K. (2023). *Recommendations for Discrete Logarithm-Based Cryptography: Elliptic Curve Domain Parameters*. NIST SP 800-186. [https://doi.org/10.6028/NIST.SP.800-186](https://doi.org/10.6028/NIST.SP.800-186)
- <a id="bib-rfc5280"></a>Cooper, D., Santesson, S., Farrell, S., Boeyen, S., Housley, R., &amp; Polk, T. (2008). *Internet X.509 Public Key Infrastructure Certificate and Certificate Revocation List (CRL) Profile*. IETF RFC 5280. [https://doi.org/10.17487/RFC5280](https://doi.org/10.17487/RFC5280)
- <a id="bib-diffiehellman1976"></a>Diffie, W., &amp; Hellman, M. E. (1976). New directions in cryptography. *IEEE Transactions on Information Theory*, *22*(6), 644–654. [https://doi.org/10.1109/TIT.1976.1055638](https://doi.org/10.1109/TIT.1976.1055638)
- <a id="bib-rfc7748"></a>Langley, A., Hamburg, M., &amp; Turner, S. (2016). *Elliptic Curves for Security*. IETF RFC 7748. [https://doi.org/10.17487/RFC7748](https://doi.org/10.17487/RFC7748)
- <a id="bib-nielsenchuang2010"></a>Nielsen, M. A., &amp; Chuang, I. L. (2010). *Quantum Computation and Quantum Information: 10th Anniversary Edition*. Cambridge University Press. [https://www.cambridge.org/highereducation/books/quantum-computation-and-quantum-information/01E10196D0A682A6AEFFEA52D53BE9AE](https://www.cambridge.org/highereducation/books/quantum-computation-and-quantum-information/01E10196D0A682A6AEFFEA52D53BE9AE)
- <a id="bib-rfc9846"></a>Rescorla, E. (2026). *The Transport Layer Security (TLS) Protocol Version 1.3*. RFC 9846. [https://doi.org/10.17487/RFC9846](https://doi.org/10.17487/RFC9846)
- <a id="bib-shoup2009"></a>Shoup, V. (2009). *A Computational Introduction to Number Theory and Algebra* (2nd ed.). Cambridge University Press. [https://doi.org/10.1017/cbo9780511814549](https://doi.org/10.1017/cbo9780511814549)

---

**← 上一页：** [关于本书](about) ｜ **下一页：** [第 1 章：量子威胁](part-1-foundations/ch01-the-quantum-threat) →

[返回总目录](index)
