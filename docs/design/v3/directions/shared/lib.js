// window.P — strings, counts, times and headline states for the T-081 direction pages.
// No markup and no styles: every function returns a string or a plain object.
// `node docs/design/v3/directions/shared/lib.js` runs the checks at the foot and prints `ok`.
(function (root) {
  'use strict';
  var DATA = root.DATA || (typeof require !== 'undefined' ? require('./data.js') : null);

  // The product's name is being changed: every string that names it reads it from here.
  var brand = { name: 'Prism', address: 'readPrism.news' };
  var UI_LANGS = ['en', 'hi', 'kn', 'ur'];

  // key: [English (the specs' and the audit word list's, exactly), Hindi, Kannada, Urdu] — the last three are drafts.
  // {x} is a slot; {x:one|other} picks a form by Intl.PluralRules for the value of x.
  var STRINGS = {
    editionHead: ['Today · {date}', 'आज · {date}', 'ಇಂದು · {date}', 'آج · {date}'],
    editionLine: ['{n} {n:story|stories} · updated {time}', '{n} {n:ख़बर|ख़बरें} · अद्यतन {time}', '{n} {n:ಸುದ್ದಿ|ಸುದ್ದಿಗಳು} · ನವೀಕರಣ {time}', '{n} {n:خبر|خبریں} · تازہ کاری {time}'],
    listName: ["Today's edition, {n} {n:story|stories}", 'आज का संस्करण, {n} {n:ख़बर|ख़बरें}', 'ಇಂದಿನ ಆವೃತ್ತಿ, {n} {n:ಸುದ್ದಿ|ಸುದ್ದಿಗಳು}', 'آج کا شمارہ، {n} {n:خبر|خبریں}'],
    progress: ['{k} of {n} read', '{n} में से {k} पढ़ीं', '{n} ರಲ್ಲಿ {k} ಓದಿದ್ದೀರಿ', '{n} میں سے {k} پڑھی گئیں'],
    read: ['Read', 'पढ़ा गया', 'ಓದಲಾಗಿದೆ', 'پڑھا گیا'],
    countSentence: ['Reported by {k} {k:outlet|outlets} in {l} {l:language|languages}', '{k} {k:समाचार संस्थान|समाचार संस्थानों} ने {l} {l:भाषा|भाषाओं} में रिपोर्ट किया', '{k} {k:ಮಾಧ್ಯಮ ಸಂಸ್ಥೆ|ಮಾಧ್ಯಮ ಸಂಸ್ಥೆಗಳು} {l} {l:ಭಾಷೆಯಲ್ಲಿ|ಭಾಷೆಗಳಲ್ಲಿ} ವರದಿ {k:ಮಾಡಿದೆ|ಮಾಡಿವೆ}', '{k} {k:ادارے|اداروں} نے {l} {l:زبان|زبانوں} میں رپورٹ کیا'],
    outletsLanguages: ['{k} {k:outlet|outlets} · {l} {l:language|languages}', '{k} समाचार संस्थान · {l} {l:भाषा|भाषाएँ}', '{k} {k:ಮಾಧ್ಯಮ ಸಂಸ್ಥೆ|ಮಾಧ್ಯಮ ಸಂಸ್ಥೆಗಳು} · {l} {l:ಭಾಷೆ|ಭಾಷೆಗಳು}', '{k} {k:ادارہ|ادارے} · {l} {l:زبان|زبانیں}'],
    // The five whose-headline lines (spec 01, headline states)
    headPrism: ["{brand}'s headline, from {k} {k:report|reports}", '{brand} की हेडलाइन, {k} {k:रिपोर्ट|रिपोर्टों} से', '{brand} ಶೀರ್ಷಿಕೆ, {k} {k:ವರದಿಯಿಂದ|ವರದಿಗಳಿಂದ}', '{brand} کی سرخی، {k} {k:رپورٹ|رپورٹوں} سے'],
    headOutlet: ["{outlet}'s headline", '{outlet} की हेडलाइन', '{outlet} ಶೀರ್ಷಿಕೆ', '{outlet} کی سرخی'],
    // Translated; the original swapped in reads as headAsPrinted. `See the original` / `See the translation` are a button.
    headTranslated: ["Translated from {language} · {outlet}'s headline", '{language} से अनूदित · {outlet} की हेडलाइन', '{language} ಭಾಷೆಯಿಂದ ಅನುವಾದ · {outlet} ಶೀರ್ಷಿಕೆ', '{language} سے ترجمہ · {outlet} کی سرخی'],
    headAsPrinted: ["{outlet}'s headline in {language}", '{language} में {outlet} की हेडलाइन', '{language} ಭಾಷೆಯಲ್ಲಿ {outlet} ಶೀರ್ಷಿಕೆ', '{language} میں {outlet} کی سرخی'],
    seeOriginal: ['See the original', 'मूल देखें', 'ಮೂಲ ನೋಡಿ', 'اصل دیکھیں'],
    seeTranslation: ['See the translation', 'अनुवाद देखें', 'ಅನುವಾದ ನೋಡಿ', 'ترجمہ دیکھیں'],
    partOf: ['Part of', 'इस ख़बर का हिस्सा', 'ಈ ಸುದ್ದಿಯ ಭಾಗ', 'اس خبر کا حصہ'],
    developments: ['{d} {d:development|developments}', '{d} घटनाक्रम', '{d} {d:ಬೆಳವಣಿಗೆ|ಬೆಳವಣಿಗೆಗಳು}', '{d} {d:پیش رفت|پیش رفتیں}'],
    follow: ['Follow', 'नज़र रखें', 'ಅನುಸರಿಸಿ', 'نظر رکھیں'],
    // The Follow control's states (spec 02, State table)
    followingState: ['Following', 'नज़र रखी जा रही है', 'ಅನುಸರಿಸಲಾಗುತ್ತಿದೆ', 'نظر رکھی جا رہی ہے'],
    followBusy: ['Following…', 'नज़र रखी जा रही है…', 'ಅನುಸರಿಸಲಾಗುತ್ತಿದೆ…', 'نظر رکھی جا رہی ہے…'],
    unfollowBusy: ['Unfollowing…', 'नज़र हटाई जा रही है…', 'ಅನುಸರಣೆ ನಿಲ್ಲಿಸಲಾಗುತ್ತಿದೆ…', 'نظر ہٹائی جا رہی ہے…'],
    // The end block
    upToDate: ["You're up to date", 'आपने सब देख लिया', 'ನೀವು ಎಲ್ಲವನ್ನೂ ನೋಡಿದ್ದೀರಿ', 'آپ نے سب دیکھ لیا'],
    endCount: ['{n} of {n} · updated {time}', '{n} में से {n} · अद्यतन {time}', '{n} ರಲ್ಲಿ {n} · ನವೀಕರಣ {time}', '{n} میں سے {n} · تازہ کاری {time}'],
    followPrompt: ['Follow a story and its changes appear here.', 'किसी ख़बर पर नज़र रखें, उसके बदलाव यहाँ दिखेंगे।', 'ಒಂದು ಸುದ್ದಿಯನ್ನು ಅನುಸರಿಸಿ, ಅದರ ಬದಲಾವಣೆಗಳು ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.', 'کسی خبر پر نظر رکھیں، اس کی تبدیلیاں یہاں نظر آئیں گی۔'],
    tellMe: ["Tell me when tomorrow's edition is ready", 'कल का संस्करण तैयार होने पर मुझे बताएँ', 'ನಾಳೆಯ ಆವೃತ್ತಿ ಸಿದ್ಧವಾದಾಗ ನನಗೆ ತಿಳಿಸಿ', 'کل کا شمارہ تیار ہونے پر مجھے بتائیں'],
    shareEdition: ["Share today's edition", 'आज का संस्करण साझा करें', 'ಇಂದಿನ ಆವೃತ್ತಿಯನ್ನು ಹಂಚಿಕೊಳ್ಳಿ', 'آج کا شمارہ دوسروں کو بھیجیں'],
    everythingToday: ['Everything reported today', 'आज की सारी रिपोर्टें', 'ಇಂದು ವರದಿಯಾದ ಎಲ್ಲವೂ', 'آج رپورٹ ہونے والا سب کچھ'],
    sortMost: ['Reported by the most outlets first', 'सबसे ज़्यादा संस्थानों की रिपोर्ट पहले', 'ಹೆಚ್ಚು ಮಾಧ್ಯಮಗಳು ವರದಿ ಮಾಡಿದ್ದು ಮೊದಲು', 'سب سے زیادہ اداروں کی رپورٹ پہلے'],
    // Navigation (spec 05)
    navToday: ['Today', 'आज', 'ಇಂದು', 'آج'],
    navStories: ['Stories', 'ख़बरें', 'ಸುದ್ದಿಗಳು', 'خبریں'],
    navSearch: ['Search', 'खोजें', 'ಹುಡುಕಿ', 'تلاش'],
    navFollowing: ['Following', 'नज़र में', 'ಅನುಸರಿಸುತ್ತಿರುವುದು', 'زیرِ نظر'],
    navYou: ['You', 'आप', 'ನೀವು', 'آپ'],
    navLabel: ['Primary', 'मुख्य', 'ಮುಖ್ಯ', 'مرکزی'],
    followingMoved: ['Following, {k} {k:story|stories} moved', 'नज़र में, {k} {k:ख़बर|ख़बरों} में बदलाव', 'ಅನುಸರಿಸುತ್ತಿರುವುದು, {k} {k:ಸುದ್ದಿಯಲ್ಲಿ|ಸುದ್ದಿಗಳಲ್ಲಿ} ಬದಲಾವಣೆ', 'زیرِ نظر، {k} {k:خبر|خبروں} میں تبدیلی'],
    menu: ['Menu', 'सूची', 'ಪಟ್ಟಿ', 'فہرست'],
    backToday: ['Back to Today', 'आज पर वापस', 'ಇಂದು ಪುಟಕ್ಕೆ ಹಿಂತಿರುಗಿ', 'آج پر واپس'],
    backStories: ['Back to Stories', 'ख़बरों पर वापस', 'ಸುದ್ದಿಗಳಿಗೆ ಹಿಂತಿರುಗಿ', 'خبروں پر واپس'],
    backSearch: ['Back to Search', 'खोज पर वापस', 'ಹುಡುಕಾಟಕ್ಕೆ ಹಿಂತಿರುಗಿ', 'تلاش پر واپس'],
    backFollowing: ['Back to Following', 'नज़र वाली ख़बरों पर वापस', 'ಅನುಸರಿಸುತ್ತಿರುವುದಕ್ಕೆ ಹಿಂತಿರುಗಿ', 'زیرِ نظر خبروں پر واپس'],
    backStory: ['Back to the story', 'ख़बर पर वापस', 'ಸುದ್ದಿಗೆ ಹಿಂತಿರುಗಿ', 'خبر پر واپس'],
    back: ['Back', 'वापस', 'ಹಿಂದೆ', 'واپس'],
    skip: ['Skip to the content', 'सामग्री पर जाएँ', 'ವಿಷಯಕ್ಕೆ ಹೋಗಿ', 'مواد پر جائیں'],
    searchPlaceholder: ['Search stories, people, places', 'ख़बरें, लोग, जगहें खोजें', 'ಸುದ್ದಿ, ವ್ಯಕ್ತಿ, ಸ್ಥಳಗಳನ್ನು ಹುಡುಕಿ', 'خبریں، لوگ، مقامات تلاش کریں'],
    // The story header (spec 06)
    whereItStands: ['Where it stands', 'अब तक की स्थिति', 'ಈಗಿನ ಸ್ಥಿತಿ', 'اب تک کی صورتحال'],
    figDays: ['{n:day running|days running}', 'दिन से जारी', '{n:ದಿನದಿಂದ ನಡೆಯುತ್ತಿದೆ|ದಿನಗಳಿಂದ ನಡೆಯುತ್ತಿದೆ}', '{n:دن سے جاری|دنوں سے جاری}'],
    figDevelopments: ['{n:development|developments}', 'घटनाक्रम', '{n:ಬೆಳವಣಿಗೆ|ಬೆಳವಣಿಗೆಗಳು}', '{n:پیش رفت|پیش رفتیں}'],
    figReports: ['{n:report|reports}', '{n:रिपोर्ट|रिपोर्टें}', '{n:ವರದಿ|ವರದಿಗಳು}', '{n:رپورٹ|رپورٹیں}'],
    figOutlets: ['{n:outlet|outlets}', 'समाचार संस्थान', '{n:ಮಾಧ್ಯಮ ಸಂಸ್ಥೆ|ಮಾಧ್ಯಮ ಸಂಸ್ಥೆಗಳು}', '{n:ادارہ|ادارے}'],
    figLanguages: ['{n:language|languages}', '{n:भाषा|भाषाएँ}', '{n:ಭಾಷೆ|ಭಾಷೆಗಳು}', '{n:زبان|زبانیں}'],
    latest: ['Latest', 'ताज़ा', 'ಇತ್ತೀಚಿನದು', 'تازہ ترین'],
    began: ['Began', 'शुरुआत', 'ಆರಂಭ', 'آغاز'],
    lastDevelopment: ['Last development', 'आख़िरी घटनाक्रम', 'ಕೊನೆಯ ಬೆಳವಣಿಗೆ', 'آخری پیش رفت'],
    quiet: ['Nothing new in {d} {d:day|days}.', '{d} {d:दिन|दिनों} से कुछ नया नहीं।', '{d} {d:ದಿನದಿಂದ|ದಿನಗಳಿಂದ} ಹೊಸದೇನೂ ಇಲ್ಲ.', '{d} {d:دن|دنوں} سے کچھ نیا نہیں۔'],
    provisional: ['Provisional grouping', 'अस्थायी समूह', 'ತಾತ್ಕಾಲಿಕ ಗುಂಪು', 'عارضی گروہ بندی'],
    provisionalSentence: ['These reports may belong together. {brand} has not confirmed an order of events.', 'ये रिपोर्टें एक साथ हो सकती हैं। {brand} ने घटनाओं का क्रम पक्का नहीं किया है।', 'ಈ ವರದಿಗಳು ಒಂದಕ್ಕೊಂದು ಸಂಬಂಧಿಸಿರಬಹುದು. {brand} ಘಟನೆಗಳ ಕ್ರಮವನ್ನು ಖಚಿತಪಡಿಸಿಲ್ಲ.', 'یہ رپورٹیں ایک ساتھ ہو سکتی ہیں۔ {brand} نے واقعات کی ترتیب کی تصدیق نہیں کی۔'],
    oneSource: ['One source so far', 'अभी तक एक ही स्रोत', 'ಇದುವರೆಗೆ ಒಂದೇ ಮೂಲ', 'اب تک ایک ہی ذریعہ'],
    notCounted: ['Not counted yet', 'अभी गिना नहीं गया', 'ಇನ್ನೂ ಎಣಿಸಿಲ್ಲ', 'ابھی گنا نہیں گیا'],
    stateShown: ['State shown for the drawing; this story is not in it', 'यह स्थिति चित्र के लिए दिखाई गई है; यह ख़बर इसमें नहीं है', 'ಈ ಸ್ಥಿತಿಯನ್ನು ಚಿತ್ರಕ್ಕಾಗಿ ತೋರಿಸಲಾಗಿದೆ; ಈ ಸುದ್ದಿ ಇದರಲ್ಲಿಲ್ಲ', 'یہ حالت خاکے کے لیے دکھائی گئی ہے؛ یہ خبر اس میں نہیں'],  // not from a spec: README §4
    // Who reported it; kind_<origin> is keyed by the API's `origin` of an outlet
    whoReported: ['Who reported it', 'किसने रिपोर्ट किया', 'ಯಾರು ವರದಿ ಮಾಡಿದರು', 'کس نے رپورٹ کیا'],
    outletsOfN: ['{k} of the {N} outlets {brand} reads', '{brand} जिन {N} समाचार संस्थानों को पढ़ता है, उनमें से {k}', '{brand} ಓದುವ {N} ಮಾಧ್ಯಮ ಸಂಸ್ಥೆಗಳಲ್ಲಿ {k}', '{brand} جن {N} اداروں کو پڑھتا ہے، ان میں سے {k}'],
    kind_national: ['English national', 'राष्ट्रीय अंग्रेज़ी', 'ರಾಷ್ಟ್ರೀಯ ಇಂಗ್ಲಿಷ್', 'قومی انگریزی'],
    kind_intl: ['International', 'अंतरराष्ट्रीय', 'ಅಂತರರಾಷ್ಟ್ರೀಯ', 'بین الاقوامی'],
    kind_regional: ['Indian-language', 'भारतीय भाषाएँ', 'ಭಾರತೀಯ ಭಾಷೆ', 'ہندوستانی زبانیں'],
    kind_wire: ['Wire', 'समाचार एजेंसी', 'ಸುದ್ದಿ ಸಂಸ್ಥೆ', 'خبر رساں ایجنسی'],
    carriedBy: ['{wire}, carried by {c} {c:outlet|outlets}', '{wire}, {c} {c:समाचार संस्थान|समाचार संस्थानों} ने छापा', '{wire}, {c} {c:ಮಾಧ್ಯಮ ಸಂಸ್ಥೆ|ಮಾಧ್ಯಮ ಸಂಸ್ಥೆಗಳು} ಪ್ರಕಟಿಸಿವೆ', '{wire}، {c} {c:ادارے|اداروں} نے شائع کیا'],
    allK: ['All {k}', 'सभी {k}', 'ಎಲ್ಲಾ {k}', 'تمام {k}'],
    // A record
    summary: ['Summary', 'सारांश', 'ಸಾರಾಂಶ', 'خلاصہ'],
    summaryNote: ['Written by software from the {k} {k:report|reports} below', 'नीचे दी गई {k} {k:रिपोर्ट|रिपोर्टों} से सॉफ़्टवेयर ने लिखा', 'ಕೆಳಗಿನ {k} {k:ವರದಿಯಿಂದ|ವರದಿಗಳಿಂದ} ಸಾಫ್ಟ್‌ವೇರ್ ಬರೆದಿದೆ', 'نیچے دی گئی {k} {k:رپورٹ|رپورٹوں} سے سافٹ ویئر نے لکھا'],
    readingNote: ['Written by software from the reports above', 'ऊपर दी गई रिपोर्टों से सॉफ़्टवेयर ने लिखा', 'ಮೇಲಿನ ವರದಿಗಳಿಂದ ಸಾಫ್ಟ್‌ವೇರ್ ಬರೆದಿದೆ', 'اوپر دی گئی رپورٹوں سے سافٹ ویئر نے لکھا'],  // not from a spec: a professional reading says who wrote it, as the summary does (phase 3 review)
    exactWords: ['Exact words', 'हूबहू शब्द', 'ಯಥಾವತ್ ಮಾತುಗಳು', 'بعینہٖ الفاظ'],
    exactRule: ['Only words found exactly in the article are shown.', 'सिर्फ़ वही शब्द दिखाए जाते हैं जो लेख में हूबहू मिले।', 'ಲೇಖನದಲ್ಲಿ ಯಥಾವತ್ತಾಗಿ ಸಿಕ್ಕ ಮಾತುಗಳನ್ನು ಮಾತ್ರ ತೋರಿಸಲಾಗಿದೆ.', 'صرف وہی الفاظ دکھائے جاتے ہیں جو مضمون میں بعینہٖ ملے۔'],
    reportedSpeech: ['Reported, not a direct quote', 'बताया गया, सीधा उद्धरण नहीं', 'ವರದಿಯಾದದ್ದು, ನೇರ ಉಲ್ಲೇಖವಲ್ಲ', 'بیان کیا گیا، براہِ راست اقتباس نہیں'],
    translated: ['Translated', 'अनूदित', 'ಅನುವಾದಿತ', 'ترجمہ شدہ'],
    ask: ['Ask about this story', 'इस ख़बर के बारे में पूछें', 'ಈ ಸುದ್ದಿಯ ಬಗ್ಗೆ ಕೇಳಿ', 'اس خبر کے بارے میں پوچھیں'],
    share: ['Share', 'साझा करें', 'ಹಂಚಿಕೊಳ್ಳಿ', 'دوسروں کو بھیجیں'],
    linkCopied: ['Link copied', 'लिंक कॉपी हो गया', 'ಲಿಂಕ್ ನಕಲಾಗಿದೆ', 'لنک کاپی ہو گیا'],  // not from a spec: spec 01 asks for "a brief confirmation message" without the words
    shareTextEdition: ['Today on {brand}: {n} {n:story|stories}. {headline} — {k} {k:outlet|outlets}, {l} {l:language|languages}.', 'आज {brand} पर: {n} {n:ख़बर|ख़बरें}। {headline} — {k} समाचार संस्थान, {l} {l:भाषा|भाषाएँ}।', 'ಇಂದು {brand}ನಲ್ಲಿ: {n} {n:ಸುದ್ದಿ|ಸುದ್ದಿಗಳು}. {headline} — {k} {k:ಮಾಧ್ಯಮ ಸಂಸ್ಥೆ|ಮಾಧ್ಯಮ ಸಂಸ್ಥೆಗಳು}, {l} {l:ಭಾಷೆ|ಭಾಷೆಗಳು}.', 'آج {brand} پر: {n} {n:خبر|خبریں}۔ {headline} — {k} {k:ادارہ|ادارے}، {l} {l:زبان|زبانیں}۔'],
    shareTextStory: ['{name} — {n} {n:development|developments}, {k} {k:outlet|outlets}, {l} {l:language|languages}.', '{name} — {n} घटनाक्रम, {k} समाचार संस्थान, {l} {l:भाषा|भाषाएँ}।', '{name} — {n} {n:ಬೆಳವಣಿಗೆ|ಬೆಳವಣಿಗೆಗಳು}, {k} {k:ಮಾಧ್ಯಮ ಸಂಸ್ಥೆ|ಮಾಧ್ಯಮ ಸಂಸ್ಥೆಗಳು}, {l} {l:ಭಾಷೆ|ಭಾಷೆಗಳು}.', '{name} — {n} {n:پیش رفت|پیش رفتیں}، {k} {k:ادارہ|ادارے}، {l} {l:زبان|زبانیں}۔'],
    shareTextStoryProvisional: ['{name} — {n} {n:report|reports}, {k} {k:outlet|outlets}, {l} {l:language|languages}.', '{name} — {n} {n:रिपोर्ट|रिपोर्टें}, {k} समाचार संस्थान, {l} {l:भाषा|भाषाएँ}।', '{name} — {n} {n:ವರದಿ|ವರದಿಗಳು}, {k} {k:ಮಾಧ್ಯಮ ಸಂಸ್ಥೆ|ಮಾಧ್ಯಮ ಸಂಸ್ಥೆಗಳು}, {l} {l:ಭಾಷೆ|ಭಾಷೆಗಳು}.', '{name} — {n} {n:رپورٹ|رپورٹیں}، {k} {k:ادارہ|ادارے}، {l} {l:زبان|زبانیں}۔'],
    // A running story
    howUnfolded: ['How it unfolded', 'कैसे आगे बढ़ी', 'ಹೇಗೆ ತೆರೆದುಕೊಂಡಿತು', 'کیسے آگے بڑھی'],
    olderDevelopments: ['Older developments', 'पुराने घटनाक्रम', 'ಹಳೆಯ ಬೆಳವಣಿಗೆಗಳು', 'پرانی پیش رفتیں'],  // not from a spec: README §4
    close: ['Close', 'बंद करें', 'ಮುಚ್ಚಿ', 'بند کریں'],
    // Loading, empty, error
    loading: ['Loading', 'लोड हो रहा है', 'ಲೋಡ್ ಆಗುತ್ತಿದೆ', 'لوڈ ہو رہا ہے'],
    tryAgain: ['Try again', 'फिर कोशिश करें', 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ', 'دوبارہ کوشش کریں'],
    noEdition: ['No edition today.', 'आज कोई संस्करण नहीं।', 'ಇಂದು ಆವೃತ್ತಿ ಇಲ್ಲ.', 'آج کوئی شمارہ نہیں۔'],
    notReady: ["Today's edition is not ready yet.", 'आज का संस्करण अभी तैयार नहीं है।', 'ಇಂದಿನ ಆವೃತ್ತಿ ಇನ್ನೂ ಸಿದ್ಧವಾಗಿಲ್ಲ.', 'آج کا شمارہ ابھی تیار نہیں۔'],
    writtenAt: ['It is written at {time}.', 'यह {time} बजे लिखा जाता है।', 'ಇದನ್ನು {time} ಕ್ಕೆ ಬರೆಯಲಾಗುತ್ತದೆ.', 'یہ {time} بجے لکھا جاتا ہے۔'],
    editionError: ["Today's edition could not load.", 'आज का संस्करण लोड नहीं हो सका।', 'ಇಂದಿನ ಆವೃತ್ತಿ ಲೋಡ್ ಆಗಲಿಲ್ಲ.', 'آج کا شمارہ لوڈ نہیں ہو سکا۔'],
    storyError: ['This story could not load.', 'यह ख़बर लोड नहीं हो सकी।', 'ಈ ಸುದ್ದಿ ಲೋಡ್ ಆಗಲಿಲ್ಲ.', 'یہ خبر لوڈ نہیں ہو سکی۔'],
    allStories: ['All stories', 'सभी ख़बरें', 'ಎಲ್ಲಾ ಸುದ್ದಿಗಳು', 'تمام خبریں'],
    // Search: no spec yet. Group headings from the audit word list.
    storiesRunning: ['Stories that run for days', 'कई दिनों से चल रही ख़बरें', 'ಹಲವು ದಿನಗಳಿಂದ ನಡೆಯುತ್ತಿರುವ ಸುದ್ದಿಗಳು', 'کئی دنوں سے جاری خبریں'],
    peopleNamed: ['People and organisations named', 'जिन लोगों और संगठनों का नाम आया', 'ಹೆಸರಿಸಲಾದ ವ್ಯಕ್ತಿಗಳು ಮತ್ತು ಸಂಸ್ಥೆಗಳು', 'جن لوگوں اور تنظیموں کا نام آیا'],
    reports: ['Reports', 'रिपोर्टें', 'ವರದಿಗಳು', 'رپورٹیں'],  // not from a spec: README §4 (search chips and group heading)
    searchEmpty: ['Nothing found for “{q}”.', '“{q}” के लिए कुछ नहीं मिला।', '“{q}” ಗಾಗಿ ಏನೂ ಸಿಗಲಿಲ್ಲ.', '“{q}” کے لیے کچھ نہیں ملا۔'],  // not from a spec: search has no spec
    searchError: ['Search could not load.', 'खोज लोड नहीं हो सकी।', 'ಹುಡುಕಾಟ ಲೋಡ್ ಆಗಲಿಲ್ಲ.', 'تلاش لوڈ نہیں ہو سکی۔'],  // not from a spec: search has no spec
    // Chips, the search field, the photograph, test content
    all: ['All', 'सभी', 'ಎಲ್ಲವೂ', 'سب'],  // not from a spec: README §4 (the chips)
    filter: ['Filter', 'छाँटें', 'ಸೋಸಿ', 'چھانٹیں'],  // not from a spec: the filter control's name
    more: ['{n} more', '{n} और', 'ಇನ್ನೂ {n}', '{n} مزید'],  // not from a spec: the control that ends a chip row, with how many chips it holds (phase 3: `Filter` was understood by 1 reader of 12)
    clear: ['Clear', 'मिटाएँ', 'ಅಳಿಸಿ', 'صاف کریں'],  // not from a spec: README §4 (the field's clear control)
    photoCredit: ['Photograph: {outlet}', 'तस्वीर: {outlet}', 'ಛಾಯಾಚಿತ್ರ: {outlet}', 'تصویر: {outlet}'],  // not from a spec: README §4 (photo=1)
    testContent: ['Test content, not news', 'जाँच के लिए सामग्री, ख़बर नहीं', 'ಪರೀಕ್ಷೆಗಾಗಿ ವಿಷಯ, ಸುದ್ದಿಯಲ್ಲ', 'جانچ کا مواد، خبر نہیں'],  // not from a spec: README §4
    // Top-level subjects (P.subject maps a code's first part here)
    subject_politics: ['Politics', 'राजनीति', 'ರಾಜಕೀಯ', 'سیاست'],  // not from a spec: /api/v1/subjects
    subject_business: ['Business & Markets', 'कारोबार और बाज़ार', 'ವ್ಯಾಪಾರ ಮತ್ತು ಮಾರುಕಟ್ಟೆ', 'کاروبار اور بازار'],  // not from a spec: /api/v1/subjects
    subject_sports: ['Sports', 'खेल', 'ಕ್ರೀಡೆ', 'کھیل'],  // not from a spec: /api/v1/subjects
    subject_tech: ['Tech & Cyber', 'टेक और साइबर', 'ತಂತ್ರಜ್ಞಾನ ಮತ್ತು ಸೈಬರ್', 'ٹیک اور سائبر'],  // not from a spec: /api/v1/subjects
    subject_health: ['Health & Science', 'स्वास्थ्य और विज्ञान', 'ಆರೋಗ್ಯ ಮತ್ತು ವಿಜ್ಞಾನ', 'صحت اور سائنس'],  // not from a spec: /api/v1/subjects
    subject_entertainment: ['Entertainment', 'मनोरंजन', 'ಮನರಂಜನೆ', 'تفریح'],  // not from a spec: /api/v1/subjects
    subject_education: ['Education', 'शिक्षा', 'ಶಿಕ್ಷಣ', 'تعلیم'],  // not from a spec: /api/v1/subjects
    subject_civic: ['Civic & Safety', 'नागरिक और सुरक्षा', 'ನಾಗರಿಕ ಮತ್ತು ಸುರಕ್ಷತೆ', 'شہری امور اور تحفظ'],  // not from a spec: /api/v1/subjects
    // The footer, the same on every page
    help: ['Help', 'मदद', 'ಸಹಾಯ', 'مدد'],  // not from a spec: README §4 footer
    grievance: ['Grievance contact', 'शिकायत संपर्क', 'ದೂರು ಸಂಪರ್ಕ', 'شکایت کے لیے رابطہ'],  // not from a spec: README §4 footer
    corrections: ['Corrections', 'सुधार', 'ತಿದ್ದುಪಡಿಗಳು', 'تصحیحات'],  // not from a spec: README §4 footer
    sources: ['Sources', 'स्रोत', 'ಮೂಲಗಳು', 'ذرائع'],  // not from a spec: README §4 footer
    privacy: ['Privacy', 'निजता', 'ಗೌಪ್ಯತೆ', 'رازداری'],  // not from a spec: README §4 footer
    terms: ['Terms', 'शर्तें', 'ನಿಯಮಗಳು', 'شرائط'],  // not from a spec: README §4 footer
    footLine: ['Real records from the public API, pulled {when}. Interface text in Hindi, Kannada and Urdu is a draft for testing type, not a reviewed translation.', 'सार्वजनिक API से असली रिकॉर्ड, {when} को लिए गए। हिन्दी, कन्नड़ और उर्दू में इंटरफ़ेस का पाठ टाइप जाँचने के लिए मसौदा है, समीक्षित अनुवाद नहीं।', 'ಸಾರ್ವಜನಿಕ API ಯಿಂದ ನಿಜವಾದ ದಾಖಲೆಗಳು, {when} ರಂದು ಪಡೆಯಲಾಗಿದೆ. ಹಿಂದಿ, ಕನ್ನಡ ಮತ್ತು ಉರ್ದುವಿನ ಇಂಟರ್ಫೇಸ್ ಪಠ್ಯವು ಅಕ್ಷರ ಪರೀಕ್ಷೆಗಾಗಿ ಕರಡು, ಪರಿಶೀಲಿತ ಅನುವಾದವಲ್ಲ.', 'عوامی API سے اصل ریکارڈ، {when} کو حاصل کیے گئے۔ ہندی، کنڑ اور اردو میں انٹرفیس کا متن ٹائپ جانچنے کے لیے مسودہ ہے، نظرثانی شدہ ترجمہ نہیں۔'],  // not from a spec: README §4
    fontWarning: ['Typefaces that did not load: {families}. This page is shown in a fallback face.', 'ये टाइपफ़ेस लोड नहीं हुए: {families}। यह पेज किसी दूसरे फ़ॉन्ट में दिख रहा है।', 'ಈ ಅಕ್ಷರಶೈಲಿಗಳು ಲೋಡ್ ಆಗಲಿಲ್ಲ: {families}. ಈ ಪುಟ ಬದಲಿ ಅಕ್ಷರಶೈಲಿಯಲ್ಲಿ ಕಾಣುತ್ತಿದೆ.', 'یہ ٹائپ فیس لوڈ نہیں ہوئے: {families}۔ یہ صفحہ متبادل فونٹ میں دکھایا جا رہا ہے۔']  // not from a spec: README §3 asks for a warning, without the words
  };

  function deepFreeze(o) {
    if (o && typeof o === 'object' && !Object.isFrozen(o)) {
      Object.freeze(o);
      Object.keys(o).forEach(function (k) { deepFreeze(o[k]); });
    }
    return o;
  }
  deepFreeze(DATA);

  var ALLOWED = { theme: ['light', 'dark'], lang: UI_LANGS, photo: ['1'], stress: ['1'], reading: ['1'], state: ['loading', 'empty', 'error'] };
  var DEFAULTS = { theme: 'light', lang: 'en', photo: null, stress: null, reading: null, state: null };
  function readParams(search) {
    var q = new URLSearchParams(search || '');
    var out = {};
    Object.keys(DEFAULTS).forEach(function (k) {
      out[k] = ALLOWED[k].indexOf(q.get(k)) >= 0 ? q.get(k) : DEFAULTS[k];
    });
    out.photo = out.photo === '1';
    out.stress = out.stress === '1';
    out.reading = out.reading === '1';
    return out;
  }
  var params = readParams(root.location ? root.location.search : '');

  function count(n) { return new Intl.NumberFormat('en-US').format(n); }

  // Fails loudly: an unknown key or language, a slot without a value, a plural slot that is not a finite number.
  function t(key, vars, lang) {
    lang = lang || params.lang;
    var row = STRINGS[key];
    if (!row) throw new Error('No string: ' + key);
    var i = UI_LANGS.indexOf(lang);
    if (i < 0) throw new Error('No interface language: ' + lang);
    var v = Object.assign({ brand: brand.name }, vars);
    var plural = new Intl.PluralRules(lang);
    return row[i].replace(/\{(\w+):([^|}]*)\|([^}]*)\}/g, function (_, name, one, other) {
      if (!Number.isInteger(v[name]) || v[name] < 0) throw new Error(key + ': plural slot ' + name + ' is ' + v[name]);
      return plural.select(v[name]) === 'one' ? one : other;
    }).replace(/\{(\w+)\}/g, function (_, name) {
      if (v[name] === undefined || v[name] === null) throw new Error(key + ': no value for slot ' + name);
      return typeof v[name] === 'number' ? count(v[name]) : String(v[name]);
    });
  }

  // Times in IST, names in the interface language, digits Latin (D-01).
  var IST = 'Asia/Kolkata';
  function parts(iso, lang) {
    if (typeof iso !== 'string' || isNaN(Date.parse(iso))) throw new Error('Not a date: ' + iso);
    var f = new Intl.DateTimeFormat((lang === 'en' ? 'en-US' : lang) + '-u-nu-latn', {
      timeZone: IST, weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    });
    var o = {};
    f.formatToParts(new Date(iso)).forEach(function (p) { o[p.type] = p.value; });
    return o;
  }
  var istDate = new Intl.DateTimeFormat('en-CA', { timeZone: IST, year: 'numeric', month: '2-digit', day: '2-digit' });
  function istDaysBetween(a, b) { return Math.round((Date.parse(istDate.format(new Date(b))) - Date.parse(istDate.format(new Date(a)))) / 864e5); }
  function time(iso, now, lang) {
    var p = parts(iso, lang || params.lang);
    var days = istDaysBetween(iso, now || DATA.pulledAt);
    var hm = p.hour + ':' + p.minute;
    if (days === 0) return hm;
    if (days > 0 && days <= 6) return p.weekday + ' ' + hm;
    return p.day + ' ' + p.month;
  }
  function day(iso, lang) {
    var p = parts(iso, lang || params.lang);
    return p.weekday + ' ' + p.day + ' ' + p.month;
  }

  // A language's own name, for a quote line or a group heading (the caller sets `lang` on it).
  function langName(code) {
    var hit = DATA.languagesRead.filter(function (x) { return x[0] === code; })[0];
    if (!hit) throw new Error('Unknown language: ' + code);
    return hit[1];
  }
  function subject(code) { return t('subject_' + String(code).split('.')[0]); }

  // spec 05: the number on Following, 9+ above nine; the accessible name carries the true count.
  function navCount(n) { return { visible: n > 9 ? '9+' : count(n), name: t('followingMoved', { k: n }) }; }

  function dirOf(code) { return code === 'ur' ? 'rtl' : 'ltr'; }

  // Spec 01's precedence while T-018 and translation are not live; never Prism's own headline.
  // 1 the lead outlet's own in the interface language → outlet; 2 another outlet's in it → outletOther;
  // 3 the lead outlet's as printed → asPrinted.
  function headline(item, uiLang) {
    uiLang = uiLang || params.lang;
    var heads = item.outletHeadlines || [];
    if (!heads.length) throw new Error('No outlet headline: ' + item.id);
    var leadName = item.lead || item.outlet;
    var lead = heads.filter(function (h) { return h.outlet === leadName; })[0];
    var other = heads.filter(function (h) { return h.lang === uiLang; })[0];
    var pick, state;
    if (lead && lead.lang === uiLang) { pick = lead; state = 'outlet'; }
    else if (other) { pick = other; state = 'outletOther'; }
    else if (lead) { pick = lead; state = 'asPrinted'; }
    else throw new Error('The lead outlet ' + leadName + ' has no headline and none is in ' + uiLang + ': ' + item.id);
    var line = state === 'asPrinted'
      ? t('headAsPrinted', { outlet: pick.outlet, language: new Intl.DisplayNames([uiLang], { type: 'language' }).of(pick.lang) }, uiLang)
      : t('headOutlet', { outlet: pick.outlet }, uiLang);
    return { text: pick.title, lang: pick.lang, dir: dirOf(pick.lang), state: state, line: line, outlet: pick.outlet, outletLang: pick.outletLang || null, test: !!pick.test };
  }

  function countLine(item, uiLang) {
    var k = item.outlets, l = Array.isArray(item.languages) ? item.languages.length : item.languages;
    return { sentence: t('countSentence', { k: k, l: l }, uiLang), k: k, l: l };
  }

  // speaker · role · the language's own name when it is not the interface's · outlet · time
  function quoteLine(q, uiLang) {
    uiLang = uiLang || params.lang;
    return [q.speaker, q.role, q.lang !== uiLang ? langName(q.lang) : null, q.outlet, q.publishedAt ? time(q.publishedAt, null, uiLang) : null]
      .filter(Boolean);
  }

  // stress=1: README §5's worst cases in the places a page reads. A new object; DATA is frozen and shared.
  function data(stress) {
    if (!stress) return DATA;
    var S = DATA.stress;
    var long = S.longHeadline || { text: S.longestRealHeadline.title, lang: S.longestRealHeadline.lang };
    var lead = Object.assign({}, DATA.edition[0], {
      test: true, lead: S.outletName.text, outlets: S.counts.outlets, photo: null, story: null, prismTitle: null,
      outletHeadlines: [{ outlet: S.outletName.text, outletLang: S.outletName.lang, lang: long.lang, title: long.text, publishedAt: DATA.edition[0].latestPublishedAt, test: true }],
      quote: S.quote
    });
    // A real record shown by one of its real headlines (an Urdu, an Odia, a Devanagari one), marked as a test row.
    var rowFor = function (h) {
      var r = DATA.edition.concat(DATA.chart, [S.urduRecord]).filter(function (x) {
        return x.outletHeadlines.some(function (o) { return o.title === h.title; });
      })[0];
      return Object.assign({}, r, { lead: h.outlet, outletHeadlines: [h], test: true });
    };
    var urduRow = rowFor(S.urduRecord.outletHeadlines.filter(function (h) { return h.lang === 'ur'; })[0]);
    var stressRows = [S.oneOutletRecord, urduRow, rowFor(S.odiaHeadline), rowFor(S.devanagariHeadline)];
    var ids = stressRows.map(function (r) { return r.id; });
    return Object.assign({}, DATA, {
      edition: [lead, DATA.edition[1], DATA.edition[2]],
      chart: stressRows.concat(DATA.chart.filter(function (r) { return ids.indexOf(r.id) < 0; })),
      record: Object.assign({}, DATA.record, { test: true, lead: lead.lead, outletHeadlines: lead.outletHeadlines.concat(DATA.record.outletHeadlines), quotes: [Object.assign({ speech: 'direct', translated: false }, S.quote)].concat(DATA.record.quotes) }),
      // The largest story with the test count; who reported it is left uncounted, so its figures read `—`.
      story: Object.assign({}, DATA.storyBig, { test: true, developments: S.counts.developments, languages: null, split: null, outletsByLanguage: null }),
      search: Object.assign({}, DATA.search, { records: [lead, urduRow, S.oneOutletRecord] }),
      followingMoved: S.navCount.count
    });
  }

  function apply() {
    var html = root.document.documentElement;
    html.setAttribute('data-theme', params.theme);
    html.setAttribute('lang', params.lang);
    html.setAttribute('dir', dirOf(params.lang));
  }

  // One sample per script, for P.ready's faces.
  var samples = { latin: 'Reported by 21 outlets', deva: 'हिन्दी में रिपोर्ट', knda: 'ಕನ್ನಡದಲ್ಲಿ ವರದಿ', arab: 'اردو میں رپورٹ' };

  // faces: [{family, weight, sample}]. Waits for the loads, at most READY_MS, then a face counts as loaded only if a
  // declared face of that family has loaded and document.fonts.check passes for its sample (check alone says true
  // for a family that was never declared). Sets data-ready="1" either way; returns the missing faces.
  var READY_MS = 5000;
  async function ready(faces) {
    var doc = root.document;
    var spec = function (f) { return f.weight + ' 16px "' + f.family + '"'; };
    var deadline = new Promise(function (r) { setTimeout(r, READY_MS); });
    try {
      await Promise.race([doc.fonts.ready.then(function () {
        return Promise.allSettled(faces.map(function (f) { return doc.fonts.load(spec(f), f.sample); }));
      }), deadline]);
      var loaded = [];
      doc.fonts.forEach(function (ff) { if (ff.status === 'loaded') loaded.push(ff.family.replace(/^["']|["']$/g, '')); });
      return faces.filter(function (f) { return loaded.indexOf(f.family) < 0 || !doc.fonts.check(spec(f), f.sample); });
    } finally {
      doc.documentElement.setAttribute('data-ready', '1');
    }
  }

  root.P = {
    brand: brand, dash: '—', samples: samples, params: params, apply: apply, ready: ready, t: t, count: count,
    time: time, day: day, langName: langName, dirOf: dirOf, subject: subject, navCount: navCount, headline: headline, countLine: countLine,
    quoteLine: quoteLine, data: function () { return data(params.stress); }
  };

  function selfCheck() {
    var assert = require('assert');
    var NOW = '2026-12-04T08:51:51Z';
    // plurals: the forms the specs name
    assert.strictEqual(t('countSentence', { k: 1, l: 1 }, 'en'), 'Reported by 1 outlet in 1 language');
    assert.strictEqual(t('countSentence', { k: 2, l: 3 }, 'en'), 'Reported by 2 outlets in 3 languages');
    assert.strictEqual(t('developments', { d: 1 }, 'en'), '1 development');
    assert.strictEqual(t('figDays', { n: 1 }, 'en'), 'day running');
    assert.strictEqual(t('quiet', { d: 9 }, 'en'), 'Nothing new in 9 days.');
    assert.strictEqual(t('followingMoved', { k: 1 }, 'en'), 'Following, 1 story moved');
    assert.strictEqual(t('shareTextStoryProvisional', { name: 'X', n: 1, k: 2, l: 2 }, 'en'), 'X — 1 report, 2 outlets, 2 languages.');
    assert.strictEqual(t('outletsOfN', { k: 21, N: 41 }, 'en'), '21 of the 41 outlets Prism reads');
    assert.strictEqual(count(5695), '5,695');
    // every key in all four languages; every form for 0, 1, 2 prints cleanly; no plural has two equal forms
    Object.keys(STRINGS).forEach(function (k) {
      assert.strictEqual(STRINGS[k].length, 4, k + ' has four languages');
      var slots = (STRINGS[k].join(' ').match(/\{\w+/g) || []).map(function (x) { return x.slice(1); });
      UI_LANGS.forEach(function (lang, i) {
        assert.ok((STRINGS[k][i].match(/\{(\w+):([^|}]*)\|([^}]*)\}/g) || []).every(function (m) {
          var f = m.slice(1, -1).split(':')[1].split('|'); return f[0] !== f[1];
        }), k + ': a plural with two equal forms in ' + lang);
        [0, 1, 2].forEach(function (n) {
          var vars = {}; slots.forEach(function (s) { vars[s] = n; });
          var out = t(k, vars, lang);
          assert.ok(!/[{}]|undefined|NaN/.test(out), k + ' ' + lang + ' ' + n + ': ' + out);
        });
      });
      STRINGS[k].forEach(function (s) { assert.ok(s.indexOf('Prism') < 0, k + ' names the product literally'); });
    });
    assert.throws(function () { t('countSentence', { k: 1 }, 'en'); }, /plural slot l/);
    assert.throws(function () { t('headOutlet', {}, 'en'); }, /no value for slot outlet/);
    assert.throws(function () { t('nope', {}, 'en'); }, /No string/);
    assert.throws(function () { t('menu', {}, 'fr'); }, /No interface language/);
    assert.throws(function () { t('developments', { d: NaN }, 'en'); }, /plural slot d/);
    assert.throws(function () { langName('xx'); }, /Unknown language/);
    assert.throws(function () { t('developments', { d: -1 }, 'en'); }, /plural slot d/);
    assert.throws(function () { t('developments', { d: 1.5 }, 'en'); }, /plural slot d/);
    assert.throws(function () { time(null, NOW, 'en'); }, /Not a date/);
    assert.throws(function () { time('yesterday', NOW, 'en'); }, /Not a date/);
    ['all', 'filter', 'clear', 'photoCredit', 'testContent', 'followingState', 'followBusy', 'unfollowBusy', 'navStories', 'reports', 'peopleNamed', 'stateShown', 'readingNote']
      .forEach(function (k) { UI_LANGS.forEach(function (l) { assert.ok(t(k, { outlet: 'X' }, l)); }); });
    assert.strictEqual(t('more', { n: 4 }, 'en'), '4 more');
    UI_LANGS.forEach(function (l) { assert.ok(t('more', { n: 4 }, l).indexOf('4') >= 0); });
    assert.strictEqual(t('followBusy', {}, 'en'), 'Following…');
    assert.strictEqual(t('unfollowBusy', {}, 'en'), 'Unfollowing…');
    // every subject code in the data has a name in all four languages
    var recs = DATA.edition.concat(DATA.chart, DATA.search.records, [DATA.record, DATA.recordKn, DATA.recordReading]);
    recs.forEach(function (r) { UI_LANGS.forEach(function (l) { assert.ok(t('subject_' + r.subject.split('.')[0], {}, l)); }); });
    assert.strictEqual(subject('politics.elections'), 'Politics');
    assert.throws(function () { subject('weather.rain'); }, /No string/);
    // spec 05's count on Following
    assert.deepStrictEqual(navCount(1), { visible: '1', name: 'Following, 1 story moved' });
    assert.deepStrictEqual(navCount(9), { visible: '9', name: 'Following, 9 stories moved' });
    assert.deepStrictEqual(navCount(12), { visible: '9+', name: 'Following, 12 stories moved' });
    // times, in IST whatever the machine's zone: the day boundary is 18:30Z
    assert.strictEqual(time('2026-12-03T18:29:59Z', NOW, 'en'), 'Thu 23:59');
    assert.strictEqual(time('2026-12-03T18:30:00Z', NOW, 'en'), '00:00');
    assert.strictEqual(time('2026-12-04T03:00:00Z', NOW, 'en'), '08:30');
    assert.strictEqual(time('2026-11-28T06:00:00Z', NOW, 'en'), 'Sat 11:30');
    assert.strictEqual(time('2026-11-27T06:00:00Z', NOW, 'en'), '27 Nov');
    assert.strictEqual(day(NOW, 'en'), 'Fri 4 Dec');
    assert.ok(/^\d{2}:\d{2}$/.test(time('2026-12-04T03:00:00Z', NOW, 'ur')), 'Latin digits in Urdu');
    // headline states, on real items
    var states = {};
    DATA.edition.concat(DATA.chart).forEach(function (it) {
      var h = headline(it, 'en');
      assert.ok(it.outletHeadlines.some(function (o) { return o.title === h.text; }), 'an outlet headline, never Prism\'s');
      states[h.state] = h;
    });
    ['outlet', 'outletOther', 'asPrinted'].forEach(function (s) { assert.ok(states[s], 'a real item in state ' + s); });
    assert.strictEqual(states.outlet.line, states.outlet.outlet + "'s headline");
    var hiOnly = DATA.chart.filter(function (r) { return r.languages.join() === 'hi'; })[0];
    assert.strictEqual(headline(hiOnly, 'en').line, hiOnly.lead + "'s headline in Hindi");
    assert.strictEqual(headline(hiOnly, 'hi').state, 'outlet');
    assert.throws(function () { headline({ id: 'x', lead: 'A', outletHeadlines: [] }, 'en'); }, /No outlet headline/);
    assert.throws(function () { headline({ id: 'x', lead: 'A', outletHeadlines: [{ outlet: 'B', lang: 'hi', title: 'b' }] }, 'en'); }, /has no headline/);
    assert.strictEqual(headline({ id: 'x', lead: 'A', outletHeadlines: [{ outlet: 'B', lang: 'en', title: 'b' }] }, 'en').state, 'outletOther');
    assert.strictEqual(headline(DATA.stress.urduRecord, 'ur').dir, 'rtl');
    // quote line: five parts when the language differs
    assert.strictEqual(quoteLine(DATA.stress.quote, 'en').length, 5);
    assert.strictEqual(quoteLine(Object.assign({}, DATA.stress.quote, { lang: 'en' }), 'en').length, 4);
    // params fall back to defaults
    assert.deepStrictEqual(readParams('?theme=neon&lang=fr&stress=1&state=error'), { theme: 'light', lang: 'en', photo: false, stress: true, reading: false, state: 'error' });
    // DATA is frozen; stress builds a new object
    assert.ok(Object.isFrozen(DATA.edition[0].outletHeadlines[0]));
    var before = JSON.stringify(DATA);
    var s = data(true);
    assert.strictEqual(JSON.stringify(DATA), before);
    assert.notStrictEqual(s, DATA);
    assert.strictEqual(s.edition.length, 3);
    assert.strictEqual(s.edition[0].photo, null);
    assert.strictEqual(s.edition[0].outletHeadlines[0].title.length >= 129, true);
    assert.strictEqual(s.story.developments, 5695);
    assert.ok(s.story.split === null && s.story.outletsByLanguage === null && s.story.languages === null, 'stress story: who reported it not counted');
    assert.ok(s.chart.some(function (r) { return headline(r, 'en').lang === 'or' && r.test; }), 'an Odia row');
    assert.ok(s.chart.some(function (r) { return headline(r, 'en').lang === 'hi' && headline(r, 'en').text === DATA.stress.devanagariHeadline.title; }), 'the Devanagari row');
    assert.ok(s.chart.some(function (r) { return headline(r, 'en').lang === 'ur'; }), 'an Urdu row');
    assert.deepStrictEqual(s.search.records.map(function (r) { return headline(r, 'en').lang; }), ['en', 'ur', 'hi']);
    assert.strictEqual(s.search.records[0].outlets, 128);
    assert.strictEqual(readParams('?reading=1').reading, true);
    assert.strictEqual(data(false), DATA);
    // no tracking parameters in links
    assert.ok(DATA.record.reports.every(function (r) { return !/[?&]utm_/.test(r.url); }));
    console.log('ok');
  }

  if (typeof module !== 'undefined') {
    module.exports = root.P;
    if (require.main === module) selfCheck();
  }
})(typeof window !== 'undefined' ? window : globalThis);
