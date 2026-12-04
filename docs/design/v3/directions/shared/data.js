// Real records from the public API https://api.readprism.news, pulled 2026-12-04 08:51 UTC (2026-12-04 14:21 IST),
// for the IST day 2026-12-04 (today; the day has an edition's worth).
// Endpoints (GET, no auth): /api/v1/events, /api/v1/feed, /api/v1/languages, /api/v1/lenses, /api/v1/search, /api/v1/sources, /api/v1/trending
//   (events = /api/v1/events/{id}, trending = /api/v1/trending and /api/v1/trending/{slug}).
// recordReading.readings (fetched 09:00 UTC): /api/v1/events/{id}/brief?lens=markets&generate=false, random anonymous session id,
//   as the web asks for an anonymous reader (without the session the API answers 401 "sign in to open this lens").
//   The same record's `readings` in recordKn is [] because /events/{id} withholds lens text from anonymous readers.
// search.entities is []: no public endpoint searches people, organisations or places by query.
// Unedited: fields are selected and renamed, no value is changed or invented. Counted from the API's own fields:
// languages (outlet languages), split (outlets by the API's `origin`), daysRunning (IST days from the first development),
// lead (the outlet whose report was published first), outletsByLanguage (grouped and sorted per spec 06).
// DATA.stress items marked "test": true are test content, not news.
var root = typeof window !== 'undefined' ? window : globalThis;
root.DATA = {
 "pulledAt": "2026-12-04T08:51:51Z",
 "day": "2026-12-04",
 "monitoredOutlets": 41,
 "languagesRead": [
  [
   "en",
   "English"
  ],
  [
   "hi",
   "हिन्दी"
  ],
  [
   "kn",
   "ಕನ್ನಡ"
  ],
  [
   "ur",
   "اردو"
  ],
  [
   "ta",
   "தமிழ்"
  ],
  [
   "te",
   "తెలుగు"
  ],
  [
   "ml",
   "മലയാളം"
  ],
  [
   "mr",
   "मराठी"
  ],
  [
   "bn",
   "বাংলা"
  ],
  [
   "gu",
   "ગુજરાતી"
  ],
  [
   "or",
   "ଓଡ଼ିଆ"
  ],
  [
   "pa",
   "ਪੰਜਾਬੀ"
  ],
  [
   "as",
   "অসমীয়া"
  ]
 ],
 "edition": [
  {
   "id": "25a95033-b05b-4e4a-9c98-f397fdcddca9",
   "sector": "politics",
   "subject": "politics.elections",
   "outlets": 21,
   "languages": [
    "as",
    "en",
    "hi",
    "kn",
    "ml",
    "mr",
    "or",
    "pa",
    "ta",
    "te",
    "ur"
   ],
   "latestPublishedAt": "2026-12-04T08:31:00+00:00",
   "firstPublishedAt": "2026-12-03T20:17:40+00:00",
   "lead": "Amar Ujala",
   "outletHeadlines": [
    {
     "outlet": "Amar Ujala",
     "lang": "hi",
     "title": "पंजाब चुनाव: कैप्टन अमरिंदर बने कांग्रेसी, राहुल बोले-जी आयां नूं!: जाखड़ ने कहा-सम्मान तो आज भी नहीं मिला",
     "publishedAt": "2026-12-03T20:17:40+00:00"
    },
    {
     "outlet": "The Economic Times",
     "lang": "en",
     "title": "Ex-Punjab CM Capt Amarinder Singh rejoins Congress",
     "publishedAt": "2026-12-04T05:59:22+00:00"
    },
    {
     "outlet": "The Indian Express",
     "lang": "en",
     "title": "Capt Amarinder Singh set for Congress return after 5 years, meets Sonia Gandhi in Delhi",
     "publishedAt": "2026-12-04T06:07:12+00:00"
    },
    {
     "outlet": "Maharashtra Times",
     "lang": "mr",
     "title": "मोठी राजकीय घडामोड! माजी मुख्यमंत्र्यांची घरवापसी, कॅप्टन अमरिंदर सिंग पुन्हा काँग्रेसमध्ये प्रवेश करणार",
     "publishedAt": "2026-12-04T06:14:00+00:00"
    },
    {
     "outlet": "Madhyamam",
     "lang": "ml",
     "title": "ബി.ജെ.പി വിട്ട് അമരീന്ദർ സിങ് കോൺഗ്രസിൽ തിരിച്ചെത്തുന്നു",
     "publishedAt": "2026-12-04T06:20:36+00:00"
    },
    {
     "outlet": "Navbharat Times",
     "lang": "hi",
     "title": "पंजाब चुनाव से पहले कैप्टन अमरिंदर सिंह कांग्रेस में करने जा रहे वापसी, बीजेपी को बड़ा झटका",
     "publishedAt": "2026-12-04T06:20:40+00:00"
    },
    {
     "outlet": "Sambad",
     "lang": "or",
     "title": "Captain AmarinderSingh: କଂଗ୍ରେସରେ ଯୋଗଦେ‌ବେ ପଞ୍ଜାବର ପୂର୍ବତନ ମୁଖ୍ୟମନ୍ତ୍ରୀ କ୍ୟାପଟେନ୍ ଅମରିନ୍ଦର ସିଂହ",
     "publishedAt": "2026-12-04T06:29:06+00:00"
    },
    {
     "outlet": "Dharitri",
     "lang": "or",
     "title": "ବାହୁଡ଼ିବେ କ୍ୟାପଟେନ ଅମରିନ୍ଦର ସିଂହ, ପଞ୍ଜାବ ନିର୍ବାଚନ ପୂର୍ବରୁ କଂଗ୍ରେସରେ ଯୋଗଦେବେ, ହେଲାଣି ଆଲୋଚନା",
     "publishedAt": "2026-12-04T06:34:41+00:00"
    },
    {
     "outlet": "Asomiya Pratidin",
     "lang": "as",
     "title": "আজি কংগ্ৰেছত যোগদান কৰিব পঞ্জাৱৰ প্ৰাক্তন মুখ্যমন্ত্ৰী কেপ্টেইন অমৰিন্দৰ সিঙে",
     "publishedAt": "2026-12-04T06:57:12+00:00"
    },
    {
     "outlet": "The Times of India",
     "lang": "en",
     "title": "Homecoming for Captain: Amarinder Singh quits BJP, returns to Congress ahead Punjab polls",
     "publishedAt": "2026-12-04T07:00:03+00:00"
    },
    {
     "outlet": "NDTV",
     "lang": "en",
     "title": "Captain Amarinder Singh Returns To Congress After Five Years Ahead Of Punjab Polls",
     "publishedAt": "2026-12-04T07:23:37+00:00"
    },
    {
     "outlet": "Dinamani",
     "lang": "ta",
     "title": "பாஜகவிலிருந்து விலகி மீண்டும் காங்கிரஸில் இணைந்தார் அமரீந்தர் சிங்!",
     "publishedAt": "2026-12-04T07:28:39+00:00"
    },
    {
     "outlet": "BBC News Punjabi",
     "lang": "pa",
     "title": "ਕੈਪਟਨ ਅਮਰਿੰਦਰ ਸਿੰਘ ਮੁੜ ਕਾਂਗਰਸ 'ਚ ਸ਼ਾਮਿਲ, ਕਦੋਂ-ਕਦੋਂ ਅਤੇ ਕਿਉਂ ਬਦਲੀਆਂ ਪਾਰਟੀਆਂ",
     "publishedAt": "2026-12-04T07:28:42+00:00"
    },
    {
     "outlet": "TV9 Kannada",
     "lang": "kn",
     "title": "Amarinder Singh Joins Congress: ಪಂಜಾಬ್ ಚುನಾವಣೆಗೂ ಮುನ್ನ ಬಿಜೆಪಿ ತೊರೆದು ಮತ್ತೆ ಕಾಂಗ್ರೆಸ್​ಗೆ ಸೇರ್ಪಡೆಯಾದ ಅಮಿರಿಂದರ್ ಸಿಂಗ್",
     "publishedAt": "2026-12-04T07:29:58+00:00"
    },
    {
     "outlet": "The Hindu",
     "lang": "en",
     "title": "Former Punjab CM Captain Amarinder Singh quits BJP, returns to Congress",
     "publishedAt": "2026-12-04T07:33:05+00:00"
    },
    {
     "outlet": "Scroll.in",
     "lang": "en",
     "title": "Punjab: Amarinder Singh rejoins Congress after five years",
     "publishedAt": "2026-12-04T07:37:51+00:00"
    },
    {
     "outlet": "The Hindu BusinessLine",
     "lang": "en",
     "title": "Captain Amarinder Singh quits BJP, returns to Congress ahead of Punjab polls",
     "publishedAt": "2026-12-04T07:40:04+00:00"
    },
    {
     "outlet": "Prajavani",
     "lang": "kn",
     "title": "Punjab: ಚುನಾವಣೆ ಹೊಸ್ತಿಲಲ್ಲಿ ಕ್ಯಾ.ಅಮರಿಂದರ್ ಸಿಂಗ್ ಕಾಂಗ್ರೆಸ್‌ಗೆ ಸೇರ್ಪಡೆ",
     "publishedAt": "2026-12-04T07:52:54+00:00"
    },
    {
     "outlet": "Sakshi",
     "lang": "te",
     "title": "2027 ఎన్నికల్లో పోటీకి దూరం : మాజీ సీఎం సంచలన  ప్రకటన",
     "publishedAt": "2026-12-04T07:55:37+00:00"
    },
    {
     "outlet": "Hindustan Times",
     "lang": "en",
     "title": "‘Welcome home, Captain Sahab’: Rahul Gandhi’s message to Amarinder Singh after he rejoins Congress",
     "publishedAt": "2026-12-04T07:58:32+00:00"
    },
    {
     "outlet": "Qaumi Awaz",
     "lang": "ur",
     "title": "پنجاب انتخاب سے قبل امرندر سنگھ نے بی جے پی چھوڑ کر کانگریس کا دامن تھاما، راہل گاندھی نے کہا ’ویلکم بیک انکل!‘",
     "publishedAt": "2026-12-04T08:12:42+00:00"
    }
   ],
   "story": {
    "slug": "former-punjab-cm-amarinder-singh-meets-rahul-gan-fc3e44",
    "label": "Amarinder Singh returns to Congress party after five years",
    "developments": 5
   },
   "photo": {
    "url": "https://images.indianexpress.com/2025/12/Amarinder.jpg",
    "creditOutlet": "The Indian Express"
   },
   "prismTitle": "Amarinder Singh returns to Congress party after five years",
   "quote": {
    "text": "That is for the Congress to decide",
    "speaker": "Amarinder Singh",
    "role": "former Chief Minister of Punjab",
    "outlet": "Scroll.in",
    "publishedAt": "2026-12-04T07:37:51+00:00",
    "lang": "en"
   }
  },
  {
   "id": "05b2ef3e-568e-4d3c-8af6-b241924774cc",
   "sector": "business",
   "subject": "business.economy",
   "outlets": 19,
   "languages": [
    "en",
    "hi",
    "kn",
    "ml",
    "mr",
    "or",
    "ta",
    "te",
    "ur"
   ],
   "latestPublishedAt": "2026-12-04T06:38:52+00:00",
   "firstPublishedAt": "2026-12-04T04:33:55+00:00",
   "lead": "NDTV",
   "outletHeadlines": [
    {
     "outlet": "NDTV",
     "lang": "en",
     "title": "MPC Raises Repo Rate By 50 Bps To 6% In Stronger Push To Curb Inflation",
     "publishedAt": "2026-12-04T04:33:55+00:00"
    },
    {
     "outlet": "Maharashtra Times",
     "lang": "mr",
     "title": "कर्जदार असाल तर रहा खबरदार; RBI कडून सलग दुसरी व्याज दरवाढ, रेपो रेट अर्धा टक्क्यानं वाढवला, तुमच्या कर्जाचा हप्ता किती वाढणार?",
     "publishedAt": "2026-12-04T04:34:00+00:00"
    },
    {
     "outlet": "The Economic Times",
     "lang": "en",
     "title": "RBI MPC: 50 bps repo hike to 6%; key takeaways",
     "publishedAt": "2026-12-04T04:34:07+00:00"
    },
    {
     "outlet": "Navbharat Times",
     "lang": "hi",
     "title": "रेपो रेट में 50 BPS की भारी बढ़ोतरी, महंगाई डायन को रोकने के लिए RBI ने चलाया ब्रह्मास्त्र, बढ़ जाएगी लोन की किस्त",
     "publishedAt": "2026-12-04T04:34:42+00:00"
    },
    {
     "outlet": "Aaj Tak",
     "lang": "hi",
     "title": "RBI ने रेपो रेट बढ़ाया... अब बढ़ जाएगी आपके होम-कार लोन की EMI!",
     "publishedAt": "2026-12-04T04:34:51+00:00"
    },
    {
     "outlet": "Sakshi",
     "lang": "te",
     "title": "మరోసారి ఆర్‌బీఐ వడ్డీ రేట్ల పెంపు",
     "publishedAt": "2026-12-04T04:35:44+00:00"
    },
    {
     "outlet": "Mathrubhumi",
     "lang": "ml",
     "title": "നിരക്കിൽ വൻ വർധന: ഉയർത്തിയത് അര ശതമാനം, വായ്പാ പലിശ കൂടും, റിപ്പോ 6 ശതമാനമായി",
     "publishedAt": "2026-12-04T04:36:46+00:00"
    },
    {
     "outlet": "Deccan Herald",
     "lang": "en",
     "title": "RBI MPC Meeting: Repo rate hiked by 50 bps to 6%",
     "publishedAt": "2026-12-04T04:38:27+00:00"
    },
    {
     "outlet": "Sambad",
     "lang": "or",
     "title": "Reserve Bank: ମୁଦ୍ରାସ୍ଫୀତି ରୋକିବା ପାଇଁ ଆରବିଆଇ ବ୍ୟବହାର କଲା ବ୍ରହ୍ମାସ୍ତ୍ର!; ଋଣ କିସ୍ତି ହେବ ବୃଦ୍ଧି",
     "publishedAt": "2026-12-04T04:48:37+00:00"
    },
    {
     "outlet": "Dharitri",
     "lang": "or",
     "title": "୫୨ ମାସ ପରେ RBIର ବଡ଼ ଘୋଷଣା: ସାଧାରଣ ଲୋକଙ୍କ ପକେଟ୍‌କୁ ମହଙ୍ଗା ମାଡ଼! ବଢ଼ିବ EMI ବୋଝ",
     "publishedAt": "2026-12-04T04:50:24+00:00"
    },
    {
     "outlet": "Scroll.in",
     "lang": "en",
     "title": "RBI raises repo rate by 50 basis points to 6%",
     "publishedAt": "2026-12-04T04:57:11+00:00"
    },
    {
     "outlet": "TV9 Kannada",
     "lang": "kn",
     "title": "ರೆಪೋ ದರ 50 ಮೂಲಾಂಕಗಳಷ್ಟು ಭರ್ಜರಿ ಏರಿಸಿದ ಆರ್​ಬಿಐ; ಜಿಡಿಪಿ ದರದ ಬಗ್ಗೆ ಹೆಚ್ಚು ಆಶಾದಾಯಕ",
     "publishedAt": "2026-12-04T05:02:19+00:00"
    },
    {
     "outlet": "Dinamani",
     "lang": "ta",
     "title": "ரெப்போ வட்டி விகிதம் 6% ஆக உயர்வு: ரிசர்வ் வங்கி அறிவிப்பு",
     "publishedAt": "2026-12-04T05:03:21+00:00"
    },
    {
     "outlet": "Deccan Chronicle",
     "lang": "en",
     "title": "RBI Hikes Repo Rate By 50 Basis Points To 6 Pc To Tame Inflation",
     "publishedAt": "2026-12-04T05:05:20+00:00"
    },
    {
     "outlet": "The Times of India",
     "lang": "en",
     "title": "RBI bites the bullet; raises repo rate by 50 bps; hikes growth, inflation forecasts",
     "publishedAt": "2026-12-04T05:09:36+00:00"
    },
    {
     "outlet": "Qaumi Awaz",
     "lang": "ur",
     "title": "قرضداروں کو آر بی آئی نے دیا زوردار جھٹکا، ریپو ریٹ 50 بیسس پوائنٹس بڑھانے کا اعلان",
     "publishedAt": "2026-12-04T05:10:00+00:00"
    },
    {
     "outlet": "Madhyamam",
     "lang": "ml",
     "title": "റിപ്പോ നിരക്ക് കൂട്ടി ആർ.ബി.ഐ; വായ്പയെടുത്തവർക്ക് പലിശ നിരക്കുകൾ കുത്തനെ ഉയരും",
     "publishedAt": "2026-12-04T05:10:17+00:00"
    },
    {
     "outlet": "Telangana Today",
     "lang": "en",
     "title": "RBI hikes repo rate by 50 bps to 6pc amid inflation concerns",
     "publishedAt": "2026-12-04T05:18:02+00:00"
    },
    {
     "outlet": "Prajavani",
     "lang": "kn",
     "title": "ರೆಪೊ ದರ ಶೇ 6ರಷ್ಟು ಹೆಚ್ಚಳ; 50 ಮೂಲಾಂಶದಷ್ಟು ಏರಿಕೆ: ಆರ್‌ಬಿಐ",
     "publishedAt": "2026-12-04T05:20:38+00:00"
    }
   ],
   "story": {
    "slug": "rbi-may-begin-rate-hikes-as-rate-cut-cycle-ends-e79c85",
    "label": "RBI increases repo rate causing higher EMI for home and car loans",
    "developments": 98
   },
   "photo": {
    "url": "https://akm-img-a-in.tosshub.com/aajtak/images/story/202612/6b124205c7073-rbi-repo-rate-034639172-16x9.jpg",
    "creditOutlet": "Aaj Tak"
   },
   "prismTitle": "RBI increases repo rate leading to higher loan EMI",
   "quote": {
    "text": "The MPC noted that reining in inflation is the best guarantee of sustainable growth over the medium term",
    "speaker": "Sanjay Malhotra",
    "role": "RBI Governor",
    "outlet": "The Economic Times",
    "publishedAt": "2026-12-04T05:37:10+00:00",
    "lang": "en"
   }
  },
  {
   "id": "9bdb03a0-ba77-447f-bd8a-4dfccbc573b5",
   "sector": "business",
   "subject": "business.companies",
   "outlets": 16,
   "languages": [
    "en",
    "hi",
    "kn",
    "ml",
    "mr",
    "or",
    "ta",
    "te"
   ],
   "latestPublishedAt": "2026-12-03T23:33:39+00:00",
   "firstPublishedAt": "2026-12-03T04:53:20+00:00",
   "lead": "ETtech",
   "outletHeadlines": [
    {
     "outlet": "ETtech",
     "lang": "en",
     "title": "Walmart appoints Rohit Bhagat as Flipkart group CEO",
     "publishedAt": "2026-12-03T04:53:20+00:00"
    },
    {
     "outlet": "Inc42",
     "lang": "en",
     "title": "Flipkart Picks PhonePe Chair Rohit Bhagat To Succeed Kalyan Krishnamurthy",
     "publishedAt": "2026-12-03T04:59:42+00:00"
    },
    {
     "outlet": "Mint",
     "lang": "en",
     "title": "Walmart names Rohit Bhagat as Flipkart CEO",
     "publishedAt": "2026-12-03T05:00:25+00:00"
    },
    {
     "outlet": "NDTV",
     "lang": "en",
     "title": "Who Is Rohit Bhagat? Flipkart Appoints New CEO Effective Late February 2027",
     "publishedAt": "2026-12-03T05:03:22+00:00"
    },
    {
     "outlet": "Entrackr",
     "lang": "en",
     "title": "Flipkart appoints Rohit Bhagat as executive chair and CEO",
     "publishedAt": "2026-12-03T05:11:59+00:00"
    },
    {
     "outlet": "Deccan Herald",
     "lang": "en",
     "title": "Flipkart appoints Rohit Bhagat as new CEO",
     "publishedAt": "2026-12-03T06:01:47+00:00"
    },
    {
     "outlet": "Telangana Today",
     "lang": "en",
     "title": "Flipkart names Rohit Bhagat as new CEO",
     "publishedAt": "2026-12-03T06:11:01+00:00"
    },
    {
     "outlet": "Madhyamam",
     "lang": "ml",
     "title": "ഫ്ലിപ്കാർട്ടിന്റെ പുതിയ ഗ്രൂപ്പ് സി.ഇ.ഒ ആയി രോഹിത് ഭഗത്",
     "publishedAt": "2026-12-03T06:51:32+00:00"
    },
    {
     "outlet": "Dinamani",
     "lang": "ta",
     "title": "ஃபிளிப்கார்ட் புதிய சிஇஓ-வாக ரோஹித் பகத் நியமனம்!",
     "publishedAt": "2026-12-03T07:03:56+00:00"
    },
    {
     "outlet": "TV9 Kannada",
     "lang": "kn",
     "title": "ಫ್ಲಿಪ್​ಕಾರ್ಟ್ ನೂತನ ಸಿಇಒ ಅಗಿ ರೋಹಿತ್ ಭಗತ್ ನೇಮಕ; ಕಲ್ಯಾಣ್ ಕೃಷ್ಣಮೂರ್ತಿ ಅವಧಿ ಡಿ. 4ಕ್ಕೆ ಅಂತ್ಯ",
     "publishedAt": "2026-12-03T07:08:24+00:00"
    },
    {
     "outlet": "MediaNama",
     "lang": "en",
     "title": "Flipkart appoints former BlackRock exec Rohit Bhagat as new CEO",
     "publishedAt": "2026-12-03T09:03:45+00:00"
    },
    {
     "outlet": "Navbharat Times",
     "lang": "hi",
     "title": "कल्याण कृष्णमूर्ति की 13 साल बाद फ्लिपकार्ट से विदाई, रोहित भगत को मिली सीईओ की जिम्मेदारी",
     "publishedAt": "2026-12-03T10:24:48+00:00"
    },
    {
     "outlet": "The Hindu BusinessLine",
     "lang": "en",
     "title": "Flipkart taps financial services veteran Rohit Bhagat to steer growth",
     "publishedAt": "2026-12-03T16:14:13+00:00"
    },
    {
     "outlet": "Maharashtra Times",
     "lang": "mr",
     "title": "फ्लिपकार्टच्या नेतृत्वाचा चेहरा समोर! कंपनीची धुरा नव्या प्रमुखांच्या हाती, कोण आहेत रोहित भगत?",
     "publishedAt": "2026-12-03T16:31:00+00:00"
    },
    {
     "outlet": "Sambad",
     "lang": "or",
     "title": "Flipkart new CEO: ରୋହିତ ଭଗତ ଫ୍ଲିପ୍‌କାର୍ଟର ନୂଆ ସିଇଓ",
     "publishedAt": "2026-12-03T19:30:37+00:00"
    },
    {
     "outlet": "Sakshi",
     "lang": "te",
     "title": "ఫ్లిప్‌కార్ట్‌ కొత్త బాస్‌ రోహిత్‌ భగత్‌",
     "publishedAt": "2026-12-03T23:33:39+00:00"
    }
   ],
   "story": {
    "slug": "flipkart-group-ceo-kalyan-krishnamurthy-likely-t-746fb2",
    "label": "Flipkart CEO Kalyan Krishnamurthy steps down from role",
    "developments": 8
   },
   "photo": {
    "url": "https://www.livemint.com/lm-img/img/2026/12/03/1600x900/logo/2-0-1123618881-Rohit-Bhagat-0_1679701708502_1796273988049_N90V_f3e4a5f1-bdc2-4791-a1d5-fed18f1ddf6c_rF6k.jpg",
    "creditOutlet": "Mint"
   },
   "prismTitle": "Walmart names Rohit Bhagat as Flipkart CEO",
   "quote": {
    "text": "Rohit brings a rare combination of global business leadership and governance experience, strategic perspective and a deep understanding of India’s rapidly evolving digital economy",
    "speaker": "Chris Nicholas",
    "role": "president and CEO of Walmart International",
    "outlet": "Telangana Today",
    "publishedAt": "2026-12-03T06:11:01+00:00",
    "lang": "en"
   }
  },
  {
   "id": "d0428515-0562-45bb-982d-a366b4cd2084",
   "sector": "sports",
   "subject": "sports.cricket",
   "outlets": 15,
   "languages": [
    "en",
    "hi",
    "kn",
    "ml",
    "mr",
    "or",
    "ta",
    "te"
   ],
   "latestPublishedAt": "2026-12-04T07:31:06+00:00",
   "firstPublishedAt": "2026-12-03T15:33:30+00:00",
   "lead": "The Times of India",
   "outletHeadlines": [
    {
     "outlet": "The Times of India",
     "lang": "en",
     "title": "IPL 2027 auction: 282 players to go under the hammer on December 16",
     "publishedAt": "2026-12-03T15:33:30+00:00"
    },
    {
     "outlet": "The Economic Times",
     "lang": "en",
     "title": "IPL 2027 auction: 282 players shortlisted",
     "publishedAt": "2026-12-03T15:43:14+00:00"
    },
    {
     "outlet": "Navbharat Times",
     "lang": "hi",
     "title": "IPL 2027 Auction: 282 खिलाड़ियों की फाइनल लिस्ट जारी, 16 दिसंबर को गोवा में लगेगी बोली, 66 स्लॉट खाली",
     "publishedAt": "2026-12-03T15:45:59+00:00"
    },
    {
     "outlet": "TV9 Kannada",
     "lang": "kn",
     "title": "ಐಪಿಎಲ್ 2027 ಹರಾಜಿಗೆ 282 ಆಟಗಾರರ ಪಟ್ಟಿ ಫೈನಲ್; ಬಾಂಗ್ಲಾ ಆಟಗಾರರಿಗೆ ಬಿಗ್ ಶಾಕ್",
     "publishedAt": "2026-12-03T15:49:48+00:00"
    },
    {
     "outlet": "ESPNcricinfo",
     "lang": "en",
     "title": "IPL 2027 mini-auction - 282 players set to go under the hammer for 66 available slots",
     "publishedAt": "2026-12-03T16:17:48+00:00"
    },
    {
     "outlet": "Aaj Tak",
     "lang": "hi",
     "title": "IPL ऑक्शन में सहवाग के बेटे की एंट्री, 282 खिलाड़ियों की लिस्ट में आया नाम",
     "publishedAt": "2026-12-03T16:20:39+00:00"
    },
    {
     "outlet": "Dharitri",
     "lang": "or",
     "title": "IPL 2027 ନିଲାମରେ ୨୮୨ ଜଣ ଖେଳାଳିଙ୍କ ଉପରେ ଲାଗିବ ବୋଲି, ୨ କୋଟି ଟଙ୍କା ବର୍ଗରେ ଅଛନ୍ତି ୨୫ ଜଣ ଖେଳାଳି",
     "publishedAt": "2026-12-03T16:39:07+00:00"
    },
    {
     "outlet": "Sakshi",
     "lang": "te",
     "title": "ఐపీఎల్‌ 2027 వేలం తుది జాబితా ఖరారు.. బంగ్లాదేశ్‌ ఆటగాళ్లకు నిరాశ",
     "publishedAt": "2026-12-03T16:48:14+00:00"
    },
    {
     "outlet": "Sambad",
     "lang": "or",
     "title": "IPL ନିଲାମୀ ତାଲିକାରେ ବୀରେନ୍ଦ୍ର ସେ‌ହୱାଗଙ୍କ ପୁଅ; ୨୮୨ ଖେଳାଳିଙ୍କ ତାଲିକାରେ ‌ହେଲେ ସାମିଲ",
     "publishedAt": "2026-12-03T16:54:56+00:00"
    },
    {
     "outlet": "Deccan Herald",
     "lang": "en",
     "title": "IPL auction gets its 282, but not a single Bangladesh player makes the cut",
     "publishedAt": "2026-12-03T17:09:01+00:00"
    },
    {
     "outlet": "Maharashtra Times",
     "lang": "mr",
     "title": "IPL 2027 Mini Auction साठी अंतिम यादी जाहीर, 1220 पैकी 282 खेळाडूंवर लागणार बोली, सर्वाधिक बेस प्राईज कुणाची?",
     "publishedAt": "2026-12-03T21:57:00+00:00"
    },
    {
     "outlet": "Prajavani",
     "lang": "kn",
     "title": "ನವದೆಹಲಿ: ಐಪಿಎಲ್ ಹರಾಜು ಪಟ್ಟಿಯಿಂದ ಬಾಂಗ್ಲಾದೇಶ ಆಟಗಾರರು ಹೊರಕ್ಕೆ",
     "publishedAt": "2026-12-04T00:40:00+00:00"
    },
    {
     "outlet": "Mathrubhumi",
     "lang": "ml",
     "title": "ഐപിഎൽ താരലേലം: അന്തിമ പട്ടിക പുറത്ത്, ബെൻ സ്റ്റോക്സും ആര്യവീറും പട്ടികയിൽ",
     "publishedAt": "2026-12-04T03:59:59+00:00"
    },
    {
     "outlet": "Dinamani",
     "lang": "ta",
     "title": "ஐபிஎல் ஏலத்தில் 282 வீரர்கள்! வங்கதேச வீரர்கள் புறக்கணிப்பு!",
     "publishedAt": "2026-12-04T05:54:38+00:00"
    },
    {
     "outlet": "Deccan Chronicle",
     "lang": "en",
     "title": "282 Players Finalised For IPL 2027 Auction, No Bangladesh Players Included",
     "publishedAt": "2026-12-04T07:28:45+00:00"
    }
   ],
   "story": {
    "slug": "ipl-2027-auction-to-be-held-in-goa-in-december-ba87e0",
    "label": "IPL 2027 auction features 282 players in Goa",
    "developments": 49
   },
   "photo": {
    "url": "https://static.toiimg.com/photo/msid-136425347,imgsize-38442.cms",
    "creditOutlet": "The Times of India"
   },
   "prismTitle": "IPL 2027 auction features 282 players in Goa",
   "quote": null
  },
  {
   "id": "5a621b09-615c-470d-8332-f250a1d1b7a4",
   "sector": "politics",
   "subject": "politics.governance",
   "outlets": 13,
   "languages": [
    "en",
    "hi",
    "kn",
    "ml",
    "or",
    "ta",
    "te",
    "ur"
   ],
   "latestPublishedAt": "2026-12-04T08:33:15+00:00",
   "firstPublishedAt": "2026-12-03T16:34:19+00:00",
   "lead": "Navbharat Times",
   "outletHeadlines": [
    {
     "outlet": "Navbharat Times",
     "lang": "hi",
     "title": "क्रॉस वोटिंग के बाद एक्शन में आए लालू प्रसाद यादव, बेटी मीसा समेत तीनों सांसदों को भेजा नोटिस",
     "publishedAt": "2026-12-03T16:34:19+00:00"
    },
    {
     "outlet": "Aaj Tak",
     "lang": "hi",
     "title": "लालू यादव ने बेटी मीसा समेत RJD के तीन सांसदों को भेजा नोटिस, क्रॉस वोटिंग पर मांगा जवाब",
     "publishedAt": "2026-12-03T17:41:18+00:00"
    },
    {
     "outlet": "The Times of India",
     "lang": "en",
     "title": "Cross-voting row: Lalu issues notices to 3 MPs, including daughter Misa Bharti",
     "publishedAt": "2026-12-03T18:23:27+00:00"
    },
    {
     "outlet": "Qaumi Awaz",
     "lang": "ur",
     "title": "لالو یادو نے آر جے ڈی کے تینوں ارکان پارلیمنٹ کو کراس ووٹنگ کے لیے نوٹس جاری کیا",
     "publishedAt": "2026-12-04T02:33:00+00:00"
    },
    {
     "outlet": "NDTV",
     "lang": "en",
     "title": "Lalu Yadav's Notice To Daughter Misa Bharti, 2 RJD MPs Over Cross-Voting",
     "publishedAt": "2026-12-04T02:44:37+00:00"
    },
    {
     "outlet": "Prajavani",
     "lang": "kn",
     "title": "ಅಡ್ಡಮತದಾನ: ಪುತ್ರಿ ಸೇರಿ ಮೂವರು ಆರ್‌ಜೆಡಿ ಸಂಸದರಿಗೆ ಲಾಲು ಪ್ರಸಾದ್ ನೋಟಿಸ್",
     "publishedAt": "2026-12-04T03:22:51+00:00"
    },
    {
     "outlet": "Mathrubhumi",
     "lang": "ml",
     "title": "'പേര് പരസ്യമാകുമെന്ന് കരുതിയില്ല'; RJD എംപിമാർ മാധ്യമങ്ങളെ കണ്ടേക്കും; അതൃപ്തിയുമായി ലാലു, കാരണം കാണിക്കൽ നോട്ടീസ്",
     "publishedAt": "2026-12-04T05:17:44+00:00"
    },
    {
     "outlet": "Hindustan Times",
     "lang": "en",
     "title": "RJD issues notices to 3 of its MPs for violating whip, voting for delimitation-linked bills",
     "publishedAt": "2026-12-04T05:29:44+00:00"
    },
    {
     "outlet": "Malayala Manorama",
     "lang": "ml",
     "title": "ആർജെഡി വോട്ടുമറിക്കൽ: 3 എംപിമാർക്കും ലാലുവിന്റെ നോട്ടിസ്",
     "publishedAt": "2026-12-04T06:24:48+00:00"
    },
    {
     "outlet": "Sakshi",
     "lang": "te",
     "title": "సొంత కూతురికే లాలూ షాక్.. మీసా భారతికి షోకాజ్ నోటీసులు",
     "publishedAt": "2026-12-04T06:34:49+00:00"
    },
    {
     "outlet": "Dinamani",
     "lang": "ta",
     "title": "தொகுதி மறுசீரமைப்பில் மாற்றி வாக்களிப்பு! மகள் மிசா பாரதிக்கு லாலு பிரசாத் நோட்டீஸ்!",
     "publishedAt": "2026-12-04T06:53:56+00:00"
    },
    {
     "outlet": "Sambad",
     "lang": "or",
     "title": "Cross Voting: କ୍ରସ୍ ଭୋଟିଂ ବିବାଦ: ତିନି ସାଂସଦଙ୍କୁ କାରଣ ଦର୍ଶାଅ ନୋଟିସ୍ ଜାରି କଲା ଆରଜେଡି",
     "publishedAt": "2026-12-04T07:00:07+00:00"
    },
    {
     "outlet": "Deccan Herald",
     "lang": "en",
     "title": "Lalu cracks the whip on cross voters; issues show-cause to daughter Misa Bharti and two other RJD MPs",
     "publishedAt": "2026-12-04T08:33:15+00:00"
    }
   ],
   "story": {
    "slug": "government-considers-special-session-of-parliame-9c5bcc",
    "label": "Delimitation Bill passes in Lok Sabha",
    "developments": 1452
   },
   "photo": {
    "url": "https://static.langimg.com/nbt/thumb/136427631/lalu-yadav-with-tejashwi-yadav-in-a-meeting.jpg?imgsize=733538&width=1600&height=900&resizemode=75",
    "creditOutlet": "Navbharat Times"
   },
   "prismTitle": "Lalu Prasad Yadav issues show-cause notice to three MPs over cross-voting",
   "quote": {
    "text": "favoured 33 per cent reservation for women and Prime Minister Narendra Modi has been concerned about women empowerment.",
    "speaker": "Misa Bharti",
    "role": "RJD MP",
    "outlet": "Deccan Herald",
    "publishedAt": "2026-12-04T08:33:15+00:00",
    "lang": "en"
   }
  },
  {
   "id": "bc209ce0-8e06-4fbf-a2d5-af15d20aa4d2",
   "sector": "sports",
   "subject": "sports.cricket",
   "outlets": 12,
   "languages": [
    "en",
    "hi",
    "kn",
    "ml",
    "or"
   ],
   "latestPublishedAt": "2026-12-04T08:41:37+00:00",
   "firstPublishedAt": "2026-12-03T05:39:32+00:00",
   "lead": "The Economic Times",
   "outletHeadlines": [
    {
     "outlet": "The Economic Times",
     "lang": "en",
     "title": "PUMA signs cricket prodigy Vaibhav Sooryavanshi",
     "publishedAt": "2026-12-03T05:39:32+00:00"
    },
    {
     "outlet": "Telangana Today",
     "lang": "en",
     "title": "Vaibhav Sooryavanshi signs landmark multi-year deal with PUMA",
     "publishedAt": "2026-12-03T07:40:01+00:00"
    },
    {
     "outlet": "NDTV",
     "lang": "en",
     "title": "Puma Bets Big On Vaibhav Sooryavanshi 20 Months After Virat Kohli's Exit",
     "publishedAt": "2026-12-03T08:15:24+00:00"
    },
    {
     "outlet": "Deccan Chronicle",
     "lang": "en",
     "title": "Teenage Sensation Vaibhav Sooryavanshi Signs Multi-Year Deal With PUMA",
     "publishedAt": "2026-12-03T09:27:23+00:00"
    },
    {
     "outlet": "Dharitri",
     "lang": "or",
     "title": "ମାତ୍ର ୧୫ ବର୍ଷ ବୟସରେ ବଡ଼ ଡିଲ୍‌ କଲେ ବୈଭବ ସୂର୍ଯ୍ୟବଂଶୀ: କୋହଲିଙ୍କ ପରେ ଏବେ କୋଟି କୋଟି ଟଙ୍କା…",
     "publishedAt": "2026-12-03T10:00:05+00:00"
    },
    {
     "outlet": "Mathrubhumi",
     "lang": "ml",
     "title": "അന്ന് കോലി 300 കോടിയുടെ ഓഫർ നിരസിച്ചു, വൈഭവുമായി പ്യൂമയുടെ പുതിയ കരാർ",
     "publishedAt": "2026-12-03T11:14:57+00:00"
    },
    {
     "outlet": "Madhyamam",
     "lang": "ml",
     "title": "കോഹ്‌ലി പോയി , വൈഭവ് എത്തി; പ്യൂമയുമായി 28 കോടിയുടെ കരാർ",
     "publishedAt": "2026-12-03T11:25:24+00:00"
    },
    {
     "outlet": "TV9 Kannada",
     "lang": "kn",
     "title": "ಕೊಹ್ಲಿ ತಿರಸ್ಕರಿಸಿದ 300 ಕೋಟಿ ರೂ. ಆಫರ್ ಬಳಿಕ PUMA ಜೊತೆ ಕೈಜೋಡಿಸಿದ ವೈಭವ್",
     "publishedAt": "2026-12-03T11:29:45+00:00"
    },
    {
     "outlet": "The Hindu BusinessLine",
     "lang": "en",
     "title": "Puma ropes in Vaibhav Sooryavanshi as brand ambassador in multi-year deal",
     "publishedAt": "2026-12-03T11:31:17+00:00"
    },
    {
     "outlet": "Navbharat Times",
     "lang": "hi",
     "title": "वैभव सूर्यवंशी 15 की उम्र में बन गए ग्लोबल स्टार, इंटरनेशनल ब्रांड के साथ साइन की डील",
     "publishedAt": "2026-12-03T23:30:00+00:00"
    },
    {
     "outlet": "Prajavani",
     "lang": "kn",
     "title": "ಬೆಂಗಳೂರು: ಕ್ರೀಡಾ ಉತ್ಪನ್ನಗಳ ಸಂಸ್ಥೆ ‘ಪೂಮಾ’ ರಾಯಭಾರಿಯಾಗಿ ವೈಭವ್ ಸೂರ್ಯವಂಶಿ ಒಪ್ಪಂದ",
     "publishedAt": "2026-12-04T01:00:00+00:00"
    },
    {
     "outlet": "Sambad",
     "lang": "or",
     "title": "Vaibhav Suryavanshi: ୧୫ ବର୍ଷ ବୟସରେ ତାରକା ହେଲେ ବୈଭବ ସୂର୍ଯ୍ୟବଂଶୀ, ଅନ୍ତର୍ଜାତୀୟ ବ୍ରାଣ୍ଡ ସହିତ କଲେ ଚୁକ୍ତି ସ୍ୱାକ୍ଷର",
     "publishedAt": "2026-12-04T03:56:23+00:00"
    }
   ],
   "story": {
    "slug": "vaibhav-sooryavanshi-signs-landmark-multi-year-d-ac8b1a",
    "label": "Vaibhav Sooryavanshi signs landmark multi-year deal with PUMA",
    "developments": 2
   },
   "photo": {
    "url": "https://media.telanganatoday.com/wp-content/uploads/2026/12/Sooryavanshi.jpg",
    "creditOutlet": "Telangana Today"
   },
   "prismTitle": "Vaibhav Sooryavanshi signs landmark multi-year deal with PUMA",
   "quote": {
    "text": "Cricket holds an unparalleled place in India’s sporting landscape, accounting for 89 per cent of the country’s total sports industry revenue in 2025. As the sport continues to grow in scale and influence, Vaibhav Sooryavanshi represents the kind of rare, fearlessly audacious talent that will shape the next era of sport.",
    "speaker": "Ramprasad Sridharan",
    "role": "Managing Director, PUMA India",
    "outlet": "The Hindu BusinessLine",
    "publishedAt": "2026-12-03T11:31:17+00:00",
    "lang": "en"
   }
  }
 ],
 "chart": [
  {
   "id": "9132623f-5de8-46cf-a0e0-223f7fdb3110",
   "sector": "politics",
   "subject": "politics.governance",
   "outlets": 1,
   "languages": [
    "hi"
   ],
   "latestPublishedAt": "2026-12-03T19:31:47+00:00",
   "firstPublishedAt": "2026-12-03T19:31:47+00:00",
   "lead": "Amar Ujala",
   "outletHeadlines": [
    {
     "outlet": "Amar Ujala",
     "lang": "hi",
     "title": "परिसीमन बिल: क्या इंडिया ब्लॉक से बाहर होंगे राजद, द्रमुक और एनसीपी एसपी, संजय राउत इशारों में क्या बोले?",
     "publishedAt": "2026-12-03T19:31:47+00:00"
    }
   ],
   "story": {
    "slug": "government-considers-special-session-of-parliame-9c5bcc",
    "label": "Delimitation Bill passes in Lok Sabha",
    "developments": 1452
   },
   "photo": {
    "url": "https://staticimg.amarujala.com/assets/images/2025/08/04/shavasana-yabta-sasatha-sajaya-rauta_8140ea660f40b82e30316ee3d2dc2998.jpeg?w=1200&dpr=1.0",
    "creditOutlet": "Amar Ujala"
   },
   "prismTitle": "INDIA bloc faces internal discord over support for Delimitation Bill"
  },
  {
   "id": "0af870d2-6e6a-4aaf-bd55-baf7bac8bea8",
   "sector": "politics",
   "subject": "politics.courts",
   "outlets": 1,
   "languages": [
    "hi"
   ],
   "latestPublishedAt": "2026-12-03T20:15:12+00:00",
   "firstPublishedAt": "2026-12-03T20:15:12+00:00",
   "lead": "Amar Ujala",
   "outletHeadlines": [
    {
     "outlet": "Amar Ujala",
     "lang": "hi",
     "title": "Bihar: अनंत सिंह को 14 दिनों की न्यायिक हिरासत, बेऊर जेल भेजे गए; समर्थन में पहुंचे गायक गुंजन सिंह",
     "publishedAt": "2026-12-03T20:15:12+00:00"
    }
   ],
   "story": {
    "slug": "anant-singh-prepares-for-daughter-s-wedding-in-n-650d41",
    "label": "Anant Singh prepares for grand wedding and thread ceremony in Bihar",
    "developments": 103
   },
   "photo": {
    "url": "https://staticimg.amarujala.com/assets/images/2026/11/29/makama-sa-thall-taka-sayasa-safara-ka-tayara-ma-anata-saha_d893892d7eb5191bb9f3adf236c7114e.jpeg?w=1200&dpr=1.0",
    "creditOutlet": "Amar Ujala"
   },
   "prismTitle": "Anant Singh Sent to 14 Days Judicial Custody in Murder Case"
  },
  {
   "id": "b6db95ec-0c10-446d-8117-a2be7f643742",
   "sector": "other",
   "subject": "civic.crime.property",
   "outlets": 2,
   "languages": [
    "hi"
   ],
   "latestPublishedAt": "2026-12-04T07:39:23+00:00",
   "firstPublishedAt": "2026-12-04T06:53:50+00:00",
   "lead": "Dainik Bhaskar",
   "outletHeadlines": [
    {
     "outlet": "Dainik Bhaskar",
     "lang": "hi",
     "title": "बिहार में बैंक खुलते ही 5.73 करोड़ की डकैती:5 हथियारबंद अपराधी घुसे, मैनेजर-स्टाफ को बंधक बनाया; बैंक SP ऑफिस से 500 मीटर दूर",
     "publishedAt": "2026-12-04T06:53:50+00:00"
    },
    {
     "outlet": "Navbharat Times",
     "lang": "hi",
     "title": "Bank Robbery in Aurangabad: औरंगाबाद के बैंक में 75 लाख की लूट, कैश के साथ लॉकर के गहने भी ले गए लुटेरे",
     "publishedAt": "2026-12-04T07:39:23+00:00"
    }
   ],
   "story": null,
   "photo": {
    "url": "https://static.langimg.com/nbt/thumb/136444870/bank-loot-in-aurangabad.jpg?imgsize=562720&width=1600&height=900&resizemode=75",
    "creditOutlet": "Navbharat Times"
   },
   "prismTitle": "Armed robbers loot 7.5 million from Bank of Maharashtra in Aurangabad"
  },
  {
   "id": "308164b9-c9fe-4638-a040-5369645ece33",
   "sector": "politics",
   "subject": "politics.courts",
   "outlets": 1,
   "languages": [
    "kn"
   ],
   "latestPublishedAt": "2026-12-04T08:02:10+00:00",
   "firstPublishedAt": "2026-12-04T08:02:10+00:00",
   "lead": "Prajavani",
   "outletHeadlines": [
    {
     "outlet": "Prajavani",
     "lang": "kn",
     "title": "ಚಿಕ್ಕಬಳ್ಳಾಪುರ: ತಾಲ್ಲೂಕು ಕಚೇರಿಗಳ ಮೇಲೆ ಲೋಕಾಯುಕ್ತ ಪೊಲೀಸರ ದಾಳಿ",
     "publishedAt": "2026-12-04T08:02:10+00:00"
    }
   ],
   "story": null,
   "photo": {
    "url": "https://cf-images.assettype.com/prajavani/2026-12-04/ktdfnon2/Lokayukta-2.jpeg?w=280",
    "creditOutlet": "Prajavani"
   },
   "prismTitle": "Lokayukta Police Raid Taluk Offices in Chikkaballapura"
  },
  {
   "id": "294e59db-9cd6-4e90-9244-a3c9187eb261",
   "sector": "politics",
   "subject": "politics.protest",
   "outlets": 1,
   "languages": [
    "or"
   ],
   "latestPublishedAt": "2026-12-04T08:30:37+00:00",
   "firstPublishedAt": "2026-12-04T08:30:37+00:00",
   "lead": "Sambad",
   "outletHeadlines": [
    {
     "outlet": "Sambad",
     "lang": "or",
     "title": "Memorandum: ରାଜନୈତିକ ଆକ୍ରୋଶରେ ବଳି ପଡୁଛନ୍ତି କୋଟିଲିଙ୍ଗି ଗ୍ରାମର ଯୁବକ, ସମାଧାନ ପାଇଁ ଜିଲ୍ଲା ପ୍ରଶାସନର ଦ୍ୱାରସ୍ଥ",
     "publishedAt": "2026-12-04T08:30:37+00:00"
    }
   ],
   "story": null,
   "photo": {
    "url": "https://img-cdn.publive.online/fit-in/1280x960/sambad/media/media_files/2026/12/04/whatsapp-image-2026-12-04-13-49-31.jpeg",
    "creditOutlet": "Sambad"
   },
   "prismTitle": "Youths in Kotilingi allege political harassment and seek district intervention"
  },
  {
   "id": "3abb9796-cb9a-4d96-9921-ac23128cb55f",
   "sector": "technology",
   "subject": "tech.ai",
   "outlets": 10,
   "languages": [
    "en",
    "hi",
    "kn"
   ],
   "latestPublishedAt": "2026-12-04T00:40:00+00:00",
   "firstPublishedAt": "2026-12-03T10:31:33+00:00",
   "lead": "Hindustan Times",
   "outletHeadlines": [
    {
     "outlet": "Hindustan Times",
     "lang": "en",
     "title": "Anthropic to set up India lab to apply AI to citizen services, scientific research",
     "publishedAt": "2026-12-03T10:31:33+00:00"
    },
    {
     "outlet": "The Hindu BusinessLine",
     "lang": "en",
     "title": "Anthropic to start applied frontier AI lab in India, to be operational in early 2027",
     "publishedAt": "2026-12-03T11:29:21+00:00"
    },
    {
     "outlet": "Telangana Today",
     "lang": "en",
     "title": "Anthropic plans applied frontier AI lab in India",
     "publishedAt": "2026-12-03T12:00:55+00:00"
    },
    {
     "outlet": "Navbharat Times",
     "lang": "hi",
     "title": "एंथ्रोपिक भारत में खोलेगी नई AI लैब, 2027 में शुरू होगा काम, दावा- आम लोगों की भलाई करना मकसद",
     "publishedAt": "2026-12-03T12:26:16+00:00"
    },
    {
     "outlet": "Deccan Herald",
     "lang": "en",
     "title": "Anthropic plans setting up an applied frontier AI lab in India by early 2027",
     "publishedAt": "2026-12-03T13:10:08+00:00"
    },
    {
     "outlet": "Inc42",
     "lang": "en",
     "title": "Anthropic To Set Up A Frontier AI Lab In India By Early 2027",
     "publishedAt": "2026-12-03T13:49:21+00:00"
    },
    {
     "outlet": "Deccan Chronicle",
     "lang": "en",
     "title": "Anthropic To Set Up Applied Frontier AI Lab in India in Early 2027",
     "publishedAt": "2026-12-03T14:13:07+00:00"
    },
    {
     "outlet": "NDTV",
     "lang": "en",
     "title": "Anthropic Plans To Launch Applied Frontier AI Lab In India By 2027",
     "publishedAt": "2026-12-03T15:23:13+00:00"
    },
    {
     "outlet": "The Times of India",
     "lang": "en",
     "title": "Anthropic to set up first applied AI lab in India",
     "publishedAt": "2026-12-03T20:24:43+00:00"
    },
    {
     "outlet": "Prajavani",
     "lang": "kn",
     "title": "ನವದೆಹಲಿ: ಮುಂದಿನ ವರ್ಷದ ಆರಂಭದಲ್ಲಿ ಅತ್ಯಾಧುನಿಕ ಆಂಥ್ರೋಪಿಕ್ ಎಐ ಪ್ರಯೋಗಾಲಯ ಸ್ಥಾಪನೆ",
     "publishedAt": "2026-12-04T00:40:00+00:00"
    }
   ],
   "story": null,
   "photo": {
    "url": "https://www.hindustantimes.com/ht-img/img/2026/12/03/1600x900/logo/ANTHROPIC-IPO--0_1794796966558_NouW_1794796976527__1796293477135_3WAu_1796293477294_oCmJ_ac531317-7799-4ea7-a4d4-69ae84efb9de_H2er.JPG",
    "creditOutlet": "Hindustan Times"
   },
   "prismTitle": "Anthropic to set up India lab for citizen services and research"
  },
  {
   "id": "3c677f1c-dec0-4e24-8d77-74b9a366b37e",
   "sector": "sports",
   "subject": "sports.cricket",
   "outlets": 10,
   "languages": [
    "en",
    "hi",
    "kn",
    "ml",
    "or",
    "ur"
   ],
   "latestPublishedAt": "2026-12-04T04:32:26+00:00",
   "firstPublishedAt": "2026-12-03T06:16:43+00:00",
   "lead": "TV9 Kannada",
   "outletHeadlines": [
    {
     "outlet": "TV9 Kannada",
     "lang": "kn",
     "title": "IND vs ZIM: ಟೀಮ್ ಇಂಡಿಯಾಗೆ ವಿವಿಎಸ್ ಲಕ್ಷ್ಮಣ್ ಕೋಚ್",
     "publishedAt": "2026-12-03T06:16:43+00:00"
    },
    {
     "outlet": "Dharitri",
     "lang": "or",
     "title": "ଟିମ ଇଣ୍ଡିଆରେ ବଡ଼ ହଲଚଲ, ବଦଳିବେ କୋଚ:  ଗମ୍ଭୀରଙ୍କ ସ୍ଥାନ ନେବେ ଲକ୍ଷ୍ମଣ!",
     "publishedAt": "2026-12-03T07:13:52+00:00"
    },
    {
     "outlet": "NDTV",
     "lang": "en",
     "title": "Gambhir To Miss India's Forthcoming ODI Assignment, Laxman To Take Charge",
     "publishedAt": "2026-12-03T07:14:05+00:00"
    },
    {
     "outlet": "Qaumi Awaz",
     "lang": "ur",
     "title": "وی وی ایس لکشمن پھر بنیں گے ہندوستانی ٹیم کے ہیڈ کوچ!",
     "publishedAt": "2026-12-03T08:50:00+00:00"
    },
    {
     "outlet": "Aaj Tak",
     "lang": "hi",
     "title": "गंभीर के साथ म‍िला एक्स्ट्रा कोच? लक्ष्मण न‍िभाएंगे ये ज‍िम्मेदारी",
     "publishedAt": "2026-12-03T09:03:20+00:00"
    },
    {
     "outlet": "Deccan Chronicle",
     "lang": "en",
     "title": "Laxman To Take Charge of Indian Team For Zimbabwe ODIs As Gambhir Shifts Focus To BGT",
     "publishedAt": "2026-12-03T11:30:40+00:00"
    },
    {
     "outlet": "Navbharat Times",
     "lang": "hi",
     "title": "ऑस्ट्रेलिया को 5-0 से हराएंगे! कोच गंभीर का पूरा ध्यान टेस्ट पर, लक्ष्मण को दी जिम्बाब्वे के खिलाफ वनडे सीरीज की जिम्मेदारी",
     "publishedAt": "2026-12-03T14:53:05+00:00"
    },
    {
     "outlet": "Prajavani",
     "lang": "kn",
     "title": "ಜಿಂಬಾಬ್ವೆ ವಿರುದ್ಧದ ಏಕದಿನ ಸರಣಿ: ಭಾರತ ಕ್ರಿಕೆಟ್ ತಂಡಕ್ಕೆ ವಿವಿಎಸ್ ಲಕ್ಷ್ಮಣ್ ಕೋಚ್",
     "publishedAt": "2026-12-04T01:00:00+00:00"
    },
    {
     "outlet": "Mathrubhumi",
     "lang": "ml",
     "title": "ഗംഭീറിന് ഇടവേള നൽകും, സിംബാബ്‌വേ പരമ്പരയിൽ ലക്ഷ്മൺ ഇന്ത്യൻ കോച്ച്",
     "publishedAt": "2026-12-04T02:31:37+00:00"
    },
    {
     "outlet": "Madhyamam",
     "lang": "ml",
     "title": "ഗൗതം ഗംഭീർ മാറിനിൽക്കുന്നു! സിംബാബ്‌വെയ്‌ക്കെതിരായ ഏകദിന പരമ്പരയിൽ ഇന്ത്യയെ പരിശീലിപ്പിക്കാൻ വി.വി.എസ് ലക്ഷ്മൺ",
     "publishedAt": "2026-12-04T04:32:26+00:00"
    }
   ],
   "story": {
    "slug": "vvs-laxman-to-serve-as-indian-head-coach-for-zim-1c1ae6",
    "label": "VVS Laxman appointed as India interim coach for Zimbabwe ODI series",
    "developments": 2
   },
   "photo": {
    "url": "https://images.tv9kannada.com/wp-content/uploads/2026/12/vvs-laxman-1.jpg",
    "creditOutlet": "TV9 Kannada"
   },
   "prismTitle": "VVS Laxman appointed as India interim coach for Zimbabwe ODI series"
  },
  {
   "id": "5d386796-9459-441f-b871-7a07295339c1",
   "sector": "other",
   "subject": "civic.crime.violent",
   "outlets": 10,
   "languages": [
    "en",
    "hi",
    "kn",
    "ml"
   ],
   "latestPublishedAt": "2026-12-04T07:16:10+00:00",
   "firstPublishedAt": "2026-12-03T16:08:09+00:00",
   "lead": "The Hindu",
   "outletHeadlines": [
    {
     "outlet": "The Hindu",
     "lang": "en",
     "title": "Woman creates ruckus at Marathahalli bank, assaults cop; ASI suspended for grabbing her hair",
     "publishedAt": "2026-12-03T16:08:09+00:00"
    },
    {
     "outlet": "The Times of India",
     "lang": "en",
     "title": "Bengaluru ASI suspended after viral video shows him grabbing woman by hair at bank",
     "publishedAt": "2026-12-03T16:15:23+00:00"
    },
    {
     "outlet": "NDTV",
     "lang": "en",
     "title": "Bengaluru Cop Holds Woman By Hair In Viral Video, She Had Bitten An Officer",
     "publishedAt": "2026-12-03T18:02:46+00:00"
    },
    {
     "outlet": "Deccan Herald",
     "lang": "en",
     "title": "Bengaluru: ASI suspended for pulling hair of woman who created ruckus in bank",
     "publishedAt": "2026-12-03T19:31:30+00:00"
    },
    {
     "outlet": "Navbharat Times",
     "lang": "hi",
     "title": "बेंगलुरु में महिला ने पुलिसकर्मी को गालियां दी, दांतों से काटा, ASI ने गुस्से में बालों से पकड़ा, हो गया सस्पेंड",
     "publishedAt": "2026-12-04T03:55:18+00:00"
    },
    {
     "outlet": "TV9 Kannada",
     "lang": "kn",
     "title": "ಬೆಂಗಳೂರು ಖಾಸಗಿ ಬ್ಯಾಂಕ್​ನಲ್ಲಿ ಯುವತಿ ರಂಪಾಟ: ಜುಟ್ಟುಹಿಡಿದು ಎಳೆದಿದ್ದ ಎಎಸ್​ಐ ಅಮಾನತು, ಆಕೆಯ ವಿರುದ್ಧವೂ ಕೇಸ್",
     "publishedAt": "2026-12-04T04:10:54+00:00"
    },
    {
     "outlet": "Madhyamam",
     "lang": "ml",
     "title": "ബാങ്കിലെ തർക്കത്തിനിടെ യുവതിയുടെ മുടിയിൽ പിടിച്ചുവലിച്ച വീഡിയോ വൈറൽ ; ബംഗളൂരുവിൽ പൊലീസുകാരന് സസ്പെൻഷൻ",
     "publishedAt": "2026-12-04T05:56:05+00:00"
    },
    {
     "outlet": "Aaj Tak",
     "lang": "hi",
     "title": "महिला की पुलिस से बहस, ASI ने बाल पकड़कर खींचा! Video वायरल",
     "publishedAt": "2026-12-04T06:22:27+00:00"
    },
    {
     "outlet": "Deccan Chronicle",
     "lang": "en",
     "title": "Bengaluru Cop Suspended For Grabbing Woman by Hair in AECS Layout",
     "publishedAt": "2026-12-04T06:32:53+00:00"
    },
    {
     "outlet": "Amar Ujala",
     "lang": "hi",
     "title": "कर्नाटक: बाल खींचने वाला एएसआई निलंबित, बैंक की शिकायत पर महिला के खिलाफ एफआईआर; क्या है पूरा मामला?",
     "publishedAt": "2026-12-04T07:16:10+00:00"
    }
   ],
   "story": null,
   "photo": {
    "url": "https://static.toiimg.com/photo/msid-136427034,imgsize-17827057.cms",
    "creditOutlet": "The Times of India"
   },
   "prismTitle": "Woman creates ruckus at bank and assaults cop; ASI suspended"
  },
  {
   "id": "0380fb6f-1de1-49f3-8212-e96e04a9d6aa",
   "sector": "politics",
   "subject": "politics.courts",
   "outlets": 10,
   "languages": [
    "en",
    "hi",
    "kn",
    "ml"
   ],
   "latestPublishedAt": "2026-12-04T08:03:53+00:00",
   "firstPublishedAt": "2026-12-03T06:35:42+00:00",
   "lead": "Amar Ujala",
   "outletHeadlines": [
    {
     "outlet": "Amar Ujala",
     "lang": "hi",
     "title": "रामायण: फिल्म पर धार्मिक ग्रंथ से छेड़छाड़ के आरोप, SC ने बैन लगाने की मांग वाली याचिका पर सुनाया बड़ा फैसला",
     "publishedAt": "2026-12-03T06:35:42+00:00"
    },
    {
     "outlet": "NDTV",
     "lang": "en",
     "title": "Supreme Court Rejects Plea Alleging Ramayana Distorts the Epic",
     "publishedAt": "2026-12-03T06:36:23+00:00"
    },
    {
     "outlet": "The Hindu",
     "lang": "en",
     "title": "Supreme Court dismisses plea seeking to suspend certification of movie 'Ramayana: Rise of a Legend'",
     "publishedAt": "2026-12-03T07:43:47+00:00"
    },
    {
     "outlet": "Deccan Chronicle",
     "lang": "en",
     "title": "SC Dismisses Plea Seeking Revocation of ‘Ramayana’ Film Certification",
     "publishedAt": "2026-12-03T07:49:11+00:00"
    },
    {
     "outlet": "Deccan Herald",
     "lang": "en",
     "title": "Supreme Court dismisses plea seeking to suspend certification of movie 'Ramayana: Rise of a Legend'",
     "publishedAt": "2026-12-03T07:51:07+00:00"
    },
    {
     "outlet": "Madhyamam",
     "lang": "ml",
     "title": "‘രാമായണ’ സിനിമക്കെതിരായ ഹരജി തള്ളി സുപ്രിംകോടതി; ഇതിഹാസത്തെ വളച്ചൊടിച്ചെന്ന വാദം അംഗീകരിച്ചില്ല",
     "publishedAt": "2026-12-03T08:57:35+00:00"
    },
    {
     "outlet": "TV9 Kannada",
     "lang": "kn",
     "title": "‘ರಾಮಾಯಣ’ ಸಿನಿಮಾ ನಿಷೇಧ ಕೋರಿ ಸಲ್ಲಿಸಿದ್ದ ಅರ್ಜಿ ವಜಾ",
     "publishedAt": "2026-12-03T09:42:02+00:00"
    },
    {
     "outlet": "The Hindu BusinessLine",
     "lang": "en",
     "title": "SC refuses to entertain plea alleging ‘Ramayana’ film distorts Valmiki’s epic",
     "publishedAt": "2026-12-03T13:27:23+00:00"
    },
    {
     "outlet": "Mathrubhumi",
     "lang": "ml",
     "title": "‘രാമായണ’യുടെ സെൻസർ സർട്ടിഫിക്കറ്റ് റദ്ദാക്കണമെന്ന ഹർജി; തള്ളി സുപ്രീംകോടതി",
     "publishedAt": "2026-12-04T03:24:14+00:00"
    },
    {
     "outlet": "Mint",
     "lang": "en",
     "title": "‘Ravana shown as messiah, Shurpanakha, Sita’: Supreme Court throws out plea to revoke CBFC certification for Ramayana 1",
     "publishedAt": "2026-12-04T08:03:53+00:00"
    }
   ],
   "story": {
    "slug": "ramayana-film-makers-reveal-new-character-poster-f31956",
    "label": "Supreme Court Rejects Plea Challenging Release of Ramayana Film",
    "developments": 144
   },
   "photo": {
    "url": "https://staticimg.amarujala.com/assets/images/2026/12/03/ramayanae_221891d843b75f37cdb956ee17e81606.jpeg?w=1200&dpr=1.0",
    "creditOutlet": "Amar Ujala"
   },
   "prismTitle": "Supreme Court Rejects Plea Alleging Ramayana Distorts the Epic"
  },
  {
   "id": "2cfcbf88-2c2d-4d73-9118-42494b74aff2",
   "sector": "politics",
   "subject": "politics.conflict",
   "outlets": 9,
   "languages": [
    "en",
    "hi",
    "kn",
    "ml",
    "or"
   ],
   "latestPublishedAt": "2026-12-04T08:46:03+00:00",
   "firstPublishedAt": "2026-12-03T06:28:01+00:00",
   "lead": "Amar Ujala",
   "outletHeadlines": [
    {
     "outlet": "Amar Ujala",
     "lang": "hi",
     "title": "सऊदी में सैन्य ठिकाने पर हमला: सीरियाई नौसेना कमांडर समेत चार की मौत; किसने ली जिम्मेदारी?",
     "publishedAt": "2026-12-03T06:28:01+00:00"
    },
    {
     "outlet": "Aaj Tak",
     "lang": "hi",
     "title": "सऊदी अरब के सैन्य ठिकाने पर हूती हमला, 4 सीरियाई सैनिकों की गई जान",
     "publishedAt": "2026-12-03T15:46:01+00:00"
    },
    {
     "outlet": "Deccan Chronicle",
     "lang": "en",
     "title": "Navy Commander Among 4 Syrian Officers Killed in Houthi Attack in Saudi Arabia",
     "publishedAt": "2026-12-03T17:20:10+00:00"
    },
    {
     "outlet": "Mathrubhumi",
     "lang": "ml",
     "title": "സൗദി അറേബ്യയിൽ സൈനികാഭ്യാസത്തിനിടെ അപകടം; സിറിയൻ വ്യോമസേനാ മേധാവി ഉൾപ്പടെ നാല് സിറിയൻ സൈനികർ കൊല്ലപ്പെട്ടു",
     "publishedAt": "2026-12-03T18:19:45+00:00"
    },
    {
     "outlet": "Malayala Manorama",
     "lang": "ml",
     "title": "സൗദി സേനാത്താവളത്തിൽ ഹൂതി മിസൈൽ; 4 സിറിയൻ സൈനികർ കൊല്ലപ്പെട്ടു",
     "publishedAt": "2026-12-03T20:06:34+00:00"
    },
    {
     "outlet": "Prajavani",
     "lang": "kn",
     "title": "ಸೌದಿ ಅರೇಬಿಯಾ: ಹೂಥಿ ಬಂಡುಕೋರರ ದಾಳಿಗೆ ಸಿರಿಯಾದ ನಾಲ್ವರು ಸೈನಿಕರ ಸಾವು",
     "publishedAt": "2026-12-04T00:40:00+00:00"
    },
    {
     "outlet": "Navbharat Times",
     "lang": "hi",
     "title": "हूती हमले में सीरिया के नेवी चीफ समेत 4 की मौत, यमन के विद्रोहियों ने सऊदी नेवल बेस को बनाया निशाना",
     "publishedAt": "2026-12-04T02:14:14+00:00"
    },
    {
     "outlet": "Sambad",
     "lang": "or",
     "title": "Attack: ହୁତି ବିଦ୍ରୋହୀଙ୍କ ଆକ୍ରମଣରେ ସିରିଆର ନୌସେନା ମୁଖ୍ୟଙ୍କ ସମେତ ୪ଜଣଙ୍କ ମୃତ୍ୟୁ",
     "publishedAt": "2026-12-04T03:17:21+00:00"
    },
    {
     "outlet": "Madhyamam",
     "lang": "ml",
     "title": "സൗദിയിൽ ഹൂതി ആക്രമണം; സിറിയൻ നാവിക മേധാവി ഉൾപ്പടെ നാല് സൈനികർ കൊല്ലപ്പെട്ടു",
     "publishedAt": "2026-12-04T04:32:40+00:00"
    }
   ],
   "story": {
    "slug": "the-iran-war-2974be",
    "label": "The Iran war",
    "developments": 2021
   },
   "photo": {
    "url": "https://akm-img-a-in.tosshub.com/aajtak/images/story/202612/6b118e8e405e2-at-least-4-syrian-military-personnel-killed-in-houthi-attack-in-saudi-arabia--officials-say-034516924-16x9.jpeg",
    "creditOutlet": "Aaj Tak"
   },
   "prismTitle": "Four Syrian soldiers killed at military base in Saudi Arabia"
  },
  {
   "id": "da3e7d9b-cb06-439f-a86f-e353a164d01c",
   "sector": "science",
   "subject": "health.climate",
   "outlets": 8,
   "languages": [
    "en",
    "hi",
    "ml",
    "mr",
    "or"
   ],
   "latestPublishedAt": "2026-12-04T04:39:00+00:00",
   "firstPublishedAt": "2026-12-03T08:32:37+00:00",
   "lead": "Aaj Tak",
   "outletHeadlines": [
    {
     "outlet": "Aaj Tak",
     "lang": "hi",
     "title": "2027 में भी झुलसाएगा अल-नीनो, 4.9 करोड़ लोगों को होगी खाने की दिक्कत",
     "publishedAt": "2026-12-03T08:32:37+00:00"
    },
    {
     "outlet": "The Indian Express",
     "lang": "en",
     "title": "El Niño to persist till March 2027; world becoming ‘planetary pressure cooker’",
     "publishedAt": "2026-12-03T11:11:24+00:00"
    },
    {
     "outlet": "Scroll.in",
     "lang": "en",
     "title": "Record-breaking El Niño to last through March, increasing risk of extreme weather: UN agency",
     "publishedAt": "2026-12-03T15:07:21+00:00"
    },
    {
     "outlet": "Navbharat Times",
     "lang": "hi",
     "title": "El Nino Update: भीषण गर्मी, बाढ़-सूखे के लिए रहें तैयार, मार्च 2027 तक बना रहेगा सुपर अल नीनो का असर",
     "publishedAt": "2026-12-03T16:12:26+00:00"
    },
    {
     "outlet": "Dharitri",
     "lang": "or",
     "title": "ଆସନ୍ତା ବର୍ଷ ମାର୍ଚ୍ଚ ପର୍ଯ୍ୟନ୍ତ ଜାରି ରହିବ ଏଲ ନିନୋ, ପ୍ରବଳ ଗରମ ସହ ବର୍ଷା ହେବାର ଧାରାରେ ଆଣିବ ପରିବର୍ତ୍ତନ",
     "publishedAt": "2026-12-03T16:29:20+00:00"
    },
    {
     "outlet": "Deccan Chronicle",
     "lang": "en",
     "title": "Supersized El Niño To Persist Into 2027, Prolonging Extreme Weather Risk, WMO Says",
     "publishedAt": "2026-12-03T18:31:27+00:00"
    },
    {
     "outlet": "Madhyamam",
     "lang": "ml",
     "title": "ചരിത്രത്തിലെ ഏറ്റവും ശക്തമായ എൽ നിനോ; 2027ലും കടുത്ത ചൂടിന് സാധ്യതയെന്ന് യു.എൻ മുന്നറിയിപ്പ്",
     "publishedAt": "2026-12-04T04:14:43+00:00"
    },
    {
     "outlet": "Maharashtra Times",
     "lang": "mr",
     "title": "येत्या वर्षात El Nino आणखीन तीव्र होणार, WMO चे संकेत! देशाच्या अर्थव्यवस्थेवर होणारे परिणाम जाणून आधीच सावध व्हा!",
     "publishedAt": "2026-12-04T04:39:00+00:00"
    }
   ],
   "story": {
    "slug": "intensifying-el-nino-to-persist-until-march-2027-82b3a2",
    "label": "Powerful El Niño to continue in 2027 causing food insecurity",
    "developments": 11
   },
   "photo": {
    "url": "https://akm-img-a-in.tosshub.com/aajtak/images/story/202612/6b11276874832-2027-climate-crisis-032511160-16x9.jpg",
    "creditOutlet": "Aaj Tak"
   },
   "prismTitle": "Powerful El Niño to continue in 2027 causing food insecurity"
  },
  {
   "id": "fb215723-c92d-4999-b560-b8ef6b5ca3c3",
   "sector": "politics",
   "subject": "politics",
   "outlets": 8,
   "languages": [
    "en",
    "hi",
    "ml",
    "or",
    "ur"
   ],
   "latestPublishedAt": "2026-12-04T07:12:31+00:00",
   "firstPublishedAt": "2026-12-03T02:03:50+00:00",
   "lead": "Amar Ujala",
   "outletHeadlines": [
    {
     "outlet": "Amar Ujala",
     "lang": "hi",
     "title": "फहाद अहमद के इस्तीफे पर भावुक हुईं स्वरा भास्कर, बोलीं- राबू बड़ी होकर अपने पिता की ईमानदारी पर गर्व करेगी",
     "publishedAt": "2026-12-03T02:03:50+00:00"
    },
    {
     "outlet": "NDTV",
     "lang": "en",
     "title": "Another Setback For Sharad Pawar? Swara Bhaskar's Husband Fahad Ahmad Quits NCP (SP)",
     "publishedAt": "2026-12-03T10:25:08+00:00"
    },
    {
     "outlet": "Navbharat Times",
     "lang": "hi",
     "title": "स्वरा भास्कर के पति फहाद अहमद ने छोड़ी शरद पवार की एनसीपी,  अखिलेश यादव का साथ छोड़कर हुए थे शामिल",
     "publishedAt": "2026-12-03T10:41:28+00:00"
    },
    {
     "outlet": "Hindustan Times",
     "lang": "en",
     "title": "Fahad Ahmad quits NCP-SP over party's delimitation support, wife Swara Bhasker lauds move",
     "publishedAt": "2026-12-03T10:42:55+00:00"
    },
    {
     "outlet": "Aaj Tak",
     "lang": "hi",
     "title": "पति फहाद का NCP से इस्तीफा, भावुक स्वरा बोलीं- बेटी को गर्व होगा",
     "publishedAt": "2026-12-03T12:30:55+00:00"
    },
    {
     "outlet": "Dharitri",
     "lang": "or",
     "title": "ଦଳରୁ ଇସ୍ତଫା ଦେଲେ ସ୍ବରା ଭାସ୍କରଙ୍କ ସ୍ବାମୀ ଫହାଦ ଅହମ୍ମଦ, ସୀମା ପୁନଃ ନିର୍ଦ୍ଧାରଣ ବିଲ୍‌କୁ ବିରୋଧ କରି ନେଲେ ବଡ଼ ନିଷ୍ପତ୍ତି",
     "publishedAt": "2026-12-03T12:46:08+00:00"
    },
    {
     "outlet": "Qaumi Awaz",
     "lang": "ur",
     "title": "’مجھے آپ پر فخر ہے‘، فہد احمد کے این سی پی ایس پی سے استعفیٰ پر اہلیہ سوارا بھاسکر کا بیان",
     "publishedAt": "2026-12-03T16:10:00+00:00"
    },
    {
     "outlet": "Mathrubhumi",
     "lang": "ml",
     "title": "പവാറിന്റെ എൻസിപിയിൽനിന്ന് ഭർത്താവിന്റെ രാജി; അഭിമാനമെന്ന് നടി സ്വര ഭാസ്‌കർ",
     "publishedAt": "2026-12-04T07:12:31+00:00"
    }
   ],
   "story": {
    "slug": "government-considers-special-session-of-parliame-9c5bcc",
    "label": "Delimitation Bill passes in Lok Sabha",
    "developments": 1452
   },
   "photo": {
    "url": "https://static.langimg.com/nbt/thumb/136413989/swara-bhaskar-husband-fahad-ahmad-resigned.jpg?imgsize=181637&width=1600&height=900&resizemode=75",
    "creditOutlet": "Navbharat Times"
   },
   "prismTitle": "Fahad Ahmad resigns from Sharad Pawar's Nationalist Congress Party"
  },
  {
   "id": "91755843-f617-4bfb-8703-0c47fe0e8d66",
   "sector": "politics",
   "subject": "politics.conflict",
   "outlets": 8,
   "languages": [
    "en",
    "hi",
    "kn",
    "ml"
   ],
   "latestPublishedAt": "2026-12-04T08:07:18+00:00",
   "firstPublishedAt": "2026-12-01T09:03:06+00:00",
   "lead": "Dainik Bhaskar",
   "outletHeadlines": [
    {
     "outlet": "Dainik Bhaskar",
     "lang": "hi",
     "title": "भारत से 7300 करोड़ की ब्रह्मोस मिसाइलें खरीदेगा UAE:अगले साल हो सकती है डील; अमेरिकी हथियारों पर निर्भरता कम करना चाहता है",
     "publishedAt": "2026-12-01T09:03:06+00:00"
    },
    {
     "outlet": "The Hindu BusinessLine",
     "lang": "en",
     "title": "UAE in advanced talks to buy $800 million BrahMos missile system from India",
     "publishedAt": "2026-12-01T09:06:24+00:00"
    },
    {
     "outlet": "Navbharat Times",
     "lang": "hi",
     "title": "भारत और UAE के बीच जल्‍द होने जा रही 800 मिलियन डॉलर की ब्रह्मोस मिसाइल डील, न‍िशाने पर कौन?",
     "publishedAt": "2026-12-01T09:56:14+00:00"
    },
    {
     "outlet": "NDTV",
     "lang": "en",
     "title": "Iran War Drained US Missile Stocks. Now UAE Is Eyeing $800-Million Brahmos Deal With India",
     "publishedAt": "2026-12-01T11:33:49+00:00"
    },
    {
     "outlet": "Madhyamam",
     "lang": "ml",
     "title": "ഇന്ത്യയിൽ നിന്ന് 800 മില്യൺ ഡോളറിന്റെ ബ്രഹ്മോസ് മിസൈൽ സംവിധാനം വാങ്ങാൻ യുഎഇ; ചർച്ചകൾ പുരോഗമിക്കുന്നു",
     "publishedAt": "2026-12-01T11:53:26+00:00"
    },
    {
     "outlet": "Mint",
     "lang": "en",
     "title": "UAE turns to India for $800 million BrahMos missiles deal as Iran war raises concerns over US arms supplies",
     "publishedAt": "2026-12-01T13:36:23+00:00"
    },
    {
     "outlet": "TV9 Kannada",
     "lang": "kn",
     "title": "ಬ್ರಹ್ಮೋಸ್ ಕ್ಷಿಪಣಿ ಪಡೆಯಲು ಯುಎಇ ಆಸಕ್ತಿ; 7,600 ಕೋಟಿ ರೂ ಡೀಲ್​ಗಾಗಿ ನಡೆಯುತ್ತಿದೆ ಮಾತುಕತೆ",
     "publishedAt": "2026-12-01T13:47:29+00:00"
    },
    {
     "outlet": "Aaj Tak",
     "lang": "hi",
     "title": "UAE की मिसाइल ताकत में ब्रह्मोस से पूरी होगी बड़ी कमी?",
     "publishedAt": "2026-12-03T08:53:12+00:00"
    }
   ],
   "story": null,
   "photo": {
    "url": "https://bl-i.thgim.com/public/incoming/aeqrpu/article71764568.ece/alternates/LANDSCAPE_1200/Parade_BrahMos_Missile_E.jpg",
    "creditOutlet": "The Hindu BusinessLine"
   },
   "prismTitle": "UAE in advanced talks to buy $800 million BrahMos missile system"
  },
  {
   "id": "74fecec8-2198-4469-8d7c-abdb5be791db",
   "sector": "politics",
   "subject": "politics",
   "outlets": 8,
   "languages": [
    "en",
    "hi",
    "or"
   ],
   "latestPublishedAt": "2026-12-04T08:45:12+00:00",
   "firstPublishedAt": "2026-12-03T19:47:09+00:00",
   "lead": "Amar Ujala",
   "outletHeadlines": [
    {
     "outlet": "Amar Ujala",
     "lang": "hi",
     "title": "पश्चिम बंगाल: पूर्व मंत्री मदन मित्रा का निधन, कोलकाता में ली अंतिम सांस; 72 साल की आयु में कार्डियक अरेस्ट",
     "publishedAt": "2026-12-03T19:47:09+00:00"
    },
    {
     "outlet": "The Times of India",
     "lang": "en",
     "title": "Senior TMC MLA Madan Mitra dies at 72 after cardiac arrest in Kolkata",
     "publishedAt": "2026-12-04T07:48:58+00:00"
    },
    {
     "outlet": "Hindustan Times",
     "lang": "en",
     "title": "Madan Mitra, TMC MLA who recently joined rebel camp led by Ritabrata Banerjee, dies in Kolkata",
     "publishedAt": "2026-12-04T07:51:13+00:00"
    },
    {
     "outlet": "Aaj Tak",
     "lang": "hi",
     "title": "बंगाल के पूर्व मंत्री मदन मित्रा का निधन, कल ही मनाया था बर्थ डे, पार्टी में हुई थी तबीयत खराब",
     "publishedAt": "2026-12-04T08:01:37+00:00"
    },
    {
     "outlet": "Mint",
     "lang": "en",
     "title": "Madan Mitra no more: Veteran political leader in West Bengal passes away soon after celebrating 72nd birthday",
     "publishedAt": "2026-12-04T08:13:04+00:00"
    },
    {
     "outlet": "The Hindu",
     "lang": "en",
     "title": "Madan Mitra, TMC MLA and former West Bengal Minister, passes away in Kolkata",
     "publishedAt": "2026-12-04T08:15:18+00:00"
    },
    {
     "outlet": "Deccan Herald",
     "lang": "en",
     "title": "Senior TMC MLA and ex-Bengal minister Madan Mitra dies a day after celebrating birthday",
     "publishedAt": "2026-12-04T08:16:26+00:00"
    },
    {
     "outlet": "Dharitri",
     "lang": "or",
     "title": "ଜନ୍ମଦିନ ପାର୍ଟି ପରେ ହୃଦ୍‌ଘାତରେ ଚାଲିଗଲା ବିଧାୟକଙ୍କ ଜୀବନ, ରାଜନୈତିକ ମହଲରେ ଶୋକର ଛାୟା",
     "publishedAt": "2026-12-04T08:45:12+00:00"
    }
   ],
   "story": null,
   "photo": {
    "url": "https://staticimg.amarujala.com/assets/images/2026/12/04/parava-matara-mathana-matara-ka-nathhana_a6e16775acb420494f4f65c1b6b1dfd4.jpeg?w=1200&dpr=1.0",
    "creditOutlet": "Amar Ujala"
   },
   "prismTitle": "Former West Bengal Minister Madan Mitra Dies at 72"
  }
 ],
 "record": {
  "id": "25a95033-b05b-4e4a-9c98-f397fdcddca9",
  "sector": "politics",
  "subject": "politics.elections",
  "outlets": 21,
  "languages": [
   "as",
   "en",
   "hi",
   "kn",
   "ml",
   "mr",
   "or",
   "pa",
   "ta",
   "te",
   "ur"
  ],
  "latestPublishedAt": "2026-12-04T08:31:00+00:00",
  "firstPublishedAt": "2026-12-03T20:17:40+00:00",
  "lead": "Amar Ujala",
  "outletHeadlines": [
   {
    "outlet": "Amar Ujala",
    "lang": "hi",
    "title": "पंजाब चुनाव: कैप्टन अमरिंदर बने कांग्रेसी, राहुल बोले-जी आयां नूं!: जाखड़ ने कहा-सम्मान तो आज भी नहीं मिला",
    "publishedAt": "2026-12-03T20:17:40+00:00"
   },
   {
    "outlet": "The Economic Times",
    "lang": "en",
    "title": "Ex-Punjab CM Capt Amarinder Singh rejoins Congress",
    "publishedAt": "2026-12-04T05:59:22+00:00"
   },
   {
    "outlet": "The Indian Express",
    "lang": "en",
    "title": "Capt Amarinder Singh set for Congress return after 5 years, meets Sonia Gandhi in Delhi",
    "publishedAt": "2026-12-04T06:07:12+00:00"
   },
   {
    "outlet": "Maharashtra Times",
    "lang": "mr",
    "title": "मोठी राजकीय घडामोड! माजी मुख्यमंत्र्यांची घरवापसी, कॅप्टन अमरिंदर सिंग पुन्हा काँग्रेसमध्ये प्रवेश करणार",
    "publishedAt": "2026-12-04T06:14:00+00:00"
   },
   {
    "outlet": "Madhyamam",
    "lang": "ml",
    "title": "ബി.ജെ.പി വിട്ട് അമരീന്ദർ സിങ് കോൺഗ്രസിൽ തിരിച്ചെത്തുന്നു",
    "publishedAt": "2026-12-04T06:20:36+00:00"
   },
   {
    "outlet": "Navbharat Times",
    "lang": "hi",
    "title": "पंजाब चुनाव से पहले कैप्टन अमरिंदर सिंह कांग्रेस में करने जा रहे वापसी, बीजेपी को बड़ा झटका",
    "publishedAt": "2026-12-04T06:20:40+00:00"
   },
   {
    "outlet": "Sambad",
    "lang": "or",
    "title": "Captain AmarinderSingh: କଂଗ୍ରେସରେ ଯୋଗଦେ‌ବେ ପଞ୍ଜାବର ପୂର୍ବତନ ମୁଖ୍ୟମନ୍ତ୍ରୀ କ୍ୟାପଟେନ୍ ଅମରିନ୍ଦର ସିଂହ",
    "publishedAt": "2026-12-04T06:29:06+00:00"
   },
   {
    "outlet": "Dharitri",
    "lang": "or",
    "title": "ବାହୁଡ଼ିବେ କ୍ୟାପଟେନ ଅମରିନ୍ଦର ସିଂହ, ପଞ୍ଜାବ ନିର୍ବାଚନ ପୂର୍ବରୁ କଂଗ୍ରେସରେ ଯୋଗଦେବେ, ହେଲାଣି ଆଲୋଚନା",
    "publishedAt": "2026-12-04T06:34:41+00:00"
   },
   {
    "outlet": "Asomiya Pratidin",
    "lang": "as",
    "title": "আজি কংগ্ৰেছত যোগদান কৰিব পঞ্জাৱৰ প্ৰাক্তন মুখ্যমন্ত্ৰী কেপ্টেইন অমৰিন্দৰ সিঙে",
    "publishedAt": "2026-12-04T06:57:12+00:00"
   },
   {
    "outlet": "The Times of India",
    "lang": "en",
    "title": "Homecoming for Captain: Amarinder Singh quits BJP, returns to Congress ahead Punjab polls",
    "publishedAt": "2026-12-04T07:00:03+00:00"
   },
   {
    "outlet": "NDTV",
    "lang": "en",
    "title": "Captain Amarinder Singh Returns To Congress After Five Years Ahead Of Punjab Polls",
    "publishedAt": "2026-12-04T07:23:37+00:00"
   },
   {
    "outlet": "Dinamani",
    "lang": "ta",
    "title": "பாஜகவிலிருந்து விலகி மீண்டும் காங்கிரஸில் இணைந்தார் அமரீந்தர் சிங்!",
    "publishedAt": "2026-12-04T07:28:39+00:00"
   },
   {
    "outlet": "BBC News Punjabi",
    "lang": "pa",
    "title": "ਕੈਪਟਨ ਅਮਰਿੰਦਰ ਸਿੰਘ ਮੁੜ ਕਾਂਗਰਸ 'ਚ ਸ਼ਾਮਿਲ, ਕਦੋਂ-ਕਦੋਂ ਅਤੇ ਕਿਉਂ ਬਦਲੀਆਂ ਪਾਰਟੀਆਂ",
    "publishedAt": "2026-12-04T07:28:42+00:00"
   },
   {
    "outlet": "TV9 Kannada",
    "lang": "kn",
    "title": "Amarinder Singh Joins Congress: ಪಂಜಾಬ್ ಚುನಾವಣೆಗೂ ಮುನ್ನ ಬಿಜೆಪಿ ತೊರೆದು ಮತ್ತೆ ಕಾಂಗ್ರೆಸ್​ಗೆ ಸೇರ್ಪಡೆಯಾದ ಅಮಿರಿಂದರ್ ಸಿಂಗ್",
    "publishedAt": "2026-12-04T07:29:58+00:00"
   },
   {
    "outlet": "The Hindu",
    "lang": "en",
    "title": "Former Punjab CM Captain Amarinder Singh quits BJP, returns to Congress",
    "publishedAt": "2026-12-04T07:33:05+00:00"
   },
   {
    "outlet": "Scroll.in",
    "lang": "en",
    "title": "Punjab: Amarinder Singh rejoins Congress after five years",
    "publishedAt": "2026-12-04T07:37:51+00:00"
   },
   {
    "outlet": "The Hindu BusinessLine",
    "lang": "en",
    "title": "Captain Amarinder Singh quits BJP, returns to Congress ahead of Punjab polls",
    "publishedAt": "2026-12-04T07:40:04+00:00"
   },
   {
    "outlet": "Prajavani",
    "lang": "kn",
    "title": "Punjab: ಚುನಾವಣೆ ಹೊಸ್ತಿಲಲ್ಲಿ ಕ್ಯಾ.ಅಮರಿಂದರ್ ಸಿಂಗ್ ಕಾಂಗ್ರೆಸ್‌ಗೆ ಸೇರ್ಪಡೆ",
    "publishedAt": "2026-12-04T07:52:54+00:00"
   },
   {
    "outlet": "Sakshi",
    "lang": "te",
    "title": "2027 ఎన్నికల్లో పోటీకి దూరం : మాజీ సీఎం సంచలన  ప్రకటన",
    "publishedAt": "2026-12-04T07:55:37+00:00"
   },
   {
    "outlet": "Hindustan Times",
    "lang": "en",
    "title": "‘Welcome home, Captain Sahab’: Rahul Gandhi’s message to Amarinder Singh after he rejoins Congress",
    "publishedAt": "2026-12-04T07:58:32+00:00"
   },
   {
    "outlet": "Qaumi Awaz",
    "lang": "ur",
    "title": "پنجاب انتخاب سے قبل امرندر سنگھ نے بی جے پی چھوڑ کر کانگریس کا دامن تھاما، راہل گاندھی نے کہا ’ویلکم بیک انکل!‘",
    "publishedAt": "2026-12-04T08:12:42+00:00"
   }
  ],
  "story": {
   "slug": "former-punjab-cm-amarinder-singh-meets-rahul-gan-fc3e44",
   "label": "Amarinder Singh returns to Congress party after five years",
   "developments": 5
  },
  "photo": {
   "url": "https://images.indianexpress.com/2025/12/Amarinder.jpg",
   "creditOutlet": "The Indian Express"
  },
  "prismTitle": "Amarinder Singh returns to Congress party after five years",
  "quote": {
   "text": "That is for the Congress to decide",
   "speaker": "Amarinder Singh",
   "role": "former Chief Minister of Punjab",
   "outlet": "Scroll.in",
   "publishedAt": "2026-12-04T07:37:51+00:00",
   "lang": "en"
  },
  "summary": "Amarinder Singh, Punjab's former Chief Minister who resigned from the Congress in 2021 after falling out with the party leadership over farm laws and governance disputes, is rejoining the Congress after roughly five years, during which he had aligned with the BJP. The move is reported across the Indian media landscape — from The Hindu and Indian Express to regional-language outlets — with a notably consistent, neutral framing rather than contested narratives. Timing is politically significant: reports link the return to Punjab's assembly elections, with some outlets explicitly citing the 2027 state polls, suggesting the Congress sees value in bringing back a senior, albeit aging, mass leader. The defection weakens the BJP's Punjab footprint, where it has struggled to build a Sikh leadership base, and gives the Congress a familiar face in a state it regained in 2022. What remains unclear from the reports is the exact terms of his return — whether he receives any organisational role, how his loyalists in Punjab politics are accommodated, and whether his history of public spats with the Congress high command has been fully patched over. Watch for the party's formal announcement, any role assigned to him, and reactions from rival parties in Punjab.",
  "reports": [
   {
    "n": 1,
    "outlet": "Sambad",
    "lang": "or",
    "publishedAt": "2026-12-04T08:31:00+00:00",
    "title": "Captain Amarinder Singh: କଂଗ୍ରେସକୁ ଫେରିଲେ କ୍ୟାପଟେନ୍ ଅମରିନ୍ଦର ସିଂହ: ପଞ୍ଜାବ ନିର୍ବାଚନ ପୂର୍ବରୁ ବିଜେପିକୁ ବଡ଼ ଝଟକା",
    "url": "https://sambad.in/india-and-beyond/captain-amarinder-singh-returns-to-congress-before-punjab-assembly-elections-12865655",
    "kind": "regional"
   },
   {
    "n": 2,
    "outlet": "Dharitri",
    "lang": "or",
    "publishedAt": "2026-12-04T08:15:51+00:00",
    "title": "ଭାଜପାକୁ ବଡ଼ ଝଟକା, କଂଗ୍ରେସକୁ ଫେରିଲେ କ୍ୟାପଟେନ, କହିଲେ ଇଚ୍ଛା ହେଉଥିଲା ପ୍ରଥମ ଦିନରୁ ଚାଲି ଆସିବାକୁ, ଏହାସହ କଲେ ବଡ଼ ଘୋଷଣା",
    "url": "https://www.dharitri.com/a-major-setback-for-the-bjp-captain-returns-to-the-congress/",
    "kind": "regional"
   },
   {
    "n": 3,
    "outlet": "Qaumi Awaz",
    "lang": "ur",
    "publishedAt": "2026-12-04T08:12:42+00:00",
    "title": "پنجاب انتخاب سے قبل امرندر سنگھ نے بی جے پی چھوڑ کر کانگریس کا دامن تھاما، راہل گاندھی نے کہا ’ویلکم بیک انکل!‘",
    "url": "https://www.qaumiawaz.com/national/ahead-of-the-punjab-elections-amarinder-singh-left-the-bjp-and-rejoined-the-congress-rahul-gandhi-said-welcome-back-uncle",
    "kind": "regional"
   },
   {
    "n": 4,
    "outlet": "Hindustan Times",
    "lang": "en",
    "publishedAt": "2026-12-04T07:58:32+00:00",
    "title": "‘Welcome home, Captain Sahab’: Rahul Gandhi’s message to Amarinder Singh after he rejoins Congress",
    "url": "https://www.hindustantimes.com/india-news/captain-amarinder-singh-rahul-gandhi-congress-punjab-polls-2027-101796370915981.html",
    "kind": "national"
   },
   {
    "n": 5,
    "outlet": "Sakshi",
    "lang": "te",
    "publishedAt": "2026-12-04T07:55:37+00:00",
    "title": "2027 ఎన్నికల్లో పోటీకి దూరం : మాజీ సీఎం సంచలన  ప్రకటన",
    "url": "https://www.sakshi.com/telugu-news/national/wont-contest-pollswill-work-party-amarinder-singh-big-announcement-after",
    "kind": "regional"
   },
   {
    "n": 6,
    "outlet": "Prajavani",
    "lang": "kn",
    "publishedAt": "2026-12-04T07:52:54+00:00",
    "title": "Punjab: ಚುನಾವಣೆ ಹೊಸ್ತಿಲಲ್ಲಿ ಕ್ಯಾ.ಅಮರಿಂದರ್ ಸಿಂಗ್ ಕಾಂಗ್ರೆಸ್‌ಗೆ ಸೇರ್ಪಡೆ",
    "url": "https://www.prajavani.net/news/india-news/captain-amarinder-singh-rejoins-congress-punjab-politics-4439584",
    "kind": "regional"
   },
   {
    "n": 7,
    "outlet": "The Indian Express",
    "lang": "en",
    "publishedAt": "2026-12-04T07:49:33+00:00",
    "title": "‘Realised mistake on Day 1’: Back in Congress, Amarinder Singh’s confession about BJP",
    "url": "https://indianexpress.com/article/india/captain-amarinder-singh-congress-ghar-wapsi-bjp-10991291/",
    "kind": "national"
   },
   {
    "n": 8,
    "outlet": "The Hindu BusinessLine",
    "lang": "en",
    "publishedAt": "2026-12-04T07:40:04+00:00",
    "title": "Captain Amarinder Singh quits BJP, returns to Congress ahead of Punjab polls",
    "url": "https://www.thehindubusinessline.com/news/national/captain-amarinder-singh-quits-bjp-returns-to-congress-ahead-of-punjab-polls/article71776254.ece",
    "kind": "national"
   },
   {
    "n": 9,
    "outlet": "Scroll.in",
    "lang": "en",
    "publishedAt": "2026-12-04T07:37:51+00:00",
    "title": "Punjab: Amarinder Singh rejoins Congress after five years",
    "url": "https://scroll.in/latest/1097529/punjab-amarinder-singh-rejoins-congress-after-five-years?utm_source=rss&utm_medium=public",
    "kind": "national"
   },
   {
    "n": 10,
    "outlet": "The Hindu",
    "lang": "en",
    "publishedAt": "2026-12-04T07:33:05+00:00",
    "title": "Former Punjab CM Captain Amarinder Singh quits BJP, returns to Congress",
    "url": "https://www.thehindu.com/news/national/former-punjab-cm-captain-amarinder-singh-quits-bjp-returns-to-congress/article71776150.ece",
    "kind": "national"
   },
   {
    "n": 11,
    "outlet": "TV9 Kannada",
    "lang": "kn",
    "publishedAt": "2026-12-04T07:29:58+00:00",
    "title": "Amarinder Singh Joins Congress: ಪಂಜಾಬ್ ಚುನಾವಣೆಗೂ ಮುನ್ನ ಬಿಜೆಪಿ ತೊರೆದು ಮತ್ತೆ ಕಾಂಗ್ರೆಸ್​ಗೆ ಸೇರ್ಪಡೆಯಾದ ಅಮಿರಿಂದರ್ ಸಿಂಗ್",
    "url": "https://tv9kannada.com/national/amarinder-singh-rejoins-congress-punjab-politics-shift-before-2027-elections-1269425.html",
    "kind": "regional"
   },
   {
    "n": 12,
    "outlet": "BBC News Punjabi",
    "lang": "pa",
    "publishedAt": "2026-12-04T07:28:42+00:00",
    "title": "ਕੈਪਟਨ ਅਮਰਿੰਦਰ ਸਿੰਘ ਮੁੜ ਕਾਂਗਰਸ 'ਚ ਸ਼ਾਮਿਲ, ਕਦੋਂ-ਕਦੋਂ ਅਤੇ ਕਿਉਂ ਬਦਲੀਆਂ ਪਾਰਟੀਆਂ",
    "url": "https://www.bbc.com/punjabi/articles/cr5y1v96620no?at_medium=RSS&at_campaign=rss",
    "kind": "regional"
   },
   {
    "n": 13,
    "outlet": "Dinamani",
    "lang": "ta",
    "publishedAt": "2026-12-04T07:28:39+00:00",
    "title": "பாஜகவிலிருந்து விலகி மீண்டும் காங்கிரஸில் இணைந்தார் அமரீந்தர் சிங்!",
    "url": "https://www.dinamani.com/india/2026/Dec/04/amarinder-singh-has-left-the-bjp-and-rejoined-the-congress",
    "kind": "regional"
   },
   {
    "n": 14,
    "outlet": "NDTV",
    "lang": "en",
    "publishedAt": "2026-12-04T07:23:37+00:00",
    "title": "Captain Amarinder Singh Returns To Congress After Five Years Ahead Of Punjab Polls",
    "url": "https://www.ndtvprofit.com/india/captain-amarinder-singh-returns-to-congress-after-five-years-ahead-of-punjab-polls-12416244",
    "kind": "national"
   },
   {
    "n": 15,
    "outlet": "Navbharat Times",
    "lang": "hi",
    "publishedAt": "2026-12-04T07:21:55+00:00",
    "title": "कैप्टन अमरिंदर सिंह ने बीजेपी का साथ छोड़ फिर थामा कांग्रेस का हाथ, पांच साल बाद की घर वापसी",
    "url": "https://navbharattimes.indiatimes.com/state/punjab-and-haryana/chandigarh/captain-amarinder-singh-joins-congress-before-punjab-2027-election/articleshow/136443593.cms",
    "kind": "regional"
   },
   {
    "n": 16,
    "outlet": "The Times of India",
    "lang": "en",
    "publishedAt": "2026-12-04T07:00:03+00:00",
    "title": "Homecoming for Captain: Amarinder Singh quits BJP, returns to Congress ahead Punjab polls",
    "url": "https://timesofindia.indiatimes.com/india/homecoming-for-captain-amarinder-singh-quits-bjp-returns-to-congress-ahead-of-2027-punjab-elections/articleshow/136443453.cms",
    "kind": "national"
   },
   {
    "n": 17,
    "outlet": "Asomiya Pratidin",
    "lang": "as",
    "publishedAt": "2026-12-04T06:57:12+00:00",
    "title": "আজি কংগ্ৰেছত যোগদান কৰিব পঞ্জাৱৰ প্ৰাক্তন মুখ্যমন্ত্ৰী কেপ্টেইন অমৰিন্দৰ সিঙে",
    "url": "https://www.asomiyapratidin.in/homepage/captain-amarinder-singh-will-join-the-congress-12865266",
    "kind": "regional"
   },
   {
    "n": 18,
    "outlet": "Dharitri",
    "lang": "or",
    "publishedAt": "2026-12-04T06:34:41+00:00",
    "title": "ବାହୁଡ଼ିବେ କ୍ୟାପଟେନ ଅମରିନ୍ଦର ସିଂହ, ପଞ୍ଜାବ ନିର୍ବାଚନ ପୂର୍ବରୁ କଂଗ୍ରେସରେ ଯୋଗଦେବେ, ହେଲାଣି ଆଲୋଚନା",
    "url": "https://www.dharitri.com/captain-amarinder-singh-to-return-discussions-underway-for-him-to-join-the-congress-ahead-of-the-punjab-elections/",
    "kind": "regional"
   },
   {
    "n": 19,
    "outlet": "Sambad",
    "lang": "or",
    "publishedAt": "2026-12-04T06:29:06+00:00",
    "title": "Captain AmarinderSingh: କଂଗ୍ରେସରେ ଯୋଗଦେ‌ବେ ପଞ୍ଜାବର ପୂର୍ବତନ ମୁଖ୍ୟମନ୍ତ୍ରୀ କ୍ୟାପଟେନ୍ ଅମରିନ୍ଦର ସିଂହ",
    "url": "https://sambad.in/india-and-beyond/captain-amarinder-singh-will-join-the-congress-12865156",
    "kind": "regional"
   },
   {
    "n": 20,
    "outlet": "Navbharat Times",
    "lang": "hi",
    "publishedAt": "2026-12-04T06:20:40+00:00",
    "title": "पंजाब चुनाव से पहले कैप्टन अमरिंदर सिंह कांग्रेस में करने जा रहे वापसी, बीजेपी को बड़ा झटका",
    "url": "https://navbharattimes.indiatimes.com/state/punjab-and-haryana/chandigarh/captain-amarinder-singh-will-join-congress-today/articleshow/136442617.cms",
    "kind": "regional"
   },
   {
    "n": 21,
    "outlet": "Madhyamam",
    "lang": "ml",
    "publishedAt": "2026-12-04T06:20:36+00:00",
    "title": "ബി.ജെ.പി വിട്ട് അമരീന്ദർ സിങ് കോൺഗ്രസിൽ തിരിച്ചെത്തുന്നു",
    "url": "https://www.madhyamam.com/india/amarinder-singh-retuns-to-congress-meets-sonia-rahul-1578504",
    "kind": "regional"
   },
   {
    "n": 22,
    "outlet": "Maharashtra Times",
    "lang": "mr",
    "publishedAt": "2026-12-04T06:14:00+00:00",
    "title": "मोठी राजकीय घडामोड! माजी मुख्यमंत्र्यांची घरवापसी, कॅप्टन अमरिंदर सिंग पुन्हा काँग्रेसमध्ये प्रवेश करणार",
    "url": "https://maharashtratimes.com/india-news/former-cm-captain-amarinder-singh-joins-congress-ahead-punjab-elections/articleshow/136442718.cms",
    "kind": "regional"
   },
   {
    "n": 23,
    "outlet": "The Indian Express",
    "lang": "en",
    "publishedAt": "2026-12-04T06:07:12+00:00",
    "title": "Capt Amarinder Singh set for Congress return after 5 years, meets Sonia Gandhi in Delhi",
    "url": "https://indianexpress.com/article/india/capt-amarinder-singh-congress-return-after-5-years-10991110/",
    "kind": "national"
   },
   {
    "n": 24,
    "outlet": "The Economic Times",
    "lang": "en",
    "publishedAt": "2026-12-04T05:59:22+00:00",
    "title": "Ex-Punjab CM Capt Amarinder Singh rejoins Congress",
    "url": "https://economictimes.indiatimes.com/news/elections/assembly-elections/punjab/punjab-elections-2027-capt-amarinder-singh-to-rejoin-congress/articleshow/136442254.cms",
    "kind": "national"
   },
   {
    "n": 25,
    "outlet": "Amar Ujala",
    "lang": "hi",
    "publishedAt": "2026-12-03T20:17:40+00:00",
    "title": "पंजाब चुनाव: कैप्टन अमरिंदर बने कांग्रेसी, राहुल बोले-जी आयां नूं!: जाखड़ ने कहा-सम्मान तो आज भी नहीं मिला",
    "url": "https://www.amarujala.com/punjab/chandigarh-punjab/captain-amarinder-singh-meets-rahul-gandhi-punjab-congress-punjab-assembly-election-2027-2026-12-04",
    "kind": "regional"
   }
  ],
  "split": {
   "regional": 13,
   "national": 8
  },
  "quotes": [
   {
    "text": "That is for the Congress to decide",
    "speaker": "Amarinder Singh",
    "role": "former Chief Minister of Punjab",
    "outlet": "Scroll.in",
    "publishedAt": "2026-12-04T07:37:51+00:00",
    "lang": "en",
    "speech": "direct",
    "translated": false
   },
   {
    "text": "దేశంలోని అత్యంత సీనియర్ రాజకీయ నాయకులలో ఒకరైన కెప్టెన్ అమరీందర్ సింగ్ స్వల్ప విరామం తర్వాత తిరిగి భారత జాతీయ కాంగ్రెస్లోకి రావడం మా అందరికీ సంతోషకరమైన రోజు. కాంగ్రెస్ అధ్యక్షుడు మల్లికార్జున్ ఖర్గే ఆయనను అధికారికంగా పార్టీలోకి ఆహ్వానించారు. దేశమంతా కాంగ్రెస్ వైపు చూస్తున్న ప్రస్తుత తరుణంలో ఆయన తీసుకున్న ఈ నిర్ణయం ఎంతో కీలకం. కెప్టెన్ గారిని తిరిగి ఆహ్వానించడం మాకు ఆనందంగా ఉంది",
    "speaker": "Amarinder Singh",
    "role": "former Chief Minister of Punjab",
    "outlet": "Sakshi",
    "publishedAt": "2026-12-04T07:55:37+00:00",
    "lang": "te",
    "speech": "direct",
    "translated": false
   },
   {
    "text": "ପଞ୍ଜାବର ବର୍ତ୍ତମାନର ଶାସନ ବ୍ୟବସ୍ଥା ନିଶା ସମସ୍ୟା (ଡ୍ରଗ ସମସ୍ୟା)ର ମୁକାବିଲା କରିବା ପରିବର୍ତ୍ତେ କେବଳ ନିଜ ଭବିଷ୍ୟତ ଉପରେ ଧ୍ୟାନ କେନ୍ଦ୍ରିତ କରୁଛି।",
    "speaker": "Amarinder Singh",
    "role": "former Chief Minister of Punjab",
    "outlet": "Dharitri",
    "publishedAt": "2026-12-04T08:15:51+00:00",
    "lang": "or",
    "speech": "reported",
    "translated": false
   },
   {
    "text": "میرا کانگریس سے بہت پرانا رشتہ ہے۔",
    "speaker": "Amarinder Singh",
    "role": "former Chief Minister of Punjab",
    "outlet": "Qaumi Awaz",
    "publishedAt": "2026-12-04T08:12:42+00:00",
    "lang": "ur",
    "speech": "direct",
    "translated": false
   },
   {
    "text": "सर, क्या आपको मेरी जरूरत है?",
    "speaker": "Amarinder Singh",
    "role": "former Chief Minister of Punjab",
    "outlet": "Navbharat Times",
    "publishedAt": "2026-12-04T07:21:55+00:00",
    "lang": "hi",
    "speech": "direct",
    "translated": false
   },
   {
    "text": "এবাৰ কোনো সিদ্ধান্ত লোৱাৰ পিছত অভিযোগ কৰি আঁতৰি যোৱা উচিত নহয়। মই তেনে কথাত বিশ্বাস নকৰোঁ। মোৰ ক্ষেত্ৰত ক’বলৈ গ’লে, মই ইয়ালৈ কেৱল এটা সামাজিক অনুষ্ঠানত অংশগ্ৰহণ কৰিবলৈহে আহিছোঁ। মই এই পৰিয়ালটোক বহু বছৰ ধৰি চিনি পাওঁ আৰু আমাৰ মাজত অতি ঘনিষ্ঠ সম্পৰ্ক আছে।",
    "speaker": "Amarinder Singh",
    "role": "former Chief Minister of Punjab",
    "outlet": "Asomiya Pratidin",
    "publishedAt": "2026-12-04T06:57:12+00:00",
    "lang": "as",
    "speech": "direct",
    "translated": false
   },
   {
    "text": "Will not contest assembly polls; more important to win state, will work across Punjab.",
    "speaker": "Amarinder Singh",
    "role": "former Chief Minister of Punjab",
    "outlet": "The Economic Times",
    "publishedAt": "2026-12-04T05:59:22+00:00",
    "lang": "en",
    "speech": "direct",
    "translated": false
   },
   {
    "text": "పంజాబ్లోని ప్రస్తుత ప్రభుత్వం డ్రగ్స్ సమస్యను పట్టించుకోవడం లేదు, కేవలం తన సొంత భవిష్యత్తు గురించే ఆలోచిస్తోంది",
    "speaker": "Amarinder Singh",
    "role": "former Chief Minister of Punjab",
    "outlet": "Sakshi",
    "publishedAt": "2026-12-04T07:55:37+00:00",
    "lang": "te",
    "speech": "direct",
    "translated": false
   },
   {
    "text": "In the last six years, a lot has gone down the drain in Punjab. Our neighbours are being unfriendly; we have a lot of our own problems as well. We are facing the problem of drug addiction and gangsterism in the state. The current government in Punjab is not looking in this direction at all. They are only looking at their own futures and whatever they want to achieve in their own lives. God alone knows how long we have left to live. But whatever it is, I want that many years, whatever they are, to be put to the service of my state. I met the Congress President and the former Congress President, Sonia Ji, this morning.",
    "speaker": "Amarinder Singh",
    "role": "former Chief Minister of Punjab",
    "outlet": "The Economic Times",
    "publishedAt": "2026-12-04T05:59:22+00:00",
    "lang": "en",
    "speech": "direct",
    "translated": false
   },
   {
    "text": "Timing of Amarinder Singh’s decision is most important; country is looking towards Congress",
    "speaker": "K.C. Venugopal",
    "role": "General Secretary of the Congress",
    "outlet": "The Hindu",
    "publishedAt": "2026-12-04T07:33:05+00:00",
    "lang": "en",
    "speech": "direct",
    "translated": false
   },
   {
    "text": "ನಮ್ಮೆಲ್ಲರಿಗೂ ಇಂದು ಸಂತೋಷದ ದಿನ, ದೇಶದ ಅತ್ಯಂತ ಹಿರಿಯ ರಾಜಕಾರಣಿಗಳಲ್ಲಿ ಒಬ್ಬರಾದ ಕ್ಯಾ. ಅಮರಿಂದರ್ ಸಿಂಗ್ ಮತ್ತೆ ಕಾಂಗ್ರೆಸ್ಗೆ ಮರಳಿದ್ದಾರೆ",
    "speaker": "K.C. Venugopal",
    "role": "General Secretary of the Congress",
    "outlet": "Prajavani",
    "publishedAt": "2026-12-04T07:52:54+00:00",
    "lang": "kn",
    "speech": "reported",
    "translated": false
   },
   {
    "text": "کیپٹن امرندر سنگھ جی، جو ملک کے سینئر ترین سیاست دانوں میں سے ایک اور پنجاب کے سابق وزیر اعلیٰ ہیں، انڈین نیشنل کانگریس میں واپس آ رہے ہیں۔ ان کے اس فیصلے کا وقت بہت اہم ہے، خاص طور پر ایسے وقت میں جب ہم دیکھ رہے ہیں کہ مودی اور شاہ کس طرح ہماری جمہوریت کو یرغمال بنا رہے ہیں۔",
    "speaker": "K.C. Venugopal",
    "role": "General Secretary of the Congress",
    "outlet": "Qaumi Awaz",
    "publishedAt": "2026-12-04T08:12:42+00:00",
    "lang": "ur",
    "speech": "direct",
    "translated": false
   },
   {
    "text": "ಕ್ಯಾಪ್ಟನ್ ಜೀ ಅವರನ್ನು ಮತ್ತೆ ಪಕ್ಷಕ್ಕೆ ಬರಮಾಡಿಕೊಳ್ಳಲು ನಮಗೆ ಸಂತೋಷವಾಗುತ್ತಿದೆ",
    "speaker": "K.C. Venugopal",
    "role": "General Secretary of the Congress",
    "outlet": "Prajavani",
    "publishedAt": "2026-12-04T07:52:54+00:00",
    "lang": "kn",
    "speech": "reported",
    "translated": false
   },
   {
    "text": "On behalf of Congress, we are very happy to welcome you again",
    "speaker": "KC Venugopal",
    "role": "General Secretary",
    "outlet": "Scroll.in",
    "publishedAt": "2026-12-04T07:37:51+00:00",
    "lang": "en",
    "speech": "direct",
    "translated": false
   },
   {
    "text": "Today is a happy day for all of us as one of the senior-most politicians of this country, Captain Amarinder Singh, is coming back to the Indian National Congress after a little break. Congress President Mallikarjun Kharge officially received him. The timing of Amarinder Singh’s decision is most important, as the entire country is looking towards Congress. We are happy to receive Captain ji again.",
    "speaker": "KC Venugopal",
    "role": "General Secretary",
    "outlet": "TV9 Kannada",
    "publishedAt": "2026-12-04T07:29:58+00:00",
    "lang": "kn",
    "speech": "direct",
    "translated": false
   },
   {
    "text": "He has taken the correct decision at the correct time.",
    "speaker": "KC Venugopal",
    "role": "General Secretary",
    "outlet": "Scroll.in",
    "publishedAt": "2026-12-04T07:37:51+00:00",
    "lang": "en",
    "speech": "direct",
    "translated": false
   },
   {
    "text": "କ୍ୟାପଟେନ ଅମରିନ୍ଦର ସିଂହ ଉପଯୁକ୍ତ ସମୟରେ ଉଚିତ ନିଷ୍ପତ୍ତି ନେଇଛନ୍ତି।",
    "speaker": "Sachin Pilot",
    "role": "Congress leader in charge of Punjab",
    "outlet": "Dharitri",
    "publishedAt": "2026-12-04T08:15:51+00:00",
    "lang": "or",
    "speech": "reported",
    "translated": false
   },
   {
    "text": "Captain Amarinder Singh has joined Congress. Rahul Gandhi and the entire Congress leadership have welcomed him. As he enters Punjab, the party's state leadership will welcome him here. I think he has realised that no one else exceopt the Congress can work for the state.",
    "speaker": "Raj Kumar Verka",
    "role": "Punjab Congress working president",
    "outlet": "The Times of India",
    "publishedAt": "2026-12-04T07:00:03+00:00",
    "lang": "en",
    "speech": "direct",
    "translated": false
   }
  ],
  "readings": []
 },
 "recordKn": {
  "id": "05b2ef3e-568e-4d3c-8af6-b241924774cc",
  "sector": "business",
  "subject": "business.economy",
  "outlets": 19,
  "languages": [
   "en",
   "hi",
   "kn",
   "ml",
   "mr",
   "or",
   "ta",
   "te",
   "ur"
  ],
  "latestPublishedAt": "2026-12-04T06:38:52+00:00",
  "firstPublishedAt": "2026-12-04T04:33:55+00:00",
  "lead": "NDTV",
  "outletHeadlines": [
   {
    "outlet": "NDTV",
    "lang": "en",
    "title": "MPC Raises Repo Rate By 50 Bps To 6% In Stronger Push To Curb Inflation",
    "publishedAt": "2026-12-04T04:33:55+00:00"
   },
   {
    "outlet": "Maharashtra Times",
    "lang": "mr",
    "title": "कर्जदार असाल तर रहा खबरदार; RBI कडून सलग दुसरी व्याज दरवाढ, रेपो रेट अर्धा टक्क्यानं वाढवला, तुमच्या कर्जाचा हप्ता किती वाढणार?",
    "publishedAt": "2026-12-04T04:34:00+00:00"
   },
   {
    "outlet": "The Economic Times",
    "lang": "en",
    "title": "RBI MPC: 50 bps repo hike to 6%; key takeaways",
    "publishedAt": "2026-12-04T04:34:07+00:00"
   },
   {
    "outlet": "Navbharat Times",
    "lang": "hi",
    "title": "रेपो रेट में 50 BPS की भारी बढ़ोतरी, महंगाई डायन को रोकने के लिए RBI ने चलाया ब्रह्मास्त्र, बढ़ जाएगी लोन की किस्त",
    "publishedAt": "2026-12-04T04:34:42+00:00"
   },
   {
    "outlet": "Aaj Tak",
    "lang": "hi",
    "title": "RBI ने रेपो रेट बढ़ाया... अब बढ़ जाएगी आपके होम-कार लोन की EMI!",
    "publishedAt": "2026-12-04T04:34:51+00:00"
   },
   {
    "outlet": "Sakshi",
    "lang": "te",
    "title": "మరోసారి ఆర్‌బీఐ వడ్డీ రేట్ల పెంపు",
    "publishedAt": "2026-12-04T04:35:44+00:00"
   },
   {
    "outlet": "Mathrubhumi",
    "lang": "ml",
    "title": "നിരക്കിൽ വൻ വർധന: ഉയർത്തിയത് അര ശതമാനം, വായ്പാ പലിശ കൂടും, റിപ്പോ 6 ശതമാനമായി",
    "publishedAt": "2026-12-04T04:36:46+00:00"
   },
   {
    "outlet": "Deccan Herald",
    "lang": "en",
    "title": "RBI MPC Meeting: Repo rate hiked by 50 bps to 6%",
    "publishedAt": "2026-12-04T04:38:27+00:00"
   },
   {
    "outlet": "Sambad",
    "lang": "or",
    "title": "Reserve Bank: ମୁଦ୍ରାସ୍ଫୀତି ରୋକିବା ପାଇଁ ଆରବିଆଇ ବ୍ୟବହାର କଲା ବ୍ରହ୍ମାସ୍ତ୍ର!; ଋଣ କିସ୍ତି ହେବ ବୃଦ୍ଧି",
    "publishedAt": "2026-12-04T04:48:37+00:00"
   },
   {
    "outlet": "Dharitri",
    "lang": "or",
    "title": "୫୨ ମାସ ପରେ RBIର ବଡ଼ ଘୋଷଣା: ସାଧାରଣ ଲୋକଙ୍କ ପକେଟ୍‌କୁ ମହଙ୍ଗା ମାଡ଼! ବଢ଼ିବ EMI ବୋଝ",
    "publishedAt": "2026-12-04T04:50:24+00:00"
   },
   {
    "outlet": "Scroll.in",
    "lang": "en",
    "title": "RBI raises repo rate by 50 basis points to 6%",
    "publishedAt": "2026-12-04T04:57:11+00:00"
   },
   {
    "outlet": "TV9 Kannada",
    "lang": "kn",
    "title": "ರೆಪೋ ದರ 50 ಮೂಲಾಂಕಗಳಷ್ಟು ಭರ್ಜರಿ ಏರಿಸಿದ ಆರ್​ಬಿಐ; ಜಿಡಿಪಿ ದರದ ಬಗ್ಗೆ ಹೆಚ್ಚು ಆಶಾದಾಯಕ",
    "publishedAt": "2026-12-04T05:02:19+00:00"
   },
   {
    "outlet": "Dinamani",
    "lang": "ta",
    "title": "ரெப்போ வட்டி விகிதம் 6% ஆக உயர்வு: ரிசர்வ் வங்கி அறிவிப்பு",
    "publishedAt": "2026-12-04T05:03:21+00:00"
   },
   {
    "outlet": "Deccan Chronicle",
    "lang": "en",
    "title": "RBI Hikes Repo Rate By 50 Basis Points To 6 Pc To Tame Inflation",
    "publishedAt": "2026-12-04T05:05:20+00:00"
   },
   {
    "outlet": "The Times of India",
    "lang": "en",
    "title": "RBI bites the bullet; raises repo rate by 50 bps; hikes growth, inflation forecasts",
    "publishedAt": "2026-12-04T05:09:36+00:00"
   },
   {
    "outlet": "Qaumi Awaz",
    "lang": "ur",
    "title": "قرضداروں کو آر بی آئی نے دیا زوردار جھٹکا، ریپو ریٹ 50 بیسس پوائنٹس بڑھانے کا اعلان",
    "publishedAt": "2026-12-04T05:10:00+00:00"
   },
   {
    "outlet": "Madhyamam",
    "lang": "ml",
    "title": "റിപ്പോ നിരക്ക് കൂട്ടി ആർ.ബി.ഐ; വായ്പയെടുത്തവർക്ക് പലിശ നിരക്കുകൾ കുത്തനെ ഉയരും",
    "publishedAt": "2026-12-04T05:10:17+00:00"
   },
   {
    "outlet": "Telangana Today",
    "lang": "en",
    "title": "RBI hikes repo rate by 50 bps to 6pc amid inflation concerns",
    "publishedAt": "2026-12-04T05:18:02+00:00"
   },
   {
    "outlet": "Prajavani",
    "lang": "kn",
    "title": "ರೆಪೊ ದರ ಶೇ 6ರಷ್ಟು ಹೆಚ್ಚಳ; 50 ಮೂಲಾಂಶದಷ್ಟು ಏರಿಕೆ: ಆರ್‌ಬಿಐ",
    "publishedAt": "2026-12-04T05:20:38+00:00"
   }
  ],
  "story": {
   "slug": "rbi-may-begin-rate-hikes-as-rate-cut-cycle-ends-e79c85",
   "label": "RBI increases repo rate causing higher EMI for home and car loans",
   "developments": 98
  },
  "photo": {
   "url": "https://akm-img-a-in.tosshub.com/aajtak/images/story/202612/6b124205c7073-rbi-repo-rate-034639172-16x9.jpg",
   "creditOutlet": "Aaj Tak"
  },
  "prismTitle": "RBI increases repo rate leading to higher loan EMI",
  "quote": {
   "text": "The MPC noted that reining in inflation is the best guarantee of sustainable growth over the medium term",
   "speaker": "Sanjay Malhotra",
   "role": "RBI Governor",
   "outlet": "The Economic Times",
   "publishedAt": "2026-12-04T05:37:10+00:00",
   "lang": "en"
  },
  "summary": "The Reserve Bank of India has raised its benchmark repo rate by 50 basis points to 6.00%, its latest move in an effort to bring inflation under control. The hike was reported across major Hindi-language outlets including Aaj Tak, Navbharat Times, and Maharashtra Times, all presenting the decision straightforwardly as an inflation-fighting measure. In practical terms, the rate increase makes borrowing more expensive: existing floating-rate borrowers face higher EMIs, and new loans for homes, vehicles, and businesses will cost more. Banks typically pass such increases on to customers within days. The intended benefit is that costlier credit cools demand, easing price pressures across the economy. The coverage contains no dissenting views or criticism of the decision, suggesting broad acceptance of the central bank's action. The key open question is whether this will be the last hike in the current tightening cycle or whether inflation data will force the RBI to act again. Watch upcoming inflation prints, the RBI's next policy statement and stance language, and how quickly banks transmit the higher rate to loan products.",
  "reports": [
   {
    "n": 1,
    "outlet": "TV9 Kannada",
    "lang": "kn",
    "publishedAt": "2026-12-04T06:38:52+00:00",
    "title": "ರೆಪೋ ದರ ಶೇ. 6ಕ್ಕೆ ಏರಿಕೆ; ಬ್ಯಾಂಕ್ ಬಡ್ಡಿದರಗಳಲ್ಲೂ ಆಗಲಿದೆ ಏರಿಕೆ; ಸಾಲದ ಕಂತು ಹೆಚ್ಚಲಿದೆ, ಠೇವಣಿ ದರಗಳೂ ಏರಲಿವೆ",
    "url": "https://tv9kannada.com/business/repo-rate-hiked-to-6pc-how-it-affects-loans-and-deposit-rates-explained-1269419.html",
    "kind": "regional"
   },
   {
    "n": 2,
    "outlet": "Maharashtra Times",
    "lang": "mr",
    "publishedAt": "2026-12-04T06:34:00+00:00",
    "title": "रेपो रेट वाढल्यानंतरही मार्केटची उलटी चाल! शेअर बाजारात उसळी कशी आली, त्याची कारणे समजून घ्या",
    "url": "https://maharashtratimes.com/business/share-bazaar/rbi-increased-repo-rate-to-6-percent-why-share-market-is-gaining-know-reasons/articleshow/136440850.cms",
    "kind": "regional"
   },
   {
    "n": 3,
    "outlet": "The Economic Times",
    "lang": "en",
    "publishedAt": "2026-12-04T06:07:58+00:00",
    "title": "Home, car loans to get costlier after RBI's move",
    "url": "https://economictimes.indiatimes.com/news/economy/policy/home-car-loans-to-get-costlier-as-rbi-lifts-repo-rate-by-50-bps/articleshow/136442213.cms",
    "kind": "national"
   },
   {
    "n": 4,
    "outlet": "Navbharat Times",
    "lang": "hi",
    "publishedAt": "2026-12-04T05:57:03+00:00",
    "title": "RBI Repo Rate Hike: RBI ने फिर बढ़ाया रेपो रेट, बढ़ जाएगी आपकी होम और कार लोन की EMI?",
    "url": "https://navbharattimes.indiatimes.com/video/news/rbi-raises-repo-rate-by-50-basis-points-amid-inflation-concerns-emis-may-rise-watch-full-video/videoshow/136442320.cms",
    "kind": "regional"
   },
   {
    "n": 5,
    "outlet": "Deccan Herald",
    "lang": "en",
    "publishedAt": "2026-12-04T05:48:09+00:00",
    "title": "Hike in repo rate by 50 basis points may test budget housing market",
    "url": "https://www.deccanherald.com/business/hike-in-repo-rate-by-50-basis-points-may-test-budget-housing-market-4241633",
    "kind": "national"
   },
   {
    "n": 6,
    "outlet": "Aaj Tak",
    "lang": "hi",
    "publishedAt": "2026-12-04T05:42:31+00:00",
    "title": "रेपो रेट बढ़ा... 20, 30 और 50 लाख के होम लोन पर कितनी कटेगी EMI?",
    "url": "https://www.aajtak.in/business/utility/story/repo-rate-6-percent-hike-50-bps-rbi-decision-impact-loan-emi-calculation-on-20lakh-30lakh-or-50lakhs-loan-tutc-dskc-2713814-2026-12-04?utm_source=rssfeed",
    "kind": "regional"
   },
   {
    "n": 7,
    "outlet": "The Economic Times",
    "lang": "en",
    "publishedAt": "2026-12-04T05:37:10+00:00",
    "title": "Why RBI raised repo rate by 50 bps to 6%",
    "url": "https://economictimes.indiatimes.com/news/economy/indicators/rbi-repo-rate-decision-december-2026-why-mpc-hiked-interest-rates-inflation-growth/articleshow/136441645.cms",
    "kind": "national"
   },
   {
    "n": 8,
    "outlet": "Prajavani",
    "lang": "kn",
    "publishedAt": "2026-12-04T05:20:38+00:00",
    "title": "ರೆಪೊ ದರ ಶೇ 6ರಷ್ಟು ಹೆಚ್ಚಳ; 50 ಮೂಲಾಂಶದಷ್ಟು ಏರಿಕೆ: ಆರ್‌ಬಿಐ",
    "url": "https://www.prajavani.net/business/commerce-news/rbi-repo-rate-hike-december-monetary-policy-4439423",
    "kind": "regional"
   },
   {
    "n": 9,
    "outlet": "NDTV",
    "lang": "en",
    "publishedAt": "2026-12-04T05:20:32+00:00",
    "title": "Why Did RBI Deliver A 50-Bps Repo Rate Hike When Economists Expected 25 Bps?",
    "url": "https://www.ndtvprofit.com/economy/why-did-rbi-deliver-a-50-bps-repo-rate-hike-when-economists-expected-25-bps-mpc-inflation-auto-stocks-banking-real-estate-stocks-sensex-today-12415703",
    "kind": "national"
   },
   {
    "n": 10,
    "outlet": "Telangana Today",
    "lang": "en",
    "publishedAt": "2026-12-04T05:18:02+00:00",
    "title": "RBI hikes repo rate by 50 bps to 6pc amid inflation concerns",
    "url": "https://telanganatoday.com/rbi-raises-repo-rate-to-6-00",
    "kind": "national"
   },
   {
    "n": 11,
    "outlet": "Madhyamam",
    "lang": "ml",
    "publishedAt": "2026-12-04T05:10:17+00:00",
    "title": "റിപ്പോ നിരക്ക് കൂട്ടി ആർ.ബി.ഐ; വായ്പയെടുത്തവർക്ക് പലിശ നിരക്കുകൾ കുത്തനെ ഉയരും",
    "url": "https://www.madhyamam.com/business/banking/repo-rate-hike-1578470",
    "kind": "regional"
   },
   {
    "n": 12,
    "outlet": "Qaumi Awaz",
    "lang": "ur",
    "publishedAt": "2026-12-04T05:10:00+00:00",
    "title": "قرضداروں کو آر بی آئی نے دیا زوردار جھٹکا، ریپو ریٹ 50 بیسس پوائنٹس بڑھانے کا اعلان",
    "url": "https://www.qaumiawaz.com/national/rbi-deals-a-major-blow-to-borrowers-announces-a-50-basis-point-hike-in-the-repo-rate",
    "kind": "regional"
   },
   {
    "n": 13,
    "outlet": "The Times of India",
    "lang": "en",
    "publishedAt": "2026-12-04T05:09:36+00:00",
    "title": "RBI bites the bullet; raises repo rate by 50 bps; hikes growth, inflation forecasts",
    "url": "https://timesofindia.indiatimes.com/business/india-business/rbi-bites-the-bullet-raises-repo-rate-by-50-bps-hikes-growth-inflation-forecasts/articleshow/136441198.cms",
    "kind": "national"
   },
   {
    "n": 14,
    "outlet": "Deccan Chronicle",
    "lang": "en",
    "publishedAt": "2026-12-04T05:05:20+00:00",
    "title": "RBI Hikes Repo Rate By 50 Basis Points To 6 Pc To Tame Inflation",
    "url": "https://www.deccanchronicle.com/business/rbi-hikes-repo-rate-by-50-basis-points-to-6-pc-to-tame-inflation-2010679",
    "kind": "national"
   },
   {
    "n": 15,
    "outlet": "Dinamani",
    "lang": "ta",
    "publishedAt": "2026-12-04T05:03:21+00:00",
    "title": "ரெப்போ வட்டி விகிதம் 6% ஆக உயர்வு: ரிசர்வ் வங்கி அறிவிப்பு",
    "url": "https://www.dinamani.com/trade/2026/Dec/04/rbi-hikes-repo-rate-by-50-bps-to-6",
    "kind": "regional"
   },
   {
    "n": 16,
    "outlet": "TV9 Kannada",
    "lang": "kn",
    "publishedAt": "2026-12-04T05:02:19+00:00",
    "title": "ರೆಪೋ ದರ 50 ಮೂಲಾಂಕಗಳಷ್ಟು ಭರ್ಜರಿ ಏರಿಸಿದ ಆರ್​ಬಿಐ; ಜಿಡಿಪಿ ದರದ ಬಗ್ಗೆ ಹೆಚ್ಚು ಆಶಾದಾಯಕ",
    "url": "https://tv9kannada.com/business/rbi-mpc-meeting-repo-rate-hiked-by-50-basis-points-gdp-growth-inflation-rate-estimation-revision-1269389.html",
    "kind": "regional"
   },
   {
    "n": 17,
    "outlet": "Scroll.in",
    "lang": "en",
    "publishedAt": "2026-12-04T04:57:11+00:00",
    "title": "RBI raises repo rate by 50 basis points to 6%",
    "url": "https://scroll.in/latest/1097527/rbi-raises-repo-rate-by-50-basis-points-to-6?utm_source=rss&utm_medium=public",
    "kind": "national"
   },
   {
    "n": 18,
    "outlet": "Dharitri",
    "lang": "or",
    "publishedAt": "2026-12-04T04:50:24+00:00",
    "title": "୫୨ ମାସ ପରେ RBIର ବଡ଼ ଘୋଷଣା: ସାଧାରଣ ଲୋକଙ୍କ ପକେଟ୍‌କୁ ମହଙ୍ଗା ମାଡ଼! ବଢ଼ିବ EMI ବୋଝ",
    "url": "https://www.dharitri.com/rbi-repo-rate-hike-central-bank-raises-interest-rates-by-0-50-pc-after-52-months-impact-on-loan-emis/",
    "kind": "regional"
   },
   {
    "n": 19,
    "outlet": "Sambad",
    "lang": "or",
    "publishedAt": "2026-12-04T04:48:37+00:00",
    "title": "Reserve Bank: ମୁଦ୍ରାସ୍ଫୀତି ରୋକିବା ପାଇଁ ଆରବିଆଇ ବ୍ୟବହାର କଲା ବ୍ରହ୍ମାସ୍ତ୍ର!; ଋଣ କିସ୍ତି ହେବ ବୃଦ୍ଧି",
    "url": "https://sambad.in/business/rbi-repo-rate-hike-50-bps-to-6-percent-home-loans-costlier-12864770",
    "kind": "regional"
   },
   {
    "n": 20,
    "outlet": "The Economic Times",
    "lang": "en",
    "publishedAt": "2026-12-04T04:40:27+00:00",
    "title": "RBI raises FY27 growth forecast to 7.5%, hikes rates",
    "url": "https://economictimes.indiatimes.com/news/economy/indicators/rbi-gdp-growth-forecast-fy-2026-27-india-rbi-mpc-meeting-gdp-forecast-india-economic-outlook-growth-projection-malhotra-co-raises-fy27-forecast-to-7-5/articleshow/136437470.cms",
    "kind": "national"
   },
   {
    "n": 21,
    "outlet": "Navbharat Times",
    "lang": "hi",
    "publishedAt": "2026-12-04T04:39:41+00:00",
    "title": "लोन लेने वालों को झटका, RBI ने 0.50% बढ़ाया रेपो रेट; जानें अब कितनी महंगी होगी आपकी EMI",
    "url": "https://navbharattimes.indiatimes.com/personal-finance/loans/rbi-mpc-meeting-repo-rate-decision-today-what-impact-on-loan-and-emi/articleshow/136440479.cms",
    "kind": "regional"
   },
   {
    "n": 22,
    "outlet": "Deccan Herald",
    "lang": "en",
    "publishedAt": "2026-12-04T04:38:27+00:00",
    "title": "RBI MPC Meeting: Repo rate hiked by 50 bps to 6%",
    "url": "https://www.deccanherald.com/business/rbi-mpc-meeting-live-updtaes-repo-rate-hiked-by-50-bps-to-6-4241534",
    "kind": "national"
   },
   {
    "n": 23,
    "outlet": "Mathrubhumi",
    "lang": "ml",
    "publishedAt": "2026-12-04T04:36:46+00:00",
    "title": "നിരക്കിൽ വൻ വർധന: ഉയർത്തിയത് അര ശതമാനം, വായ്പാ പലിശ കൂടും, റിപ്പോ 6 ശതമാനമായി",
    "url": "https://www.mathrubhumi.com/money/economy/rbi-repo-rate-hike-6-percent-inflation-agefk73z",
    "kind": "regional"
   },
   {
    "n": 24,
    "outlet": "Mathrubhumi",
    "lang": "ml",
    "publishedAt": "2026-12-04T04:36:46+00:00",
    "title": "നിരക്കിൽ വൻ വർധന: ഉയർത്തിയത് അര ശതമാനം, വായ്പാ പലിശ കൂടും, റിപ്പോ 6 ശതമാനമായി",
    "url": "https://www.mathrubhumi.com/money/economy/575-agefk73z",
    "kind": "regional"
   },
   {
    "n": 25,
    "outlet": "Sakshi",
    "lang": "te",
    "publishedAt": "2026-12-04T04:35:44+00:00",
    "title": "మరోసారి ఆర్‌బీఐ వడ్డీ రేట్ల పెంపు",
    "url": "https://www.sakshi.com/telugu-news/business/rbi-monetary-policy-meeting-updates-sanjay-malhotra-repo-rate-decision",
    "kind": "regional"
   },
   {
    "n": 26,
    "outlet": "The Economic Times",
    "lang": "en",
    "publishedAt": "2026-12-04T04:35:18+00:00",
    "title": "High FD rates cycle likely to continue as RBI raises rate",
    "url": "https://economictimes.indiatimes.com/wealth/save/rbi-mpc-repo-rate-hike-decision-good-days-for-fd-investors-are-back-high-rate-cycle-likely-to-continue-how-depositors-will-benefit/articleshow/136419805.cms",
    "kind": "national"
   },
   {
    "n": 27,
    "outlet": "Aaj Tak",
    "lang": "hi",
    "publishedAt": "2026-12-04T04:34:51+00:00",
    "title": "RBI ने रेपो रेट बढ़ाया... अब बढ़ जाएगी आपके होम-कार लोन की EMI!",
    "url": "https://www.aajtak.in/business/utility/story/repo-rate-hike-50-bps-rbi-governor-sanjay-malhotra-announce-home-car-loan-emi-may-increase-tutc-dskc-2713796-2026-12-04?utm_source=rssfeed",
    "kind": "regional"
   },
   {
    "n": 28,
    "outlet": "NDTV",
    "lang": "en",
    "publishedAt": "2026-12-04T04:34:45+00:00",
    "title": "RBI Raises Repo Rate To 6%, First Back-to-Back Rate Hikes In 3 Years",
    "url": "https://www.ndtv.com/india-news/rbi-raises-repo-rate-from-5-5-to-6-in-its-first-50-basis-points-increase-since-september-2022-rbi-mpc-governor-sanjay-malhotra-repo-rate-hike-indian-e-12415479",
    "kind": "national"
   },
   {
    "n": 29,
    "outlet": "Navbharat Times",
    "lang": "hi",
    "publishedAt": "2026-12-04T04:34:42+00:00",
    "title": "रेपो रेट में 50 BPS की भारी बढ़ोतरी, महंगाई डायन को रोकने के लिए RBI ने चलाया ब्रह्मास्त्र, बढ़ जाएगी लोन की किस्त",
    "url": "https://navbharattimes.indiatimes.com/business/business-news/rbi-mpc-hike-repo-rate-50-bps-again-your-loan-will-become-more-expensive/articleshow/136440098.cms",
    "kind": "regional"
   },
   {
    "n": 30,
    "outlet": "The Economic Times",
    "lang": "en",
    "publishedAt": "2026-12-04T04:34:07+00:00",
    "title": "RBI MPC: 50 bps repo hike to 6%; key takeaways",
    "url": "https://economictimes.indiatimes.com/news/economy/indicators/rbi-mpc-december-2026-repo-rate-inflation-gdp-and-key-takeaways-at-a-glance/articleshow/136440260.cms",
    "kind": "national"
   },
   {
    "n": 31,
    "outlet": "Maharashtra Times",
    "lang": "mr",
    "publishedAt": "2026-12-04T04:34:00+00:00",
    "title": "कर्जदार असाल तर रहा खबरदार; RBI कडून सलग दुसरी व्याज दरवाढ, रेपो रेट अर्धा टक्क्यानं वाढवला, तुमच्या कर्जाचा हप्ता किती वाढणार?",
    "url": "https://maharashtratimes.com/business/business-news/rbi-monetary-policy-decision-guv-sanjay-malhotra-announce-50-bps-repo-rate-hike-in-aggressive-inflation-fight/articleshow/136438849.cms",
    "kind": "regional"
   },
   {
    "n": 32,
    "outlet": "NDTV",
    "lang": "en",
    "publishedAt": "2026-12-04T04:33:55+00:00",
    "title": "MPC Raises Repo Rate By 50 Bps To 6% In Stronger Push To Curb Inflation",
    "url": "https://www.ndtvprofit.com/economy/rbi-monetary-policy-mpc-raises-repo-rate-by-50-bps-to-6-in-stronger-push-to-curb-inflation-12415478",
    "kind": "national"
   }
  ],
  "split": {
   "regional": 12,
   "national": 7
  },
  "quotes": [
   {
    "text": "The MPC noted that reining in inflation is the best guarantee of sustainable growth over the medium term",
    "speaker": "Sanjay Malhotra",
    "role": "RBI Governor",
    "outlet": "The Economic Times",
    "publishedAt": "2026-12-04T05:37:10+00:00",
    "lang": "en",
    "speech": "direct",
    "translated": false
   },
   {
    "text": "रेपो रेट को 0.50 फीसदी बढ़ा दिया गया है। यह रेट 5.50 फीसदी से 0.50 फीसदी बढ़कर अब 6.00 फीसदी हो गया है।",
    "speaker": "Sanjay Malhotra",
    "role": "RBI Governor",
    "outlet": "Navbharat Times",
    "publishedAt": "2026-12-04T05:57:03+00:00",
    "lang": "hi",
    "speech": "reported",
    "translated": false
   },
   {
    "text": "जागतिक बाजारपेठेत अस्थिरता असताना भारताचे बाह्य क्षेत्र भक्कम राहिले आहे, त्यामुळे भांडवली गुंतवणुकीचा ओघ भारतात परत येण्याचे संकेत आहेत.",
    "speaker": "Sanjay Malhotra",
    "role": "RBI Governor",
    "outlet": "Maharashtra Times",
    "publishedAt": "2026-12-04T06:34:00+00:00",
    "lang": "mr",
    "speech": "direct",
    "translated": false
   },
   {
    "text": "പണപ്പെരുപ്പം നിയന്ത്രിക്കുന്നതിന് കർശന നടപടികളുമായി മുന്നോട്ടുപോകേണ്ടതുണ്ടെന്ന്",
    "speaker": "Sanjay Malhotra",
    "role": "RBI Governor",
    "outlet": "Mathrubhumi",
    "publishedAt": "2026-12-04T04:36:46+00:00",
    "lang": "ml",
    "speech": "reported",
    "translated": false
   },
   {
    "text": "The domestic growth-inflation dynamics have changed since the last policy. Headline inflation has exceeded the upper tolerance level of 6%, while core inflation has risen from 3.7% at the beginning of the year to 4.5% in October. Inflation is projected to remain above or close to 6% over the next three quarters",
    "speaker": "Sanjay Malhotra",
    "role": "RBI Governor",
    "outlet": "The Times of India",
    "publishedAt": "2026-12-04T05:09:36+00:00",
    "lang": "en",
    "speech": "direct",
    "translated": false
   },
   {
    "text": "रेपो रेट को 0.50 फीसदी बढ़ा दिया गया है।",
    "speaker": "Sanjay Malhotra",
    "role": "RBI Governor",
    "outlet": "Navbharat Times",
    "publishedAt": "2026-12-04T04:39:41+00:00",
    "lang": "hi",
    "speech": "reported",
    "translated": false
   },
   {
    "text": "तीन दिवस चाललेल्या बैठकीतील सर्व सदस्यांनी सर्वसंमतीने 0.50 टक्क्यांनी रेपो दर वाढवण्यास मंजुरी दिली",
    "speaker": "Sanjay Malhotra",
    "role": "RBI Governor",
    "outlet": "Maharashtra Times",
    "publishedAt": "2026-12-04T04:34:00+00:00",
    "lang": "mr",
    "speech": "reported",
    "translated": false
   },
   {
    "text": "रेपो रेट में 50 बेसिस पॉइंट की बढ़ोतरी की गई है और ये अब फीसदी हो गया है.",
    "speaker": "Sanjay Malhotra",
    "role": "RBI Governor",
    "outlet": "Aaj Tak",
    "publishedAt": "2026-12-04T04:34:51+00:00",
    "lang": "hi",
    "speech": "reported",
    "translated": false
   },
   {
    "text": "In my assessment, this rate increase will trigger a response from most housing finance companies in terms of passing it on to their end customers",
    "speaker": "Pankaj Gadgil",
    "role": "managing director",
    "outlet": "The Economic Times",
    "publishedAt": "2026-12-04T06:07:58+00:00",
    "lang": "en",
    "speech": "direct",
    "translated": false
   },
   {
    "text": "In the first-rate increase of 25 basis points, very few customers actually had a change in EMI. Most customers opted for a change in tenure",
    "speaker": "Pankaj Gadgil",
    "role": "managing director",
    "outlet": "The Economic Times",
    "publishedAt": "2026-12-04T06:07:58+00:00",
    "lang": "en",
    "speech": "direct",
    "translated": false
   },
   {
    "text": "देशाचे आर्थिक वातावरणावर नियंत्रणात ठेवण्यासाठी RBI ने व्याजदरात 50 बेसिस पॉईंट्सची दरवाढ केली आहे. व्याजदर वाढीमुळे देशाच्या रिअल इस्टेट क्षेत्रावर तात्पुरता फरक नक्कीच पडेल पण घरांची वाढती मागणी, शहरीकरण तसेच रस्ते-मेट्रो सारख्या प्रकल्पांमुळे क्षेत्राची वाढ दीर्घकाळ राहील.",
    "speaker": "Dharmendra Raichura",
    "role": "VP",
    "outlet": "Maharashtra Times",
    "publishedAt": "2026-12-04T06:34:00+00:00",
    "lang": "mr",
    "speech": "direct",
    "translated": false
   },
   {
    "text": "RBI कडून रेपो दरात पाव टक्का वाढ केली जाईल ही अटकळ होती. परंतु अर्धा टक्का वाढ करून बाजारात पैसा कमी प्रमाणात सोडून लोकांच्या खर्चाला आवर घालायचा हा प्रयत्न म्हणावा लागेल. सध्याची अशांत भू राजकीय स्थिती, ट्रम्प यांची लहरी नीती, अमेरिका भारत व्यापार कराराचे भिजत घोंगडे आणि महागाई, एल निनोमुळे पिकांची कमी होणारी पैदास या पार्श्वभूमीवर RBI चा निर्णय योग्य वाटतो.",
    "speaker": "Vaibhav Vaze",
    "role": null,
    "outlet": "Maharashtra Times",
    "publishedAt": "2026-12-04T06:34:00+00:00",
    "lang": "mr",
    "speech": "direct",
    "translated": false
   },
   {
    "text": "आरबीआयने केलेली दरवाढ अपेक्षित होती. या दरवाढीमुळे कर्ज देणाऱ्या संस्था व्याजदरात वाढ करण्याची शक्यता आहे. पण ही दरवाढ रेपो रेट वाढीच्या तुलनेने कमीच राहील. पण याचा फटका मध्यम वर्गीयांच्या घर खरेदीवर होऊ शकतो. तर प्रीमियम घरांच्या मागणीत कमतरता जाणवण्याची शक्यता फारसी दिसून येत नाहीये.",
    "speaker": "Mehernosh Tata",
    "role": "MD",
    "outlet": "Maharashtra Times",
    "publishedAt": "2026-12-04T06:34:00+00:00",
    "lang": "mr",
    "speech": "direct",
    "translated": false
   },
   {
    "text": "Borrowers should review what works better for them. Those with sufficient monthly headroom may prefer a higher EMI to avoid stretching the loan for longer, while customers with surplus funds can consider part-prepayments to reduce the outstanding loan and future interest outgo",
    "speaker": "Nakul Saxena",
    "role": "business head – mortgages at Kotak Mahindra Bank",
    "outlet": "The Economic Times",
    "publishedAt": "2026-12-04T06:07:58+00:00",
    "lang": "en",
    "speech": "direct",
    "translated": false
   },
   {
    "text": "The affordability pressure will be highest in the mid-income and affordable housing segments, where buyers are more sensitive to borrowing cost changes. Higher interest rates may prompt some buyers in the segments to defer purchase decisions or downscale their housing choices. Floating rate home loan borrowers feel a repo hike fully and quickly. However, we do not expect any marked slowdown in residential demand in the immediate term,",
    "speaker": "Anuj Puri",
    "role": "Chairman of Anarock Group",
    "outlet": "Deccan Herald",
    "publishedAt": "2026-12-04T05:48:09+00:00",
    "lang": "en",
    "speech": "direct",
    "translated": false
   },
   {
    "text": "The biggest concern earlier was the pressure on the rupee. That concern has eased as the currency has stabilised and even strengthened. Inflation, however, has become the key challenge",
    "speaker": "Pranjul Bhandari",
    "role": "HSBC Chief India Economist",
    "outlet": "Telangana Today",
    "publishedAt": "2026-12-04T05:18:02+00:00",
    "lang": "en",
    "speech": "direct",
    "translated": false
   },
   {
    "text": "On a Rs 10 lakh deposit, every 25 bps increase adds about Rs 2,500 a year, before tax",
    "speaker": "Adhil Shetty",
    "role": "CEO, BankBazaar",
    "outlet": "The Economic Times",
    "publishedAt": "2026-12-04T04:35:18+00:00",
    "lang": "en",
    "speech": "direct",
    "translated": false
   },
   {
    "text": "If lending runs ahead of deposits or liquidity tightens, a higher FD rate is a quick way to bring in funds. This is why FD rates can rise even when the repo rate is unchanged, particularly when a bank is struggling to attract deposits",
    "speaker": "Gurmeet Singh Chawla",
    "role": "managing director, Master Portfolio Services",
    "outlet": "The Economic Times",
    "publishedAt": "2026-12-04T04:35:18+00:00",
    "lang": "en",
    "speech": "direct",
    "translated": false
   }
  ],
  "readings": []
 },
 "recordReading": {
  "id": "05b2ef3e-568e-4d3c-8af6-b241924774cc",
  "sector": "business",
  "subject": "business.economy",
  "outlets": 19,
  "languages": [
   "en",
   "hi",
   "kn",
   "ml",
   "mr",
   "or",
   "ta",
   "te",
   "ur"
  ],
  "latestPublishedAt": "2026-12-04T06:38:52+00:00",
  "firstPublishedAt": "2026-12-04T04:33:55+00:00",
  "lead": "NDTV",
  "outletHeadlines": [
   {
    "outlet": "NDTV",
    "lang": "en",
    "title": "MPC Raises Repo Rate By 50 Bps To 6% In Stronger Push To Curb Inflation",
    "publishedAt": "2026-12-04T04:33:55+00:00"
   },
   {
    "outlet": "Maharashtra Times",
    "lang": "mr",
    "title": "कर्जदार असाल तर रहा खबरदार; RBI कडून सलग दुसरी व्याज दरवाढ, रेपो रेट अर्धा टक्क्यानं वाढवला, तुमच्या कर्जाचा हप्ता किती वाढणार?",
    "publishedAt": "2026-12-04T04:34:00+00:00"
   },
   {
    "outlet": "The Economic Times",
    "lang": "en",
    "title": "RBI MPC: 50 bps repo hike to 6%; key takeaways",
    "publishedAt": "2026-12-04T04:34:07+00:00"
   },
   {
    "outlet": "Navbharat Times",
    "lang": "hi",
    "title": "रेपो रेट में 50 BPS की भारी बढ़ोतरी, महंगाई डायन को रोकने के लिए RBI ने चलाया ब्रह्मास्त्र, बढ़ जाएगी लोन की किस्त",
    "publishedAt": "2026-12-04T04:34:42+00:00"
   },
   {
    "outlet": "Aaj Tak",
    "lang": "hi",
    "title": "RBI ने रेपो रेट बढ़ाया... अब बढ़ जाएगी आपके होम-कार लोन की EMI!",
    "publishedAt": "2026-12-04T04:34:51+00:00"
   },
   {
    "outlet": "Sakshi",
    "lang": "te",
    "title": "మరోసారి ఆర్‌బీఐ వడ్డీ రేట్ల పెంపు",
    "publishedAt": "2026-12-04T04:35:44+00:00"
   },
   {
    "outlet": "Mathrubhumi",
    "lang": "ml",
    "title": "നിരക്കിൽ വൻ വർധന: ഉയർത്തിയത് അര ശതമാനം, വായ്പാ പലിശ കൂടും, റിപ്പോ 6 ശതമാനമായി",
    "publishedAt": "2026-12-04T04:36:46+00:00"
   },
   {
    "outlet": "Deccan Herald",
    "lang": "en",
    "title": "RBI MPC Meeting: Repo rate hiked by 50 bps to 6%",
    "publishedAt": "2026-12-04T04:38:27+00:00"
   },
   {
    "outlet": "Sambad",
    "lang": "or",
    "title": "Reserve Bank: ମୁଦ୍ରାସ୍ଫୀତି ରୋକିବା ପାଇଁ ଆରବିଆଇ ବ୍ୟବହାର କଲା ବ୍ରହ୍ମାସ୍ତ୍ର!; ଋଣ କିସ୍ତି ହେବ ବୃଦ୍ଧି",
    "publishedAt": "2026-12-04T04:48:37+00:00"
   },
   {
    "outlet": "Dharitri",
    "lang": "or",
    "title": "୫୨ ମାସ ପରେ RBIର ବଡ଼ ଘୋଷଣା: ସାଧାରଣ ଲୋକଙ୍କ ପକେଟ୍‌କୁ ମହଙ୍ଗା ମାଡ଼! ବଢ଼ିବ EMI ବୋଝ",
    "publishedAt": "2026-12-04T04:50:24+00:00"
   },
   {
    "outlet": "Scroll.in",
    "lang": "en",
    "title": "RBI raises repo rate by 50 basis points to 6%",
    "publishedAt": "2026-12-04T04:57:11+00:00"
   },
   {
    "outlet": "TV9 Kannada",
    "lang": "kn",
    "title": "ರೆಪೋ ದರ 50 ಮೂಲಾಂಕಗಳಷ್ಟು ಭರ್ಜರಿ ಏರಿಸಿದ ಆರ್​ಬಿಐ; ಜಿಡಿಪಿ ದರದ ಬಗ್ಗೆ ಹೆಚ್ಚು ಆಶಾದಾಯಕ",
    "publishedAt": "2026-12-04T05:02:19+00:00"
   },
   {
    "outlet": "Dinamani",
    "lang": "ta",
    "title": "ரெப்போ வட்டி விகிதம் 6% ஆக உயர்வு: ரிசர்வ் வங்கி அறிவிப்பு",
    "publishedAt": "2026-12-04T05:03:21+00:00"
   },
   {
    "outlet": "Deccan Chronicle",
    "lang": "en",
    "title": "RBI Hikes Repo Rate By 50 Basis Points To 6 Pc To Tame Inflation",
    "publishedAt": "2026-12-04T05:05:20+00:00"
   },
   {
    "outlet": "The Times of India",
    "lang": "en",
    "title": "RBI bites the bullet; raises repo rate by 50 bps; hikes growth, inflation forecasts",
    "publishedAt": "2026-12-04T05:09:36+00:00"
   },
   {
    "outlet": "Qaumi Awaz",
    "lang": "ur",
    "title": "قرضداروں کو آر بی آئی نے دیا زوردار جھٹکا، ریپو ریٹ 50 بیسس پوائنٹس بڑھانے کا اعلان",
    "publishedAt": "2026-12-04T05:10:00+00:00"
   },
   {
    "outlet": "Madhyamam",
    "lang": "ml",
    "title": "റിപ്പോ നിരക്ക് കൂട്ടി ആർ.ബി.ഐ; വായ്പയെടുത്തവർക്ക് പലിശ നിരക്കുകൾ കുത്തനെ ഉയരും",
    "publishedAt": "2026-12-04T05:10:17+00:00"
   },
   {
    "outlet": "Telangana Today",
    "lang": "en",
    "title": "RBI hikes repo rate by 50 bps to 6pc amid inflation concerns",
    "publishedAt": "2026-12-04T05:18:02+00:00"
   },
   {
    "outlet": "Prajavani",
    "lang": "kn",
    "title": "ರೆಪೊ ದರ ಶೇ 6ರಷ್ಟು ಹೆಚ್ಚಳ; 50 ಮೂಲಾಂಶದಷ್ಟು ಏರಿಕೆ: ಆರ್‌ಬಿಐ",
    "publishedAt": "2026-12-04T05:20:38+00:00"
   }
  ],
  "story": {
   "slug": "rbi-may-begin-rate-hikes-as-rate-cut-cycle-ends-e79c85",
   "label": "RBI increases repo rate causing higher EMI for home and car loans",
   "developments": 98
  },
  "photo": {
   "url": "https://akm-img-a-in.tosshub.com/aajtak/images/story/202612/6b124205c7073-rbi-repo-rate-034639172-16x9.jpg",
   "creditOutlet": "Aaj Tak"
  },
  "prismTitle": "RBI increases repo rate leading to higher loan EMI",
  "quote": {
   "text": "The MPC noted that reining in inflation is the best guarantee of sustainable growth over the medium term",
   "speaker": "Sanjay Malhotra",
   "role": "RBI Governor",
   "outlet": "The Economic Times",
   "publishedAt": "2026-12-04T05:37:10+00:00",
   "lang": "en"
  },
  "summary": "The Reserve Bank of India has raised its benchmark repo rate by 50 basis points to 6.00%, its latest move in an effort to bring inflation under control. The hike was reported across major Hindi-language outlets including Aaj Tak, Navbharat Times, and Maharashtra Times, all presenting the decision straightforwardly as an inflation-fighting measure. In practical terms, the rate increase makes borrowing more expensive: existing floating-rate borrowers face higher EMIs, and new loans for homes, vehicles, and businesses will cost more. Banks typically pass such increases on to customers within days. The intended benefit is that costlier credit cools demand, easing price pressures across the economy. The coverage contains no dissenting views or criticism of the decision, suggesting broad acceptance of the central bank's action. The key open question is whether this will be the last hike in the current tightening cycle or whether inflation data will force the RBI to act again. Watch upcoming inflation prints, the RBI's next policy statement and stance language, and how quickly banks transmit the higher rate to loan products.",
  "split": {
   "regional": 12,
   "national": 7
  },
  "reports": [
   {
    "n": 1,
    "outlet": "TV9 Kannada",
    "lang": "kn",
    "publishedAt": "2026-12-04T06:38:52+00:00",
    "title": "ರೆಪೋ ದರ ಶೇ. 6ಕ್ಕೆ ಏರಿಕೆ; ಬ್ಯಾಂಕ್ ಬಡ್ಡಿದರಗಳಲ್ಲೂ ಆಗಲಿದೆ ಏರಿಕೆ; ಸಾಲದ ಕಂತು ಹೆಚ್ಚಲಿದೆ, ಠೇವಣಿ ದರಗಳೂ ಏರಲಿವೆ",
    "url": "https://tv9kannada.com/business/repo-rate-hiked-to-6pc-how-it-affects-loans-and-deposit-rates-explained-1269419.html",
    "kind": "regional"
   },
   {
    "n": 2,
    "outlet": "Maharashtra Times",
    "lang": "mr",
    "publishedAt": "2026-12-04T06:34:00+00:00",
    "title": "रेपो रेट वाढल्यानंतरही मार्केटची उलटी चाल! शेअर बाजारात उसळी कशी आली, त्याची कारणे समजून घ्या",
    "url": "https://maharashtratimes.com/business/share-bazaar/rbi-increased-repo-rate-to-6-percent-why-share-market-is-gaining-know-reasons/articleshow/136440850.cms",
    "kind": "regional"
   },
   {
    "n": 3,
    "outlet": "The Economic Times",
    "lang": "en",
    "publishedAt": "2026-12-04T06:07:58+00:00",
    "title": "Home, car loans to get costlier after RBI's move",
    "url": "https://economictimes.indiatimes.com/news/economy/policy/home-car-loans-to-get-costlier-as-rbi-lifts-repo-rate-by-50-bps/articleshow/136442213.cms",
    "kind": "national"
   },
   {
    "n": 4,
    "outlet": "Navbharat Times",
    "lang": "hi",
    "publishedAt": "2026-12-04T05:57:03+00:00",
    "title": "RBI Repo Rate Hike: RBI ने फिर बढ़ाया रेपो रेट, बढ़ जाएगी आपकी होम और कार लोन की EMI?",
    "url": "https://navbharattimes.indiatimes.com/video/news/rbi-raises-repo-rate-by-50-basis-points-amid-inflation-concerns-emis-may-rise-watch-full-video/videoshow/136442320.cms",
    "kind": "regional"
   },
   {
    "n": 5,
    "outlet": "Deccan Herald",
    "lang": "en",
    "publishedAt": "2026-12-04T05:48:09+00:00",
    "title": "Hike in repo rate by 50 basis points may test budget housing market",
    "url": "https://www.deccanherald.com/business/hike-in-repo-rate-by-50-basis-points-may-test-budget-housing-market-4241633",
    "kind": "national"
   },
   {
    "n": 6,
    "outlet": "Aaj Tak",
    "lang": "hi",
    "publishedAt": "2026-12-04T05:42:31+00:00",
    "title": "रेपो रेट बढ़ा... 20, 30 और 50 लाख के होम लोन पर कितनी कटेगी EMI?",
    "url": "https://www.aajtak.in/business/utility/story/repo-rate-6-percent-hike-50-bps-rbi-decision-impact-loan-emi-calculation-on-20lakh-30lakh-or-50lakhs-loan-tutc-dskc-2713814-2026-12-04?utm_source=rssfeed",
    "kind": "regional"
   }
  ],
  "quotes": [
   {
    "text": "The MPC noted that reining in inflation is the best guarantee of sustainable growth over the medium term",
    "speaker": "Sanjay Malhotra",
    "role": "RBI Governor",
    "outlet": "The Economic Times",
    "publishedAt": "2026-12-04T05:37:10+00:00",
    "lang": "en",
    "speech": "direct",
    "translated": false
   },
   {
    "text": "रेपो रेट को 0.50 फीसदी बढ़ा दिया गया है। यह रेट 5.50 फीसदी से 0.50 फीसदी बढ़कर अब 6.00 फीसदी हो गया है।",
    "speaker": "Sanjay Malhotra",
    "role": "RBI Governor",
    "outlet": "Navbharat Times",
    "publishedAt": "2026-12-04T05:57:03+00:00",
    "lang": "hi",
    "speech": "reported",
    "translated": false
   }
  ],
  "readings": [
   {
    "lens": "markets",
    "name": "Finance / Trader",
    "text": "The RBI's 50 bps hike to 6.00% is a monetary policy catalyst with an assessed moderately negative near-term price impact (confidence 0.8) for Indian equities, particularly rate-sensitive sectors. Higher policy rates raise discount rates and borrowing costs, historically weighing on banks' loan growth, NBFCs, real estate, autos, and highly leveraged borrowers. Financials face a mixed read: net interest margins may widen where deposit repricing lags lending repricing, but credit demand and asset quality risks rise as rates climb. Bonds should see yields firm at the short end, with the magnitude depending on how much tightening was already priced in. Currency dynamics matter — rate differentials can support the rupee if the RBI is tightening ahead of or alongside global peers. Second-order effects include slower capex and consumption-sensitive earnings downgrades. Confirmation or refutation will come from the RBI's forward guidance tone, whether the terminal rate expectation shifts higher, and subsequent inflation prints that determine if more hikes follow. Indian rate-sensitive indices and banking stocks in the sessions following the announcement are the cleanest read on market positioning.",
    "points": [
     "Nifty Bank and rate-sensitive sectors post-announcement",
     "India 10-year G-Sec yield trajectory",
     "INR/USD reaction to rate differential",
     "Upcoming CPI prints shaping terminal rate view"
    ],
    "facts": {
     "sector": "banking",
     "tickers": [
      "CENTRALBK",
      "PSB",
      "BANKBARODA",
      "BANKINDIA",
      "INDIANB",
      "PNB",
      "UNIONBANK",
      "DCBBANK",
      "YESBANK",
      "BANDHANBNK",
      "CUB",
      "SURYODAY",
      "EQUITASBNK",
      "JSFB",
      "UJJIVANSFB",
      "UTKARSHBNK",
      "SBIN",
      "KOTAKBANK"
     ],
     "catalyst": "rate_decision",
     "price_impact": {
      "direction": "up",
      "magnitude": "moderate",
      "confidence": 0.8
     }
    }
   }
  ]
 },
 "stories": [
  {
   "slug": "government-considers-special-session-of-parliame-9c5bcc",
   "label": "Delimitation Bill passes in Lok Sabha",
   "sector": "politics",
   "outlets": 29,
   "developments": 1452,
   "firstSeenAt": "2026-11-12T10:45:33.572832+00:00",
   "lastUpdatedAt": "2026-12-04T08:50:10.404982+00:00",
   "status": "verified"
  },
  {
   "slug": "russia-ukraine-war-39b035",
   "label": "Russia–Ukraine war",
   "sector": "politics",
   "outlets": 32,
   "developments": 783,
   "firstSeenAt": "2026-10-02T09:41:26.903795+00:00",
   "lastUpdatedAt": "2026-12-04T06:40:28.455511+00:00",
   "status": "verified"
  },
  {
   "slug": "the-election-commission-and-voter-roll-row-12e8b2",
   "label": "The Election Commission and voter-roll row",
   "sector": "politics",
   "outlets": 31,
   "developments": 5958,
   "firstSeenAt": "2026-10-02T09:45:16.524221+00:00",
   "lastUpdatedAt": "2026-12-04T07:55:22.517790+00:00",
   "status": "verified"
  },
  {
   "slug": "the-iran-war-2974be",
   "label": "The Iran war",
   "sector": "politics",
   "outlets": 31,
   "developments": 2021,
   "firstSeenAt": "2026-10-02T09:40:39.087412+00:00",
   "lastUpdatedAt": "2026-12-04T08:01:04.226354+00:00",
   "status": "verified"
  },
  {
   "slug": "2026-asian-games-630615",
   "label": "2026 Asian Games",
   "sector": "sports",
   "outlets": 26,
   "developments": 732,
   "firstSeenAt": "2026-10-02T09:42:45.592193+00:00",
   "lastUpdatedAt": "2026-12-04T07:55:29.801675+00:00",
   "status": "verified"
  },
  {
   "slug": "former-punjab-cm-amarinder-singh-meets-rahul-gan-fc3e44",
   "label": "Amarinder Singh returns to Congress party after five years",
   "sector": "politics",
   "outlets": 25,
   "developments": 5,
   "firstSeenAt": "2026-12-04T06:09:57.640078+00:00",
   "lastUpdatedAt": "2026-12-04T08:00:57.027487+00:00",
   "status": "verified"
  },
  {
   "slug": "rbi-may-begin-rate-hikes-as-rate-cut-cycle-ends-e79c85",
   "label": "RBI increases repo rate causing higher EMI for home and car loans",
   "sector": "business",
   "outlets": 27,
   "developments": 98,
   "firstSeenAt": "2026-10-01T22:19:12.091778+00:00",
   "lastUpdatedAt": "2026-12-04T08:05:59.145394+00:00",
   "status": "verified"
  },
  {
   "slug": "supreme-court-grants-bail-to-two-convicts-in-bil-430cde",
   "label": "Supreme Court grants bail to two convicts in Bilkis Bano case",
   "sector": "politics",
   "outlets": 25,
   "developments": 18,
   "firstSeenAt": "2026-11-16T08:15:30.293140+00:00",
   "lastUpdatedAt": "2026-12-04T05:40:33.930675+00:00",
   "status": "verified"
  },
  {
   "slug": "congress-activists-storm-telangana-bhavan-amid-d-aa81f0",
   "label": "Youth Congress workers vandalise BRS MP house and party office",
   "sector": "politics",
   "outlets": 9,
   "developments": 9,
   "firstSeenAt": "2026-12-04T02:40:26.261960+00:00",
   "lastUpdatedAt": "2026-12-04T08:45:02.550433+00:00",
   "status": "verified"
  },
  {
   "slug": "students-protest-in-prayagraj-and-former-ias-off-c775ea",
   "label": "Students protest in Prayagraj and former IAS officer Divya Mittal joins",
   "sector": "other",
   "outlets": 9,
   "developments": 9,
   "firstSeenAt": "2026-12-01T11:45:10.959390+00:00",
   "lastUpdatedAt": "2026-12-04T08:42:40.861090+00:00",
   "status": "verified"
  }
 ],
 "story": {
  "slug": "rbi-may-begin-rate-hikes-as-rate-cut-cycle-ends-e79c85",
  "label": "RBI increases repo rate causing higher EMI for home and car loans",
  "sector": "business",
  "status": "verified",
  "activity": "active",
  "daysRunning": 70,
  "developments": 98,
  "outlets": 27,
  "outletsListed": 27,
  "languages": [
   "en",
   "hi",
   "kn",
   "ml",
   "or",
   "te",
   "mr",
   "ta",
   "ur"
  ],
  "first": {
   "id": "bef710e7-317f-4168-bdd1-3c211f94bf4b",
   "title": "ETMarkets Smart Talk | Rate-cut cycle over, RBI may be at cusp of rate hikes; yields could inch higher: Puneet Pal",
   "at": "2026-09-26T07:10:20+00:00",
   "outlets": 1,
   "outlet": "The Economic Times",
   "lang": "en",
   "outletHeadlines": [
    {
     "outlet": "The Economic Times",
     "lang": "en",
     "title": "ETMarkets Smart Talk | Rate-cut cycle over, RBI may be at cusp of rate hikes; yields could inch higher: Puneet Pal",
     "publishedAt": "2026-09-26T07:10:20+00:00"
    }
   ],
   "prismTitle": "RBI may begin rate hikes as rate-cut cycle ends",
   "languages": [
    "en"
   ]
  },
  "latest": {
   "id": "87197c6c-4771-4a27-ac51-d6bc6fd1aff4",
   "title": "’یہ مودی کا وصولی ماڈل ہے‘، ریپو ریٹ میں اضافہ پر کانگریس کا سخت رد عمل",
   "at": "2026-12-04T07:41:00+00:00",
   "outlets": 1,
   "outlet": "Qaumi Awaz",
   "lang": "ur",
   "outletHeadlines": [
    {
     "outlet": "Qaumi Awaz",
     "lang": "ur",
     "title": "’یہ مودی کا وصولی ماڈل ہے‘، ریپو ریٹ میں اضافہ پر کانگریس کا سخت رد عمل",
     "publishedAt": "2026-12-04T07:41:00+00:00"
    }
   ],
   "prismTitle": "Congress criticizes the Modi government following an RBI repo rate hike",
   "languages": [
    "ur"
   ]
  },
  "timeline": [
   {
    "id": "87197c6c-4771-4a27-ac51-d6bc6fd1aff4",
    "title": "’یہ مودی کا وصولی ماڈل ہے‘، ریپو ریٹ میں اضافہ پر کانگریس کا سخت رد عمل",
    "at": "2026-12-04T07:41:00+00:00",
    "outlets": 1,
    "outlet": "Qaumi Awaz",
    "lang": "ur",
    "outletHeadlines": [
     {
      "outlet": "Qaumi Awaz",
      "lang": "ur",
      "title": "’یہ مودی کا وصولی ماڈل ہے‘، ریپو ریٹ میں اضافہ پر کانگریس کا سخت رد عمل",
      "publishedAt": "2026-12-04T07:41:00+00:00"
     }
    ],
    "prismTitle": "Congress criticizes the Modi government following an RBI repo rate hike",
    "languages": [
     "ur"
    ]
   },
   {
    "id": "9cb09337-9c18-479e-ad12-67236a02dcaa",
    "title": "More Rate Hikes Ahead? RBI Governor Malhotra Keeps Door Open For Further Tightening",
    "at": "2026-12-04T07:38:20+00:00",
    "outlets": 1,
    "outlet": "NDTV",
    "lang": "en",
    "outletHeadlines": [
     {
      "outlet": "NDTV",
      "lang": "en",
      "title": "More Rate Hikes Ahead? RBI Governor Malhotra Keeps Door Open For Further Tightening",
      "publishedAt": "2026-12-04T07:38:20+00:00"
     }
    ],
    "prismTitle": "RBI Governor Malhotra keeps door open for further rate hikes"
   },
   {
    "id": "b365cf46-894d-4acf-866b-6ba52cc93a92",
    "title": "Markets rally after RBI rate hike",
    "at": "2026-12-04T06:03:54+00:00",
    "outlets": 2,
    "outlet": "Telangana Today",
    "lang": "en",
    "outletHeadlines": [
     {
      "outlet": "Telangana Today",
      "lang": "en",
      "title": "Markets rally after RBI rate hike",
      "publishedAt": "2026-12-04T06:03:54+00:00"
     },
     {
      "outlet": "Aaj Tak",
      "lang": "hi",
      "title": "देश रुकने वाला नहीं है... RBI ने बढ़ाया GDP ग्रोथ का अनुमान",
      "publishedAt": "2026-12-04T06:50:30+00:00"
     }
    ],
    "prismTitle": "Markets rally after RBI rate hike"
   },
   {
    "id": "14bb8422-5bae-4341-b564-32ce7e259c80",
    "title": "Bank Nifty Rebounds 1,300 Points From Day's Low After Surprise 50 Bps Rate Hike",
    "at": "2026-12-04T05:31:20+00:00",
    "outlets": 1,
    "outlet": "NDTV",
    "lang": "en",
    "outletHeadlines": [
     {
      "outlet": "NDTV",
      "lang": "en",
      "title": "Bank Nifty Rebounds 1,300 Points From Day's Low After Surprise 50 Bps Rate Hike",
      "publishedAt": "2026-12-04T05:31:20+00:00"
     }
    ],
    "prismTitle": "Bank Nifty Rebounds 1,300 Points After Unexpected Rate Hike"
   },
   {
    "id": "81bd9a99-7842-4bee-a745-ad03bac4eb70",
    "title": "RBI allows banks to issue general purpose bonds",
    "at": "2026-12-04T05:10:36+00:00",
    "outlets": 2,
    "outlet": "The Economic Times",
    "lang": "en",
    "outletHeadlines": [
     {
      "outlet": "The Economic Times",
      "lang": "en",
      "title": "RBI allows banks to issue general purpose bonds",
      "publishedAt": "2026-12-04T05:10:36+00:00"
     },
     {
      "outlet": "Hindustan Times",
      "lang": "en",
      "title": "RBI proposes allowing banks to issue general-purpose bonds",
      "publishedAt": "2026-12-04T06:16:38+00:00"
     }
    ],
    "prismTitle": "RBI allows banks to issue general purpose bonds"
   },
   {
    "id": "add3d092-f200-4b2f-9bfd-bd5e6c7be40c",
    "title": "Monetary Policy Statement, 2026-27 Resolution of the Monetary Policy Committee  December 2 to 4, 2026",
    "at": "2026-12-04T04:50:00+00:00",
    "outlets": 1,
    "outlet": "Reserve Bank of India",
    "lang": "en",
    "outletHeadlines": [
     {
      "outlet": "Reserve Bank of India",
      "lang": "en",
      "title": "Monetary Policy Statement, 2026-27 Resolution of the Monetary Policy Committee  December 2 to 4, 2026",
      "publishedAt": "2026-12-04T04:50:00+00:00"
     }
    ],
    "prismTitle": "Monetary Policy Committee Concludes Meeting for Fiscal Year 2026-27"
   },
   {
    "id": "05b2ef3e-568e-4d3c-8af6-b241924774cc",
    "title": "MPC Raises Repo Rate By 50 Bps To 6% In Stronger Push To Curb Inflation",
    "at": "2026-12-04T04:33:55+00:00",
    "outlets": 19,
    "outlet": "NDTV",
    "lang": "en",
    "outletHeadlines": [
     {
      "outlet": "NDTV",
      "lang": "en",
      "title": "MPC Raises Repo Rate By 50 Bps To 6% In Stronger Push To Curb Inflation",
      "publishedAt": "2026-12-04T04:33:55+00:00"
     },
     {
      "outlet": "Maharashtra Times",
      "lang": "mr",
      "title": "कर्जदार असाल तर रहा खबरदार; RBI कडून सलग दुसरी व्याज दरवाढ, रेपो रेट अर्धा टक्क्यानं वाढवला, तुमच्या कर्जाचा हप्ता किती वाढणार?",
      "publishedAt": "2026-12-04T04:34:00+00:00"
     },
     {
      "outlet": "The Economic Times",
      "lang": "en",
      "title": "RBI MPC: 50 bps repo hike to 6%; key takeaways",
      "publishedAt": "2026-12-04T04:34:07+00:00"
     },
     {
      "outlet": "Navbharat Times",
      "lang": "hi",
      "title": "रेपो रेट में 50 BPS की भारी बढ़ोतरी, महंगाई डायन को रोकने के लिए RBI ने चलाया ब्रह्मास्त्र, बढ़ जाएगी लोन की किस्त",
      "publishedAt": "2026-12-04T04:34:42+00:00"
     },
     {
      "outlet": "Aaj Tak",
      "lang": "hi",
      "title": "RBI ने रेपो रेट बढ़ाया... अब बढ़ जाएगी आपके होम-कार लोन की EMI!",
      "publishedAt": "2026-12-04T04:34:51+00:00"
     },
     {
      "outlet": "Sakshi",
      "lang": "te",
      "title": "మరోసారి ఆర్‌బీఐ వడ్డీ రేట్ల పెంపు",
      "publishedAt": "2026-12-04T04:35:44+00:00"
     },
     {
      "outlet": "Mathrubhumi",
      "lang": "ml",
      "title": "നിരക്കിൽ വൻ വർധന: ഉയർത്തിയത് അര ശതമാനം, വായ്പാ പലിശ കൂടും, റിപ്പോ 6 ശതമാനമായി",
      "publishedAt": "2026-12-04T04:36:46+00:00"
     },
     {
      "outlet": "Deccan Herald",
      "lang": "en",
      "title": "RBI MPC Meeting: Repo rate hiked by 50 bps to 6%",
      "publishedAt": "2026-12-04T04:38:27+00:00"
     },
     {
      "outlet": "Sambad",
      "lang": "or",
      "title": "Reserve Bank: ମୁଦ୍ରାସ୍ଫୀତି ରୋକିବା ପାଇଁ ଆରବିଆଇ ବ୍ୟବହାର କଲା ବ୍ରହ୍ମାସ୍ତ୍ର!; ଋଣ କିସ୍ତି ହେବ ବୃଦ୍ଧି",
      "publishedAt": "2026-12-04T04:48:37+00:00"
     },
     {
      "outlet": "Dharitri",
      "lang": "or",
      "title": "୫୨ ମାସ ପରେ RBIର ବଡ଼ ଘୋଷଣା: ସାଧାରଣ ଲୋକଙ୍କ ପକେଟ୍‌କୁ ମହଙ୍ଗା ମାଡ଼! ବଢ଼ିବ EMI ବୋଝ",
      "publishedAt": "2026-12-04T04:50:24+00:00"
     },
     {
      "outlet": "Scroll.in",
      "lang": "en",
      "title": "RBI raises repo rate by 50 basis points to 6%",
      "publishedAt": "2026-12-04T04:57:11+00:00"
     },
     {
      "outlet": "TV9 Kannada",
      "lang": "kn",
      "title": "ರೆಪೋ ದರ 50 ಮೂಲಾಂಕಗಳಷ್ಟು ಭರ್ಜರಿ ಏರಿಸಿದ ಆರ್​ಬಿಐ; ಜಿಡಿಪಿ ದರದ ಬಗ್ಗೆ ಹೆಚ್ಚು ಆಶಾದಾಯಕ",
      "publishedAt": "2026-12-04T05:02:19+00:00"
     },
     {
      "outlet": "Dinamani",
      "lang": "ta",
      "title": "ரெப்போ வட்டி விகிதம் 6% ஆக உயர்வு: ரிசர்வ் வங்கி அறிவிப்பு",
      "publishedAt": "2026-12-04T05:03:21+00:00"
     },
     {
      "outlet": "Deccan Chronicle",
      "lang": "en",
      "title": "RBI Hikes Repo Rate By 50 Basis Points To 6 Pc To Tame Inflation",
      "publishedAt": "2026-12-04T05:05:20+00:00"
     },
     {
      "outlet": "The Times of India",
      "lang": "en",
      "title": "RBI bites the bullet; raises repo rate by 50 bps; hikes growth, inflation forecasts",
      "publishedAt": "2026-12-04T05:09:36+00:00"
     },
     {
      "outlet": "Qaumi Awaz",
      "lang": "ur",
      "title": "قرضداروں کو آر بی آئی نے دیا زوردار جھٹکا، ریپو ریٹ 50 بیسس پوائنٹس بڑھانے کا اعلان",
      "publishedAt": "2026-12-04T05:10:00+00:00"
     },
     {
      "outlet": "Madhyamam",
      "lang": "ml",
      "title": "റിപ്പോ നിരക്ക് കൂട്ടി ആർ.ബി.ഐ; വായ്പയെടുത്തവർക്ക് പലിശ നിരക്കുകൾ കുത്തനെ ഉയരും",
      "publishedAt": "2026-12-04T05:10:17+00:00"
     },
     {
      "outlet": "Telangana Today",
      "lang": "en",
      "title": "RBI hikes repo rate by 50 bps to 6pc amid inflation concerns",
      "publishedAt": "2026-12-04T05:18:02+00:00"
     },
     {
      "outlet": "Prajavani",
      "lang": "kn",
      "title": "ರೆಪೊ ದರ ಶೇ 6ರಷ್ಟು ಹೆಚ್ಚಳ; 50 ಮೂಲಾಂಶದಷ್ಟು ಏರಿಕೆ: ಆರ್‌ಬಿಐ",
      "publishedAt": "2026-12-04T05:20:38+00:00"
     }
    ],
    "prismTitle": "RBI increases repo rate leading to higher loan EMI"
   },
   {
    "id": "19a66767-151c-4c0a-af0b-d7dc4426e9c7",
    "title": "चार साल में सबसे बड़ा झटका देने की तैयारी में RBI, कितनी बढ़ेगी लोन की किस्त? कुछ देर में होगी घोषणा",
    "at": "2026-12-04T02:14:26+00:00",
    "outlets": 1,
    "outlet": "Navbharat Times",
    "lang": "hi",
    "outletHeadlines": [
     {
      "outlet": "Navbharat Times",
      "lang": "hi",
      "title": "चार साल में सबसे बड़ा झटका देने की तैयारी में RBI, कितनी बढ़ेगी लोन की किस्त? कुछ देर में होगी घोषणा",
      "publishedAt": "2026-12-04T02:14:26+00:00"
     }
    ],
    "prismTitle": "RBI prepares for major repo rate hike impacting loan installments"
   },
   {
    "id": "a3f5e980-b371-4d67-9968-b5382069eba7",
    "title": "RBI repo rate: ମୁଦ୍ରା ନୀତି ସମୀକ୍ଷା ରିପୋର୍ଟ ଆଜି, ରେପୋ ହାର ବଢ଼ିପାରେ",
    "at": "2026-12-03T18:50:37+00:00",
    "outlets": 3,
    "outlet": "Sambad",
    "lang": "or",
    "outletHeadlines": [
     {
      "outlet": "Sambad",
      "lang": "or",
      "title": "RBI repo rate: ମୁଦ୍ରା ନୀତି ସମୀକ୍ଷା ରିପୋର୍ଟ ଆଜି, ରେପୋ ହାର ବଢ଼ିପାରେ",
      "publishedAt": "2026-12-03T18:50:37+00:00"
     },
     {
      "outlet": "Aaj Tak",
      "lang": "hi",
      "title": "कुछ देर में RBI सुनाएगा फैसला, बढ़ेगी या घटेगी आपके लोन की EMI?",
      "publishedAt": "2026-12-04T02:12:34+00:00"
     },
     {
      "outlet": "Deccan Chronicle",
      "lang": "en",
      "title": "RBI MPC to Announce Policy Decision Today Amid Inflation Concerns, Strong Growth",
      "publishedAt": "2026-12-04T03:13:46+00:00"
     }
    ],
    "prismTitle": "RBI monetary policy report expected today amid possibility of repo rate hike"
   },
   {
    "id": "cf4dfbab-8d68-467e-82cd-6e4c6e2a76dd",
    "title": "RBI Rate Decision: Will Your Home And Car Loans Become More Expensive?",
    "at": "2026-12-03T15:11:16+00:00",
    "outlets": 1,
    "outlet": "NDTV",
    "lang": "en",
    "outletHeadlines": [
     {
      "outlet": "NDTV",
      "lang": "en",
      "title": "RBI Rate Decision: Will Your Home And Car Loans Become More Expensive?",
      "publishedAt": "2026-12-03T15:11:16+00:00"
     }
    ],
    "prismTitle": "RBI Rate Decision: Will Your Home And Car Loans Become More Expensive?"
   },
   {
    "id": "422a55e2-2c43-47eb-867b-bcfd2bf4790a",
    "title": "ಆರ್​ಬಿಐ ಎಂಪಿಸಿ ಸಭೆ: ರೆಪೋ ದರ 50 ಮೂಲಾಂಕಗಳಷ್ಟು ಏರುತ್ತಾ? ಬಡ್ಡಿದರ ಹೆಚ್ಚಿಸುವುದು ರಿಸ್ಕ್ ಎನ್ನುತ್ತಿದ್ದಾರೆ ಕೆಲ ಆರ್ಥಿಕ ತಜ್ಞರು",
    "at": "2026-12-03T10:35:07+00:00",
    "outlets": 2,
    "outlet": "TV9 Kannada",
    "lang": "kn",
    "outletHeadlines": [
     {
      "outlet": "TV9 Kannada",
      "lang": "kn",
      "title": "ಆರ್​ಬಿಐ ಎಂಪಿಸಿ ಸಭೆ: ರೆಪೋ ದರ 50 ಮೂಲಾಂಕಗಳಷ್ಟು ಏರುತ್ತಾ? ಬಡ್ಡಿದರ ಹೆಚ್ಚಿಸುವುದು ರಿಸ್ಕ್ ಎನ್ನುತ್ತಿದ್ದಾರೆ ಕೆಲ ಆರ್ಥಿಕ ತಜ್ಞರು",
      "publishedAt": "2026-12-03T10:35:07+00:00"
     },
     {
      "outlet": "The Economic Times",
      "lang": "en",
      "title": "RBI MPC: Repo rate decision date, time, details",
      "publishedAt": "2026-12-03T15:08:27+00:00"
     }
    ],
    "prismTitle": "RBI Monetary Policy Committee Meets to Decide on Repo Rate Hike"
   },
   {
    "id": "c3e4a0f4-31d3-42d7-be2a-b6914ec0be03",
    "title": "Inflation, Rupee In Focus As RBI Likely To Hike Repo Rate Again",
    "at": "2026-12-03T04:29:09+00:00",
    "outlets": 2,
    "outlet": "NDTV",
    "lang": "en",
    "outletHeadlines": [
     {
      "outlet": "NDTV",
      "lang": "en",
      "title": "Inflation, Rupee In Focus As RBI Likely To Hike Repo Rate Again",
      "publishedAt": "2026-12-03T04:29:09+00:00"
     },
     {
      "outlet": "The Economic Times",
      "lang": "en",
      "title": "RBI set for another rate hike as inflation bites",
      "publishedAt": "2026-12-03T04:55:41+00:00"
     }
    ],
    "prismTitle": "Inflation and Rupee in Focus as RBI Likely to Hike Rates"
   },
   {
    "id": "789012d5-5281-4f66-860a-090e2b07f14b",
    "title": "Food inflation climbs 8.9 per-cent in October, adding pressure on RBI",
    "at": "2026-12-03T04:07:51+00:00",
    "outlets": 1,
    "outlet": "Telangana Today",
    "lang": "en",
    "outletHeadlines": [
     {
      "outlet": "Telangana Today",
      "lang": "en",
      "title": "Food inflation climbs 8.9 per-cent in October, adding pressure on RBI",
      "publishedAt": "2026-12-03T04:07:51+00:00"
     }
    ],
    "prismTitle": "Food Inflation Climbs 8.9 Per Cent In October Adding Pressure On RBI"
   },
   {
    "id": "883e9be4-60d8-452a-b066-4a06b08eba36",
    "title": "MPC Begins 3 Day Meet",
    "at": "2026-12-02T16:59:36+00:00",
    "outlets": 1,
    "outlet": "Deccan Chronicle",
    "lang": "en",
    "outletHeadlines": [
     {
      "outlet": "Deccan Chronicle",
      "lang": "en",
      "title": "MPC Begins 3 Day Meet",
      "publishedAt": "2026-12-02T16:59:36+00:00"
     }
    ],
    "prismTitle": "MPC Begins 3 Day Meet"
   },
   {
    "id": "76314e2c-0852-4a2c-9df4-218b5a4c83e3",
    "title": "Pain ahead for home loan borrowers: EMIs may go up",
    "at": "2026-12-02T09:39:12+00:00",
    "outlets": 2,
    "outlet": "The Economic Times",
    "lang": "en",
    "outletHeadlines": [
     {
      "outlet": "The Economic Times",
      "lang": "en",
      "title": "Pain ahead for home loan borrowers: EMIs may go up",
      "publishedAt": "2026-12-02T09:39:12+00:00"
     },
     {
      "outlet": "Madhyamam",
      "lang": "ml",
      "title": "ആർ.ബി.ഐ പലിശ നിരക്ക് ഉയർന്നാൽ ഭവനവായ്പക്കാർക്ക് തിരിച്ചടി; 50 ലക്ഷം വായ്പക്ക് അഞ്ച് ലക്ഷം വരെ അധിക ബാധ്യത",
      "publishedAt": "2026-12-03T04:14:54+00:00"
     }
    ],
    "prismTitle": "Home loan borrowers face higher EMIs due to potential rate hikes"
   },
   {
    "id": "57127a38-f73b-4c8b-87e0-e7ecb31a1e29",
    "title": "RBI MPC meeting: Economists divided over 25 or 50 basis-point repo rate hike",
    "at": "2026-12-02T07:10:38+00:00",
    "outlets": 1,
    "outlet": "Telangana Today",
    "lang": "en",
    "outletHeadlines": [
     {
      "outlet": "Telangana Today",
      "lang": "en",
      "title": "RBI MPC meeting: Economists divided over 25 or 50 basis-point repo rate hike",
      "publishedAt": "2026-12-02T07:10:38+00:00"
     }
    ],
    "prismTitle": "Economists Divided Over 25 Or 50 Basis-Point Repo Rate Hike"
   },
   {
    "id": "19c28114-4a75-4f1c-b07f-c97126d33b50",
    "title": "रेपो रेट में चार साल बाद हो सकती है इतनी बड़ी बढ़ोतरी, जान लीजिए वजह",
    "at": "2026-11-30T02:58:11+00:00",
    "outlets": 1,
    "outlet": "Navbharat Times",
    "lang": "hi",
    "outletHeadlines": [
     {
      "outlet": "Navbharat Times",
      "lang": "hi",
      "title": "रेपो रेट में चार साल बाद हो सकती है इतनी बड़ी बढ़ोतरी, जान लीजिए वजह",
      "publishedAt": "2026-11-30T02:58:11+00:00"
     }
    ],
    "prismTitle": "Repo rate may see significant hike after four years"
   },
   {
    "id": "a3787807-325a-42e5-ac14-4fc3b706a9c9",
    "title": "ಮುಂಬೈ: ಡಿಸೆಂಬರ್ 2ರಿಂದ ಆರ್‌ಬಿಐ ಎಂಪಿಸಿ ಸಭೆ, ರೆಪೊ ದರ ಶೇ 0.25 ಏರಿಕೆ ಸಾಧ್ಯತೆ",
    "at": "2026-11-30T00:40:00+00:00",
    "outlets": 1,
    "outlet": "Prajavani",
    "lang": "kn",
    "outletHeadlines": [
     {
      "outlet": "Prajavani",
      "lang": "kn",
      "title": "ಮುಂಬೈ: ಡಿಸೆಂಬರ್ 2ರಿಂದ ಆರ್‌ಬಿಐ ಎಂಪಿಸಿ ಸಭೆ, ರೆಪೊ ದರ ಶೇ 0.25 ಏರಿಕೆ ಸಾಧ್ಯತೆ",
      "publishedAt": "2026-11-30T00:40:00+00:00"
     }
    ],
    "prismTitle": "RBI Monetary Policy Committee meets December 2 to discuss repo rates"
   },
   {
    "id": "6406a7e0-a174-4643-9a4f-35ab1b23e081",
    "title": "RBI likely to hike policy interest rates; home, auto loan EMIs to go up",
    "at": "2026-11-29T21:27:51+00:00",
    "outlets": 2,
    "outlet": "Deccan Herald",
    "lang": "en",
    "outletHeadlines": [
     {
      "outlet": "Deccan Herald",
      "lang": "en",
      "title": "RBI likely to hike policy interest rates; home, auto loan EMIs to go up",
      "publishedAt": "2026-11-29T21:27:51+00:00"
     },
     {
      "outlet": "Aaj Tak",
      "lang": "hi",
      "title": "दिसंबर के पहले हफ्ते ही लगने वाला है झटका, 2 तारीख से शुरू होगी ये बैठक",
      "publishedAt": "2026-11-30T06:44:31+00:00"
     }
    ],
    "prismTitle": "RBI likely to hike policy interest rates, increasing loan costs"
   },
   {
    "id": "53453464-c3f2-4b43-8b52-35ccb0c9c0f2",
    "title": "Economists Raise December RBI Rate Hike Call To 50 Bps",
    "at": "2026-11-29T15:09:09+00:00",
    "outlets": 1,
    "outlet": "Deccan Chronicle",
    "lang": "en",
    "outletHeadlines": [
     {
      "outlet": "Deccan Chronicle",
      "lang": "en",
      "title": "Economists Raise December RBI Rate Hike Call To 50 Bps",
      "publishedAt": "2026-11-29T15:09:09+00:00"
     }
    ],
    "prismTitle": "Economists Raise December RBI Rate Hike Call To 50 Bps"
   },
   {
    "id": "83d8c0a9-76da-49d0-971a-029907e37adf",
    "title": "RBI may hike repo rate by 50 bps in December",
    "at": "2026-11-29T13:37:25+00:00",
    "outlets": 3,
    "outlet": "The Economic Times",
    "lang": "en",
    "outletHeadlines": [
     {
      "outlet": "The Economic Times",
      "lang": "en",
      "title": "RBI may hike repo rate by 50 bps in December",
      "publishedAt": "2026-11-29T13:37:25+00:00"
     },
     {
      "outlet": "Hindustan Times",
      "lang": "en",
      "title": "RBI may hike repo rate by 50 bps to 6% in December, pause rate changes through FY28: SBI Research",
      "publishedAt": "2026-11-29T15:18:14+00:00"
     },
     {
      "outlet": "NDTV",
      "lang": "en",
      "title": "A 25 Bps Hike Now An Outlier: Why SBI Research Sees RBI MPC Lifting Repo Rate To 6%",
      "publishedAt": "2026-11-29T17:52:42+00:00"
     }
    ],
    "prismTitle": "RBI may hike repo rate by 50 bps in December"
   },
   {
    "id": "c26edb7a-4ff5-43b6-833e-b081f10a4571",
    "title": "25 or 50 bps? Experts divided on RBI’s next rate move",
    "at": "2026-11-29T11:09:40+00:00",
    "outlets": 1,
    "outlet": "The Economic Times",
    "lang": "en",
    "outletHeadlines": [
     {
      "outlet": "The Economic Times",
      "lang": "en",
      "title": "25 or 50 bps? Experts divided on RBI’s next rate move",
      "publishedAt": "2026-11-29T11:09:40+00:00"
     }
    ],
    "prismTitle": "Experts Divided on Reserve Bank of India Interest Rate Hike"
   },
   {
    "id": "e7150884-8186-4b3c-83ab-73e7f2d1c14f",
    "title": "RBI likely to raise rates by 50 bps in December policy: SBI Research",
    "at": "2026-11-29T04:36:03+00:00",
    "outlets": 1,
    "outlet": "Telangana Today",
    "lang": "en",
    "outletHeadlines": [
     {
      "outlet": "Telangana Today",
      "lang": "en",
      "title": "RBI likely to raise rates by 50 bps in December policy: SBI Research",
      "publishedAt": "2026-11-29T04:36:03+00:00"
     }
    ],
    "prismTitle": "RBI likely to raise rates by 50 bps in December policy"
   },
   {
    "id": "6bd80eb7-cad5-4d97-9026-acedeedb68ea",
    "title": "Bond market to stay cautious ahead of RBI policy: Equirus",
    "at": "2026-11-28T06:13:58+00:00",
    "outlets": 1,
    "outlet": "The Economic Times",
    "lang": "en",
    "outletHeadlines": [
     {
      "outlet": "The Economic Times",
      "lang": "en",
      "title": "Bond market to stay cautious ahead of RBI policy: Equirus",
      "publishedAt": "2026-11-28T06:13:58+00:00"
     }
    ],
    "prismTitle": "Bond market to stay cautious ahead of RBI policy: Equirus"
   },
   {
    "id": "0128ff74-c0f3-45a7-a708-b9926398c9f1",
    "title": "क्या RBI फिर से बढ़ा सकता है रेपो रेट? दरों में 0.50% बढ़त का अनुमान, जानें आपकी EMI और लोन पर क्या होगा असर",
    "at": "2026-11-28T03:48:39+00:00",
    "outlets": 1,
    "outlet": "Navbharat Times",
    "lang": "hi",
    "outletHeadlines": [
     {
      "outlet": "Navbharat Times",
      "lang": "hi",
      "title": "क्या RBI फिर से बढ़ा सकता है रेपो रेट? दरों में 0.50% बढ़त का अनुमान, जानें आपकी EMI और लोन पर क्या होगा असर",
      "publishedAt": "2026-11-28T03:48:39+00:00"
     }
    ],
    "prismTitle": "RBI may increase repo rate by 0.50% in December"
   },
   {
    "id": "9bcff735-8144-457f-a3f6-a65b7ce31b8d",
    "title": "सगळीकडूनच महागाईच मार! व्याजदर वाढीकडे RBI ची कूच; तुमचा EMI किती वाढणार? पाहा कर्जावर अतिरिक्त किती पैसे द्यावे लागणार",
    "at": "2026-11-27T07:53:00+00:00",
    "outlets": 1,
    "outlet": "Maharashtra Times",
    "lang": "mr",
    "outletHeadlines": [
     {
      "outlet": "Maharashtra Times",
      "lang": "mr",
      "title": "सगळीकडूनच महागाईच मार! व्याजदर वाढीकडे RBI ची कूच; तुमचा EMI किती वाढणार? पाहा कर्जावर अतिरिक्त किती पैसे द्यावे लागणार",
      "publishedAt": "2026-11-27T07:53:00+00:00"
     }
    ],
    "prismTitle": "RBI to likely raise repo rate, impacting monthly EMI payments"
   },
   {
    "id": "2a359020-d1cd-4c33-a730-f3f9bbdf1949",
    "title": "50 bps rate hike still possible in Dec amid stronger growth, higher inflation: Report",
    "at": "2026-11-27T05:22:32+00:00",
    "outlets": 1,
    "outlet": "Telangana Today",
    "lang": "en",
    "outletHeadlines": [
     {
      "outlet": "Telangana Today",
      "lang": "en",
      "title": "50 bps rate hike still possible in Dec amid stronger growth, higher inflation: Report",
      "publishedAt": "2026-11-27T05:22:32+00:00"
     }
    ],
    "prismTitle": "50 bps rate hike still possible in Dec amid stronger growth"
   },
   {
    "id": "4b284a67-9fbf-425d-aaee-1908d9ceb585",
    "title": "RBI Rate Hike In December? Deutsche Bank Sees 50 Bps Move, Repo At 6.25%",
    "at": "2026-11-27T04:30:08+00:00",
    "outlets": 1,
    "outlet": "NDTV",
    "lang": "en",
    "outletHeadlines": [
     {
      "outlet": "NDTV",
      "lang": "en",
      "title": "RBI Rate Hike In December? Deutsche Bank Sees 50 Bps Move, Repo At 6.25%",
      "publishedAt": "2026-11-27T04:30:08+00:00"
     }
    ],
    "prismTitle": "Deutsche Bank forecasts 50 basis point RBI rate hike in December"
   },
   {
    "id": "1b6ad7b9-4e5d-42df-b7d9-18e481c1b49b",
    "title": "బియ్యం, పప్పులు, వంట నూనెల ధరలకు రెక్కలు.. పెరుగుతున్న ద్రవ్యోల్బణంతో పేద, మధ్యతరగతి కుటుంబాలపై భారం ఎంత?",
    "at": "2026-11-26T03:44:14+00:00",
    "outlets": 1,
    "outlet": "BBC News Telugu",
    "lang": "te",
    "outletHeadlines": [
     {
      "outlet": "BBC News Telugu",
      "lang": "te",
      "title": "బియ్యం, పప్పులు, వంట నూనెల ధరలకు రెక్కలు.. పెరుగుతున్న ద్రవ్యోల్బణంతో పేద, మధ్యతరగతి కుటుంబాలపై భారం ఎంత?",
      "publishedAt": "2026-11-26T03:44:14+00:00"
     }
    ],
    "prismTitle": "Food inflation drives rising costs for Indian families"
   },
   {
    "id": "1e9bf0a1-0b1d-46e9-a2a3-dcd15bdf6c98",
    "title": "रेपो रेटवर निर्णय येण्यापूर्वी SBI चा RBI ला सल्ला, 50 बेसिस पॉईंट्सची वाढ नको; कारणंही सांगितली",
    "at": "2026-11-24T09:30:00+00:00",
    "outlets": 2,
    "outlet": "Maharashtra Times",
    "lang": "mr",
    "outletHeadlines": [
     {
      "outlet": "Maharashtra Times",
      "lang": "mr",
      "title": "रेपो रेटवर निर्णय येण्यापूर्वी SBI चा RBI ला सल्ला, 50 बेसिस पॉईंट्सची वाढ नको; कारणंही सांगितली",
      "publishedAt": "2026-11-24T09:30:00+00:00"
     },
     {
      "outlet": "Amar Ujala",
      "lang": "hi",
      "title": "ब्याज दरों में बढ़ोतरी से अर्थव्यवस्था को झटका!: 0.25% वृद्धि का अनुमान; एसबीआई ने दी वित्तीय संकट की चेतावनी",
      "publishedAt": "2026-11-24T23:19:05+00:00"
     }
    ],
    "prismTitle": "SBI advises RBI to limit repo rate hike to 25 basis points"
   },
   {
    "id": "5a9ac77c-a68e-43a6-9170-bd54e6b3ec34",
    "title": "भारताच्या अर्थ वाढीला नेमका धोका कशाचा? बड्या कंपनीचा अंदाज, RBI व्याजदराचेही वर्तवले भाकीत",
    "at": "2026-11-23T15:05:00+00:00",
    "outlets": 1,
    "outlet": "Maharashtra Times",
    "lang": "mr",
    "outletHeadlines": [
     {
      "outlet": "Maharashtra Times",
      "lang": "mr",
      "title": "भारताच्या अर्थ वाढीला नेमका धोका कशाचा? बड्या कंपनीचा अंदाज, RBI व्याजदराचेही वर्तवले भाकीत",
      "publishedAt": "2026-11-23T15:05:00+00:00"
     }
    ],
    "prismTitle": "S&P Global predicts interest rate hike by RBI in December"
   },
   {
    "id": "35775d4c-0ffa-4da4-8790-d6926a73ba32",
    "title": "Banks warn higher costs could hit demand",
    "at": "2026-11-22T19:05:49+00:00",
    "outlets": 1,
    "outlet": "The Economic Times",
    "lang": "en",
    "outletHeadlines": [
     {
      "outlet": "The Economic Times",
      "lang": "en",
      "title": "Banks warn higher costs could hit demand",
      "publishedAt": "2026-11-22T19:05:49+00:00"
     }
    ],
    "prismTitle": "Banks warn higher costs could hit demand"
   },
   {
    "id": "a30fb4ba-6004-4bf5-8679-ed21084c7123",
    "title": "RBI may hike interest rates by 75 bps: Goldman",
    "at": "2026-11-18T10:41:25+00:00",
    "outlets": 4,
    "outlet": "The Economic Times",
    "lang": "en",
    "outletHeadlines": [
     {
      "outlet": "The Economic Times",
      "lang": "en",
      "title": "RBI may hike interest rates by 75 bps: Goldman",
      "publishedAt": "2026-11-18T10:41:25+00:00"
     },
     {
      "outlet": "Deccan Herald",
      "lang": "en",
      "title": "Goldman Sachs predicts RBI may hike interest rates by 75 basis points by Q2 2027",
      "publishedAt": "2026-11-18T11:21:31+00:00"
     },
     {
      "outlet": "Prajavani",
      "lang": "kn",
      "title": "ರೆಪೊ ದರ ಶೇ 0.75ರಷ್ಟು ಏರಿಕೆ?",
      "publishedAt": "2026-11-19T00:40:00+00:00"
     },
     {
      "outlet": "Maharashtra Times",
      "lang": "mr",
      "title": "धोक्याची घंटा! महागाईच्या आगीत मध्यमवर्ग होरपळणार, 75 बेसिस Repo Rate वाढ पथ्यावर; ‘गोल्डमन’नी सांगितलं पुढं काय होऊ शकतं",
      "publishedAt": "2026-11-19T05:31:00+00:00"
     }
    ],
    "prismTitle": "RBI may hike interest rates by 75 bps: Goldman"
   },
   {
    "id": "7816995a-cc59-4f23-ab7e-07a6ab964f5f",
    "title": "RBI may hike repo rate by 25-50 bps in December as inflation breaches 6%: Experts",
    "at": "2026-11-17T04:29:34+00:00",
    "outlets": 1,
    "outlet": "The Economic Times",
    "lang": "en",
    "outletHeadlines": [
     {
      "outlet": "The Economic Times",
      "lang": "en",
      "title": "RBI may hike repo rate by 25-50 bps in December as inflation breaches 6%: Experts",
      "publishedAt": "2026-11-17T04:29:34+00:00"
     }
    ],
    "prismTitle": "RBI may hike repo rate by 25-50 bps in December"
   },
   {
    "id": "468a8c24-5bb9-4b89-a7e6-3679843e1eab",
    "title": "Peak repo rate pegged lower at 6%, Dec hike on",
    "at": "2026-11-15T19:00:02+00:00",
    "outlets": 1,
    "outlet": "The Economic Times",
    "lang": "en",
    "outletHeadlines": [
     {
      "outlet": "The Economic Times",
      "lang": "en",
      "title": "Peak repo rate pegged lower at 6%, Dec hike on",
      "publishedAt": "2026-11-15T19:00:02+00:00"
     }
    ],
    "prismTitle": "Peak repo rate pegged lower at 6%, Dec hike on"
   },
   {
    "id": "d46e1fc7-c02d-404d-9f85-6b95f3453328",
    "title": "ഭവന, വാഹന വായ്പയെടുത്തവർക്ക് ഇരുട്ടടി! പലിശ നിരക്ക് കൂട്ടി എസ്.ബി.ഐ അടക്കമുള്ള 5 പ്രമുഖ ബാങ്കുകൾ",
    "at": "2026-11-14T10:01:02+00:00",
    "outlets": 1,
    "outlet": "Madhyamam",
    "lang": "ml",
    "outletHeadlines": [
     {
      "outlet": "Madhyamam",
      "lang": "ml",
      "title": "ഭവന, വാഹന വായ്പയെടുത്തവർക്ക് ഇരുട്ടടി! പലിശ നിരക്ക് കൂട്ടി എസ്.ബി.ഐ അടക്കമുള്ള 5 പ്രമുഖ ബാങ്കുകൾ",
      "publishedAt": "2026-11-14T10:01:02+00:00"
     }
    ],
    "prismTitle": "Major Indian banks increase interest rates on home and vehicle loans"
   },
   {
    "id": "bc75df06-2654-43fd-a43c-e07ba98ff2f0",
    "title": "दो साल में पहली बार हुआ ऐसा, अब अर्थशास्त्रियों की चेतावनी, बढ़ेगी होम-कार लोन की EMI",
    "at": "2026-11-13T14:01:58+00:00",
    "outlets": 1,
    "outlet": "Navbharat Times",
    "lang": "hi",
    "outletHeadlines": [
     {
      "outlet": "Navbharat Times",
      "lang": "hi",
      "title": "दो साल में पहली बार हुआ ऐसा, अब अर्थशास्त्रियों की चेतावनी, बढ़ेगी होम-कार लोन की EMI",
      "publishedAt": "2026-11-13T14:01:58+00:00"
     }
    ],
    "prismTitle": "Economists Warn of Rising EMI Rates Following Inflation Spike"
   },
   {
    "id": "113d7a8d-55bc-499a-8b51-41141649d862",
    "title": "RBI likely to hike repo rate by 25 bps in December, says SBI Research",
    "at": "2026-11-13T08:35:50+00:00",
    "outlets": 1,
    "outlet": "Telangana Today",
    "lang": "en",
    "outletHeadlines": [
     {
      "outlet": "Telangana Today",
      "lang": "en",
      "title": "RBI likely to hike repo rate by 25 bps in December, says SBI Research",
      "publishedAt": "2026-11-13T08:35:50+00:00"
     }
    ],
    "prismTitle": "RBI likely to hike repo rate by 25 bps in December"
   },
   {
    "id": "267bfb26-d79f-45f5-80b0-4c4478df12f2",
    "title": "مہنگائی 6 فیصد سے متجاوز: کانگریس کا مودی حکومت پر حملہ، کہا- ’عوام کو مہنگائی کی چکی میں پیسا جا رہا‘",
    "at": "2026-11-12T16:41:00+00:00",
    "outlets": 1,
    "outlet": "Qaumi Awaz",
    "lang": "ur",
    "outletHeadlines": [
     {
      "outlet": "Qaumi Awaz",
      "lang": "ur",
      "title": "مہنگائی 6 فیصد سے متجاوز: کانگریس کا مودی حکومت پر حملہ، کہا- ’عوام کو مہنگائی کی چکی میں پیسا جا رہا‘",
      "publishedAt": "2026-11-12T16:41:00+00:00"
     }
    ],
    "prismTitle": "Retail Inflation Exceeds 6 Percent as Congress Targets Modi Government"
   },
   {
    "id": "486078cc-93e3-4c2a-9874-e33f3c91603c",
    "title": "SBI halves Dec rate hike forecast to 0.25 pc",
    "at": "2026-11-12T15:24:13+00:00",
    "outlets": 1,
    "outlet": "The Economic Times",
    "lang": "en",
    "outletHeadlines": [
     {
      "outlet": "The Economic Times",
      "lang": "en",
      "title": "SBI halves Dec rate hike forecast to 0.25 pc",
      "publishedAt": "2026-11-12T15:24:13+00:00"
     }
    ],
    "prismTitle": "SBI halves Dec rate hike forecast to 0.25 pc"
   }
  ],
  "outletsByLanguage": [
   {
    "lang": "en",
    "outlets": [
     {
      "name": "The Economic Times",
      "reports": 45
     },
     {
      "name": "NDTV",
      "reports": 22
     },
     {
      "name": "Telangana Today",
      "reports": 18
     },
     {
      "name": "Deccan Herald",
      "reports": 16
     },
     {
      "name": "Deccan Chronicle",
      "reports": 11
     },
     {
      "name": "The Times of India",
      "reports": 8
     },
     {
      "name": "Hindustan Times",
      "reports": 5
     },
     {
      "name": "Scroll.in",
      "reports": 4
     },
     {
      "name": "Reserve Bank of India",
      "reports": 3
     },
     {
      "name": "Mint",
      "reports": 1
     },
     {
      "name": "The Hindu",
      "reports": 1
     },
     {
      "name": "The Hindu BusinessLine",
      "reports": 1
     },
     {
      "name": "The Indian Express",
      "reports": 1
     }
    ]
   },
   {
    "lang": "hi",
    "outlets": [
     {
      "name": "Aaj Tak",
      "reports": 19
     },
     {
      "name": "Navbharat Times",
      "reports": 15
     },
     {
      "name": "Amar Ujala",
      "reports": 8
     }
    ]
   },
   {
    "lang": "kn",
    "outlets": [
     {
      "name": "Prajavani",
      "reports": 15
     },
     {
      "name": "TV9 Kannada",
      "reports": 10
     }
    ]
   },
   {
    "lang": "ml",
    "outlets": [
     {
      "name": "Mathrubhumi",
      "reports": 10
     },
     {
      "name": "Madhyamam",
      "reports": 7
     }
    ]
   },
   {
    "lang": "or",
    "outlets": [
     {
      "name": "Dharitri",
      "reports": 5
     },
     {
      "name": "Sambad",
      "reports": 5
     }
    ]
   },
   {
    "lang": "te",
    "outlets": [
     {
      "name": "Sakshi",
      "reports": 7
     },
     {
      "name": "BBC News Telugu",
      "reports": 1
     }
    ]
   },
   {
    "lang": "mr",
    "outlets": [
     {
      "name": "Maharashtra Times",
      "reports": 18
     }
    ]
   },
   {
    "lang": "ta",
    "outlets": [
     {
      "name": "Dinamani",
      "reports": 8
     }
    ]
   },
   {
    "lang": "ur",
    "outlets": [
     {
      "name": "Qaumi Awaz",
      "reports": 8
     }
    ]
   }
  ],
  "split": {
   "national": 13,
   "regional": 14
  }
 },
 "storyBig": {
  "slug": "the-election-commission-and-voter-roll-row-12e8b2",
  "label": "The Election Commission and voter-roll row",
  "sector": "politics",
  "status": "verified",
  "activity": "active",
  "daysRunning": 73,
  "developments": 5958,
  "outlets": 31,
  "outletsListed": 47,
  "languages": [
   "en",
   "hi",
   "ml",
   "kn",
   "mr",
   "or",
   "ta",
   "te",
   "ur",
   "as",
   "bn",
   "gu",
   "pa"
  ],
  "first": {
   "id": "9036562a-1282-4065-992a-ccbe10dc62c9",
   "title": "दिल्ली में एसआईआर की कतार: कागज का पेट भरने में किसी की छूटी दिहाड़ी, कोई बच्चों को छोड़ घंटों लाइन में",
   "at": "2026-09-22T22:13:13+00:00",
   "outlets": 1,
   "outlet": "Amar Ujala",
   "lang": "hi",
   "outletHeadlines": [
    {
     "outlet": "Amar Ujala",
     "lang": "hi",
     "title": "दिल्ली में एसआईआर की कतार: कागज का पेट भरने में किसी की छूटी दिहाड़ी, कोई बच्चों को छोड़ घंटों लाइन में",
     "publishedAt": "2026-09-22T22:13:13+00:00"
    }
   ],
   "prismTitle": "Long queues at Delhi SIR centers cause loss of wages for citizens",
   "languages": [
    "hi"
   ]
  },
  "latest": {
   "id": "d20497a7-35f5-416a-a531-ebdf45c1edab",
   "title": "Case registered over provocative speech in Puttur",
   "at": "2026-12-04T07:40:09+00:00",
   "outlets": 1,
   "outlet": "Deccan Herald",
   "lang": "en",
   "outletHeadlines": [
    {
     "outlet": "Deccan Herald",
     "lang": "en",
     "title": "Case registered over provocative speech in Puttur",
     "publishedAt": "2026-12-04T07:40:09+00:00"
    }
   ],
   "prismTitle": "Case registered over provocative speech in Puttur",
   "languages": [
    "en"
   ]
  },
  "timeline": [
   {
    "id": "d20497a7-35f5-416a-a531-ebdf45c1edab",
    "title": "Case registered over provocative speech in Puttur",
    "at": "2026-12-04T07:40:09+00:00",
    "outlets": 1,
    "outlet": "Deccan Herald",
    "lang": "en",
    "outletHeadlines": [
     {
      "outlet": "Deccan Herald",
      "lang": "en",
      "title": "Case registered over provocative speech in Puttur",
      "publishedAt": "2026-12-04T07:40:09+00:00"
     }
    ],
    "prismTitle": "Case registered over provocative speech in Puttur",
    "languages": [
     "en"
    ]
   },
   {
    "id": "3d3f3fa5-19ba-4247-8f91-48f6cc9297ad",
    "title": "पहले किया कॉल सेंटर में काम, Gen Z प्रोटेस्ट ने बनाया इन्फ्लुएंसर",
    "at": "2026-12-04T06:00:15+00:00",
    "outlets": 1,
    "outlet": "Aaj Tak",
    "lang": "hi",
    "outletHeadlines": [
     {
      "outlet": "Aaj Tak",
      "lang": "hi",
      "title": "पहले किया कॉल सेंटर में काम, Gen Z प्रोटेस्ट ने बनाया इन्फ्लुएंसर",
      "publishedAt": "2026-12-04T06:00:15+00:00"
     }
    ],
    "prismTitle": "Call center worker becomes influencer covering Gen Z student protests"
   },
   {
    "id": "8d7a1902-38de-4813-b75b-5804de00a7e8",
    "title": "Shashi Tharoor rejects doubts over INDIA bloc’s future",
    "at": "2026-12-04T05:54:49+00:00",
    "outlets": 1,
    "outlet": "Telangana Today",
    "lang": "en",
    "outletHeadlines": [
     {
      "outlet": "Telangana Today",
      "lang": "en",
      "title": "Shashi Tharoor rejects doubts over INDIA bloc’s future",
      "publishedAt": "2026-12-04T05:54:49+00:00"
     }
    ],
    "prismTitle": "Shashi Tharoor Rejects Doubts Over INDIA Bloc Future"
   },
   {
    "id": "4d1df9ed-0d94-4251-a33a-d13fa498d044",
    "title": "राहुल गांधी का इंडिया ब्लॉक के नेताओं पर गंभीर आरोप",
    "at": "2026-12-04T05:28:02+00:00",
    "outlets": 1,
    "outlet": "Aaj Tak",
    "lang": "hi",
    "outletHeadlines": [
     {
      "outlet": "Aaj Tak",
      "lang": "hi",
      "title": "राहुल गांधी का इंडिया ब्लॉक के नेताओं पर गंभीर आरोप",
      "publishedAt": "2026-12-04T05:28:02+00:00"
     }
    ],
    "prismTitle": "Rahul Gandhi accuses INDIA bloc leaders of hurting national spirit"
   },
   {
    "id": "3b032c20-0a3b-4889-8729-1e827f19ee4b",
    "title": "यूपी में गड़बड़ियों पर चुनाव आयोग का बड़ा फैसला",
    "at": "2026-12-04T03:36:39+00:00",
    "outlets": 1,
    "outlet": "Aaj Tak",
    "lang": "hi",
    "outletHeadlines": [
     {
      "outlet": "Aaj Tak",
      "lang": "hi",
      "title": "यूपी में गड़बड़ियों पर चुनाव आयोग का बड़ा फैसला",
      "publishedAt": "2026-12-04T03:36:39+00:00"
     }
    ],
    "prismTitle": "Election Commission takes major action on Uttar Pradesh irregularities"
   },
   {
    "id": "4e347235-4fde-4cf2-8a16-69d72683387b",
    "title": "मतदाता सूची में 45 लाख फॉर्म जमा होने पर सपा के सवाल",
    "at": "2026-12-04T03:36:08+00:00",
    "outlets": 2,
    "outlet": "Aaj Tak",
    "lang": "hi",
    "outletHeadlines": [
     {
      "outlet": "Aaj Tak",
      "lang": "hi",
      "title": "मतदाता सूची में 45 लाख फॉर्म जमा होने पर सपा के सवाल",
      "publishedAt": "2026-12-04T03:36:08+00:00"
     },
     {
      "outlet": "Navbharat Times",
      "lang": "hi",
      "title": "45 लाख फॉर्म-6 पर सपा का बड़ा हमला, बोली- कॉलेजों पर दबाव डालकर भरवाए जा रहे अधूरे फॉर्म",
      "publishedAt": "2026-12-04T04:05:53+00:00"
     }
    ],
    "prismTitle": "Samajwadi Party raises questions over 4.5 million voter list forms"
   },
   {
    "id": "7c1abfa3-7bee-4a12-a151-4fd814c203c5",
    "title": "സുപ്രീംകോടതി ഉത്തവിന്‍റെ അടിസ്ഥാനത്തിൽ ജി.ബി.എ തെരഞ്ഞെടുപ്പ് നടത്തും -കൃഷ്ണ ബൈരെ ഗൗഡ",
    "at": "2026-12-04T01:24:22+00:00",
    "outlets": 1,
    "outlet": "Madhyamam",
    "lang": "ml",
    "outletHeadlines": [
     {
      "outlet": "Madhyamam",
      "lang": "ml",
      "title": "സുപ്രീംകോടതി ഉത്തവിന്‍റെ അടിസ്ഥാനത്തിൽ ജി.ബി.എ തെരഞ്ഞെടുപ്പ് നടത്തും -കൃഷ്ണ ബൈരെ ഗൗഡ",
      "publishedAt": "2026-12-04T01:24:22+00:00"
     }
    ],
    "prismTitle": "Greater Bengaluru Authority election to follow Supreme Court order"
   },
   {
    "id": "b8ebe836-c4da-4919-8426-96bdd5f6100e",
    "title": "வாக்காளா் பட்டியல் பாா்வையாளா் இன்று காரைக்கால் வருகை",
    "at": "2026-12-04T01:14:20+00:00",
    "outlets": 1,
    "outlet": "Dinamani",
    "lang": "ta",
    "outletHeadlines": [
     {
      "outlet": "Dinamani",
      "lang": "ta",
      "title": "வாக்காளா் பட்டியல் பாா்வையாளா் இன்று காரைக்கால் வருகை",
      "publishedAt": "2026-12-04T01:14:20+00:00"
     }
    ],
    "prismTitle": "Voter list observer visits Karaikal today"
   },
   {
    "id": "a9d04164-afe6-4b86-8fbe-7842747c2764",
    "title": "ತುಮಕೂರು: ಸಿಪಿಐ ಪ್ರತಿಭಟನೆ, ಮಹಿಳಾ ಮೀಸಲಾತಿ ಬಗ್ಗೆ ಗಿರೀಶ್ ಆಕ್ಷೇಪ",
    "at": "2026-12-04T01:00:00+00:00",
    "outlets": 1,
    "outlet": "Prajavani",
    "lang": "kn",
    "outletHeadlines": [
     {
      "outlet": "Prajavani",
      "lang": "kn",
      "title": "ತುಮಕೂರು: ಸಿಪಿಐ ಪ್ರತಿಭಟನೆ, ಮಹಿಳಾ ಮೀಸಲಾತಿ ಬಗ್ಗೆ ಗಿರೀಶ್ ಆಕ್ಷೇಪ",
      "publishedAt": "2026-12-04T01:00:00+00:00"
     }
    ],
    "prismTitle": "CPI protests in Tumakuru against government policies"
   },
   {
    "id": "21bfbb1f-c045-4925-a20d-df2b98d989a4",
    "title": "ಕಲಬುರಗಿ: ಕ್ಷೇತ್ರ ಮರುವಿಂಗಡಣೆ ಮಸೂದೆಗೆ ಎಸ್‌ಯುಸಿಐ ವಿರೋಧ",
    "at": "2026-12-04T01:00:00+00:00",
    "outlets": 1,
    "outlet": "Prajavani",
    "lang": "kn",
    "outletHeadlines": [
     {
      "outlet": "Prajavani",
      "lang": "kn",
      "title": "ಕಲಬುರಗಿ: ಕ್ಷೇತ್ರ ಮರುವಿಂಗಡಣೆ ಮಸೂದೆಗೆ ಎಸ್‌ಯುಸಿಐ ವಿರೋಧ",
      "publishedAt": "2026-12-04T01:00:00+00:00"
     }
    ],
    "prismTitle": "SUCI opposes constituency delimitation bill in Kalaburagi"
   }
  ],
  "split": {
   "regional": 24,
   "national": 23
  }
 },
 "storyQuiet": null,
 "storyProvisional": null,
 "search": {
  "query": "Amarinder",
  "stories": [
   {
    "slug": "former-punjab-cm-amarinder-singh-meets-rahul-gan-fc3e44",
    "label": "Amarinder Singh returns to Congress party after five years",
    "developments": 5,
    "latest_published_at": "2026-12-04T07:39:28+00:00",
    "event_ids": [
     "25a95033-b05b-4e4a-9c98-f397fdcddca9",
     "fe18f97b-3b8d-48b0-9e11-37cd7e514ee2",
     "1ba147b2-0695-44a4-a8b9-e45fafd30185",
     "97912306-c1cd-4880-aa87-876775b40772",
     "99c860d0-fc11-4c50-9e5e-06d7cefd0951"
    ],
    "boundary_status": "verified"
   },
   {
    "slug": "no-alliance-between-bjp-and-akali-dal-before-pun-518776",
    "label": "BJP and Shiromani Akali Dal reform political alliance in Punjab",
    "developments": 51,
    "latest_published_at": "2026-11-30T18:20:06+00:00",
    "event_ids": [
     "96c36304-d068-4ea7-b3e5-f5c61a1dd741",
     "6190cb0d-10d8-4d0f-b996-d341c0a4b836",
     "942595a4-af79-4f0a-9a83-d398d628d061",
     "8c173abd-420b-414e-b52d-eaa8059f31a2",
     "8ac376fb-be3e-4605-872e-575e99a3ed13",
     "bff73054-61a9-4109-aeaf-5b37b510c5ff",
     "b26dd895-4dc2-4511-801f-e749cee2bda2"
    ],
    "boundary_status": "verified"
   },
   {
    "slug": "sonia-gandhi-s-memoir-book-belonging-teaser-rele-f88d24",
    "label": "Sonia Gandhi unveils her memoir Belonging - A Journey of Love",
    "developments": 164,
    "latest_published_at": "2026-11-29T17:34:26+00:00",
    "event_ids": [
     "d0c04cc4-9843-4067-8086-b8644800a00a",
     "cdc323f6-9b54-4aef-b57b-f97185761129",
     "e55e83e5-1343-4540-9894-b641ee8832c4"
    ],
    "boundary_status": "verified"
   },
   {
    "slug": "will-warring-resign-as-punjab-congress-president-cf726b",
    "label": "Pargat Singh becomes the new president of Punjab Congress",
    "developments": 29,
    "latest_published_at": "2026-10-24T10:04:20+00:00",
    "event_ids": [
     "bb07a2f4-7348-45d7-a644-071fb6fc6014",
     "99297ca4-3053-4709-a152-04f44ea29aa9"
    ],
    "boundary_status": "verified"
   },
   {
    "slug": "amarinder-singh-claims-neglect-by-bjp-and-discus-1d7e13",
    "label": "Duty to tell BJP my views; doesn't mean leaving party: Amarinder Singh",
    "developments": 5,
    "latest_published_at": "2026-09-27T05:06:00+00:00",
    "event_ids": [
     "e08e8ca6-1089-4c67-a11f-502b173b36aa",
     "7d247f3e-7f58-4b44-b7e5-84ec4ea885e8",
     "893bcdc3-5a53-48af-9d15-c280a5afa998",
     "69b2dd0c-5450-4fd4-a140-fe7e3c07dbba",
     "2fb789f0-53e1-4907-88fe-11208e3fa49a"
    ],
    "boundary_status": "verified"
   }
  ],
  "entities": [],
  "records": [
   {
    "id": "25a95033-b05b-4e4a-9c98-f397fdcddca9",
    "sector": "politics",
    "subject": "politics.elections",
    "outlets": 21,
    "languages": [
     "as",
     "en",
     "hi",
     "kn",
     "ml",
     "mr",
     "or",
     "pa",
     "ta",
     "te",
     "ur"
    ],
    "latestPublishedAt": "2026-12-04T08:31:00+00:00",
    "firstPublishedAt": "2026-12-03T20:17:40+00:00",
    "lead": "Amar Ujala",
    "outletHeadlines": [
     {
      "outlet": "Amar Ujala",
      "lang": "hi",
      "title": "पंजाब चुनाव: कैप्टन अमरिंदर बने कांग्रेसी, राहुल बोले-जी आयां नूं!: जाखड़ ने कहा-सम्मान तो आज भी नहीं मिला",
      "publishedAt": "2026-12-03T20:17:40+00:00"
     },
     {
      "outlet": "The Economic Times",
      "lang": "en",
      "title": "Ex-Punjab CM Capt Amarinder Singh rejoins Congress",
      "publishedAt": "2026-12-04T05:59:22+00:00"
     },
     {
      "outlet": "The Indian Express",
      "lang": "en",
      "title": "Capt Amarinder Singh set for Congress return after 5 years, meets Sonia Gandhi in Delhi",
      "publishedAt": "2026-12-04T06:07:12+00:00"
     },
     {
      "outlet": "Maharashtra Times",
      "lang": "mr",
      "title": "मोठी राजकीय घडामोड! माजी मुख्यमंत्र्यांची घरवापसी, कॅप्टन अमरिंदर सिंग पुन्हा काँग्रेसमध्ये प्रवेश करणार",
      "publishedAt": "2026-12-04T06:14:00+00:00"
     },
     {
      "outlet": "Madhyamam",
      "lang": "ml",
      "title": "ബി.ജെ.പി വിട്ട് അമരീന്ദർ സിങ് കോൺഗ്രസിൽ തിരിച്ചെത്തുന്നു",
      "publishedAt": "2026-12-04T06:20:36+00:00"
     },
     {
      "outlet": "Navbharat Times",
      "lang": "hi",
      "title": "पंजाब चुनाव से पहले कैप्टन अमरिंदर सिंह कांग्रेस में करने जा रहे वापसी, बीजेपी को बड़ा झटका",
      "publishedAt": "2026-12-04T06:20:40+00:00"
     },
     {
      "outlet": "Sambad",
      "lang": "or",
      "title": "Captain AmarinderSingh: କଂଗ୍ରେସରେ ଯୋଗଦେ‌ବେ ପଞ୍ଜାବର ପୂର୍ବତନ ମୁଖ୍ୟମନ୍ତ୍ରୀ କ୍ୟାପଟେନ୍ ଅମରିନ୍ଦର ସିଂହ",
      "publishedAt": "2026-12-04T06:29:06+00:00"
     },
     {
      "outlet": "Dharitri",
      "lang": "or",
      "title": "ବାହୁଡ଼ିବେ କ୍ୟାପଟେନ ଅମରିନ୍ଦର ସିଂହ, ପଞ୍ଜାବ ନିର୍ବାଚନ ପୂର୍ବରୁ କଂଗ୍ରେସରେ ଯୋଗଦେବେ, ହେଲାଣି ଆଲୋଚନା",
      "publishedAt": "2026-12-04T06:34:41+00:00"
     },
     {
      "outlet": "Asomiya Pratidin",
      "lang": "as",
      "title": "আজি কংগ্ৰেছত যোগদান কৰিব পঞ্জাৱৰ প্ৰাক্তন মুখ্যমন্ত্ৰী কেপ্টেইন অমৰিন্দৰ সিঙে",
      "publishedAt": "2026-12-04T06:57:12+00:00"
     },
     {
      "outlet": "The Times of India",
      "lang": "en",
      "title": "Homecoming for Captain: Amarinder Singh quits BJP, returns to Congress ahead Punjab polls",
      "publishedAt": "2026-12-04T07:00:03+00:00"
     },
     {
      "outlet": "NDTV",
      "lang": "en",
      "title": "Captain Amarinder Singh Returns To Congress After Five Years Ahead Of Punjab Polls",
      "publishedAt": "2026-12-04T07:23:37+00:00"
     },
     {
      "outlet": "Dinamani",
      "lang": "ta",
      "title": "பாஜகவிலிருந்து விலகி மீண்டும் காங்கிரஸில் இணைந்தார் அமரீந்தர் சிங்!",
      "publishedAt": "2026-12-04T07:28:39+00:00"
     },
     {
      "outlet": "BBC News Punjabi",
      "lang": "pa",
      "title": "ਕੈਪਟਨ ਅਮਰਿੰਦਰ ਸਿੰਘ ਮੁੜ ਕਾਂਗਰਸ 'ਚ ਸ਼ਾਮਿਲ, ਕਦੋਂ-ਕਦੋਂ ਅਤੇ ਕਿਉਂ ਬਦਲੀਆਂ ਪਾਰਟੀਆਂ",
      "publishedAt": "2026-12-04T07:28:42+00:00"
     },
     {
      "outlet": "TV9 Kannada",
      "lang": "kn",
      "title": "Amarinder Singh Joins Congress: ಪಂಜಾಬ್ ಚುನಾವಣೆಗೂ ಮುನ್ನ ಬಿಜೆಪಿ ತೊರೆದು ಮತ್ತೆ ಕಾಂಗ್ರೆಸ್​ಗೆ ಸೇರ್ಪಡೆಯಾದ ಅಮಿರಿಂದರ್ ಸಿಂಗ್",
      "publishedAt": "2026-12-04T07:29:58+00:00"
     },
     {
      "outlet": "The Hindu",
      "lang": "en",
      "title": "Former Punjab CM Captain Amarinder Singh quits BJP, returns to Congress",
      "publishedAt": "2026-12-04T07:33:05+00:00"
     },
     {
      "outlet": "Scroll.in",
      "lang": "en",
      "title": "Punjab: Amarinder Singh rejoins Congress after five years",
      "publishedAt": "2026-12-04T07:37:51+00:00"
     },
     {
      "outlet": "The Hindu BusinessLine",
      "lang": "en",
      "title": "Captain Amarinder Singh quits BJP, returns to Congress ahead of Punjab polls",
      "publishedAt": "2026-12-04T07:40:04+00:00"
     },
     {
      "outlet": "Prajavani",
      "lang": "kn",
      "title": "Punjab: ಚುನಾವಣೆ ಹೊಸ್ತಿಲಲ್ಲಿ ಕ್ಯಾ.ಅಮರಿಂದರ್ ಸಿಂಗ್ ಕಾಂಗ್ರೆಸ್‌ಗೆ ಸೇರ್ಪಡೆ",
      "publishedAt": "2026-12-04T07:52:54+00:00"
     },
     {
      "outlet": "Sakshi",
      "lang": "te",
      "title": "2027 ఎన్నికల్లో పోటీకి దూరం : మాజీ సీఎం సంచలన  ప్రకటన",
      "publishedAt": "2026-12-04T07:55:37+00:00"
     },
     {
      "outlet": "Hindustan Times",
      "lang": "en",
      "title": "‘Welcome home, Captain Sahab’: Rahul Gandhi’s message to Amarinder Singh after he rejoins Congress",
      "publishedAt": "2026-12-04T07:58:32+00:00"
     },
     {
      "outlet": "Qaumi Awaz",
      "lang": "ur",
      "title": "پنجاب انتخاب سے قبل امرندر سنگھ نے بی جے پی چھوڑ کر کانگریس کا دامن تھاما، راہل گاندھی نے کہا ’ویلکم بیک انکل!‘",
      "publishedAt": "2026-12-04T08:12:42+00:00"
     }
    ],
    "story": {
     "slug": "former-punjab-cm-amarinder-singh-meets-rahul-gan-fc3e44",
     "label": "Amarinder Singh returns to Congress party after five years",
     "developments": 5
    },
    "photo": {
     "url": "https://images.indianexpress.com/2025/12/Amarinder.jpg",
     "creditOutlet": "The Indian Express"
    },
    "prismTitle": "Amarinder Singh returns to Congress party after five years"
   },
   {
    "id": "99c860d0-fc11-4c50-9e5e-06d7cefd0951",
    "sector": "politics",
    "subject": "politics.elections",
    "outlets": 1,
    "languages": [
     "en"
    ],
    "latestPublishedAt": "2026-12-04T07:39:28+00:00",
    "firstPublishedAt": "2026-12-04T07:39:28+00:00",
    "lead": "Hindustan Times",
    "outletHeadlines": [
     {
      "outlet": "Hindustan Times",
      "lang": "en",
      "title": "‘Will not contest Punjab assembly polls, will work across state’: Captain Amarinder Singh after rejoining Congress",
      "publishedAt": "2026-12-04T07:39:28+00:00"
     }
    ],
    "story": {
     "slug": "former-punjab-cm-amarinder-singh-meets-rahul-gan-fc3e44",
     "label": "Amarinder Singh returns to Congress party after five years",
     "developments": 5
    },
    "photo": {
     "url": "https://www.hindustantimes.com/ht-img/img/2026/12/04/1600x900/amarinder_singh_1796370328575_dMru_1796370334115_ML5a_47094758-c3df-41f5-9759-51229d4c75cc_Srh8.jpg",
     "creditOutlet": "Hindustan Times"
    },
    "prismTitle": "Amarinder Singh rejoins Congress and confirms he will not contest elections"
   },
   {
    "id": "1ba147b2-0695-44a4-a8b9-e45fafd30185",
    "sector": "politics",
    "subject": "politics.elections",
    "outlets": 5,
    "languages": [
     "en",
     "te"
    ],
    "latestPublishedAt": "2026-12-04T06:48:13+00:00",
    "firstPublishedAt": "2026-12-04T06:00:52+00:00",
    "lead": "NDTV",
    "outletHeadlines": [
     {
      "outlet": "NDTV",
      "lang": "en",
      "title": "Amarinder Singh To Rejoin Congress? Meet With Rahul Gandhi Sparks Buzz",
      "publishedAt": "2026-12-04T06:00:52+00:00"
     },
     {
      "outlet": "The Times of India",
      "lang": "en",
      "title": "Will Amarinder Singh return to Congress? Former Punjab CM meets Rahul Gandhi",
      "publishedAt": "2026-12-04T06:01:16+00:00"
     },
     {
      "outlet": "Deccan Chronicle",
      "lang": "en",
      "title": "Amarinder Singh Meets Rahul Gandhi in Delhi Amid Congress Comeback Buzz",
      "publishedAt": "2026-12-04T06:33:04+00:00"
     },
     {
      "outlet": "Sakshi",
      "lang": "te",
      "title": "తిరిగి కాంగ్రెస్‌ గూటికి మాజీ సీఎం : సోనియా, రాహుల్‌తో భేటీ",
      "publishedAt": "2026-12-04T06:34:26+00:00"
     },
     {
      "outlet": "Deccan Herald",
      "lang": "en",
      "title": "Homecoming for Captain Amarinder Singh? Meets with Sonia, Rahul Gandhi in Delhi sparks buzz",
      "publishedAt": "2026-12-04T06:48:13+00:00"
     }
    ],
    "story": {
     "slug": "former-punjab-cm-amarinder-singh-meets-rahul-gan-fc3e44",
     "label": "Amarinder Singh returns to Congress party after five years",
     "developments": 5
    },
    "photo": {
     "url": "https://static.toiimg.com/photo/msid-136442371,imgsize-54112.cms",
     "creditOutlet": "The Times of India"
    },
    "prismTitle": "Former Punjab CM Amarinder Singh Meets Rahul Gandhi"
   },
   {
    "id": "97912306-c1cd-4880-aa87-876775b40772",
    "sector": "politics",
    "subject": "politics.elections",
    "outlets": 1,
    "languages": [
     "ml"
    ],
    "latestPublishedAt": "2026-12-04T06:37:17+00:00",
    "firstPublishedAt": "2026-12-04T06:37:17+00:00",
    "lead": "Mathrubhumi",
    "outletHeadlines": [
     {
      "outlet": "Mathrubhumi",
      "lang": "ml",
      "title": "ക്യാപ്റ്റൻ ബിജെപി വിട്ട് തിരികെ കോൺഗ്രസിലേക്ക്? സോണിയയും രാഹുലുമായി കൂടിക്കാഴ്ച; പഞ്ചാബിൽ വീണ്ടും ട്വിസ്റ്റ്",
      "publishedAt": "2026-12-04T06:37:17+00:00"
     }
    ],
    "story": {
     "slug": "former-punjab-cm-amarinder-singh-meets-rahul-gan-fc3e44",
     "label": "Amarinder Singh returns to Congress party after five years",
     "developments": 5
    },
    "photo": {
     "url": "https://img.mathrubhumi.com/view/acePublic/alias/contentid/1vjhhe1fbmzoad5vsqv/0/amarinder-singh-rahul.jpg?w=384",
     "creditOutlet": "Mathrubhumi"
    },
    "prismTitle": "Amarinder Singh may return to Congress after meeting Gandhi family"
   },
   {
    "id": "fe18f97b-3b8d-48b0-9e11-37cd7e514ee2",
    "sector": "politics",
    "subject": "politics",
    "outlets": 2,
    "languages": [
     "en",
     "hi"
    ],
    "latestPublishedAt": "2026-12-04T06:06:01+00:00",
    "firstPublishedAt": "2026-12-04T05:58:33+00:00",
    "lead": "Aaj Tak",
    "outletHeadlines": [
     {
      "outlet": "Aaj Tak",
      "lang": "hi",
      "title": "5 साल बाद अमरिंदर सिंह की कांग्रेस में वापसी, पहुंचे 10 जनपथ",
      "publishedAt": "2026-12-04T05:58:33+00:00"
     },
     {
      "outlet": "Hindustan Times",
      "lang": "en",
      "title": "Capt Amarinder Singh in Delhi, likely to rejoin Congress",
      "publishedAt": "2026-12-04T06:06:01+00:00"
     }
    ],
    "story": {
     "slug": "former-punjab-cm-amarinder-singh-meets-rahul-gan-fc3e44",
     "label": "Amarinder Singh returns to Congress party after five years",
     "developments": 5
    },
    "photo": {
     "url": "https://www.hindustantimes.com/ht-img/img/2026/12/04/1600x900/18720b3a-5862-11ec-a59d-46318a7e45e1_1639815894008_1796364186798_0ONc_4a64acd1-3f1d-4d67-8481-cc60ba8c0f94_swJI.jpg",
     "creditOutlet": "Hindustan Times"
    },
    "prismTitle": "Amarinder Singh returns to Congress after five years"
   },
   {
    "id": "160022fb-5c3c-44ee-b1d4-a60b31bc07b3",
    "sector": "politics",
    "subject": "politics",
    "outlets": 3,
    "languages": [
     "hi",
     "mr"
    ],
    "latestPublishedAt": "2026-11-27T15:09:00+00:00",
    "firstPublishedAt": "2026-11-26T03:57:34+00:00",
    "lead": "Dainik Bhaskar",
    "outletHeadlines": [
     {
      "outlet": "Dainik Bhaskar",
      "lang": "hi",
      "title": "कैप्टन ने मोदी से पूछा- मेरी जरूरत है या नहीं:कहा- 5 साल में कभी राय नहीं ली; BJP अपनों पर ही भरोसा करती है",
      "publishedAt": "2026-11-26T03:57:34+00:00"
     },
     {
      "outlet": "Amar Ujala",
      "lang": "hi",
      "title": "सर, मेरी जरूरत है या नहीं?: कैप्टन अमरिंदर ने पीएम मोदी से पूछा सवाल, कहा- पांच साल से मुझे किसी ने नहीं पूछा",
      "publishedAt": "2026-11-27T04:11:02+00:00"
     },
     {
      "outlet": "Maharashtra Times",
      "lang": "mr",
      "title": "सर, माझी गरज आहे की नाही? माजी CMचा PM मोदींना सवाल; राहुल गांधींचा आवडता भाजप नेता उद्विग्न",
      "publishedAt": "2026-11-27T15:09:00+00:00"
     }
    ],
    "story": null,
    "photo": {
     "url": "https://images.bhaskarassets.com/thumb/1000x1000/web2images/521/2026/11/25/img_9084_1795611856682.gif",
     "creditOutlet": "Dainik Bhaskar"
    },
    "prismTitle": "Amarinder Singh questions his relevance in BJP after five years"
   },
   {
    "id": "942595a4-af79-4f0a-9a83-d398d628d061",
    "sector": "politics",
    "subject": "politics",
    "outlets": 2,
    "languages": [
     "en"
    ],
    "latestPublishedAt": "2026-11-25T03:36:00+00:00",
    "firstPublishedAt": "2026-11-24T09:34:41+00:00",
    "lead": "NDTV",
    "outletHeadlines": [
     {
      "outlet": "NDTV",
      "lang": "en",
      "title": "Amarinder Singh Pushed For Akali-BJP Alliance, But Was MIA At Announcement",
      "publishedAt": "2026-11-24T09:34:41+00:00"
     },
     {
      "outlet": "The Times of India",
      "lang": "en",
      "title": "Captain, who pushed for BJP-SAD tie-up, missing from match-making moment",
      "publishedAt": "2026-11-25T03:36:00+00:00"
     }
    ],
    "story": {
     "slug": "no-alliance-between-bjp-and-akali-dal-before-pun-518776",
     "label": "BJP and Shiromani Akali Dal reform political alliance in Punjab",
     "developments": 51
    },
    "photo": {
     "url": "https://c.ndtvimg.com/2026-06/1m02186o_captain-amarinder-singh_625x300_04_June_26.jpg?im=FitAndFill,algorithm=dnn,width=1600,height=900",
     "creditOutlet": "NDTV"
    },
    "prismTitle": "Amarinder Singh Pushed For Akali-BJP Alliance, But Was MIA At Announcement"
   },
   {
    "id": "035e3fef-d8ee-461f-a9b1-bf79fdba6559",
    "sector": "politics",
    "subject": "politics.elections",
    "outlets": 1,
    "languages": [
     "hi"
    ],
    "latestPublishedAt": "2026-11-18T07:44:48+00:00",
    "firstPublishedAt": "2026-11-18T07:44:48+00:00",
    "lead": "Navbharat Times",
    "outletHeadlines": [
     {
      "outlet": "Navbharat Times",
      "lang": "hi",
      "title": "Punjab Politics: कांग्रेस में नहीं लौटेंगे कैप्टन अमरिंदर सिंह, उन पर ईडी केसों का दवाब, चरणजीत  चन्नी का दावा",
      "publishedAt": "2026-11-18T07:44:48+00:00"
     }
    ],
    "story": null,
    "photo": {
     "url": "https://static.langimg.com/nbt/thumb/135954388/charanjit-singh-channi-and-captain-amrinder.jpg?imgsize=204331&width=1600&height=900&resizemode=75",
     "creditOutlet": "Navbharat Times"
    },
    "prismTitle": "Amarinder Singh will not rejoin Congress, claims Charanjit Channi"
   }
  ]
 },
 "searchEmpty": {
  "query": "Zyxwvq"
 },
 "stress": {
  "outletName": {
   "test": true,
   "text": "കേരള ഗ്രാമീണ വാർത്താ സേവന സഹകരണ സംഘം ദിനപത്രം മലയാളം പതിപ്പ് തിരുവനന്തപുരം കോഴിക്കോട് എറണാകുളം കണ്ണൂർ ആലപ്പുഴ",
   "lang": "ml"
  },
  "longestRealHeadline": {
   "outlet": "Maharashtra Times",
   "lang": "mr",
   "title": "कर्जदार असाल तर रहा खबरदार; RBI कडून सलग दुसरी व्याज दरवाढ, रेपो रेट अर्धा टक्क्यानं वाढवला, तुमच्या कर्जाचा हप्ता किती वाढणार?",
   "publishedAt": "2026-12-04T04:34:00+00:00"
  },
  "longHeadline": {
   "test": true,
   "lang": "en",
   "text": "Test headline, not news: a long outlet headline of exactly one hundred and sixty characters, written to see that it wraps on a narrow phone and is never cut off"
  },
  "counts": {
   "test": true,
   "developments": 5695,
   "outlets": 128
  },
  "navCount": {
   "test": true,
   "count": 12,
   "shown": "9+"
  },
  "quote": {
   "test": true,
   "text": "Test quote: these words are not from any report.",
   "speaker": "Test Speaker Name",
   "role": "Test role of considerable length",
   "lang": "hi",
   "outlet": "Test Outlet",
   "publishedAt": "2026-12-04T08:51:51+00:00"
  },
  "oneOutletRecord": {
   "id": "9132623f-5de8-46cf-a0e0-223f7fdb3110",
   "sector": "politics",
   "subject": "politics.governance",
   "outlets": 1,
   "languages": [
    "hi"
   ],
   "latestPublishedAt": "2026-12-03T19:31:47+00:00",
   "firstPublishedAt": "2026-12-03T19:31:47+00:00",
   "lead": "Amar Ujala",
   "outletHeadlines": [
    {
     "outlet": "Amar Ujala",
     "lang": "hi",
     "title": "परिसीमन बिल: क्या इंडिया ब्लॉक से बाहर होंगे राजद, द्रमुक और एनसीपी एसपी, संजय राउत इशारों में क्या बोले?",
     "publishedAt": "2026-12-03T19:31:47+00:00"
    }
   ],
   "story": {
    "slug": "government-considers-special-session-of-parliame-9c5bcc",
    "label": "Delimitation Bill passes in Lok Sabha",
    "developments": 1452
   },
   "photo": {
    "url": "https://staticimg.amarujala.com/assets/images/2025/08/04/shavasana-yabta-sasatha-sajaya-rauta_8140ea660f40b82e30316ee3d2dc2998.jpeg?w=1200&dpr=1.0",
    "creditOutlet": "Amar Ujala"
   },
   "prismTitle": "INDIA bloc faces internal discord over support for Delimitation Bill"
  },
  "urduRecord": {
   "id": "25a95033-b05b-4e4a-9c98-f397fdcddca9",
   "sector": "politics",
   "subject": "politics.elections",
   "outlets": 21,
   "languages": [
    "as",
    "en",
    "hi",
    "kn",
    "ml",
    "mr",
    "or",
    "pa",
    "ta",
    "te",
    "ur"
   ],
   "latestPublishedAt": "2026-12-04T08:31:00+00:00",
   "firstPublishedAt": "2026-12-03T20:17:40+00:00",
   "lead": "Amar Ujala",
   "outletHeadlines": [
    {
     "outlet": "Amar Ujala",
     "lang": "hi",
     "title": "पंजाब चुनाव: कैप्टन अमरिंदर बने कांग्रेसी, राहुल बोले-जी आयां नूं!: जाखड़ ने कहा-सम्मान तो आज भी नहीं मिला",
     "publishedAt": "2026-12-03T20:17:40+00:00"
    },
    {
     "outlet": "The Economic Times",
     "lang": "en",
     "title": "Ex-Punjab CM Capt Amarinder Singh rejoins Congress",
     "publishedAt": "2026-12-04T05:59:22+00:00"
    },
    {
     "outlet": "The Indian Express",
     "lang": "en",
     "title": "Capt Amarinder Singh set for Congress return after 5 years, meets Sonia Gandhi in Delhi",
     "publishedAt": "2026-12-04T06:07:12+00:00"
    },
    {
     "outlet": "Maharashtra Times",
     "lang": "mr",
     "title": "मोठी राजकीय घडामोड! माजी मुख्यमंत्र्यांची घरवापसी, कॅप्टन अमरिंदर सिंग पुन्हा काँग्रेसमध्ये प्रवेश करणार",
     "publishedAt": "2026-12-04T06:14:00+00:00"
    },
    {
     "outlet": "Madhyamam",
     "lang": "ml",
     "title": "ബി.ജെ.പി വിട്ട് അമരീന്ദർ സിങ് കോൺഗ്രസിൽ തിരിച്ചെത്തുന്നു",
     "publishedAt": "2026-12-04T06:20:36+00:00"
    },
    {
     "outlet": "Navbharat Times",
     "lang": "hi",
     "title": "पंजाब चुनाव से पहले कैप्टन अमरिंदर सिंह कांग्रेस में करने जा रहे वापसी, बीजेपी को बड़ा झटका",
     "publishedAt": "2026-12-04T06:20:40+00:00"
    },
    {
     "outlet": "Sambad",
     "lang": "or",
     "title": "Captain AmarinderSingh: କଂଗ୍ରେସରେ ଯୋଗଦେ‌ବେ ପଞ୍ଜାବର ପୂର୍ବତନ ମୁଖ୍ୟମନ୍ତ୍ରୀ କ୍ୟାପଟେନ୍ ଅମରିନ୍ଦର ସିଂହ",
     "publishedAt": "2026-12-04T06:29:06+00:00"
    },
    {
     "outlet": "Dharitri",
     "lang": "or",
     "title": "ବାହୁଡ଼ିବେ କ୍ୟାପଟେନ ଅମରିନ୍ଦର ସିଂହ, ପଞ୍ଜାବ ନିର୍ବାଚନ ପୂର୍ବରୁ କଂଗ୍ରେସରେ ଯୋଗଦେବେ, ହେଲାଣି ଆଲୋଚନା",
     "publishedAt": "2026-12-04T06:34:41+00:00"
    },
    {
     "outlet": "Asomiya Pratidin",
     "lang": "as",
     "title": "আজি কংগ্ৰেছত যোগদান কৰিব পঞ্জাৱৰ প্ৰাক্তন মুখ্যমন্ত্ৰী কেপ্টেইন অমৰিন্দৰ সিঙে",
     "publishedAt": "2026-12-04T06:57:12+00:00"
    },
    {
     "outlet": "The Times of India",
     "lang": "en",
     "title": "Homecoming for Captain: Amarinder Singh quits BJP, returns to Congress ahead Punjab polls",
     "publishedAt": "2026-12-04T07:00:03+00:00"
    },
    {
     "outlet": "NDTV",
     "lang": "en",
     "title": "Captain Amarinder Singh Returns To Congress After Five Years Ahead Of Punjab Polls",
     "publishedAt": "2026-12-04T07:23:37+00:00"
    },
    {
     "outlet": "Dinamani",
     "lang": "ta",
     "title": "பாஜகவிலிருந்து விலகி மீண்டும் காங்கிரஸில் இணைந்தார் அமரீந்தர் சிங்!",
     "publishedAt": "2026-12-04T07:28:39+00:00"
    },
    {
     "outlet": "BBC News Punjabi",
     "lang": "pa",
     "title": "ਕੈਪਟਨ ਅਮਰਿੰਦਰ ਸਿੰਘ ਮੁੜ ਕਾਂਗਰਸ 'ਚ ਸ਼ਾਮਿਲ, ਕਦੋਂ-ਕਦੋਂ ਅਤੇ ਕਿਉਂ ਬਦਲੀਆਂ ਪਾਰਟੀਆਂ",
     "publishedAt": "2026-12-04T07:28:42+00:00"
    },
    {
     "outlet": "TV9 Kannada",
     "lang": "kn",
     "title": "Amarinder Singh Joins Congress: ಪಂಜಾಬ್ ಚುನಾವಣೆಗೂ ಮುನ್ನ ಬಿಜೆಪಿ ತೊರೆದು ಮತ್ತೆ ಕಾಂಗ್ರೆಸ್​ಗೆ ಸೇರ್ಪಡೆಯಾದ ಅಮಿರಿಂದರ್ ಸಿಂಗ್",
     "publishedAt": "2026-12-04T07:29:58+00:00"
    },
    {
     "outlet": "The Hindu",
     "lang": "en",
     "title": "Former Punjab CM Captain Amarinder Singh quits BJP, returns to Congress",
     "publishedAt": "2026-12-04T07:33:05+00:00"
    },
    {
     "outlet": "Scroll.in",
     "lang": "en",
     "title": "Punjab: Amarinder Singh rejoins Congress after five years",
     "publishedAt": "2026-12-04T07:37:51+00:00"
    },
    {
     "outlet": "The Hindu BusinessLine",
     "lang": "en",
     "title": "Captain Amarinder Singh quits BJP, returns to Congress ahead of Punjab polls",
     "publishedAt": "2026-12-04T07:40:04+00:00"
    },
    {
     "outlet": "Prajavani",
     "lang": "kn",
     "title": "Punjab: ಚುನಾವಣೆ ಹೊಸ್ತಿಲಲ್ಲಿ ಕ್ಯಾ.ಅಮರಿಂದರ್ ಸಿಂಗ್ ಕಾಂಗ್ರೆಸ್‌ಗೆ ಸೇರ್ಪಡೆ",
     "publishedAt": "2026-12-04T07:52:54+00:00"
    },
    {
     "outlet": "Sakshi",
     "lang": "te",
     "title": "2027 ఎన్నికల్లో పోటీకి దూరం : మాజీ సీఎం సంచలన  ప్రకటన",
     "publishedAt": "2026-12-04T07:55:37+00:00"
    },
    {
     "outlet": "Hindustan Times",
     "lang": "en",
     "title": "‘Welcome home, Captain Sahab’: Rahul Gandhi’s message to Amarinder Singh after he rejoins Congress",
     "publishedAt": "2026-12-04T07:58:32+00:00"
    },
    {
     "outlet": "Qaumi Awaz",
     "lang": "ur",
     "title": "پنجاب انتخاب سے قبل امرندر سنگھ نے بی جے پی چھوڑ کر کانگریس کا دامن تھاما، راہل گاندھی نے کہا ’ویلکم بیک انکل!‘",
     "publishedAt": "2026-12-04T08:12:42+00:00"
    }
   ],
   "story": {
    "slug": "former-punjab-cm-amarinder-singh-meets-rahul-gan-fc3e44",
    "label": "Amarinder Singh returns to Congress party after five years",
    "developments": 5
   },
   "photo": {
    "url": "https://images.indianexpress.com/2025/12/Amarinder.jpg",
    "creditOutlet": "The Indian Express"
   },
   "prismTitle": "Amarinder Singh returns to Congress party after five years",
   "quote": {
    "text": "That is for the Congress to decide",
    "speaker": "Amarinder Singh",
    "role": "former Chief Minister of Punjab",
    "outlet": "Scroll.in",
    "publishedAt": "2026-12-04T07:37:51+00:00",
    "lang": "en"
   }
  },
  "odiaHeadline": {
   "outlet": "Dharitri",
   "lang": "or",
   "title": "ଦଳରୁ ଇସ୍ତଫା ଦେଲେ ସ୍ବରା ଭାସ୍କରଙ୍କ ସ୍ବାମୀ ଫହାଦ ଅହମ୍ମଦ, ସୀମା ପୁନଃ ନିର୍ଦ୍ଧାରଣ ବିଲ୍‌କୁ ବିରୋଧ କରି ନେଲେ ବଡ଼ ନିଷ୍ପତ୍ତି",
   "publishedAt": "2026-12-03T12:46:08+00:00"
  },
  "devanagariHeadline": {
   "outlet": "Dainik Bhaskar",
   "lang": "hi",
   "title": "बिहार में बैंक खुलते ही 5.73 करोड़ की डकैती:5 हथियारबंद अपराधी घुसे, मैनेजर-स्टाफ को बंधक बनाया; बैंक SP ऑफिस से 500 मीटर दूर",
   "publishedAt": "2026-12-04T06:53:50+00:00"
  }
 }
};
if (typeof module !== 'undefined') module.exports = root.DATA;
