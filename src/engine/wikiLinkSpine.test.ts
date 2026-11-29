import { describe, expect, it } from "vitest";
import { createBlankMap } from "@/data/funicularShowcaseMap";
import { createWorldShowcaseMap } from "@/data/worldShowcaseMap";
import { formatDmNotesMarkdownKey } from "@/engine/dmNoteMeta";
import {
  buildCompassWikiIndex,
  computeCompassBacklinks,
  getConnectionsNodeRelations,
  parseConnectionsCampaignJson,
  parseWikiToken,
  refactorCompassWikiLinks,
  resolveWikiTarget,
  rewriteWikiLinksInText,
  searchWikiCandidates,
} from "@/engine/wikiLinkSpine";
import { useCampaignSpineStore } from "@/store/campaignSpineStore";
import { useDocumentStore } from "@/store/documentStore";

const SAMPLE_CONNECTIONS_V2 = JSON.stringify({
  version: 2,
  campaignTitle: "Crown of Tro'fraderra",
  canvasTheme: "arcane",
  nodes: [
    {
      id: "node-vaelor",
      type: "entity",
      position: { x: 100, y: 120 },
      data: {
        label: "Lord Vaelor",
        entityType: "NPC",
        aliases: ["The Pale Warden", "Vaelor"],
        tags: ["nobility", "act-2"],
        publicNotes: "Regent stationed near [[Eldermere Keep]] and patron of [[Iron Guild]].",
        dmNotes: "Secretly commands [[Obsidian Vault]] smugglers.",
        isHidden: false,
        dndFields: {
          ancestry: "Half-Elf",
          classOrRole: "Archmage",
          disposition: "Suspicious",
        },
      },
    },
    {
      id: "node-vault-secret",
      type: "entity",
      position: { x: 240, y: 180 },
      data: {
        label: "Obsidian Vault",
        entityType: "Location",
        aliases: ["The Black Cellar"],
        publicNotes: "Hidden relic chamber.",
        dmNotes: "Guarded by clockwork sentinels.",
        isHidden: true,
      },
    },
    {
      id: "node-guild",
      type: "entity",
      position: { x: 340, y: 200 },
      data: {
        label: "Iron Guild",
        entityType: "Organization",
        description: "Legacy v1 description migrated into publicNotes cleanly.",
      },
    },
  ],
  edges: [
    {
      id: "edge-1",
      type: "dndEdge",
      source: "node-vaelor",
      target: "node-guild",
      data: {
        label: "Funds",
        color: "#E5A93C",
        direction: "forward",
        publicNotes: "Monthly gold caravans.",
      },
    },
    {
      id: "edge-secret",
      type: "dndEdge",
      source: "node-vaelor",
      target: "node-vault-secret",
      data: {
        label: "Commands",
        color: "#EF4444",
        direction: "forward",
        isHidden: true,
        dmNotes: "Secret cabal link mentioning [[Eldermere Keep]].",
      },
    },
  ],
  customEntityTypes: [
    { label: "Relic", color: "#F472B6", icon: "gem", archetype: "item" },
  ],
  snapshots: [],
});

