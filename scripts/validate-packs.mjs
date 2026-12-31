import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const VALID_MODES = new Set(['recognise', 'build', 'flip', 'transfer']);
const STUB_PATTERNS = [
  { label: 'TODO marker', regex: /\bTODO\b/ },
  { label: 'TBD marker', regex: /\bTBD\b/ },
  { label: 'FIXME marker', regex: /\bFIXME\b/ },
  { label: 'Ellipsis placeholder', regex: /\.\.\./ },
];

export function checkNoStubs(filePath, sourceText) {
  const errors = [];
  for (const { label, regex } of STUB_PATTERNS) {
    if (regex.test(sourceText)) {
      errors.push(`${filePath}: contains forbidden ${label}`);
    }
  }
  return errors;
}

export function validateSpanishDays(days) {
  const errors = [];
  if (!Array.isArray(days)) {
    return ['Spanish days export must be an array'];
  }

  const seenDays = new Set();
  for (const unit of days) {
    if (!unit || typeof unit !== 'object') {
      errors.push('Encountered non-object Spanish day unit');
      continue;
    }
    if (typeof unit.day !== 'number' || unit.day < 1 || unit.day > 60) {
      errors.push(`Invalid day number: ${unit.day}`);
    } else if (seenDays.has(unit.day)) {
      errors.push(`Duplicate Spanish day: ${unit.day}`);
    } else {
      seenDays.add(unit.day);
    }

    const expectedPhase = Math.ceil(unit.day / 10);
    if (unit.phase !== expectedPhase) {
      errors.push(`Day ${unit.day}: expected phase ${expectedPhase}, got ${unit.phase}`);
    }

    for (const field of ['title', 'objective', 'deductionRule']) {
      if (typeof unit[field] !== 'string' || unit[field].trim().length < 6) {
        errors.push(`Day ${unit.day}: missing or too-short ${field}`);
      }
    }

    if (!Array.isArray(unit.frames) || unit.frames.length < 2) {
      errors.push(`Day ${unit.day}: requires at least 2 sentence frames`);
    } else {
      for (const frame of unit.frames) {
        if (!frame.pattern || !frame.meaning || !frame.exampleEs || !frame.exampleEn) {
          errors.push(`Day ${unit.day}: incomplete sentence frame`);
        }
        if (!Array.isArray(frame.slots) || frame.slots.length < 2) {
          errors.push(`Day ${unit.day}: frame "${frame.pattern}" must define at least 2 slots`);
        }
      }
    }

    if (!Array.isArray(unit.prompts) || unit.prompts.length < 4) {
      errors.push(`Day ${unit.day}: requires at least 4 prompts`);
    }
    if (Array.isArray(unit.prompts)) {
      for (const prompt of unit.prompts) {
        if (!prompt.id || !prompt.promptEn || !prompt.targetEs || !prompt.hint) {
          errors.push(`Day ${unit.day}: incomplete prompt (${prompt.id || 'unknown'})`);
        }
        if (!VALID_MODES.has(prompt.mode)) {
          errors.push(`Day ${unit.day}: invalid drill mode "${prompt.mode}"`);
        }
        if (prompt.mode === 'flip' && (!prompt.flipLabel || !prompt.flipTargetEs)) {
          errors.push(`Day ${unit.day}: flip prompt ${prompt.id} must include flipLabel and flipTargetEs`);
        }
      }
    }

    if (!Array.isArray(unit.recyclingTags) || unit.recyclingTags.length === 0) {
      errors.push(`Day ${unit.day}: must include at least 1 recyclingTag`);
    }
  }

  for (let d = 1; d <= 60; d += 1) {
    if (!seenDays.has(d)) {
      errors.push(`Missing Spanish day: ${d}`);
    }
  }

  return errors;
}

export function validateTrilingualSets(sets) {
  const errors = [];
  if (!Array.isArray(sets)) {
    return ['Trilingual sets export must be an array'];
  }
  if (sets.length < 24) {
    errors.push(`Expected at least 24 trilingual sets, found ${sets.length}`);
  }

  const seenIds = new Set();
  for (const item of sets) {
    if (!item || typeof item !== 'object') {
      errors.push('Encountered non-object trilingual set');
      continue;
    }
    if (!item.id || seenIds.has(item.id)) {
      errors.push(`Missing or duplicate trilingual set id: ${item.id}`);
    } else {
      seenIds.add(item.id);
    }

    for (const field of ['category', 'coreMeaning', 'wordOrderNote']) {
      if (typeof item[field] !== 'string' || item[field].trim().length < 4) {
        errors.push(`Trilingual ${item.id}: missing ${field}`);
      }
    }

    if (!item.es?.text || !item.es?.flippedText || !item.es?.grammarNote) {
      errors.push(`Trilingual ${item.id}: incomplete Spanish realization`);
    }
    if (!item.zh?.hanzi || !item.zh?.pinyin || !item.zh?.flippedHanzi || !item.zh?.flippedPinyin) {
      errors.push(`Trilingual ${item.id}: incomplete Mandarin realization (hanzi/pinyin required)`);
    }
    if (!item.ko?.hangul || !item.ko?.romanization || !item.ko?.flippedHangul || !item.ko?.flippedRomanization) {
      errors.push(`Trilingual ${item.id}: incomplete Korean realization (hangul/romanization required)`);
    }

    const modes = new Set((item.drills || []).map((d) => d.mode));
    for (const mode of VALID_MODES) {
      if (!modes.has(mode)) {
        errors.push(`Trilingual ${item.id}: missing "${mode}" drill prompt`);
      }
    }

    if (!Array.isArray(item.interferenceWarnings) || item.interferenceWarnings.length < 1) {
      errors.push(`Trilingual ${item.id}: requires at least 1 interference warning`);
    } else {
      for (const warn of item.interferenceWarnings) {
        if (!warn.pair || !warn.title || !warn.detail) {
          errors.push(`Trilingual ${item.id}: incomplete interference warning`);
        }
      }
    }
  }

  return errors;
}

