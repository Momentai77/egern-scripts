// 百度贴吧签到（Egern 版）
// 功能：打开贴吧 App 点「我的」时自动保存登录 Cookie；定时签到全部关注的贴吧。
// Cookie 只存在本机 Egern storage，只请求贴吧自己的域名。
// 接口流程参考 sazs34 原作、mickeu 的 Surge 版（newmoindex 取关注列表+tbs，/sign/add 签到）。

const STATE_KEY = "tieba_egern_state_v1";
const UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";

function load(ctx) {
  const st = ctx.storage.getJSON(STATE_KEY);
  return st && typeof st === "object" ? st : {};
}

function save(ctx, st) {
  ctx.storage.setJSON(STATE_KEY, st);
}

function notify(ctx, subtitle, body) {
  ctx.notify({ title: "贴吧签到", subtitle: subtitle || "", body: body || "" });
}

// 开关值可能是布尔 false、字符串 "false" 或没传，统一解析（PDD 模块踩过的坑）。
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

function capture(ctx) {
  const cookieMap = parseCookie(ctx.request.headers.get("cookie") || "");
  if (!cookieMap.BDUSS) return;
  const st = load(ctx);
  const oldBduss = (st.cookies || {}).BDUSS || "";
  st.cookies = Object.assign({}, st.cookies || {}, cookieMap);
  st.updatedAt = Date.now();
  save(ctx, st);
  if (cookieMap.BDUSS !== oldBduss && envFlag(ctx, "CK_NOTIFY", true)) {
    notify(
      ctx,
      oldBduss ? "Cookie 已更新" : "Cookie 获取成功",
      "登录凭证已自动保存，每日自动签到全部关注的贴吧"
    );
  }
}

function cookieHeader(st) {
  return Object.keys(st.cookies || {})
    .filter((k) => st.cookies[k])
    .map((k) => k + "=" + st.cookies[k])
    .join("; ");
}

async function getJSON(ctx, url, headers) {
  const resp = await ctx.http.get(url, { headers: headers, timeout: 20000, credentials: "omit" });
  const text = await resp.text();
  try {
    return JSON.parse(text || "");
  } catch (e) {
    return null;
  }
}

async function signBar(ctx, bar, tbs, cookie) {
  const name = bar.forum_name || bar.name || "";
  if (Number(bar.is_sign) === 1) return { name: name, state: "already" };
  try {
    const resp = await ctx.http.post("https://tieba.baidu.com/sign/add", {
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Cookie: cookie,
        "User-Agent": UA,
        Referer: "https://tieba.baidu.com/",
      },
      body: "tbs=" + encodeURIComponent(tbs) + "&kw=" + encodeURIComponent(name) + "&ie=utf-8",
      timeout: 20000,
      credentials: "omit",
    });
    const json = JSON.parse((await resp.text()) || "");
    if (json && Number(json.no) === 0) {
      const u = (json.data && json.data.uinfo) || {};
      return { name: name, state: "ok", rank: u.user_sign_rank, cont: u.cont_sign_num };
    }
    const msg = String((json && json.error) || "未知错误");
    if (/已签|重复/.test(msg)) return { name: name, state: "already" };
    return { name: name, state: "fail", msg: msg };
  } catch (e) {
    return { name: name, state: "fail", msg: (e && e.message) || String(e) };
  }
}

async function cron(ctx) {
  const st = load(ctx);
  if (!(st.cookies || {}).BDUSS) {
    notify(ctx, "未获取到 Cookie", "请打开百度贴吧 App，点「我的」一次自动获取登录凭证");
    return;
  }
  const cookie = cookieHeader(st);

  let index = null;
  try {
    index = await getJSON(ctx, "https://tieba.baidu.com/mo/q/newmoindex", {
      "Content-Type": "application/octet-stream",
      Referer: "https://tieba.baidu.com/index/tbwise/forum",
      Cookie: cookie,
      "User-Agent": UA,
    });
  } catch (e) {
    notify(ctx, "签到失败", "网络请求失败：" + ((e && e.message) || String(e)));
    return;
  }

  const data = (index && index.data) || {};
  if (!index || Number(index.no) !== 0 || !data.tbs) {
    const reason = String((index && index.error) || "接口数据获取失败");
    const hint = /login|登录/i.test(reason)
      ? "\nCookie 可能已失效，请打开贴吧 App 点「我的」重新抓取"
      : "";
    notify(ctx, "签到失败", reason + hint);
    return;
  }

  const forums = Array.isArray(data.like_forum) ? data.like_forum : [];
  if (!forums.length) {
    notify(ctx, "没有关注的贴吧", "关注列表为空，无可签到");
    return;
  }

  const results = [];
  for (const bar of forums) {
    results.push(await signBar(ctx, bar, data.tbs, cookie));
    if (Number(bar.is_sign) !== 1) await new Promise((r) => setTimeout(r, 300));
  }
  // 失败的隔一会儿补签一次
  for (let i = 0; i < results.length; i++) {
    if (results[i].state === "fail") {
      await new Promise((r) => setTimeout(r, 1000));
      results[i] = await signBar(ctx, forums[i], data.tbs, cookie);
    }
  }

  const ok = results.filter((r) => r.state === "ok");
  const already = results.filter((r) => r.state === "already");
  const fail = results.filter((r) => r.state === "fail");

  const lines = [
    "共 " + forums.length + " 个吧：新签 " + ok.length + "，已签 " + already.length + "，失败 " + fail.length,
  ];
  if (ok.length) lines.push("签到成功：" + ok.map((r) => r.name).join("、"));
  if (fail.length)
    lines.push("失败：" + fail.map((r) => r.name + "（" + r.msg + "）").join("、"));

  const now = new Date();
  const today =
    now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");
  const repeatToday = st.lastRunDate === today;
  st.lastRunDate = today;
  st.lastResult = { ok: ok.length, already: already.length, fail: fail.length };
  save(ctx, st);

  // 一天跑三次防漏签：当天后续运行若全部已签、无新签无失败，就静默不刷屏；
  // 有补签成功或仍有失败才通知。手动运行同理，当天已全签完会静默。
  if (repeatToday && ok.length === 0 && fail.length === 0) return;

  notify(
    ctx,
    fail.length ? "签到完成（有失败）" : already.length === forums.length ? "今日已全部签到" : "签到成功",
    lines.join("\n")
  );
}

export default async function (ctx) {
  if (ctx.request) {
    if (!envFlag(ctx, "CK_CAPTURE", true)) return;
    try {
      capture(ctx);
    } catch (e) {
      console.log("[贴吧签到] 抓 Cookie 异常：" + ((e && e.message) || String(e)));
    }
    return;
  }
  try {
    await cron(ctx);
  } catch (e) {
    notify(ctx, "签到异常", (e && e.message) || String(e));
  }
}
