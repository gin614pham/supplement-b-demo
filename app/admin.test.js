import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const html = readFileSync(new URL("./admin.html", import.meta.url), "utf8");
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];

function localDay(offset) {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
}

function formatDay(date) {
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const d = date.getDate();
  const mm = m < 10 ? "0" + m : "" + m;
  const dd = d < 10 ? "0" + d : "" + d;
  return y + "-" + mm + "-" + dd;
}

function cells(innerHTML) {
  return innerHTML
    .split("</tr>")
    .filter((row) => row.includes("<td>"))
    .map((row) => {
      const found = [];
      const re = /<td>(.*?)<\/td>/g;
      let match;
      while ((match = re.exec(row))) found.push(match[1]);
      return found;
    });
}

function openAdmin(records) {
  const nodes = {};
  const document = {
    getElementById(id) {
      if (!nodes[id]) nodes[id] = { textContent: "", innerHTML: "" };
      return nodes[id];
    },
  };
  const localStorage = {
    getItem(key) {
      if (key !== "reservations") return null;
      return JSON.stringify(records);
    },
  };
  vm.runInNewContext(script, { document, localStorage, Date, JSON });
  return {
    rows: cells(nodes.rows.innerHTML),
    empty: nodes.empty.textContent,
  };
}

test("lists today's loans with item, borrower, and return date, nearer return first", () => {
  const page = openAdmin([
    {
      item: "カメラ 1",
      name: "高橋",
      start: localDay(-5),
      end: localDay(-1),
    },
    {
      item: "プロジェクタ 2",
      name: "鈴木",
      start: localDay(0),
      end: localDay(4),
    },
    {
      item: "ノート PC 1",
      name: "佐藤",
      start: localDay(-1),
      end: localDay(0),
    },
    {
      item: "会議用マイク 1",
      name: "田中",
      start: localDay(1),
      end: localDay(2),
    },
  ]);

  assert.deepEqual(page.rows, [
    ["ノート PC 1", "佐藤", formatDay(localDay(0))],
    ["プロジェクタ 2", "鈴木", formatDay(localDay(4))],
  ]);
  assert.equal(page.empty, "");
  assert.match(html, /<th>備品<\/th><th>借りている人<\/th><th>返す日<\/th>/);
});

test("shows the empty sentence when nothing is out today", () => {
  const cleared = openAdmin([]);
  assert.deepEqual(cleared.rows, []);
  assert.equal(cleared.empty, "貸し出し中の備品はありません");

  const outsideToday = openAdmin([
    {
      item: "カメラ 1",
      name: "高橋",
      start: localDay(-5),
      end: localDay(-1),
    },
  ]);
  assert.deepEqual(outsideToday.rows, []);
  assert.equal(outsideToday.empty, "貸し出し中の備品はありません");
});
