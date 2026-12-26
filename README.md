# Egern 脚本

自用 Egern 模块与脚本集合。

## 模块

### PDD百亿补贴会员打卡

自动获取 CK，每天 00:00 打卡、12:00 补跑防漏（同日已签的补跑静默不弹通知；打卡时间可在模块设置里改），抽奖日跳过。抓取 CK 和 CK 通知都有开关，原作者 [怎么肥事](https://github.com/ZenmoFeiShi/Qx)，Egern版改写 [TERRIERMON](https://github.com/Momentai77/egern-scripts)。

模块地址：`https://raw.githubusercontent.com/Momentai77/egern-scripts/main/pdd/PDD-checkin-v5.yaml`

安装：Egern → 工具 → 模块 → +，填入上面的地址并启用；确认 MITM 证书已安装并完全信任，然后打开拼多多百亿补贴会员打卡页，「抓取 CK」开关请保持打开：CK 过期后重新打开会员页会自动换新。「CK 通知」默认关，关了照样换新只是不弹；想看「CK 已更新」确认就打开它。

### 百度贴吧签到

自动获取 Cookie，每天 00:00 抢第一签签到全部关注的贴吧，12:00 / 20:00 补跑防漏签（当天已全签完的后续运行静默，不刷屏；签到时间可在模块设置里改）。抓取 Cookie 和 Cookie 通知都有开关，原作者 sazs34，Surge版 [mickeu](https://github.com/mickeu/surge)，Egern版改写 [TERRIERMON](https://github.com/Momentai77/egern-scripts)。

模块地址：`https://raw.githubusercontent.com/Momentai77/egern-scripts/main/tieba/Tieba-checkin-v2.yaml`

安装：Egern → 工具 → 模块 → +，填入上面的地址并启用；确认 MITM 证书已安装并完全信任，然后打开百度贴吧 App 点「我的」，等「Cookie 获取成功」通知。之后可在 Egern 脚本里手动运行一次「百度贴吧签到 [Sign]」验证。

