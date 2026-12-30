/* Colours follow each party's own flag or symbol, so they stay the same on every page. Unlisted parties get a quiet grey. */
const PARTY_COLOR = {
  INC: '#2196d6', 'INC(I)': '#2196d6', 'INC(O)': '#7d9fbd', 'INC(U)': '#6fb3cf', CONG: '#2196d6', CON: '#2196d6', ICS: '#79b8d6', ICJ: '#79b8d6', BJP: '#f47a20', BJS: '#d9964f', JS: '#d9964f',
  TDP: '#f5c400', YSRCP: '#2258bd', JSP: '#d3212d', PRP: '#2f9e6e', TRS: '#e5508d', BRS: '#e5508d', AIMIM: '#0e6b4f', MBT: '#4f8f6b', NPT: '#7a5aa6', KLP: '#c98b2b', PDF: '#b0442f', STS: '#a96b9a', PP: '#8d7a4a', LSP: '#6d8f3a',
  CPI: '#c4302b', 'CPI(M)': '#a11d1d', 'CPI(ML)': '#6e1a1a', AIFB: '#d2584a', RSP: '#b5483c', JNP: '#3f9b57', 'JNP(S)': '#7cae6b', 'JNP(SC)': '#7cae6b', 'JNP(JP)': '#5fa878', JP: '#3f9b57', BLD: '#2f8f4e', LKD: '#6fa04a', BKD: '#8aa84d', JD: '#1f8a5b', 'JD(U)': '#17704a', 'JD(S)': '#5b9e3d',
  SWA: '#3b6fb6', PSP: '#d6586b', SSP: '#c9485b', SOC: '#e0707f', KMPP: '#b5838d', RRP: '#d8a35d', HMS: '#cf8f3f', SCF: '#4b62b5', RPI: '#4b62b5', PWP: '#a8443a',
  DMK: '#e0281f', AIADMK: '#12924a', 'AIADMK(JL)': '#12924a', TVK: '#8c1d3a', PMK: '#d8b21a', DMDK: '#d9a441', VCK: '#3a4a9f', MDMK: '#a83232', 'TMC(M)': '#4a86c5', AITC: '#1ea35a', BAC: '#5b86a8',
  SP: '#d4202a', BSP: '#2b4fb0', RJD: '#1f7a3f', LJP: '#6a4fa3', LJPRV: '#6a4fa3', RLD: '#4d9a3f', 'AD(S)': '#d9764a', AD: '#d9764a', JMM: '#2f7d4a', JVM: '#5c9a86', AJSU: '#7a8f3a', SAP: '#7fa65a', RLSP: '#4d7fa8', HAM: '#a07040',
  SHS: '#e8641b', 'SS(UBT)': '#d98a5b', NCP: '#2a9d9a', 'NCP(SP)': '#6cbab7', MNS: '#7a5c42', BJD: '#2f8f57', GP: '#a5822f', UC: '#7d8fb5', JHP: '#7d9b4f',
  AAP: '#0b72b5', SAD: '#1d4f91', 'SAD(M)': '#5b7fb0', AKAP: '#1d4f91', ADS: '#5b7fb0', INLD: '#3f8f4f', HVP: '#a98a3a', JJP: '#c9b13a', JKNC: '#c43a4a', PDP: '#2f8a6a',
  AGP: '#3a5fa5', AIUDF: '#2f7a5f', BPF: '#a5863a', UPPL: '#c9a94a', SKM: '#b83a52', SDF: '#e08a3a', NPF: '#4a7fb5', NDPP: '#c98f2b', NPEP: '#b5703a', MNF: '#2f6fb5', ZPM: '#4f9a6a', UDP: '#7a9a4a', MGP: '#c9803a', AINRC: '#d9b13a',
  IUML: '#3a8f4a', KEC: '#c96f4a', 'KC(M)': '#c96f4a', KC: '#c96f4a', IND: '#8d8799', NOTA: '#b9b4c2'
};
const PARTY_NAME = {
  TDP: 'Telugu Desam Party', YSRCP: 'YSR Congress Party', JSP: 'Janasena Party', JNP: 'Janata Party', TVK: 'Tamilaga Vettri Kazhagam', BJS: 'Bharatiya Jana Sangh', JS: 'Bharatiya Jana Sangh', SHS: 'Shiv Sena', 'SS(UBT)': 'Shiv Sena (Uddhav Balasaheb Thackeray)', 'NCP(SP)': 'Nationalist Congress Party (Sharadchandra Pawar)', NPT: 'Navodayam Party',
  AIMIM: 'All India Majlis-e-Ittehadul Muslimeen', MGP: 'Maharashtrawadi Gomantak Party', SSP: 'Samyukta Socialist Party', PWP: 'Peasants and Workers Party', NPF: "Naga People's Front", BPF: "Bodoland People's Front", ZPM: "Zoram People's Movement", CONG: 'Indian National Congress', NC: 'National Conference', JHP: 'Jharkhand Party', STS: 'Sampurna Telangana Praja Samithi', IND: 'Independents',
  'INC(I)': 'Indian National Congress (Indira)', 'JNP(SC)': 'Janata Party (Secular), Charan Singh', 'JNP(JP)': 'Janata Party', LJPRV: 'Lok Janshakti Party (Ram Vilas)', LJP: 'Lok Janshakti Party', AIFB: 'All India Forward Bloc', PDP: "Peoples Democratic Party", 'CPI(ML)': 'CPI (Marxist-Leninist) Liberation', 'AIADMK(JL)': 'AIADMK (Jayalalithaa)', GP: 'Ganatantra Parishad', BKD: 'Bharatiya Kranti Dal', AKAP: 'Akali Dal', SAP: 'Samata Party', NND: 'Naga National Democratic Party', JVM: 'Jharkhand Vikas Morcha', INLD: 'Indian National Lok Dal', AD: 'Apna Dal', RPI: 'Republican Party of India', PP: 'Praja Party', PDF: "People's Democratic Front"
};
/* a few flags are too dark to see on the dark page, so they are lifted there */
const LIFT = { INC: '#45b8ea', 'INC(I)': '#45b8ea', CONG: '#45b8ea', CON: '#45b8ea', YSRCP: '#5268ee', 'CPI(M)': '#c9423f', 'CPI(ML)': '#a8413f', TVK: '#bf3f66', 'JD(U)': '#2f9c6c', SAD: '#4579c4', AKAP: '#4579c4', AIMIM: '#2a9470', BSP: '#5577dd', SHS: '#ee7434', LJP: '#8d70cc', LJPRV: '#8d70cc', RJD: '#35a05a', VCK: '#5f70cc', SCF: '#6b80cf', RPI: '#6b80cf', PDF: '#c9604a' };
function colorOf(c) {
  if (LIFT[c] && document.documentElement.dataset.theme === 'dark') return LIFT[c];
  if (PARTY_COLOR[c]) return PARTY_COLOR[c];
  let h = 0; for (const x of c) h = (h * 31 + x.charCodeAt(0)) >>> 0;
  return `hsl(${[262, 210, 24, 150, 330][h % 5]} 9% ${50 + (h >> 4) % 4 * 6}%)`;
}
