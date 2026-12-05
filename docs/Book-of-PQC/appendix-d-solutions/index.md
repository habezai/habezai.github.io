---
title: Appendix-D-Exercise-Solutions
parent: Book-of-PQC
---

# <a id="_top"></a>附录 D：习题解答

[首页](../index) › [附录](../appendices/index) › 附录 D：习题解答

## 本页目录

- [第一部分：基础](#part-i-foundations)
- [第二部分：基于格的密码学](#part-ii-lattice-based-cryptography)
- [第三部分：基于哈希的签名](#part-iii-hash-based-signatures)
- [第四部分：基于编码和基于同源的密码学](#part-iv-code-based-and-isogeny-based-cryptography)
- [第五部分：迁移与部署](#part-v-migration-and-deployment)
- [第六部分：后量子零知识](#part-vi-post-quantum-zero-knowledge)
- [第七部分：后量子区块链](#part-vii-post-quantum-blockchain)

本附录为每一道计算题和推导题收集了一份完整解答，并为每一道开放式习题附有一段编辑说明，指出一份出色的回答应当涉及哪些内容。每章一页，按章号排列。

条目分为两类：

1. **解答**，针对计算题和推导题（运行教学用代码、完成算术运算、推演证明）。条目给出完整的答案，包括代码、数学推导及所有推导步骤。
2. **编辑说明**，针对开放式习题（论证某个立场、设计一个系统、写一段没有唯一标准答案的分析）。条目勾勒出一份出色的回答应当涵盖的内容（应引用哪些来源、应做出哪些区分、应避免哪些陷阱），而不强加一个唯一正确的答案。

这里演练的各个例程也以代码形式提供。每一章在[配套仓库](https://github.com/Encryptorium/book-of-pqc-code)的 `solutions/` 下都有一个参考包，`exercises/` 下则是同一个包、但其中所讲授的函数被留空，`tests/` 下还有一个 pytest 测试套件，可验证其中任意一棵目录树。[附录 C：环境搭建](../appendices/appendix-c-environment-setup)介绍了如何克隆仓库、配置环境以及运行它们。

每一章只要设有练习一节，这里就有对应的页面。记号沿用[附录 B：记号](../appendices/appendix-b-notation)。解答中使用但未在此处重新定义的术语，其定义见[附录 A：术语表](../appendices/appendix-a-glossary)。

## <a id="part-i-foundations"></a>第一部分：基础

- [第 1 章：量子威胁](ch01)
- [第 2 章：数学预备知识](ch02)
- [第 3 章：困难问题概览](ch03)
- [第 4 章：从经典到后量子](ch04)
- [第 5 章：KEM、密钥协商与公钥加密之比较](ch05)
- [第 6 章：重新审视数字签名](ch06)

## <a id="part-ii-lattice-based-cryptography"></a>第二部分：基于格的密码学

- [第 7 章：面向程序员的格](ch07)
- [第 8 章：LWE 问题](ch08)
- [第 9 章：Ring-LWE 与 Module-LWE](ch09)
- [第 10 章：从零实现 Regev 加密](ch10)
- [第 11 章：从零实现 ML-KEM（FIPS 203）](ch11)
- [第 12 章：从零实现 ML-DSA（FIPS 204）](ch12)
- [第 13 章：格密码分析](ch13)

## <a id="part-iii-hash-based-signatures"></a>第三部分：基于哈希的签名

- [第 14 章：基于哈希函数的一次性签名](ch14)
- [第 15 章：多次签名](ch15)
- [第 16 章：FORS 与无状态超树](ch16)
- [第 17 章：从零实现 SLH-DSA（FIPS 205）](ch17)
- [第 18 章：基于哈希的签名密码分析](ch18)

## <a id="part-iv-code-based-and-isogeny-based-cryptography"></a>第四部分：基于编码和基于同源的密码学

- [第 19 章：面向密码学者的编码理论](ch19)
- [第 20 章：McEliece：最早的后量子密码](ch20)
- [第 21 章：HQC，一个教学用实现](ch21)
- [第 22 章：面向程序员的同源](ch22)
- [第 23 章：玩具环境下的 SQIsign](ch23)
- [第 24 章：多变量签名方案](ch24)

## <a id="part-v-migration-and-deployment"></a>第五部分：迁移与部署

- [第 25 章：盘点是第一步：CBOM](ch25)
- [第 26 章：密码敏捷性](ch26)
- [第 27 章：实践中的混合方案](ch27)
- [第 28 章：TLS 1.3 迁移](ch28)
- [第 29 章：PKI 与代码签名](ch29)
- [第 30 章：运营一个后量子迁移项目](ch30)

## <a id="part-vi-post-quantum-zero-knowledge"></a>第六部分：后量子零知识

- [第 31 章：四层分解](ch31)
- [第 32 章：后量子安全的承诺方案](ch32)
- [第 33 章：QROM 中的 Fiat-Shamir](ch33)
- [第 34 章：重访 STARK 与 FRI](ch34)
- [第 35 章：案例研究：Zcash、ZKsync、Starknet](ch35)

## <a id="part-vii-post-quantum-blockchain"></a>第七部分：后量子区块链

- [第 36 章：区块链的量子威胁模型](ch36)
- [第 37 章：Layer-1 签名迁移：Bitcoin 与 Ethereum](ch37)
- [第 38 章：钱包、地址与密钥轮换](ch38)
- [第 39 章：共识与质押签名](ch39)
- [第 40 章：ZK rollup 面临的量子威胁](ch40)
- [第 41 章：治理、硬分叉与迁移案例研究](ch41)

---

**← 上一页：** [附录 C：环境搭建](../appendices/appendix-c-environment-setup) ｜ **下一页：** [附录 D：第 1 章习题解答](ch01) →

[返回附录索引](../appendices/index) ｜ [返回总目录](../index)
