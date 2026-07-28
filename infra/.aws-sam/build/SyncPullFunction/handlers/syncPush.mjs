import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, BatchWriteCommand } from '@aws-sdk/lib-dynamodb';

const client = new DynamoDBClient({});
const ddb = DynamoDBDocumentClient.from(client);
const TABLE_NAME = process.env.TABLE_NAME || 'tracky360-data-prod';

const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 200;

/**
 * POST /sync/push/{tableName}
 * Recibe un lote de registros del cliente y los almacena en DynamoDB.
 * Maneja UnprocessedItems con retry exponential backoff.
 */
export const handler = async (event) => {
  try {
    const userId = event.requestContext?.authorizer?.jwt?.claims?.sub;
    if (!userId) {
      return { statusCode: 401, body: JSON.stringify({ error: 'No autorizado' }) };
    }

    const tableName = event.pathParameters?.tableName;
    if (!tableName) {
      return { statusCode: 400, body: JSON.stringify({ error: 'Tabla requerida' }) };
    }

    const body = JSON.parse(event.body || '{}');
    const records = body.records || [];

    if (records.length === 0) {
      return { statusCode: 200, body: JSON.stringify({ synced: [], conflicts: [] }) };
    }

    const synced = [];
    const failed = [];

    // Process in batches of 25 (DynamoDB BatchWrite limit)
    const batches = [];
    for (let i = 0; i < records.length; i += 25) {
      batches.push(records.slice(i, i + 25));
    }

    for (const batch of batches) {
      const writeRequests = batch.map(record => ({
        PutRequest: {
          Item: {
            PK: `USER#${userId}`,
            SK: `${tableName}#${record.id}`,
            GSI1PK: `USER#${userId}#TABLE#${tableName}`,
            GSI1SK: record.updatedAt || new Date().toISOString(),
            tableName,
            recordId: record.id,
            data: record,
            updatedAt: record.updatedAt || new Date().toISOString(),
          },
        },
      }));

      // Retry loop for UnprocessedItems
      let unprocessed = { [TABLE_NAME]: writeRequests };
      let attempt = 0;

      while (unprocessed[TABLE_NAME]?.length > 0 && attempt < MAX_RETRIES) {
        const result = await ddb.send(new BatchWriteCommand({
          RequestItems: unprocessed,
        }));

        unprocessed = result.UnprocessedItems || {};

        if (unprocessed[TABLE_NAME]?.length > 0) {
          attempt++;
          // Exponential backoff
          await new Promise(resolve => setTimeout(resolve, RETRY_DELAY_MS * Math.pow(2, attempt)));
        }
      }

      // Track results
      const unprocessedIds = (unprocessed[TABLE_NAME] || [])
        .map(req => req.PutRequest?.Item?.recordId)
        .filter(Boolean);

      for (const record of batch) {
        if (unprocessedIds.includes(record.id)) {
          failed.push(record.id);
        } else {
          synced.push(record.id);
        }
      }
    }

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ synced, conflicts: [], failed }),
    };
  } catch (error) {
    console.error('SyncPush error:', error);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: 'Error interno del servidor' }),
    };
  }
};
