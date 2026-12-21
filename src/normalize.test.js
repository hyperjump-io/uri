import { describe, expect, test } from "vitest";
import { normalizeIri, normalizeUri } from "./index.js";

/** @import { Uri } from "./index.d.ts" */

// foo isn't built in, so it gets the syntax-based normalization only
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
  ["foo:example.com,2026:a/./b", "foo:example.com,2026:a/b"], // Colon in the first segment
  ["foo:a/./b?c/./d#e/../f", "foo:a/b?c/./d#e/../f"] // Dot segments in query and fragment are left alone
];

// Percent-encoding and case, which are the same for any scheme, so these use http
const syntaxTests = [
  ["http://%65xample.com/a", "http://example.com/a"], // Unnecessary encoding host
  ["http://%41BC/a", "http://abc/a"], // A decoded host is lowercased
  ["http://a%2eb%7Ec/a", "http://a.b~c/a"], // Unreserved characters that aren't letters
  ["http://a%2fb/a", "http://a%2Fb/a"], // Case normalization of encoding host
  ["http://a%2Cb/a", "http://a%2Cb/a"], // A sub-delim in a host (RFC 3986 §2.2)
  ["http://EXAMPLE.com/a", "http://example.com/a"], // Case normalization of host
  ["http://[2001:DB8::1]/a", "http://[2001:db8::1]/a"], // Case normalization of IP literal
  ["http://USER@%45XAMPLE.com:8080/a", "http://USER@example.com:8080/a"], // Only the host of the authority
  ["http://example.com/a/..//b", "http://example.com//b"], // Path starting with "//" is fine with an authority
  ["http://example.com/b%2Ec/d/e", "http://example.com/b.c/d/e"], // Unnecessary encoding segment
  ["http://example.com/a/%2E/b", "http://example.com/a/b"], // Encoded dot segment
  ["http://example.com/a/%2e%2E/b", "http://example.com/b"], // Encoded double dot segment
  ["http://example.com/a/%2E%2E/c", "http://example.com/c"], // Encoded double dot segment after resolving
  ["http://example.com/b%2Fc/d/e", "http://example.com/b%2Fc/d/e"], // Necessary encoding segment
  ["http://example.com/b%2fc/d/e", "http://example.com/b%2Fc/d/e"], // Case normalization of encoding segment
  ["http://example.com/b?c%7Ed%2ee", "http://example.com/b?c~d.e"], // Unnecessary encoding query
  ["http://example.com/b#c%7Ed%2ee", "http://example.com/b#c~d.e"], // Unnecessary encoding fragment
  // RFC 3986 §2.2: decoding a reserved character changes the identifier, so only unreserved ones are decoded
  ["http://example.com/b?c%2fd%3fe", "http://example.com/b?c%2Fd%3Fe"], // Gen-delims in a query
  ["http://example.com/b#c%2fd%3fe", "http://example.com/b#c%2Fd%3Fe"], // Gen-delims in a fragment
  ["http://example.com/search?q=a%26b%3Dc%2B", "http://example.com/search?q=a%26b%3Dc%2B"], // Sub-delims in a query
  ["http://example.com/a%3Bv%3D1%2C%40%3A/b", "http://example.com/a%3Bv%3D1%2C%40%3A/b"], // Reserved in a path
  ["http://example.com/a;v=1?q=a&b#c,d", "http://example.com/a;v=1?q=a&b#c,d"], // Reserved, unencoded
  ["http://example.com/caf%e9", "http://example.com/caf%E9"], // Not UTF-8 (Latin-1 é)
  ["http://example.com/%C3x", "http://example.com/%C3x"], // Truncated UTF-8 sequence
  ["http://example.com/%C0%AF", "http://example.com/%C0%AF"], // Overlong UTF-8 encoding
  ["http://example.com/%ED%A0%80", "http://example.com/%ED%A0%80"], // UTF-8 encoded surrogate
  ["http://example.com/%ef%bf%bf", "http://example.com/%EF%BF%BF"], // Noncharacter isn't allowed unencoded
  ["Https://JDesrosiers@Example.com/", "https://JDesrosiers@example.com/"] // Case normalization of authority
];

// Decoding percent-encoded Unicode, which only an IRI allows
const iriSyntaxTests = [
  ["http://example.com/caf%C3%A9", "http://example.com/café"], // Two octet UTF-8 encoding
  ["http://example.com/caf%c3%a9", "http://example.com/café"], // Lowercase UTF-8 encoding
  ["http://example.com/%E2%82%AC", "http://example.com/€"], // Three octet UTF-8 encoding
  ["http://example.com/%F0%9F%98%80", "http://example.com/😀"], // Four octet UTF-8 encoding
  ["http://example.com/%41%C3%A9%2F", "http://example.com/Aé%2F"], // Mixed encodings in one sequence
  ["http://example.com/b?caf%C3%A9", "http://example.com/b?café"], // UTF-8 encoding in query
  ["http://example.com/b#caf%C3%A9", "http://example.com/b#café"], // UTF-8 encoding in fragment
  ["http://example.com/%A9%C3%A9", "http://example.com/%A9é"], // Stray continuation octet
  ["http://caf%c3%a9/a", "http://café/a"], // UTF-8 encoding in host
  ["http://CAF%C3%89/a", "http://café/a"], // A decoded Unicode host is lowercased
  ["http://caf%e9/a", "http://caf%E9/a"] // Not UTF-8 in host
];

describe("normalizeUri", () => {
  test.each(syntaxTests)("normalizeUri(%s) => %s", (uri, expected) => {
    expect(normalizeUri(trusted(uri))).to.equal(expected);
  });

  test.each([
    ["http://example.com/caf%c3%a9", "http://example.com/caf%C3%A9"],
    ["http://example.com/%41%C3%A9%2F", "http://example.com/A%C3%A9%2F"],
    ["http://example.com/b?caf%C3%A9", "http://example.com/b?caf%C3%A9"],
    ["http://CAF%c3%a9/a", "http://caf%C3%A9/a"]
  ])("normalizeUri(%s) leaves Unicode encoded", (uri, expected) => {
    expect(normalizeUri(trusted(uri))).to.equal(expected);
  });
});

describe("normalizeIri", () => {
  test.each([...syntaxTests, ...iriSyntaxTests])("normalizeIri(%s) => %s", (iri, expected) => {
    expect(normalizeIri(trusted(iri))).to.equal(expected);
  });
});

describe("normalizeUri", () => {
  test.each(rootlessPathTests)("normalizeUri(%s) => %s", (uri, expected) => {
    expect(normalizeUri(trusted(uri))).to.equal(expected);
  });
});

describe("normalizeIri", () => {
  test.each(rootlessPathTests)("normalizeIri(%s) => %s", (iri, expected) => {
    expect(normalizeIri(trusted(iri))).to.equal(expected);
  });
});

// normalize* trusts what it's given, so these are cast, like a value a validator checked
/** @type (value: string) => Uri */
const trusted = (value) => /** @type Uri */ (value);
