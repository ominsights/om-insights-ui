import type { MatterConfidenceRunState } from './config';
import { sanitizeForEvidence, writeEvidence } from './evidence';
import { withDb } from './mongo-client';

const OWNED_COLLECTIONS = [
  'billing_resource_count_events',
  'billing_resource_counts',
  'businesses',
  'chat_sessions',
  'documents',
  'document_chunks',
  'otp_codes',
  'projects',
  'sessions',
  'users',
  'vertical_legal_action_ledger',
  'vertical_legal_ai_extraction_runs',
  'vertical_legal_change_signals',
  'vertical_legal_court_imports',
  'vertical_legal_matter_ai_summaries',
  'vertical_legal_matter_source_ledger',
  'vertical_legal_matter_timeline',
  'vertical_legal_matters',
  'vertical_legal_readiness_packets',
] as const;

export async function readMongoProof(state: MatterConfidenceRunState, checkpoint: string): Promise<void> {
  await withDb(state, async (db) => {
    const user = await db.collection('users').findOne({ email: state.ownerEmail }, { projection: { password_hash: 0 } });
    const business = await db.collection('businesses').findOne({ business_id: state.businessId });
    const legalMatterCount = await db.collection('vertical_legal_matters').countDocuments({ business_id: state.businessId });
    const collections = await db.listCollections({}, { nameOnly: true }).toArray();
    writeEvidence(checkpoint, 'mongo-snapshot.json', {
      business,
      collections: collections.map((entry) => entry.name).filter((name) => OWNED_COLLECTIONS.includes(name as any)),
      legalMatterCount,
      user,
    });
  });
}

export async function readMatterImportProof(
  state: MatterConfidenceRunState,
  checkpoint: string,
  matterId: string
): Promise<{
  courtSnapshotLedgerCount: number;
  matter: any;
  sourceLedgerCount: number;
  timelineCount: number;
}> {
  return withDb(state, async (db) => {
    const matter = await db.collection('vertical_legal_matters').findOne({
      business_id: state.businessId,
      matter_id: matterId,
    });
    const timelineCount = await db.collection('vertical_legal_matter_timeline').countDocuments({
      business_id: state.businessId,
      matter_id: matterId,
    });
    const sourceLedger = await db
      .collection('vertical_legal_matter_source_ledger')
      .find({ business_id: state.businessId, matter_id: matterId })
      .toArray();
    const courtImports = await db
      .collection('vertical_legal_court_imports')
      .find({ business_id: state.businessId, matter_id: matterId })
      .sort({ created_at: -1 })
      .limit(3)
      .toArray();
    const proof = {
      courtImports,
      courtSnapshotLedgerCount: sourceLedger.filter((entry) => entry.source_type === 'court_snapshot').length,
      matter,
      sourceLedger,
      sourceLedgerCount: sourceLedger.length,
      timelineCount,
    };
    writeEvidence(checkpoint, 'matter-import.mongo.json', sanitizeForEvidence(proof));
    return {
      courtSnapshotLedgerCount: proof.courtSnapshotLedgerCount,
      matter,
      sourceLedgerCount: sourceLedger.length,
      timelineCount,
    };
  });
}

export async function readOverviewTrustProof(
  state: MatterConfidenceRunState,
  checkpoint: string,
  matterId: string
): Promise<{
  activeCourtSnapshotLedgerCount: number;
  activeSourceLedgerCount: number;
  latestTimeline: any;
  matter: any;
}> {
  return withDb(state, async (db) => {
    const matter = await db.collection('vertical_legal_matters').findOne({
      business_id: state.businessId,
      matter_id: matterId,
    });
    const latestTimeline = await db
      .collection('vertical_legal_matter_timeline')
      .find({ business_id: state.businessId, matter_id: matterId })
      .sort({ event_date: -1, created_at: -1 })
      .limit(1)
      .next();
    const activeLedger = await db
      .collection('vertical_legal_matter_source_ledger')
      .find({ business_id: state.businessId, matter_id: matterId, deleted_at: null })
      .toArray();
    const proof = {
      activeCourtSnapshotLedgerCount: activeLedger.filter((entry) => entry.source_type === 'court_snapshot').length,
      activeSourceLedgerCount: activeLedger.length,
      latestTimeline,
      matter,
      sourceLedger: activeLedger,
    };
    writeEvidence(checkpoint, 'overview-trust.mongo.json', sanitizeForEvidence(proof));
    return {
      activeCourtSnapshotLedgerCount: proof.activeCourtSnapshotLedgerCount,
      activeSourceLedgerCount: activeLedger.length,
      latestTimeline,
      matter,
    };
  });
}

