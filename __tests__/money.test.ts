import { formatAmount, isCurrency, parseAmount, totalsByCurrency } from '@/lib/money';

describe('parseAmount', () => {
  it.each([
    ['250', 25000],
    ['1.250,50', 125050],
    ['1250.5', 125050],
    ['1.250', 125000],
    [' 12,05 ', 1205],
  ])('shouldReadAmountWhenTextIs %s', (text, minor) => {
    expect(parseAmount(text)).toBe(minor);
  });

  it.each(['', '0', '-5', 'abc', '1,234,5', '12.345.6', '5000000000'])('shouldRejectWhenTextIs "%s"', (text) => {
    expect(parseAmount(text)).toBeNull();
  });
});

describe('totals and formatting', () => {
  it('shouldKeepCurrenciesApart', () => {
    expect(
      totalsByCurrency([
        { amount: 100, currency: 'TRY' },
        { amount: 250, currency: 'EUR' },
        { amount: 50, currency: 'TRY' },
      ]),
    ).toEqual([
      { currency: 'TRY', amount: 150 },
      { currency: 'EUR', amount: 250 },
    ]);
  });

  it('shouldFormatWithSymbolAndRecogniseCurrencies', () => {
    expect(formatAmount(125050, 'TRY')).toBe('1.250,50 ₺');
    expect(formatAmount(25000, 'EUR')).toBe('250 €');
    expect(isCurrency('USD')).toBe(true);
    expect(isCurrency('toString')).toBe(false);
  });
});
