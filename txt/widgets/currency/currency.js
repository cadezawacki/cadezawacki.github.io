/* Currency — type into any row and the others follow; made for a phone at a market stall abroad.
 * Rates (per US dollar) come from three free sources in turn, at most twice a day, and are kept on
 * the device: with no network it goes on with the last ones (or the table it brings along).
 * A keypad that also adds and multiplies, a trip card to read prices at a glance, and a chart.
 * The rules need no page: node txt/widgets/currency/currency.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // The currencies: code → { c: code, f: flag letters, d: digits, n: name, w: where }
  // =========================================================================
  const TABLE = `AED AE 2 UAE dirham|United Arab Emirates, Dubai, Abu Dhabi
AFN AF 2 Afghan afghani|Afghanistan
ALL AL 2 Albanian lek|Albania
AMD AM 2 Armenian dram|Armenia
ANG CW 2 Netherlands Antillean guilder|Curaçao, Sint Maarten
AOA AO 2 Angolan kwanza|Angola
ARS AR 2 Argentine peso|Argentina
AUD AU 2 Australian dollar|Australia
AWG AW 2 Aruban florin|Aruba
AZN AZ 2 Azerbaijani manat|Azerbaijan
BAM BA 2 Convertible mark|Bosnia and Herzegovina
BBD BB 2 Barbadian dollar|Barbados
BDT BD 2 Bangladeshi taka|Bangladesh
BGN BG 2 Bulgarian lev|Bulgaria
BHD BH 3 Bahraini dinar|Bahrain
BIF BI 0 Burundian franc|Burundi
BMD BM 2 Bermudian dollar|Bermuda
BND BN 2 Brunei dollar|Brunei
BOB BO 2 Bolivian boliviano|Bolivia
BRL BR 2 Brazilian real|Brazil
BSD BS 2 Bahamian dollar|Bahamas
BTN BT 2 Bhutanese ngultrum|Bhutan
BWP BW 2 Botswana pula|Botswana
BYN BY 2 Belarusian ruble|Belarus
BZD BZ 2 Belize dollar|Belize
CAD CA 2 Canadian dollar|Canada
CDF CD 2 Congolese franc|Congo, DR Congo
CHF CH 2 Swiss franc|Switzerland, Liechtenstein
CLP CL 0 Chilean peso|Chile
CNY CN 2 Chinese yuan|China, renminbi, RMB
COP CO 0 Colombian peso|Colombia
CRC CR 0 Costa Rican colón|Costa Rica
CUP CU 2 Cuban peso|Cuba
CVE CV 2 Cape Verdean escudo|Cape Verde
CZK CZ 2 Czech koruna|Czechia, Czech Republic, crown
DJF DJ 0 Djiboutian franc|Djibouti
DKK DK 2 Danish krone|Denmark, Greenland, Faroe Islands
DOP DO 2 Dominican peso|Dominican Republic
DZD DZ 2 Algerian dinar|Algeria
EGP EG 2 Egyptian pound|Egypt
ERN ER 2 Eritrean nakfa|Eritrea
ETB ET 2 Ethiopian birr|Ethiopia
EUR EU 2 Euro|Eurozone, Germany, France, Spain, Italy, Netherlands, Belgium, Austria, Portugal, Ireland, Greece, Finland, Croatia, Slovakia, Slovenia, Estonia, Latvia, Lithuania, Luxembourg, Malta, Cyprus, Montenegro, Kosovo
FJD FJ 2 Fijian dollar|Fiji
FKP FK 2 Falkland pound|Falkland Islands
GBP GB 2 British pound|United Kingdom, Britain, England, Scotland, Wales, sterling
GEL GE 2 Georgian lari|Georgia
GHS GH 2 Ghanaian cedi|Ghana
GIP GI 2 Gibraltar pound|Gibraltar
GMD GM 2 Gambian dalasi|Gambia
GNF GN 0 Guinean franc|Guinea
GTQ GT 2 Guatemalan quetzal|Guatemala
GYD GY 2 Guyanese dollar|Guyana
HKD HK 2 Hong Kong dollar|Hong Kong
HNL HN 2 Honduran lempira|Honduras
HTG HT 2 Haitian gourde|Haiti
HUF HU 0 Hungarian forint|Hungary
IDR ID 0 Indonesian rupiah|Indonesia, Bali
ILS IL 2 Israeli new shekel|Israel
INR IN 2 Indian rupee|India
IQD IQ 0 Iraqi dinar|Iraq
IRR IR 0 Iranian rial|Iran
ISK IS 0 Icelandic króna|Iceland
JMD JM 2 Jamaican dollar|Jamaica
JOD JO 3 Jordanian dinar|Jordan
JPY JP 0 Japanese yen|Japan
KES KE 2 Kenyan shilling|Kenya
KGS KG 2 Kyrgyz som|Kyrgyzstan
KHR KH 0 Cambodian riel|Cambodia
KMF KM 0 Comorian franc|Comoros
KPW KP 0 North Korean won|North Korea
KRW KR 0 South Korean won|South Korea, Korea
KWD KW 3 Kuwaiti dinar|Kuwait
KYD KY 2 Cayman Islands dollar|Cayman Islands
KZT KZ 2 Kazakhstani tenge|Kazakhstan
LAK LA 0 Lao kip|Laos
LBP LB 0 Lebanese pound|Lebanon
LKR LK 2 Sri Lankan rupee|Sri Lanka
LRD LR 2 Liberian dollar|Liberia
LSL LS 2 Lesotho loti|Lesotho
LYD LY 3 Libyan dinar|Libya
MAD MA 2 Moroccan dirham|Morocco
MDL MD 2 Moldovan leu|Moldova
MGA MG 0 Malagasy ariary|Madagascar
MKD MK 2 Macedonian denar|North Macedonia
MMK MM 0 Myanmar kyat|Myanmar, Burma
MNT MN 0 Mongolian tögrög|Mongolia
MOP MO 2 Macanese pataca|Macau
MRU MR 2 Mauritanian ouguiya|Mauritania
MUR MU 2 Mauritian rupee|Mauritius
MVR MV 2 Maldivian rufiyaa|Maldives
MWK MW 0 Malawian kwacha|Malawi
MXN MX 2 Mexican peso|Mexico
MYR MY 2 Malaysian ringgit|Malaysia
MZN MZ 2 Mozambican metical|Mozambique
NAD NA 2 Namibian dollar|Namibia
NGN NG 2 Nigerian naira|Nigeria
NIO NI 2 Nicaraguan córdoba|Nicaragua
NOK NO 2 Norwegian krone|Norway
NPR NP 2 Nepalese rupee|Nepal
NZD NZ 2 New Zealand dollar|New Zealand
OMR OM 3 Omani rial|Oman
PAB PA 2 Panamanian balboa|Panama
PEN PE 2 Peruvian sol|Peru
PGK PG 2 Papua New Guinean kina|Papua New Guinea
PHP PH 2 Philippine peso|Philippines
PKR PK 2 Pakistani rupee|Pakistan
PLN PL 2 Polish złoty|Poland, zloty
PYG PY 0 Paraguayan guaraní|Paraguay
QAR QA 2 Qatari riyal|Qatar
RON RO 2 Romanian leu|Romania
RSD RS 0 Serbian dinar|Serbia
RUB RU 2 Russian ruble|Russia
RWF RW 0 Rwandan franc|Rwanda
SAR SA 2 Saudi riyal|Saudi Arabia
SBD SB 2 Solomon Islands dollar|Solomon Islands
SCR SC 2 Seychellois rupee|Seychelles
SDG SD 2 Sudanese pound|Sudan
SEK SE 2 Swedish krona|Sweden
SGD SG 2 Singapore dollar|Singapore
SHP SH 2 Saint Helena pound|Saint Helena
SLE SL 2 Sierra Leonean leone|Sierra Leone
SOS SO 0 Somali shilling|Somalia
SRD SR 2 Surinamese dollar|Suriname
SSP SS 2 South Sudanese pound|South Sudan
STN ST 2 São Tomé dobra|São Tomé and Príncipe
SVC SV 2 Salvadoran colón|El Salvador
SYP SY 0 Syrian pound|Syria
SZL SZ 2 Swazi lilangeni|Eswatini, Swaziland
THB TH 2 Thai baht|Thailand
TJS TJ 2 Tajikistani somoni|Tajikistan
TMT TM 2 Turkmen manat|Turkmenistan
TND TN 3 Tunisian dinar|Tunisia
TOP TO 2 Tongan paʻanga|Tonga
TRY TR 2 Turkish lira|Turkey, Türkiye
TTD TT 2 Trinidad and Tobago dollar|Trinidad and Tobago
TWD TW 0 New Taiwan dollar|Taiwan
TZS TZ 0 Tanzanian shilling|Tanzania
UAH UA 2 Ukrainian hryvnia|Ukraine
UGX UG 0 Ugandan shilling|Uganda
USD US 2 US dollar|United States, USA, America, Ecuador, El Salvador, Puerto Rico
UYU UY 2 Uruguayan peso|Uruguay
UZS UZ 0 Uzbekistani som|Uzbekistan
VES VE 2 Venezuelan bolívar|Venezuela
VND VN 0 Vietnamese đồng|Vietnam, dong
VUV VU 0 Vanuatu vatu|Vanuatu
WST WS 2 Samoan tālā|Samoa
XAF CM 0 Central African CFA franc|Cameroon, Gabon, Chad, Congo, Central African Republic, Equatorial Guinea
XCD AG 2 East Caribbean dollar|Antigua, Dominica, Grenada, Saint Lucia, Saint Kitts, Saint Vincent, Anguilla, Montserrat
XOF SN 0 West African CFA franc|Senegal, Ivory Coast, Côte d’Ivoire, Mali, Burkina Faso, Niger, Benin, Togo, Guinea-Bissau
XPF PF 0 CFP franc|French Polynesia, New Caledonia, Tahiti
YER YE 0 Yemeni rial|Yemen
ZAR ZA 2 South African rand|South Africa
ZMW ZM 2 Zambian kwacha|Zambia
ZWL ZW 2 Zimbabwean dollar|Zimbabwe
BTC ₿ 8 Bitcoin|crypto, BTC
ETH Ξ 8 Ether|crypto, Ethereum`;
  const CUR = {};
  TABLE.trim().split('\n').forEach(l => { const m = /^(\w{3}) (\S+) (\d) ([^|]+)\|(.*)$/.exec(l); if (m) CUR[m[1]] = { c: m[1], f: m[2], d: +m[3], n: m[4], w: m[5] }; });
  const CODES = Object.keys(CUR);
  // the rates it brings along (per US dollar; Dec 28, 2026)
  const BUNDLED = { date: '2026-12-28', src: 'bundled', rates: {} };
  'AED:3.6725 AFN:66.5937 ALL:83.6604 AMD:356.408 ANG:1.8029 AOA:923.595 ARS:1632.92 AUD:1.53988 AWG:1.79 AZN:1.7 BAM:1.83103 BBD:2 BDT:125.06 BGN:1.83103 BHD:0.376 BIF:3008.05 BMD:1 BND:1.30076 BOB:11.6807 BRL:5.65258 BSD:1 BTN:93.2252 BWP:14.4687 BYN:3.00263 BZD:2.01252 CAD:1.43535 CDF:2320.25 CHF:0.86507 CLP:1014.57 CNY:6.68474 COP:3396.25 CRC:443.927 CUP:23.9944 CVE:103.234 CZK:22.9082 DJF:177.95 DKK:6.99805 DOP:60.7528 DZD:140.154 EGP:53.9566 ERN:15 ETB:161.482 EUR:0.936189 FJD:2.31771 FKP:0.78345 GBP:0.78345 GEL:2.57879 GHS:12.0015 GIP:0.78345 GMD:74.4034 GNF:8969.51 GTQ:7.65548 GYD:209.5 HKD:7.8383 HNL:26.84 HTG:131.264 HUF:342.864 IDR:18444.9 ILS:3.31754 INR:93.2252 IQD:1516.22 IRR:2032090 ISK:127.144 JMD:158.693 JOD:0.709 JPY:162.355 KES:129.996 KGS:87.4581 KHR:4079.36 KMF:460.575 KPW:899.891 KRW:1337.2 KWD:0.310901 KYD:0.831706 KZT:457.602 LAK:22666.7 LBP:89790 LKR:333.678 LRD:160.99 LSL:17.7964 LYD:6.54211 MAD:10.2925 MDL:18.7271 MGA:4658.92 MKD:57.5114 MMK:2099.29 MNT:3629.43 MOP:8.07345 MRU:40.803 MUR:47.4814 MVR:15.4417 MWK:1733.84 MXN:19.9047 MYR:4.15778 MZN:63.8847 NAD:17.7964 NGN:1396.03 NIO:36.795 NOK:9.97264 NPR:149.23 NZD:1.86233 OMR:0.384943 PAB:1 PEN:3.49135 PGK:4.52876 PHP:64.2456 PKR:276.561 PLN:4.14207 PYG:6185.57 QAR:3.64 RON:5.00737 RSD:110.089 RUB:82.1696 RWF:1478.29 SAR:3.75 SBD:8.1987 SCR:14.564 SDG:600.19 SEK:10.5274 SGD:1.30076 SHP:0.78345 SLE:23.6948 SOS:570.948 SRD:37.4247 SSP:6049.94 STN:23.0806 SVC:8.75 SYP:13000.4 SZL:17.7964 THB:34.0855 TJS:9.21292 TMT:3.50979 TND:3.11091 TOP:2.40845 TRY:51.646 TTD:6.79379 TWD:33.062 TZS:2811.34 UAH:44.8599 UGX:4324.9 USD:1 UYU:41.4746 UZS:12091.5 VES:938.788 VND:25871.8 VUV:122.421 WST:2.85006 XAF:614.1 XCD:2.70689 XOF:614.1 XPF:111.717 YER:236.559 ZAR:17.7964 ZMW:22.8004 ZWL:66346.2 BTC:0.0000207223 ETH:0.000643762'.split(' ').forEach(x => { const p = x.split(':'); BUNDLED.rates[p[0]] = +p[1]; });

  // =========================================================================
  // Rates from the three sources → { date, rates: { CODE: per USD } } or null
  // =========================================================================
  const SOURCES = [
    ['https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json', 'fawaz'],
    ['https://latest.currency-api.pages.dev/v1/currencies/usd.min.json', 'fawaz'],
    ['https://api.frankfurter.dev/v1/latest?base=USD', 'frank']];
  const okDate = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);
  function read(json, kind) {
    if (!json || typeof json !== 'object') return null;
    let date, src;
    if (kind === 'fawaz') { date = json.date; src = json.usd; }
    else { if (json.base && json.base !== 'USD') return null; date = json.date; src = json.rates; }
    if (!okDate(date) || !src || typeof src !== 'object') return null;
    const rates = { USD: 1 };
    Object.keys(src).forEach(k => { const c = k.toUpperCase(), v = +src[k]; if (CUR[c] && v > 0 && isFinite(v)) rates[c] = v; });
    return Object.keys(rates).length >= 20 ? { date, rates } : null;
  }
  // a newer answer with fewer currencies (frankfurter has ~30) keeps the others from before
  // a source can answer with an older day than the one kept (a cached "latest"): the kept ones stay then
  const newer = (old, got) => !old || old.src === 'bundled' || !okDate(old.date) || got.date >= old.date;
  function blend(old, got, t, src) {
    const rates = Object.assign({}, old && old.rates, got.rates);
    return { date: got.date, rates, t, src };
  }
  function cleanRates(raw) {
    if (!raw || typeof raw !== 'object' || !okDate(raw.date) || !raw.rates) return null;
    const rates = {};
    Object.keys(raw.rates).forEach(c => { const v = +raw.rates[c]; if (CUR[c] && v > 0 && isFinite(v)) rates[c] = v; });
    if (!rates.USD) rates.USD = 1;
    return Object.keys(rates).length >= 10 ? { date: raw.date, rates, t: +raw.t || 0, src: String(raw.src || '').slice(0, 12) } : null;
  }
  const due = (kept, now, tried) => !kept || !kept.t || now - kept.t > 12 * 3600e3 ? !(tried && now - tried < 20 * 60e3) : false;

  // =========================================================================
  // Amounts
  // =========================================================================
  const conv = (v, from, to, rates) => (rates[from] && rates[to] ? v / rates[from] * rates[to] : NaN);
  // how many digits: the currency's own (0 for yen), more when the amount is small
  function digits(v, code) {
    const d = CUR[code] ? CUR[code].d : 2, a = Math.abs(v);
    if (!a || !isFinite(a)) return 0;
    if (code === 'BTC' || code === 'ETH') return a >= 100 ? 2 : Math.min(8, Math.max(2, 3 - Math.floor(Math.log10(a))));
    if (a >= 1) return a >= 1e7 ? 0 : d;
    return a >= 0.1 ? Math.max(d, 2) : Math.min(8, Math.max(d, 2 - Math.floor(Math.log10(a))));          // 0.0123 → 4 digits: three that say something
  }
  let NF = {}, LOC = 'en-US';
  const setLocale = l => { LOC = 'en-US'; try { new Intl.NumberFormat(l); LOC = l || LOC; } catch (e) {} NF = {}; };     // a tag Intl does not take ("C") would make every number throw
  function fmt(v, code, plain) {
    if (!isFinite(v)) return '—';
    const d = digits(v, code), key = d + (plain ? 'p' : '');
    if (!NF[key]) { try { NF[key] = new Intl.NumberFormat(LOC, { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: !plain }); } catch (e) { NF[key] = new Intl.NumberFormat('en-US', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: !plain }); } }
    return NF[key].format(v);
  }
  const point = () => { try { return (1.5).toLocaleString(LOC).charAt(1); } catch (e) { return '.'; } };
  // what is typed: "12.5+3×2" (or with the locale's comma) → 18.5; nothing sensible → NaN
  function calc(expr) {
    const s = String(expr || '').replace(/\s+/g, '').replace(/,/g, '.').replace(/[x*]/gi, '×').replace(/\//g, '÷').replace(/[-–]/g, '−');
    if (!s) return 0;
    const toks = s.match(/\d*\.?\d+\.?|\d+\.|[+−×÷]/g);
    if (!toks || toks.join('') !== s) return NaN;
    while (toks.length && /[+−×÷]/.test(toks[toks.length - 1])) toks.pop();           // "12+" is 12 so far
    if (!toks.length) return 0;
    if (toks[0] === '−') toks.splice(0, 2, '-' + toks[1]);
    const nums = [], ops = [];
    for (let i = 0; i < toks.length; i++) {
      const t = toks[i];
      if (/[+−×÷]/.test(t)) { if (/[+−×÷]/.test(toks[i - 1] || '+')) return NaN; ops.push(t); continue; }
      if (i && !/[+−×÷]/.test(toks[i - 1])) return NaN;                              // "1..2": two numbers in a row
      let v = parseFloat(t);
      if (!isFinite(v)) return NaN;
      const op = ops[ops.length - 1];
      if (op === '×' || op === '÷') { ops.pop(); const a = nums.pop(); if (op === '÷' && v === 0) return NaN; v = op === '×' ? a * v : a / v; }
      nums.push(v);
    }
    let r = nums[0];
    for (let i = 0; i < ops.length; i++) r = ops[i] === '+' ? r + nums[i + 1] : r - nums[i + 1];
    return isFinite(r) && Math.abs(r) < 1e15 ? r : NaN;
  }
  // a number as the keypad writes it (its own minus sign): never "2.1e-7" (String() does that below 0.000001), which nothing could read again
  const plain = (v, d) => { const t = (+v).toFixed(Math.max(0, Math.min(20, d))); return (t.includes('.') ? t.replace(/\.?0+$/, '') || '0' : t).replace('-', '−'); };
  // a key pressed on what was typed → the new text (fresh: the first key replaces it)
  function press(expr, key, fresh) {
    expr = String(expr || '');
    if (key === 'C') return '';
    if (key === '⌫') return fresh ? '' : expr.slice(0, -1);
    if (key === '=') { const v = calc(expr); return isFinite(v) ? plain(v, 8) : expr; }
    if (/[+−×÷]/.test(key)) { if (!expr || expr === '−') return key === '−' ? '−' : ''; return /[+−×÷]$/.test(expr) ? expr.slice(0, -1) + key : expr + key; }
    if (fresh) expr = '';
    const last = expr.split(/[+−×÷]/).pop();
    if (key === '.') { if (last.includes('.')) return expr; return expr + (last ? '.' : '0.'); }
    if (/^\d+$/.test(key)) { if (last.replace('.', '').length >= 12) return expr; if (last === '0') return expr.slice(0, -1) + key; return (expr + key).slice(0, 60); }
    return expr;
  }
  const shown = expr => String(expr).replace(/\./g, point()).replace(/([+−×÷])/g, ' $1 ');

  // =========================================================================
  // Where the phone is → the currencies to start with
  // =========================================================================
  const REGION = { US: 'USD', CA: 'CAD', GB: 'GBP', AU: 'AUD', NZ: 'NZD', JP: 'JPY', CN: 'CNY', IN: 'INR', CH: 'CHF', SE: 'SEK', NO: 'NOK', DK: 'DKK', PL: 'PLN', CZ: 'CZK', HU: 'HUF', MX: 'MXN', BR: 'BRL', AR: 'ARS', CL: 'CLP', CO: 'COP', PE: 'PEN', ZA: 'ZAR', KR: 'KRW', SG: 'SGD', HK: 'HKD', TW: 'TWD', TH: 'THB', VN: 'VND', ID: 'IDR', MY: 'MYR', PH: 'PHP', IL: 'ILS', TR: 'TRY', AE: 'AED', SA: 'SAR', EG: 'EGP', NG: 'NGN', KE: 'KES', MA: 'MAD', IS: 'ISK', RO: 'RON', BG: 'BGN', UA: 'UAH', RU: 'RUB', RS: 'RSD' };
  ['DE', 'FR', 'ES', 'IT', 'NL', 'BE', 'AT', 'PT', 'IE', 'FI', 'GR', 'SK', 'SI', 'LU', 'EE', 'LV', 'LT', 'HR', 'MT', 'CY'].forEach(r => { REGION[r] = 'EUR'; });
  function start(locale) {
    const region = (String(locale || '').split(/[-_]/)[1] || '').toUpperCase(), home = REGION[region] || 'USD';
    const next = home === 'USD' ? ['EUR', 'GBP', 'JPY'] : home === 'EUR' ? ['USD', 'GBP', 'CHF'] : ['USD', 'EUR', 'GBP'];
    return [home].concat(next.filter(c => c !== home)).slice(0, 4);
  }
  // the search in the add list: code, name, where, flag letters
  function find(q, max) {
    q = String(q || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (!q) return CODES.slice();
    const score = c => { const x = CUR[c], n = plain(x.n), w = plain(x.w); if (c.toLowerCase() === q) return 0; if (c.toLowerCase().startsWith(q)) return 1; if (n.startsWith(q) || w.split(/,\s*/).some(p => p.startsWith(q))) return 2; if (x.f.toLowerCase() === q) return 3; if (n.includes(q) || w.includes(q)) return 4; return 9; };
    return CODES.map(c => [c, score(c)]).filter(x => x[1] < 9).sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1)).map(x => x[0]).slice(0, max || 200);
  }

  // =========================================================================
  // Trip card: 1, 5, 10 … 500 both ways, in steps that make sense for each currency
  // =========================================================================
  const STEPS = [1, 5, 10, 20, 50, 100, 200, 500];
  function trip(from, to, rates) {
    const r = conv(1, from, to, rates);
    if (!isFinite(r)) return null;
    const scale = v => Math.pow(10, Math.max(0, Math.round(Math.log10(v))));           // 1 USD ≈ 160 JPY: yen go 100, 500, 1,000 …
    const a = scale(1 / r), b = scale(r);
    return { there: STEPS.map(x => [x * a, x * a * r]), back: STEPS.map(x => [x * b, x * b / r]), rate: r };
  }

  // =========================================================================
  // History for the chart (frankfurter): { rates: { day: { X: v } } } → [[day, value]]
  // =========================================================================
  const RANGES = { '1M': 31, '3M': 92, '1Y': 366 };
  const FRANK = 'AUD BGN BRL CAD CHF CNY CZK DKK EUR GBP HKD HUF IDR ILS INR ISK JPY KRW MXN MYR NOK NZD PHP PLN RON SEK SGD THB TRY USD ZAR'.split(' ');
  const hasHistory = (a, b) => a !== b && FRANK.includes(a) && FRANK.includes(b);
  function series(json, to) {
    if (!json || !json.rates || typeof json.rates !== 'object') return null;
    const out = Object.keys(json.rates).filter(okDate).sort().map(d => [d, +(json.rates[d] || {})[to]]).filter(x => x[1] > 0 && isFinite(x[1]));
    return out.length >= 2 ? out : null;
  }
  const dayStr = (t) => new Date(t).toISOString().slice(0, 10);
  function stats(s) {
    let lo = 0, hi = 0;
    s.forEach((x, i) => { if (x[1] < s[lo][1]) lo = i; if (x[1] > s[hi][1]) hi = i; });
    const first = s[0][1], last = s[s.length - 1][1];
    return { lo, hi, change: (last - first) / first };
  }
  // "2026-12-28" → "Dec 28"
  const day = (d, loc) => { if (!okDate(d)) return ''; try { return new Date(d + 'T12:00:00Z').toLocaleDateString(loc || LOC, { month: 'short', day: 'numeric', timeZone: 'UTC' }); } catch (e) { return d; } };

  // =========================================================================
  // What is kept on this device
  // =========================================================================
  function cleanPrefs(p, locale) {
    const list = (Array.isArray(p.list) ? p.list : []).filter((c, i, a) => CUR[c] && a.indexOf(c) === i).slice(0, 20);
    const out = { list: list.length ? list : start(locale) };
    out.on = out.list.includes(p.on) ? p.on : out.list[0];
    out.expr = typeof p.expr === 'string' && /^[\d.+−×÷]{0,60}$/.test(p.expr) ? p.expr : '100';
    out.tab = ['rows', 'trip', 'chart'].includes(p.tab) ? p.tab : 'rows';
    out.to = out.list.includes(p.to) && p.to !== out.on ? p.to : out.list.find(c => c !== out.on) || out.on;
    out.range = RANGES[p.range] ? p.range : '3M';
    return out;
  }

  const Model = { CUR, CODES, BUNDLED, SOURCES, read, blend, plain, newer, cleanRates, due, conv, digits, fmt, setLocale, calc, press, shown, start, find, trip, RANGES, hasHistory, series, stats, day, dayStr, cleanPrefs };
  if (NODE) { module.exports = Model; return; }
  if (typeof window.Cade === 'undefined') return;

  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('currency.css');
  const ID = 'currency', RKEY = 'cade-currency-rates';
  const lang = (navigator.languages && navigator.languages[0]) || navigator.language || 'en-US';
  setLocale(lang);
  const getJSON = (url, ms) => new Promise((ok, no) => {
    const ctl = window.AbortController ? new AbortController() : null, t = setTimeout(() => { if (ctl) ctl.abort(); no(new Error('slow')); }, ms || 8000);
    fetch(url, { cache: 'no-store', signal: ctl && ctl.signal }).then(r => (r.ok ? r.json() : Promise.reject(new Error(r.status)))).then(j => { clearTimeout(t); ok(j); }, e => { clearTimeout(t); no(e); });
  });
  const keptRates = () => { try { return cleanRates(JSON.parse(localStorage.getItem(RKEY) || 'null')); } catch (e) { return null; } };
  const keepRates = r => { try { localStorage.setItem(RKEY, JSON.stringify(r)); } catch (e) {} };
  const chip = c => `<span class="cx-flag${CUR[c].f.length < 2 ? ' sym' : ''}" aria-hidden="true">${K.esc(CUR[c].f)}</span>`;

  function open() {
    const F = K.panel({
      id: ID, title: '💱 Currency', size: [420, 720], sound: true, cls: 'cx',
      head: [{ id: 'add', icon: 'plus', title: 'Add a currency', run: () => addSheet() }],
      more: () => [
        { label: 'Edit the list', icon: 'sort', run: () => edit(!editing) },
        { label: 'Refresh rates', icon: 'restart', run: () => refresh(true) },
        { label: 'Copy all', icon: 'copy', run: () => K.copy(P.list.map(c => fmt(value(c), c) + ' ' + c).join('\n'), 'Copied') }],
      help: `<p>Tap a currency to type in it; all the others follow. The keypad adds, takes away, multiplies and divides: <b>12 + 8.50</b>.</p>
        <p>Tap the letters at the left of a row to copy its amount. Swipe a row to the left to remove it, or choose <b>Edit the list</b> to put them in order.</p>
        <p><b>Trip card</b> shows round amounts both ways, to read a price at a glance. <b>Chart</b> shows the last month, 3 months or year.</p>
        <p>Rates are checked twice a day at most and kept on this phone, so it works without a network. The date shows how fresh they are.</p>
        <p><kbd>0</kbd>–<kbd>9</kbd> <kbd>+</kbd> <kbd>−</kbd> <kbd>*</kbd> <kbd>/</kbd> type &nbsp; <kbd>↑</kbd> <kbd>↓</kbd> another row &nbsp; <kbd>Backspace</kbd> delete &nbsp; <kbd>C</kbd> clear</p>`,
      helpTitle: 'How it works',
      back: () => { if (editing) { edit(false); return true; } if (P.tab !== 'rows') { tab('rows'); return true; } return false; },
      keys, layout: () => { if (P.tab === 'chart') paintChart(); else if (F.q('.cx-rows')) fitNums(F.q('.cx-rows')); }
    });
    if (!F) return;
    const P0 = K.prefs(ID, { list: null, on: '', expr: '100', tab: 'rows', to: '', range: '3M' });
    const P = Object.assign(P0, cleanPrefs(P0, lang));
    const save = (...ks) => ks.forEach(k => P0.set(k, P[k]));
    let R = keptRates() || Object.assign({ t: 0 }, BUNDLED), fresh = true, editing = false, tried = +localStorage.getItem(RKEY + '-tried') || 0, busy = false, offlineNow = false;
    const value = c => { const v = calc(P.expr); return c === P.on ? v : conv(v, P.on, c, R.rates); };

    // ---- the frame: tabs, the page, the keypad
    F.root.insertAdjacentHTML('afterbegin', `<div class="ck-seg tabs cx-tabs" role="tablist"><button role="tab" data-tab="rows"><span>Convert</span></button><button role="tab" data-tab="trip"><span>Trip card</span></button><button role="tab" data-tab="chart"><span>Chart</span></button></div>
      <div class="cx-page"></div>`);
    F.q('.cx-tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) tab(b.dataset.tab); });
    // once: the page stays when the tabs change (added with each drawing, every key counted twice after a visit to the chart)
    F.q('.cx-page').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || (b === handledEl && Date.now() - handled < 600)) return;
      act(b);
    });
    function tab(t) { if (P.tab === t) return; P.tab = t; save('tab'); if (editing) editing = false; draw(); F.play('tap'); }
    function draw() {
      F.qa('.cx-tabs [data-tab]').forEach(b => b.setAttribute('aria-checked', b.dataset.tab === P.tab));
      const page = F.q('.cx-page'); page.className = 'cx-page cx-p-' + P.tab; page.innerHTML = '';
      if (P.tab === 'trip') tripPage(page); else if (P.tab === 'chart') chartPage(page); else rowsPage(page);
    }

    // ---- convert: the rows and the keypad
    function rowsPage(page) {
      page.innerHTML = `${editing ? '<div class="cx-edit"><span>Drag to put in order</span><button class="ck-b go cx-done" data-act="done">Done</button></div>' : ''}<div class="ck-scroll cx-rows" role="list"></div><div class="cx-foot"><button class="cx-when" data-act="when"></button></div>${editing ? '' : keypad()}`;
      rows(); when();
      if (!editing) F.coach('Tap a currency to type in it', 'rows');
    }
    function keypad() {
      const k = (t, cls, label) => `<button class="cx-k${cls ? ' ' + cls : ''}" data-k="${t}" aria-label="${label || t}">${t === '.' ? point() : t === '⌫' ? K.icon('left') : t}</button>`;
      return `<div class="cx-pad" role="group" aria-label="Keypad">${k('C', 'op', 'Clear')}${k('⌫', 'op', 'Delete')}${k('÷', 'op', 'Divide')}${k('×', 'op', 'Times')}${k('7')}${k('8')}${k('9')}${k('−', 'op', 'Minus')}${k('4')}${k('5')}${k('6')}${k('+', 'op', 'Plus')}${k('1')}${k('2')}${k('3')}${k('=', 'eq', 'Equals')}${k('0', 'zero')}${k('.', '', 'Point')}</div>`;
    }
    let handled = 0, handledEl = null;           // the list holds the pointer: its taps are done in rowUp, and the click after is let go
    function act(b) {
      if (b.dataset.k) return key(b.dataset.k);
      if (b.dataset.copy) { const c = b.dataset.copy; K.copy(fmt(value(c), c, true), 'Copied ' + fmt(value(c), c) + ' ' + c); F.buzz(8); return; }
      if (b.dataset.on) return activate(b.dataset.on);
      if (b.dataset.rm) return removeCur(b.dataset.rm);
      if (b.dataset.act === 'when') return refresh(true);
      if (b.dataset.act === 'done') return edit(false);
    }
    function rows() {
      const box = F.q('.cx-rows'); if (!box) return;
      const v0 = calc(P.expr);
      box.classList.toggle('editing', editing);
      box.innerHTML = P.list.map(c => {
        const on = c === P.on, v = on ? v0 : conv(v0, P.on, c, R.rates), x = CUR[c];
        const ex = on && /[+−×÷]/.test(P.expr) ? `<span class="cx-ex">${K.esc(shown(P.expr))}</span>` : '';
        return `<div class="cx-row${on ? ' on' : ''}" role="listitem" data-c="${c}">
          ${editing ? `<span class="cx-grip" aria-hidden="true">${K.icon('grip')}</span>` : ''}
          <button class="cx-code" data-copy="${c}" aria-label="Copy ${c} amount">${chip(c)}</button>
          <button class="cx-main" data-on="${c}" aria-pressed="${on}" aria-label="${K.esc(x.n)}: ${fmt(v, c)}"><span class="cx-id"><b>${c}</b><small class="ck-cut">${K.esc(x.n)}</small></span><span class="cx-val">${ex}<span class="cx-num">${fmt(v, c)}</span></span></button>
          ${editing ? `<button class="ck-b bare sq cx-rm" data-rm="${c}" aria-label="Remove ${c}" ${P.list.length < 2 ? 'disabled' : ''}>${K.icon('x')}</button>` : ''}</div>`;
      }).join('');
      fitNums(box);
      if (!box.dataset.on) { box.dataset.on = 1; F.off(K.drag(box, { down: rowDown, move: rowMove, up: rowUp, cancel: rowCancel })); }
    }
    // a long amount gets smaller type rather than "999,999,9…": a number cut off is read wrong
    function fitNums(box) {
      box.querySelectorAll('.cx-num').forEach(n => { n.style.fontSize = ''; let f = parseFloat(getComputedStyle(n).fontSize); while (n.scrollWidth > n.clientWidth + 1 && f > 12) { f -= 2; n.style.fontSize = f + 'px'; } });
    }
    // a finger on the list: a tap, a swipe to remove, or (editing) a grip that moves the row
    let drag = null;
    function rowDown(p, e) {
      const row = e.target.closest('.cx-row'); if (!row) return false;
      drag = { row, c: row.dataset.c, btn: e.target.closest('button'), grip: !!e.target.closest('.cx-grip'), y0: row.offsetTop };
      if (!drag.grip && e.pointerType !== 'mouse' && !editing) return true;
      return true;
    }
    function rowMove(p) {
      if (!drag || !p.moved) return;
      if (drag.grip) { drag.row.classList.add('lift'); drag.row.style.transform = `translateY(${p.dy}px)`; return; }
      if (editing || Math.abs(p.dx) < Math.abs(p.dy) * 1.4 || p.dx > 0) { if (drag.swipe) { drag.row.style.transform = ''; drag.swipe = false; } return; }
      drag.swipe = true; drag.row.style.transition = 'none'; drag.row.style.transform = `translateX(${Math.max(-160, p.dx)}px)`; drag.row.classList.toggle('going', p.dx < -90);
    }
    function rowUp(p) {
      const d = drag; drag = null; if (!d) return;
      if (!p.moved) { if (d.btn) { handled = Date.now(); handledEl = d.btn; act(d.btn); } return; }
      if (d.grip) { const h = d.row.offsetHeight + 6, to = K.clamp(P.list.indexOf(d.c) + Math.round(p.dy / h), 0, P.list.length - 1); moveTo(d.c, to); return; }
      d.row.style.transition = ''; 
      if (d.swipe && p.dx < -90 && P.list.length > 1) { d.row.style.transform = 'translateX(-110%)'; F.later(() => removeCur(d.c), K.still() ? 0 : 160); }
      else { d.row.style.transform = ''; d.row.classList.remove('going'); }
    }
    function rowCancel() { if (drag) { drag.row.style.transform = ''; drag.row.classList.remove('lift', 'going'); } drag = null; }
    function moveTo(c, to) { const from = P.list.indexOf(c); P.list.splice(from, 1); P.list.splice(to, 0, c); save('list'); rows(); if (from !== to) { F.say(c + ' moved to place ' + (to + 1)); F.play('tap'); } }

    function activate(c) {
      if (c === P.on) return;
      const v = value(c);
      P.on = c; P.expr = isFinite(v) ? plain(v, digits(v, c)) : '0'; fresh = true;
      if (P.to === c) P.to = P.list.find(x => x !== c) || c;
      save('on', 'expr', 'to'); rows(); F.buzz(5); F.play('tap'); F.coach.done();
      F.say(CUR[c].n + ': ' + fmt(v, c));
    }
    function key(k) {
      if (editing) return;
      const before = P.expr;
      P.expr = press(P.expr, k, fresh) || (k === 'C' || k === '⌫' ? '' : P.expr);
      if (k !== '=' || before !== P.expr) fresh = false;
      if (k === '=') fresh = true;
      save('expr'); F.play('tap');
      const box = F.q('.cx-rows'); if (!box) return;
      const v0 = calc(P.expr);
      box.querySelectorAll('.cx-row').forEach(row => { const c = row.dataset.c, on = c === P.on, v = on ? v0 : conv(v0, P.on, c, R.rates), main = row.querySelector('.cx-main'); main.querySelector('.cx-num').textContent = fmt(v, c); main.setAttribute('aria-label', CUR[c].n + ': ' + fmt(v, c)); if (on) { let ex = main.querySelector('.cx-ex'); const want = /[+−×÷]/.test(P.expr); if (want && !ex) { ex = K.el('span', { class: 'cx-ex' }); main.querySelector('.cx-val').prepend(ex); } if (ex) { if (want) ex.textContent = shown(P.expr); else ex.remove(); } } });
      fitNums(box);
      if (k === '=') F.say(fmt(v0, P.on) + ' ' + P.on);
    }
    function removeCur(c) {
      if (P.list.length < 2) return;
      const at = P.list.indexOf(c), was = { list: P.list.slice(), on: P.on, expr: P.expr, to: P.to };
      if (c === P.on) { const n = P.list[at + 1] || P.list[at - 1]; activate(n); }
      P.list.splice(P.list.indexOf(c), 1);
      if (P.to === c) P.to = P.list.find(x => x !== P.on) || P.on;
      save('list', 'to'); rows(); F.play('tock');
      F.snack(c + ' removed', 'Undo', () => { Object.assign(P, was); save('list', 'on', 'expr', 'to'); draw(); });
    }
    function edit(on) { editing = on; if (P.tab !== 'rows') { P.tab = 'rows'; save('tab'); } draw(); if (on) F.say('Drag the grips to put them in order'); }
    function addCur(c) {
      if (P.list.includes(c)) { activate(c); return; }
      if (P.list.length >= 20) { F.flash('20 currencies at most', 1200); return; }           // more are not kept (cleanPrefs)
      P.list.push(c); save('list'); if (P.tab === 'rows') rows(); F.play('pop');
      F.snack(CUR[c].n + ' added', 'Undo', () => { P.list = P.list.filter(x => x !== c); if (P.on === c) P.on = P.list[0]; save('list', 'on'); draw(); });
    }

    // ---- the add list
    function addSheet() {
      const sh = F.sheet({ title: 'Add a currency', full: true, cls: 'cx-add', html: `<input class="ck-in" type="search" placeholder="Name, code or country" aria-label="Find a currency" autocomplete="off" enterkeyhint="done"><div class="ck-scroll cx-list" role="list"></div>`, buttons: [{ label: 'Done', go: true }] });
      const field = sh.q('input'), list = sh.q('.cx-list');
      const fill = () => { const hits = find(field.value); list.innerHTML = hits.length ? hits.map(c => { const has = P.list.includes(c); return `<button class="cx-pick" data-c="${c}" aria-pressed="${has}" role="listitem">${chip(c)}<span class="cx-id"><b>${c}</b><small>${K.esc(CUR[c].n)}</small></span><small class="cx-where ck-cut">${K.esc(CUR[c].w.split(',')[0])}</small>${has ? K.icon('check') : ''}</button>`; }).join('') : `<p class="ck-p cx-none">No currency called “${K.esc(field.value.trim())}”</p>`; };
      field.addEventListener('input', fill);
      field.addEventListener('keydown', e => { if (e.key === 'Enter') { const first = list.querySelector('.cx-pick'); if (first) { e.preventDefault(); e.stopPropagation(); first.click(); } } });
      list.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; const c = b.dataset.c; if (P.list.includes(c)) { if (P.list.length > 1) removeCur(c); } else addCur(c); fill(); });
      fill(); if (!F.touch) field.focus();
    }

    // ---- the rate day, and fetching
    function when() {
      const b = F.q('.cx-when'); if (!b) return;
      const src = R.src === 'bundled' ? 'built-in' : '';
      b.innerHTML = `${busy ? '<i class="cx-spin"></i>' : K.icon('restart')}<span>Rates ${day(R.date)}${src ? ' · ' + src : ''}${offlineNow ? ' · offline' : ''}</span>`;
      b.setAttribute('aria-label', 'Rates from ' + day(R.date) + (offlineNow ? ', no network' : '') + '. Refresh');
    }
    async function refresh(asked) {
      const now = Date.now();
      if (busy) return;
      if (!asked && !due(R, now, tried)) return;
      if (asked && R.t && now - R.t < 10 * 60e3) { F.flash('Rates are up to date: ' + day(R.date), 1400); return; }
      busy = true; tried = now; try { localStorage.setItem(RKEY + '-tried', String(now)); } catch (e) {} when();
      let got = null;
      for (const [url, kind] of SOURCES) { try { got = read(await getJSON(url), kind); if (got) break; } catch (e) {} }
      busy = false;
      if (!F.open) return;
      if (got && !newer(R, got)) { R = Object.assign({}, R, { t: Date.now() }); keepRates(R); offlineNow = false; if (asked) F.flash('Rates of ' + day(R.date), 1200); }
      else if (got) { R = blend(R.src === 'bundled' ? BUNDLED : R, got, Date.now(), ''); keepRates(R); offlineNow = false; if (P.tab === 'rows') rows(); else draw(); if (asked) F.flash('Rates of ' + day(R.date), 1200); }
      else { offlineNow = true; if (asked) F.flash(navigator.onLine === false ? 'No network: the rates of ' + day(R.date) + ' stay' : 'No rates right now: the ones of ' + day(R.date) + ' stay', 2000); }
      when();
    }

    // ---- the trip card
    function pair(page, then) {
      const others = P.list.filter(c => c !== P.on);
      if (!others.length) { page.innerHTML = '<div class="ck-empty">Add a second currency to compare</div>'; return false; }
      if (!others.includes(P.to)) P.to = others[0];
      page.insertAdjacentHTML('beforeend', `<div class="cx-pair"><button class="cx-side" data-p="on" aria-label="From ${P.on}, change">${chip(P.on)}<b>${P.on}</b></button><button class="ck-b bare sq" data-p="swap" aria-label="Swap">${K.icon('swap')}</button><button class="cx-side" data-p="to" aria-label="To ${P.to}, change">${chip(P.to)}<b>${P.to}</b></button></div>`);
      page.querySelector('.cx-pair').addEventListener('click', e => {
        const b = e.target.closest('[data-p]'); if (!b) return;
        if (b.dataset.p === 'swap') { const a = P.on; P.on = P.to; P.to = a; P.expr = '1'; fresh = true; save('on', 'to', 'expr'); draw(); F.play('flip'); return; }
        const which = b.dataset.p;
        F.menu(b, P.list.filter(c => c !== (which === 'on' ? P.to : P.on)).map(c => ({ label: c + ' · ' + CUR[c].n, on: c === P[which], run: () => { P[which] = c; save(which); draw(); } })));
      });
      return then();
    }
    function tripPage(page) {
      pair(page, () => {
        const t = trip(P.on, P.to, R.rates); if (!t) return;
        const tbl = (rowsT, a, b) => `<table class="cx-trip"><thead><tr><th>${a}</th><th>${b}</th></tr></thead><tbody>${rowsT.map(r => `<tr><td>${r[0].toLocaleString(LOC)}</td><td>${fmt(r[1], b)}</td></tr>`).join('')}</tbody></table>`;
        page.insertAdjacentHTML('beforeend', `<div class="ck-scroll cx-tripbox"><div class="cx-tables">${tbl(t.there, P.on, P.to)}${tbl(t.back, P.to, P.on)}</div><p class="cx-rate">1 ${P.on} = ${fmt(t.rate, P.to)} ${P.to} · ${day(R.date)}</p></div>`);
      });
    }

    // ---- the chart
    const hist = {};
    let chartData = null, scrub = -1;
    function chartPage(page) {
      pair(page, () => {
        page.insertAdjacentHTML('beforeend', `<div class="cx-chead"><div class="cx-cnow"></div></div><div class="ck-stage cx-cbox ck-hold"><canvas aria-hidden="true"></canvas><p class="cx-cmsg" hidden></p></div>`);
        const seg = K.seg({ cls: 'cx-range', label: 'Range', value: P.range, options: Object.keys(RANGES).map(r => [r, r]), onChange: v => { P.range = v; save('range'); loadChart(); } });
        page.querySelector('.cx-chead').append(seg);
        F.off(K.drag(page.querySelector('.cx-cbox'), { move: p => scrubAt(p.x), down: p => { scrubAt(p.x); }, up: () => { scrub = -1; paintChart(); }, cancel: () => { scrub = -1; paintChart(); } }));
        loadChart();
      });
    }
    async function loadChart() {
      const from = P.on, to = P.to, range = P.range, key = from + to + range, msg = F.q('.cx-cmsg');
      chartData = null; scrub = -1;
      if (!hasHistory(from, to)) { showMsg('No history for ' + (FRANK_has(from) ? to : from) + ' here'); paintChart(); return; }
      if (hist[key] && Date.now() - hist[key].t < 6 * 3600e3) { chartData = hist[key].s; showMsg(''); paintChart(); return; }
      showMsg('Loading…'); paintChart();
      const end = new Date(), startD = new Date(Date.now() - RANGES[range] * 864e5);
      try {
        const s = series(await getJSON(`https://api.frankfurter.dev/v1/${dayStr(startD)}..${dayStr(end)}?base=${from}&symbols=${to}`, 10000), to);
        if (!F.open || key !== P.on + P.to + P.range) return;
        if (!s) throw new Error('empty');
        hist[key] = { t: Date.now(), s }; chartData = s; showMsg('');
      } catch (e) { if (!F.open || key !== P.on + P.to + P.range) return; showMsg(navigator.onLine === false ? 'The chart needs a network' : 'No chart right now: the history could not be fetched'); }
      paintChart();
      void msg;
    }
    const FRANK_has = c => hasHistory(c, c === 'USD' ? 'EUR' : 'USD');
    function showMsg(t) { const m = F.q('.cx-cmsg'); if (!m) return; m.hidden = !t; m.textContent = t; }
    function scrubAt(x) { if (!chartData) return; const c = F.q('.cx-cbox canvas'), w = c.clientWidth, pad = 8; scrub = K.clamp(Math.round((x - pad) / (w - 2 * pad) * (chartData.length - 1)), 0, chartData.length - 1); paintChart(); }
    function paintChart() {
      const c = F.q('.cx-cbox canvas'), box = F.q('.cx-cbox'), now = F.q('.cx-cnow'); if (!c || !box) return;
      const s = chartData;
      if (now) { if (!s) now.innerHTML = ''; else { const st0 = stats(s), i = scrub >= 0 ? scrub : s.length - 1, ch = st0.change; now.innerHTML = `<b>${fmt(s[i][1], P.to)}</b> <span>${P.to} for 1 ${P.on} · ${day(s[i][0])}</span>${scrub < 0 ? ` <em>${ch >= 0 ? '▲ up' : '▼ down'} ${Math.abs(ch * 100).toFixed(1)}% in ${P.range}</em>` : ''}`; } }
      c.style.width = '0'; c.style.height = '0';                     // measured with the words above in place, and without the old picture
      const w = box.clientWidth, h = box.clientHeight, dpr = Math.min(3, window.devicePixelRatio || 1);
      if (!w || !h) return;
      c.width = w * dpr; c.height = h * dpr; c.style.width = w + 'px'; c.style.height = h + 'px';
      const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
      if (!s) return;
      const css = getComputedStyle(F.root), accent = css.getPropertyValue('--accent').trim() || '#17a3a0', muted = css.getPropertyValue('--text-muted').trim() || '#888', text = css.getPropertyValue('--text').trim() || '#222', line = css.getPropertyValue('--border').trim() || '#ccc';
      const st = stats(s), lo = s[st.lo][1], hi = s[st.hi][1], span = hi - lo || hi * 0.01, top = 26, bot = 26, pad = 8;
      const X = i => pad + i / (s.length - 1) * (w - 2 * pad), Y = v => top + (1 - (v - lo) / span) * (h - top - bot);
      g.strokeStyle = line; g.lineWidth = 1; g.setLineDash([3, 4]); [lo, hi].forEach(v => { g.beginPath(); g.moveTo(pad, Y(v) + 0.5); g.lineTo(w - pad, Y(v) + 0.5); g.stroke(); }); g.setLineDash([]);
      const grad = g.createLinearGradient(0, top, 0, h - bot); grad.addColorStop(0, accent + '33'); grad.addColorStop(1, accent + '00');
      g.beginPath(); s.forEach((x, i) => (i ? g.lineTo(X(i), Y(x[1])) : g.moveTo(X(i), Y(x[1])))); g.lineTo(X(s.length - 1), h - bot); g.lineTo(X(0), h - bot); g.closePath(); g.fillStyle = grad; g.fill();
      g.beginPath(); s.forEach((x, i) => (i ? g.lineTo(X(i), Y(x[1])) : g.moveTo(X(i), Y(x[1])))); g.strokeStyle = accent; g.lineWidth = 2; g.lineJoin = 'round'; g.stroke();
      g.font = '600 12px ' + (css.getPropertyValue('--font-body').trim() || 'sans-serif'); g.fillStyle = muted;
      const tag = (i, above, word) => { const x = X(i), y = Y(s[i][1]), t = word + ' ' + fmt(s[i][1], P.to) + ' · ' + day(s[i][0]), tw = g.measureText(t).width; g.fillStyle = text; g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fill(); g.fillStyle = muted; g.textAlign = 'left'; g.fillText(t, K.clamp(x - tw / 2, pad, w - pad - tw), above ? y - 9 : y + 18); };
      tag(st.hi, true, 'High'); tag(st.lo, false, 'Low');
      const i = scrub >= 0 ? scrub : s.length - 1;
      if (scrub >= 0) { g.strokeStyle = muted; g.lineWidth = 1; g.beginPath(); g.moveTo(X(i) + 0.5, top - 8); g.lineTo(X(i) + 0.5, h - bot + 8); g.stroke(); g.fillStyle = accent; g.beginPath(); g.arc(X(i), Y(s[i][1]), 5, 0, 7); g.fill(); }
    }
    F.onTheme(() => { if (P.tab === 'chart') paintChart(); });

    function keys(k, e) {
      if (P.tab !== 'rows' || editing) return false;
      const map = { '*': '×', x: '×', '/': '÷', '-': '−', '+': '+', '=': '=', Enter: '=', Backspace: '⌫', Delete: 'C', ',': '.', '.': '.' };
      if (/^\d$/.test(k)) { key(k); flashKey(k); return true; }
      if (map[k]) { key(map[k]); flashKey(map[k]); return true; }
      if (k === 'c') { key('C'); return true; }
      if (k === 'ArrowDown' || k === 'ArrowUp') { const i = P.list.indexOf(P.on), n = P.list[K.clamp(i + (k === 'ArrowDown' ? 1 : -1), 0, P.list.length - 1)]; activate(n); return true; }
      if (k === 'c' && e && (e.metaKey || e.ctrlKey)) return false;
      return false;
    }
    function flashKey(k) { const b = F.q(`.cx-k[data-k="${k}"]`); if (!b) return; b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); }

    F.peek = () => ({ list: P.list.slice(), on: P.on, expr: P.expr, to: P.to, tab: P.tab, range: P.range, editing, rates: { date: R.date, src: R.src, t: R.t, n: Object.keys(R.rates).length }, values: P.list.map(c => [c, value(c), fmt(value(c), c)]), offline: offlineNow, chart: chartData && chartData.length, busy });
    draw();
    refresh(false);
    F.on(window, 'online', () => refresh(false));
  }

  Cade.registerWidget({
    name: 'Currency',
    description: 'Type in any currency and see all the others, with a keypad that adds up, a trip card and a chart; works offline',
    icon: '💱',
    tags: 'currency,exchange,money,convert,converter,rates,travel,trip,forex,euro,dollar,yen,pound,abroad',
    open
  });
})();
