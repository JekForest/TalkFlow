关于 shared 包的 dist
shared 包比较特殊:
必须编译: 因为它是库,被 server 和 web 引用
dev 时也编译: tsc --watch 确保其他包能正确引用最新代码
这是正常的: 库包开发时需要持续编译供其他包使用

shared (库)
↓ 编译 (必须)
dist/index.js
↓ 被引用
server/web (应用)
所以 shared 有 dist 是正确的行为! 只是我加了 --preserveWatchOutput 让输出更清晰。

--preserveWatchOutput 不再清空终端；每次重新编译：只在下方追加新的输出，保留之前的错误和日志。
