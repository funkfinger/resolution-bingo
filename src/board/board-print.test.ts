import { lightPalette } from '@/theme';

import { createBoard, setSquareFree, setSquareTitle, toggleSquare, type Board } from './board';
import { boardPrintHtml, escapeHtml, printTextSize, titleSize } from './board-print';

/** A board with goals in its first `count` squares. */
function titled(count: number): Board {
  let board = createBoard();
  for (let i = 0; i < count; i++) board = setSquareTitle(board, i, `Goal ${i + 1}`);
  return board;
}

function done(board: Board, ...indexes: number[]): Board {
  return indexes.reduce((next, index) => toggleSquare(next, index), board);
}

/** The printed squares, in board order. */
function squaresOf(html: string): string[] {
  const grid = html.slice(html.indexOf('<div class="grid">'), html.indexOf('</main>'));
  return grid.split('\n').filter((line) => line.startsWith('<div class="square'));
}

const count = (html: string, piece: string) => html.split(piece).length - 1;

describe('escapeHtml', () => {
  it('escapes everything that could end text or an attribute', () => {
    expect(escapeHtml(`<b a="1" b='2'>Tom & Jerry</b>`)).toBe(
      '&lt;b a=&quot;1&quot; b=&#39;2&#39;&gt;Tom &amp; Jerry&lt;/b&gt;',
    );
  });

  it('leaves ordinary text alone', () => {
    expect(escapeHtml('Try a pottery class')).toBe('Try a pottery class');
  });
});

describe('printTextSize', () => {
  it('gets smaller as the goal gets longer', () => {
    expect(printTextSize('See a play')).toBe(24);
    expect(printTextSize('Try a pottery class')).toBe(18);
    expect(printTextSize('Make a loaf of sourdough bread')).toBe(15);
    expect(printTextSize('Walk every street in the neighbourhood with a camera in hand')).toBe(13);
  });

  it('drops a size for a word too long to fit across the square', () => {
    expect(printTextSize('Skateboard')).toBe(18);
    expect(printTextSize('Go paragliding')).toBe(15);
  });

  it('ignores space around the goal', () => {
    expect(printTextSize('  See a play  ')).toBe(24);
  });
});

