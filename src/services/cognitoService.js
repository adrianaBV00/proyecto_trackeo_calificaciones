import { AWS_CONFIG } from './awsConfig.js';

/**
 * Servicio de autenticación con AWS Cognito.
 * Maneja registro, login y refresh de tokens usando la API directa de Cognito
 * (sin SDK pesado — usa fetch con headers X-Amz-Target).
 *
 * Los tokens se almacenan en la sesión local (sesionUsuario.cognitoTokens).
 */

const COGNITO_URL = `https://cognito-idp.${AWS_CONFIG.region}.amazonaws.com/`;

/**
 * Hace una petición a la API de Cognito Identity Provider.
 */
async function cognitoRequest(action, payload) {
  const response = await fetch(COGNITO_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-amz-json-1.1',
      'X-Amz-Target': `AWSCognitoIdentityProviderService.${action}`,
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json();

  if (data.__type || data.message) {
    const errorMsg = data.message || data.__type || 'Error de autenticación';
    throw new Error(translateCognitoError(errorMsg));
  }

  return data;
}

/**
 * Traduce errores de Cognito a mensajes en español amigables.
 */
function translateCognitoError(msg) {
  if (msg.includes('UsernameExistsException')) return 'Este correo ya tiene una cuenta';
  if (msg.includes('NotAuthorizedException')) return 'Correo o contraseña incorrectos';
  if (msg.includes('UserNotFoundException')) return 'Correo o contraseña incorrectos';
  if (msg.includes('InvalidPasswordException')) return 'La contraseña no cumple los requisitos (mínimo 8 caracteres, una mayúscula y un número)';
  if (msg.includes('CodeMismatchException')) return 'Código de verificación incorrecto';
  if (msg.includes('ExpiredCodeException')) return 'El código ha expirado. Solicita uno nuevo.';
  if (msg.includes('LimitExceededException')) return 'Demasiados intentos. Espera unos minutos.';
  if (msg.includes('UserNotConfirmedException')) return 'Confirma tu correo primero (revisa tu bandeja de entrada)';
  return msg;
}

/**
 * Registra un nuevo usuario en Cognito.
 * @param {{ email: string, password: string, nombre: string }} data
 * @returns {Promise<{ userSub: string, confirmed: boolean }>}
 */
export async function cognitoSignUp({ email, password, nombre }) {
  if (!AWS_CONFIG.cognito.clientId) {
    throw new Error('Cognito no configurado');
  }

  const result = await cognitoRequest('SignUp', {
    ClientId: AWS_CONFIG.cognito.clientId,
    Username: email.toLowerCase().trim(),
    Password: password,
    UserAttributes: [
      { Name: 'email', Value: email.toLowerCase().trim() },
      { Name: 'name', Value: nombre.trim() },
    ],
  });

  return {
    userSub: result.UserSub,
    confirmed: result.UserConfirmed || false,
  };
}

/**
 * Confirma el registro con el código enviado por email.
 * @param {{ email: string, code: string }} data
 */
export async function cognitoConfirmSignUp({ email, code }) {
  if (!AWS_CONFIG.cognito.clientId) {
    throw new Error('Cognito no configurado');
  }

  await cognitoRequest('ConfirmSignUp', {
    ClientId: AWS_CONFIG.cognito.clientId,
    Username: email.toLowerCase().trim(),
    ConfirmationCode: code,
  });
}

/**
 * Inicia sesión y obtiene tokens JWT.
 * @param {{ email: string, password: string }} credentials
 * @returns {Promise<{ idToken: string, accessToken: string, refreshToken: string, expiresIn: number }>}
 */
export async function cognitoSignIn({ email, password }) {
  if (!AWS_CONFIG.cognito.clientId) {
    throw new Error('Cognito no configurado');
  }

  const result = await cognitoRequest('InitiateAuth', {
    AuthFlow: 'USER_PASSWORD_AUTH',
    ClientId: AWS_CONFIG.cognito.clientId,
    AuthParameters: {
      USERNAME: email.toLowerCase().trim(),
      PASSWORD: password,
    },
  });

  // Handle NEW_PASSWORD_REQUIRED challenge (first login with temp password)
  if (result.ChallengeName === 'NEW_PASSWORD_REQUIRED') {
    throw new Error('CHANGE_PASSWORD_REQUIRED');
  }

  if (!result.AuthenticationResult) {
    throw new Error('Error al iniciar sesión');
  }

  return {
    idToken: result.AuthenticationResult.IdToken,
    accessToken: result.AuthenticationResult.AccessToken,
    refreshToken: result.AuthenticationResult.RefreshToken,
    expiresIn: result.AuthenticationResult.ExpiresIn,
  };
}

/**
 * Refresca los tokens usando el refresh token.
 * @param {string} refreshToken
 * @returns {Promise<{ idToken: string, accessToken: string, expiresIn: number }>}
 */
export async function cognitoRefreshTokens(refreshToken) {
  if (!AWS_CONFIG.cognito.clientId || !refreshToken) {
    throw new Error('No se puede refrescar la sesión');
  }

  const result = await cognitoRequest('InitiateAuth', {
    AuthFlow: 'REFRESH_TOKEN_AUTH',
    ClientId: AWS_CONFIG.cognito.clientId,
    AuthParameters: {
      REFRESH_TOKEN: refreshToken,
    },
  });

  if (!result.AuthenticationResult) {
    throw new Error('Sesión expirada. Inicia sesión nuevamente.');
  }

  return {
    idToken: result.AuthenticationResult.IdToken,
    accessToken: result.AuthenticationResult.AccessToken,
    expiresIn: result.AuthenticationResult.ExpiresIn,
  };
}

/**
 * Cierra sesión (revoca tokens).
 * @param {string} accessToken
 */
export async function cognitoSignOut(accessToken) {
  if (!accessToken) return;
  try {
    await cognitoRequest('GlobalSignOut', { AccessToken: accessToken });
  } catch {
    // Non-blocking: token might be expired already
  }
}

/**
 * Verifica si Cognito está configurado en el ambiente.
 * @returns {boolean}
 */
export function isCognitoConfigured() {
  return !!(AWS_CONFIG.cognito.clientId && AWS_CONFIG.cognito.userPoolId);
}
