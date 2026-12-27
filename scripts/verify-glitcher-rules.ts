import assert from "node:assert/strict";
import { createServer } from "node:http";
import { Server as SocketServer } from "socket.io";
import { io as createClient, type Socket } from "socket.io-client";
import {
  GLITCHER_SCENES,
  evaluateGlitcherOutcome,
  getGlitchCountForPlayers,
  resolveGlitcherRoleImage,
  resolveGlitcherSceneImage,
  selectGlitcherQuestions,
  validateGlitcherData,
} from "../server/game/GlitcherData";
import { GlitcherEngine } from "../server/game/GlitcherEngine";
import type {
  GlitcherActionAck,
  GlitcherClientState,
  GlitcherQuestion,
} from "../server/game/GlitcherTypes";

let actionCounter = 0;
function nextActionId() {
  actionCounter += 1;
  return `act-${actionCounter}`;
}

function waitForState(
  socket: Socket,
  predicate: (state: GlitcherClientState) => boolean,
  timeoutMs = 2_500,
): Promise<GlitcherClientState> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off("stateUpdate", onState);
      reject(new Error("Timed out waiting for matching Glitcher stateUpdate"));
    }, timeoutMs);

    const onState = (state: GlitcherClientState) => {
      if (predicate(state)) {
        clearTimeout(timer);
        socket.off("stateUpdate", onState);
        resolve(state);
      }
    };
    socket.on("stateUpdate", onState);
  });
}

