const fs = require('fs');
let content = fs.readFileSync('packages/musify-musixmatch/src/signing.ts', 'utf-8');

// Fix the corrupted file
// Remove the extra } on line 245 and fix the &amp; issue
content = content.replace('bytes.push((((part1 & 0x0f) << 4) | ((part2 ?? 0) >> 2)) &amp; 0xff);', 'bytes.push((((part1 & 0x0f) << 4) | ((part2 ?? 0) >> 2)) & 0xff);');
content = content.replace('// part3 is guaranteed by loop condition: index + 3 <= numChars\n    const part3 = values[index + 3];\n    bytes.push(((part2 & 0x03) << 6) | (part3 & 0x3f));', 'bytes.push(((part2 & 0x03) << 6) | (values[index + 3] & 0x3f));');

// Also fix the extra closing brace - remove line 245 which has just "}"
// Find and remove the extra }
lines = content.split('\n');
newLines = [];
for (let i = 0; i < lines.length; i++) {
  if (i === 244 && lines[i].trim() === '}') {
    // Skip this extra closing brace
    continue;
  }
  newLines.push(lines[i]);
}
content = newLines.join('\n');

// Also fix the &amp; that may have been introduced
content = content.replace(/&amp;/g, '&');

fs.writeFileSync('packages/musify-musixmatch/src/signing.ts', content);
console.log("Fixed");
