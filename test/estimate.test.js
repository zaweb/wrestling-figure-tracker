import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { bucketOf, computeEstimate, gradePercentile, percentile } from '../client/src/estimate.js';

let nextId = 0;
const listing = (price, packaging = 'loose', match = 'same_figure') => ({
  id: `l${nextId++}`,
  price,
  packaging,
  match,
  currency: 'USD',
});

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} ≈ ${expected}`);

describe('percentile', () => {
  test('empty list gives null', () => {
    assert.equal(percentile([], 0.5), null);
  });

  test('ends and middle of a sorted list', () => {
    const sorted = [10, 20, 30, 40, 50];
    assert.equal(percentile(sorted, 0), 10);
    assert.equal(percentile(sorted, 0.5), 30);
    assert.equal(percentile(sorted, 1), 50);
  });

  test('interpolates between neighbours', () => {
    assert.equal(percentile([10, 20], 0.5), 15);
    near(percentile([10, 20, 30, 40], 0.25), 17.5);
  });
});

describe('gradePercentile', () => {
  test('higher grades sit higher in the price range', () => {
    for (let grade = 1; grade < 10; grade++) {
      assert.ok(gradePercentile(grade + 1) > gradePercentile(grade), `C${grade + 1} > C${grade}`);
    }
  });

  test('C1 sits at the 12th percentile and C10 at the 75th', () => {
    near(gradePercentile(1), 0.12);
    near(gradePercentile(10), 0.75);
  });

  test('clamped to the 10th–80th percentile', () => {
    assert.equal(gradePercentile(0), 0.1);
    assert.equal(gradePercentile(20), 0.8);
  });
});

describe('bucketOf', () => {
  test('maps packaging to a bucket, treating unknown as loose', () => {
    assert.equal(bucketOf('sealed'), 'sealed');
    assert.equal(bucketOf('opened_with_packaging'), 'opened');
    assert.equal(bucketOf('loose'), 'loose');
    assert.equal(bucketOf(undefined), 'loose');
    assert.equal(bucketOf('unknown'), 'loose');
  });
});

describe('computeEstimate', () => {
  test('no same-figure listings: no estimate, everything excluded', () => {
    const listings = [listing(10, 'loose', 'lot'), listing(5, 'loose', 'custom')];
    const result = computeEstimate(listings, { packaging: 'loose', grade: 6 });
    assert.equal(result.estimate, null);
    assert.equal(result.comps.length, 0);
    assert.equal(result.excluded.length, 2);
  });

  test('uses only same-figure listings in the same packaging when there are 3 or more', () => {
    const loose = [listing(10), listing(20), listing(30)];
    const sealed = listing(200, 'sealed');
    const lot = listing(80, 'loose', 'lot');
    const result = computeEstimate([...loose, sealed, lot], { packaging: 'loose', grade: 6 });

    assert.equal(result.widened, false);
    assert.deepEqual(result.comps.map((l) => l.price), [10, 20, 30]);
    assert.equal(result.estimate.count, 3);
    assert.equal(result.estimate.max, 30);
  });

  test('same figure in other packaging is excluded with a reason', () => {
    const sealed = listing(200, 'sealed');
    const result = computeEstimate([listing(10), listing(20), listing(30), sealed], { packaging: 'loose', grade: 6 });
    const excluded = result.excluded.find((l) => l.id === sealed.id);
    assert.equal(excluded.match, 'other_packaging');
    assert.equal(excluded.reason, 'sealed copy');
  });

  test('other listing kinds keep their own match label when excluded', () => {
    const lot = listing(80, 'loose', 'lot');
    const result = computeEstimate([listing(10), listing(20), listing(30), lot], { packaging: 'loose', grade: 6 });
    assert.equal(result.excluded.find((l) => l.id === lot.id).match, 'lot');
  });

  test('widens to all packaging when fewer than 3 match the target packaging', () => {
    const listings = [listing(100, 'sealed'), listing(10), listing(20), listing(30)];
    const result = computeEstimate(listings, { packaging: 'sealed', grade: 6 });
    assert.equal(result.widened, true);
    assert.equal(result.target, 'sealed');
    assert.equal(result.comps.length, 4);
  });

  test('does not widen when there is nothing extra to widen to', () => {
    const result = computeEstimate([listing(10), listing(20)], { packaging: 'loose', grade: 6 });
    assert.equal(result.widened, false);
    assert.equal(result.comps.length, 2);
  });

  test('range is the 25th–75th percentile and grade places the estimate in it', () => {
    const prices = [10, 20, 30, 40, 50];
    const result = computeEstimate(prices.map((p) => listing(p)), { packaging: 'loose', grade: 6 });
    const { estimate } = result;
    assert.equal(estimate.low, 20);
    assert.equal(estimate.median, 30);
    assert.equal(estimate.high, 40);
    assert.equal(estimate.min, 10);
    assert.equal(estimate.max, 50);
    near(estimate.value, percentile(prices, gradePercentile(6)));
    assert.equal(estimate.percentile, 47);
  });

  test('a higher grade gives a higher estimate from the same listings', () => {
    const listings = [10, 20, 30, 40, 50].map((p) => listing(p));
    const c3 = computeEstimate(listings, { packaging: 'loose', grade: 3 }).estimate.value;
    const c9 = computeEstimate(listings, { packaging: 'loose', grade: 9 }).estimate.value;
    assert.ok(c9 > c3);
  });

  test('input order does not change the estimate', () => {
    const a = computeEstimate([50, 10, 40, 20, 30].map((p) => listing(p)), { packaging: 'loose', grade: 6 });
    const b = computeEstimate([10, 20, 30, 40, 50].map((p) => listing(p)), { packaging: 'loose', grade: 6 });
    assert.equal(a.estimate.value, b.estimate.value);
  });

  describe('confidence', () => {
    const tight = (n) => Array.from({ length: n }, (_, i) => listing(100 + i));

    test('high with 8+ comps and a tight spread', () => {
      assert.equal(computeEstimate(tight(8), { packaging: 'loose', grade: 6 }).estimate.confidence, 'high');
    });

    test('medium with 8+ comps but a wide spread', () => {
      const wide = [10, 20, 30, 50, 80, 120, 200, 300].map((p) => listing(p));
      assert.equal(computeEstimate(wide, { packaging: 'loose', grade: 6 }).estimate.confidence, 'medium');
    });

    test('medium with 4–7 comps, low with fewer', () => {
      assert.equal(computeEstimate(tight(4), { packaging: 'loose', grade: 6 }).estimate.confidence, 'medium');
      assert.equal(computeEstimate(tight(3), { packaging: 'loose', grade: 6 }).estimate.confidence, 'low');
    });

    test('widening caps confidence at medium', () => {
      const listings = [...tight(8), listing(150, 'sealed')];
      const result = computeEstimate(listings, { packaging: 'sealed', grade: 6 });
      assert.equal(result.widened, true);
      assert.equal(result.estimate.confidence, 'medium');
    });

    test('never more confident than the identification', () => {
      const listings = tight(8);
      assert.equal(computeEstimate(listings, { packaging: 'loose', grade: 6, identificationConfidence: 'low' }).estimate.confidence, 'low');
      assert.equal(computeEstimate(listings, { packaging: 'loose', grade: 6, identificationConfidence: 'high' }).estimate.confidence, 'high');
    });
  });
});
