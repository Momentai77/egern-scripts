/*
 * 中国联通签到红包自动抢兑 (Egern 兼容模式 / Surge 语法)
 * - 复用「中国联通 · 净化与签到」已抓取的账号凭证（UNICOM_SIGN_ACCOUNTS_V1），不新增抓取
 * - 每天 09:58 / 17:58 启动，等到 10:00 / 18:00 场次整点，用红包余额抢兑话费券
 * - 面额由模块参数 GrabAmount 决定；余额不够目标面额就不抢，不降档
 * - 请求只发往 act.10010.com，凭证只存本机
 * 接口参考：yang7758258/ohhh_QL-Script chinaUnicom.py 的抢兑逻辑
 * 作者：TERRIERMON https://github.com/Momentai77/egern-scripts
 */

const ACCOUNTS_KEY = "UNICOM_SIGN_ACCOUNTS_V1";
const NOTIFY_TITLE = "中国联通红包抢兑";
const ORIGIN = "https://img.client.10010.com";
const REFERER = "https://img.client.10010.com/SigininApp/index.html";
const DEFAULT_WEB_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 unicom{version:iphone_c@13.0300}";

function safeParse(str) {
  try { return JSON.parse(str); } catch (e) { return null; }
}
function isPlainObj(v) { return v !== null && typeof v === "object" && !Array.isArray(v); }

function parseArgs(raw) {
  const opts = { enable: true, amount: 5 };
  if (typeof raw !== "string" || !raw.trim()) return opts;
  raw.split("&").forEach((pair) => {
    const idx = pair.indexOf("=");
    if (idx <= 0) return;
    const k = decodeURIComponent(pair.slice(0, idx).trim()).toLowerCase();
    const v = decodeURIComponent(pair.slice(idx + 1).trim());
    if (k === "enablegrab") opts.enable = !(v === "false" || v === "0");
    if (k === "grabamount") {
      const n = parseFloat(v);
      if (n > 0) opts.amount = n;
    }
  });
  return opts;
}

function loadAccounts() {
  try {
    const raw = $persistentStore.read(ACCOUNTS_KEY);
    if (!raw) return [];
    const arr = safeParse(raw);
    if (!Array.isArray(arr)) return [];
    return arr.filter((x) => isPlainObj(x) && x.v === 3 && x.cookie);
  } catch (e) { return []; }
}

function httpRequest(method, options) {
  return new Promise((resolve) => {
    const req = Object.assign({ timeout: 15, "auto-cookie": false, "full-header-mode": true }, options);
    const fn = method.toUpperCase() === "POST" ? $httpClient.post : $httpClient.get;
    fn(req, (err, resp, body) => {
      if (err) return resolve({ err: String(err), status: 0, body: "" });
      resolve({ err: null, status: (resp && resp.status) || 0, body: body || "" });
    });
  });
}

