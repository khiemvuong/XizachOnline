import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import rawGlitcherData from "./GlitcherData.json";
import type {
  GlitcherGameData,
  GlitcherGlitchRole,
  GlitcherOutcome,
  GlitcherOutcomeReasonCode,
  GlitcherPublicQuestion,
  GlitcherQuestion,
  GlitcherQuestionCategory,
  GlitcherRole,
  GlitcherScene,
  GlitcherSettings,
} from "./GlitcherTypes";

export const GLITCHER_SETTINGS: GlitcherSettings = {
  minPlayers: 4,
  maxPlayers: 8,
  questionsPerRound: 4,
};

const VALID_QUESTION_CATEGORIES = new Set<GlitcherQuestionCategory>([
  "action",
  "ambiguous",
  "clear",
]);

const MIN_NORMAL_ROLES = GLITCHER_SETTINGS.maxPlayers - 2; // 6 roles needed for 8 players (2 glitchers)
const MIN_GLITCH_ROLES = 2;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requireString(
  record: Record<string, unknown>,
  key: string,
  context: string,
): string {
  const value = record[key];
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`${context}.${key} must be a non-empty string`);
  }
  return value;
}

function validateAnswers(
  value: unknown,
  context: string,
): asserts value is Record<string, boolean> | undefined {
  if (value === undefined || value === null) return;
  if (!isRecord(value)) {
    throw new Error(`${context}.answers must be an object`);
  }
  for (const key of Object.keys(value)) {
    if (typeof value[key] !== "boolean") {
      throw new Error(`${context}.answers.${key} must be boolean`);
    }
  }
}

function validateOptionalImage(
  record: Record<string, unknown>,
  context: string,
) {
  if (
    record.image !== undefined &&
    (typeof record.image !== "string" || record.image.trim() === "")
  ) {
    throw new Error(`${context}.image must be a non-empty string when provided`);
  }
}

function validateRole(
  value: unknown,
  context: string,
): asserts value is GlitcherRole | GlitcherGlitchRole {
  if (!isRecord(value)) {
    throw new Error(`${context} must be an object`);
  }

  requireString(value, "id", context);
  requireString(value, "name", context);
  requireString(value, "action", context);
  validateOptionalImage(value, context);
  validateAnswers(value.answers, context);

  if (
    value.shadow_role_id !== undefined &&
    (typeof value.shadow_role_id !== "string" || value.shadow_role_id.trim() === "")
  ) {
    throw new Error(`${context}.shadow_role_id must be a non-empty string when provided`);
  }
}

function validateQuestion(
  value: unknown,
  context: string,
): asserts value is GlitcherQuestion {
  if (!isRecord(value)) {
    throw new Error(`${context} must be an object`);
  }

  requireString(value, "id", context);
  requireString(value, "text", context);

  if (value.category !== undefined) {
    if (
      typeof value.category !== "string" ||
      !VALID_QUESTION_CATEGORIES.has(value.category as GlitcherQuestionCategory)
    ) {
      throw new Error(
        `${context}.category must be one of "action", "ambiguous", or "clear"`,
      );
    }
  }
}

