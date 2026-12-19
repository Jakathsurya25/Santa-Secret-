/**
 * Re-export wrapper kept for convenience.
 * The packaged Lambda handler lives at server/src/lambda.js so AWS SAM bundles
 * server/package.json and its dependencies automatically (CodeUri: ../server).
 */
export { handler } from '../server/src/lambda.js';
