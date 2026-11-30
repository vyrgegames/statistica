// PLACEHOLDER CONTENT. Every item is reviewStatus 'draft': values are unverified
// research leads from the handoff backlog, NOT a publishable bank (handoff §06-07).

export type Difficulty = 'accessible' | 'moderate' | 'challenging';

export interface QuestionRevision {
  questionId: string;
  revisionId: string;
  prompt: string;
  categoryId: string;
  difficulty: Difficulty;
  canonicalAnswer: number;
  unitLabel: string;
  decimalPlaces: number;
  inputMin: number;
  inputMax: number;
  explanation: string;
  source: { title: string; publisher: string; url: string };
  reviewStatus: 'draft' | 'verified';
}

/** Public, answer-free view handed to the presentation layer before lock. */
export type QuestionPrompt = Pick<QuestionRevision, 'revisionId' | 'prompt' | 'categoryId' | 'unitLabel' | 'decimalPlaces' | 'inputMin' | 'inputMax'> & {
  position: number;
  totalQuestions: number;
};

export const DRAFT_BANK: QuestionRevision[] = [
  {
    questionId: 'q-bigmac', revisionId: 'q-bigmac@1', categoryId: 'Food', difficulty: 'accessible',
    prompt: 'How many calories are in one McDonald’s Big Mac sold in the United States?',
    canonicalAnswer: 590, unitLabel: 'kcal', decimalPlaces: 0, inputMin: 1, inputMax: 100000,
    explanation: 'About as much energy as a 90-minute brisk walk burns for most adults.',
    source: { title: 'Big Mac nutrition', publisher: 'McDonald’s USA', url: 'https://www.mcdonalds.com/us/en-us/product/big-mac.html' },
    reviewStatus: 'draft',
  },
  {
    questionId: 'q-iss', revisionId: 'q-iss@1', categoryId: 'Technology', difficulty: 'moderate',
    prompt: 'How many minutes does the International Space Station take to orbit Earth once?',
    canonicalAnswer: 93, unitLabel: 'minutes', decimalPlaces: 0, inputMin: 1, inputMax: 100000,
    explanation: 'Crews see roughly sixteen sunrises every day.',
    source: { title: 'International Space Station facts', publisher: 'NASA', url: 'https://www.nasa.gov/international-space-station/' },
    reviewStatus: 'draft',
  },
  {
    questionId: 'q-mississippi', revisionId: 'q-mississippi@1', categoryId: 'Geography', difficulty: 'moderate',
    prompt: 'How long is the Mississippi River, from Lake Itasca to the Gulf of Mexico, in miles?',
    canonicalAnswer: 2340, unitLabel: 'miles', decimalPlaces: 0, inputMin: 1, inputMax: 1000000,
    explanation: 'A raindrop at the headwaters takes about 90 days to reach the Gulf.',
    source: { title: 'Mississippi River facts', publisher: 'U.S. National Park Service', url: 'https://www.nps.gov/miss/riverfacts.htm' },
    reviewStatus: 'draft',
  },
  {
    questionId: 'q-titanic', revisionId: 'q-titanic@1', categoryId: 'History', difficulty: 'challenging',
    prompt: 'How many people — passengers and crew — were aboard the Titanic when it sank in 1912?',
    canonicalAnswer: 2224, unitLabel: 'people', decimalPlaces: 0, inputMin: 1, inputMax: 1000000,
    explanation: 'Lifeboat capacity covered barely half of them.',
    source: { title: 'Titanic', publisher: 'Encyclopaedia Britannica', url: 'https://www.britannica.com/topic/Titanic' },
    reviewStatus: 'draft',
  },
  {
    questionId: 'q-eiffel', revisionId: 'q-eiffel@1', categoryId: 'Architecture', difficulty: 'accessible',
    prompt: 'How tall is the Eiffel Tower, including its antennas, in metres?',
    canonicalAnswer: 330, unitLabel: 'metres', decimalPlaces: 0, inputMin: 1, inputMax: 100000,
    explanation: 'The iron expands in summer heat, lifting the top by up to 15 cm.',
    source: { title: 'The Eiffel Tower in figures', publisher: 'Société d’Exploitation de la Tour Eiffel', url: 'https://www.toureiffel.paris/en/the-monument/key-figures' },
    reviewStatus: 'draft',
  },
  {
    questionId: 'q-wii', revisionId: 'q-wii@1', categoryId: 'Gaming', difficulty: 'moderate',
    prompt: 'What was the launch price of the Nintendo Wii in the United States in 2006, in US dollars?',
    canonicalAnswer: 250, unitLabel: 'USD', decimalPlaces: 0, inputMin: 1, inputMax: 100000,
    explanation: 'It undercut both rival consoles of its generation and bundled Wii Sports.',
    source: { title: 'Wii launch announcement', publisher: 'Nintendo of America', url: 'https://www.nintendo.com/' },
    reviewStatus: 'draft',
  },
  {
    questionId: 'q-grizzly', revisionId: 'q-grizzly@1', categoryId: 'Nature', difficulty: 'challenging',
    prompt: 'What top running speed can a grizzly bear reach over a short distance, in miles per hour?',
    canonicalAnswer: 35, unitLabel: 'mph', decimalPlaces: 0, inputMin: 1, inputMax: 10000,
    explanation: 'Faster than any human sprinter, which is why running from one is a bad idea.',
    source: { title: 'Grizzly bear', publisher: 'U.S. National Park Service', url: 'https://www.nps.gov/yell/learn/nature/grizzlybear.htm' },
    reviewStatus: 'draft',
  },
];


