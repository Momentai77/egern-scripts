// 拼多多打卡（Egern 版）
// 功能：打开拼多多百亿补贴会员打卡页时自动保存登录凭证；定时任务每天 0 点打卡、12 点补跑。
// 同日已打卡/抽奖日的补跑静默不弹通知；失败、CK 失效、风控始终通知。
// 凭证只存在本机 Egern storage，只请求拼多多自己的域名。

const STATE_KEY = "pdd_egern_state_v1";
const API_BASE = "https://m.pinduoduo.net/proxy/api/api";
const PAGE_URL =
  "https://m.pinduoduo.net/tandy_vase.html?__rp_name=xbrand_points_landing&_pdd_fs=1&_pdd_tc=ffffff&_pdd_sbs=1&access_from=home&anchor_module=point_sign_module";
const DEFAULT_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 27_2_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Model/iPhone15,3 phh_ios_version/8.35.0 phh_ios_build/202612071710 pversion/0";

function load(ctx) {
  // v4 实机故障：storage 里存的状态读出来 JSON 解析失败
  // （"Unable to parse JSON string"），getJSON 直接抛错，
  // 打卡和抓 CK 两条路都被堵死。这里兜底：读坏了就当空状态，
  // 抓 CK 时覆盖写回新状态自愈；cron 时明确通知重新抓 CK。
  try {
    const st = ctx.storage.getJSON(STATE_KEY);
    return st && typeof st === "object" ? st : {};
  } catch (e) {
    try {
      const raw = ctx.storage.get(STATE_KEY);
      const st = raw ? JSON.parse(raw) : null;
      if (st && typeof st === "object") return st;
    } catch (e2) {}
    return { __corrupt: true };
  }
}

function save(ctx, st) {
  const clean = Object.assign({}, st);
  delete clean.__corrupt;
  ctx.storage.setJSON(STATE_KEY, clean);
}

function notify(ctx, subtitle, body) {
  ctx.notify({ title: "拼多多打卡", subtitle: subtitle || "", body: body || "" });
}

// 开关值可能是布尔 false，也可能是字符串 "false"，还可能没传。
// 旧写法 String(env.X || "true") 会把布尔 false 吞成 "true"，
// 导致开关关了还弹通知——这里统一解析。
function envFlag(ctx, key, fallback) {
  const v = (ctx.env || {})[key];
  if (v === undefined || v === null || v === "") return fallback;
  if (typeof v === "boolean") return v;
  return !/^(false|0|no|off)$/i.test(String(v).trim());
}

function parseCookie(str) {
  const map = {};
  String(str || "")
    .split(";")
    .forEach((part) => {
      const idx = part.indexOf("=");
      if (idx <= 0) return;
      const key = part.slice(0, idx).trim();
      const val = part.slice(idx + 1).trim();
      if (key) map[key] = val;
    });
  return map;
}

function mergeCookies(dst, src) {
  let changed = false;
  Object.keys(src || {}).forEach((key) => {
    const val = String(src[key] ?? "");
    if (!val) return;
    if (String(dst[key] ?? "") !== val) {
      dst[key] = val;
      changed = true;
    }
  });
  return changed;
}

