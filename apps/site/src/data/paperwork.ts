// SPDX-License-Identifier: Apache-2.0
// The Paperwork page: the steps behind releasing a work, who to tell, and what
// each step costs. Rules and fees move, so every claim here carries the page it
// came from and PAPERWORK_CHECKED says when we last read it. Primary sources
// only: a copyright office, a collecting society, or a platform's own help page.
// Never a verdict, never advice — a map of the paperwork and a link to the body
// that decides it.
//
// Keep the wording check happy (scripts/check-wording.mjs): no "certified",
// "verified", "original", "human-written"; mentions of AI only inside the
// vocabulary in packages/core/src/evidence.ts or a `quote` field, which the
// page renders inside an element marked data-quoted.

/** When a person last read every source on this page. */
export const PAPERWORK_CHECKED = "26 December 2026";

/** Areas a step belongs to, used for the filter row and the badge on a card. */
export const AREAS = {
  before: "Before release",
  register: "Registration",
  collect: "Getting paid",
  identify: "Identifiers",
  licence: "Licensing",
  disclose: "Disclosure",
} as const;

export type Area = keyof typeof AREAS;

/** A line quoted from a source, shown as a quotation so it reads as theirs. */
export interface Quote {
  text: string;
  /** Who said it, as the citation line. */
  from: string;
}

export interface Step {
  id: string;
  area: Area;
  /** The card's heading: the thing to do. */
  title: string;
  /** One short line under the heading. */
  hook: string;
  /** What the step actually involves. */
  what: string;
  /** Who it applies to, as short tags. */
  for: string[];
  /** Published cost, in the currency the body lists. */
  cost?: string;
  /** Where to do it. */
  link?: { label: string; url: string };
  /** The page this card's facts came from, so a reader can check us. */
  source?: { label: string; url: string };
  /** A line in the body's own words. */
  quote?: Quote;
  /** The catch worth knowing before you start. */
  note?: string;
  /** The same job outside music, so the page serves every kind of work. */
  elsewhere?: string;
}

export interface Stage {
  id: string;
  /** The step number shown in the rail. */
  ordinal: string;
  title: string;
  /** The rail's label: short enough that six of them fit one row. */
  short: string;
  lede: string;
  steps: Step[];
}

/**
 * The two-works idea the rest of the page rests on. A recording of a song is
 * two copyrights, and most missed money comes from registering one and not the
 * other. Circular 56A's table, shortened.
 */
export const TWO_WORKS = {
  source: {
    label: "U.S. Copyright Office, Circular 56A",
    url: "https://www.copyright.gov/circs/circ56a.pdf",
  },
  quote: {
    text:
      "Sound recordings and musical compositions are considered two separate works for copyright purposes. " +
      "Even though a sound recording is a derivative work of the underlying musical composition, a copyright " +
      "in a sound recording is not the same as, or a substitute for, copyright in the underlying musical composition.",
    from: "U.S. Copyright Office, Circular 56A",
  } as Quote,
  columns: [
    {
      name: "The composition",
      what: "The music and the words: melody, harmony, rhythm and lyrics.",
      who: "Composers, lyricists, songwriters.",
      pays: "A performing rights organization pays for public performance. The MLC pays US mechanicals from streams and downloads.",
    },
    {
      name: "The recording",
      what: "One fixed performance of that composition: the master you release.",
      who: "Performers, producers, sound engineers.",
      pays: "SoundExchange pays the digital performance royalty for non-interactive services. A distributor pays the rest.",
    },
  ],
  /** The same split in other fields, so this never reads as a music-only page. */
  elsewhere: [
    "A novel and its audiobook are two works: the text, and the recorded reading of it.",
    "A photograph and a printed edition of it are handled separately, and an edition is numbered.",
    "A screenplay and the film made from it are separate, and each draft is its own fixed version.",
  ],
};

