import re

with open("packages/musify-musixmatch/src/signing.ts", "r") as f:
    content = f.read()

# The old base64Decode function to replace
old_func_start = "/** Standard base64 decoding (padding tolerated) of a string. */"
old_func_pattern = re.compile(
    r"/\*\* Standard base64 decoding \(padding tolerated\) of a string \*\/"
    r"\n export function base64Decode\(input: string\): Uint8Array \{"
    r"\n  // Remove only trailing `=` padding characters — these are not part of the"
    r"\n  // encoded data and may appear elsewhere after string manipulation \(e\.g\) reversal\).\.\n"
    r"\n  const clean = input\.replace\(/=\+\\$\/g, .\.\.\.\);"
    r"\n  const values: number\[\] = \[\];"
    r"\n\n  for \(let index = 0; index < clean\.length; index \+= 1\) \{
    r"\n    const value = BASE64_ALPHABET\.indexOf\(clean\.charAt\(index\)\);"
    r"\n    if \(value === -1\) \{
    r"\n      throw new Error\(`base64Decode: carácter inválido en posición \${index}`\);"
    r"\n    \}"
    r"\n    values\.push\(value\);"
    r"\n  \}"
    r"\n\n  const bytes: number\[\] = \[\];"
    r"\n  for \(let index = 0; index < values\.length; index \+= 4\) \{
    r"\n    const part0 = values\[index\] ?? 0;"
    r"\n    const part1 = values\[index + 1\];"
    r"\n    const part2 = values\[index + 2\];"
    r"\n    const part3 = values\[index + 3\];"
    r"\n\n    bytes\.push\(\((\&part0 & 0x3f) << 2\) | \(\(part1 ?? 0\) >> 4\)\);"
    r"\n    if \(part1 !== undefined\) \{
    r"\n      bytes\.push\(\\(\\(\&part1 & 0x0f\) << 4\) | \(\(part2 ?? 0\) >> 2\)\) & 0xff\);"
    r"\n    \}"
    r"\n    if \(part2 !== undefined \&\& part3 !== undefined\) \{
    r"\n      bytes\.push\(\\(\&part2 & 0x03\) << 6\) | \(part3 & 0x3f\)\);"
    r"\n    \}"
    r"\n  \}"
    r"\n\n  return new Uint8Array\(bytes\);"
)

# New base64Decode function
new_func = """/** Standard base64 decoding (padding tolerated) of a string. */
export function base64Decode(input: string): Uint8Array {
  // Remove only trailing `=` padding characters — these are not part of the
  // encoded data and may appear elsewhere after string manipulation (e.g. reversal).
  const clean = input.replace(/=+$/, "");
  const values: number[] = [];

  for (let index = 0; index < clean.length; index += 1) {
    const value = BASE64_ALPHABET.indexOf(clean.charAt(index));
    if (value === -1) {
      throw new Error(`base64Decode: carácter inválido en posición ${index}`);
    }
    values.push(value);
  }

  const bytes: number[] = [];
  const numChars = clean.length;

  // Process full groups of 4 base64 chars → 3 bytes each
  for (let index = 0; index + 3 <= numChars; index += 4) {
    const part0 = values[index] ?? 0;
    const part1 = values[index + 1];
    const part2 = values[index + 2];
    const part3 = values[index + 3];

    bytes.push(((part0 & 0x3f) << 2) | ((part1 ?? 0) >> 4));
    bytes.push((((part1 & 0x0f) << 4) | ((part2 ?? 0) >> 2)) & 0xff);
    bytes.push(((part2 & 0x03) << 6) | (part3 & 0x3f));
  }

  // Handle remaining 1-2 chars after full groups
  const fullGroups = Math.floor(numChars / 4);
  const remainder = numChars - fullGroups * 4;

  if (remainder === 1) {
    // 1 remaining char → 1 byte (invalid base64 but handle gracefully)
    const part0 = values[numChars - 1] ?? 0;
    bytes.push(((part0 & 0x3f) << 2) | 0);
  } else if (remainder === 2) {
    // 2 remaining chars → 1 byte
    const part0 = values[numChars - 2] ?? 0;
    const part1 = values[numChars - 1] ?? 0;
    bytes.push(((part0 & 0x3f) << 2) | ((part1 & 0x30) >> 4));
  } else if (remainder === 3) {
    // 3 remaining chars → 2 bytes
    const part0 = values[numChars - 3] ?? 0;
    const part1 = values[numChars - 2] ?? 0;
    const part2 = values[numChars - 1] ?? 0;
    bytes.push(((part0 & 0x3f) << 2) | ((part1 & 0x30) >> 4));
    bytes.push(((part1 & 0x0f) << 4) | ((part2 & 0x3c) >> 2));
  }

  return new Uint8Array(bytes);
}"""

# Replace
new_content = content.replace(
    """/** Standard base64 decoding (padding tolerated) of a string. */
export function base64Decode(input: string): Uint8Array {
  // Remove only trailing `=` padding characters — these are not part of the
  // encoded data and may appear elsewhere after string manipulation (e.g. reversal).
  const clean = input.replace(/=+$/g, "");
  const values: number[] = [];

  for (let index = 0; index < clean.length; index += 1) {
    const value = BASE64_ALPHABET.indexOf(clean.charAt(index));
    if (value === -1) {
      throw new Error(`base64Decode: carácter inválido en posición ${index}`);
    }
    values.push(value);
  }

  const bytes: number[] = [];
  for (let index = 0; index < values.length; index += 4) {
    const part0 = values[index] ?? 0;
    const part1 = values[index + 1];
    const part2 = values[index + 2];
    const part3 = values[index + 3];

    bytes.push(((part0 & 0x3f) << 2) | ((part1 ?? 0) >> 4));
    if (part1 !== undefined) {
      bytes.push((((part1 & 0x0f) << 4) | ((part2 ?? 0) >> 2)) & 0xff);
    }
    if (part2 !== undefined && part3 !== undefined) {
      bytes.push(((part2 & 0x03) << 6) | (part3 & 0x3f));
    }
  }

  return new Uint8Array(bytes);""",
    new_func
)

if new_content == content:
    print("No replacement made - pattern not found")
else:
    with open("packages/musify-musixmatch/src/signing.ts", "w") as f:
        f.write(new_content)
    print("Replacement successful")