function capture(ctx) {
  const req = ctx.request;
  const url = String(req.url || "");
  const headers = req.headers;
  const st = load(ctx);
  const isApiHost = /^https?:\/\/api\.pinduoduo\.com\//i.test(url);
  const bucketName = isApiHost ? "apiCookies" : "cookies";
  if (!st[bucketName] || typeof st[bucketName] !== "object") st[bucketName] = {};

  let dirty = false;
  const oldToken = st.token || "";

  const cookieMap = parseCookie(headers.get("cookie") || "");
  if (Object.keys(cookieMap).length && mergeCookies(st[bucketName], cookieMap)) dirty = true;

  const hdrToken = String(headers.get("accesstoken") || "").trim();
  const web = st.cookies || {};
  // 新 CK 可能出现在 accesstoken 请求头，也可能只出现在 Cookie 的
  // PDDAccessToken 里（打开百亿补贴会员页走的就是 Cookie 这条）。
  // 旧版只在没有旧 token 时才采纳 Cookie 里的新 token，CK 过期后
  // 重新打开页面也换不掉旧 token——这里改为见到不同的就更新。
  const cookieToken = String(cookieMap.PDDAccessToken || "").trim();
  const candidateToken = hdrToken || cookieToken || String(web.PDDAccessToken || "").trim();
  let tokenChanged = false;
  if (candidateToken && candidateToken !== oldToken) {
    st.token = candidateToken;
    st.cookies = st.cookies || {};
    st.cookies.PDDAccessToken = candidateToken;
    delete st.tokenExpiredAt;
    dirty = true;
    tokenChanged = true;
  }

  const uidMatch = url.match(/[?&]pdduid=(\d+)/);
  const uidCandidate =
    (uidMatch && uidMatch[1] !== "0" ? uidMatch[1] : "") ||
    (web.pdd_user_id && web.pdd_user_id !== "0" ? web.pdd_user_id : "");
  if (uidCandidate && uidCandidate !== "0" && uidCandidate !== st.uid) {
    st.uid = uidCandidate;
    dirty = true;
  }

  if (web.pdd_user_uin && web.pdd_user_uin !== st.uin) {
    st.uin = web.pdd_user_uin;
    dirty = true;
  }

  const anti = String(headers.get("anti-token") || "").trim();
  if (anti && anti.length >= 20 && anti !== st.antiToken) {
    st.antiToken = anti;
    dirty = true;
  }

  const ua = String(headers.get("user-agent") || "").trim();
  if (ua && !isApiHost && /iPhone|iPad|Android/i.test(ua) && ua !== st.ua) {
    st.ua = ua;
    dirty = true;
  }

  const referer = String(headers.get("referer") || "").trim();
  if (referer && /xbrand_points_landing|tandy_vase/i.test(referer) && referer !== st.pageUrl) {
    st.pageUrl = referer;
    dirty = true;
  }

  if (dirty) {
    st.updatedAt = Date.now();
    save(ctx, st);
    if (tokenChanged && envFlag(ctx, "CK_NOTIFY", false)) {
      notify(
        ctx,
        oldToken ? "CK 已更新" : "CK 获取成功",
        oldToken ? "已捕获新的登录凭证，明日自动打卡恢复" : "登录凭证已自动保存，每日自动打卡"
      );
    }
  }
}

function buildCookie(st) {
  const map = Object.assign({}, st.cookies || {});
  if (st.token) map.PDDAccessToken = st.token;
  if (st.uid) map.pdd_user_id = st.uid;
  if (st.uin) map.pdd_user_uin = st.uin;
  return Object.keys(map)
    .filter((k) => map[k] !== undefined && map[k] !== "")
    .map((k) => k + "=" + map[k])
    .join("; ");
}

async function post(ctx, st, path, payload) {
  const url = API_BASE + path + "?pdduid=" + encodeURIComponent(st.uid || "0");
  const headers = {
    Accept: "application/json, text/plain, */*",
    "Accept-Language": "zh-CN,zh-Hans;q=0.9",
    "Content-Type": "application/json;charset=UTF-8",
    Origin: "https://m.pinduoduo.net",
    Referer: st.pageUrl || PAGE_URL,
    "User-Agent": st.ua || DEFAULT_UA,
    Cookie: buildCookie(st),
    "p-mode": "1",
  };
  if (st.antiToken) headers["anti-token"] = st.antiToken;

  const resp = await ctx.http.post(url, {
    headers: headers,
    body: JSON.stringify(payload || {}),
    timeout: 20000,
    credentials: "omit",
  });
  const text = await resp.text();
  let json = null;
  try {
    json = JSON.parse(text || "");
  } catch (e) {
    json = null;
  }
  return { status: resp.status, json: json, body: text || "" };
}

function respCode(json) {
  if (!json || typeof json !== "object") return null;
  const v = json.error_code ?? json.errorCode;
  const n = Number(v);
  return v === undefined || v === null || !isFinite(n) ? null : n;
}

function respMsg(json) {
  if (!json || typeof json !== "object") return "";
  return String(json.error_msg || json.errorMsg || json.message || json.toast || "");
}

function isAuthFail(json) {
  const code = respCode(json);
  return code === 40001 || code === 40003 || code === 43058;
}

function isRisk(json) {
  const code = respCode(json);
  return (
    code === 54001 ||
    code === 54002 ||
    code === 54003 ||
    code === 43042 ||
    code === 10018 ||
    /风控|验证|拦截|频繁|异常|anti/i.test(respMsg(json))
  );
}

