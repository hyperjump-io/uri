import { describe, expect, test } from "vitest";
import { normalizeIri, normalizeUri } from "./index.js";


const rootlessPathTests = [
  ["foo:a/b", "foo:a/b"], // No dot segments
  ["foo:./a", "foo:a"], // Leading dot segment
  ["foo:../a", "foo:a"], // Leading double dot segment
  ["foo:.", "foo:"], // Only a dot segment
  ["foo:..", "foo:"], // Only a double dot segment
  ["foo:a/./b", "foo:a/b"], // Dot segment
  ["foo:a/.", "foo:a/"], // Trailing dot segment
  ["foo:a/b/../c", "foo:a/c"], // Double dot segment
  ["foo:a/b/..", "foo:a/"], // Trailing double dot segment
  ["foo:a/../b", "foo:/b"], // Double dot segment above the first segment makes the path absolute
  ["foo:a/b/../../c", "foo:/c"], // Double dot segments above the first segment make the path absolute
  ["foo:a/..", "foo:/"], // Trailing double dot segment above the first segment
  ["foo:a/..//b", "foo:/.//b"], // Path starting with "//" isn't parsed as an authority
  ["foo:%2E/a", "foo:a"], // Encoded dot segment
  ["foo:a/%2E%2E/b", "foo:/b"], // Encoded double dot segment
  ["FOO:a/./b", "foo:a/b"], // Case normalization of scheme
  ["tag:example.com,2026:a/./b", "tag:example.com,2026:a/b"], // Colon in the first segment
  ["foo:a/./b?c/./d#e/../f", "foo:a/b?c/./d#e/../f"] // Dot segments in query and fragment are left alone
];

// RFC 3986 §2.2: a reserved character and its percent-encoding aren't equivalent, so only unreserved characters are
// decoded (§6.2.2.2)
const percentEncodingTests = [
  ["https://example.com/?q=a%26b%3Dc", "https://example.com/?q=a%26b%3Dc"], // Sub-delims in query
  ["https://example.com/?q=a%2Bb", "https://example.com/?q=a%2Bb"], // "+" in query
  ["https://example.com/?q=a%2fb%3f", "https://example.com/?q=a%2Fb%3F"], // "/" and "?" in query
  ["https://example.com/a%2Fb/c%3Bd%40e%3Af", "https://example.com/a%2Fb/c%3Bd%40e%3Af"], // Reserved characters in path
  ["https://example.com/#a%2Fb%21", "https://example.com/#a%2Fb%21"], // Reserved characters in fragment
  ["https://example.com/%7Euser/%61?%41#%2D", "https://example.com/~user/a?A#-"], // Unreserved characters
  ["https://example.com/%7e%2c", "https://example.com/~%2C"] // Unreserved and reserved in one sequence
];

describe("normalizeUri", () => {
  test.each(percentEncodingTests)("normalizeUri(%s) => %s", (uri, expected) => {
    expect(normalizeUri(uri)).to.equal(expected);
  });

  test.each(rootlessPathTests)("normalizeUri(%s) => %s", (uri, expected) => {
    expect(normalizeUri(uri)).to.equal(expected);
  });
});

describe("normalizeIri", () => {
  test.each(percentEncodingTests)("normalizeIri(%s) => %s", (iri, expected) => {
    expect(normalizeIri(iri)).to.equal(expected);
  });

  test("normalizeIri(https://example.com/caf%C3%A9?%C3%A9%26) => https://example.com/café?é%26", () => {
    expect(normalizeIri("https://example.com/caf%C3%A9?%C3%A9%26")).to.equal("https://example.com/café?é%26");
  });

  test.each(rootlessPathTests)("normalizeIri(%s) => %s", (iri, expected) => {
    expect(normalizeIri(iri)).to.equal(expected);
  });
});
