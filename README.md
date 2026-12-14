# Fire's Bilibili Downloader

一个给 Microsoft Edge 用的 B 站下载扩展。打开普通视频页或「稍后再看」播放页，点一下扩展图标，就能保存当前分 P 的视频或单独提取音频。合并和转码都在本机完成，无需安装 FFmpeg。

<img src="preview.png" width="480" alt="用测试素材演示下载页的格式、画质和音频选择">

## 安装和使用

1. 在仓库的 **Releases** 中下载文件名以 `-edge.zip` 结尾的附件，解压到一个可以长期保留的文件夹。GitHub 自动提供的 Source code 需要先构建。
2. 在 Edge 打开 `edge://extensions/`，开启开发人员模式，点击「加载解压缩的扩展」，选择包含 `manifest.json` 的文件夹。
3. 在普通视频页或「稍后再看」中打开视频，选好分 P，点击工具栏里的扩展图标。
4. 选择格式和质量，点击「选择位置并保存」。可以切回视频页，保存完成前请保持下载标签页打开。

更新时将新版解压到原安装目录，然后在扩展管理页点击「重新加载」。

## 格式怎么选

| 想保存的内容 | 格式 | 处理方式 |
| --- | --- | --- |
| 带声音的视频 | MP4 / MKV | 将视频和 AAC 音频合并，不重新编码 |
| 无声画面 | M4S | 直接保存原视频轨 |
| 原音频 | M4A | 直接保存 AAC 音频轨 |
| 兼容旧播放器的音频 | MP3 | 转为 192 kbps，有损编码 |

想保留原音质，选 M4A。遇到有声音但没有画面的播放器，可以试试 H.264 画质配 MP4。

## 支持范围和隐私

支持 `www.bilibili.com/video/` 下的普通视频和带 `bvid` 的 `/list/watchlater/` 播放页，需要视频提供独立 DASH 轨道。一次保存当前分 P。可选画质取决于当前播放权限和站点返回的轨道。暂不支持直播、番剧、受保护的内容和批量下载。请仅保存有权下载的内容。

扩展在点击图标后通过 `activeTab` 和 `scripting` 读取播放页，使用浏览器当前登录状态向 B 站请求播放信息。`bilivideo.com` 和 `bilivideo.cn` 的站点权限用于读取媒体。`declarativeNetRequestWithHostAccess` 为扩展发出的媒体请求设置 B 站来源。扩展不设置数据收集服务器，也不上传下载文件。

如果切换了分 P 或媒体链接过期，点「重新读取」。如果页面仍然无法识别，请刷新原播放页，再点扩展图标。B 站接口变化可能影响可用性。

## 从源码构建

本地验证环境为 Windows x64、Node.js 24 和 Microsoft Edge。在项目根目录执行以下命令。

```sh
npm ci
npm run build
```

在 Edge 加载生成的 `Edge-Bili/` 文件夹。修改 `src/` 后重新构建并在 Edge 重新加载。`npm run package` 会生成包含版本号的安装 ZIP。

`npm test` 在 Windows x64 上使用独立的 Edge 配置和本地生成的测试素材，检查五种格式的导出和解码。测试模拟播放页和媒体请求，不验证线上接口。测试用 FFmpeg 随 npm 可选依赖安装。

第三方组件和许可见 [THIRD_PARTY.md](THIRD_PARTY.md)。本项目与哔哩哔哩无隶属关系。