function num(val, fallback) {
  const n = Number(val);
  return isFinite(n) ? n : fallback;
}

function analyzeIndex(json) {
  const root = (json && (json.result || json.data)) || {};
  const signIn = root.signIn || root.sign_in || {};
  const rawList = signIn.sevenSignItemList || signIn.seven_sign_item_list || [];
  const list = Array.isArray(rawList) ? rawList : [];
  const btn = num(signIn.signBtnStatus ?? signIn.sign_btn_status, -1);

  let today = null;
  for (const it of list) {
    if (it && (it.todayItem === true || it.today_item === true)) {
      today = it;
      break;
    }
  }
  if (!today) {
    for (const it of list) {
      if (it && (num(it.status, -1) === 0 || num(it.status, -1) === 3)) {
        today = it;
        break;
      }
    }
  }

  const status = today ? num(today.status, -1) : -1;
  const isDraw = !!(today && (today.isDraw === true || today.is_draw === true));

  let state = "unknown";
  if (isDraw) state = "draw";
  else if (today && status === 0) state = "can";
  else if (today && (status === 1 || status === 3)) state = "signed";
  else if (!today && btn === 0) state = "can";
  else if (!today && btn > 0) state = "signed";
  else if (status === 4) state = "notSign";

  const daysRaw = signIn.signInStatus ?? signIn.sign_in_status;
  const days =
    daysRaw !== undefined && daysRaw !== null && daysRaw !== "" && isFinite(Number(daysRaw))
      ? Number(daysRaw)
      : null;
  const pointRaw = root.point ?? root.userPoint;
  const point =
    pointRaw !== undefined && pointRaw !== null && pointRaw !== "" && isFinite(Number(pointRaw))
      ? Number(pointRaw)
      : null;

  return {
    state: state,
    days: days,
    point: point,
    hasSignModule: !!(root.signIn || root.sign_in),
  };
}

function summary(info) {
  const parts = [];
  if (info && info.point !== null && info.point !== undefined) parts.push("积分：" + info.point);
  if (info && info.days !== null && info.days !== undefined)
    parts.push("连续打卡：" + info.days + " 天");
  return parts.join("\n");
}

function todayStr() {
  const d = new Date();
  return (
    d.getFullYear() +
    "-" +
    String(d.getMonth() + 1).padStart(2, "0") +
    "-" +
    String(d.getDate()).padStart(2, "0")
  );
}

