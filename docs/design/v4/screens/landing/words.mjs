// Every word on the landing page that is Prism's own, once, for all compositions. Figures come in from facts.mjs; none is typed here.
// The rules are PRODUCT.md's: outlet, report, story, development; counts with their noun; nothing planned; nothing said to be checked.
export const words = (f, { count, day, LANGS }) => {
  const names = f.languages.map((l) => LANGS[l][1]).sort(), on = (k) => `${day.week(k)} ${day.long(k)}`, L = f.long;
  return {
    title: 'readPrism.news: follow the story, not the headlines',
    about: `Prism reads ${f.outlets} Indian news outlets in ${names.length} languages and shows each story once, with every outlet that reported it. Free to read, without an account.`,
    /* The button names the day while the latest whole day is not today; on the day itself it says "Read today's news". */
    go: (today) => (today ? 'Read today’s news' : `Read the news of ${day.long(f.day.date)}`), bar: 'Read the news', free: 'Free to read, without an account',
    today: {
      name: 'Today', h: 'Follow the story, not the headlines.', p: `Prism reads ${f.outlets} Indian news outlets in ${names.length} languages and shows each story once, with every outlet that reported it.`,
      when: on(f.day.date), rest: `${count(f.day.stories, 'story', 'stories')} from two outlets or more. Reported by the most outlets first.`, all: `See all ${count(f.day.stories, 'story', 'stories')}`, pick: 'Headlines in',
    },
    one: { name: 'One story, every outlet', h: 'Every outlet that reported it', p: 'Open a story and each report is there, under its outlet’s name, with a link to read it.', exact: 'Exact words', only: 'Only words found exactly in the report are shown.', list: `See the ${f.one.reports.length} reports` },
    long: {
      name: 'A story that runs for days', h: `Day one is still there on day ${L.days.length}`, p: 'Prism keeps a story together for as long as it runs, so you can see how it got here.',
      count: `${count(L.reports.length, 'report')} over ${count(L.days.length, 'day')}`, by: `Prism’s headline, from ${L.reports.length} reports`, first: 'Its first headline', latest: 'Its latest', whole: 'The whole story', only: 'One day only',
      lead: 'Reported by the most outlets', none: 'No reports that day', gone: 'The other {n} reports are left out.',
    },
    many: { name: 'In your language', h: 'Read a story in your language', p: `Prism reads outlets in ${names.length} languages. Each report keeps the headline its outlet wrote.`, more: (n) => `${n} more in this language`, counted: `${f.outlets} outlets in ${names.length} languages, counted on ${day.long(f.live.read)}.` },
    trust: {
      name: 'Why you can believe it', h: 'Exact words or nothing', p: 'Each rule is beside the thing it governs.',
      rows: { quotes: ['Quotes', 'A quote is shown only if its words are found in the report.'], heads: ['Headlines', 'A report keeps its outlet’s headline. A headline written by software says it is Prism’s.'], counts: ['Counts', 'A count is the number of outlets that reported a story. No outlet is rated.'], fixes: ['Corrections', 'A correction stays on the story with its date and its reason.'], who: ['Who is responsible', 'Prism is published in India by Prism Media Intelligence LLP.'] },
      fixes: f.live.corrections ? `${count(f.live.corrections, 'correction')} listed on ${day.long(f.live.read)}` : `None listed on ${day.long(f.live.read)}`,
    },
    ask: { name: 'Ask about a story', h: 'Ask about a story', p: 'The answer comes from the story’s reports and names each one it used. If they do not say, it tells you so.' },
    questions: {
      name: 'Questions', h: 'Questions',
      list: [
        ['What does it cost?', 'Reading is free and needs no account. Reports, quotes, counts and corrections are free for everyone.'],
        ['Who writes it?', 'The outlets write the reports. Software writes Prism’s own headlines and summaries, and each one says so.'],
        ['Where do the reports come from?', `From ${f.outlets} Indian news outlets. The Outlets page lists them all.`],
        ['Does it replace the outlets?', 'No. Prism shows who reported a story, their headlines and exact quotes. The report itself opens on its outlet’s site.'],
        ['Which languages?', `Prism reads outlets in ${names.slice(0, -1).join(', ')} and ${names.at(-1)}. Prism’s own pages are in English.`],
        ['Is there an app?', 'No. Prism is a website and works in your phone’s browser.'],
      ],
    },
    start: { name: 'Start here', h: 'Start here', p: 'Or begin with a subject, a state, a date or a language.', subject: 'A subject', state: 'A state', date: 'A date', language: 'A language', per: `Stories from two outlets or more in ${f.live.window_days} days` },
    foot: { firm: 'Prism Media Intelligence LLP', by: 'Built with Matrix Social Labs' },
  };
};