export function validateGlitcherData(
  value: unknown,
): asserts value is GlitcherGameData {
  if (!isRecord(value)) {
    throw new Error("Glitcher data root must be an object");
  }
  if (!isRecord(value.game)) {
    throw new Error("Glitcher data game metadata must be an object");
  }

  requireString(value.game, "id", "game");
  requireString(value.game, "title", "game");
  requireString(value.game, "version", "game");
  requireString(value.game, "language", "game");

  if (!Array.isArray(value.scenes) || value.scenes.length < 1) {
    throw new Error("Glitcher data must contain at least 1 scene");
  }

  const allIds = new Set<string>();
  const slugs = new Set<string>();
  const addUniqueId = (id: string, context: string) => {
    if (allIds.has(id)) throw new Error(`${context} id ${id} is duplicated`);
    allIds.add(id);
  };

  value.scenes.forEach((sceneValue, sceneIndex) => {
    const context = `scenes[${sceneIndex}]`;
    if (!isRecord(sceneValue)) throw new Error(`${context} must be an object`);

    const sceneId = requireString(sceneValue, "id", context);
    const slug = requireString(sceneValue, "slug", context);
    requireString(sceneValue, "title", context);
    requireString(sceneValue, "description", context);
    validateOptionalImage(sceneValue, context);
    addUniqueId(sceneId, context);
    if (slugs.has(slug)) throw new Error(`${context} slug ${slug} is duplicated`);
    slugs.add(slug);

    if (
      !Array.isArray(sceneValue.questions) ||
      sceneValue.questions.length < GLITCHER_SETTINGS.questionsPerRound
    ) {
      throw new Error(
        `${context}.questions must contain at least ${GLITCHER_SETTINGS.questionsPerRound} questions`,
      );
    }
    sceneValue.questions.forEach((questionValue, questionIndex) => {
      const questionContext = `${context}.questions[${questionIndex}]`;
      validateQuestion(questionValue, questionContext);
      addUniqueId(questionValue.id, questionContext);
    });

    if (!Array.isArray(sceneValue.roles) || sceneValue.roles.length < MIN_NORMAL_ROLES) {
      throw new Error(`${context}.roles must contain at least ${MIN_NORMAL_ROLES} roles`);
    }
    sceneValue.roles.forEach((roleValue, roleIndex) => {
      const roleContext = `${context}.roles[${roleIndex}]`;
      validateRole(roleValue, roleContext);
      addUniqueId(roleValue.id, roleContext);
    });

    if (!isRecord(sceneValue.glitch_scene)) {
      throw new Error(`${context}.glitch_scene must be an object`);
    }
    requireString(sceneValue.glitch_scene, "title", `${context}.glitch_scene`);
    requireString(sceneValue.glitch_scene, "description", `${context}.glitch_scene`);
    validateOptionalImage(sceneValue.glitch_scene, `${context}.glitch_scene`);

    const glitchRoles = sceneValue.glitch_scene.roles;
    if (!Array.isArray(glitchRoles) || glitchRoles.length < MIN_GLITCH_ROLES) {
      throw new Error(
        `${context}.glitch_scene.roles must contain at least ${MIN_GLITCH_ROLES} roles`,
      );
    }
    glitchRoles.forEach((roleValue, roleIndex) => {
      const roleContext = `${context}.glitch_scene.roles[${roleIndex}]`;
      validateRole(roleValue, roleContext);
      addUniqueId(roleValue.id, roleContext);
    });
  });
}

const parsedGlitcherData: unknown = rawGlitcherData;
validateGlitcherData(parsedGlitcherData);

export const GLITCHER_GAME_DATA: GlitcherGameData = parsedGlitcherData;
export const GLITCHER_SCENES: GlitcherScene[] = GLITCHER_GAME_DATA.scenes;

const SCENE_BY_ID = new Map(GLITCHER_SCENES.map((scene) => [scene.id, scene]));
const SCENE_NUMBER_BY_ID = new Map(
  GLITCHER_SCENES.map((scene, index) => [scene.id, index + 1]),
);
const IMAGE_EXTENSIONS = [".png", ".webp", ".jpg", ".jpeg"] as const;
const PUBLIC_ROOT = path.join(process.cwd(), "public");

