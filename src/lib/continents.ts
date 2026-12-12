/** The 195 countries (UN members and observers) by continent. Transcontinental ones are listed once. */
export const CONTINENTS: { name: string; codes: string[] }[] = [
  {
    name: 'Avrupa',
    codes: 'AL AD AT BY BE BA BG HR CZ DK EE FI FR DE GR HU IS IE IT LV LI LT LU MT MD MC ME NL MK NO PL PT RO RU SM RS SK SI ES SE CH UA GB VA'.split(' '),
  },
  {
    name: 'Asya',
    codes: 'AF AM AZ BH BD BT BN KH CN CY GE IN ID IR IQ IL JP JO KZ KW KG LA LB MY MV MN MM NP KP OM PK PS PH QA SA SG KR LK SY TJ TH TL TR TM AE UZ VN YE'.split(' '),
  },
  {
    name: 'Afrika',
    codes: 'DZ AO BJ BW BF BI CV CM CF TD KM CG CD CI DJ EG GQ ER SZ ET GA GM GH GN GW KE LS LR LY MG MW ML MR MU MA MZ NA NE NG RW ST SN SC SL SO ZA SS SD TZ TG TN UG ZM ZW'.split(' '),
  },
  {
    name: 'Kuzey Amerika',
    codes: 'AG BS BB BZ CA CR CU DM DO SV GD GT HT HN JM MX NI PA KN LC VC TT US'.split(' '),
  },
  { name: 'Güney Amerika', codes: 'AR BO BR CL CO EC GY PY PE SR UY VE'.split(' ') },
  { name: 'Okyanusya', codes: 'AU FJ KI MH FM NR NZ PW PG WS SB TO TV VU'.split(' ') },
];
