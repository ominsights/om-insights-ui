import { withDb } from '../../../framework/mongo-client';
import type { LegalMatterRunState } from '../support/suite-config';
import { sanitizeForEvidence, writeEvidence } from '../support/evidence';

export async function readMatterNoteLedgerProof(
  state: LegalMatterRunState,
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
  state: LegalMatterRunState,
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
  state: LegalMatterRunState,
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
  state: LegalMatterRunState,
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
