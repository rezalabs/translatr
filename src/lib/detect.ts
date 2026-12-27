/**
 * A small on-device guess at the language of a text. It feeds the "looks like"
 * hint, the swap, and read-aloud. It never replaces the model's own detection,
 * so staying silent beats guessing wrong.
 */

/** Scripts that settle the language on their own within the supported list. */
const SCRIPT_LANGUAGES: ReadonlyArray<readonly [RegExp, string]> = [
  // Kana first: Japanese also uses Han characters.
  [/[\p{Script=Hiragana}\p{Script=Katakana}]/gu, 'Japanese'],
  [/\p{Script=Hangul}/gu, 'Korean'],
  [/\p{Script=Arabic}/gu, 'Arabic'],
  [/\p{Script=Devanagari}/gu, 'Hindi'],
  [/\p{Script=Thai}/gu, 'Thai'],
  [/\p{Script=Greek}/gu, 'Greek']
];

/** A script must make up this share of the letters before it decides the language. */
const SCRIPT_SHARE = 0.3;

/** Common characters that differ between the two written forms of Chinese. */
const SIMPLIFIED_ONLY = /[们这说国来对时会学过还发经开长东车语译为个书见让从]/gu;
const TRADITIONAL_ONLY = /[們這說國來對時會學過還發經開長東車語譯為個書見讓從]/gu;

/** Cyrillic letters Russian does not use; their presence means an unsupported language. */
const NON_RUSSIAN_CYRILLIC = /[іїєґўјљњћђџѓќѕ]/iu;

/** Frequent function words. Words shared by close relatives count for each, and the rest decide. */
const LATIN_WORDS: Readonly<Record<string, string>> = {
  'English (US)': 'the and is are of to in that it for with was this you have not from they be we',
  Spanish: 'el la los las de que y en es un una por con para del no se lo como más está pero su muy',
  French: 'le la les des et est un une dans que qui pour pas sur avec vous nous je il au ce sont mais',
  German: 'der die das und ist nicht ein eine zu den mit von auf für im sich auch wir ich es sie dem',
  Italian: 'il lo gli di che è e un una per non con del della sono come più ma questo anche nel si',
  Portuguese: 'o os as de que e em é um uma para com não do da no na mais por se como você são mas',
  Turkish: 've bir bu için ile çok da de ama ben var değil gibi daha ne olarak o kadar sonra',
  Dutch: 'de het een en van is niet dat op te in zijn voor met ik je maar ook wij aan er',
  Polish: 'i w nie na się z do to jest że jak o ale po co za od są przez dla tak był',
  Swedish: 'och att det är en som på för med inte av den till har jag vi ett om men var från',
  Norwegian: 'og det er en som på for med ikke av den til har jeg vi et om men var fra etter hva',
  Danish: 'og det er en som på for med ikke af den til har jeg vi et om men var fra efter hvad',
  Finnish: 'ja on ei se että oli hän mutta kun niin myös ovat ole tämä minä joka mitä kuin sen',
  Czech: 'a je se na že v to s z do jsem ale jako by pro tak jsou není co za které nebo',
  Hungarian: 'a az és hogy nem is egy van ez de meg volt csak már vagy ha azt mint még nagyon',
  Romanian: 'și în de la nu un o cu pe că este din mai care pentru sunt ce să ai dar fost',
  Vietnamese: 'là và của có không một được cho trong người này với những tôi đã các để khi',
  Indonesian: 'yang dan di itu dengan untuk tidak dari ini dalam akan pada juga saya ke bisa karena adalah kami mereka',
  Malay: 'yang dan di itu dengan untuk tidak dari ini dalam akan pada juga saya ke boleh kerana ialah kami mereka'
};

const LATIN_WORD_SETS = Object.entries(LATIN_WORDS).map(
  ([name, words]) => [name, new Set(words.split(' '))] as const
);

/** Fewer hits than this is noise: one shared short word proves nothing. */
const MIN_WORD_HITS = 2;

/** Enough text to be sure of, and little enough to check on every keystroke. */
const SAMPLE_CHARS = 1200;

function countMatches(text: string, pattern: RegExp): number {
  return text.match(pattern)?.length ?? 0;
}

function guessLatin(sample: string): string | null {
  const words = sample.toLowerCase().match(/\p{L}+/gu) ?? [];
  const ranked = LATIN_WORD_SETS.map(([name, known]) => ({
    name,
    hits: words.filter((word) => known.has(word)).length
  })).sort((a, b) => b.hits - a.hits);
  const [best, second] = ranked;
  return best.hits >= MIN_WORD_HITS && best.hits > second.hits ? best.name : null;
}

export function guessLanguage(text: string): string | null {
  const sample = text.slice(0, SAMPLE_CHARS);
  const letters = countMatches(sample, /\p{L}/gu);
  if (letters === 0) return null;

  for (const [script, name] of SCRIPT_LANGUAGES) {
    if (countMatches(sample, script) / letters >= SCRIPT_SHARE) return name;
  }
  if (countMatches(sample, /\p{Script=Han}/gu) / letters >= SCRIPT_SHARE) {
    const simplified = countMatches(sample, SIMPLIFIED_ONLY);
    const traditional = countMatches(sample, TRADITIONAL_ONLY);
    if (simplified === traditional) return null;
    return simplified > traditional ? 'Chinese (Simplified)' : 'Chinese (Traditional)';
  }
  if (countMatches(sample, /\p{Script=Cyrillic}/gu) / letters >= SCRIPT_SHARE) {
    return NON_RUSSIAN_CYRILLIC.test(sample) ? null : 'Russian';
  }
  return guessLatin(sample);
}
