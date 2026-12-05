import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { collectionTotals, latestSnapshot, parseFields, shapeItem } from '../collection.js';

const snapshot = (date, median, extra = {}) => ({
  date: new Date(date),
  listingCount: 10,
  minPrice: median / 2,
  medianPrice: median,
  avgPrice: median,
  maxPrice: median * 2,
  ...extra,
});

const figure = (snapshots = []) => ({
  _id: 'f1',
  name: 'Rey Mysterio',
  brand: 'Mattel',
  series: 'Elite 100',
  searchKeywords: 'Mattel Rey Mysterio Elite',
  condition: 'ALL',
  snapshots,
});

const item = (fields = {}, snapshots = [snapshot('2026-12-01', 20)]) => ({
  _id: 'i1',
  quantity: 1,
  createdAt: new Date('2026-11-01'),
  trackedFigure: figure(snapshots),
  ...fields,
});

describe('latestSnapshot', () => {
  test('returns null for a figure with no snapshots', () => {
    assert.equal(latestSnapshot(figure([])), null);
    assert.equal(latestSnapshot(null), null);
  });

  test('picks the newest snapshot regardless of array order', () => {
    const newest = snapshot('2026-12-03', 30);
    const result = latestSnapshot(figure([snapshot('2026-12-01', 10), newest, snapshot('2026-12-02', 20)]));
    assert.equal(result, newest);
  });
});

describe('shapeItem', () => {
  test('value is the latest snapshot times quantity', () => {
    const shaped = shapeItem(item({ quantity: 3 }, [snapshot('2026-12-01', 10), snapshot('2026-12-02', 20)]));
    assert.deepEqual(shaped.value, { min: 30, median: 60, avg: 60, max: 120 });
    assert.equal(shaped.latest.medianPrice, 20);
  });

  test('value is rounded to cents', () => {
    const shaped = shapeItem(item({ quantity: 3 }, [snapshot('2026-12-01', 10.33, { avgPrice: 10.335 })]));
    assert.equal(shaped.value.median, 30.99);
    assert.equal(shaped.value.avg, 31.01); // 31.005 rounds up
  });

  test('no snapshot means no latest price and no value, not $0', () => {
    const shaped = shapeItem(item({}, []));
    assert.equal(shaped.latest, null);
    assert.equal(shaped.value, null);
  });

  test('missing optional fields come back as null or empty', () => {
    const shaped = shapeItem(item());
    assert.equal(shaped.purchasePrice, null);
    assert.equal(shaped.acquiredAt, null);
    assert.equal(shaped.grade, null);
    assert.equal(shaped.packaging, null);
    assert.equal(shaped.notes, '');
  });

  test('a price paid of 0 is kept, not treated as missing', () => {
    assert.equal(shapeItem(item({ purchasePrice: 0 })).purchasePrice, 0);
  });
});