export const STAGES: Stage[] = [
  {
    id: "before",
    ordinal: "1",
    title: "Before you release anything",
    short: "Before release",
    lede: "Three things get much harder once a work is out. None of them costs money.",
    steps: [
      {
        id: "splits",
        area: "before",
        title: "Agree the splits in writing",
        hook: "While everyone still agrees.",
        what: "Write down who contributed what and what share each person holds, and have everyone sign it. In music this is a split sheet, and it is needed before a society or an administrator can register the work. Do it in the room, not a year later.",
        for: ["Co-writers", "Collaborators", "Bands"],
        cost: "Free",
        note: "Shares that don't total 100% stall a registration. Agree them even when the split is obvious to you now.",
        elsewhere:
          "Co-authors, illustrators, translators and collaborators on a film or exhibition need the same note, signed, before anyone is paid.",
      },
      {
        id: "dates",
        area: "before",
        title: "Keep the earliest files, and the dates on them",
        hook: "Copying a file can reset its date.",
        what: "Copyright starts when a work is first fixed, not when you register it. What you need later is evidence of when that happened. Keep the first file untouched, note the device and app it came from, and record a fingerprint of it. Moving a file between phones, drives or clouds often rewrites its creation date while the date embedded inside it survives.",
        for: ["Everyone"],
        cost: "Free",
        link: { label: "The Works Tracker", url: "/works-tracker/" },
        note: "Don't edit dates on a copy to make them look right. Keep the earliest file as it is and record the real date separately.",
        elsewhere:
          "A sketchbook photo, a first draft, a camera's own file, a studio session folder: the earliest fixed version is the one worth keeping intact.",
      },
      {
        id: "declare",
        area: "before",
        title: "Decide what you will say about how it was made",
        hook: "Decide once, then say the same thing everywhere.",
        what: "Platforms, buyers and a copyright office each ask about tools in their own way, and the answers need to agree. Write down which parts you wrote and made, which parts a tool produced, and what you did to that output afterwards. Then reuse that wording on a registration, a sync pitch and a platform's credits.",
        for: ["Everyone"],
        cost: "Free",
        note: "Disclosing your process is not an admission. The weak position is a claim you can't back up, not a tool you used.",
        elsewhere:
          "The same note serves a gallery's condition report, a publisher's permissions form and a stock library's intake.",
      },
    ],
  },
  {
    id: "register",
    ordinal: "2",
    title: "Register the copyright",
    short: "Registration",
    lede: "Registration is not what creates your copyright. It is what lets you enforce it in a US court, and it puts a date on the public record.",
    steps: [
      {
        id: "uspto",
        area: "register",
        title: "File with the U.S. Copyright Office",
        hook: "Fees rise on 5 January 2027.",
        what: "Register a work online through the Copyright Office. The Single Application covers one work by one author who is the sole owner. Everything else uses the Standard Application, including anything with more than one author or a share held by someone else.",
        for: ["Everyone", "US filings"],
        cost: "Single $45, Standard $65. Both rise on 5 Jan 2027, to $55 and $85.",
        link: { label: "copyright.gov/registration", url: "https://www.copyright.gov/registration/" },
        source: { label: "Fee schedule", url: "https://www.copyright.gov/about/fees.html" },
        note: "A deposit becomes part of the public record and is not returned. Files upload at up to 500 MB each.",
        elsewhere:
          "The same office registers writing, photographs, illustration, film and software. Outside the US, your country's office has its own route, and copyright exists in most countries without any filing.",
      },
      {
        id: "two-applications",
        area: "register",
        title: "Register the song and the recording",
        hook: "One form covers both only in a narrow case.",
        what: "A registration for a composition does not cover a recording of it, and a registration for a recording does not cover the composition. One Standard Application can cover both, but only when they sit on the same phonorecord and the claimant for both is the same person.",
        for: ["Songwriters", "Artists", "Producers"],
        source: { label: "Circular 56A", url: "https://www.copyright.gov/circs/circ56a.pdf" },
        quote: {
          text:
            "Since a musical composition and a sound recording are distinct works, separate registration " +
            "applications generally should be submitted for each work.",
          from: "U.S. Copyright Office, Circular 56A",
        },
        note: "The Single Application covers both only when you are the sole featured performer and the sole owner of each.",
      },
      {
        id: "group",
        area: "register",
        title: "Register up to ten unpublished works at once",
        hook: "One fee, ten works.",
        what: "Group Registration of Unpublished Works takes up to ten works on one application for one fee, when the same author or authors made all of them and every author is named as a claimant. For music it covers up to ten recordings and the compositions under them.",
        for: ["Anyone with a backlog"],
        cost: "$85 for the group",
        link: { label: "copyright.gov/gruw", url: "https://www.copyright.gov/gruw/" },
        source: {
          label: "Circular 56A, group registration",
          url: "https://www.copyright.gov/circs/circ56a.pdf",
        },
        note: "Every work in the group must be unpublished, in the Copyright Office's sense of the word, which is not the same as a platform's Publish button. See below.",
        elsewhere:
          "Writers, illustrators and photographers use the same option for a batch of unpublished pieces.",
      },
      {
        id: "published",
        area: "register",
        title: "Check what counts as published",
        hook: "Streaming a work is not publishing it.",
        what: "Publication has a specific meaning, and it decides which registration route you can use. It turns on whether copies were distributed or offered for distribution, not on whether people could hear or see the work.",
        for: ["Everyone"],
        source: { label: "Circular 56A, publication", url: "https://www.copyright.gov/circs/circ56a.pdf" },
        quote: {
          text:
            "Publication occurs when phonorecords of a work are distributed to the public by sale; transfer of " +
            "ownership; or by rental, lease, or lending. Offering to distribute phonorecords to a group of persons " +
            "for the purpose of further distribution or the purpose of publicly performing the work also " +
            "constitutes publication. A public performance does not — in and of itself — constitute publication.",
          from: "U.S. Copyright Office, Circular 56A",
        },
        note: "Letting listeners download, remix or sample a track is closer to distribution than streaming it is. Check what you switched on, and when. If a work was published, say so: claiming otherwise to reach a cheaper route puts the registration at risk.",
        elsewhere:
          "Showing a painting in a gallery or reading a poem aloud is a public display or performance, not publication. Selling prints or copies is.",
      },
      {
        id: "producer",
        area: "register",
        title: "Count your production work as authorship",
        hook: "A producer is an author of a recording.",
        what: "Authorship of a recording is not limited to the people who performed on it. Someone who captured, edited or shaped the sounds in the finished master is an author of that recording, which matters when the performances came from a tool and the production did not.",
        for: ["Producers", "Engineers", "Artists"],
        source: { label: "Circular 56A, author", url: "https://www.copyright.gov/circs/circ56a.pdf" },
        quote: {
          text:
            "The author of a sound recording is the performer(s) featured in the recording and/or the producer(s) " +
            "who captured and/or manipulated or edited the sounds that appear in the final recording.",
          from: "U.S. Copyright Office, Circular 56A",
        },
        note: "How far that reaches is decided case by case. Keep the session project, the takes you chose and a note on the decisions you made.",
      },
    ],
  },
  {
    id: "collect",
    ordinal: "3",
    title: "Tell the people who collect your money",
    short: "Getting paid",
    lede: "Nobody forwards royalties to someone they can't find. Each body below collects a different stream, and joining them is free.",
    steps: [
      {
        id: "pro",
        area: "collect",
        title: "Join one performing rights organization",
        hook: "Public performance of the composition.",
        what: "A performing rights organization licenses public performance of your songs — radio, venues, television, streaming services — and pays the writers and publishers behind them. In the US these are ASCAP, BMI, SESAC and GMR.",
        for: ["Songwriters", "Composers", "Lyricists"],
        cost: "Free to join as a writer. A publisher account costs extra.",
        link: { label: "On the Resources page", url: "/resources/" },
        note: "As a writer you join one, not two. Outside the US, your country's society does this job and has reciprocal deals with the rest.",
        elsewhere:
          "Visual artists and writers have their own societies for secondary use — resale and lending rights, reprography — such as DACS and ALCS in the UK.",
      },
      {
        id: "mlc",
        area: "collect",
        title: "Register your songs with The MLC",
        hook: "US mechanicals from streams and downloads.",
        what: "The Mechanical Licensing Collective administers the US blanket mechanical licence for streaming and download services, and pays self-administered writers, publishers and administrators. You register each song yourself, with its shares.",
        for: ["Songwriters", "Self-published writers"],
        cost: "Free",
        link: { label: "themlc.com", url: "https://www.themlc.com/" },
        note: "This is the composition's mechanical royalty only, not performance and not the recording. If a publishing administrator already registers for you, don't file twice.",
      },
      {
        id: "soundexchange",
        area: "collect",
        title: "Register the recordings with SoundExchange",
        hook: "The stream most independents never claim.",
        what: "SoundExchange collects the digital performance royalty for sound recordings played on non-interactive services — internet radio, satellite radio and similar — and pays the featured artists and the rights owner. It is a different royalty from anything a distributor collects for you.",
        for: ["Featured artists", "Rights owners"],
        cost: "Free",
        link: { label: "soundexchange.com", url: "https://www.soundexchange.com/" },
        quote: {
          text: "sole organization designated by the U.S. government to administer the Section 114 sound recording license",
          from: "SoundExchange",
        },
        note: "Your distributor does not do this for you unless it says so in writing. Check before assuming it's covered.",
      },
      {
        id: "neighbouring",
        area: "collect",
        title: "Claim outside the US too",
        hook: "Money sits unclaimed per country.",
        what: "Performance of a recording is paid in many countries through a neighbouring rights society, and those payments don't reach you automatically from a US account. A publishing administrator or a neighbouring rights agent registers you where you are owed.",
        for: ["Artists", "Session players"],
        note: "Check what an administrator takes and for how long before signing. These deals are often exclusive for the works you put into them.",
        elsewhere:
          "Lending right, resale right and reprography all work this way: a society per country, each needing you to be registered with it.",
      },
    ],
  },
  {
    id: "identify",
    ordinal: "4",
    title: "Get the numbers that let systems match you",
    short: "Identifiers",
    lede: "Royalties get lost when two databases can't tell that two entries are the same work or the same person.",
    steps: [
      {
        id: "isrc",
        area: "identify",
        title: "ISRC, one per recording",
        hook: "Identifies the master.",
        what: "An International Standard Recording Code identifies one recording. A distributor usually issues one at release; you can also hold your own registrant code. A new mix or an edit is a new recording and takes its own ISRC.",
        for: ["Artists", "Labels"],
        note: "Keep a list of which code went to which version. Reusing one across versions is how plays get credited to the wrong master.",
      },
      {
        id: "iswc",
        area: "identify",
        title: "ISWC, one per composition",
        hook: "Identifies the song.",
        what: "An International Standard Musical Work Code identifies the composition behind any number of recordings of it. It is issued through your performing rights organization once the work is registered.",
        for: ["Songwriters", "Publishers"],
      },
      {
        id: "ipi",
        area: "identify",
        title: "IPI, one per person",
        hook: "Identifies you across societies.",
        what: "An Interested Party Information number identifies a writer or publisher across societies worldwide. You get one when you join a performing rights organization, and you'll be asked for it on nearly every registration after that.",
        for: ["Songwriters", "Publishers"],
      },
      {
        id: "other-identifiers",
        area: "identify",
        title: "And outside music",
        hook: "Same idea, different registers.",
        what: "An ISBN identifies an edition of a book, an ISNI identifies a person or group across registers, and a DOI identifies a published item. Art has no single equivalent, which is why edition numbers, inventory numbers and a documented chain of ownership do the work instead.",
        for: ["Writers", "Artists", "Publishers"],
      },
    ],
  },
  {
    id: "licence",
    ordinal: "5",
    title: "License it without closing doors",
    short: "Licensing",
    lede: "Pitching for sync does not stop you releasing a work. What limits you is what a particular agreement says, and exclusivity has degrees.",
    steps: [
      {
        id: "exclusivity",
        area: "licence",
        title: "Know which kind of exclusivity is on the table",
        hook: "The word covers very different deals.",
        what: "A non-exclusive licence lets you keep releasing a work and licensing it again elsewhere. Exclusivity can be narrowed to one industry, one territory or one period, which costs you far less than an exclusive licence over every commercial use. A buyout of the copyright is a different thing again.",
        for: ["Artists", "Songwriters", "Illustrators"],
        note: "Read what the exclusivity actually covers: the use, the territory, the industry and how long it lasts. A platform taking no exclusivity doesn't stop a buyer on that platform asking for it.",
        elsewhere:
          "Identical in illustration, photography and writing: an exclusive licence for one market is normal, an exclusive licence for all uses forever is not.",
      },
      {
        id: "one-stop",
        area: "licence",
        title: "Work out whether you can clear it in one stop",
        hook: "What a buyer is really asking.",
        what: "A buyer wants permission for both the composition and the recording without chasing several rights holders. That is one-stop clearance. It is a question about who holds the rights, not about how good the work is, and it is the thing most likely to end a deal late.",
        for: ["Artists", "Supervisors"],
        note: "Clearing all the rights needed is not the same as owning everything. You can hold half a composition and still clear it, with the other holders' written permission in hand.",
      },
      {
        id: "tool-terms",
        area: "licence",
        title: "Keep the terms you made it under",
        hook: "Terms change; your copy of them shouldn't.",
        what: "When a tool, sample pack, font, stock library or plugin shaped the work, what you may do with the result depends on the terms and the plan in force when you made it. Keep a copy of those terms with the work, along with the plan you were on and the date.",
        for: ["Everyone"],
        note: "A company's current terms page is not evidence of what it said two years ago. Save your own copy at the time.",
        elsewhere:
          "Model releases, property releases, font licences and sample clearances belong with the work for the same reason.",
      },
    ],
  },
  {
    id: "disclose",
    ordinal: "6",
    title: "Say how it was made",
    short: "Disclosure",
    lede: "Three different bodies ask about your tools, each for its own reason. The answers should match, and none of them requires an apology.",
    steps: [
      {
        id: "office-ai",
        area: "disclose",
        title: "On a copyright application, describe what you contributed",
        hook: "Claim your part; exclude the rest.",
        what: "The Copyright Office registers what a person contributed. Where a tool generated more than a trivial amount of the material, that material is excluded from the claim and your own contribution is described in its place. Use the Standard Application, and do not name a tool or its maker as an author.",
        for: ["Everyone filing in the US"],
        source: { label: "Copyright Office registration guidance", url: "https://www.copyright.gov/ai/" },
        quote: {
          text:
            "applicants have a duty to disclose the inclusion of AI-generated content in a work submitted for " +
            "registration and to provide a brief explanation of the human author's contributions to the work",
          from: "U.S. Copyright Office, registration guidance, March 2023",
        },
        note: "Already registered something without saying so? A supplementary registration corrects the record. Leaving it wrong risks the registration.",
      },
      {
        id: "platforms",
        area: "disclose",
        title: "On a platform, use its own disclosure",
        hook: "Disclosing is not the thing that costs you.",
        what: "Platforms are building their own credit and disclosure fields rather than one yes-or-no label. YouTube asks creators to disclose realistic synthetic content and says that disclosure by itself doesn't change what a video can earn. Spotify has an optional credits field covering lyrics, vocals, instrumentals and production.",
        for: ["Artists", "Creators"],
        source: {
          label: "YouTube: disclosing altered or synthetic content",
          url: "https://support.google.com/youtube/answer/14328491",
        },
        quote: {
          text: "Disclosing AI content alone won't limit a video's audience or impact its eligibility to earn money.",
          from: "YouTube Help",
        },
        note: "Spotify's credits are optional and rolling out through distributors; it says their absence doesn't mean a tool wasn't used. Policies here move fastest of anything on this page.",
      },
      {
        id: "buyers",
        area: "disclose",
        title: "To a buyer, answer the question they asked",
        hook: "Rights, not purity.",
        what: "A sync buyer, a library or a brand is asking two separate questions: can you grant what you are granting, and does their own policy accept how the work was made. Answer both plainly and in writing, and keep what you sent.",
        for: ["Artists", "Illustrators", "Writers"],
        note: "Requirements differ per buyer and per brief. One buyer's policy is not the industry's.",
      },
    ],
  },
];