function emitWithAck(
  socket: Socket,
  event: string,
  payload: Record<string, unknown> = {},
): Promise<GlitcherActionAck> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Ack timeout for ${event}`)), 2_000);
    socket.emit(
      event,
      { ...payload, actionId: nextActionId() },
      (ack: GlitcherActionAck) => {
        clearTimeout(timer);
        resolve(ack);
      },
    );
  });
}

async function connectClient(url: string): Promise<Socket> {
  const socket = createClient(url, {
    forceNew: true,
    transports: ["websocket"],
  });
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Connect timeout")), 2_000);
    socket.once("connect", () => {
      clearTimeout(timer);
      resolve();
    });
  });
  return socket;
}

function runUnitTests() {
  // 1. Glitch count mapping (4–6 -> 1, 7–8 -> 2)
  assert.equal(getGlitchCountForPlayers(4), 1);
  assert.equal(getGlitchCountForPlayers(6), 1);
  assert.equal(getGlitchCountForPlayers(7), 2);
  assert.equal(getGlitchCountForPlayers(8), 2);

  // 2. Flexible data validator accepts minimal custom data (no shadow_role_id, optional category)
  validateGlitcherData({
    game: { id: "test", title: "Test", version: "2.0.0", language: "vi-VN" },
    scenes: [
      {
        id: "S1",
        slug: "s1",
        title: "True scene",
        description: "Desc",
        questions: [
          { id: "Q1", text: "Action?", category: "action" },
          { id: "Q2", text: "Ambiguous?", category: "ambiguous" },
          { id: "Q3", text: "Clear?", category: "clear" },
          { id: "Q4", text: "Extra?" },
        ],
        roles: Array.from({ length: 6 }, (_, i) => ({
          id: `R${i}`,
          name: `Role ${i}`,
          action: `Action ${i}`,
        })),
        glitch_scene: {
          title: "Glitch scene",
          description: "Glitch desc",
          roles: [
            { id: "GR1", name: "G1", action: "GA1" },
            { id: "GR2", name: "G2", action: "GA2" },
          ],
        },
      },
    ],
  });

  // 2b. Image resolution verifies Scene 1 real assets, safely handles missing files,
  //     and returns undefined without error for scenes without illustrations (Scene 2+)
  const scene1 = GLITCHER_SCENES[0];
  assert.equal(
    resolveGlitcherSceneImage(scene1, false),
    "/glitcher/scene1/scene-main.webp",
  );
  assert.equal(
    resolveGlitcherSceneImage(scene1, true),
    "/glitcher/scene1/scene-glitch.webp",
  );
  for (const role of scene1.roles) {
    assert.ok(
      resolveGlitcherRoleImage(scene1, role, false)?.startsWith("/glitcher/scene1/"),
      `Scene 1 normal role ${role.id} should resolve an existing image`,
    );
  }
  for (const glitchRole of scene1.glitch_scene.roles) {
    assert.ok(
      resolveGlitcherRoleImage(scene1, glitchRole, true)?.startsWith("/glitcher/scene1/"),
      `Scene 1 glitch role ${glitchRole.id} should resolve an existing image`,
    );
  }

  // Non-existent local image path in JSON must NOT leak a broken 404 URL
  const sceneWithMissingExplicitPath = {
    ...GLITCHER_SCENES[1],
    image: "/glitcher/scene99/does-not-exist.webp",
    glitch_scene: {
      ...GLITCHER_SCENES[1].glitch_scene,
      image: "/glitcher/scene99/missing-glitch.webp",
    },
    roles: [
      { ...GLITCHER_SCENES[1].roles[0], image: "/glitcher/scene99/missing-r1.webp" },
      ...GLITCHER_SCENES[1].roles.slice(1),
    ],
  };
  assert.equal(resolveGlitcherSceneImage(sceneWithMissingExplicitPath, false), undefined);
  assert.equal(resolveGlitcherSceneImage(sceneWithMissingExplicitPath, true), undefined);
  assert.equal(
    resolveGlitcherRoleImage(
      sceneWithMissingExplicitPath,
      sceneWithMissingExplicitPath.roles[0],
      false,
    ),
    undefined,
  );

  // All scenes without image folders (Scene 2..N) safely resolve undefined
  for (const sceneWithoutImages of GLITCHER_SCENES.slice(1)) {
    assert.equal(resolveGlitcherSceneImage(sceneWithoutImages, false), undefined);
    assert.equal(resolveGlitcherSceneImage(sceneWithoutImages, true), undefined);
    for (const role of sceneWithoutImages.roles) {
      assert.equal(resolveGlitcherRoleImage(sceneWithoutImages, role, false), undefined);
    }
    for (const gRole of sceneWithoutImages.glitch_scene.roles) {
      assert.equal(resolveGlitcherRoleImage(sceneWithoutImages, gRole, true), undefined);
    }
  }

  // 3. Question drawing with and without categories
  const uncategorized: GlitcherQuestion[] = GLITCHER_SCENES[0].questions;
  const drawnFallback = selectGlitcherQuestions(uncategorized, 4, () => 0.42);
  assert.equal(drawnFallback.length, 4);
  assert.equal(new Set(drawnFallback.map((q) => q.text)).size, 4);

  const categorized: GlitcherQuestion[] = [
    { id: "a1", text: "Action 1", category: "action" },
    { id: "a2", text: "Action 2", category: "action" },
    { id: "m1", text: "Ambiguous 1", category: "ambiguous" },
    { id: "m2", text: "Ambiguous 2", category: "ambiguous" },
    { id: "c1", text: "Clear 1", category: "clear" },
    { id: "c2", text: "Clear 2", category: "clear" },
  ];
  const drawnCat = selectGlitcherQuestions(categorized, 4, () => 0.3);
  assert.equal(drawnCat.length, 4);
  assert.ok(drawnCat.some((q) => q.category === "clear"));
  assert.ok(drawnCat.some((q) => q.category === "action"));
  assert.ok(drawnCat.some((q) => q.category === "ambiguous"));
  assert.equal(drawnCat[drawnCat.length - 1].category, "clear");

  // 4. Win condition — Mode 1 Glitcher (4–6 players)
  const seats4 = ["p1", "p2", "p3", "p4"];

  // Unique top 1 = Glitcher -> NORMAL_WIN
  const m1Win = evaluateGlitcherOutcome({
    seatedUserIds: seats4,
    glitchUserIds: ["p4"],
    votesByVoter: { p1: ["p4"], p2: ["p4"], p3: ["p2"], p4: ["p1"] },
  });
  assert.equal(m1Win.outcome, "NORMAL_WIN");
  assert.equal(m1Win.reasonCode, "CAUGHT_GLITCHER");

  // Top 1 tie (2 vs 2) -> GLITCH_WIN
  const m1Tie = evaluateGlitcherOutcome({
    seatedUserIds: seats4,
    glitchUserIds: ["p4"],
    votesByVoter: { p1: ["p4"], p2: ["p4"], p3: ["p1"], p4: ["p1"] },
  });
  assert.equal(m1Tie.outcome, "GLITCH_WIN");
  assert.equal(m1Tie.reasonCode, "TOP1_TIE");

  // Wrong top 1 -> GLITCH_WIN
  const m1Wrong = evaluateGlitcherOutcome({
    seatedUserIds: seats4,
    glitchUserIds: ["p4"],
    votesByVoter: { p1: ["p2"], p2: ["p3"], p3: ["p2"], p4: ["p2"] },
  });
  assert.equal(m1Wrong.outcome, "GLITCH_WIN");
  assert.equal(m1Wrong.reasonCode, "WRONG_TARGET");

  // 5. Win condition — Mode 2 Glitchers (7–8 players, competition ranking 1-1-3 / 1-2-2-4)
  const seats7 = ["p1", "p2", "p3", "p4", "p5", "p6", "p7"];

  // [4, 4, 3, 1, 1, 1, 0]: p6=4, p7=4 (both rank 1), p1=3 (rank 3!) -> suspects = [p6, p7] (2 people)
  const m2TieTop1Win = evaluateGlitcherOutcome({
    seatedUserIds: seats7,
    glitchUserIds: ["p6", "p7"],
    votesByVoter: {
      p1: ["p6", "p7"],
      p2: ["p6", "p7"],
      p3: ["p6", "p7"],
      p4: ["p6", "p1"],
      p5: ["p7", "p1"],
      p6: ["p1", "p2"],
      p7: ["p3", "p4"],
    },
  });
  assert.equal(m2TieTop1Win.outcome, "NORMAL_WIN");
  assert.equal(m2TieTop1Win.suspectUserIds.length, 2);
  assert.deepEqual(new Set(m2TieTop1Win.suspectUserIds), new Set(["p6", "p7"]));

  // Same [4, 4, 3, ...] distribution, but Glitchers are p6 (4 votes) & p1 (3 votes -> rank 3) -> GLITCH_WIN (MISSED_GLITCHER)
  const m2TieTop1Miss = evaluateGlitcherOutcome({
    seatedUserIds: seats7,
    glitchUserIds: ["p6", "p1"],
    votesByVoter: {
      p1: ["p6", "p7"],
      p2: ["p6", "p7"],
      p3: ["p6", "p7"],
      p4: ["p6", "p1"],
      p5: ["p7", "p1"],
      p6: ["p1", "p2"],
      p7: ["p3", "p4"],
    },
  });
  assert.equal(m2TieTop1Miss.outcome, "GLITCH_WIN");
  assert.equal(m2TieTop1Miss.reasonCode, "MISSED_GLITCHER");

  // [5, 3, 3, 1, 1, 1, 0] (1-2-2-4): 3 suspects containing both Glitchers -> NORMAL_WIN
  const m2ThreeSuspectsWin = evaluateGlitcherOutcome({
    seatedUserIds: seats7,
    glitchUserIds: ["p6", "p7"],
    votesByVoter: {
      p1: ["p6", "p7"],
      p2: ["p6", "p7"],
      p3: ["p6", "p7"],
      p4: ["p6", "p1"],
      p5: ["p6", "p1"],
      p6: ["p1", "p2"],
      p7: ["p3", "p4"],
    },
  });
  assert.equal(m2ThreeSuspectsWin.outcome, "NORMAL_WIN");
  assert.equal(m2ThreeSuspectsWin.suspectUserIds.length, 3);

  // [4, 3, 3, 3, 1, 0, 0] (1-2-2-2-5): 4 suspects (>= 4) -> GLITCH_WIN (SUSPECT_GROUP_TOO_LARGE)
  const m2FourSuspectsLose = evaluateGlitcherOutcome({
    seatedUserIds: seats7,
    glitchUserIds: ["p6", "p7"],
    votesByVoter: {
      p1: ["p6", "p7"],
      p2: ["p6", "p7"],
      p3: ["p6", "p7"],
      p4: ["p6", "p1"],
      p5: ["p1", "p2"],
      p6: ["p1", "p2"],
      p7: ["p2", "p3"],
    },
  });
  assert.equal(m2FourSuspectsLose.outcome, "GLITCH_WIN");
  assert.equal(m2FourSuspectsLose.reasonCode, "SUSPECT_GROUP_TOO_LARGE");
  assert.equal(m2FourSuspectsLose.suspectUserIds.length, 4);

  console.log("Glitcher unit tests passed.");
}

async function runIntegrationTests() {
  const httpServer = createServer();
  const socketServer = new SocketServer(httpServer, { cors: { origin: "*" } });
  const engine = new GlitcherEngine(socketServer);

  await new Promise<void>((resolve) => httpServer.listen(0, "127.0.0.1", resolve));
  const address = httpServer.address();
  assert.ok(address && typeof address === "object");
  const namespaceUrl = `http://127.0.0.1:${address.port}/glitcher`;

  const sockets: Socket[] = [];

  try {
    // ── Scenario A: Full 4-player round (1 Glitcher) ──
    const roomId4 = "510004";
    const host = await connectClient(namespaceUrl);
    sockets.push(host);
    const created = await new Promise<boolean>((resolve) =>
      host.emit("createRoom", roomId4, resolve),
    );
    assert.equal(created, true);

    const clients4: Array<{ socket: Socket; userId: string }> = [
      { socket: host, userId: "u1" },
    ];
    for (let i = 2; i <= 4; i++) {
      const s = await connectClient(namespaceUrl);
      sockets.push(s);
      clients4.push({ socket: s, userId: `u${i}` });
    }

    for (let i = 0; i < clients4.length; i++) {
      const { socket, userId } = clients4[i];
      const joined = waitForState(
        socket,
        (st) => st.players.some((p) => p.userId === userId),
      );
      socket.emit("joinRoom", {
        roomId: roomId4,
        playerName: `Player ${i + 1}`,
        userId,
      });
      await joined;
    }

    // Cannot start before everyone is ready
    const failNotReady = await emitWithAck(host, "startTour");
    assert.equal(failNotReady.ok, false);
    assert.equal(failNotReady.code, "PLAYERS_NOT_READY");

    for (const c of clients4.slice(1)) {
      const ack = await emitWithAck(c.socket, "toggleReady");
      assert.equal(ack.ok, true);
    }

    // Select scene index 0 explicitly so we can verify sequential jump 0 -> 1 from REVEAL
    assert.equal(
      (await emitWithAck(host, "selectScene", { sceneIndex: 0 })).ok,
      true,
    );

    // Start round -> ROLE_REVEAL
    const revealPromises = clients4.map((c) =>
      waitForState(c.socket, (st) => st.state === "ROLE_REVEAL"),
    );
    const startAck = await emitWithAck(host, "startTour");
    assert.equal(startAck.ok, true);
    const roleStates = await Promise.all(revealPromises);

    assert.equal(roleStates[0].glitchCount, 1);
    assert.equal(roleStates[0].votesRequiredPerPlayer, 1);
    assert.equal(roleStates[0].questions.length, 4);

    // Exactly 1 glitch scene title vs 3 normal scene titles
    const sceneTitles = roleStates.map((st) => st.privateCard?.scene.title);
    const titleCounts = new Map<string, number>();
    sceneTitles.forEach((t) => {
      assert.ok(t);
      titleCounts.set(t, (titleCounts.get(t) ?? 0) + 1);
    });
    assert.deepEqual([...titleCounts.values()].sort(), [1, 3]);

    // Toggle Done on u1 twice to verify undo works before 100% done
    assert.equal((await emitWithAck(clients4[0].socket, "confirmRole")).ok, true);
    assert.equal((await emitWithAck(clients4[0].socket, "confirmRole")).ok, true);

    // Now all 4 confirm Done -> auto transition to QUESTIONS
    const questionsPromise = waitForState(
      host,
      (st) => st.state === "QUESTIONS" && st.currentQuestionIndex === 0,
    );
    for (const c of clients4) {
      assert.equal((await emitWithAck(c.socket, "confirmRole")).ok, true);
    }
    const qState = await questionsPromise;
    assert.equal(qState.questions.length, 4);

    // Non-host cannot advance questions or start voting
    const nonHostNext = await emitWithAck(clients4[1].socket, "nextQuestion");
    assert.equal(nonHostNext.ok, false);
    assert.equal(nonHostNext.code, "HOST_ONLY");

    // Host cannot startVoting before Q4
    const earlyVote = await emitWithAck(host, "startVoting");
    assert.equal(earlyVote.ok, false);
    assert.equal(earlyVote.code, "QUESTIONS_NOT_FINISHED");

    // Host steps 0 -> 1 -> 2 -> 1 -> 2 -> 3
    assert.equal((await emitWithAck(host, "nextQuestion")).ok, true);
    assert.equal((await emitWithAck(host, "nextQuestion")).ok, true);
    assert.equal((await emitWithAck(host, "prevQuestion")).ok, true);
    assert.equal((await emitWithAck(host, "nextQuestion")).ok, true);
    const q4Promise = waitForState(
      host,
      (st) => st.state === "QUESTIONS" && st.currentQuestionIndex === 3,
    );
    assert.equal((await emitWithAck(host, "nextQuestion")).ok, true);
    await q4Promise;

    // Host starts voting
    const votingPromise = waitForState(host, (st) => st.state === "VOTING");
    assert.equal((await emitWithAck(host, "startVoting")).ok, true);
    await votingPromise;

    // Self-vote rejected
    const selfVote = await emitWithAck(clients4[0].socket, "submitVote", {
      targetUserIds: ["u1"],
    });
    assert.equal(selfVote.ok, false);
    assert.equal(selfVote.code, "SELF_VOTE_FORBIDDEN");

    // Wrong count (2 targets in 4-player mode) rejected
    const wrongCount = await emitWithAck(clients4[0].socket, "submitVote", {
      targetUserIds: ["u2", "u3"],
    });
    assert.equal(wrongCount.ok, false);
    assert.equal(wrongCount.code, "INVALID_VOTE_COUNT");

    // All 4 submit valid 1-target votes -> auto REVEAL
    const resultPromise = waitForState(host, (st) => st.state === "REVEAL");
    assert.equal(
      (await emitWithAck(clients4[0].socket, "submitVote", { targetUserIds: ["u2"] })).ok,
      true,
    );
    assert.equal(
      (await emitWithAck(clients4[1].socket, "submitVote", { targetUserIds: ["u3"] })).ok,
      true,
    );
    assert.equal(
      (await emitWithAck(clients4[2].socket, "submitVote", { targetUserIds: ["u2"] })).ok,
      true,
    );
    assert.equal(
      (await emitWithAck(clients4[3].socket, "submitVote", { targetUserIds: ["u2"] })).ok,
      true,
    );

    const revealState = await resultPromise;
    assert.ok(revealState.latestReveal);
    assert.equal(revealState.latestReveal.votes.length, 4);
    assert.equal(revealState.latestReveal.glitchUserIds.length, 1);
    assert.equal(revealState.latestReveal.playerRoles.length, 4);

    // Host advances sequentially from scene 0 -> scene 1 directly from REVEAL
    const nextSceneTitle = GLITCHER_SCENES[1]?.title;
    const nextGlitchTitle = GLITCHER_SCENES[1]?.glitch_scene.title;
    const round2Promise = waitForState(
      host,
      (st) => st.state === "ROLE_REVEAL" && st.sceneNumber === 2,
    );
    assert.equal((await emitWithAck(host, "startTour")).ok, true);
    const round2State = await round2Promise;
    assert.ok(
      round2State.privateCard?.scene.title === nextSceneTitle ||
        round2State.privateCard?.scene.title === nextGlitchTitle,
    );
    // Scene 2 has no illustrations yet — privateCard must omit imageUrl cleanly without error
    assert.equal(round2State.privateCard?.scene.imageUrl, undefined);
    assert.equal(round2State.privateCard?.role.imageUrl, undefined);
    assert.ok(round2State.privateCard?.scene.description);
    assert.ok(round2State.privateCard?.role.action);

    // Host returns to Lobby
    const lobbyPromise = waitForState(host, (st) => st.state === "LOBBY");
    assert.equal((await emitWithAck(host, "returnToLobby")).ok, true);
    await lobbyPromise;

    // ── Scenario B: 7-player round (2 Glitchers, 2 distinct votes each) ──
    const roomId7 = "510007";
    const host7 = await connectClient(namespaceUrl);
    sockets.push(host7);
    assert.equal(
      await new Promise<boolean>((resolve) => host7.emit("createRoom", roomId7, resolve)),
      true,
    );

    const clients7: Array<{ socket: Socket; userId: string }> = [
      { socket: host7, userId: "p1" },
    ];
    for (let i = 2; i <= 7; i++) {
      const s = await connectClient(namespaceUrl);
      sockets.push(s);
      clients7.push({ socket: s, userId: `p${i}` });
    }

    for (let i = 0; i < clients7.length; i++) {
      const { socket, userId } = clients7[i];
      const joined = waitForState(
        socket,
        (st) => st.players.some((p) => p.userId === userId),
      );
      socket.emit("joinRoom", {
        roomId: roomId7,
        playerName: `P${i + 1}`,
        userId,
      });
      await joined;
      if (i > 0) {
        assert.equal((await emitWithAck(socket, "toggleReady")).ok, true);
      }
    }

    const r7Role = waitForState(host7, (st) => st.state === "ROLE_REVEAL");
    assert.equal((await emitWithAck(host7, "startTour")).ok, true);
    const st7 = await r7Role;
    assert.equal(st7.glitchCount, 2);
    assert.equal(st7.votesRequiredPerPlayer, 2);

    const r7Q = waitForState(host7, (st) => st.state === "QUESTIONS");
    for (const c of clients7) {
      assert.equal((await emitWithAck(c.socket, "confirmRole")).ok, true);
    }
    await r7Q;

    for (let step = 0; step < 3; step++) {
      assert.equal((await emitWithAck(host7, "nextQuestion")).ok, true);
    }
    const r7Vote = waitForState(host7, (st) => st.state === "VOTING");
    assert.equal((await emitWithAck(host7, "startVoting")).ok, true);
    await r7Vote;

    // Duplicate target rejected
    const dupVote = await emitWithAck(clients7[0].socket, "submitVote", {
      targetUserIds: ["p2", "p2"],
    });
    assert.equal(dupVote.ok, false);
    assert.equal(dupVote.code, "DUPLICATE_VOTE");

    // 1 target rejected
    const oneVote = await emitWithAck(clients7[0].socket, "submitVote", {
      targetUserIds: ["p2"],
    });
    assert.equal(oneVote.ok, false);
    assert.equal(oneVote.code, "INVALID_VOTE_COUNT");

    // All 7 submit 2 distinct non-self votes -> REVEAL
    const r7Reveal = waitForState(host7, (st) => st.state === "REVEAL");
    for (let i = 0; i < clients7.length; i++) {
      const t1 = clients7[(i + 1) % clients7.length].userId;
      const t2 = clients7[(i + 2) % clients7.length].userId;
      const ack = await emitWithAck(clients7[i].socket, "submitVote", {
        targetUserIds: [t1, t2],
      });
      assert.equal(ack.ok, true);
    }
    const reveal7 = await r7Reveal;
    assert.ok(reveal7.latestReveal);
    assert.equal(reveal7.latestReveal.glitchUserIds.length, 2);
    assert.equal(reveal7.latestReveal.votes.length, 7);
    assert.ok(reveal7.latestReveal.votes.every((v) => v.targetUserIds.length === 2));

    // ── Scenario C: Disconnected lobby ghost seats do NOT block new players from reaching 8 online ──
    const roomIdGhost = "510008";
    const ghostHost = await connectClient(namespaceUrl);
    sockets.push(ghostHost);
    assert.equal(
      await new Promise<boolean>((resolve) =>
        ghostHost.emit("createRoom", roomIdGhost, resolve),
      ),
      true,
    );

    const ghostJoined: Socket[] = [];
    for (let i = 1; i <= 8; i++) {
      const s = i === 1 ? ghostHost : await connectClient(namespaceUrl);
      if (i > 1) sockets.push(s);
      ghostJoined.push(s);
      const joined = waitForState(s, (st) =>
        st.players.some((p) => p.userId === `g${i}`),
      );
      s.emit("joinRoom", {
        roomId: roomIdGhost,
        playerName: `G${i}`,
        userId: `g${i}`,
      });
      await joined;
    }

    // Disconnect 3 players in Lobby (leaving 5 online + 3 disconnected ghosts)
    const afterDisconnect = waitForState(
      ghostHost,
      (st) => st.players.filter((p) => p.status === "connected").length === 5,
    );
    ghostJoined[5].disconnect();
    ghostJoined[6].disconnect();
    ghostJoined[7].disconnect();
    await afterDisconnect;

    // 6th online player (g9) MUST be able to join by evicting a disconnected ghost seat
    const newcomer = await connectClient(namespaceUrl);
    sockets.push(newcomer);
    const newcomerJoined = waitForState(newcomer, (st) =>
      st.players.some((p) => p.userId === "g9" && p.status === "connected"),
    );
    newcomer.emit("joinRoom", {
      roomId: roomIdGhost,
      playerName: "G9",
      userId: "g9",
    });
    const stAfterNewcomer = await newcomerJoined;
    assert.equal(
      stAfterNewcomer.players.filter((p) => p.status === "connected").length,
      6,
    );

    console.log("Glitcher Socket.IO integration tests (4p, 7p & ghost-seat eviction) passed.");
  } finally {
    sockets.forEach((s) => s.disconnect());
    engine.dispose();
    socketServer.close();
    httpServer.close();
  }
}

async function main() {
  runUnitTests();
  await runIntegrationTests();
}

main().then(
  () => process.exit(0),
  (error: unknown) => {
    console.error(error);
    process.exit(1);
  },
);