describe('collectionTotals', () => {
  const totalsOf = (...items) => collectionTotals(items.map(shapeItem));

  test('empty collection: counts are zero and money totals are null', () => {
    const totals = collectionTotals([]);
    assert.equal(totals.entryCount, 0);
    assert.equal(totals.figureCount, 0);
    assert.equal(totals.median, null);
    assert.equal(totals.paid, null);
    assert.equal(totals.gain, null);
    assert.equal(totals.asOf, null);
  });

  test('sums value across items and counts figures by quantity', () => {
    const totals = totalsOf(
      item({ _id: 'a', quantity: 2 }, [snapshot('2026-12-01', 20)]),
      item({ _id: 'b', quantity: 1 }, [snapshot('2026-12-01', 15)]),
    );
    assert.equal(totals.entryCount, 2);
    assert.equal(totals.figureCount, 3);
    assert.equal(totals.median, 55);
    assert.equal(totals.min, 27.5);
    assert.equal(totals.max, 110);
  });

  test('unpriced items are counted separately and left out of value', () => {
    const totals = totalsOf(item({ _id: 'a' }, [snapshot('2026-12-01', 20)]), item({ _id: 'b', quantity: 4 }, []));
    assert.equal(totals.pricedCount, 1);
    assert.equal(totals.unpricedCount, 1);
    assert.equal(totals.figureCount, 5);
    assert.equal(totals.median, 20);
  });

  test('all items unpriced: value totals are null, not 0', () => {
    const totals = totalsOf(item({}, []));
    assert.equal(totals.median, null);
    assert.equal(totals.min, null);
  });

  test('price paid is per figure and multiplied by quantity', () => {
    const totals = totalsOf(item({ quantity: 2, purchasePrice: 12.5 }));
    assert.equal(totals.paid, 25);
    assert.equal(totals.paidCount, 1);
  });

  test('gain is median value minus price paid, only for items with both', () => {
    const totals = totalsOf(
      item({ _id: 'a', quantity: 2, purchasePrice: 15 }, [snapshot('2026-12-01', 20)]), // 40 - 30 = +10
      item({ _id: 'b', purchasePrice: 50 }, [snapshot('2026-12-01', 35)]), // 35 - 50 = -15
      item({ _id: 'c', purchasePrice: 99 }, []), // paid, but no price yet
      item({ _id: 'd' }, [snapshot('2026-12-01', 100)]), // priced, but nothing paid
    );
    assert.equal(totals.gain, -5);
    assert.equal(totals.gainCount, 2);
    assert.equal(totals.paid, 179);
    assert.equal(totals.paidCount, 3);
    assert.equal(totals.unpaidCount, 1);
  });

  test('a price paid of 0 counts toward paid and gain', () => {
    const totals = totalsOf(item({ purchasePrice: 0 }, [snapshot('2026-12-01', 20)]));
    assert.equal(totals.paid, 0);
    assert.equal(totals.gain, 20);
  });

  test('asOf is the oldest latest-snapshot date, so the total is never newer than its stalest price', () => {
    const totals = totalsOf(
      item({ _id: 'a' }, [snapshot('2026-12-03', 20)]),
      item({ _id: 'b' }, [snapshot('2026-11-28', 20), snapshot('2026-12-01', 20)]),
    );
    assert.deepEqual(new Date(totals.asOf), new Date('2026-12-01'));
  });

  test('totals are rounded to cents despite floating-point sums', () => {
    const totals = totalsOf(
      item({ _id: 'a' }, [snapshot('2026-12-01', 0.1)]),
      item({ _id: 'b' }, [snapshot('2026-12-01', 0.2)]),
    );
    assert.equal(totals.median, 0.3);
  });
});

describe('parseFields', () => {
  test('only fields that were sent come back', () => {
    assert.deepEqual(parseFields({}), {});
    assert.deepEqual(Object.keys(parseFields({ quantity: 2 })), ['quantity']);
  });

  test('quantity must be a whole number from 1 to 9999', () => {
    assert.equal(parseFields({ quantity: '3' }).quantity, 3);
    for (const bad of [0, -1, 1.5, 10000, 'two']) {
      assert.throws(() => parseFields({ quantity: bad }), /Quantity/, `quantity ${bad}`);
    }
  });

  test('price paid is rounded to cents and may be 0', () => {
    assert.equal(parseFields({ purchasePrice: '19.999' }).purchasePrice, 20);
    assert.equal(parseFields({ purchasePrice: 0 }).purchasePrice, 0);
    assert.throws(() => parseFields({ purchasePrice: -1 }), /Price paid/);
    assert.throws(() => parseFields({ purchasePrice: 'abc' }), /Price paid/);
  });

  test('null or empty string clears a field', () => {
    for (const blank of [null, '']) {
      const fields = parseFields({ purchasePrice: blank, acquiredAt: blank, grade: blank, packaging: blank, notes: blank });
      for (const key of ['purchasePrice', 'acquiredAt', 'grade', 'packaging', 'notes']) {
        assert.ok(key in fields, `${key} present`);
        assert.equal(fields[key], undefined, `${key} cleared`);
      }
    }
  });

  test('grade must be a whole number from 1 to 10', () => {
    assert.equal(parseFields({ grade: '7' }).grade, 7);
    for (const bad of [0, 11, 5.5]) assert.throws(() => parseFields({ grade: bad }), /Grade/);
  });

  test('packaging must be a known value', () => {
    assert.equal(parseFields({ packaging: 'sealed' }).packaging, 'sealed');
    assert.throws(() => parseFields({ packaging: 'mint' }), /packaging/);
  });

  test('acquiredAt must be a valid date', () => {
    assert.deepEqual(parseFields({ acquiredAt: '2026-11-01' }).acquiredAt, new Date('2026-11-01'));
    assert.throws(() => parseFields({ acquiredAt: 'yesterday-ish' }), /Date acquired/);
  });

  test('notes are trimmed and capped at 500 characters', () => {
    assert.equal(parseFields({ notes: '  boxed  ' }).notes, 'boxed');
    assert.equal(parseFields({ notes: '   ' }).notes, undefined);
    assert.throws(() => parseFields({ notes: 'x'.repeat(501) }), /Notes/);
  });
});
