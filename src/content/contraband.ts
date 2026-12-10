import type { ContrabandCardDef } from '@/domain/types';

// Student deck: 36 cards — 50% B1 (18 cards) / 50% B2 (18 cards)
// Covers: Idioms, Common phrases, Slang & informal, Collocations, Phrasal verbs,
// Fixed conversational expressions, Proverbs & sayings, and Common responses & reactions.
export const STUDENT_CONTRABAND: readonly ContrabandCardDef[] = [
  // --- B1 (18 cards) ---
  // Common phrases
  {
    id: 'stu-it-depends',
    role: 'student',
    phrase: 'It depends on...',
    definition: 'Used when your answer changes depending on the situation.',
    example: 'It depends on how cheap the flight actually is.',
  },
  {
    id: 'stu-no-worries',
    role: 'student',
    phrase: 'No worries',
    definition: 'A friendly, relaxed way to say everything is completely fine.',
    example: 'No worries, we can grab coffee somewhere else instead.',
  },
  {
    id: 'stu-to-be-honest',
    role: 'student',
    phrase: 'To be honest...',
    definition: 'Used before sharing your real, direct opinion openly.',
    example: 'To be honest, I only came out tonight for the fries.',
  },
  // Common responses & reactions
  {
    id: 'stu-no-way',
    role: 'student',
    phrase: 'No way!',
    definition: 'An informal reaction showing strong surprise or disbelief.',
    example: 'No way! You actually paid forty euros for that tiny soup?',
  },
  {
    id: 'stu-makes-sense',
    role: 'student',
    phrase: 'That makes sense',
    definition: 'A natural response meaning you understand and agree with an explanation.',
    example: 'That makes sense — I would skip a 7 a.m. run too.',
  },
  {
    id: 'stu-thats-a-relief',
    role: 'student',
    phrase: "That's a relief",
    definition: 'A reaction when bad news turns out better than expected.',
    example: "That's a relief, I thought we missed the last train.",
  },
  // Slang & informal expressions
  {
    id: 'stu-chill-out',
    role: 'student',
    phrase: 'chill out',
    definition: 'Relax completely and stop stressing about anything.',
    example: 'On Sundays, I just want to chill out on the sofa.',
  },
  {
    id: 'stu-rip-off',
    role: 'student',
    phrase: 'a rip-off',
    definition: 'Informal word for something ridiculously overpriced for its quality.',
    example: 'Ten euros for a bottle of tap water is a total rip-off.',
  },
  {
    id: 'stu-my-bad',
    role: 'student',
    phrase: 'My bad',
    definition: 'A quick, casual way to admit a small mistake.',
    example: 'My bad, I completely forgot to buy wrapping paper.',
  },
  // Phrasal verbs
  {
    id: 'stu-end-up',
    role: 'student',
    phrase: 'end up doing...',
    definition: 'Finally do something you did not originally plan to do.',
    example: 'We planned to cook, but we ended up ordering pizza.',
  },
  {
    id: 'stu-figure-out',
    role: 'student',
    phrase: 'figure out',
    definition: 'Finally understand or solve something after thinking about it.',
    example: 'I still cannot figure out what my neighbor does at midnight.',
  },
  {
    id: 'stu-run-out-of',
    role: 'student',
    phrase: 'run out of',
    definition: 'Have none left of something you need.',
    example: 'The shop ran out of every normal gift by noon.',
  },
  // Collocations
  {
    id: 'stu-make-up-mind',
    role: 'student',
    phrase: 'make up my mind',
    definition: 'Finally choose after thinking about two or more options.',
    example: 'I still cannot make up my mind about where to travel.',
  },
  {
    id: 'stu-lose-track-of-time',
    role: 'student',
    phrase: 'lose track of time',
    definition: 'Forget what time it is because you are absorbed in something.',
    example: 'I always lose track of time when scrolling on my phone.',
  },
  // Idioms
  {
    id: 'stu-piece-of-cake',
    role: 'student',
    phrase: 'a piece of cake',
    definition: 'Something that is extremely easy to do.',
    example: 'Surviving one weekend without Instagram would be a piece of cake.',
  },
  {
    id: 'stu-at-the-last-minute',
    role: 'student',
    phrase: 'at the last minute',
    definition: 'Done very late, right before the deadline or final moment.',
    example: 'I always end up doing my Christmas shopping at the last minute.',
  },
  // Fixed conversational phrases & Proverbs
  {
    id: 'stu-the-thing-is',
    role: 'student',
    phrase: 'The thing is...',
    definition: 'Used to focus attention on the main reason or problem.',
    example: 'The thing is, I already promised my friends I would go.',
  },
  {
    id: 'stu-better-late-than-never',
    role: 'student',
    phrase: 'Better late than never',
    definition: 'Doing something late is still better than not doing it.',
    example: 'Buying gifts on December 23rd is risky, but better late than never.',
  },

  // --- B2 (18 cards) ---
  // Idioms
  {
    id: 'stu-out-of-comfort-zone',
    role: 'student',
    phrase: 'out of my comfort zone',
    definition: 'Doing something unfamiliar that feels slightly challenging.',
    example: 'Once a year, I like getting out of my comfort zone on holiday.',
  },
  {
    id: 'stu-break-the-ice',
    role: 'student',
    phrase: 'break the ice',
    definition: 'Say or do something to make an awkward moment feel relaxed.',
    example: 'Complaining about the long queue is a great way to break the ice.',
  },
  {
    id: 'stu-cost-arm-and-leg',
    role: 'student',
    phrase: 'cost an arm and a leg',
    definition: 'Be extremely expensive and cost much more than it should.',
    example: 'Renting a decent flat in the city center costs an arm and a leg.',
  },
  // Common phrases
  {
    id: 'stu-long-story-short',
    role: 'student',
    phrase: 'Long story short...',
    definition: 'Skip the extra details and jump straight to the main point.',
    example: 'Long story short, we spent forty euros and still left hungry.',
  },
  {
    id: 'stu-fair-enough',
    role: 'student',
    phrase: 'Fair enough',
    definition: 'A casual way to say you understand and accept someone else’s point.',
    example: 'Fair enough, nobody wants 8 a.m. stretching without coffee.',
  },
  // Slang & informal expressions
  {
    id: 'stu-no-brainer',
    role: 'student',
    phrase: 'a no-brainer',
    definition: 'A decision so easy and obvious that it needs zero thought.',
    example: 'Free dinner for turning off my phone? That is a no-brainer.',
  },
  {
    id: 'stu-zone-out',
    role: 'student',
    phrase: 'zone out',
    definition: 'Informally stop paying attention and let your mind wander.',
    example: 'I completely zoned out halfway through the Monday morning meeting.',
  },
  // Collocations
  {
    id: 'stu-keep-open-mind',
    role: 'student',
    phrase: 'keep an open mind',
    definition: 'Stay willing to consider new or unusual ideas before judging.',
    example: 'Try to keep an open mind about camping in the rain.',
  },
  {
    id: 'stu-take-for-granted',
    role: 'student',
    phrase: 'take something for granted',
    definition: 'Expect something to always be there without appreciating it.',
    example: 'You take quiet neighbors for granted until someone buys a trumpet.',
  },
  {
    id: 'stu-take-wild-guess',
    role: 'student',
    phrase: 'take a wild guess',
    definition: 'Make a playful guess even when you have no real proof.',
    example: 'Take a wild guess how much they charged for one carrot.',
  },
  // Phrasal verbs
  {
    id: 'stu-put-up-with',
    role: 'student',
    phrase: 'put up with',
    definition: 'Tolerate an annoying person or situation without complaining.',
    example: 'I cannot put up with midnight furniture moving any longer.',
  },
  {
    id: 'stu-talk-into',
    role: 'student',
    phrase: 'talk someone into',
    definition: 'Persuade someone to do something they were unsure about.',
    example: 'My friend talked me into booking the weirdest cabin online.',
  },
  {
    id: 'stu-turn-down',
    role: 'student',
    phrase: 'turn down',
    definition: 'Politely refuse an offer, invitation, or suggestion.',
    example: 'It is hard to turn down half-price rent in the city center.',
  },
  // Fixed expressions & conversational phrases
  {
    id: 'stu-come-to-think-of-it',
    role: 'student',
    phrase: 'Come to think of it...',
    definition: 'Used when you suddenly remember or realize something mid-chat.',
    example: 'Come to think of it, my uncle asks the same question every year.',
  },
  {
    id: 'stu-to-make-matters-worse',
    role: 'student',
    phrase: 'To make matters worse...',
    definition: 'Introduces an extra problem that made a bad situation harder.',
    example: 'To make matters worse, the kitchen was literally inside a closet.',
  },
  // Proverbs & sayings
  {
    id: 'stu-easier-said-than-done',
    role: 'student',
    phrase: 'Easier said than done',
    definition: 'Sounds simple to talk about, but is much harder to actually do.',
    example: 'Staying calm at a five-hour family dinner is easier said than done.',
  },
  // Common responses & reactions
  {
    id: 'stu-tell-me-about-it',
    role: 'student',
    phrase: 'Tell me about it',
    definition: 'Strong agreement meaning you know that frustrating experience very well.',
    example: 'Tell me about it — my weekend plans never survive past Saturday noon.',
  },
  {
    id: 'stu-dont-get-me-started',
    role: 'student',
    phrase: "Don't get me started",
    definition: 'Funny warning that a topic annoys you so much you could rant forever.',
    example: "Don't get me started on people who stop in the middle of the pavement.",
  },
];