export async function readMatterNoteLedgerProof(
  state: MatterConfidenceRunState,
  checkpoint: string,
  matterId: string,
  label: string
): Promise<{
  activeNoteEntry: any;
  latestNoteEntry: any;
  matter: any;
  noteEntries: any[];
}> {
  return withDb(state, async (db) => {
    const matter = await db.collection('vertical_legal_matters').findOne({
      business_id: state.businessId,
      matter_id: matterId,
    });
    const noteEntries = await db
      .collection('vertical_legal_matter_source_ledger')
      .find({ business_id: state.businessId, matter_id: matterId, source_type: 'lawyer_note' })
      .sort({ updated_at: -1 })
      .toArray();
    const proof = {
      activeNoteEntry: noteEntries.find((entry) => !entry.deleted_at) || null,
      latestNoteEntry: noteEntries[0] || null,
      matter,
      noteEntries,
    };
    writeEvidence(checkpoint, `${label}.note-ledger.mongo.json`, sanitizeForEvidence(proof));
    return proof;
  });
}

export async function readDocumentLinkProof(
  state: MatterConfidenceRunState,
  checkpoint: string,
  matterId: string,
  documentId: string,
  label: string
): Promise<{
  activeUploadedDocumentEntries: any[];
  document: any;
  matter: any;
  timelineLinkedEvents: any[];
  uploadedDocumentEntries: any[];
}> {
  return withDb(state, async (db) => {
    const matter = await db.collection('vertical_legal_matters').findOne({
      business_id: state.businessId,
      matter_id: matterId,
    });
    const document = await db.collection('documents').findOne({
      business_id: state.businessId,
      document_id: documentId,
    });
    const uploadedDocumentEntries = await db
      .collection('vertical_legal_matter_source_ledger')
      .find({
        business_id: state.businessId,
        matter_id: matterId,
        source_id: documentId,
        source_type: 'uploaded_document',
      })
      .sort({ updated_at: -1 })
      .toArray();
    const timelineLinkedEvents = await db
      .collection('vertical_legal_matter_timeline')
      .find({
        business_id: state.businessId,
        matter_id: matterId,
        linked_document_ids: documentId,
      })
      .sort({ event_date: -1, created_at: -1 })
      .toArray();
    const proof = {
      activeUploadedDocumentEntries: uploadedDocumentEntries.filter((entry) => !entry.deleted_at),
      document,
      matter,
      timelineLinkedEvents,
      uploadedDocumentEntries,
    };
    writeEvidence(checkpoint, `${label}.document-link.mongo.json`, sanitizeForEvidence(proof));
    return proof;
  });
}

