import { describe, expect, it } from "vitest";
import { checkPinyin, numToMark, numStringToMarks, stripTones, tonesOf, toNumeric } from "@/lib/pinyin";

describe("pinyin", () => {
  it("đổi số sang dấu đúng quy tắc đặt dấu", () => {
    expect(numToMark("hao3")).toBe("hǎo");
    expect(numToMark("lv4")).toBe("lǜ");
    expect(numToMark("nu:3")).toBe("nǚ");
    expect(numToMark("gui3")).toBe("guǐ");
    expect(numToMark("liu4")).toBe("liù");
    expect(numToMark("zhou1")).toBe("zhōu");
    expect(numToMark("ma5")).toBe("ma");
    expect(numStringToMarks("xue2 xi2")).toBe("xué xí");
  });

  it("tách thanh điệu", () => {
    expect(tonesOf("nǐ hǎo")).toEqual([3, 3]);
    expect(tonesOf("ni3 hao3")).toEqual([3, 3]);
    expect(tonesOf("bà ba")).toEqual([4, 5]);
  });

  it("bỏ dấu và chuẩn hóa", () => {
    expect(stripTones("lǜ shī")).toBe("lü shi");
    expect(toNumeric("xué xí")).toBe("xue2 xi2");
    expect(toNumeric("nǚ ér")).toBe("nv3 er2");
  });

  it("kiểm tra đáp án pinyin người học gõ", () => {
    expect(checkPinyin("xue2xi2", "xué xí")).toBe("exact");
    expect(checkPinyin("xue2 xi2", "xué xí")).toBe("exact");
    expect(checkPinyin("xué xí", "xué xí")).toBe("exact");
    expect(checkPinyin("xue1xi2", "xué xí")).toBe("tone-wrong");
    expect(checkPinyin("xuexi", "xué xí")).toBe("tone-wrong");
    expect(checkPinyin("ni3", "xué xí")).toBe("wrong");
    expect(checkPinyin("lv4shi1", "lǜ shī")).toBe("exact");
    expect(checkPinyin("ba4ba", "bà ba")).toBe("exact");
    expect(checkPinyin("ba4ba5", "bà ba")).toBe("exact");
  });
});
