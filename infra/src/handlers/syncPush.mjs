import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, BatchWriteCommand } from '@aws-sdk/lib-dynamodb';

const client = new DynamoDBClient({});
const ddb = DynamoDBDocumentClient.from(client);
const TABLE_NAME = `${process.env.TABLE_PREFIX}-data-${process.env.AWS_LAMBDA_FUNCTION_NAME?.split('-').pop() || 'prod'}`;

/**
 * POST /sync/push/{tableName}
 * Recibe un lote de registros del cliente y los almacena en DynamoDB.
 * Usa diseño single-table con PK = USER#{userId}, SK = {tableName}#{id}
 *
 * Body: { records: [...] }
 * Response: { synced: [ids], conflicts: [ids] }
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
    const conflicts = [];

    // Process in batches of 25 (DynamoDB BatchWrite limit)
    const batches = [];
    for (let i = 0; i < records.length; i += 25) {
      batches.push(records.slice(i, i + 25));
    }

    for (const batch of batches) {
      const writeRequests = [];

      for (const record of batch) {
        // Check for conflicts (optional: compare updatedAt with existing)
        const item = {
          PK: `USER#${userId}`,
          SK: `${tableName}#${record.id}`,
          GSI1PK: `USER#${userId}#TABLE#${tableName}`,
          GSI1SK: record.updatedAt || new Date().toISOString(),
          tableName,
          recordId: record.id,
          data: record,
          updatedAt: record.updatedAt || new Date().toISOString(),
        };

        writeRequests.push({ PutRequest: { Item: item } });
        synced.push(record.id);
      }

      if (writeRequests.length > 0) {
        await ddb.send(new BatchWriteCommand({
          RequestItems: { [TABLE_NAME]: writeRequests },
        }));
      }
    }

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ synced, conflicts }),
    };
  } catch (error) {
    console.error('SyncPush error:', error);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: 'Error interno del servidor' }),
    };
  }
};
