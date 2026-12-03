import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PREFECTURES,
  PREF_TO_BLOCK,
  blockDistrictOf,
  normalizeKu,
  normalizePref,
  parseKu,
  sangiinPrefs,
} from "./district.ts";

test("47 prefectures, each in one of 11 blocks", () => {
  assert.equal(PREFECTURES.length, 47);
  assert.equal(new Set(Object.values(PREF_TO_BLOCK)).size, 11);
  for (const p of PREFECTURES) assert.ok(PREF_TO_BLOCK[p], p);
  assert.equal(blockDistrictOf("鳥取"), "（比）中国");
});

test("ku accepts 東京1 and 東京1区, and never confuses 1 with 10", () => {
  assert.equal(normalizeKu("東京1"), "東京1");
  assert.equal(normalizeKu("東京1区"), "東京1");
  assert.equal(normalizeKu("東京都１区"), "東京1");
  assert.equal(normalizeKu("北海道12"), "北海道12");
  assert.notEqual(normalizeKu("東京1"), normalizeKu("東京10"));
  assert.equal(normalizeKu("東京"), null);
  assert.equal(normalizeKu("（比）近畿"), null);
  assert.equal(normalizeKu("ニューヨーク1"), null);
  assert.deepEqual(parseKu("東京10"), { pref: "東京", num: 10 });
  assert.equal(parseKu("（比）東京"), null);
});

test("prefecture names with or without 都府県", () => {
  assert.equal(normalizePref("鳥取"), "鳥取");
  assert.equal(normalizePref("鳥取県"), "鳥取");
  assert.equal(normalizePref("大阪府"), "大阪");
  assert.equal(normalizePref("北海道"), "北海道");
  assert.equal(normalizePref("京都"), "京都");
  assert.equal(normalizePref("京都府"), "京都");
  assert.equal(normalizePref("東京都"), "東京");
  assert.equal(normalizePref("トーキョー"), null);
});

test("参議院 合区 split on ・", () => {
  assert.deepEqual(sangiinPrefs("鳥取・島根"), ["鳥取", "島根"]);
  assert.deepEqual(sangiinPrefs("東京"), ["東京"]);
  assert.deepEqual(sangiinPrefs("比例"), []);
});
