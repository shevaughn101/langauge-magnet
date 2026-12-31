import type { LanguageCode } from '../../lib/types.ts';

export interface TutorStep {
  id: string;
  teacherExplain: string;
  promptAsk: string;
  expectedTarget: string;
  expectedSubline?: string;
  hint: string;
  whyFix: string;
  praiseReply: string;
}

export interface TutorTrack {
  lang: LanguageCode;
  title: string;
  intro: string;
  steps: TutorStep[];
}

export const TUTOR_TRACKS: Record<LanguageCode, TutorTrack> = {
  es: {
    lang: 'es',
    title: 'Mexican Spanish 1-on-1 Teacher (ES-MX)',
    intro:
      'Think of me as your personal Language Transfer–style tutor. I will explain one small building block at a time, ask you to build a sentence aloud, fix anything gently, and keep our conversation moving.',
    steps: [
      {
        id: 'es-t1',
        teacherExplain:
          'Here is your first shortcut: English words ending in -tion almost always turn into -ción in Spanish, and they are feminine (use la or una). So "information" becomes "la información".',
        promptAsk: 'How would you say "the situation" in Spanish?',
        expectedTarget: 'la situación',
        hint: 'Take "situation", swap -tion for -ción, and put la in front.',
        whyFix: 'Because -ción nouns are always feminine, we say "la situación" (never "el situación").',
        praiseReply: 'Exacto! You already own hundreds of words like that.',
      },
      {
        id: 'es-t2',
        teacherExplain:
          'Now let us add action. "I want" is "quiero". Whenever you follow it with another verb, just keep that second verb plain (infinitive), like "hablar" (to speak).',
        promptAsk: 'Try telling me: "I want to speak Spanish."',
        expectedTarget: 'Quiero hablar español',
        hint: 'quiero + hablar + español.',
        whyFix: 'Only conjugate the first verb (quiero); keep "hablar" in its raw -ar form.',
        praiseReply: 'Muy bien! Notice how natural that sounds without any extra filler.',
      },
      {
        id: 'es-t3',
        teacherExplain:
          'To make any Spanish sentence negative, simply drop "no" right before the verb. No helper word like "do" needed.',
        promptAsk: 'How do you flip it to say: "I do not want to wait"? ("to wait" is esperar)',
        expectedTarget: 'No quiero esperar',
        hint: 'Put "no" right in front of "quiero esperar".',
        whyFix: 'Spanish puts "no" directly before the conjugated verb: "No quiero esperar."',
        praiseReply: 'Perfecto! You just unlocked negative sentences everywhere.',
      },
      {
        id: 'es-t4',
        teacherExplain:
          'Now let us use a real everyday phrase. "I need" is "necesito", and "confirmation" uses our -ción trick: "la confirmación".',
        promptAsk: 'Say to me: "I need the confirmation today." ("today" is hoy)',
        expectedTarget: 'Necesito la confirmación hoy',
        hint: 'necesito + la confirmación + hoy.',
        whyFix: 'Keep "la" with "-ción" nouns: "Necesito la confirmación hoy."',
        praiseReply: 'Awesome! That works at a hotel, clinic, or restaurant right away.',
      },
      {
        id: 'es-t5',
        teacherExplain:
          'Let us talk about the future the easy way. Instead of memorizing endings, just say "voy a" (I am going to) plus any infinitive.',
        promptAsk: 'Tell me: "I am going to practice tomorrow." (practicar / mañana)',
        expectedTarget: 'Voy a practicar mañana',
        hint: 'voy a + practicar + mañana.',
        whyFix: 'Do not forget the little "a" between "voy" and the action verb.',
        praiseReply: 'Excelente! You can now plan anything in Mexican Spanish.',
      },
      {
        id: 'es-t6',
        teacherExplain:
          'Finally, every fluent speaker corrects themselves smoothly. If you say the wrong word, drop in "mejor dicho" (or rather) and fix it.',
        promptAsk: 'Try saying: "Today, or rather, tomorrow."',
        expectedTarget: 'Hoy, mejor dicho, mañana',
        hint: 'hoy + mejor dicho + mañana.',
        whyFix: 'Use "mejor dicho" instead of switching back to English "I mean".',
        praiseReply: 'Bravo! You just completed your first full 1-on-1 Spanish loop.',
      },
    ],
  },
  fr: {
    lang: 'fr',
    title: 'French 1-on-1 Teacher (FR-FR)',
    intro:
      'Welcome! I will guide you step-by-step in Standard Metropolitan French (fr-FR), explain the pattern first, listen to your reply, and gently fix your phrasing.',
    steps: [
      {
        id: 'fr-t1',
        teacherExplain:
          'Great news: English and French share tons of -tion words (information, reservation, situation). They are feminine, so use "la" or "une".',
        promptAsk: 'How do you say "the reservation" in French?',
        expectedTarget: 'la réservation',
        expectedSubline: 'la ray-zehr-vah-syon',
        hint: 'Put "la" in front of "réservation".',
        whyFix: '-tion nouns are feminine in French, so use "la réservation".',
        praiseReply: 'Très bien! You already recognize hundreds of French nouns.',
      },
      {
        id: 'fr-t2',
        teacherExplain:
          'To say "I want" in French, say "je veux". Then attach any plain action verb, like "parler" (to speak).',
        promptAsk: 'Tell me: "I want to speak French."',
        expectedTarget: 'Je veux parler français',
        expectedSubline: 'zhuh vuh par-lay frahn-say',
        hint: 'je veux + parler + français.',
        whyFix: 'French never drops the subject pronoun "je" before the verb.',
        praiseReply: 'Parfait! Smooth and natural.',
      },
      {
        id: 'fr-t3',
        teacherExplain:
          'For "I need", French says "I have need of": "j’ai besoin de". Put the infinitive right after "de".',
        promptAsk: 'Try saying: "I need to confirm." (confirmer)',
        expectedTarget: 'J’ai besoin de confirmer',
        expectedSubline: 'zhay buh-zwan duh kon-feer-may',
        hint: 'j’ai besoin de + confirmer.',
        whyFix: 'Always keep "de" after "besoin" before a verb or noun.',
        praiseReply: 'Super! That frame handles half of everyday travel French.',
      },
      {
        id: 'fr-t4',
        teacherExplain:
          'To ask a polite yes/no question in everyday French, just raise your voice at the end of a normal statement.',
        promptAsk: 'Ask me: "Can you help me?" (tu peux + m’aider)',
        expectedTarget: 'Tu peux m’aider',
        expectedSubline: 'too puh may-day',
        hint: 'Put "m’" directly before "aider".',
        whyFix: 'In French, "me" becomes "m’" before a vowel and sits before the infinitive.',
        praiseReply: 'Génial! You can ask for help warmly anywhere in France.',
      },
      {
        id: 'fr-t5',
        teacherExplain:
          'To say "I am going to...", use "je vais" plus an infinitive verb. No "à" in between!',
        promptAsk: 'Tell me: "I am going to leave tomorrow." (partir / demain)',
        expectedTarget: 'Je vais partir demain',
        expectedSubline: 'zhuh vay par-teer duh-man',
        hint: 'je vais + partir + demain.',
        whyFix: 'Unlike Spanish "voy a", French "je vais" connects directly to "partir".',
        praiseReply: 'Bravo! You nailed your first French 1-on-1 conversation.',
      },
    ],
  },
  zh: {
    lang: 'zh',
    title: 'Mandarin 1-on-1 Teacher (ZH-CN)',
    intro:
      'Welcome! Mandarin has zero verb conjugations. I will explain one clear slot pattern at a time, speak it aloud, check your reply, and guide you forward.',
    steps: [
      {
        id: 'zh-t1',
        teacherExplain:
          'Mandarin is wonderfully direct: verbs never change ending for I, you, or we. "I" is 我 (wǒ), "want" is 想 (xiǎng), "drink water" is 喝水 (hē shuǐ).',
        promptAsk: 'How do you say: "I want to drink water"?',
        expectedTarget: '我想喝水',
        expectedSubline: 'Wǒ xiǎng hē shuǐ',
        hint: '我 + 想 + 喝水.',
        whyFix: 'Stack the words straight in order: 我 (I) + 想 (want) + 喝 (drink) + 水 (water).',
        praiseReply: '太好了 (tài hǎo le)! Zero verb tables needed.',
      },
      {
        id: 'zh-t2',
        teacherExplain:
          'To make it negative, put 不 (bù) right before 想. Notice how the word order stays completely identical.',
        promptAsk: 'Flip it to say: "I do not want to drink water."',
        expectedTarget: '我不想喝水',
        expectedSubline: 'Wǒ bù xiǎng hē shuǐ',
        hint: 'Put 不 between 我 and 想.',
        whyFix: 'Always negate 想 with 不 (bù), never 没 (méi).',
        praiseReply: '很棒 (hěn bànɡ)! Clean and natural.',
      },
      {
        id: 'zh-t3',
        teacherExplain:
          'Here is a golden rule for Mandarin: time words like "today" (今天 jīntiān) and "tomorrow" (明天 míngtiān) go BEFORE the action verb, not at the end.',
        promptAsk: 'Say: "I am going to the station tomorrow." (去车站 qù chēzhàn)',
        expectedTarget: '我明天去车站',
        expectedSubline: 'Wǒ míngtiān qù chēzhàn',
        hint: '我 + 明天 + 去车站.',
        whyFix: 'Keep 明天 right before 去车站. Do not put it at the end like English.',
        praiseReply: '非常好! You just mastered Mandarin word order.',
      },
      {
        id: 'zh-t4',
        teacherExplain:
          'To turn any statement into a yes/no question, simply add 吗 (ma) to the very end.',
        promptAsk: 'Ask me: "Can you help me?" (你能帮我 nǐ néng bāng wǒ + 吗)',
        expectedTarget: '你能帮我吗',
        expectedSubline: 'Nǐ néng bāng wǒ ma',
        hint: '你能帮我 + 吗.',
        whyFix: 'Never flip the subject and verb in Mandarin questions; just add 吗 at the end.',
        praiseReply: '太棒了! You finished your first 1-on-1 Mandarin conversation.',
      },
    ],
  },
  ko: {
    lang: 'ko',
    title: 'Korean 1-on-1 Teacher (KO-KR)',
    intro:
      'Welcome! Korean puts the verb at the very end of the sentence. I will walk you through one piece at a time in polite Seoul Standard Korean (-요).',
    steps: [
      {
        id: 'ko-t1',
        teacherExplain:
          'In Korean, the thing you act on comes FIRST, and the verb closes the sentence. "Water" is 물 (mul), with object marker 을 -> 물을. "Want to drink" is 마시고 싶어요.',
        promptAsk: 'How do you say: "I want to drink water"?',
        expectedTarget: '물을 마시고 싶어요',
        expectedSubline: 'mureul masigo sipeoyo',
        hint: '물을 + 마시고 싶어요.',
        whyFix: 'Always keep the action verb 마시고 싶어요 at the end of the sentence.',
        praiseReply: '아주 좋아요! You just nailed Korean SOV order.',
      },
      {
        id: 'ko-t2',
        teacherExplain:
          'To say "I am going to..." use a place + 에 (to) + 갈 거예요. "Station" is 역 (yeok), so "to the station" is 역에.',
        promptAsk: 'Say: "Tomorrow I will go to the station." (내일 naeil)',
        expectedTarget: '내일 역에 갈 거예요',
        expectedSubline: 'naeil yeoge gal geoyeyo',
        hint: '내일 + 역에 + 갈 거예요.',
        whyFix: 'Attach 에 directly to 역 to show destination.',
        praiseReply: '완벽해요! That sounds completely natural in Seoul Korean.',
      },
      {
        id: 'ko-t3',
        teacherExplain:
          'For "there is" or "I have", Korean uses 있어요 (isseoyo). The opposite ("there is not") is 없어요 (eopseoyo).',
        promptAsk: 'Say: "I do not have time today." (오늘 oneul, 시간이 sigani)',
        expectedTarget: '오늘 시간이 없어요',
        expectedSubline: 'oneul sigani eopseoyo',
        hint: '오늘 + 시간이 + 없어요.',
        whyFix: 'Pair 시간이 with 없어요 for "have no time".',
        praiseReply: '잘했어요! You completed your first 1-on-1 Korean conversation.',
      },
    ],
  },
};