describe("Unified Data Spine & [[Wiki-Links]] Engine", () => {
  it("parses [[Target]] and [[Target|Display]] tokens cleanly", () => {
    expect(parseWikiToken("Lord Vaelor")).toEqual({
      targetQuery: "Lord Vaelor",
      displayText: "Lord Vaelor",
    });
    expect(parseWikiToken("Lord Vaelor | The Regent")).toEqual({
      targetQuery: "Lord Vaelor",
      displayText: "The Regent",
    });
    expect(parseWikiToken("Lord Vaelor|")).toEqual({
      targetQuery: "Lord Vaelor",
      displayText: "Lord Vaelor",
    });
  });

  it("ingests DiceChaosConnections CampaignFileV2 JSON cleanly and resolves direct relations with Player View redaction", () => {
    const parsed = parseConnectionsCampaignJson(SAMPLE_CONNECTIONS_V2, "crown.dcc");
    expect(parsed.error).toBeUndefined();
    expect(parsed.snapshot).not.toBeNull();
    const snap = parsed.snapshot!;
    expect(snap.campaignTitle).toBe("Crown of Tro'fraderra");
    expect(snap.nodes.length).toBe(3);
    expect(snap.edges.length).toBe(2);
    // Legacy v1 `description` migrated into `publicNotes`
    expect(snap.nodes.find((n) => n.id === "node-guild")?.publicNotes).toContain("Legacy v1 description");

    // DM View sees both public and hidden edges
    const dmRels = getConnectionsNodeRelations("node-vaelor", snap, true);
    expect(dmRels.length).toBe(2);
    expect(dmRels.some((r) => r.neighborNodeId === "node-vault-secret" && r.directionBadge === "→")).toBe(true);

    // Player View strictly redacts hidden nodes & edges
    const playerRels = getConnectionsNodeRelations("node-vaelor", snap, false);
    expect(playerRels.length).toBe(1);
    expect(playerRels[0].neighborNodeId).toBe("node-guild");

    // Invalid payload fails gracefully
    expect(parseConnectionsCampaignJson("{not-json", "bad.json").snapshot).toBeNull();
    expect(parseConnectionsCampaignJson('{"foo":1}', "empty.json").snapshot).toBeNull();
  });

  it("resolves [[Wiki-Links]] across Maps, DM Notes, World Labels, and Connections entities with strict Player View redaction", () => {
    const worldDoc = createWorldShowcaseMap();
    const battleDoc = createBlankMap("Eldermere Keep.dcmap");
    const dmLayer = battleDoc.layers.find((l) => l.kind === "dm_notes")!;
    dmLayer.dmNotes = [
      {
        id: "note-vault",
        x: 10,
        y: 10,
        badge: "SECRET",
        title: "Sunken Vault Door",
        aliases: ["Vault 7"],
        body: "Key held by [[The Pale Warden]] near [[Obsidian Vault]]. Leads back to [[The Shattered Reach]].",
        readAloud: "An iron arch inscribed with [[Iron Guild]] runes.",
        colorHex: "#A855F7",
        revealedToPlayers: false,
        linkedDocId: worldDoc.id,
      },
      {
        id: "note-plaza",
        x: 14,
        y: 12,
        badge: "LORE",
        title: "Market Obelisk",
        body: "Secret trapdoor under the plinth pointing to [[Vault 7]].",
        readAloud: "Merchants speak of [[Lord Vaelor|the Regent]] here.",
        colorHex: "#60A5FA",
        revealedToPlayers: true,
      },
    ];

    const spine = parseConnectionsCampaignJson(SAMPLE_CONNECTIONS_V2, "crown.dcc").snapshot!;
    const dmIndex = buildCompassWikiIndex([worldDoc, battleDoc], spine, {
      dmViewMode: true,
      activeDocId: battleDoc.id,
    });

    // Resolves Map, DM Note alias, Connections alias, and hidden Connections node in DM View
    expect(resolveWikiTarget("Eldermere Keep", dmIndex, { dmViewMode: true }).target?.kind).toBe("map");
    expect(resolveWikiTarget("Vault 7", dmIndex, { dmViewMode: true }).target?.entityId).toBe("note-vault");
    expect(resolveWikiTarget("The Pale Warden|Warden", dmIndex, { dmViewMode: true })).toMatchObject({
      displayText: "Warden",
      target: { kind: "connections_node", entityId: "node-vaelor" },
    });
    expect(resolveWikiTarget("Obsidian Vault", dmIndex, { dmViewMode: true }).target?.entityId).toBe("node-vault-secret");

    // Autocomplete finds candidates via alias too
    const aliasHits = searchWikiCandidates(dmIndex, "Pale Warden", 5);
    expect(aliasHits[0]?.target.label).toBe("Lord Vaelor");
    expect(aliasHits[0]?.matchedAlias).toBe("The Pale Warden");

    // Player View strictly redacts secret DM notes and hidden Connections entities
    const playerIndex = buildCompassWikiIndex([worldDoc, battleDoc], spine, {
      dmViewMode: false,
      activeDocId: battleDoc.id,
    });
    expect(resolveWikiTarget("Sunken Vault Door", playerIndex, { dmViewMode: false }).target).toBeNull();
    expect(resolveWikiTarget("Obsidian Vault", playerIndex, { dmViewMode: false }).target).toBeNull();
    expect(resolveWikiTarget("Market Obelisk", playerIndex, { dmViewMode: false }).target?.entityId).toBe("note-plaza");
    expect(resolveWikiTarget("Lord Vaelor", playerIndex, { dmViewMode: false }).target?.entityId).toBe("node-vaelor");

    // Incoming Backlinks aggregate Compass DM Notes + Connections nodes, honoring Player View
    const dmBacklinks = computeCompassBacklinks(["Lord Vaelor", "The Pale Warden"], [worldDoc, battleDoc], spine, {
      dmViewMode: true,
      excludeEntityId: "node-vaelor",
    });
    expect(dmBacklinks.some((b) => b.entityId === "note-vault" && b.noteScope === "DM Secret")).toBe(true);
    expect(dmBacklinks.some((b) => b.entityId === "note-plaza" && b.noteScope === "Read-Aloud")).toBe(true);

    const playerBacklinks = computeCompassBacklinks(["Lord Vaelor", "The Pale Warden"], [worldDoc, battleDoc], spine, {
      dmViewMode: false,
      excludeEntityId: "node-vaelor",
    });
    expect(playerBacklinks.some((b) => b.entityId === "note-vault")).toBe(false);
    expect(playerBacklinks.some((b) => b.entityId === "note-plaza" && b.noteScope === "Read-Aloud")).toBe(true);

    // Obsidian-compatible Markdown Key includes Aliases & Linked Map [[Wiki-Link]]
    const md = formatDmNotesMarkdownKey(battleDoc, { documents: [worldDoc, battleDoc] });
    expect(md).toContain("- **Aliases:** Vault 7");
    expect(md).toContain("- **Linked Map:** [[");
    expect(md).toContain("[[The Pale Warden]]");
  });

  it("refactors [[OldName]] and [[OldName|Display]] across documents when renaming maps or entities", () => {
    expect(
      rewriteWikiLinksInText("See [[Old Keep]] and [[Old Keep|the fortress]]", "Old Keep", "Iron Citadel"),
    ).toBe("See [[Iron Citadel]] and [[Iron Citadel|the fortress]]");

    const docA = createBlankMap("Alpha Keep.dcmap");
    const docB = createBlankMap("Beta Crypt.dcmap");
    const lyrB = docB.layers.find((l) => l.kind === "dm_notes")!;
    lyrB.dmNotes = [
      {
        id: "n1",
        x: 5,
        y: 5,
        badge: "NOTE",
        title: "Tunnel Exit",
        body: "Exits beneath [[Alpha Keep]] via [[Alpha Keep|north gate]].",
        colorHex: "#F59E0B",
      },
    ];

    const { documents: refactored, updatedFieldCount } = refactorCompassWikiLinks(
      [docA, docB],
      "Alpha Keep",
      "Obsidian Keep",
    );
    expect(updatedFieldCount).toBe(1);
    expect(refactored[0]).toBe(docA); // Untouched doc preserves referential identity
    expect(refactored[1].layers.find((l) => l.kind === "dm_notes")!.dmNotes![0].body).toBe(
      "Exits beneath [[Obsidian Keep]] via [[Obsidian Keep|north gate]].",
    );

    // Store-level renameDocument triggers automatic [[Wiki-Link]] refactoring across workspace docs
    useDocumentStore.setState((s) => ({
      documents: [...s.documents, docA, docB],
      activeDocId: docB.id,
    }));
    useDocumentStore.getState().renameDocument(docA.id, "Stormspire Keep");
    const freshB = useDocumentStore.getState().documents.find((d) => d.id === docB.id)!;
    expect(freshB.layers.find((l) => l.kind === "dm_notes")!.dmNotes![0].body).toContain(
      "[[Stormspire Keep]]",
    );
  });

  it("persists workspace Connections Spine state cleanly via campaignSpineStore", () => {
    const res = useCampaignSpineStore.getState().importConnectionsJson(SAMPLE_CONNECTIONS_V2, "crown.dcc");
    expect(res.ok).toBe(true);
    expect(res.nodeCount).toBe(3);
    expect(useCampaignSpineStore.getState().connectionsSpine?.campaignTitle).toBe("Crown of Tro'fraderra");

    useCampaignSpineStore.getState().openConnectionsDossier("node-vaelor");
    expect(useCampaignSpineStore.getState().activeDossierNodeId).toBe("node-vaelor");

    useCampaignSpineStore.getState().clearConnectionsSpine();
    expect(useCampaignSpineStore.getState().connectionsSpine).toBeNull();
    expect(useCampaignSpineStore.getState().activeDossierNodeId).toBeNull();
  });
});