const pct = { unitLabel: '%', decimalPlaces: 1, inputMin: 0.1, inputMax: 100, reviewStatus: 'draft' as const };

/** Statistic questions: shares, rates and proportions (percent of a whole). */
export const STAT_BANK: QuestionRevision[] = [
  { ...pct, questionId: 's-insects', revisionId: 's-insects@1', categoryId: 'Biology', difficulty: 'moderate', canonicalAnswer: 80,
    prompt: 'Roughly what percentage of all known animal species are insects?', explanation: '',
    source: { title: 'Numbers of Insects (Species and Individuals)', publisher: 'Smithsonian Institution', url: 'https://www.si.edu/spotlight/buginfo/bugnos' } },
  { ...pct, questionId: 's-freshwater', revisionId: 's-freshwater@1', categoryId: 'Nature', difficulty: 'challenging', canonicalAnswer: 2.5,
    prompt: 'What percentage of all the water on Earth is fresh water?', explanation: '',
    source: { title: 'Where is Earth\'s Water?', publisher: 'U.S. Geological Survey', url: 'https://www.usgs.gov/special-topics/water-science-school/science/where-earths-water' } },
  { ...pct, questionId: 's-asia', revisionId: 's-asia@1', categoryId: 'Geography', difficulty: 'moderate', canonicalAnswer: 59,
    prompt: 'What percentage of the world\'s population lives in Asia?', explanation: '',
    source: { title: 'World Population Prospects 2024', publisher: 'United Nations DESA', url: 'https://population.un.org/wpp/' } },
  { ...pct, questionId: 's-bodywater', revisionId: 's-bodywater@1', categoryId: 'Health', difficulty: 'accessible', canonicalAnswer: 60,
    prompt: 'What percentage of an average adult human\'s body weight is water?', explanation: '',
    source: { title: 'The Water in You: Water and the Human Body', publisher: 'U.S. Geological Survey', url: 'https://www.usgs.gov/special-topics/water-science-school/science/water-you-water-and-human-body' } },
  { ...pct, questionId: 's-ocean', revisionId: 's-ocean@1', categoryId: 'Geography', difficulty: 'accessible', canonicalAnswer: 71,
    prompt: 'What percentage of Earth\'s surface is covered by ocean?', explanation: '',
    source: { title: 'How much water is in the ocean?', publisher: 'NOAA', url: 'https://oceanservice.noaa.gov/facts/oceanwater.html' } },
  { ...pct, questionId: 's-lefthanded', revisionId: 's-lefthanded@1', categoryId: 'Everyday Life', difficulty: 'moderate', canonicalAnswer: 10.6,
    prompt: 'What percentage of people worldwide are left-handed?', explanation: '',
    source: { title: 'Left-handedness prevalence: a meta-analysis of 2,396,170 individuals (Psychological Bulletin, 2020)', publisher: 'American Psychological Association', url: 'https://doi.org/10.1037/bul0000229' } },
  { ...pct, questionId: 's-internet', revisionId: 's-internet@1', categoryId: 'Technology', difficulty: 'moderate', canonicalAnswer: 68,
    prompt: 'As of 2024, what percentage of the world\'s population uses the internet?', explanation: '',
    source: { title: 'Facts and Figures 2024', publisher: 'International Telecommunication Union', url: 'https://www.itu.int/itu-d/reports/statistics/facts-figures-2024/' } },
  { ...pct, questionId: 's-forest', revisionId: 's-forest@1', categoryId: 'Nature', difficulty: 'moderate', canonicalAnswer: 31,
    prompt: 'What percentage of the world\'s land area is covered by forest?', explanation: '',
    source: { title: 'Global Forest Resources Assessment 2020', publisher: 'FAO', url: 'https://www.fao.org/forest-resources-assessment/2020/' } },
  { ...pct, questionId: 's-seafloor', revisionId: 's-seafloor@1', categoryId: 'Science', difficulty: 'challenging', canonicalAnswer: 26,
    prompt: 'As of 2024, what percentage of the world\'s seafloor has been mapped in high resolution?', explanation: '',
    source: { title: 'Seabed 2030 progress update (June 2024)', publisher: 'The Nippon Foundation–GEBCO Seabed 2030 Project', url: 'https://seabed2030.org/' } },
  { ...pct, questionId: 's-urban', revisionId: 's-urban@1', categoryId: 'Economics', difficulty: 'moderate', canonicalAnswer: 57,
    prompt: 'What percentage of the world\'s population lives in cities and urban areas?', explanation: '',
    source: { title: 'World Urbanization Prospects', publisher: 'United Nations DESA', url: 'https://population.un.org/wup/' } },
];

export function toPrompt(q: QuestionRevision, position: number, totalQuestions: number): QuestionPrompt {
  const { revisionId, prompt, categoryId, unitLabel, decimalPlaces, inputMin, inputMax } = q;
  return { revisionId, prompt, categoryId, unitLabel, decimalPlaces, inputMin, inputMax, position, totalQuestions };
}