function headers(acc) {
  return {
    Cookie: acc.cookie || "",
    "User-Agent": acc.webUA || DEFAULT_WEB_UA,
    Origin: ORIGIN,
    Referer: REFERER,
    Accept: "application/json, text/plain, */*",
    "Content-Type": "application/x-www-form-urlencoded",
    "X-Requested-With": "com.sinovatech.unicom.ui",
  };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getBalance(acc) {
  const res = await httpRequest("POST", {
    url: "https://act.10010.com/SigninApp/convert/getTelephone",
    headers: headers(acc),
    body: "",
  });
  const json = safeParse(res.body);
  if (isPlainObj(json) && json.status === "0000" && isPlainObj(json.data)) {
    const n = parseFloat(json.data.telephone);
    if (!isNaN(n)) return n;
  }
  return null;
}

async function getPrizeList(acc) {
  const res = await httpRequest("POST", {
    url: "https://act.10010.com/SigninApp/new_convert/prizeList",
    headers: headers(acc),
    body: "",
  });
  const json = safeParse(res.body);
  const items = [];
  if (isPlainObj(json) && json.status === "0000" && isPlainObj(json.data)) {
    const details = json.data.datails || json.data.details || {};
    const tabs = Array.isArray(details.tabItems) ? details.tabItems : [];
    tabs.forEach((tab) => {
      const products = Array.isArray(tab.timeLimitQuanListData) ? tab.timeLimitQuanListData : [];
      products.forEach((p) => {
        const name = String(p.product_name || "");
        const m = name.match(/(\d+(?:\.\d+)?)\s*元/);
        if (!m) return;
        items.push({
          id: p.product_id,
          name,
          amount: parseFloat(m[1]),
          typeCode: p.type_code || "0",
          timeStr: String(tab.time || ""),
        });
      });
    });
  }
  return items;
}

// 场次时间字符串形如 "10:00" 或 "2026-12-31 10:00:00"，转成今天的时间戳
function sessionTime(timeStr) {
  const now = new Date();
  let m = timeStr.match(/(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)).getTime();
  m = timeStr.match(/^(\d{1,2}):(\d{2})/);
  if (m) return new Date(now.getFullYear(), now.getMonth(), now.getDate(), +m[1], +m[2], 0).getTime();
  return null;
}

function pickPrize(items, targetAmount, balance) {
  if (balance < targetAmount - 0.001) return null;
  const usable = items.filter((i) => Math.abs(i.amount - targetAmount) < 0.001);
  if (!usable.length) return null;
  const now = Date.now();
  // 优先面额最大的；同面额优先还没开抢的最近场次
  usable.sort((a, b) => b.amount - a.amount);
  const topAmount = usable[0].amount;
  const same = usable.filter((i) => i.amount === topAmount);
  same.sort((a, b) => {
    const ta = sessionTime(a.timeStr) || 0;
    const tb = sessionTime(b.timeStr) || 0;
    const da = ta >= now - 600000 ? ta - now : ta - now + 86400000;
    const db = tb >= now - 600000 ? tb - now : tb - now + 86400000;
    return da - db;
  });
  return same[0];
}

async function grabOnce(acc, prize) {
  const body = `product_id=${encodeURIComponent(prize.id)}&typeCode=${encodeURIComponent(prize.typeCode)}`;
  const res = await httpRequest("POST", {
    url: "https://act.10010.com/SigninApp/convert/prizeConvert",
    headers: headers(acc),
    body,
  });
  const json = safeParse(res.body);
  if (!isPlainObj(json)) return { ok: false, msg: res.err || "无响应" };
  const uuid = isPlainObj(json.data) ? json.data.uuid : "";
  if (json.status !== "0000" || !uuid) {
    return { ok: false, msg: json.msg || json.message || `status=${json.status}` };
  }
  const check = await httpRequest("POST", {
    url: "https://act.10010.com/SigninApp/convert/prizeConvertResult",
    headers: headers(acc),
    body: `uuid=${encodeURIComponent(uuid)}`,
  });
  const finalJson = safeParse(check.body);
  if (isPlainObj(finalJson) && finalJson.status === "0000") return { ok: true };
  const detail =
    (isPlainObj(finalJson) && isPlainObj(finalJson.data) && isPlainObj(finalJson.data.rightBtn) && finalJson.data.rightBtn.name) || "";
  const msg = (isPlainObj(finalJson) && (finalJson.msg || finalJson.message)) || "";
  return { ok: false, msg: [detail, msg].filter(Boolean).join(" ") || "兑换未成功" };
}

async function runAccount(acc, index, opts) {
  const label = `账号 ${index + 1}`;
  const balance = await getBalance(acc);
  if (balance === null) return `${label}：红包余额查询失败（凭证可能过期，进联通签到页刷新一次）`;
  if (balance < opts.amount) return `${label}：红包余额 ${balance} 元，不够目标 ${opts.amount} 元，本场不抢`;

  const items = await getPrizeList(acc);
  if (!items.length) return `${label}：没拿到抢兑奖品列表（余额 ${balance} 元）`;

  const prize = pickPrize(items, opts.amount, balance);
  if (!prize) return `${label}：余额 ${balance} 元，本场没有目标面额`;

  const startAt = sessionTime(prize.timeStr);
  if (startAt) {
    const wait = startAt - Date.now();
    if (wait > 5 * 60 * 1000) {
      return `${label}：目标 ${prize.name} 场次 ${prize.timeStr} 还没到，本次启动太早，跳过`;
    }
    if (wait > 0) await sleep(wait);
  }

  let lastMsg = "";
  for (let i = 0; i < 5; i++) {
    const r = await grabOnce(acc, prize);
    if (r.ok) return `${label}：抢兑成功 ${prize.name}（余额原 ${balance} 元）`;
    lastMsg = r.msg;
    if (/余额不足|已兑换|上限|次数/.test(lastMsg)) break;
    await sleep(300);
  }
  return `${label}：抢兑未成功 ${prize.name}（${lastMsg}）`;
}

(async () => {
  const opts = parseArgs(typeof $argument === "string" ? $argument : "");
  if (!opts.enable) return $done({});
  const accounts = loadAccounts();
  if (!accounts.length) {
    $notification.post(NOTIFY_TITLE, "没有可用账号凭证", "先打开中国联通 App 进签到页抓一次凭证");
    return $done({});
  }
  const lines = [];
  for (let i = 0; i < accounts.length; i++) {
    try {
      lines.push(await runAccount(accounts[i], i, opts));
    } catch (e) {
      lines.push(`账号 ${i + 1}：异常 ${e && e.message ? e.message : e}`);
    }
  }
  $notification.post(NOTIFY_TITLE, lines.join("\n"), "");
  $done({});
})();
