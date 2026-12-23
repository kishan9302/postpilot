import fs from "node:fs";
import { randomUUID } from "node:crypto";
const src = JSON.parse(
  fs.readFileSync("workflow.json.json", "utf8").replace(/^\uFEFF/, ""),
).nodes;
const auth = src.find((n) => n.type.endsWith(".webhook")).credentials;
const bot = src.find((n) => n.type.endsWith(".telegram")).credentials;
const nodes = [],
  connections = {};
function add(
  name,
  type,
  typeVersion,
  position,
  parameters,
  credentials,
  webhookId,
) {
  nodes.push({
    name,
    id: randomUUID(),
    type: "n8n-nodes-base." + type,
    typeVersion,
    position,
    parameters,
    credentials,
    webhookId,
  });
}
function wire(a, ...targets) {
  connections[a] = {
    main: targets.map((node) => [{ node, type: "main", index: 0 }]),
  };
}
add(
  "PostPilot",
  "webhook",
  2.3,
  [0, 0],
  {
    path: "postpilot-telegram",
    httpMethod: "POST",
    authentication: "headerAuth",
    responseMode: "lastNode",
    responseData: "firstEntryJson",
    options: {},
  },
  auth,
  randomUUID(),
);
add("Private request", "code", 2, [225, 0], {
  jsCode:
    "const b=$input.first().json.body;const store=$getWorkflowStaticData('global');if(b.setup===true){if(!/^https:\\/\\/[a-z0-9]+\\.supabase\\.co$/.test(b.url)||!b.key.startsWith('sb_publishable_'))throw Error('Bad config');store.endpoint=b.url;store.key=b.key;return [{json:{mode:'setup'}}]}if(!/^[0-9]+$/.test(b.chat_id)||!b.text)throw Error('Bad message');return [{json:{...b,mode:'send'}}]",
});
function branch(name, x, y, expr) {
  add(name, "if", 2.2, [x, y], {
    conditions: {
      options: {
        caseSensitive: true,
        leftValue: "",
        typeValidation: "strict",
        version: 2,
      },
      conditions: [
        {
          id: randomUUID(),
          leftValue: expr,
          rightValue: "",
          operator: { type: "boolean", operation: "true", singleValue: true },
        },
      ],
      combinator: "and",
    },
    options: {},
  });
}
branch("Configure", 445, 0, "={{ $json.mode === 'setup' }}");
add("Ready", "code", 2, [680, -100], {
  jsCode: "return [{json:{ok:true,configured:true}}]",
});
branch("Needs approval", 680, 100, "={{ !!$json.reply_markup }}");
const common = {
  resource: "message",
  operation: "sendMessage",
  chatId: "={{ $json.chat_id }}",
  text: "={{ $json.text }}",
  additionalFields: {
    appendAttribution: false,
    disable_web_page_preview: true,
  },
};
add(
  "Review draft",
  "telegram",
  1.2,
  [930, 0],
  {
    ...common,
    replyMarkup: "inlineKeyboard",
    inlineKeyboard: {
      rows: [
        {
          row: {
            buttons: [
              {
                text: "Approve & publish",
                additionalFields: {
                  callback_data:
                    "={{ $json.reply_markup.inline_keyboard[0][0].callback_data }}",
                },
              },
              {
                text: "Reject",
                additionalFields: {
                  callback_data:
                    "={{ $json.reply_markup.inline_keyboard[0][1].callback_data }}",
                },
              },
            ],
          },
        },
      ],
    },
  },
  bot,
);
add(
  "Notify",
  "telegram",
  1.2,
  [930, 210],
  { ...common, replyMarkup: "none" },
  bot,
);
add("Receipt", "code", 2, [1150, 100], {
  jsCode:
    "const m=$input.first().json;const r=m.result??m;return [{json:{ok:!!r.message_id&&r.from?.username?.toLowerCase()==='kishanlinkedinapprovalbot',buttons:!!r.reply_markup}}]",
});
wire("PostPilot", "Private request");
wire("Private request", "Configure");
wire("Configure", "Ready", "Needs approval");
wire("Needs approval", "Review draft", "Notify");
wire("Review draft", "Receipt");
wire("Notify", "Receipt");
add(
  "Private Telegram updates",
  "telegramTrigger",
  1.2,
  [0, 480],
  { updates: ["message", "callback_query"], additionalFields: {} },
  bot,
  randomUUID(),
);
add("Verify sender", "code", 2, [225, 480], {
  jsCode: String.raw`const u=$input.first().json,q=u.callback_query,m=q?.message??u.message;
const s=$getWorkflowStaticData('global');
if(!s.endpoint||!s.key||!m?.chat?.id||m.chat.type!=='private'||(q??m).from?.id!==m.chat.id)return [];
if(q&&m.from?.username?.toLowerCase()!=='kishanlinkedinapprovalbot')return [];
const action=q?.data??m.text;
if(!/^(\/start |approve:|reject:)[\da-f-]{36}$/.test(action))return [];
return [{json:{endpoint:s.endpoint,key:s.key,chat:String(m.chat.id),action,callback:q?.id||''}}];`,
});
add(
  "Receive decision",
  "httpRequest",
  4.2,
  [480, 480],
  {
    method: "POST",
    url: "={{ $json.endpoint + '/rest/v1/rpc/pp_telegram' }}",
    authentication: "genericCredentialType",
    genericAuthType: "httpHeaderAuth",
    sendHeaders: true,
    headerParameters: {
      parameters: [{ name: "apikey", value: "={{ $json.key }}" }],
    },
    sendBody: true,
    specifyBody: "json",
    jsonBody: "={{ JSON.stringify({sender:$json.chat,action:$json.action}) }}",
    options: { redirect: { redirect: { followRedirects: false } } },
  },
  auth,
);
wire("Private Telegram updates", "Verify sender");
wire("Verify sender", "Receive decision");
fs.writeFileSync(
  "telegram-workflow.json",
  JSON.stringify(
    {
      name: "PostPilot Telegram",
      nodes,
      connections,
      active: false,
      settings: {
        executionOrder: "v1",
        saveDataSuccessExecution: "none",
        saveDataErrorExecution: "none",
        saveManualExecutions: false,
      },
    },
    null,
    2,
  ),
);
