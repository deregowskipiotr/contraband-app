import type { SceneDef } from '@/domain/types';

export const SCENES: readonly SceneDef[] = [
  {
    id: 'lost-property-office',
    title: 'The Lost Property Office',
    setting:
      'A quiet railway station desk at dusk. An unusual umbrella was handed in twenty minutes ago.',
    roles: {
      student:
        'You lost a slightly haunted umbrella and need to prove it belongs to you.',
      teacher:
        'You are the methodical clerk who refuses to release anything without exact details.',
    },
    openingLine:
      'Good evening. Before I check the back shelf, what makes this umbrella unmistakably yours?',
    grammarFocus: 'Describing objects, past tenses',
  },
  {
    id: 'emergency-town-meeting',
    title: 'Emergency Town Meeting',
    setting:
      'A crowded parish hall with lukewarm tea and a single item on the agenda: banning Tuesdays.',
    roles: {
      student:
        'You proposed the motion and must convince the council to abolish Tuesday forever.',
      teacher:
        'You are a skeptical resident demanding practical answers about calendars and deliveries.',
    },
    openingLine:
      'Order, please. You have the floor to explain why Tuesday has finally crossed the line.',
    grammarFocus: 'Opinions, persuading',
  },
  {
    id: 'apology-hotline',
    title: 'The Apology Hotline',
    setting:
      'A late-night customer care line for diplomatic incidents caused by unruly animals.',
    roles: {
      student:
        'You are calling to apologize formally on behalf of a very large, unrepentant goose.',
      teacher:
        'You are the hotline agent logging the damage and deciding whether the apology sounds sincere.',
    },
    openingLine:
      'Thank you for calling the Apology Hotline. Please walk me through what the goose did first.',
    grammarFocus: 'Narrating events, explaining',
  },
  {
    id: 'delayed-train-strangers',
    title: 'Delayed Train, Two Strangers',
    setting:
      'A regional train stopped in the middle of a misty field with no signal and one lukewarm thermos.',
    roles: {
      student:
        'You start with polite small talk, then gradually admit why you left town in such a hurry.',
      teacher:
        'You are the seatmate who listens sympathetically while hiding a minor secret of your own.',
    },
    openingLine:
      'They said ten minutes forty minutes ago. Are you heading somewhere urgent, or escaping somewhere?',
    grammarFocus: 'Casual conversation, follow-up questions',
  },
  {
    id: 'professional-best-friend',
    title: 'Job Interview: Professional Best Friend',
    setting:
      'A sunlit café table where a wealthy eccentric is hiring a full-time, salaried best friend.',
    roles: {
      student:
        'You are the top candidate pitching your loyalty, taste in snacks, and crisis management.',
      teacher:
        'You run the interview with oddly specific hypotheticals, then invite the candidate to interview you.',
    },
    openingLine:
      'Your references look promising, though I have to ask: how do you handle a midnight phone call?',
    grammarFocus: 'Hypotheticals, self-presentation',
  },
  {
    id: 'museum-of-mild-regrets',
    title: 'The Museum of Mild Regrets',
    setting:
      'An understated gallery exhibiting everyday mistakes, bad haircuts, and abandoned hobbies.',
    roles: {
      student:
        'You are donating a prized personal item to the permanent collection and justifying its importance.',
      teacher:
        'You are the strict curator who only accepts regrets with genuine emotional subtlety.',
    },
    openingLine:
      'We are running low on display cases. Why does this particular regret deserve a glass plinth?',
    grammarFocus: 'Past reflection, justifying choices',
  },
  {
    id: 'midnight-customs-ferry',
    title: 'Midnight Customs on the Ferry',
    setting:
      'A wooden inspection booth on a slow overnight ferry carrying two passengers and four suitcases.',
    roles: {
      student:
        'You are traveling with an absurdly heavy suitcase packed with completely innocent, eccentric items.',
      teacher:
        'You are the bored night inspector who finds every explanation slightly suspicious.',
    },
    openingLine:
      'Routine check. Could you tell me why your suitcase is humming softly in D minor?',
    grammarFocus: 'Clarifying, improvising explanations',
  },
  {
    id: 'neighborhood-time-travel-board',
    title: 'The Building Committee',
    setting:
      'A tidy apartment lobby where one tenant has clearly been borrowing furniture from the 1970s.',
    roles: {
      student:
        'You are defending your mysterious hallway renovations to the residents association.',
      teacher:
        'You chair the committee and want quiet neighbors, matching paint, and a straight story.',
    },
    openingLine:
      'Nobody minds a potted plant, but an orange velvet payphone appeared on the third floor overnight.',
    grammarFocus: 'Negotiating, polite disagreement',
  },
];
