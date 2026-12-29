// 只查找接口，不修改返回内容
const keys = ["美团借钱", "开发票", "小美评审团"];
const body = $response.body || "";
const esc = s => [...s].map(c => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0")).join("");
const text = body.toLowerCase();
const hit = keys.filter(k => body.includes(k) || text.includes(esc(k)));
if (hit.length) {
  const url = $request.url.split("?")[0]; // 去掉参数，避免记录 token
  console.log("命中 " + hit.join("、") + " -> " + url);
  $notification.post("找到接口", hit.join("、"), url);
}
$done({});