describe('boardPrintHtml', () => {
  it('is one HTML page with the banner, the title and 25 squares', () => {
    const html = boardPrintHtml(titled(3), 'My Goals 2027', { daubed: true });
    expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
    expect(html).toContain(
      '<div class="banner" role="img" aria-label="Bingo"><span>B</span><span>I</span><span>N</span><span>G</span><span>O</span></div>',
    );
    expect(html).toContain('<h1 class="title" style="font-size: 34pt">My Goals 2027</h1>');
    expect(html).toContain('<title>My Goals 2027</title>');
    expect(squaresOf(html)).toHaveLength(25);
  });

  it('prints the squares in board order, each goal in full', () => {
    const long = 'Walk every street in the neighbourhood with a camera in hand';
    const board = setSquareTitle(titled(2), 24, long);
    const squares = squaresOf(boardPrintHtml(board, 'T', { daubed: true }));
    expect(squares[0]).toBe(
      '<div class="square"><span class="goal" style="font-size:24pt">Goal 1</span></div>',
    );
    expect(squares[1]).toContain('>Goal 2<');
    expect(squares[24]).toContain(`style="font-size:13pt">${long}<`);
  });

  it('leaves an empty square blank', () => {
    const squares = squaresOf(boardPrintHtml(createBoard(), 'T', { daubed: true }));
    expect(new Set(squares)).toEqual(new Set(['<div class="square"></div>']));
  });

  it('marks a free square with FREE and the star', () => {
    const board = setSquareFree(createBoard(), 12, true);
    const squares = squaresOf(boardPrintHtml(board, 'T', { daubed: false }));
    expect(squares[12]).toContain('class="square free"');
    expect(squares[12]).toContain('<span class="free-label">FREE</span><svg class="star"');
    expect(count(squares.join(''), '<svg')).toBe(1);
  });

  it('escapes goals and the title', () => {
    const board = setSquareTitle(createBoard(), 0, 'Read <i>Emma</i> & "Persuasion"');
    const html = boardPrintHtml(board, `Jay's <script>alert(1)</script>`, { daubed: true });
    expect(squaresOf(html)[0]).toContain(
      '>Read &lt;i&gt;Emma&lt;/i&gt; &amp; &quot;Persuasion&quot;<',
    );
    expect(html).toContain(
      '<h1 class="title" style="font-size: 21pt">Jay&#39;s &lt;script&gt;alert(1)&lt;/script&gt;</h1>',
    );
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<i>');
  });

  describe('daubed', () => {
    it('puts a blot on a done goal, with the goal printed again inside it', () => {
      const squares = squaresOf(boardPrintHtml(done(titled(3), 1), 'T', { daubed: true }));
      expect(squares[1]).toBe(
        '<div class="square done">' +
          '<span class="goal" style="font-size:24pt">Goal 2</span>' +
          '<div class="blot" style="transform:rotate(5deg)">' +
          '<div class="blot-text" style="transform:rotate(-5deg)">' +
          '<span class="goal" style="font-size:24pt">Goal 2</span>' +
          '</div></div></div>',
      );
      expect(squares[0]).not.toContain('blot');
      expect(squares[2]).not.toContain('blot');
    });

    it('turns each blot as the phone does', () => {
      const squares = squaresOf(boardPrintHtml(done(titled(4), 0, 2, 3), 'T', { daubed: true }));
      expect(squares[0]).toContain('rotate(-8deg)');
      expect(squares[2]).toContain('rotate(12deg)');
      expect(squares[3]).toContain('rotate(-4deg)');
    });

    it('marks every square of a finished line, free ones too', () => {
      const board = done(setSquareFree(titled(5), 2, true), 0, 1, 3, 4);
      const squares = squaresOf(boardPrintHtml(board, 'T', { daubed: true }));
      expect(squares[0]).toContain('class="square done line"');
      expect(squares[2]).toContain('class="square free line"');
      expect(squares.filter((square) => square.includes(' line"'))).toHaveLength(5);
    });

    it('has no line when the row is not finished', () => {
      const html = boardPrintHtml(done(titled(5), 0, 1, 2, 3), 'T', { daubed: true });
      expect(squaresOf(html).join('')).not.toContain(' line"');
    });
  });

  describe('with photos', () => {
    const PHOTO = 'data:image/jpeg;base64,AAAA';

    it('prints a done goal as its photo, with the goal on a band under it and no blot', () => {
      const squares = squaresOf(
        boardPrintHtml(done(titled(3), 1), 'T', { daubed: true, photos: { 1: PHOTO } }),
      );
      expect(squares[1]).toBe(
        '<div class="square done pictured">' +
          `<img class="photo" src="${PHOTO}" alt="">` +
          '<span class="caption">Goal 2</span>' +
          '</div>',
      );
    });

    it('keeps the line on a pictured square of a finished line', () => {
      const board = done(titled(5), 0, 1, 2, 3, 4);
      const squares = squaresOf(boardPrintHtml(board, 'T', { daubed: true, photos: { 2: PHOTO } }));
      expect(squares[2]).toContain('class="square done pictured line"');
      expect(squares[1]).toContain('class="blot"');
    });

    it('prints no photo on a goal that is not done, a free square or an empty one', () => {
      const board = setSquareFree(done(titled(3), 0), 2, true);
      const html = boardPrintHtml(board, 'T', {
        daubed: true,
        photos: { 1: PHOTO, 2: PHOTO, 9: PHOTO },
      });
      expect(squaresOf(html).join('')).not.toContain('photo');
    });

    it('prints no photo on a clean card', () => {
      const board = done(titled(3), 1);
      expect(boardPrintHtml(board, 'T', { daubed: false, photos: { 1: PHOTO } })).toBe(
        boardPrintHtml(board, 'T', { daubed: false }),
      );
    });

    it("escapes the goal under a photo and the picture's address", () => {
      const board = done(setSquareTitle(createBoard(), 0, 'Tom & <Jerry>'), 0);
      const [square] = squaresOf(
        boardPrintHtml(board, 'T', { daubed: true, photos: { 0: 'x" onerror="alert(1)' } }),
      );
      expect(square).toContain('Tom &amp; &lt;Jerry&gt;');
      expect(square).toContain('src="x&quot; onerror=&quot;alert(1)"');
    });
  });

  describe('clean', () => {
    it('prints done goals like any other, with no blot and no line', () => {
      const board = done(titled(5), 0, 1, 2, 3, 4);
      const squares = squaresOf(boardPrintHtml(board, 'T', { daubed: false }));
      expect(squares[0]).toBe(
        '<div class="square"><span class="goal" style="font-size:24pt">Goal 1</span></div>',
      );
      expect(squares.join('')).not.toContain('blot');
      expect(squares.join('')).not.toContain('line');
      expect(squares.join('')).not.toContain('done');
    });

    it('prints exactly what a board with nothing done prints', () => {
      const board = setSquareFree(titled(6), 5, true);
      expect(boardPrintHtml(done(board, 0, 3), 'T', { daubed: false })).toBe(
        boardPrintHtml(board, 'T', { daubed: false }),
      );
    });
  });

  it('uses the light palette and keeps backgrounds when printed', () => {
    const html = boardPrintHtml(titled(1), 'T', { daubed: true });
    expect(html).toContain(`background: ${lightPalette.squareBorder}`);
    expect(html).toContain(`background: ${lightPalette.done}; color: ${lightPalette.doneText}`);
    expect(html).toContain(`background: ${lightPalette.bingo}; color: ${lightPalette.bingoText}`);
    expect(html).toContain('print-color-adjust: exact');
  });

  it('is 7 inches wide, which fits Letter and A4', () => {
    expect(boardPrintHtml(createBoard(), 'T', { daubed: true })).toContain('width: 504pt');
  });
  it('ends with a small line saying where it came from, in colour and black and white', () => {
    for (const colour of [true, false]) {
      const html = boardPrintHtml(createBoard(), 'T', { daubed: false, colour });
      expect(html).toContain('<p class="made">Generated with Funkfinger Bingo</p>');
      // Under the card, not in the grid.
      expect(html.indexOf('class="made"')).toBeGreaterThan(html.indexOf('<div class="grid">'));
    }
  });

  it('has the Funkfinger logo and a QR code to the app’s page at its foot', () => {
    for (const colour of [true, false]) {
      const html = boardPrintHtml(createBoard(), 'T', { daubed: false, colour });
      const foot = html.slice(html.indexOf('<footer class="foot">'), html.indexOf('</footer>'));
      expect(foot).toContain('<svg class="logo"');
      expect(foot).toContain('aria-label="Funkfinger"');
      expect(foot).toContain('<svg class="qr"');
      expect(foot).toContain('QR code: https://www.funkfinger.com/bingo/');
    }
  });
});

