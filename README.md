# 奶蛙转化器

> **原项目与作者**  
> 基于 [Spu7Nix](https://github.com/Spu7Nix) 的开源项目 [obamify](https://github.com/Spu7Nix/obamify) 改编。原项目采用 MIT 许可证，版权和许可声明见 [LICENSE](LICENSE)。

上传照片后，网页会用原图像素拼出奶蛙轮廓，再将轮廓外的像素淡成白色。支持调整播放进度和保存 GIF。

[在线使用](https://foyos.github.io/milk-frog/index.html?v=20261209-mask)

## 本地运行

在仓库目录运行 `python -m http.server 8000`，然后访问 [本地页面](http://localhost:8000/)。

奶蛙参考图由用户提供，原作者和图片授权信息尚未确认。代码的 MIT 许可证不涵盖该图片。

## 相关项目

[像素重排](https://github.com/Foyos/pixel-rearrange) 支持自行选择源图和目标图，提供 Windows 应用和离线网页版。
