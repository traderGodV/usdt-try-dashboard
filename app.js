const DEFAULT_PAIR = "USDT/TRY";
const CHART_PERIODS = {
  "1d": { label: "1天", ms: 24 * 60 * 60 * 1000 },
  "3d": { label: "3天", ms: 3 * 24 * 60 * 60 * 1000 },
  "7d": { label: "7天", ms: 7 * 24 * 60 * 60 * 1000 },
  "1m": { label: "1月", ms: 30 * 24 * 60 * 60 * 1000 },
};
const MAX_HISTORY_AGE = CHART_PERIODS["1m"].ms;

const fxSources = [
  {
    id: "tradingview",
    name: "TradingView",
    pairLabel: "USD/TRY",
    nature: "公开扫描报价，通常为参考/延迟价格",
    needsServer: true,
    url: () => "/api/tradingview-usdtry",
    parse(payload) {
      return {
        price: Number(payload.price),
        bid: Number(payload.bid),
        ask: Number(payload.ask),
        time: payload.time ? new Date(payload.time) : null,
      };
    },
    link: "https://www.tradingview.com/symbols/USDTRY/",
  },
  {
    id: "yahoo",
    name: "Yahoo Finance",
    pairLabel: "USDTRY=X",
    nature: "公开金融报价，可能延迟",
    corsBlocked: true,
    url: () =>
      "https://query1.finance.yahoo.com/v8/finance/chart/USDTRY=X?range=1d&interval=1m",
    parse(payload) {
      const result = payload.chart?.result?.[0];
      const meta = result?.meta ?? {};
      const timestamps = result?.timestamp ?? [];
      const lastTimestamp = timestamps[timestamps.length - 1];

      return {
        price: Number(meta.regularMarketPrice),
        bid: Number(meta.bid),
        ask: Number(meta.ask),
        time: lastTimestamp ? new Date(lastTimestamp * 1000) : null,
      };
    },
    link: "https://finance.yahoo.com/quote/USDTRY=X/",
  },
  {
    id: "fxapi",
    name: "fxapi.app",
    pairLabel: "USD/TRY",
    nature: "免 Key 公开汇率参考价",
    url: () => "https://fxapi.app/api/USD/TRY.json",
    parse(payload) {
      return {
        price: Number(payload.rate),
        bid: null,
        ask: null,
        time: payload.timestamp
          ? new Date(payload.timestamp)
          : payload.date
            ? new Date(payload.date)
            : null,
      };
    },
    link: "https://fxapi.app/",
  },
];

const exchanges = [
  {
    id: "binance-tr",
    name: "Binance TR",
    pairLabel: "USDTTRY",
    fees: { maker: 0.1, taker: 0.1 },
    docs: "https://www.binance.tr/apidocs",
    depthUrl: (limit) =>
      `https://api.binance.me/api/v3/depth?symbol=USDTTRY&limit=${limit}`,
    tickerUrl: () => "https://api.binance.me/api/v3/ticker/24hr?symbol=USDTTRY",
    parseDepth(payload) {
      const depth = payload.data ?? payload;
      return normalizeBook(depth.bids ?? [], depth.asks ?? []);
    },
    parseTicker(payload) {
      const ticker = payload.data ?? payload;
      return Number(ticker.lastPrice ?? ticker.close ?? ticker.c);
    },
  },
  {
    id: "cointr",
    name: "COINTR",
    pairLabel: "USDTTRY",
    fees: { maker: 0.1, taker: 0.1 },
    docs: "https://www.cointr.com/",
    corsBlocked: true,
    depthUrl: (limit) =>
      `https://api.cointr.com/api/v2/spot/market/orderbook?symbol=USDTTRY&type=step0&limit=${limit}`,
    tickerUrl: () =>
      "https://api.cointr.com/api/v2/spot/market/tickers?symbol=USDTTRY",
    parseDepth(payload) {
      const depth = payload.data ?? payload;
      return normalizeBook(depth.bids ?? depth.buy ?? [], depth.asks ?? depth.sell ?? []);
    },
    parseTicker(payload) {
      const data = payload.data ?? payload;
      const ticker = Array.isArray(data) ? data[0] : data;
      return Number(ticker.lastPr ?? ticker.lastPrice ?? ticker.close ?? ticker.c);
    },
  },
  {
    id: "okx-tr",
    name: "OKX TR",
    pairLabel: "USDT-TRY",
    fees: { maker: 0.08, taker: 0.1 },
    docs: "https://www.okx.com/docs-v5/en/",
    depthUrl: (limit) =>
      `https://tr.okx.com/api/v5/market/books?instId=USDT-TRY&sz=${limit}`,
    tickerUrl: () => "https://tr.okx.com/api/v5/market/ticker?instId=USDT-TRY",
    parseDepth(payload) {
      const depth = Array.isArray(payload.data) ? payload.data[0] : payload.data ?? payload;
      return normalizeBook(depth.bids ?? [], depth.asks ?? []);
    },
    parseTicker(payload) {
      const data = Array.isArray(payload.data) ? payload.data[0] : payload.data ?? payload;
      return Number(data.last);
    },
  },
  {
    id: "bybit-tr",
    name: "BYBIT-TR",
    pairLabel: "USDTTRY",
    fees: { maker: 0.1, taker: 0.1 },
    docs: "https://bybit-exchange.github.io/docs/v5/market/orderbook",
    depthUrl: (limit) =>
      `https://api.bybit.com/v5/market/orderbook?category=spot&symbol=USDTTRY&limit=${limit}`,
    tickerUrl: () =>
      "https://api.bybit.com/v5/market/tickers?category=spot&symbol=USDTTRY",
    parseDepth(payload) {
      const depth = payload.result ?? payload.data ?? payload;
      return normalizeBook(depth.b ?? depth.bids ?? [], depth.a ?? depth.asks ?? []);
    },
    parseTicker(payload) {
      const result = payload.result ?? payload.data ?? payload;
      const ticker = Array.isArray(result.list) ? result.list[0] : result;
      return Number(ticker.lastPrice ?? ticker.last ?? ticker.close);
    },
  },
  {
    id: "whitebit",
    name: "WhiteBIT",
    pairLabel: "USDT_TRY",
    fees: { maker: 0.1, taker: 0.1 },
    docs: "https://docs.whitebit.com/",
    corsBlocked: true,
    depthUrl: (limit) =>
      `https://whitebit.com/api/v1/public/depth/result?market=USDT_TRY&limit=${limit}`,
    tickerUrl: () => "https://whitebit.com/api/v1/public/ticker?market=USDT_TRY",
    parseDepth(payload) {
      return normalizeBook(payload.bids ?? [], payload.asks ?? []);
    },
    parseTicker(payload) {
      const ticker = payload.result ?? payload.data ?? payload;
      return Number(ticker.last ?? ticker.close ?? ticker.lastPrice);
    },
  },
];

