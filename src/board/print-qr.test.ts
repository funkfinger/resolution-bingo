import { QR_ADDRESS, QR_ROWS, qrSvg } from './print-qr';

describe('the QR code on the printed card', () => {
  it('opens the app’s page, which lasts for good', () => {
    expect(QR_ADDRESS).toBe('https://www.funkfinger.com/bingo/');
  });

  it('is a square of 29 by 29 modules, ones and noughts only', () => {
    expect(QR_ROWS).toHaveLength(29);
    for (const row of QR_ROWS) expect(row).toMatch(/^[01]{29}$/);
  });

  it('has the three corner squares a scanner looks for', () => {
    const finder = ['1111111', '1000001', '1011101', '1011101', '1011101', '1000001', '1111111'];
    finder.forEach((line, y) => {
      expect(QR_ROWS[y].slice(0, 7)).toBe(line);
      expect(QR_ROWS[y].slice(22)).toBe(line);
      expect(QR_ROWS[22 + y].slice(0, 7)).toBe(line);
    });
  });

  it('draws one square per dark module, with a quiet white border', () => {
    const svg = qrSvg('#2A1A14');
    const dark = QR_ROWS.join('')
      .split('')
      .filter((m) => m === '1').length;
    const drawn = (svg.match(/h(\d+)v1/g) ?? []).reduce(
      (sum, run) => sum + Number(run.slice(1, -2)),
      0,
    );
    expect(drawn).toBe(dark);
    expect(svg).toContain('viewBox="0 0 37 37"');
    expect(svg).toContain('<rect width="37" height="37" fill="#fff"/>');
    expect(svg).toContain('fill="#2A1A14"');
  });
});
