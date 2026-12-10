import { isGoodPlaceTitle, pickOverpassNames } from '@/services/places';

jest.mock('@/services/http', () => ({ fetchJson: jest.fn() }));

describe('isGoodPlaceTitle', () => {
  it.each(['Ayasofya', 'Galata Kulesi', 'Topkapı Sarayı'])('shouldAccept %s', (t) => {
    expect(isGoodPlaceTitle(t)).toBe(true);
  });
  it.each(['1999 İzmit depremi', 'List of museums', 'Battle of Manzikert', '', '  '])('shouldReject "%s"', (t) => {
    expect(isGoodPlaceTitle(t)).toBe(false);
  });
});

describe('pickOverpassNames', () => {
  it('shouldRankWikiPlacesFirstPreferTurkishNamesAndDeduplicate', () => {
    const names = pickOverpassNames([
      { tags: { name: 'Small Fountain', tourism: 'attraction' } },
      { tags: { name: 'Hagia Sophia', 'name:tr': 'Ayasofya', wikidata: 'Q12506', tourism: 'attraction' } },
      { tags: { name: 'ayasofya', tourism: 'museum' } },
      { tags: { tourism: 'museum' } },
    ]);
    expect(names).toEqual(['Ayasofya', 'Small Fountain']);
  });

  it('shouldCapAtTenNames', () => {
    const many = Array.from({ length: 30 }, (_, i) => ({ tags: { name: `Yer ${i}`, historic: 'monument' } }));
    expect(pickOverpassNames(many)).toHaveLength(10);
  });
});
