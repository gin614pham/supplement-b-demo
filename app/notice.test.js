const assert = require("node:assert/strict");
const test = require("node:test");
const { mountNotices } = require("./notice.js");

function storage(records) {
  const raw = JSON.stringify(records);
  return {
    getItem(key) {
      if (key !== "reservations") return null;
      return raw;
    },
  };
}

function page() {
  const nodes = [];

  function make(tag) {
    const node = {
      tag,
      id: "",
      style: {},
      children: [],
      parent: null,
      textContent: "",
      appendChild(child) {
        child.parent = this;
        this.children.push(child);
      },
      remove() {
        if (!this.parent) return;
        const index = this.parent.children.indexOf(this);
        if (index >= 0) this.parent.children.splice(index, 1);
        this.parent = null;
      },
    };
    nodes.push(node);
    return node;
  }

  const body = make("body");
  body.insertBefore = (node, ref) => {
    node.parent = body;
    if (!ref) {
      body.children.push(node);
      return;
    }
    const index = body.children.indexOf(ref);
    body.children.splice(index < 0 ? body.children.length : index, 0, node);
  };
  Object.defineProperty(body, "firstChild", {
    get() {
      return body.children[0] || null;
    },
  });

  const doc = {
    body,
    createElement: make,
    getElementById(id) {
      return nodes.find((node) => node.id === id && node.parent) || null;
    },
  };

  const heading = doc.createElement("h1");
  heading.textContent = "備品の予約";
  body.appendChild(heading);
  return doc;
}

function lines(node) {
  const found = [];
  for (const child of node.children || []) {
    if (child.tag === "p") found.push(child);
    found.push(...lines(child));
  }
  return found;
}

const now = new Date(2026, 11, 8, 15, 30, 0);

test("tomorrow notice names the item and the borrower above the reservation screen", () => {
  const doc = page();
  mountNotices(
    doc,
    storage([
      {
        item: "ノート PC 1",
        name: "山田",
        start: new Date(2026, 11, 8),
        end: new Date(2026, 11, 9),
      },
    ]),
    now,
  );

  assert.equal(doc.body.children[0].id, "return-notices");
  assert.equal(doc.body.children[1].textContent, "備品の予約");
  const text = lines(doc.body).map((line) => line.textContent).join("\n");
  assert.match(text, /ノート PC 1/);
  assert.match(text, /山田/);
});

test("overdue notice uses a different color from the tomorrow notice", () => {
  const doc = page();
  mountNotices(
    doc,
    storage([
      {
        item: "ノート PC 1",
        name: "山田",
        start: new Date(2026, 11, 8),
        end: new Date(2026, 11, 9),
      },
      {
        item: "カメラ 1",
        name: "佐藤",
        start: new Date(2026, 11, 1),
        end: new Date(2026, 11, 7),
      },
      {
        item: "プロジェクタ 1",
        name: "鈴木",
        start: new Date(2026, 11, 8),
        end: new Date(2026, 11, 8),
      },
      {
        item: "会議用マイク 1",
        name: "高橋",
        start: new Date(2026, 11, 10),
        end: new Date(2026, 11, 12),
      },
    ]),
    now,
  );

  const rendered = lines(doc.body);
  const text = rendered.map((line) => line.textContent).join("\n");
  const tomorrow = rendered.find((line) => line.textContent.includes("ノート PC 1"));
  const overdue = rendered.find((line) => line.textContent.includes("カメラ 1"));

  assert.ok(tomorrow);
  assert.ok(overdue);
  assert.match(tomorrow.textContent, /山田/);
  assert.match(overdue.textContent, /佐藤/);
  assert.notEqual(tomorrow.style.color, overdue.style.color);
  assert.ok(tomorrow.style.color);
  assert.ok(overdue.style.color);
  assert.doesNotMatch(text, /プロジェクタ 1/);
  assert.doesNotMatch(text, /会議用マイク 1/);
});
