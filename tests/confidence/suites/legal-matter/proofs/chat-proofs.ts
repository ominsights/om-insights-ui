import { withDb } from '../../../framework/mongo-client';
import type { LegalMatterRunState } from '../support/suite-config';
import { sanitizeForEvidence, writeEvidence } from '../support/evidence';

export async function readScopedChatProof(
  state: LegalMatterRunState,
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
