/**
 * Script de prueba de sincronización Tracky360.
 *
 * Uso:
 *   node scripts/test-sync.mjs
 *
 * Antes de correr:
 * 1. Crea un usuario en Cognito desde la consola
 * 2. Actualiza EMAIL y PASSWORD abajo
 * 3. Si es primer login, el script maneja el NEW_PASSWORD_REQUIRED challenge
 */

const REGION = 'us-east-1';
const USER_POOL_ID = 'us-east-1_mlUtkJAxP';
const CLIENT_ID = '49208rj2dp5nap9aqth11t584a';
const API_URL = 'https://ojdvdunso7.execute-api.us-east-1.amazonaws.com/prod';

// ─── CAMBIA ESTOS VALORES ─────────────────────────────────────────────────────
const EMAIL = 'adriana_13_19@hotmail.com';       // El email del usuario creado en Cognito
const PASSWORD = 'MiPassword2026!';               // Password temporal o definitivo
const NEW_PASSWORD = 'MiPassword2027!';       // Nuevo password (si es primer login)
// ──────────────────────────────────────────────────────────────────────────────

async function cognitoAuth(email, password) {
  const url = `https://cognito-idp.${REGION}.amazonaws.com/`;

  // Intento de login con SRP simplificado (USER_PASSWORD_AUTH para testing)
  // Nota: En producción se usa SRP, pero para testing usamos InitiateAuth directo
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-amz-json-1.1',
      'X-Amz-Target': 'AWSCognitoIdentityProviderService.InitiateAuth',
    },
    body: JSON.stringify({
      AuthFlow: 'USER_PASSWORD_AUTH',
      ClientId: CLIENT_ID,
      AuthParameters: {
        USERNAME: email,
        PASSWORD: password,
      },
    }),
  });

  const data = await response.json();

  if (data.ChallengeName === 'NEW_PASSWORD_REQUIRED') {
    console.log('⚠️  Primer login — cambiando contraseña...');
    const challengeResponse = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-amz-json-1.1',
        'X-Amz-Target': 'AWSCognitoIdentityProviderService.RespondToAuthChallenge',
      },
      body: JSON.stringify({
        ChallengeName: 'NEW_PASSWORD_REQUIRED',
        ClientId: CLIENT_ID,
        Session: data.Session,
        ChallengeResponses: {
          USERNAME: email,
          NEW_PASSWORD: NEW_PASSWORD,
        },
      }),
    });
    const challengeData = await challengeResponse.json();
    if (challengeData.AuthenticationResult) {
      console.log('✅ Contraseña actualizada exitosamente');
      return challengeData.AuthenticationResult;
    }
    throw new Error(`Error en challenge: ${JSON.stringify(challengeData)}`);
  }

  if (data.AuthenticationResult) {
    return data.AuthenticationResult;
  }

  throw new Error(`Auth failed: ${JSON.stringify(data)}`);
}

async function testPush(idToken) {
  console.log('\n─── TEST: Push (POST /sync/push/grupos) ───');

  const testRecord = {
    id: 'test-grupo-' + Date.now(),
    nombre: 'Grupo Prueba Sync',
    grado: '3°',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const response = await fetch(`${API_URL}/sync/push/grupos`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${idToken}`,
    },
    body: JSON.stringify({ records: [testRecord] }),
  });

  console.log(`   Status: ${response.status}`);
  const body = await response.json();
  console.log(`   Response:`, JSON.stringify(body, null, 2));

  if (response.ok && body.synced?.includes(testRecord.id)) {
    console.log('   ✅ Push exitoso');
  } else {
    console.log('   ❌ Push falló');
  }

  return testRecord;
}

async function testPull(idToken) {
  console.log('\n─── TEST: Pull (GET /sync/pull?since=...) ───');

  const since = new Date(Date.now() - 60000).toISOString(); // último minuto
  const response = await fetch(`${API_URL}/sync/pull?since=${encodeURIComponent(since)}`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${idToken}`,
    },
  });

  console.log(`   Status: ${response.status}`);
  const body = await response.json();

  const totalRecords = Object.values(body).reduce((sum, arr) => sum + arr.length, 0);
  console.log(`   Tablas con datos: ${Object.keys(body).join(', ') || '(ninguna)'}`);
  console.log(`   Total registros: ${totalRecords}`);

  if (response.ok) {
    console.log('   ✅ Pull exitoso');
  } else {
    console.log('   ❌ Pull falló');
  }
}

async function testUnauthorized() {
  console.log('\n─── TEST: Sin token (debe retornar 401) ───');

  const response = await fetch(`${API_URL}/sync/pull?since=2020-01-01`, {
    method: 'GET',
  });

  console.log(`   Status: ${response.status}`);
  if (response.status === 401) {
    console.log('   ✅ Autorización funciona (bloqueó sin token)');
  } else {
    console.log('   ❌ Debería ser 401, recibió', response.status);
  }
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log('╔══════════════════════════════════════════════╗');
  console.log('║   Tracky360 — Test de Sincronización        ║');
  console.log('╚══════════════════════════════════════════════╝\n');

  // Test 1: Sin auth
  await testUnauthorized();

  // Auth
  console.log('\n─── Autenticando con Cognito... ───');
  let authResult;
  try {
    authResult = await cognitoAuth(EMAIL, PASSWORD);
    console.log('   ✅ Autenticación exitosa');
    console.log(`   Token expires in: ${authResult.ExpiresIn}s`);
  } catch (err) {
    console.error('   ❌ Error de autenticación:', err.message);
    console.log('\n   Verifica:');
    console.log('   1. ¿Creaste el usuario en Cognito?');
    console.log('   2. ¿Habilitaste USER_PASSWORD_AUTH en el App Client?');
    console.log('      (Cognito → App client → Edit → Auth flows → ALLOW_USER_PASSWORD_AUTH)');
    process.exit(1);
  }

  const idToken = authResult.IdToken;

  // Test 2: Push
  await testPush(idToken);

  // Test 3: Pull (debe incluir el registro que acabamos de pushear)
  await testPull(idToken);

  console.log('\n══════════════════════════════════════════════');
  console.log('✅ Pruebas completadas');
  console.log('══════════════════════════════════════════════\n');
}

main().catch(err => {
  console.error('Error fatal:', err);
  process.exit(1);
});