const state = {
  books: new Map(),
  fxPrices: new Map(),
  priceHistory: new Map(),
  pendingFeeEdits: new Map(),
  refreshTimer: null,
};

const els = {
  lowestAsk: document.querySelector("#lowestAsk"),
  lowestAskExchange: document.querySelector("#lowestAskExchange"),
  highestBid: document.querySelector("#highestBid"),
  highestBidExchange: document.querySelector("#highestBidExchange"),
  crossSpread: document.querySelector("#crossSpread"),
  crossSpreadPercent: document.querySelector("#crossSpreadPercent"),
  tradeDirection: document.querySelector("#tradeDirection"),
  tradeAmountLabel: document.querySelector("#tradeAmountLabel"),
  tryAmount: document.querySelector("#tryAmount"),
  feeMode: document.querySelector("#feeMode"),
  strategyMode: document.querySelector("#strategyMode"),
  decisionDirectionBadge: document.querySelector("#decisionDirectionBadge"),
  decisionVenue: document.querySelector("#decisionVenue"),
  decisionReason: document.querySelector("#decisionReason"),
  decisionUsdt: document.querySelector("#decisionUsdt"),
  decisionReceiveLabel: document.querySelector("#decisionReceiveLabel"),
  decisionAvg: document.querySelector("#decisionAvg"),
  decisionSlippage: document.querySelector("#decisionSlippage"),
  decisionBody: document.querySelector("#decisionBody"),
  decisionReceiveHeader: document.querySelector("#decisionReceiveHeader"),
  splitPlanSummary: document.querySelector("#splitPlanSummary"),
  splitPlanBody: document.querySelector("#splitPlanBody"),
  splitSpendHeader: document.querySelector("#splitSpendHeader"),
  splitReceiveHeader: document.querySelector("#splitReceiveHeader"),
  feeGrid: document.querySelector("#feeGrid"),
  applyFeeConfig: document.querySelector("#applyFeeConfig"),
  feeConfigStatus: document.querySelector("#feeConfigStatus"),
  toastModal: document.querySelector("#toastModal"),
  toastTitle: document.querySelector("#toastTitle"),
  toastMessage: document.querySelector("#toastMessage"),
  toastCountdown: document.querySelector("#toastCountdown"),
  toastConfirm: document.querySelector("#toastConfirm"),
  fxBenchmark: document.querySelector("#fxBenchmark"),
  arbHint: document.querySelector("#arbHint"),
  bestUsdtBuy: document.querySelector("#bestUsdtBuy"),
  bestUsdtBuyVenue: document.querySelector("#bestUsdtBuyVenue"),
  bestUsdtSell: document.querySelector("#bestUsdtSell"),
  bestUsdtSellVenue: document.querySelector("#bestUsdtSellVenue"),
  arbVolume: document.querySelector("#arbVolume"),
  arbProfit: document.querySelector("#arbProfit"),
  arbBody: document.querySelector("#arbBody"),
  comparisonBody: document.querySelector("#comparisonBody"),
  comparisonHint: document.querySelector("#comparisonHint"),
  bidDepthHeader: document.querySelector("#bidDepthHeader"),
  askDepthHeader: document.querySelector("#askDepthHeader"),
  fxBody: document.querySelector("#fxBody"),
  priceChart: document.querySelector("#priceChart"),
  depthLegend: document.querySelector("#depthLegend"),
  chartHint: document.querySelector("#chartHint"),
  chartRange: document.querySelector("#chartRange"),
  chartPeriod: document.querySelector("#chartPeriod"),
  exchangeBooks: document.querySelector("#exchangeBooks"),
  bookTemplate: document.querySelector("#exchangeBookTemplate"),
  statusDot: document.querySelector("#statusDot"),
  statusText: document.querySelector("#statusText"),
  updatedAt: document.querySelector("#updatedAt"),
  levelCount: document.querySelector("#levelCount"),
  refreshButton: document.querySelector("#refreshButton"),
};

const moduleButtons = [...document.querySelectorAll("[data-open-module]")];
const modulePanels = [...document.querySelectorAll("[data-module-panel]")];

function formatNumber(value, digits = 4) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return "--";
  }

  return Number(value).toLocaleString("zh-CN", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function formatPercent(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return "--";
  }

  return `${formatNumber(value, 3)}%`;
}

function setStatus(message, type = "ok") {
  els.statusText.textContent = message;
  els.statusDot.className = `status-dot ${type}`;
}

function setUpdatedAt(timestamp = Date.now()) {
  els.updatedAt.textContent = `更新于 ${new Date(timestamp).toLocaleTimeString("zh-CN")}`;
}

let toastTimer = null;
let toastCountdownTimer = null;

function closeToast() {
  window.clearTimeout(toastTimer);
  window.clearInterval(toastCountdownTimer);
  toastTimer = null;
  toastCountdownTimer = null;
  els.toastModal.classList.add("hidden");
  els.toastModal.setAttribute("aria-hidden", "true");
}

function showToast(title, message) {
  let remainingSeconds = 5;

  window.clearTimeout(toastTimer);
  window.clearInterval(toastCountdownTimer);

  els.toastTitle.textContent = title;
  els.toastMessage.textContent = message;
  els.toastCountdown.textContent = `${remainingSeconds} 秒后自动关闭`;
  els.toastModal.classList.remove("hidden");
  els.toastModal.setAttribute("aria-hidden", "false");

  toastCountdownTimer = window.setInterval(() => {
    remainingSeconds -= 1;

    if (remainingSeconds <= 0) {
      closeToast();
      return;
    }

    els.toastCountdown.textContent = `${remainingSeconds} 秒后自动关闭`;
  }, 1000);

  toastTimer = window.setTimeout(closeToast, 5000);
}

