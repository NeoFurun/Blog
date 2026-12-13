# Dylan

> 记录生活里的日常碎片与小确幸

基于零成本纯静态架构（HTML + CSS + Vanilla JS）搭建的个人日常博客，采用 **千禧复古桌面风（Retro OS 98 / Y2K）**。

## 本地预览

```bash
python3 -m http.server 4173 --directory /data/projects/Geek/Blog
```

浏览器访问：`http://127.0.0.1:4173/`

## 文件结构

- `index.html`：Retro OS 98 桌面与主窗口、开始菜单、任务栏及「图片查看器.exe」结构
- `assets/css/style.css`：`#008080` 经典蓝绿桌面、`#D4D0C8` 3D 凹凸边框、分页栏与响应式样式
- `assets/js/app.js`：窗口路由、最小化/最大化/关闭控制、省略号折叠分页、标签筛选、阅读进度条、哈哈 +1 与桌面主题切换
- `assets/images/`：像素风图标、头像与插画
- `data/content.json`：博客配置、长故事与碎碎念数据源
- `.github/workflows/deploy.yml`：GitHub Pages 免费自动部署工作流（待确认上线后启用）
