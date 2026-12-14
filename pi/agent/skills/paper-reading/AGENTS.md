# 给 AI Agent 的说明

这个目录用于单篇论文精读。正式交付物是可独立阅读的 `精读笔记.md`，终端用于导航和讨论。

有人让你读 / 精读 / 讲解 / 拆解一篇论文时：

1. 先完整读取 `SKILL.md`、`references/notes-template.md`、可用的 `profile.md` 和已有笔记。按本轮要求、profile、默认逐站的顺序确定范围。
2. 第 0 步用 `scripts/fetch_paper.py <arXiv 链接 / PDF / 目录>` 拉材料，看一眼 `figures/_contact.png` 检查裁图。
3. 开讲前自己先读懂：读 `outline.md`、`paper.tex`，亲眼看关键的图；第一次讲之前读一遍 `references/examples.md`。
4. 按 `SKILL.md` 的「交付前验收」先写后读，再回复。一次讲完不逐站询问，追问更新原笔记。明确要求只读或只聊时不写入。
5. 图表用相对路径嵌入笔记。笔记公式用 LaTeX，终端口讲可用 Unicode。

依赖：Python 3 + PyMuPDF（`pip install pymupdf`）。代码只读，不替用户跑仓库脚本或装依赖。
