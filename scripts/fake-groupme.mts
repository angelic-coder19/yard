// Simulates GroupMe calling our webhook, so we can test (or demo) without a phone.
// Usage:
//   npm run demo:post -- "Alpha Phi Alpha presents Paint & Sip, Fri Dec 4 7pm, Student Union Ballroom @yard"
//   npm run demo:post -- --image https://i.groupme.com/....jpeg "@yard"
const args = process.argv.slice(2);
let image: string | undefined;
if (args[0] === "--image") {
  image = args[1];
  args.splice(0, 2);
}
const text = args.join(" ") || "Homecoming Kickback this Friday 8pm at the Student Union! @yard";
const base = process.env.LOCAL_URL ?? "http://localhost:3000";
const token = process.env.GROUPME_CALLBACK_TOKEN;

const body = {
  id: `fake-${Date.now()}`,
  group_id: process.env.GROUPME_GROUP_ID || "fake-group",
  user_id: "fake-user",
  name: "Demo Organizer",
  sender_type: "user",
  text,
  created_at: Math.floor(Date.now() / 1000),
  attachments: image ? [{ type: "image", url: image }] : [],
};

const res = await fetch(`${base}/api/groupme/callback?token=${token}`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});
console.log(res.status, await res.text(), "(watch the dev server log for Yard's reply)");