async function cron(ctx) {
  const st = load(ctx);

  if (st.__corrupt) {
    notify(ctx, "本地状态已重置", "保存的打卡状态损坏读不出来，已重置。请打开拼多多百亿补贴会员页一次重新抓 CK，再手动跑一次 [Sign] 确认");
    return;
  }
  if (!st.token && !st.uid) {
    notify(ctx, "未获取到 CK", "请先打开拼多多 → 百亿补贴会员页（打卡页）一次，自动获取登录凭证");
    return;
  }
  if (!st.token || !st.uid) {
    notify(
      ctx,
      "CK 不完整",
      "缺少 " + (!st.token ? "PDDAccessToken" : "pdd_user_id") + "，请打开拼多多百亿补贴会员页一次"
    );
    return;
  }

  let indexRes;
  try {
    indexRes = await post(ctx, st, "/brand-burberry/bybt_point/index", {
      access_from: "home",
      isPostRisk: true,
    });
  } catch (e) {
    notify(ctx, "打卡失败", "网络请求失败：" + ((e && e.message) || String(e)));
    return;
  }

  if (isAuthFail(indexRes.json)) {
    st.tokenExpiredAt = Date.now();
    save(ctx, st);
    notify(ctx, "拼多多 CK 已失效", "请打开拼多多百亿补贴会员页，看到「CK 已更新」通知即恢复（抓取 CK 开关需保持打开）");
    return;
  }
  if (!indexRes.json || indexRes.json.success === false) {
    const code = respCode(indexRes.json);
    notify(
      ctx,
      isRisk(indexRes.json) ? "打卡被风控" : "打卡失败",
      (code !== null ? "错误码：" + code + "\n" : "") + (respMsg(indexRes.json) || "HTTP " + indexRes.status)
    );
    return;
  }

  const before = analyzeIndex(indexRes.json);

  if (before.state === "signed") {
    // 同日补跑（如 0 点已签、12 点再跑）静默；当天第一次发现已签才通知一次。
    const repeatToday = st.lastRunDate === todayStr() && st.lastResult === "signed";
    if (!repeatToday) notify(ctx, "今日已打卡", summary(before) || "明日可继续打卡");
    st.lastRunDate = todayStr();
    st.lastResult = "signed";
    save(ctx, st);
    return;
  }

  if (before.state === "draw") {
    const repeatDraw = st.lastRunDate === todayStr() && st.lastResult === "draw";
    if (!repeatDraw)
      notify(ctx, "今日为打卡抽奖日", "已跳过，不自动抽奖" + (summary(before) ? "\n" + summary(before) : ""));
    st.lastRunDate = todayStr();
    st.lastResult = "draw";
    save(ctx, st);
    return;
  }

  if (before.state !== "can") {
    notify(
      ctx,
      "今日暂不可打卡",
      (before.hasSignModule ? "未找到可打卡状态" : "页面未返回打卡模块") +
        (summary(before) ? "\n" + summary(before) : "")
    );
    st.lastRunDate = todayStr();
    st.lastResult = "unknown";
    save(ctx, st);
    return;
  }

  let signRes;
  try {
    signRes = await post(ctx, st, "/brand-burberry/bybt_point/manual_sign", {
      is_draw: false,
      isPostRisk: true,
    });
  } catch (e) {
    notify(ctx, "打卡失败", "签到请求失败：" + ((e && e.message) || String(e)));
    return;
  }

  if (isAuthFail(signRes.json)) {
    st.tokenExpiredAt = Date.now();
    save(ctx, st);
    notify(ctx, "拼多多 CK 已失效", "请打开拼多多百亿补贴会员页，看到「CK 已更新」通知即恢复（抓取 CK 开关需保持打开）");
    return;
  }
  if (!signRes.json || signRes.json.success === false) {
    const msg = respMsg(signRes.json);
    const code = respCode(signRes.json);
    if (/已打卡|已签到|已签|重复/.test(msg)) {
      const repeatToday = st.lastRunDate === todayStr() && st.lastResult === "signed";
      if (!repeatToday)
        notify(ctx, "今日已打卡", (summary(before) ? summary(before) + "\n" : "") + msg);
      st.lastRunDate = todayStr();
      st.lastResult = "signed";
      save(ctx, st);
      return;
    }
    notify(
      ctx,
      isRisk(signRes.json) ? "打卡被风控" : "打卡失败",
      (code !== null ? "错误码：" + code + "\n" : "") + (msg || "HTTP " + signRes.status)
    );
    return;
  }

  const signResult = (signRes.json && signRes.json.result) || {};
  const toast = String(signResult.toast || signRes.json.toast || "").trim();

  await new Promise((resolve) => setTimeout(resolve, 1000));

  let after = before;
  try {
    const again = await post(ctx, st, "/brand-burberry/bybt_point/index", {
      access_from: "home",
      isPostRisk: true,
    });
    if (again.json && again.json.success !== false && !isAuthFail(again.json)) {
      after = analyzeIndex(again.json);
    }
  } catch (e) {
    console.log("[拼多多打卡] 复查失败：" + ((e && e.message) || String(e)));
  }

  const lines = [];
  if (toast) lines.push(toast);
  if (after.point !== null && before.point !== null && after.point !== before.point) {
    lines.push("积分：" + before.point + " → " + after.point + "（+" + (after.point - before.point) + "）");
  } else if (after.point !== null) {
    lines.push("积分：" + after.point);
  }
  if (after.days !== null && after.days !== undefined) lines.push("连续打卡：" + after.days + " 天");

  notify(ctx, "拼多多打卡成功", lines.join("\n") || "打卡完成");
  st.lastRunDate = todayStr();
  st.lastResult = "signed";
  save(ctx, st);
}

export default async function (ctx) {
  if (ctx.request) {
    if (!envFlag(ctx, "CK_CAPTURE", true)) return;
    try {
      capture(ctx);
    } catch (e) {
      console.log("[拼多多打卡] 抓 CK 异常：" + ((e && e.message) || String(e)));
    }
    return;
  }
  try {
    await cron(ctx);
  } catch (e) {
    notify(ctx, "打卡异常", (e && e.message) || String(e));
  }
}
