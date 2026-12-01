import { readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { computeQaSourceProof, digestJson, QA_COMMAND_SPECS, root } from "./qa-proof.mjs";

const update = process.argv.includes("--update");
const updateInventory = process.argv.includes("--update-inventory");
const inventoryOnly = process.argv.includes("--inventory-only") || updateInventory;
const allowProvisional = process.argv.includes("--allow-provisional");
const inventoryPath = path.join(root, "qa", "qa-inventory.json");
const reportPath = path.join(root, "QA-REPORT.json");
const runPath = path.join(root, "qa", "qa-run.json");

async function text(relativePath) {
  return readFile(path.join(root, relativePath), "utf8");
}

function extractCallNames(source, callee) {
  const names = [];
  const pattern = new RegExp(`^\\s*(?:await\\s+)?${callee}\\(\\s*(["'\x60])(.*?)\\1\\s*,`, "gm");
  for (const match of source.matchAll(pattern)) names.push(match[2].replace(/\\([\\"'\x60])/g, "$1"));
  return names;
}

function roadmapTickets(source, prefix) {
  const pattern = new RegExp(`^- \\[([ xX])\\] \\x60(${prefix}-\\d+)\\x60`, "gm");
  return Array.from(source.matchAll(pattern), (match) => ({ id: match[2], checked: match[1].toLowerCase() === "x" }));
}

function roadmapCriteria(source, prefix) {
  const criteria = new Map();
  for (const line of source.split("\n")) {
    const match = line.match(new RegExp(`^\\|\\s*(${prefix}-\\d+)\\s*\\|`));
    if (!match) continue;
    const cells = line
      .split("|")
      .slice(1, -1)
      .map((cell) => cell.trim());
    if (criteria.has(match[1])) throw new Error(`Critère roadmap dupliqué : ${match[1]}`);
    criteria.set(match[1], { title: cells[1], criterion: cells.at(-1) });
  }
  return criteria;
}

function lineCoversTicket(line, ticketId) {
  const [prefix, rawNumber] = ticketId.split("-");
  const number = Number(rawNumber);
  if (new RegExp(`(?:^|[^A-Z0-9])${ticketId}(?:$|[^0-9])`).test(line)) return true;
  const range = new RegExp(`${prefix}-(\\d+)\\s*(?:à|–|—|-)\\s*${prefix}-(\\d+)`, "g");
  for (const match of line.matchAll(range)) {
    if (number >= Number(match[1]) && number <= Number(match[2])) return true;
  }
  return false;
}

function deliveryClaim(source, ticketId) {
  return source.split("\n").find((line) => line.startsWith("|") && lineCoversTicket(line, ticketId)) || null;
}

function stable(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

function performanceSummary(performanceQa) {
  const geometry = performanceQa.geometry || {};
  const stress = performanceQa.benchmark?.stress || [];
  const lastStress = stress.at(-1) || {};
  return {
    budgetsPassed: performanceQa.budgets.every((budget) => budget.passed),
    initialDom: performanceQa.dom.initial,
    initialModules: performanceQa.lazyLoading.initiallyLoaded.length,
    featureStatuses: performanceQa.lazyLoading.featureStatuses,
    workshopDeferred: Boolean(performanceQa.lazyLoading.workshopDeferred),
    workshopStatus: performanceQa.lazyLoading.workshopStatus,
    workshopInitiallyLoaded: Boolean(performanceQa.lazyLoading.workshopInitiallyLoaded),
    storageDeferred: Boolean(performanceQa.lazyLoading.storageDeferred),
    storageStatus: performanceQa.lazyLoading.storageStatus,
    storageInitiallyLoaded: Boolean(performanceQa.lazyLoading.storageInitiallyLoaded),
    geometryInitialStatus: geometry.initialStatus,
    renderP95Ms: lastStress.retainedRender?.p95 ?? null,
    compareP95Ms: performanceQa.benchmark?.comparison?.spatial?.p95 ?? null,
    booleanP95Ms: geometry.boolean?.p95 ?? null,
    offsetP95Ms: geometry.offset?.p95 ?? null,
    vectorScoreP95Ms: geometry.score?.p95 ?? null,
    initialBrotliKiB: Number((performanceQa.payload.initial.brotli / 1024).toFixed(1)),
    workerAndEngineBrotliKiB: Number((performanceQa.payload.geometryWorker.brotli / 1024).toFixed(1)),
    workshopBrotliKiB: Number(((performanceQa.payload.workshop?.brotli ?? 0) / 1024).toFixed(1)),
    standaloneBrotliKiB: Number((performanceQa.payload.standalone.brotli / 1024).toFixed(1)),
    allocationsApprox: geometry.allocationsApprox,
    scoreFallbacks: geometry.fallbacks,
    source: "QA-PERFORMANCE.json",
  };
}

const ticketQaEvidence = {
  "VEC-001": [{ type: "browserTest", name: "Cavalier charge à la demande et valide le corpus géométrique" }],
  "VEC-002": [{ type: "functionalScenario", name: "Version autonome HTTP et file" }],
  "VEC-003": [{ type: "browserTest", name: "Cavalier charge à la demande et valide le corpus géométrique" }],
  "VEC-004": [
    { type: "performanceBudget", name: "Booléen Cavalier" },
    { type: "performanceBudget", name: "Offset Cavalier" },
  ],
  "VEC-101": [{ type: "browserTest", name: "L’aplatisseur adaptatif prend en charge toutes les commandes SVG" }],
  "VEC-102": [
    { type: "browserTest", name: "Chaque arête dérivée conserve son sous-chemin, son segment et son intervalle t" },
  ],
  "VEC-103": [{ type: "browserTest", name: "La normalisation oriente extérieur, trou et îlot selon leur profondeur" }],
  "VEC-104": [{ type: "browserTest", name: "Une polyline Cavalier devient un chemin M/L/A/Z sans Bézier" }],
  "VEC-105": [{ type: "browserTest", name: "Le cache par révision n’invalide que le chemin modifié" }],
  "VEC-106": [
    {
      type: "browserTest",
      name: "L’annulation multicanal termine le Worker, rejoue les autres requêtes et ignore l’ancien",
    },
  ],
  "VEC-201": [
    { type: "browserTest", name: "Les auto-intersections localisent leurs deux segments et paramètres source" },
  ],
  "VEC-202": [
    { type: "browserTest", name: "Le diagnostic de contour fournit gravité, message, recommandation et action" },
  ],
  "VEC-203": [{ type: "browserTest", name: "La proximité continue raffine lignes, quadratiques, cubiques et arcs" }],
  "VEC-204": [{ type: "functionalScenario", name: "Santé du tracé, mesures, aperçu et historique" }],
  "VEC-205": [
    { type: "browserTest", name: "Les mesures de santé exposent aire signée, périmètre, orientation et régions" },
  ],
  "VEC-206": [
    { type: "browserTest", name: "L’inversion d’un anneau conserve la provenance vers le segment source" },
    { type: "functionalScenario", name: "Santé du tracé, mesures, aperçu et historique" },
  ],
  "VEC-301": [{ type: "browserTest", name: "L’IoU vectoriel est déterministe et rejette les topologies hors gate D" }],
  "VEC-302": [{ type: "functionalScenario", name: "Flux éditeur, historique, score et modules différés" }],
  "VEC-303": [{ type: "browserTest", name: "L’IoU vectoriel est déterministe et rejette les topologies hors gate D" }],
  "VEC-304": [{ type: "browserTest", name: "La proximité retrouve la zone éditable d’un segment courbe" }],
  "VEC-305": [{ type: "performanceBudget", name: "Score vectoriel" }],
  "VEC-401": [{ type: "functionalScenario", name: "Booléens Atelier, ordre, aperçu, régions et historique" }],
  "VEC-402": [{ type: "functionalScenario", name: "Booléens Atelier, ordre, aperçu, régions et historique" }],
  "VEC-403": [{ type: "functionalScenario", name: "Booléens Atelier, ordre, aperçu, régions et historique" }],
  "VEC-404": [{ type: "functionalScenario", name: "Booléens Atelier, ordre, aperçu, régions et historique" }],
  "VEC-405": [{ type: "browserTest", name: "Le Worker rattache chaque trou à la plus petite région extérieure" }],
  "VEC-406": [{ type: "browserTest", name: "Deux régions disjointes restent deux extérieurs déterministes" }],
  "VEC-407": [
    { type: "browserTest", name: "Les chemins ouverts et anneaux invalides sont isolés sans résultat partiel" },
  ],
  "VEC-501": [
    { type: "functionalScenario", name: "Offsets Atelier, formes composées, disparition, aperçu ouvert et historique" },
  ],
  "VEC-502": [
    { type: "browserTest", name: "Le Worker décale contours composés et chemins ouverts sans perdre leur topologie" },
  ],
  "VEC-503": [
    { type: "functionalScenario", name: "Offsets Atelier, formes composées, disparition, aperçu ouvert et historique" },
  ],
  "VEC-504": [
    { type: "browserTest", name: "Le Worker décale contours composés et chemins ouverts sans perdre leur topologie" },
  ],
  "VEC-505": [
    { type: "functionalScenario", name: "Offsets Atelier, formes composées, disparition, aperçu ouvert et historique" },
  ],
  "VEC-601": [
    { type: "functionalScenario", name: "Académie vectorielle : intersections, booléens, offsets et recommandations" },
  ],
  "VEC-602": [
    { type: "functionalScenario", name: "Académie vectorielle : intersections, booléens, offsets et recommandations" },
  ],
  "VEC-603": [
    { type: "functionalScenario", name: "Académie vectorielle : intersections, booléens, offsets et recommandations" },
  ],
  "VEC-604": [{ type: "browserTest", name: "Les règles de remplissage distinguent sens, parité et fermeture" }],
  "VEC-605": [{ type: "functionalScenario", name: "Coaching après répétition d’un même écart" }],
  "VEC-606": [
    { type: "browserTest", name: "Le glossaire indexe les termes des diagnostics et opérations constructives" },
  ],
  "VEC-701": [
    {
      type: "browserTest",
      name: "Le fuzz reproductible traverse import, flatten, opérations Worker et SVG sans valeur non finie",
    },
  ],
  "VEC-702": [
    { type: "functionalScenario", name: "Géométrie identique en modes précis, auto et économie sur desktop et mobile" },
    { type: "functionalScenario", name: "Version autonome HTTP et file" },
    { type: "visualReference", name: "desktop-performance-precise.png" },
    { type: "visualReference", name: "desktop-performance-auto.png" },
    { type: "visualReference", name: "desktop-performance-economy.png" },
  ],
  "VEC-703": [{ type: "functionalScenario", name: "Accessibilité WCAG des laboratoires et contrôles constructifs" }],
  "VEC-704": [
    { type: "performanceBudget", name: "Atelier différé" },
    { type: "performanceBudget", name: "Stockage différé" },
    { type: "performanceBudget", name: "Transfert initial structuré" },
    { type: "performanceBudget", name: "Standalone complet" },
  ],
  "VEC-705": [{ type: "functionalScenario", name: "Version autonome HTTP et file" }],
  "PED-001": [{ type: "functionalScenario", name: "Cours mobile sans contrôle tronqué" }],
  "PED-002": [
    { type: "functionalScenario", name: "Le cours zoome, recadre, déplace un point au clavier et masque la théorie" },
  ],
  "PED-003": [
    { type: "functionalScenario", name: "Le cours zoome, recadre, déplace un point au clavier et masque la théorie" },
  ],
  "PED-004": [
    { type: "functionalScenario", name: "Le cours zoome, recadre, déplace un point au clavier et masque la théorie" },
  ],
  "PED-101": [{ type: "browserTest", name: "Le trou pédagogique vient de la règle de fill, pas du trait" }],
  "PED-102": [{ type: "browserTest", name: "L’alignement du trait se verrouille hors Figma fermé" }],
  "PED-103": [{ type: "browserTest", name: "Le winding et l’îlot restent lisibles sans interface" }],
  "PED-104": [{ type: "browserTest", name: "Le réseau Figma distingue couronne, trou, lobe et chevauchement" }],
  "PED-105": [
    { type: "visualReference", name: "desktop-figma-region-preview.png" },
    { type: "functionalScenario", name: "Santé du tracé, mesures, aperçu et historique" },
  ],
  "PED-106": [
    { type: "browserTest", name: "Le glossaire indexe les termes des diagnostics et opérations constructives" },
  ],
  "PED-201": [{ type: "browserTest", name: "L’arrangement Shape Builder distingue trois cellules adjacentes" }],
  "PED-202": [{ type: "browserTest", name: "Le comparateur aligne Pathfinder, Figma, Affinity et Shape Builder" }],
  "PED-203": [{ type: "browserTest", name: "Join, Unite et Merge portent sur trois couches distinctes" }],
  "PED-204": [{ type: "browserTest", name: "Le même trou se lit en Shape Builder, nonzero et régions Figma" }],
  "PED-301": [{ type: "browserTest", name: "Le chapitre Miroirs montre Sharp, Smooth et Smart comme assistance" }],
  "PED-302": [
    { type: "browserTest", name: "Insérer un nœud à t ne change pas la courbe à la tolérance d’aplatissement" },
  ],
  "PED-303": [{ type: "browserTest", name: "Élever une quadratique en cubique conserve la courbe" }],
  "PED-304": [{ type: "browserTest", name: "Une subdivision De Casteljau est G2 ; un nœud C1 local ne l’est pas" }],
  "PED-305": [
    { type: "functionalScenario", name: "Le profil Affinity expose Sharp, Smooth et Smart sans lissage inventé" },
  ],
  "PED-401": [{ type: "browserTest", name: "La progression globale compte trente-huit unités" }],
  "PED-402": [
    { type: "visualReference", name: "desktop-academy-builder-preview.png" },
    { type: "functionalScenario", name: "Académie vectorielle : intersections, booléens, offsets et recommandations" },
  ],
  "PED-403": [{ type: "functionalScenario", name: "Version autonome HTTP et file" }],
};

const [
  packageJson,
  testsSource,
  smokeSource,
  vectorRoadmap,
  pedagogyRoadmap,
  vectorDelivery,
  pedagogyDelivery,
  performanceQa,
  fuzzCorpus,
] = await Promise.all([
  text("package.json").then(JSON.parse),
  text("tests.html"),
  text("qa/smoke.mjs"),
  text("ROADMAP-VECTORIEL.md"),
  text("ROADMAP-PEDAGOGIE.md"),
  text("docs/vector-roadmap-delivery-report.md"),
  text("docs/pedagogy-roadmap-delivery-report.md"),
  text("QA-PERFORMANCE.json").then(JSON.parse),
  text("qa/vector-fuzz-seeds.json").then(JSON.parse),
]);

const browserTests = extractCallNames(testsSource, "test");
const functionalScenarios = extractCallNames(smokeSource, "check");
const visualReferences = (await readdir(path.join(root, "qa", "visual-baselines")))
  .filter((name) => name.endsWith(".png"))
  .sort((a, b) => a.localeCompare(b, "en"));
const vectorTickets = roadmapTickets(vectorRoadmap, "VEC");
const pedagogyTickets = roadmapTickets(pedagogyRoadmap, "PED");
if (
  !browserTests.length ||
  !functionalScenarios.length ||
  !visualReferences.length ||
  !vectorTickets.length ||
  !pedagogyTickets.length
) {
  throw new Error("Inventaire QA ou roadmap vide : extraction interrompue.");
}
const expectedTicketCounts = { vector: 44, pedagogy: 22, total: 66 };
if (vectorTickets.length !== expectedTicketCounts.vector || pedagogyTickets.length !== expectedTicketCounts.pedagogy) {
  throw new Error(
    `Inventaire roadmap incomplet : ${vectorTickets.length} VEC / ${pedagogyTickets.length} PED, attendu 44 / 22.`,
  );
}
const distinctTicketIds = new Set([...vectorTickets, ...pedagogyTickets].map((ticket) => ticket.id));
if (distinctTicketIds.size !== expectedTicketCounts.total)
  throw new Error("Les roadmaps contiennent un identifiant de ticket dupliqué.");

const coverageMinimums = {
  browserTests: 215,
  functionalScenarios: 27,
  visualReferences: 46,
  performanceBudgets: 14,
};
const currentCoverage = {
  browserTests: browserTests.length,
  functionalScenarios: functionalScenarios.length,
  visualReferences: visualReferences.length,
  performanceBudgets: performanceQa.budgets.length,
};
for (const [key, minimum] of Object.entries(coverageMinimums)) {
  if (currentCoverage[key] < minimum)
    throw new Error(`Régression de couverture ${key} : ${currentCoverage[key]} < minimum versionné ${minimum}.`);
}

const inventory = {
  format: "bezier-lab-qa-inventory",
  version: packageJson.version,
  browserTests,
  functionalScenarios,
  visualReferences,
  performanceBudgets: performanceQa.budgets.map((budget) => budget.title),
  coverageMinimums,
  roadmaps: { vector: vectorTickets, pedagogy: pedagogyTickets },
};

const allTickets = [...vectorTickets, ...pedagogyTickets];
const vectorCriteria = roadmapCriteria(vectorRoadmap, "VEC");
const pedagogyCriteria = roadmapCriteria(pedagogyRoadmap, "PED");
const evidenceCollections = {
  browserTest: browserTests,
  functionalScenario: functionalScenarios,
  visualReference: visualReferences,
  performanceBudget: inventory.performanceBudgets,
};
const evidenceErrors = [];
const knownEvidenceIds = Object.keys(ticketQaEvidence);
for (const id of knownEvidenceIds) {
  if (!allTickets.some((ticket) => ticket.id === id))
    evidenceErrors.push(`preuve déclarée pour un ticket absent : ${id}`);
}

const ticketEvidence = Object.fromEntries(
  allTickets.map((ticket) => {
    const isVector = ticket.id.startsWith("VEC-");
    const criterion = (isVector ? vectorCriteria : pedagogyCriteria).get(ticket.id);
    const delivery = deliveryClaim(isVector ? vectorDelivery : pedagogyDelivery, ticket.id);
    const qa = ticketQaEvidence[ticket.id];
    if (!criterion?.criterion) evidenceErrors.push(`${ticket.id} n’a pas de critère de sortie unique dans sa roadmap`);
    if (!delivery) evidenceErrors.push(`${ticket.id} n’est couvert par aucune ligne de la matrice de livraison`);
    if (!qa?.length) evidenceErrors.push(`${ticket.id} n’a pas de preuve QA nommée`);
    for (const proof of qa || []) {
      if (!evidenceCollections[proof.type]?.includes(proof.name))
        evidenceErrors.push(`${ticket.id} référence une preuve absente : ${proof.type} « ${proof.name} »`);
    }
    return [
      ticket.id,
      {
        roadmap: isVector ? "ROADMAP-VECTORIEL.md" : "ROADMAP-PEDAGOGIE.md",
        deliverable: criterion?.title ?? null,
        exitCriterion: criterion?.criterion ?? null,
        deliveryReport: isVector
          ? "docs/vector-roadmap-delivery-report.md"
          : "docs/pedagogy-roadmap-delivery-report.md",
        deliveryClaim: delivery ?? null,
        qa: qa || [],
      },
    ];
  }),
);
if (evidenceErrors.length) throw new Error(`Traçabilité ticket → preuve invalide :\n- ${evidenceErrors.join("\n- ")}`);

if (inventoryOnly) {
  if (updateInventory) {
    await writeFile(inventoryPath, stable(inventory), "utf8");
    console.log(
      `✓ Inventaire QA mis à jour : ${browserTests.length} tests, ${functionalScenarios.length} smokes, ${visualReferences.length} visuels`,
    );
  } else {
    const storedInventory = await readFile(inventoryPath, "utf8").then(JSON.parse);
    if (stable(storedInventory) !== stable(inventory)) {
      console.error("✗ qa/qa-inventory.json ne correspond plus aux tests, visuels ou roadmaps");
      console.error("  Exécuter npm run update:inventory avant la QA complète.");
      process.exitCode = 1;
    } else {
      console.log(`✓ Inventaire et ${allTickets.length} preuves nommées synchronisés`);
    }
  }
} else {
  const execution = await readFile(runPath, "utf8")
    .then(JSON.parse)
    .catch(() => null);
  const sourceProof = await computeQaSourceProof();
  const executionErrors = [];
  if (!execution) executionErrors.push("qa/qa-run.json est absent");
  if (execution?.format !== "bezier-lab-qa-run") executionErrors.push("format de run QA invalide");
  if (execution?.version !== packageJson.version) executionErrors.push("version du run QA obsolète");
  const validStatus = execution?.status === "passed" || (allowProvisional && execution?.status === "provisional");
  if (!validStatus) executionErrors.push(`statut du run QA non publiable : ${execution?.status || "absent"}`);
  if (
    execution?.source?.algorithm !== sourceProof.algorithm ||
    execution?.source?.digest !== sourceProof.digest ||
    execution?.source?.files !== sourceProof.files
  ) {
    executionErrors.push("le hash du run QA ne correspond pas aux sources courantes");
  }
  if (execution?.inventoryDigest !== digestJson(inventory))
    executionErrors.push("le run QA ne correspond pas à l’inventaire courant");
  const expectedCommands = QA_COMMAND_SPECS.map(({ id, executable, args }) => ({
    id,
    executable,
    args: [...args],
    passed: true,
  }));
  const actualCommands =
    execution?.commands?.map(({ id, executable, args, passed }) => ({ id, executable, args, passed })) || [];
  if (
    JSON.stringify(actualCommands) !== JSON.stringify(expectedCommands) ||
    !execution?.summary?.passed ||
    execution?.summary?.failedCommands !== 0 ||
    actualCommands.some((entry) => !entry.passed)
  ) {
    executionErrors.push("le run QA ne prouve pas la réussite de toutes les commandes");
  }
  const resultCommands = {
    browserTests: "functional",
    functionalScenarios: "functional",
    visualReferences: "visual",
    performanceBudgets: "performance",
  };
  for (const [key, commandId] of Object.entries(resultCommands)) {
    const result = execution?.results?.[key];
    const expected = inventory[key].length;
    if (
      result?.expected !== expected ||
      result?.passed !== expected ||
      result?.failed !== 0 ||
      result?.commandId !== commandId
    ) {
      executionErrors.push(`résultat d’exécution incomplet pour ${key}`);
    }
  }
  if (
    !execution?.accessibility?.passed ||
    execution?.accessibility?.commandId !== "functional" ||
    !execution?.distribution?.passed ||
    !execution?.distribution?.standaloneCheck ||
    JSON.stringify(execution?.distribution?.commandIds) !== JSON.stringify(["standalone", "functional"])
  ) {
    executionErrors.push("les preuves accessibilité/distribution du run QA sont incomplètes");
  }
  if (executionErrors.length) {
    throw new Error(
      `Impossible de publier un rapport vert sans QA complète fraîche :\n- ${executionErrors.join("\n- ")}\nExécuter npm run qa.`,
    );
  }

  const executionPassed =
    execution.summary.passed &&
    Object.values(execution.results).every((result) => result.failed === 0 && result.passed === result.expected);
  const report = {
    format: "bezier-lab-qa-report",
    version: packageJson.version,
    runStatus: execution.status,
    generatedAt: execution.generatedAt,
    environment: performanceQa.environment,
    sourceProof: execution.source,
    summary: {
      passed:
        execution.status === "passed" &&
        executionPassed &&
        performanceQa.budgets.every((budget) => budget.passed) &&
        allTickets.every((ticket) => ticket.checked),
      browserTests: { passed: execution.results.browserTests.passed, failed: execution.results.browserTests.failed },
      functionalScenarios: {
        passed: execution.results.functionalScenarios.passed,
        failed: execution.results.functionalScenarios.failed,
      },
      visualReferences: {
        passed: execution.results.visualReferences.passed,
        failed: execution.results.visualReferences.failed,
      },
      performanceBudgets: {
        passed: execution.results.performanceBudgets.passed,
        failed: execution.results.performanceBudgets.failed,
      },
      roadmaps: {
        vector: {
          first: vectorTickets[0].id,
          last: vectorTickets.at(-1).id,
          total: vectorTickets.length,
          unchecked: vectorTickets.filter((ticket) => !ticket.checked).length,
        },
        pedagogy: {
          first: pedagogyTickets[0].id,
          last: pedagogyTickets.at(-1).id,
          total: pedagogyTickets.length,
          unchecked: pedagogyTickets.filter((ticket) => !ticket.checked).length,
        },
      },
    },
    ticketEvidence,
    geometry: {
      canonicalModel: "SVG/Bezier",
      constructiveEngine: performanceQa.geometry.engine,
      constructiveEngineVersion: performanceQa.geometry.version,
      localOnly: true,
      lazy: true,
      workerBacked: true,
      mainThreadInitiallyLoaded: performanceQa.geometry.initiallyLoaded,
      rasterScoreFallbackPreserved: true,
      historyPreserved: true,
    },
    fuzz: {
      generator: fuzzCorpus.generator,
      seeds: fuzzCorpus.seeds.length,
      casesPerSeed: fuzzCorpus.casesPerSeed,
      generatedCases: fuzzCorpus.seeds.length * fuzzCorpus.casesPerSeed,
      reducedRegressions: fuzzCorpus.reducedRegressions.length,
      pipeline: [
        "sanitize-import",
        "flatten",
        "normalize",
        "worker-operation",
        "svg",
        "sanitize-reimport",
        "flatten-twice",
      ],
      finite: true,
      deterministic: true,
      bounded: true,
    },
    performanceModes: {
      modes: ["precise", "auto", "economy"],
      desktopAndMobile: true,
      geometrySignatureInvariant: true,
      standaloneMatrix: ["http/precise", "http/auto", "http/economy", "file/precise", "file/auto", "file/economy"],
    },
    accessibility: {
      target: "WCAG 2.2 AA",
      passed: execution.accessibility.passed,
      verifiedScenarios: execution.accessibility.scenarios,
      keyboard: execution.accessibility.passed,
      focusRestoredAfterWorker: execution.accessibility.passed,
      pressedStates: execution.accessibility.passed,
      busyStates: execution.accessibility.passed,
      liveAnnouncements: execution.accessibility.passed,
      textAlternatives: execution.accessibility.passed,
      overlayPointerBlocking: false,
      contrastChecksPassed: execution.accessibility.passed,
      reflow400PercentPassed: execution.accessibility.passed,
    },
    performance: performanceSummary(performanceQa),
    distribution: {
      passed: execution.distribution.passed,
      verifiedScenarios: execution.distribution.scenarios,
      structuredPassed: execution.distribution.standaloneCheck,
      standaloneHttpPassed: execution.distribution.passed,
      standaloneFilePassed: execution.distribution.passed,
      networkDependencyRequired: false,
      manifestAlgorithm: "SHA-256",
      deterministicBuild: execution.distribution.standaloneCheck,
    },
    commands: {
      build: "npm run build:standalone",
      verification: "npm run qa",
      refreshInventory: "npm run update:inventory",
      refreshReports: "npm run update:reports (après un run QA frais)",
    },
  };

  if (update) {
    await writeFile(inventoryPath, stable(inventory), "utf8");
    await writeFile(reportPath, stable(report), "utf8");
    console.log(
      `✓ QA-REPORT.json dérivé du run ${execution.source.digest.slice(0, 12)}… et de ${allTickets.length} preuves ticket`,
    );
  } else {
    const [storedInventory, storedReport] = await Promise.all([
      readFile(inventoryPath, "utf8").then(JSON.parse),
      readFile(reportPath, "utf8").then(JSON.parse),
    ]);
    const errors = [];
    if (stable(storedInventory) !== stable(inventory))
      errors.push("qa/qa-inventory.json ne correspond plus aux tests, visuels ou roadmaps");
    if (stable(storedReport) !== stable(report))
      errors.push("QA-REPORT.json ne correspond plus au dernier run complet frais");
    if (errors.length) {
      errors.forEach((error) => console.error(`✗ ${error}`));
      console.error("  Exécuter npm run qa pour republier une preuve complète.");
      process.exitCode = 1;
    } else {
      console.log(
        `✓ Rapports synchronisés : run ${execution.source.digest.slice(0, 12)}…, ${allTickets.length} tickets tracés`,
      );
    }
  }
}
