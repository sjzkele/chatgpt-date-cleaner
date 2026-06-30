# ChatGPT Date Cleaner

按日期预览、选择并批量删除 ChatGPT 网页会话的 Chrome 扩展。

> 非 OpenAI 官方产品。本项目与 OpenAI 没有从属、授权或合作关系。

## 功能

- 默认筛选今天创建的会话，也可选择其他日期
- 删除前预览会话标题
- 默认全部勾选，可取消勾选需要保留的会话
- 显示实际待删除数量
- 输入“删除”后二次确认
- 逐条处理，单条失败不会中断整个任务

ChatGPT 官方支持逐条删除或删除全部会话，但目前没有提供按日期筛选和部分勾选批量删除的功能。

## 安装

目前请使用开发者模式安装：

1. 下载本仓库并解压。
2. 在 Chrome 地址栏打开 `chrome://extensions/`。
3. 开启右上角“开发者模式”。
4. 点击“加载已解压的扩展程序”。
5. 选择包含 `manifest.json` 的项目文件夹。
6. 打开或刷新 [ChatGPT](https://chatgpt.com/)。

## 使用

1. 点击 ChatGPT 页面右下角的“清理会话”。
2. 选择日期，然后点击“扫描并预览”。
3. 核对标题，取消勾选需要保留的会话。
4. 点击红色按钮，确认待删除数量。
5. 按提示输入“删除”，并保持页面打开直至完成。
6. 刷新 ChatGPT，更新左侧会话列表。

## 重要警告

- 删除的会话无法通过本扩展恢复。
- 务必在删除前核对日期、数量和标题。
- 日期按照电脑当前时区以及会话创建时间计算，不是最后更新时间。
- 项目、工作区或归档会话能否被扫描，取决于 ChatGPT 返回的列表。
- 扩展依赖 ChatGPT 网页使用的内部接口。ChatGPT 改版后，扩展可能暂时失效。

## 隐私

扩展只在 `chatgpt.com` 和旧域名 `chat.openai.com` 运行。会话标题、标识符和创建时间仅在当前浏览器页面中用于筛选和删除，不会发送到开发者服务器，也不包含分析、广告或追踪代码。

详情参见 [PRIVACY.md](PRIVACY.md)。

## 权限说明

- `chatgpt.com` / `chat.openai.com`：读取会话列表并执行用户确认的删除操作。
## 开发

本项目使用原生 JavaScript、CSS 和 Manifest V3，无需构建步骤。

修改文件后：

1. 打开 `chrome://extensions/`。
2. 点击本扩展卡片上的“重新加载”。
3. 刷新 ChatGPT 页面。

提交前可运行：

```bash
node --check content.js
node --check network-observer.js
```

## 已知限制

- ChatGPT 内部接口没有公开稳定性承诺。
- 删除过程需要保持页面开启。
- ChatGPT 的界面、权限或接口调整可能需要同步更新本扩展。

## 参与贡献

欢迎提交 Issue 和 Pull Request。安全问题请按 [SECURITY.md](SECURITY.md) 中的方式报告。

## 许可证

[MIT License](LICENSE)

---

## English

ChatGPT Date Cleaner is an unofficial Chrome extension that previews, selects, and bulk-deletes ChatGPT conversations created on a chosen date.

It runs locally in the browser, sends no conversation data to a developer-controlled server, and requires explicit confirmation before deletion. Deleted chats cannot be restored. See [PRIVACY.md](PRIVACY.md) and the installation instructions above.
