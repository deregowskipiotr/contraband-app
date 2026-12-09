import type { AppErrorCode, PauseReason, Phase, Role, RoundNumber } from '@/domain/types';

export const copy = {
  brand: {
    wordmark: 'CONTRABAND',
    subtitle: 'The Conversation Heist',
    tagline:
      'Two smugglers crossing the same border, slipping hidden phrases into live conversation while watching every word the other person says.',
  },
  a11y: {
    skipToContent: 'Skip to content',
    controlsMenuLabel: 'Room controls',
    timerStarted: 'Timer started',
    oneMinuteLeft: 'One minute left',
    timesUp: 'Time is up',
    inspectionCalled: 'Inspection called',
    smokeBombActive: 'Smoke bomb active',
  },
  roles: {
    teacher: 'Teacher',
    student: 'Student',
    teacherDescription:
      'Carries native expressions, 3 inspection calls per round, and the Teacher Playbook.',
    studentDescription:
      'Carries B2 conversational chunks and 4 inspection calls per round.',
  },
  connection: {
    reconnecting: 'Connection interrupted. Reconnecting to the border desk...',
    error: 'Connection lost. Check your network or reload to rejoin.',
    partnerOnline: 'Partner online',
    partnerOffline: 'Partner offline',
  },
  errors: {
    NOT_FOUND: 'Room not found. Check the code and try again.',
    ROOM_FULL: 'This room already has both players inside.',
    EXPIRED: 'This room has expired after 12 hours of inactivity.',
    UNAUTHORIZED: 'You do not have permission for that action.',
    INVALID_ACTION: 'That action is not available right now.',
    INSUFFICIENT_POINTS: 'Not enough points for this Black Market power.',
    NETWORK: 'Network error. Check your connection and try again.',
    UNKNOWN: 'Something went wrong. Please try again.',
  } satisfies Record<AppErrorCode, string>,
  landing: {
    chooseRoleLabel: 'Choose your role',
    startHeading: 'Open a new crossing',
    startButton: 'Start a room',
    startingButton: 'Opening room...',
    joinHeading: 'Join an existing crossing',
    codeLabel: 'Room code',
    codePlaceholder: 'VELVET-42',
    joinButton: 'Join room',
    joiningButton: 'Joining...',
    invalidCode: 'Enter a valid room code, for example VELVET-42.',
  },
  lobby: {
    eyebrow: 'Border Lobby',
    heading: 'Waiting for your partner',
    codeLabel: 'Room code',
    copyLink: 'Copy invite link',
    copied: 'Link copied',
    yourRole: 'Your role',
    waitingFor: (partnerRole: Role) =>
      `Share the code or invite link with the ${partnerRole === 'teacher' ? 'Teacher' : 'Student'}. The session begins automatically once they arrive.`,
    leaveRoom: 'Leave room',
  },
  passport: {
    eyebrow: '0:00 — Passport Control',
    heading: 'Warm-Up Crossing',
    lead: 'Four minutes of free conversation with no cards yet. Settle into the call and walk through how a smuggle and an inspection work.',
    steps: [
      {
        title: '1. Read the scene',
        body: 'Both players share an absurd role-play prompt and privately review their own contraband phrases.',
      },
      {
        title: '2. Smuggle naturally',
        body: 'Slip each phrase into a full sentence with the right meaning, then privately mark it as smuggled.',
      },
      {
        title: '3. Call Inspection',
        body: 'Spot the other person smuggling a phrase? Call Inspection, name the phrase, and earn +2 plus a 20-second Customs Stamp bonus.',
      },
    ],
    teacherDemoTitle: 'Teacher Demo Cue',
    teacherDemoToggleShow: 'Show demo cue',
    teacherDemoToggleHide: 'Hide demo cue',
    teacherDemoBody:
      'Slip one casual idiom into the warm-up chat, pause to show what a clean smuggle sounds like, and let the student practice calling "Inspection!" once before Round 1.',
    readyButton: 'Ready for Round 1',
    waitingPartner: 'Waiting for partner...',
    partnerReady: 'Partner is ready',
    partnerNotReady: 'Partner is still reading',
  },
  masthead: {
    multiplierBadge: '2x Points',
    youBadge: 'You',
    controls: {
      trigger: 'Controls',
      pause: 'Pause timer',
      resume: 'Resume timer',
      addTwoMinutes: '+2 minutes',
      endRound: 'End round now',
      advancePhase: 'Advance segment',
      leaveRoom: 'Leave room',
    },
  },
  timer: {
    finalMinute: 'Final minute',
    timesUp: 'Time is up',
    pausedBy: {
      manual: 'Paused',
      disconnect: 'Paused — waiting for partner to reconnect',
      inspection: 'Paused for inspection',
    } satisfies Record<PauseReason, string>,
    resumeButton: 'Resume',
  },
  round: {
    phaseLabel: (roundNumber: RoundNumber, title: string) =>
      `Round ${roundNumber} of 5 — ${title}`,
    briefingBadge: 'Briefing',
    liveBadge: 'Live Crossing',
    sceneHeading: 'Shared Scene',
    yourRoleLabel: 'Your Role',
    partnerRoleLabel: 'Partner Role',
    openingLineLabel: 'Opening Line',
    grammarFocusLabel: 'Focus',
    readyButton: "I'm ready",
    waitingForPartner: 'Waiting for your partner...',
    partnerReadyNote: 'Partner is ready to begin.',
    inspectionButton: 'Inspection!',
    callsRemaining: (count: number) =>
      count === 1 ? '1 call left' : `${count} calls left`,
    endRoundButton: 'Finish round & tally',
    privateHoldHeading: 'Your Private Contraband',
    privateHoldSubtext: 'Visible only to you until seized or revealed at round end.',
    markSmuggled: 'Mark smuggled',
    markedSmuggled: 'Marked smuggled',
    seizedBadge: 'Seized',
    stampedBadge: 'Stamped',
    wiretapHeading: 'Wiretap Intel',
    wiretapSubtext: "Intercepted from your opponent's Round 4 hold.",
    embargoHeading: 'Public Embargo',
    embargoHint: 'Catch a banned word (+1, doubled in Round 5)',
    embargoCaughtBy: (role: Role) =>
      `Caught by ${role === 'teacher' ? 'Teacher' : 'Student'}`,
    smokeBombButton: 'Deploy Smoke Bomb (30s)',
    smokeBombActiveHeading: 'Smoke Bomb Active',
    smokeBombPrompt: (activator: Role) =>
      `${activator === 'teacher' ? 'Teacher' : 'Student'} forced a sudden topic change. Keep it going for 30 seconds.`,
    decoyOwnedNote: 'Decoy shield armed — your next false alarm costs 0 pts.',
    teacherPlaybookHeading: 'Teacher Playbook',
    pressureMovesLabel: 'Pressure moves (aim for 2)',
    cleanGetawayButton: 'Clean Getaway',
    cleanGetawayCount: (used: number, max: number) => `${used}/${max}`,
  },
  inspection: {
    eyebrow: 'Border Inspection',
    verdictTitle: (caller: Role) =>
      `${caller === 'teacher' ? 'Teacher' : 'Student'} called Inspection!`,
    verbalPrompt: 'Say aloud: "You smuggled ___ when you said ___."',
    targetInstruction:
      'Answer honestly: select the card that was caught, or declare Clear.',
    callerWaiting: 'Waiting for your partner to declare Seized or Clear...',
    clearButton: 'Clear (False Alarm)',
    seizeCardButton: 'Seized',
    decoyNotice: 'Your Decoy shield will absorb a false-alarm penalty if Clear.',
    stampTitle: 'Contraband Seized — Customs Stamp',
    stampInstruction: (caller: Role) =>
      `${caller === 'teacher' ? 'Teacher' : 'Student'}: read the definition aloud, then use this phrase naturally in a new sentence within 20 seconds.`,
    stampWindowLabel: 'Customs Stamp window',
    stampApproveButton: 'Approve Customs Stamp',
    stampSkipButton: 'Missed / Resume round',
    stampWaitingTeacher: 'Waiting for Teacher to confirm the Customs Stamp...',
  },
  pendingTask6: {
    heading: (phase: Phase) =>
      phase === 'round_summary'
        ? 'Round Summary'
        : phase === 'black_market'
          ? 'The Black Market'
          : phase === 'last_crossing'
            ? 'The Last Crossing'
            : 'Session Debrief',
    body: 'This segment screen will be built in Task 6. You can advance or leave the room below.',
    continueButton: 'Continue to next segment',
    leaveButton: 'Leave room',
  },
  closed: {
    eyebrow: 'Border Closed',
    heading: 'Unable to open this crossing',
    backHome: 'Start a new room',
  },
} as const;
