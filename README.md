# Dylan

> 记录生活里的日常碎片与小确幸

基于零成本纯静态架构（HTML + CSS + Vanilla JS）搭建的个人日常博客，采用 **千禧复古桌面风（Retro OS 98 / Y2K）**，托管于 GitHub Pages。

## 线上地址

- 主页：`https://neofurun.github.io/Blog/`
- 仓库：`https://github.com/NeoFurun/Blog`

## 使用 Pages CMS 可视化写文章（推荐）

1. 打开 [app.pagescms.org](https://app.pagescms.org/) 并使用你的 GitHub 账号（`NeoFurun`）登录。
2. 授权访问 `NeoFurun/Blog` 仓库后，选择 **「博客内容与配置」**。
3. 在 **长故事 (Stories)** 或 **碎碎念 (Moments)** 中添加文章并可上传图片至 `assets/images/`，点击 **Save** 保存即自动提交并触发 GitHub Pages 部署更新。

## 本地预览

```bash
python3 -m http.server 4173 --directory /data/projects/Geek/Blog
```

浏览器访问：`http://127.0.0.1:4173/`

## 文件结构

- `index.html`：独立封面页、Retro OS 98 桌面与主窗口、开始菜单、任务栏及「图片查看器.exe」
- `assets/css/style.css`：`#008080` 经典蓝绿桌面、`#D4D0C8` 3D 凹凸边框、像素指针与响应式样式
- `assets/js/app.js`：封面/桌面路由、窗口最小化/最大化/关闭控制、图标拖拽框选、右键菜单、分页与互动逻辑
- `assets/images/`：像素风图标、头像与插画资源（Pages CMS 媒体目录）
- `data/content.json`：博客配置、长故事与碎碎念数据源
- `.pages.yml`：Pages CMS 可视化后台配置文件
- `.github/workflows/deploy.yml`：GitHub Pages 免费自动部署工作流
