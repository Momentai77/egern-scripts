export default async function (ctx) {
  ctx.notify({ title: "Zhihu脚本通了", body: ctx.request.url });
  return undefined;
}