/**
 * What moved recently. This page exists because these rules change, so the
 * newest entry goes on top and old ones stay: a reader who saw the page in
 * October can tell what is different now.
 */
export const PAPERWORK_CHANGES: { date: string; text: string }[] = [
  {
    date: "5 January 2027",
    text: "U.S. Copyright Office fees rise. The Single Application goes from $45 to $55 and the Standard Application from $65 to $85. Filing before that date pays the lower fee.",
  },
  {
    date: "April 2027",
    text: "The MLC says it will begin market share distributions of the remaining unclaimed accrued blanket royalties. Songs registered before then are the ones that can be matched.",
  },
  {
    date: "December 2026",
    text: "Spotify's credits for how a track was produced — lyrics, vocals, instrumentals, production — are in beta and reaching artists through particular distributors. They are optional.",
  },
];

/** Every source on this page, so a reader can go and check the lot. */
export const SOURCES: { label: string; url: string }[] = [
  { label: "U.S. Copyright Office: registration", url: "https://www.copyright.gov/registration/" },
  { label: "U.S. Copyright Office: fees", url: "https://www.copyright.gov/about/fees.html" },
  {
    label: "Circular 56A: musical compositions and sound recordings",
    url: "https://www.copyright.gov/circs/circ56a.pdf",
  },
  { label: "Group registration of unpublished works", url: "https://www.copyright.gov/gruw/" },
  {
    label: "U.S. Copyright Office: copyright and artificial intelligence",
    url: "https://www.copyright.gov/ai/",
  },
  { label: "The MLC", url: "https://www.themlc.com/" },
  { label: "SoundExchange", url: "https://www.soundexchange.com/" },
  {
    label: "YouTube Help: disclosing altered or synthetic content",
    url: "https://support.google.com/youtube/answer/14328491",
  },
  {
    label: "Spotify Support: credits for how a track was produced",
    url: "https://support.spotify.com/us/article/ai-credits/",
  },
];
