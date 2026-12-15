const key = 'f27d192cc41faa61080eed882c261089';

// Step 1: reverse the key
let reversed = '';
for (let i = key.length - 1; i >= 0; i--) {
  reversed += key[i];
}
console.log('reversed:', reversed);

// Step 2: base64 encode the UTF-8 bytes of reversed (like signing.ts base64Encode does)
const enc = new TextEncoder();
const bytes = enc.encode(reversed);

const BASE64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

let output = '';
for (let index = 0; index < bytes.length; index += 3) {
  const byte0 = bytes[index] ?? 0;
  const byte1 = bytes[index + 1];
  const byte2 = bytes[index + 2];
  output += BASE64_ALPHABET.charAt(byte0 >> 2);
  output += BASE64_ALPHABET.charAt(((byte0 & 0x03) << 4) | ((byte1 ?? 0) >> 4));
  output += (byte1 === undefined ? '=' : BASE64_ALPHABET.charAt(((byte1 & 0x0f) << 2) | ((byte2 ?? 0) >> 6)));
  output += (byte2 === undefined ? '=' : BASE64_ALPHABET.charAt(byte2 & 0x3f));
}
console.log('captured base64:', output);

// Step 3: the fake chunk that test.ts creates
const fakeChunk = `var a="";function from(s){return s}var x=from("${output}").split("").reverse()`;
console.log('fakeChunk:', fakeChunk.substring(0, 60) + '...');

// Step 4: extract what the regex captures
const KEY_SOURCE_PATTERN = /from\(\s*"([A-Za-z0-9+\/=]+)\)\s*\.\split/;
const match = KEY_SOURCE_PATTERN.exec(fakeChunk);
console.log('regex captured:', match ? match[1] : null);

// Step 5: Now the extractKeyFromChunk logic
function bytesToAscii(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += String.fromCharCode(bytes[i] ?? 0);
  }
  return out;
}

function reverseString(value) {
  let out = '';
  for (let i = value.length - 1; i >= 0; i--) {
    out += value.charAt(i);
  }
  return out;
}

// Current base64Decode from signing.ts (with my fix to strip all =)
function base64Decode(input) {
  const clean = input.replace(/=+/g, '');
  const values = [];
  for (let i = 0; i < clean.length; i++) {
    const value = BASE64_ALPHABET.indexOf(clean.charAt(i));
    if (value === -1) throw new Error('invalid at ' + i);
    values.push(value);
  }
  const bytes = [];
  for (let i = 0; i < values.length; i += 4) {
    const part0 = values[i] ?? 0;
    const part1 = values[i + 1];
    const part2 = values[i + 2];
    const part3 = values[i + 3];
    bytes.push(((part0 & 0x3f) << 2) | ((part1 ?? 0) >> 4));
    if (part2 !== undefined) {
      bytes.push((((part1 ?? 0) & 0x0f) << 4) | ((part2 & 0x3f) >> 2));
    }
    if (part3 !== undefined) {
      bytes.push(((part2 & 0x03) << 6) | (part3 & 0x3f));
    }
  }
  return new Uint8Array(bytes);
}

try {
  const captured = match ? match[1] : null;
  console.log('captured:', captured);
  
  const reversedCaptured = reverseString(captured);
  console.log('reversed captured:', reversedCaptured);
  
  const decoded = base64Decode(reversedCaptured);
  console.log('decoded bytes length:', decoded.length);
  console.log('decoded hex:', [...decoded].map(b => b.toString(16).padStart(2,'0')).join(''));
  
  const ascii = bytesToAscii(decoded);
  console.log('ascii:', ascii);
  console.log('expected reversed:', reversed);
  console.log('matches:', ascii === reversed);
} catch(e) {
  console.error('Error in extractKeyFromChunk:', e.message);
}