# GOOD THINGS CLUB.

**2027, Good Things Are Coming.** 扭出你的 2027。

三款主题扭蛋机，十款 3D 礼物，34 条中英双语祝福，还有机会抽到隐藏款。所有祝福均为随机娱乐内容。

1. 选一款主题，按住机身旋钮向右拖动，过卡点就会掉落一颗胶囊。也可以聚焦旋钮后按 Enter 或空格。
2. 点胶囊或「点击开蛋」揭晓。点「稍后开」可以先扭下一颗，桌上的胶囊保留原来的主题和结果。
3. 点「保存祝福卡」生成 PNG。手机浏览器可在弹出的预览里长按保存。

可以随时开关 ASMR。整个体验在浏览器中运行，无需账户。现代浏览器需支持 WebGL 2。

## Play in English

Pick a machine and drag the knob to the right until it clicks. Tap the fallen capsule to see your 3D gift and bilingual wish. Save a PNG card or return to the machine for another turn. The three themes share the ASMR setting. All wishes are random and for entertainment.

## 进阶交互

- **手势与骨骼线**。点「开启手势」并允许摄像头，按提示只用右手校准。扭蛋出现后，用右手拇指与食指先捏合，再慢慢张开。打开「骨骼线」可显示双手追踪，校准后的右手有效捏合时变金色。
- **耳机＋手势**。用左耳 AirPod 转出扭蛋，再用校准后的右手开蛋。鼠标、触屏和点击开蛋也能单独使用。

电脑端可点「竖屏录制」，再开启手势与骨骼线。隐藏操作控件后，用系统录屏框选中间的 9:16 区域。右上角「中文 / EN」可切换界面语言，祝福卡仍为双语。

## AirPods 采集助手

需要 Apple 芯片 Mac、支持运动数据的 AirPods、Node.js 22 或更新版和免费的 Xcode Command Line Tools。助手编译目标为 macOS 14 或更新版。原本机版已验证 AirPods Pro 第二代左耳；其他型号未经验证。

1. 下载本仓库 ZIP 并解压，准备 Node.js 和 Xcode Command Line Tools。若尚未装命令行工具，可在终端运行 `xcode-select --install`。打开 `tools/airpods/Run-Local.command`，首次启动会编译助手并打开本地游戏页面。
2. 本地页面直接点「连接 AirPods」。在线上页面使用桌面 Chrome 147 或更新版，在 AirPods 面板填入终端显示的连接码，再点「连接 AirPods」。浏览器提示回环网络访问时选择允许。
3. 在助手点「开始」，看到左耳就绪后校准旋转轴、设零位，再转动耳机。保持终端打开，结束按 Control+C。拒绝浏览器授权或助手断开后，仍可用鼠标或触屏。

摄像头画面在浏览器内处理，项目代码不会保存或上传画面。启用手势时，浏览器会向 jsDelivr 和 Google 下载固定版本的运行库与模型，资源服务会收到常规下载请求。采集助手仅监听本机回环地址。

## 更新 · Updates

本地助手与 Pages 使用同一套前端文件。保持资源路径相对，Pages 发布源使用 `main` 根目录。部署前检查依赖、隐私和实际运行环境。

第三方署名及许可证见 [Third-party notices](THIRD_PARTY_NOTICES.md)。
