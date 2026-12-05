import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculatePriceMetrics } from '../utils/priceCalculator.js';

// eBay Browse API shape: { price: { value: '12.99', currency: 'USD' } }
const listing = (value) => ({ price: { value: String(value), currency: 'USD' } });

test('returns null when there are no listings', () => {
  assert.equal(calculatePriceMetrics([]), null);
});

test('returns null when no listing has a usable price', () => {
  assert.equal(calculatePriceMetrics([listing('abc'), listing(0), {}]), null);
});

test('single listing: every stat is that price', () => {
  assert.deepEqual(calculatePriceMetrics([listing(25)]), {
    listingCount: 1,
    minPrice: 25,
    maxPrice: 25,
    avgPrice: 25,
    medianPrice: 25,
  });
});

test('odd count: median is the middle price, input order does not matter', () => {
  const result = calculatePriceMetrics([listing(30), listing(10), listing(20)]);
  assert.equal(result.minPrice, 10);
  assert.equal(result.maxPrice, 30);
  assert.equal(result.medianPrice, 20);
  assert.equal(result.avgPrice, 20);
});

test('even count: median is the mean of the two middle prices', () => {
  const result = calculatePriceMetrics([listing(10), listing(20), listing(30), listing(100)]);
  assert.equal(result.medianPrice, 25);
  assert.equal(result.avgPrice, 40);
});

test('average and median are rounded to cents', () => {
  const result = calculatePriceMetrics([listing(10), listing(10), listing(10.01)]);
  assert.equal(result.avgPrice, 10); // 10.0033…
  const even = calculatePriceMetrics([listing(10.01), listing(10.02)]);
  assert.equal(even.medianPrice, 10.02); // 10.015 → toFixed(2)
});

test('skips zero, negative and unparseable prices', () => {
  const result = calculatePriceMetrics([listing(0), listing(-5), listing('n/a'), listing(15), listing(45)]);
  assert.equal(result.listingCount, 2);
  assert.equal(result.minPrice, 15);
  assert.equal(result.maxPrice, 45);
});

test('accepts a bare numeric price as well as the eBay object shape', () => {
  const result = calculatePriceMetrics([{ price: 12 }, listing(18)]);
  assert.equal(result.listingCount, 2);
  assert.equal(result.avgPrice, 15);
});