function openModule(moduleId) {
  const target = modulePanels.find((panel) => panel.dataset.modulePanel === moduleId);

  if (!target) {
    showToast("切换失败", "没有找到这个功能模块");
    return;
  }

  modulePanels.forEach((panel) => {
    panel.classList.toggle("active", panel === target);
  });
  moduleButtons.forEach((button) => {
    const isActive = button.dataset.openModule === moduleId;
    button.classList.toggle("active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });

  if (moduleId === "chart") {
    renderPriceChart();
  }

  target.scrollIntoView({ behavior: "smooth", block: "start" });
}

function normalizeRows(rows) {
  return rows
    .map((row) => {
      const price = Number(row[0] ?? row.price ?? row.px);
      const quantity = Number(row[1] ?? row.quantity ?? row.size ?? row.sz);

      return {
        price,
        quantity,
        total: price * quantity,
      };
    })
    .filter((row) => row.price > 0 && row.quantity > 0);
}

function normalizeBook(bids, asks) {
  return {
    bids: normalizeRows(bids),
    asks: normalizeRows(asks),
  };
}

function sumQuantity(rows) {
  return rows.reduce((sum, row) => sum + row.quantity, 0);
}

function sumTotal(rows) {
  return rows.reduce((sum, row) => sum + row.total, 0);
}

function formatTry(value) {
  return `${formatNumber(value, 2)} TRY`;
}

function formatUsdt(value) {
  return `${formatNumber(value, 4)} USDT`;
}

async function fetchJson(url) {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const payload = await response.json();

  if (
    payload.code !== undefined &&
    payload.code !== 0 &&
    payload.code !== "0" &&
    payload.code !== "00000"
  ) {
    throw new Error(payload.msg || payload.message || `接口返回 code=${payload.code}`);
  }

  if (payload.retCode !== undefined && payload.retCode !== 0) {
    throw new Error(payload.retMsg || `接口返回 retCode=${payload.retCode}`);
  }

  if (payload.success === false) {
    throw new Error(payload.message || "接口返回失败");
  }

  return payload;
}

function proxiedUrl(url) {
  return `/api/proxy?url=${encodeURIComponent(url)}`;
}

async function fetchExchangeJson(exchange, url) {
  if (!exchange.corsBlocked || window.location.protocol === "file:") {
    return fetchJson(url);
  }

  try {
    return await fetchJson(proxiedUrl(url));
  } catch (proxyError) {
    try {
      return await fetchJson(url);
    } catch (directError) {
      throw new Error(`代理失败：${proxyError.message}；直连失败：${directError.message}`);
    }
  }
}

async function fetchPublicFx(source) {
  const result = {
    ...source,
    price: null,
    bid: null,
    ask: null,
    time: null,
    error: null,
  };

  try {
    if (source.needsServer && window.location.protocol === "file:") {
      throw new Error("本地 file 预览无法调用服务端接口，请部署到 Vercel 后查看");
    }

    const url = source.url();
    const payload = await fetchExchangeJson(source, url);
    const parsed = source.parse(payload);

    result.price = Number.isFinite(parsed.price) ? parsed.price : null;
    result.bid = Number.isFinite(parsed.bid) ? parsed.bid : null;
    result.ask = Number.isFinite(parsed.ask) ? parsed.ask : null;
    result.time = parsed.time;

    if (!result.price) {
      throw new Error("没有读取到价格");
    }
  } catch (error) {
    if (source.corsBlocked && window.location.protocol === "file:") {
      result.error = "本地 file 预览可能被浏览器跨域限制拦截，请用 Vercel 部署后查看";
    } else {
      result.error = error.message;
    }
  }

  return result;
}

async function loadExchange(exchange, limit) {
  const result = {
    ...exchange,
    lastPrice: null,
    bids: [],
    asks: [],
    error: null,
    updatedAt: Date.now(),
  };

  try {
    const [depthPayload, tickerPayload] = await Promise.all([
      fetchExchangeJson(exchange, exchange.depthUrl(limit)),
      fetchExchangeJson(exchange, exchange.tickerUrl()),
    ]);

    const depth = exchange.parseDepth(depthPayload);
    const lastPrice = exchange.parseTicker(tickerPayload);

    result.bids = depth.bids;
    result.asks = depth.asks;
    result.bestBid = depth.bids[0]?.price ?? null;
    result.bestAsk = depth.asks[0]?.price ?? null;
    result.lastPrice =
      Number.isFinite(lastPrice) && lastPrice > 0
        ? lastPrice
        : midpoint(result.bestBid, result.bestAsk);
  } catch (error) {
    if (exchange.corsBlocked && window.location.protocol === "file:") {
      result.error = "本地 file 预览会被浏览器跨域限制拦截，请用 Vercel 部署后查看";
    } else {
      result.error = error.message;
    }
  }

  return result;
}

function midpoint(bid, ask) {
  if (!bid || !ask) {
    return null;
  }

  return (bid + ask) / 2;
}

function renderSummary() {
  const validBooks = [...state.books.values()].filter(
    (book) => book.bestBid && book.bestAsk && !book.error,
  );

  const lowestAsk = validBooks.reduce(
    (best, book) => (!best || book.bestAsk < best.bestAsk ? book : best),
    null,
  );
  const highestBid = validBooks.reduce(
    (best, book) => (!best || book.bestBid > best.bestBid ? book : best),
    null,
  );

  els.lowestAsk.textContent = formatNumber(lowestAsk?.bestAsk);
  els.lowestAskExchange.textContent = lowestAsk?.name ?? "等待数据";
  els.highestBid.textContent = formatNumber(highestBid?.bestBid);
  els.highestBidExchange.textContent = highestBid?.name ?? "等待数据";

  if (lowestAsk && highestBid) {
    const spread = highestBid.bestBid - lowestAsk.bestAsk;
    els.crossSpread.textContent = formatNumber(spread);
    els.crossSpreadPercent.textContent = formatPercent((spread / lowestAsk.bestAsk) * 100);
    return;
  }

  els.crossSpread.textContent = "--";
  els.crossSpreadPercent.textContent = "--";
}

function renderComparison() {
  const limit = Number(els.levelCount.value);

  els.comparisonHint.textContent = `最新价、买一、卖一和前 ${limit} 档深度`;
  els.bidDepthHeader.textContent = `前 ${limit} 档买量`;
  els.askDepthHeader.textContent = `前 ${limit} 档卖量`;

  els.comparisonBody.innerHTML = exchanges
    .map((exchange) => {
      const book = state.books.get(exchange.id);
      const spread =
        book?.bestBid && book?.bestAsk ? book.bestAsk - book.bestBid : null;
      const status = book?.error ? `失败：${book.error}` : book ? "正常" : "等待";
      const statusClass = book?.error ? "status-bad" : "status-good";

      return `
        <tr>
          <td>
            <strong>${exchange.name}</strong>
            <small>${exchange.pairLabel}</small>
          </td>
          <td>${formatNumber(book?.lastPrice)}</td>
          <td class="bid-price">${formatNumber(book?.bestBid)}</td>
          <td class="ask-price">${formatNumber(book?.bestAsk)}</td>
          <td>${formatNumber(spread)}</td>
          <td>${formatNumber(sumQuantity(book?.bids ?? []), 2)}</td>
          <td>${formatNumber(sumQuantity(book?.asks ?? []), 2)}</td>
          <td class="${statusClass}">${status}</td>
        </tr>
      `;
    })
    .join("");
}

function renderBookTable(rows, kind) {
  const maxQuantity = Math.max(...rows.map((row) => row.quantity), 1);

  if (!rows.length) {
    return `<tr><td colspan="3" class="empty-cell">暂无数据</td></tr>`;
  }

  return rows
    .map((row) => {
      const depthWidth = Math.max((row.quantity / maxQuantity) * 100, 4);
      const priceClass = kind === "ask" ? "ask-price" : "bid-price";
      const rowClass = kind === "ask" ? "ask-row" : "bid-row";

      return `
        <tr class="${rowClass}">
          <td class="${priceClass}">${formatNumber(row.price)}</td>
          <td class="depth-cell" style="--depth-width: ${depthWidth}%">
            <span>${formatNumber(row.quantity, 2)}</span>
          </td>
          <td>${formatNumber(row.total, 2)}</td>
        </tr>
      `;
    })
    .join("");
}

function renderBooks() {
  els.exchangeBooks.innerHTML = "";

  exchanges.forEach((exchange) => {
    const book = state.books.get(exchange.id);
    const node = els.bookTemplate.content.cloneNode(true);

    node.querySelector('[data-role="name"]').textContent = exchange.name;
    node.querySelector('[data-role="meta"]').textContent =
      `${DEFAULT_PAIR} · ${exchange.pairLabel}`;
    node.querySelector('[data-role="last"]').textContent = formatNumber(book?.lastPrice);
    node.querySelector('[data-role="asks"]').innerHTML = renderBookTable(
      book?.asks ?? [],
      "ask",
    );
    node.querySelector('[data-role="bids"]').innerHTML = renderBookTable(
      book?.bids ?? [],
      "bid",
    );

    if (book?.error) {
      const title = node.querySelector(".panel-title");
      const error = document.createElement("p");
      error.className = "book-error";
      error.textContent = `接口暂不可用：${book.error}`;
      title.after(error);
    }

    els.exchangeBooks.appendChild(node);
  });
}

function renderFxPrices() {
  els.fxBody.innerHTML = fxSources
    .map(
      (source) => {
        const quote = state.fxPrices.get(source.id);
        const status = quote?.error ? `失败：${quote.error}` : quote ? "正常" : "等待";
        const statusClass = quote?.error ? "status-bad" : "status-good";

        return `
        <tr>
          <td>
            <strong>${source.name}</strong>
            <small>${source.pairLabel}</small>
          </td>
          <td>${formatNumber(quote?.price)}</td>
          <td class="bid-price">${formatNumber(quote?.bid)}</td>
          <td class="ask-price">${formatNumber(quote?.ask)}</td>
          <td>${quote?.time ? quote.time.toLocaleString("zh-CN") : "--"}</td>
          <td class="status-muted">${source.nature}</td>
          <td class="${statusClass}">
            ${status}
            <small><a href="${source.link}" target="_blank" rel="noreferrer">查看来源</a></small>
          </td>
        </tr>
      `;
      },
    )
    .join("");
}

function simulateBuyWithTry(asks, tryAmount, feeRatePercent) {
  let remainingTry = tryAmount;
  let grossUsdt = 0;
  let spentTry = 0;
  let levelsUsed = 0;

  for (const row of asks) {
    if (remainingTry <= 0) {
      break;
    }

    const levelCapacityTry = row.price * row.quantity;
    const spendAtLevel = Math.min(remainingTry, levelCapacityTry);

    if (spendAtLevel <= 0) {
      continue;
    }

    grossUsdt += spendAtLevel / row.price;
    spentTry += spendAtLevel;
    remainingTry -= spendAtLevel;
    levelsUsed += 1;
  }

  const feeTry = spentTry * (feeRatePercent / 100);
  const netSpentTry = spentTry;
  const netUsdt =
    grossUsdt > 0 && feeTry > 0
      ? grossUsdt - feeTry / (spentTry / grossUsdt)
      : grossUsdt;
  const avgPrice = netUsdt > 0 ? netSpentTry / netUsdt : null;
  const bestAsk = asks[0]?.price ?? null;
  const slippage =
    avgPrice && bestAsk ? ((avgPrice - bestAsk) / bestAsk) * 100 : null;

  return {
    avgPrice,
    bestAsk,
    feeTry,
    grossUsdt,
    levelsUsed,
    netUsdt,
    remainingTry,
    slippage,
    spentTry,
    status: remainingTry > 0 ? "深度不足" : "足够",
  };
}

function simulateSellWithUsdt(bids, usdtAmount, feeRatePercent) {
  let remainingUsdt = usdtAmount;
  let grossTry = 0;
  let soldUsdt = 0;
  let levelsUsed = 0;

  for (const row of bids) {
    if (remainingUsdt <= 0) {
      break;
    }

    const sellUsdt = Math.min(remainingUsdt, row.quantity);

    if (sellUsdt <= 0) {
      continue;
    }

    grossTry += sellUsdt * row.price;
    soldUsdt += sellUsdt;
    remainingUsdt -= sellUsdt;
    levelsUsed += 1;
  }

  const feeTry = grossTry * (feeRatePercent / 100);
  const netTry = grossTry - feeTry;
  const avgPrice = soldUsdt > 0 ? netTry / soldUsdt : null;
  const bestBid = bids[0]?.price ?? null;
  const slippage =
    avgPrice && bestBid ? ((bestBid - avgPrice) / bestBid) * 100 : null;

  return {
    avgPrice,
    bestBid,
    feeTry,
    grossTry,
    levelsUsed,
    netTry,
    remainingUsdt,
    slippage,
    soldUsdt,
    status: remainingUsdt > 0 ? "深度不足" : "足够",
  };
}

function updateDecisionDirectionLabels(direction) {
  const isBuy = direction === "buy";

  els.tradeAmountLabel.textContent = isBuy ? "计划使用金额 TRY" : "计划卖出数量 USDT";
  els.decisionDirectionBadge.textContent = isBuy ? "TRY -> USDT" : "USDT -> TRY";
  els.decisionReceiveLabel.textContent = isBuy ? "扣除预估手续费后" : "扣除预估手续费后";
  els.decisionReceiveHeader.textContent = isBuy ? "预计 USDT" : "预计 TRY";
  els.splitSpendHeader.textContent = isBuy ? "买入金额 TRY" : "卖出数量 USDT";
  els.splitReceiveHeader.textContent = isBuy ? "预计 USDT" : "预计 TRY";
}

function buildSplitPlan(amount, feeMode, direction) {
  const candidates = [];

  exchanges.forEach((exchange) => {
    const book = state.books.get(exchange.id);
    const feeRate = exchange.fees?.[feeMode] ?? 0;

    const sideRows = direction === "buy" ? book?.asks : book?.bids;

    if (!book || book.error || !sideRows?.length) {
      return;
    }

    sideRows.forEach((row, levelIndex) => {
      const remainingCapacity = direction === "buy" ? row.price * row.quantity : row.quantity;
      const effectivePrice =
        direction === "buy" ? row.price / (1 - feeRate / 100) : row.price * (1 - feeRate / 100);

      candidates.push({
        exchange,
        feeRate,
        feeMode,
        direction,
        levelIndex,
        price: row.price,
        quantity: row.quantity,
        remainingCapacity,
        effectivePrice,
      });
    });
  });

  candidates.sort((a, b) =>
    direction === "buy" ? a.effectivePrice - b.effectivePrice : b.effectivePrice - a.effectivePrice,
  );

  let remainingAmount = amount;
  const allocations = new Map();

  for (const level of candidates) {
    if (remainingAmount <= 0) {
      break;
    }

    const fillAmount = Math.min(remainingAmount, level.remainingCapacity);
    const existing = allocations.get(level.exchange.id) ?? {
      exchange: level.exchange,
      feeRate: level.feeRate,
      feeMode,
      direction,
      grossUsdt: 0,
      netUsdt: 0,
      grossTry: 0,
      netTry: 0,
      spentTry: 0,
      soldUsdt: 0,
      feeTry: 0,
      maxLevel: 0,
    };

    if (direction === "buy") {
      const spendTry = fillAmount;
      const grossUsdt = spendTry / level.price;
      const feeTry = spendTry * (level.feeRate / 100);
      const netUsdt = grossUsdt - feeTry / level.price;

      existing.grossUsdt += grossUsdt;
      existing.netUsdt += netUsdt;
      existing.spentTry += spendTry;
      existing.feeTry += feeTry;
    } else {
      const soldUsdt = fillAmount;
      const grossTry = soldUsdt * level.price;
      const feeTry = grossTry * (level.feeRate / 100);
      const netTry = grossTry - feeTry;

      existing.soldUsdt += soldUsdt;
      existing.grossTry += grossTry;
      existing.netTry += netTry;
      existing.feeTry += feeTry;
    }

    existing.maxLevel = Math.max(existing.maxLevel, level.levelIndex + 1);
    allocations.set(level.exchange.id, existing);
    remainingAmount -= fillAmount;
  }

  const rows = [...allocations.values()]
    .map((row) => ({
      ...row,
      avgPrice:
        direction === "buy"
          ? row.netUsdt > 0
            ? row.spentTry / row.netUsdt
            : null
          : row.soldUsdt > 0
            ? row.netTry / row.soldUsdt
            : null,
      share:
        amount > 0
          ? ((direction === "buy" ? row.spentTry : row.soldUsdt) / amount) * 100
          : 0,
    }))
    .sort((a, b) =>
      direction === "buy" ? b.spentTry - a.spentTry : b.soldUsdt - a.soldUsdt,
    );
  const spentTry = rows.reduce((sum, row) => sum + row.spentTry, 0);
  const netUsdt = rows.reduce((sum, row) => sum + row.netUsdt, 0);
  const soldUsdt = rows.reduce((sum, row) => sum + row.soldUsdt, 0);
  const netTry = rows.reduce((sum, row) => sum + row.netTry, 0);
  const feeTry = rows.reduce((sum, row) => sum + row.feeTry, 0);

  return {
    avgPrice:
      direction === "buy"
        ? netUsdt > 0
          ? spentTry / netUsdt
          : null
        : soldUsdt > 0
          ? netTry / soldUsdt
          : null,
    feeTry,
    netUsdt,
    netTry,
    remainingAmount,
    rows,
    soldUsdt,
    spentTry,
  };
}

function getDecisionRows() {
  const amount = Math.max(Number(els.tryAmount.value), 0);
  const direction = els.tradeDirection.value;
  const feeMode = els.feeMode.value;

  return exchanges.map((exchange) => {
    const book = state.books.get(exchange.id);
    const feeRate = exchange.fees?.[feeMode] ?? 0;

    if (!book || book.error || !(direction === "buy" ? book.asks?.length : book.bids?.length)) {
      return {
        exchange,
        error: book?.error || "暂无盘口",
      };
    }

    return {
      exchange,
      direction,
      feeMode,
      feeRate,
      ...(direction === "buy"
        ? simulateBuyWithTry(book.asks, amount, feeRate)
        : simulateSellWithUsdt(book.bids, amount, feeRate)),
    };
  });
}

function renderFeeConfig() {
  els.feeGrid.innerHTML = exchanges
    .map(
      (exchange) => {
        const pending = state.pendingFeeEdits.get(exchange.id);
        const makerValue = pending?.maker ?? exchange.fees?.maker ?? 0;
        const takerValue = pending?.taker ?? exchange.fees?.taker ?? 0;

        return `
        <article class="fee-item">
          <strong>${exchange.name}</strong>
          <label>
            Maker
            <input
              data-fee-exchange="${exchange.id}"
              data-fee-type="maker"
              type="number"
              min="0"
              step="0.01"
              value="${makerValue}"
            />
          </label>
          <label>
            Taker
            <input
              data-fee-exchange="${exchange.id}"
              data-fee-type="taker"
              type="number"
              min="0"
              step="0.01"
              value="${takerValue}"
            />
          </label>
        </article>
      `;
      },
    )
    .join("");
}

function updateExchangeFee(event) {
  const input = event.target.closest("[data-fee-exchange]");

  if (!input) {
    return;
  }

  const exchange = exchanges.find((item) => item.id === input.dataset.feeExchange);
  const feeType = input.dataset.feeType;

  if (!exchange || !feeType) {
    return;
  }

  const draft = state.pendingFeeEdits.get(exchange.id) ?? { ...exchange.fees };
  draft[feeType] = Math.max(Number(input.value), 0);
  state.pendingFeeEdits.set(exchange.id, draft);
  els.feeConfigStatus.textContent = "有未生效修改，点击右侧配置按钮应用";
}

function applyFeeConfig() {
  try {
    if (!state.pendingFeeEdits.size) {
      els.feeConfigStatus.textContent = "没有新的费率修改";
      showToast("配置失败", "没有检测到新的费率修改");
      return;
    }

    state.pendingFeeEdits.forEach((draft, exchangeId) => {
      const exchange = exchanges.find((item) => item.id === exchangeId);

      if (!exchange) {
        throw new Error(`未找到交易所 ${exchangeId}`);
      }

      exchange.fees = {
        ...exchange.fees,
        ...draft,
      };
    });

    state.pendingFeeEdits.clear();
    els.feeConfigStatus.textContent = "费率已生效";
    renderFeeConfig();
    renderDecisionPanel();
    showToast("配置成功", "手续费设置已生效");
  } catch (error) {
    els.feeConfigStatus.textContent = "费率配置失败";
    showToast("配置失败", error.message);
  }
}

function renderDecisionPanel() {
  const amount = Math.max(Number(els.tryAmount.value), 0);
  const direction = els.tradeDirection.value;
  const feeMode = els.feeMode.value;
  const strategy = els.strategyMode.value;
  updateDecisionDirectionLabels(direction);
  const rows = getDecisionRows();
  const splitPlan = buildSplitPlan(amount, feeMode, direction);
  const validRows = rows
    .filter((row) => (direction === "buy" ? row.netUsdt > 0 : row.netTry > 0) && row.avgPrice)
    .sort((a, b) => {
      if (strategy === "liquidity") {
        const leftRemaining = direction === "buy" ? a.remainingTry : a.remainingUsdt;
        const rightRemaining = direction === "buy" ? b.remainingTry : b.remainingUsdt;
        return direction === "buy"
          ? leftRemaining - rightRemaining || a.avgPrice - b.avgPrice
          : leftRemaining - rightRemaining || b.avgPrice - a.avgPrice;
      }

      return direction === "buy"
        ? a.avgPrice - b.avgPrice || a.remainingTry - b.remainingTry
        : b.avgPrice - a.avgPrice ||
            a.remainingUsdt - b.remainingUsdt;
    });
  const best = validRows[0];

  if (!amount) {
    els.decisionVenue.textContent = "--";
    els.decisionReason.textContent = direction === "buy" ? "请输入 TRY 金额" : "请输入 USDT 数量";
    els.decisionUsdt.textContent = "--";
    els.decisionAvg.textContent = "--";
    els.decisionSlippage.textContent = "--";
  } else if (!best) {
    els.decisionVenue.textContent = "--";
    els.decisionReason.textContent = "等待可用卖盘";
    els.decisionUsdt.textContent = "--";
    els.decisionAvg.textContent = "--";
    els.decisionSlippage.textContent = "--";
  } else {
    els.decisionVenue.textContent = best.exchange.name;
    els.decisionReason.textContent =
      (direction === "buy" ? best.remainingTry : best.remainingUsdt) > 0
        ? direction === "buy"
          ? `只能成交 ${formatTry(best.spentTry)}，剩余 ${formatTry(best.remainingTry)}`
          : `只能卖出 ${formatUsdt(best.soldUsdt)}，剩余 ${formatUsdt(best.remainingUsdt)}`
        : `吃到第 ${best.levelsUsed} 档，深度足够`;
    els.decisionUsdt.textContent =
      direction === "buy" ? formatUsdt(best.netUsdt) : formatTry(best.netTry);
    els.decisionAvg.textContent = formatNumber(best.avgPrice, 4);
    els.decisionSlippage.textContent = formatPercent(best.slippage);
  }

  renderSplitPlan(splitPlan, amount, direction);

  const ranked = rows
    .map((row) => ({
      ...row,
      rank:
        validRows.findIndex((validRow) => validRow.exchange.id === row.exchange.id) + 1,
    }))
    .sort((a, b) => {
      if (!a.rank) return 1;
      if (!b.rank) return -1;
      return a.rank - b.rank;
    });

  els.decisionBody.innerHTML = ranked
    .map((row) => {
      if (row.error) {
        return `
          <tr>
            <td>--</td>
            <td>
              <strong>${row.exchange.name}</strong>
              <small>${row.exchange.pairLabel}</small>
            </td>
            <td>--</td>
            <td>--</td>
            <td>--</td>
            <td>--</td>
            <td>--</td>
            <td>--</td>
            <td class="status-bad">${row.error}</td>
          </tr>
        `;
      }

      return `
        <tr>
          <td>${row.rank || "--"}</td>
          <td>
            <strong>${row.exchange.name}</strong>
            <small>${row.exchange.pairLabel}</small>
          </td>
          <td>${direction === "buy" ? formatUsdt(row.netUsdt) : formatTry(row.netTry)}</td>
          <td>${formatNumber(row.avgPrice, 4)}</td>
          <td>${row.feeMode.toUpperCase()} ${formatPercent(row.feeRate)}</td>
          <td>${formatTry(row.feeTry)}</td>
          <td>${formatPercent(row.slippage)}</td>
          <td>${row.levelsUsed || "--"}</td>
          <td class="${
            (direction === "buy" ? row.remainingTry : row.remainingUsdt) > 0
              ? "status-bad"
              : "status-good"
          }">
            ${row.status}${
              (direction === "buy" ? row.remainingTry : row.remainingUsdt) > 0
                ? direction === "buy"
                  ? ` · 剩余 ${formatTry(row.remainingTry)}`
                  : ` · 剩余 ${formatUsdt(row.remainingUsdt)}`
                : ""
            }
          </td>
        </tr>
      `;
    })
    .join("");
}

function renderSplitPlan(plan, amount, direction) {
  if (!amount) {
    els.splitPlanSummary.textContent = direction === "buy" ? "请输入 TRY 金额" : "请输入 USDT 数量";
    els.splitPlanBody.innerHTML = `<tr><td colspan="7" class="empty-cell">${
      direction === "buy" ? "请输入 TRY 金额" : "请输入 USDT 数量"
    }</td></tr>`;
    return;
  }

  if (!plan.rows.length) {
    els.splitPlanSummary.textContent = "等待可用卖盘";
    els.splitPlanBody.innerHTML = `<tr><td colspan="7" class="empty-cell">暂无可用盘口</td></tr>`;
    return;
  }

  const coverage = (
    ((direction === "buy" ? plan.spentTry : plan.soldUsdt) / amount) *
    100
  );
  els.splitPlanSummary.textContent =
    direction === "buy"
      ? `覆盖 ${formatPercent(coverage)} · 预计 ${formatUsdt(plan.netUsdt)} · 综合均价 ${formatNumber(plan.avgPrice, 4)} · 手续费 ${formatTry(plan.feeTry)}`
      : `覆盖 ${formatPercent(coverage)} · 预计 ${formatTry(plan.netTry)} · 综合均价 ${formatNumber(plan.avgPrice, 4)} · 手续费 ${formatTry(plan.feeTry)}`;
  els.splitPlanBody.innerHTML = plan.rows
    .map(
      (row) => `
        <tr>
          <td>
            <strong>${row.exchange.name}</strong>
            <small>${row.exchange.pairLabel}</small>
          </td>
          <td>${formatPercent(row.share)}</td>
          <td>${direction === "buy" ? formatTry(row.spentTry) : formatUsdt(row.soldUsdt)}</td>
          <td>${direction === "buy" ? formatUsdt(row.netUsdt) : formatTry(row.netTry)}</td>
          <td>${formatNumber(row.avgPrice, 4)}</td>
          <td>${row.feeMode.toUpperCase()} ${formatPercent(row.feeRate)}</td>
          <td>${row.maxLevel}</td>
        </tr>
      `,
    )
    .join("");
}

function getFxBenchmark() {
  const preferredSources = ["tradingview", "yahoo", "fxapi"];

  for (const id of preferredSources) {
    const quote = state.fxPrices.get(id);
    if (quote?.price && !quote.error) {
      return quote;
    }
  }

  return [...state.fxPrices.values()].find((quote) => quote.price && !quote.error) ?? null;
}

function calculateOpportunity(rows, benchmarkPrice, mode) {
  const profitableRows = rows.filter((row) => {
    if (mode === "buy") {
      return row.price < benchmarkPrice;
    }

    return row.price > benchmarkPrice;
  });

  return profitableRows.reduce(
    (result, row) => {
      const profitPerUsdt =
        mode === "buy" ? benchmarkPrice - row.price : row.price - benchmarkPrice;

      result.volume += row.quantity;
      result.profit += profitPerUsdt * row.quantity;
      return result;
    },
    { volume: 0, profit: 0 },
  );
}

function renderArbitrage() {
  const fx = getFxBenchmark();
  const validBooks = [...state.books.values()].filter(
    (book) => book.bestBid && book.bestAsk && !book.error,
  );

  if (!fx) {
    els.fxBenchmark.textContent = "--";
    els.arbHint.textContent = "等待 USD/TRY 公开价格";
    els.bestUsdtBuy.textContent = "--";
    els.bestUsdtBuyVenue.textContent = "等待数据";
    els.bestUsdtSell.textContent = "--";
    els.bestUsdtSellVenue.textContent = "等待数据";
    els.arbVolume.textContent = "--";
    els.arbProfit.textContent = "--";
    els.arbBody.innerHTML = `<tr><td colspan="7" class="empty-cell">等待 USD/TRY 公开价格后计算</td></tr>`;
    return;
  }

  const benchmarkPrice = fx.price;
  const bestBuyBook = validBooks.reduce(
    (best, book) => (!best || book.bestAsk < best.bestAsk ? book : best),
    null,
  );
  const bestSellBook = validBooks.reduce(
    (best, book) => (!best || book.bestBid > best.bestBid ? book : best),
    null,
  );

  els.fxBenchmark.textContent = `${fx.name}: ${formatNumber(benchmarkPrice)} TRY/USD`;
  els.arbHint.textContent = `当前使用 ${fx.name} 的 USD/TRY 公开价格作为基准`;

  els.bestUsdtBuy.textContent = bestBuyBook
    ? `${formatNumber(bestBuyBook.bestAsk / benchmarkPrice, 5)} USD`
    : "--";
  els.bestUsdtBuyVenue.textContent = bestBuyBook
    ? `${bestBuyBook.name} · ${formatNumber(bestBuyBook.bestAsk)} TRY`
    : "等待数据";
  els.bestUsdtSell.textContent = bestSellBook
    ? `${formatNumber(bestSellBook.bestBid / benchmarkPrice, 5)} USD`
    : "--";
  els.bestUsdtSellVenue.textContent = bestSellBook
    ? `${bestSellBook.name} · ${formatNumber(bestSellBook.bestBid)} TRY`
    : "等待数据";

  let totalVolume = 0;
  let totalProfit = 0;

  els.arbBody.innerHTML = exchanges
    .map((exchange) => {
      const book = state.books.get(exchange.id);

      if (!book || book.error || !book.bestBid || !book.bestAsk) {
        return `
          <tr>
            <td>
              <strong>${exchange.name}</strong>
              <small>${exchange.pairLabel}</small>
            </td>
            <td>--</td>
            <td>--</td>
            <td class="opportunity-none">无数据</td>
            <td class="opportunity-none">无数据</td>
            <td>--</td>
            <td>--</td>
          </tr>
        `;
      }

      const buyOpportunity = calculateOpportunity(book.asks, benchmarkPrice, "buy");
      const sellOpportunity = calculateOpportunity(book.bids, benchmarkPrice, "sell");
      const rowVolume = buyOpportunity.volume + sellOpportunity.volume;
      const rowProfit = buyOpportunity.profit + sellOpportunity.profit;
      const buyCost = book.bestAsk / benchmarkPrice;
      const sellReturn = book.bestBid / benchmarkPrice;

      totalVolume += rowVolume;
      totalProfit += rowProfit;

      return `
        <tr>
          <td>
            <strong>${exchange.name}</strong>
            <small>${exchange.pairLabel}</small>
          </td>
          <td>${formatNumber(buyCost, 5)} USD/USDT</td>
          <td>${formatNumber(sellReturn, 5)} USD/USDT</td>
          <td class="${buyOpportunity.volume ? "opportunity-good" : "opportunity-none"}">
            ${
              buyOpportunity.volume
                ? `买入 ${formatNumber(buyOpportunity.volume, 2)} USDT`
                : "暂无"
            }
          </td>
          <td class="${sellOpportunity.volume ? "opportunity-good" : "opportunity-none"}">
            ${
              sellOpportunity.volume
                ? `卖出 ${formatNumber(sellOpportunity.volume, 2)} USDT`
                : "暂无"
            }
          </td>
          <td>${formatNumber(rowVolume, 2)} USDT</td>
          <td>${formatNumber(rowProfit, 2)} TRY</td>
        </tr>
      `;
    })
    .join("");

  els.arbVolume.textContent = `${formatNumber(totalVolume, 2)} USDT`;
  els.arbProfit.textContent = `${formatNumber(totalProfit, 2)} TRY`;
}

function pushPriceHistory(results) {
  const timestamp = Date.now();
  const oldestAllowed = timestamp - MAX_HISTORY_AGE;

  results.forEach((result) => {
    if (!result.lastPrice || result.error) {
      return;
    }

    const history = state.priceHistory.get(result.id) ?? [];
    history.push({
      price: result.lastPrice,
      time: timestamp,
    });

    state.priceHistory.set(
      result.id,
      history.filter((point) => point.time >= oldestAllowed),
    );
  });
}

function createSvgElement(name, attributes = {}) {
  const element = document.createElementNS("http://www.w3.org/2000/svg", name);

  Object.entries(attributes).forEach(([key, value]) => {
    element.setAttribute(key, value);
  });

  return element;
}

function renderPriceChart() {
  const width = 920;
  const height = 300;
  const padding = { top: 22, right: 28, bottom: 34, left: 56 };
  const period = CHART_PERIODS[els.chartPeriod.value] ?? CHART_PERIODS["1d"];
  const cutoff = Date.now() - period.ms;
  const colors = ["#f0b90b", "#0ecb81", "#f6465d", "#7aa2ff", "#c994ff"];
  const series = exchanges
    .map((exchange, index) => ({
      ...exchange,
      color: colors[index % colors.length],
      points: (state.priceHistory.get(exchange.id) ?? []).filter(
        (point) => point.time >= cutoff,
      ),
    }))
    .filter((item) => item.points.length);
  const allPoints = series.flatMap((item) => item.points);

  els.priceChart.innerHTML = "";

  if (!allPoints.length) {
    els.priceChart.appendChild(
      createSvgElement("text", {
        x: width / 2,
        y: height / 2,
        fill: "#848e9c",
        "text-anchor": "middle",
      }),
    ).textContent = "等待价格数据";
    els.chartRange.textContent = period.label;
    renderDepthLegend(series);
    return;
  }

  const minPrice = Math.min(...allPoints.map((point) => point.price));
  const maxPrice = Math.max(...allPoints.map((point) => point.price));
  const minTime = Math.min(...allPoints.map((point) => point.time));
  const maxTime = Math.max(...allPoints.map((point) => point.time));
  const priceRange = maxPrice - minPrice || 1;
  const timeRange = maxTime - minTime || 1;
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;

  els.chartRange.textContent = `${period.label} · ${formatNumber(minPrice)} - ${formatNumber(maxPrice)}`;

  for (let i = 0; i <= 4; i += 1) {
    const y = padding.top + (plotHeight / 4) * i;
    const price = maxPrice - (priceRange / 4) * i;

    els.priceChart.appendChild(
      createSvgElement("line", {
        x1: padding.left,
        y1: y,
        x2: width - padding.right,
        y2: y,
        stroke: "#2b3139",
        "stroke-width": "1",
      }),
    );
    els.priceChart.appendChild(
      createSvgElement("text", {
        x: 8,
        y: y + 4,
        fill: "#848e9c",
        "font-size": "11",
      }),
    ).textContent = formatNumber(price, 3);
  }

  series.forEach((item) => {
    const path = item.points
      .map((point, index) => {
        const x = padding.left + ((point.time - minTime) / timeRange) * plotWidth;
        const y =
          padding.top + ((maxPrice - point.price) / priceRange) * plotHeight;
        return `${index === 0 ? "M" : "L"} ${x.toFixed(2)} ${y.toFixed(2)}`;
      })
      .join(" ");

    els.priceChart.appendChild(
      createSvgElement("path", {
        d: path,
        fill: "none",
        stroke: item.color,
        "stroke-width": "2",
        "stroke-linejoin": "round",
        "stroke-linecap": "round",
      }),
    );

    const lastPoint = item.points[item.points.length - 1];
    const lastX = padding.left + ((lastPoint.time - minTime) / timeRange) * plotWidth;
    const lastY =
      padding.top + ((maxPrice - lastPoint.price) / priceRange) * plotHeight;

    els.priceChart.appendChild(
      createSvgElement("circle", {
        cx: lastX,
        cy: lastY,
        r: "3.5",
        fill: item.color,
      }),
    );
  });

  renderDepthLegend(series);
}

function renderDepthLegend(series) {
  const limit = Number(els.levelCount.value);
  const period = CHART_PERIODS[els.chartPeriod.value] ?? CHART_PERIODS["1d"];
  const rows = exchanges.map((exchange, index) => {
    const book = state.books.get(exchange.id);
    const bidQuantity = sumQuantity(book?.bids ?? []);
    const askQuantity = sumQuantity(book?.asks ?? []);
    const bidTotal = sumTotal(book?.bids ?? []);
    const askTotal = sumTotal(book?.asks ?? []);

    return {
      ...exchange,
      color: series.find((item) => item.id === exchange.id)?.color ?? "#848e9c",
      bidQuantity,
      askQuantity,
      bidTotal,
      askTotal,
      totalQuantity: bidQuantity + askQuantity,
    };
  });
  const maxDepth = Math.max(...rows.map((row) => row.totalQuantity), 1);

  els.chartHint.textContent = `${period.label} 价格折线，深度按当前前 ${limit} 档统计`;
  els.depthLegend.innerHTML = rows
    .map((row) => {
      const bidWidth = Math.max((row.bidQuantity / maxDepth) * 100, row.bidQuantity ? 4 : 0);
      const askWidth = Math.max((row.askQuantity / maxDepth) * 100, row.askQuantity ? 4 : 0);
      const book = state.books.get(row.id);
      const status = book?.error ? "不可用" : book ? "在线" : "等待";

      return `
        <article class="depth-item">
          <div class="depth-head">
            <span><i style="background:${row.color}"></i>${row.name}</span>
            <strong>${status}</strong>
          </div>
          <div class="depth-bars">
            <div class="depth-bar bid" style="--bar-width:${bidWidth}%">
              <span>买 ${formatNumber(row.bidQuantity, 2)} USDT</span>
            </div>
            <div class="depth-bar ask" style="--bar-width:${askWidth}%">
              <span>卖 ${formatNumber(row.askQuantity, 2)} USDT</span>
            </div>
          </div>
          <small>买额 ${formatNumber(row.bidTotal, 2)} TRY · 卖额 ${formatNumber(row.askTotal, 2)} TRY</small>
        </article>
      `;
    })
    .join("");
}

function renderAll() {
  renderSummary();
  renderDecisionPanel();
  renderArbitrage();
  renderComparison();
  renderBooks();
  renderFxPrices();
  renderPriceChart();
}

async function loadAll({ notify = false } = {}) {
  const limit = Number(els.levelCount.value);

  els.refreshButton.disabled = true;
  setStatus("正在获取多平台行情...");

  try {
    const [results, fxResults] = await Promise.all([
      Promise.all(exchanges.map((exchange) => loadExchange(exchange, limit))),
      Promise.all(fxSources.map((source) => fetchPublicFx(source))),
    ]);

    results.forEach((result) => {
      state.books.set(result.id, result);
    });
    pushPriceHistory(results);
    fxResults.forEach((result) => {
      state.fxPrices.set(result.id, result);
    });

    renderAll();
    setUpdatedAt();

    const failedCount = results.filter((result) => result.error).length;
    const fxFailedCount = fxResults.filter((result) => result.error).length;
    const totalFailed = failedCount + fxFailedCount;

    if (failedCount) {
      setStatus(`${results.length - failedCount} 个平台成功，${failedCount} 个平台失败`, "error");
    } else {
      setStatus("全部平台数据已更新");
    }

    if (notify) {
      if (totalFailed) {
        showToast(
          "刷新部分失败",
          `行情刷新完成，但有 ${totalFailed} 个数据源不可用。可用交易所 ${results.length - failedCount}/${results.length}，外汇源 ${fxResults.length - fxFailedCount}/${fxResults.length}。`,
        );
      } else {
        showToast("刷新成功", "所有行情数据已更新");
      }
    }
  } catch (error) {
    setStatus(`刷新失败：${error.message}`, "error");

    if (notify) {
      showToast("刷新失败", error.message);
    }
  }

  els.refreshButton.disabled = false;
}

els.refreshButton.addEventListener("click", () => loadAll({ notify: true }));
els.levelCount.addEventListener("change", loadAll);
els.chartPeriod.addEventListener("change", renderPriceChart);
els.tradeDirection.addEventListener("change", renderDecisionPanel);
els.tryAmount.addEventListener("input", renderDecisionPanel);
els.feeMode.addEventListener("change", renderDecisionPanel);
els.strategyMode.addEventListener("change", renderDecisionPanel);
els.feeGrid.addEventListener("input", updateExchangeFee);
els.applyFeeConfig.addEventListener("click", applyFeeConfig);
els.toastConfirm.addEventListener("click", closeToast);
document.querySelectorAll("[data-open-module]").forEach((button) => {
  button.addEventListener("click", () => openModule(button.dataset.openModule));
});

renderFeeConfig();
openModule("decision");
loadAll();
state.refreshTimer = window.setInterval(loadAll, 5000);
