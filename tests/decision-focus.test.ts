import assert from "node:assert/strict";
import test from "node:test";
import { opsParts } from "../src/ui/ops-parts.js";

type Control = { id?: string; opens?: boolean; home?: string; tag?: string };

// The same function the workspace runs, against a page that only answers its three lookups.
function targetOn(page: Control[]) {
  const main = {
    querySelector(selector: string) {
      const opener = selector.match(/id\$="([^"]+)"/)?.[1];
      const home = selector.match(/data-home~="([^"]+)"/)?.[1];
      return (
        page.find((x) =>
          opener
            ? x.opens && x.id?.endsWith(opener)
            : home
              ? x.home?.split(" ").includes(home)
              : x.tag === selector,
        ) ?? null
      );
    },
  };
  const listen = { addEventListener() {} };
  const byId = (id: string) => page.find((x) => x.id === id) ?? null;
  return new Function(
    "main",
    "byId",
    "document",
    "window",
    "vi",
    "vnZone",
    opsParts + "\nreturn opsTarget",
  )(main, byId, listen, listen, false, "Asia/Ho_Chi_Minh") as (
    id: string,
  ) => Control;
}

test("Focus after a decision never lands on the decision button of another record", () => {
  const title = { tag: "h1" };
  const shifts = { home: "shift-ok shift-no" };
  const pay = { home: "pay-act" };
  const next = [
    { id: "shift-no:b" },
    { id: "shift-ok:b" },
    { id: "pay-act:approve:b" },
  ];
  const target = targetOn([title, ...next, shifts, pay]);
  assert.equal(target("shift-ok:a"), shifts);
  assert.equal(target("shift-no:a"), shifts);
  assert.equal(target("pay-act:approve:a"), pay);
  assert.equal(target("brief-act:approve:a"), title);
  // A control that is still there keeps the focus, so an ordinary edit returns to its row.
  assert.equal(target("shift-ok:b"), next[1]);
  // A status change moves to what opens the same record, not to its next write.
  const opener = { id: "sale-a", opens: true };
  const sales = [
    title,
    { id: "sale-act:a:Draft-contract" },
    opener,
    { home: "sale-act" },
  ];
  assert.equal(targetOn(sales)("sale-act:a:Customer-accepted"), opener);
});
