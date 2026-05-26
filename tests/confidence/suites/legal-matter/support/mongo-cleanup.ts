import type { Collection, Db } from 'mongodb';
import { withDb } from '../../../framework/mongo-client';
import type { LegalMatterConfidenceConfig, LegalMatterRunState } from './suite-config';
import { sanitizeForEvidence, writeEvidence } from './evidence';

export async function cleanupRunData(config: LegalMatterConfidenceConfig | LegalMatterRunState): Promise<void> {
  await withDb(config, async (db) => {
    const businessIds = await businessIdsForRun(db, config);
    const matterIds = await matterIdsForBusinesses(db, businessIds);
    const userIds = await userIdsForRun(db, config);

    await deleteIfExists(db.collection('billing_resource_count_events'), { business_id: { $in: businessIds } });
    await deleteIfExists(db.collection('billing_resource_counts'), { business_id: { $in: businessIds } });
    await deleteIfExists(db.collection('vertical_legal_matter_source_ledger'), {
      $or: [{ business_id: { $in: businessIds } }, { matter_id: { $in: matterIds } }],
    });
    await deleteIfExists(db.collection('vertical_legal_matter_ai_summaries'), { business_id: { $in: businessIds } });
    await deleteIfExists(db.collection('vertical_legal_readiness_packets'), { business_id: { $in: businessIds } });
    await deleteIfExists(db.collection('vertical_legal_ai_extraction_runs'), { business_id: { $in: businessIds } });
    await deleteIfExists(db.collection('vertical_legal_action_ledger'), { business_id: { $in: businessIds } });
    await deleteIfExists(db.collection('vertical_legal_change_signals'), { business_id: { $in: businessIds } });
    await deleteIfExists(db.collection('vertical_legal_matter_timeline'), { business_id: { $in: businessIds } });
    await deleteIfExists(db.collection('vertical_legal_court_imports'), { business_id: { $in: businessIds } });
    await deleteIfExists(db.collection('vertical_legal_matters'), { business_id: { $in: businessIds } });
    await deleteIfExists(db.collection('document_chunks'), { business_id: { $in: businessIds } });
    await deleteIfExists(db.collection('documents'), { business_id: { $in: businessIds } });
    await deleteIfExists(db.collection('projects'), { business_id: { $in: businessIds } });
    await deleteIfExists(db.collection('chat_sessions'), {
      $or: [{ business_id: { $in: businessIds } }, { user_id: { $in: userIds } }],
    });
    await deleteIfExists(db.collection('sessions'), { user_id: { $in: userIds } });
    await deleteIfExists(db.collection('otp_codes'), { $or: [{ phone: config.ownerEmail }, { user_id: { $in: userIds } }] });
    await deleteIfExists(db.collection('businesses'), {
      $or: [{ business_id: { $in: businessIds } }, { business_name: config.qaBusinessName }, { owner_email: config.ownerEmail }],
    });
    await deleteIfExists(db.collection('users'), { email: config.ownerEmail });
  });
}

export async function assertNoRunDataRemains(state: LegalMatterRunState, checkpoint: string): Promise<void> {
  await withDb(state, async (db) => {
    const remaining = {
      billingResourceCountEvents: await db.collection('billing_resource_count_events').countDocuments({
        business_id: state.businessId,
      }),
      billingResourceCounts: await db.collection('billing_resource_counts').countDocuments({ business_id: state.businessId }),
      businesses: await db.collection('businesses').countDocuments({ business_name: state.qaBusinessName }),
      chatSessions: await db.collection('chat_sessions').countDocuments({
        $or: [{ business_id: state.businessId }, { user_id: state.userId }],
      }),
      matters: await db.collection('vertical_legal_matters').countDocuments({ business_id: state.businessId }),
      users: await db.collection('users').countDocuments({ email: state.ownerEmail }),
    };
    writeEvidence(checkpoint, 'cleanup-proof.mongo.json', sanitizeForEvidence(remaining));
    if (Object.values(remaining).some((count) => count > 0)) {
      throw new Error(`Run data cleanup left documents behind: ${JSON.stringify(remaining)}`);
    }
  });
}

async function businessIdsForRun(db: Db, config: Pick<LegalMatterConfidenceConfig, 'ownerEmail' | 'qaBusinessName'>): Promise<string[]> {
  const users = await db
    .collection('users')
    .find({ email: config.ownerEmail }, { projection: { business_id: 1 } })
    .toArray();
  const businesses = await db
    .collection('businesses')
    .find({
      $or: [
        { business_name: config.qaBusinessName },
        { owner_email: config.ownerEmail },
        { business_id: { $in: users.map((user) => user.business_id).filter(Boolean) } },
      ],
    })
    .project({ business_id: 1, _id: 1 })
    .toArray();
  return [
    ...new Set([
      ...candidateBusinessIds(config),
      ...users.map((user) => user.business_id).filter(Boolean),
      ...businesses.map((business) => business.business_id || business._id).filter(Boolean),
    ]),
  ].map(String);
}

function candidateBusinessIds(config: Pick<LegalMatterConfidenceConfig, 'qaBusinessName'>): string[] {
  return [
    businessIdForRegistration(config.qaBusinessName, 'Pune'),
    'lmc_legal_qa_lmc_202_pun_001',
  ].filter(Boolean);
}

function businessIdForRegistration(businessName: string, city: string): string {
  const nameSlug = slugifyLikeRegistration(businessName).slice(0, 20);
  const citySlug = slugifyLikeRegistration(city).slice(0, 3);
  return `${nameSlug}_${citySlug}_001`;
}

function slugifyLikeRegistration(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

async function matterIdsForBusinesses(db: Db, businessIds: string[]): Promise<string[]> {
  if (businessIds.length === 0) {
    return [];
  }
  const matters = await db
    .collection('vertical_legal_matters')
    .find({ business_id: { $in: businessIds } }, { projection: { matter_id: 1 } })
    .toArray();
  return [...new Set(matters.map((matter) => matter.matter_id).filter(Boolean))].map(String);
}

async function userIdsForRun(db: Db, config: Pick<LegalMatterConfidenceConfig, 'ownerEmail'>): Promise<string[]> {
  const users = await db
    .collection('users')
    .find({ email: config.ownerEmail }, { projection: { user_id: 1, _id: 1 } })
    .toArray();
  return [...new Set(users.map((user) => user.user_id || user._id).filter(Boolean))].map(String);
}

async function deleteIfExists(collection: Collection, filter: Record<string, any>): Promise<void> {
  try {
    await collection.deleteMany(filter);
  } catch (error: any) {
    if (!/ns not found|Collection .* does not exist/i.test(String(error?.message || error))) {
      throw error;
    }
  }
}
