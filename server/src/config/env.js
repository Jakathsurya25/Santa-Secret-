import dotenv from 'dotenv';

dotenv.config();

const dataProvider = (process.env.DATA_PROVIDER || 'mongodb').toLowerCase();
const authProvider = (process.env.AUTH_PROVIDER || 'local').toLowerCase();

export const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',

  dataProvider, // 'mongodb' | 'dynamodb' | 'memory'
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/secret_santa_sorted',

  authProvider, // 'local' | 'cognito'
  jwtSecret: process.env.JWT_SECRET || (process.env.NODE_ENV === 'production' ? '' : 'dev-secret-change-in-production-sss-2026'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',

  awsRegion: process.env.AWS_REGION || 'us-east-1',
  dynamoTables: {
    users: process.env.DYNAMODB_TABLE_USERS || 'sss-users',
    events: process.env.DYNAMODB_TABLE_EVENTS || 'sss-events',
    wishlists: process.env.DYNAMODB_TABLE_WISHLISTS || 'sss-wishlists',
    assignments: process.env.DYNAMODB_TABLE_ASSIGNMENTS || 'sss-assignments',
  },
  cognitoUserPoolId: process.env.COGNITO_USER_POOL_ID || '',
  cognitoClientId: process.env.COGNITO_CLIENT_ID || '',
};

export function validateEnv() {
  if (!['mongodb', 'dynamodb', 'memory'].includes(env.dataProvider)) {
    throw new Error(`Invalid DATA_PROVIDER "${env.dataProvider}". Expected mongodb, dynamodb, or memory.`);
  }
  if (!['local', 'cognito'].includes(env.authProvider)) {
    throw new Error(`Invalid AUTH_PROVIDER "${env.authProvider}". Expected local or cognito.`);
  }
  if (env.authProvider === 'local' && !env.jwtSecret) {
    throw new Error('JWT_SECRET must be set in production when AUTH_PROVIDER=local.');
  }
  if (env.authProvider === 'cognito' && (!env.cognitoUserPoolId || !env.cognitoClientId)) {
    throw new Error('COGNITO_USER_POOL_ID and COGNITO_CLIENT_ID must be set when AUTH_PROVIDER=cognito.');
  }
}
