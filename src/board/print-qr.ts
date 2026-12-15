/**
 * The QR code at the foot of the printed card: it opens the app's page, `https://www.funkfinger.com/bingo/`, which leads to
 * the App Store (`docs/features/print-board.md`). Made once, with the `toqr` encoder that comes with
 * Expo's command-line tools, so the app carries a drawing and no encoder. Error correction M.
 * To change the address, make it again: `toQR(address, 0)` gives these rows, one 1 per dark module.
 */
export const QR_ADDRESS = 'https://www.funkfinger.com/bingo/';

export const QR_ROWS: readonly string[] = [
  '11111110001110100111101111111',
  '10000010100001000011001000001',
  '10111010001000010011101011101',
  '10111010011011001011101011101',
  '10111010101101001011001011101',
  '10000010011110111001101000001',
  '11111110101010101010101111111',
  '00000000000010010111100000000',
  '10101010001010001100100010010',
  '10100100011101011000111001001',
  '11001110010110111100011000111',
  '10110000100011101110111010010',
  '01110111110000111100111001011',
  '10000100101110110000101101001',
  '10101011010001000000111101011',
  '10111101110110001110100001010',
  '10110111000010011111111101011',
  '01001100111101000000111001101',
  '10110111010010100100010100011',
  '01110001010111101111011001010',
  '10010111111000111101111110000',
  '00000000101010101101100010111',
  '11111110011011000111101011011',
  '10000010011000001100100011000',
  '10111010111100001100111110001',
  '10111010001010001001100010111',
  '10111010110111001011100111001',
  '10000010001110001111111010010',
  '11111110111100011101110111011',
];

/** The code as an SVG, one square per dark module, in `color`, with the quiet zone around it. */
export function qrSvg(color: string): string {
  const size = QR_ROWS.length;
  const quiet = 4;
  let path = '';
  QR_ROWS.forEach((row, y) => {
    for (const run of row.matchAll(/1+/g)) {
      path += `M${(run.index ?? 0) + quiet} ${y + quiet}h${run[0].length}v1h-${run[0].length}z`;
    }
  });
  const box = size + quiet * 2;
  return (
    `<svg class="qr" viewBox="0 0 ${box} ${box}" shape-rendering="crispEdges" role="img" aria-label="QR code: ${QR_ADDRESS}">` +
    `<rect width="${box}" height="${box}" fill="#fff"/><path d="${path}" fill="${color}"/></svg>`
  );
}
