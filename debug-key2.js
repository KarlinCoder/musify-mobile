const fakeChunk = 'var a="";function from(s){return s}var x=from("OTgwMTYyYzI4OGRlZTA4MDE2YWFmMTRjYzI5MWQ3MmY=").split("").reverse()';
console.log('fakeChunk:', fakeChunk.substring(0, 80));

// Try different patterns - the key.ts currently has
// /from\(\s*"([A-Za-z0-9+/=]+)"\s*\.split/
// but the actual chunk has: from("base64").split (note the closing parenthesis before .split)
const patterns = [
  /from\(\s*"([A-Za-z0-9+\/=]+)"\)\s*\./,
  /from\(\s*"([A-Za-z0-9+\/=]+)"\)\s*\s*\./,
  /from\(\s*"([A-Za-z0-9+\/=]+)"\)\s*\.split/,
];

for (const p of patterns) {
  console.log('pattern:', p, '->', p.exec(fakeChunk));
}

// Also check what's actually in the chunk after "from("
// The pattern should match: from("base64string").split
// So the closing paren is there