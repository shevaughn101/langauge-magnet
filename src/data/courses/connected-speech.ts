import type { LanguageCode } from '../../lib/types.ts';

export interface LinkedRuleExample {
  id: string;
  ruleName: string;
  written: string;
  spokenFlow: string;
  meaningEn: string;
  tip: string;
}

export interface ThinkPrompt {
  id: string;
  situation: string;
  thoughtGoal: string;
  target: string;
  subline?: string;
}

export interface ConnectedSpeechPack {
  lang: LanguageCode;
  headline: string;
  summary: string;
  examples: LinkedRuleExample[];
  thinkPrompts: ThinkPrompt[];
}

export const CONNECTED_SPEECH_PACKS: Record<LanguageCode, ConnectedSpeechPack> = {
  fr: {
    lang: 'fr',
    headline: 'French Linking, Liaisons & Spoken Drops (FR-FR)',
    summary:
      'In real spoken French, words glue together and unstressed syllables disappear. Learn these exact sound bridges so you understand natives and sound effortless.',
    examples: [
      {
        id: 'fr-cs-1',
        ruleName: 'Drop "ne" + blend "je"',
        written: 'Je ne sais pas.',
        spokenFlow: 'j’sais pas  (shé-pa)',
        meaningEn: 'I do not know.',
        tip: 'In everyday speech, French almost always drops "ne" and compresses "je sais" into one quick beat.',
      },
      {
        id: 'fr-cs-2',
        ruleName: 'Elision & glide: il y a',
        written: 'Il y a un problème.',
        spokenFlow: 'y’a un problème  (ya uhn pro-blem)',
        meaningEn: 'There is a problem.',
        tip: 'Natives swallow the "il" so fast that "il y a" sounds simply like "ya".',
      },
      {
        id: 'fr-cs-3',
        ruleName: 'Contracted subject: tu es',
        written: 'Tu es prêt ?',
        spokenFlow: 't’es prêt ?  (tay pray)',
        meaningEn: 'Are you ready?',
        tip: 'Before vowels, "tu es" merges smoothly into one syllable: "t’es".',
      },
      {
        id: 'fr-cs-4',
        ruleName: 'Liaison (silent consonant wakes up)',
        written: 'Vous avez les amis.',
        spokenFlow: 'vou-zavez lè-zami',
        meaningEn: 'You have the friends.',
        tip: 'A normally silent -s links onto the next vowel as a soft "z" sound.',
      },
      {
        id: 'fr-cs-5',
        ruleName: 'Fast "je suis"',
        written: 'Je suis arrivé.',
        spokenFlow: 'j’suis arrivé  (shwee ah-ree-vay)',
        meaningEn: 'I arrived / I am here.',
        tip: 'The "e" in "je" drops out completely and fuses into "shwee".',
      },
    ],
    thinkPrompts: [
      {
        id: 'fr-th-1',
        situation: 'A friend asks where the keys are and your mind goes blank.',
        thoughtGoal: 'React instantly in French without translating "I do not know".',
        target: 'Je sais pas',
        subline: 'shé-pa',
      },
      {
        id: 'fr-th-2',
        situation: 'You walk up to the door and want to check if your friend is ready.',
        thoughtGoal: 'Ask in one smooth syllable + adjective.',
        target: 'T’es prêt ?',
        subline: 'tay pray',
      },
      {
        id: 'fr-th-3',
        situation: 'Something is blocking your plan right now.',
        thoughtGoal: 'State "there is a problem" automatically.',
        target: 'Y’a un problème',
        subline: 'ya uhn pro-blem',
      },
    ],
  },
  es: {
    lang: 'es',
    headline: 'Spanish Vowel Blending (Sinalefa) & Casual Flow (ES-MX)',
    summary:
      'Spanish does not pause between words ending and starting with vowels — it merges them into a single smooth rhythm.',
    examples: [
      {
        id: 'es-cs-1',
        ruleName: 'Sinalefa (blend adjacent vowels)',
        written: '¿Cómo estás?',
        spokenFlow: '¿có-m’es-tás?',
        meaningEn: 'How are you?',
        tip: 'Slide right from the "o" into the "e" on one continuous breath.',
      },
      {
        id: 'es-cs-2',
        ruleName: 'Casual reduction: para el',
        written: 'Voy para el centro.',
        spokenFlow: 'Voy pa’l centro.',
        meaningEn: 'I am heading downtown.',
        tip: 'In relaxed Mexican Spanish, "para" often softens to "pa’" before "el" or verbs.',
      },
      {
        id: 'es-cs-3',
        ruleName: 'Vowel merge: de agua',
        written: 'Un vaso de agua.',
        spokenFlow: 'Un vaso d’agua.',
        meaningEn: 'A glass of water.',
        tip: 'The "e" blends into "a" so there is no choppy gap.',
      },
      {
        id: 'es-cs-4',
        ruleName: 'Softened intervocalic -d-',
        written: 'Todo está listo.',
        spokenFlow: 'To’o está listo.',
        meaningEn: 'Everything is ready.',
        tip: 'The -d- between vowels becomes very soft (almost silent in casual speech).',
      },
    ],
    thinkPrompts: [
      {
        id: 'es-th-1',
        situation: 'You bump into a friend on the street.',
        thoughtGoal: 'Fire off one smooth linked greeting.',
        target: '¿Cómo estás?',
        subline: 'có-m’es-tás',
      },
      {
        id: 'es-th-2',
        situation: 'You want to say "give me a second, everything is ready".',
        thoughtGoal: 'Think straight in Spanish rhythm.',
        target: 'Todo está listo',
        subline: 'to’o es-tá lis-to',
      },
    ],
  },
  zh: {
    lang: 'zh',
    headline: 'Mandarin Tone Sandhi & Connected Speech (ZH-CN)',
    summary:
      'In natural Mandarin, adjacent tones shift smoothly so your voice never feels stiff or choppy.',
    examples: [
      {
        id: 'zh-cs-1',
        ruleName: 'Two 3rd tones shift (3+3 -> 2+3)',
        written: '你好 (nǐ hǎo)',
        spokenFlow: 'ní hǎo',
        meaningEn: 'Hello.',
        tip: 'When two third tones sit together, the first always rises like a second tone.',
      },
      {
        id: 'zh-cs-2',
        ruleName: '不 tone shift before 4th tone',
        written: '不对 (bù duì)',
        spokenFlow: 'bú duì',
        meaningEn: 'Not right / wait no.',
        tip: 'Before any falling 4th-tone syllable, 不 flips up to a crisp rising 2nd tone.',
      },
      {
        id: 'zh-cs-3',
        ruleName: '一 tone shift',
        written: '一点 (yī diǎn)',
        spokenFlow: 'yì diǎn',
        meaningEn: 'A little bit.',
        tip: '一 shifts to 4th tone before 1st/2nd/3rd tones, and to 2nd tone before 4th tones.',
      },
      {
        id: 'zh-cs-4',
        ruleName: 'Light neutral-tone ending',
        written: '谢谢 (xiè xiè)',
        spokenFlow: 'xièxie',
        meaningEn: 'Thank you.',
        tip: 'Drop stress completely on the second syllable so the phrase flows lightly.',
      },
    ],
    thinkPrompts: [
      {
        id: 'zh-th-1',
        situation: 'You accidentally said the wrong day and want to correct yourself.',
        thoughtGoal: 'Trigger the tone-shifted repair automatically.',
        target: '不对',
        subline: 'bú duì',
      },
      {
        id: 'zh-th-2',
        situation: 'Ask someone to speak just a little slower.',
        thoughtGoal: 'Link 慢 + 一点 smoothly.',
        target: '慢一点',
        subline: 'màn yìdiǎn',
      },
    ],
  },
  ko: {
    lang: 'ko',
    headline: 'Korean Sound Linking (연음) & Everyday Contractions (KO-KR)',
    summary:
      'Korean consonants slide right into the next empty vowel circle (ㅇ), and common topic phrases contract in daily speech.',
    examples: [
      {
        id: 'ko-cs-1',
        ruleName: 'Batchim linking (연음)',
        written: '한국어',
        spokenFlow: '한구거  (han-gu-geo)',
        meaningEn: 'Korean language.',
        tip: 'The final ㄱ slides directly into ㅇ so it flows as "한구거".',
      },
      {
        id: 'ko-cs-2',
        ruleName: 'Linking inside polite verbs',
        written: '먹어요',
        spokenFlow: '머거요  (meo-geo-yo)',
        meaningEn: 'Eat / am eating.',
        tip: 'Never pause after 먹; carry the ㄱ straight into 어.',
      },
      {
        id: 'ko-cs-3',
        ruleName: 'Casual contraction: 무엇을 -> 뭘',
        written: '무엇을 먹어요?',
        spokenFlow: '뭐 먹어요? / 뭘 먹어요?',
        meaningEn: 'What are you eating?',
        tip: 'Natives almost always compress 무엇을 into 뭘 or simply 뭐.',
      },
      {
        id: 'ko-cs-4',
        ruleName: 'Topic contraction: 저는 -> 전',
        written: '저는 괜찮아요.',
        spokenFlow: '전 괜찮아요.',
        meaningEn: 'I am okay.',
        tip: 'In fast spoken Seoul Korean, 저는 merges into 전.',
      },
    ],
    thinkPrompts: [
      {
        id: 'ko-th-1',
        situation: 'Someone asks if you need anything and you are all set.',
        thoughtGoal: 'Reply in one relaxed contracted thought.',
        target: '전 괜찮아요',
        subline: 'jeon gwaen-cha-na-yo',
      },
      {
        id: 'ko-th-2',
        situation: 'Ask a friend what they are eating right now.',
        thoughtGoal: 'Skip textbook 무엇을 and think straight in spoken flow.',
        target: '뭐 먹어요?',
        subline: 'mwo meo-geo-yo',
      },
    ],
  },
};