function resolveFirstExistingPublicImage(
  folderRelativeToPublic: string,
  baseNames: readonly string[],
  prefixes: readonly string[] = [],
): string | undefined {
  const folderPath = path.join(PUBLIC_ROOT, folderRelativeToPublic);
  if (!existsSync(folderPath)) return undefined;
  const webFolder = `/${folderRelativeToPublic.replace(/\\/g, "/")}`;

  for (const baseName of baseNames) {
    for (const ext of IMAGE_EXTENSIONS) {
      if (existsSync(path.join(folderPath, `${baseName}${ext}`))) {
        return `${webFolder}/${baseName}${ext}`;
      }
    }
  }

  if (prefixes.length > 0) {
    const entries = readdirSync(folderPath);
    for (const prefix of prefixes) {
      const lowerPrefix = prefix.toLowerCase();
      const matched = entries.find((file) => {
        const lowerFile = file.toLowerCase();
        return (
          (lowerFile.startsWith(`${lowerPrefix}-`) ||
            lowerFile.startsWith(`${lowerPrefix}_`)) &&
          IMAGE_EXTENSIONS.some((ext) => lowerFile.endsWith(ext))
        );
      });
      if (matched) return `${webFolder}/${matched}`;
    }
  }

  return undefined;
}

function getSceneFolder(scene: GlitcherScene): string {
  const num = SCENE_NUMBER_BY_ID.get(scene.id);
  if (num !== undefined) return `glitcher/scene${num}`;
  const match = /S0*(\d+)/i.exec(scene.id);
  return match ? `glitcher/scene${match[1]}` : `glitcher/${scene.slug}`;
}

function resolveExplicitImagePath(explicit?: string): string | undefined {
  const trimmed = explicit?.trim();
  if (!trimmed) return undefined;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const relative = trimmed.replace(/^\/+/, "");
  const fullPath = path.join(PUBLIC_ROOT, relative);
  return existsSync(fullPath) ? `/${relative.replace(/\\/g, "/")}` : undefined;
}

/**
 * Resolves the illustration URL for a scene (or its glitch_scene):
 * 1. Explicit `image` field in GlitcherData.json if it exists on disk (or is an http URL).
 * 2. Auto-discovered file inside `public/glitcher/scene{N}/`
 *    (e.g. `scene-main.webp`, `scene-glitch.webp`, `scene.png`, `TG-S01.png`, etc.).
 */
export function resolveGlitcherSceneImage(
  scene: GlitcherScene,
  isGlitch: boolean,
): string | undefined {
  const explicit = resolveExplicitImagePath(
    isGlitch ? scene.glitch_scene.image : scene.image,
  );
  if (explicit) return explicit;

  const folder = getSceneFolder(scene);
  const candidates = isGlitch
    ? ["scene-glitch", "glitch-scene", "glitch_scene", "glitch", `${scene.id}-glitch`]
    : ["scene-main", "scene", "main-scene", "main", scene.id, scene.slug];

  return resolveFirstExistingPublicImage(folder, candidates);
}

/**
 * Resolves the illustration URL for a role inside a scene:
 * 1. Explicit `role.image` field in GlitcherData.json if it exists on disk (or is an http URL).
 * 2. Auto-discovered file inside `public/glitcher/scene{N}/`
 *    (e.g. `r01-co-dau.webp`, `r01.png`, `g01-pt-phong-gym.webp`, `TG-S01-R01.png`).
 */
export function resolveGlitcherRoleImage(
  scene: GlitcherScene,
  role: GlitcherRole | GlitcherGlitchRole,
  isGlitch: boolean,
): string | undefined {
  const explicit = resolveExplicitImagePath(role.image);
  if (explicit) return explicit;

  const folder = getSceneFolder(scene);
  const roleList = isGlitch ? scene.glitch_scene.roles : scene.roles;
  const roleIndex = roleList.findIndex((candidate) => candidate.id === role.id);
  const oneBased = roleIndex >= 0 ? roleIndex + 1 : 0;
  const padded = String(oneBased).padStart(2, "0");
  const prefix = isGlitch ? "g" : "r";
  const wordPrefix = isGlitch ? "glitch" : "role";

  const candidates = [
    role.id,
    role.id.toLowerCase(),
    ...(oneBased > 0
      ? [
          `${prefix}${padded}`,
          `${prefix.toUpperCase()}${padded}`,
          `${prefix}${oneBased}`,
          `${wordPrefix}${padded}`,
          `${wordPrefix}${oneBased}`,
          `${wordPrefix}-${oneBased}`,
        ]
      : []),
  ];

  const prefixes =
    oneBased > 0
      ? [`${prefix}${padded}`, `${prefix}${oneBased}`, `${wordPrefix}${padded}`, `${wordPrefix}${oneBased}`]
      : [];

  return resolveFirstExistingPublicImage(folder, candidates, prefixes);
}

