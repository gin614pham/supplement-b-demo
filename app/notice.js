const RESERVATIONS_KEY = "reservations";

const NOTICE_COLOR = {
  tomorrow: "#1565c0",
  overdue: "#c62828",
};

const localMidnight = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

const loadReservations = (storage) => {
  const raw = JSON.parse(storage.getItem(RESERVATIONS_KEY) || "[]");
  return raw.map((record) => ({
    item: record.item,
    name: record.name,
    end: new Date(record.end),
  }));
};

const returnNotices = (records, now) => {
  const today = localMidnight(now);
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  const todayTime = today.getTime();
  const tomorrowTime = tomorrow.getTime();

  return records
    .map((record) => ({ record, end: localMidnight(record.end) }))
    .filter((entry) => entry.end.getTime() === tomorrowTime || entry.end.getTime() < todayTime)
    .sort((a, b) => a.end.getTime() - b.end.getTime())
    .map((entry) => ({
      item: entry.record.item,
      name: entry.record.name,
      overdue: entry.end.getTime() < todayTime,
    }));
};

const mountNotices = (doc, storage, now) => {
  const existing = doc.getElementById("return-notices");
  if (existing) existing.remove();

  const notices = returnNotices(loadReservations(storage), now);
  if (notices.length === 0) return;

  const section = doc.createElement("section");
  section.id = "return-notices";
  section.style.margin = "0 0 16px";

  for (const notice of notices) {
    const line = doc.createElement("p");
    line.textContent = notice.overdue
      ? `${notice.item}（${notice.name}）の返す日を過ぎています。`
      : `${notice.item}（${notice.name}）の返す日は明日です。`;
    line.style.color = notice.overdue ? NOTICE_COLOR.overdue : NOTICE_COLOR.tomorrow;
    line.style.fontWeight = "700";
    line.style.margin = "0 0 8px";
    section.appendChild(line);
  }

  doc.body.insertBefore(section, doc.body.firstChild);
};

if (typeof document !== "undefined") {
  mountNotices(document, localStorage, new Date());
  const form = document.getElementById("form");
  if (form) {
    form.addEventListener("submit", () => {
      mountNotices(document, localStorage, new Date());
    });
  }
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { mountNotices };
}
