# USDT/TRY 多平台价格与深度对比

这是一个新手友好的纯前端项目，用公开市场接口显示多个平台的 USDT/TRY：

- Binance TR
- COINTR
- OKX TR
- BYBIT-TR
- WhiteBIT

页面会展示：

- 交易决策面板：输入 TRY 金额，模拟买入 USDT 并给出净成本排名
- 各平台最新价
- 买一、卖一
- 单个平台的买卖价差
- 多平台之间的最高买价、最低卖价、跨平台差价
- 各平台盘口深度，包含价格、数量和估算金额
- 公开 USD/TRY 外汇参考价格，包括 TradingView、Yahoo Finance、fxapi.app
- USD/USDT 隐含价格和当前盘口可套利数量估算

## 怎么运行

最简单的方法：

1. 打开 `index.html`
2. 用浏览器查看页面

如果本地文件模式被浏览器安全策略拦截，可以用 VS Code 的 Live Server 插件打开，或者把这个文件夹部署到 GitHub Pages / Vercel / Netlify。

## 文件说明

- `index.html`：网页结构
- `styles.css`：页面样式
- `app.js`：交易所接口配置、数据获取、差价计算、页面渲染
- `api/proxy.js`：给 COINTR、WhiteBIT、Yahoo Finance 使用的小代理，解决浏览器跨域限制
- `api/tradingview-usdtry.js`：通过 TradingView scanner 查询公开 USD/TRY 参考价格

## 重要说明

这个项目走的是“纯前端直接请求公开接口”的入门路线：

```text
浏览器网页 -> 交易所公开行情接口
```

优点是简单，不需要服务器。

缺点是某些交易所可能会限制跨域请求，或者某些法币交易对不在公开 API 里返回。如果页面显示某个平台失败，不代表代码整体坏了，通常是接口、地区、跨域或交易对支持问题。

COINTR 和 WhiteBIT 的公开接口在服务器端可以正常返回数据，但浏览器直接访问时可能会被 CORS 跨域策略拦截。所以项目里新增了 `api/proxy.js`。部署到 Vercel 后，页面会通过 `/api/proxy` 读取这些平台。

正式生产版本更建议升级为：

```text
浏览器网页 -> 你自己的后端代理 -> 多个交易所公开行情接口
```

这样更稳定，也方便以后加入缓存、数据库、报警、汇总日志。

## USD/TRY 外汇数据说明

页面里新增了公开 USD/TRY 价格区域。需要注意：

- USDT/TRY 是加密交易所现货交易对，很多平台有公开盘口接口
- USD/TRY 是法币外汇交易对，公开源通常提供参考价或延迟价，不一定提供真实成交盘口
- TradingView 查询通过 `api/tradingview-usdtry.js` 代理完成
- Yahoo Finance 查询通过 `api/proxy.js` 代理完成
- fxapi.app 是免 Key 汇率参考源，可以直接读取

本地 `file://` 预览时，TradingView 和 Yahoo Finance 可能不可用，因为它们需要服务端代理。部署到 Vercel 后，这两个接口会正常走 `/api`。

## USD/USDT 套利估算说明

页面里的 USD/USDT 不是直接交易对报价，而是这样换算出来的：

```text
USDT 的 USD 成本 = USDT/TRY 卖一价 / USD/TRY 公开参考价
USDT 的 USD 回收 = USDT/TRY 买一价 / USD/TRY 公开参考价
```

套利机会估算：

- 如果某个平台的 USDT/TRY 卖盘价格低于 USD/TRY 参考价，页面标记为“买入 USDT”机会
- 如果某个平台的 USDT/TRY 买盘价格高于 USD/TRY 参考价，页面标记为“卖出 USDT”机会
- 可套利交易量按当前选择的 5 / 10 / 20 档盘口累加
- 估算利润按 `价差 × 数量` 计算，单位是 TRY

这个估算没有扣除手续费、提现费、滑点、转账时间、出入金限制和账户额度，所以只能作为机会监控，不是交易建议。

## 交易决策面板说明

交易决策面板用于回答：

```text
我现在有 X TRY，在哪个平台买 USDT 最划算？
```

当前版本会读取每个交易所的卖盘，按输入的 TRY 金额模拟逐档吃单，计算：

- 预计获得 USDT
- 最优拆单方案，包括每个交易所的分配比例和买入金额
- 综合均价
- maker / taker 手续费
- 滑点
- 吃到第几档
- 深度是否足够

手续费目前支持每个交易所独立配置 maker / taker 费率。后续还可以继续加入提现费、入金成本、返佣、VIP 等级和最小下单量。

## 后续扩展方式

如果要增加新的交易所，在 `app.js` 的 `exchanges` 数组里新增一个配置，主要包括：

- `name`：显示名称
- `depthUrl()`：盘口接口
- `tickerUrl()`：最新价接口
- `parseDepth()`：把接口返回值转换成 bids / asks
- `parseTicker()`：取出最新价

页面其它部分会自动渲染。
