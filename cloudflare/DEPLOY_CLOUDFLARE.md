# Cloudflare Workers + KV 免费云端「哈哈 +1」配置指南

无需买服务器、无需安装本地 CLI，在 Cloudflare 网页端 2 分钟即可完成：

1. **创建 KV 存储空间**
   - 登录 [dash.cloudflare.com](https://dash.cloudflare.com/) → 左侧菜单 **Storage & Databases → KV** → 点击 **Create a namespace**，名称填 `BLOG_HAHA_KV`。
2. **创建 Worker**
   - 左侧菜单 **Compute (Workers) → Workers & Pages** → 点击 **Create → Create Worker**，名称可填 `dylan-blog-haha`，点击 **Deploy**。
3. **粘贴脚本并绑定 KV**
   - 进入刚创建的 Worker → 点击右上角 **Edit code**，清空默认代码并完整粘贴本仓库 [`haha-worker.js`](./haha-worker.js) 的内容，点击 **Deploy**。
   - 回到该 Worker 的 **Settings → Bindings**（或 Variables and Secrets）→ 点击 **Add → KV namespace**：
     - **Variable name** 必须填：`HAHA_KV`
     - **KV namespace** 选择：`BLOG_HAHA_KV`
     - 保存。
4. **把 Worker 地址填入博客**
   - 复制该 Worker 的访问地址（形如 `https://dylan-blog-haha.<你的子域>.workers.dev`）。
   - 打开 **Pages CMS**（`app.pagescms.org`）→ **博客内容与配置 → 站点与个人信息** → 将地址填入 **云端哈哈计数接口 URL** 并保存（约 15 秒自动部署生效）。
