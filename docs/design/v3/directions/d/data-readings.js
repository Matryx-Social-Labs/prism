// DATA_READINGS: the audit's three-reading record (colour-map.md §1), so a lens picker with more than one professional
// lens draws from real text. Public API https://api.readprism.news, fetched 2026-12-10 11:12 UTC:
//   /api/v1/events/5cbb9bd5-9077-4917-8a2b-0efd0f30ed86 (the record), /api/v1/lenses (the lens set, in the API's order),
//   /api/v1/events/{id}/brief?lens=reader|cyber|markets&generate=false with one random anonymous session id, as the web
//   asks for an anonymous reader (shared/data.js fetched recordReading the same way). health and policy answer 422 "not served".
// Unedited: fields selected and renamed, no value changed or invented. Counted from the API's own fields: outlets is
// projection.source_count; reports and languages are the record's `sources`; lead is the outlet published first.
// `facts` (machine fields) are left out: they have no reader's words yet (README §4). No quotes: the record's claims are [].
window.DATA_READINGS = {
 "record": {
  "id": "5cbb9bd5-9077-4917-8a2b-0efd0f30ed86",
  "subject": "business.banking",
  "sector": "finance",
  "outlets": 11,
  "reports": 14,
  "languages": [
   "en",
   "hi",
   "ml",
   "mr",
   "te"
  ],
  "latestPublishedAt": "2026-11-26T02:46:59+00:00",
  "firstPublishedAt": "2026-11-23T11:00:00+00:00",
  "lead": "Reserve Bank of India",
  "outletHeadlines": [
   {
    "outlet": "ETCISO",
    "lang": "en",
    "title": "RBI proposes new safeguards for digital payments to protect bank customers from fraud",
    "publishedAt": "2026-11-26T02:46:59+00:00"
   },
   {
    "outlet": "The Economic Times",
    "lang": "en",
    "title": "RBI proposes stricter rules against digital frauds",
    "publishedAt": "2026-11-25T07:35:46+00:00"
   },
   {
    "outlet": "Sakshi",
    "lang": "te",
    "title": "ఆన్‌లైన్‌ బ్యాంకింగ్‌ మోసాలకు ఆర్‌బీఐ అస్త్రం",
    "publishedAt": "2026-11-24T15:40:00+00:00"
   },
   {
    "outlet": "Madhyamam",
    "lang": "ml",
    "title": "ഡിജിറ്റൽ തട്ടിപ്പ് തടയാൻ പുതിയ നീക്കവുമായി റിസർവ് ബാങ്ക്",
    "publishedAt": "2026-11-24T07:59:17+00:00"
   },
   {
    "outlet": "Mathrubhumi",
    "lang": "ml",
    "title": "സുരക്ഷാ സംവിധാനം വിപുലമാക്കി തട്ടിപ്പ് തടയാൻ ആർ.ബി.ഐ; വലിയ ഇടപാടുകൾക്ക് മൂന്നാമതൊരു അനുമതികൂടി",
    "publishedAt": "2026-11-24T07:18:10+00:00"
   },
   {
    "outlet": "Madhyamam",
    "lang": "ml",
    "title": "അക്കൗണ്ട് സുരക്ഷിതമല്ലെന്ന് തോന്നിയാൽ ബാങ്കിനെ വിളിക്കേണ്ട, ഒറ്റ ക്ലിക്കിൽ 'സ്റ്റോപ്പ് സ്വിച്ച്'; ഡിജിറ്റൽ ഇടപാടുകളിൽ വമ്പൻ മാറ്റങ്ങളുമായി ആർ.ബി.ഐ",
    "publishedAt": "2026-11-24T05:03:47+00:00"
   },
   {
    "outlet": "Maharashtra Times",
    "lang": "mr",
    "title": "बँक खात्यावर मर्यादा लागणार? फसवणुक टाळण्यासाठी आरबीआयने आखले नवे नियम, प्रस्तावित बदल",
    "publishedAt": "2026-11-24T03:33:00+00:00"
   },
   {
    "outlet": "The Times of India",
    "lang": "en",
    "title": "RBI proposes trusted approver, stop switch to curb digital fraud",
    "publishedAt": "2026-11-24T00:33:43+00:00"
   },
   {
    "outlet": "Sakshi",
    "lang": "te",
    "title": "డెబిట్‌ లావాదేవీల నిలిపివేతకు ‘స్టాప్‌ స్విచ్‌’",
    "publishedAt": "2026-11-23T23:09:58+00:00"
   },
   {
    "outlet": "Navbharat Times",
    "lang": "hi",
    "title": "बैंक अकाउंट से फ्रॉड का डर होगा खत्म, RBI ला रहा 'Stop Switch' सुविधा, एक क्लिक से रुकेंगे सभी डिजिटल पेमेंट",
    "publishedAt": "2026-11-23T16:39:31+00:00"
   },
   {
    "outlet": "Inc42",
    "lang": "en",
    "title": "RBI Proposes ‘Stop Switch’ To Block Digital Payment Frauds",
    "publishedAt": "2026-11-23T15:51:19+00:00"
   },
   {
    "outlet": "Deccan Chronicle",
    "lang": "en",
    "title": "RBI Proposes ‘Trusted Person’ Approval For Online Fund Transfers",
    "publishedAt": "2026-11-23T15:45:51+00:00"
   },
   {
    "outlet": "NDTV",
    "lang": "en",
    "title": "RBI's New Anti-Fraud Plan: One Switch To Block Every Payment, One Person To Approve Big On",
    "publishedAt": "2026-11-23T13:32:48+00:00"
   },
   {
    "outlet": "Reserve Bank of India",
    "lang": "en",
    "title": "RBI issues Draft Amendment Directions for ‘Preventive Safeguards for Electronic Banking Transactions (EBTs)’",
    "publishedAt": "2026-11-23T11:00:00+00:00"
   }
  ],
  "quotes": [],
  "story": null,
  "availableLenses": [
   "cyber",
   "markets",
   "reader"
  ],
  "readings": [
   {
    "lens": "reader",
    "name": "General reader",
    "text": "The Reserve Bank of India has released draft amendment directions strengthening preventive safeguards for electronic banking transactions, moving to address India's persistent digital payment fraud problem. The proposals include an emergency 'Stop Switch' letting customers instantly halt debit transactions on their accounts, and a 'Trusted Person Mechanism' requiring a second verified approver for high-value transactions. Banks would also face customizable transaction limits, digital channels disabled by default at onboarding unless customers explicitly opt in, and multi-factor authentication for sensitive account and beneficiary changes. Coverage across Indian media in English, Hindi, Telugu, Malayalam and Marathi has been uniformly neutral, treating this as a customer-protection story rather than a contested one. Several outlets also note the drafts would increase banks' liability when customers suffer fraud losses. The drafts are open for consultation before finalization, so details may shift. The practical effect, once finalized, would be that customers can freeze their accounts mid-fraud and that banks bear more responsibility for losses rather than leaving customers to fight disputes alone.",
    "points": [
     "Watch the consultation deadline and RBI's final directions",
     "Watch how banks scope the stop switch and trusted-person approvals",
     "Watch bank liability rules — they shape fraud dispute outcomes",
     "Watch fintech/bank tech vendors positioned to supply these controls"
    ]
   },
   {
    "lens": "cyber",
    "name": "Cybersecurity / GRC",
    "text": "This is a regulatory-driven control uplift for India's banking sector, not a response to a disclosed incident. The draft directions map to recognized control families: account management (default-disabled digital channels with explicit opt-in consent), account and transaction authorization (the Trusted Person Mechanism as second-party approval for high-value payments), identity assurance (MFA required for account modifications and beneficiary additions), and detection/response (mandatory fraud alerts and 24x7 reporting channels, plus the Stop Switch as an emergency containment control analogous to rapid session/account lockdown). Banks with weak customer-channel control implementations will bear the heaviest remediation cost — legacy core banking integrations, payment switch modifications, and mobile/internet banking app changes are the likely engineering pinch points. The liability shift is the sharpest GRC change: banks that cannot demonstrate these preventive controls were in place may face greater loss exposure in fraud disputes. Fintech payment apps and wallet providers operating under RBI oversight should expect parallel expectations. Historically, tighter customer-side controls push fraudsters toward social engineering of the trusted-person step itself — treat that mechanism's design as a new attack surface. Compliance teams should begin gap assessments now rather than waiting for final directions, since the proposals signal regulatory direction regardless of draft-stage details.",
    "points": [
     "Gap-assess core banking for stop-switch and channel opt-in support",
     "Review MFA coverage on beneficiary-add and account-change flows",
     "Plan 24x7 fraud alerting and reporting channel capability",
     "Assess trusted-person mechanism for social-engineering abuse"
    ]
   },
   {
    "lens": "markets",
    "name": "Finance / Trader",
    "text": "This is a regulatory-action catalyst for Indian financials rather than an immediate market-moving event, as draft directions precede a consultation and finalization cycle. The most affected names are private and public sector banks — HDFC Bank, ICICI Bank, SBI and peers — facing implementation costs for stop-switch infrastructure, trusted-person approval workflows, MFA on sensitive changes, and channel onboarding changes. The bank-liability shift is the biggest earnings-relevant element: banks unable to demonstrate compliance with preventive controls could absorb more fraud losses, a direct margin consideration for retail-heavy lenders with large UPI and digital transaction books. Offsetting that, stronger customer protection supports long-term digital payments adoption, which benefits banks' fee income and transaction volumes, so the net direction is likely modestly negative near-term (compliance capex, operational risk) and neutral-to-positive longer-term (trust-driven volume growth). Payment fintechs listed in India and bank technology vendors could see mixed effects: vendors with fraud-prevention and transaction-monitoring products may gain, while payment apps face parallel regulatory expectations. Watch the consultation response tone from the Indian Banks' Association and individual banks — pushback on liability terms would be the clearest signal of material earnings impact.",
    "points": [
     "Track Indian bank stocks (HDFCBANK, ICICIBANK, SBIN) on final directions",
     "Watch Indian Banks' Association consultation response on liability terms",
     "Watch fraud-loss provisioning commentary in banks' quarterly results",
     "Watch bank-tech and fraud-prevention vendors for contract wins"
    ]
   }
  ]
 },
 "lenses": [
  {
   "slug": "cyber",
   "name": "Cybersecurity / GRC",
   "tagline": "CVEs, incidents, and what they mean for your controls"
  },
  {
   "slug": "markets",
   "name": "Finance / Trader",
   "tagline": "What the reports say a story means for listed companies, with tickers and catalysts"
  },
  {
   "slug": "reader",
   "name": "General reader",
   "tagline": "What happened, why it matters, and what the reports leave open"
  }
 ],
 "default": "reader"
};
