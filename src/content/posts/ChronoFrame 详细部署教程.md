---
title: ChronoFrame 私人相册部署教程
published: 2026-11-14
pinned: false

image: "api"
slug: /ChronoFrame
# 标签
tags: ["ChronoFrame", "Docker"]
# 分类
category: 开源项目
draft: false
series: "开源项目"
description: "最近折腾了个叫 ChronoFrame 的开源照片画廊，能自动整理 EXIF 和拍摄地点，还能按地图浏览，体验特别棒。今天我把这套从 Docker 部署、域名解析到 SSL 证书配置的完整流程整理出来了，想自己搭个私人相册的朋友，跟着一步步来就行。"
descriptionSource: ai
---


## ChronoFrame 是什么？

### 项目定位

ChronoFrame 是一个可以自行部署的照片画廊。上传照片后，应用会提取 EXIF、生成预览并整理拍摄地点；访客可以按时间、相册或地图浏览，也能查看大图和播放实况照片

::github{repo="HoshinoSuzumi/chronoframe"}

在线演示：[https://photo.seasir.top/](https://photo.seasir.top/)

## 部署前建议
1. 用阿里云镜像源重新安装（推荐）
```bash
# 1. 清理冲突包
for pkg in docker.io docker-doc docker-compose docker-compose-v2 podman-docker containerd runc; do apt-get remove -y $pkg; done

# 2. 安装依赖
apt-get update && apt-get install -y ca-certificates curl gnupg

# 3. 添加阿里云镜像的 Docker GPG 密钥
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://mirrors.aliyun.com/docker-ce/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
chmod a+r /etc/apt/keyrings/docker.asc

# 4. 添加阿里云镜像的 Docker 软件源
echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://mirrors.aliyun.com/docker-ce/linux/ubuntu \
  $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | \
  tee /etc/apt/sources.list.d/docker.list > /dev/null

# 5. 更新并安装 Docker Engine + Compose 插件
apt-get update
apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
```

2. 验证：
   ```bash
   docker --version
   docker compose version

## 🐳 部署（推荐）

### Docker Compose部署

Docker Compose 是官方推荐的部署方式，便于管理和维护

- 创建工作目录

```sh
mkdir chronoframe && cd chronoframe
```

在当前目录下创建 `docker-compose.yml` 文件，内容如下：

```yaml
services:
  chronoframe:
    image: ghcr.nju.edu.cn/hoshinosuzumi/chronoframe:latest
    container_name: chronoframe
    restart: unless-stopped
    ports:
      - '3000:3000'
    volumes:
      - ./data:/app/data

```

- 启动容器

```sh
docker compose up -d
```

- 查看运行状态

```sh
docker compose ps
```

### Docker 命令直接部署

```sh
docker run -d \
  --name chronoframe \
  --restart unless-stopped \
  -p 3000:3000 \
  -v "$(pwd)/data:/app/data" \
  ghcr.io/hoshinosuzumi/chronoframe:latest
```

## 访问
:::tip
记得把安全规则端口 3000 放行，否则无法访问
:::
- 容器启动后，访问 `http://你的服务器IP:3000` 进入安装向导
- 输入管理员邮箱，设置管理员密码，确认密码

## 配置域名

- 进入域名托管平台，名称填写 `photo`，添加 A 记录指向你的服务器 IP 地址，配置 DNS 解析，等待解析生效

## 配置反代

- 配置反向代理以便于通过域名访问，进入[极目Linux桌面](https://www.gm.cn/)找到`Nginx站点管理器`，`新建站点`类型选择`反向代理`，目标代理地址：`http://127.0.0.1:3000`

![](https://resource-ai.helplook.net/docker_production/qkknm3s7/article/xik3H9Oz/image.png)

- 输入站点名称，填写域名 例如：`photo.seasir.top`，端口：`443`
![](https://resource-ai.helplook.net/docker_production/qkknm3s7/article/xik3H9Oz/image_5f077b1f6968.png)

- 完善站点名称，其他模式即可
![](https://resource-ai.helplook.net/docker_production/qkknm3s7/article/xik3H9Oz/image_cbeba1e71f8d.png)

- 进入编辑页面

![](https://resource-ai.helplook.net/docker_production/qkknm3s7/article/xik3H9Oz/image_59b26cbc5df8.png)

## 证书管理

- 进入`证书管理`-`申请证书`-`填写域名或者泛域名`,按要求去域名托管平台进行DNS验证即可
![](https://resource-ai.helplook.net/docker_production/qkknm3s7/article/xik3H9Oz/image_ddcc4aed8a86.png)

## 常见问题

### Matching photo is not ready
![](https://eoimg.seasir.top/api/img/SvR12ztt25OlOmsAV9OrPB/4c78f445-7c87-49a2-98aa-acda40efceec.png)

- 不是 “MOV 后缀不支持” 报错，是 Live Photo 匹配逻辑的警告，队列 worker 在尝试把这个 MOV 和对应的照片匹配，但是找不到还没处理好 / 不存在的那张照片，所以反复打警告，不一定代表视频本身不能入库。实际mov视频已经上传到服务器对应的目录了

解决方案：将HEIC格式的照片[转换工具](https://www.freeconvert.com/)为JPG或者PNG格式，再一起上传静态图片和视频，即可解决实况匹配问题