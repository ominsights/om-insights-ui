import { withDb } from '../../../framework/mongo-client';
import type { LegalMatterRunState } from '../support/suite-config';
import { writeEvidence } from '../support/evidence';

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

export async function readMongoProof(state: LegalMatterRunState, checkpoint: string): Promise<void> {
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
