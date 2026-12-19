import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { CognitoJwtVerifier } from 'aws-jwt-verify';
import {
  CognitoIdentityProviderClient,
  SignUpCommand,
  ConfirmSignUpCommand,
  ResendConfirmationCodeCommand,
  InitiateAuthCommand,
  GlobalSignOutCommand,
} from '@aws-sdk/client-cognito-identity-provider';
import { env } from '../config/env.js';
import { getRepo } from '../db/index.js';
import { AppError, badRequest, conflict, forbidden, unauthorized } from '../utils/errors.js';
import { createId } from '../utils/inviteCode.js';

const AVATAR_COLORS = ['#1b4332', '#2d6a4f', '#9b2226', '#7f5539', '#3d5a80', '#582f0e'];

let cognitoVerifier = null;
let cognitoClient = null;
let verifierConfigKey = '';

function getCognitoVerifier() {
  const key = `${env.cognitoUserPoolId}:${env.cognitoClientId}`;
  if (!cognitoVerifier || verifierConfigKey !== key) {
    cognitoVerifier = CognitoJwtVerifier.create({
      userPoolId: env.cognitoUserPoolId,
      tokenUse: 'id',
      clientId: env.cognitoClientId,
    });
    verifierConfigKey = key;
  }
  return cognitoVerifier;
}

function getCognitoClient() {
  if (!cognitoClient) {
    cognitoClient = new CognitoIdentityProviderClient({ region: env.awsRegion });
  }
  return cognitoClient;
}

// Test hooks so automated tests can verify Cognito error/JWT handling without live AWS credentials
export function __setCognitoVerifierForTests(verifier) {
  cognitoVerifier = verifier;
  verifierConfigKey = verifier ? `${env.cognitoUserPoolId}:${env.cognitoClientId}` : '';
}

export function __setCognitoClientForTests(client) {
  cognitoClient = client;
}

function mapCognitoError(err, fallbackMessage) {
  if (err?.isOperational) return err;
  const code = err?.name || err?.__type || '';

  switch (code) {
    case 'UsernameExistsException':
      return conflict('An account with this email already exists.');
    case 'InvalidPasswordException':
      return badRequest('Password does not meet security requirements (8+ chars, uppercase, lowercase, and number).');
    case 'NotAuthorizedException':
    case 'UserNotFoundException':
      return unauthorized('Invalid email or password.');
    case 'UserNotConfirmedException':
      return forbidden('Please verify your email address with the confirmation code before signing in.');
    case 'CodeMismatchException':
      return badRequest('Invalid verification code. Please check your email and try again.');
    case 'ExpiredCodeException':
      return badRequest('Verification code has expired. Please request a new code.');
    case 'LimitExceededException':
    case 'TooManyRequestsException':
      return new AppError(429, 'Too many authentication attempts. Please wait a moment and try again.');
    default:
      return new AppError(502, fallbackMessage || 'Authentication service is temporarily unavailable.');
  }
}

export function sanitizeUser(user) {
  if (!user) return null;
  const { passwordHash, ...safe } = user;
  return safe;
}