// Teacher deck: 36 cards — 100% B2 natural spoken English
// Covers: Idioms, Common phrases, Slang & informal, Collocations, Phrasal verbs,
// Fixed conversational expressions, Proverbs & sayings, and Common responses & reactions.
export const TEACHER_CONTRABAND: readonly ContrabandCardDef[] = [
  // Idioms (6)
  {
    id: 'tea-hit-nail-on-head',
    role: 'teacher',
    phrase: 'hit the nail on the head',
    definition: 'Describe the exact cause or truth of a situation accurately.',
    example: 'You hit the nail on the head about why trendy menus feel ridiculous.',
  },
  {
    id: 'tea-on-the-fence',
    role: 'teacher',
    phrase: 'to be on the fence',
    definition: 'Unable to decide between two options or opinions.',
    example: 'I am still on the fence about whether that cheap flat is worth it.',
  },
  {
    id: 'tea-slippery-slope',
    role: 'teacher',
    phrase: 'a slippery slope',
    definition: 'A small action that easily leads to worse problems later.',
    example: 'Banning morning coffee is a slippery slope toward banning lunch breaks.',
  },
  {
    id: 'tea-blessing-in-disguise',
    role: 'teacher',
    phrase: 'a blessing in disguise',
    definition: 'Something that seems unlucky at first but turns out helpful later.',
    example: 'Losing Wi-Fi for the weekend might actually be a blessing in disguise.',
  },
  {
    id: 'tea-bite-the-bullet',
    role: 'teacher',
    phrase: 'bite the bullet',
    definition: 'Force yourself to face an uncomfortable task and get it over with.',
    example: 'Eventually you have to bite the bullet and knock on their door.',
  },
  {
    id: 'tea-on-the-same-wavelength',
    role: 'teacher',
    phrase: 'on the same wavelength',
    definition: 'Think in a very similar way and understand each other effortlessly.',
    example: 'Clearly we are not on the same wavelength about holiday comfort.',
  },

  // Common phrases (4)
  {
    id: 'tea-each-to-their-own',
    role: 'teacher',
    phrase: 'Each to their own',
    definition: 'People are free to enjoy different things, even when you disagree.',
    example: 'Each to their own — I still prefer air conditioning over damp tents.',
  },
  {
    id: 'tea-by-and-large',
    role: 'teacher',
    phrase: 'by and large',
    definition: 'On the whole, considering most cases with minor exceptions.',
    example: 'By and large, my neighbors are peaceful until eleven at night.',
  },
  {
    id: 'tea-off-the-record',
    role: 'teacher',
    phrase: 'off the record',
    definition: 'Shared privately with the understanding it will not be repeated officially.',
    example: 'Strictly off the record, I hate mandatory office yoga too.',
  },
  {
    id: 'tea-in-a-nutshell',
    role: 'teacher',
    phrase: 'in a nutshell',
    definition: 'Summarized briefly in just a few essential words.',
    example: 'In a nutshell, you paid for luxury décor and left hungry.',
  },

  // Slang & informal expressions (5)
  {
    id: 'tea-pain-in-the-neck',
    role: 'teacher',
    phrase: 'a pain in the neck',
    definition: 'Informal way to describe something or someone very annoying.',
    example: 'Parking near the mall before Christmas is a real pain in the neck.',
  },
  {
    id: 'tea-crash-at-place',
    role: 'teacher',
    phrase: "crash at someone's place",
    definition: 'Informally sleep over at a friend’s home without fancy plans.',
    example: 'If the flat falls through, you can always crash at my place.',
  },
  {
    id: 'tea-wing-it',
    role: 'teacher',
    phrase: 'wing it',
    definition: 'Improvise and figure things out as you go without preparation.',
    example: 'Never wing it when buying gifts for people you barely know.',
  },
  {
    id: 'tea-call-it-a-day',
    role: 'teacher',
    phrase: 'call it a day',
    definition: 'Casually decide to stop working or trying for the rest of the day.',
    example: 'Grab one decent sandwich and call it a day.',
  },
  {
    id: 'tea-get-carried-away',
    role: 'teacher',
    phrase: 'get carried away',
    definition: 'Become too excited and go much further than you planned.',
    example: 'Sorry, I got a bit carried away defending overpriced carrot foam.',
  },

  // Collocations (5)
  {
    id: 'tea-draw-the-line',
    role: 'teacher',
    phrase: 'draw the line at',
    definition: 'Set a firm personal limit on what you refuse to accept.',
    example: 'I love a bargain, but I draw the line at a closet kitchen.',
  },
  {
    id: 'tea-make-ends-meet',
    role: 'teacher',
    phrase: 'make ends meet',
    definition: 'Earn just enough money to cover your regular bills and expenses.',
    example: 'With rents like these, half the city struggles to make ends meet.',
  },
  {
    id: 'tea-give-benefit-of-doubt',
    role: 'teacher',
    phrase: 'give the benefit of the doubt',
    definition: 'Choose to trust someone even when the evidence looks suspicious.',
    example: 'Let us give your upstairs neighbor the benefit of the doubt first.',
  },
  {
    id: 'tea-cut-corners',
    role: 'teacher',
    phrase: 'cut corners',
    definition: 'Do something cheaply or carelessly to save time or money.',
    example: 'You can tell the landlord cut corners when installing that door.',
  },
  {
    id: 'tea-pinch-of-salt',
    role: 'teacher',
    phrase: 'with a pinch of salt',
    definition: 'Listen to a claim cautiously without believing every detail.',
    example: 'I always take five-star online restaurant reviews with a pinch of salt.',
  },

  // Phrasal verbs (5)
  {
    id: 'tea-get-away-with',
    role: 'teacher',
    phrase: 'get away with',
    definition: 'Do something cheeky or wrong without facing any consequences.',
    example: 'How do trendy restaurants get away with charging forty euros for soup?',
  },
  {
    id: 'tea-brush-off',
    role: 'teacher',
    phrase: 'brush something off',
    definition: 'Ignore a problem or criticism casually as if it does not matter.',
    example: 'You cannot just brush off a leaking ceiling as vintage charm.',
  },
  {
    id: 'tea-come-across-as',
    role: 'teacher',
    phrase: 'come across as',
    definition: 'Give other people a particular impression through how you act.',
    example: 'Asking about salary at dinner always comes across as slightly awkward.',
  },
  {
    id: 'tea-sleep-on-it',
    role: 'teacher',
    phrase: 'sleep on it',
    definition: 'Wait until the next day before making an important decision.',
    example: 'Do not spend twenty thousand euros tonight — sleep on it first.',
  },
  {
    id: 'tea-get-out-of-hand',
    role: 'teacher',
    phrase: 'get out of hand',
    definition: 'Become chaotic, extreme, or too difficult to control.',
    example: 'Your company wellness rules have definitely gotten out of hand.',
  },

  // Fixed expressions & conversational phrases (4)
  {
    id: 'tea-for-what-its-worth',
    role: 'teacher',
    phrase: "For what it's worth...",
    definition: 'Modestly offer an opinion or tip without forcing the other person.',
    example: "For what it's worth, I think skipping queues is the ultimate superpower.",
  },
  {
    id: 'tea-as-far-as-im-concerned',
    role: 'teacher',
    phrase: "As far as I'm concerned...",
    definition: 'Clearly signal your own personal opinion or stance on an issue.',
    example: "As far as I'm concerned, a real weekend requires zero alarms.",
  },
  {
    id: 'tea-play-devils-advocate',
    role: 'teacher',
    phrase: "play devil's advocate",
    definition: 'Argue the opposite side on purpose just to test an idea.',
    example: "Let me play devil's advocate — maybe your neighbor is learning jazz.",
  },
  {
    id: 'tea-rule-of-thumb',
    role: 'teacher',
    phrase: 'a rule of thumb',
    definition: 'A practical guideline based on experience rather than strict rules.',
    example: 'As a rule of thumb, never trust a flat priced half below market.',
  },

  // Proverbs & sayings (3)
  {
    id: 'tea-get-what-you-pay-for',
    role: 'teacher',
    phrase: 'You get what you pay for',
    definition: 'Cheap things usually come with lower quality or hidden problems.',
    example: 'A ten-euro mountain cabin? Well, you get what you pay for.',
  },
  {
    id: 'tea-grass-is-greener',
    role: 'teacher',
    phrase: 'The grass is always greener',
    definition: 'Other options always look nicer from a distance than they really are.',
    example: 'A phone-free life sounds magical, but the grass is always greener.',
  },
  {
    id: 'tea-actions-speak-louder',
    role: 'teacher',
    phrase: 'Actions speak louder than words',
    definition: 'What people actually do matters much more than what they promise.',
    example: 'You promised a 7 a.m. run, and actions speak louder than words.',
  },

  // Common responses & reactions (4)
  {
    id: 'tea-speak-for-yourself',
    role: 'teacher',
    phrase: 'Speak for yourself',
    definition: 'Playful reply meaning that opinion applies to them, not to you.',
    example: 'Speak for yourself — I love a lazy Sunday with zero plans.',
  },
  {
    id: 'tea-wouldnt-bet-on-it',
    role: 'teacher',
    phrase: "I wouldn't bet on it",
    definition: 'Polite, skeptical reply meaning you doubt something will really happen.',
    example: "Survive forty-eight hours without checking maps? I wouldn't bet on it.",
  },
  {
    id: 'tea-i-hear-you',
    role: 'teacher',
    phrase: 'I hear you',
    definition: 'Warm conversational reply showing you understand how someone feels.',
    example: 'I hear you — five hours of family questions can drain anyone.',
  },
  {
    id: 'tea-you-cant-be-serious',
    role: 'teacher',
    phrase: "You can't be serious",
    definition: 'Playful expression of disbelief when someone says something outrageous.',
    example: "You can't be serious about spending twenty thousand euros on sneakers.",
  },
];
