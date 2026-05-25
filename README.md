# 便利店结账日语点读卡

这是一个可直接发布的静态 H5 内容产品：上传整个目录后，用户访问 `index.html` 即可学习。

## 本地预览

```bash
python3 -m http.server 8080
```

然后访问：

```text
http://localhost:8080
```

## 发布方式

把本目录里的文件整体上传到任意静态托管服务即可，例如 Cloudflare Pages、Vercel、Netlify、GitHub Pages、OSS/CDN、宝塔静态站点。

必须包含这些文件：

- `index.html`
- `styles.css`
- `app.js`
- `data.js`
- `audio/`
- `favicon.svg`
- `manifest.webmanifest`
- `sw.js`

## 访问方式

当前版本公开免费，用户打开页面即可学习全部内容，无需登录、购买或输入访问码。

## 已做成品能力

- 入口即内容，无需登录
- 6 页场景学习卡
- 点击句子播放真实日语音频
- 整页连续播放音频
- 讲解模块播放中文音频
- 打开页面后自动预加载音频，点击播放神经网络语音 mp3
- 长按句子查看解释和回答示例
- 全内容公开免费
- 30 秒讲解模块
- 收藏句子和学习进度本地保存
- 移动端安全区适配
- Web App manifest 和离线缓存

## 后续可接入

- 微信/支付宝支付和会员权益
- 真人录制音频
- 真人讲解视频或小程序 WebView
