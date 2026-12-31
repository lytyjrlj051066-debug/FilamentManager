# 依赖和权利说明

本项目未附开源许可证。第三方软件、服务、产品名和商标的权利归各自权利人。项目独立开发，与打印机、材料、电商或浏览器厂商无隶属或背书关系。

## 下载包

- 程序包含项目的 C# 启动器、HTML、CSS、JavaScript、矢量图形和由构建代码绘制的图标。
- 线盘由项目内的建模脚本生成。程序内嵌原创的着色遮罩和盘体渲染图，界面图标和装饰线条由代码绘制。界面调用系统字体，不分发字体文件。
- 随包工作簿使用虚构品牌、颜色和模拟价格。文档画面来自程序加载该示例及其虚构测试副本时的截图。
- 不捆绑 .NET Framework、浏览器、Python、Node.js、Pillow、Playwright 或办公软件。程序在运行时调用 Windows 所提供的系统组件和本机浏览器。

## 工具与组件

| 组件 | 用途 | 项目与声明 |
| --- | --- | --- |
| .NET Framework | 本地文件只读访问、本机 HTTP、C# 编译 | [Microsoft .NET Framework](https://dotnet.microsoft.com/en-us/download/dotnet-framework/net48) |
| 浏览器 Web API | 读取 ZIP、解析 XML、渲染界面 | 调用浏览器内置能力，无第三方 JavaScript 库随包分发 |
| Python | 构建、测试样本和打包 | [Python](https://www.python.org/psf/license/) |
| Pillow | 生成 Windows 图标 | [Pillow](https://github.com/python-pillow/Pillow/blob/main/LICENSE) |
| Blender | 可选，用项目脚本重新生成线盘图片，运行程序和常规构建都不依赖该软件 | [Blender](https://www.blender.org/about/license/) |
| Node.js | 运行交互测试 | [Node.js](https://github.com/nodejs/node/blob/main/LICENSE) |
| Playwright | 控制独立无界面测试浏览器 | [Playwright](https://github.com/microsoft/playwright/blob/main/LICENSE) |

Windows、Excel、Edge、Chrome 等名称仅用于描述兼容性。示例与表格字段不构成设备或材料厂商的官方建议。
