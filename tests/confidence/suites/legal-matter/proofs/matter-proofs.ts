import { withDb } from '../../../framework/mongo-client';
import type { LegalMatterRunState } from '../support/suite-config';
import { sanitizeForEvidence, writeEvidence } from '../support/evidence';

export async function readMatterImportProof(
  state: LegalMatterRunState,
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
  state: LegalMatterRunState,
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

export async function readMatterStateFilterProof(
  state: LegalMatterRunState,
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
