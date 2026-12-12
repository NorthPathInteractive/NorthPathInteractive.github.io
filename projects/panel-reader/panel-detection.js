const minimumPanel = 22;
const maxPanels = 36;

export function detectPanels(art) {
  const scan = document.createElement('canvas');
  const scale = Math.min(1, 1100 / Math.max(art.naturalWidth, art.naturalHeight));
  const width = scan.width = Math.max(1, Math.round(art.naturalWidth * scale));
  const height = scan.height = Math.max(1, Math.round(art.naturalHeight * scale));
  const ctx = scan.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(art, 0, 0, width, height);

  const pixels = ctx.getImageData(0, 0, width, height).data;
  const paper = new Uint8Array(width * height);
  const dark = new Uint8Array(width * height);
  const detail = new Uint8Array(width * height);
  const chrome = new Uint8Array(height);
  const neutralRows = new Uint32Array(height);
  const colourRows = new Uint32Array(height);
  for (let at = 0; at < paper.length; at++) {
    const i = at * 4;
    const low = Math.min(pixels[i], pixels[i + 1], pixels[i + 2]);
    const high = Math.max(pixels[i], pixels[i + 1], pixels[i + 2]);
    const tint = high - low;
    const row = Math.floor(at / width);
    paper[at] = low >= 233 && tint < 22;
    dark[at] = high <= 105 && tint < 50;
    detail[at] = high <= 165 || tint >= 35;
    if (high <= 70 && tint < 26) neutralRows[row]++;
    if (tint >= 38) colourRows[row]++;
  }
  for (let y = 0; y < height; y++) chrome[y] = neutralRows[y] >= width * .7 && colourRows[y] <= width * .025;

  function artworkEdge(bottom) {
    const row = distance => bottom ? height - 1 - distance : distance;
    const limit = Math.floor(height * .24);
    const run = Math.max(3, Math.round(height * .009));
    if (!chrome[row(0)] || height / width < 1.7) return 0;
    for (let distance = run; distance + run <= limit; distance++) {
      if (chrome[row(distance)] || !chrome[row(distance - 1)]) continue;
      const after = Array.from({ length: run }, (_, offset) => row(distance + offset));
      if (after.every(y => !chrome[y]) &&
          (distance >= height * .045 || after.some(y => colourRows[y] > width * .18))) {
        return distance >= height * .045 ? distance : 0;
      }
    }
    return 0;
  }

  function line(box, vertical, offset, plane) {
    const len = vertical ? box.h : box.w;
    const step = vertical ? width : 1;
    const start = vertical ? box.y * width + box.x + offset : (box.y + offset) * width + box.x;
    let count = 0;
    for (let i = 0; i < len; i++) count += plane[start + i * step];
    return count / len;
  }

  function trim(box) {
    let { x, y, w, h } = box;
    while (h > 2 && line({ x, y, w, h }, false, 0, paper) >= .99) { y++; h--; }
    while (h > 2 && line({ x, y, w, h }, false, h - 1, paper) >= .99) h--;
    while (w > 2 && line({ x, y, w, h }, true, 0, paper) >= .99) { x++; w--; }
    while (w > 2 && line({ x, y, w, h }, true, w - 1, paper) >= .99) w--;
    return { x, y, w, h };
  }

  function cuts(box, vertical) {
    const len = vertical ? box.w : box.h;
    const across = vertical ? box.h : box.w;
    const min = Math.max(minimumPanel, Math.round(len * .075));
    if (len < min * 2 || across < minimumPanel) return [];
    const whites = Array.from({ length: len }, (_, offset) => line(box, vertical, offset, paper));
    const inks = Array.from({ length: len }, (_, offset) => line(box, vertical, offset, dark));
    const candidates = [];
    const allowance = Math.max(3, Math.round(len * .012));

    for (let start = 0; start < len;) {
      if (whites[start] < .89) { start++; continue; }
      let end = start + 1;
      while (end < len && whites[end] >= .89) end++;
      if (start >= min && len - end >= min) {
        const best = Math.max(...whites.slice(start, end));
        const borderBefore = Math.max(...inks.slice(Math.max(0, start - allowance), start));
        const borderAfter = Math.max(...inks.slice(end, end + allowance));
        if ((best >= .975 && (end - start >= 2 || Math.min(borderBefore, borderAfter) >= .65)) ||
            (end - start >= 2 && Math.max(borderBefore, borderAfter) >= .72 && Math.min(borderBefore, borderAfter) >= .4)) {
          candidates.push({ start, end, score: 2 + best });
        }
      }
      start = end;
    }

    // Old comics sometimes share a straight ink rule instead of a white gutter.
    for (let offset = min; offset < len - min; offset++) {
      const strength = inks[offset];
      if (strength < (vertical ? .78 : .67) || (!vertical && across < width * .55)) continue;
      if (!vertical) {
        const reach = Math.max(7, Math.round(width * .035));
        const sides = [whites.slice(Math.max(0, offset - reach), offset - 2),
          whites.slice(offset + 3, offset + reach + 1)];
        if (sides.some(lines => lines.filter(fraction => fraction <= .72).length < reach * .65)) continue;
      }
      const before = Math.min(...inks.slice(Math.max(0, offset - allowance), offset));
      const after = Math.min(...inks.slice(offset + 1, offset + 1 + allowance));
      if (strength - Math.max(before, after) < .22) continue;
      candidates.push({ start: offset, end: offset + 1, score: strength });
    }

    const chosen = [];
    candidates.sort((a, b) => b.score - a.score);
    for (const cut of candidates) {
      if (chosen.every(other => cut.end + min <= other.start || other.end + min <= cut.start)) chosen.push(cut);
    }
    return chosen.sort((a, b) => a.start - b.start);
  }

  function split(box, depth = 0) {
    box = trim(box);
    if (depth < 6) {
      for (const vertical of [false, true]) {
        const separators = cuts(box, vertical);
        if (!separators.length) continue;
        const output = [];
        let cursor = 0;
        const length = vertical ? box.w : box.h;
        for (const cut of [...separators, { start: length, end: length }]) {
          const region = vertical ?
            { ...box, x: box.x + cursor, w: cut.start - cursor } :
            { ...box, y: box.y + cursor, h: cut.start - cursor };
          output.push(...split(region, depth + 1));
          cursor = cut.end;
        }
        return output;
      }
    }
    return [box];
  }

  function hasArtwork(box) {
    if (box.w < 5 || box.h < 5 || box.w / box.h > 15) return false;
    // Copyright text and blank margins have much less image detail than a drawn panel.
    let occupied = 0;
    for (let y = 0; y < box.h; y++) occupied += line(box, false, y, detail);
    return occupied / box.h >= (box.w / box.h >= 8 ? .23 : .095);
  }

  // The status bar places bright icons on both sides of a mostly dark centre.
  const statusBar = chrome.slice(0, Math.floor(height * .07)).some((neutral, y) => {
    if (!neutral) return false;
    let left = 0;
    let middle = 0;
    let right = 0;
    for (let x = 0; x < width; x++) {
      if (!paper[y * width + x]) continue;
      if (x < width * .35) left++;
      else if (x > width * .65) right++;
      else middle++;
    }
    return left >= width * .009 && right >= width * .009 && middle < width * .02;
  });
  const top = statusBar ? artworkEdge(false) : 0;
  const bottom = top ? artworkEdge(true) : 0;
  const active = { x: 0, y: top, w: width, h: height - top - bottom };
  const panels = split(active).filter(hasArtwork);
  return (panels.length && panels.length <= maxPanels ? panels : [active]).map(box => {
    const x = Math.max(0, box.x - 1);
    const y = Math.max(top, box.y - 1);
    const right = Math.min(width, box.x + box.w + 1);
    const end = Math.min(height - bottom, box.y + box.h + 1);
    return { x: x / width, y: y / height, w: (right - x) / width, h: (end - y) / height };
  });
}