export async function readCourtSyncProof(
  state: MatterConfidenceRunState,
  checkpoint: string,
  matterId: string,
  label: string
): Promise<{
  activeCourtSnapshotEntries: any[];
  changeSignals: any[];
  courtImports: any[];
  deletedCourtSnapshotEntries: any[];
  matter: any;
}> {
  return withDb(state, async (db) => {
    const matter = await db.collection('vertical_legal_matters').findOne({
      business_id: state.businessId,
      matter_id: matterId,
    });
    const courtSnapshotEntries = await db
      .collection('vertical_legal_matter_source_ledger')
      .find({
        business_id: state.businessId,
        matter_id: matterId,
        source_type: 'court_snapshot',
      })
      .sort({ updated_at: -1 })
      .toArray();
    const courtImports = await db
      .collection('vertical_legal_court_imports')
      .find({
        business_id: state.businessId,
        matter_id: matterId,
      })
      .sort({ created_at: -1 })
      .limit(5)
      .toArray();
    const changeSignals = await db
      .collection('vertical_legal_change_signals')
      .find({
        business_id: state.businessId,
        matter_id: matterId,
      })
      .sort({ detected_at: -1, created_at: -1 })
      .toArray();
    const proof = {
      activeCourtSnapshotEntries: courtSnapshotEntries.filter((entry) => !entry.deleted_at),
      changeSignals,
      courtImports,
      deletedCourtSnapshotEntries: courtSnapshotEntries.filter((entry) => entry.deleted_at),
      matter,
    };
    writeEvidence(checkpoint, `${label}.court-sync.mongo.json`, sanitizeForEvidence(proof));
    return proof;
  });
}

export async function readMatterIntelligenceProof(
  state: MatterConfidenceRunState,
  checkpoint: string,
  matterId: string,
  label: string
): Promise<{
  activeSourceLedger: any[];
  latestSummary: any;
  matter: any;
  summaries: any[];
}> {
  return withDb(state, async (db) => {
    const matter = await db.collection('vertical_legal_matters').findOne({
      business_id: state.businessId,
      matter_id: matterId,
    });
    const activeSourceLedger = await db
      .collection('vertical_legal_matter_source_ledger')
      .find({
        business_id: state.businessId,
        matter_id: matterId,
        deleted_at: null,
      })
      .sort({ updated_at: -1 })
      .toArray();
    const summaries = await db
      .collection('vertical_legal_matter_ai_summaries')
      .find({
        business_id: state.businessId,
        matter_id: matterId,
      })
      .sort({ created_at: -1, updated_at: -1 })
      .limit(5)
      .toArray();
    const proof = {
      activeSourceLedger,
      latestSummary: summaries[0] || null,
      matter,
      summaries,
    };
    writeEvidence(checkpoint, `${label}.intelligence.mongo.json`, sanitizeForEvidence(proof));
    return proof;
  });
}

export async function readScopedChatProof(
  state: MatterConfidenceRunState,
  checkpoint: string,
  sessionId: string,
  label: string
): Promise<{
  session: any;
}> {
  return withDb(state, async (db) => {
    const session = await db.collection('chat_sessions').findOne({
      business_id: state.businessId,
      session_id: sessionId,
      user_id: state.userId,
    });
    const proof = { session };
    writeEvidence(checkpoint, `${label}.chat-session.mongo.json`, sanitizeForEvidence(proof));
    return proof;
  });
}

export async function readMatterStateFilterProof(
  state: MatterConfidenceRunState,
  checkpoint: string,
  matterIds: string[],
  label: string
): Promise<{
  activeMatterCount: number;
  disposedMatterCount: number;
  inactiveMatterCount: number;
  matters: any[];
  stayedMatterCount: number;
}> {
  return withDb(state, async (db) => {
    const matterFilter = {
      business_id: state.businessId,
      matter_id: { $in: matterIds },
    };
    const matters = await db
      .collection('vertical_legal_matters')
      .find(matterFilter)
      .sort({ created_at: 1 })
      .toArray();
    const proof = {
      activeMatterCount: await db.collection('vertical_legal_matters').countDocuments({
        business_id: state.businessId,
        is_active: true,
        status: 'active',
      }),
      disposedMatterCount: await db.collection('vertical_legal_matters').countDocuments({
        business_id: state.businessId,
        is_active: true,
        status: 'disposed',
      }),
      inactiveMatterCount: await db.collection('vertical_legal_matters').countDocuments({
        business_id: state.businessId,
        is_active: false,
      }),
      matters,
      stayedMatterCount: await db.collection('vertical_legal_matters').countDocuments({
        business_id: state.businessId,
        is_active: true,
        status: 'stayed',
      }),
    };
    writeEvidence(checkpoint, `${label}.matter-state-filters.mongo.json`, sanitizeForEvidence(proof));
    return proof;
  });
}
