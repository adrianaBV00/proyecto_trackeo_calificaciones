import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, QueryCommand } from '@aws-sdk/lib-dynamodb';

const client = new DynamoDBClient({});
const ddb = DynamoDBDocumentClient.from(client);
const TABLE_NAME = process.env.TABLE_NAME || 'tracky360-data-prod';

const SYNC_TABLES = [
  'grupos', 'estudiantes', 'temas', 'evaluaciones',
  'calificaciones', 'asistencias', 'eventosCalendario',
];

const MAX_ITEMS_PER_TABLE = 2000;

/**
 * GET /sync/pull?since=ISO_DATE
 * Devuelve todos los registros del usuario modificados después de `since`.
 * Maneja paginación con LastEvaluatedKey.
 */
export const handler = async (event) => {
  try {
    const userId = event.requestContext?.authorizer?.jwt?.claims?.sub;
    if (!userId) {
      return { statusCode: 401, body: JSON.stringify({ error: 'No autorizado' }) };
    }

    const since = event.queryStringParameters?.since || '1970-01-01T00:00:00.000Z';
    const result = {};

    for (const tableName of SYNC_TABLES) {
      const records = [];
      let lastKey = undefined;

      // Paginate until all records are fetched or limit reached
      do {
        const queryResult = await ddb.send(new QueryCommand({
          TableName: TABLE_NAME,
          IndexName: 'GSI1',
          KeyConditionExpression: 'GSI1PK = :pk AND GSI1SK > :since',
          ExpressionAttributeValues: {
            ':pk': `USER#${userId}#TABLE#${tableName}`,
            ':since': since,
          },
          Limit: 500,
          ExclusiveStartKey: lastKey,
        }));

        const items = (queryResult.Items || []).map(item => item.data);
        records.push(...items);
        lastKey = queryResult.LastEvaluatedKey;
      } while (lastKey && records.length < MAX_ITEMS_PER_TABLE);

      if (records.length > 0) {
        result[tableName] = records;
      }
    }

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(result),
    };
  } catch (error) {
    console.error('SyncPull error:', error);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: 'Error interno del servidor' }),
    };
  }
};