export function getGlitcherScene(sceneId: string): GlitcherScene | undefined {
  return SCENE_BY_ID.get(sceneId);
}

export function getGlitchCountForPlayers(playerCount: number): 1 | 2 {
  return playerCount >= 7 ? 2 : 1;
}

export function shuffleGlitcherItems<T>(
  values: readonly T[],
  random: () => number = Math.random,
): T[] {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

/**
 * Draws `count` questions (default 4) for a round.
 * When questions include optional `category` tags ("action" | "ambiguous" | "clear"),
 * guarantees at least 1 "clear" question plus variety across "action" and "ambiguous",
 * placing "clear" questions toward the end so tension escalates naturally.
 * Falls back to random selection when data has no categories yet.
 */
export function selectGlitcherQuestions(
  questions: readonly GlitcherQuestion[],
  count: number = GLITCHER_SETTINGS.questionsPerRound,
  random: () => number = Math.random,
): GlitcherPublicQuestion[] {
  const targetCount = Math.min(count, questions.length);
  const hasAnyCategory = questions.some((q) => q.category !== undefined);

  if (!hasAnyCategory) {
    return shuffleGlitcherItems(questions, random)
      .slice(0, targetCount)
      .map((q, index) => ({
        id: `q-${String(index + 1).padStart(2, "0")}`,
        text: q.text,
      }));
  }

  const picked: GlitcherQuestion[] = [];
  const pickedIds = new Set<string>();

  const pickOneFrom = (category: GlitcherQuestionCategory) => {
    const candidates = shuffleGlitcherItems(
      questions.filter((q) => q.category === category && !pickedIds.has(q.id)),
      random,
    );
    if (candidates.length > 0 && picked.length < targetCount) {
      picked.push(candidates[0]);
      pickedIds.add(candidates[0].id);
    }
  };

  // Guarantee at least 1 clear context question, plus 1 action and 1 ambiguous when present
  pickOneFrom("clear");
  pickOneFrom("action");
  pickOneFrom("ambiguous");

  const remaining = shuffleGlitcherItems(
    questions.filter((q) => !pickedIds.has(q.id)),
    random,
  );
  for (const question of remaining) {
    if (picked.length >= targetCount) break;
    picked.push(question);
    pickedIds.add(question.id);
  }

  const nonClear = shuffleGlitcherItems(
    picked.filter((q) => q.category !== "clear"),
    random,
  );
  const clear = shuffleGlitcherItems(
    picked.filter((q) => q.category === "clear"),
    random,
  );
  const ordered = [...nonClear, ...clear];

  return ordered.map((q, index) => ({
    id: `q-${String(index + 1).padStart(2, "0")}`,
    text: q.text,
    category: q.category,
  }));
}

export interface GlitcherOutcomeEvaluation {
  outcome: GlitcherOutcome;
  reasonCode: GlitcherOutcomeReasonCode;
  reason: string;
  suspectUserIds: string[];
  tallies: Array<{
    userId: string;
    votes: number;
    rank: number;
    isGlitch: boolean;
    isSuspect: boolean;
  }>;
}

/**
 * Evaluates win condition using standard competition ranking (1-1-3, 1-2-2-4):
 * - 1 Glitcher (4–6 players): Normal wins iff there is a unique Top 1 player and they are the Glitcher.
 * - 2 Glitchers (7–8 players): Collect all players with votes > 0 and rank <= 2 into Suspect Group.
 *   Normal wins iff suspectGroup.length <= 3 and contains both Glitchers.
 */
export function evaluateGlitcherOutcome(params: {
  seatedUserIds: readonly string[];
  glitchUserIds: readonly string[];
  votesByVoter: Readonly<Record<string, readonly string[]>>;
}): GlitcherOutcomeEvaluation {
  const { seatedUserIds, glitchUserIds, votesByVoter } = params;
  const glitchSet = new Set(glitchUserIds);
  const voteCounts = new Map<string, number>();

  seatedUserIds.forEach((userId) => voteCounts.set(userId, 0));

  for (const targets of Object.values(votesByVoter)) {
    for (const targetId of targets) {
      if (voteCounts.has(targetId)) {
        voteCounts.set(targetId, (voteCounts.get(targetId) ?? 0) + 1);
      }
    }
  }

  const allCounts = seatedUserIds.map((userId) => voteCounts.get(userId) ?? 0);
  const ranked = seatedUserIds
    .map((userId) => {
      const votes = voteCounts.get(userId) ?? 0;
      const rank = 1 + allCounts.filter((otherVotes) => otherVotes > votes).length;
      return { userId, votes, rank };
    })
    .sort((left, right) => right.votes - left.votes || left.rank - right.rank);

  if (glitchUserIds.length <= 1) {
    const top1 = ranked.filter((entry) => entry.votes > 0 && entry.rank === 1);
    const suspectSet = new Set(top1.map((entry) => entry.userId));
    const singleGlitchId = glitchUserIds[0];

    let outcome: GlitcherOutcome;
    let reasonCode: GlitcherOutcomeReasonCode;
    let reason: string;

    if (top1.length === 1 && top1[0].userId === singleGlitchId) {
      outcome = "NORMAL_WIN";
      reasonCode = "CAUGHT_GLITCHER";
      reason = "Cả bàn đã bắt gọn Glitcher ở vị trí Top 1 duy nhất.";
    } else if (top1.length > 1) {
      outcome = "GLITCH_WIN";
      reasonCode = "TOP1_TIE";
      reason = "Đồng hạng Top 1 phiếu bầu — Glitcher thoát hiểm thành công.";
    } else {
      outcome = "GLITCH_WIN";
      reasonCode = "WRONG_TARGET";
      reason = "Cả bàn đã bắn nhầm Người thường ở Top 1.";
    }

    return {
      outcome,
      reasonCode,
      reason,
      suspectUserIds: [...suspectSet],
      tallies: ranked.map((entry) => ({
        ...entry,
        isGlitch: glitchSet.has(entry.userId),
        isSuspect: suspectSet.has(entry.userId),
      })),
    };
  }

  // 2 Glitchers mode (7–8 players)
  const suspects = ranked.filter((entry) => entry.votes > 0 && entry.rank <= 2);
  const suspectSet = new Set(suspects.map((entry) => entry.userId));
  const caughtAllGlitchers = glitchUserIds.every((id) => suspectSet.has(id));

  let outcome: GlitcherOutcome;
  let reasonCode: GlitcherOutcomeReasonCode;
  let reason: string;

  if (suspects.length <= 3 && caughtAllGlitchers) {
    outcome = "NORMAL_WIN";
    reasonCode = "CAUGHT_ALL_GLITCHERS";
    reason = `Nhóm Nghi Phạm gồm ${suspects.length} người và đã bắt trọn cả 2 Glitcher.`;
  } else if (suspects.length >= 4) {
    outcome = "GLITCH_WIN";
    reasonCode = "SUSPECT_GROUP_TOO_LARGE";
    reason = `Nhóm Nghi Phạm đồng hạng tới ${suspects.length} người (quá 3 người) — Glitcher thắng.`;
  } else {
    outcome = "GLITCH_WIN";
    reasonCode = "MISSED_GLITCHER";
    reason = "Nhóm Nghi Phạm chưa gom đủ cả 2 Glitcher — có ít nhất 1 Glitcher lọt lưới.";
  }

  return {
    outcome,
    reasonCode,
    reason,
    suspectUserIds: [...suspectSet],
    tallies: ranked.map((entry) => ({
      ...entry,
      isGlitch: glitchSet.has(entry.userId),
      isSuspect: suspectSet.has(entry.userId),
    })),
  };
}