function issueLocalToken(user) {
  return jwt.sign(
    { sub: user.id, email: user.email, name: user.name },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

export async function registerUser({ name, email, password }) {
  const repo = getRepo();
  const normalizedEmail = email.trim().toLowerCase();

  const existing = await repo.findUserByEmail(normalizedEmail);
  if (existing) {
    throw conflict('An account with this email already exists.');
  }

  const avatarColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];

  if (env.authProvider === 'cognito') {
    const client = getCognitoClient();
    let res;
    try {
      res = await client.send(
        new SignUpCommand({
          ClientId: env.cognitoClientId,
          Username: normalizedEmail,
          Password: password,
          UserAttributes: [
            { Name: 'email', Value: normalizedEmail },
            { Name: 'name', Value: name.trim() },
          ],
        })
      );
    } catch (err) {
      throw mapCognitoError(err, 'Could not register account with Cognito.');
    }

    const user = await repo.createUser({
      id: createId(),
      name: name.trim(),
      email: normalizedEmail,
      passwordHash: null,
      cognitoSub: res.UserSub || undefined,
      avatarColor,
    });

    return {
      user: sanitizeUser(user),
      requiresEmailVerification: !res.UserConfirmed,
      authProvider: 'cognito',
      token: null,
    };
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await repo.createUser({
    id: createId(),
    name: name.trim(),
    email: normalizedEmail,
    passwordHash,
    cognitoSub: null,
    avatarColor,
  });

  const token = issueLocalToken(user);
  return {
    user: sanitizeUser(user),
    token,
    authProvider: 'local',
    requiresEmailVerification: false,
  };
}

export async function confirmCognitoRegistration({ email, code }) {
  if (env.authProvider !== 'cognito') {
    throw badRequest('Email code confirmation is only used when AWS Cognito authentication is enabled.');
  }
  const normalizedEmail = email.trim().toLowerCase();
  try {
    await getCognitoClient().send(
      new ConfirmSignUpCommand({
        ClientId: env.cognitoClientId,
        Username: normalizedEmail,
        ConfirmationCode: String(code).trim(),
      })
    );
    return { message: 'Email verified! You can now sign in.' };
  } catch (err) {
    throw mapCognitoError(err, 'Unable to verify email code.');
  }
}

export async function resendCognitoCode({ email }) {
  if (env.authProvider !== 'cognito') {
    throw badRequest('Verification code resend is only used when AWS Cognito authentication is enabled.');
  }
  const normalizedEmail = email.trim().toLowerCase();
  try {
    await getCognitoClient().send(
      new ResendConfirmationCodeCommand({
        ClientId: env.cognitoClientId,
        Username: normalizedEmail,
      })
    );
    return { message: 'A fresh verification code has been sent to your email.' };
  } catch (err) {
    throw mapCognitoError(err, 'Unable to resend verification code.');
  }
}

export async function loginUser({ email, password }) {
  const repo = getRepo();
  const normalizedEmail = email.trim().toLowerCase();

  if (env.authProvider === 'cognito') {
    const client = getCognitoClient();
    try {
      const authRes = await client.send(
        new InitiateAuthCommand({
          AuthFlow: 'USER_PASSWORD_AUTH',
          ClientId: env.cognitoClientId,
          AuthParameters: {
            USERNAME: normalizedEmail,
            PASSWORD: password,
          },
        })
      );

      const idToken = authRes.AuthenticationResult?.IdToken;
      const accessToken = authRes.AuthenticationResult?.AccessToken || null;
      if (!idToken) throw unauthorized('Invalid email or password.');

      const payload = await getCognitoVerifier().verify(idToken);
      if (!payload?.sub) {
        throw unauthorized('Invalid Cognito token payload.');
      }

      let user = await repo.findUserByCognitoSub(payload.sub);
      if (!user) {
        user = await repo.findUserByEmail(normalizedEmail);
      }
      if (!user) {
        user = await repo.createUser({
          id: createId(),
          name: payload.name || normalizedEmail.split('@')[0],
          email: normalizedEmail,
          passwordHash: null,
          cognitoSub: payload.sub,
          avatarColor: AVATAR_COLORS[0],
        });
      }

      return {
        user: sanitizeUser(user),
        token: idToken,
        accessToken,
        authProvider: 'cognito',
      };
    } catch (err) {
      throw mapCognitoError(err, 'Invalid email or password.');
    }
  }

  const user = await repo.findUserByEmail(normalizedEmail);
  if (!user || !user.passwordHash) {
    throw unauthorized('Invalid email or password.');
  }

  const matches = await bcrypt.compare(password, user.passwordHash);
  if (!matches) {
    throw unauthorized('Invalid email or password.');
  }

  const token = issueLocalToken(user);
  return { user: sanitizeUser(user), token, authProvider: 'local' };
}

export async function signOutUser(accessToken) {
  if (env.authProvider === 'cognito' && accessToken) {
    try {
      await getCognitoClient().send(new GlobalSignOutCommand({ AccessToken: accessToken }));
    } catch {
      // Ignore already-expired or invalid access token during logout
    }
  }
  return { message: 'Signed out successfully.' };
}

export async function verifyAccessToken(token) {
  if (!token) throw unauthorized('Missing authentication token.');
  const repo = getRepo();

  if (env.authProvider === 'cognito') {
    let payload;
    try {
      payload = await getCognitoVerifier().verify(token);
    } catch {
      throw unauthorized('Invalid or expired Cognito token.');
    }

    if (!payload?.sub) {
      throw unauthorized('Invalid Cognito token payload.');
    }

    // Extra defense-in-depth checks on issuer, token_use, and audience/client_id
    const expectedIssuer = `https://cognito-idp.${env.awsRegion}.amazonaws.com/${env.cognitoUserPoolId}`;
    if (payload.iss && payload.iss !== expectedIssuer) {
      throw unauthorized('Invalid Cognito token issuer.');
    }
    if (payload.token_use && payload.token_use !== 'id') {
      throw unauthorized('Invalid Cognito token type.');
    }
    if (payload.aud && payload.aud !== env.cognitoClientId) {
      throw unauthorized('Invalid Cognito token audience.');
    }

    let user = await repo.findUserByCognitoSub(payload.sub);
    if (!user && payload.email) {
      user = await repo.findUserByEmail(String(payload.email).toLowerCase());
    }
    if (!user) {
      user = await repo.createUser({
        id: createId(),
        name: payload.name || String(payload.email || 'Member').split('@')[0],
        email: String(payload.email || `${payload.sub}@cognito.local`).toLowerCase(),
        passwordHash: null,
        cognitoSub: payload.sub,
        avatarColor: AVATAR_COLORS[0],
      });
    }
    return sanitizeUser(user);
  }

  try {
    const payload = jwt.verify(token, env.jwtSecret);
    if (!payload?.sub) {
      throw unauthorized('Invalid session token.');
    }
    const user = await repo.findUserById(payload.sub);
    if (!user) {
      throw unauthorized('Account no longer exists.');
    }
    return sanitizeUser(user);
  } catch (err) {
    if (err.isOperational) throw err;
    throw unauthorized('Invalid or expired session token.');
  }
}

export function ensureStrongPassword(password) {
  if (typeof password !== 'string' || password.length < 8) {
    throw badRequest('Password must be at least 8 characters long.');
  }
}
