# Tracky360 Backend — AWS SAM

Backend serverless para sincronización offline-first de la PWA.

## Arquitectura

```
Cliente (PWA)
    │
    │ HTTPS + JWT (Cognito)
    ▼
API Gateway (HTTP API)
    │
    ├── POST /sync/push/{tableName} → Lambda (syncPush)
    │       Recibe registros del cliente, los guarda en DynamoDB
    │
    └── GET /sync/pull?since=ISO_DATE → Lambda (syncPull)
            Devuelve registros modificados después de la fecha
    │
    ▼
DynamoDB (single-table design)
    PK: USER#{userId}
    SK: {tableName}#{recordId}
    GSI1: por tabla + updatedAt (para pull eficiente)
```

## Prerrequisitos

- [AWS SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html)
- Node.js 20+
- AWS CLI configurado con credenciales

## Despliegue

```bash
cd infra

# Instalar dependencias de Lambda
cd src && npm install && cd ..

# Build + Deploy
sam build
sam deploy --guided
```

En el primer deploy, SAM te pedirá:
- Stack name: `tracky360-prod`
- Region: `us-east-1`
- Parameter overrides: (Enter para defaults)

## Después del deploy

SAM muestra los Outputs con los valores para tu `.env.local`:

```bash
VITE_API_GATEWAY_URL=https://xxxxx.execute-api.us-east-1.amazonaws.com/prod
VITE_COGNITO_USER_POOL_ID=us-east-1_xxxxx
VITE_COGNITO_CLIENT_ID=xxxxx
VITE_S3_BUCKET=tracky360-uploads-prod-123456789
```

## Diseño DynamoDB (single-table)

| Campo   | Ejemplo                           | Uso                           |
|---------|-----------------------------------|-------------------------------|
| PK      | `USER#abc123`                     | Partition por usuario         |
| SK      | `evaluaciones#eval-uuid`          | Tabla + ID del registro       |
| GSI1PK  | `USER#abc123#TABLE#evaluaciones`  | Pull por tabla específica     |
| GSI1SK  | `2026-07-27T10:00:00.000Z`        | Filtro por fecha (since)      |
| data    | `{ id, nombre, fecha, ... }`      | Registro completo del cliente |

## Escalabilidad

- **DynamoDB PAY_PER_REQUEST**: escala automáticamente, sin provisioning
- **Lambda**: escala a cero cuando no hay requests
- **Costo estimado**: ~$0 para < 1M requests/mes (free tier)
- **Point-in-time recovery**: habilitado para backups automáticos

## Seguridad

- Cognito valida JWT en cada request (API Gateway Authorizer)
- Cada usuario solo accede a sus propios datos (PK = USER#{sub})
- No hay credenciales IAM en el frontend
- CORS configurado en API Gateway
