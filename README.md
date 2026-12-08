# Nova Career Lab · Public Demo v0.2.4

主动发现职业可能性的求职网页体验。以虚构女性求职者Nova的完整经历、教育、技能和偏好为背景，提供8个虚构岗位及通勤信息。人物与招聘均为演示数据，不能实际投递。

## 体验

进入site/index.html对应的网页地址，先看体验说明或虚构档案，给岗位留下💗、👀、⚡或×。反馈后继续下一份；可以按分类找回、修改及撤回。搜索、机会类型、通勤/远程筛选与排序仍可使用。

选择、通勤设置、筛选及浏览位置只留在当前浏览器/当前站点路径。刷新后可继续，换设备、清除网站数据或无痕窗口可能不会保留。重新开始须确认，只清除当前Demo的记录。

反馈入口不自动上传内容。选择几项体验感受后，复制或下载文字，自行回到邀请笔记评论区或私信发送；不附带履历、岗位选择、设备标识或时间。

## 发布状态

这是Nova Career Lab的公开Demo发布目录。项目专用GitHub账号已确认为[Nova-career-lab](https://github.com/Nova-career-lab)，公开名称为Nova，网页标识为Nova Career Lab。头像取自该账号公开头像并内嵌到网页，不依赖访客请求外部头像服务。IDENTITY_POLICY.json已核对专用账号的匿名提交地址，署名Nova；没有继承私人仓库历史。仅使用专用账号发布，不能混用其他个人账号。

站点文件在site/，校验命令：

```text
node scripts/verify-release.mjs
```

实际部署前，维护者重新生成清单，并确认完整仓库历史、作者与committer均符合专用身份策略。运行：

```text
node scripts/verify-release.mjs --require-ready
```

GitHub Pages使用GitHub Actions。工作流只允许手动运行，并默认不勾选publish；不会因push自动发布。只有site/被上传为站点。

## 资料边界

仅包括共享网页代码、虚构场景、公开说明和发布检查。私人数据、个人档案、开发聊天、截图原图、机器路径和旧Git历史均不属于此目录。未来更新继续从共享代码和虚构数据白名单生成，不从私人文件夹批量复制。

参阅[PRIVACY.md](PRIVACY.md)、[CHANGELOG.md](CHANGELOG.md)。

## v0.2.4

延续米白与深绿，以开放式条目、细线、留白和字号组织信息；四种反馈、通勤筛选与本地体验进度保持。示例人物统一为Nova，八个岗位、薪资和路线仍为虚构数据。演示投递进度只用于本机体验，不会发送申请或采集个人资料。

公开体验：https://nova-career-lab.github.io/career-lab-demo/
