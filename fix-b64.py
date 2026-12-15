with open("packages/musify-musixmatch/src/signing.ts", "r") as f:
    content = f.read()

old_func = """/** Standard base64 decoding (padding tolerated) of a string. */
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
  const numChars = clean.length;

  // Process full groups of 4 base64 chars → 3 bytes each
  for (let index = 0; index + 3 <= numChars; index += 4) {
    const part0 = values[index] ?? 0;
    const part1 = values[index + 1];
    const part2 = values[index + 2];
    const part3 = values[index + 3];

    bytes.push(((part0 & 0x3f) << 2) | ((part1 ?? 0) >> 4));
    bytes.push((((part1 & 0x0f) << 4) | ((part2 ?? 0) >> 2)) & 0xff);
    bytes.push(((part2 & 0x03) << 6) | (values[index + 3] & 0x3f));
  }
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

  return new Uint8Array(bytes);"""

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

  return new Uint8Array(bytes);"""

if old_func in content:
    new_content = content.replace(old_func, new_func)
    with open("packages/musify-musixmatch/src/signing.ts", "w") as f:
        f.write(new_content)
    print("Replacement successful")
else:
    # Debug: print what's around the function
    idx = content.indexOf("/** Standard base64 decoding")
    if idx >= 0:
        print("Found at index", idx)
        print(content[idx:idx+500])
    else:
        print("Pattern not found")