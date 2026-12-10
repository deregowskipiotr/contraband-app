import type { SceneDef } from '@/domain/types';

export const SCENES: readonly SceneDef[] = [
  {
    id: 'unusual-holiday-plan',
    title: 'The Unusual Holiday Plan',
    setting:
      'Summer is coming and you are talking about your next holiday. Instead of a normal beach resort, the chat turns to a cheap, slightly ridiculous trip like rainy camping or a tiny village with no Wi-Fi.',
    roles: {
      student:
        'You are genuinely happy and excited about this unusual holiday idea — explain why it sounds great and talk freely about what makes a good trip for you.',
      teacher:
        'You are totally unimpressed and love comfort — react with playful skepticism and ask why anyone would spend their free days like that.',
    },
    openingLine:
      "Wait — you're seriously thinking about skipping a normal holiday for something like that? Tell me what you have in mind.",
    grammarFocus: 'Future plans, opinions, agreeing and disagreeing',
  },
  {
    id: 'last-minute-christmas',
    title: 'Last-Minute Christmas Shopping',
    setting:
      'It is December 22nd in a crowded shopping mall. Every normal gift is sold out, and only strange leftover items remain on the shelves.',
    roles: {
      student:
        "You forgot to buy a gift for your partner's parents and have 30 minutes before the shops close. Ask for advice and explain why usual ideas will not work.",
      teacher:
        'You are a brutally honest friend who suggests slightly ridiculous leftover gifts and asks awkward questions about the family.',
    },
    openingLine:
      'Just so you know, they sold out of candles, socks, and wine an hour ago — who are you shopping for?',
    grammarFocus: 'Giving advice, making excuses, shopping',
  },
  {
    id: 'long-bar-queue',
    title: 'The Long Bar Queue',
    setting:
      'Friday night at a busy pub. The queue for drinks has not moved in ten minutes, and you start chatting about annoying everyday habits that should be illegal.',
    roles: {
      student:
        'You are in a chatty Friday mood — share your biggest everyday pet peeves and argue which tiny bad habit deserves a fine.',
      teacher:
        'You playfully defend a few of those annoying habits and push the conversation into funny real-life examples.',
    },
    openingLine:
      "At this speed, we'll get our drinks on Sunday. Rough week, or are you celebrating something?",
    grammarFocus: 'Small talk, opinions, everyday complaints',
  },
  {
    id: 'monday-morning-policy',
    title: 'The 9 A.M. Monday Policy',
    setting:
      'Monday morning at work with lukewarm coffee. Management just announced a brand-new wellness rule: mandatory 8 a.m. stretching and no coffee before noon.',
    roles: {
      student:
        'You are horrified and trying to stay polite while arguing why this rule will completely ruin the week.',
      teacher:
        'You are suspiciously happy about the new wellness policy and keep suggesting even more exhausting healthy habits.',
    },
    openingLine:
      "Good morning! Isn't it amazing how much natural energy we have without coffee today?",
    grammarFocus: 'Work routines, polite disagreement, modals',
  },
  {
    id: 'overpriced-trendy-restaurant',
    title: 'The Overpriced Trendy Restaurant',
    setting:
      'You just walked out of a trendy new restaurant where a tiny portion of soup was served on a wooden board for forty-five euros.',
    roles: {
      student:
        'You feel completely robbed and want to vent about the menu, the tiny portions, and what you call a proper meal.',
      teacher:
        'You pretend to be a serious foodie defending the artistic experience and ask what they would actually eat instead.',
    },
    openingLine:
      'Come on, you have to admit the foam on top of that single carrot looked impressive — right?',
    grammarFocus: 'Describing food, past experiences, preferences',
  },
  {
    id: 'noisy-upstairs-neighbor',
    title: 'The Upstairs Neighbor',
    setting:
      'Every evening at 11 p.m., the upstairs neighbor makes bizarre noises — moving heavy furniture, dropping marbles, and playing one loud trumpet note.',
    roles: {
      student:
        'You have had enough and are sharing your funniest theories about what is happening upstairs and what to do about it.',
      teacher:
        'You keep inventing ridiculously innocent explanations for the noise and ask how they normally deal with awkward neighbors.',
    },
    openingLine:
      'Wait — did you say you heard a trumpet AND moving furniture at midnight? What on earth do you think they are doing up there?',
    grammarFocus: 'Speculating (might, must, could), storytelling',
  },
  {
    id: 'phone-free-weekend',
    title: 'The No-Phone Challenge',
    setting:
      'A friend challenges you to give up your smartphone for a whole weekend — no maps, no chat apps, no scrolling — in exchange for a free dinner.',
    roles: {
      student:
        'Talk freely about whether you could survive it, what you would miss most, and how much time you honestly spend on your phone.',
      teacher:
        'You claim life without a smartphone is pure freedom and playfully tease them about their screen habits.',
    },
    openingLine:
      'Be honest — if I took your phone right now until Sunday evening, how many hours would you actually survive?',
    grammarFocus: 'Habits, conditionals (if / would), technology',
  },
  {
    id: 'surviving-family-dinner',
    title: 'Surviving Family Dinner',
    setting:
      'A big holiday family dinner is tomorrow — five hours around one table with loud relatives, too much food, and the same awkward questions every year.',
    roles: {
      student:
        'Share your survival tips, the funniest or most awkward questions relatives ask, and how you smoothly change the subject.',
      teacher:
        'You play a nervous friend who has never survived a huge family dinner and keeps asking for practical escape plans.',
    },
    openingLine:
      "So what do you actually say when an uncle asks why you don't earn twice as much yet?",
    grammarFocus: 'Giving tips, anecdotes, family traditions',
  },
  {
    id: 'twenty-thousand-rule',
    title: 'The 30-Day Money Rule',
    setting:
      'You unexpectedly won twenty thousand euros, with one silly rule: you cannot save it, and you must spend every cent within 30 days on fun things.',
    roles: {
      student:
        'Pitch your dream spending plan (smart or slightly ridiculous) and explain why those choices would make you happy.',
      teacher:
        'You act as a nosy friend judging every purchase and suggesting tempting, terrible ways to blow the budget faster.',
    },
    openingLine:
      "Twenty thousand euros, thirty days to spend it all, and no putting it in the bank — what's the very first thing you buy?",
    grammarFocus: 'Second conditional, money, justifying choices',
  },
  {
    id: 'friday-plans-sunday-reality',
    title: 'Friday Plans vs. Sunday Reality',
    setting:
      'On Friday you swore you would wake up early, go to the gym, clean the apartment, and cook healthy meals. It is Sunday at 6 p.m. and none of that happened.',
    roles: {
      student:
        'Confess how your big weekend plans usually turn into sofa time and snacks, and argue why doing nothing is actually healthy.',
      teacher:
        'You are playfully judgmental and brag about fake super-productive weekend habits while asking what went wrong.',
    },
    openingLine:
      'So, how did the 7 a.m. run and the big apartment cleanup go this weekend?',
    grammarFocus: 'Past simple vs. plans, routines, excuses',
  },
  {
    id: 'suspiciously-cheap-flat',
    title: 'The Suspiciously Cheap Flat',
    setting:
      'You are viewing a city-center apartment that costs half the normal rent. The catch: the bathroom door does not close, and the kitchen sits inside a closet.',
    roles: {
      student:
        'You really want a cheap place in the center and are trying to decide whether these absurd flaws are worth the low rent.',
      teacher:
        'You are the overly cheerful landlord who calls every problem a charming vintage feature and pushes for a quick signature.',
    },
    openingLine:
      "Ignore the tiny leak by the window — for this price in the city center, you won't find a better deal. What do you think?",
    grammarFocus: 'Describing homes, asking questions, negotiating',
  },
  {
    id: 'mildly-useful-superpower',
    title: 'The Everyday Superpower',
    setting:
      'Over coffee, you invent a silly game: you can pick one small, ordinary superpower for daily life, like always hitting green lights or never forgetting names.',
    roles: {
      student:
        'Choose or invent your favorite everyday superpower and explain how it would secretly improve your normal week.',
      teacher:
        'You argue for a rival silly superpower and try to find hilarious downsides to their choice.',
    },
    openingLine:
      'Forget flying or invisibility — if you could have one small superpower just for normal weekday life, what would you pick?',
    grammarFocus: 'Hypotheticals, explaining reasons, everyday life',
  },
];
