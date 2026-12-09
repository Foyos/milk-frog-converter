# 奶蛙转化器

> **原项目与作者**  
> 基于 [Spu7Nix](https://github.com/Spu7Nix) 的开源项目 [obamify](https://github.com/Spu7Nix/obamify) 改编。原项目采用 MIT 许可证，版权和许可声明见 [LICENSE](LICENSE)。

免费开源的照片像素动画工具。上传照片后，网页会用原图像素拼出奶蛙轮廓，再将轮廓外的像素淡成白色。两个版本均支持调整播放进度和保存 GIF。

## 版本

| 版本 | 说明 | 在线体验 | 源码 |
| --- | --- | --- | --- |
| 基础版 | 将照片像素重排成静态奶蛙轮廓，并淡去周围像素 | [打开基础版](https://foyos.github.io/milk-frog/index.html?v=20261209-mask) | 仓库根目录 |
| 大笑试验版 | 重排和淡化之后，根据参考录屏中的姿态轮廓播放大笑动作 | [打开大笑版](https://foyos.github.io/milk-frog-laugh/index.html?v=1) | [laugh](laugh/) |

大笑版使用二维轮廓变形，部分像素可能被拉伸、重复或遮挡，嘴巴由背景留白表达。GIF 使用有限色表。

## 本地运行

在仓库目录运行 `python -m http.server 8000`，然后访问 [基础版](http://localhost:8000/) 或 [大笑版](http://localhost:8000/laugh/)。需要 Python 3 和现代浏览器。

奶蛙参考图及大笑版的动作参考录屏由用户提供，素材原作者及授权信息尚未独立确认。代码的 MIT 许可证不涵盖这些素材。

## 相关项目

[像素重排](https://github.com/Foyos/pixel-rearrange) 支持自行选择源图和目标图，提供 Windows 应用和离线网页版。
