---
title: Book-of-PQC
---

# <a id="_top"></a>后量子密码学之书

## <a id="from-understanding-to-implementation"></a>从理解到实现。

学习数学、构建实现、审视攻击，并规划一次真实的迁移。继续深入后量子零知识与区块链系统。

到本书结束时，你将已经从头实现四个后量子族各一个成员：基于格的、基于哈希的、基于编码的和基于同源的。格部分构建两个实现，ML-KEM 和 ML-DSA。这两个以及 SLH-DSA 都会对照 NIST 官方测试向量进行校验。基于编码和基于同源的构建是教学用玩具，每一章都会说明其代码与它所模拟的方案存在哪些差异。多变量签名有一章并配有一个完整演算的玩具 UOV，而不是从零实现。你将理解每个方案为何存在、其假设是什么、它能抵抗哪些攻击，以及如何规划将一个真实系统迁移到后量子密码学。你将准备好分析零知识系统的哪些层必须改变以保持后量子安全性。

关于本书面向的读者与假定背景，见[关于本书](about)与[前置知识](prerequisites)。

> **阅读提示：** 本套文档为纯 Markdown；数学公式使用 KaTeX 语法，请在支持 KaTeX 的阅读器中打开（GitHub、VS Code、Obsidian、Typora）。交互式 demo 需用浏览器打开 `demos/` 下的 HTML 文件。

## 快速入口

- [关于本书](about)
- [前置知识](prerequisites)
- [附录](appendices/index)
- [附录 D：习题解答](appendix-d-solutions/index)

## <a id="contents"></a>目录

### 第一部分：基础

1. [量子威胁](part-1-foundations/ch01-the-quantum-threat)
2. [数学预备知识](part-1-foundations/ch02-mathematical-preliminaries)
3. [困难问题概览](part-1-foundations/ch03-hard-problems-at-a-glance)
4. [从经典到后量子](part-1-foundations/ch04-from-classical-to-post-quantum)
5. [KEM、密钥协商与公钥加密的对比](part-1-foundations/ch05-kem-vs-key-agreement-vs-pke)
6. [重新审视数字签名](part-1-foundations/ch06-digital-signatures-reconsidered)

### 第二部分：基于格的密码学

7. [写给程序员的格](part-2-lattices/ch07-lattices-for-programmers)
8. [LWE 问题](part-2-lattices/ch08-the-lwe-problem)
9. [Ring-LWE 与 Module-LWE](part-2-lattices/ch09-ring-lwe-and-module-lwe)
10. [从零实现 Regev 加密](part-2-lattices/ch10-regev-encryption-from-scratch)
11. [从零实现 ML-KEM（FIPS 203）](part-2-lattices/ch11-mlkem-from-scratch)
12. [从零实现 ML-DSA（FIPS 204）](part-2-lattices/ch12-mldsa-from-scratch)
13. [格密码分析](part-2-lattices/ch13-lattice-cryptanalysis)

### 第三部分：基于哈希的签名

14. [基于哈希函数的一次性签名](part-3-hash-based/ch14-one-time-signatures-from-hash)
15. [多次签名](part-3-hash-based/ch15-many-time-signatures)
16. [FORS 与无状态超树](part-3-hash-based/ch16-fors-and-stateless-hypertree)
17. [从零实现 SLH-DSA（FIPS 205）](part-3-hash-based/ch17-slh-dsa-fips-205)
18. [基于哈希的签名密码分析](part-3-hash-based/ch18-hash-based-signature-cryptanalysis)

### 第四部分：基于编码与基于同源的密码学

19. [写给密码学者的编码理论](part-4-code-isogeny/ch19-coding-theory-for-cryptographers)
20. [McEliece：最初的后量子密码](part-4-code-isogeny/ch20-mceliece-the-original-pqc)
21. [HQC：一个教学用实现](part-4-code-isogeny/ch21-hqc-from-scratch)
22. [写给程序员的同源](part-4-code-isogeny/ch22-isogenies-for-programmers)
23. [玩具设定下的 SQIsign](part-4-code-isogeny/ch23-sqisign-from-scratch)
24. [多变量签名方案](part-4-code-isogeny/ch24-the-other-families)

### 第五部分：迁移与部署

25. [先做盘点：CBOM](part-5-migration-deployment/ch25-inventory-first-cbom)
26. [密码敏捷性](part-5-migration-deployment/ch26-crypto-agility)
27. [混合方案实践](part-5-migration-deployment/ch27-hybrid-schemes-in-practice)
28. [TLS 1.3 迁移](part-5-migration-deployment/ch28-tls-migration)
29. [PKI 与代码签名](part-5-migration-deployment/ch29-pki-code-signing)
30. [运行一项 PQ 迁移计划](part-5-migration-deployment/ch30-running-a-pq-migration-program)

### 第六部分：后量子零知识

31. [四层分解](part-6-post-quantum-zero-knowledge/ch31-four-layer-decomposition)
32. [PQ 安全的承诺方案](part-6-post-quantum-zero-knowledge/ch32-commitment-schemes)
33. [QROM 中的 Fiat-Shamir](part-6-post-quantum-zero-knowledge/ch33-fiat-shamir-qrom)
34. [再论 STARK 与 FRI](part-6-post-quantum-zero-knowledge/ch34-starks-fri-revisited)
35. [案例研究：Zcash、ZKsync、Starknet](part-6-post-quantum-zero-knowledge/ch35-case-studies)

### 第七部分：后量子区块链

36. [区块链的量子威胁模型](part-7-pqc-blockchain/ch36-blockchain-threat-model)
37. [Layer-1 签名迁移：Bitcoin 与 Ethereum](part-7-pqc-blockchain/ch37-l1-signature-migration)
38. [钱包、地址与密钥轮换](part-7-pqc-blockchain/ch38-wallets-addresses-key-rotation)
39. [共识与质押签名](part-7-pqc-blockchain/ch39-consensus-staking-signatures)
40. [量子威胁对 zk rollup 的影响](part-7-pqc-blockchain/ch40-zk-rollups-under-quantum)
41. [治理、硬分叉与迁移案例研究](part-7-pqc-blockchain/ch41-governance-hard-forks-case-studies)

### 附录

- [附录 A：术语表](appendices/appendix-a-glossary)
- [附录 B：符号参考](appendices/appendix-b-notation)
- [附录 C：环境配置](appendices/appendix-c-environment-setup)
- [附录 D：习题解答](appendix-d-solutions/index)

## <a id="about-the-author"></a>关于作者

由 Andreas Renz 为 Encryptorium 撰写。本书基于已发表的博客文章、后量子就绪评估框架，以及自行发布的技术报告 [*Post-Quantum Risk in Deployed Zero-Knowledge Architectures: A Layered Analysis*](https://doi.org/10.5281/zenodo.21425310)（2026 年，未经同行评审）。

---

*来源：Book of PQC(2026-12-05), https://book.encryptorium.com/, CC BY-SA 4.0. 作者：Andreas Renz / Encryptorium。正文许可 CC BY-SA 4.0；代码许可 MIT。*