export async function runValidation(baseDir = ROOT) {
  const errors = [];
  const spanishDir = path.join(baseDir, 'src', 'data', 'courses', 'spanish');
  const trilingualDir = path.join(baseDir, 'src', 'data', 'courses', 'trilingual');

  const allSpanishDays = [];
  for (let p = 1; p <= 6; p += 1) {
    const filePath = path.join(spanishDir, `phase-${p}.ts`);
    if (!fs.existsSync(filePath)) {
      errors.push(`Missing Spanish pack file: src/data/courses/spanish/phase-${p}.ts`);
      continue;
    }
    const raw = fs.readFileSync(filePath, 'utf8');
    errors.push(...checkNoStubs(`src/data/courses/spanish/phase-${p}.ts`, raw));
    const mod = await import(pathToFileURL(filePath).href);
    const exported = mod[`phase${p}Days`];
    if (!Array.isArray(exported)) {
      errors.push(`src/data/courses/spanish/phase-${p}.ts: must export phase${p}Days array`);
      continue;
    }
    allSpanishDays.push(...exported);
  }

  const allTrilingualSets = [];
  for (let k = 1; k <= 3; k += 1) {
    const filePath = path.join(trilingualDir, `sets-${k}.ts`);
    if (!fs.existsSync(filePath)) {
      errors.push(`Missing trilingual pack file: src/data/courses/trilingual/sets-${k}.ts`);
      continue;
    }
    const raw = fs.readFileSync(filePath, 'utf8');
    errors.push(...checkNoStubs(`src/data/courses/trilingual/sets-${k}.ts`, raw));
    const mod = await import(pathToFileURL(filePath).href);
    const exported = mod[`trilingualSets${k}`];
    if (!Array.isArray(exported)) {
      errors.push(`src/data/courses/trilingual/sets-${k}.ts: must export trilingualSets${k} array`);
      continue;
    }
    allTrilingualSets.push(...exported);
  }

  errors.push(...validateSpanishDays(allSpanishDays));
  errors.push(...validateTrilingualSets(allTrilingualSets));

  // Validate French parallel realizations (1:1 with tri-01..tri-30)
  const frFile = path.join(baseDir, 'src', 'data', 'courses', 'french', 'everyday-fr.ts');
  let frenchCount = 0;
  if (!fs.existsSync(frFile)) {
    errors.push('Missing French pack file: src/data/courses/french/everyday-fr.ts');
  } else {
    const rawFr = fs.readFileSync(frFile, 'utf8');
    errors.push(...checkNoStubs('src/data/courses/french/everyday-fr.ts', rawFr));
    const frMod = await import(pathToFileURL(frFile).href);
    const frMap = frMod.frenchBySetId;
    if (!frMap || typeof frMap !== 'object') {
      errors.push('src/data/courses/french/everyday-fr.ts: must export frenchBySetId object');
    } else {
      frenchCount = Object.keys(frMap).length;
      for (const item of allTrilingualSets) {
        const entry = frMap[item.id];
        if (!entry || !entry.text || !entry.flippedText || !entry.pronunciationHint || !entry.interferenceNote) {
          errors.push(`French parallel missing or incomplete for ${item.id}`);
        }
      }
    }
  }

  // Validate beginner-to-everyday scenarios across all 4 languages
  const scFile = path.join(baseDir, 'src', 'data', 'courses', 'everyday-scenarios.ts');
  let scenarioCount = 0;
  if (!fs.existsSync(scFile)) {
    errors.push('Missing scenarios file: src/data/courses/everyday-scenarios.ts');
  } else {
    const rawSc = fs.readFileSync(scFile, 'utf8');
    errors.push(...checkNoStubs('src/data/courses/everyday-scenarios.ts', rawSc));
    const scMod = await import(pathToFileURL(scFile).href);
    const list = scMod.everydayScenarios;
    if (!Array.isArray(list) || list.length < 6) {
      errors.push('src/data/courses/everyday-scenarios.ts: must export at least 6 everyday scenarios');
    } else {
      scenarioCount = list.length;
      for (const sc of list) {
        if (!sc.id || !sc.title || !Array.isArray(sc.turns) || sc.turns.length < 4) {
          errors.push(`Scenario ${sc.id || 'unknown'}: requires title and at least 4 turns`);
          continue;
        }
        for (const turn of sc.turns) {
          for (const key of ['meaningEn', 'es', 'fr', 'zh', 'zhPinyin', 'ko', 'koRom']) {
            if (!turn[key] || typeof turn[key] !== 'string') {
              errors.push(`Scenario ${sc.id}: turn missing ${key}`);
            }
          }
        }
      }
    }
  }

  return {
    ok: errors.length === 0,
    spanishCount: allSpanishDays.length,
    trilingualCount: allTrilingualSets.length,
    frenchCount,
    scenarioCount,
    errors,
  };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = await runValidation(ROOT);
  if (!result.ok) {
    console.error(`Pack validation FAILED (${result.errors.length} issue(s)):`);
    for (const err of result.errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }
  console.log(
    `Pack validation PASSED: ${result.spanishCount} Spanish days, ${result.trilingualCount} parallel sets (ES/ZH/KO), ${result.frenchCount} French parallels, ${result.scenarioCount} everyday scenarios, 0 stubs.`,
  );
}
