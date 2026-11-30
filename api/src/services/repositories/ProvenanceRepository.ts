import type { IDatabaseService } from '../interfaces/IDatabaseService';
import {
  sealEvent,
  type NewProvenanceEvent,
  type ProvenanceEvent,
} from '../domain/provenance';

export interface ProvenanceStore {
  /** Appends to the user's chain. Must run inside a transaction so the chain head cannot fork. */
  append(input: NewProvenanceEvent): Promise<ProvenanceEvent>;
  /** Oldest first. */
  listChain(userId: string): Promise<ProvenanceEvent[]>;
  /** Newest first. */
  listRecent(userId: string, limit: number): Promise<ProvenanceEvent[]>;
}

const COLUMNS = `id, schema_version, event_type, actor, occurred_at, subject_type, subject_id, user_id,
                 predecessor_id, digest, correction_of, details`;

export class ProvenanceRepository implements ProvenanceStore {
  constructor(private readonly db: IDatabaseService) {}

  async append(input: NewProvenanceEvent): Promise<ProvenanceEvent> {
    // Serialises appends per user for the rest of the transaction; the unique predecessor index backs this up.
    await this.db.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [input.userId]);
    const head = await this.db.query<ProvenanceEvent>(
      `SELECT ${COLUMNS} FROM provenance_events WHERE user_id = $1 ORDER BY seq DESC LIMIT 1`,
      [input.userId],
    );
    const event = sealEvent(input, head[0] ?? null);
    await this.db.execute(
      `INSERT INTO provenance_events
         (id, schema_version, event_type, actor, occurred_at, subject_type, subject_id, user_id,
          predecessor_id, digest, correction_of, details)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb)`,
      [
        event.id,
        event.schemaVersion,
        event.eventType,
        event.actor,
        event.occurredAt,
        event.subjectType,
        event.subjectId,
        event.userId,
        event.predecessorId,
        event.digest,
        event.correctionOf,
        JSON.stringify(event.details),
      ],
    );
    return event;
  }

  listChain(userId: string): Promise<ProvenanceEvent[]> {
    return this.db.query<ProvenanceEvent>(
      `SELECT ${COLUMNS} FROM provenance_events WHERE user_id = $1 ORDER BY seq ASC`,
      [userId],
    );
  }

  listRecent(userId: string, limit: number): Promise<ProvenanceEvent[]> {
    return this.db.query<ProvenanceEvent>(
      `SELECT ${COLUMNS} FROM provenance_events WHERE user_id = $1 ORDER BY seq DESC LIMIT $2`,
      [userId, limit],
    );
  }
}