describe('the page on iOS', () => {
  // iOS's renderer lays the page out narrower by a CSS page margin and then enlarges it to the
  // paper, so with a margin the card ran onto a second page (2026-12-15).
  it('has no CSS page margin on iOS, and room above the card instead', () => {
    const html = boardPrintHtml(createBoard(), 'T', { daubed: false, ios: true });
    expect(html).toContain('@page { margin: 0; }');
    expect(html).toMatch(/\.card \{[^}]*padding-top: 22pt;/);
  });

  it('keeps a half-inch page margin in a browser', () => {
    const html = boardPrintHtml(createBoard(), 'T', { daubed: false });
    expect(html).toContain('@page { margin: 0.5in; }');
    expect(html).toMatch(/\.card \{[^}]*padding-top: 4pt;/);
  });
});

describe('titleSize', () => {
  it('is 34pt for a title up to 20 characters', () => {
    expect(titleSize('My Goals 2027')).toBe(34);
    expect(titleSize('x'.repeat(20))).toBe(34);
  });

  it('shrinks a longer title, never below 20pt', () => {
    expect(titleSize('x'.repeat(21))).toBe(32);
    expect(titleSize('x'.repeat(30))).toBe(22);
    expect(titleSize('x'.repeat(35))).toBe(20);
    expect(titleSize('x'.repeat(60))).toBe(20);
  });

  it('is set on the printed title', () => {
    const html = boardPrintHtml(createBoard(), 'x'.repeat(30), { daubed: false });
    expect(html).toContain('<h1 class="title" style="font-size: 22pt">');
  });
});

describe('boardPrintHtml in black and white', () => {
  const card = done(titled(5), 0, 1, 2, 3, 4);
  const black = boardPrintHtml(card, 'T', { daubed: true, colour: false, photos: { 2: 'data:x' } });

  it('is colour unless asked', () => {
    expect(boardPrintHtml(card, 'T', { daubed: true })).toBe(
      boardPrintHtml(card, 'T', { daubed: true, colour: true }),
    );
  });

  it('has no colour from the palette: ink on white', () => {
    for (const colour of [
      lightPalette.squareBorder,
      lightPalette.done,
      lightPalette.bingo,
      lightPalette.background,
    ]) {
      expect(black).not.toContain(colour);
    }
    expect(black).toContain(`background: ${lightPalette.text}`);
  });

  it('keeps the striped banner, in black', () => {
    expect(black).toMatch(/\.banner \{[^}]*repeating-linear-gradient\(to bottom, #2A1A14 0/);
  });

  it('prints the same squares as colour: daubs, the finished line and the photo', () => {
    expect(squaresOf(black)).toEqual(
      squaresOf(boardPrintHtml(card, 'T', { daubed: true, photos: { 2: 'data:x' } })),
    );
    expect(count(black, 'class="blot"')).toBe(4);
    expect(black).toContain('class="photo"');
  });

  it('outlines the daubs, hatches them and the line, and greys the photos', () => {
    expect(black).toContain('.blot { border: 2pt solid #2A1A14; }');
    expect(black).toMatch(/\.blot \{[^}]*repeating-linear-gradient\(45deg/);
    expect(black).toMatch(/\.line \{[^}]*repeating-linear-gradient\(-45deg/);
    expect(black).toContain('.photo { filter: grayscale(1); }');
  });
});
